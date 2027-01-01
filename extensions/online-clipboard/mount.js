// Only a top-level, non-private Relay document may request the isolated renderer.
// The handoff event carries no data and never returns a pairing or storage object.
if (
  window.top === window &&
  !chrome.extension?.inIncognitoContext &&
  location.origin + location.pathname === 'https://toolso.me/relay/app'
) {
  document.addEventListener(
    'toolsome:relay:v1',
    (event) => {
      if (
        event.defaultPrevented ||
        location.origin + location.pathname !== 'https://toolso.me/relay/app' ||
        !document.querySelector('main #destination') ||
        !document.querySelector('#profileStatus')
      )
        return;
      event.preventDefault();
      // Block synthetic clicks from page scripts on controls backed by the local profile.
      for (const type of ['click', 'submit', 'change', 'drop', 'paste']) {
        document.addEventListener(
          type,
          (e) => {
            if (
              !e.isTrusted &&
              !(
                type === 'click' &&
                e.target.matches?.(
                  'a[download][href^="blob:"], #fileInput, #crop'
                )
              )
            ) {
              e.stopImmediatePropagation();
              e.preventDefault();
            }
          },
          true
        );
      }
      renderRelayApp();
    },
    { once: true }
  );
}
