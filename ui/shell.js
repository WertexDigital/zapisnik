// Zápisník – ovládání aplikace (Tauri): stav, soubory, postranní panely, dialogy, zkratky, aktualizace.
'use strict';
(() => {
const T = window.__TAURI__;
const IS_WIN = /Windows/i.test(navigator.userAgent);
document.documentElement.classList.add(IS_WIN ? 'os-win' : 'os-mac');
window.LOCAL_BASE = IS_WIN ? 'http://zapisnik.localhost/' : 'zapisnik://localhost/';
const { Library, fold, kindOf, dirname, basename, titleOf } = window.ZCore;
const invoke = (cmd, args) => T.core.invoke(cmd, args);
// chyby JavaScriptu do výstupu aplikace (pomáhá při ladění)
window.addEventListener('error', (e) => invoke('log_line', { msg: `JS chyba: ${e.message} (${e.filename}:${e.lineno})` }).catch(() => {}));
window.addEventListener('unhandledrejection', (e) => invoke('log_line', { msg: `JS chyba: ${e.reason}` }).catch(() => {}));
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MOD = (e) => (IS_WIN ? e.ctrlKey : e.metaKey);
const KEY = IS_WIN ? 'Ctrl+' : '⌘';
const LS = {
  get(k, d) { try { const v = localStorage.getItem('z.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('z.' + k, JSON.stringify(v)); } catch (e) {} },
};
const icon = (name) => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
const ICONS = {
  back: '<path d="m15 18-6-6 6-6"/>', fwd: '<path d="m9 18 6-6-6-6"/>', star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  quiz: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/>', side: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
  pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>',
  chev: '<path d="m9 18 6-6-6-6"/>', known: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.4 2.7 2.7L16.2 9.6"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  newnote: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>', newfolder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M12 10v6M9 13h6"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', link: '<path d="M9 14 4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
  read: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>', write: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
};

// ---------------------------------------------------------------- stav
let LIB = null;
const S = {
  current: null, text: '', mode: 'read', back: [], fwd: [], dirty: false, timer: null,
  favorites: LS.get('favorites', []), known: LS.get('known', []), recent: LS.get('recent', []), inspector: LS.get('inspector', true), sidebar: true,
  focus: false, search: '', expanded: new Set(LS.get('expanded', [])), ready: false,
  // vlastní pořadí v levém panelu: { 'složka': ['název', …] } ('' = kořen sešitu)
  order: LS.get('order', {}),
};
const DEFAULT_SETTINGS = { fontBody: 'system', fontHeading: 'same', fontSize: 17, lineHeight: 1.7, lineWidth: 'medium', theme: 'auto', accent: 'violet' };
const settings = () => Object.assign({}, DEFAULT_SETTINGS, LS.get('settings', {}));

// ---------------------------------------------------------------- dialogy
const dlg = {
  async ask(message, title, ok = 'OK') { return T.dialog.ask(message, { title, kind: 'warning', okLabel: ok, cancelLabel: 'Zrušit' }); },
  async info(message, title = 'Zápisník') { return T.dialog.message(message, { title }); },
  prompt(title, label, value = '') {
    return new Promise((done) => {
      const m = modal(`<h3>${esc(title)}</h3><label class="m-label">${esc(label)}</label><input class="m-input" value="${esc(value)}">
        <div class="m-actions"><button data-a="cancel">Zrušit</button><button class="primary" data-a="ok">OK</button></div>`, 'm-small');
      const input = $('.m-input', m.el);
      setTimeout(() => { input.focus(); input.select(); }, 30);
      const finish = (v) => { m.close(); done(v); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(input.value.trim() || null); });
      m.el.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'ok') finish(input.value.trim() || null); if (a === 'cancel') finish(null); });
      m.onClose = () => done(null);
    });
  },
};
function modal(html, cls = '') {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${cls}">${html}</div>`;
  document.body.appendChild(wrap);
  const m = { el: wrap, onClose: null, close() { wrap.remove(); document.removeEventListener('keydown', key, true); } };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); m.close(); m.onClose?.(); } };
  document.addEventListener('keydown', key, true);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) { m.close(); m.onClose?.(); } });
  return m;
}
function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2600);
}

// ---------------------------------------------------------------- soubory
const unique = (folderRel, base, ext) => {
  const taken = new Set([...LIB.all, ...LIB.dirs].map((r) => r.toLowerCase()));
  for (let n = 1; ; n++) {
    const name = (n === 1 ? base : `${base} ${n}`) + (ext ? '.' + ext : '');
    const rel = folderRel ? folderRel + '/' + name : name;
    if (!taken.has(rel.toLowerCase())) return rel;
  }
};
const currentFolder = () => (S.current ? dirname(S.current) : '');
const cleanName = (s) => s.replace(/[\/\\:]/g, '-').trim();
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`; };

async function rescan() {
  await LIB.scan(invoke);
  renderSidebar(); renderInspector();
}

// ---------------------------------------------------------------- otevírání, režimy
async function open(rel, heading = null, record = true) {
  if (!rel) return;
  const k = kindOf(rel);
  if (k !== 'note') { T.opener.openPath(LIB.abs(rel)).catch((e) => dlg.info(String(e))); return; }
  if (rel === S.current) {
    if (heading) S.mode === 'edit' ? window.ZE.scrollToHeading(heading) : window.scrollToHeading(heading);
    return;
  }
  await flushEditor();
  await saveNow();
  if (record && S.current) { S.back.push(S.current); S.fwd = []; }
  S.current = rel;
  S.text = LIB.texts[rel] ?? (await invoke('read_text', { path: LIB.abs(rel) }).catch(() => ''));
  LS.set('lastNote', rel);
  S.recent = [rel, ...S.recent.filter((r) => r !== rel)].slice(0, 8);
  LS.set('recent', S.recent);
  for (let d = dirname(rel); d; d = dirname(d)) S.expanded.add(d);
  renderChrome();
  const pos = heading ? null : savedPos(rel);
  await reshow(heading || (S.mode === 'edit' && pos?.h ? pos.h : null));
  if (pos && S.mode === 'read') restoreRead(pos);
}
async function reshow(heading = null) {
  window.setMode(S.mode);
  document.body.classList.toggle('editing', S.mode === 'edit');
  if (!S.current) { $('#doc').innerHTML = emptyState(); return; }
  const p = await LIB.payload(S.current, S.text, invoke);
  if (heading) p.heading = heading;
  if (S.mode === 'edit') { Object.assign(p, LIB.extras()); window.ZE.load(p); }
  else window.render(p);
}
const render = () => reshow();
function emptyState() {
  return `<div class="empty-state"><div class="es-icon">${icon('note')}</div><h2>Žádná poznámka</h2><p>Vytvoř novou poznámku tlačítkem vlevo dole nebo ${KEY}N.</p></div>`;
}
async function flushEditor() {
  if (S.mode !== 'edit' || !window.ZE) return;
  const t = window.ZE.getText();
  if (t != null) applyEditorText(t, S.current);
}
async function setMode(m) {
  if (!S.current || m === S.mode) return;
  await flushEditor();
  await saveNow();
  S.mode = m;
  renderChrome();
  await reshow();
}
const toggleMode = () => setMode(S.mode === 'read' ? 'edit' : 'read');

// ---------------------------------------------------------------- ukládání
function edit(t) {
  if (t === S.text) return;
  S.text = t; S.dirty = true;
  clearTimeout(S.timer);
  S.timer = setTimeout(saveNow, 600);
  scheduleInspector();
}
async function saveNow() {
  clearTimeout(S.timer);
  if (!S.dirty || !S.current) return;
  S.dirty = false;
  const rel = S.current, text = S.text;
  try { await invoke('write_text', { path: LIB.abs(rel), text }); LIB.setText(rel, text); }
  catch (e) { S.dirty = true; dlg.info('Poznámku se nepodařilo uložit: ' + e); }
}
async function applyEditorText(t, path) {
  if (!path) return;
  if (path === S.current) return edit(t);
  if (LIB.texts[path] == null || LIB.texts[path] === t) return;
  await invoke('write_text', { path: LIB.abs(path), text: t });
  LIB.setText(path, t);
}
async function writeNote(rel, text) {
  await invoke('write_text', { path: LIB.abs(rel), text });
  LIB.setText(rel, text);
}
function toggleTask(n, checked) {
  const lines = S.text.split('\n');
  let count = 0, inCode = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith('```')) { inCode = !inCode; continue; }
    if (inCode) continue;
    const m = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/.exec(lines[i]);
    if (!m) continue;
    if (count === n) { lines[i] = m[1] + (checked ? 'x' : ' ') + lines[i].slice(m[1].length + 1); edit(lines.join('\n')); saveNow(); return; }
    count++;
  }
}

