/* Skills tab: reviewable generator presets routed to Perchance's native AI input. */
(function () {
  'use strict';
  if (window.top !== window) return;
  const C = window.WeldSkillsCore, H = window.weldProjectHost;
  if (!C || !H) return;
  const E = H.el, FAVORITES_KEY = 'skillsFavorites';
  const stored = H.get(FAVORITES_KEY, []);
  const S = { slug: null, selected: 'dashboard-architecture', query: '', category: '', type: '', mode: '', favoritesOnly: false,
    expanded: new Set(), concise: false,
    favorites: Array.isArray(stored) ? stored.filter(id => C.get(id)) : [], details: '', findings: false, draft: '', dirty: false };
  const note = text => E('div', { class: 'wc-section-note', text });
  const LINE = '1px solid var(--wc-line,#555)';   // standard divider (the active-accent border is a deliberate exception)
  const fieldStyle = { width: '100%', boxSizing: 'border-box', border: LINE, borderRadius: '8px',
    padding: '10px', background: 'var(--wc-input,rgba(0,0,0,.18))', color: 'inherit', font: 'inherit' };
  // Declutter: fold secondary controls behind a collapsed disclosure so fewer show at once.
  function collapse(title, hint) {
    const d = E('details', { class: 'wc-disclose' });
    d.appendChild(E('summary', {}, [E('span', { text: title }), hint ? E('span', { class: 'wc-disclose-hint', text: hint }) : null]));
    const body = E('div', { class: 'wc-disclose-body' });
    d.appendChild(body);
    return { el: d, body: body };
  }
  function render(parent) {
    const slug = H.slug() || '';
    if (S.slug !== slug) {
      S.slug = slug; S.details = ''; S.findings = false; S.draft = ''; S.dirty = false;
    }
    while (parent.firstChild) parent.removeChild(parent.firstChild);
    const wrap = E('div', { id: 'wc-skills-body' });
    let prompt, send, copy, status, list, count, detail;
    function message(text, error) { status.textContent = text; status.style.color = error ? '#ff9e92' : ''; }
    function ready() {
      send.disabled = !slug || !H.isEdit() || !S.draft.trim() || S.dirty;
      copy.disabled = !S.draft.trim() || S.dirty;
    }
    function dirty() { S.dirty = true; ready(); message('Details changed. Select Build prompt to include them.'); }
    function build() {
      try {
        const options = { slug, details: S.details, type: S.type, concise: S.concise };
        if (S.findings) {
          const P = window.WeldProjectCore, live = H.live();
          if (!P || !live || live.dsl == null) throw new Error('Live analysis is unavailable. Open the editor or turn off Include live findings.');
          options.findings = P.analyze({ name: slug, dsl: live.dsl, html: live.html }).findings;
        }
        S.draft = C.buildPrompt(S.selected, options); S.dirty = false; prompt.value = S.draft;
        const tokens = C.estimateTokens(S.draft), big = tokens > C.TOKEN_WARN;
        message((S.findings ? 'Prompt built with current editor findings. Review it below.' : 'Prompt ready. Review or edit it below.') +
          ' About ' + tokens + ' tokens (estimate).' + (big ? ' This is large; the native AI input may reject more than about 6,000 tokens, so shorten the details or findings.' : ''), big);
      } catch (e) { S.dirty = true; message(e.message || String(e), true); }
      ready();
    }
    function drawList() {
      while (list.firstChild) list.removeChild(list.firstChild);
      const matches = C.search(S.query, S.category, S.favoritesOnly ? S.favorites : null, { type: S.type, mode: S.mode });
      const groups = C.group(matches);
      count.textContent = matches.length + ' of ' + C.presets.length + ' skills in ' + groups.length + ' sections';
      if (!matches.length) { list.appendChild(note('No matching skills. Try another search or turn off Favorites only.')); return; }
      groups.forEach(g => {
        const autoExpand = Boolean(S.query || S.category || S.type || S.mode || S.favoritesOnly);
        const attrs = { 'data-section': g.id, style: { border: LINE, borderRadius: '9px', padding: '10px' } };
        if (autoExpand || S.expanded.has(g.id)) attrs.open = '';
        const section = E('details', attrs);
        section.addEventListener('toggle', () => {
          if (autoExpand) return; // Filter expansion must not overwrite the user's section choices.
          if (section.open) S.expanded.add(g.id); else S.expanded.delete(g.id);
        });
        section.appendChild(E('summary', { text: g.title + ' (' + g.presets.length + ')',
          style: { cursor: 'pointer', fontWeight: '600', padding: '4px 0', minHeight: '24px' } }));
        section.appendChild(note(g.description));
        const grid = E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,210px),1fr))', gap: '8px', marginTop: '10px' } });
        g.presets.forEach(p => {
        const active = p.id === S.selected;
        grid.appendChild(E('button', { type: 'button', 'data-skill': p.id, 'aria-pressed': String(active),
          style: { textAlign: 'left', padding: '12px', borderRadius: '9px', cursor: 'pointer', color: 'inherit', font: 'inherit',
            border: active ? '1px solid var(--wc-accent,#f39245)' : LINE,
            background: active ? 'rgba(243,146,69,.12)' : 'rgba(255,255,255,.035)' },
          onclick: () => { S.selected = p.id; drawList(); drawDetail(); build(); if (detail.scrollIntoView) detail.scrollIntoView({ block: 'nearest' }); }
        }, [E('strong', { text: (S.favorites.includes(p.id) ? '\u2605 ' : '') + p.title }),
          E('div', { text: p.description, style: { fontSize: '12px', opacity: '.8', marginTop: '5px', lineHeight: '1.5' } }),
          E('div', { text: p.direct ? (p.run === 'multi' ? 'Multi-run prompt' : 'Single-shot prompt') : (p.mode === 'review' ? 'Review only' : 'Makes changes'), style: { fontSize: '11px', opacity: '.65', marginTop: '7px' } })]));
        });
        section.appendChild(grid); list.appendChild(section);
      });
    }
    function drawDetail() {
      while (detail.firstChild) detail.removeChild(detail.firstChild);
      const p = C.get(S.selected), favored = S.favorites.includes(p.id);
      detail.appendChild(E('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' } }, [
        E('h3', { text: p.title, style: { margin: '0', fontSize: '17px' } }),
        E('button', { type: 'button', class: 'wc-btn wc-mini', text: favored ? 'Remove favorite' : 'Save favorite',
          'aria-pressed': String(favored), onclick: () => {
            const next = favored ? S.favorites.filter(id => id !== p.id) : S.favorites.concat(p.id);
            try {
              if (H.set(FAVORITES_KEY, next) === false) throw new Error('Could not save favorite.');
              S.favorites = next; drawDetail(); drawList();
            } catch (e) { message(e.message || String(e), true); }
          } })]));
      if (p.direct) {
        detail.appendChild(note((p.run === 'multi' ? 'Multi-run skill: ' : 'Single-shot skill: ') + p.description));
        const pre = { whiteSpace: 'pre-wrap', fontSize: '11px', lineHeight: '1.5', margin: '6px 0', padding: '8px', borderRadius: '8px', background: 'var(--wc-input,rgba(0,0,0,.18))', maxHeight: '320px', overflow: 'auto' };
        detail.appendChild(E('details', { 'aria-label': 'The prompt' }, [
          E('summary', { text: 'The prompt that gets sent', style: { cursor: 'pointer', padding: '8px 0' } }),
          E('pre', { text: p.prompt, style: pre })]));
      } else {
        detail.appendChild(note((p.mode === 'review' ? 'Review only: ' : 'Makes changes: ') + p.description));
        detail.appendChild(note('Fits: ' + (p.types.length ? p.types.map(id => C.types.find(t => t.id === id).title).join(', ') : 'All generator and application types')));
        const workflow = E('details', { 'aria-label': 'Skill workflow' }, [E('summary', { text: 'Workflow & acceptance checks', style: { cursor: 'pointer', padding: '8px 0' } }),
          note(p.task),
          E('ol', {}, p.steps.map(step => E('li', { text: step, style: { marginBottom: '6px' } }))), note('Acceptance: ' + p.check)]);
        detail.appendChild(workflow);
      }
      if (p.refs.length || p.example) {
        const blockStyle = { whiteSpace: 'pre-wrap', fontSize: '11px', lineHeight: '1.45', margin: '6px 0', padding: '8px', borderRadius: '8px',
          background: 'var(--wc-input,rgba(0,0,0,.18))', maxHeight: '260px', overflow: 'auto' };
        detail.appendChild(note('Added to the prompt: ' + p.refs.length + ' structure reference' + (p.refs.length === 1 ? '' : 's') + (p.example ? ' and a worked example.' : '.')));
        const included = E('details', { 'aria-label': 'Structure references in this prompt' }, [E('summary', { text: 'Structure references & example (included in the prompt)', style: { cursor: 'pointer', padding: '8px 0' } })]);
        p.refs.forEach(id => {
          const r = C.refPack(id);
          if (r) included.appendChild(E('details', { style: { marginBottom: '6px' } }, [E('summary', { text: r.title, style: { cursor: 'pointer' } }), E('pre', { text: r.text, style: blockStyle })]));
        });
        if (p.example) included.appendChild(E('details', {}, [E('summary', { text: 'Worked example', style: { cursor: 'pointer' } }), E('pre', { text: p.example.trim(), style: blockStyle })]));
        detail.appendChild(included);
      }
      if (p.sources.length) {
        const origin = E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '12px', margin: '8px 0' } }, [E('span', { text: 'Research & references:' })]);
        p.sources.forEach(id => {
          const source = C.sources.find(s => s.id === id);
          origin.appendChild(E('a', { text: source.title, href: source.url, target: '_blank', rel: 'noopener noreferrer',
            title: source.path || source.title, style: { color: 'var(--wc-accent,#f39245)' } }));
        });
        detail.appendChild(origin);
      }
    }
    wrap.appendChild(E('h2', { text: 'Skills library', style: { margin: '0 0 8px', fontSize: '20px' } }));
    wrap.appendChild(note('Build and improve full Perchance applications: dashboards, tools, AI experiences, stories and games. Choose a task, review the prompt, then hand it to the native AI helper.'));
    wrap.appendChild(note(slug ? 'Current generator: ' + slug : 'Open a generator to use native AI. You can still browse and copy prompts here.'));
    if (!H.isEdit()) wrap.appendChild(note('Open this generator in the editor (#edit) to send skills to its AI helper.'));
    const search = E('input', { type: 'search', placeholder: 'Search tasks: Binance, data feeds, charts, mobile, bugs...', 'aria-label': 'Search skills', style: fieldStyle });
    search.value = S.query; search.addEventListener('input', () => { S.query = search.value; drawList(); });
    const category = E('select', { 'aria-label': 'Skill category', style: Object.assign({}, fieldStyle, { width: 'auto', flex: '1', minWidth: '170px' }) },
      [E('option', { value: '', text: 'All categories' })].concat(C.categories.map(c => E('option', { value: c.id, text: c.title }))));
    category.value = S.category; category.addEventListener('change', () => { S.category = category.value; drawList(); });
    const fav = E('input', { type: 'checkbox', 'aria-label': 'Favorites only' }); fav.checked = S.favoritesOnly;
    fav.addEventListener('change', () => { S.favoritesOnly = fav.checked; drawList(); });
    const type = E('select', { 'aria-label': 'Generator type', style: fieldStyle },
      [E('option', { value: '', text: 'All generator & app types' })].concat(C.types.map(t => E('option', { value: t.id, text: t.title }))));
    type.value = S.type; type.addEventListener('change', () => { S.type = type.value; drawList(); dirty(); });
    const mode = E('select', { 'aria-label': 'Task mode', style: fieldStyle }, [E('option', { value: '', text: 'Review & implementation' }),
      E('option', { value: 'review', text: 'Review only' }), E('option', { value: 'change', text: 'Make changes' })]);
    mode.value = S.mode; mode.addEventListener('change', () => { S.mode = mode.value; drawList(); });
    wrap.appendChild(search);
    const quick = collapse('Quick picks', 'common tasks');
    quick.body.appendChild(E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' } },
      [['dashboard-architecture', 'Plan dashboard'], ['create-dashboard', 'Build an app'], ['fix-bugs', 'Fix problems'], ['custom-feature', 'Add a feature'], ['lorebook-builder', 'Build lorebook'], ['skybridge-integrate', 'Connect Skybridge'], ['ai-input-assist', 'Rewrite & Fill buttons'], ['card-spec-export', 'Tavern card export'], ['dad-diagnose', 'Diagnose Dad-Chat'], ['dad-add-feature', 'Add Dad-Chat feature'], ['dad-character-create', 'Dad-native character']].map(([id, title]) =>
        E('button', { type: 'button', class: 'wc-btn wc-mini', text: title, onclick: () => {
          S.selected = id; S.query = ''; S.category = ''; S.type = ''; S.mode = ''; S.favoritesOnly = false;
          search.value = ''; category.value = ''; type.value = ''; mode.value = ''; fav.checked = false;
          S.expanded.add(C.get(id).category); drawList(); drawDetail(); build();
        } }))));
    wrap.appendChild(quick.el);
    const filters = collapse('Filters', 'type · mode · category');
    filters.body.appendChild(E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))', gap: '8px', marginTop: '4px' } }, [type, mode]));
    filters.body.appendChild(E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', margin: '10px 0 2px' } }, [category,
      E('label', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [fav, E('span', { text: 'Favorites only' })])]));
    wrap.appendChild(filters.el);
    const V3 = window.WeldSkillsV3Pack;
    if (V3) {
      const v3Box = collapse('Install V3 Skills to /src', 'for AI Helper lazy-load');
      v3Box.body.appendChild(note('Install the full V3 lazy-load tree (SKILL.md + Intent Routers + split references/*.md) into this generator\'s /src/skills/ folder so the AI Helper reads only what it needs instead of Weld pasting long prompts.'));
      const v3Busy = { active: false };
      async function runV3Install(onlySelected) {
        if (v3Busy.active) return;
        const targetSlug = onlySelected ? V3.normalizeSlug(S.selected) : null;
        if (onlySelected && !targetSlug) { message('Select a Skill Storage preset first to install a single skill.', true); return; }
        v3Busy.active = true;
        try {
          if (!H.src || typeof H.src.available !== 'function' || !H.src.available()) {
            throw new Error('Open a generator in the editor (#edit) with /src support first, or use Download /src/skills/ zip.');
          }
          const res = await V3.installToSrc(H.src, {
            prefix: 'skills',
            onlySlug: targetSlug,
            onProgress: (i, n) => message('Installing V3 skills to /src/skills/ (' + i + '/' + n + ')…')
          });
          S.draft = V3.buildHelperPointerPrompt(slug, targetSlug, 'skills');
          S.dirty = false; prompt.value = S.draft; ready();
          message('Installed to /src/skills/: ' + res.written + ' written, ' + res.skipped + ' unchanged (' + res.total + ' files). Helper pointer prompt loaded below.');
        } catch (e) {
          message((e && e.message) || String(e), true);
        } finally { v3Busy.active = false; }
      }
      function downloadV3Zip(onlySelected) {
        try {
          const targetSlug = onlySelected ? V3.normalizeSlug(S.selected) : null;
          if (onlySelected && !targetSlug) { message('Select a Skill Storage preset first to export a single skill.', true); return; }
          const bytes = V3.buildZipBytes('skills', targetSlug);
          const fname = targetSlug ? ('src-skills-' + targetSlug + '-v3.zip') : 'src-skills-v3-lazy-pack.zip';
          if (H.backup && typeof H.backup.download === 'function') H.backup.download(fname, [bytes], 'application/zip');
          else throw new Error('Download helper unavailable. Update the complete Weld userscript.');
          message('Downloaded ' + fname + ' (' + bytes.length + ' B). Extract into Edit -> /src/skills/ in your generator.');
        } catch (e) { message((e && e.message) || String(e), true); }
      }
      function loadPointer() {
        const targetSlug = V3.normalizeSlug(S.selected);
        S.draft = V3.buildHelperPointerPrompt(slug, targetSlug, 'skills');
        S.dirty = false; prompt.value = S.draft; ready();
        message('Loaded tiny /src/skills/ Helper pointer prompt (' + C.estimateTokens(S.draft) + ' est. tokens). Send to Perchance AI or AI Helper.');
      }
      v3Box.body.appendChild(E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '6px' } }, [
        E('button', { type: 'button', class: 'wc-btn wc-mini', text: 'Install all 51 V3 skills to /src/skills/', onclick: () => runV3Install(false) }),
        E('button', { type: 'button', class: 'wc-btn wc-mini', text: 'Install selected to /src/skills/', onclick: () => runV3Install(true) }),
        E('button', { type: 'button', class: 'wc-btn wc-mini', text: 'Load /src/skills/ Helper pointer', onclick: loadPointer }),
        E('button', { type: 'button', class: 'wc-btn wc-mini', text: 'Download /src/skills/ zip', onclick: () => downloadV3Zip(false) })
      ]));
      wrap.appendChild(v3Box.el);
    }
    count = E('div', { style: { fontSize: '12px', opacity: '.7', marginBottom: '8px' }, 'aria-live': 'polite' }); wrap.appendChild(count);
    list = E('div', { 'aria-label': 'Skill presets', style: { display: 'grid', gap: '8px', maxHeight: '380px', overflowY: 'auto', padding: '2px' } }); wrap.appendChild(list);
    detail = E('div', { style: { borderTop: LINE, marginTop: '18px', paddingTop: '16px' } }); wrap.appendChild(detail);
    const opts = collapse('Options', 'your goal · live findings · concise');
    opts.body.appendChild(E('label', { for: 'wc-skill-details', text: 'Your goal or extra instructions (optional)' }));
    const details = E('textarea', { id: 'wc-skill-details', rows: '3', placeholder: 'What should change? Any style, feature or behavior to preserve?',
      style: Object.assign({}, fieldStyle, { marginTop: '6px', resize: 'vertical' }) });
    details.value = S.details; details.addEventListener('input', () => { S.details = details.value; dirty(); }); opts.body.appendChild(details);
    const findings = E('input', { type: 'checkbox', 'aria-label': 'Include live findings' }); findings.checked = S.findings;
    findings.addEventListener('change', () => { S.findings = findings.checked; dirty(); });
    opts.body.appendChild(E('label', { style: { display: 'flex', alignItems: 'center', gap: '7px', margin: '10px 0' } },
      [findings, E('span', { text: 'Include live findings (analyzed when you build the prompt)' })]));
    const concise = E('input', { type: 'checkbox', 'aria-label': 'Concise helper replies' }); concise.checked = S.concise;
    concise.addEventListener('change', () => { S.concise = concise.checked; dirty(); });
    opts.body.appendChild(E('label', { style: { display: 'flex', alignItems: 'center', gap: '7px', margin: '10px 0' } },
      [concise, E('span', { text: 'Concise helper replies (keep complete code & evidence)' })]));
    wrap.appendChild(opts.el);
    wrap.appendChild(E('button', { type: 'button', class: 'wc-btn', text: 'Build prompt', onclick: build }));
    wrap.appendChild(E('label', { for: 'wc-skill-prompt', text: 'Instructions to send (editable)', style: { display: 'block', marginTop: '14px' } }));
    prompt = E('textarea', { id: 'wc-skill-prompt', rows: '9', style: Object.assign({}, fieldStyle, { margin: '6px 0 10px', resize: 'vertical', fontSize: '12px', lineHeight: '1.5' }) });
    prompt.value = S.draft; prompt.addEventListener('input', () => { S.draft = prompt.value; ready(); }); wrap.appendChild(prompt);
    send = E('button', { type: 'button', class: 'wc-btn wc-primary', text: 'Send to Perchance AI', onclick: () => {
      try {
        if (S.dirty) throw new Error('Build the prompt first to include your changed details.');
        if (H.slug() !== slug || !H.isEdit()) throw new Error('The generator changed. Reopen Skills in its editor.');
        if (typeof H.openPerchanceAI !== 'function') throw new Error('Native AI connection is unavailable. Update the complete Weld userscript.');
        if (H.openPerchanceAI(S.draft) !== true) throw new Error('Perchance did not confirm the AI handoff. Open its helper and try again.');
      } catch (e) { message(e.message || String(e), true); }
    } });
    copy = E('button', { type: 'button', class: 'wc-btn', text: 'Copy prompt', onclick: async () => {
      try {
        const copied = await H.copy(S.draft);
        message(copied === true ? 'Prompt copied.' : 'Clipboard unavailable. Select the instructions and copy them manually.', copied !== true);
      } catch (e) { message(e.message || String(e), true); }
    } });
    const toHelper = E('button', { type: 'button', class: 'wc-btn', text: '→ AI Helper', title: 'Load the prompt into your own AI Helper (Tools → Model chat), to send or multi-run it there',
      onclick: () => {
        try {
          if (S.dirty) throw new Error('Build the prompt first to include your changed details.');
          if (!S.draft.trim()) throw new Error('Build a prompt first.');
          if (typeof H.openAI !== 'function') throw new Error('AI Helper is unavailable. Update the complete Weld userscript.');
          if (H.openAI(S.draft, null, { append: true }) === false) throw new Error('Wait for the current AI request to finish first.');
          message('Loaded into the AI Helper (Tools → Model chat).');
        } catch (e) { message(e.message || String(e), true); }
      } });
    wrap.appendChild(E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } }, [send, toHelper, copy]));
    status = E('div', { role: 'status', 'aria-live': 'polite', style: { marginTop: '10px', fontSize: '12px' } }); wrap.appendChild(status);
    parent.appendChild(wrap); drawList(); drawDetail();
    if (!S.draft) build(); else { ready(); message(S.dirty ? 'Details changed. Select Build prompt to include them.' : 'Your edited prompt is preserved for this page session.'); }
  }
  window.weldSkills = { render };
})();
