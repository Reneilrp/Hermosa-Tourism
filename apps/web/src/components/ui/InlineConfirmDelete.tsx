'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

export function InlineConfirmDelete({
  label = 'Delete',
  onConfirm,
}: {
  label?: string;
  onConfirm: () => Promise<void> | void;
}) {
  const [phase, setPhase] = useState<'idle' | 'armed' | 'deleting'>('idle');
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (phase !== 'armed') return;
    confirmRef.current?.focus();
    const timer = setTimeout(() => setPhase('idle'), 4000);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === 'idle') {
    return (
      <button
        type="button"
        onClick={() => setPhase('armed')}
        aria-label={label}
        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-live="polite">
      <button
        ref={confirmRef}
        type="button"
        disabled={phase === 'deleting'}
        onClick={async () => {
          if (phase === 'deleting') return;
          setPhase('deleting');
          try {
            await onConfirm();
          } finally {
            setPhase('idle');
          }
        }}
        className="min-h-[44px] px-3 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
      >
        {phase === 'deleting' ? 'Deleting…' : 'Confirm'}
      </button>
      <button
        type="button"
        onClick={() => setPhase('idle')}
        className="min-h-[44px] px-3 rounded-xl border border-[var(--vg-border-strong)] text-xs font-semibold cursor-pointer"
      >
        Cancel
      </button>
    </div>
  );
}