// ---------------------------------------------------------------- nové, přejmenování, mazání
async function newNote(folderRel = null, name = null, content = '') {
  await flushEditor(); await saveNow();
  const folder = folderRel ?? currentFolder();
  const rel = unique(folder, cleanName(name || 'Nová poznámka'), 'md');
  try { await invoke('write_text', { path: LIB.abs(rel), text: content }); }
  catch (e) { return dlg.info('Poznámku se nepodařilo vytvořit: ' + e); }
  LIB.addFile(rel, content);
  S.mode = 'edit';
  await open(rel);
  if (!name) setTimeout(() => { const i = $('#title-input'); i?.focus(); i?.select(); }, 80);
  return rel;
}
async function newFolder(folderRel = null) {
  const name = await dlg.prompt('Nová složka', 'Název složky:', 'Nová složka');
  if (!name) return;
  const rel = unique(folderRel ?? currentFolder(), cleanName(name), '');
  await invoke('make_dir', { path: LIB.abs(rel) });
  S.expanded.add(rel); LS.set('expanded', [...S.expanded]);
  await rescan();
}
async function rename(rel, rawName, isDir) {
  const newName = cleanName(rawName || '');
  if (!newName) return;
  const isNote = !isDir && kindOf(rel) === 'note';
  const parent = dirname(rel);
  const newRel = (parent ? parent + '/' : '') + (isNote ? newName + '.md' : newName);
  await movePath(rel, newRel, isDir, 'Přejmenování se nepovedlo');
}
/** Přesune poznámku / soubor / složku do jiné složky (folder = '' je kořen sešitu). */
async function moveInto(rel, folder, isDir) {
  if (dirname(rel) === folder) return false;
  if (isDir && (folder === rel || folder.startsWith(rel + '/'))) { dlg.info('Složku nejde přesunout do sebe samé.', 'Přesun se nepovedl'); return false; }
  const newRel = (folder ? folder + '/' : '') + basename(rel);
  if (await invoke('path_exists', { path: LIB.abs(newRel) })) { dlg.info(`Ve složce „${folder ? basename(folder) : 'Poznámky'}“ už je „${basename(rel)}“.`, 'Přesun se nepovedl'); return false; }
  if (folder) S.expanded.add(folder);
  if (isDir) for (const x of [...S.expanded]) if (x === rel || x.startsWith(rel + '/')) { S.expanded.delete(x); S.expanded.add(newRel + x.slice(rel.length)); }
  LS.set('expanded', [...S.expanded]);
  return movePath(rel, newRel, isDir, 'Přesun se nepovedl');
}
/** Po přesunu / přejmenování opraví uložené vlastní pořadí. */
function orderAfterMove(rel, newRel, isDir) {
  const p0 = dirname(rel), p1 = dirname(newRel), n0 = basename(rel), n1 = basename(newRel);
  const o = S.order;
  if (o[p0]) {
    const i = o[p0].indexOf(n0);
    if (i >= 0) { if (p0 === p1) o[p0][i] = n1; else o[p0].splice(i, 1); }
  }
  if (p0 !== p1 && o[p1] && !o[p1].includes(n1)) o[p1].push(n1);
  if (isDir) for (const k of Object.keys(o)) if (k === rel || k.startsWith(rel + '/')) { o[newRel + k.slice(rel.length)] = o[k]; delete o[k]; }
  LS.set('order', o);
}
/** Děti složky ve stromu seřazené podle vlastního pořadí (co v něm není, jde za ně podle abecedy). */
function sortedChildren(node) {
  const ord = S.order[node.rel];
  if (!ord || !ord.length) return node.children;
  const ix = new Map(ord.map((n, i) => [n, i]));
  return node.children.map((c, i) => [c, i, ix.get(basename(c.rel))])
    .sort((a, b) => (a[2] != null && b[2] != null ? a[2] - b[2] : a[2] != null ? -1 : b[2] != null ? 1 : a[1] - b[1]))
    .map((x) => x[0]);
}
function treeNode(rel) {
  let n = LIB.tree;
  for (let i = 0, parts = rel ? rel.split('/') : []; i < parts.length && n; i++) n = n.children.find((c) => c.dir && c.rel === parts.slice(0, i + 1).join('/'));
  return n;
}
/** Dá položku `name` ve složce `folder` před / za položku `anchor` (bez anchor na konec). */
function placeInOrder(folder, name, anchor, after) {
  const node = treeNode(folder); if (!node) return;
  const list = sortedChildren(node).map((c) => basename(c.rel)).filter((n) => n !== name);
  let i = anchor != null ? list.indexOf(anchor) : -1;
  if (i < 0) i = list.length; else if (after) i++;
  list.splice(i, 0, name);
  S.order[folder] = list; LS.set('order', S.order);
  renderSidebar();
}
/** Přetažení na místo před / za jinou položku: případný přesun do její složky + nové pořadí. */
async function dropAt(rel, isDir, folder, anchor, after) {
  if (dirname(rel) !== folder && !(await moveInto(rel, folder, isDir))) return;
  placeInOrder(folder, basename(rel), anchor, after);
}
function resetOrder(folder) { delete S.order[folder]; LS.set('order', S.order); renderSidebar(); }
async function movePath(rel, newRel, isDir, failTitle) {
  if (newRel === rel) return false;
  await flushEditor(); await saveNow();
  const isNote = !isDir && kindOf(rel) === 'note';
  const newName = isNote ? titleOf(newRel) : basename(newRel);
  const oldTitle = titleOf(rel);
  const baseUnique = !isDir && LIB.notes.filter((r) => titleOf(r).toLowerCase() === oldTitle.toLowerCase()).length === 1;
  try { await invoke('rename_path', { from: LIB.abs(rel), to: LIB.abs(newRel) }); }
  catch (e) { dlg.info(String(e), failTitle); return false; }
  orderAfterMove(rel, newRel, isDir);
  // oprava odkazů ve všech poznámkách
  const reps = [];
  if (isDir) reps.push(['[[' + rel + '/', '[[' + newRel + '/']);
  else {
    const o = isNote ? rel.slice(0, -3) : rel, n = isNote ? newRel.slice(0, -3) : newRel;
    for (const end of [']]', '|', '#']) {
      reps.push(['[[' + o + end, '[[' + n + end]);
      if (isNote) reps.push(['[[' + rel + end, '[[' + newRel + end]);
      if (baseUnique) reps.push(['[[' + oldTitle + end, '[[' + (isNote ? newName : basename(newRel)) + end]);
    }
  }
  const moved = (r) => (r === rel ? newRel : isDir && r.startsWith(rel + '/') ? newRel + r.slice(rel.length) : r);
  for (const r of LIB.notes) {
    let t = LIB.texts[r]; if (t == null) continue;
    const orig = t;
    for (const [a, b] of reps) t = t.split(a).join(b);
    if (t !== orig) { await invoke('write_text', { path: LIB.abs(moved(r)), text: t }); if (r === S.current) S.text = t; }
  }
  if (S.current) S.current = moved(S.current);
  S.back = S.back.map(moved); S.fwd = S.fwd.map(moved);
  S.recent = S.recent.map(moved); S.favorites = S.favorites.map(moved); S.known = S.known.map(moved);
  LS.set('recent', S.recent); LS.set('favorites', S.favorites); LS.set('known', S.known); LS.set('lastNote', S.current);
  await rescan();
  renderChrome();
  await reshow();
  return true;
}
async function remove(rel, isDir) {
  const ok = await dlg.ask(`Smazat „${isDir ? basename(rel) : titleOf(rel)}“? Přesune se do Koše, odkud se dá vrátit.`, 'Smazat', 'Přesunout do Koše');
  if (!ok) return;
  await saveNow();
  try { await invoke('trash_path', { path: LIB.abs(rel) }); } catch (e) { return dlg.info(String(e), 'Smazání se nepovedlo'); }
  const gone = (r) => r === rel || r.startsWith(rel + '/');
  await rescan();
  if (S.current && gone(S.current)) {
    S.current = null;
    S.back = S.back.filter((r) => !gone(r));
    const next = S.back.pop() || LIB.notes[0];
    if (next) await open(next, null, false); else { renderChrome(); await reshow(); }
  }
}

