// Zápisník – hledání v otevřené poznámce (⌘F / Ctrl+F). Stejná lišta pro Číst i Psát.
// Čtení: prochází vykreslený text a zvýrazňuje přes CSS Highlight API (nesahá do stránky).
// Psaní: prochází text poznámky, zvýraznění a výběr dělá editor (ZE.find*).
'use strict';
(() => {
const $ = (s) => document.querySelector(s);
const isEdit = () => document.body.dataset.mode === 'edit';
const WORD = /[\p{L}\p{N}_]/u;
const SEP = '\u0000'; // hranice odstavců – shoda přes ni nikdy nepřejde
const opts = { case: false, accent: false, word: false };
const F = { open: false, matches: [], cur: -1, anchor: 0, note: '' }; // note = hláška místo počtu (do dalšího hledání)
let bar, input, count, repl;

// ---------------------------------------------------------------- hledání v textu
/** Text připravený k porovnání + mapa zpět na původní pozice (odstranění háčků mění délku). */
function normalize(text) {
  let out = '';
  const map = [];
  for (let i = 0; i < text.length;) {
    const ch = String.fromCodePoint(text.codePointAt(i));
    let c = ch;
    if (ch !== SEP && /\s/.test(ch)) c = ' ';
    else if (ch > '\u007f' && !opts.accent) c = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (!opts.case) c = c.toLowerCase();
    for (let k = 0; k < c.length; k++) map.push(i);
    out += c;
    i += ch.length;
  }
  map.push(text.length);
  return { out, map };
}
/** Všechny výskyty jako [od, do] v původním textu. */
function scan(text, query) {
  if (opts.accent) query = query.normalize('NFC');
  const q = normalize(query).out;
  if (!q) return [];
  const { out, map } = normalize(text);
  const res = [];
  for (let i = out.indexOf(q); i >= 0;) {
    const end = i + q.length;
    const whole = !opts.word || !((WORD.test(q[0]) && i > 0 && WORD.test(out[i - 1])) || (WORD.test(q[q.length - 1]) && end < out.length && WORD.test(out[end])));
    if (whole) res.push([map[i], map[end]]);
    i = out.indexOf(q, whole ? end : i + 1);
  }
  return res;
}

// ---------------------------------------------------------------- režim čtení
const SKIP = 'button, style, script, .lang, title, desc';
const BLOCK = 'p, li, h1, h2, h3, h4, h5, h6, td, th, pre, summary, blockquote, div, details, .prop, text, foreignObject';
function readRanges(query) {
  const walker = document.createTreeWalker($('#doc'), NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [], starts = [];
  let text = '', block = null;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 1) { if (n.tagName === 'BR') text += SEP; continue; }
    const b = n.parentElement.closest(BLOCK);
    if (b !== block) { text += SEP; block = b; }
    nodes.push(n); starts.push(text.length);
    text += n.data;
  }
  let k = 0;
  return scan(text, query).map(([from, to]) => {
    while (k + 1 < nodes.length && starts[k + 1] <= from) k++;
    let e = k;
    while (e + 1 < nodes.length && starts[e + 1] < to) e++;
    const r = document.createRange();
    r.setStart(nodes[k], from - starts[k]);
    r.setEnd(nodes[e], to - starts[e]);
    return r;
  });
}
/** Kde na obrazovce výskyt je; ve sbaleném rámečku platí místo rámečku. */
function boxOf(range) {
  const own = range.getClientRects()[0];
  if (own) return own;
  let d = null;
  for (let el = range.startContainer.parentElement?.closest('details:not([open])'); el; el = el.parentElement.closest('details:not([open])')) d = el;
  return d ? d.getBoundingClientRect() : null;
}
function paintRead() {
  if (!window.CSS?.highlights || !window.Highlight) return; // starší systém: aktuální výskyt ukáže aspoň výběr
  CSS.highlights.delete('find'); CSS.highlights.delete('find-current');
  if (!F.open || isEdit() || !F.matches.length) return;
  CSS.highlights.set('find', new Highlight(...F.matches.filter((_, i) => i !== F.cur)));
  if (F.cur >= 0) { const h = new Highlight(F.matches[F.cur]); h.priority = 1; CSS.highlights.set('find-current', h); }
}
function revealRead() {
  const range = F.matches[F.cur];
  if (!range) return;
  for (let el = range.startContainer.parentElement?.closest('details'); el; el = el.parentElement.closest('details')) el.open = true;
  if (!window.CSS?.highlights) { const s = getSelection(); s.removeAllRanges(); s.addRange(range); }
  const sc = $('#content'), view = sc.getBoundingClientRect();
  // široké tabulky a kód se posouvají i do strany
  for (let el = range.startContainer.parentElement; el && el.id !== 'doc'; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
    const b = range.getBoundingClientRect(), w = el.getBoundingClientRect();
    if (b.left < w.left || b.right > w.right) el.scrollLeft += b.left - w.left - w.width / 3;
  }
  const b = boxOf(range);
  if (b && (b.top < view.top + 40 || b.bottom > view.bottom - 40)) sc.scrollTop += b.top - view.top - view.height / 3;
}

// ---------------------------------------------------------------- společné
const plural = (n) => `${n.toLocaleString('cs-CZ')} ${n === 1 ? 'výskyt' : n < 5 ? 'výskyty' : 'výskytů'}`;
function showCount() {
  const n = F.matches.length, q = input.value;
  count.textContent = F.note || (!q ? '' : !n ? 'Nenalezeno' : F.cur >= 0 ? `${(F.cur + 1).toLocaleString('cs-CZ')} z ${n.toLocaleString('cs-CZ')}` : plural(n));
  count.title = n ? `„${q}“: ${plural(n)} v této poznámce` : '';
  bar.classList.toggle('none', !!q && !n && !F.note);
  bar.querySelectorAll('[data-find="prev"], [data-find="next"], [data-find="one"], [data-find="all"]').forEach((b) => { b.disabled = !n; });
}
/** Znovu spočítá výskyty (jiná poznámka, jiný režim, změna textu) a nikam neskáče. */
function refresh() {
  if (!F.open) return;
  const q = input.value;
  if (isEdit()) {
    F.matches = scan(window.ZE.findText(), q);
    const [a, b] = window.ZE.findSelection();
    F.cur = F.matches.findIndex((m) => m[0] === a && m[1] === b);
    window.ZE.findMarks(F.matches, F.cur);
  } else {
    const before = F.matches.length;
    F.matches = readRanges(q);
    if (F.matches.length !== before) F.cur = -1;
  }
  paintRead(); showCount();
}
function go(i) {
  if (!F.matches.length) return;
  F.note = '';
  F.cur = (i + F.matches.length) % F.matches.length;
  if (isEdit()) window.ZE.findMarks(F.matches, F.cur, true);
  else { revealRead(); paintRead(); }
  showCount();
}
/** Odkud hledat: v editoru kurzor, při čtení horní okraj okna. */
function setAnchor() { F.anchor = isEdit() ? window.ZE.findSelection()[0] : $('#content').scrollTop; }
function firstFrom() {
  if (isEdit()) return F.matches.findIndex((m) => m[0] >= F.anchor);
  const sc = $('#content'), top = sc.getBoundingClientRect().top - sc.scrollTop + F.anchor;
  return F.matches.findIndex((r) => { const b = boxOf(r); return b && b.top >= top; });
}
/** Změna hledaného slova nebo přepínače: spočítat a skočit na nejbližší výskyt. */
function search() {
  F.note = ''; F.cur = -1; F.matches = [];
  refresh();
  if (F.matches.length) go(Math.max(0, firstFrom()));
}
function step(dir) {
  if (!F.open || !input.value) return open();
  refresh();
  if (!F.matches.length) return;
  if (F.cur >= 0) return go(F.cur + dir);
  let i;
  if (isEdit()) {
    const [a, b] = window.ZE.findSelection();
    i = dir > 0 ? F.matches.findIndex((m) => m[0] >= b) : F.matches.findLastIndex((m) => m[1] <= a);
  } else { setAnchor(); i = firstFrom(); if (dir < 0) i = i < 0 ? F.matches.length - 1 : i - 1; }
  go(i < 0 ? (dir > 0 ? 0 : F.matches.length - 1) : i);
}
function replace(all = false) {
  if (!isEdit()) return;
  refresh();
  if (!F.matches.length) return;
  if (all) { const n = F.matches.length; window.ZE.findReplace(F.matches, repl.value); F.note = `Nahrazeno ${n.toLocaleString('cs-CZ')}×`; refresh(); return; }
  if (F.cur < 0) return step(1);
  window.ZE.findReplace([F.matches[F.cur]], repl.value);
  step(1);
}

function open() {
  const picked = (isEdit() ? window.ZE.findSelectedText() : String(getSelection())).trim();
  const focused = bar.contains(document.activeElement);
  if (!F.open) { F.open = true; bar.classList.add('show'); }
  if (!focused) {
    setAnchor();
    if (picked && picked.length <= 100 && !picked.includes('\n')) input.value = picked;
  }
  input.focus(); input.select();
  search();
}
function close() {
  if (!F.open) return;
  const focused = bar.contains(document.activeElement);
  F.open = false; F.matches = []; F.cur = -1;
  bar.classList.remove('show', 'none');
  paintRead();
  window.ZE.findMarks([], -1);
  if (focused) isEdit() ? window.ZE.focus() : document.activeElement.blur();
}

function build() {
  const svg = (d) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  bar = $('#find-bar');
  bar.innerHTML = `
    <div class="fb-row">
      <label class="fb-field">${svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>')}<input id="find-input" placeholder="Najít v poznámce" aria-label="Najít v poznámce" spellcheck="false" autocomplete="off"><span id="find-count" role="status"></span></label>
      <button class="ib" data-find="prev" title="Předchozí výskyt (Shift+Enter)" aria-label="Předchozí výskyt">${svg('<path d="m18 15-6-6-6 6"/>')}</button>
      <button class="ib" data-find="next" title="Další výskyt (Enter)" aria-label="Další výskyt">${svg('<path d="m6 9 6 6 6-6"/>')}</button>
      <button class="fb-opt" data-opt="case" aria-pressed="false" title="Rozlišovat velká a malá písmena">Aa</button>
      <button class="fb-opt" data-opt="accent" aria-pressed="false" title="Rozlišovat háčky a čárky">á</button>
      <button class="fb-opt" data-opt="word" aria-pressed="false" title="Hledat jen celá slova">Celá slova</button>
      <button class="ib" data-find="close" title="Zavřít (Esc)" aria-label="Zavřít hledání">${svg('<path d="M18 6 6 18M6 6l12 12"/>')}</button>
    </div>
    <div class="fb-row fb-replace">
      <label class="fb-field"><input id="find-replace" placeholder="Nahradit za" aria-label="Nahradit za" spellcheck="false" autocomplete="off"></label>
      <button class="fb-btn" data-find="one">Nahradit</button>
      <button class="fb-btn" data-find="all">Nahradit vše</button>
    </div>`;
  input = $('#find-input'); count = $('#find-count'); repl = $('#find-replace');

  input.addEventListener('input', search);
  input.addEventListener('focus', setAnchor);
  bar.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Enter' && e.target === input) { e.preventDefault(); step(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Enter' && e.target === repl) { e.preventDefault(); replace(); }
  });
  // klik na tlačítko nesmí vzít kurzor z hledacího pole
  bar.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.opt) {
      const on = (opts[b.dataset.opt] = !opts[b.dataset.opt]);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      return search();
    }
    ({ prev: () => step(-1), next: () => step(1), one: () => replace(), all: () => replace(true), close })[b.dataset.find]?.();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && F.open && !e.defaultPrevented && !$('#draw, #quiz, .modal-wrap, .iv')) { e.preventDefault(); close(); }
  });

  // text se změnil (psaní, jiná poznámka, dokreslený diagram) → přepočítat
  let timer = null;
  const later = () => { if (F.open) { clearTimeout(timer); timer = setTimeout(refresh, 120); } };
  window.ZE.onDoc = later;
  new MutationObserver(later).observe($('#doc'), { childList: true, subtree: true });
  new MutationObserver(later).observe(document.body, { attributes: true, attributeFilter: ['data-mode'] });
}
build();

window.ZFind = { open, close, next: () => step(1), prev: () => step(-1), get isOpen() { return F.open; }, get total() { return F.matches.length; }, get index() { return F.cur; } };
})();
