// server/sysinfo.js
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  categorizeProcess,
  isProcessProtected,
  isAppDormant,
  CATEGORIES
} from './categorizer.js';
import {
  DEV_CACHE_TARGETS,
  ALLOWED_DEV_CACHE_PATHS,
  isProtectedCachePath
} from './cleanup.js';

const execFileAsync = promisify(execFile);
const fsp = fs.promises;
const homeDir = os.homedir();

async function runCmd(bin, args = [], timeoutMs = 3000) {
  const { stdout } = await execFileAsync(bin, args, {
    timeout: timeoutMs,
    maxBuffer: 8 * 1024 * 1024
  });
  return stdout;
}

async function runCmdAllowPartial(bin, args = [], timeoutMs = 4000) {
  try {
    const { stdout } = await execFileAsync(bin, args, {
      timeout: timeoutMs,
      maxBuffer: 8 * 1024 * 1024
    });
    return stdout || '';
  } catch (err) {
    if (err && typeof err.stdout === 'string') {
      return err.stdout;
    }
    return '';
  }
}

export async function getMemoryStats() {
  const [memsizeRaw, vmOutput] = await Promise.all([
    runCmd('sysctl', ['-n', 'hw.memsize'], 2000),
    runCmd('vm_stat', [], 2000)
  ]);

  const totalMem = parseInt(memsizeRaw.trim(), 10);
  if (!Number.isFinite(totalMem) || totalMem <= 0) {
    throw new Error('Impossible de lire la capacité mémoire totale (hw.memsize)');
  }

  let pageSize = 16384;
  const pageSizeMatch = vmOutput.match(/page size of (\d+) bytes/);
  if (pageSizeMatch) pageSize = parseInt(pageSizeMatch[1], 10);

  const parsePages = (pattern) => {
    const match = vmOutput.match(new RegExp(pattern + ':\\s+(\\d+)\\.'));
    return match ? parseInt(match[1], 10) * pageSize : 0;
  };

  const freeBytes = parsePages('Pages free') + parsePages('Pages speculative');
  const activeBytes = parsePages('Pages active');
  const inactiveBytes = parsePages('Pages inactive');
  const wiredBytes = parsePages('Pages wired down');
  const compressedBytes = parsePages('Pages occupied by compressor');
  const purgeableBytes = parsePages('Pages purgeable');
  const anonymousBytes = parsePages('Anonymous pages');
  const fileBackedBytes = parsePages('File-backed pages');

  // Activity Monitor formula on macOS:
  // App Memory = Anonymous - Purgeable
  // Memory Used = App Memory + Wired + Compressed
  // Cached Files = File-backed + Purgeable
  const hasAnonymousMetric = anonymousBytes > 0;
  const appBytes = hasAnonymousMetric
    ? Math.max(0, anonymousBytes - purgeableBytes)
    : Math.max(0, activeBytes - purgeableBytes);
  const cachedBytes = fileBackedBytes > 0
    ? fileBackedBytes + purgeableBytes
    : inactiveBytes + purgeableBytes;

  const usedBytes = Math.min(totalMem, appBytes + wiredBytes + compressedBytes);
  const availableBytes = Math.max(0, totalMem - usedBytes);
  const usedPercent = Math.min(100, Math.max(0, Math.round((usedBytes / totalMem) * 100)));

  const toGb = (bytes) => +(bytes / (1024 ** 3)).toFixed(2);

  return {
    totalBytes: totalMem,
    totalGb: toGb(totalMem),
    usedBytes,
    usedGb: toGb(usedBytes),
    availableBytes,
    availableGb: toGb(availableBytes),
    freeBytes,
    freeGb: toGb(freeBytes),
    appGb: toGb(appBytes),
    cachedGb: toGb(cachedBytes),
    activeGb: toGb(activeBytes),
    inactiveGb: toGb(inactiveBytes),
    wiredGb: toGb(wiredBytes),
    compressedGb: toGb(compressedBytes),
    purgeableGb: toGb(purgeableBytes),
    usedPercent
  };
}

export async function getDiskStats() {
  const s = await fsp.statfs(homeDir);
  const totalBytes = s.blocks * s.bsize;
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
    throw new Error('Impossible de lire les statistiques du volume APFS');
  }
  const freeBytes = s.bavail * s.bsize;
  const usedBytes = Math.max(0, totalBytes - freeBytes);
  const usedPercent = Math.min(100, Math.max(0, Math.round((usedBytes / totalBytes) * 100)));

  return {
    totalGb: +(totalBytes / (1024 ** 3)).toFixed(1),
    usedGb: +(usedBytes / (1024 ** 3)).toFixed(1),
    freeGb: +(freeBytes / (1024 ** 3)).toFixed(1),
    usedPercent
  };
}

