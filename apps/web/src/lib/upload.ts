import { apiFetch } from './api';

export type UploadFolder = 'pois' | 'dishes' | 'proofs' | 'certificates' | 'msme' | 'settings';

async function compressToWebP(file: File, maxDim = 1600): Promise<{ blob: Blob; contentType: string; filename: string }> {
  if (typeof document === 'undefined' || !file.type.startsWith('image/') || file.type === 'image/gif') {
    return { blob: file, contentType: file.type || 'image/jpeg', filename: file.name };
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { blob: file, contentType: file.type, filename: file.name };
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.84));
    if (blob && blob.size > 0) {
      const base = file.name.replace(/\.[^.]+$/, '');
      return { blob, contentType: 'image/webp', filename: `${base}.webp` };
    }
  } catch {
    // Fall back to original raster file
  }
  return { blob: file, contentType: file.type || 'image/jpeg', filename: file.name };
}

export async function uploadImage(
  file: File,
  folder: UploadFolder,
  opts?: { onProgress?: (pct: number) => void; signal?: AbortSignal }
): Promise<{ key: string; fileUrl: string }> {
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    throw new Error('SVG files are blocked for security. Please upload PNG, JPG, or WebP.');
  }

  opts?.onProgress?.(5);
  const { blob, contentType, filename } = await compressToWebP(file);

  const presign = await apiFetch<{
    success: boolean;
    data: { key: string; uploadUrl: string; fileUrl: string; uploadToken: string };
  }>('/uploads/presign', {
    method: 'POST',
    body: JSON.stringify({ folder, filename, contentType }),
  });

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presign.data.uploadUrl, true);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('x-upload-token', presign.data.uploadToken);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(99, Math.max(10, Math.round((ev.loaded / ev.total) * 100)));
        opts?.onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        opts?.onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));

    if (opts?.signal) {
      if (opts.signal.aborted) {
        xhr.abort();
        return;
      }
      opts.signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.send(blob);
  });

  return { key: presign.data.key, fileUrl: presign.data.fileUrl };
}
