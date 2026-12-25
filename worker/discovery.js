const get = async (url) => {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'ToolsomeStudio/1.0 (+https://toolso.me)'
    },
    signal: AbortSignal.timeout(9500)
  });
  if (!response.ok) throw Error('Source unavailable');
  return response.json();
};

export async function discover(input) {
  const term = String(input || '')
    .trim()
    .slice(0, 60);
  const since = Math.floor(Date.now() / 1000) - (term ? 30 : 7) * 86400;
  const hn = new URL('https://hn.algolia.com/api/v1/search');
  hn.search = new URLSearchParams({
    query: term,
    tags: 'story',
    numericFilters: 'created_at_i>' + since,
    hitsPerPage: '35'
  });
  const sources = await Promise.allSettled([
    get(hn).then((data) =>
      data.hits.map((h) => ({
        title: h.title,
        url: h.url || 'https://news.ycombinator.com/item?id=' + h.objectID,
        date: h.created_at,
        points: h.points,
        via: 'Hacker News'
      }))
    ),
    get('https://dev.to/api/articles?top=7&per_page=60').then((items) =>
      items
        .filter(
          (i) =>
            !term ||
            (i.title + ' ' + i.tags).toLowerCase().includes(term.toLowerCase())
        )
        .map((i) => ({
          title: i.title,
          url: i.url,
          date: i.published_at,
          points: i.positive_reactions_count,
          via: 'DEV'
        }))
    )
  ]);
  if (sources.every((s) => s.status === 'rejected'))
    throw Error('News unavailable');
  const seen = new Set();
  const groups = sources.map((s) =>
    s.status === 'fulfilled'
      ? s.value
          .filter((item) => {
            if (
              !item.title ||
              !/^https:\/\//.test(item.url) ||
              item.url.length > 900 ||
              Date.parse(item.date) < since * 1000 ||
              seen.has(item.url)
            )
              return false;
            if (
              !term &&
              !/browser|web|file|pdf|image|developer|tools?|chrome|software|cloud|code|ai\b|data|privacy|audio|video|spreadsheet|javascript|design|github|programming|linux|windows/i.test(
                item.title
              )
            )
              return false;
            seen.add(item.url);
            return true;
          })
          .slice(0, 8)
      : []
  );
  return {
    stories: groups[0]
      .flatMap((item, i) => [item, groups[1][i]])
      .concat(groups[1].slice(groups[0].length))
      .filter(Boolean),
    partial: sources.some((s) => s.status === 'rejected')
  };
}

export async function photos(input) {
  const q = String(input || '')
    .trim()
    .slice(0, 80);
  if (!q) return { photos: [] };
  const data = await get(
    'https://api.openverse.org/v1/images/?source=wordpress&license=cc0&mature=false&page_size=16&q=' +
      encodeURIComponent(q)
  );
  return {
    photos: data.results
      .filter(
        (i) =>
          i.license === 'cc0' &&
          i.source === 'wordpress' &&
          !i.mature &&
          /^https:\/\/pd\.w\.org\/[\w./-]+\.jpe?g$/i.test(i.url) &&
          /^https:\/\/wordpress\.org\/photos\/photo\/[\w-]+\/$/.test(
            i.foreign_landing_url
          )
      )
      .sort((a, b) => b.width / b.height - a.width / a.height)
      .slice(0, 6)
      .map((i) => ({
        url: i.url,
        source: i.foreign_landing_url,
        creator: (i.creator || 'WordPress Photos').slice(0, 100),
        title: (i.title || q).slice(0, 160)
      }))
  };
}
