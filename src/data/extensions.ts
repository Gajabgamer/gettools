import metaRaw from './extensionManifestMeta.json';

export interface ExtensionMetaEntry {
  slug: string;
  version: string;
  sizeBytes: number;
  sizeLabel: string;
  zipFile: string;
  downloadUrl: string;
  permissions: string[];
  optionalHosts?: string[];
}

const META = metaRaw as Record<string, ExtensionMetaEntry>;

export type ExtensionGroup =
  | 'desk'
  | 'cross-device'
  | 'students'
  | 'developers';

export const EXTENSION_GROUPS: {
  id: 'all' | ExtensionGroup;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'all',
    label: 'All',
    subtitle: 'All lightweight Manifest V3 extensions'
  },
  {
    id: 'desk',
    label: 'Desk',
    subtitle: 'Notes and everyday tools for your browser'
  },
  {
    id: 'cross-device',
    label: 'Cross-Device',
    subtitle: 'Move text, tabs, links, and screenshots across your screens'
  },
  {
    id: 'students',
    label: 'Students & Readers',
    subtitle: 'Faster assignments, form uploads, reading, and citations'
  },
  {
    id: 'developers',
    label: 'Developers',
    subtitle: 'Zero-network popups for debugging, security, SEO, and mock data'
  }
];

export interface ExtensionItem {
  slug: string;
  name: string;
  tagline: string;
  icon: string;
  banner: string;
  group: ExtensionGroup;
  accentCategory: string;
  version: string;
  sizeLabel: string;
  zipFile: string;
  downloadUrl: string;
  badge?: string;
  offline: boolean;
  networkLabel: string;
  features: string[];
  permissionNotes: { name: string; reason: string }[];
  webAppLink?: { label: string; path: string };
}

