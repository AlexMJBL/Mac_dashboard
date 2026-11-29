// server/categorizer.js
import path from 'path';

export const CATEGORIES = {
  browsers: {
    id: 'browsers',
    label: 'Navigateurs Web',
    icon: 'Globe',
    color: '#3b82f6',
    isProtected: false
  },
  developer: {
    id: 'developer',
    label: 'Développement & Code',
    icon: 'Code',
    color: '#8b5cf6',
    isProtected: false
  },
  communication: {
    id: 'communication',
    label: 'Communication & Bureautique',
    icon: 'MessageSquare',
    color: '#10b981',
    isProtected: false
  },
  multimedia: {
    id: 'multimedia',
    label: 'Multimédia & Création',
    icon: 'Film',
    color: '#ec4899',
    isProtected: false
  },
  system: {
    id: 'system',
    label: 'Système macOS (Protégé)',
    icon: 'Shield',
    color: '#6b7280',
    isProtected: true
  },
  other: {
    id: 'other',
    label: 'Autres applications & Utilitaires',
    icon: 'Cpu',
    color: '#f59e0b',
    isProtected: false
  }
};

// System critical processes that must never be killed
export const SYSTEM_WHITELIST = new Set([
  'launchd',
  'kernel_task',
  'windowserver',
  'windowmanager',
  'loginwindow',
  'dock',
  'finder',
  'systemuiserver',
  'controlcenter',
  'notificationcenter',
  'spotlight',
  'mds',
  'mds_stores',
  'coreaudiod',
  'distnoted',
  'fseventsd',
  'logd',
  'powerd',
  'notifyd',
  'syspolicyd',
  'amfid',
  'trustd',
  'securityd',
  'cfprefsd',
  'usereventagent',
  'configd',
  'opendirectoryd',
  'bluetoothd',
  'wifid',
  'antigravity',
  'antigravity-service',
  'santedemonmac',
  'santé de mon mac',
  'terminal',
  'zsh',
  'bash',
  'sshd'
]);

const BROWSER_BUNDLES = new Set([
  'com.apple.safari',
  'com.google.chrome',
  'company.thebrowser.browser',
  'org.mozilla.firefox',
  'com.brave.browser',
  'com.operasoftware.opera',
  'com.microsoft.edgemac',
  'com.vivaldi.vivaldi',
  'app.zen-browser.zen'
]);

const BROWSER_REGEX = /\b(safari|google chrome|chrome|chromium|firefox|brave|opera|microsoft edge|msedge|arc|vivaldi|webkit|zen browser)\b/i;

const DEV_BUNDLES_PREFIX = [
  'com.microsoft.vscode',
  'com.apple.dt.xcode',
  'com.googlecode.iterm2',
  'com.apple.terminal',
  'com.docker.',
  'com.postmanlabs.',
  'dev.warp.',
  'com.jetbrains.',
  'com.todesktop.',
  'dev.zed.'
];

const DEV_REGEX = /\b(visual studio code|vscode|code helper|xcode|terminal|iterm2?|warp|docker|orbstack|arduino|postman|insomnia|git|node|bun|deno|python3?|ruby|java|rustc|cargo|gopls|simulator|cursor|zed)\b/i;

const COMM_BUNDLES = new Set([
  'com.tinyspeck.slackmacgap',
  'com.hnc.discord',
  'com.apple.mail',
  'com.microsoft.teams',
  'com.microsoft.teams2',
  'us.zoom.xos',
  'net.whatsapp.whatsapp',
  'ru.keepcoder.telegram',
  'org.whispersystems.signal-desktop',
  'com.apple.mobilesms',
  'com.apple.notes',
  'com.apple.reminders',
  'com.apple.facetime',
  'com.microsoft.word',
  'com.microsoft.excel',
  'com.microsoft.powerpoint',
  'notion.id',
  'md.obsidian'
]);

const COMM_REGEX = /\b(slack|discord|teams|zoom\.us|zoom|whatsapp|telegram|signal|messages|notes|reminders|facetime|microsoft word|microsoft excel|powerpoint|notion|obsidian)\b/i;

const MEDIA_BUNDLES_PREFIX = [
  'com.apple.preview',
  'com.spotify.client',
  'com.apple.quicktimeplayerx',
  'com.apple.music',
  'com.apple.photos',
  'org.videolan.vlc',
  'com.adobe.',
  'com.figma.',
  'com.apple.logic',
  'com.apple.garageband',
  'org.blenderfoundation.',
  'com.bambulab.',
  'com.canva.'
];

const MEDIA_REGEX = /\b(preview|aperçu|spotify|quicktime|music|musique|photos|vlc|photoshop|illustrator|premiere|figma|logic pro|garageband|blender|bambustudio|bambu studio|canva|obs)\b/i;

const SUBPROCESS_REGEX = /\b(helper|renderer|gpu|plugin|extension|crashpad|xpc|broker|utility|agent|daemon)\b/i;

