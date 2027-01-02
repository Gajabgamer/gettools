// One instance per run. Termination also releases the model and all WASM allocations.
// Based on the TinyASR C interface (Apache-2.0, see LICENSE and NOTICE).
let api, handle;
const text = (p) => {
  if (!p) return '';
  const b = new Uint8Array(api.memory.buffer);
  const end = b.indexOf(0, p);
  return new TextDecoder().decode(b.subarray(p, end < 0 ? b.length : end));
};
function scoped(data, fn, lib = 'tinyasr') {
  const n = data.byteLength,
    p = api[lib + '_alloc'](n);
  if (!p) throw Error('Insufficient memory. Try a shorter recording.');
  try {
    new Uint8Array(api.memory.buffer, p, n).set(
      new Uint8Array(data.buffer, data.byteOffset, n)
    );
    return fn(p, n);
  } finally {
    api[lib + '_dealloc'](p, n);
  }
}
function inflate(bytes) {
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  )
    .arrayBuffer()
    .then((x) => new Uint8Array(x));
}
async function setup({ assets, language, live, detect }) {
  const response = await fetch('./tinyasr.wasm');
  const { instance } = await WebAssembly.instantiate(
    await response.arrayBuffer(),
    { env: { now: () => performance.now() / 1000 } }
  );
  api = instance.exports;
  const weights = await inflate(assets[0]);
  if (detect) {
    handle = scoped(weights, (p, n) => api.tinylid_load(p, n), 'tinylid');
    if (!handle) throw Error('Language detector could not load.');
    return;
  }
  const vad = await inflate(assets[1]);
  scoped(new Uint8Array(512), (err, size) => {
    const model = scoped(weights, (a, n) =>
      scoped(vad, (b, m) => api.tinyasr_load(a, n, b, m, err, size))
    );
    if (!model) throw Error(text(err) || 'Model could not load.');
    handle = scoped(new TextEncoder().encode(language + '\0'), (l) =>
      live
        ? api.tinyasr_session_new(
            model,
            l,
            api.tinyasr_clock(),
            1,
            0,
            err,
            size
          )
        : api.tinyasr_file_new(model, l, 4, err, size)
    );
    if (!handle) throw Error(text(err) || 'Unsupported language.');
  });
}
function detect(samples) {
  const count = api.tinylid_num_languages(handle);
  const ranked = scoped(
    samples,
    (a) =>
      scoped(
        new Float32Array(count),
        (o) => {
          if (api.tinylid_predict(handle, a, samples.length, 16000, 0, o) !== 0)
            throw Error('No clear speech. Try a longer clip.');
          return Array.from(
            new Float32Array(api.memory.buffer, o, count),
            (p, i) => ({ lang: text(api.tinylid_language(handle, i)), p })
          )
            .sort((a, b) => b.p - a.p)
            .slice(0, 3);
        },
        'tinylid'
      ),
    'tinylid'
  );
  postMessage({ ranked });
}
function drain() {
  for (let p; (p = api.tinyasr_file_next(handle)); )
    postMessage({ events: [{ type: 'commit', words: JSON.parse(text(p)) }] });
}
self.onmessage = async ({ data: m }) => {
  try {
    switch (m.type) {
      case 'init':
        await setup(m);
        postMessage({ ready: true });
        break;
      case 'detect':
        detect(m.samples);
        break;
      case 'live':
        scoped(m.samples, (p) =>
          postMessage({
            events: JSON.parse(
              text(api.tinyasr_session_push(handle, p, m.samples.length))
            )
          })
        );
        break;
      case 'stop':
        postMessage({
          events: JSON.parse(text(api.tinyasr_session_finish(handle))),
          done: true
        });
        break;
      case 'chunk':
        scoped(m.samples, (p) =>
          api.tinyasr_file_push(handle, p, m.samples.length)
        );
        drain();
        postMessage({ next: true });
        break;
      case 'finish':
        api.tinyasr_file_finish(handle);
        drain();
        postMessage({ done: true });
        break;
    }
  } catch (e) {
    postMessage({ error: e.message || 'Could not process this recording.' });
  }
};
