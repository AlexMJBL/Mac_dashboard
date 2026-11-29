// server/cleanup.js
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { isProcessProtected } from './categorizer.js';

const execFileAsync = promisify(execFile);
const fsp = fs.promises;

const homeDir = os.homedir();
export const allowedCacheRoot = path.resolve(homeDir, 'Library/Caches');
export const allowedDownloadsRoot = path.resolve(homeDir, 'Downloads');
const trashRoot = path.resolve(homeDir, '.Trash');

export const DEV_CACHE_TARGETS = [
  { name: 'Cache npm', rel: '.npm/_cacache' },
  { name: 'Xcode DerivedData', rel: 'Library/Developer/Xcode/DerivedData' },
  { name: 'Cache CocoaPods', rel: 'Library/Caches/CocoaPods' },
  { name: 'Cache Yarn', rel: 'Library/Caches/Yarn' }
].map(target => ({
  ...target,
  path: path.resolve(homeDir, target.rel)
}));

export const ALLOWED_DEV_CACHE_PATHS = new Set(DEV_CACHE_TARGETS.map(t => t.path));

export const PROTECTED_CACHE_NAMES = new Set([
  'com.google.antigravity',
  'com.google.antigravity.shipit',
  'antigravity',
  'cloudkit',
  'geoservices',
  'familycircle',
  'passkit'
]);

export function isProtectedCachePath(candidatePath) {
  if (!candidatePath || typeof candidatePath !== 'string') return true;
  const baseName = path.basename(path.resolve(candidatePath)).toLowerCase();
  return (
    PROTECTED_CACHE_NAMES.has(baseName) ||
    baseName.includes('antigravity') ||
    baseName.startsWith('com.apple.')
  );
}

export function isStrictSubpath(parentDir, candidatePath) {
  if (!parentDir || !candidatePath || typeof candidatePath !== 'string') return false;
  const parentResolved = path.resolve(parentDir);
  const candidateResolved = path.resolve(candidatePath);
  const rel = path.relative(parentResolved, candidateResolved);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export async function killProcess(pid, force = false) {
  const parsedPid = Number(pid);
  if (!Number.isInteger(parsedPid) || parsedPid <= 1) {
    return { success: false, error: 'PID invalide ou réservé au système' };
  }

  try {
    const { stdout } = await execFileAsync('ps', ['-p', String(parsedPid), '-o', 'comm='], {
      timeout: 2000
    });
    const comm = stdout.trim();
    if (!comm) {
      return { success: false, error: `Processus introuvable (PID ${parsedPid})` };
    }

    const baseName = path.basename(comm);

    if (isProcessProtected({ pid: parsedPid, name: baseName, comm })) {
      return {
        success: false,
        error: `Le processus '${baseName}' (PID ${parsedPid}) est protégé par le système.`
      };
    }

    if (!force) {
      // Attempt native macOS graceful application quit (Cmd+Q equivalent) so unsaved documents prompt to save
      try {
        const { stdout: lsOut } = await execFileAsync(
          'lsappinfo',
          ['info', '-only', 'bundleID', String(parsedPid)],
          { timeout: 1500 }
        );
        const bundleMatch = lsOut.match(/bundleID="([A-Za-z0-9._-]+)"/);
        if (bundleMatch && bundleMatch[1]) {
          const safeBundleId = bundleMatch[1];
          await execFileAsync(
            'osascript',
            [
              '-e',
              'ignoring application responses',
              '-e',
              `tell application id "${safeBundleId}" to quit`,
              '-e',
              'end ignoring'
            ],
            { timeout: 2000 }
          );
          await delay(350);
          return { success: true, message: `Fermeture demandée à ${baseName}` };
        }
      } catch {
        // Fall back to SIGTERM for non-GUI processes
      }

      process.kill(parsedPid, 'SIGTERM');
      // Wait briefly to confirm graceful shutdown without escalating to SIGKILL
      for (let i = 0; i < 2; i++) {
        await delay(150);
        try {
          process.kill(parsedPid, 0);
        } catch {
          return { success: true, message: `${baseName} fermé proprement` };
        }
      }
      return { success: true, message: `Signal de fermeture envoyé à ${baseName}` };
    }

    process.kill(parsedPid, 'SIGKILL');
    return { success: true, message: `Processus ${baseName} (PID ${parsedPid}) arrêté de force` };
  } catch (err) {
    if (err && err.code === 'ESRCH') {
      return { success: true, message: `Processus (PID ${parsedPid}) déjà terminé` };
    }
    return { success: false, error: err.message || 'Impossible d\'arrêter le processus' };
  }
}

export async function killMultipleProcesses(pids = [], force = false) {
  return Promise.all(
    pids.map(async (pid) => ({
      pid,
      ...(await killProcess(pid, force))
    }))
  );
}

export async function purgeRam() {
  try {
    await execFileAsync('/usr/sbin/purge', [], { timeout: 5000 });
    return { success: true, message: 'Mémoire inactive purgée par macOS' };
  } catch {
    return {
      success: false,
      error: 'La commande native /usr/sbin/purge requiert des privilèges administrateur (sudo purge).'
    };
  }
}

export async function emptyFinderTrash() {
  try {
    await execFileAsync('osascript', ['-e', 'tell application "Finder" to empty trash'], {
      timeout: 8000
    });
    return { success: true, message: 'Corbeille vidée avec succès' };
  } catch (err) {
    return { success: false, error: err.message || 'Erreur lors de la vidange de la corbeille' };
  }
}

export async function deleteCacheDirectory(targetPath) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) {
    return { success: false, error: 'Chemin de cache invalide' };
  }

  try {
    const resolved = path.resolve(targetPath);
    const isDirectUserCache =
      isStrictSubpath(allowedCacheRoot, resolved) &&
      path.dirname(resolved) === allowedCacheRoot;
    const isAllowedDevCache = ALLOWED_DEV_CACHE_PATHS.has(resolved);

    if (!isDirectUserCache && !isAllowedDevCache) {
      return { success: false, error: 'Chemin non autorisé pour la suppression de cache' };
    }

    if (isProtectedCachePath(resolved)) {
      return {
        success: false,
        error: `Le cache '${path.basename(resolved)}' est protégé pour préserver la session Antigravity active.`
      };
    }

    let stat;
    try {
      stat = await fsp.lstat(resolved);
    } catch {
      return { success: false, error: 'Dossier de cache introuvable' };
    }

    if (stat.isSymbolicLink()) {
      return { success: false, error: 'Suppression refusée : la cible est un lien symbolique' };
    }

    if (!stat.isDirectory()) {
      return { success: false, error: 'La cible de cache n\'est pas un dossier' };
    }

    await fsp.rm(resolved, { recursive: true, force: true });
    await fsp.mkdir(resolved, { recursive: true });
    return { success: true, message: `Cache ${path.basename(resolved)} vidé` };
  } catch (err) {
    return { success: false, error: err.message || 'Erreur lors du nettoyage du cache' };
  }
}

