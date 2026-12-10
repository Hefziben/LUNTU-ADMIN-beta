import React, { useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

export function useToast(durationMs = 4000) {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'error', text: string) => {
      setToast({ type, text });
      window.setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, durationMs);
    },
    [durationMs]
  );

  const clearToast = useCallback(() => setToast(null), []);

  return { toast, showToast, clearToast };
}

export function ToastBanner({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';
  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-[60] max-w-md flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
        isSuccess
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-red-50 border-red-200 text-red-800'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
      ) : (
        <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
      )}
      <span className="flex-1">{toast.text}</span>
      <button
        type="button"
        onClick={onClose}
        className="p-0.5 rounded hover:bg-black/5 transition-colors shrink-0"
        aria-label="Cerrar notificación"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
