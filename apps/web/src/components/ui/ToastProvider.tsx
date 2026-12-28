'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { X } from 'lucide-react';

interface ToastItem {
  id: string;
  message: string;
  tone?: 'default' | 'success' | 'error';
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue>({ pushToast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {/* z-[45] clears the floating dock without covering z-50 bottom sheets */}
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-24 lg:bottom-6 left-4 right-4 z-[45] pointer-events-none flex flex-col items-center gap-2"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto w-full max-w-md flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-xl border ${
              item.tone === 'error'
                ? 'bg-red-950 text-red-50 border-red-700'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            <span className="leading-snug break-words">{item.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {item.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    item.onUndo?.();
                    dismiss(item.id);
                  }}
                  className="rounded-full bg-white text-slate-900 px-3 py-1 text-xs font-extrabold cursor-pointer"
                >
                  {item.undoLabel ?? 'Undo'}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="p-1 text-white/75 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