async function getLsAppMap() {
  const lsMap = new Map();
  let frontmostApp = '';
  let frontmostPid = null;

  try {
    const rawLs = await runCmd('lsappinfo', ['list'], 2500);
    const entries = rawLs.split(/\n(?=\s*\d+\)\s+")/);

    for (const entry of entries) {
      const nameMatch = entry.match(/^\s*\d+\)\s+"([^"]+)"/);
      const pidMatch = entry.match(/\bpid\s*=\s*(\d+)/);
      if (!nameMatch || !pidMatch) continue;

      const pid = parseInt(pidMatch[1], 10);
      const appName = nameMatch[1];
      const bundleMatch = entry.match(/bundleID="([^"]+)"/);
      const bundlePathMatch = entry.match(/bundle path="([^"]+)"/);
      const typeMatch = entry.match(/type="([^"]+)"/);
      const isInFront = entry.includes('(in front)');

      if (isInFront) {
        frontmostApp = appName;
        frontmostPid = pid;
      }

      lsMap.set(pid, {
        name: appName,
        bundleId: bundleMatch ? bundleMatch[1] : '',
        bundlePath: bundlePathMatch ? bundlePathMatch[1] : '',
        type: typeMatch ? typeMatch[1] : '',
        isInFront
      });
    }
  } catch {
    // Fallback gracefully to ps-only metadata if lsappinfo is unavailable
  }

  return { lsMap, frontmostApp, frontmostPid };
}

