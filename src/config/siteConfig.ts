export const SITE_NAME = 'GetTools';
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL || 'https://gettools.tech'
).replace(/\/+$/, '');
export const CONTACT_EMAIL =
  import.meta.env.VITE_CONTACT_EMAIL || 'hello@gettools.tech';

export function buildCanonicalUrl(routePath: string): string {
  const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
  if (clean === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${clean.replace(/\/+$/, '')}`;
}

export function buildHomepageJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        description:
          'Free browser-based utilities for images, PDFs, video, audio, text, JSON, CSV, numbers, and dates. Files stay on your device.',
        inLanguage: 'en',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SITE_URL}/?q={search_term_string}`
          },
          'query-input': 'required name=search_term_string'
        }
      },
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/#webapp`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        browserRequirements:
          'Requires a modern browser with JavaScript enabled.',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD'
        },
        description:
          'Collection of 134 free, client-side online utilities for editing images, PDFs, video, audio, text, and structured data without uploading files to a server.',
        featureList: [
          'Image compression, resizing, cropping, OCR, and background removal',
          'PDF merge, split, rotate, protect, and PDF-to-PNG conversion',
          'JSON, CSV, XML, and text formatting utilities',
          'Video and audio trimming and conversion in the browser',
          '100% client-side processing with no account required'
        ]
      }
    ]
  };
}