// ---------------------------------------------------------------- přílohy a kresby
function embedFor(rel) {
  const name = basename(rel);
  const target = LIB.resolve(name, S.current) === rel ? name : rel;
  const k = kindOf(rel);
  if (k === 'image' || k === 'drawing') return `![[${target}]]`;
  if (k === 'note') return `[[${target.replace(/\.md$/i, '')}]]`;
  return `[[${target}]]`;
}
async function addAttachmentData(name, b64) {
  let base = (name || '').replace(/\.[^.]+$/, '');
  const ext = (/\.([^.]+)$/.exec(name || '')?.[1] || 'png').toLowerCase();
  if (!base || ['image', 'obrázek', 'pasted', 'clipboard'].includes(base.toLowerCase())) base = 'Obrázek ' + stamp();
  const rel = unique((currentFolder() ? currentFolder() + '/' : '') + 'přílohy', base, ext);
  await invoke('write_base64', { path: LIB.abs(rel), data: b64 });
  LIB.addFile(rel);
  window.ZE.refresh({ files: LIB.all });
  return embedFor(rel);
}
async function pickAttachments() {
  const picked = await T.dialog.open({ multiple: true, title: 'Vložit obrázky nebo soubory' });
  if (!picked) return;
  const parts = [];
  for (const raw of [].concat(picked)) {
    const p = String(raw).replace(/\\/g, '/');
    const root = LIB.root.replace(/\\/g, '/').replace(/\/$/, '');
    let rel;
    if (p.startsWith(root + '/')) rel = p.slice(root.length + 1).normalize('NFC');
    else {
      const name = basename(p);
      rel = unique((currentFolder() ? currentFolder() + '/' : '') + 'přílohy', name.replace(/\.[^.]+$/, ''), (/\.([^.]+)$/.exec(name)?.[1] || '').toLowerCase());
      try { await invoke('copy_file', { from: raw, to: LIB.abs(rel) }); } catch (e) { dlg.info(String(e)); continue; }
      LIB.addFile(rel);
    }
    parts.push(embedFor(rel));
  }
  if (!parts.length) return;
  window.ZE.refresh({ files: LIB.all });
  if (S.mode === 'edit') window.ZE.insertText(parts.join('\n'));
  else { edit(S.text.replace(/\s*$/, '') + '\n\n' + parts.join('\n') + '\n'); await saveNow(); await reshow(); }
}
async function saveDrawing(svg, rel, insert, afterImage) {
  if (rel) {
    await invoke('write_text', { path: LIB.abs(rel), text: svg });
    if (S.mode === 'read') await reshow(); else window.ZE.refresh({ drawings: { [rel]: svg } });
    return;
  }
  const newRel = unique((currentFolder() ? currentFolder() + '/' : '') + 'přílohy', 'Kresba ' + stamp(), 'svg');
  await invoke('write_text', { path: LIB.abs(newRel), text: svg });
  LIB.addFile(newRel);
  const embed = embedFor(newRel);
  if (insert && S.mode === 'edit') {
    window.ZE.drawingSaved({ rel: newRel, svg, embed, insert: true, target: embed.slice(3, -2), files: LIB.all });
    return;
  }
  const lines = S.text.split('\n');
  const i = afterImage ? lines.findIndex((l) => l.includes(basename(afterImage))) : -1;
  if (i >= 0) lines.splice(i + 1, 0, embed);
  else { while (lines.length && !lines[lines.length - 1].trim()) lines.pop(); lines.push('', embed, ''); }
  edit(lines.join('\n'));
  await saveNow();
  await reshow();
}
async function setPercent(v) {
  const rel = S.current; if (!rel) return;
  if (S.text.startsWith('---') && /^procenta:.*$/m.test(S.text)) { edit(S.text.replace(/^procenta:.*$/m, `procenta: ${v}`)); await saveNow(); }
  const base = rel.slice(0, -3);
  for (const r of LIB.notes) {
    if (r === rel) continue;
    const d = LIB.texts[r]; if (!d || !d.includes('[[' + base)) continue;
    const nd = d.split('\n').map((l) => (l.includes('[[' + base + '|') || l.includes('[[' + base + ']]')) ? l.replace(/\]\]\s*-\s*\d+\s*%/, `]] - ${v}%`) : l).join('\n');
    if (nd !== d) await writeNote(r, nd);
  }
  toast(`Zapsáno ${v} %`);
  await reshow();
}

// ---------------------------------------------------------------- další funkce
function toggleFavorite(rel = S.current) {
  if (!rel) return;
  S.favorites = S.favorites.includes(rel) ? S.favorites.filter((r) => r !== rel) : [...S.favorites, rel];
  LS.set('favorites', S.favorites);
  renderSidebar(); renderChrome();
}
/** „Umím“: poznámka dostane v levém panelu zelenou fajfku. */
function toggleKnown(rel = S.current) {
  if (!rel) return;
  S.known = S.known.includes(rel) ? S.known.filter((r) => r !== rel) : [...S.known, rel];
  LS.set('known', S.known);
  renderSidebar(); renderChrome();
}
async function openDaily() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  const name = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const rel = `Deník/${name}.md`;
  if (LIB.texts[rel] != null) return open(rel);
  const title = d.toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return newNote('Deník', name, `# ${title.charAt(0).toUpperCase() + title.slice(1)}\n\n`);
}
function randomNote() {
  const dir = currentFolder();
  const pool = LIB.notes.filter((r) => dirname(r) === dir && r !== S.current);
  const list = pool.length ? pool : LIB.notes;
  if (!list.length) return;
  S.mode = 'read';
  open(list[Math.floor(Math.random() * list.length)]);
}
function toggleFocus() {
  S.focus = !S.focus;
  document.body.classList.toggle('focus-mode', S.focus);
}
async function startQuiz() { await setMode('read'); setTimeout(() => window.startQuiz(), 120); }
async function newDrawing() { await setMode('edit'); setTimeout(() => window.ZE.newDrawing(), 150); }
async function printNote() { await setMode('read'); setTimeout(() => invoke('print_page').catch((e) => dlg.info(String(e))), 300); }
function goBack() { const p = S.back.pop(); if (!p) return; if (S.current) S.fwd.push(S.current); open(p, null, false); }
function goForward() { const n = S.fwd.pop(); if (!n) return; if (S.current) S.back.push(S.current); open(n, null, false); }
const reveal = (rel) => T.opener.revealItemInDir(LIB.abs(rel ?? S.current ?? '')).catch(() => T.opener.openPath(LIB.root));

