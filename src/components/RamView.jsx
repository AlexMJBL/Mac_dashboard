import React, { useState } from 'react';
import {
  Globe,
  Code,
  MessageSquare,
  Film,
  Shield,
  Cpu,
  ChevronDown,
  ChevronRight,
  Zap,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Layers,
  Sparkles,
  Info
} from 'lucide-react';

const CATEGORY_ICONS = {
  browsers: Globe,
  developer: Code,
  communication: MessageSquare,
  multimedia: Film,
  system: Shield,
  other: Cpu
};

export default function RamView({
  ramData,
  selectedPids,
  setSelectedPids,
  onKillProcesses,
  onPurgeRam,
  loadingAction
}) {
  const [collapsedCategories, setCollapsedCategories] = useState({});
  const [searchQuery, setSearchQuery] = useState('');

  const memory = ramData?.memory;
  const grouped = ramData?.grouped || {};
  const dormantApps = ramData?.dormantApps || [];

  const toggleCategory = (catId) => {
    setCollapsedCategories(prev => ({
      ...prev,
      [catId]: !prev[catId]
    }));
  };

  const handleSelectPid = (pid, isProtected) => {
    if (isProtected) return;
    setSelectedPids(prev => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  };

  const handleSelectDormant = () => {
    const pids = dormantApps.filter(p => !p.isProtected).map(p => p.pid);
    setSelectedPids(new Set(pids));
  };

  const handleSelectCategory = (catKey) => {
    const cat = grouped[catKey];
    if (!cat) return;
    const killablePids = cat.processes.filter(p => !p.isProtected).map(p => p.pid);
    setSelectedPids(prev => {
      const next = new Set(prev);
      const allSelected = killablePids.every(p => next.has(p));
      if (allSelected) {
        killablePids.forEach(p => next.delete(p));
      } else {
        killablePids.forEach(p => next.add(p));
      }
      return next;
    });
  };

  // Calculate total selected RAM
  const allProcs = ramData?.all || [];
  const selectedRamTotalMb = allProcs
    .filter(p => selectedPids.has(p.pid))
    .reduce((sum, p) => sum + p.ramMb, 0);

  return (
    <div className="space-y-6">

      {/* 1. Global RAM Status Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* Total & Used */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
            <span>MÉMOIRE TOTALE</span>
            <span className="font-mono text-cyan-400">{memory?.totalGb || 8} Go RAM</span>
          </div>
          <div className="text-3xl font-extrabold text-white tracking-tight">
            {memory?.usedGb || 0} <span className="text-lg font-medium text-slate-400">Go utilisés</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Libre : <strong className="text-emerald-400 font-mono">{memory?.freeGb || 0} Go</strong></span>
            <span>{memory?.usedPercent || 0}% saturé</span>
          </div>
        </div>

        {/* Active vs Inactive */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800">
          <div className="text-slate-400 text-xs font-medium mb-2">RÉPARTITION VIVE</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-blue-400 font-mono">{memory?.activeGb || 0} Go</span>
            <span className="text-xs text-slate-400">Active</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-purple-400 font-mono">{memory?.inactiveGb || 0} Go</span>
            <span className="text-xs text-slate-400">Inactive (Libérable)</span>
          </div>
        </div>

        {/* Compressed & Wired */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800">
          <div className="text-slate-400 text-xs font-medium mb-2">MÉMOIRE COMPRESSÉE</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-400 font-mono">{memory?.compressedGb || 0} Go</span>
            <span className="text-xs text-slate-400">Compressée</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-slate-400 font-mono">{memory?.wiredGb || 0} Go</span>
            <span className="text-xs text-slate-400">Filaire (Réservée OS)</span>
          </div>
        </div>

        {/* Quick Purge RAM */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-400 mb-1">
              <span>PURGE MÉMOIRE</span>
              <Sparkles className="w-4 h-4 text-cyan-400" />
            </div>
            <p className="text-xs text-slate-400">
              Force macOS à vider les caches inactifs et réorganiser la RAM.
            </p>
          </div>
          <button
            onClick={onPurgeRam}
            disabled={loadingAction}
            className="mt-3 w-full py-2 px-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-md shadow-cyan-500/10 disabled:opacity-50"
          >
            <Zap className="w-3.5 h-3.5" />
            Purger la RAM inactive
          </button>
        </div>

      </div>

      {/* Segmented Color Bar */}
      {memory && (
        <div className="glass-card p-4 rounded-2xl border border-slate-800">
          <div className="flex justify-between items-center text-xs text-slate-400 mb-2">
            <span className="font-semibold text-slate-300">Pression & Composition de la Mémoire</span>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> Active</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span> Inactive</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Compressée</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-500"></span> Filaire</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Libre</span>
            </div>
          </div>
          <div className="h-3 w-full bg-slate-800/80 rounded-full overflow-hidden flex">
            <div style={{ width: `${(memory.activeGb / memory.totalGb) * 100}%` }} className="bg-blue-500 h-full transition-all duration-500" title={`Active: ${memory.activeGb} Go`} />
            <div style={{ width: `${(memory.inactiveGb / memory.totalGb) * 100}%` }} className="bg-purple-500 h-full transition-all duration-500" title={`Inactive: ${memory.inactiveGb} Go`} />
            <div style={{ width: `${(memory.compressedGb / memory.totalGb) * 100}%` }} className="bg-amber-500 h-full transition-all duration-500" title={`Compressée: ${memory.compressedGb} Go`} />
            <div style={{ width: `${(memory.wiredGb / memory.totalGb) * 100}%` }} className="bg-slate-500 h-full transition-all duration-500" title={`Filaire: ${memory.wiredGb} Go`} />
            <div style={{ width: `${(memory.freeGb / memory.totalGb) * 100}%` }} className="bg-emerald-500 h-full transition-all duration-500" title={`Libre: ${memory.freeGb} Go`} />
          </div>
        </div>
      )}

      {/* 2. Highlight: "Ce que vous n'utilisez pas" (Dormant Apps) */}
      {dormantApps.length > 0 && (
        <div className="glass-panel p-5 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-slate-900/60 to-slate-900/40">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  Ce que vous n'utilisez pas en ce moment
                  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono">
                    {dormantApps.length} application{dormantApps.length > 1 ? 's' : ''} dormante{dormantApps.length > 1 ? 's' : ''}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Ces applications sont ouvertes en tâche de fond avec 0% d'utilisation CPU mais consomment{' '}
                  <strong className="text-amber-300 font-mono font-semibold">{ramData?.dormantRamTotalMb} Mo</strong> de RAM.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleSelectDormant}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors"
              >
                Tout sélectionner
              </button>
              <button
                onClick={() => {
                  const pids = dormantApps.filter(p => !p.isProtected).map(p => p.pid);
                  onKillProcesses(pids);
                }}
                disabled={loadingAction}
                className="px-4 py-1.5 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors shadow-md shadow-amber-500/20 flex items-center gap-1.5 disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5" />
                Fermer tout ({ramData?.dormantRamTotalMb} Mo libérés)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {dormantApps.map((app) => {
              const isSelected = selectedPids.has(app.pid);
              return (
                <div
                  key={app.pid}
                  onClick={() => handleSelectPid(app.pid, app.isProtected)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/60 shadow-sm'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="rounded border-slate-700 text-amber-500 focus:ring-amber-500/30 bg-slate-800 cursor-pointer"
                    />
                    <div className="truncate">
                      <div className="font-semibold text-sm text-slate-100 truncate">{app.name}</div>
                      <div className="text-xs text-slate-400 font-mono">PID {app.pid} · 0% CPU</div>
                    </div>
                  </div>
                  <div className="text-right pl-2">
                    <span className="text-sm font-bold font-mono text-amber-400">{app.ramMb} Mo</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Grouped Process Categorization */}
      <div className="space-y-4">
        
        {/* Search & Selection Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <input
              type="text"
              placeholder="Rechercher un processus ou une app..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
            />
          </div>

          {selectedPids.size > 0 && (
            <div className="flex items-center gap-3 bg-cyan-500/10 border border-cyan-500/30 px-4 py-2 rounded-xl text-xs w-full sm:w-auto justify-between">
              <span className="text-cyan-300 font-medium">
                <strong>{selectedPids.size}</strong> sélectionné(s) · <strong className="font-mono">{selectedRamTotalMb.toFixed(1)} Mo</strong> à libérer
              </span>
              <button
                onClick={() => onKillProcesses(Array.from(selectedPids))}
                disabled={loadingAction}
                className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Fermer la sélection
              </button>
            </div>
          )}
        </div>

        {/* Categories Accordion */}
        {Object.entries(grouped).map(([catKey, cat]) => {
          const Icon = CATEGORY_ICONS[catKey] || Cpu;
          const isCollapsed = collapsedCategories[catKey];
          const killableProcs = cat.processes.filter(p => !p.isProtected);

          // Filter by search query
          const displayedProcs = cat.processes.filter(p => {
            if (!searchQuery) return true;
            const q = searchQuery.toLowerCase();
            return p.name.toLowerCase().includes(q) || p.pid.toString().includes(q);
          });

          if (displayedProcs.length === 0 && searchQuery) return null;

          return (
            <div key={catKey} className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
              
              {/* Category Header */}
              <div
                onClick={() => toggleCategory(catKey)}
                className="px-5 py-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-800/40 transition-colors select-none"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="p-2 rounded-xl"
                    style={{ backgroundColor: `${cat.meta.color}20`, color: cat.meta.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-slate-100">{cat.meta.label}</span>
                    <span className="ml-2 text-xs text-slate-400 font-mono">
                      ({cat.processes.length} processus)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold font-mono text-slate-200">
                    {cat.totalRamMb > 1024
                      ? `${(cat.totalRamMb / 1024).toFixed(2)} Go`
                      : `${cat.totalRamMb} Mo`}
                  </span>

                  {!cat.meta.isProtected && killableProcs.length > 0 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectCategory(catKey);
                      }}
                      className="px-2.5 py-1 text-xs rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                    >
                      {killableProcs.every(p => selectedPids.has(p.pid)) ? 'Désélectionner' : 'Sélectionner'}
                    </button>
                  )}

                  <div className="text-slate-400">
                    {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </div>

              {/* Process List Table */}
              {!isCollapsed && (
                <div className="border-t border-slate-800/80 divide-y divide-slate-800/50">
                  {displayedProcs.map(proc => {
                    const isSelected = selectedPids.has(proc.pid);

                    return (
                      <div
                        key={proc.pid}
                        className={`px-5 py-2.5 flex items-center justify-between text-xs transition-colors ${
                          isSelected ? 'bg-cyan-500/10' : 'hover:bg-slate-800/30'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            disabled={proc.isProtected}
                            checked={isSelected}
                            onChange={() => handleSelectPid(proc.pid, proc.isProtected)}
                            className="rounded border-slate-700 text-cyan-500 focus:ring-cyan-500/30 bg-slate-800 cursor-pointer disabled:opacity-20"
                          />

                          <div className="truncate">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-200 truncate">{proc.name}</span>
                              {proc.isFrontmost && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] bg-blue-500/20 text-blue-300 font-medium">
                                  Actif (Premier plan)
                                </span>
                              )}
                              {proc.isDormant && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] bg-amber-500/20 text-amber-300 font-medium">
                                  Dormant
                                </span>
                              )}
                              {proc.isProtected && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-700/60 text-slate-400 font-medium flex items-center gap-1">
                                  <Shield className="w-2.5 h-2.5" /> Protégé
                                </span>
                              )}
                            </div>
                            <div className="text-slate-500 font-mono text-[11px] truncate">
                              PID {proc.pid} · {proc.comm}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 pl-4 shrink-0 font-mono">
                          <span className="text-slate-400 w-16 text-right">
                            {proc.cpu > 0 ? `${proc.cpu}% CPU` : '0% CPU'}
                          </span>
                          <span className="font-bold text-slate-100 w-20 text-right">
                            {proc.ramMb} Mo
                          </span>

                          <button
                            disabled={proc.isProtected || loadingAction}
                            onClick={() => onKillProcesses([proc.pid])}
                            title={proc.isProtected ? 'Processus système protégé' : 'Fermer cette application'}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-rose-500/20 hover:text-rose-400 text-slate-400 border border-slate-700 hover:border-rose-500/30 transition-colors disabled:opacity-20 disabled:hover:bg-slate-800 disabled:hover:text-slate-400"
                          >
                            Fermer
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          );
        })}

      </div>

    </div>
  );
}
