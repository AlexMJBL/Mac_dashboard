// server/cleanup.js
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { SYSTEM_WHITELIST } from './categorizer.js';

const homeDir = os.homedir();
const allowedCacheRoot = path.join(homeDir, 'Library/Caches');
const allowedDownloadsRoot = path.join(homeDir, 'Downloads');

export function killProcess(pid, force = false) {
  if (!pid || pid <= 1) {
    return { success: false, error: 'PID invalide ou système' };
  }

  try {
    const comm = execSync(`ps -p ${pid} -o comm=`, { stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
    const baseName = path.basename(comm).toLowerCase();

    // Safety whitelist check
    if (SYSTEM_WHITELIST.has(baseName)) {
      return {
        success: false,
        error: `Le processus '${baseName}' est protégé par le système pour éviter tout crash.`
      };
    }

    // Try graceful quit first if not forced
    if (!force) {
      try {
        process.kill(pid, 'SIGTERM');
        return { success: true, message: `Signal d'arrêt propre envoyé à ${baseName} (PID ${pid})` };
      } catch (e) {
        // Fall back to SIGKILL
      }
    }

    process.kill(pid, 'SIGKILL');
    return { success: true, message: `Processus ${baseName} (PID ${pid}) arrêté avec succès` };
  } catch (err) {
    return { success: false, error: err.message || 'Impossible d\'arrêter le processus' };
  }
}

export function killMultipleProcesses(pids = [], force = false) {
  const results = [];
  for (const pid of pids) {
    results.push({ pid, ...killProcess(pid, force) });
  }
  return results;
}

export function purgeRam() {
  try {
    // macOS purge command
    execSync('purge', { timeout: 4000, stdio: ['pipe', 'pipe', 'ignore'] });
    return { success: true, message: 'Mémoire inactive purgée par macOS' };
  } catch (err) {
    // On some macOS configurations, purge might require sudo; in that case, we notify the user
    return {
      success: false,
      error: 'La commande purge native nécessite des privilèges administrateur (sudo purge).'
    };
  }
}

export function emptyFinderTrash() {
  try {
    execSync("osascript -e 'tell application \"Finder\" to empty trash'", {
      timeout: 5000,
      stdio: ['pipe', 'pipe', 'ignore']
    });
    return { success: true, message: 'Corbeille vidée avec succès' };
  } catch (err) {
    return { success: false, error: err.message || 'Erreur lors de la vidange de la corbeille' };
  }
}

export function deleteCacheDirectory(targetPath) {
  try {
    const resolved = path.resolve(targetPath);
    // Strict safety check: must be strictly within ~/Library/Caches
    if (!resolved.startsWith(allowedCacheRoot) || resolved === allowedCacheRoot) {
      return { success: false, error: 'Chemin non autorisé pour la suppression de cache' };
    }

    if (fs.existsSync(resolved)) {
      fs.rmSync(resolved, { recursive: true, force: true });
      fs.mkdirSync(resolved, { recursive: true });
      return { success: true, message: `Cache ${path.basename(resolved)} vidé` };
    }
    return { success: false, error: 'Dossier de cache introuvable' };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

export function deleteDownloadFile(targetPath) {
  try {
    const resolved = path.resolve(targetPath);
    // Strict safety check: must be strictly within ~/Downloads
    if (!resolved.startsWith(allowedDownloadsRoot) || resolved === allowedDownloadsRoot) {
      return { success: false, error: 'Chemin non autorisé hors du dossier Téléchargements' };
    }

    if (fs.existsSync(resolved)) {
      const stat = fs.statSync(resolved);
      if (stat.isDirectory()) {
        fs.rmSync(resolved, { recursive: true, force: true });
      } else {
        fs.unlinkSync(resolved);
      }
      return { success: true, message: `${path.basename(resolved)} supprimé` };
    }
    return { success: false, error: 'Fichier introuvable' };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
