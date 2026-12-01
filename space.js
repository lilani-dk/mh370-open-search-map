// Animated space behind the globe (owner 2026-12-01: "full animated space"): a canvas BEHIND Cesium's transparent canvas.
// Drawn by us, no images: twinkling stars in three depths, a soft Milky Way band, a few faint galaxies and nebulae, a
// small far-off planet with a ring, a slow satellite, and a shooting star every 2-3 minutes. It runs at most ~30 fps, stops
// when the globe view or the tab is hidden, and holds still (no motion, no shooting stars) when the viewer asks for reduced
// motion. It only paints the background, so the globe (requestRenderMode) is not rendered more often.
(() => {
  'use strict';
  let cv, cx, W = 0, H = 0, dpr = 1, stars = [], far = [], neb = [], gal = [], raf = 0, running = false, last = 0, t0 = 0;
  let nextShoot = 0, shoot = null, sat = null, nextSat = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  function seed() {
    const area = W * H, n = Math.min(1600, Math.round(area / 1500));
    stars = Array.from({ length: n }, () => {
      const layer = Math.random() < .7 ? 0 : Math.random() < .8 ? 1 : 2;   // far, mid, near
      const hue = Math.random() < .12 ? rnd(200, 230) : Math.random() < .1 ? rnd(25, 45) : 0;
      return { x: Math.random() * W, y: Math.random() * H, r: [.5, .9, 1.5][layer] * rnd(.7, 1.2), a: [.45, .7, .95][layer] * rnd(.6, 1),
        tw: rnd(.6, 2.4), ph: Math.random() * TAU, hue, layer };
    });
    // a Milky Way band: many tiny dim stars along a tilted line, plus soft glow blobs
    const ang = -.42, cxm = W * .5, cym = H * .52, len = Math.hypot(W, H);
    far = Array.from({ length: Math.round(n * 2.2) }, () => { const s = rnd(-.5, .5) * len, off = (Math.random() + Math.random() + Math.random() - 1.5) * H * .09;
      return { x: cxm + Math.cos(ang) * s - Math.sin(ang) * off, y: cym + Math.sin(ang) * s + Math.cos(ang) * off, r: rnd(.3, .8), a: rnd(.2, .55) }; });
    neb = Array.from({ length: 11 }, (_, i) => { const s = rnd(-.45, .45) * len, off = rnd(-.06, .06) * H;
      return { x: cxm + Math.cos(ang) * s - Math.sin(ang) * off, y: cym + Math.sin(ang) * s + Math.cos(ang) * off, r: rnd(.08, .18) * Math.max(W, H),
        c: [[120, 140, 255], [190, 120, 255], [90, 190, 255], [255, 150, 200]][i % 4], a: rnd(.05, .1) }; });
    gal = Array.from({ length: 4 }, () => ({ x: rnd(.08, .92) * W, y: rnd(.08, .92) * H, r: rnd(14, 30), rot: Math.random() * Math.PI, tilt: rnd(.25, .55), a: rnd(.35, .6) }));
    planet = { x: W * rnd(.78, .9), y: H * rnd(.12, .25), r: Math.max(9, Math.min(W, H) * .018) };
  }
  let planet = null;

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0); seed(); draw(performance.now());
  }

  function glow(x, y, r, rgb, a) {
    const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fill();
  }

  function draw(now) {
    const t = (now - t0) / 1000, moving = !calm.matches;
    cx.fillStyle = '#02030a'; cx.fillRect(0, 0, W, H);
    for (const n of neb) glow(n.x, n.y, n.r, n.c.join(','), n.a);
    cx.fillStyle = '#cfd8ff';
    for (const s of far) { cx.globalAlpha = s.a; cx.fillRect(s.x, s.y, s.r * 2, s.r * 2); }
    cx.globalAlpha = 1;
    // galaxies: small tilted spirals of light
    for (const g of gal) {
      cx.save(); cx.translate(g.x, g.y); cx.rotate(g.rot + (moving ? t * .004 : 0)); cx.scale(1, g.tilt);
      glow(0, 0, g.r, '210,215,255', g.a * .55); glow(0, 0, g.r * .35, '255,240,220', g.a);
      cx.restore();
    }
    // stars: three depths, a slow drift (parallax) and a twinkle
    for (const s of stars) {
      const dx = moving ? ((t * [.6, 1.5, 3][s.layer]) % W) : 0;
      let x = s.x - dx; if (x < 0) x += W;
      const a = s.a * (moving ? .75 + .25 * Math.sin(t * s.tw + s.ph) : 1);
      cx.globalAlpha = a; cx.fillStyle = s.hue ? `hsl(${s.hue},80%,82%)` : '#ffffff';
      cx.beginPath(); cx.arc(x, s.y, s.r, 0, TAU); cx.fill();
      if (s.layer === 2 && a > .8) { cx.globalAlpha = a * .25; cx.fillRect(x - s.r * 3, s.y - .3, s.r * 6, .6); cx.fillRect(x - .3, s.y - s.r * 3, .6, s.r * 6); }
    }
    cx.globalAlpha = 1;
    // a far-off ringed planet
    if (planet) { const p = planet, g = cx.createLinearGradient(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r);
      g.addColorStop(0, '#f2d6a8'); g.addColorStop(.6, '#b98a5e'); g.addColorStop(1, '#3a2a20');
      cx.save(); cx.translate(p.x, p.y); cx.rotate(-.35);
      cx.strokeStyle = 'rgba(230,210,170,.55)'; cx.lineWidth = 1.4; cx.beginPath(); cx.ellipse(0, 0, p.r * 2.1, p.r * .55, 0, Math.PI, TAU); cx.stroke();
      cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, p.r, 0, TAU); cx.fill();
      cx.beginPath(); cx.ellipse(0, 0, p.r * 2.1, p.r * .55, 0, 0, Math.PI); cx.stroke(); cx.restore(); }
    if (moving) {
      // a slow satellite crossing now and then (a small blinking light)
      if (!sat && now > nextSat) { const fromLeft = Math.random() < .5; sat = { x: fromLeft ? -10 : W + 10, y: rnd(.15, .85) * H, vx: (fromLeft ? 1 : -1) * rnd(14, 24), vy: rnd(-4, 4), b: 0 }; }
      if (sat) { sat.x += sat.vx / 30; sat.y += sat.vy / 30; sat.b++;
        cx.fillStyle = `rgba(255,255,255,${(sat.b >> 3) % 4 === 0 ? .95 : .55})`; cx.beginPath(); cx.arc(sat.x, sat.y, 1.2, 0, TAU); cx.fill();
        if (sat.x < -20 || sat.x > W + 20) { sat = null; nextSat = now + rnd(40, 90) * 1000; } }
      // a shooting star every 2-3 minutes
      if (!shoot && now > nextShoot) { const x = rnd(.1, .9) * W, y = rnd(.05, .45) * H, ang = rnd(.35, .75) * (Math.random() < .5 ? 1 : -1) + Math.PI / 2 * (Math.random() < .5 ? 0 : 0);
        shoot = { x, y, vx: Math.cos(ang) * rnd(700, 1100) * (Math.random() < .5 ? -1 : 1), vy: Math.abs(Math.sin(ang)) * rnd(500, 800), life: 0, max: rnd(.6, 1.1) }; }
      if (shoot) { shoot.life += 1 / 30; const k = shoot.life / shoot.max, hx = shoot.x + shoot.vx * shoot.life, hy = shoot.y + shoot.vy * shoot.life;
        const tx = hx - shoot.vx * .12, ty = hy - shoot.vy * .12, g = cx.createLinearGradient(hx, hy, tx, ty), a = Math.sin(Math.min(1, k) * Math.PI);
        g.addColorStop(0, `rgba(255,255,255,${.95 * a})`); g.addColorStop(1, 'rgba(160,190,255,0)');
        cx.strokeStyle = g; cx.lineWidth = 2; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(tx, ty); cx.stroke();
        if (k >= 1) { shoot = null; nextShoot = now + rnd(120, 180) * 1000; } }
    }
  }

  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 33) return;   // ~30 fps is plenty for a background
    last = now; draw(now);
  }

  const SPACE = {
    mount(host) {
      if (cv) return;
      cv = document.createElement('canvas'); cv.className = 'space'; cv.setAttribute('aria-hidden', 'true');
      host.insertBefore(cv, host.firstChild); cx = cv.getContext('2d');
      t0 = performance.now(); nextShoot = t0 + rnd(20, 60) * 1000; nextSat = t0 + rnd(10, 30) * 1000;
      new ResizeObserver(resize).observe(cv); resize();
      calm.addEventListener?.('change', () => { if (calm.matches) { shoot = sat = null; } draw(performance.now()); });
    },
    start() { if (!cv || running) return; if (calm.matches) { draw(performance.now()); return; } running = true; last = 0; raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    shootNow() { nextShoot = 0; },   // for tests and screenshots
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) SPACE.stop(); else if (cv && cv.isConnected && cv.offsetParent !== null) SPACE.start(); });
  window.MH370_SPACE = SPACE;
})();
