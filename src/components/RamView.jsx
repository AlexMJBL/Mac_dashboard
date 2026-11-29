import React, { useState } from 'react';
import {
  CheckCircle2,
  Power,
  Shield,
  ChevronDown,
  ChevronRight,
  Zap
} from 'lucide-react';
import { formatSpace } from './Header.jsx';

function getMemoryFootprintBadge(ramMb) {
  if (ramMb >= 600) {
    return { label: 'Très gourmande', style: 'bg-[#FEF3C7] text-[#B45309]' };
  }
  if (ramMb >= 200) {
    return { label: 'Moyenne', style: 'bg-[#E6F0FD] text-[#0A66E6]' };
  }
  return { label: 'Légère', style: 'bg-[#F1F5F9] text-[#526277]' };
}

export default function RamView({
  ramData,
  expertMode,
  selectedPids,
  setSelectedPids,
  onKillProcesses,
  onPurgeRam,
  loadingAction
}) {
  const [collapsedCategories, setCollapsedCategories] = useState({ system: true });
  const [searchQuery, setSearchQuery] = useState('');

  const memory = ramData?.memory;
  const userApps = ramData?.userApps || [];
  const dormantApps = ramData?.dormantApps || [];
  const grouped = ramData?.grouped || {};

  const handleTogglePid = (pid, isProtected) => {
    if (isProtected) return;
    setSelectedPids(prev => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  };

  const toggleCategory = (catId) => {
    setCollapsedCategories(prev => ({
      ...prev,
      [catId]: !prev[catId]
    }));
  };

  const selectedList = (expertMode ? ramData?.all || [] : userApps).filter(p =>
    selectedPids.has(p.pid)
  );
  const selectedRamMb = selectedList.reduce((sum, p) => sum + p.ramMb, 0);

  return (
    <div className="space-y-6">

      {/* 1. Idle Background Apps — Plain French Priority Card */}
      {dormantApps.length === 0 ? (
        <div className="surface-card rounded-3xl p-6 flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-[#DCFCE7] text-[#15803D] shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#142032]">
              Aucune application ne tourne inutilement en arrière-plan
            </h3>
            <p className="text-sm text-[#526277]">
              Seules les applications dont vous vous servez occupent actuellement la mémoire.
            </p>
          </div>
        </div>
      ) : (
        <div className="surface-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#142032]">
                Applications restées ouvertes en arrière-plan ({dormantApps.length})
              </h3>
              <p className="text-sm text-[#526277] mt-0.5 max-w-2xl leading-relaxed">
                Vous ne les utilisez pas en ce moment, mais elles occupent{' '}
                <strong className="text-[#142032] font-semibold tabular-nums">
                  {formatSpace(ramData?.dormantRamTotalMb || 0)}
                </strong>{' '}
                de mémoire. Si un fichier n’était pas enregistré, le Mac vous demandera avant de fermer.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onKillProcesses(dormantApps.map(a => a.pid))}
              disabled={loadingAction}
              className="px-4 py-2.5 rounded-xl bg-[#0A66E6] hover:bg-[#0854BF] text-white text-sm font-bold shrink-0 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Power className="w-4 h-4" />
              Quitter ces {dormantApps.length} application{dormantApps.length > 1 ? 's' : ''}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {dormantApps.map(app => {
              const isSelected = selectedPids.has(app.pid);
              const badge = getMemoryFootprintBadge(app.ramMb);

              return (
                <div
                  key={app.pid}
                  onClick={() => handleTogglePid(app.pid, app.isProtected)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#F4F8FE] border-[#0A66E6]'
                      : 'surface-tray hover:bg-white hover:border-[#C5D1E0]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="w-4 h-4 rounded border-[#C5D1E0] text-[#0A66E6] cursor-pointer"
                    />
                    <div className="truncate">
                      <div className="font-bold text-sm text-[#142032] truncate">{app.name}</div>
                      <div className="text-xs text-[#526277] flex items-center gap-2 mt-0.5">
                        <span>En pause derrière vos fenêtres</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-1">
                    <span className="text-sm font-bold text-[#142032] tabular-nums">
                      {formatSpace(app.ramMb)}
                    </span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${badge.style}`}>
                      {badge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Floating Selection Bar when user ticks specific apps */}
      {selectedPids.size > 0 && (
        <div className="surface-card rounded-2xl p-4 border-[#0A66E6] bg-[#F4F8FE] flex flex-col sm:flex-row items-center justify-between gap-3 sticky top-4 z-20">
          <div className="text-sm text-[#142032]">
            <strong>{selectedPids.size}</strong> application{selectedPids.size > 1 ? 's' : ''} cochée{selectedPids.size > 1 ? 's' : ''} ({formatSpace(selectedRamMb)})
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedPids(new Set())}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#526277] hover:text-[#142032] bg-white border border-[#DCE3EC]"
            >
              Tout décocher
            </button>
            <button
              type="button"
              onClick={() => onKillProcesses(Array.from(selectedPids))}
              disabled={loadingAction}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0A66E6] hover:bg-[#0854BF] text-white transition-colors disabled:opacity-50"
            >
              Quitter la sélection
            </button>
          </div>
        </div>
      )}

      {/* 2. Simple Mode: Clean List of Open Applications (grouped, zero jargon) */}
      <div className="surface-card rounded-3xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E3E9F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#142032]">
              Applications ouvertes sur votre Mac ({userApps.length})
            </h3>
            <p className="text-xs text-[#526277] mt-0.5">
              Classées de la plus gourmande à la plus légère. Les éléments vitaux de macOS sont cachés et protégés.
            </p>
          </div>
        </div>

        {userApps.length === 0 ? (
          <div className="p-6 text-sm text-[#526277] text-center">
            Aucune application ouverte détectée pour le moment.
          </div>
        ) : (
          <div className="divide-y divide-[#E3E9F0]">
            {userApps.map(app => {
              const isSelected = selectedPids.has(app.pid);
              const badge = getMemoryFootprintBadge(app.ramMb);

              return (
                <div
                  key={app.pid}
                  className={`px-6 py-3.5 flex items-center justify-between gap-4 transition-colors ${
                    isSelected ? 'bg-[#F4F8FE]' : 'hover:bg-[#F6F8FB]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      disabled={app.isProtected}
                      checked={isSelected}
                      onChange={() => handleTogglePid(app.pid, app.isProtected)}
                      className="w-4 h-4 rounded border-[#C5D1E0] text-[#0A66E6] disabled:opacity-25"
                    />

                    <div className="truncate">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#142032] truncate">{app.name}</span>
                        {app.isFrontmost && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F0FD] text-[#0A66E6]">
                            Ouverte devant vous
                          </span>
                        )}
                        {app.isProtected && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1F5F9] text-[#526277] flex items-center gap-1">
                            <Shield className="w-3 h-3" /> Protégée
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#526277] mt-0.5">
                        {app.categoryLabel}
                        {expertMode && app.processCount > 1 && ` (${app.processCount} sous-processus regroupés)`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`hidden sm:inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full ${badge.style}`}>
                      {badge.label}
                    </span>

                    <span className="font-bold text-sm text-[#142032] tabular-nums w-20 text-right">
                      {formatSpace(app.ramMb)}
                    </span>

                    {app.isProtected ? (
                      <span className="w-20 text-right text-xs text-[#526277]">Active</span>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingAction}
                        onClick={() => onKillProcesses([app.pid])}
                        className="w-20 py-1.5 px-3 rounded-xl text-xs font-semibold bg-[#F6F8FB] hover:bg-[#FFE4E6] text-[#142032] hover:text-[#BE123C] border border-[#DCE3EC] hover:border-[#FECDD3] transition-colors disabled:opacity-40"
                      >
                        Quitter
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Optional Expert Details Section (hidden by default for non-tech users!) */}
      {expertMode && memory && (
        <div className="surface-card rounded-3xl p-6 space-y-5 border-dashed">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#142032]">
                Détails techniques avancés (Moniteur d’Activité)
              </h3>
              <p className="text-xs text-[#526277]">
                Apps : {memory.appGb} Go · Cache fichiers : {memory.cachedGb} Go · Compressée : {memory.compressedGb} Go · Filaire : {memory.wiredGb} Go
              </p>
            </div>
            <button
              type="button"
              onClick={onPurgeRam}
              disabled={loadingAction}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F6F8FB] hover:bg-[#E3E9F0] text-[#142032] border border-[#DCE3EC] flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Zap className="w-3.5 h-3.5 text-[#0A66E6]" />
              Purger le cache mémoire (sudo)
            </button>
          </div>

          <input
            type="text"
            placeholder="Filtrer un processus précis (nom ou PID)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-80 bg-[#F6F8FB] border border-[#DCE3EC] rounded-xl px-3.5 py-2 text-xs text-[#142032] placeholder-[#526277] focus:outline-none focus:border-[#0A66E6]"
          />

          <div className="space-y-2.5">
            {Object.entries(grouped).map(([catKey, cat]) => {
              const isCollapsed = collapsedCategories[catKey];
              const displayedProcs = cat.processes.filter(p => {
                if (!searchQuery) return true;
                const q = searchQuery.toLowerCase();
                return p.name.toLowerCase().includes(q) || p.pid.toString().includes(q);
              });
              if (displayedProcs.length === 0 && searchQuery) return null;

              return (
                <div key={catKey} className="surface-tray rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCategory(catKey)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-white transition-colors"
                  >
                    <span className="text-xs font-bold text-[#142032]">
                      {cat.meta.label} ({displayedProcs.length})
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[#526277] tabular-nums">
                        {formatSpace(cat.totalRamMb)}
                      </span>
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-[#526277]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#526277]" />
                      )}
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="bg-white border-t border-[#E3E9F0] divide-y divide-[#E3E9F0]">
                      {displayedProcs.map(proc => (
                        <div key={proc.pid} className="px-4 py-2 flex items-center justify-between text-xs gap-3">
                          <div className="truncate">
                            <span className="font-semibold text-[#142032]">{proc.name}</span>
                            <span className="text-[#526277] ml-2 font-mono text-[11px]">
                              PID {proc.pid} · {proc.cpu}% CPU
                            </span>
                            <div className="text-[11px] text-[#526277] font-mono truncate">{proc.comm}</div>
                          </div>
                          <span className="font-semibold text-[#142032] tabular-nums shrink-0">
                            {formatSpace(proc.ramMb)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