async function chooseRoot() {
  const dir = await T.dialog.open({ directory: true, title: 'Vyber složku s poznámkami' });
  if (!dir) return;
  await saveNow();
  await setRoot(String(dir));
  S.current = null; S.back = []; S.fwd = [];
  LS.set('lastNote', null);
  await rescan();
  if (LIB.notes[0]) await open(LIB.notes[0], null, false); else { renderChrome(); reshow(); }
}
async function importObsidian() {
  const src = await T.dialog.open({ directory: true, title: 'Vyber složku s poznámkami (zkopíruje se, originál zůstane)' });
  if (!src) return;
  const name = basename(String(src).replace(/\\/g, '/'));
  const rel = unique('', name, '');
  try { await invoke('copy_dir', { from: String(src), to: LIB.abs(rel) }); } catch (e) { return dlg.info(String(e), 'Import se nepovedl'); }
  S.expanded.add(rel); LS.set('expanded', [...S.expanded]);
  await rescan();
  toast('Import hotový');
}
/** Celý sešit (rel = '') nebo jednu složku uloží jako ZIP – dá se poslat e-mailem, přes Disk, AirDrop… */
async function exportZip(rel = '') {
  await saveNow();
  const name = basename((rel ? LIB.abs(rel) : LIB.root).replace(/\\/g, '/').replace(/\/$/, '')) || 'Poznámky';
  let dest = await T.dialog.save({ title: rel ? 'Uložit složku jako ZIP' : 'Uložit celý sešit jako ZIP', defaultPath: name + '.zip', filters: [{ name: 'ZIP', extensions: ['zip'] }] });
  if (!dest) return;
  dest = String(dest); if (!/\.zip$/i.test(dest)) dest += '.zip';
  toast('Balím poznámky…');
  try {
    const n = await invoke('export_zip', { dir: LIB.abs(rel), dest });
    toast(`Hotovo – ${n} souborů v ZIPu`);
    T.opener.revealItemInDir(dest).catch(() => {});
  } catch (e) { dlg.info(String(e), 'Export se nepovedl'); }
}
async function setRoot(root) {
  await invoke('set_root', { root });
  if (!(await invoke('test_config').catch(() => ({}))).ZAPISNIK_ROOT) LS.set('root', root);
  LIB = new Library(root);
}

// ---------------------------------------------------------------- zprávy z čtení a editoru (app.js, editor)
window.webkit = { messageHandlers: { app: { postMessage: (m) => { onMessage(m).catch((e) => console.error(e)); } } } };
async function onMessage(m) {
  switch (m.type) {
    case 'ready': return S.ready ? reshow() : init();
    case 'open': return open(m.rel, m.heading);
    case 'create': { const n = basename(m.name); return newNote(null, n, `# ${n}\n\n`); }
    case 'external': return T.opener.openUrl(m.url);
    case 'toggleTask': return toggleTask(m.index, m.checked);
    case 'copy': return copyText(m.text);
    case 'edit': return toggleMode();
    case 'change': return applyEditorText(m.text, m.path);
    case 'attach': { const e = await addAttachmentData(m.name, m.data); if (e) window.ZE.insertText(e); return; }
    case 'pickImage': return pickAttachments();
    case 'saveDrawing': return saveDrawing(m.svg, m.rel, m.insert, m.afterImage);
    case 'setPercent': return setPercent(m.value);
  }
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }
}

