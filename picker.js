// In-page color picker. Injected by background.js on toolbar click.
//
// Live mode (default): the page keeps running (hover, animation, video).
//   Tab screenshots refresh ~2x/sec to feed the magnifier; a click takes a
//   fresh screenshot with our UI hidden, so the picked pixel is exact.
// Freeze mode (toggle): one screenshot is shown over the page and picked
//   from, so hover effects and motion don't change the color.
(() => {
  'use strict';
  if (window.__qcpStart) return; // already loaded in this page

  const MAX_RECENT = 8;
  const KEY = 'recentColors';
  const GRID = 11;          // sampled pixels per side (odd, so there's a center)
  const MAG = 132;          // magnifier size in CSS px
  const OFFSET = 30;        // magnifier distance from cursor
  const CAPTURE_GAP = 550;  // Chrome allows 2 tab captures per second
  const PAD = { mag: 20, panel: 28 }; // our UI (and its shadow) in live screenshots
  const BLOCKED = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu'];
  const SCROLL_KEYS = new Set([' ', 'PageUp', 'PageDown', 'Home', 'End']);
  const DEFAULT_HINT = 'Esc to cancel';

  const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace';
  const CSS = `
    [hidden] { display: none !important; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .wrap {
      position: fixed; inset: 0; pointer-events: none;
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: #f2f4f7; -webkit-font-smoothing: antialiased;
    }
    .shot, .layer { position: absolute; left: 0; top: 0; display: none; }
    .frozen .shot { display: block; }
    .frozen .layer { display: block; pointer-events: auto; cursor: crosshair; }

    .mag {
      position: absolute; left: 0; top: 0; width: ${MAG}px;
      will-change: transform; filter: drop-shadow(0 4px 10px rgba(0,0,0,.4));
    }
    .zoom {
      display: block; width: ${MAG}px; height: ${MAG}px;
      border-radius: 50%; border: 3px solid #121417;
      box-shadow: 0 0 0 1px rgba(255,255,255,.25);
    }
    .mag-label {
      display: flex; align-items: center; justify-content: center; gap: 6px;
      width: max-content; margin: 6px auto 0; padding: 3px 8px;
      background: #121417; border: 1px solid #2b3038; border-radius: 6px;
      font: 12px ${MONO};
    }
    .dot { width: 10px; height: 10px; border-radius: 3px; border: 1px solid rgba(255,255,255,.25); }

    .panel {
      position: absolute; top: 12px; right: 12px; width: 300px; pointer-events: auto;
      background: #121417; border: 1px solid #2b3038; border-radius: 12px;
      padding: 10px; display: flex; flex-direction: column; gap: 8px;
      box-shadow: 0 6px 16px rgba(0,0,0,.45); cursor: default;
    }
    .panel.left { right: auto; left: 12px; }
    .card { background: #1c1f24; border: 1px solid #2b3038; border-radius: 9px; padding: 8px; }
    header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
    .title { font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #8b939e; }
    .actions { display: flex; gap: 2px; }
    .btn {
      background: none; border: none; color: #8b939e; font: inherit; font-size: 11px;
      padding: 2px 6px; border-radius: 4px; cursor: pointer;
    }
    .btn:hover { color: #f2f4f7; background: #252930; }
    .btn:disabled { opacity: .35; cursor: default; background: none; }

    .swatches { display: grid; grid-template-columns: repeat(8, 1fr); gap: 5px; }
    .swatch {
      aspect-ratio: 1; width: 100%; border: 1px solid rgba(255,255,255,.12);
      border-radius: 5px; cursor: pointer; transition: transform .08s ease;
    }
    .swatch:hover { transform: scale(1.12); outline: 2px solid #f2f4f7; outline-offset: 1px; }
    .empty { color: #8b939e; font-size: 12px; }

    .active { display: flex; gap: 8px; }
    .preview {
      flex: 0 0 48px; border-radius: 7px; border: 1px solid rgba(255,255,255,.12);
      background: repeating-conic-gradient(#2a2e35 0% 25%, #1c1f24 0% 50%) 0 0 / 10px 10px;
    }
    .codes { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
    .row { display: flex; align-items: center; gap: 8px; padding: 2px 6px; border-radius: 5px; cursor: pointer; }
    .row:hover { background: #252930; }
    dt { width: 28px; font-size: 10px; font-weight: 600; color: #8b939e; letter-spacing: .05em; }
    dd { font: 12px ${MONO}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    footer { display: flex; align-items: center; justify-content: space-between; padding: 0 2px; }
    .toggle {
      display: flex; align-items: center; gap: 8px; cursor: pointer; user-select: none;
      font-size: 12px; font-weight: 600; color: #f2f4f7;
    }
    .toggle input { position: absolute; opacity: 0; width: 0; height: 0; }
    .track {
      position: relative; width: 30px; height: 17px; border-radius: 9px;
      background: #2b3038; transition: background .15s;
    }
    .thumb {
      position: absolute; top: 2px; left: 2px; width: 13px; height: 13px; border-radius: 50%;
      background: #8b939e; transition: transform .15s, background .15s;
    }
    .toggle input:checked + .track { background: #4f9cff; }
    .toggle input:checked + .track .thumb { transform: translateX(13px); background: #fff; }
    .toggle input:focus-visible + .track { outline: 2px solid #4f9cff; outline-offset: 2px; }
    .hint { font-size: 11px; color: #8b939e; }
    .hint.err { color: #ff6b6b; }

    .toast {
      position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
      display: flex; align-items: center; gap: 8px; pointer-events: none;
      padding: 8px 14px; background: #121417; border: 1px solid #2b3038; border-radius: 9px;
      font: 600 13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #3ddc84;
      box-shadow: 0 10px 30px rgba(0,0,0,.5);
    }
    .toast.err { color: #ff6b6b; }
    .toast .dot { width: 14px; height: 14px; }
  `;

  const HTML = `
    <style>${CSS}</style>
    <div class="wrap">
      <canvas class="shot"></canvas>
      <div class="layer"></div>
      <div class="mag" hidden>
        <canvas class="zoom"></canvas>
        <div class="mag-label"><i class="dot"></i><span></span></div>
      </div>
      <aside class="panel">
        <section class="card">
          <header>
            <span class="title">Recent</span>
            <span class="actions">
              <button class="btn clear" type="button" title="Clear history">Clear</button>
              <button class="btn move" type="button" title="Move panel to the other side">⇄</button>
              <button class="btn close" type="button" title="Cancel (Esc)">✕</button>
            </span>
          </header>
          <div class="swatches"></div>
          <p class="empty">No colors yet.</p>
        </section>
        <section class="card active">
          <div class="preview"></div>
          <dl class="codes">
            <div class="row" data-f="hex" title="Copy HEX"><dt>HEX</dt><dd>—</dd></div>
            <div class="row" data-f="rgb" title="Copy RGB"><dt>RGB</dt><dd>—</dd></div>
            <div class="row" data-f="hsl" title="Copy HSL"><dt>HSL</dt><dd>—</dd></div>
          </dl>
        </section>
        <footer>
          <label class="toggle" title="Freeze the page so hover effects and motion don't change the color">
            <input type="checkbox" class="freeze">
            <span class="track"><span class="thumb"></span></span>
            <span>Freeze page</span>
          </label>
          <span class="hint">${DEFAULT_HINT}</span>
        </footer>
      </aside>
    </div>
    <div class="toast" hidden><i class="dot"></i><span></span></div>
  `;

  /* ---------- Color helpers ---------- */

  const toHex = (r, g, b) =>
    '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase();

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }

  function formats(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const [h, s, l] = rgbToHsl(r, g, b);
    return { hex, rgb: `rgb(${r}, ${g}, ${b})`, hsl: `hsl(${h}, ${s}%, ${l}%)` };
  }

  const isHex = (v) => typeof v === 'string' && /^#[0-9A-F]{6}$/.test(v);

  /* ---------- Misc helpers ---------- */

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Two frames so a style change is painted; timeout in case rAF is throttled.
  const nextFrames = () => new Promise((r) => {
    requestAnimationFrame(() => requestAnimationFrame(r));
    setTimeout(r, 120);
  });

  // Decode without a network fetch, so the page's CSP can't block it.
  function dataUrlToBlob(url) {
    const comma = url.indexOf(',');
    const mime = (/data:([^;,]+)/.exec(url.slice(0, comma)) || [, 'image/png'])[1];
    const bin = atob(url.slice(comma + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // http:// pages or a blocking permissions policy: legacy copy path.
      let ok = false;
      const onCopy = (e) => {
        e.clipboardData.setData('text/plain', text);
        e.preventDefault();
        ok = true;
      };
      document.addEventListener('copy', onCopy, true);
      try { document.execCommand('copy'); } catch { /* ignore */ }
      document.removeEventListener('copy', onCopy, true);
      return ok;
    }
  }

  async function loadRecent() {
    try {
      const data = await chrome.storage.local.get(KEY);
      const list = Array.isArray(data[KEY]) ? data[KEY] : [];
      return list.filter(isHex).slice(0, MAX_RECENT);
    } catch {
      return [];
    }
  }

  /* ---------- Picker ---------- */

  function createPicker() {
    const host = document.createElement('qcp-color-picker');
    host.style.cssText =
      'all:initial!important;position:fixed!important;inset:0!important;' +
      'z-index:2147483647!important;display:block!important;pointer-events:none!important;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = HTML;

    const q = (s) => root.querySelector(s);
    const el = {
      wrap: q('.wrap'), shot: q('.shot'), layer: q('.layer'),
      mag: q('.mag'), zoom: q('.zoom'), magDot: q('.mag-label .dot'), magText: q('.mag-label span'),
      panel: q('.panel'), swatches: q('.swatches'), empty: q('.empty'),
      clear: q('.clear'), move: q('.move'), close: q('.close'),
      preview: q('.preview'), codes: q('.codes'),
      hex: q('[data-f="hex"] dd'), rgb: q('[data-f="rgb"] dd'), hsl: q('[data-f="hsl"] dd'),
      freeze: q('.freeze'), hint: q('.hint'),
      toast: q('.toast'), toastDot: q('.toast .dot'), toastText: q('.toast span'),
    };

    const dpr = window.devicePixelRatio || 1;
    const zctx = el.zoom.getContext('2d');
    el.zoom.width = el.zoom.height = Math.round(MAG * dpr);
    const tile = document.createElement('canvas');
    tile.width = tile.height = GRID;
    const tctx = tile.getContext('2d');

    // Latest tab screenshot (device pixels) + where our UI was when it was taken.
    const buf = document.createElement('canvas');
    const bctx = buf.getContext('2d', { willReadFrequently: true });
    let latest = null; // { sx, sy, masks }

    let pos = null;        // cursor, CSS px
    let current = null;    // formats() of the color under the cursor
    let recent = [];
    let frozen = false;
    let busy = false;      // picking or toggling freeze
    let done = false;
    let looping = false;
    let cursorOn = false;
    let raf = 0;
    let hintTimer = 0;

    /* ----- screenshots ----- */

    let chain = Promise.resolve();
    let lastCaptureAt = -Infinity;

    function uiRects() {
      if (el.wrap.style.visibility === 'hidden') return [];
      const out = [];
      for (const [node, pad] of [[el.mag, PAD.mag], [el.panel, PAD.panel]]) {
        if (node.hidden) continue;
        const r = node.getBoundingClientRect();
        if (r.width) out.push({ l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad });
      }
      return out;
    }

    const masked = (f, x, y) => f.masks.some((m) => x >= m.l && x <= m.r && y >= m.t && y <= m.b);

    // Serialized and rate-limited. With hide:true our UI is hidden for the
    // capture (the caller restores it), so the screenshot is clean.
    function capture({ hide = false } = {}) {
      const run = async () => {
        const wait = lastCaptureAt + CAPTURE_GAP - performance.now();
        if (wait > 0) await sleep(wait);
        if (done) throw new Error('closed');
        if (hide) {
          el.wrap.style.visibility = 'hidden';
          await nextFrames();
        }
        const masks = uiRects();
        lastCaptureAt = performance.now();
        const res = await chrome.runtime.sendMessage({ type: 'qcp-capture' });
        if (!res || !res.dataUrl) throw new Error((res && res.error) || 'Capture failed');
        masks.push(...uiRects()); // UI may have moved while capturing
        const bitmap = await createImageBitmap(dataUrlToBlob(res.dataUrl));
        if (buf.width !== bitmap.width) buf.width = bitmap.width;
        if (buf.height !== bitmap.height) buf.height = bitmap.height;
        bctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        latest = { sx: buf.width / window.innerWidth, sy: buf.height / window.innerHeight, masks };
        return latest;
      };
      const p = chain.then(run, run);
      chain = p.catch(() => {});
      return p;
    }

    async function startLoop() {
      if (looping) return;
      looping = true;
      while (!done && !frozen) {
        try {
          await capture();
          schedule();
        } catch (err) {
          if (done) break;
          setHint("Can't read this page right now", true);
          await sleep(1000);
        }
      }
      looping = false;
    }

    function sampleAt(x, y) {
      const f = latest;
      if (!f || masked(f, x, y)) return null;
      const px = Math.floor(x * f.sx), py = Math.floor(y * f.sy);
      if (px < 0 || py < 0 || px >= buf.width || py >= buf.height) return null;
      const d = bctx.getImageData(px, py, 1, 1).data;
      return toHex(d[0], d[1], d[2]);
    }

    /* ----- rendering ----- */

    function render() {
      raf = 0;
      if (done) return;
      const f = latest;
      if (!pos || !f) { el.mag.hidden = true; return; }

      const half = (GRID - 1) / 2;
      const cx = Math.floor(pos.x * f.sx), cy = Math.floor(pos.y * f.sy);
      // Out-of-range pixels come back transparent; so do masked ones.
      const img = bctx.getImageData(cx - half, cy - half, GRID, GRID);
      const d = img.data;
      if (f.masks.length) {
        for (let j = 0; j < GRID; j++) {
          for (let i = 0; i < GRID; i++) {
            if (masked(f, (cx - half + i) / f.sx, (cy - half + j) / f.sy)) d[(j * GRID + i) * 4 + 3] = 0;
          }
        }
      }
      tctx.putImageData(img, 0, 0);

      const W = el.zoom.width;
      const cell = W / GRID;
      zctx.fillStyle = '#121417';
      zctx.fillRect(0, 0, W, W);
      zctx.imageSmoothingEnabled = false;
      zctx.drawImage(tile, 0, 0, W, W);

      zctx.beginPath();
      for (let n = 1; n < GRID; n++) {
        const v = Math.round(n * cell) + 0.5;
        zctx.moveTo(v, 0); zctx.lineTo(v, W);
        zctx.moveTo(0, v); zctx.lineTo(W, v);
      }
      zctx.lineWidth = 1;
      zctx.strokeStyle = 'rgba(0,0,0,.18)';
      zctx.stroke();

      const c0 = half * cell, lw = Math.max(1, Math.round(dpr));
      zctx.lineWidth = lw * 2;
      zctx.strokeStyle = '#000';
      zctx.strokeRect(c0, c0, cell, cell);
      zctx.lineWidth = lw;
      zctx.strokeStyle = '#fff';
      zctx.strokeRect(c0, c0, cell, cell);

      const k = (half * GRID + half) * 4;
      if (d[k + 3]) {
        current = formats(toHex(d[k], d[k + 1], d[k + 2]));
        el.magDot.style.background = current.hex;
        el.magText.textContent = current.hex;
        showActive(current);
      } else {
        current = null;
        el.magDot.style.background = 'transparent';
        el.magText.textContent = '—';
      }

      // Keep the magnifier on screen and away from the cursor.
      const vw = window.innerWidth, vh = window.innerHeight;
      const boxW = MAG, boxH = MAG + 34;
      let left = pos.x + OFFSET, top = pos.y + OFFSET;
      if (left + boxW > vw) left = pos.x - OFFSET - boxW;
      if (top + boxH > vh) top = pos.y - OFFSET - boxH;
      el.mag.style.transform = `translate(${Math.max(0, left)}px, ${Math.max(0, top)}px)`;
      el.mag.hidden = false;
    }

    const schedule = () => { if (!raf) raf = requestAnimationFrame(render); };

    function showActive(f) {
      el.preview.style.background = f ? f.hex : '';
      el.hex.textContent = f ? f.hex : '—';
      el.rgb.textContent = f ? f.rgb : '—';
      el.hsl.textContent = f ? f.hsl : '—';
    }

    function renderRecent() {
      const frag = document.createDocumentFragment();
      for (const hex of recent) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch';
        b.style.background = hex;
        b.title = `${hex}: click to copy`;
        b.dataset.hex = hex;
        frag.appendChild(b);
      }
      el.swatches.replaceChildren(frag);
      el.swatches.hidden = recent.length === 0;
      el.empty.hidden = recent.length > 0;
      el.clear.disabled = recent.length === 0;
    }

    function setHint(msg, isErr = false) {
      clearTimeout(hintTimer);
      el.hint.textContent = msg;
      el.hint.classList.toggle('err', isErr);
      hintTimer = setTimeout(() => {
        el.hint.textContent = DEFAULT_HINT;
        el.hint.classList.remove('err');
      }, 2500);
    }

    function setCursor(on) {
      if (cursorOn === on) return;
      cursorOn = on;
      chrome.runtime.sendMessage({ type: 'qcp-cursor', on }).catch(() => {});
    }

    /* ----- actions ----- */

    async function pickAt(x, y) {
      if (done || busy) return;
      pos = { x, y };
      if (frozen) {
        const hex = sampleAt(x, y);
        if (hex) finish(hex);
        return;
      }
      busy = true;
      try {
        // Fresh screenshot with our UI hidden, so hover states are current.
        await capture({ hide: true });
        const hex = sampleAt(x, y);
        if (!hex) throw new Error('No pixel');
        finish(hex);
      } catch {
        if (done) return;
        el.wrap.style.visibility = '';
        setHint("Couldn't read that pixel. Try again.", true);
      } finally {
        busy = false;
      }
    }

    async function setFrozen(on) {
      if (done || busy || on === frozen) { el.freeze.checked = frozen; return; }
      busy = true;
      try {
        if (on) {
          frozen = true; // stops the live loop
          await capture({ hide: true });
          const w = window.innerWidth + 'px', h = window.innerHeight + 'px';
          el.shot.width = buf.width;
          el.shot.height = buf.height;
          el.shot.getContext('2d').drawImage(buf, 0, 0);
          for (const n of [el.shot, el.layer]) { n.style.width = w; n.style.height = h; }
          el.wrap.classList.add('frozen');
        } else {
          frozen = false;
          el.wrap.classList.remove('frozen');
          startLoop();
        }
      } catch {
        if (done) return;
        frozen = false;
        el.wrap.classList.remove('frozen');
        setHint("Couldn't freeze this page", true);
        startLoop();
      } finally {
        if (!done) el.wrap.style.visibility = '';
        el.freeze.checked = frozen;
        busy = false;
      }
    }

    async function finish(hex, text = hex) {
      if (done) return;
      done = true;
      removeListeners();
      release(); // a new pick can start while the toast is still showing
      setCursor(false);
      el.wrap.hidden = true;

      const ok = await copyText(text);
      recent = [hex, ...recent.filter((c) => c !== hex)].slice(0, MAX_RECENT);
      chrome.storage.local.set({ [KEY]: recent }).catch(() => {});

      el.toastDot.style.background = hex;
      el.toastText.textContent = ok ? `Copied ${text}` : `Couldn't copy: ${text}`;
      el.toast.classList.toggle('err', !ok);
      el.toast.hidden = false;
      setTimeout(teardown, ok ? 1300 : 3500);
    }

    function cancel() {
      done = true;
      removeListeners();
      setCursor(false);
      teardown();
    }

    function release() {
      if (window.__qcpPicker === api) delete window.__qcpPicker;
    }

    function teardown() {
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(hintTimer);
      host.remove();
      release();
    }

    /* ----- events ----- */

    const fromUI = (e) => e.composedPath().includes(host);

    // Live mode: swallow page clicks (links, buttons, video) and pick instead.
    // Hover still reaches the page, so hover colors show up.
    const onBlock = (e) => {
      if (done || fromUI(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === 'contextmenu') cancel();
      else if (e.type === 'click' && e.button === 0) pickAt(e.clientX, e.clientY);
    };

    const onMove = (e) => {
      if (done) return;
      if (e.composedPath().includes(el.panel)) { el.mag.hidden = true; return; }
      pos = { x: e.clientX, y: e.clientY };
      schedule();
    };
    const onOut = (e) => { if (!e.relatedTarget) el.mag.hidden = true; };

    const onKey = (e) => {
      if (done) return;
      const k = e.key;
      if ((k === ' ' || k === 'Enter') && e.composedPath().includes(el.panel)) return; // panel controls
      if (k === 'Escape') {
        cancel();
      } else if (k === 'Enter') {
        if (pos) pickAt(pos.x, pos.y);
      } else if (k.startsWith('Arrow')) {
        const d = e.shiftKey ? 10 : 1;
        if (!pos) pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        if (k === 'ArrowLeft') pos.x -= d;
        if (k === 'ArrowRight') pos.x += d;
        if (k === 'ArrowUp') pos.y -= d;
        if (k === 'ArrowDown') pos.y += d;
        pos.x = Math.min(window.innerWidth - 1, Math.max(0, pos.x));
        pos.y = Math.min(window.innerHeight - 1, Math.max(0, pos.y));
        schedule();
      } else if (!(frozen && SCROLL_KEYS.has(k))) {
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    const onResize = () => { if (frozen) setFrozen(false); }; // frozen image no longer fits
    const onHidden = () => { if (document.hidden) cancel(); };

    el.layer.addEventListener('click', (e) => { if (e.button === 0) pickAt(e.clientX, e.clientY); });
    el.layer.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    el.wrap.addEventListener('contextmenu', (e) => { e.preventDefault(); cancel(); });

    el.swatches.addEventListener('click', (e) => {
      const s = e.target.closest('.swatch');
      if (s) finish(s.dataset.hex);
    });
    el.codes.addEventListener('click', (e) => {
      const row = e.target.closest('.row');
      const f = current || (el.hex.textContent !== '—' ? formats(el.hex.textContent) : null);
      if (row && f) finish(f.hex, f[row.dataset.f]);
    });
    el.clear.addEventListener('click', () => {
      recent = [];
      renderRecent();
      chrome.storage.local.remove(KEY).catch(() => {});
    });
    el.move.addEventListener('click', () => el.panel.classList.toggle('left'));
    el.close.addEventListener('click', cancel);
    el.freeze.addEventListener('change', () => setFrozen(el.freeze.checked));

    function addListeners() {
      for (const t of BLOCKED) window.addEventListener(t, onBlock, true);
      window.addEventListener('pointermove', onMove, { capture: true, passive: true });
      window.addEventListener('mouseout', onOut, true);
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onHidden);
    }

    function removeListeners() {
      for (const t of BLOCKED) window.removeEventListener(t, onBlock, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('mouseout', onOut, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onHidden);
    }

    /* ----- open ----- */

    async function open() {
      recent = await loadRecent();
      if (done) return;
      renderRecent();
      showActive(recent[0] ? formats(recent[0]) : null);
      document.documentElement.appendChild(host);
      addListeners();
      setCursor(true);
      startLoop();
    }

    const api = { open, cancel };
    return api;
  }

  window.__qcpStart = async () => {
    if (window.__qcpPicker) return;
    const picker = createPicker();
    window.__qcpPicker = picker;
    try {
      await picker.open();
    } catch (err) {
      console.warn('[Quick Color Picker]', err);
      picker.cancel();
    }
  };
})();
