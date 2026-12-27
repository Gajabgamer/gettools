// Both the live Desk and its static offline entry use the same restrictions.
export const deskHeaders = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self' blob:; media-src 'self' blob:; frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
  'Referrer-Policy': 'same-origin',
  'Cache-Control': 'private, no-store',
  'Cross-Origin-Opener-Policy': 'same-origin'
};