// ---------------------------------------------------------------- vykreslení oken
function renderChrome() {
  const cur = S.current;
  $('#nav-back').disabled = !S.back.length;
  $('#nav-fwd').disabled = !S.fwd.length;
  $('#note-title').textContent = cur ? titleOf(cur) : 'Zápisník';
  $('#note-sub').textContent = cur ? basename(dirname(cur)) : '';
  document.querySelectorAll('#mode-seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
  $('#btn-star').classList.toggle('on', !!cur && S.favorites.includes(cur));
  $('#btn-star').innerHTML = icon('star');
  const known = !!cur && S.known.includes(cur);
  $('#btn-known').classList.toggle('known-on', known);
  $('#btn-known').title = known ? 'Umím – kliknutím zrušíš' : 'Označit, že to umím';
  $('#btn-known').innerHTML = icon('known');
  document.body.classList.toggle('no-inspector', !S.inspector);
  const ti = $('#title-input');
  if (document.activeElement !== ti) ti.value = cur ? titleOf(cur) : '';
  document.title = cur ? titleOf(cur) + ' – Zápisník' : 'Zápisník';
  renderSidebar();
  renderInspector();
}

function row(rel, name, ic, extra = '', depth = 0, isDir = false, open = false, tree = false) {
  const active = rel === S.current ? ' active' : '';
  const pad = 10 + depth * 14;
  return `<div class="row${active}${isDir ? ' dir' : ''}" draggable="true" data-rel="${esc(rel)}"${isDir ? ' data-dir="1"' : ''}${tree ? ' data-tree="1"' : ''} style="padding-left:${pad}px" title="${esc(name)}">
    ${isDir ? `<span class="chev${open ? ' open' : ''}">${icon('chev')}</span>` : '<span class="chev-space"></span>'}
    <span class="ric">${icon(ic)}</span><span class="rname">${esc(name)}</span>${!isDir && S.known.includes(rel) ? '<span class="known-mark" title="Umím">✅</span>' : ''}${extra}</div>`;
}
function renderTree(node, depth) {
  let h = '';
  for (const c of sortedChildren(node)) {
    if (c.dir) {
      const isOpen = S.expanded.has(c.rel);
      h += row(c.rel, c.name, 'folder', '', depth, true, isOpen, true);
      if (isOpen) h += renderTree(c, depth + 1);
    } else h += row(c.rel, c.name, c.kind === 'pdf' ? 'pdf' : 'note', '', depth, false, false, true);
  }
  return h;
}
function renderSidebar() {
  const list = $('#sb-list');
  if (!LIB) return;
  const q = S.search.trim();
  let h = '';
  if (q) {
    const hits = LIB.search(q).slice(0, 80);
    h += `<div class="sec">Výsledky (${hits.length})</div>`;
    if (!hits.length) h += '<div class="muted-row">Nic nenalezeno</div>';
    for (const x of hits) {
      h += `<div class="hit${x.rel === S.current ? ' active' : ''}" data-rel="${esc(x.rel)}"><div class="h-t">${esc(titleOf(x.rel))}${S.known.includes(x.rel) ? ' <span class="known-mark">✅</span>' : ''}</div>
        ${x.snippet ? `<div class="h-s">${esc(x.snippet)}</div>` : ''}<div class="h-p">${esc(dirname(x.rel))}</div></div>`;
    }
  } else {
    const favs = S.favorites.filter((r) => LIB.texts[r] != null);
    if (favs.length) { h += '<div class="sec">Oblíbené</div>'; for (const r of favs) h += row(r, titleOf(r), 'star', '', 0).replace('class="ric"', 'class="ric fav"'); }
    const rec = S.recent.filter((r) => LIB.texts[r] != null).slice(0, 5);
    if (rec.length) { h += '<div class="sec">Nedávné</div>'; for (const r of rec) h += row(r, titleOf(r), 'clock', '', 0); }
    h += '<div class="sec">Poznámky</div>' + renderTree(LIB.tree, 0);
  }
  const st = list.scrollTop;
  list.innerHTML = h;
  list.scrollTop = st;
  $('#sb-count').textContent = `${LIB.notes.length} poznámek`;
}
const TOC_EDGE = 90; // px pod horním okrajem, kde „začíná“ čtená sekce
const tocKey = (s) => fold(s.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')).replace(/[^\p{L}\p{N}]+/gu, '');
let tocMap = null, tocActive = -2, tocRaf = 0;
let inspTimer = null;
const scheduleInspector = () => { clearTimeout(inspTimer); inspTimer = setTimeout(renderInspector, 400); };
function renderInspector() {
  const el = $('#insp-body');
  if (!el || !LIB) return;
  const hs = [];
  let inCode = false;
  const body = S.text.startsWith('---') ? S.text.slice(S.text.indexOf('\n---', 3) + 4) : S.text;
  for (const l of body.split('\n')) {
    if (l.startsWith('```')) { inCode = !inCode; continue; }
    const m = !inCode && /^(#{1,6})\s+(.+)$/.exec(l);
    if (m) hs.push({ level: m[1].length, text: m[2].trim() });
  }
  const min = Math.min(...hs.map((h) => h.level), 6);
  const backs = S.current ? LIB.backlinks(S.current) : [];
  el.innerHTML = `<div class="sec insp-head" data-tauri-drag-region>Obsah</div>${hs.length ? hs.map((h) => `<div class="toc l${h.level - min}" data-h="${esc(h.text)}">${esc(h.text.replace(/[*`=]/g, ''))}</div>`).join('') : '<div class="muted-row">Bez nadpisů</div>'}
    <div class="sec">Odkazuje sem (${backs.length})</div>${backs.length ? backs.map((r) => `<div class="blink" data-rel="${esc(r)}">${icon('link')}<span>${esc(titleOf(r))}</span></div>`).join('') : '<div class="muted-row">Zatím nic</div>'}`;
  tocMap = null; tocActive = -2;
  updateTocActive();
  setTimeout(scheduleTocActive, 250); // po přepnutí režimu se editor/čtení vykreslí až o chvíli později
}

// ---------------------------------------------------------------- obsah sleduje čtení (zvýraznění aktuální sekce)
// položka obsahu → vykreslený nadpis v #doc (postupně, aby se stejné názvy nespletly)
function buildTocMap() {
  const items = [...document.querySelectorAll('#insp-body .toc')];
  const hs = [...document.querySelectorAll('#doc h1,#doc h2,#doc h3,#doc h4,#doc h5,#doc h6')].filter((h) => !h.closest('.embed-note'));
  let j = 0;
  return items.map((it) => {
    const want = tocKey(it.dataset.h);
    for (let k = j; k < hs.length; k++) {
      const got = tocKey(hs[k].textContent);
      if (got === want || (want && got.startsWith(want))) { j = k + 1; return hs[k]; }
    }
    return null;
  });
}
function activeInRead() {
  const c = $('#content');
  if (!c) return -1;
  if (!tocMap) tocMap = buildTocMap();
  const box = c.getBoundingClientRect();
  const atEnd = c.scrollTop + c.clientHeight >= c.scrollHeight - 2;
  let active = -1;
  tocMap.forEach((h, i) => {
    if (!h) return;
    const top = h.getBoundingClientRect().top;
    if (top <= box.top + TOC_EDGE || (atEnd && top < box.bottom)) active = i;
  });
  return active;
}
function updateTocActive() {
  tocRaf = 0;
  if (!S.inspector) return;
  const items = document.querySelectorAll('#insp-body .toc');
  if (!items.length) return;
  const i = S.mode === 'edit' ? (window.ZE?.activeHeading?.(TOC_EDGE) ?? -1) : activeInRead();
  if (i === tocActive) return;
  tocActive = i;
  items.forEach((it, k) => it.classList.toggle('active', k === i));
  const it = items[i], box = $('#inspector');
  if (!it || !box || box.matches(':hover')) return;
  // posunout panel, jen když aktivní položka vyjede z viditelné části
  const r = it.getBoundingClientRect(), b = box.getBoundingClientRect(), pad = 60;
  if (r.top < b.top + pad || r.bottom > b.bottom - pad) {
    box.scrollTo({ top: box.scrollTop + (r.top - b.top) - box.clientHeight / 2 + r.height / 2, behavior: 'smooth' });
  }
}
// requestAnimationFrame se v okně na pozadí nevolá, proto ještě záložní časovač
const scheduleTocActive = () => {
  if (tocRaf) return;
  tocRaf = requestAnimationFrame(updateTocActive);
  setTimeout(() => { if (tocRaf) { cancelAnimationFrame(tocRaf); updateTocActive(); } }, 150);
};
document.addEventListener('scroll', (e) => {
  const t = e.target;
  if (t && t.nodeType === 1 && (t.id === 'content' || t.classList.contains('cm-scroller'))) { scheduleTocActive(); notePos(); }
}, { capture: true, passive: true });

// ---------------------------------------------------------------- zapamatované místo čtení (sekce, kde jsi skončil)
// z.readpos = { "cesta/poznámka.md": { h: "text nadpisu", n: pořadí stejného nadpisu, o: px pod nadpisem } | { y: px } }
let posTimer = null, posPending = null;
const docHeadings = () => [...document.querySelectorAll('#doc h1,#doc h2,#doc h3,#doc h4,#doc h5,#doc h6')].filter((h) => !h.closest('.embed-note'));
function notePos() {
  const rel = S.current;
  if (!rel || restoring) return;
  let pos = null;
  if (S.mode === 'edit') {
    const i = window.ZE?.activeHeading?.(TOC_EDGE) ?? -1;
    const it = document.querySelectorAll('#insp-body .toc')[i];
    if (it) pos = { h: it.dataset.h, n: 0, o: 0 };
  } else {
    const c = $('#content'), top = c.getBoundingClientRect().top;
    const hs = docHeadings();
    let h = null;
    for (const e of hs) { if (e.getBoundingClientRect().top <= top + TOC_EDGE) h = e; else break; }
    if (h) {
      const key = tocKey(h.textContent);
      const n = hs.filter((e) => tocKey(e.textContent) === key).indexOf(h);
      pos = { h: h.textContent, n, o: Math.round(top - h.getBoundingClientRect().top) };
    } else if (c.scrollTop > 0) pos = { y: Math.round(c.scrollTop) };
  }
  posPending = { rel, pos };
  clearTimeout(posTimer);
  posTimer = setTimeout(savePos, 250);
}
function savePos() {
  clearTimeout(posTimer);
  if (!posPending) return;
  const { rel, pos } = posPending; posPending = null;
  const all = LS.get('readpos', {});
  delete all[rel];
  if (pos) all[rel] = pos;
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - 300))) delete all[k];
  LS.set('readpos', all);
}
const savedPos = (rel) => LS.get('readpos', {})[rel] || null;
// v režimu Číst: posunout na uložený nadpis (+ odsazení); obrázky a diagramy se načítají později, tak to ještě dvakrát dorovná
let restoring = false;
function restoreRead(pos) {
  const c = $('#content');
  if (!pos || !c) return;
  const place = () => {
    if (pos.h == null) return (c.scrollTop = pos.y || 0);
    const key = tocKey(pos.h);
    const same = docHeadings().filter((e) => tocKey(e.textContent) === key || (key && tocKey(e.textContent).startsWith(key)));
    const h = same[pos.n] || same[0];
    if (h) c.scrollTop += h.getBoundingClientRect().top - c.getBoundingClientRect().top + (pos.o || 0);
    return c.scrollTop;
  };
  const rel = S.current;
  restoring = true;
  let set = place();
  setTimeout(() => { restoring = false; }, 50);
  for (const ms of [300, 1000]) setTimeout(() => {
    if (S.current !== rel || S.mode !== 'read' || Math.abs(c.scrollTop - set) > 2) return; // mezitím posunul sám
    restoring = true; set = place(); setTimeout(() => { restoring = false; }, 50);
  }, ms);
}
addEventListener('resize', scheduleTocActive);
// nově vykreslená poznámka → mapování obsahu na nadpisy znovu
new MutationObserver(() => { tocMap = null; tocActive = -2; scheduleTocActive(); }).observe($('#doc'), { childList: true });

// ---------------------------------------------------------------- rychlé otevření, kontextové menu, nastavení
function quickOpen() {
  const m = modal(`<input class="qo-input" placeholder="Najdi poznámku podle názvu…"><div class="qo-list"></div>`, 'm-quick');
  const input = $('.qo-input', m.el), list = $('.qo-list', m.el);
  let sel = 0, res = [];
  const draw = () => {
    const q = fold(input.value.trim());
    const words = q.split(/\s+/).filter(Boolean);
    res = (q ? LIB.notes.filter((r) => { const k = LIB.searchKey(r); return words.every((w) => k.includes(w)); })
      .sort((a, b) => (fold(titleOf(b)).startsWith(q) - fold(titleOf(a)).startsWith(q)) || a.length - b.length)
      : [...S.recent.filter((r) => LIB.texts[r] != null), ...LIB.notes.filter((r) => !S.recent.includes(r))]).slice(0, 60);
    sel = Math.min(sel, Math.max(0, res.length - 1));
    list.innerHTML = res.map((r, i) => `<div class="qo-row${i === sel ? ' sel' : ''}" data-i="${i}">${icon('note')}<div><div>${esc(titleOf(r))}</div><div class="qo-path">${esc(dirname(r))}</div></div></div>`).join('')
      + (!res.length && input.value.trim() ? `<div class="qo-row create" data-create="1">＋ Vytvořit poznámku „${esc(input.value.trim())}“</div>` : '');
    list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  };
  const pick = (i) => {
    const name = input.value.trim();
    m.close();
    if (res[i]) open(res[i]); else if (name) newNote(null, name, `# ${name}\n\n`);
  };
  input.addEventListener('input', () => { sel = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, res.length - 1); draw(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); }
    if (e.key === 'Enter') pick(sel);
  });
  list.addEventListener('click', (e) => { const r = e.target.closest('.qo-row'); if (r) pick(r.dataset.create ? -1 : +r.dataset.i); });
  draw();
  setTimeout(() => input.focus(), 20);
}

function contextMenu(x, y, items) {
  document.querySelector('.ctx')?.remove();
  const el = document.createElement('div');
  el.className = 'ctx';
  el.innerHTML = items.map((it, i) => (it === '-' ? '<div class="ctx-sep"></div>' : `<div class="ctx-item${it.danger ? ' danger' : ''}" data-i="${i}">${esc(it.label)}</div>`)).join('');
  document.body.appendChild(el);
  const r = el.getBoundingClientRect();
  el.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
  el.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  const close = () => { el.remove(); document.removeEventListener('mousedown', out, true); };
  const out = (e) => { if (!el.contains(e.target)) close(); };
  setTimeout(() => document.addEventListener('mousedown', out, true));
  el.addEventListener('click', (e) => { const i = e.target.closest('.ctx-item')?.dataset.i; if (i == null) return; close(); items[+i].run(); });
}
function treeMenu(e, rel, isDir) {
  const folder = isDir ? rel : dirname(rel);
  const isNote = !isDir && kindOf(rel) === 'note';
  const items = [
    { label: 'Nová poznámka sem', run: () => newNote(folder) },
    { label: 'Nová složka sem…', run: () => newFolder(folder) },
    '-',
    { label: 'Přejmenovat…', run: async () => { const n = await dlg.prompt('Přejmenovat', 'Nový název:', isDir ? basename(rel) : titleOf(rel)); if (n) rename(rel, n, isDir); } },
  ];
  if (isNote) items.push({ label: S.favorites.includes(rel) ? 'Odebrat z oblíbených' : 'Přidat do oblíbených', run: () => toggleFavorite(rel) });
  if (isNote) items.push({ label: S.known.includes(rel) ? 'Zrušit „Umím“' : 'Umím ✅', run: () => toggleKnown(rel) });
  if (isDir) items.push({ label: 'Uložit složku jako ZIP…', run: () => exportZip(rel) });
  if (isDir && S.order[rel]) items.push({ label: 'Seřadit obsah podle abecedy', run: () => resetOrder(rel) });
  items.push({ label: IS_WIN ? 'Ukázat v Průzkumníku' : 'Ukázat ve Finderu', run: () => reveal(rel) }, '-', { label: 'Smazat…', danger: true, run: () => remove(rel, isDir) });
  contextMenu(e.clientX, e.clientY, items);
}

const FONTS = [['system', 'Systémové'], ['rounded', 'Zaoblené'], ['newyork', 'New York'], ['charter', 'Charter'], ['iowan', 'Iowan Old Style'],
  ['georgia', 'Georgia'], ['palatino', 'Palatino'], ['avenir', 'Avenir Next'], ['helvetica', 'Helvetica Neue'], ['mono', 'Strojové']];
const ACCENT_HEX = { violet: '#7c5cff', blue: '#0a84ff', teal: '#12a594', green: '#30a46c', orange: '#f76b15', pink: '#e93d82', red: '#e5484d', graphite: '#6e6e76' };
function applyAll() {
  const st = settings();
  window.applySettings(st);
  T.window.getCurrentWindow().setTheme(st.theme === 'dark' ? 'dark' : st.theme === 'light' || st.theme === 'sepia' ? 'light' : null).catch(() => {});
  document.documentElement.style.setProperty('--accent-ui', ACCENT_HEX[st.accent] || ACCENT_HEX.violet);
}
async function openSettings() {
  const st = settings();
  const version = await T.app.getVersion().catch(() => '?');
  const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(st[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const item = (label, control, sub = '') => `<div class="set-item${sub ? ' wide-k' : ''}"><div class="set-k">${label}${sub ? `<div class="set-sub">${sub}</div>` : ''}</div><div class="set-v">${control}</div></div>`;
  const fontSelect = (key, first = '') => `<select data-k="${key}">${first}${FONTS.map(([v, l]) => `<option value="${v}"${st[key] === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const m = modal(`<h3>Nastavení</h3>
    <div class="set-sec">Vzhled</div>
    <div class="set-card">
      ${item('Písmo', fontSelect('fontBody'))}
      ${item('Nadpisy', fontSelect('fontHeading', `<option value="same"${st.fontHeading === 'same' ? ' selected' : ''}>Stejné jako text</option>`))}
      ${item('Velikost', `<div class="rng"><input type="range" min="13" max="24" step="1" data-k="fontSize" value="${st.fontSize}"><span>${st.fontSize} pt</span></div>`)}
      ${item('Řádkování', `<div class="rng"><input type="range" min="1.3" max="2.1" step="0.05" data-k="lineHeight" value="${st.lineHeight}"><span>${Number(st.lineHeight).toFixed(2)}</span></div>`)}
      ${item('Šířka textu', seg('lineWidth', [['narrow', 'Úzká'], ['medium', 'Střední'], ['wide', 'Široká'], ['full', 'Celá']]))}
      ${item('Motiv', seg('theme', [['auto', 'Auto'], ['light', 'Světlý'], ['dark', 'Tmavý'], ['sepia', 'Sépie']]))}
      ${item('Barva', `<div class="dots">${Object.entries(ACCENT_HEX).map(([k, c]) => `<button data-accent="${k}" class="${st.accent === k ? 'on' : ''}" style="--c:${c}"></button>`).join('')}</div>`)}
    </div>
    <div class="set-sec">Poznámky</div>
    <div class="set-card">
      ${item('Složka', '<button data-a="root">Změnit…</button>', `<span title="${esc(LIB.root)}">${esc(LIB.root.replace(/^\/Users\/[^/]+/, '~'))}</span>`)}
      ${item('Import poznámek', '<button data-a="import">Importovat…</button>')}
      ${item('Export poznámek', '<button data-a="export-zip">Exportovat…</button>')}
    </div>
    <div class="set-sec">Aplikace</div>
    <div class="set-card">
      ${item('Verze', '<button data-a="update">Zkontrolovat aktualizace</button>', esc(version))}
    </div>
    <div class="m-actions"><button class="primary" data-a="close">Hotovo</button></div>`, 'm-settings');
  const save = (patch) => { LS.set('settings', Object.assign(settings(), patch)); applyAll(); };
  m.el.addEventListener('input', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const v = e.target.type === 'range' ? Number(e.target.value) : e.target.value;
    if (e.target.type === 'range') e.target.nextElementSibling.textContent = k === 'fontSize' ? v + ' pt' : v.toFixed(2);
    save({ [k]: v });
  });
  m.el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const segEl = b.closest('.seg');
    if (segEl) { segEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); save({ [segEl.dataset.k]: b.dataset.v }); return; }
    if (b.dataset.accent) { m.el.querySelectorAll('[data-accent]').forEach((x) => x.classList.toggle('on', x === b)); save({ accent: b.dataset.accent }); return; }
    if (b.dataset.a === 'close') m.close();
    if (b.dataset.a === 'root') { m.close(); chooseRoot(); }
    if (b.dataset.a === 'import') { m.close(); importObsidian(); }
    if (b.dataset.a === 'export-zip') { m.close(); exportZip(); }
    if (b.dataset.a === 'update') checkUpdates(true);
  });
}

// ---------------------------------------------------------------- aktualizace
// Automaticky se kontroluje chvíli po spuštění, pak každou hodinu a taky při návratu
// do okna (Mac uspává skryté aplikace, takže samotný hodinový časovač nestačí).
const UPDATE_EVERY = 3600 * 1000;
const UPD = { last: 0, busy: false, installing: false, shown: null, later: null };
async function checkUpdates(manual = false) {
  if (UPD.busy || UPD.installing) return;
  UPD.busy = true; UPD.last = Date.now();
  try {
    const upd = await T.updater.check();
    if (!upd) { if (manual) dlg.info('Máš nejnovější verzi.'); return; }
    // „Později“ = tuhle verzi už automaticky nenabízet až do příštího spuštění (ručně ano)
    if (!manual && upd.version === UPD.later) return;
    const bar = $('#update-bar');
    if (UPD.shown === upd.version && bar.classList.contains('show')) return;
    showUpdateBar(upd);
  } catch (e) {
    if (manual) dlg.info('Aktualizace se nepodařilo zkontrolovat: ' + e);
  } finally { UPD.busy = false; }
}
function showUpdateBar(upd) {
  const bar = $('#update-bar');
  UPD.shown = upd.version;
  bar.innerHTML = `<span>✨ Je dostupná nová verze <b>${esc(upd.version)}</b>.</span><button data-a="go">Aktualizovat a restartovat</button><button data-a="later" class="ghost">Později</button>`;
  bar.classList.add('show');
  bar.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'later') { UPD.later = upd.version; bar.classList.remove('show'); return; }
    if (a !== 'go' || UPD.installing) return;
    UPD.installing = true;
    try {
      await flushEditor(); await saveNow();
      let total = 0, got = 0;
      bar.innerHTML = '<span>Stahuji aktualizaci…</span>';
      await upd.downloadAndInstall((ev) => {
        if (ev.event === 'Started') total = ev.data.contentLength || 0;
        if (ev.event === 'Progress') { got += ev.data.chunkLength; if (total) bar.innerHTML = `<span>Stahuji aktualizaci… ${Math.round(got / total * 100)} %</span>`; }
        if (ev.event === 'Finished') bar.innerHTML = '<span>Instaluji…</span>';
      });
      await T.process.relaunch();
    } catch (err) {
      UPD.installing = false;
      showUpdateBar(upd);
      dlg.info('Aktualizaci se nepodařilo stáhnout: ' + err);
    }
  };
}
function scheduleUpdateChecks() {
  setTimeout(() => checkUpdates(false), 4000);
  setInterval(() => checkUpdates(false), UPDATE_EVERY);
  const due = () => { if (Date.now() - UPD.last > UPDATE_EVERY) checkUpdates(false); };
  window.addEventListener('focus', due);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) due(); });
}

