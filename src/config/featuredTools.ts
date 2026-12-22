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
  }
];
