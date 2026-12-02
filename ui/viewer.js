/* Zápisník – prohlížení obrázků.
   Klik na obrázek (při čtení) ho otevře přes celé okno. Přibližuje se dvěma prsty na touchpadu
   (sevření/roztažení), posouvá dvěma prsty nebo tažením myší, dvojklik přepne 1× ↔ 2,5×, Esc zavře.
   Roztažení dvěma prsty přímo nad obrázkem v poznámce ho rovnou otevře a přiblíží. */
(() => {
  const MIN = 1, MAX = 10;
  const IMG_SEL = '#doc img, #editor .cm-embed img';
  let box = null, img = null, s = 1, x = 0, y = 0, gesture = null, drag = null, moved = false;

  const isPhoto = (el) => el && el.tagName === 'IMG' && el.matches(IMG_SEL) && !el.closest('a, .katex');
  const center = () => { const r = box.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  function clampPan() {
    const w = img.offsetWidth * s, h = img.offsetHeight * s;
    const mx = Math.max(0, (w - box.clientWidth) / 2), my = Math.max(0, (h - box.clientHeight) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
  }
  function apply() {
    clampPan();
    img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    box.classList.toggle('zoomed', s > 1.01);
    box.querySelector('.iv-pct').textContent = Math.round(s * 100) + ' %';
  }
  /** Přiblíží o `factor` tak, aby bod pod prsty/kurzorem (clientX, clientY) zůstal na místě. */
  function zoomAt(factor, cx, cy) {
    const [ox, oy] = center();
    const px = cx - ox, py = cy - oy;
    const ns = Math.min(MAX, Math.max(MIN, s * factor));
    const k = ns / s;
    x = px - (px - x) * k; y = py - (py - y) * k; s = ns;
    apply();
  }
  function reset() { s = 1; x = 0; y = 0; apply(); }

  function open(src, alt) {
    if (box) close();
    box = document.createElement('div');
    box.className = 'iv';
    box.innerHTML = `<img class="iv-img" alt="" draggable="false"><button class="iv-close" title="Zavřít (Esc)">✕</button>
      <div class="iv-hint"><span class="iv-pct">100 %</span> · přibliž dvěma prsty · dvojklik · Esc zavře</div>`;
    img = box.querySelector('.iv-img');
    img.src = src; img.alt = alt || '';
    document.body.appendChild(box);
    s = 1; x = 0; y = 0; apply();
    document.addEventListener('keydown', onKey, true);
  }
  function close() {
    if (!box) return;
    box.remove(); box = img = null; gesture = drag = null;
    document.removeEventListener('keydown', onKey, true);
  }

  function onKey(e) {
    const k = e.key;
    if (k === 'Escape') close();
    else if (k === '+' || k === '=') zoomAt(1.4, ...center());
    else if (k === '-') zoomAt(1 / 1.4, ...center());
    else if (k === '0') reset();
    else return;
    e.preventDefault(); e.stopPropagation();
  }

  // ---- otevření klikem (v režimu čtení)
  document.addEventListener('click', (e) => {
    if (box) return;
    const t = e.target;
    if (isPhoto(t) && document.body.dataset.mode === 'read') { e.preventDefault(); open(t.currentSrc || t.src, t.alt); }
  });

  // ---- touchpad: macOS (WebKit) posílá gesturestart/gesturechange se `scale`
  document.addEventListener('gesturestart', (e) => {
    if (!box) { if (!isPhoto(e.target)) return; open(e.target.currentSrc || e.target.src, e.target.alt); }
    e.preventDefault();
    gesture = { base: s };
  });
  document.addEventListener('gesturechange', (e) => {
    if (!box || !gesture) return;
    e.preventDefault();
    zoomAt((gesture.base * e.scale) / s, e.clientX, e.clientY);
  });
  document.addEventListener('gestureend', (e) => { if (box) e.preventDefault(); gesture = null; });

  // ---- touchpad na Windows (a Chromium obecně): sevření = kolečko s ctrlKey; posun dvěma prsty = kolečko
  document.addEventListener('wheel', (e) => {
    if (!box) {
      if (!e.ctrlKey || !isPhoto(e.target)) return;
      e.preventDefault();
      open(e.target.currentSrc || e.target.src, e.target.alt);
    }
    e.preventDefault();
    if (e.ctrlKey) { if (!gesture) zoomAt(Math.exp(-e.deltaY * 0.012), e.clientX, e.clientY); return; }
    if (s > 1.01) { x -= e.deltaX; y -= e.deltaY; apply(); }
  }, { passive: false });

  // ---- myš: tažení posouvá, dvojklik přiblíží, klik vedle obrázku zavře
  document.addEventListener('pointerdown', (e) => {
    if (!box || !box.contains(e.target) || e.button !== 0) return;
    moved = false;
    if (e.target === img && s > 1.01) { drag = { sx: e.clientX - x, sy: e.clientY - y }; box.classList.add('dragging'); e.preventDefault(); }
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    x = e.clientX - drag.sx; y = e.clientY - drag.sy; moved = true; apply();
  });
  document.addEventListener('pointerup', () => { drag = null; box?.classList.remove('dragging'); });
  document.addEventListener('click', (e) => {
    if (!box || !box.contains(e.target)) return;
    e.stopPropagation();
    if (e.target.closest('.iv-close')) return close();
    if (e.target !== img && !moved && !e.target.closest('.iv-hint')) close();
  }, true);
  document.addEventListener('dblclick', (e) => {
    if (!box || e.target !== img) return;
    e.preventDefault(); e.stopPropagation();
    if (s > 1.01) reset(); else zoomAt(2.5, e.clientX, e.clientY);
  }, true);

  window.ZViewer = { open, close, zoomAt, get scale() { return s; }, get isOpen() { return !!box; } };
})();