async function buildUniqueTrashDestination(fileName) {
  await fsp.mkdir(trashRoot, { recursive: true });
  let candidate = path.join(trashRoot, fileName);
  try {
    await fsp.lstat(candidate);
    const parsed = path.parse(fileName);
    candidate = path.join(trashRoot, `${parsed.name} (${Date.now()})${parsed.ext}`);
  } catch {
    // Destination is free
  }
  return candidate;
}

export async function deleteDownloadFile(targetPath, moveToTrash = true) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) {
    return { success: false, error: 'Chemin de fichier invalide' };
  }

  try {
    const resolved = path.resolve(targetPath);
    const isDirectDownloadChild =
      isStrictSubpath(allowedDownloadsRoot, resolved) &&
      path.dirname(resolved) === allowedDownloadsRoot;

    if (!isDirectDownloadChild) {
      return { success: false, error: 'Chemin non autorisé hors du dossier Téléchargements' };
    }

    // Ensure parent directory itself was not swapped with an external symlink
    const [realDownloadsDir, realParentDir] = await Promise.all([
      fsp.realpath(allowedDownloadsRoot),
      fsp.realpath(path.dirname(resolved))
    ]);
    if (realDownloadsDir !== realParentDir) {
      return { success: false, error: 'Chemin parent non conforme (lien symbolique externe détecté)' };
    }

    let stat;
    try {
      stat = await fsp.lstat(resolved);
    } catch {
      return { success: false, error: 'Fichier introuvable' };
    }

    const baseName = path.basename(resolved);

    // Never follow symlinks: unlink the link entry itself
    if (stat.isSymbolicLink()) {
      await fsp.unlink(resolved);
      return { success: true, message: `Lien symbolique ${baseName} supprimé` };
    }

    if (moveToTrash) {
      const trashDest = await buildUniqueTrashDestination(baseName);
      try {
        await fsp.rename(resolved, trashDest);
      } catch (renameErr) {
        if (renameErr && renameErr.code === 'EXDEV') {
          await fsp.cp(resolved, trashDest, { recursive: true });
          await fsp.rm(resolved, { recursive: true, force: true });
        } else {
          throw renameErr;
        }
      }
      return { success: true, movedToTrash: true, message: `${baseName} déplacé vers la Corbeille` };
    }

    if (stat.isDirectory()) {
      await fsp.rm(resolved, { recursive: true, force: true });
    } else {
      await fsp.unlink(resolved);
    }
    return { success: true, movedToTrash: false, message: `${baseName} supprimé définitivement` };
  } catch (err) {
    return { success: false, error: err.message || 'Erreur lors de la suppression' };
  }
}