// ---------------------------------------------------------------- přesouvání tažením v postranním panelu
/** Poznámku nebo složku jde chytit a pustit:
 *  – na střed složky → přesune se do ní,
 *  – na horní / dolní okraj řádku → dá se před / za něj (vlastní pořadí, případně i do jiné složky),
 *  – na prázdné místo dole → na konec hlavní složky. */
function wireTreeDrag() {
  const list = $('#sb-list');
  let drag = null, target = null, openTimer = null;
  const inside = (folder) => drag.isDir && (folder === drag.rel || folder.startsWith(drag.rel + '/'));
  // kam by položka při puštění nad tímto místem šla (null = nejde)
  const spotAt = (e) => {
    if (!drag) return null;
    const r = e.target.closest?.('.row[data-rel]');
    if (!r) {
      if (!e.target.closest?.('#sb-list')) return null;
      return dirname(drag.rel) === '' && !S.order[''] ? null : { kind: 'root', folder: '', key: 'root' };
    }
    if (!r.dataset.tree) return null; // oblíbené a nedávné jsou jen odkazy
    const rel = r.dataset.rel, isDir = !!r.dataset.dir;
    if (rel === drag.rel) return null;
    const box = r.getBoundingClientRect(), y = (e.clientY - box.top) / box.height;
    // střed složky (a u otevřené složky i spodek – pod ní už je její obsah) = dovnitř
    if (isDir && (y > 0.28 && y < 0.72 || (y >= 0.72 && S.expanded.has(rel)))) {
      if (dirname(drag.rel) === rel || inside(rel)) return null;
      return { kind: 'into', folder: rel, row: r, key: 'into:' + rel };
    }
    const folder = dirname(rel), after = y >= 0.5;
    if (inside(folder)) return null;
    return { kind: after ? 'after' : 'before', folder, anchor: basename(rel), after, row: r, key: (after ? 'a:' : 'b:') + rel };
  };
  const mark = (spot) => {
    const key = spot?.key ?? null;
    if (key === target) return;
    target = key;
    list.querySelectorAll('.drop-into, .drop-before, .drop-after').forEach((x) => x.classList.remove('drop-into', 'drop-before', 'drop-after'));
    list.classList.toggle('drop-root', spot?.kind === 'root');
    if (spot?.row) spot.row.classList.add('drop-' + spot.kind);
  };
  const end = () => {
    clearTimeout(openTimer); openTimer = null;
    list.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging'));
    mark(null); drag = null;
  };
  list.addEventListener('dragstart', (e) => {
    const r = e.target.closest?.('.row[data-rel]');
    if (!r || S.search.trim()) { e.preventDefault(); return; }
    drag = { rel: r.dataset.rel, isDir: !!r.dataset.dir };
    r.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      // puštěním poznámky do editoru vznikne odkaz na ni
      e.dataTransfer.setData('text/plain', drag.isDir ? basename(drag.rel) : `[[${titleOf(drag.rel)}]]`);
    }
  });
  list.addEventListener('dragover', (e) => {
    if (!drag) return;
    const spot = spotAt(e);
    if (!spot) { clearTimeout(openTimer); openTimer = null; mark(null); if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; return; }
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    if (spot.key !== target) {
      clearTimeout(openTimer); openTimer = null;
      // podržení nad středem zavřené složky ji otevře
      if (spot.kind === 'into' && !S.expanded.has(spot.folder)) {
        const rel = spot.folder;
        openTimer = setTimeout(() => {
          S.expanded.add(rel); LS.set('expanded', [...S.expanded]);
          renderSidebar(); target = null;
          if (drag) list.querySelector(`.row[data-tree][data-rel="${CSS.escape(drag.rel)}"]`)?.classList.add('dragging');
        }, 650);
      }
    }
    mark(spot);
  });
  list.addEventListener('dragleave', (e) => { if (!list.contains(e.relatedTarget)) { clearTimeout(openTimer); mark(null); } });
  list.addEventListener('drop', (e) => {
    if (!drag) return;
    e.preventDefault();
    const spot = spotAt(e), d = drag;
    end();
    if (!spot) return;
    if (spot.kind === 'into') moveInto(d.rel, spot.folder, d.isDir);
    else if (spot.kind === 'root') dropAt(d.rel, d.isDir, '', null, true);
    else dropAt(d.rel, d.isDir, spot.folder, spot.anchor, spot.after);
  });
  list.addEventListener('dragend', end);
}

