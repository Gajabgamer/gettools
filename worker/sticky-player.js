// The extension supplies only a public video ID and optional seconds in the
// fragment. No URL parameters, Desk scripts or account data are needed.
export function stickyPlayer() {
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html><html lang="en"><meta name="referrer" content="strict-origin-when-cross-origin"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Toolso.me video</title>
 <style nonce="${nonce}">body{margin:0;display:grid;place-items:center;background:#10131d;color:white;font:14px system-ui;height:100dvh}iframe{width:100%;height:100%;border:none}a{color:#fff}</style>
 <body><span>Video unavailable</span><script nonce="${nonce}">
 const match=/^#([a-zA-Z0-9_-]{11})(?:@([0-9]{1,7}))?$/.exec(location.hash);
 if(match){
 const id=match[1], start=Number(match[2])||0;
 const src=new URL('https://www.youtube-nocookie.com/embed/'+id);
 src.search=new URLSearchParams({origin:location.origin,playsinline:1,start,autoplay:1,rel:0});
 const f=document.createElement('iframe');
 f.title='YouTube video'; f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
 f.referrerPolicy='strict-origin-when-cross-origin'; f.allowFullscreen=true;
 f.src=src.href;
 document.body.replaceChildren(f);
 }
 </script></body></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Content-Security-Policy':
          "default-src 'none'; script-src 'nonce-" +
          nonce +
          "'; style-src 'nonce-" +
          nonce +
          "'; base-uri 'none'; form-action 'none'; frame-src https://www.youtube-nocookie.com; frame-ancestors 'self' chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj",
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Robots-Tag': 'noindex',
        'Cache-Control': 'no-store'
      }
    }
  );
}