export async function getRunningProcesses() {
  const [{ lsMap, frontmostApp, frontmostPid }, psOutput] = await Promise.all([
    getLsAppMap(),
    runCmd('ps', ['-axo', 'pid,ppid,rss,%cpu,comm'], 3000)
  ]);

  const psLines = psOutput.trim().split('\n').slice(1);
  const rawList = [];

  for (const line of psLines) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5) continue;

    const pid = parseInt(parts[0], 10);
    const ppid = parseInt(parts[1], 10);
    const rssKb = parseInt(parts[2], 10);
    const cpu = parseFloat(parts[3]) || 0;
    const comm = parts.slice(4).join(' ');

    if (!Number.isInteger(pid) || !Number.isFinite(rssKb)) continue;

    // Keep processes >= 15 MB to maintain clarity and UI responsiveness
    const ramMb = +(rssKb / 1024).toFixed(1);
    if (ramMb < 15) continue;

    const baseName = path.basename(comm);
    const lsInfo = lsMap.get(pid);
    const displayName = lsInfo?.name || baseName;
    const bundleId = lsInfo?.bundleId || '';
    const bundlePath = lsInfo?.bundlePath || '';
    const category = categorizeProcess(displayName, comm, bundleId);
    const isProtected = isProcessProtected({
      pid,
      name: displayName,
      comm,
      bundleId,
      category
    });

    const isFrontmost =
      (frontmostPid !== null && pid === frontmostPid) ||
      Boolean(lsInfo?.isInFront) ||
      (Boolean(frontmostApp) && frontmostApp.toLowerCase() === displayName.toLowerCase());

    rawList.push({
      pid,
      ppid,
      name: displayName,
      comm,
      bundleId,
      bundlePath,
      ramMb,
      cpu,
      category,
      isProtected,
      isFrontmost,
      type: lsInfo?.type || 'Background'
    });
  }

  // Aggregate processes + helpers per real user Application (.app bundle) for non-technical view
  const appGroups = new Map();
  for (const proc of rawList) {
    if (proc.category === 'system') continue;

    const appBundleMatch = proc.comm.match(
      /^(\/(?:Applications|System\/Applications|System\/Volumes\/Preboot\/Cryptexes\/App\/System\/Applications|Users\/[^/]+\/Applications)\/[^/]+\.app)(?:\/|$)/i
    );
    const lsInfo = lsMap.get(proc.pid);
    const isForeground = lsInfo?.type === 'Foreground';

    if (!appBundleMatch && !isForeground) continue;

    const bundleRoot = appBundleMatch
      ? appBundleMatch[1]
      : (lsInfo?.bundlePath || `pid:${proc.pid}`);
    const groupKey = bundleRoot.toLowerCase();

    const cleanBundleTitle = appBundleMatch
      ? path.basename(appBundleMatch[1]).replace(/\.app$/i, '')
      : proc.name;

    if (!appGroups.has(groupKey)) {
      appGroups.set(groupKey, {
        key: groupKey,
        bundleRoot,
        fallbackName: cleanBundleTitle,
        mainProc: null,
        ramMb: 0,
        cpu: 0,
        processCount: 0,
        isProtected: false,
        isFrontmost: false
      });
    }

    const group = appGroups.get(groupKey);
    group.ramMb = +(group.ramMb + proc.ramMb).toFixed(1);
    group.cpu = +(group.cpu + proc.cpu).toFixed(1);
    group.processCount += 1;
    if (proc.isProtected) group.isProtected = true;
    if (proc.isFrontmost) group.isFrontmost = true;

    // Pick the primary GUI process (not Helper/Renderer)
    const currentBest = group.mainProc;
    const isCandidateForeground = lsInfo?.type === 'Foreground';
    const isCurrentForeground = currentBest ? lsMap.get(currentBest.pid)?.type === 'Foreground' : false;

    if (
      !currentBest ||
      (isCandidateForeground && !isCurrentForeground) ||
      (isCandidateForeground === isCurrentForeground && proc.comm.length < currentBest.comm.length)
    ) {
      group.mainProc = proc;
    }
  }

  const userApps = [];
  const dormantApps = [];

  for (const group of appGroups.values()) {
    const main = group.mainProc;
    if (!main) continue;

    const lsMain = lsMap.get(main.pid);
    const appName = lsMain?.name || group.fallbackName || main.name;
    const isDormant =
      !group.isProtected &&
      !group.isFrontmost &&
      !(frontmostApp && appName.toLowerCase() === frontmostApp.toLowerCase()) &&
      group.cpu < 1.5 &&
      group.ramMb >= 45;

    const appEntry = {
      pid: main.pid,
      name: appName,
      bundleId: main.bundleId || lsMain?.bundleId || '',
      category: main.category,
      categoryLabel: CATEGORIES[main.category]?.label || CATEGORIES.other.label,
      ramMb: group.ramMb,
      cpu: group.cpu,
      processCount: group.processCount,
      isProtected: group.isProtected,
      isFrontmost: group.isFrontmost,
      isDormant
    };

    userApps.push(appEntry);
    if (isDormant) {
      dormantApps.push({
        ...appEntry,
        dormantReason: `Ouverte en arrière-plan sans activité (${group.ramMb} Mo)`
      });
    }
  }

  userApps.sort((a, b) => b.ramMb - a.ramMb);
  dormantApps.sort((a, b) => b.ramMb - a.ramMb);

  const dormantMainPids = new Set(dormantApps.map(a => a.pid));
  for (const proc of rawList) {
    proc.isDormant = dormantMainPids.has(proc.pid) || isAppDormant(proc, frontmostApp);
    if (proc.isDormant) {
      proc.dormantReason = `Inactif en arrière-plan (${proc.cpu}% CPU, ${proc.ramMb} Mo)`;
    }
  }

  rawList.sort((a, b) => b.ramMb - a.ramMb);

  const grouped = {};
  for (const key of Object.keys(CATEGORIES)) {
    grouped[key] = {
      meta: CATEGORIES[key],
      totalRamMb: 0,
      count: 0,
      processes: []
    };
  }

  for (const proc of rawList) {
    const catKey = grouped[proc.category] ? proc.category : 'other';
    grouped[catKey].processes.push(proc);
    grouped[catKey].totalRamMb = +(grouped[catKey].totalRamMb + proc.ramMb).toFixed(1);
    grouped[catKey].count += 1;
  }

  return {
    all: rawList,
    userApps,
    grouped,
    dormantApps,
    dormantCount: dormantApps.length,
    dormantRamTotalMb: +(dormantApps.reduce((sum, p) => sum + p.ramMb, 0)).toFixed(1),
    frontmostApp
  };
}