// ---------------------------------------------------------------- hledání
/** Hledání v otevřené poznámce (find.js). */
function findInNote() { if (S.current) window.ZFind.open(); else findEverywhere(); }
/** Hledání ve všech poznámkách = pole v levém panelu. */
function findEverywhere() {
  document.body.classList.remove('no-sidebar');
  if (S.focus) toggleFocus();
  $('#search').focus(); $('#search').select();
}

// ---------------------------------------------------------------- události rozhraní
function wire() {
  $('#sb-list').addEventListener('click', (e) => {
    const r = e.target.closest('[data-rel]'); if (!r) return;
    if (r.dataset.dir) {
      const rel = r.dataset.rel;
      S.expanded.has(rel) ? S.expanded.delete(rel) : S.expanded.add(rel);
      LS.set('expanded', [...S.expanded]);
      renderSidebar();
    } else open(r.dataset.rel);
  });
  $('#sb-list').addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const r = e.target.closest('[data-rel]');
    if (r) treeMenu(e, r.dataset.rel, !!r.dataset.dir);
    else contextMenu(e.clientX, e.clientY, [{ label: 'Nová poznámka', run: () => newNote('') }, { label: 'Nová složka…', run: () => newFolder('') },
      ...(S.order[''] ? [{ label: 'Seřadit podle abecedy', run: () => resetOrder('') }] : [])]);
  });
  wireTreeDrag();
  const search = $('#search');
  search.title = `Hledat ve všech poznámkách (${KEY}L)`;
  $('#btn-find').title = `Najít v poznámce (${KEY}F)`;
  search.addEventListener('input', () => { S.search = search.value; renderSidebar(); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { search.value = ''; S.search = ''; renderSidebar(); search.blur(); } });
  $('#insp-body').addEventListener('click', (e) => {
    const h = e.target.closest('[data-h]');
    if (h) return S.mode === 'edit' ? window.ZE.scrollToHeading(h.dataset.h) : window.scrollToHeading(h.dataset.h);
    const b = e.target.closest('[data-rel]'); if (b) open(b.dataset.rel);
  });
  const act = {
    back: goBack, fwd: goForward, star: () => toggleFavorite(), known: () => toggleKnown(), quiz: startQuiz, quick: quickOpen, settings: openSettings,
    inspector: () => { S.inspector = !S.inspector; LS.set('inspector', S.inspector); renderChrome(); },
    sidebar: () => document.body.classList.toggle('no-sidebar'),
    newnote: () => newNote(), newfolder: () => newFolder(), daily: openDaily, find: findInNote,
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) { act[b.dataset.act](); return; }
    const mb = e.target.closest('#mode-seg button'); if (mb) setMode(mb.dataset.mode);
  });
  const ti = $('#title-input');
  const commitTitle = () => { if (S.current && ti.value.trim() && ti.value.trim() !== titleOf(S.current)) rename(S.current, ti.value.trim(), false); };
  ti.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commitTitle(); window.ZE.focus(); } });
  ti.addEventListener('blur', commitTitle);

  document.addEventListener('keydown', (e) => {
    if (document.querySelector('#draw, #quiz, .modal-wrap')) return;
    if (e.key === 'F3' && S.current) { e.preventDefault(); e.stopPropagation(); e.shiftKey ? window.ZFind.prev() : window.ZFind.next(); return; }
    if (!MOD(e)) return;
    const k = e.key.toLowerCase();
    const run = (f) => { e.preventDefault(); e.stopPropagation(); f(); };
    const ed = (c) => run(() => window.ZE.cmd(c));
    if (e.altKey) {
      if (e.code === 'KeyS') return run(() => toggleFavorite());
      if (e.code === 'KeyU') return run(() => toggleKnown());
      if (e.code === 'KeyR') return run(randomNote);
      if (e.code === 'KeyI') return run(act.inspector);
      if (S.mode === 'edit' && /^Digit[0-3]$/.test(e.code)) return ed(['h0', 'h1', 'h2', 'h3'][+e.code.slice(5)]);
      return;
    }
    if (e.shiftKey) {
      if (k === 'n') return run(() => newFolder());
      if (k === 'd') return run(newDrawing);
      if (k === 'f') return run(toggleFocus);
      if (k === 'g' && S.current) return run(window.ZFind.prev);
      if (S.mode === 'edit' && k === 'x') return ed('strike');
      if (S.mode === 'edit' && k === 'h') return ed('highlight');
      if (S.mode === 'edit' && k === 'l') return ed('list');
      if (S.mode === 'edit' && k === 't') return ed('task');
      return;
    }
    if (k === 'n') return run(() => newNote());
    if (k === 'd') return run(openDaily);
    if (k === 'o') return run(quickOpen);
    if (k === 'p') return run(printNote);
    if (k === 'e') return run(toggleMode);
    if (k === 'y') return run(startQuiz);
    if (k === ',') return run(openSettings);
    if (e.key === '[') return run(goBack);
    if (e.key === ']') return run(goForward);
    if (k === 'f') return run(findInNote);
    if (k === 'g' && S.current) return run(window.ZFind.next);
    if (k === 'l') return run(findEverywhere);
    if (S.mode === 'edit' && k === 'b') return ed('bold');
    if (S.mode === 'edit' && k === 'i') return ed('italic');
    if (S.mode === 'edit' && k === 'k') return ed('link');
  }, true);

  let focusTimer = null;
  window.addEventListener('focus', () => {
    clearTimeout(focusTimer);
    focusTimer = setTimeout(async () => {
      if (S.dirty || !LIB) return;
      await flushEditor(); await saveNow();
      await LIB.scan(invoke);
      renderSidebar();
      if (S.current && LIB.texts[S.current] != null && LIB.texts[S.current] !== S.text) { S.text = LIB.texts[S.current]; reshow(); }
    }, 400);
  });
  window.addEventListener('blur', () => { flushEditor().then(saveNow); });
  T.window.getCurrentWindow().onCloseRequested(async () => { notePos(); savePos(); await flushEditor(); await saveNow(); }).catch(() => {});
  addEventListener('pagehide', () => { notePos(); savePos(); });
}

