'use client';

import { useEffect } from 'react';
import { usePlatform } from './platform';

/**
 * Intercepts Android hardware/edge-swipe Back button to dismiss the topmost open modal/sheet
 * rather than navigating away from the current page.
 */
export function useModalBackButton(open: boolean, onClose: () => void, tag = 'vg-modal'): void {
  const { os } = usePlatform();

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    if (os !== 'android') {
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    window.history.pushState({ modalTag: tag }, '');
    const onPopState = () => onClose();
    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [open, onClose, os, tag]);
}
