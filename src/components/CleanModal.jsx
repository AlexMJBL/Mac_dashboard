import React, { useEffect } from 'react';
import { AlertCircle, ShieldCheck, X } from 'lucide-react';

export default function CleanModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  safetyNote = 'Vos documents personnels, photos et mots de passe ne sont jamais touchés.',
  items = [],
  confirmLabel = 'Confirmer',
  confirmVariant = 'primary',
  loading = false
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const buttonStyles =
    confirmVariant === 'danger'
      ? 'bg-[#BE123C] hover:bg-[#9F1239] text-white'
      : 'bg-[#0A66E6] hover:bg-[#0854BF] text-white';

  return (
    <div
      onClick={() => {
        if (!loading) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#142032]/45 backdrop-blur-[2px] animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white border border-[#DCE3EC] shadow-xl p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div
              className={`p-2.5 rounded-2xl shrink-0 mt-0.5 ${
                confirmVariant === 'danger'
                  ? 'bg-[#FFE4E6] text-[#BE123C]'
                  : 'bg-[#E6F0FD] text-[#0A66E6]'
              }`}
            >
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#142032]">{title}</h3>
              <p className="text-sm text-[#526277] mt-1 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="text-[#526277] hover:text-[#142032] p-1.5 rounded-xl hover:bg-[#F6F8FB] transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="surface-tray rounded-2xl p-3 max-h-52 overflow-y-auto divide-y divide-[#E3E9F0]">
            {items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm py-2 px-2 gap-3">
                <span className="text-[#142032] font-medium truncate">{item.name || item}</span>
                {item.detail && (
                  <span className="tabular-nums text-xs font-semibold text-[#526277] shrink-0">
                    {item.detail}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {safetyNote && (
          <div className="flex items-start gap-2.5 text-xs text-[#15803D] bg-[#F0FDF4] p-3 rounded-2xl border border-[#BBF7D0]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{safetyNote}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#526277] hover:text-[#142032] hover:bg-[#F6F8FB] border border-[#DCE3EC] transition-colors disabled:opacity-40"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors disabled:opacity-50 ${buttonStyles}`}
          >
            {loading ? 'Opération en cours...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
