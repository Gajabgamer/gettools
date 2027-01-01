async function editSnap(file, commit) {
  const modal = document.querySelector('#editor'),
    canvas = modal.querySelector('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = await createImageBitmap(file);
  const history = [];
  let start, snapshot, mode;
  function render(bitmap, scale = 1) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
  }
  if (image.width * image.height > 32000000) {
    image.close();
    throw Error('Choose an image smaller than 32 megapixels.');
  }
  render(image);
  const hint = () => {
    document.querySelector('#hint').textContent =
      canvas.width +
      ' × ' +
      canvas.height +
      ' px · ' +
      {
        crop: 'Drag to crop or use the whole image',
        redact: 'Draw over sensitive details',
        arrow: 'Drag to draw an arrow'
      }[mode];
  };
  for (const tool of ['crop', 'redact', 'arrow']) {
    document.getElementById(tool).onclick = () => {
      mode = tool;
      for (const name of ['crop', 'redact', 'arrow'])
        document
          .getElementById(name)
          .setAttribute('aria-pressed', String(name === mode));
      hint();
    };
  }
  document.querySelector('#crop').click();
  const undo = document.querySelector('#undo');
  undo.disabled = true;
  const save = () => {
    history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    while (
      history.length > 1 &&
      history.reduce((n, b) => n + b.data.byteLength, 0) > 64000000
    )
      history.shift();
    undo.disabled = false;
  };
  undo.onclick = () => {
    const prev = history.pop();
    canvas.width = prev.width;
    canvas.height = prev.height;
    ctx.putImageData(prev, 0, 0);
    undo.disabled = !history.length;
    hint();
  };
  document.querySelector('#smaller').onclick = () => {
    save();
    const old = document.createElement('canvas');
    old.width = canvas.width;
    old.height = canvas.height;
    old.getContext('2d').drawImage(canvas, 0, 0);
    canvas.width = Math.max(1, Math.round(old.width * 0.75));
    canvas.height = Math.max(1, Math.round(old.height * 0.75));
    ctx.drawImage(old, 0, 0, canvas.width, canvas.height);
    hint();
  };
  const point = (event) => {
    const bounds = canvas.getBoundingClientRect();
    return ['x', 'y'].map((axis, i) => {
      const size = i ? 'height' : 'width';
      return Math.max(
        0,
        Math.min(
          canvas[size],
          Math.round(
            ((event[i ? 'clientY' : 'clientX'] - bounds[axis]) * canvas[size]) /
              bounds[size]
          )
        )
      );
    });
  };
  canvas.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    start = point(event);
    snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
  };
  function draw(event, commit) {
    if (!start || !event.isPrimary) return;
    ctx.putImageData(snapshot, 0, 0);
    const [a, b] = start,
      [c, d] = point(event);
    const x = Math.min(a, c),
      y = Math.min(b, d),
      w = Math.abs(c - a),
      h = Math.abs(d - b);
    if (commit) {
      start = snapshot = null;
    }
    if (mode === 'arrow' ? w + h < 4 : w < 3 || h < 3) return;
    if (commit) save();
    if (mode === 'redact') Snap.redact(ctx, x, y, w, h);
    else if (mode === 'arrow') {
      const angle = Math.atan2(d - b, c - a);
      ctx.strokeStyle = '#ec3c3c';
      ctx.lineWidth = Math.max(4, canvas.width / 360);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      for (const k of [-0.55, 0.55]) {
        ctx.moveTo(c, d);
        ctx.lineTo(
          c - 4 * ctx.lineWidth * Math.cos(angle + k),
          d - 4 * ctx.lineWidth * Math.sin(angle + k)
        );
      }
      ctx.stroke();
    } else if (commit) {
      Snap.crop(canvas, x, y, w, h);
      hint();
    } else {
      ctx.fillStyle = '#10172880';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(snapshot, 0, 0, x, y, w, h);
      ctx.strokeStyle = '#5165e0';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }
  }
  canvas.onpointermove = (e) => draw(e, false);
  canvas.onpointerup = (e) => draw(e, true);
  canvas.onpointercancel = () => {
    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    start = snapshot = null;
  };
  modal.onclose = () => {
    canvas.width = canvas.height = 1;
    history.length = 0;
    snapshot = start = null;
    document.querySelector('#use').onclick = null;
  };
  document.querySelector('#cancelEdit').onclick = () => modal.close();
  document.querySelector('#use').onclick = () =>
    canvas.toBlob((blob) => {
      if (!modal.open) return;
      if (!blob || blob.size > maxFile) {
        document.querySelector('#hint').textContent =
          'Image exceeds 5 MB. Crop or resize before sending.';
        return;
      }
      commit(new File([blob], 'Snap.png', { type: 'image/png' }));
      modal.close();
    });
  modal.showModal();
}