const FRIENDLY_CACHE_MAP = {
  homebrew: {
    label: 'Anciens installeurs Homebrew',
    hint: 'Anciennes archives déjà installées, supprimables sans danger'
  },
  google: {
    label: 'Fichiers temporaires Google Chrome',
    hint: 'Images web en cache (vos favoris et mots de passe restent intacts)'
  },
  'com.google.chrome': {
    label: 'Fichiers temporaires Google Chrome',
    hint: 'Images web en cache (vos favoris et mots de passe restent intacts)'
  },
  firefox: {
    label: 'Fichiers temporaires Firefox',
    hint: 'Pages mises en cache (vos favoris et mots de passe restent intacts)'
  },
  'org.mozilla.firefox': {
    label: 'Fichiers temporaires Firefox',
    hint: 'Pages mises en cache (vos favoris et mots de passe restent intacts)'
  },
  'com.spotify.client': {
    label: 'Musiques en cache Spotify',
    hint: 'Morceaux gardés en mémoire tampon (vos playlists sont conservées)'
  },
  'com.bambulab.bambu-studio': {
    label: 'Fichiers temporaires Bambu Studio',
    hint: 'Aperçus temporaires recréés automatiquement'
  },
  'com.tinyspeck.slackmacgap': {
    label: 'Fichiers temporaires Slack',
    hint: 'Images mises en cache (vos conversations ne sont pas touchées)'
  },
  'com.hnc.discord': {
    label: 'Fichiers temporaires Discord',
    hint: 'Médias mis en cache (votre compte et vos messages restent intacts)'
  },
  'company.thebrowser.browser': {
    label: 'Fichiers temporaires navigateur Arc',
    hint: 'Images web en cache (vos espaces et favoris sont conservés)'
  }
};

