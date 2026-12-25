export const SITE_NAME = 'Toolso.me';
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL || 'https://toolso.me'
).replace(/\/+$/, '');
export const CONTACT_EMAIL =
  import.meta.env.VITE_CONTACT_EMAIL || 'hello@gettools.tech';

export function buildCanonicalUrl(routePath: string): string {
  const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
  if (clean === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${clean.replace(/\/+$/, '')}`;
}

export const PUBLISHER = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'Toolso.me',
  alternateName: ['Toolsome', 'GetTools'],
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/web-app-manifest-maskable-512.png`
};

export function buildHomepageJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        alternateName: ['Toolsome', 'GetTools'],
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        description:
          'Toolsome brings free image, PDF, audio, video and developer tools together at Toolso.me. Work directly in your browser without signing up.',
        inLanguage: 'en',
        publisher: { '@id': `${SITE_URL}/#organization` }
      },
      PUBLISHER,
      {
        '@type': 'WebApplication',
        publisher: PUBLISHER,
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
          'Toolsome brings free image, PDF, audio, video and developer tools together at Toolso.me. Work directly in your browser without signing up.',
        featureList: [
          'Image compression, resizing, cropping, OCR, and background removal',
          'PDF merge, split, rotate, protect, and PDF-to-PNG conversion',
          'JSON, CSV, XML, and text formatting utilities',
          'Video and audio trimming and conversion in the browser',
          'Local file editing and optional temporary clipboard sharing'
        ]
      }
    ]
  };
}
