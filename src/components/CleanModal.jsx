import React from 'react';
import { AlertCircle, Trash2, X, Check, ShieldAlert } from 'lucide-react';

export default function CleanModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  items = [],
  confirmLabel = 'Confirmer',
  confirmVariant = 'danger',
  loading = false
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="glass-panel w-full max-w-lg rounded-2xl border border-slate-700 shadow-2xl p-6 bg-slate-900/95 space-y-5">
        
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${
              confirmVariant === 'danger'
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
            }`}>
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{description}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Items List Preview */}
        {items.length > 0 && (
          <div className="bg-slate-950/70 rounded-xl p-3 border border-slate-800/80 max-h-48 overflow-y-auto space-y-1.5">
            {items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs py-1 px-2 rounded hover:bg-slate-800/40">
                <span className="text-slate-200 truncate">{item.name || item}</span>
                {item.detail && (
                  <span className="font-mono text-cyan-400 shrink-0 pl-2">{item.detail}</span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Security Alert */}
        <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-800/50 p-2.5 rounded-lg border border-slate-700/50">
          <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Les processus et fichiers système vitaux sont protégés et ne seront jamais altérés.</span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-2 shadow-lg transition-all disabled:opacity-50 ${
              confirmVariant === 'danger'
                ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                : 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {loading ? 'Nettoyage en cours...' : confirmLabel}
          </button>
        </div>

      </div>
    </div>
  );
}
