import React from 'react';
import {
  RefreshCw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Gauge,
  HardDrive,
  SlidersHorizontal
} from 'lucide-react';

export function formatSpace(mb) {
  if (!mb || mb <= 0) return '0 Mo';
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(1).replace('.', ',')} Go`;
  }
  return `${Math.round(mb)} Mo`;
}

export default function Header({
  activeTab,
  setActiveTab,
  expertMode,
  setExpertMode,
  onRefresh,
  loading,
  loadingAction,
  ramData,
  storageData,
  onQuickSafeClean
}) {
  const memory = ramData?.memory;
  const disk = storageData?.disk || ramData?.disk;
  const dormantApps = ramData?.dormantApps || [];
  const dormantMb = ramData?.dormantRamTotalMb || 0;

  const allSafeCaches = [
    ...(storageData?.caches || []),
    ...(storageData?.devCaches || [])
  ];
  const safeCachesMb = allSafeCaches.reduce((sum, c) => sum + c.sizeMb, 0);
  const canQuickClean = dormantApps.length > 0 || safeCachesMb >= 50;

  const ramBusy = memory && memory.usedPercent >= 85;
  const diskLow = disk && (disk.freeGb < 25 || disk.usedPercent >= 85);

  let headline = 'Tout va bien sur votre Mac';
  let explanation = 'La mémoire et l’espace disque sont en bonne santé. Vous n’avez rien d’urgent à faire.';
  let tone = 'good';

  if (ramBusy || diskLow) {
    tone = 'warn';
    if (ramBusy && diskLow) {
      headline = 'Votre Mac manque de mémoire et d’espace disque';
      explanation = 'Fermer quelques applications inutilisées et vider les fichiers temporaires va l’aider tout de suite.';
    } else if (ramBusy) {
      headline = 'Votre Mac a beaucoup d’applications ouvertes en même temps';
      explanation = 'Fermer les applications dont vous ne vous servez pas va le rendre plus réactif immédiatement.';
    } else {
      headline = 'Le disque de votre Mac commence à manquer de place';
      explanation = `Il ne reste que ${disk.freeGb} Go de libre. Un nettoyage des fichiers temporaires ou des téléchargements est conseillé.`;
    }
  } else if (canQuickClean) {
    tone = 'action';
    const parts = [];
    if (dormantApps.length > 0) {
      parts.push(
        `${dormantApps.length} application${dormantApps.length > 1 ? 's' : ''} ouverte${dormantApps.length > 1 ? 's' : ''} en arrière-plan`
      );
    }
    if (safeCachesMb >= 50) {
      parts.push(`${formatSpace(safeCachesMb)} de fichiers temporaires inutiles`);
    }
    headline = 'Votre Mac fonctionne bien';
    explanation = `Petit ménage disponible : ${parts.join(' et ')} peuvent être nettoyés sans toucher à vos documents.`;
  }

  let quickButtonLabel = 'Faire le ménage sans risque';
  if (safeCachesMb >= 50 && dormantApps.length > 0) {
    quickButtonLabel = `Nettoyer sans risque (${formatSpace(safeCachesMb)} + ${dormantApps.length} app${dormantApps.length > 1 ? 's' : ''})`;
  } else if (safeCachesMb >= 50) {
    quickButtonLabel = `Libérer ${formatSpace(safeCachesMb)} de fichiers temporaires`;
  } else if (dormantApps.length > 0) {
    quickButtonLabel = `Quitter ${dormantApps.length} application${dormantApps.length > 1 ? 's' : ''} inutilisée${dormantApps.length > 1 ? 's' : ''}`;
  }

  const ramStateLabel = !memory
    ? 'Analyse...'
    : memory.usedPercent >= 85
    ? 'Un peu saturé'
    : memory.usedPercent >= 72
    ? 'Normal'
    : 'Très fluide';

  const diskStateLabel = !disk
    ? 'Analyse...'
    : disk.freeGb < 25
    ? 'Presque plein'
    : disk.freeGb < 60
    ? 'Correct'
    : 'Beaucoup de place';

  return (
    <header className="pt-6 pb-2 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-5">

        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#142032]">
              Santé de mon Mac
            </h1>
            <p className="text-sm text-[#526277]">
              Garder l’ordinateur rapide et libérer de la place en toute sécurité
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExpertMode(!expertMode)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                expertMode
                  ? 'bg-[#142032] text-white border-[#142032]'
                  : 'bg-white text-[#526277] border-[#DCE3EC] hover:text-[#142032]'
              }`}
              title="Afficher ou masquer les détails techniques avancés"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {expertMode ? 'Vue détaillée activée' : 'Détails avancés'}
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-[#F6F8FB] text-[#142032] border border-[#DCE3EC] transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0A66E6]' : 'text-[#526277]'}`} />
              Actualiser
            </button>
          </div>
        </div>

        {/* Hero Diagnostic & 1-Click Safe Clean */}
        <div className="surface-card rounded-3xl p-6 sm:p-7 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div
                className={`p-3 rounded-2xl shrink-0 mt-0.5 ${
                  tone === 'warn'
                    ? 'bg-[#FEF3C7] text-[#B45309]'
                    : tone === 'action'
                    ? 'bg-[#E6F0FD] text-[#0A66E6]'
                    : 'bg-[#DCFCE7] text-[#15803D]'
                }`}
              >
                {tone === 'warn' ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <CheckCircle2 className="w-6 h-6" />
                )}
              </div>
              <div className="space-y-1 max-w-xl">
                <h2 className="text-lg sm:text-xl font-bold text-[#142032] leading-snug">
                  {headline}
                </h2>
                <p className="text-sm text-[#526277] leading-relaxed">
                  {explanation}
                </p>
              </div>
            </div>

            {canQuickClean && (
              <div className="flex flex-col items-stretch sm:items-end shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={onQuickSafeClean}
                  disabled={loadingAction}
                  className="px-5 py-3 rounded-2xl bg-[#0A66E6] hover:bg-[#0854BF] text-white text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {quickButtonLabel}
                </button>
                <span className="text-[11px] text-[#526277] text-center sm:text-right">
                  Vos photos, mots de passe et documents personnels ne sont jamais touchés.
                </span>
              </div>
            )}
          </div>

          {/* Two Interactive Health Cards serving as Section Navigation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('ram')}
              className={`text-left p-4 sm:p-5 rounded-2xl border transition-all ${
                activeTab === 'ram'
                  ? 'bg-[#F4F8FE] border-[#0A66E6] ring-2 ring-[#0A66E6]/15'
                  : 'surface-tray hover:bg-white hover:border-[#C5D1E0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Gauge className={`w-4 h-4 ${activeTab === 'ram' ? 'text-[#0A66E6]' : 'text-[#526277]'}`} />
                  <span className="font-bold text-sm text-[#142032]">
                    Vitesse et applications ouvertes
                  </span>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                  memory?.usedPercent >= 85
                    ? 'bg-[#FEF3C7] text-[#B45309]'
                    : 'bg-[#DCFCE7] text-[#15803D]'
                }`}>
                  {ramStateLabel}
                </span>
              </div>

              <div className="text-xs text-[#526277] mb-2.5 tabular-nums">
                {memory ? (
                  <>
                    <strong className="text-[#142032] font-semibold">
                      {String(memory.availableGb).replace('.', ',')} Go disponibles
                    </strong>{' '}
                    pour travailler (sur {memory.totalGb} Go)
                  </>
                ) : (
                  'Lecture de la mémoire en cours...'
                )}
              </div>

              <div className="h-2 w-full bg-[#DCE3EC] rounded-full overflow-hidden">
                <div
                  style={{ width: `${memory?.usedPercent || 0}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${
                    memory?.usedPercent >= 85 ? 'bg-[#D97706]' : 'bg-[#0A66E6]'
                  }`}
                />
              </div>

              <div className="mt-2.5 text-xs font-medium text-[#0A66E6]">
                {dormantApps.length > 0
                  ? `${dormantApps.length} application${dormantApps.length > 1 ? 's' : ''} ouverte${dormantApps.length > 1 ? 's' : ''} pour rien (${formatSpace(dormantMb)})`
                  : 'Voir les applications ouvertes'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('storage')}
              className={`text-left p-4 sm:p-5 rounded-2xl border transition-all ${
                activeTab === 'storage'
                  ? 'bg-[#F4F8FE] border-[#0A66E6] ring-2 ring-[#0A66E6]/15'
                  : 'surface-tray hover:bg-white hover:border-[#C5D1E0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <HardDrive className={`w-4 h-4 ${activeTab === 'storage' ? 'text-[#0A66E6]' : 'text-[#526277]'}`} />
                  <span className="font-bold text-sm text-[#142032]">
                    Place disponible sur le Mac
                  </span>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                  disk && disk.freeGb < 25
                    ? 'bg-[#FFE4E6] text-[#BE123C]'
                    : 'bg-[#DCFCE7] text-[#15803D]'
                }`}>
                  {diskStateLabel}
                </span>
              </div>

              <div className="text-xs text-[#526277] mb-2.5 tabular-nums">
                {disk ? (
                  <>
                    <strong className="text-[#142032] font-semibold">
                      {String(disk.freeGb).replace('.', ',')} Go libres
                    </strong>{' '}
                    sur {String(disk.totalGb).replace('.', ',')} Go au total
                  </>
                ) : (
                  'Lecture du disque en cours...'
                )}
              </div>

              <div className="h-2 w-full bg-[#DCE3EC] rounded-full overflow-hidden">
                <div
                  style={{ width: `${disk?.usedPercent || 0}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${
                    disk && disk.freeGb < 25 ? 'bg-[#BE123C]' : 'bg-[#0A66E6]'
                  }`}
                />
              </div>

              <div className="mt-2.5 text-xs font-medium text-[#0A66E6]">
                {safeCachesMb >= 50
                  ? `${formatSpace(safeCachesMb)} de fichiers temporaires récupérables`
                  : 'Gérer les téléchargements et la corbeille'}
              </div>
            </button>
          </div>
        </div>

      </div>
    </header>
  );
}
