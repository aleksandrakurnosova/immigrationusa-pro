(function () {
  const canvas = document.querySelector('[data-hero-flag]');
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flat = document.createElement('canvas');
  const fctx = flat.getContext('2d');

  const GLASS = {
    stripe: '#bcdcd1',
    white: '#f4faf8',
    canton: '#8fb6aa',
    star: '#ffffff',
    glow: 'rgba(255, 255, 255, 0.9)',
    hi: 'rgba(255, 255, 255, 0.9)',
    lo: 'rgba(19, 52, 45, 0.1)',
    fade: [0.8, 0.5, 0],
    fadeSmall: [1, 0.65, 0.05],
    fadeCover: [0.85, 0.45, 0],
  };
  const TAU = Math.PI * 2;
  const K1 = TAU * 1.1;
  const K2 = TAU * 2.3;
  const W1 = 1.1;
  const W2 = 0.9;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let slices = 0;
  let frameMs = 0;
  let geo = null;
  let fade = null;
  let flip = false;
  let xs, zs, lit, top, hgt;
  let raf = 0;
  let visible = true;
  let last = 0;
  let ready = false;

  function star(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - (flip ? Math.PI : Math.PI / 2);
      const rr = i % 2 ? r * 0.42 : r;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  }

  function paintFlat(fw, fh) {
    flat.width = Math.round(fw * dpr);
    flat.height = Math.round(fh * dpr);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sh = fh / 13;
    const cw = fw * 0.4;
    const ch = sh * 7;
    for (let i = 0; i < 13; i++) {
      const x = i < 7 ? cw : 0;
      fctx.fillStyle = i % 2 ? GLASS.white : GLASS.stripe;
      fctx.fillRect(x, i * sh, fw, sh);
      fctx.fillStyle = GLASS.hi;
      fctx.fillRect(x, i * sh, fw, 1);
      fctx.fillStyle = GLASS.lo;
      fctx.fillRect(x, (i + 1) * sh - 1, fw, 1);
    }

    fctx.fillStyle = GLASS.canton;
    fctx.fillRect(0, 0, cw, ch);
    fctx.fillStyle = GLASS.hi;
    fctx.fillRect(cw - 1, 0, 1, ch);

    fctx.fillStyle = GLASS.star;
    fctx.shadowColor = GLASS.glow;
    fctx.shadowBlur = Math.max(3, ch * 0.03) * dpr;
    const r = Math.max(2, ch * 0.04);
    for (let row = 0; row < 9; row++) {
      const n = row % 2 ? 5 : 6;
      for (let col = 0; col < n; col++) {
        star(fctx, cw * ((col * 2 + (row % 2 ? 2 : 1)) / 12), ch * ((row + 1) / 10), r);
      }
    }
    fctx.shadowBlur = 0;

    const sheen = fctx.createLinearGradient(0, 0, fw * 0.5, fh);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
    fctx.fillStyle = sheen;
    fctx.fillRect(0, 0, fw, fh);
  }

  function layout() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return false;
    const small = r.width < 700;
    flip = r.height > r.width;
    dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    slices = small ? 28 : 48;
    frameMs = small ? 32 : 0;
    w = flip ? r.height : r.width;
    h = flip ? r.width : r.height;
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);

    xs = new Float32Array(slices + 1);
    zs = new Float32Array(slices + 1);
    lit = new Float32Array(slices + 1);
    top = new Float32Array(slices + 1);
    hgt = new Float32Array(slices + 1);

    if (flip) {
      const fh = h * 1.2;
      const fw = fh / 0.47;
      geo = { x0: 0, y0: (h - fh) / 2 - fh * 0.03, fw, fh, amp: fh * 0.1 };
    } else {
      const fw = w * 0.95;
      const fh = fw * 0.47;
      geo = { x0: w * 0.04, y0: h * 0.12, fw, fh, amp: fh * 0.16 };
    }
    const { fw, fh } = geo;
    paintFlat(fw, fh);

    const f = flip ? GLASS.fadeCover : small ? GLASS.fadeSmall : GLASS.fade;
    fade = ctx.createLinearGradient(geo.x0, 0, geo.x0 + fw, 0);
    fade.addColorStop(0, `rgba(0, 0, 0, ${f[0]})`);
    fade.addColorStop(flip ? 0.4 : 0.5, `rgba(0, 0, 0, ${f[1]})`);
    fade.addColorStop(flip ? 0.8 : 1, `rgba(0, 0, 0, ${f[2]})`);
    return true;
  }

  function wave(t) {
    const { x0, y0, fw, fh, amp } = geo;
    const ds = fw / slices;
    let x = x0;
    for (let c = 0; c <= slices; c++) {
      const u = c / slices;
      const a = amp * (1 - 0.8 * Math.exp(-u * 4));
      const p1 = K1 * u - t * W1;
      const p2 = K2 * u - t * W2;
      const z = a * (Math.sin(p1) + 0.25 * Math.sin(p2));
      if (c > 0) {
        const dz = z - zs[c - 1];
        x += Math.sqrt(Math.max(ds * ds - dz * dz * 0.5, ds * ds * 0.4));
      }
      xs[c] = x;
      zs[c] = z;
      lit[c] = (a * (K1 * Math.cos(p1) + 0.25 * K2 * Math.cos(p2))) / fw;
      hgt[c] = fh;
      top[c] = y0 + amp * 0.2 * u * u + z * 0.14;
    }
  }

  function tf(a, b, c, d, e, f) {
    if (flip) ctx.setTransform(b, a, d, c, f, e);
    else ctx.setTransform(a, b, c, d, e, f);
  }

  function outline() {
    ctx.beginPath();
    for (let c = 0; c <= slices; c++) ctx.lineTo(xs[c], top[c]);
    for (let c = slices; c >= 0; c--) ctx.lineTo(xs[c], top[c] + hgt[c]);
    ctx.closePath();
  }

  function draw(t) {
    wave(t);
    const sw = flat.width / slices;

    ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let c = 0; c < slices; c++) {
      const dx = xs[c + 1] - xs[c];
      tf(
        dpr * dx,
        dpr * (top[c + 1] - top[c]),
        0,
        dpr * (hgt[c] + hgt[c + 1]) * 0.5,
        dpr * xs[c],
        dpr * top[c]
      );
      ctx.drawImage(flat, c * sw, 0, sw, flat.height, 0, 0, 1 + 0.6 / dx, 1);
    }
    tf(dpr, 0, 0, dpr, 0, 0);

    const span = xs[slices] - xs[0];
    const g = ctx.createLinearGradient(xs[0], 0, xs[slices], 0);
    for (let c = 0; c <= slices; c += 2) {
      const l = Math.max(-1, Math.min(1, -lit[c] * 0.4));
      g.addColorStop(
        (xs[c] - xs[0]) / span,
        l > 0
          ? `rgba(255, 255, 255, ${(Math.pow(l, 1.6) * 0.85).toFixed(3)})`
          : `rgba(19, 52, 45, ${(-l * 0.14).toFixed(3)})`
      );
    }
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    outline();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = Math.max(4, geo.fh * 0.05);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }

  function loop(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (now - last >= frameMs) {
      last = now;
      draw(now / 1000);
    }
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (!ready || reduce) return;
    if (!raf) raf = requestAnimationFrame(loop);
  }

  new ResizeObserver(() => {
    if (!layout()) return;
    draw(last / 1000 || 0.6);
    if (!ready) {
      ready = true;
      canvas.classList.add('is-ready');
      start();
    }
  }).observe(canvas);

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    start();
  }).observe(canvas);

  document.addEventListener('visibilitychange', start);
})();
