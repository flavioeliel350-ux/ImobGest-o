import React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Toast: React.FC = () => {
  const { toast, hideToast } = useApp();

  if (!toast.visible) return null;

  const icon =
    toast.type === 'error' ? (
      <AlertCircle className="w-5 h-5 text-error-container shrink-0" />
    ) : toast.type === 'info' ? (
      <Info className="w-5 h-5 text-secondary-fixed shrink-0" />
    ) : (
      <CheckCircle2 className="w-5 h-5 text-secondary-fixed shrink-0" />
    );

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-[70] max-w-md bg-primary text-on-primary px-4 py-3 rounded-xl shadow-2xl border border-white/10 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200 print:hidden"
    >
      {icon}
      <span className="text-sm font-medium leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={hideToast}
        aria-label="Fechar notificação"
        className="p-1 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary-container transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
