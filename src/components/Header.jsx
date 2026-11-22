import React from 'react';
import { RefreshCw, Play, Pause, HardDrive, Cpu, ShieldCheck } from 'lucide-react';

export default function Header({
  activeTab,
  setActiveTab,
  autoRefresh,
  setAutoRefresh,
  onRefresh,
  loading,
  systemData,
  onQuickClean
}) {
  const ram = systemData?.memory;
  const disk = systemData?.disk;

  return (
    <header className="glass-panel sticky top-0 z-30 border-b border-slate-800/80 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        
        {/* Left: Title & Host */}
        <div className="flex items-center space-x-4">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 text-white">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">
                Mac Memory & Storage
              </h1>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                macOS
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Supervision de la mémoire vive, détection des processus dormants et nettoyage
            </p>
          </div>
        </div>

        {/* Center: Tabs Switcher */}
        <div className="flex items-center bg-slate-900/80 p-1.5 rounded-xl border border-slate-800 self-start md:self-auto">
          <button
            onClick={() => setActiveTab('ram')}
            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'ram'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-4 h-4" />
            Mémoire Vive (RAM)
            {ram && (
              <span className={`text-xs px-1.5 py-0.5 rounded-md ${
                ram.usedPercent > 85 ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-300'
              }`}>
                {ram.usedPercent}%
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('storage')}
            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'storage'
                ? 'bg-gradient-to-r from-purple-500 to-pink-600 text-white shadow-md shadow-purple-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            Stockage (Disque)
            {disk && (
              <span className={`text-xs px-1.5 py-0.5 rounded-md ${
                disk.usedPercent > 80 ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-800 text-slate-300'
              }`}>
                {disk.usedPercent}%
              </span>
            )}
          </button>
        </div>

        {/* Right: Controls & Refresh */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              autoRefresh
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-slate-800/80 border-slate-700 text-slate-400'
            }`}
            title={autoRefresh ? 'Actualisation auto activée (3s)' : 'Actualisation auto en pause'}
          >
            {autoRefresh ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoRefresh ? 'Auto (3s)' : 'En pause'}
          </button>

          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors disabled:opacity-50"
            title="Rafraîchir maintenant"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            Actualiser
          </button>
        </div>

      </div>
    </header>
  );
}