function describeCacheFolder(rawName, isDev = false) {
  const lower = (rawName || '').toLowerCase().trim();
  if (FRIENDLY_CACHE_MAP[lower]) {
    return FRIENDLY_CACHE_MAP[lower];
  }

  if (isDev) {
    return {
      label: rawName,
      hint: 'Fichiers temporaires techniques recréés automatiquement (aucun document personnel touché)'
    };
  }

  let pretty = rawName;
  if (rawName.includes('.')) {
    const segments = rawName.split('.').filter(Boolean);
    const tail = segments[segments.length - 1] || rawName;
    pretty = tail
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  return {
    label: `Fichiers temporaires ${pretty}`,
    hint: 'Données temporaires recréées toutes seules (vos documents et mots de passe ne sont pas touchés)'
  };
}

function parseDuOutputKbMap(duOutput) {
  const sizeMap = new Map();
  if (!duOutput) return sizeMap;

  for (const line of duOutput.split('\n')) {
    if (!line.trim()) continue;
    const tabIdx = line.indexOf('\t');
    if (tabIdx === -1) continue;
    const kb = parseInt(line.slice(0, tabIdx).trim(), 10);
    const itemPath = line.slice(tabIdx + 1).trim();
    if (Number.isFinite(kb) && itemPath) {
      sizeMap.set(path.resolve(itemPath), kb);
    }
  }
  return sizeMap;
}

let cachedStorageData = null;
let lastStorageScanTime = 0;
let inFlightStoragePromise = null;

export function invalidateStorageCache() {
  cachedStorageData = null;
  lastStorageScanTime = 0;
}

async function performStorageScan() {
  const result = {
    permissions: {
      disk: true,
      downloads: false,
      caches: false,
      trash: false
    },
    trash: { count: 0, approxMb: 0, path: path.join(homeDir, '.Trash') },
    caches: [],
    downloads: [],
    unusedApps: [],
    devCaches: []
  };

  // 1. Trash inspection (direct ~/.Trash first for speed + size, AppleScript Finder fallback)
  const trashDir = path.join(homeDir, '.Trash');
  try {
    const trashEntries = await fsp.readdir(trashDir);
    const visibleTrash = trashEntries.filter(f => f !== '.DS_Store' && f !== '.localized');
    result.trash.count = visibleTrash.length;
    result.permissions.trash = true;

    if (visibleTrash.length > 0) {
      const duTrash = await runCmdAllowPartial('du', ['-sk', trashDir], 2500);
      const kb = parseInt((duTrash.split(/\s+/)[0] || '0'), 10);
      if (Number.isFinite(kb) && kb > 0) {
        result.trash.approxMb = +(kb / 1024).toFixed(1);
      }
    }
  } catch {
    try {
      const trashCountOut = await runCmd(
        'osascript',
        ['-e', 'tell application "Finder" to count items in trash'],
        2500
      );
      result.trash.count = parseInt(trashCountOut.trim(), 10) || 0;
      result.permissions.trash = true;
    } catch {
      result.permissions.trash = false;
    }
  }

  // 2. Downloads directory (files + accurate folder sizes)
  try {
    const dlPath = path.join(homeDir, 'Downloads');
    const items = await fsp.readdir(dlPath);
    result.permissions.downloads = true;
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const statEntries = await Promise.all(
      items
        .filter(item => !item.startsWith('.'))
        .map(async (item) => {
          const fullPath = path.join(dlPath, item);
          try {
            const stat = await fsp.lstat(fullPath);
            if (stat.isSymbolicLink()) return null;
            return { item, fullPath, stat };
          } catch {
            return null;
          }
        })
    );

    const validEntries = statEntries.filter(Boolean);
    const directoryPaths = validEntries
      .filter(e => e.stat.isDirectory())
      .map(e => e.fullPath);

    let dirSizesKb = new Map();
    if (directoryPaths.length > 0) {
      const duDirs = await runCmdAllowPartial('du', ['-sk', ...directoryPaths], 4500);
      dirSizesKb = parseDuOutputKbMap(duDirs);
    }

    for (const { item, fullPath, stat } of validEntries) {
      const isDirectory = stat.isDirectory();
      const sizeMb = isDirectory
        ? +(((dirSizesKb.get(path.resolve(fullPath)) || 0) / 1024)).toFixed(1)
        : +(stat.size / (1024 * 1024)).toFixed(1);

      const isOld = stat.mtimeMs < thirtyDaysAgo;
      const isLarge = sizeMb >= 50;

      if (isOld || isLarge || sizeMb > 1) {
        const rawExt = path.extname(item).toLowerCase();
        result.downloads.push({
          name: item,
          path: fullPath,
          sizeMb,
          isLarge,
          isOld,
          isDirectory,
          dateModified: stat.mtime.toLocaleDateString('fr-FR'),
          ext: rawExt || (isDirectory ? 'dossier' : 'fichier')
        });
      }
    }

    result.downloads.sort((a, b) => b.sizeMb - a.sizeMb);
  } catch {
    result.permissions.downloads = false;
  }

  // 3. User Caches in ~/Library/Caches (excluding dev caches to avoid duplicates)
  try {
    const cacheDir = path.join(homeDir, 'Library/Caches');
    const dirEntries = await fsp.readdir(cacheDir, { withFileTypes: true });
    result.permissions.caches = true;

    const cacheSubdirs = dirEntries
      .filter(d => !d.name.startsWith('.') && d.isDirectory() && !d.isSymbolicLink())
      .map(d => path.join(cacheDir, d.name))
      .filter(
        fullPath =>
          !ALLOWED_DEV_CACHE_PATHS.has(path.resolve(fullPath)) &&
          !isProtectedCachePath(fullPath)
      );

    if (cacheSubdirs.length > 0) {
      const duRaw = await runCmdAllowPartial('du', ['-sk', ...cacheSubdirs], 5000);
      const sizeMap = parseDuOutputKbMap(duRaw);

      for (const [resolvedPath, kb] of sizeMap.entries()) {
        const mb = +(kb / 1024).toFixed(1);
        if (mb >= 50) {
          const folderName = path.basename(resolvedPath);
          const friendly = describeCacheFolder(folderName, false);
          result.caches.push({
            name: folderName,
            friendlyName: friendly.label,
            friendlyHint: friendly.hint,
            path: resolvedPath,
            sizeMb: mb,
            safeToClean: true
          });
        }
      }
      result.caches.sort((a, b) => b.sizeMb - a.sizeMb);
    }
  } catch {
    result.permissions.caches = false;
  }

  // 4. Developer Caches (npm _cacache, Xcode DerivedData, CocoaPods, Yarn)
  try {
    const existingDevTargets = [];
    for (const target of DEV_CACHE_TARGETS) {
      try {
        const stat = await fsp.lstat(target.path);
        if (stat.isDirectory() && !stat.isSymbolicLink()) {
          existingDevTargets.push(target);
        }
      } catch {
        // Target directory not installed on this machine
      }
    }

    if (existingDevTargets.length > 0) {
      const duDev = await runCmdAllowPartial(
        'du',
        ['-sk', ...existingDevTargets.map(t => t.path)],
        4500
      );
      const devSizeMap = parseDuOutputKbMap(duDev);

      for (const target of existingDevTargets) {
        const kb = devSizeMap.get(target.path) || 0;
        const mb = +(kb / 1024).toFixed(1);
        if (mb >= 10) {
          const friendly = describeCacheFolder(target.name, true);
          result.devCaches.push({
            name: target.name,
            friendlyName: friendly.label,
            friendlyHint: friendly.hint,
            path: target.path,
            sizeMb: mb,
            safeToClean: true
          });
        }
      }
      result.devCaches.sort((a, b) => b.sizeMb - a.sizeMb);
    }
  } catch {
    // Ignore optional developer cache errors
  }

  // 5. Unused Applications in /Applications (keyed by kMDItemFSName + running apps filter)
  try {
    const appsDir = '/Applications';
    const [{ lsMap }, dirFiles] = await Promise.all([
      getLsAppMap(),
      fsp.readdir(appsDir)
    ]);

    const runningAppNames = new Set();
    const runningBundlePaths = new Set();
    for (const info of lsMap.values()) {
      if (info.name) runningAppNames.add(info.name.toLowerCase());
      if (info.bundlePath) runningBundlePaths.add(path.resolve(info.bundlePath));
    }

    const appFiles = dirFiles.filter(f => f.endsWith('.app'));
    const fullAppPaths = appFiles.map(f => path.join(appsDir, f));

    const mdlsMap = new Map();
    if (fullAppPaths.length > 0) {
      const mdlsOut = await runCmdAllowPartial(
        'mdls',
        ['-name', 'kMDItemFSName', '-name', 'kMDItemLastUsedDate', ...fullAppPaths],
        4000
      );

      let currentFsName = null;
      for (const line of mdlsOut.split('\n')) {
        const fsNameMatch = line.match(/^kMDItemFSName\s*=\s*"([^"]+)"/);
        if (fsNameMatch) {
          currentFsName = fsNameMatch[1];
          continue;
        }
        const dateMatch = line.match(/^kMDItemLastUsedDate\s*=\s*(.+)$/);
        if (dateMatch && currentFsName) {
          mdlsMap.set(currentFsName, dateMatch[1].trim());
          currentFsName = null;
        }
      }
    }

    for (const app of appFiles) {
      const full = path.join(appsDir, app);
      const appTitle = app.replace(/\.app$/i, '');

      // Never mark a currently running application as unused
      if (
        runningAppNames.has(appTitle.toLowerCase()) ||
        runningBundlePaths.has(path.resolve(full))
      ) {
        continue;
      }

      const dateStr = mdlsMap.get(app);
      let isUnused = false;
      let label = '';
      let daysAgo = 0;

      if (dateStr === '(null)') {
        isUnused = true;
        label = 'Jamais ouvert';
        daysAgo = 999;
      } else if (dateStr) {
        const parsedDate = new Date(dateStr);
        if (!Number.isNaN(parsedDate.getTime())) {
          daysAgo = Math.round((Date.now() - parsedDate.getTime()) / (1000 * 60 * 60 * 24));
          if (daysAgo >= 30) {
            isUnused = true;
            label = `Inutilisé depuis ${daysAgo} jours`;
          }
        }
      } else {
        // Fallback when Spotlight metadata is unavailable for this bundle
        try {
          const stat = await fsp.stat(full);
          const lastTouchMs = Math.max(stat.atimeMs || 0, stat.mtimeMs || 0);
          if (lastTouchMs > 0) {
            daysAgo = Math.round((Date.now() - lastTouchMs) / (1000 * 60 * 60 * 24));
            if (daysAgo >= 60) {
              isUnused = true;
              label = `Aucune activité récente (${daysAgo} jours)`;
            }
          }
        } catch {
          // Skip inaccessible bundle
        }
      }

      if (isUnused) {
        result.unusedApps.push({
          name: appTitle,
          path: full,
          label,
          daysAgo
        });
      }
    }

    result.unusedApps.sort((a, b) => b.daysAgo - a.daysAgo);
  } catch {
    // Ignore /Applications scan error if restricted
  }

  cachedStorageData = result;
  lastStorageScanTime = Date.now();
  return result;
}

export async function getStorageAnalysis(force = false) {
  const now = Date.now();
  if (!force && cachedStorageData && now - lastStorageScanTime < 25000) {
    return cachedStorageData;
  }

  if (inFlightStoragePromise) {
    return inFlightStoragePromise;
  }

  inFlightStoragePromise = performStorageScan().finally(() => {
    inFlightStoragePromise = null;
  });

  return inFlightStoragePromise;
}
