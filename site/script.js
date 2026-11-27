// Motion for aryan. Without this script, or with prefers-reduced-motion, every element is simply there.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  // Write a brush mark stroke by stroke, the way it was lettered.
  function write(svg, delay = 0, per = 120) {
    const paths = $$('path', svg);
    paths.forEach((p, i) => {
      const L = p.getTotalLength();
      p.style.strokeDasharray = `${L} ${L}`;
      p.style.strokeDashoffset = String(L);
      p.style.transition = `stroke-dashoffset ${Math.max(180, L * 3.2)}ms cubic-bezier(.5,0,.3,1) ${delay + i * per}ms`;
    });
    requestAnimationFrame(() => requestAnimationFrame(() => paths.forEach((p) => { p.style.strokeDashoffset = '0'; })));
  }
  // Draw an object's outlines while its colour fills in behind them.
  function ink(svg) {
    $$('.part', svg).forEach((p) => {
      if (!p.getTotalLength) return;
      const L = p.getTotalLength();
      const dashed = p.getAttribute('stroke-dasharray');
      if (!dashed) { p.style.strokeDasharray = `${L} ${L}`; p.style.strokeDashoffset = String(L); }
      p.style.fillOpacity = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => { p.style.strokeDashoffset = '0'; p.style.fillOpacity = '1'; }));
    });
  }
  // A small dot runs along a path once.
  function run(dot, path, dur, done) {
    const L = path.getTotalLength(); const t0 = performance.now();
    const f = (now) => {
      const k = Math.min(1, (now - t0) / dur); const pt = path.getPointAtLength(L * ease(k));
      dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
      dot.setAttribute('opacity', k < .08 ? k / .08 : k > .9 ? (1 - k) / .1 : 1);
      if (k < 1) requestAnimationFrame(f); else if (done) done();
    };
    requestAnimationFrame(f);
  }

  function hero(T0 = 0) {
    const h = $('.hero'); if (!h) return;
    if (reduce) { h.classList.add('ready'); return; }
    setTimeout(() => h.classList.add('ready'), T0);
  }

  // Cards ink in as they arrive: outlines draw, then their colour settles (the panel itself stays).
  function drawIn(svg) {
    const els = $$('path, rect, circle, polygon', svg).filter((e, i) => i > 0 && !e.classList.contains('hl') && e.getAttribute('stroke') && e.getAttribute('stroke') !== 'none' && !e.getAttribute('stroke-dasharray') && e.getTotalLength);
    els.forEach((e, i) => {
      const L = e.getTotalLength(); if (!L) return;
      e.style.strokeDasharray = `${L} ${L}`; e.style.strokeDashoffset = String(L);
      const f = e.getAttribute('fill'); if (f && f !== 'none') e.style.fillOpacity = '0';
      e.style.transition = `stroke-dashoffset 1.1s cubic-bezier(.5,0,.3,1) ${Math.min(i * 35, 700)}ms, fill-opacity .7s ease ${Math.min(i * 35, 700) + 450}ms`;
    });
    requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((e) => { e.style.strokeDashoffset = '0'; e.style.fillOpacity = '1'; })));
  }
  function reveals() {
    const els = $$('.reveal');
    if (reduce || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add('in'); const art = $('.card-art', e.target); if (art) drawIn(art); io.unobserve(e.target); }), { rootMargin: '0px 0px -10% 0px' });
    els.forEach((e, i) => { e.style.transitionDelay = `${(i % 2) * 120}ms`; io.observe(e); });
    // Footer: the tags drop in one by one around the headline.
    const head = $('.ft-head');
    if (head) { const io3 = new IntersectionObserver((es) => { if (!es[0].isIntersecting) return; $$('.ft-tag', head).forEach((t, i) => setTimeout(() => t.classList.add('in'), 120 + i * 110)); io3.disconnect(); }, { threshold: .4 }); io3.observe(head); }
    const fmark = $('.ft-id .brand-mark');
    if (fmark) { const io2 = new IntersectionObserver((es) => { if (es[0].isIntersecting) { write(fmark, 100, 110); io2.disconnect(); } }, { threshold: .6 }); io2.observe(fmark); }
  }

  // Footer tags: drag one and it follows a little, with more resistance the further you pull, then springs back.
  function tags() {
    const pull = (d) => Math.sign(d) * 40 * (1 - Math.exp(-Math.abs(d) / 140));
    $$('.ft-tag').forEach((tag) => {
      const pill = $('span', tag); let sx = 0, sy = 0, raf = 0;
      const set = (x, y) => { pill.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
      const move = (e) => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => set(pull(e.clientX - sx), pull(e.clientY - sy))); };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cancelAnimationFrame(raf); tag.classList.remove('dragging'); pill.style.transition = 'transform .7s cubic-bezier(.2,1.6,.4,1), background-color .25s ease'; set(0, 0); };
      tag.addEventListener('pointerdown', (e) => { if (reduce) return; e.preventDefault(); sx = e.clientX; sy = e.clientY; tag.classList.add('dragging'); pill.style.transition = 'background-color .25s ease'; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
    });
  }

  // Intro, on every load: rulers and guides measure the first line, colour sweeps through the words line by
  // line, then the guides retract, the page clears and a selection box settles on the name. Returns the time
  // (ms) at which the rest of the hero should start arriving.
  function intro() {
    const root = document.documentElement, h1 = $('.hero h1'); if (!h1) return 0;
    const box = $('.name-box', h1);
    const sizeChip = () => { if (!box) return; const r = box.getBoundingClientRect(); box.dataset.size = `${Math.round(r.width)} \u00d7 ${Math.round(r.height)}`; };
    const settle = () => { root.dataset.intro = 'settled'; requestAnimationFrame(sizeChip); };
    const r1 = h1.getBoundingClientRect();
    if (reduce || r1.bottom < 0 || r1.top > innerHeight) { settle(); return 0; } // reloaded while scrolled away: skip it
    root.dataset.intro = 'appear';
    const lines = $$('.ln', h1);
    lines.forEach((ln, i) => ln.style.setProperty('--n', String(i)));
    [lines[0]].forEach((ln, i) => {
      const ws = $$('.w', ln); const rs = ws.map((w) => w.getBoundingClientRect());
      const L = Math.min(...rs.map((r) => r.left)), R = Math.max(...rs.map((r) => r.right));
      ws.forEach((w, k) => { w.style.setProperty('--lw', `${(R - L).toFixed(1)}px`); w.style.setProperty('--x', `${(rs[k].left - L).toFixed(1)}px`); w.style.setProperty('--line', String(i)); });
    });
    // the guides frame the first line: its words' extent, and the line box's height
    const first = lines[0], fr = first.getBoundingClientRect(), fw = $$('.w, .name', first).map((w) => w.getBoundingClientRect());
    const t = { left: Math.round(Math.min(...fw.map((r) => r.left))), right: Math.round(Math.max(...fw.map((r) => r.right))), top: Math.round(fr.top), bottom: Math.round(fr.bottom) };
    t.width = t.right - t.left; t.height = t.bottom - t.top;
    const rl = rulers(t);
    const out = 700 + 560 + 120; // just the first line sweeps
    setTimeout(() => { root.dataset.intro = 'sweep'; }, 700);
    setTimeout(() => { root.dataset.intro = 'out'; rl.dataset.phase = 'out'; }, out);
    setTimeout(() => { settle(); rl.remove(); }, out + 760);
    addEventListener('resize', () => { if (root.dataset.intro === 'settled') sizeChip(); });
    return out;
  }
  function rulers(t) {
    const vw = document.documentElement.clientWidth, W = vw - t.right, px = (n) => `${Math.round(n)}px`;
    const rl = document.createElement('div'); rl.className = 'rl'; rl.dataset.phase = 'idle'; rl.setAttribute('aria-hidden', 'true'); rl.style.top = px(scrollY);
    const el = (cls, st, label) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, st); if (label != null) { const s = document.createElement('span'); s.textContent = label; d.append(s); } rl.append(d); };
    el('rl-ticks rl-ticks-top', {}); el('rl-ticks rl-ticks-left', {});
    el('rl-v', { left: px(t.left) }); el('rl-v', { left: px(t.right), transitionDelay: '80ms' });
    el('rl-h', { top: px(t.top), transitionDelay: '140ms' }); el('rl-h', { top: px(t.bottom), transitionDelay: '220ms' });
    el('rl-hatch', { left: 0, width: px(t.left), top: px(t.top), height: px(t.height) });
    el('rl-hatch', { left: px(t.right + 1), width: px(W), top: px(t.top), height: px(t.height) });
    for (const [x, y] of [[t.left, t.top], [t.right, t.top], [t.left, t.bottom], [t.right, t.bottom]]) el('rl-cross', { left: px(x), top: px(y) });
    el('rl-dim rl-dim-h', { left: px(t.left), width: px(t.width), top: px(t.top - 30) }, t.width);
    el('rl-dim rl-dim-v', { left: px(t.left + 14), top: 0, height: px(t.top) }, t.top);
    if (W >= 64) el('rl-dim rl-dim-v', { left: px(t.right + 22), top: px(t.top), height: px(t.height) }, t.height);
    el('rl-note', { left: 0, width: px(t.left), top: px(t.bottom + 8) }, t.left);
    el('rl-note', { left: px(t.right), width: px(W), top: px(t.bottom + 8) }, W);
    document.body.append(rl);
    setTimeout(() => { rl.dataset.phase = 'in'; }, 40);
    return rl;
  }

  // The canvas: after the intro, a few Chiefs (my AI agent's mark, with its moods and reactions from Control
  // Room) join as collaborators in a design tool. Each is a cursor with a name tag; they resize the selection
  // on the name, select and underline words, press "Say hello", glance at you, and scoot off if you get close.
  const NS = 'http://www.w3.org/2000/svg';
  const el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); return e; };
  const EYE_X = [26.3, 40.3];
  // each Chief has its own eyes, so they're easy to tell apart: design keeps Chief's tilted pills, code has
  // square pixel eyes, review has round eyes behind glasses (moods change all three the same way)
  const SPECS = '<g class="specs" fill="none" stroke="#141414" stroke-width="2.2" stroke-linecap="round"><circle cx="26.3" cy="31.5" r="6.2"/><circle cx="40.3" cy="31.5" r="6.2"/><path d="M32.5 31 Q33.3 29.6 34.1 31"/></g>';
  function eyesFor(mood, role) {
    const ink = { fill: 'none', stroke: '#141414', 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    if (mood === 'sleep') { const z1 = el('text', { x: 47, y: 19, class: 'cz' }), z2 = el('text', { x: 53, y: 11, class: 'cz cz2', 'font-size': 7 }); z1.textContent = 'z'; z2.textContent = 'z'; return [...EYE_X.map((cx) => el('path', { d: `M${cx - 3.4} 31 q3.4 3.2 6.8 0`, ...ink })), z1, z2]; }
    if (mood === 'happy') return EYE_X.map((cx) => el('path', { d: `M${cx - 3.6} 33.5 q3.6 -5 7.2 0`, ...ink }));
    if (mood === 'dizzy') return EYE_X.map((cx) => el('path', { d: `M${cx - 2.8} 28.7 l5.6 5.6 M${cx + 2.8} 28.7 l-5.6 5.6`, class: 'cx', ...ink, 'stroke-width': 3 }));
    if (!mood && role === 'code') return EYE_X.map((cx) => el('rect', { x: cx - 3.6, y: 27.8, width: 7.2, height: 7.2, rx: 1.4, fill: '#141414' }));
    if (!mood && role === 'review') return EYE_X.map((cx) => el('circle', { cx, cy: 31.5, r: 3, fill: '#141414' }));
    const half = mood === 'calm';
    return EYE_X.map((cx) => el('rect', { x: cx - (half ? 2.8 : 2.3), y: half ? 30.4 : 26, width: half ? 5.6 : 4.6, height: half ? 3.8 : 11, rx: half ? 1.9 : 2.3, fill: '#141414', transform: `rotate(${half ? 4 : 8} ${cx} 31.5)` }));
  }
  const HEX = 'M23.5 5.5h17a6 6 0 0 1 5.2 3l8.5 14.7a6 6 0 0 1 0 6l-8.5 14.7a6 6 0 0 1-5.2 3h-17a6 6 0 0 1-5.2-3L9.8 29.2a6 6 0 0 1 0-6l8.5-14.7a6 6 0 0 1 5.2-3z';
  const CURSOR = 'M2 1.5 L2 18.5 L6.6 14.2 L9.8 21.2 L13 19.8 L9.9 12.9 L16.2 12.6 Z';
  function mates(T0) {
    const hero = $('.hero'), copy = $('.hero-copy'); if (!hero || !copy) return;
    const phone = matchMedia('(max-width: 820px)').matches;
    const layer = document.createElement('div'); layer.className = 'mates'; layer.setAttribute('aria-hidden', 'true'); hero.append(layer);
    // each Chief moves, idles and reacts its own way: design is precise and curious (a head tilt, measured curves),
    // code is quick and twitchy (snappy moves that overshoot, a fast bob), review is slow and deliberate (wide,
    // smooth sweeps, a thoughtful nod)
    const EASE = { inout: (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), snap: (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2), sine: (k) => -(Math.cos(Math.PI * k) - 1) / 2 };
    const ROLES = [
      { role: 'design', c: '#e8603c', from: [-.08, .12], speed: 1, bend: .22, ease: 'inout', clicks: ['spin', 'wink', 'happy', 'nod'] },
      { role: 'code', c: '#2f8f6a', from: [-.06, .9], speed: .6, bend: .06, ease: 'snap', clicks: ['happy', 'happy', 'spin', 'wink'] },
      { role: 'review', c: '#7b61d9', from: [1.06, .3], speed: 1.45, bend: .38, ease: 'sine', clicks: ['nod', 'wink', 'nod', 'happy'] },
    ].slice(0, phone ? 2 : 3);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const H = () => hero.getBoundingClientRect();
    const rel = (r) => { const h = H(); return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }; };
    const M = ROLES.map((R, i) => {
      const m = document.createElement('div'); m.className = 'mate'; m.style.setProperty('--c', R.c);
      m.innerHTML = `<div class="mate-b" style="--md:${-i * 1.7}s"><svg class="mate-cursor" viewBox="0 0 22 22"><path d="${CURSOR}" fill="${R.c}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`
        + `<span class="mate-tag"><svg class="mate-face" viewBox="2 4 60 60"><defs><radialGradient id="mg${i}" cx="30%" cy="22%" r="85%"><stop offset="0" stop-color="#ffc27a"/><stop offset=".45" stop-color="#f7963a"/><stop offset="1" stop-color="#e0761c"/></radialGradient></defs>`
        + `<g class="cm"><g class="cb"><path d="${HEX}" transform="translate(0 6)" fill="url(#mg${i})"/><g class="ce">${EYE_X.map((x) => `<rect x="${x - 2.3}" y="26" width="4.6" height="11" rx="2.3" fill="#141414" transform="rotate(8 ${x} 31.5)"/>`).join('')}</g></g></g></svg>`
        + `<b>Chief</b><i>${R.role}</i></span></div>`;
      layer.append(m);
      m.classList.add(`m-${R.role}`); const g = $('.cm', m); g.classList.add(`r-${R.role}`); g.style.setProperty('--cd', `${-(i * 2.1).toFixed(1)}s`);
      $('.ce', g).replaceChildren(...eyesFor(null, R.role)); if (R.role === 'review') $('.cb', g).insertAdjacentHTML('beforeend', SPECS);
      return { ...R, el: m, g, eyes: $('.ce', g), x: 0, y: 0, moving: false, poke: null, t: 0, mood: null };
    });
    let HW = H().width; addEventListener('resize', () => { HW = H().width; });
    const put = (m, x, y) => { m.x = x; m.y = y; m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; m.el.classList.toggle('flip', x > HW - (phone ? 130 : 170)); };
    const look = (m, dx, dy) => { const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160); m.g.style.setProperty('--lx', `${(dx / d * 3.4 * k).toFixed(2)}px`); m.g.style.setProperty('--ly', `${(dy / d * 2.6 * k).toFixed(2)}px`); };
    // glide along a gentle curve; step(k) runs every frame (for drags)
    const move = (m, x, y, dur, step) => new Promise((res) => {
      const x0 = m.x, y0 = m.y, dist = Math.hypot(x - x0, y - y0); if (dist < 1) { res(); return; }
      dur = dur || Math.min(1500, 450 + dist * 1.6) * m.speed; const ez = EASE[m.ease];
      const bend = (Math.random() < .5 ? -1 : 1) * Math.min(90, dist * m.bend), cx = (x0 + x) / 2 - (y - y0) / dist * bend, cy = (y0 + y) / 2 + (x - x0) / dist * bend;
      const t0 = performance.now(); m.moving = true; look(m, x - x0, y - y0);
      const f = (now) => { const k = Math.min(1, (now - t0) / dur), e = ez(k), u = 1 - e;
        const nx = u * u * x0 + 2 * u * e * cx + e * e * x; m.el.style.setProperty('--lean', `${Math.max(-16, Math.min(16, (nx - m.x) * 1.6)).toFixed(1)}deg`);
        put(m, nx, u * u * y0 + 2 * u * e * cy + e * e * y); if (step) step(e);
        if (k < 1) requestAnimationFrame(f); else { m.moving = false; m.el.style.setProperty('--lean', '0deg'); res(); } };
      requestAnimationFrame(f);
    });
    const click = async (m) => { m.el.classList.add('click'); await wait(150); m.el.classList.remove('click'); };
    // faces: Chief's moods and reactions
    const setMood = (m, md) => { if (m.mood === md) return; m.mood = md; m.eyes.replaceChildren(...eyesFor(md, m.role)); for (const k of ['happy', 'dizzy']) m.g.classList.toggle(k, k === md); };
    const react = (m, kind, ms = 1500) => {
      if (m.poke === 'dizzy') return; m.poke = kind; m.g.classList.remove('poke-spin', 'poke-wink', 'poke-nod'); $$('.wk', m.g).forEach((x) => x.remove()); setMood(m, null); void m.g.getBoundingClientRect();
      if (kind === 'happy' || kind === 'dizzy') setMood(m, kind); else m.g.classList.add(`poke-${kind}`);
      if (kind === 'wink') { const cx = EYE_X[1]; m.eyes.append(el('path', { d: `M${cx - 3.2} 33 Q${cx} 28.6 ${cx + 3.2} 33`, fill: 'none', stroke: '#141414', 'stroke-width': 3.4, 'stroke-linecap': 'round', transform: `rotate(8 ${cx} 31.5)`, class: 'wk wk-lid' })); }
      clearTimeout(m.t); m.t = setTimeout(() => { m.poke = null; m.g.classList.remove('poke-spin', 'poke-wink', 'poke-nod'); $$('.wk', m.g).forEach((x) => x.remove()); setMood(m, null); }, ms);
    };
        M.forEach((m) => { let taps = []; $('.mate-tag', m.el).addEventListener('click', () => { reveal(); // clicking a Chief reveals "Hide cursors"
 const now = Date.now(); taps = taps.filter((t) => now - t < 2500).concat(now); if (taps.length >= 5) { taps = []; react(m, 'dizzy', 2600); } else react(m, m.clicks[(m.n = (m.n ?? -1) + 1) % m.clicks.length]); }); });
    // ---- what they do
    const taken = new Set();
    const words = () => $$('.hero h1 .w').filter((w) => !w.closest('.name') && !taken.has(w));
    const pickWord = () => { const ws = words(); return ws[Math.floor(Math.random() * ws.length)]; };
    async function select(m, w = pickWord()) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect());
      await move(m, r.x - 2, r.y + r.h * .62); await click(m);
      w.style.setProperty('--sel', m.c); w.classList.add('sel');
      await move(m, r.x + r.w + 2, r.y + r.h * .62, 380);
      await wait(1700); w.classList.remove('sel'); taken.delete(w);
    }
    async function underline(m, w = pickWord(), stamp = false) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect()), y = r.y + r.h - 6, wd = r.w + 6;
      await move(m, r.x - 3, y);
      const sv = el('svg', { class: 'mark-line', width: wd, height: 12, viewBox: `0 0 ${wd} 12` }); sv.style.left = `${r.x - 3}px`; sv.style.top = `${y - 4}px`;
      const p = el('path', { d: `M2 6 C ${wd * .3} 3, ${wd * .6} 10, ${wd - 2} 5`, fill: 'none', stroke: m.c, 'stroke-width': 3.2, 'stroke-linecap': 'round', opacity: .85 }); sv.append(p); hero.append(sv);
      const L = p.getTotalLength(); p.style.strokeDasharray = `${L} ${L}`; p.style.strokeDashoffset = String(L);
      await move(m, r.x + r.w + 3, y + 1, 560, (e) => { p.style.strokeDashoffset = String(L * (1 - e)); });
      if (stamp) { await click(m); const ck = document.createElement('span'); ck.className = 'check'; ck.style.cssText = `left:${r.x + r.w + 8}px;top:${r.y + r.h * .2}px;--mc:${m.c}`; ck.textContent = '✓'; hero.append(ck); react(m, 'nod', 1000); setTimeout(() => { ck.classList.add('gone'); setTimeout(() => ck.remove(), 500); }, 2000); }
      await wait(2200); sv.classList.add('gone'); setTimeout(() => sv.remove(), 700); taken.delete(w);
    }
    async function resize(m) {
      const nb = $('.name-box'); if (!nb || taken.has(nb)) return; taken.add(nb);
      const hd = nb.querySelector('i:nth-child(4)'), r = rel(hd.getBoundingClientRect()), b0 = nb.getBoundingClientRect();
      await move(m, r.x + r.w / 2, r.y + r.h / 2); nb.style.setProperty('--mc', m.c); nb.classList.add('grab'); await click(m);
      const size = (dx, dy) => { nb.style.right = `calc(-.14em - ${dx.toFixed(1)}px)`; nb.style.bottom = `calc(.02em - ${dy.toFixed(1)}px)`; nb.dataset.size = `${Math.round(b0.width + dx)} × ${Math.round(b0.height + dy)}`; };
      const DX = 26, DY = 12, sx = m.x, sy = m.y;
      await move(m, sx + DX, sy + DY, 620, (e) => size(DX * e, DY * e)); await wait(500);
      await move(m, sx, sy, 520, (e) => size(DX * (1 - e), DY * (1 - e)));
      nb.style.right = ''; nb.style.bottom = ''; nb.dataset.size = `${Math.round(b0.width)} × ${Math.round(b0.height)}`; nb.classList.remove('grab'); taken.delete(nb);
    }
    let lastPress = 0; // only one Chief presses "Say hello" at a time, with a long gap before the next
    async function press(m) {
      const b = $('.hero .btn'); if (!b || taken.has(b) || Date.now() - lastPress < 15000 || hero.classList.contains('saying')) return wander(m); taken.add(b); lastPress = Date.now();
      const r = rel(b.getBoundingClientRect()); await move(m, r.x + r.w * .62, r.y + r.h * .55);
      b.style.setProperty('--mc', m.c); b.classList.add('mate-press'); await click(m); await wait(900); b.classList.remove('mate-press'); taken.delete(b); lastPress = Date.now();
    }
    // design's signature: drags a marquee across empty canvas, with its size chip
    async function marquee(m) {
      const h = H(), c = rel(copy.getBoundingClientRect()), left = Math.random() < .5;
      const w = 90 + Math.random() * 60, ht = 50 + Math.random() * 40;
      const x = left ? Math.max(16, c.x - w - 70 - Math.random() * 60) : Math.min(h.width - w - 16, c.x + c.w + 60 + Math.random() * 60), y = h.height * (.18 + Math.random() * .5);
      await move(m, x, y); await click(m);
      const box = document.createElement('div'); box.className = 'marq'; box.style.cssText = `left:${x}px;top:${y}px;--mc:${m.c}`; hero.append(box);
      await move(m, x + w, y + ht, 700, (e) => { box.style.width = `${w * e}px`; box.style.height = `${ht * e}px`; box.dataset.size = `${Math.round(w * e)} × ${Math.round(ht * e)}`; });
      await wait(900); box.classList.add('gone'); setTimeout(() => box.remove(), 500);
    }
    // code's signature: parks at the end of a line and types a little code, then backspaces it
    const SNIPS = ['agent.run()', 'retry(3)', 'await ship()', '// TODO: sleep', 'git push', 'npm test ✓'];
    async function type(m) {
      const lines = $$('.hero h1 .soft'), ln = lines[Math.floor(Math.random() * lines.length)], ws = $$('.w', ln), last = ws[ws.length - 1]; if (!last || taken.has(ln)) return; taken.add(ln);
      const r = rel(last.getBoundingClientRect()), x = r.x + r.w + 10, y = r.y + r.h * .3;
      await move(m, x + 2, y + 4); await click(m);
      const t = document.createElement('span'); t.className = 'typed'; t.style.cssText = `left:${x}px;top:${y}px;--mc:${m.c}`; hero.append(t);
      const txt = SNIPS[Math.floor(Math.random() * SNIPS.length)];
      for (let i = 1; i <= txt.length; i++) { t.textContent = txt.slice(0, i); put(m, x + t.offsetWidth + 2, y + 4); m.el.classList.toggle('tap', i % 2 === 0); await wait(60 + Math.random() * 70); }
      m.el.classList.remove('tap'); await wait(1100);
      for (let i = txt.length; i >= 0; i--) { t.textContent = txt.slice(0, i); put(m, x + t.offsetWidth + 2, y + 4); await wait(28); }
      t.remove(); taken.delete(ln);
    }
    // review's signatures: rings a word by hand (the cursor goes round it), and approves what it underlined
    async function circle(m, w = pickWord()) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect()), pad = 10, W = r.w + pad * 2, Hh = r.h * .72 + pad;
      const sv = el('svg', { class: 'mark-line', width: W + 8, height: Hh + 8, viewBox: `-4 -4 ${W + 8} ${Hh + 8}` }); sv.style.left = `${r.x - pad - 4}px`; sv.style.top = `${r.y + r.h * .14 - pad / 2 - 4}px`;
      const d = `M${W * .55} 1 C ${W * .95} 0, ${W + 2} ${Hh * .55}, ${W * .7} ${Hh} C ${W * .35} ${Hh + 3}, -3 ${Hh * .8}, 1 ${Hh * .4} C 4 ${Hh * .08}, ${W * .35} -2, ${W * .62} 3`;
      const p = el('path', { d, fill: 'none', stroke: m.c, 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: .85 }); sv.append(p); hero.append(sv);
      const L = p.getTotalLength(); p.style.strokeDasharray = `${L} ${L}`; p.style.strokeDashoffset = String(L);
      const ox = r.x - pad - 4 + 4, oy = r.y + r.h * .14 - pad / 2; const s0 = p.getPointAtLength(0);
      await move(m, ox + s0.x, oy + s0.y);
      await new Promise((res) => { const t0 = performance.now(), D = 1100; const f = (now) => { const k = Math.min(1, (now - t0) / D), e = EASE.sine(k), q = p.getPointAtLength(L * e); p.style.strokeDashoffset = String(L * (1 - e)); put(m, ox + q.x, oy + q.y); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      await wait(1800); sv.classList.add('gone'); setTimeout(() => sv.remove(), 700); taken.delete(w);
    }
    async function approve(m) {
      const w = pickWord(); if (!w) return; await underline(m, w, true);
    }
    let px = null, py = null; // the visitor's pointer, in hero coordinates
    async function peek(m) {
      if (px == null) return wander(m);
      const a = Math.random() * Math.PI * 2; await move(m, px + Math.cos(a) * 90, py + Math.sin(a) * 60);
      look(m, px - m.x, py - m.y); react(m, 'happy', 1200); await wait(1300);
    }
    async function wander(m) {
      const h = H(), c = rel(copy.getBoundingClientRect()), side = Math.random() < .5;
      const x = side ? c.x - 60 - Math.random() * Math.max(40, c.x - 120) : c.x + c.w + 30 + Math.random() * Math.max(40, h.width - c.x - c.w - 160);
      await move(m, Math.max(10, Math.min(h.width - 150, x)), h.height * (.15 + Math.random() * .7)); await wait(900);
    }
    // ---- more of each Chief's moves
    const fade = (n, after) => setTimeout(() => { n.classList.add('gone'); setTimeout(() => n.remove(), 600); }, after);
    const add = (cls, css, txt) => { const n = document.createElement('div'); n.className = cls; n.style.cssText = css; if (txt != null) n.textContent = txt; hero.append(n); return n; };
    const others = (m) => M.filter((o) => o !== m && !o.moving && !o.poke);
    // design: rotates a word with its rotate handle, the angle reading out as it turns
    async function rotate(m, w = pickWord()) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect()), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const bx = add('rbox', `left:${r.x - 5}px;top:${r.y + r.h * .12}px;width:${r.w + 10}px;height:${r.h * .76}px;--mc:${m.c}`); bx.innerHTML = '<i></i><b>0°</b>';
      const hx = cx, hy = r.y + r.h * .12 - 24, R = cy - hy;
      await move(m, hx, hy); await click(m);
      const A = (Math.random() < .5 ? -1 : 1) * (9 + Math.random() * 6), chip = bx.querySelector('b');
      const turn = (from, to, D) => new Promise((res) => { const t0 = performance.now(); const f = (now) => { const k = Math.min(1, (now - t0) / D), e = EASE.inout(k), a = from + (to - from) * e, rad = a * Math.PI / 180;
        w.style.rotate = `${a.toFixed(2)}deg`; bx.style.rotate = `${a.toFixed(2)}deg`; chip.textContent = `${Math.round(a)}°`; put(m, cx + Math.sin(rad) * R, cy - Math.cos(rad) * R); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      await turn(0, A, 700); await wait(1000); await turn(A, 0, 550);
      w.style.rotate = ''; bx.remove(); taken.delete(w);
    }
    // design: eyedropper - samples a word's colour, then paints it its own for a moment
    const DROP = 'M3 3 L7 4 L15 12 L12 15 L4 7 Z M14 11 L17 8 Q19 6 21 8 Q23 10 21 12 L18 15 Z';
    async function pick(m, w = pickWord()) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect()), path = $('.mate-cursor path', m.el);
      path.setAttribute('d', DROP); await move(m, r.x + r.w * .5, r.y + r.h * .5); await click(m);
      const soft = !!w.closest('.soft'), sw = add('swatch', `left:${m.x + 20}px;top:${m.y - 30}px;--sw:${soft ? 'rgba(31,29,43,.5)' : '#1f1d2b'};--mc:${m.c}`, soft ? '#1F1D2B · 50%' : '#1F1D2B');
      await wait(800); sw.style.setProperty('--sw', m.c); sw.textContent = m.c.toUpperCase(); w.style.transition = 'color .4s'; w.style.color = m.c; await click(m);
      await wait(1300); w.style.color = ''; fade(sw, 0); path.setAttribute('d', CURSOR); setTimeout(() => { w.style.transition = ''; taken.delete(w); }, 500);
    }
    // design: alt-hover measurement between the headline and the button
    async function measure(m) {
      const c = rel(copy.getBoundingClientRect()), b = rel($('.hero .btn').getBoundingClientRect()), x = b.x + b.w + 18, top = c.y + c.h, gap = Math.round(b.y - top);
      if (gap < 8) return wander(m);
      await move(m, b.x + b.w * .7, b.y + b.h * .5);
      const d = add('dist', `left:${x}px;top:${top}px;height:${gap}px;--mc:${m.c}`); const chip = add('chip', `left:${x + 8}px;top:${top + gap / 2 - 9}px;--mc:${m.c}`, String(gap));
      look(m, 0, -1); await wait(1500); fade(d, 0); fade(chip, 0); await wait(400);
    }
    // design: opens the font menu on a word and tries another style
    async function font(m, w = pickWord()) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect());
      await move(m, r.x + r.w * .5, r.y + r.h * .55); await click(m);
      const menu = add('fmenu', `left:${m.x + 16}px;top:${m.y + 20}px;--mc:${m.c}`); menu.innerHTML = '<span data-o="serif">Iowan Old Style</span><span data-o="em">Italic</span><span data-o="mono">Mono</span>';
      await wait(450);
      const pick = Math.random() < .6 ? 'em' : 'mono', opt = menu.querySelector(`[data-o=${pick}]`), o = rel(opt.getBoundingClientRect());
      await move(m, o.x + o.w * .55, o.y + o.h * .55, 480); opt.classList.add('on'); await click(m);
      w.classList.add(pick); fade(menu, 150); react(m, 'happy', 900);
      await wait(1800); w.classList.remove(pick); taken.delete(w);
    }
    // code: sets a breakpoint on a line and steps through the next ones
    async function debug(m) {
      const lines = $$('.hero h1 .ln'), i = Math.floor(Math.random() * (lines.length - 2)), c = rel(copy.getBoundingClientRect()), gx = c.x - 28;
      const ln = lines[i]; if (!ln || taken.has(ln)) return wander(m); taken.add(ln);
      const L = (k) => rel(lines[k].getBoundingClientRect());
      let r0 = L(i); await move(m, gx, r0.y + r0.h * .5); await click(m);
      const dot = add('bp', `left:${gx}px;top:${r0.y + r0.h / 2}px`), hl = add('bpline', `left:${c.x - 12}px;top:${r0.y}px;width:${c.w + 24}px;height:${r0.h}px;--mc:${m.c}`);
      const chip = add('chip', `left:${gx - 8}px;top:${r0.y + r0.h / 2 - 9}px;--mc:${m.c};translate:-100% 0`, `paused · line ${i + 1}`);
      await wait(900);
      for (let k = i + 1; k <= i + 2 && lines[k]; k++) { const rk = L(k); hl.style.top = `${rk.y}px`; chip.textContent = `step · line ${k + 1}`; chip.style.top = `${rk.y + rk.h / 2 - 9}px`; await move(m, gx + 6, rk.y + rk.h * .5, 260); await click(m); await wait(650); }
      chip.textContent = '✓ continue'; react(m, 'happy', 900); fade(dot, 500); fade(hl, 500); fade(chip, 700); await wait(900); taken.delete(ln);
    }
    // code: runs the tests in a tiny terminal
    async function run(m) {
      const c = rel(copy.getBoundingClientRect()), h = H(), right = Math.random() < .5, x = right ? Math.min(h.width - 200, c.x + c.w + 50) : Math.max(12, c.x - 230), y = h.height * (.25 + Math.random() * .4);
      await move(m, x + 150, y + 54); await click(m);
      const t = add('term', `left:${x}px;top:${y}px;--mc:${m.c}`); const l1 = document.createElement('b'), l2 = document.createElement('i'); t.append(l1, l2);
      for (const ch of '$ npm test') { l1.textContent += ch; m.el.classList.toggle('tap'); await wait(55); }
      m.el.classList.remove('tap'); await wait(500); l2.textContent = `✓ ${12 + Math.floor(Math.random() * 30)} passed`; react(m, 'happy', 900);
      fade(t, 1500); await wait(1700);
    }
    // code: a burst of quick zips, leaving afterimages
    async function dash(m) {
      const h = H();
      for (let i = 0; i < 3; i++) {
        const gh = m.el.cloneNode(true); gh.classList.add('ghost'); gh.classList.remove('in'); $('.mate-tag', gh)?.remove(); layer.append(gh); setTimeout(() => gh.remove(), 500);
        await move(m, Math.max(10, Math.min(h.width - 160, m.x + (Math.random() - .5) * 260)), Math.max(10, Math.min(h.height - 60, m.y + (Math.random() - .5) * 160)), 260);
      }
      react(m, 'spin', 900); await wait(900);
    }
    // review: drops a comment pin
    let pins = 0;
    async function pin(m, w = pickWord()) {
      if (!w) return; const r = rel(w.getBoundingClientRect()); await move(m, r.x + r.w - 2, r.y + 2); await click(m);
      const p = add('pin', `left:${r.x + r.w - 4}px;top:${r.y - 22}px;--mc:${m.c}`, String(++pins)); react(m, 'nod', 1000); fade(p, 2600); await wait(1200);
    }
    // review: strikes a word through, thinks better of it, and undoes it
    async function strike(m, w = pickWord()) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect()), y = r.y + r.h * .55;
      await move(m, r.x - 2, y); const ln = add('strike', `left:${r.x - 2}px;top:${y}px;width:0;--mc:${m.c}`);
      await move(m, r.x + r.w + 2, y, 520, (e) => { ln.style.width = `${(r.w + 4) * e}px`; });
      react(m, 'dizzy', 900); await wait(1000);
      await move(m, r.x - 2, y, 420, (e) => { ln.style.width = `${(r.w + 4) * (1 - e)}px`; }); ln.remove(); react(m, 'happy', 800); taken.delete(w); await wait(600);
    }
    // review: inspects a word through a magnifier
    async function lens(m, w = pickWord()) {
      if (!w) return; taken.add(w); const r = rel(w.getBoundingClientRect()), y = r.y + r.h * .5, fs = parseFloat(getComputedStyle(w).fontSize), Z = 1.8;
      await move(m, r.x, y);
      const L = add('lens', `--mc:${m.c};left:${r.x}px;top:${y}px`); const inner = document.createElement('span'); inner.textContent = w.textContent; inner.style.fontSize = `${fs * Z}px`; inner.style.color = getComputedStyle(w).color; L.append(inner);
      await move(m, r.x + r.w, y, 1400, (e) => { L.style.left = `${m.x}px`; L.style.top = `${m.y}px`; inner.style.translate = `${-(e * r.w * Z) + 36}px -50%`; });
      await wait(300); fade(L, 0); taken.delete(w); await wait(500);
    }
    const PLAN = { design: [resize, marquee, select, press, font, pick, measure, rotate], code: [type, select, press, debug, run, dash, type], review: [approve, circle, underline, peek, pin, strike, lens] };
    // phones: only the moves that fit a narrow screen (no typing past the line ends, no marquees or terminals in margins that aren't there)
    if (phone) Object.assign(PLAN, { design: [resize, select, press, font, pick, rotate], code: [select, press, debug, dash, select] });
    // little things in between, different per Chief
    const IDLE = { design: (m) => { look(m, Math.random() - .5, Math.random() - .5); }, code: (m) => { if (Math.random() < .4) react(m, 'spin', 800); }, review: (m) => { if (Math.random() < .5) react(m, 'nod', 1000); } };
    // never the same move twice in a row: each Chief works through a shuffled bag of its moves
    const next = (m) => { if (!m.bag || !m.bag.length) { const b = [...new Set(PLAN[m.role])].sort(() => Math.random() - .5); if (b[0] === m.last && b.length > 1) b.push(b.shift()); m.bag = b; } m.last = m.bag.shift(); return m.last; };
    // ---- the visitor: tag their cursor "you"; Chiefs nearby scoot out of the way, and glance at it
    const me = $('.cursor');
    addEventListener('pointermove', (e) => {
      const t = e.target instanceof Element ? e.target : null; if (me) me.classList.toggle('you', !!(t && t.closest('.hero')) && !hero.classList.contains('quiet'));
      const h = H(); px = e.clientX - h.left; py = e.clientY - h.top;
      for (const m of M) {
        if (!m.moving && !m.poke) look(m, px - m.x - 30, py - m.y - 30);
        const dx = m.x + 40 - px, dy = m.y + 30 - py, d = Math.hypot(dx, dy);
        if (d < 70 && !m.moving && !m.busy) { m.scoot = true; move(m, m.x + dx / d * 90, m.y + dy / d * 70, 420).then(() => { m.scoot = false; }); }
      }
    }, { passive: true });
    let visible = true; new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(hero);
    const free = () => visible && !document.hidden && !hero.classList.contains('saying') && !hero.classList.contains('quiet');
    // "Hide cursors": for anyone who'd rather just read. Remembered for next time.
    const tg = $('.quiet-toggle', hero);
    // the button shows after a Chief is clicked, and goes away again after 10 s unless the cursors are hidden
    // (it waits while you're pointing at it)
    let tgT = 0, overTg = false;
    const reveal = () => { hero.classList.add('met'); clearTimeout(tgT); const later = () => { tgT = setTimeout(() => { if (overTg) { later(); return; } if (!hero.classList.contains('quiet')) hero.classList.remove('met'); }, 10000); }; later(); };
    if (tg) { tg.addEventListener('pointerenter', () => { overTg = true; }); tg.addEventListener('pointerleave', () => { overTg = false; }); }
    const quiet = (on) => { hero.classList.toggle('quiet', on); if (tg) { tg.setAttribute('aria-pressed', String(on)); $('span', tg).textContent = on ? 'Show cursors' : 'Hide cursors'; } try { localStorage.setItem('quiet', on ? '1' : ''); } catch {} if (me) me.classList.toggle('you', false); };
    let saved = ''; try { saved = localStorage.getItem('quiet') || ''; } catch {}
    quiet(!!saved); if (saved) hero.classList.add('met'); // hidden last time: keep the way back visible
    if (tg) tg.addEventListener('click', () => { const on = !hero.classList.contains('quiet'); quiet(on); if (on) clearTimeout(tgT); else reveal(); });
    async function life(m, first) {
      if (first) { m.busy = true; await first(m); m.busy = false; }
      for (;;) {
        await wait(1400 + Math.random() * 2400);
        while (!free() || m.scoot) await wait(700);
        if (Math.random() < .6) { IDLE[m.role](m); await wait(700); }
        const act = next(m); m.busy = true; others(m).forEach((o) => look(o, m.x - o.x, m.y - o.y)); await act(m); m.busy = false;
      }
    }
    // "Say hello": they all look at the button and cheer
    let saying = false;
    new MutationObserver(() => { const now = hero.classList.contains('saying'); if (now && !saying) { const r = rel($('.hero .btn').getBoundingClientRect()); M.forEach((m, i) => { look(m, r.x + r.w / 2 - m.x - 30, r.y - m.y - 30); setTimeout(() => react(m, 'happy', 1300), i * 90); }); } saying = now; }).observe(hero, { attributes: true, attributeFilter: ['class'] });
    // ---- arrival: in from the edges once the intro has settled
    const h0 = H(); M.forEach((m) => put(m, m.from[0] * h0.width, m.from[1] * h0.height));
    if (reduce) { const c = rel(copy.getBoundingClientRect()); M.forEach((m, i) => { put(m, i % 2 ? c.x + c.w + 40 : c.x - 170, c.y + 40 + i * 90); m.el.classList.add('in'); }); return; }
    const FIRST = { design: resize, code: (m) => select(m, $$('.hero h1 .w').find((w) => /AI/.test(w.textContent))), review: (m) => underline(m, $$('.hero h1 .w').find((w) => /systems/.test(w.textContent))) };
    setTimeout(() => M.forEach((m, i) => setTimeout(() => { m.el.classList.add('in'); life(m, FIRST[m.role]); }, i * 450)), T0 + 900);
  }

  function start() {
    const T0 = intro();
    const mark = $('.nav .brand-mark');
    if (mark && !reduce) write(mark, T0 + 80, 90);
    hero(T0); reveals(); tags(); mates(T0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// ---------------- shared: the cursor, the About page's experience list and its portrait doodles
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  // Blue arrow follows the pointer; links tilt it, and the footer turns it cream.
  if (fine) {
    const c = document.createElement('div'); c.className = 'cursor'; c.setAttribute('aria-hidden', 'true'); c.dataset.label = 'you'; document.body.append(c)
    c.innerHTML = '<svg viewBox="0 0 22 22"><path d="M2 1.5 L2 18.5 L6.6 14.2 L9.8 21.2 L13 19.8 L9.9 12.9 L16.2 12.6 Z" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    addEventListener('pointerdown', () => c.classList.add('down')); addEventListener('pointerup', () => c.classList.remove('down'));
    document.documentElement.classList.add('has-cursor');
    let x = -50, y = -50, cx = -50, cy = -50, raf = 0;
    const loop = () => { cx = x; cy = y; c.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`; raf = Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(loop) : 0; };
    addEventListener('pointermove', (e) => {
      x = e.clientX; y = e.clientY; c.classList.add('on');
      const t = e.target instanceof Element ? e.target : null;
      const social = t?.closest('.hello a[aria-label]');
      const label = social?.getAttribute('aria-label');
      c.dataset.label = label ? (label.toLowerCase() === 'email' ? 'Email' : label) : 'you';
      c.classList.toggle('link', !!(t && t.closest('a, button, .ft-tag, [data-label], .mate-tag, .card')));
      c.classList.toggle('dark', !!(t && t.closest('footer')));
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener('pointerleave', () => c.classList.remove('on'));
    addEventListener('blur', () => c.classList.remove('on'));
  }
  // Say hello: hover or tap opens the links above the button.
  const hello = document.querySelector('.hello');
  if (hello) {
    const hero = hello.closest('.hero'), btn = hello.querySelector('.btn');
    let shut = 0, pinned = false;
    const open = (on) => { clearTimeout(shut); if (on) { hero.classList.add('saying'); btn.setAttribute('aria-expanded', 'true'); } else shut = setTimeout(() => { if (pinned || hello.contains(document.activeElement)) return; hero.classList.remove('saying'); btn.setAttribute('aria-expanded', 'false'); }, 220); };
    hello.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(true); });
    hello.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') open(false); });
    btn.addEventListener('click', () => { pinned = !(pinned && hero.classList.contains('saying')); if (pinned) open(true); else { btn.blur(); open(false); } });
    hello.addEventListener('focusin', () => open(true));
    hello.addEventListener('focusout', () => setTimeout(() => { if (!hello.contains(document.activeElement)) open(false); }));
    document.addEventListener('pointerdown', (e) => { if (pinned && !hello.contains(e.target)) { pinned = false; open(false); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && hero.classList.contains('saying')) { pinned = false; btn.focus(); hero.classList.remove('saying'); btn.setAttribute('aria-expanded', 'false'); } });
  }
  // Meet Chief: the big Chief watches your cursor, and its word changes while it works
  const hero = document.querySelector('.chief-hero:not(.note-thumb-canvas)');
  if (hero?.querySelector('.ch-main .cm') && !reduce) {
    const g = hero.querySelector('.ch-main .cm');
    addEventListener('pointermove', (e) => { const r = g.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 320);
      g.style.setProperty('--lx', `${(dx / d * 4 * k).toFixed(2)}px`); g.style.setProperty('--ly', `${(dy / d * 3 * k).toFixed(2)}px`); }, { passive: true });
    const vb = hero.querySelector('.ch-verb'), V = ['Rummaging', 'Untangling', 'Wrangling', 'Tinkering', 'Brewing', 'Puzzling', 'Scheming', 'Noodling'];
    let vi = 0; setInterval(() => { if (!document.hidden && vb) vb.textContent = `${V[++vi % V.length]}…`; }, 3000);
  }
  // Meet Chief: the working indicator, the way the app shows it (a new word every few seconds, and a clock)
  const wkp = document.querySelector('.wkp');
  if (wkp) {
    const V = wkp.dataset.verbs.split(','), t0 = Date.now();
    const fmt = (t) => (t < 60 ? `${t}s` : `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, '0')}s`);
    const tick = () => wkp.querySelectorAll('.wk-row').forEach((r) => {
      const el = Math.floor((Date.now() - t0) / 1000) + +r.dataset.start, v = V[(Math.floor(el / 4) + +r.dataset.off) % V.length];
      r.querySelector('.wk-v').textContent = `${v}…`; r.querySelector('.wk-m').textContent = ` ${fmt(el)}${r.dataset.tail ? `, ${r.dataset.tail}` : ''}`;
    });
    tick(); if (!reduce) setInterval(() => { if (!document.hidden) tick(); }, 1000);
  }
  // Work page filters: cards that don't match fade out, then the rest close up
  const fs = document.querySelectorAll('.filters .f');
  fs.forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.f; fs.forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    const cards = [...document.querySelectorAll('.wp-grid .card')], show = (c) => f === 'all' || c.dataset.kind === f;
    cards.forEach((c) => { if (!show(c)) c.classList.add('out'); });
    setTimeout(() => { cards.forEach((c) => { c.hidden = !show(c); }); requestAnimationFrame(() => cards.forEach((c) => { if (show(c)) c.classList.remove('out'); })); document.querySelector('.wp-empty').hidden = cards.some(show); }, reduce ? 0 : 280);
  }));
  // Experience rows: one open at a time; the plus turns into a cross.
  document.querySelectorAll('button.row-h').forEach((b) => b.addEventListener('click', () => {
    const row = b.closest('.row'); const open = !row.classList.contains('open');
    document.querySelectorAll('.row.open').forEach((r) => { r.classList.remove('open'); r.querySelector('.row-h').setAttribute('aria-expanded', 'false'); });
    if (open) { row.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
  }));
  // About: the Chiefs around the photo arrive one by one
  const fig = document.querySelector('.portrait');
  if (fig) {
    const pms = [...fig.querySelectorAll('.pmate')];
    if (reduce) { fig.classList.add('on'); pms.forEach((m) => m.classList.add('in')); }
    else { setTimeout(() => fig.classList.add('on'), 300); pms.forEach((m, i) => setTimeout(() => m.classList.add('in'), 700 + i * 260)); }
  }
  // Chiefs outside the hero keep an eye on the pointer too
  const watchers = () => [...document.querySelectorAll('.mate')].filter((m) => !m.closest('.hero'));
  addEventListener('pointermove', (e) => {
    if (reduce) return;
    for (const m of watchers()) { const g = m.querySelector('.cm'), r = g.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 200);
      g.style.setProperty('--lx', `${(dx / d * 3.4 * k).toFixed(2)}px`); g.style.setProperty('--ly', `${(dy / d * 2.6 * k).toFixed(2)}px`); }
  }, { passive: true });
  // Inspecting: hover a work card and it gets a selection box with its size, and a Chief
  // comes over to look (the three take turns)
  const things = [...document.querySelectorAll('.card')];
  if (things.length && matchMedia('(pointer: fine)').matches) {
    const tpl = document.createElement('template');
    const roles = [['design', '#e8603c'], ['code', '#2f8f6a'], ['review', '#7b61d9']];
    const SCOUT_EYES = { design: '<rect x="24" y="26" width="4.6" height="11" rx="2.3" fill="#141414" transform="rotate(8 26.3 31.5)"/><rect x="38" y="26" width="4.6" height="11" rx="2.3" fill="#141414" transform="rotate(8 40.3 31.5)"/>',
      code: '<rect x="22.7" y="27.8" width="7.2" height="7.2" rx="1.4" fill="#141414"/><rect x="36.7" y="27.8" width="7.2" height="7.2" rx="1.4" fill="#141414"/>', review: '<circle cx="26.3" cy="31.5" r="3" fill="#141414"/><circle cx="40.3" cy="31.5" r="3" fill="#141414"/>' };
    const SPECS2 = '<g class="specs" fill="none" stroke="#141414" stroke-width="2.2" stroke-linecap="round"><circle cx="26.3" cy="31.5" r="6.2"/><circle cx="40.3" cy="31.5" r="6.2"/><path d="M32.5 31 Q33.3 29.6 34.1 31"/></g>';
    const HEXP = 'M23.5 5.5h17a6 6 0 0 1 5.2 3l8.5 14.7a6 6 0 0 1 0 6l-8.5 14.7a6 6 0 0 1-5.2 3h-17a6 6 0 0 1-5.2-3L9.8 29.2a6 6 0 0 1 0-6l8.5-14.7a6 6 0 0 1 5.2-3z';
    tpl.innerHTML = `<div class="mate scout" aria-hidden="true"><div class="mate-b"><svg class="mate-cursor" viewBox="0 0 22 22"><path d="M2 1.5 L2 18.5 L6.6 14.2 L9.8 21.2 L13 19.8 L9.9 12.9 L16.2 12.6 Z" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><span class="mate-tag"><svg class="mate-face" viewBox="2 4 60 60"><defs><radialGradient id="sc-g" cx="30%" cy="22%" r="85%"><stop offset="0" stop-color="#ffc27a"/><stop offset=".45" stop-color="#f7963a"/><stop offset="1" stop-color="#e0761c"/></radialGradient></defs><g class="cm"><g class="cb"><path d="${HEXP}" transform="translate(0 6)" fill="url(#sc-g)"/><g class="ce"><rect x="24" y="26" width="4.6" height="11" rx="2.3" fill="#141414" transform="rotate(8 26.3 31.5)"/><rect x="38" y="26" width="4.6" height="11" rx="2.3" fill="#141414" transform="rotate(8 40.3 31.5)"/></g></g></g></svg><b>Chief</b><i></i></span></div></div>`;
    const sc = tpl.content.firstElementChild; document.body.append(sc);
    const g = sc.querySelector('.cm'), path = sc.querySelector('.mate-cursor path'), role = sc.querySelector('.mate-tag i');
    let turn = 0, away = 0, sx = 0, sy = 0;
    const go = (x, y, now) => { sx = x; sy = y; if (now) { sc.style.transition = 'none'; sc.style.transform = `translate(${x}px, ${y}px)`; void sc.offsetWidth; sc.style.transition = ''; } else sc.style.transform = `translate(${x}px, ${y}px)`; sc.classList.toggle('flip', x > innerWidth - 200); };
    things.forEach((el) => {
      const box = document.createElement('span'); box.className = 'insp'; box.innerHTML = '<i></i><i></i><i></i><i></i><b></b>'; el.append(box);
      const target = () => el.querySelector('.frame') || el;
      el.addEventListener('pointerenter', () => {
        clearTimeout(away);
        const t = target(), er = el.getBoundingClientRect(), tr = t.getBoundingClientRect(), pad = el.classList.contains('row') ? 6 : 0;
        box.style.cssText = `left:${tr.left - er.left - pad}px;top:${tr.top - er.top - pad}px;width:${tr.width + pad * 2}px;height:${tr.height + pad * 2}px`;
        box.querySelector('b').textContent = `${Math.round(tr.width + pad * 2)} × ${Math.round(tr.height + pad * 2)}`;
        box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
        const [rn, rc] = roles[turn++ % 3]; sc.style.setProperty('--c', rc); path.setAttribute('fill', rc); role.textContent = rn; g.setAttribute('class', `cm r-${rn}`); g.querySelector('.ce').innerHTML = SCOUT_EYES[rn]; const sp = g.querySelector('.specs'); if (rn === 'review' && !sp) g.querySelector('.cb').insertAdjacentHTML('beforeend', SPECS2); if (rn !== 'review' && sp) sp.remove();
        const x = tr.right + pad + scrollX - 2, y = tr.bottom + pad + scrollY - 2;
        if (!sc.classList.contains('in')) go(x + 160, y + 90, true);
        sc.classList.add('in'); requestAnimationFrame(() => go(x, y));
      });
      el.addEventListener('pointerleave', () => { box.classList.remove('on'); away = setTimeout(() => { go(sx + 120, sy + 60); sc.classList.remove('in'); }, 500); });
    });
  }
})();

(() => {
  const galleries = [...document.querySelectorAll('.chief-hero, .nfig, .cg, .nmoves, .crew-grid')];
  if (!galleries.length) return;
  const visible = new WeakMap();
  const update = el => el.classList.toggle('note-motion-paused', document.hidden || !visible.get(el));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      visible.set(entry.target, entry.isIntersecting); update(entry.target);
    }));
    galleries.forEach(el => observer.observe(el));
  } else galleries.forEach(el => visible.set(el, true));
  document.addEventListener('visibilitychange', () => galleries.forEach(update));
})();
