// Automatický test (běží jen s ZAPISNIK_SELFTEST=1 nad testovací složkou ZAPISNIK_ROOT).
window.ZSelfTest = async () => {
  const T = window.__TAURI__, A = window.ZApp;
  const out = [];
  const log = (ok, name) => out.push((ok ? 'OK   ' : 'FAIL ') + name);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // napodobí přetažení řádku v levém panelu; at = kde na cílovém řádku pustit (0 horní okraj … 1 spodní)
  const dragRow = (src, dst, at) => {
    const dt = new DataTransfer(), b = dst.getBoundingClientRect();
    const fire = (el, type) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: b.left + 20, clientY: b.top + b.height * at }));
    fire(src, 'dragstart'); fire(dst, 'dragenter'); fire(dst, 'dragover'); fire(dst, 'drop'); fire(src, 'dragend');
  };
  const read = (rel) => T.core.invoke('read_text', { path: A.LIB.abs(rel) }).catch(() => '');
  try {
    log(A.LIB.notes.length > 100, `index načten (${A.LIB.notes.length} poznámek)`);
    log(document.querySelectorAll('#sb-list .row').length > 5, 'postranní panel se strom');
    // poznámka s nejvíc rámečky a diagramem
    const rich = A.LIB.notes.filter((r) => /```mermaid/.test(A.LIB.texts[r])).sort((a, b) => (A.LIB.texts[b].match(/\[!/g) || []).length - (A.LIB.texts[a].match(/\[!/g) || []).length)[0] || A.LIB.notes[0];
    await A.open(rich);
    await wait(1200);
    log(document.querySelectorAll('#doc .callout').length > 0 && document.querySelectorAll('#doc .mermaid svg').length > 0, 'čtení: rámečky a diagramy');
    log(document.querySelectorAll('#insp-body .toc').length > 0, 'pravý panel: obsah');
    { const c = document.getElementById('content'), sb = document.getElementById('sb-list');
      const before = c.scrollTop; c.scrollTop = 400;
      log(c.clientHeight <= innerHeight && c.scrollHeight > c.clientHeight && c.scrollTop > before, `posouvání poznámky (výška ${c.clientHeight}/${innerHeight}, obsah ${c.scrollHeight})`);
      c.scrollTop = 0;
      log(sb.clientHeight <= innerHeight, `posouvání levého panelu (výška ${sb.clientHeight}/${innerHeight})`); }
    const img = await new Promise((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth); i.onerror = () => res(0); const imgRel = A.LIB.all.find((r) => /\.(jpe?g|png)$/i.test(r)) || ''; i.src = window.LOCAL_BASE + imgRel.split('/').map(encodeURIComponent).join('/'); });
    log(img > 0, `obrázky přes zapisnik:// (${img}px)`);
    { // obsah v pravém panelu sleduje, kterou sekci právě čteš, a sám se posouvá
      // (skryté testovací okno neposílá události posouvání samo, proto je vyvoláme)
      const scrolled = (el) => el.dispatchEvent(new Event('scroll'));
      const heads = (r) => (A.LIB.texts[r].match(/^#{1,6}\s/gm) || []).length;
      const long = [...A.LIB.notes].sort((a, b) => heads(b) - heads(a))[0];
      await A.setMode('read'); await A.open(long); await wait(1000);
      const c = document.getElementById('content'), ins = document.getElementById('inspector');
      const items = [...document.querySelectorAll('#insp-body .toc')];
      const k = Math.floor(items.length * 0.8), want = items[k]?.dataset.h || '';
      window.scrollToHeading(want); scrolled(c); await wait(900);
      const act = document.querySelector('#insp-body .toc.active');
      log(act === items[k], `čtení: aktivní sekce v obsahu (${items.indexOf(act)} = ${k} z ${items.length})`);
      const ar = act?.getBoundingClientRect(), ir = ins.getBoundingClientRect();
      log(!!ar && ar.top >= ir.top && ar.bottom <= ir.bottom, `obsah se posunul k aktivní sekci (panel ${ins.scrollTop}px)`);
      { // zapamatované místo: odejít na jinou poznámku a vrátit se
        const other = A.LIB.notes.find((r) => r !== long);
        c.scrollTop += 37; scrolled(c); await wait(600);
        const before = c.scrollTop;
        await A.open(other); await wait(500); await A.open(long); await wait(1300);
        log(Math.abs(c.scrollTop - before) < 3, `pamatuje si místo čtení (${Math.round(c.scrollTop)} ≈ ${Math.round(before)})`);
      }
      c.scrollTop = 0; scrolled(c); await wait(600);
      const first = document.querySelector('#insp-body .toc.active');
      log(!first || items.indexOf(first) <= 1, 'nahoře je aktivní začátek');
      await A.setMode('edit'); await wait(1000);
      const k2 = Math.floor(items.length * 0.5), want2 = document.querySelectorAll('#insp-body .toc')[k2]?.dataset.h || '';
      window.ZE.scrollToHeading(want2); scrolled(document.querySelector('.cm-scroller')); await wait(600);
      const act2 = document.querySelector('#insp-body .toc.active');
      log(act2?.dataset.h === want2, `psaní: aktivní sekce v obsahu (${act2?.dataset.h} = ${want2})`);
      await A.setMode('read'); await wait(500);
    }
    const rel = await A.newNote('', 'Test A','# Test A\n\n- [ ] úkol\n\n[[Test B]]\n\n> [!question]- Kolik je 2+2?\n> 4\n');
    await A.newNote('', 'Test B', '# Test B\n');
    await A.open('Test A.md');
    await wait(800);
    log(A.S.mode === 'edit' && document.querySelectorAll('.cm-link-widget').length >= 1, 'editor: nová poznámka a živý náhled');
    window.ZE.insertText('\nNapsáno v testu'); window.ZE.flush();
    await wait(1200); await A.saveNow();
    log((await read('Test A.md')).includes('Napsáno v testu'), 'uložení do souboru');
    await A.rename('Test B.md', 'Test C', false);
    await wait(300);
    log((await read('Test A.md')).includes('[[Test C]]'), 'přejmenování opraví odkazy');
    log(A.LIB.backlinks('Test C.md').includes('Test A.md'), 'zpětné odkazy');
    { // přesun tažením v levém panelu: poznámku chytit a pustit na složku
      await T.core.invoke('make_dir', { path: A.LIB.abs('Přesun testu') });
      await A.rescan(); A.renderSidebar(); await wait(100);
      const src = document.querySelector('#sb-list .row[data-rel="Test C.md"]');
      const dst = document.querySelector('#sb-list .row[data-dir][data-rel="Přesun testu"]');
      if (src && dst) dragRow(src, dst, 0.5);
      await wait(800);
      log(!!src && !!dst && A.LIB.notes.includes('Přesun testu/Test C.md') && !A.LIB.notes.includes('Test C.md'), 'přesun poznámky tažením do složky');
      log(A.LIB.backlinks('Přesun testu/Test C.md').includes('Test A.md'), 'odkaz na přesunutou poznámku funguje');
      await A.moveInto('Přesun testu/Test C.md', '', false);
      log(A.LIB.notes.includes('Test C.md'), 'přesun zpět do kořene');
      await T.core.invoke('trash_path', { path: A.LIB.abs('Přesun testu') }); await A.rescan();
    }
    { // vlastní pořadí: složku chytit a pustit na horní okraj jiné → bude nad ní
      const saved = JSON.stringify(A.S.order);
      for (const n of ['Řazení A', 'Řazení B']) await T.core.invoke('make_dir', { path: A.LIB.abs('Řadicí test/' + n) });
      A.S.expanded.add('Řadicí test'); await A.rescan(); A.renderSidebar(); await wait(100);
      const rowOf = (rel) => document.querySelector(`#sb-list .row[data-tree][data-rel="${CSS.escape(rel)}"]`);
      const names = () => [...document.querySelectorAll('#sb-list .row[data-tree]')].map((r) => r.dataset.rel).filter((r) => r.startsWith('Řadicí test/'));
      const before = names().join(',');
      if (rowOf('Řadicí test/Řazení B') && rowOf('Řadicí test/Řazení A')) dragRow(rowOf('Řadicí test/Řazení B'), rowOf('Řadicí test/Řazení A'), 0.1);
      await wait(300);
      log(before === 'Řadicí test/Řazení A,Řadicí test/Řazení B' && names().join(',') === 'Řadicí test/Řazení B,Řadicí test/Řazení A', `řazení složek tažením (${names().map((x) => x.split('/').pop()).join(', ')})`);
      await A.rename('Řadicí test/Řazení B', 'Řazení C', true); await wait(200);
      log(names().join(',') === 'Řadicí test/Řazení C,Řadicí test/Řazení A', 'pořadí vydrží přejmenování');
      await T.core.invoke('trash_path', { path: A.LIB.abs('Řadicí test') });
      A.S.order = JSON.parse(saved); localStorage.setItem('z.order', saved); A.S.expanded.delete('Řadicí test');
      await A.rescan();
    }
    await A.saveDrawing('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="10" height="10"><metadata>{"v":1,"strokes":[],"bg":"none"}</metadata></svg>', null, true, null);
    await wait(500); window.ZE.flush(); await wait(500); await A.saveNow();
    log((await read('Test A.md')).includes('![[Kresba'), 'kresba vložena');
    await A.setMode('read'); await wait(800);
    window.startQuiz(); await wait(200);
    document.querySelector('#quiz [data-a=show]')?.click(); document.querySelector('#quiz [data-a=good]')?.click();
    log(/100 %/.test(document.querySelector('#quiz .quiz-score')?.textContent || ''), 'zkoušení');
    document.querySelector('#quiz [data-a=close]')?.click();
    { // „Umím“: tlačítko nahoře → zelená fajfka u názvu v levém panelu
      await A.open('Test A.md'); await wait(200);
      document.querySelector('#btn-known')?.click(); await wait(100);
      const mark = () => document.querySelector('#sb-list .row[data-rel="Test A.md"] .known-mark');
      log(document.querySelector('#btn-known.known-on') != null && mark() != null, 'umím: fajfka v levém panelu');
      document.querySelector('#btn-known')?.click(); await wait(100);
      log(mark() == null && A.S.known.length === 0, 'umím: zrušení');
    }
    { // hledání v poznámce (⌘F): počet výskytů, posun, přepínače, sbalená odpověď, psaní a nahrazení
      const md = ['# Hledání', '', 'Počet slov. POČET a pocet, po**čet** i početní.', '', ...Array(60).fill('Výplň odstavce.\n'), '| a | b |', '| --- | --- |', '| počet | x |', '', '> [!question]- Otázka?', '> tajný počet', ''].join('\n');
      await A.newNote('', 'Test hledání', md); await A.setMode('read'); await wait(600);
      const press = (key, o = {}) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...o }));
      const win = /Windows/i.test(navigator.userAgent), mod = win ? { ctrlKey: true } : { metaKey: true };
      const F = window.ZFind, inp = document.getElementById('find-input'), cnt = () => document.getElementById('find-count').textContent;
      const type = (v) => { inp.value = v; inp.dispatchEvent(new Event('input')); };
      press('f', mod);
      log(F.isOpen && document.activeElement === inp, 'hledání: zkratka otevře lištu');
      type('pocet');
      log(F.total === 7 && cnt() === '1 z 7', `hledání: počet výskytů při čtení (${cnt()})`);
      log(!window.CSS?.highlights || (CSS.highlights.get('find')?.size === 6 && CSS.highlights.get('find-current')?.size === 1), 'hledání: zvýraznění ve stránce');
      const opt = (o) => document.querySelector(`#find-bar [data-opt="${o}"]`).click();
      opt('accent'); const acc = F.total; opt('case'); const cas = F.total; opt('word'); const wrd = F.total; type('počet'); const exact = F.total;
      opt('accent'); opt('case'); const word = F.total; opt('word');
      log(acc === 1 && cas === 1 && wrd === 1 && exact === 3 && word === 6, `hledání: přepínače (${[acc, cas, wrd, exact, word]})`);
      type('tajny'); await wait(100);
      const c = document.getElementById('content');
      log(F.total === 1 && document.querySelector('#doc details')?.open && c.scrollTop > 100, `hledání: otevře sbalenou odpověď a posune se k ní (${Math.round(c.scrollTop)}px)`);
      type('pocet'); press('Enter', { shiftKey: true }); const back = F.index; press('Enter'); press('Enter');
      log(F.total === 7 && [back, F.index].every((i) => i >= 0), `hledání: Enter a Shift+Enter (${back} → ${F.index})`);
      type('nicnenajde'); log(cnt() === 'Nenalezeno' && F.total === 0, 'hledání: nenalezeno');
      type('pocet'); await A.setMode('edit'); await wait(700);
      log(F.total === 6 && document.querySelectorAll('.cm-find').length > 0, `hledání: v režimu psaní (${cnt()})`);
      press('f', mod); await wait(100);
      log(document.activeElement === inp && document.querySelectorAll('.cm-find-current').length === 1 && /^\d z 6$/.test(cnt()), `hledání: aktuální výskyt v editoru (${cnt()})`);
      type('vypln'); document.getElementById('find-replace').value = 'Text'; document.querySelector('#find-bar [data-find="all"]').click(); await wait(300);
      const txt = window.ZE.findText();
      log(!/Výplň/.test(txt) && (txt.match(/Text odstavce/g) || []).length === 60 && cnt() === 'Nahrazeno 60×', `hledání: nahradit vše (${cnt()})`);
      window.ZE.cmd('undo'); log(/Výplň/.test(window.ZE.findText()), 'hledání: nahrazení jde vrátit');
      inp.focus(); press('Escape');
      log(!F.isOpen && !document.querySelector('.cm-find') && document.activeElement.closest('#editor') != null, 'hledání: Esc zavře lištu');
      await A.setMode('read'); await T.core.invoke('trash_path', { path: A.LIB.abs('Test hledání.md') }); await A.rescan();
    }
    A.toggleFavorite('Test A.md');
    log(document.querySelector('#sb-list .ric.fav') != null, 'oblíbené');
    { // prohlížení fotky: sevření dvěma prsty nad obrázkem v poznámce ho otevře a přiblíží
      const withImg = A.LIB.notes.find((r) => /!\[\[[^\]]+\.(jpe?g|png)/i.test(A.LIB.texts[r]));
      await A.setMode('read'); await A.open(withImg); await wait(1000);
      const im = document.querySelector('#doc img'), r = im?.getBoundingClientRect();
      const ev = new WheelEvent('wheel', { deltaY: -40, ctrlKey: true, clientX: r.left + 20, clientY: r.top + 20, bubbles: true, cancelable: true });
      im?.dispatchEvent(ev);
      log(window.ZViewer.isOpen && window.ZViewer.scale > 1.3 && ev.defaultPrevented, `přiblížení fotky (${window.ZViewer.scale.toFixed(2)}×)`);
      window.ZViewer.close();
    }
    { // export celého sešitu do ZIPu a import zpět do nové složky
      const zip = A.LIB.root.replace(/[\\/]$/, '') + '.selftest.zip';
      const n = await T.core.invoke('export_zip', { dir: A.LIB.root, dest: zip });
      log(n >= A.LIB.notes.length, `export do ZIPu (${n} souborů)`);
      const dest = A.LIB.abs('Import testu');
      const m = await T.core.invoke('import_zip', { zip, dest });
      await A.rescan();
      log(m === n && A.LIB.notes.includes('Import testu/Test A.md'), `import ZIPu (${m} souborů)`);
      await T.core.invoke('trash_path', { path: dest }); await T.core.invoke('trash_path', { path: zip });
      await A.rescan();
    }
  } catch (e) { out.push('FAIL výjimka: ' + e); }
  for (const l of out) await T.core.invoke('log_line', { msg: l });
  await T.process.exit(0);
};
