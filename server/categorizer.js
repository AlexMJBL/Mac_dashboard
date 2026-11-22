// server/categorizer.js

export const CATEGORIES = {
  browsers: {
    id: 'browsers',
    label: 'Navigateurs Web',
    icon: 'Globe',
    color: '#3b82f6', // blue
    isProtected: false
  },
  developer: {
    id: 'developer',
    label: 'Développement & Code',
    icon: 'Code',
    color: '#8b5cf6', // purple
    isProtected: false
  },
  communication: {
    id: 'communication',
    label: 'Communication & Bureautique',
    icon: 'MessageSquare',
    color: '#10b981', // green
    isProtected: false
  },
  multimedia: {
    id: 'multimedia',
    label: 'Multimédia & Création',
    icon: 'Film',
    color: '#ec4899', // pink
    isProtected: false
  },
  system: {
    id: 'system',
    label: 'Système macOS (Protégé)',
    icon: 'Shield',
    color: '#6b7280', // gray
    isProtected: true
  },
  other: {
    id: 'other',
    label: 'Autres applications & Utilitaires',
    icon: 'Cpu',
    color: '#f59e0b', // amber
    isProtected: false
  }
};

// System critical processes that MUST NEVER be killed
export const SYSTEM_WHITELIST = new Set([
  'launchd',
  'kernel_task',
  'windowserver',
  'loginwindow',
  'dock',
  'systemuiserver',
  'controlcenter',
  'spotlight',
  'coreaudiod',
  'distnoted',
  'fseventsd',
  'logd',
  'powerd',
  'notifyd',
  'syspolicyd',
  'amfid',
  'trustd',
  'antigravity', // protect the agent and IDE
  'antigravity-service',
  'node', // protect our own dashboard process
  'zsh',
  'bash',
  'sshd'
]);

export function categorizeProcess(name, comm = '', bundleId = '') {
  const lowerName = (name || '').toLowerCase();
  const lowerComm = (comm || '').toLowerCase();
  const lowerBundle = (bundleId || '').toLowerCase();
  const full = `${lowerName} ${lowerComm} ${lowerBundle}`;

  // 1. System & Self Protected (Antigravity and system daemons)
  if (
    full.includes('antigravity') ||
    lowerName === 'windowserver' ||
    lowerName === 'launchd' ||
    lowerName === 'kernel_task' ||
    lowerName === 'loginwindow' ||
    lowerName === 'finder' ||
    lowerName === 'dock' ||
    full.includes('com.apple.coreservices') ||
    full.includes('com.apple.system') ||
    full.includes('/system/library') ||
    full.includes('/usr/libexec') ||
    full.includes('/sbin/')
  ) {
    return 'system';
  }

  // 2. Browsers
  if (
    full.includes('safari') ||
    full.includes('chrome') ||
    full.includes('webkit') ||
    full.includes('arc') ||
    full.includes('firefox') ||
    full.includes('brave') ||
    full.includes('opera') ||
    full.includes('edge')
  ) {
    return 'browsers';
  }

  // 3. Developer
  if (
    full.includes('visual studio code') ||
    full.includes('code') ||
    full.includes('xcode') ||
    full.includes('terminal') ||
    full.includes('iterm') ||
    full.includes('docker') ||
    full.includes('arduino') ||
    full.includes('postman') ||
    full.includes('git') ||
    full.includes('node') ||
    full.includes('python') ||
    full.includes('simulator')
  ) {
    return 'developer';
  }

  // 4. Communication & Office
  if (
    full.includes('slack') ||
    full.includes('discord') ||
    full.includes('mail') ||
    full.includes('teams') ||
    full.includes('zoom') ||
    full.includes('whatsapp') ||
    full.includes('telegram') ||
    full.includes('signal') ||
    full.includes('messages') ||
    full.includes('notes') ||
    full.includes('reminders') ||
    full.includes('facetime') ||
    full.includes('word') ||
    full.includes('excel') ||
    full.includes('notion')
  ) {
    return 'communication';
  }

  // 5. Multimedia & Creation
  if (
    full.includes('preview') ||
    full.includes('aperçu') ||
    full.includes('spotify') ||
    full.includes('quicktime') ||
    full.includes('music') ||
    full.includes('photos') ||
    full.includes('vlc') ||
    full.includes('photoshop') ||
    full.includes('illustrator') ||
    full.includes('premiere') ||
    full.includes('figma') ||
    full.includes('logic') ||
    full.includes('garageband')
  ) {
    return 'multimedia';
  }

  return 'other';
}

export function isAppDormant(proc, frontmostAppName = '') {
  // If it's a protected system process, it cannot be flagged to kill
  if (proc.isProtected || proc.category === 'system') return false;

  // Never flag current frontmost application
  if (frontmostAppName && proc.name.toLowerCase() === frontmostAppName.toLowerCase()) {
    return false;
  }

  const cpu = parseFloat(proc.cpu) || 0;
  const ramMb = parseFloat(proc.ramMb) || 0;

  // Flag if CPU is idle (< 1%) and taking RAM in background (> 40 MB)
  if (cpu < 1.0 && ramMb >= 40 && !proc.isFrontmost) {
    return true;
  }

  return false;
}
