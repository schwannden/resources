// Static pages own navigation and translation. Enhance the current chapter only.
function enhanceReader() {
  const $ = (s, node = document) => node.querySelector(s),
    all = (s, node = document) => Array.from(node.querySelectorAll(s));
  const id = (s) => document.getElementById(s);
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () => (reduced.matches ? 'instant' : 'smooth');
  const on = (element, type, fn, options) => element.addEventListener(type, fn, options);
  const pressed = (b, state) => b.setAttribute('aria-pressed', String(state));
  const label = (b, txt) => {
    b.setAttribute('aria-label', txt);
    b.title = txt;
  };
  const cap = (v, min, max) => Math.max(min, Math.min(max, v));
  const bar = () => id('head').offsetHeight;
  const jump = (el, space = 20, effect = motion()) => {
    const howFar = el.getBoundingClientRect().top - bar() - space;
    window.scrollTo({
      top: scrollY + howFar,
      behavior: Math.abs(howFar) > innerHeight * 1.8 ? 'instant' : effect,
    });
  };
  const { BOOK, TW, base, path, anchors } = JSON.parse(id('reading-data').textContent);
  const chinese = root.lang === 'zh-TW';
  function tr(k) {
    return chinese ? TW.ui[k] || k : k;
  }
  function workTitle(k) {
    return (chinese ? TW.names : BOOK.names)[k];
  }
  function editionTitle(k) {
    return chinese ? TW.gallery[k] : BOOK.gal[k][0];
  }
  const reader = id('top');
  const theme =
    document.querySelector('meta[name="theme-color"]') ||
    document.head.appendChild(document.createElement('meta'));
  theme.name = 'theme-color';
  function beforeSwitch() {
    if (scrollY < 36) return null;
    const header = bar(),
      h = innerHeight,
      ref = header + (h - header) * 0.32;
    const playing = $('main .heard');
    const visible = playing?.getBoundingClientRect();
    let node = null;
    if (
      following &&
      visible &&
      visible.bottom > header &&
      visible.top < (player.hidden ? h : player.getBoundingClientRect().top)
    ) {
      return { node: playing, reference: visible.top, fraction: 0, verse: true };
    }
    if (!node) {
      let distance = Infinity;
      for (const el of all(
        'main [data-i18n],main .vline,main .tools,main .primary summary,main .archive summary,main .skyline,main .trio,main .imprint,main .beats,main .beat-line,main .tracelink,main .featuretop,main .segments,main .eyebrow,main .lastlinks',
      )) {
        const r = el.getBoundingClientRect();
        if (!r.height || r.bottom < header || r.top > h) continue;
        const d = Math.max(0, ref - r.bottom, r.top - ref);
        if (d < distance) {
          distance = d;
          node = el;
        }
        if (!d) break;
      }
    }
    if (!node) return null;
    const r = node.getBoundingClientRect(),
      fraction = cap((ref - r.top) / Math.max(1, r.height), 0, 1);
    return { node, reference: r.top + fraction * r.height, fraction };
  }
  function restoreReadingPosition(a) {
    if (!a) return;
    const r = a.node.getBoundingClientRect();
    if (!r.height) return;
    let target = a.reference;
    if (a.verse) {
      const top = bar() + 12,
        bottom = (player.hidden ? innerHeight : player.getBoundingClientRect().top) - 16;
      target = cap(target, top, Math.max(top, bottom - r.height));
    }
    const delta = r.top + r.height * a.fraction - target;
    if (Math.abs(delta) > 0.75) window.scrollBy({ top: delta, behavior: 'instant' });
  }
  let messageTimer;
  function announce(text) {
    clearTimeout(messageTimer);
    id('status').textContent = tr(text);
    id('status').hidden = false;
    messageTimer = setTimeout(() => {
      id('status').hidden = true;
    }, 4000);
  }
  function closeMenu(focus) {
    const b = $('[data-menu][aria-expanded="true"]');
    if (!b) return;
    id(b.dataset.menu).hidden = true;
    b.setAttribute('aria-expanded', 'false');
    if (focus) b.focus({ preventScroll: true });
  }
  all('[data-menu]').forEach((b) =>
    on(b, 'click', () => {
      const p = id(b.dataset.menu),
        closed = p.hidden;
      closeMenu(false);
      p.hidden = !closed;
      b.setAttribute('aria-expanded', closed ? 'true' : 'false');
    }),
  );
  on(document, 'keydown', (e) => {
    if (e.key === 'Escape' && !$('dialog[open]')) closeMenu(true);
  });
  on(document, 'click', (e) => {
    if (!e.target.closest('.drop') || e.target.closest('.dropdown a')) closeMenu(false);
  });
  on(document, 'focusin', (e) => {
    const op = $('[data-menu][aria-expanded="true"]');
    if (op && !op.closest('.drop').contains(e.target)) closeMenu(false);
  });
  on(window, 'resize', () => {
    if (innerWidth <= 960 && $('.workmenu:not([hidden])')) closeMenu(false);
  });
  // Update the type around the current passage, keeping its first visible line in reach.
  let size = cap(Number(root.dataset.size || 2), 0, 4);
  const prefs = ['air', 'numbers', 'hints'];
  id('air').checked = root.classList.contains('air');
  id('numbers').checked = !root.classList.contains('hide-nums');
  id('hints').checked = !root.classList.contains('hide-hints');
  function setPreferences(persist = true) {
    const pos =
      $('dialog[open]') || scrollY < 200
        ? null
        : document
            .elementsFromPoint(innerWidth * 0.4, bar() + 90)
            .find((e) =>
              e.matches('p,h2,h3,.vline,.stanza,blockquote,.chapter-intro,.feature,summary'),
            );
    const y = pos?.getBoundingClientRect().top;
    root.dataset.size = size;
    const night = root.dataset.theme === 'night';
    root.classList.toggle('air', id('air').checked);
    root.classList.toggle('hide-nums', !id('numbers').checked);
    root.classList.toggle('hide-hints', !id('hints').checked);
    pressed(id('theme'), night);
    id('dark-mode').checked = night;
    id('theme').title = tr(night ? 'Switch to light mode' : 'Switch to dark mode');
    theme.content = night ? '#15241f' : '#faf6eb';
    $('[data-size-change="-1"]').disabled = size === 0;
    $('[data-size-change="1"]').disabled = size === 4;
    id('sizelabel').textContent =
      tr('Text size') + ' · ' + ['84%', '92%', '100%', '112%', '125%'][size];
    if (persist) {
      try {
        localStorage.setItem(
          'hopkins.reader.1',
          JSON.stringify({
            theme: root.dataset.theme,
            size,
            air: id('air').checked,
            numbers: id('numbers').checked,
            hints: id('hints').checked,
          }),
        );
      } catch {
        /* Storage is optional. */
      }
      if (pos) window.scrollBy({ top: pos.getBoundingClientRect().top - y, behavior: 'instant' });
    }
  }
  function setDarkMode(enabled) {
    root.dataset.theme = enabled ? 'night' : 'paper';
    setPreferences();
  }
  on(id('theme'), 'click', () => setDarkMode(root.dataset.theme !== 'night'));
  on(id('dark-mode'), 'change', (e) => setDarkMode(e.target.checked));
  prefs.forEach((k) => on(id(k), 'change', () => setPreferences()));
  all('[data-size-change]').forEach((b) =>
    on(b, 'click', () => {
      size = cap(size + Number(b.dataset.sizeChange), 0, 4);
      setPreferences();
    }),
  );
  on(id('reset'), 'click', () => {
    size = 2;
    root.dataset.theme = 'night';
    id('air').checked = false;
    id('numbers').checked = id('hints').checked = true;
    setPreferences();
  });
  setPreferences(false);
  const progress = $('.progress>div'),
    sections = all('[data-part]'),
    navItems = all('[data-nav]');
  let updating = false,
    activeGroup = '';
  function locationOnPage() {
    const total = root.scrollHeight - innerHeight;
    progress.style.transform = 'scaleX(' + cap(total > 0 ? scrollY / total : 0, 0, 1) + ')';
    let now = '';
    for (const part of sections) {
      if (!part.getClientRects().length) continue;
      if (part.getBoundingClientRect().top > bar() + innerHeight * 0.21) break;
      now = part.dataset.part;
    }
    if (now !== activeGroup) {
      navItems.forEach((t) =>
        t.dataset.nav === now
          ? t.setAttribute('aria-current', 'location')
          : t.removeAttribute('aria-current'),
      );
      activeGroup = now;
    }
    updating = false;
  }
  function tick() {
    if (!updating) {
      requestAnimationFrame(locationOnPage);
      updating = true;
    }
  }
  on(window, 'scroll', tick, { passive: true });
  on(window, 'resize', tick);
  on(window, 'load', tick);
  tick();
  all('details').forEach((d) => on(d, 'toggle', tick));
  function openFromAddress() {
    const key = location.hash.slice(1);
    if (Object.hasOwn(anchors, key) && anchors[key] !== path && key !== reader.dataset.view) {
      const p = anchors[key];
      location.replace(base + (p ? p + '/' : '') + location.search + location.hash);
      return;
    }
    const target = id(key);
    if (!target) return;
    const details = target.closest('details');
    if (details && !details.open) details.open = true;
    if (target.closest('main') && key !== reader.dataset.view) {
      // Reflow above the citation can continue until the reader fonts are ready.
      // Stop adjusting as soon as the reader interacts or chooses another link.
      const pending = new AbortController();
      for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange'])
        on(window, event, () => pending.abort(), { once: true, signal: pending.signal });
      const align = () => {
        if (!pending.signal.aborted && location.hash.slice(1) === key) jump(target, 16, 'instant');
      };
      requestAnimationFrame(async () => {
        align();
        await document.fonts.ready;
        align();
        pending.abort();
      });
    }
  }
  on(window, 'hashchange', openFromAddress);
  openFromAddress();
  if (reader.dataset.view === 'poets') return;
  function show(dialog) {
    closeMenu(false);
    const other = $('dialog[open]');
    if (other && other !== dialog) other.close();
    if (!dialog.open) dialog.showModal();
    const scroller = $('.dscroll:not([hidden])', dialog);
    if (scroller) scroller.scrollTop = 0;
  }
  all('[data-close]').forEach((b) => on(b, 'click', () => b.closest('dialog').close()));
  all('dialog').forEach((d) => {
    on(d, 'click', (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        d.close();
    });
  });
  on(id('contents-toggle'), 'click', () => show(id('mobile-contents')));
  all('[data-timeline]').forEach((b) => on(b, 'click', () => show(id('timeline'))));
  on(document, 'click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    const d = a.closest('dialog');
    if (d) d.close();
    if (a.matches('.reading-route')) {
      const preface = id('full-preface');
      if (preface) preface.open = true;
    }
    if (a.hash === '#top') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: scrollY > innerHeight * 1.8 ? 'instant' : motion() });
      if (location.hash !== '#top') {
        try {
          history.pushState(null, '', '#top');
        } catch {
          /* Hash updates can be restricted. */
        }
      }
    }
    const destination = id(a.hash.slice(1));
    if (destination && Math.abs(destination.getBoundingClientRect().top) > innerHeight * 1.85) {
      root.style.scrollBehavior = 'auto';
      requestAnimationFrame(() => {
        root.style.scrollBehavior = '';
      });
    }
    if (!a.closest('.player')) manual();
  });
  all('[data-fold]').forEach((b) =>
    on(b, 'click', () => {
      const d = id(b.dataset.fold);
      d.open = false;
      $('summary', d).focus({ preventScroll: true });
      jump(d, 30, 'instant');
    }),
  );
  // Hosts may serve MP3s as unseekable 200 responses, so play from one cached blob URL per track.
  const recordings = new Map(),
    recordingUrls = new WeakMap();
  function sourceOf(el) {
    if (!recordingUrls.has(el)) {
      const raw = el.getAttribute('src') || '';
      recordingUrls.set(el, raw ? new URL(raw, location.href).href : '');
    }
    return recordingUrls.get(el);
  }
  all('#media audio').forEach(sourceOf);
  function loadRecording(url) {
    if (!url) return Promise.reject(new Error('Missing recording'));
    let entry = recordings.get(url);
    if (entry) return entry.promise;
    const controller = new AbortController();
    const item = { controller, blobUrl: '', promise: null };
    item.promise = fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Recording HTTP ' + response.status);
        const blob = await response.blob();
        if (!blob.size) throw new Error('Empty recording');
        if (controller.signal.aborted) throw new Error('Aborted');
        item.blobUrl = URL.createObjectURL(blob);
        return item.blobUrl;
      })
      .catch((error) => {
        if (item.blobUrl) URL.revokeObjectURL(item.blobUrl);
        item.blobUrl = '';
        if (recordings.get(url) === item) recordings.delete(url);
        throw error;
      });
    recordings.set(url, item);
    return item.promise;
  }
  function useRecording(el, blobUrl) {
    if (el.getAttribute('src') === blobUrl) return;
    el.src = blobUrl;
    el.load();
  }
  function releaseRecordings() {
    for (const item of recordings.values()) {
      item.controller.abort();
      if (item.blobUrl) URL.revokeObjectURL(item.blobUrl);
    }
    recordings.clear();
  }
  // One scrollable set of notes per work. The menu lets readers go directly to a term.
  const glossBox = id('glossary'),
    glossList = id('note-list'),
    glossMenu = id('note-jump');
  const notePassages = new Map();
  let sample = null;
  function noteChild(parent, tag, cls, content) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (content !== undefined) el.textContent = content;
    parent.append(el);
    return el;
  }
  function setExcerptButton(btn, active) {
    btn.classList.toggle('playing', active);
    pressed(btn, active);
    $('span', btn).textContent = tr(active ? 'Stop excerpt' : 'Listen in English');
    const en = BOOK.gloss[btn.dataset.key][Number(btn.dataset.i)][1];
    label(
      btn,
      tr(active ? 'Stop this English reading' : 'Hear this passage in English') + ' · ' + en,
    );
  }
  function stopExcerpt() {
    if (!sample) return;
    const prev = sample;
    sample = null;
    cancelAnimationFrame(prev.frame);
    prev.voice.pause();
    prev.voice.ontimeupdate = prev.voice.onended = null;
    prev.btn.closest('article').classList.remove('sounding');
    setExcerptButton(prev.btn, false);
  }
  function playExcerpt(btn) {
    const again = sample?.btn === btn;
    stopExcerpt();
    if (again) return;
    // An excerpt has its own playhead so it never rewinds the main reading.
    if (audio && playerActive()) pauseMain();
    if (clip && (clipWanted || !clip.paused)) stopExercise(false);
    const { key, i } = btn.dataset;
    const word = BOOK.gloss[key][i][1],
      [start, end] = BOOK.samples[word];
    const notice = id('excerpt-error');
    notice.hidden = true;
    const original = id('audio-' + key);
    const source = original ? sourceOf(original) : '';
    if (!notePassages.has(key)) {
      const voice = original.cloneNode(false);
      voice.removeAttribute('id');
      if (source) voice.setAttribute('src', source);
      notePassages.set(key, voice);
    }
    const voice = notePassages.get(key);
    const row = btn.closest('article');
    if (!row.matches('.selected') || noteOffset(row) > glossList.clientHeight * 0.2)
      chooseNote(Number(i), false);
    $('.line-quote', row).hidden = false;
    row.classList.add('sounding');
    setExcerptButton(btn, true);
    const run = { voice, btn, frame: 0 };
    sample = run;
    const check = () => {
      if (sample !== run) return false;
      if (!glossBox.open || voice.ended || voice.currentTime >= end) {
        stopExcerpt();
        return false;
      }
      return true;
    };
    const tick = () => {
      if (check()) run.frame = requestAnimationFrame(tick);
    };
    const failed = () => {
      if (sample !== run) return;
      stopExcerpt();
      notice.textContent = tr('This browser could not play the recording.');
      notice.hidden = false;
    };
    loadRecording(source)
      .then((blobUrl) => {
        if (sample !== run) return null;
        if (!glossBox.open) {
          stopExcerpt();
          return null;
        }
        useRecording(voice, blobUrl);
        voice.currentTime = start;
        voice.playbackRate = Number(id('speed').value) || 1;
        voice.ontimeupdate = check;
        voice.onended = check;
        return voice.play();
      })
      .then(
        () => {
          if (sample === run) tick();
        },
        () => failed(),
      );
  }
  // Remember the note the reader can actually see. A width or font change
  // can otherwise shift a long list by several entire entries.
  let notePlace = null;
  function noteOffset(row) {
    return row.getBoundingClientRect().top - glossList.getBoundingClientRect().top;
  }
  function rememberNote() {
    if (!glossBox.open) return;
    const row = Array.from(glossList.children).find((e) => noteOffset(e) + e.offsetHeight > 29);
    if (!row) return;
    const offset = noteOffset(row);
    notePlace = { row, offset, oldHeight: row.offsetHeight, top: offset + glossList.scrollTop };
  }
  function leaveRoom(row) {
    const last = glossList.lastElementChild;
    const depth = last.getBoundingClientRect().bottom - row.getBoundingClientRect().top;
    const extra = Math.max(0, Math.ceil(glossList.clientHeight - depth - 35));
    glossList.style.setProperty('--note-tail', extra + 'px');
  }
  function keepNoteInPlace() {
    if (!glossBox.open || !notePlace || !notePlace.row.isConnected) return;
    const { row, offset, oldHeight } = notePlace;
    const dest = offset < 0 ? (offset * row.offsetHeight) / Math.max(oldHeight, 1) : offset;
    leaveRoom(row);
    const delta = noteOffset(row) - dest;
    if (Math.abs(delta) > 1) glossList.scrollTop += delta;
    rememberNote();
  }
  const wordResize =
    typeof ResizeObserver === 'function' ? new ResizeObserver(keepNoteInPlace) : null;
  on(
    glossList,
    'scroll',
    () => {
      if (!glossBox.open) return;
      // A reflow may clamp scrollTop before the resize notification arrives.
      // Keep the old anchor while the articles themselves are changing height.
      if (wordResize && notePlace) {
        const { row, oldHeight, top } = notePlace;
        if (
          row.offsetHeight !== oldHeight ||
          Math.abs(noteOffset(row) + glossList.scrollTop - top) > 1
        )
          return;
      }
      rememberNote();
    },
    { passive: true },
  );
  if (!wordResize) on(window, 'resize', keepNoteInPlace);
  function chooseNote(idx, moveFocus = true) {
    stopExcerpt();
    const here = glossList.children[idx];
    if (!here) return;
    $('.selected', glossList)?.classList.remove('selected');
    here.classList.add('selected');
    leaveRoom(here);
    if (moveFocus) here.focus({ preventScroll: true });
    glossList.scrollTop += noteOffset(here) - 10;
    glossMenu.value = '';
    rememberNote();
  }

  function notes(key, idx) {
    stopExcerpt();
    const entries = (chinese ? TW.gloss : BOOK.gloss)[key];
    const verse = !!BOOK.times[key];
    id('gloss-title').textContent = workTitle(key);
    id('excerpt-error').hidden = true;
    wordResize?.disconnect();
    notePlace = null;
    glossList.style.removeProperty('--note-tail');
    glossList.replaceChildren();
    glossMenu.replaceChildren();
    id('note-browse').textContent = chinese
      ? '全部 ' + entries.length + ' 則'
      : 'All ' + entries.length + ' notes';
    glossMenu.setAttribute('aria-label', tr('Jump to a word'));
    const empty = noteChild(glossMenu, 'option', '', tr('Jump to a word'));
    empty.value = '';
    empty.disabled = true;
    empty.selected = true;
    entries.forEach(([n, w, meaning, context, action], i) => {
      const en = BOOK.gloss[key][i][1];
      const row = noteChild(glossList, 'article', 'definition');
      row.tabIndex = -1;
      const meta = noteChild(row, 'div', 'word-meta');
      const place = chinese
        ? verse
          ? '第 ' + n + ' 行'
          : key === 'beams'
            ? '十一月來信'
            : '第 ' + n + ' 段'
        : verse
          ? 'Line ' + n
          : key === 'beams'
            ? 'November letter'
            : 'Paragraph ' + n;
      noteChild(meta, 'div', 'label', place);
      const option = noteChild(
        glossMenu,
        'option',
        '',
        w + (chinese ? ' · ' + en : '') + (key === 'beams' ? '' : '  —  ' + place),
      );
      option.value = String(i);
      const heading = noteChild(row, 'h3', '', w);
      heading.id = 'word-' + key + '-' + i;
      row.setAttribute('aria-labelledby', heading.id);
      if (chinese) {
        heading.append(' ');
        const lemma = noteChild(heading, 'span', 'lemma', en);
        lemma.lang = 'en-GB';
      }
      noteChild(row, 'p', 'meaning', meaning);
      if (verse) {
        const btn = noteChild(meta, 'button', 'hear-word');
        btn.type = 'button';
        btn.dataset.key = key;
        btn.dataset.i = String(i);
        btn.innerHTML =
          '<svg class="i i-play" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path fill="currentColor" stroke="currentColor" stroke-width="1.6" d="M6.5 4 20 12 6.5 20Z"/></svg>' +
          '<svg class="i i-stop" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><rect x="5" y="5" rx="2" width="14" height="14" fill="currentColor"/></svg>' +
          '<span></span>';
        setExcerptButton(btn, false);
        const quote = noteChild(row, 'blockquote', 'line-quote');
        quote.lang = 'en-GB';
        quote.hidden = true;
        const words = BOOK.samples[en][2],
          at = words.indexOf(en);
        quote.append(words.slice(0, at));
        noteChild(quote, 'mark', '', en);
        quote.append(words.slice(at + en.length));
      }
      noteChild(row, 'p', 'in-context', context);
      const tip = noteChild(row, 'div', 'try-word');
      const cue = noteChild(tip, 'div', 'cue');
      cue.innerHTML =
        '<svg viewBox="0 0 24 24" class="star" aria-hidden="true"><path fill="currentColor" d="M12 0Q13.2 10.8 24 12 13.2 13.2 12 24 10.8 13.2 0 12 10.8 10.8 12 0Z"/></svg>';
      noteChild(cue, 'span', '', tr('Try it'));
      noteChild(tip, 'p', '', action);
    });
    show(glossBox);
    if (idx !== undefined) chooseNote(idx);
    else rememberNote();
    if (wordResize) {
      wordResize.observe(glossList);
      for (const item of glossList.children) wordResize.observe(item);
    }
  }
  on(glossBox, 'close', () => {
    if (glossBox.open) return;
    stopExcerpt();
    wordResize?.disconnect();
    notePlace = null;
  });
  on(glossBox, 'cancel', stopExcerpt);
  on(document, 'visibilitychange', () => {
    if (document.hidden) stopExcerpt();
  });
  on(glossMenu, 'change', () => {
    if (glossMenu.value !== '') chooseNote(Number(glossMenu.value));
  });
  on(glossList, 'click', (e) => {
    const btn = e.target.closest('.hear-word');
    if (btn) playExcerpt(btn);
  });
  all('[data-gloss]').forEach((b) => on(b, 'click', () => notes(b.dataset.gloss)));
  on(document, 'click', (e) => {
    const b = e.target.closest('.gloss,.note-ref');
    if (b) notes(b.dataset.key, Number(b.dataset.i));
  });

  for (const toggle of all('.shape-switch'))
    on(toggle, 'click', () => {
      const plain = toggle.closest('.poem').classList.toggle('plain-verse');
      pressed(toggle, !plain);
      tick();
    });
  all('[data-choice]').forEach((box) => {
    const bs = all('[data-option]', box);
    for (const b of bs) {
      on(b, 'click', () => {
        for (const q of bs) pressed(q, b === q);
        all('[data-panel]', box).forEach((p) => (p.hidden = p.dataset.panel !== b.dataset.option));
        tick();
      });
      on(b, 'keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
        e.preventDefault();
        const j = (bs.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
        bs[j].focus();
        bs[j].click();
      });
    }
  });
  if (id('skyslider')) {
    // Times are observation points. The gaps between them are deliberately uneven.
    const skies = [
      [
        '3:49',
        '“a pale gold colour, brightening and fading by turns”',
        'As the sun goes down, a steely halo softens into gold.',
        'A pale gold horizon under a silver-grey sky',
      ],
      [
        '4:10',
        '“lined a long way by a glowing tawny light”',
        'A low orange band appears. Above it comes green, then a much broader red, with a hint of lilac at the top.',
        'Orange near the ground, pale olive green, red and lilac above',
      ],
      [
        '4:45',
        '“By 4.45 the red had driven out the green”',
        'Red merges with what is left of the orange and reaches all the way down to the horizon.',
        'Brilliant crimson and orange extending to the hills',
      ],
      [
        '5:00',
        '“At 5 the red in the west was fainter”',
        'The first blaze has faded. Against the last of the light, the hills are a deep brown.',
        'Fainter copper and red over dark hills',
      ],
      [
        '5:20',
        '“it became notably rosier and livelier”',
        'Colour returns, a little pinker now. Hopkins is careful to add that the rose was never quite pure.',
        'A renewed, rosy glow in the western sky',
      ],
      [
        '5:30',
        '“A faint dusky blush was left as late as 5.30, or later.”',
        'An hour and forty-one minutes after sundown, the last pink still shows through the dusk.',
        'A remnant of dusky pink below a deep blue sky',
      ],
    ];
    function setSky(n) {
      const j = cap(Number(n), 0, 5);
      const [time, quote, comment, alt] = (chinese ? TW.skies : skies)[j];
      id('skyslider').value = j;
      id('skyslider').style.setProperty('--pos', 20 * j + '%');
      id('skyslider').setAttribute(
        'aria-valuetext',
        chinese ? '下午 ' + time + '，' + alt : time + ' pm, ' + alt,
      );
      id('sky-view').setAttribute(
        'aria-label',
        chinese
          ? '想像中的里布爾河谷，下午 ' + time + '。' + alt
          : 'Imagined view at ' + time + ' pm. ' + alt,
      );
      id('sky-time').firstChild.nodeValue = chinese ? '下午 ' + time : time + ' ';
      $('#sky-time small').textContent = chinese ? '' : 'pm';
      id('sky-quote').textContent = quote;
      id('sky-comment').textContent = comment;
      all('.sky-img').forEach((im, i) => {
        if (i === j && !im.hasAttribute('src')) im.src = im.dataset.src;
        im.classList.toggle('active', i === j);
      });
      all('[data-sky]').forEach((b, i) => pressed(b, i === j));
      id('sky-prev').disabled = j === 0;
      id('sky-next').disabled = j === 5;
    }
    all('[data-sky]').forEach((b) => on(b, 'click', () => setSky(b.dataset.sky)));
    on(id('skyslider'), 'input', (e) => setSky(e.target.value));
    on(id('sky-prev'), 'click', () => setSky(+id('skyslider').value - 1));
    on(id('sky-next'), 'click', () => setSky(+id('skyslider').value + 1));
    setSky(2);
  }
  // Page images are decoded only as they are opened.
  const desk = id('plate'),
    frame = id('frame'),
    sheet = id('sheet');
  let group = '',
    index = 0,
    zoom = 1,
    scans = [];
  function sizePage(z = zoom, focusX, focusY) {
    if (!desk.open || !sheet.naturalWidth || !sheet.complete) return;
    const padding = parseFloat(getComputedStyle(frame).paddingLeft);
    const w = frame.clientWidth - 2 * padding,
      h = frame.clientHeight - 2 * padding;
    const pic = sheet.getBoundingClientRect(),
      view = frame.getBoundingClientRect();
    const px = focusX ?? view.left + view.width / 2,
      py = focusY ?? view.top + view.height / 2;
    const x = cap((px - pic.left) / (pic.width || 1), 0, 1),
      y = cap((py - pic.top) / (pic.height || 1), 0, 1);
    zoom = cap(z, 1, 4);
    const fit = Math.min(w / sheet.naturalWidth, h / sheet.naturalHeight);
    const W = sheet.naturalWidth * fit * zoom,
      H = sheet.naturalHeight * fit * zoom;
    sheet.style.width = W + 'px';
    sheet.style.height = H + 'px';
    sheet.classList.toggle('large', zoom > 1);
    if (zoom <= 1) {
      frame.scrollLeft = 0;
      frame.scrollTop = 0;
    } else {
      frame.scrollLeft = x * W + padding - (px - view.left);
      frame.scrollTop = y * H + padding - (py - view.top);
    }
    $('[data-zoom="out"]').disabled = zoom === 1;
    $('[data-zoom="in"]').disabled = zoom === 4;
  }
  function changePage(n) {
    index = cap(n, 0, scans.length - 1);
    zoom = 1;
    const { caption, zh, source: uri, src } = BOOK.meta[scans[index]],
      desc = chinese ? zh : caption;
    id('count').textContent = index + 1 + ' / ' + scans.length;
    id('plate-prev').disabled = index === 0;
    id('plate-next').disabled = index === scans.length - 1;
    id('original-link').href = uri;
    id('original-link').textContent = desc;
    sheet.alt = editionTitle(group) + (chinese ? '，' : '. ') + desc + (chinese ? '。' : '.');
    sheet.style.visibility = 'hidden';
    sheet.onload = () => {
      sizePage(1);
      sheet.style.visibility = 'visible';
    };
    sheet.onerror = () => {
      sheet.style.visibility = 'visible';
      sheet.alt = chinese
        ? '無法載入書影，請使用下方的原始連結。'
        : 'Image unavailable. Open the original link below.';
    };
    sheet.src = src;
    if (sheet.complete && sheet.naturalWidth) sheet.onload();
  }
  function gallery(key, n) {
    group = key;
    scans = BOOK.gal[key][1];
    id('plate-title').textContent = editionTitle(key);
    show(desk);
    changePage(n);
  }
  on(document, 'click', (e) => {
    const b = e.target.closest('[data-scan]');
    if (b) gallery(b.dataset.scan, Number(b.dataset.start || 0));
  });
  on(id('plate-prev'), 'click', () => changePage(index - 1));
  on(id('plate-next'), 'click', () => changePage(index + 1));
  on(sheet, 'click', (e) => sizePage(zoom === 1 ? 2.2 : 1, e.clientX, e.clientY));
  function controlZoom(how) {
    sizePage(how === 'fit' ? 1 : how === 'out' ? zoom / 1.45 : zoom * 1.45);
  }
  all('[data-zoom]').forEach((b) => on(b, 'click', () => controlZoom(b.dataset.zoom)));
  on(desk, 'keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const action = {
      ArrowLeft: () => {
        if (index) changePage(index - 1);
      },
      ArrowRight: () => {
        if (index < scans.length - 1) changePage(index + 1);
      },
      '+': () => controlZoom('in'),
      '=': () => controlZoom('in'),
      '-': () => controlZoom('out'),
      0: () => controlZoom('fit'),
    };
    if (e.key in action) {
      e.preventDefault();
      action[e.key]();
    }
  });
  on(window, 'resize', () => {
    if (desk.open) sizePage(zoom);
  });
  // One voice at a time. The verse and the short exercise share the same recording.
  const player = id('player'),
    master = id('master'),
    seek = id('seekbar'),
    follow = id('follow');
  const msToClock = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  let selected = '',
    audio = null,
    audioSeq = 0,
    audioWanted = false,
    audioLoading = false,
    lastLine = -2,
    following = true,
    seeking = false,
    frameId = 0;
  const beats = all('.beat-line b'),
    startClip = 3.11,
    endClip = 12.33;
  const offsets = [3.51, 4.22, 4.69, 5.47, 6.54, 7.49, 8.13, 9.65, 10.3, 11.72];
  let clip = null,
    clipFrame = 0,
    lit = -1,
    clipSeq = 0,
    clipWanted = false,
    clipOffset = startClip,
    clipRate = 1;
  function marking(state) {
    pressed(id('mark-beats'), state);
    $('.metre').classList.toggle('marked', state);
    $('#mark-beats span').textContent = tr(state ? 'Hide stresses' : 'Show stresses');
  }
  if (id('mark-beats'))
    on(id('mark-beats'), 'click', () => marking(!$('.metre').classList.contains('marked')));
  function stopExercise(reset = true) {
    clipSeq++;
    clipWanted = false;
    if (!clip) return;
    const current = clip;
    current.pause();
    cancelAnimationFrame(clipFrame);
    if (reset) {
      current.currentTime = startClip;
      clipOffset = startClip;
      clipRate = 1;
      clip = null;
    } else {
      if (current.readyState >= 1 && current.currentTime > 0) clipOffset = current.currentTime;
      clipRate = current.playbackRate || clipRate;
    }
    id('hearbeats').classList.remove('playing');
    pressed(id('hearbeats'), false);
    $('.clip-label').textContent = tr(reset ? 'Hear both lines' : 'Resume lines');
    label(id('hearbeats'), tr(reset ? 'Listen to these two lines' : 'Resume these two lines'));
    beats.forEach((b) => b.classList.remove('live'));
    lit = -1;
  }
  function stressTick() {
    if (!clip || !clipWanted || clip.paused) return;
    if (clip.currentTime >= endClip) {
      stopExercise();
      return;
    }
    const t = offsets.filter((o) => o <= clip.currentTime).length - 1;
    if (t !== lit) {
      beats.forEach((b, i) => b.classList.toggle('live', i === t));
      lit = t;
    }
    clipFrame = requestAnimationFrame(stressTick);
  }
  function playStress(seq, target) {
    const source = sourceOf(target);
    const startAt = clipOffset;
    const rate = clipRate;
    loadRecording(source)
      .then((blobUrl) => {
        if (seq !== clipSeq || !clipWanted || clip !== target) return null;
        useRecording(target, blobUrl);
        target.playbackRate = rate;
        target.currentTime = startAt;
        return target.play();
      })
      .then(
        () => {
          if (seq !== clipSeq || !clipWanted || clip !== target) return;
          cancelAnimationFrame(clipFrame);
          stressTick();
        },
        (error) => {
          if (seq !== clipSeq || !clipWanted || clip !== target) return;
          if (error?.name === 'AbortError') return;
          stopExercise();
          announce('This browser could not play the recording.');
        },
      );
  }
  if (id('hearbeats'))
    on(id('hearbeats'), 'click', () => {
      if (clip && (clipWanted || !clip.paused)) {
        stopExercise(false);
        return;
      }
      stopVoice(false);
      stopExcerpt();
      if (!clip) {
        clip = id('audio-windhover');
        clip.playbackRate = 1;
        clipOffset = startClip;
        clipRate = 1;
      } else {
        if (clip.readyState >= 1 && clip.currentTime > 0) clipOffset = clip.currentTime;
        clipRate = clip.playbackRate || clipRate;
      }
      clipWanted = true;
      const target = clip;
      const seq = ++clipSeq;
      marking(true);
      id('hearbeats').classList.add('playing');
      pressed(id('hearbeats'), true);
      $('.clip-label').textContent = tr('Pause');
      label(id('hearbeats'), tr('Pause these two lines'));
      playStress(seq, target);
    });
  function setFollow(state) {
    following = state;
    pressed(follow, state);
    follow.title = tr(state ? 'Stop following the current line' : 'Follow the current line');
  }
  function manual() {
    if (audio && following) setFollow(false);
  }
  on(
    window,
    'wheel',
    (e) => {
      if (!e.target.closest('dialog')) manual();
    },
    { passive: true },
  );
  on(
    window,
    'touchmove',
    (e) => {
      if (!e.target.closest('dialog,input,select,.player')) manual();
    },
    { passive: true },
  );
  on(window, 'keydown', (e) => {
    if (e.target.closest('dialog,input,select,button')) return;
    if (['PageDown', 'PageUp', 'End', 'Home', 'ArrowDown', 'ArrowUp', ' '].includes(e.key))
      manual();
  });
  function clearLine() {
    all('.heard').forEach((l) => l.classList.remove('heard'));
    lastLine = -2;
  }
  function alignLine(force = false) {
    if (!audio || !following || $('dialog[open]') || document.hidden) return;
    const l = $('.heard') || id('poem-' + selected);
    if (!l) return;
    const r = l.getBoundingClientRect(),
      space = player.getBoundingClientRect().top - bar();
    if (force || r.bottom > bar() + space - 32 || r.top < bar() + 12) {
      const target = lastLine < 2 ? id('poem-' + selected) : l;
      jump(target, lastLine < 2 ? 9 : Math.max(10, space * 0.31), motion());
    }
  }
  function describePlayback(t, d) {
    seek.setAttribute(
      'aria-valuetext',
      msToClock(t) + (chinese ? '，全長 ' : ' of ') + msToClock(Math.round(d)),
    );
  }
  function refreshTime(force = false) {
    if (!audio || !selected) return;
    const t = audio.currentTime,
      duration = audio.duration;
    if (!seeking && Number.isFinite(duration)) {
      seek.max = duration;
      seek.value = t;
      seek.style.setProperty('--pos', (100 * t) / duration + '%');
      id('current').textContent = msToClock(t);
      id('total').textContent = msToClock(Math.round(duration));
      describePlayback(t, duration);
    }
    const current = BOOK.times[selected].filter((s) => t >= s).length - 1;
    if (lastLine !== current || force) {
      clearLine();
      lastLine = current;
      const verse = id('poem-' + selected);
      if (!verse) return;
      const which =
        current < 0 ? $('.dedication', verse) : $('[data-line="' + (current + 1) + '"]', verse);
      which?.classList.add('heard');
      if (!seeking) alignLine(force);
    }
  }
  function loop() {
    if (!audio || audio.paused) return;
    refreshTime();
    frameId = requestAnimationFrame(loop);
  }
  function playerActive() {
    return !!(audio && (audioLoading ? audioWanted : !audio.paused));
  }
  function syncButtons() {
    const reader = audio?.dataset.reader;
    id('voice-credit').textContent =
      reader && reader !== 'Michael Maggs'
        ? chinese
          ? '英語 · ' + reader
          : reader + ' · English'
        : chinese
          ? TW.passages.t226
          : 'Michael Maggs · English';
    const playing = playerActive();
    all('[data-track]').forEach((b) => {
      const live = !!(playing && b.dataset.track === selected);
      b.classList.toggle('playing', live);
      const title = workTitle(b.dataset.track);
      label(
        b,
        chinese
          ? (live ? '暫停' : '聽') + '〈' + title + '〉英語朗讀'
          : (live ? 'Pause ' : 'Listen to ') + title,
      );
      const txt = $('.listen-label', b);
      if (txt) txt.textContent = tr(live ? 'Pause' : 'Listen');
      const hero = $('.actionlabel', b);
      if (hero) hero.textContent = tr(live ? 'Pause' : 'Listen to');
    });
    master.classList.toggle('playing', !!playing);
    label(master, tr(playing ? 'Pause' : 'Play'));
  }
  function stopVoice(returnFocus = false) {
    const focusBack = returnFocus && selected ? $('[data-track="' + selected + '"]') : null;
    audioSeq++;
    audioWanted = false;
    audioLoading = false;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    cancelAnimationFrame(frameId);
    audio = null;
    selected = '';
    seeking = false;
    clearLine();
    syncButtons();
    player.hidden = true;
    if (focusBack) focusBack.focus({ preventScroll: true });
  }
  function pauseMain() {
    audioSeq++;
    audioWanted = false;
    audioLoading = false;
    if (audio) {
      if (!audio.paused) audio.pause();
      cancelAnimationFrame(frameId);
    }
    syncButtons();
  }
  function playMain() {
    if (!audio) return;
    stopExcerpt();
    if (audio.ended) audio.currentTime = 0;
    audioWanted = true;
    const target = audio;
    const seq = ++audioSeq;
    audioLoading = true;
    syncButtons();
    loadRecording(sourceOf(target))
      .then((blobUrl) => {
        if (seq !== audioSeq || !audioWanted || audio !== target) return null;
        useRecording(target, blobUrl);
        target.playbackRate = +id('speed').value;
        return target.play();
      })
      .then(
        () => {
          if (seq !== audioSeq || !audioWanted || audio !== target) return;
          audioLoading = false;
          cancelAnimationFrame(frameId);
          syncButtons();
          loop();
        },
        (error) => {
          if (seq !== audioSeq || audio !== target) return;
          audioLoading = false;
          if (error?.name === 'AbortError') {
            syncButtons();
            return;
          }
          announce('This browser could not play the recording.');
          stopVoice();
        },
      );
  }
  function selectTrack(b) {
    const key = b.dataset.track;
    stopExcerpt();
    stopExercise();
    if (key === selected) {
      if (playerActive()) {
        pauseMain();
      } else {
        setFollow(true);
        refreshTime(true);
        playMain();
      }
      return;
    }
    stopVoice();
    audio = id('audio-' + key);
    selected = key;
    player.hidden = false;
    setFollow(true);
    id('to-poem').textContent = workTitle(key);
    id('current').textContent = '0:00';
    id('total').textContent = $('#poem-' + key + ' .duration')?.textContent || '0:00';
    seek.value = 0;
    seek.style.setProperty('--pos', '0%');
    audio.currentTime = 0;
    refreshTime(true);
    playMain();
  }
  all('[data-track]').forEach((b) => on(b, 'click', () => selectTrack(b)));
  all('#media audio').forEach((a) => {
    on(a, 'loadedmetadata', () => {
      if (a === audio) refreshTime();
    });
    on(a, 'pause', () => {
      if (a === audio) syncButtons();
    });
    on(a, 'play', () => {
      if (a === audio) syncButtons();
    });
    on(a, 'timeupdate', () => {
      if (a === audio) refreshTime();
      if (a === clip && clip.currentTime >= endClip) stopExercise();
    });
    on(a, 'ended', () => {
      if (a === audio) {
        audioSeq++;
        audioWanted = false;
        audioLoading = false;
        syncButtons();
        clearLine();
        cancelAnimationFrame(frameId);
        id('current').textContent = id('total').textContent;
        describePlayback(Math.round(a.duration), a.duration);
      } else if (a === clip) stopExercise();
    });
  });
  on(master, 'click', () => {
    if (!audio) return;
    if (playerActive()) {
      pauseMain();
    } else {
      if (following) refreshTime(true);
      playMain();
    }
  });
  on(id('stop'), 'click', () => stopVoice(true));
  on(id('rewind'), 'click', () => {
    if (audio) {
      audio.currentTime = Math.max(0, audio.currentTime - 10);
      refreshTime();
    }
  });
  on(id('speed'), 'change', () => {
    if (audio) audio.playbackRate = +id('speed').value;
  });
  on(id('to-poem'), 'click', () => {
    if (!id('poem-' + selected)) {
      const a = $('[data-reading="' + selected + '"]');
      if (a) a.click();
      return;
    }
    setFollow(true);
    refreshTime(true);
  });
  on(follow, 'click', () => {
    setFollow(!following);
    if (following) alignLine(true);
  });
  on(seek, 'input', () => {
    if (!audio || !Number.isFinite(audio.duration)) return;
    seeking = true;
    audio.currentTime = Number(seek.value);
    id('current').textContent = msToClock(audio.currentTime);
    seek.style.setProperty('--pos', (100 * audio.currentTime) / audio.duration + '%');
    refreshTime();
  });
  on(seek, 'change', () => {
    seeking = false;
    refreshTime();
    alignLine();
  });
  on(seek, 'blur', () => {
    seeking = false;
    refreshTime();
  });
  on(document, 'visibilitychange', () => {
    if (!document.hidden) {
      if (audio) refreshTime();
      alignLine();
    }
  });

  // The verse mode changes in place, independently of the interface locale.
  function mode(value, save) {
    if (!['en', 'zh', 'both'].includes(value)) return;
    const position = save ? beforeSwitch() : null;
    reader.dataset.mode = value;
    for (const b of all('[data-mode] button[data-mode], .display-mode button'))
      pressed(b, b.dataset.mode === value);
    if (save) {
      try {
        localStorage.setItem('hopkins.reader.verse', value);
      } catch {
        /* Storage is optional. */
      }
      restoreReadingPosition(position);
      document.fonts.ready.then(() => restoreReadingPosition(position));
    }
  }
  for (const b of all('.display-mode button')) on(b, 'click', () => mode(b.dataset.mode, true));
  try {
    mode(localStorage.getItem('hopkins.reader.verse') || 'both', false);
    const rate = localStorage.getItem('hopkins.reader.speed');
    if (all('#speed option').some((o) => o.value === rate)) id('speed').value = rate;
  } catch {
    /* Storage is optional. */
  }
  on(id('speed'), 'change', (e) => {
    try {
      localStorage.setItem('hopkins.reader.speed', e.target.value);
    } catch {
      /* Storage is optional. */
    }
  });
  on(id('reset'), 'click', () => {
    mode('both', true);
    id('speed').value = '1';
    id('speed').dispatchEvent(new Event('change'));
  });
  setFollow(true);
  syncButtons();
  if (id('mark-beats')) marking($('.metre').classList.contains('marked'));
  // Preserve the passage across a real page navigation without overriding an explicit URL choice.
  const lang = id('language');
  const storageKey = 'hopkins.reader.position';
  on(lang, 'click', (event) => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const a = beforeSwitch();
    lang.hash = location.hash;
    try {
      sessionStorage.removeItem(storageKey);
      if (!a) return;
      const el =
        a.node.closest('[data-i18n],[data-line],[id]') || a.node.querySelector('[data-i18n]');
      if (!el) return;
      const field = ['data-line', 'data-i18n', 'id'].find((k) => el.hasAttribute(k));
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          field,
          key: el.getAttribute(field),
          top: el.getBoundingClientRect().top,
          to: lang.pathname,
          when: Date.now(),
          fold: el.closest('details')?.id,
        }),
      );
    } catch {
      /* Storage is optional. */
    }
  });
  try {
    const pos = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    sessionStorage.removeItem(storageKey);
    if (
      pos &&
      pos.to === location.pathname &&
      Date.now() - pos.when < 30000 &&
      ['data-line', 'data-i18n', 'id'].includes(pos.field)
    ) {
      const el = $('main [' + pos.field + '="' + CSS.escape(pos.key) + '"]');
      if (el) {
        if (pos.fold && id(pos.fold)?.tagName === 'DETAILS') id(pos.fold).open = true;
        document.fonts.ready.then(() =>
          requestAnimationFrame(() => {
            window.scrollBy({ top: el.getBoundingClientRect().top - pos.top, behavior: 'instant' });
          }),
        );
      }
    }
  } catch {
    /* Storage is optional. */
  }
  on(window, 'pagehide', (event) => {
    stopExcerpt();
    stopExercise();
    audioSeq++;
    audioWanted = false;
    audioLoading = false;
    if (audio) {
      if (!audio.paused) audio.pause();
      syncButtons();
    }
    if (!event.persisted) releaseRecordings();
  });
}
enhanceReader();
