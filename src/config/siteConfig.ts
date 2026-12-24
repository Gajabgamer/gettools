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
          'Resize images, merge PDFs, trim audio and format JSON in your browser. Explore free tools, step-by-step guides and a temporary clipboard for sharing across devices.',
        inLanguage: 'en',
        publisher: { '@id': `${SITE_URL}/#organization` }
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Toolso.me',
        url: `${SITE_URL}/`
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
          'Resize images, merge PDFs, trim audio and format JSON in your browser. Explore free tools, step-by-step guides and a temporary clipboard for sharing across devices.',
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
