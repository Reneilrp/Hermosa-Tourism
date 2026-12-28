'use client';

import { useEffect, useState } from 'react';

export type ClientOS = 'ios' | 'android' | 'desktop';

export interface PlatformInfo {
  os: ClientOS;
  isStandalone: boolean;
}

export function triggerHaptic(durationMs = 10): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignore on unsupported devices
    }
  }
}

export function usePlatform(): PlatformInfo {
  const [info, setInfo] = useState<PlatformInfo>({ os: 'desktop', isStandalone: false });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const override = params.get('os') as ClientOS | null;
    if (override && ['ios', 'android', 'desktop'].includes(override)) {
      window.sessionStorage.setItem('vg_os_override', override);
    }
    const storedOverride = window.sessionStorage.getItem('vg_os_override') as ClientOS | null;

    const ua = window.navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
    const isAndroid = /Android/i.test(ua);
    const detected: ClientOS = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setInfo({ os: storedOverride ?? detected, isStandalone });
  }, []);

  return info;
}
