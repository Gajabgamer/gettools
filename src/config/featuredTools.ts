import { LIVE_EXTENSIONS } from '../data/extensions';

export interface FeaturedToolEntry {
  path: string;
  name: string;
  shortDescription: string;
  icon: string;
  category: string;
  categoryLabel: string;
  badge?: string;
  keywords: string[];
}

export const EXTENSION_RESULTS: FeaturedToolEntry[] = LIVE_EXTENSIONS.map(
  (item) => ({
    path: 'extensions/' + item.slug,
    name: item.name.replace('Toolso.me ', '') + ' extension',
    shortDescription: item.tagline,
    icon: item.icon,
    category: 'extensions',
    categoryLabel: 'Extension',
    keywords: [
      item.slug.replaceAll('-', ' '),
      'chrome',
      'edge',
      'brave',
      'browser',
      ...item.features
    ]
  })
);
export const FEATURED_TOOLS: FeaturedToolEntry[] = [
  {
    path: 'online-clipboard',
    name: 'Online Clipboard',
    shortDescription:
      'Send text, screenshots, images, or small files between devices with a 6-digit PIN or QR code.',
    icon: 'lucide:clipboard-paste',
    category: 'transfer',
    categoryLabel: 'Transfer',
    badge: 'NEW',
    keywords: [
      'online clipboard',
      'clipboard',
      'share',
      'transfer',
      'send',
      'retrieve',
      'sync',
      'phone',
      'pc',
      'laptop',
      'mobile',
      'cross device',
      'copy',
      'paste',
      'text',
      'qr',
      'pin',
      'code',
      'image',
      'screenshot',
      'file',
      'encrypt',
      'encrypted',
      'burn',
      'temporary',
      'vm',
      'rdp'
    ]
  },
  {
    path: 'online-whiteboard',
    name: 'Board',
    category: 'workspace',
    categoryLabel: 'Workspace',
    badge: 'NEW',
    icon: 'lucide:panels-top-left',
    shortDescription:
      'Sketch ideas, connect sticky notes and map out projects on an infinite canvas.',
    keywords: [
      'board',
      'whiteboard',
      'canvas',
      'drawing',
      'pen',
      'brainstorm',
      'mind map',
      'diagram',
      'sticky notes',
      'visual planning',
      'workspace',
      'sketch'
    ]
  },
  {
    path: 'desk',
    name: 'Desk',
    category: 'workspace',
    categoryLabel: 'Workspace',
    badge: 'NEW',
    icon: 'lucide:layout-dashboard',
    shortDescription:
      'Plan your day with notes, tasks, boards and a focus timer in one place.',
    keywords: [
      'desk',
      'today',
      'workspace',
      'organize',
      'planner',
      'notes',
      'timer',
      'to-do',
      'todo',
      'tasks',
      'focus',
      'pomodoro',
      'boards'
    ]
  },
  {
    path: 'extensions',
    name: 'Browser Extensions',
    shortDescription:
      LIVE_EXTENSIONS.length +
      ' free lightweight MV3 extensions for Chrome, Edge, Brave & Arc (Sticky Notes, Clipboard, SmartTab & more).',
    icon: 'lucide:puzzle',
    category: 'extensions',
    categoryLabel: LIVE_EXTENSIONS.length + ' ZIPs',
    badge: 'FREE BETA',
    keywords: [
      'extensions',
      'sticky notes',
      'desk',
      'extension',
      'chrome',
      'edge',
      'brave',
      'addon',
      'plugin',
      'smarttab',
      'tabshelf',
      'quicksnap',
      'quickresize',
      'plainpaste',
      'cleanread',
      'quickcite',
      'secretscrub',
      'devlens',
      'pagelens',
      'mockgen',
      'jwt',
      'citation',
      'apa',
      'bibtex',
      'redact',
      'secret',
      'eyedropper',
      'uuid',
      'reader',
      'bookmarks'
    ]
  },
  {
    path: 'tables',
    name: 'Tables',
    shortDescription:
      'Clean CSV files, save reusable recipes and compare two spreadsheets by ID. Export to Excel.',
    icon: 'lucide:table-2',
    category: 'csv',
    categoryLabel: 'Data',
    badge: 'BETA',
    keywords: [
      'tables',
      'csv',
      'tsv',
      'compare',
      'changes',
      'spreadsheet',
      'excel',
      'recipe',
      'duplicates',
      'clean',
      'xlsx'
    ]
  },
  {
    path: 'blog',
    name: 'Blog',
    shortDescription:
      'Find step-by-step guides, developer tips, and code snippets for everyday tasks.',
    icon: 'lucide:newspaper',
    category: 'blog',
    categoryLabel: 'Guides',
    keywords: [
      'blog',
      'articles',
      'guides',
      'tutorials',
      'developer tips',
      'code snippets'
    ]
  }
];