// ---------------------------------------------------------------- start
async function init() {
  S.ready = true;
  invoke('log_line', { msg: 'start rozhraní' }).catch(() => {});
  wire();
  applyAll();
  const tc = await invoke('test_config').catch(() => ({}));
  if (tc.ZAPISNIK_SELFTEST) { S.favorites = []; S.recent = []; S.known = []; }
  const root = tc.ZAPISNIK_ROOT || LS.get('root', null) || (await invoke('default_root'));
  await setRoot(root);
  await LIB.scan(invoke);
  if (!LIB.notes.length) {
    await invoke('write_text', { path: LIB.abs('Vítej v Zápisníku.md'), text: WELCOME });
    await LIB.scan(invoke);
  }
  const last = LS.get('lastNote', null);
  const start = [last, 'Vítej v Zápisníku.md'].find((r) => r && LIB.texts[r] != null) || LIB.notes[0];
  renderChrome();
  if (start) await open(start, null, false); else await reshow();
  if (tc.ZAPISNIK_SELFTEST) { window.ZSelfTest?.(); return; }
  scheduleUpdateChecks();
}
const WELCOME = `# Vítej v Zápisníku

Zápisník je jednoduchý sešit na poznámky. Každá poznámka je obyčejný soubor \`.md\` ve složce **Dokumenty › Poznámky**, takže o nic nepřijdeš.

> [!tip] Jak na to
> - **${KEY}N** nová poznámka, **${KEY}E** přepíná *Číst* a *Psát*, **${KEY}O** rychle otevřít
> - Odkaz na jinou poznámku napiš jako \`[[\` a vyber ze seznamu, **/** otevře nabídku
> - Obrázek stačí přetáhnout do textu nebo vložit ze schránky
> - Tlačítko **Kreslit** v liště otevře kreslení
`;

// pro testy
window.ZApp = { S, get LIB() { return LIB; }, open, setMode, newNote, rename, moveInto, renderSidebar, remove, saveDrawing, setPercent, toggleFavorite, toggleKnown, quickOpen, openSettings, rescan, saveNow, flushEditor };
})();
