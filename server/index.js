// server/index.js
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { getMemoryStats, getDiskStats, getRunningProcesses, getStorageAnalysis } from './sysinfo.js';
import {
  killProcess,
  killMultipleProcesses,
  purgeRam,
  emptyFinderTrash,
  deleteCacheDirectory,
  deleteDownloadFile
} from './cleanup.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = process.env.PORT || 4321;

app.use(cors());
app.use(express.json());

// 1. System stats overview
app.get('/api/system', (req, res) => {
  try {
    const memory = getMemoryStats();
    const disk = getDiskStats();
    res.json({ memory, disk, timestamp: Date.now() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. RAM processes & dormant apps
app.get('/api/ram', (req, res) => {
  try {
    const memory = getMemoryStats();
    const procData = getRunningProcesses();
    res.json({
      memory,
      ...procData,
      timestamp: Date.now()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Kill processes
app.post('/api/ram/kill', (req, res) => {
  try {
    const { pids, force } = req.body;
    if (!Array.isArray(pids) || pids.length === 0) {
      return res.status(400).json({ error: 'Liste de PIDs requise' });
    }
    const results = killMultipleProcesses(pids, force);
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Purge RAM
app.post('/api/ram/purge', (req, res) => {
  try {
    const result = purgeRam();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Storage analysis
app.get('/api/storage', (req, res) => {
  try {
    const disk = getDiskStats();
    const force = req.query.force === 'true';
    const storageData = getStorageAnalysis(force);
    res.json({
      disk,
      ...storageData,
      timestamp: Date.now()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Empty Trash
app.post('/api/storage/empty-trash', (req, res) => {
  try {
    const result = emptyFinderTrash();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Clean Caches
app.post('/api/storage/clean-caches', (req, res) => {
  try {
    const { paths } = req.body;
    if (!Array.isArray(paths)) {
      return res.status(400).json({ error: 'Liste de chemins de caches requise' });
    }
    const results = paths.map(p => ({ path: p, ...deleteCacheDirectory(p) }));
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Clean Downloads
app.post('/api/storage/clean-downloads', (req, res) => {
  try {
    const { paths } = req.body;
    if (!Array.isArray(paths)) {
      return res.status(400).json({ error: 'Liste de fichiers requise' });
    }
    const results = paths.map(p => ({ path: p, ...deleteDownloadFile(p) }));
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve frontend static build if available
const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`🚀 Serveur Mac Dashboard actif sur http://localhost:${PORT}`);
});
