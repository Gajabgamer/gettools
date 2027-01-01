export function toolbarIcon(slug: string) {
  const format =
    slug === 'timer' ||
    slug === 'to-do' ||
    slug === 'tables' ||
    slug === 'sticky-notes'
      ? 'svg'
      : 'png';
  return `/images/extensions/icons/${slug}.${format}`;
}
