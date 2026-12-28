'use client';

import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, ImageUp, Keyboard } from 'lucide-react';

interface QrCameraScannerProps {
  onDecodedPayload: (payload: string) => void;
  onManualReference: (ref: string) => void;
  busy?: boolean;
}

export function QrCameraScanner({ onDecodedPayload, onManualReference, busy = false }: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<string>('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualRef, setManualRef] = useState('');

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera streaming is unavailable on this browser. Use Snap QR Photo or Manual Ref below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
        scanFrame();
      });
    } catch {
      setCameraError('Camera permission denied or unavailable. Use Snap QR Photo (iOS/Android) or Manual Reference below.');
    }
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
        if (decoded?.data && decoded.data !== lastScannedRef.current) {
          lastScannedRef.current = decoded.data;
          stopCamera();
          onDecodedPayload(decoded.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  };

  // iOS Safari & low-power fallback: decode QR directly from a captured camera photo
  const handlePhotoCapture = async (file: File | null) => {
    if (!file) return;
    setCameraError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height);
      if (decoded?.data) {
        onDecodedPayload(decoded.data);
      } else {
        setCameraError('No QR code detected in that photo. Please center the white QR plate or use Manual Ref.');
      }
    } catch {
      setCameraError('Could not read photo. Please enter booking reference manually.');
    }
  };

  return (
    <div className="vg-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold">HMAC QR Voucher Scanner</h2>
          <p className="text-xs text-[var(--vg-ink-muted)]">Verifies cryptographic voucher signatures against Treasury records.</p>
        </div>
        <button
          type="button"
          onClick={() => (cameraActive ? stopCamera() : void startCamera())}
          disabled={busy}
          className={`min-h-[44px] px-4 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
            cameraActive ? 'bg-rose-600 text-white' : 'bg-[#BF1F46] text-white'
          }`}
        >
          {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
          {cameraActive ? 'Stop Camera' : 'Start Live Camera'}
        </button>
      </div>

      {cameraActive && (
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] max-h-72 mx-auto">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          <div className="pointer-events-none absolute inset-8 border-2 border-[#FECB00] rounded-2xl" />
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />

      {cameraError && (
        <p className="rounded-xl bg-amber-100 text-amber-900 px-3 py-2 text-xs font-bold">{cameraError}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {/* iOS Safari Native Camera Photo Fallback */}
        <label className="min-h-[48px] rounded-2xl border border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] px-4 flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer">
          <ImageUp className="w-4 h-4 text-[#433458] dark:text-[#FECB00]" />
          <span>Snap QR Photo (iOS Fallback)</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => void handlePhotoCapture(e.target.files?.[0] ?? null)}
          />
        </label>

        {/* Manual Booking Reference Fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualRef.trim()) return;
            onManualReference(manualRef.trim().toUpperCase());
            setManualRef('');
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Keyboard className="w-4 h-4 text-[var(--vg-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualRef}
              onChange={(e) => setManualRef(e.target.value)}
              placeholder="PKG-2026-8849"
              className="vg-input pl-9 text-xs font-mono uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !manualRef.trim()}
            className="min-h-[48px] px-4 rounded-2xl bg-[#433458] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            Check In
          </button>
        </form>
      </div>
    </div>
  );
}
