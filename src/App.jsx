import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header, { formatSpace } from './components/Header.jsx';
import RamView from './components/RamView.jsx';
import StorageView from './components/StorageView.jsx';
import CleanModal from './components/CleanModal.jsx';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('ram');
  const [expertMode, setExpertMode] = useState(false);
  const [ramData, setRamData] = useState(null);
  const [storageData, setStorageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingAction, setLoadingAction] = useState(false);
  const [selectedPids, setSelectedPids] = useState(new Set());
  const [toast, setToast] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [modalConfig, setModalConfig] = useState({ isOpen: false });
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchRamData = useCallback(async () => {
    try {
      const res = await fetch('/api/ram');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Erreur (${res.status})`);
      }
      setRamData(data);
      setApiError(null);

      const activePids = new Set((data.all || []).map(p => p.pid));
      setSelectedPids(prev => {
        if (prev.size === 0) return prev;
        const next = new Set(Array.from(prev).filter(pid => activePids.has(pid)));
        return next.size === prev.size ? prev : next;
      });
    } catch {
      setApiError('L’assistant local n’est pas démarré. Double-cliquez sur « Ouvrir Assistant Mac.command » pour le relancer.');
    }
  }, []);

  const fetchStorageData = useCallback(async (force = false) => {
    try {
      const res = await fetch(`/api/storage${force ? '?force=true' : ''}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Erreur (${res.status})`);
      }
      setStorageData(data);
      setApiError(null);
    } catch {
      setApiError('Impossible de lire l’espace disque. Vérifiez que l’assistant est bien ouvert.');
    }
  }, []);

  const refreshAll = useCallback(async (forceStorage = false) => {
    setLoading(true);
    await Promise.all([fetchRamData(), fetchStorageData(forceStorage)]);
    setLoading(false);
  }, [fetchRamData, fetchStorageData]);

  // Initial load: fetch both RAM and Storage so the Hero diagnosis is complete immediately
  useEffect(() => {
    refreshAll(false);
  }, [refreshAll]);

  // Quiet background refresh of live memory & open apps every 4 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchRamData();
    }, 4000);
    return () => clearInterval(interval);
  }, [fetchRamData]);

  const summarizeBatchResult = (results, successSingular, successPlural) => {
    const list = Array.isArray(results) ? results : [];
    const okCount = list.filter(r => r.success).length;
    const failed = list.filter(r => !r.success);

    if (okCount > 0 && failed.length === 0) {
      showToast(okCount > 1 ? `${okCount} ${successPlural}` : `1 ${successSingular}`, 'success');
    } else if (okCount > 0 && failed.length > 0) {
      showToast(
        `${okCount} effectué(s), ${failed.length} ignoré(s) (${failed[0].error || 'élément protégé'})`,
        'info'
      );
    } else {
      showToast(failed[0]?.error || 'L’action n’a pas pu être effectuée', 'error');
    }
  };

  // 1-Click Safe Clean (Hero CTA): closes idle apps + clears temporary caches (never touches Downloads or Trash)
  const handleQuickSafeClean = () => {
    const dormantApps = ramData?.dormantApps || [];
    const safeCaches = [
      ...(storageData?.caches || []),
      ...(storageData?.devCaches || [])
    ];

    if (dormantApps.length === 0 && safeCaches.length === 0) return;

    const previewItems = [
      ...dormantApps.map(a => ({
        name: `Quitter ${a.name}`,
        detail: formatSpace(a.ramMb)
      })),
      ...safeCaches.map(c => ({
        name: c.friendlyName || c.name,
        detail: formatSpace(c.sizeMb)
      }))
    ];

    setModalConfig({
      isOpen: true,
      title: 'Lancer le ménage sans risque ?',
      description: 'Cette action ferme uniquement les applications inutilisées en arrière-plan et efface les fichiers temporaires qui se recréent tout seuls.',
      safetyNote: 'Vos documents, photos, téléchargements, favoris et mots de passe restent tous intacts.',
      items: previewItems,
      confirmLabel: 'Lancer le ménage maintenant',
      confirmVariant: 'primary',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const requests = [];
          if (dormantApps.length > 0) {
            requests.push(
              fetch('/api/ram/kill', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pids: dormantApps.map(a => a.pid) })
              }).then(r => r.json())
            );
          }
          if (safeCaches.length > 0) {
            requests.push(
              fetch('/api/storage/clean-caches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paths: safeCaches.map(c => c.path) })
              }).then(r => r.json())
            );
          }

          await Promise.all(requests);
          setModalConfig({ isOpen: false });
          setSelectedPids(new Set());
          showToast('Ménage sans risque terminé avec succès.', 'success');
          await refreshAll(true);
        } catch (err) {
          showToast(err.message || 'Une erreur est survenue pendant le ménage', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  // Quit applications
  const handleKillProcesses = (pids = []) => {
    if (pids.length === 0) return;
    const pool = ramData?.userApps?.length ? ramData.userApps : (ramData?.all || []);
    const matched = pool.filter(p => pids.includes(p.pid));
    const items = matched.map(p => ({ name: p.name, detail: formatSpace(p.ramMb) }));

    setModalConfig({
      isOpen: true,
      title: pids.length > 1 ? `Quitter ces ${pids.length} applications ?` : `Quitter ${items[0]?.name || 'cette application'} ?`,
      description: 'L’application se fermera normalement. Si vous aviez un document ouvert non enregistré, macOS vous proposera de le sauvegarder.',
      safetyNote: 'Vous pourrez rouvrir ces applications à tout moment depuis le Dock.',
      items,
      confirmLabel: pids.length > 1 ? `Quitter les ${pids.length} applications` : 'Quitter l’application',
      confirmVariant: 'primary',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/ram/kill', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pids })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Impossible de quitter l’application');
          }
          setModalConfig({ isOpen: false });
          setSelectedPids(new Set());
          summarizeBatchResult(data.results, 'application fermée', 'applications fermées');
          await fetchRamData();
        } catch (err) {
          showToast(err.message || 'Erreur lors de la fermeture', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  // Purge RAM (only shown in Expert Mode)
  const handlePurgeRam = async () => {
    setLoadingAction(true);
    try {
      const res = await fetch('/api/ram/purge', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Cache mémoire purgé.', 'success');
      } else {
        showToast(data.error || 'Cette commande avancée nécessite un mot de passe administrateur (sudo).', 'info');
      }
      await fetchRamData();
    } catch (err) {
      showToast(err.message || 'Erreur lors de la purge mémoire', 'error');
    } finally {
      setLoadingAction(false);
    }
  };

  // Empty Trash (Permanent)
  const handleEmptyTrash = () => {
    const count = storageData?.trash?.count || 0;
    const approxMb = storageData?.trash?.approxMb || 0;
    const detail = approxMb > 0 ? `${count} élément(s) · ~${formatSpace(approxMb)}` : `${count} élément(s)`;

    setModalConfig({
      isOpen: true,
      title: 'Vider définitivement la Corbeille ?',
      description: 'Assurez-vous de ne plus avoir besoin des fichiers actuellement dans la Corbeille : une fois vidée, ils ne pourront plus être récupérés.',
      safetyNote: null,
      items: [{ name: 'Contenu de la Corbeille du Mac', detail }],
      confirmLabel: 'Vider la Corbeille',
      confirmVariant: 'danger',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/storage/empty-trash', { method: 'POST' });
          const data = await res.json();
          setModalConfig({ isOpen: false });
          if (res.ok && data.success) {
            showToast('La Corbeille a été vidée.', 'success');
          } else {
            showToast(data.error || 'Impossible de vider la Corbeille', 'error');
          }
          await fetchStorageData(true);
        } catch (err) {
          showToast(err.message || 'Erreur lors de la vidange de la Corbeille', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  // Clean Caches
  const handleCleanCaches = (paths = []) => {
    if (paths.length === 0) return;
    const combinedCaches = [
      ...(storageData?.caches || []),
      ...(storageData?.devCaches || [])
    ];
    const matched = combinedCaches.filter(c => paths.includes(c.path));
    const items = matched.map(c => ({
      name: c.friendlyName || c.name,
      detail: formatSpace(c.sizeMb)
    }));
    const totalMb = matched.reduce((sum, c) => sum + c.sizeMb, 0);

    setModalConfig({
      isOpen: true,
      title: 'Effacer ces fichiers temporaires ?',
      description: `Vous allez libérer environ ${formatSpace(totalMb)}. Les applications recréeront automatiquement ce dont elles ont besoin.`,
      safetyNote: 'Aucun document personnel, mot de passe ou favori n’est supprimé.',
      items,
      confirmLabel: `Effacer (${formatSpace(totalMb)})`,
      confirmVariant: 'primary',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/storage/clean-caches', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paths })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Erreur lors du nettoyage');
          }
          setModalConfig({ isOpen: false });
          summarizeBatchResult(
            data.results,
            'dossier temporaire nettoyé',
            'dossiers temporaires nettoyés'
          );
          await fetchStorageData(true);
        } catch (err) {
          showToast(err.message || 'Erreur lors du nettoyage', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  // Move Downloads to Trash
  const handleCleanDownloads = (paths = []) => {
    if (paths.length === 0) return;
    const matched = (storageData?.downloads || []).filter(d => paths.includes(d.path));
    const items = matched.map(d => ({ name: d.name, detail: formatSpace(d.sizeMb) }));
    const totalMb = matched.reduce((sum, d) => sum + d.sizeMb, 0);

    setModalConfig({
      isOpen: true,
      title: `Mettre ${paths.length} élément${paths.length > 1 ? 's' : ''} à la Corbeille ?`,
      description: `Ces éléments (${formatSpace(totalMb)}) vont être déplacés dans la Corbeille du Mac.`,
      safetyNote: 'En cas d’erreur, ouvrez simplement la Corbeille dans le Dock et faites « Remettre ».',
      items,
      confirmLabel: `Mettre à la Corbeille (${formatSpace(totalMb)})`,
      confirmVariant: 'primary',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/storage/clean-downloads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paths, moveToTrash: true })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Impossible de déplacer les fichiers');
          }
          setModalConfig({ isOpen: false });
          summarizeBatchResult(
            data.results,
            'fichier envoyé dans la Corbeille',
            'fichiers envoyés dans la Corbeille'
          );
          await fetchStorageData(true);
        } catch (err) {
          showToast(err.message || 'Erreur lors du déplacement vers la Corbeille', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#EEF2F6] text-[#142032] flex flex-col">

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-toast max-w-md">
          <div className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl shadow-lg border bg-white ${
            toast.type === 'error'
              ? 'border-[#FECDD3] text-[#BE123C]'
              : toast.type === 'info'
              ? 'border-[#BFDBFE] text-[#1E40AF]'
              : 'border-[#BBF7D0] text-[#15803D]'
          }`}>
            {toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="w-5 h-5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            )}
            <span className="text-sm font-semibold text-[#142032]">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 text-[#526277] hover:text-[#142032]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <CleanModal
        isOpen={modalConfig.isOpen}
        onClose={() => setModalConfig({ isOpen: false })}
        onConfirm={modalConfig.onConfirm}
        title={modalConfig.title}
        description={modalConfig.description}
        safetyNote={modalConfig.safetyNote}
        items={modalConfig.items}
        confirmLabel={modalConfig.confirmLabel}
        confirmVariant={modalConfig.confirmVariant}
        loading={loadingAction}
      />

      {/* Header + Hero Diagnostic */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        expertMode={expertMode}
        setExpertMode={setExpertMode}
        onRefresh={() => refreshAll(true)}
        loading={loading}
        loadingAction={loadingAction}
        ramData={ramData}
        storageData={storageData}
        onQuickSafeClean={handleQuickSafeClean}
      />

      {/* Friendly Connection Alert if server stopped */}
      {apiError && (
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="p-4 rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{apiError}</span>
            </div>
            <button
              type="button"
              onClick={() => refreshAll(true)}
              className="px-4 py-1.5 rounded-xl bg-white hover:bg-[#FFE4E6] text-[#9F1239] border border-[#FECDD3] text-xs font-bold shrink-0"
            >
              Réessayer
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-4">
        {activeTab === 'ram' ? (
          <RamView
            ramData={ramData}
            expertMode={expertMode}
            selectedPids={selectedPids}
            setSelectedPids={setSelectedPids}
            onKillProcesses={handleKillProcesses}
            onPurgeRam={handlePurgeRam}
            loadingAction={loadingAction}
          />
        ) : (
          <StorageView
            storageData={storageData}
            expertMode={expertMode}
            onEmptyTrash={handleEmptyTrash}
            onCleanCaches={handleCleanCaches}
            onCleanDownloads={handleCleanDownloads}
            loadingAction={loadingAction}
          />
        )}
      </main>

      <footer className="py-6 px-4 text-center text-xs text-[#526277]">
        Fonctionne à 100 % sur votre Mac, sans connexion internet requise ni envoi de données.
      </footer>
    </div>
  );
}