export function categorizeProcess(name, comm = '', bundleId = '') {
  const lowerName = (name || '').toLowerCase().trim();
  const lowerComm = (comm || '').toLowerCase().trim();
  const lowerBundle = (bundleId || '').toLowerCase().trim();
  const baseName = path.basename(lowerComm);

  // 1. System & Self Protected
  if (
    lowerName.includes('antigravity') ||
    lowerComm.includes('antigravity') ||
    lowerBundle.includes('antigravity') ||
    SYSTEM_WHITELIST.has(lowerName) ||
    SYSTEM_WHITELIST.has(baseName) ||
    lowerBundle.startsWith('com.apple.coreservices') ||
    lowerBundle.startsWith('com.apple.system') ||
    lowerBundle === 'com.apple.finder' ||
    lowerBundle === 'com.apple.dock' ||
    lowerBundle === 'com.apple.loginwindow' ||
    lowerBundle === 'com.apple.windowmanager' ||
    lowerComm.startsWith('/system/library/') ||
    lowerComm.startsWith('/usr/libexec/') ||
    lowerComm.startsWith('/sbin/') ||
    lowerComm.startsWith('/usr/sbin/')
  ) {
    return 'system';
  }

  // 2. Browsers
  if (
    BROWSER_BUNDLES.has(lowerBundle) ||
    BROWSER_REGEX.test(lowerName) ||
    BROWSER_REGEX.test(baseName)
  ) {
    return 'browsers';
  }

  // 3. Developer
  if (
    DEV_BUNDLES_PREFIX.some(prefix => lowerBundle.startsWith(prefix)) ||
    baseName === 'code' ||
    DEV_REGEX.test(lowerName) ||
    DEV_REGEX.test(baseName)
  ) {
    return 'developer';
  }

  // 4. Communication & Office
  if (
    COMM_BUNDLES.has(lowerBundle) ||
    lowerName === 'mail' ||
    baseName === 'mail' ||
    COMM_REGEX.test(lowerName) ||
    COMM_REGEX.test(baseName)
  ) {
    return 'communication';
  }

  // 5. Multimedia & Creation
  if (
    MEDIA_BUNDLES_PREFIX.some(prefix => lowerBundle.startsWith(prefix)) ||
    MEDIA_REGEX.test(lowerName) ||
    MEDIA_REGEX.test(baseName)
  ) {
    return 'multimedia';
  }

  return 'other';
}

export function isProcessProtected({ pid, name = '', comm = '', bundleId = '', category = '' }) {
  const numericPid = Number(pid);
  if (!Number.isInteger(numericPid) || numericPid <= 1) return true;
  if (numericPid === process.pid || numericPid === process.ppid) return true;

  const lowerName = (name || '').toLowerCase().trim();
  const lowerComm = (comm || '').toLowerCase().trim();
  const lowerBundle = (bundleId || '').toLowerCase().trim();
  const baseName = path.basename(lowerComm);

  if (SYSTEM_WHITELIST.has(lowerName) || SYSTEM_WHITELIST.has(baseName)) return true;
  if (
    lowerName.includes('antigravity') ||
    lowerComm.includes('antigravity') ||
    lowerBundle.includes('antigravity') ||
    lowerBundle === 'com.mjbl.santedemonmac' ||
    lowerName.includes('santé de mon mac') ||
    lowerComm.includes('santedemonmac') ||
    lowerComm.includes('mac_dashboard')
  ) {
    return true;
  }

  const resolvedCategory = category || categorizeProcess(name, comm, bundleId);
  if (resolvedCategory === 'system') return true;

  const isUserSystemApp =
    lowerComm.includes('/system/applications/') ||
    lowerComm.includes('/safari.app/');

  if (
    !isUserSystemApp &&
    (lowerComm.startsWith('/system/') ||
      lowerComm.startsWith('/usr/libexec/') ||
      lowerComm.startsWith('/sbin/') ||
      lowerComm.startsWith('/usr/sbin/'))
  ) {
    return true;
  }

  return false;
}

export function isAppDormant(proc, frontmostAppName = '') {
  if (proc.isProtected || proc.category === 'system') return false;
  if (proc.isFrontmost) return false;

  if (frontmostAppName && proc.name.toLowerCase() === frontmostAppName.toLowerCase()) {
    return false;
  }

  // Exclude technical subprocesses, renderers, helpers and background daemons
  if (SUBPROCESS_REGEX.test(proc.name) || SUBPROCESS_REGEX.test(path.basename(proc.comm || ''))) {
    return false;
  }

  // Only propose closing genuine user-facing GUI applications
  const isForegroundApp =
    proc.type === 'Foreground' ||
    (proc.bundlePath && proc.bundlePath.startsWith('/Applications/') && proc.type !== 'UIElement' && proc.type !== 'BackgroundOnly');

  if (!isForegroundApp) return false;

  const cpu = parseFloat(proc.cpu) || 0;
  const ramMb = parseFloat(proc.ramMb) || 0;

  return cpu < 1.0 && ramMb >= 40;
}
