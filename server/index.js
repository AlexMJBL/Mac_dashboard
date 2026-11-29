// server/index.js
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import {
  getMemoryStats,
  getDiskStats,
  getRunningProcesses,
  getStorageAnalysis,
  invalidateStorageCache
} from './sysinfo.js';
import {
  killMultipleProcesses,
  purgeRam,
  emptyFinderTrash,
  deleteCacheDirectory,
  deleteDownloadFile
} from './cleanup.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = Number(process.env.PORT) || 4321;
const HOST = '127.0.0.1';

const ALLOWED_ORIGINS = new Set([
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origine non autorisée par la politique locale'));
    }
  })
);

// Reject cross-origin state-mutating requests (anti-CSRF drive-by protection)
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    const origin = req.headers.origin;
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return res.status(403).json({ error: 'Requête refusée : origine externe non autorisée' });
    }
  }
  return next();
});

app.use(express.json({ limit: '256kb' }));

// 1. System stats overview
app.get('/api/system', async (req, res) => {
  try {
    const [memory, disk] = await Promise.all([getMemoryStats(), getDiskStats()]);
    res.json({ memory, disk, timestamp: Date.now() });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur de lecture système' });
  }
});

// 2. RAM processes & dormant apps (includes lightweight disk summary to avoid duplicate polling)
app.get('/api/ram', async (req, res) => {
  try {
    const [memory, disk, procData] = await Promise.all([
      getMemoryStats(),
      getDiskStats(),
      getRunningProcesses()
    ]);
    res.json({
      memory,
      disk,
      ...procData,
      timestamp: Date.now()
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur lors de la lecture mémoire' });
  }
});

// 3. Kill processes
app.post('/api/ram/kill', async (req, res) => {
  try {
    const { pids, force } = req.body || {};
    if (!Array.isArray(pids) || pids.length === 0) {
      return res.status(400).json({ error: 'Liste de PIDs requise' });
    }
    const results = await killMultipleProcesses(pids, Boolean(force));
    return res.json({ results });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erreur lors de la fermeture des processus' });
  }
});

// 4. Purge RAM
app.post('/api/ram/purge', async (req, res) => {
  try {
    const result = await purgeRam();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur lors de la purge mémoire' });
  }
});

// 5. Storage analysis
app.get('/api/storage', async (req, res) => {
  try {
    const force = req.query.force === 'true';
    const [disk, storageData] = await Promise.all([
      getDiskStats(),
      getStorageAnalysis(force)
    ]);
    res.json({
      disk,
      ...storageData,
      timestamp: Date.now()
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur lors de l\'analyse du stockage' });
  }
});

// 6. Empty Trash
app.post('/api/storage/empty-trash', async (req, res) => {
  try {
    const result = await emptyFinderTrash();
    if (result.success) {
      invalidateStorageCache();
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur lors de la vidange de la corbeille' });
  }
});

// 7. Clean Caches (User Caches + Developer Caches)
app.post('/api/storage/clean-caches', async (req, res) => {
  try {
    const { paths } = req.body || {};
    if (!Array.isArray(paths) || paths.length === 0) {
      return res.status(400).json({ error: 'Liste de chemins de caches requise' });
    }
    const results = await Promise.all(
      paths.map(async (p) => ({ path: p, ...(await deleteCacheDirectory(p)) }))
    );
    if (results.some(r => r.success)) {
      invalidateStorageCache();
    }
    return res.json({ results });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erreur lors du nettoyage des caches' });
  }
});

// 8. Clean Downloads (moves to ~/.Trash by default)
app.post('/api/storage/clean-downloads', async (req, res) => {
  try {
    const { paths, moveToTrash = true } = req.body || {};
    if (!Array.isArray(paths) || paths.length === 0) {
      return res.status(400).json({ error: 'Liste de fichiers requise' });
    }
    const results = await Promise.all(
      paths.map(async (p) => ({ path: p, ...(await deleteDownloadFile(p, Boolean(moveToTrash))) }))
    );
    if (results.some(r => r.success)) {
      invalidateStorageCache();
    }
    return res.json({ results });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erreur lors du nettoyage des téléchargements' });
  }
});

// Error handler for CORS rejections or malformed JSON
app.use((err, req, res, next) => {
  if (err) {
    return res.status(403).json({ error: err.message || 'Requête invalide' });
  }
  return next();
});

// Serve frontend static build if available
const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`[Mac Dashboard] Serveur actif sur http://${HOST}:${PORT}`);
});
