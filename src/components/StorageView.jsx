import React, { useState, useEffect } from 'react';
import {
  Trash2,
  Download,
  Sparkles,
  AppWindow,
  AlertTriangle,
  ShieldCheck
} from 'lucide-react';
import { formatSpace } from './Header.jsx';

function describeDownloadItem(file) {
  if (file.isDirectory) {
    return file.name.endsWith('.app') ? 'Application téléchargée' : 'Dossier téléchargé';
  }
  switch (file.ext) {
    case '.dmg':
    case '.pkg':
      return 'Fichier d’installation (souvent inutile une fois l’app installée)';
    case '.zip':
    case '.rar':
    case '.7z':
    case '.tar':
    case '.gz':
      return 'Archive compressée';
    case '.pdf':
      return 'Document PDF';
    case '.mp4':
    case '.mov':
    case '.mkv':
      return 'Vidéo';
    case '.jpg':
    case '.jpeg':
    case '.png':
    case '.heic':
    case '.webp':
      return 'Image ou photo';
    case '.3mf':
    case '.stl':
      return 'Modèle d’impression 3D';
    default:
      return `Fichier (${file.ext})`;
  }
}

export default function StorageView({
  storageData,
  expertMode,
  onEmptyTrash,
  onCleanCaches,
  onCleanDownloads,
  loadingAction
}) {
  const [selectedDownloads, setSelectedDownloads] = useState(new Set());
  const [selectedCaches, setSelectedCaches] = useState(new Set());

  const trash = storageData?.trash || { count: 0, approxMb: 0 };
  const downloads = storageData?.downloads || [];
  const caches = storageData?.caches || [];
  const devCaches = storageData?.devCaches || [];
  const unusedApps = storageData?.unusedApps || [];

  const allSafeCaches = [...caches, ...devCaches].sort((a, b) => b.sizeMb - a.sizeMb);

  // Prune stale selections whenever storageData updates
  useEffect(() => {
    const validDownloadPaths = new Set((storageData?.downloads || []).map(d => d.path));
    const validCachePaths = new Set([
      ...(storageData?.caches || []).map(c => c.path),
      ...(storageData?.devCaches || []).map(c => c.path)
    ]);

    setSelectedDownloads(prev => {
      if (prev.size === 0) return prev;
      const next = new Set(Array.from(prev).filter(p => validDownloadPaths.has(p)));
      return next.size === prev.size ? prev : next;
    });

    setSelectedCaches(prev => {
      if (prev.size === 0) return prev;
      const next = new Set(Array.from(prev).filter(p => validCachePaths.has(p)));
      return next.size === prev.size ? prev : next;
    });
  }, [storageData]);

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
    if (selectedCaches.size === allSafeCaches.length) {
      setSelectedCaches(new Set());
    } else {
      setSelectedCaches(new Set(allSafeCaches.map(c => c.path)));
    }
  };

  const selectedCacheMb = allSafeCaches
    .filter(c => selectedCaches.has(c.path))
    .reduce((sum, c) => sum + c.sizeMb, 0);

  const selectedDlMb = downloads
    .filter(d => selectedDownloads.has(d.path))
    .reduce((sum, d) => sum + d.sizeMb, 0);

  const permissions = storageData?.permissions || { disk: true, downloads: true, caches: true, trash: true };
  const allPermissionsOk = permissions.disk && permissions.downloads && permissions.caches && permissions.trash;

  return (
    <div className="space-y-6">

      {/* Only show permission guidance if macOS blocked access to a folder */}
      {!allPermissionsOk && (
        <div className="surface-card rounded-3xl p-5 border-[#FDE68A] bg-[#FFFBEB] space-y-2">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#B45309]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>macOS demande une autorisation pour lire certains dossiers</span>
          </div>
          <p className="text-xs text-[#78350F] leading-relaxed">
            Ouvrez <strong>Réglages Système</strong> &gt; <strong>Confidentialité et sécurité</strong> &gt;{' '}
            <strong>Accès complet au disque</strong>, puis activez l’application <strong>Terminal</strong>.
          </p>
        </div>
      )}

      {/* 1. SAFE TIER — Fichiers temporaires (aucune perte personnelle) */}
      <div className="surface-card rounded-3xl overflow-hidden">
        <div className="p-6 border-b border-[#E3E9F0] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] bg-[#DCFCE7] px-2.5 py-0.5 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                Sans aucun danger pour vos fichiers personnels
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#142032] pt-1">
                Fichiers temporaires des applications
              </h3>
              <p className="text-sm text-[#526277] leading-relaxed">
                Ce sont des copies provisoires gardées par vos logiciels. Les effacer ne supprime jamais vos photos, documents, mots de passe ou favoris.
              </p>
            </div>

            {allSafeCaches.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSelectAllCaches}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F6F8FB] hover:bg-[#E3E9F0] text-[#142032] border border-[#DCE3EC] transition-colors"
                >
                  {selectedCaches.size === allSafeCaches.length ? 'Tout décocher' : 'Tout cocher'}
                </button>
                {selectedCaches.size > 0 && (
                  <button
                    type="button"
                    onClick={() => onCleanCaches(Array.from(selectedCaches))}
                    disabled={loadingAction}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0A66E6] hover:bg-[#0854BF] text-white transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Effacer ({formatSpace(selectedCacheMb)})
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="divide-y divide-[#E3E9F0]">
          {allSafeCaches.length === 0 ? (
            <div className="p-6 text-sm text-[#526277] text-center">
              Aucun gros dossier de fichiers temporaires à nettoyer pour le moment.
            </div>
          ) : (
            allSafeCaches.map(c => {
              const isSelected = selectedCaches.has(c.path);
              return (
                <div
                  key={c.path}
                  onClick={() => handleToggleCache(c.path)}
                  className={`px-6 py-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#F4F8FE]' : 'hover:bg-[#F6F8FB]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="w-4 h-4 rounded border-[#C5D1E0] text-[#0A66E6] cursor-pointer"
                    />
                    <div className="truncate">
                      <div className="font-bold text-sm text-[#142032] truncate">
                        {c.friendlyName || c.name}
                      </div>
                      <div className="text-xs text-[#526277] mt-0.5 truncate">
                        {c.friendlyHint || 'Données temporaires recréées automatiquement'}
                      </div>
                      {expertMode && (
                        <div className="text-[11px] text-[#526277] font-mono truncate mt-0.5">
                          {c.path}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="font-bold text-sm text-[#142032] tabular-nums shrink-0">
                    {formatSpace(c.sizeMb)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. REVIEW TIER — Téléchargements (déplacés vers la Corbeille, récupérables) */}
      <div className="surface-card rounded-3xl overflow-hidden">
        <div className="p-6 border-b border-[#E3E9F0] space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A66E6] bg-[#E6F0FD] px-2.5 py-0.5 rounded-full">
                <Download className="w-3.5 h-3.5" />
                À vérifier selon vos besoins (récupérable dans la Corbeille)
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#142032] pt-1">
                Fichiers volumineux ou anciens dans Téléchargements
              </h3>
              <p className="text-sm text-[#526277] leading-relaxed">
                Cochez uniquement les fichiers dont vous n’avez plus besoin. Ils seront simplement envoyés dans la Corbeille au cas où vous changeriez d’avis.
              </p>
            </div>

            {downloads.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSelectAllDownloads}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F6F8FB] hover:bg-[#E3E9F0] text-[#142032] border border-[#DCE3EC] transition-colors"
                >
                  {selectedDownloads.size === downloads.length ? 'Tout décocher' : 'Tout cocher'}
                </button>
                {selectedDownloads.size > 0 && (
                  <button
                    type="button"
                    onClick={() => onCleanDownloads(Array.from(selectedDownloads))}
                    disabled={loadingAction}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0A66E6] hover:bg-[#0854BF] text-white transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Mettre à la Corbeille ({formatSpace(selectedDlMb)})
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="divide-y divide-[#E3E9F0] max-h-96 overflow-y-auto">
          {downloads.length === 0 ? (
            <div className="p-6 text-sm text-[#526277] text-center">
              Votre dossier Téléchargements est déjà bien rangé.
            </div>
          ) : (
            downloads.map(file => {
              const isSelected = selectedDownloads.has(file.path);

              return (
                <div
                  key={file.path}
                  onClick={() => handleToggleDownload(file.path)}
                  className={`px-6 py-3.5 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#F4F8FE]' : 'hover:bg-[#F6F8FB]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="w-4 h-4 rounded border-[#C5D1E0] text-[#0A66E6] cursor-pointer"
                    />
                    <div className="truncate">
                      <div className="font-bold text-sm text-[#142032] truncate flex flex-wrap items-center gap-2">
                        <span className="truncate">{file.name}</span>
                        {file.isOld && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1F5F9] text-[#526277]">
                            Plus de 30 jours
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#526277] mt-0.5">
                        {describeDownloadItem(file)} · reçu ou modifié le {file.dateModified}
                      </div>
                    </div>
                  </div>

                  <div className="font-bold text-sm text-[#142032] tabular-nums shrink-0">
                    {formatSpace(file.sizeMb)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. PERMANENT TIER — Corbeille du Mac */}
      <div className="surface-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-[#FFE4E6] text-[#BE123C] shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#142032]">Corbeille du Mac</h3>
            <p className="text-sm text-[#526277] mt-0.5 leading-relaxed">
              {trash.count > 0 ? (
                <>
                  Contient actuellement{' '}
                  <strong className="text-[#142032] tabular-nums">{trash.count}</strong> élément{trash.count > 1 ? 's' : ''}
                  {trash.approxMb > 0 ? ` (environ ${formatSpace(trash.approxMb)})` : ''}. Vider la corbeille libère définitivement cet espace.
                </>
              ) : (
                'Votre corbeille est déjà vide.'
              )}
            </p>
          </div>
        </div>

        {trash.count > 0 && (
          <button
            type="button"
            onClick={onEmptyTrash}
            disabled={loadingAction}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FFE4E6] text-[#BE123C] border border-[#FECDD3] text-sm font-bold shrink-0 transition-colors disabled:opacity-50"
          >
            Vider la corbeille
          </button>
        )}
      </div>

      {/* 4. INFORMATIONAL TIER — Unused Apps */}
      {unusedApps.length > 0 && (
        <div className="surface-card rounded-3xl overflow-hidden">
          <div className="p-6 border-b border-[#E3E9F0] space-y-1">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AppWindow className="w-5 h-5 text-[#526277]" />
                <h3 className="text-base font-bold text-[#142032]">
                  Pour information : logiciels rarement utilisés ({unusedApps.length})
                </h3>
              </div>
            </div>
            <p className="text-sm text-[#526277] leading-relaxed">
              Nous ne les supprimons jamais automatiquement. Si vous reconnaissez un logiciel dont vous ne voulez plus, ouvrez le <strong>Finder</strong> &gt; dossier <strong>Applications</strong> et glissez-le dans la Corbeille.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 p-5">
            {unusedApps.map(app => (
              <div
                key={app.path}
                className="surface-tray rounded-2xl p-3.5 flex items-center justify-between gap-2"
              >
                <div className="truncate">
                  <div className="font-bold text-sm text-[#142032] truncate">{app.name}</div>
                  <div className="text-xs text-[#526277] mt-0.5">{app.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
