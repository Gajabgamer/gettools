export const BOOKMARKS_UPDATED_EVENT = 'gettools:bookmarks-updated';
const bookmarkedToolsKey = 'bookmarkedTools';

export function getBookmarkedToolPaths(): string[] {
  return (
    localStorage
      .getItem(bookmarkedToolsKey)
      ?.split(',')
      ?.filter((path) => path) ?? []
  );
}

export function isBookmarked(toolPath: string): boolean {
  return getBookmarkedToolPaths().some((path) => path === toolPath);
}

export function toggleBookmarked(toolPath: string) {
  if (isBookmarked(toolPath)) {
    unbookmark(toolPath);
  } else {
    bookmark(toolPath);
  }
  window.dispatchEvent(new CustomEvent(BOOKMARKS_UPDATED_EVENT));
}

function bookmark(toolPath: string) {
  const existing = getBookmarkedToolPaths().filter((p) => p !== toolPath);
  localStorage.setItem(bookmarkedToolsKey, [toolPath, ...existing].join(','));
}

function unbookmark(toolPath: string) {
  localStorage.setItem(
    bookmarkedToolsKey,
    getBookmarkedToolPaths()
      .filter((path) => path !== toolPath)
      .join(',')
  );
}
