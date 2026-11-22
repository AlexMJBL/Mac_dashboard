import React, { useState, useEffect, useRef } from 'react';
import Header from './components/Header.jsx';
import RamView from './components/RamView.jsx';
import StorageView from './components/StorageView.jsx';
import CleanModal from './components/CleanModal.jsx';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('ram');
  const [systemData, setSystemData] = useState(null);
  const [ramData, setRamData] = useState(null);
  const [storageData, setStorageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingAction, setLoadingAction] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedPids, setSelectedPids] = useState(new Set());
  const [toast, setToast] = useState(null);
  const [modalConfig, setModalConfig] = useState({ isOpen: false });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  const fetchSystemData = async () => {
    try {
      const res = await fetch('/api/system');
      if (res.ok) {
        const data = await res.json();
        setSystemData(data);
      }
    } catch (err) {
      console.error('Error fetching system data:', err);
    }
  };

  const fetchRamData = async () => {
    try {
      const res = await fetch('/api/ram');
      if (res.ok) {
        const data = await res.json();
        setRamData(data);
        if (data.memory) {
          setSystemData(prev => ({ ...prev, memory: data.memory }));
        }
      }
    } catch (err) {
      console.error('Error fetching RAM data:', err);
    }
  };

  const fetchStorageData = async (force = false) => {
    try {
      const res = await fetch(`/api/storage${force ? '?force=true' : ''}`);
      if (res.ok) {
        const data = await res.json();
        setStorageData(data);
        if (data.disk) {
          setSystemData(prev => ({ ...prev, disk: data.disk }));
        }
      }
    } catch (err) {
      console.error('Error fetching Storage data:', err);
    }
  };

  const refreshAll = async () => {
    setLoading(true);
    await Promise.all([
      fetchSystemData(),
      activeTab === 'ram' ? fetchRamData() : fetchStorageData(true)
    ]);
    setLoading(false);
  };

  // Initial load
  useEffect(() => {
    refreshAll();
  }, [activeTab]);

  // Polling for real-time memory monitor (RAM only, to prevent disk thrashing)
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchSystemData();
      if (activeTab === 'ram') {
        fetchRamData();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [autoRefresh, activeTab]);

  // Actions: Kill processes
  const handleKillProcesses = (pids = []) => {
    if (pids.length === 0) return;
    const procs = (ramData?.all || []).filter(p => pids.includes(p.pid));
    const items = procs.map(p => ({ name: p.name, detail: `${p.ramMb} Mo (PID ${p.pid})` }));
    const totalMb = procs.reduce((sum, p) => sum + p.ramMb, 0).toFixed(1);

    setModalConfig({
      isOpen: true,
      title: `Fermer ${pids.length} application(s) ?`,
      description: `Vous vous apprêtez à fermer ces applications pour libérer environ ${totalMb} Mo de RAM.`,
      items,
      confirmLabel: `Fermer (${totalMb} Mo libérés)`,
      confirmVariant: 'danger',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/ram/kill', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pids })
          });
          const result = await res.json();
          setModalConfig({ isOpen: false });
          setSelectedPids(new Set());
          showToast(`${pids.length} application(s) fermée(s), RAM libérée !`);
          fetchRamData();
        } catch (err) {
          showToast(err.message || 'Erreur lors de la fermeture', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  // Actions: Purge RAM
  const handlePurgeRam = async () => {
    setLoadingAction(true);
    try {
      const res = await fetch('/api/ram/purge', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast('Mémoire inactive purgée avec succès !');
      } else {
        showToast(data.error || 'Purge effectuée (mode standard)', 'info');
      }
      fetchRamData();
    } catch (err) {
      showToast('Erreur lors de la purge de mémoire', 'error');
    } finally {
      setLoadingAction(false);
    }
  };

  // Actions: Empty Trash
  const handleEmptyTrash = () => {
    const count = storageData?.trash?.count || 0;
    setModalConfig({
      isOpen: true,
      title: 'Vider la corbeille ?',
      description: `Cette action supprimera définitivement les ${count} éléments présents dans la corbeille de votre Mac.`,
      items: [{ name: 'Corbeille système', detail: `${count} fichiers` }],
      confirmLabel: 'Vider définitivement',
      confirmVariant: 'danger',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/storage/empty-trash', { method: 'POST' });
          const data = await res.json();
          setModalConfig({ isOpen: false });
          if (data.success) {
            showToast('Corbeille vidée avec succès !');
          } else {
            showToast(data.error || 'Erreur lors de la vidange', 'error');
          }
          fetchStorageData();
        } catch (err) {
          showToast('Erreur lors de la vidange de la corbeille', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  // Actions: Clean Caches
  const handleCleanCaches = (paths = []) => {
    if (paths.length === 0) return;
    const items = (storageData?.caches || [])
      .filter(c => paths.includes(c.path))
      .map(c => ({ name: c.name, detail: `${c.sizeMb} Mo` }));
    const totalMb = (storageData?.caches || [])
      .filter(c => paths.includes(c.path))
      .reduce((sum, c) => sum + c.sizeMb, 0).toFixed(1);

    setModalConfig({
      isOpen: true,
      title: `Vider ${paths.length} cache(s) d'application ?`,
      description: `Les données temporaires sélectionnées seront purgées pour récupérer environ ${totalMb} Mo d'espace disque.`,
      items,
      confirmLabel: `Vider les caches (${totalMb} Mo)`,
      confirmVariant: 'danger',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/storage/clean-caches', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paths })
          });
          setModalConfig({ isOpen: false });
          showToast(`${paths.length} cache(s) nettoyé(s) avec succès !`);
          fetchStorageData();
        } catch (err) {
          showToast('Erreur lors du nettoyage des caches', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  // Actions: Clean Downloads
  const handleCleanDownloads = (paths = []) => {
    if (paths.length === 0) return;
    const items = (storageData?.downloads || [])
      .filter(d => paths.includes(d.path))
      .map(d => ({ name: d.name, detail: `${d.sizeMb} Mo` }));
    const totalMb = (storageData?.downloads || [])
      .filter(d => paths.includes(d.path))
      .reduce((sum, d) => sum + d.sizeMb, 0);
    const totalGb = (totalMb / 1024).toFixed(2);

    setModalConfig({
      isOpen: true,
      title: `Supprimer ${paths.length} téléchargement(s) ?`,
      description: `Ces fichiers d'installation volumineux seront définitivement supprimés, libérant ${totalGb} Go (${totalMb.toFixed(0)} Mo).`,
      items,
      confirmLabel: `Supprimer définitivement (${totalGb} Go)`,
      confirmVariant: 'danger',
      onConfirm: async () => {
        setLoadingAction(true);
        try {
          const res = await fetch('/api/storage/clean-downloads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paths })
          });
          setModalConfig({ isOpen: false });
          showToast(`${paths.length} fichier(s) supprimé(s), ${totalGb} Go récupérés !`);
          fetchStorageData();
        } catch (err) {
          showToast('Erreur lors de la suppression', 'error');
        } finally {
          setLoadingAction(false);
        }
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 flex flex-col">
      
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce-in">
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : toast.type === 'info'
              ? 'bg-blue-950/90 border-blue-500/40 text-blue-200'
              : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
          }`}>
            {toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-400" />
            ) : toast.type === 'info' ? (
              <Info className="w-5 h-5 text-blue-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            )}
            <span className="text-xs font-semibold">{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 hover:opacity-75">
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
        items={modalConfig.items}
        confirmLabel={modalConfig.confirmLabel}
        confirmVariant={modalConfig.confirmVariant}
        loading={loadingAction}
      />

      {/* Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        autoRefresh={autoRefresh}
        setAutoRefresh={setAutoRefresh}
        onRefresh={refreshAll}
        loading={loading}
        systemData={systemData}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6">
        {activeTab === 'ram' ? (
          <RamView
            ramData={ramData}
            selectedPids={selectedPids}
            setSelectedPids={setSelectedPids}
            onKillProcesses={handleKillProcesses}
            onPurgeRam={handlePurgeRam}
            loadingAction={loadingAction}
          />
        ) : (
          <StorageView
            storageData={storageData}
            onEmptyTrash={handleEmptyTrash}
            onCleanCaches={handleCleanCaches}
            onCleanDownloads={handleCleanDownloads}
            loadingAction={loadingAction}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-4 px-6 text-center text-xs text-slate-500">
        Mac Memory & Storage Dashboard · Exécution locale sécurisée · Conçu pour macOS
      </footer>
    </div>
  );
}
