import React, { useState } from 'react';
import {
  HardDrive,
  Trash2,
  Download,
  FolderArchive,
  AppWindow,
  AlertTriangle,
  CheckCircle,
  FileBox,
  ExternalLink,
  Sparkles,
  Layers,
  CheckSquare,
  Square
} from 'lucide-react';

export default function StorageView({
  storageData,
  onEmptyTrash,
  onCleanCaches,
  onCleanDownloads,
  loadingAction
}) {
  const [selectedDownloads, setSelectedDownloads] = useState(new Set());
  const [selectedCaches, setSelectedCaches] = useState(new Set());

  const disk = storageData?.disk;
  const trash = storageData?.trash || { count: 0 };
  const downloads = storageData?.downloads || [];
  const caches = storageData?.caches || [];
  const unusedApps = storageData?.unusedApps || [];
  const devCaches = storageData?.devCaches || [];

  const handleToggleDownload = (filePath) => {
    setSelectedDownloads(prev => {
      const next = new Set(prev);
      if (next.has(filePath)) next.delete(filePath);
      else next.add(filePath);
      return next;
    });
  };

  const handleSelectAllDownloads = () => {
    if (selectedDownloads.size === downloads.length) {
      setSelectedDownloads(new Set());
    } else {
      setSelectedDownloads(new Set(downloads.map(d => d.path)));
    }
  };

  const handleToggleCache = (cachePath) => {
    setSelectedCaches(prev => {
      const next = new Set(prev);
      if (next.has(cachePath)) next.delete(cachePath);
      else next.add(cachePath);
      return next;
    });
  };

  const handleSelectAllCaches = () => {
    if (selectedCaches.size === caches.length) {
      setSelectedCaches(new Set());
    } else {
      setSelectedCaches(new Set(caches.map(c => c.path)));
    }
  };

  // Compute selected space in MB
  const selectedDlMb = downloads
    .filter(d => selectedDownloads.has(d.path))
    .reduce((sum, d) => sum + d.sizeMb, 0);

  const selectedCacheMb = caches
    .filter(c => selectedCaches.has(c.path))
    .reduce((sum, c) => sum + c.sizeMb, 0);

  const totalSelectedMb = selectedDlMb + selectedCacheMb;
  const totalSelectedGb = (totalSelectedMb / 1024).toFixed(2);

  const permissions = storageData?.permissions || { disk: true, downloads: true, caches: true, trash: true };
  const allPermissionsOk = permissions.disk && permissions.downloads && permissions.caches && permissions.trash;

  return (
    <div className="space-y-6">

      {/* 1. Permissions & Access Status Banner */}
      <div className={`p-4 rounded-2xl border transition-all ${
        allPermissionsOk
          ? 'bg-slate-900/60 border-slate-800'
          : 'bg-amber-500/10 border-amber-500/30'
      }`}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${allPermissionsOk ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-xs text-white flex items-center gap-2">
                <span>Accès au stockage système macOS</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                  allPermissionsOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {allPermissionsOk ? 'Tous les accès autorisés' : 'Accès partiel détecté'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-x-4 gap-y-1">
                <span>SSD APFS : <strong className="text-emerald-400">Connecté</strong></span>
                <span>Téléchargements : <strong className={permissions.downloads ? 'text-emerald-400' : 'text-amber-400'}>{permissions.downloads ? 'Accessible' : 'Restreint'}</strong></span>
                <span>Caches ~/Library : <strong className={permissions.caches ? 'text-emerald-400' : 'text-amber-400'}>{permissions.caches ? 'Accessible' : 'Restreint'}</strong></span>
                <span>Corbeille Finder : <strong className={permissions.trash ? 'text-emerald-400' : 'text-amber-400'}>{permissions.trash ? 'Accessible' : 'Restreint'}</strong></span>
              </div>
            </div>
          </div>

          <details className="text-xs text-slate-400 self-end sm:self-auto cursor-pointer">
            <summary className="hover:text-slate-200 select-none">Besoin d'aide sur les accès ?</summary>
            <div className="mt-2 p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-[11px] text-slate-300 space-y-1">
              <p>Sur macOS (Sequoia / Sonoma), si certains dossiers restent inaccessibles :</p>
              <ol className="list-decimal pl-4 space-y-0.5 text-slate-400">
                <li>Ouvrez <strong>Réglages Système</strong> &gt; <strong>Confidentialité et sécurité</strong></li>
                <li>Cliquez sur <strong>Accès complet au disque</strong></li>
                <li>Ajoutez ou activez l'application <strong>Terminal</strong> (ou votre IDE).</li>
              </ol>
            </div>
          </details>
        </div>
      </div>

      {/* 2. Disk Status Overview */}
      <div className="glass-card p-6 rounded-2xl border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl ${
              disk?.usedPercent > 80 ? 'bg-rose-500/20 text-rose-400' : 'bg-cyan-500/20 text-cyan-400'
            }`}>
              <HardDrive className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white">Disque SSD Principal (Macintosh HD)</h2>
                {disk?.freeGb < 30 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Espace saturé ({disk?.usedPercent}%)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Espace libre actuel : <strong className="text-emerald-400 font-mono font-semibold">{disk?.freeGb || 0} Go</strong> sur {disk?.totalGb || 0} Go
              </p>
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold font-mono text-white">{disk?.usedGb || 0}</span>
            <span className="text-sm font-medium text-slate-400">/ {disk?.totalGb || 0} Go occupés</span>
          </div>
        </div>

        {/* Disk Visual Progress Bar */}
        <div className="h-4 w-full bg-slate-800/90 rounded-full overflow-hidden p-0.5 border border-slate-700/50">
          <div
            style={{ width: `${disk?.usedPercent || 0}%` }}
            className={`h-full rounded-full transition-all duration-700 ${
              disk?.usedPercent > 85
                ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                : 'bg-gradient-to-r from-cyan-500 to-blue-600'
            }`}
          />
        </div>
      </div>

      {/* 2. Cleaning Recommendations Header & Selection Bar */}
      {totalSelectedMb > 0 && (
        <div className="glass-panel p-4 rounded-2xl border border-purple-500/40 bg-purple-500/10 flex flex-col sm:flex-row items-center justify-between gap-4 sticky top-20 z-20">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-white">
                Prêt pour le grand ménage
              </div>
              <div className="text-xs text-purple-200">
                Vous allez libérer <strong className="font-mono text-white text-sm">{totalSelectedGb} Go</strong> ({totalSelectedMb.toFixed(0)} Mo) d'espace disque.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedDownloads.size > 0 && (
              <button
                onClick={() => onCleanDownloads(Array.from(selectedDownloads))}
                disabled={loadingAction}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-lg shadow-purple-500/20 flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Supprimer {selectedDownloads.size} téléchargement(s)
              </button>
            )}

            {selectedCaches.size > 0 && (
              <button
                onClick={() => onCleanCaches(Array.from(selectedCaches))}
                disabled={loadingAction}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-lg shadow-cyan-500/20 flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Vider {selectedCaches.size} cache(s)
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Section: Corbeille */}
      <div className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/20">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">Corbeille macOS</h3>
            <p className="text-xs text-slate-400">
              {trash.count > 0 ? (
                <>Contient actuellement <strong className="text-rose-400 font-mono">{trash.count}</strong> élément{trash.count > 1 ? 's' : ''} en attente de suppression définitive.</>
              ) : (
                <span className="text-emerald-400">Votre corbeille est vide.</span>
              )}
            </p>
          </div>
        </div>

        {trash.count > 0 && (
          <button
            onClick={onEmptyTrash}
            disabled={loadingAction}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md shadow-rose-600/20 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Vider la corbeille ({trash.count})
          </button>
        )}
      </div>

      {/* 4. Section: Téléchargements Volumineux ou Anciens */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/20">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">
                Dossier Téléchargements (Gros fichiers & anciens)
              </h3>
              <p className="text-xs text-slate-400">
                Fichiers d'installation (.dmg, .pkg, .zip) volumineux ou datant de plus de 30 jours
              </p>
            </div>
          </div>

          {downloads.length > 0 && (
            <button
              onClick={handleSelectAllDownloads}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            >
              {selectedDownloads.size === downloads.length ? 'Tout désélectionner' : 'Tout sélectionner'}
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-800/60 max-h-96 overflow-y-auto">
          {downloads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Aucun gros fichier ou ancien téléchargement détecté.
            </div>
          ) : (
            downloads.map(file => {
              const isSelected = selectedDownloads.has(file.path);
              const sizeGb = (file.sizeMb / 1024).toFixed(1);

              return (
                <div
                  key={file.path}
                  onClick={() => handleToggleDownload(file.path)}
                  className={`px-5 py-3 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                    isSelected ? 'bg-amber-500/10' : 'hover:bg-slate-800/30'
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
                      <div className="font-semibold text-slate-200 truncate flex items-center gap-2">
                        {file.name}
                        {file.isLarge && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] bg-rose-500/20 text-rose-300 font-medium">
                            Volumineux
                          </span>
                        )}
                        {file.isOld && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-slate-400 font-medium">
                            &gt; 30 jours
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        Modifié le {file.dateModified} · {file.ext}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 pl-4 font-mono shrink-0">
                    <span className={`font-bold ${file.sizeMb > 1024 ? 'text-rose-400 text-sm' : 'text-slate-300'}`}>
                      {file.sizeMb > 1024 ? `${sizeGb} Go` : `${file.sizeMb} Mo`}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 5. Section: Caches d'Applications Réinitialisables */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/20">
              <FolderArchive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">
                Caches d'Applications (~/Library/Caches)
              </h3>
              <p className="text-xs text-slate-400">
                Fichiers temporaires des navigateurs, outils et IDE qui peuvent être recréés automatiquement
              </p>
            </div>
          </div>

          {caches.length > 0 && (
            <button
              onClick={handleSelectAllCaches}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            >
              {selectedCaches.size === caches.length ? 'Tout désélectionner' : 'Tout sélectionner'}
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-800/60 max-h-80 overflow-y-auto">
          {caches.map(c => {
            const isSelected = selectedCaches.has(c.path);
            return (
              <div
                key={c.path}
                onClick={() => handleToggleCache(c.path)}
                className={`px-5 py-2.5 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                  isSelected ? 'bg-cyan-500/10' : 'hover:bg-slate-800/30'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {}}
                    className="rounded border-slate-700 text-cyan-500 focus:ring-cyan-500/30 bg-slate-800 cursor-pointer"
                  />
                  <div className="truncate">
                    <span className="font-semibold text-slate-200">{c.name}</span>
                    <span className="text-slate-500 font-mono text-[11px] block truncate">{c.path}</span>
                  </div>
                </div>

                <div className="font-mono font-bold text-cyan-400 pl-4 shrink-0">
                  {c.sizeMb > 1024 ? `${(c.sizeMb / 1024).toFixed(1)} Go` : `${c.sizeMb} Mo`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Section: Applications Installées Jamais ou Peu Utilisées */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-400 border border-purple-500/20">
              <AppWindow className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">
                Applications Jamais ou Rarement Utilisées
              </h3>
              <p className="text-xs text-slate-400">
                Détectées dans /Applications avec leur dernière date d'ouverture enregistrée par macOS
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-purple-400 bg-purple-500/10 px-2 py-1 rounded-md border border-purple-500/20">
            {unusedApps.length} trouvée(s)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-4 max-h-80 overflow-y-auto">
          {unusedApps.map(app => (
            <div
              key={app.path}
              className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between"
            >
              <div className="truncate min-w-0 pr-2">
                <div className="font-semibold text-xs text-slate-200 truncate">{app.name}</div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                  <span className={`inline-block w-1.5 h-1.5 rounded-full ${
                    app.daysAgo > 60 ? 'bg-amber-400' : 'bg-slate-500'
                  }`} />
                  {app.label}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