export const LIVE_EXTENSIONS: ExtensionItem[] = [
  {
    ...META.timer,
    name: 'Toolso.me Timer',
    tagline:
      'Start a focus session, count down or record laps from your toolbar.',
    icon: 'lucide:timer',
    banner: '/images/extensions/featured/timer.svg',
    group: 'desk',
    accentCategory: 'text',
    badge: 'NEW',
    offline: false,
    networkLabel: 'Optional Desk sync',
    features: [
      'Pomodoro and breaks',
      'Countdown and stopwatch laps',
      'Optional alerts and sync'
    ],
    permissionNotes: [
      {
        name: 'Storage and alarms',
        reason: 'Keep time when you close the popup.'
      },
      { name: 'Offscreen audio', reason: 'Play your selected alert tone.' },
      {
        name: 'Optional notifications and site access',
        reason: 'Show alerts and connect to Desk.'
      }
    ]
  },
  {
    ...META['to-do'],
    name: 'Toolso.me To-Do',
    tagline:
      'Break tasks into steps, set due dates and focus with a built-in timer.',
    icon: 'lucide:list-checks',
    banner: '/images/extensions/featured/to-do.svg',
    group: 'desk',
    accentCategory: 'text',
    badge: 'NEW',
    offline: false,
    networkLabel: 'Optional Desk sync',
    features: [
      'Lists, due dates and subtasks',
      'Pomodoro, countdown and stopwatch',
      'Optional passkey sign-in and sync'
    ],
    permissionNotes: [
      {
        name: 'Storage and alarms',
        reason: 'Keep tasks on this device and check timers.'
      },
      {
        name: 'Optional Toolso.me access',
        reason: 'Sync your selected tasks with Desk.'
      },
      { name: 'Optional notifications', reason: 'Alert you when a timer ends.' }
    ]
  },
  {
    ...META['sticky-notes'],
    name: 'Toolso.me Sticky Notes',
    tagline:
      'Pin notes to pages and elements. Keep them local or sync selected notes with Desk.',
    icon: 'lucide:sticky-note',
    banner: '/images/extensions/featured/sticky-notes.svg',
    group: 'desk',
    accentCategory: 'text',
    badge: 'NEW',
    offline: false,
    networkLabel: 'Optional Desk sync',
    features: [
      'Quick, page, site and element notes',
      'Organize notes on a board with shapes, frames and a calendar',
      'Optional passkey sign-in and sync'
    ],
    permissionNotes: [
      {
        name: 'activeTab and scripting',
        reason: 'Place notes on the page you choose.'
      },
      { name: 'contextMenus', reason: 'Add a note from a right-click.' },
      {
        name: 'storage and alarms',
        reason: 'Save on this device and retry pending sync.'
      },
      {
        name: 'Optional site access',
        reason:
          'Restore notes on chosen sites and connect to Toolso.me when you enable sync.'
      }
    ],
    webAppLink: { label: 'Open Board', path: '/board' }
  },
  {
    slug: 'online-clipboard',
    name: 'Toolso.me Relay · Online Clipboard',
    tagline:
      'Send screenshots, files and links straight to your phone. Pair once or share by PIN.',
    icon: 'lucide:clipboard-paste',
    banner: '/images/extensions/relay.png',
    group: 'cross-device',
    accentCategory: 'transfer',
    version: META['online-clipboard'].version,
    sizeLabel: META['online-clipboard'].sizeLabel,
    zipFile: META['online-clipboard'].zipFile,
    downloadUrl: META['online-clipboard'].downloadUrl,
    badge: 'UPDATED v1.2',
    offline: false,
    networkLabel: 'Toolso.me API only',
    features: [
      'Capture, crop and redact a screenshot before sending',
      'Pair a phone or computer for an encrypted two-way inbox',
      'Send up to three files or share once by PIN or secure link'
    ],
    permissionNotes: [
      {
        name: 'activeTab',
        reason: 'Reads the current URL or captures the visible tab when requested.'
      },
      {
        name: 'contextMenus',
        reason: 'Adds right-click shortcuts for one-time transfers and paired devices.'
      },
      {
        name: 'clipboardWrite',
        reason: 'Copies your PIN, link, or retrieved text.'
      },
      {
        name: 'storage',
        reason: 'Keeps paired device credentials locally and up to five recent PINs in the session.'
      },
      {
        name: 'alarms',
        reason: 'Checks for new transfers. Notifications require separate permission.'
      },
      {
        name: 'https://toolso.me/*',
        reason: 'Connects to the transfer service and shares paired devices and inbox with the Relay app in this browser profile.'
      }
    ],
    webAppLink: { label: 'Open Web App', path: '/online-clipboard' }
  },
  {
    slug: 'tables',
    name: 'Toolso.me Tables',
    tagline:
      'Capture a web table and open it in Tables for cleanup, comparison and Excel export.',
    icon: 'lucide:table-2',
    banner: '/images/journal/tables.jpg',
    group: 'students',
    accentCategory: 'csv',
    version: META.tables.version,
    sizeLabel: META.tables.sizeLabel,
    zipFile: META.tables.zipFile,
    downloadUrl: META.tables.downloadUrl,
    badge: 'NEW',
    offline: false,
    networkLabel: 'Opens Toolso.me Tables',
    features: [
      'Preview rendered HTML tables on the current page',
      'Expand merged cells and review the header before import',
      'Keep table values out of URLs and cloud storage'
    ],
    permissionNotes: [
      {
        name: 'activeTab',
        reason: 'Inspect the page when you click the extension.'
      },
      {
        name: 'scripting',
        reason: 'Read rendered table cells for the picker.'
      },
      {
        name: 'toolso.me/tables',
        reason: 'Pass your chosen table to the new workspace tab.'
      }
    ],
    webAppLink: { label: 'Open Tables', path: '/tables' }
  },
  {
    slug: 'smart-tab',
    name: 'Toolso.me SmartTab',
    tagline:
      'Clean URL trackers, scan offline QR codes, share open tabs as a 6-digit PIN bookmark pack (TabShelf), and export tab lists.',
    icon: 'lucide:qr-code',
    banner: '/images/extensions/smart-tab.jpg',
    group: 'cross-device',
    accentCategory: 'image-generic',
    version: META['smart-tab'].version,
    sizeLabel: META['smart-tab'].sizeLabel,
    zipFile: META['smart-tab'].zipFile,
    downloadUrl: META['smart-tab'].downloadUrl,
    badge: 'TABSHELF v1.1',
    offline: false,
    networkLabel: 'Optional Send / Share',
    features: [
      'Strips utm_*, fbclid, gclid, igshid, si, and tracker junk automatically',
      'Offline QR code for the active tab + one-click Send to Phone',
      'TabShelf: save open tabs as a 24h 6-digit PIN or export Markdown / CSV'
    ],
    permissionNotes: [
      {
        name: 'activeTab',
        reason: 'Builds clean URL and QR code for the active tab.'
      },
      {
        name: 'tabs',
        reason: 'Lists open tabs in your window for Tab Packager / TabShelf.'
      },
      {
        name: 'clipboardWrite',
        reason: 'Copies clean URLs, PINs, or exported tab lists.'
      },
      {
        name: 'https://toolso.me/*',
        reason: 'Used only when you click Send to Phone or Share Pack.'
      }
    ],
    webAppLink: { label: 'QR Code Generator', path: '/image-generic/qr-code' }
  },
  {
    slug: 'quick-snap',
    name: 'Toolso.me QuickSnap',
    tagline:
      'One-click clean screenshot capture with Black Redact, Pixel Blur, and Crop before copying, saving, or sending to your phone.',
    icon: 'lucide:camera',
    banner: '/images/extensions/quick-snap.jpg',
    group: 'cross-device',
    accentCategory: 'pdf',
    version: META['quick-snap'].version,
    sizeLabel: META['quick-snap'].sizeLabel,
    zipFile: META['quick-snap'].zipFile,
    downloadUrl: META['quick-snap'].downloadUrl,
    badge: 'NEW',
    offline: false,
    networkLabel: 'Optional Send to Phone',
    features: [
      'Instant capture & copy PNG straight to clipboard',
      'Built-in editor: drag to Redact (black box), Pixel Blur, or Crop',
      'One-click Send to Phone via 6-digit Online Clipboard PIN'
    ],
    permissionNotes: [
      {
        name: 'activeTab',
        reason: 'Captures the currently visible tab only when you click.'
      },
      {
        name: 'clipboardWrite',
        reason: 'Copies the edited PNG screenshot to your clipboard.'
      },
      {
        name: 'downloads',
        reason: 'Saves your redacted PNG file when you click Download.'
      },
      {
        name: 'storage',
        reason: 'Temporarily passes the captured image to the local editor tab.'
      }
    ],
    webAppLink: { label: 'Image Editor', path: '/image-generic/editor' }
  },
  {
    slug: 'quick-resize',
    name: 'Toolso.me QuickResize',
    tagline:
      'Compress photos under 50 KB / 100 KB, resize passport/signature dimensions, and convert WebP to JPG/PNG right in your browser.',
    icon: 'lucide:minimize-2',
    banner: '/images/extensions/quick-resize.jpg',
    group: 'students',
    accentCategory: 'image-generic',
    version: META['quick-resize'].version,
    sizeLabel: META['quick-resize'].sizeLabel,
    zipFile: META['quick-resize'].zipFile,
    downloadUrl: META['quick-resize'].downloadUrl,
    badge: 'NEW',
    offline: false,
    networkLabel: 'Optional Send to Phone',
    features: [
      'One-click presets: <50 KB, <100 KB, <200 KB, Passport 600×600, Sig 300×100',
      'Binary-search quality loop hits exact KB limits automatically',
      'Right-click any web image, drop a file, or press Ctrl+V'
    ],
    permissionNotes: [
      {
        name: 'contextMenus',
        reason:
          'Adds right-click "Resize / Compress with Toolsome QuickResize".'
      },
      {
        name: 'downloads',
        reason: 'Saves compressed output files locally.'
      },
      {
        name: 'storage',
        reason: 'Passes the selected image URL to the popup.'
      },
      {
        name: 'https://toolso.me/*',
        reason: 'Used only when clicking "Send compressed image to Phone".'
      }
    ],
    webAppLink: { label: 'Batch Compressor', path: '/image-generic/compress' }
  },
  {
    slug: 'plain-paste',
    name: 'Toolso.me PlainPaste',
    tagline:
      'Fix broken PDF line-breaks, strip HTML/Markdown, normalize smart quotes, dedupe lines, switch case, and count words.',
    icon: 'lucide:remove-formatting',
    banner: '/images/extensions/plain-paste.jpg',
    group: 'students',
    accentCategory: 'string',
    version: META['plain-paste'].version,
    sizeLabel: META['plain-paste'].sizeLabel,
    zipFile: META['plain-paste'].zipFile,
    downloadUrl: META['plain-paste'].downloadUrl,
    badge: 'ZERO NETWORK',
    offline: true,
    networkLabel: '100% Offline',
    features: [
      'Fixes messy mid-sentence PDF/Word copy-paste line breaks in one click',
      'Strips HTML/Markdown, straightens smart quotes, dedupes lines',
      'Case switcher (Title, Sentence, UPPER, lower, camelCase, snake_case) + Undo'
    ],
    permissionNotes: [
      {
        name: 'clipboardWrite',
        reason: 'Copies your cleaned text back to the clipboard.'
      }
    ],
    webAppLink: { label: 'All Text Tools', path: '/categories/string' }
  },
  {
    slug: 'clean-read',
    name: 'Toolso.me CleanRead',
    tagline:
      'Strip ads and clutter into a calm reading view with Light/Sepia/Dark themes, Markdown export, Print-clean PDF, and Send to Phone.',
    icon: 'lucide:book-open',
    banner: '/images/extensions/clean-read.jpg',
    group: 'students',
    accentCategory: 'time',
    version: META['clean-read'].version,
    sizeLabel: META['clean-read'].sizeLabel,
    zipFile: META['clean-read'].zipFile,
    downloadUrl: META['clean-read'].downloadUrl,
    badge: 'NEW',
    offline: false,
    networkLabel: 'Optional Send to Phone',
    features: [
      'Extracts headings, paragraphs, lists, quotes, and code safely (no ads)',
      'Light, Sepia, and Dark themes + Serif/Sans toggle + Font size controls',
      'One-click Copy Markdown, Download .md, and Print / Save clean PDF'
    ],
    permissionNotes: [
      {
        name: 'activeTab',
        reason: 'Reads the article on the current tab only when you click.'
      },
      {
        name: 'scripting',
        reason: 'Extracts structured article text inside the active tab.'
      },
      {
        name: 'clipboardWrite',
        reason: 'Copies the extracted article as Markdown.'
      },
      {
        name: 'storage',
        reason: 'Passes extracted article text to the local reader view.'
      }
    ]
  },
  {
    slug: 'quick-cite',
    name: 'Toolso.me QuickCite',
    tagline:
      'Generate copy-ready webpage citations in APA 7, MLA 9, IEEE, Chicago, and BibTeX with editable metadata and local saved list.',
    icon: 'lucide:quote',
    banner: '/images/extensions/quick-cite.jpg',
    group: 'students',
    accentCategory: 'list',
    version: META['quick-cite'].version,
    sizeLabel: META['quick-cite'].sizeLabel,
    zipFile: META['quick-cite'].zipFile,
    downloadUrl: META['quick-cite'].downloadUrl,
    badge: 'ZERO NETWORK',
    offline: true,
    networkLabel: '100% Offline',
    features: [
      'Auto-reads page title, author, site name, and publish date locally',
      'Instant APA 7, MLA 9, IEEE, Chicago, and BibTeX formatting',
      'Save up to 15 formatted citations locally inside the extension'
    ],
    permissionNotes: [
      {
        name: 'activeTab',
        reason: 'Reads metadata from the page you click QuickCite on.'
      },
      {
        name: 'scripting',
        reason: 'Extracts meta author, title, and published date tags locally.'
      },
      {
        name: 'clipboardWrite',
        reason: 'Copies formatted citations to your clipboard.'
      },
      {
        name: 'storage',
        reason: 'Keeps your saved citation list locally on your computer.'
      }
    ]
  },
  {
    slug: 'secret-scrub',
    name: 'Toolso.me SecretScrub',
    tagline:
      'Mask API keys, GitHub/AWS/Stripe tokens, JWTs, .env values, emails, and IPs locally before pasting logs into AI chats or Slack.',
    icon: 'lucide:shield-alert',
    banner: '/images/extensions/secret-scrub.jpg',
    group: 'developers',
    accentCategory: 'xml',
    version: META['secret-scrub'].version,
    sizeLabel: META['secret-scrub'].sizeLabel,
    zipFile: META['secret-scrub'].zipFile,
    downloadUrl: META['secret-scrub'].downloadUrl,
    badge: 'ZERO NETWORK',
    offline: true,
    networkLabel: '100% Offline',
    features: [
      'Catches sk-, ghp_, github_pat_, AIza, AKIA, xox*, pk_/sk_live_, JWTs',
      'Masks .env secret values, emails, IPv4s, and optional phone numbers',
      'One-click scrub & auto-copy with exact redaction count'
    ],
    permissionNotes: [
      {
        name: 'clipboardWrite',
        reason: 'Copies your sanitized, safe-to-paste snippet.'
      }
    ]
  },
  {
    slug: 'dev-lens',
    name: 'Toolso.me DevLens',
    tagline:
      'Zero-network developer popup for JSON formatting, JWT expiry decoding, Base64, Unix timestamps, and screen color picking.',
    icon: 'lucide:braces',
    banner: '/images/extensions/dev-lens.jpg',
    group: 'developers',
    accentCategory: 'json',
    version: META['dev-lens'].version,
    sizeLabel: META['dev-lens'].sizeLabel,
    zipFile: META['dev-lens'].zipFile,
    downloadUrl: META['dev-lens'].downloadUrl,
    badge: 'ZERO NETWORK',
    offline: true,
    networkLabel: '100% Offline',
    features: [
      'Format (2/4 spaces), minify, and validate JSON instantly',
      'Local JWT header/payload decoder with live expiry countdown + Base64',
      'Live Unix epoch ticker + native screen EyeDropper (HEX/RGB/HSL)'
    ],
    permissionNotes: [
      {
        name: 'clipboardWrite',
        reason: 'Copies formatted JSON, timestamps, and picked color codes.'
      },
      {
        name: 'storage',
        reason: 'Saves your last 8 picked color swatches locally.'
      }
    ],
    webAppLink: { label: 'Full JSON Prettifier', path: '/json/prettify' }
  },
  {
    slug: 'page-lens',
    name: 'Toolso.me PageLens',
    tagline:
      'One-click SEO & page inspector: title/meta lengths, canonical, robots, H1 count, missing alt-text, JSON-LD schema, and storage keys.',
    icon: 'lucide:scan-search',
    banner: '/images/extensions/page-lens.jpg',
    group: 'developers',
    accentCategory: 'csv',
    version: META['page-lens'].version,
    sizeLabel: META['page-lens'].sizeLabel,
    zipFile: META['page-lens'].zipFile,
    downloadUrl: META['page-lens'].downloadUrl,
    badge: 'ZERO NETWORK',
    offline: true,
    networkLabel: '100% Offline',
    features: [
      'Checks Title (25–65) and Meta Description (100–165) character counts',
      'Flags missing canonical tags, noindex rules, and images without alt text',
      'Lists JSON-LD @type schemas + copies full SEO report as Markdown'
    ],
    permissionNotes: [
      {
        name: 'activeTab',
        reason: 'Reads DOM metadata from the current tab when you click.'
      },
      {
        name: 'scripting',
        reason: 'Inspects head tags, H1s, images, JSON-LD, and storage counts.'
      },
      {
        name: 'clipboardWrite',
        reason: 'Copies the generated Markdown SEO summary.'
      }
    ]
  },
  {
    slug: 'mock-gen',
    name: 'Toolso.me MockGen',
    tagline:
      'Generate cryptographically random passwords, passphrases, UUIDv4 lists, dummy JSON/CSV test users, and Lorem Ipsum offline.',
    icon: 'lucide:dice-5',
    banner: '/images/extensions/mock-gen.jpg',
    group: 'developers',
    accentCategory: 'number',
    version: META['mock-gen'].version,
    sizeLabel: META['mock-gen'].sizeLabel,
    zipFile: META['mock-gen'].zipFile,
    downloadUrl: META['mock-gen'].downloadUrl,
    badge: 'ZERO NETWORK',
    offline: true,
    networkLabel: '100% Offline',
    features: [
      'Strong random passwords (8–64 chars) & memorable 4-word passphrases',
      'Bulk UUIDv4 generator (1–50 IDs, lower or UPPERCASE)',
      'Instant dummy Users JSON/CSV fixtures + Lorem Ipsum'
    ],
    permissionNotes: [
      {
        name: 'clipboardWrite',
        reason: 'Copies generated passwords, UUIDs, and mock fixtures.'
      }
    ]
  }
];
