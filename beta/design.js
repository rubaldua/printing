'use strict';
/* One design: photos, colours, approval, history, voice notes. Adding, replacing and batch upload. */

const seriesLabel = (s) => s.name + (s.rate_limit != null ? ` (up to ${money(s.rate_limit)})` : '');
function suggestSeries(rate) {
  const a = S.series.filter((s) => s.active && s.rate_limit != null).sort((x, y) => x.rate_limit - y.rate_limit);
  if (!a.length || !(+rate > 0)) return '';
  return (a.find((s) => +rate <= +s.rate_limit) || a[a.length - 1]).id;
}
function seriesOptions(sel, blank) {
  return (blank ? opt('', blank, !sel) : '') + S.series.filter((s) => s.active || s.id === sel).map((s) => opt(s.id, seriesLabel(s), s.id === sel)).join('') + (isMgr() ? opt('__new', '+ New series') : '');
}
// "+ New series" at the end of every series list: an owner or boss adds a series right where one is being chosen.
// Inside a sheet the few fields open under the list; on a page they open as a sheet.
let NEWSER = null;
document.addEventListener('focusin', (e) => { const t = e.target; if (t && t.tagName === 'SELECT' && t.value !== '__new') t.dataset.prev = t.value; });
document.addEventListener('change', (e) => {
  const sel = e.target; if (!sel || sel.tagName !== 'SELECT') return;
  if (sel.value !== '__new') { if (sel.value !== '__newp') sel.dataset.prev = sel.value; return; }
  const prev = sel.dataset.prev != null ? sel.dataset.prev : ((sel.querySelector('option[selected]') || {}).value || '');   // what was chosen before
  const fields = `<label class="f">Series name<input class="ns_name" placeholder="for example 300 series" maxlength="40"></label><label class="f">Rate limit per piece <span class="small mute">(optional)</span><input class="ns_rate" inputmode="decimal" placeholder="for example 12"></label>`;
  if (sel.closest('#sheet')) {
    if (NEWSER) return; const box = document.createElement('div'); box.className = 'newser';
    box.innerHTML = `${fields}<div class="row"><button type="button" class="btn small grow" data-act="newSeriesSave">Add series</button><button type="button" class="btn small line" data-act="newSeriesCancel">Cancel</button></div>`;
    (sel.closest('label') || sel).insertAdjacentElement('afterend', box); NEWSER = { sel, prev, box };
  } else {
    NEWSER = { sel, prev, box: null };
    const keep = NEWSER; sheet(`<h2>New series</h2><div class="newser">${fields}<button class="btn full" data-act="newSeriesSave">Add series</button></div><p class="small mute">The short code is made from the name. Change it later under Settings, Series.</p>`); NEWSER = keep;
  }
  const n = $('.newser .ns_name'); if (n) n.focus();
});
function newSeriesReset() { const n = NEWSER; if (!n) return; NEWSER = null; if (n.box) n.box.remove(); if (document.contains(n.sel) && n.sel.value === '__new') n.sel.value = n.prev; }
ACT.newSeriesCancel = () => newSeriesReset();
ACT.newSeriesSave = (btn) => busy(btn, async () => {
  const n = NEWSER, box = btn.closest('.newser'); if (!n || !box) return;
  const name = $('.ns_name', box).value.trim(), rate = $('.ns_rate', box).value.trim();
  if (!name) throw new Error('Enter the series name.');
  if (rate !== '' && !(+rate > 0)) throw new Error('The rate limit must be a number above 0, or left empty.');
  const r = await rpc('save_series', { p_id: null, p_name: name, p_rate_limit: rate === '' ? null : +rate, p_active: true, p_code: null });
  S.series = await rpc('list_series'); const s = S.series.find((x) => x.id === r.id);
  NEWSER = null; if (n.box) n.box.remove(); else closeSheet();
  if (document.contains(n.sel)) { n.sel.insertBefore(new Option(seriesLabel(s), s.id, true, true), n.sel.querySelector('option[value="__new"]')); n.sel.value = s.id; n.sel.dataset.prev = s.id; n.sel.dispatchEvent(new Event('change', { bubbles: true })); }
  toast('Series added: ' + s.name);
});
// "+ New printing company" at the end of a printer list, the same way: whoever is choosing a printer can add one there.
const canNewPrinter = () => ['owner', 'boss', 'employee'].includes(role()) && !(S.me && S.me.is_test);
function printerOptions(blank, sel) { return opt('', blank, !sel) + S.printers.filter((p) => p.active).map((p) => opt(p.id, p.name, p.id === sel)).join('') + (canNewPrinter() ? opt('__newp', '+ New printing company') : ''); }
async function newPrinter(name) {
  name = String(name || '').trim(); if (!name) throw new Error('Enter the name of the printing company.');
  const r = await rpc('save_printer', { p_id: null, p_name: name, p_contact: null, p_phone: null, p_notes: null, p_active: true, p_code: null });
  S.printers = await rpc('list_printers'); return S.printers.find((x) => x.id === r.id);
}
let NEWPR = null;
document.addEventListener('change', (e) => {
  const sel = e.target; if (!sel || sel.tagName !== 'SELECT' || sel.value !== '__newp') return;
  const prev = sel.dataset.prev != null ? sel.dataset.prev : ((sel.querySelector('option[selected]') || {}).value || '');
  const fields = '<label class="f">Name of the printing company<input class="np_name" placeholder="for example Sharma Printers" maxlength="60"></label>';
  if (sel.closest('#sheet')) {
    if (NEWPR) return; const box = document.createElement('div'); box.className = 'newser';
    box.innerHTML = `${fields}<div class="row"><button type="button" class="btn small grow" data-act="newPrinterSave">Add printing company</button><button type="button" class="btn small line" data-act="newPrinterCancel">Cancel</button></div>`;
    (sel.closest('label') || sel).insertAdjacentElement('afterend', box); NEWPR = { sel, prev, box };
  } else {
    NEWPR = { sel, prev, box: null };
    const keep = NEWPR; sheet(`<h2>New printing company</h2><div class="newser">${fields}<button class="btn full" data-act="newPrinterSave">Add printing company</button></div><p class="small mute">The short code is made from the name. Contact, phone and login are added later under Printers.</p>`); NEWPR = keep;
  }
  const n = $('.newser .np_name'); if (n) n.focus();
});
function newPrinterReset() { const n = NEWPR; if (!n) return; NEWPR = null; if (n.box) n.box.remove(); if (n.sel && document.contains(n.sel) && n.sel.value === '__newp') n.sel.value = n.prev; }
ACT.newPrinterCancel = () => newPrinterReset();
ACT.newPrinterSave = (btn) => busy(btn, async () => {
  const n = NEWPR, box = btn.closest('.newser'); if (!n || !box) return;
  const p = await newPrinter($('.np_name', box).value);
  NEWPR = null; if (n.box) n.box.remove(); else closeSheet();
  if (n.sel && document.contains(n.sel)) { n.sel.insertBefore(new Option(p.name, p.id, true, true), n.sel.querySelector('option[value="__newp"]')); n.sel.value = p.id; n.sel.dataset.prev = p.id; n.sel.dispatchEvent(new Event('change', { bubbles: true })); }
  toast('Printing company added: ' + p.name);
});
function overLimit(seriesId, rate) { const s = S.series.find((x) => x.id === seriesId); return s && s.rate_limit != null && +rate > +s.rate_limit ? s : null; }
function parts(v) {
  const p = [['front', 'Front'], ['back', 'Back'], ['arms', 'Arms'], ['lower', 'Lower']].filter(([k]) => v[k] != null).map(([k, l]) => `<span>${l} ${money(v[k])}</span>`);
  return p.length ? `<div class="parts">${p.join('')}</div>` : '';
}
const localDate = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const CS = { pending: 'Waiting for approval', approved: 'Approved', sent_back: 'Sent back' };

let D = null;      // the design on screen
let DV = null;     // which colour is shown: null = Color 1 (the approved sample), else a colour id
PAGES.design = async (view, args, alive) => {
  setTop('Design', true);
  const d = await rpc('get_design', { p_id: args[0] }); if (!alive()) return;
  if (!D || D.id !== d.id) {
    DV = null; barReset('card');
    // opened from Approvals for a colour: show the colour that is waiting
    if (qOn(d.id) && !d.versions.some((v) => v.status === 'pending')) { const pc = d.colors.find((c) => c.status === 'pending'); if (pc) DV = pc.id; }
  }
  D = d; setTop(d.code, true); drawDesign(view);
};
async function reloadDesign() { D = await rpc('get_design', { p_id: D.id }); if (current === 'design') drawDesign($('#view')); refreshMe(); }
function stripPhotos() { const c = DV && D.colors.find((x) => x.id === DV); return c ? c.photos : D._shown.photos; }

function drawDesign(view) {
  const d = D, staff = !isPrinter();
  const cur = d.versions.find((v) => v.id === d.current_version_id), pend = d.versions.find((v) => v.status === 'pending'), last = d.versions[0];
  const shown = cur || pend || last; d._shown = shown; d._pend = pend; d._cur = cur;
  const col = DV ? d.colors.find((c) => c.id === DV) : null; if (DV && !col) DV = null;
  const photos = stripPhotos(), many = photos.length > 1;
  let h = qNav(d) + bCircle(d) + `<div class="strip ${many ? 'many' : ''}">${photos.map((p, i) => `<div class="shot" data-act="view" data-i="${i}">${img(p.path)}<span class="lab">${AREAS[p.area] || ''}${many ? ` \u00B7 ${i + 1}/${photos.length}` : ''}</span></div>`).join('')}</div>`;

  // colour matchings: Color 1 is the approved sample, the others are added after approval
  const canColor = d.status === 'approved' && canAdd();
  if (d.colors.length || canColor) {
    h += `<div class="chips colors"><button class="chip ${col ? '' : 'on'}" data-act="color" data-id="">Color 1</button>${d.colors.map((c, i) => `<button class="chip ${col === c ? 'on' : ''}" data-act="color" data-id="${c.id}">Color ${i + 2}${c.status === 'pending' ? ' \u00B7 waiting' : c.status === 'sent_back' ? ' \u00B7 sent back' : ''}</button>`).join('')}${canColor ? `<a class="chip add" href="#/color/${d.id}">+ Add colour</a>` : ''}</div>`;
  }
  if (col) {
    const b = [];
    if (col.status === 'pending' && isMgr()) b.push('<button class="btn green grow" data-act="colorDo" data-k="approve">Approve</button>');
    if (col.status === 'pending' && canRequest()) b.push('<button class="btn amber" data-act="colorBack">Send back</button>');
    if (col.status !== 'approved' && isMgr()) b.push('<button class="btn line" data-act="colorDo" data-k="remove">Not selected</button>');
    if (col.status === 'approved' && isMgr()) b.push('<button class="btn line small" data-act="colorRemove">Remove this colour</button>');
    if (col.status === 'sent_back' && canAdd()) b.push(`<a class="btn" href="#/color/${d.id}/${col.id}">Upload this colour again</a>`);
    if (canChange(col)) b.push(`<a class="btn line" href="#/color/${d.id}/${col.id}">Edit</a>`, '<button class="btn line" data-act="peBackColor">Take back</button>');
    h += `<div class="card"><div class="row"><h3 class="grow" style="margin:0">Color ${d.colors.indexOf(col) + 2}</h3><span class="pill ${col.status}">${CS[col.status]}</span></div>
      ${col.status === 'sent_back' && col.review_note ? `<div class="banner bad small" style="margin:10px 0 0"><b>Sent back</b>${esc(col.review_note)}</div>` : ''}
      ${col.note ? `<div class="small" style="margin-top:8px">Note: ${esc(col.note)}</div>` : ''}
      <div class="small mute" style="margin-top:6px">${col.by ? esc(col.by) + ' \u00B7 ' : ''}${fdate(col.created_at)}${col.edited_at ? ' \u00B7 edited ' + ftime(col.edited_at) : ''}</div>
      ${col.status === 'approved' && col.reviewed_by ? `<div class="small mute">Approved by ${esc(col.reviewed_by)}${col.reviewed_at ? ' \u00B7 ' + ftime(col.reviewed_at) : ''}</div>` : ''}
      ${b.length ? `<div class="row wrap" style="margin-top:10px">${b.join('')}</div>` : ''}</div>`;
  }

  // what is happening with this design
  if (d.status === 'sent_back') {
    const sb = d.versions.find((v) => v.status === 'sent_back') || last;
    h += `<div class="banner bad"><b>Sent back for changes</b>${esc(sb.review_note || '')}${sb.changes_by ? `<div class="askedby">${face(sb.changes_by)}<span>Asked by ${esc(sb.changes_by.name)}</span></div>` : ''}${canAdd() ? `<a class="btn small" style="margin-top:10px" href="#/add/${d.id}">Upload corrected design</a>` : ''}</div>`;
  } else if (d.status === 'archived') {
    h += `<div class="banner info"><b>Not selected</b>${esc(last.review_note || 'This design was shown but not selected.')}${isMgr() ? `<br><br><button class="btn small" data-act="selectArchived">Select it for a series</button>` : ''}</div>`;
  } else if (d.status === 'pending' && !isMgr()) {
    h += `<div class="banner warn"><b>Waiting for approval</b>The owner will approve it or send it back.${peMark(pend)}${peButtons(pend)}</div>`;
  } else if (d.status === 'approved' && pend && !isMgr()) {
    h += `<div class="banner warn"><b>New version waiting</b>A replacement has been sent for approval. Until then this one stays.${peMark(pend)}${peButtons(pend)}</div>`;
  } else if (d.status === 'approved' && isPrinter() && d.series) {
    h += `<div class="banner good"><b>Approved for ${esc(d.series)}</b></div>`;
  }

  // approval box: owner and boss decide; an employee who may ask for changes can send it back
  if (pend && (isMgr() || canRequest())) {
    const repl = !!cur, sel = (QUEUE && d.batch_id && QUEUE.series[d.batch_id]) || d.series_id || suggestSeries(pend.total);
    const selChip = isMgr()
      ? `<button type="button" class="selchip" data-act="selSheet">${d.selected ? face(d.selected) : '<span class="face none"><i>\u2013</i></span>'}<span><small>Selected by</small>${esc(d.selected ? d.selected.name : 'No one')}</span></button>`
      : (d.selected ? `<span class="selchip">${face(d.selected)}<span><small>Selected by</small>${esc(d.selected.name)}</span></span>` : '');
    h += `<div class="card" id="review"><div class="row rhead"><h3 class="grow">${repl ? 'Replacement to approve' : 'New design to approve'}</h3>${selChip}</div>${pend.edited_at ? `<div class="small mute" style="margin:-4px 0 8px">Edited ${ftime(pend.edited_at)}</div>` : ''}
      ${repl ? `<div class="small mute">New version from ${esc(pend.by || 'the printer')}. Tap a photo to see it.</div><div class="minis">${pend.photos.map((p, i) => `<button class="mini" data-act="view" data-v="${pend.id}" data-i="${i}">${img(p.thumb)}</button>`).join('')}</div>
        ${pend.total != null ? `<div class="small">Rate: <b>${money(pend.total)}</b>${cur.total != null ? ` (now ${money(cur.total)})` : ''}</div>${parts(pend)}` : ''}
        ${pend.changes_by ? `<div class="askedby">${face(pend.changes_by)}<span>Changes asked by ${esc(pend.changes_by.name)}</span></div>` : ''}` : ''}
      ${pend.note ? `<div class="small" style="margin:8px 0">Note: ${esc(pend.note)}</div>` : ''}
      ${d.ref ? `<div class="refrow"><button type="button" class="mini" data-act="viewRef">${img(d.ref.thumb)}</button><span>Market photo this sample was made from<br><span class="mute">${esc(d.ref.trip || '')}</span></span></div>` : ''}
      ${isMgr() ? `<label class="f" style="margin-top:10px">Series<select id="r_series">${seriesOptions(sel, 'Decide later (series pending)')}</select></label><div id="r_exc"></div>` : ''}
      ${isMgr() ? '<button class="btn green full" data-act="approve">Approve</button>' : ''}
      <div class="row" style="margin-top:10px">${canRequest() ? '<button class="btn amber soft grow" data-act="sendBack">Send back</button>' : ''}${isMgr() ? '<button class="btn line grow" data-act="reject">Not selected</button>' : ''}</div>
      ${isMgr() && !repl && !d.ref && SRV() >= 20 ? '<button class="btn line full" data-act="toDispatch" style="margin-top:10px">Move to Dispatch</button>' : ''}</div>`;
  }

  if (d.status === 'approved' && !d.series_id && !pend) {
    h += ['owner', 'boss', 'employee'].includes(role())
      ? `<div class="card" id="nsbox"><h3>Series pending</h3><div class="small mute" style="margin-bottom:8px">Approved without a series. It enters the Library once a series is chosen.</div><div class="row"><select id="d_series" class="grow">${seriesOptions('', 'Choose series')}</select><button class="btn" data-act="setSeriesOne">Set series</button></div></div>`
      : `<div class="banner good"><b>Approved</b>The series will be shown once Dua Garments chooses it.</div>`;
  }
  // details
  const exc = staff && d.exception;
  h += `<div class="card"><div class="row"><div class="grow">${shown.total != null ? `<div class="rate">${money(shown.total)} <span class="small mute" style="font-weight:400">per piece</span></div>${parts(shown)}` : '<div class="mute">No rate entered</div>'}</div><span class="pill ${d.status}">${STATUS[d.status]}</span></div>
    <dl class="kv" style="margin:12px 0 0">
      <dt>Series</dt><dd>${d.series ? esc(d.series) : `<span class="mute">${d.status === 'approved' ? 'Series pending' : (isPrinter() ? 'Shown after approval' : 'Not set yet')}</span>`}${exc ? ' <span class="pill exc">Exception</span>' : ''}</dd>
      ${d.family.length ? `<dt>Also used in</dt><dd class="alsoin">${d.family.map((c) => `<a href="#/design/${c.id}">${esc(c.series || c.code)}</a>`).join(', ')}</dd>` : ''}
      ${staff ? `<dt>Printer</dt><dd><a href="#/printer/${d.printer_id}">${esc(d.printer)}</a></dd>` : ''}
      <dt>Received on</dt><dd>${fdate(d.received_on)}</dd>
      <dt>Selected by</dt><dd>${d.selected ? `<span class="who">${face(d.selected)}${esc(d.selected.name)}</span>` : '<span class="mute">No one</span>'}</dd>
      ${staff && d.created_by ? `<dt>Uploaded by</dt><dd>${esc(d.created_by)}</dd>` : ''}
      ${staff && d.approved_by ? `<dt>Approved by</dt><dd>${esc(d.approved_by)}<span class="small mute"> \u00B7 ${ftime(d.approved_at)}</span></dd>` : ''}
      ${d.tags.length ? `<dt>Tags</dt><dd>${d.tags.map((t) => `<span class="pill">${esc(t)}</span>`).join(' ')}</dd>` : ''}
      ${shown.note ? `<dt>Note</dt><dd>${esc(shown.note)}</dd>` : ''}
      ${d.ref ? `<dt>Reference</dt><dd>${staff ? `<a href="#/mphoto/${d.ref.photo_id}">Market photo \u00B7 ${esc(d.ref.trip || '')}</a>` : `<span class="refrow"><button type="button" class="mini" data-act="viewRef">${img(d.ref.thumb)}</button><span>Made from a request<br><span class="mute">Tap the photo to see it</span></span></span>`}</dd>` : ''}
      ${d.parent ? `<dt>Copy of</dt><dd><a href="#/design/${d.parent.id}">${esc(d.parent.code)}</a> \u00B7 ${d.copy_mode === 'as_is' ? 'as it is' : 'with changes'}</dd>` : ''}
    </dl></div>`;

  // actions. Printers get no replace button: they upload again only when a design is sent back.
  const acts = [];
  if (d.status === 'approved' && canRequest()) acts.push('<button class="btn soft" data-act="askChanges">Ask for changes</button>');
  if (d.status === 'approved' && staff && canAdd() && !pend) acts.push(`<a class="btn soft" href="#/add/${d.id}">Replace design</a>`);
  if (d.status === 'approved' && d.series_id && isMgr()) acts.push('<button class="btn soft" data-act="copySheet">Use in another series</button>');
  if (isMgr()) acts.push('<button class="btn soft" data-act="editSheet">Edit details</button>');
  if (isMgr()) acts.push('<button class="btn soft" data-act="deleteSheet" style="color:var(--red)">Delete</button>');
  if (acts.length) h += `<div class="card"><div class="acts">${acts.join('')}</div></div>`;

  // voice notes
  if (d.voice.length || canVoice()) {
    h += `<div class="card" id="voice"><h3>Voice notes</h3><div id="vlist">${voiceList()}</div>
      ${canVoice() ? barHtml('card', 'send') : ''}</div>`;
  }

  // history of versions
  if (d.versions.length > 1) {
    const VS = { approved: 'Current', pending: 'Waiting', sent_back: 'Sent back', rejected: 'Not selected', superseded: 'Old version', withdrawn: 'Withdrawn' };
    const RV = { approved: 'Approved by', superseded: 'Approved by', sent_back: 'Sent back by', rejected: 'Not selected by' };
    h += `<div class="card"><h3>History</h3><div class="list hist incard">${d.versions.map((v) => `
      <div class="item" data-act="view" data-v="${v.id}" data-i="0"><div class="th">${img(v.photos[0] && v.photos[0].thumb)}</div><div class="grow"><div class="t">Version ${v.no}${v.total != null ? ' \u00B7 ' + money(v.total) : ''}</div>
      <div class="s">${VS[v.status]} \u00B7 ${fdate(v.created_at)}${v.by ? ' \u00B7 ' + esc(v.by) : ''}</div>${v.review_note ? `<div class="s">"${esc(v.review_note)}"${v.changes_by ? ' \u00B7 asked by ' + esc(v.changes_by.name) : ''}</div>` : ''}
      ${v.reviewed_by && RV[v.status] ? `<div class="s">${RV[v.status]} ${esc(v.reviewed_by)}${v.reviewed_at ? ' \u00B7 ' + ftime(v.reviewed_at) : ''}</div>` : ''}</div><span class="go">\u203A</span></div>`).join('')}</div></div>`;
  }
  if (d.activity.length) {
    h += `<details class="card"><summary class="bold">Activity (${d.activity.length})</summary><div class="log" style="margin-top:8px">${d.activity.map((a) => `<div><b>${esc(a.action)}</b>${a.detail ? ' \u00B7 ' + esc(a.detail) : ''}<br><span class="mute">${ftime(a.at)}${a.by ? ' \u00B7 ' + esc(a.by) : ''}</span></div>`).join('')}</div></details>`;
  }
  view.innerHTML = h + bBar(d); hydrate(view);
  const rs = $('#r_series'); if (rs) { const upd = () => { const o = pend.total != null && overLimit(rs.value, pend.total); $('#r_exc').innerHTML = o ? `<div class="banner bad small">Rate ${money(pend.total)} is above the ${esc(o.name)} limit of ${money(o.rate_limit)}. It will be marked as an exception.</div>` : ''; }; rs.onchange = upd; upd(); }
  barSetup('card');
}

ACT.view = (el) => {
  let ph; if (el.dataset.v) { const v = D.versions.find((x) => x.id === el.dataset.v); ph = v && v.photos; } else ph = stripPhotos();
  if (ph && ph.length) openViewer(ph.map((p) => p.path), +el.dataset.i || 0);
};
ACT.color = (el) => { DV = el.dataset.id || null; drawDesign($('#view')); window.scrollTo(0, 0); };
ACT.colorDo = (btn) => busy(btn, async () => {
  const k = btn.dataset.k, inSheet = !$('#sheet').hidden, r = await rpc('review_color', { p_color: DV, p_action: k, p_note: null });
  if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { });
  if (k === 'remove') DV = null;
  closeSheet(); if (inSheet) await settle(); toast(k === 'approve' ? 'Colour approved' : 'Colour removed'); await afterDecision();
});
ACT.colorRemove = () => sheet(`<h2>Remove this colour?</h2><p class="mute">Its photos are removed for everyone. This cannot be undone.</p><button class="btn red full" data-act="colorDo" data-k="remove">Remove colour</button><button class="btn line full" style="margin-top:8px" data-act="closeSheet">Keep it</button>`);
ACT.approve = (btn) => busy(btn, async () => {
  const s = val('r_series');
  await rpc('review_version', { p_version: D._pend.id, p_action: 'approve', p_series: s || null, p_note: null, p_boss: null, p_later: !s });
  if (QUEUE && D.batch_id && s) QUEUE.series[D.batch_id] = s;
  toast(s ? 'Approved' : 'Approved. Series pending.'); await loadLookups(); await afterDecision();
});

// Send back (a waiting design, the approved design, or a colour): who asked, and what to change in writing or as a voice note
const SB = { kind: 'version', id: null, voiced: false };
const settle = () => new Promise((r) => setTimeout(r, 90));   // lets a closing sheet finish before the page moves on
function openSendBack(kind, id, title, hint) {   // kind: 'version', 'color', or 'many' (id is then the list of ticked designs)
  barReset('sheet'); SB.kind = kind; SB.id = id; SB.voiced = false; SB.sent = new Set();
  sheet(`<h2>${title}</h2>${hint ? `<p class="mute small">${hint}</p>` : ''}
    ${kind !== 'color' ? `<div class="small mute" style="margin-bottom:6px">Who asked for the changes?</div>${facePicker('sb_boss', 'me')}` : ''}
    <label class="f" style="margin-top:12px">What should be changed?<textarea id="sb_note" placeholder="Write it here, or record a voice note below"></textarea></label>
    ${barHtml('sheet', 'attach')}<button class="btn amber full" style="margin-top:14px" data-act="sendBackGo">Send back</button>`);
  barSetup('sheet'); hydrate($('#sheet'));
}
ACT.sendBack = () => openSendBack('version', D._pend.id, 'Send back');
ACT.askChanges = () => openSendBack('version', D.current_version_id, 'Ask for changes', 'The design leaves the Library until the corrected one is approved. The printer gets an alert.');
ACT.colorBack = () => openSendBack('color', DV, 'Send this colour back');
window.onSheetClose = () => { if (R.owner === 'sheet' && R.state !== 'idle') recStop(false); if (PV.bar === 'sheet' && PV.audio) PV.audio.pause(); };
ACT.sendBackGo = (btn) => busy(btn, async () => {
  const boss = SB.kind !== 'color' ? faceVal('sb_boss') : null, text = val('sb_note'), clip = barClip('sheet');
  if (SB.kind !== 'color' && !boss) throw new Error('Choose who asked for the changes.');
  if (R.state !== 'idle') throw new Error('Finish the recording first.');
  if (!text && !clip && !SB.voiced) throw new Error('Write what should be changed, or record a voice note.');
  if (clip && SB.kind === 'many') { for (const id of SB.id) { if (SB.sent.has(id)) continue; await uploadClip(Object.assign({}, clip, { path: null }), id, true); SB.sent.add(id); } SB.voiced = true; barClear('sheet'); }   // each design gets its own copy of the note; a second try does not send it twice
  else if (clip) { await uploadClip(clip, D.id, true); SB.voiced = true; barClear('sheet'); }
  const note = text || 'See the voice note.';
  if (SB.kind === 'many') { const r = await rpc('review_many', { p_designs: SB.id, p_action: 'send_back', p_series: null, p_later: false, p_note: note, p_boss: boss }); return bFinish(r.done + ' sent back'); }
  if (SB.kind === 'version') await rpc('review_version', { p_version: SB.id, p_action: 'send_back', p_series: null, p_note: note, p_boss: boss });
  else await rpc('review_color', { p_color: SB.id, p_action: 'send_back', p_note: note });
  closeSheet(); await settle(); toast('Sent back'); await loadLookups(); await afterDecision();
});

// ------------------------------------------------------------------ going through the approvals one after another
function qNav(d) {
  if (!qOn(d.id)) return ''; const i = QUEUE.ids.indexOf(d.id), n = QUEUE.ids.length;
  return `<div class="qnav"><button data-act="qStep" data-d="-1" ${i ? '' : 'disabled'} aria-label="Previous">\u2039</button><span>${i + 1} of ${n} to approve</span><button data-act="qStep" data-d="1" ${i < n - 1 ? '' : 'disabled'} aria-label="Next">\u203A</button></div>`;
}
function qGo(i) { const id = QUEUE && QUEUE.ids[i]; if (!id || (D && id === D.id)) return; history.replaceState(null, '', '#/design/' + id); return route(); }
ACT.qStep = (el) => { if (D && qOn(D.id)) qGo(QUEUE.ids.indexOf(D.id) + (+el.dataset.d)); };
function qAdvance() {
  const i = QUEUE.ids.indexOf(D.id); if (i >= 0) QUEUE.ids.splice(i, 1);
  if (BSEL) BSEL.ids.delete(D.id);   // decided by itself: no longer among the ticked
  if (!QUEUE.ids.length) { QUEUE = null; history.replaceState(null, '', '#/approvals'); route(); return; }
  qGo(Math.min(Math.max(i, 0), QUEUE.ids.length - 1));
}
// after approve / send back / not selected: stay if this design still has something waiting, else open the next one
async function afterDecision() {
  if (!qOn(D.id)) return reloadDesign();
  const d = await rpc('get_design', { p_id: D.id }), pv = d.versions.some((v) => v.status === 'pending'), pc = d.colors.find((c) => c.status === 'pending');
  refreshMe();
  if (pv || pc) { D = d; DV = !pv && pc ? pc.id : (DV && d.colors.some((c) => c.id === DV) ? DV : null); if (current === 'design') drawDesign($('#view')); return; }
  qAdvance();
}
// Several designs of a batch decided together (owner, boss). On an opened design a circle at the top left ticks it, and swiping goes on.
const bCan = (d) => isMgr() && SRV() >= 21 && !!d.batch_id && d.status === 'pending' && !!d._pend && qOn(d.id);
const bOn = (d) => !!(BSEL && BSEL.batch === d.batch_id && BSEL.ids.has(d.id));
const bCircle = (d) => (bCan(d) ? `<button type="button" class="bpick${bOn(d) ? ' on' : ''}" data-act="bPick" aria-label="Tick this design"><i>${bOn(d) ? '\u2713' : ''}</i><span>${BSEL && BSEL.batch === d.batch_id ? BSEL.ids.size : 0}</span></button>` : '');
const bBar = (d) => { const n = bCan(d) && BSEL && BSEL.batch === d.batch_id ? BSEL.ids.size : 0; return n ? `<div class="bbar"><b>${n} selected</b><div class="row bacts"><button class="btn green" data-act="bApprove">Approve</button><button class="btn amber soft" data-act="bBack">Send back</button><button class="btn line" data-act="bReject">Not selected</button></div></div>` : ''; };
const bBarDraw = () => { const old = $('.bbar'); if (old) old.remove(); if (current === 'design' && D) { const h = bBar(D); if (h) $('#view').insertAdjacentHTML('beforeend', h); } };
ACT.bPick = (el) => {
  const d = D; if (!d || !bCan(d)) return;
  if (!BSEL || BSEL.batch !== d.batch_id) BSEL = { batch: d.batch_id, ids: new Set() };
  const on = !BSEL.ids.has(d.id); if (on) BSEL.ids.add(d.id); else BSEL.ids.delete(d.id);
  el.classList.toggle('on', on); $('i', el).textContent = on ? '\u2713' : ''; $('span', el).textContent = BSEL.ids.size; buzz(10); bBarDraw();
};
const bIds = () => (BSEL ? [...BSEL.ids] : []);
async function bFinish(msg) {   // after a decision on the ticked designs: back to Approvals with nothing ticked
  closeSheet(); await settle(); toast(msg); BSEL = null; await loadLookups(); refreshMe();
  if (current === 'approvals') { tickOff(); return bRedraw(); }
  TICK = null; history.back();
}
ACT.bApprove = (btn) => {
  const ids = bIds(); if (!ids.length) return; const box = BSEL && $('#bs_' + BSEL.batch);
  if (box && current === 'approvals') return busy(btn, async () => { const s = box.value; const r = await rpc('review_many', { p_designs: ids, p_action: 'approve', p_series: s || null, p_later: !s, p_note: null, p_boss: null }); await bFinish(r.done + (s ? ' approved' : ' approved. Series pending.')); });
  const pre = (QUEUE && BSEL && QUEUE.series[BSEL.batch]) || (D && D.series_id) || '';
  sheet(`<h2>Approve ${ids.length} ${ids.length === 1 ? 'design' : 'designs'}</h2><label class="f">Series for the ticked ones<select id="ba_series">${seriesOptions(pre, 'Decide later (series pending)')}</select></label><button class="btn green full" data-act="bApproveGo">Approve</button>`);
};
ACT.bApproveGo = (btn) => busy(btn, async () => { const s = val('ba_series'); const r = await rpc('review_many', { p_designs: bIds(), p_action: 'approve', p_series: s || null, p_later: !s, p_note: null, p_boss: null }); await bFinish(r.done + (s ? ' approved' : ' approved. Series pending.')); });
ACT.bBack = () => { const ids = bIds(); if (ids.length) openSendBack('many', ids, `Send back ${ids.length} ${ids.length === 1 ? 'design' : 'designs'}`, 'What you write or say here goes to every ticked design.'); };
ACT.bReject = () => { const ids = bIds(); if (ids.length) sheet(`<h2>Not selected</h2><p class="mute">The ${ids.length} ticked ${ids.length === 1 ? 'design goes' : 'designs go'} to the Archive. You can select them later.</p><label class="f">Reason (optional)<textarea id="br_note"></textarea></label><button class="btn full" data-act="bRejectGo">Mark as not selected</button>`); };
ACT.bRejectGo = (btn) => busy(btn, async () => { const r = await rpc('review_many', { p_designs: bIds(), p_action: 'reject', p_series: null, p_later: false, p_note: val('br_note') || null, p_boss: null }); await bFinish(r.done + ' marked as not selected'); });

// A waiting upload can be changed or taken back by its printing company, or by the login that sent it (server build 21)
const canChange = (x) => SRV() >= 21 && canAdd() && !!x && x.status === 'pending' && (isPrinter() || !!x.mine);
const peMark = (x) => (x && x.edited_at ? `<div class="small" style="margin-top:4px">Edited ${ftime(x.edited_at)}</div>` : '');
const peButtons = (x) => (canChange(x) ? '<div class="row" style="margin-top:10px;gap:8px"><button class="btn small" data-act="peEdit">Edit</button><button class="btn small line" data-act="peBack">Take back</button></div>' : '');
let PE = null;   // the waiting version being changed: items are { area, keep: { path, thumb_path } } for a photo it has, { area, p } for a new one
const peTiles = () => PE.items.map((x, i) => `<div class="dslot has">${x.keep ? img(x.keep.thumb_path) : `<img src="${x.p.url}" alt="">`}<span role="button" data-act="peArea" data-i="${i}">${AREAS[x.area] || 'Front'}</span><button type="button" class="x" data-act="peDrop" data-i="${i}" aria-label="Remove">\u2715</button></div>`).join('')
  + (PE.items.length < 12 ? '<button type="button" class="dslot" data-act="pePick"><b>+</b><span>Add photos</span></button>' : '');
const peDraw = () => { const el = $('#pe_ph'); if (el) { el.innerHTML = peTiles(); hydrate(el); } };
ACT.peEdit = () => {
  const d = D, v = d && d._pend; if (!canChange(v)) return;
  const first = !d.current_version_id && d.versions.length === 1, staff = !isPrinter(), ser = first && (staff ? S.series.filter((s) => s.active || s.id === d.series_id) : (S.pseries || []));
  PE = { id: d.id, code: d.code, first, items: v.photos.map((p) => ({ area: p.area, keep: { path: p.path, thumb_path: p.thumb } })) };
  const rv = (k) => (v[k] != null ? v[k] : ''), anyPart = ['front', 'back', 'arms', 'lower'].some((k) => v[k] != null);
  sheet(`<h2>Change ${esc(d.code)}</h2><p class="small mute">It is still waiting for approval, so you can correct it. Nobody is notified again.</p>
    <div class="flab">Photos <span class="small mute">(tap the name on a photo to change it)</span></div><div class="dslots" id="pe_ph"></div>
    ${first && ser.length ? `<label class="f" style="margin-top:12px">Series${staff ? '' : ' <span class="small mute">(optional)</span>'}<select id="pe_series">${opt('', staff ? 'Decide later (series pending)' : 'Not sure, Dua Garments will decide', !d.series_id)}${ser.map((x) => opt(x.id, x.name, x.id === d.series_id)).join('')}</select></label>` : ''}
    ${first ? `<div class="small mute" style="margin:12px 0 6px">Selected by</div>${facePicker('pe_boss', d.selected && d.selected.id, 'No one')}` : ''}
    <h3 style="margin-top:14px">Rate per piece <span class="small mute" style="font-weight:400">(optional)</span></h3>
    <div class="rates">${[['front', 'Front'], ['back', 'Back'], ['arms', 'Arms'], ['lower', 'Lower']].map(([k, l]) => `<label class="f">${l}<input id="pe_${k}" inputmode="decimal" value="${rv(k)}"></label>`).join('')}</div>
    <div class="total"><span class="bold">Total</span><input id="pe_total" inputmode="decimal" value="${v.total != null ? v.total : ''}" ${anyPart ? 'readonly' : ''} placeholder="-"></div>
    <label class="f">Note (optional)<textarea id="pe_note">${esc(v.note || '')}</textarea></label>
    <button class="btn full" data-act="peSave">Save</button>`);
  const recalc = () => { const vals = ['front', 'back', 'arms', 'lower'].map((k) => val('pe_' + k)), any = vals.some((x) => x !== ''), tot = $('#pe_total'); if (any) { tot.readOnly = true; const sum = vals.reduce((s, x) => s + (parseFloat(x) || 0), 0); tot.value = sum ? String(Math.round(sum * 100) / 100) : ''; } else tot.readOnly = false; };
  $$('#sheet .rates input').forEach((i) => { i.oninput = recalc; });
  peDraw(); hydrate($('#sheet'));
};
ACT.peArea = (el) => { const x = PE && PE.items[+el.dataset.i]; if (!x) return; const k = Object.keys(AREAS); x.area = k[(k.indexOf(x.area) + 1) % k.length]; el.textContent = AREAS[x.area]; };
ACT.peDrop = (el) => { if (!PE) return; if (PE.items.length < 2) return toast('Keep at least one photo.', true); const x = PE.items.splice(+el.dataset.i, 1)[0]; if (x && x.p) dispFree(x.p); peDraw(); };
ACT.pePick = () => {
  let inp = $('#pepick'); if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.id = 'pepick'; inp.hidden = true; document.body.appendChild(inp); }
  inp.onchange = async () => {
    const st = PE, room = st ? 12 - st.items.length : 0, shots = await filesToShots([...inp.files].slice(0, Math.max(room, 0))); inp.value = '';
    if (!st || st !== PE) { shots.forEach(dispFree); return; } if (!shots.length) return toast('Could not open this photo.', true);
    shots.forEach((p) => st.items.push({ area: 'front', p })); peDraw();
  };
  inp.click();
};
ACT.peSave = (btn) => busy(btn, async () => {
  const st = PE; if (!st) return; const items = st.items.slice(); if (!items.length) throw new Error('Keep at least one photo.');
  const rates = {}; ['front', 'back', 'arms', 'lower', 'total'].forEach((k) => { const x = val('pe_' + k); if (x !== '') rates[k] = x; });
  if (Object.values(rates).some((x) => isNaN(parseFloat(x)) || !/^\d+(\.\d+)?$/.test(String(x).trim()))) throw new Error('Rates must be numbers only.');
  const details = st.first ? Object.assign({ boss: faceVal('pe_boss') || '' }, $('#pe_series') ? { series: val('pe_series') || '' } : {}) : null, note = val('pe_note') || null;
  const fresh = items.filter((x) => !x.keep), total = fresh.length, kept = (x) => ({ area: x.area, path: x.keep.path, thumb_path: x.keep.thumb_path });
  const args = (photos) => ({ p_design: st.id, p_rates: rates, p_note: note, p_photos: photos, p_details: details });
  const clean = (r) => { if (r && r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { }); };   // the files this version no longer uses
  const done = async (msg) => { fresh.forEach((x) => dispFree(x.p)); if (PE === st) PE = null; const here = document.contains(btn); toast(msg); if (here) { closeSheet(); await settle(); } if (current === 'design' && D && D.id === st.id && $('#sheet').hidden) await reloadDesign(); };
  if (!total) { clean(await rpc('pending_edit', args(items.map(kept)))); return done('Saved'); }
  if (NUPOK()) {   // the Android app takes the job and finishes it with the app closed
    const j = nJob(`Change of ${st.code}`, 'version', { design: st.id }), photos = items.map((x) => { if (x.keep) return kept(x); const ph = nShot(j, x.p); return { area: x.area, path: ph.path, thumb_path: ph.thumb_path }; });
    nRpc(j, 'pending_edit', args(photos));
    let took = false; try { took = await nSend(btn, j, () => { }); } finally { if (document.contains(btn)) btn.textContent = 'Save'; }
    if (took) return done(HANDED);
  }
  try {
    await upRun(btn, total, async (job) => {
      const up = new Map();
      for (let i = 0; i < total; i++) { job.tick(i, `Uploading photo ${i + 1} of ${total}...`); up.set(fresh[i], await uploadShot(fresh[i].p)); }
      job.tick(total, 'Saving...');
      clean(await within(UP.limit.save, rpc('pending_edit', args(items.map((x) => (x.keep ? kept(x) : { area: x.area, path: up.get(x).path, thumb_path: up.get(x).thumb_path }))))));
    }, () => { });
  } finally { if (document.contains(btn)) btn.textContent = 'Save'; }
  await done('Saved');
});
// take it back: a new design goes altogether; a corrected upload, a replacement or a colour only drops what was waiting
const peBackSheet = (what, act) => sheet(`<h2>Take it back?</h2><p class="mute">${what}</p><div class="row" style="gap:8px"><button class="btn line grow" data-act="closeSheet">Keep it</button><button class="btn red grow" data-act="${act}">Take back</button></div>`);
ACT.peBack = () => { const d = D; if (!d || !canChange(d._pend)) return; peBackSheet(!d.current_version_id && d.versions.length === 1 ? 'The design and its photos are removed. Nobody at Dua Garments will see it any more. You can send it again later.' : 'Only the upload that is waiting is removed. The design goes back to how it was before.', 'peBackGo'); };
ACT.peBackColor = () => peBackSheet('This colour and its photos are removed. You can add it again later.', 'peBackColorGo');
const peBackDo = async (color) => {
  const d = D, r = await rpc('pending_takeback', { p_design: d.id, p_color: color || null });
  if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { });
  closeSheet(); await settle(); toast('Taken back.'); refreshMe();
  if (r.deleted) { history.replaceState(null, '', isPrinter() ? '#/mine' : home()); return route(); }
  if (color) DV = null;
  await reloadDesign();
};
ACT.peBackGo = (btn) => busy(btn, () => peBackDo(null));
ACT.peBackColorGo = (btn) => busy(btn, () => peBackDo(DV));

// Move to Dispatch (owner, boss): a printer sent a lot's colour photos for approval instead of entering them in Dispatch
let MV = null;
const mvDraw = () => { const el = $('#mv_ph'); if (el) { el.innerHTML = MV.photos.map((p, i) => `<div role="button" tabindex="0" class="dslot pick${p.color ? ' on' : ''}" data-act="mvPick" data-i="${i}">${img(p.thumb)}<span>${p.color ? 'Colour ' + p.color : 'Not used'}</span></div>`).join(''); hydrate(el); } };
ACT.toDispatch = (btn) => busy(btn, async () => {
  const o = await rpc('dispatch_move_options', { p_design: D.id });
  const lot = (String(o.note || '').match(/^\s*(?:lot)?\s*(?:no\.?|number)?\s*[:#-]?\s*([A-Za-z]{0,3}[- ]?\d[\w\/ -]{0,15}?)\s*$/i) || [])[1] || '';
  MV = { id: D.id, photos: o.photos.map((p, i) => ({ ...p, color: i < 3 ? i + 1 : 0 })) };
  sheet(`<h2>Move to Dispatch</h2><p class="small mute">For a lot that was sent for approval by mistake. Type its lot number and check the colours.</p>
    <label class="f">Lot number<input id="mv_lot" maxlength="20" autocomplete="off" autocapitalize="characters" placeholder="for example 245" value="${esc(lot)}"></label>
    <div class="flab">Photos of the colour matchings <span class="small mute">(tap a photo to use it or take it out)</span></div><div class="dslots" id="mv_ph"></div>
    <p class="small mute" style="margin-top:10px">It leaves Approvals and shows in Dispatch under ${esc(o.printer || 'the printer')}, on the day it was sent. The printer is told.</p>
    <button class="btn full" data-act="mvGo">Move to Dispatch</button>`);
  mvDraw();
});
ACT.mvPick = (el) => {
  const p = MV.photos[+el.dataset.i]; if (!p) return;
  if (p.color) p.color = 0;
  else { const free = [1, 2, 3].find((c) => !MV.photos.some((x) => x.color === c)); if (!free) return toast('Three photos at most. Tap one to take it out first.', true); p.color = free; }
  mvDraw();
};
ACT.mvGo = (btn) => busy(btn, async () => {
  const lot = val('mv_lot'), used = MV.photos.filter((p) => p.color);
  if (!lot) return toast('Enter the lot number.', true);
  if (!used.length) return toast('Choose at least one photo.', true);
  const r = await rpc('dispatch_move', { p_design: MV.id, p_lot: lot, p_photos: used.map((p) => ({ color: p.color, path: p.path })) });
  if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { });
  closeSheet(); toast('Moved to Dispatch as Lot ' + r.lot + '.'); await loadLookups(); refreshMe();
  const gone = [...new Set(used.map((p) => p.design_id))];
  if (QUEUE) QUEUE.ids = QUEUE.ids.filter((id) => id === D.id || !gone.includes(id));   // the other designs of the batch that went into the lot
  await settle();
  if (!gone.includes(D.id)) return reloadDesign();
  if (qOn(D.id)) return qAdvance();
  history.replaceState(null, '', '#/approvals'); route();
});
PSWIPE.design = {   // swiping from one design to the next while going through Approvals
  on: () => !!D && qOn(D.id),
  peek: (dir) => { const id = QUEUE.ids[QUEUE.ids.indexOf(D.id) + dir]; return id ? { path: QUEUE.thumbs && QUEUE.thumbs[id] } : null; },
  go: (dir) => qGo(QUEUE.ids.indexOf(D.id) + dir),
  skip: '.chips, .recbar, .vn, .faces, .minis, .qnav, .bbar, input, textarea, select',
};
ACT.selSheet = () => { sheet(`<h2>Selected by</h2>${facePicker('ss_boss', D.selected && D.selected.id, 'No one')}<button class="btn full" style="margin-top:14px" data-act="selGo">Save</button>`); hydrate($('#sheet')); };
ACT.selGo = (btn) => busy(btn, async () => { await rpc('set_selected', { p_id: D.id, p_boss: faceVal('ss_boss') }); closeSheet(); toast('Saved'); await reloadDesign(); });
ACT.reject = () => sheet(`<h2>Not selected</h2><p class="mute">${D._cur ? 'The new version will be dropped. The current design stays as it is.' : 'The design goes to the Archive. You can select it later.'}</p><label class="f">Reason (optional)<textarea id="rj_note"></textarea></label><button class="btn full" data-act="rejectGo">Mark as not selected</button>`);
ACT.rejectGo = (btn) => busy(btn, async () => {
  await rpc('review_version', { p_version: D._pend.id, p_action: 'reject', p_series: null, p_note: val('rj_note') || null, p_boss: null });
  closeSheet(); await settle(); toast('Marked as not selected'); await afterDecision();
});
ACT.selectArchived = () => { const v = D.versions[0]; sheet(`<h2>Select for a series</h2><label class="f">Series<select id="sa_series">${seriesOptions(suggestSeries(v.total), 'Decide later (series pending)')}</select></label><button class="btn green full" data-act="selectArchivedGo">Approve</button>`); };
ACT.selectArchivedGo = (btn) => busy(btn, async () => {
  const s = val('sa_series');
  await rpc('review_version', { p_version: D.versions[0].id, p_action: 'approve', p_series: s || null, p_note: null, p_boss: null, p_later: !s });
  closeSheet(); toast('Approved'); await loadLookups(); await reloadDesign();
});
let CPM = null;   // the designs ticked in the Library, when the sheet is for several of them
ACT.copySheet = () => copyForm(null);
function copyForm(ids) {
  CPM = ids; barReset('sheet');
  const used = ids ? [] : D.family.map((f) => f.series), free = S.series.filter((s) => s.active && (ids || (s.id !== D.series_id && !used.includes(s.name))));
  sheet(`<h2>Use in another series</h2><p class="mute small">${ids ? `The ${ids.length} ${ids.length === 1 ? 'design stays where it is' : 'designs stay where they are'}. A linked copy of each is made in the series you pick. A design that is already in that series is left out. Colours are not copied.` : `${esc(D.code)} stays in ${esc(D.series)}. A linked copy is made in the series you pick. Colours are not copied.`}</p>
  <label class="f">Series for the copy<select id="cp_series">${opt('', 'Choose series', true)}${free.map((s) => opt(s.id, seriesLabel(s))).join('')}</select></label>
  <label class="check"><input type="radio" name="cp_mode" value="as_is" checked> As it is</label>
  <label class="check"><input type="radio" name="cp_mode" value="with_changes"> With changes</label>
  <div id="cp_changes" hidden><div class="banner info small" style="margin-top:8px">The copy goes to the printer as "Sent back". It enters the Library once the changed sample is approved.</div>
    <div class="small mute" style="margin-bottom:6px">Who asked for the changes?</div>${facePicker('cp_boss', 'me')}
    <label class="f" style="margin-top:12px">What to remove or add<textarea id="cp_note" placeholder="Write it here, or record a voice note below"></textarea></label>${barHtml('sheet', 'attach')}</div>
  <div id="cp_plain"><label class="f">Note (optional)<textarea id="cp_note2"></textarea></label></div>
  <button class="btn full" style="margin-top:14px" data-act="copyGo">${ids && ids.length > 1 ? `Make ${ids.length} copies` : 'Make the copy'}</button>`);
  const sync = () => { const ch = $('input[name=cp_mode]:checked').value === 'with_changes'; $('#cp_changes').hidden = !ch; $('#cp_plain').hidden = ch; };
  $$('input[name=cp_mode]').forEach((r) => { r.onchange = sync; }); sync(); barSetup('sheet'); hydrate($('#sheet'));
}
ACT.copyGo = (btn) => busy(btn, async () => {
  const mode = $('input[name=cp_mode]:checked').value, ch = mode === 'with_changes', clip = ch ? barClip('sheet') : null, series = val('cp_series');
  if (!series) throw new Error('Choose a series for the copy.');
  let note = ch ? val('cp_note') : val('cp_note2'), boss = null;
  if (ch) {
    boss = faceVal('cp_boss'); if (!boss) throw new Error('Choose who asked for the changes.');
    if (R.state !== 'idle') throw new Error('Finish the recording first.');
    if (!note && !clip) throw new Error('Say what to change, in writing or as a voice note.');
    if (!note) note = 'See the voice note.';
  }
  if (CPM) {   // several designs from the Library: each printing company is told once
    const r = await rpc('copy_many', { p_ids: CPM, p_series: series, p_mode: mode, p_note: note || null, p_boss: boss });
    let voiceOk = true; if (clip) for (const id of r.ids) { if (!(await attachVoice(Object.assign({}, clip, { path: null }), id))) voiceOk = false; }   // each copy gets its own voice note
    barReset('sheet'); closeSheet(); await settle(); await loadLookups(); libOff();
    const k = r.skipped.length, left = k ? ` ${k} left out: already there.` : '';
    toast(!r.done ? `Nothing copied: ${k === 1 ? 'it is' : 'all ' + k + ' are'} already in ${r.series}.` : !voiceOk ? `${r.done} copied, but the voice note did not upload on all. Open them and record it again.` : (ch ? `${r.done} sent to the printer for changes.` : `${r.done} copied to ${r.series}.`) + left, !r.done || !voiceOk);
    refreshMe(); if (current === 'library') route();
    return;
  }
  const r = await rpc('copy_design', { p_id: D.id, p_series: series, p_mode: mode, p_note: note || null, p_boss: boss });
  const voiceOk = await attachVoice(clip, r.id);
  barReset('sheet'); closeSheet(); await loadLookups(); await settle();
  location.hash = '#/design/' + r.id;
  toast(!voiceOk ? `${r.code} made, but the voice note did not upload. Record it again here.` : ch ? `${r.code} sent to the printer for changes.` : `${r.code} made.`, !voiceOk);
});
ACT.editSheet = () => {
  sheet(`<h2>Edit details</h2>
  <label class="f">Series<select id="e_series">${seriesOptions(D.series_id, D.status === 'approved' ? null : 'Not set')}</select></label>
  <label class="f">Printing company<select id="e_printer">${S.printers.filter((p) => p.active || p.id === D.printer_id).map((p) => opt(p.id, p.name, p.id === D.printer_id)).join('')}</select></label>
  <div class="small mute" style="margin-bottom:6px">Selected by</div>${facePicker('e_boss', D.selected && D.selected.id, 'No one')}
  <label class="f" style="margin-top:12px">Received on<input id="e_date" type="date" value="${esc(D.received_on || '')}"></label>
  <label class="f">Tags (comma between)<input id="e_tags" value="${esc(D.tags.join(', '))}" autocapitalize="none"></label>
  <button class="btn full" data-act="editGo">Save</button>`); hydrate($('#sheet'));
};
ACT.editGo = (btn) => busy(btn, async () => {
  await rpc('update_design', { p_id: D.id, p_series: val('e_series') || null, p_printer: val('e_printer') || null, p_selected_boss: faceVal('e_boss'), p_received_on: val('e_date') || null, p_tags: val('e_tags').split(',').map((t) => t.trim()).filter(Boolean) });
  closeSheet(); toast('Saved'); await loadLookups(); await reloadDesign();
});
ACT.deleteSheet = () => sheet(`<h2>Delete ${esc(D.code)}?</h2><p class="mute">The design, its photos, colours, history and voice notes are removed for everyone. This cannot be undone.${(D.family || []).length ? '<span> Its copies in other series stay.</span>' : ''}${D.ref ? '<span> It was made from a market photo: the request to this printer is removed too, and the photo goes back to New in Market photos, unless another printer still has it.</span>' : ''}</p><button class="btn red full" data-act="deleteGo">Delete</button><button class="btn line full" style="margin-top:8px" data-act="closeSheet">Keep it</button>`);
ACT.closeSheet = () => closeSheet();
ACT.deleteGo = (btn) => busy(btn, async () => {
  const r = await rpc('delete_design', { p_id: D.id });
  if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { });
  closeSheet(); toast(r.came_back ? 'Deleted. The market photo is back under New.' : 'Deleted'); await loadLookups();
  setTimeout(() => { location.hash = home(); refreshMe(); }, 50);
});

// ------------------------------------------------------------------ photo viewer with pinch zoom
const V = { paths: [], i: 0, s: 1, x: 0, y: 0, fit: 1, pts: new Map() };
async function openViewer(paths, i) {
  V.paths = paths; V.i = i; V.urls = {}; V.anim = false;
  const el = $('#viewer'); el.hidden = false;
  el.innerHTML = `<button class="close" aria-label="Close">\u2715</button><span class="count"></span><img alt="" draggable="false"><img class="side" alt="" draggable="false" hidden>${paths.length > 1 ? '<button class="nav prev">\u2039</button><button class="nav next">\u203A</button>' : ''}`;
  $('.close', el).onclick = () => closeViewer();
  if (paths.length > 1) { $('.prev', el).onclick = () => showShot(V.i - 1); $('.next', el).onclick = () => showShot(V.i + 1); }
  if (!history.state || !history.state.viewer) history.pushState({ viewer: 1 }, '');
  const im = $('img', el), side = $('img.side', el); let moved = 0, lastTap = 0, startDist = 0, startS = 1, mid = null, swipe = 0, pull = 0, mode = '', t0 = 0;
  // sideways the photo moves with the finger and the next one comes in beside it; past a quarter of the screen, or on a flick, it lands
  const GAP = 24, nb = (dir) => { const j = V.i + dir; return j >= 0 && j < V.paths.length && V.urls[j] ? j : -1; };
  const slide = (dx) => {
    const dir = dx < 0 ? 1 : -1, j = nb(dir), off = j >= 0 ? dx : dx / 3;   // nothing on that side: it only gives a little
    im.style.transform = `translate(${V.x + off}px,${V.y}px) scale(${V.s})`;
    if (j < 0) { side.hidden = true; return; }
    if (side.dataset.j !== String(j)) { side.dataset.j = j; side.src = V.urls[j]; }
    side.hidden = false; side.style.transform = `translateX(${off + dir * (el.clientWidth + GAP)}px)`;
  };
  const ease = (on) => { im.style.transition = side.style.transition = on ? 'transform .22s cubic-bezier(.2,.7,.2,1)' : ''; };
  const slideBack = () => { const dir = swipe < 0 ? 1 : -1; V.anim = true; ease(true); apply(); side.style.transform = `translateX(${dir * (el.clientWidth + GAP)}px)`; setTimeout(() => { ease(false); side.hidden = true; V.anim = false; }, 230); };
  const land = (dir, j) => {
    V.anim = true; ease(true); im.style.transform = `translate(${V.x - dir * (el.clientWidth + GAP)}px,${V.y}px) scale(${V.s})`; side.style.transform = 'translateX(0px)';
    V.i = j; $('.count', el).textContent = `${j + 1} / ${V.paths.length}`;
    setTimeout(() => {   // the photo that came in stays on screen until the main one has taken its place
      ease(false); im.style.visibility = 'hidden';
      const done = () => { im.removeEventListener('load', done); V.reset(); im.style.visibility = ''; side.hidden = true; side.dataset.j = ''; V.anim = false; viewerNear(); };
      im.addEventListener('load', done); im.src = V.urls[j]; setTimeout(() => { if (V.anim && V.i === j) done(); }, 1500);
    }, 230);
  };
  const unpull = () => { pull = 0; el.style.background = ''; im.style.transition = 'transform .15s'; im.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`; setTimeout(() => { im.style.transition = ''; }, 170); };
  const apply = () => { im.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`; };
  const clamp = () => {
    const w = im.naturalWidth * V.s, hh = im.naturalHeight * V.s, W = el.clientWidth, H = el.clientHeight;
    V.x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, V.x)); V.y = hh <= H ? (H - hh) / 2 : Math.min(0, Math.max(H - hh, V.y));
  };
  V.reset = () => { V.fit = Math.min(el.clientWidth / im.naturalWidth, el.clientHeight / im.naturalHeight) || 1; V.s = V.fit; clamp(); apply(); };
  const zoomAt = (ns, cx, cy) => { ns = Math.max(V.fit, Math.min(V.fit * 6, ns)); V.x = cx - (cx - V.x) * (ns / V.s); V.y = cy - (cy - V.y) * (ns / V.s); V.s = ns; clamp(); apply(); };
  el.onpointerdown = (e) => { if (e.target.tagName === 'BUTTON' || V.anim) return; try { el.setPointerCapture(e.pointerId); } catch (x) { } V.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; swipe = 0; pull = 0; mode = ''; t0 = Date.now();
    if (V.pts.size === 2) { const [a, b] = [...V.pts.values()]; startDist = Math.hypot(a.x - b.x, a.y - b.y); startS = V.s; mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; } };
  el.onpointermove = (e) => { const p = V.pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (V.pts.size === 2) { const [a, b] = [...V.pts.values()]; const dist = Math.hypot(a.x - b.x, a.y - b.y); if (startDist > 0) zoomAt(startS * dist / startDist, mid.x, mid.y); }
    else if (V.s > V.fit * 1.02) { V.x += dx; V.y += dy; clamp(); apply(); }
    else {   // at normal size: sideways goes to the next photo, pulling down closes
      swipe += dx; pull += dy;
      if (!mode && Math.abs(swipe) + Math.abs(pull) > 10) mode = Math.abs(swipe) > Math.abs(pull) ? 'x' : 'y';
      if (mode === 'x') { if (V.paths.length > 1) slide(swipe); }
      else if (pull > 14 && pull > Math.abs(swipe)) { im.style.transform = `translate(${V.x}px,${V.y + pull}px) scale(${V.s * Math.max(0.8, 1 - pull / 1400)})`; el.style.background = `rgba(8,12,20,${Math.max(0.2, 0.96 - pull / 420)})`; }
    } };
  el.onpointerup = el.onpointercancel = (e) => { if (!V.pts.has(e.pointerId)) return; V.pts.delete(e.pointerId);
    if (V.pts.size === 0) {
      if (mode === 'x' && V.paths.length > 1) {
        const dir = swipe < 0 ? 1 : -1, j = nb(dir), far = Math.abs(swipe) > el.clientWidth / 4 || (Date.now() - t0 < 300 && Math.abs(swipe) > 40);
        if (j >= 0 && far) land(dir, j);
        else if (j < 0 && Math.abs(swipe) > 70 && V.i + dir >= 0 && V.i + dir < V.paths.length) { apply(); showShot(V.i + dir); }   // its link is not ready yet: open it the plain way
        else slideBack();
        mode = ''; return;
      }
      if (pull > 110 && pull > Math.abs(swipe)) { pull = 0; el.style.background = ''; closeViewer(); return; }
      if (pull > 14) unpull();
      if (moved < 12) { const now = Date.now(); if (now - lastTap < 320) { zoomAt(V.s > V.fit * 1.5 ? V.fit : V.fit * 2.8, e.clientX, e.clientY); lastTap = 0; } else lastTap = now; } } };
  el.onwheel = (e) => { e.preventDefault(); zoomAt(V.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); };
  im.onload = () => V.reset();
  await showShot(i);
}
async function showShot(i) {
  if (i < 0 || i >= V.paths.length) return; V.i = i;
  const el = $('#viewer'); $('.count', el).textContent = V.paths.length > 1 ? `${i + 1} / ${V.paths.length}` : '';
  const [u] = await linkFor([V.paths[i]]); const im = $('img', el); if (im && u) { V.urls[i] = u; im.src = u; }
  viewerNear();
}
async function viewerNear() {   // the photos on either side are fetched ahead, so they can slide in with the finger
  const paths = V.paths, want = [V.i - 1, V.i + 1].filter((j) => j >= 0 && j < paths.length && !V.urls[j]); if (!want.length) return;
  const us = await linkFor(want.map((j) => paths[j])); if (V.paths !== paths) return;
  want.forEach((j, n) => { if (us[n]) { V.urls[j] = us[n]; new Image().src = us[n]; } });
}
function closeViewer(fromPop) {
  const el = $('#viewer'); if (el.hidden) return; el.hidden = true; el.innerHTML = ''; V.pts.clear();
  if (!fromPop && history.state && history.state.viewer) history.back();
}

// ------------------------------------------------------------------ voice notes: listening
const VA = { audio: null, id: null, speed: 1 };
let VPOP = false;   // the note just sent pops into the list
const curVoice = () => (current === 'design' ? (D ? D.voice : []) : (window.MV || []));   // the notes on screen: a design's, or a market photo's
const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } };
const PV = { audio: null, bar: null };   // playing back a recording that is not sent yet
function bars(wave, n) {
  const w = (wave && wave.length ? wave : [20, 35, 50, 30, 60, 45, 25, 55, 40, 30]); const out = [];
  for (let i = 0; i < n; i++) out.push(Math.max(8, Math.min(100, w[Math.floor(i * w.length / n)] || 8)));
  return out;
}
// loudness samples from the recorder -> bar heights. Scaled to the usual loud level, so one sharp tap does not flatten the rest.
function waveOf(amps) {
  const a = (amps || []).map((v) => +v || 0); if (a.length < 2) return [];
  const n = Math.min(48, Math.max(12, a.length)), out = [];
  for (let i = 0; i < n; i++) { const from = Math.floor(i * a.length / n), to = Math.max(from + 1, Math.floor((i + 1) * a.length / n)); out.push(Math.max(0, ...a.slice(from, to))); }
  const sorted = [...out].sort((x, y) => x - y), peak = sorted[Math.floor(sorted.length * 0.9)] || sorted[sorted.length - 1] || 1;
  return out.map((v) => Math.max(8, Math.min(100, Math.round(100 * Math.sqrt(v / (peak || 1))))));
}
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function voiceList() {
  if (!D.voice.length) return '<div class="mute small">No voice notes on this design yet.</div>';
  const pop = VPOP; VPOP = false;
  return D.voice.map((n, vi) => {
    const canMenu = n.mine || isMgr() || (canRequest() && !n.from_printer), priv = !n.for_printer && !isPrinter();
    return `<div class="vn ${n.mine ? 'mine' : ''} ${pop && vi === D.voice.length - 1 ? 'pop' : ''}" data-id="${n.id}">
    <button class="play" data-act="vplay" data-id="${n.id}" aria-label="Play">${ICON.play}</button>
    <div class="mid"><div class="wave" data-act="vseek" data-id="${n.id}">${bars(n.wave, 36).map((b) => `<i style="height:${b}%"></i>`).join('')}</div>
    <div class="info"><span class="tm">${mmss(n.ms)}</span><span class="who">${esc(n.by || '')} \u00B7 ${ftime(n.created_at)}</span></div>
    ${priv || n.heard ? `<div class="marks">${priv ? '<span class="private">Company only</span>' : ''}${n.heard ? '<span class="heard">\u2713\u2713 Heard</span>' : ''}</div>` : ''}</div>
    <button class="speed" data-act="vspeed">${VA.speed}x</button>${canMenu ? `<button class="menu" data-act="vmenu" data-id="${n.id}" aria-label="More">\u22EE</button>` : ''}</div>`;
  }).join('');
}
function paintVoice() {
  $$('.vn').forEach((el) => {
    const on = el.dataset.id === VA.id, n = curVoice().find((x) => x.id === el.dataset.id); if (!n) return;
    const a = VA.audio, dur = (a && on && isFinite(a.duration) && a.duration > 0) ? a.duration * 1000 : n.ms, pos = on && a ? a.currentTime * 1000 : 0;
    $('.play', el).innerHTML = on && a && !a.paused ? ICON.pause : ICON.play;
    const is = $$('.wave i', el), k = dur ? Math.round(is.length * pos / dur) : 0; is.forEach((b, i) => b.classList.toggle('done', on && i < k));
    const wv = $('.wave', el); wv.classList.toggle('playing', on && pos > 0); wv.style.setProperty('--p', dur ? Math.min(100, 100 * pos / dur) : 0);
    $('.tm', el).textContent = on && pos > 0 ? mmss(pos) : mmss(n.ms);
  });
}
ACT.vplay = async (el) => {
  const id = el.dataset.id, n = curVoice().find((x) => x.id === id); if (!n) return;
  if (!VA.audio) { VA.audio = new Audio(); VA.audio.ontimeupdate = paintVoice; VA.audio.onended = () => { VA.audio.currentTime = 0; paintVoice(); }; VA.audio.onpause = VA.audio.onplay = paintVoice; }
  const a = VA.audio; if (PV.audio) PV.audio.pause();
  if (VA.id === id && a.src) { if (a.paused) a.play().catch(() => { }); else a.pause(); return; }
  const [u] = await linkFor([n.path]); if (!u) return toast('Could not open this voice note.', true);
  VA.id = id; a.src = u; a.playbackRate = VA.speed; a.play().catch(() => toast('Could not play this voice note.', true));
  if (current === 'design' && !n.mine && !n._marked) { n._marked = true; rpc('mark_heard', { p_note: id }).catch(() => { }); }
};
ACT.vseek = (el, e) => {
  if (VA.id !== el.dataset.id || !VA.audio || !isFinite(VA.audio.duration)) return ACT.vplay(el);
  const r = el.getBoundingClientRect(); VA.audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * VA.audio.duration; paintVoice();
};
ACT.vspeed = () => { VA.speed = VA.speed === 1 ? 1.5 : VA.speed === 1.5 ? 2 : 1; if (VA.audio) VA.audio.playbackRate = VA.speed; $$('.vn .speed').forEach((b) => { b.textContent = VA.speed + 'x'; }); };
ACT.vmenu = (el) => {
  const n = D.voice.find((x) => x.id === el.dataset.id); if (!n) return;
  sheet(`<h2>Voice note</h2>${canRequest() && !n.from_printer ? `<button class="btn soft full" data-act="vshare" data-id="${n.id}" data-on="${n.for_printer ? '' : '1'}">${n.for_printer ? 'Make it company only (hide from the printer)' : 'Send it to the printer too'}</button>` : ''}
    ${isMgr() || n.mine ? `<button class="btn soft full" style="margin-top:8px;color:var(--red)" data-act="vdelete" data-id="${n.id}">Delete this note</button>` : ''}`);
};
ACT.vshare = (btn) => busy(btn, async () => { await rpc('share_voice_note', { p_id: btn.dataset.id, p_for_printer: !!btn.dataset.on }); closeSheet(); await reloadDesign(); });
ACT.vdelete = (btn) => busy(btn, async () => {
  const r = await rpc('delete_voice_note', { p_id: btn.dataset.id });
  if (VA.id === btn.dataset.id && VA.audio) { VA.audio.pause(); VA.id = null; }
  if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { });
  closeSheet(); await reloadDesign();
});

// ------------------------------------------------------------------ voice notes: recording
// On the phone the app's own recorder is used (window.Android); in a browser, the browser's.
const R = { state: 'idle', t0: 0, timer: null, web: null, amps: [], cb: null, tick: null, stopAsked: null, owner: null };
const nativeRec = () => !!(window.Android && window.Android.startRecording);
// how loud the last moment was (0 to about 32000); -1 when the recorder cannot tell
function recLevel() {
  if (nativeRec()) { try { return window.Android.recordingLevel ? (+window.Android.recordingLevel() || 0) : -1; } catch (e) { return -1; } }
  return R.amps.length ? R.amps[R.amps.length - 1] : 0;
}
function recStart(cb, tick) {
  if (R.state !== 'idle') return false;
  R.state = 'starting'; R.cb = cb; R.tick = tick; R.amps = []; R.stopAsked = null;
  if (VA.audio) VA.audio.pause(); if (PV.audio) PV.audio.pause();
  if (nativeRec()) window.Android.startRecording(); else webStart();
  return true;
}
function recStop(keep) {
  if (R.state === 'idle' || R.state === 'saving') return;
  if (R.state === 'starting') { R.stopAsked = keep; return; }   // decided when the recorder reports that it has started
  const ms = Date.now() - R.t0, ok = keep && ms >= 900; clearInterval(R.timer);
  if (!ok) { R.state = 'idle'; const cb = R.cb; R.cb = null; if (nativeRec()) window.Android.cancelRecording(); else webStop(false); if (cb) cb(null, keep ? 'short' : 'cancel'); return; }
  R.state = 'saving'; if (nativeRec()) window.Android.stopRecording(); else webStop(true, ms);
}
function recDeliver(blob, ms, amps) { R.state = 'idle'; const cb = R.cb; R.cb = null; if (cb) cb({ blob, ms: Math.round(ms), wave: waveOf(amps), url: URL.createObjectURL(blob) }); }
function recFail(why, msg) {
  if (why === 'short') toast('Hold the mic to record, release when done.');
  else if (why === 'permission') toast('Microphone allowed. Hold the mic to record.');
  else if (why === 'error') toast(msg || 'Could not record. Try again.', true);
}
async function webStart() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // AAC sound in MP4 plays on every phone and browser, iPhones included, so it is used wherever the browser can record it
    const kind = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
    const mr = kind ? new MediaRecorder(stream, { mimeType: kind }) : new MediaRecorder(stream); const chunks = []; mr.ondataavailable = (e) => chunks.push(e.data);
    const ac = new (window.AudioContext || window.webkitAudioContext)(), an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(stream).connect(an); const buf = new Uint8Array(an.fftSize);
    R.web = { mr, stream, chunks, ac, poll: setInterval(() => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); R.amps.push(m * 256); }, 100) };
    mr.start(); window.onRec('started');
  } catch (e) { window.onRec('error', (navigator.mediaDevices && window.MediaRecorder) ? 'Allow the microphone to record voice notes.' : 'This browser cannot record voice notes.'); }
}
function webStop(keep, ms) {
  const w = R.web; R.web = null; if (!w) return; clearInterval(w.poll); const amps = R.amps;
  w.mr.onstop = () => { w.stream.getTracks().forEach((t) => t.stop()); w.ac.close().catch(() => { }); if (keep) recDeliver(new Blob(w.chunks, { type: w.mr.mimeType || 'audio/webm' }), ms, amps); };
  w.mr.stop();
}
// called by the phone app: onRec('started' | 'done', ms, loudness list | 'permission' | 'error', message)
window.onRec = function (what, a, b) {
  if (what === 'started') {
    R.state = 'recording'; R.t0 = Date.now(); if (R.tick) R.tick(0, 0);
    R.timer = setInterval(() => { const t = Date.now() - R.t0; if (R.tick) R.tick(t, recLevel()); if (t > 178000) recStop(true); }, 100);
    if (R.stopAsked !== null) { const k = R.stopAsked; R.stopAsked = null; setTimeout(() => recStop(k), 0); }
  } else if (what === 'done') {
    clearInterval(R.timer);
    let bytes; try { const s = atob(window.Android.recordingBase64()); bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); } catch (e) { bytes = null; }
    if (!bytes || bytes.length < 200) { R.state = 'idle'; const cb = R.cb; R.cb = null; if (cb) cb(null, 'error', 'Nothing was recorded. Try again.'); return; }
    recDeliver(new Blob([bytes], { type: 'audio/mp4' }), +a || 0, Array.isArray(b) ? b : []);
  } else {
    clearInterval(R.timer); R.state = 'idle'; const cb = R.cb; R.cb = null;
    if (cb) cb(null, what === 'permission' ? 'permission' : 'error', a);
  }
};
// the file is uploaded once; the same recording can then be attached to several designs (a batch)
async function uploadClip(clip, designId, share) {
  if (!clip.path) {
    const t = clip.blob.type || '', ext = /mp4|m4a|aac/.test(t) ? 'm4a' : (/ogg/.test(t) ? 'ogg' : 'webm'), type = ext === 'm4a' ? 'audio/mp4' : 'audio/' + ext;
    const path = `${S.me.id}/${uuid()}.${ext}`;
    const up = await sb.storage.from('media').upload(path, clip.blob, { contentType: type }); if (up.error) throw new Error('The voice note did not upload. ' + friendly(up.error));
    clip.path = path;
  }
  await rpc('add_voice_note', { p_design: designId, p_path: clip.path, p_ms: clip.ms, p_wave: clip.wave, p_for_printer: !!share });
}
async function attachVoice(clip, designId) { if (!clip) return true; try { await uploadClip(clip, designId, true); return true; } catch (e) { return false; } }
const canVoice = () => isPrinter() || canRequest();

// ------------------------------------------------------------------ the recorder bar, the same everywhere
// Hold the mic to record; slide left to cancel; slide up to lock and keep talking hands-free. Then listen before it goes.
// 'send' bars (on a design) send the note themselves; 'attach' bars (in a form or sheet) hand it over with the form.
const BARS = {};
const barClip = (id) => (BARS[id] ? BARS[id].clip : null);
function barHtml(id, mode) {
  if (!BARS[id]) BARS[id] = { id, clip: null, locked: false, held: false, lv: [] };
  BARS[id].mode = mode;
  return `<div class="recbar" id="vb_${id}"><div class="info"></div><div class="lockhint" hidden>${ICON.lock}<span>\u2191</span></div><button type="button" class="mic" aria-label="Hold to record">${ICON.mic}</button></div>`;
}
function barClear(id) { const b = BARS[id]; if (!b || !b.clip) return; if (PV.bar === id && PV.audio) PV.audio.pause(); URL.revokeObjectURL(b.clip.url); b.clip = null; barDraw(id); }
function barReset(id) { const b = BARS[id]; if (!b) return; if (R.owner === id && R.state !== 'idle') recStop(false); barClear(id); delete BARS[id]; }
function barSetup(id) {
  const el = document.getElementById('vb_' + id), b = BARS[id]; if (!el || !b) return;
  const mic = $('.mic', el); let x0 = 0, y0 = 0;
  mic.onpointerdown = (e) => {
    e.preventDefault(); if (R.state !== 'idle' || b.clip) return;
    try { mic.setPointerCapture(e.pointerId); } catch (err) { }
    x0 = e.clientX; y0 = e.clientY; b.held = true; b.locked = false; b.lv = []; R.owner = id;
    recStart((clip, why, msg) => {
      R.owner = null; b.held = false; b.locked = false;
      if (clip) b.clip = clip; else { recFail(why, msg); if (why === 'cancel') { b.binned = true; buzz(30); setTimeout(() => { b.binned = false; barDraw(id); }, 850); } }
      barDraw(id);
    }, (t, lv) => barTick(id, t, lv));
    buzz(15); barDraw(id);
  };
  mic.onpointermove = (e) => {
    if (!b.held) return;
    const dx = Math.min(0, e.clientX - x0), dy = Math.min(0, e.clientY - y0), info = $('.info', el), lock = $('.lockhint', el);
    if (info) info.style.transform = `translateX(${Math.round(dx * 0.6)}px)`;   // the bar follows the finger towards cancel
    if (lock) lock.style.transform = `translateY(${Math.round(dy * 0.5)}px)`;   // and the lock rises as the finger goes up
    if (-dx > 90) { b.held = false; recStop(false); barDraw(id); }
    else if (-dy > 70) { b.held = false; b.locked = true; buzz([10, 40, 10]); barDraw(id); }
  };
  mic.onpointerup = mic.onpointercancel = () => { if (b.held) { b.held = false; recStop(true); barDraw(id); } };
  mic.oncontextmenu = (e) => e.preventDefault();
  barDraw(id);
}
function barDraw(id) {
  const el = document.getElementById('vb_' + id), b = BARS[id]; if (!el || !b) return;
  const info = $('.info', el), mic = $('.mic', el), lock = $('.lockhint', el);
  const live = R.owner === id && (R.state === 'starting' || R.state === 'recording'), t = R.state === 'recording' ? Date.now() - R.t0 : 0;
  el.className = 'recbar' + (b.clip ? ' has' : '') + (live && b.locked ? ' locked' : ''); info.style.transform = ''; lock.style.transform = '';
  mic.classList.toggle('rec', live && !b.locked); mic.hidden = !!b.clip || (live && b.locked); lock.hidden = !(live && b.held);
  if (b.clip) {
    const send = b.mode === 'send';
    info.className = 'info pv';
    info.innerHTML = `<div class="row"><button type="button" class="play" data-act="barPlay" data-bar="${id}" aria-label="Play">${ICON.play}</button>
      <div class="grow"><div class="bold">${send ? 'Listen, then send' : 'Voice note ready'}</div><div class="wave" data-act="barSeek" data-bar="${id}">${bars(b.clip.wave, 34).map((v) => `<i style="height:${v}%"></i>`).join('')}</div>
      <div class="small mute"><span class="tm">${mmss(b.clip.ms)}</span>${send ? '' : ' \u00B7 it goes when you save'}</div></div>
      <button type="button" class="del" data-act="barDrop" data-bar="${id}" aria-label="Delete the recording">${ICON.trash}</button></div>
      ${send ? `<div class="row" style="margin-top:10px">${isPrinter() ? '<button class="btn grow" data-act="barSend" data-all="1">Send</button>' : '<button class="btn line grow" data-act="barSend" data-all="">Company only</button><button class="btn grow" data-act="barSend" data-all="1">Send to all</button>'}</div>${isPrinter() ? '' : '<div class="small mute" style="margin-top:6px">"Send to all" also reaches the printer of this design.</div>'}` : ''}`;
    pvPaint();
  } else if (live) {
    const wave = `<div class="lwave">${'<i></i>'.repeat(24)}</div>`;
    info.className = 'info live';
    info.innerHTML = b.locked
      ? `<button type="button" class="del" data-act="barCancel" data-bar="${id}" aria-label="Delete the recording">${ICON.trash}</button><span class="blink"></span><span class="rt">${mmss(t)}</span>${wave}<button type="button" class="stop" data-act="barStop" data-bar="${id}" aria-label="Stop">${ICON.stop}</button>`
      : `<span class="blink"></span><span class="rt">${mmss(t)}</span>${wave}<span class="slide">\u2039 Slide to cancel</span>`;
    barWave(id);
  } else if (b.binned) {
    info.className = 'info hint'; info.innerHTML = `<span class="binfx"><i class="drop">${ICON.mic}</i><i class="bin">${ICON.trash}</i></span>`;
  } else {
    info.className = 'info hint'; info.textContent = R.owner === id && R.state === 'saving' ? 'Saving the recording...' : 'Hold the mic to record';
  }
}
function barTick(id, t, lv) {
  const el = document.getElementById('vb_' + id), b = BARS[id]; if (!el || !b) return;
  const rt = $('.rt', el); if (rt) rt.textContent = mmss(t);
  b.lv.push(lv < 0 ? 5000 + 3500 * Math.sin(t / 160) : lv); if (b.lv.length > 24) b.lv.shift();
  barWave(id);
}
function barWave(id) {
  const el = document.getElementById('vb_' + id), b = BARS[id]; if (!el || !b) return;
  const is = $$('.lwave i', el), off = is.length - b.lv.length;
  is.forEach((x, i) => { const v = i >= off ? b.lv[i - off] : 0; x.style.height = Math.max(8, Math.min(100, Math.round(100 * Math.sqrt(v / 22000)))) + '%'; });
}
ACT.barCancel = (el) => { if (R.owner === el.dataset.bar) recStop(false); };
ACT.barStop = (el) => { if (R.owner === el.dataset.bar) { recStop(true); barDraw(el.dataset.bar); } };
ACT.barDrop = (el) => barClear(el.dataset.bar);
// listening to a recording before it is sent
function pvPaint() {
  const id = PV.bar, el = id && document.getElementById('vb_' + id), b = BARS[id]; if (!el || !b || !b.clip) return;
  const a = PV.audio, on = !!a && !a.paused && a.src === b.clip.url, pos = a && a.src === b.clip.url ? a.currentTime * 1000 : 0;
  const dur = a && isFinite(a.duration) && a.duration > 0 ? a.duration * 1000 : b.clip.ms;
  const pl = $('.play', el); if (pl) pl.innerHTML = on ? ICON.pause : ICON.play;
  const is = $$('.pv .wave i', el), k = dur ? Math.round(is.length * pos / dur) : 0; is.forEach((x, i) => x.classList.toggle('done', pos > 0 && i < k));
  const wv = $('.pv .wave', el); if (wv) { wv.classList.toggle('playing', pos > 0); wv.style.setProperty('--p', dur ? Math.min(100, 100 * pos / dur) : 0); }
  const tm = $('.tm', el); if (tm) tm.textContent = pos > 0 ? mmss(pos) : mmss(b.clip.ms);
}
ACT.barPlay = (el) => {
  const id = el.dataset.bar, b = BARS[id]; if (!b || !b.clip) return;
  if (!PV.audio) { const n = PV.audio = new Audio(); n.ontimeupdate = n.onplay = n.onpause = pvPaint; n.onended = () => { try { n.currentTime = 0; } catch (e) { } pvPaint(); }; }
  const a = PV.audio; if (VA.audio) VA.audio.pause();
  if (PV.bar === id && a.src === b.clip.url) { if (a.paused) a.play().catch(() => { }); else a.pause(); return; }
  PV.bar = id; a.src = b.clip.url; a.play().catch(() => toast('Could not play the recording.', true));
};
ACT.barSeek = (el, e) => {
  const id = el.dataset.bar, a = PV.audio, b = BARS[id];
  if (!b || !b.clip || PV.bar !== id || !a || a.src !== b.clip.url || !isFinite(a.duration)) return ACT.barPlay(el);
  const r = el.getBoundingClientRect(); a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * a.duration; pvPaint();
};
ACT.barSend = (btn) => busy(btn, async () => {
  const clip = barClip('card'); if (!clip) return; const all = !!btn.dataset.all;
  await uploadClip(clip, D.id, all); barReset('card'); VPOP = true;
  await reloadDesign(); toast(isPrinter() ? 'Voice note sent.' : (all ? 'Voice note sent to all.' : 'Voice note saved for the company only.'));
});

// ------------------------------------------------------------------ add a design / several designs / replace / upload again / colour
const A = { photos: [], design: null, mode: 'one', kind: 'design', color: null, asked: false, batch: null };
function resetAdd(kind) { barReset('add'); A.photos.forEach((p) => { if (!p.job) URL.revokeObjectURL(p.url); }); A.photos = [];   // photos of an upload that is still going are let go when it ends
  A.design = null; A.mode = 'one'; A.kind = kind; A.color = null; A.asked = false; A.batch = null; }
const photoCard = (hint) => `<div class="card"><h3>Photos</h3><div class="shots" id="shots"></div><input type="file" id="pick" accept="image/*" multiple hidden><div id="mode"></div><div class="small mute">${hint}</div></div>`;
PAGES.add = async (view, args, alive) => {
  if (!canAdd()) { location.hash = home(); return; }
  resetAdd('design');
  if (args[0]) { A.design = await rpc('get_design', { p_id: args[0] }); if (!alive()) return; }
  const d = A.design, staff = !isPrinter(), repl = !!d && d.status === 'approved';
  if (d && isPrinter() && d.status !== 'sent_back') { toast('You can upload a new version only when the design is sent back for changes.', true); location.hash = '#/design/' + d.id; return; }
  const cur = d ? (d.versions.find((v) => v.id === d.current_version_id) || d.versions[0]) : null;
  setTop(d ? (repl ? 'Replace ' + d.code : 'Upload again ' + d.code) : 'Add design', true);
  const rv = (k) => (cur && cur[k] != null ? cur[k] : '');
  const anyPart = cur && ['front', 'back', 'arms', 'lower'].some((k) => cur[k] != null);
  const preset = !d && S.addSeries && S.series.some((s) => s.id === S.addSeries && s.active) ? S.addSeries : '';
  view.innerHTML = `
    ${!d && isPrinter() && S.addRequest ? `<div class="banner info refrow">${img(S.addRequest.thumb)}<span><b>Sample for a request</b>It is sent for approval together with the reference photo.</span></div>` : ''}
    ${d ? `<div class="banner info">${repl ? '<b>Replacement</b>After approval the new photos take the place of the current ones. The old version stays in History.' : `<b>Corrected upload</b>${esc((d.versions.find((v) => v.status === 'sent_back') || d.versions[0]).review_note || '')}`}</div>` : ''}
    ${photoCard('Pick the photos from WhatsApp or the gallery. Use the crop button to cut out the background.')}
    <div class="card">
      ${staff && !d ? `<label class="f">Printing company<select id="a_printer">${printerOptions('Choose printing company')}</select></label>
      <label class="f">Series<select id="a_series">${seriesOptions(preset, 'Decide later (series pending)')}</select></label><div id="a_exc"></div>
      <div class="small mute" style="margin-bottom:6px">Selected by</div>${facePicker('a_boss', 'me', 'No one')}<div style="height:12px"></div>` : ''}
      ${!staff && !d && (S.pseries || []).length ? `<label class="f">Series <span class="small mute">(optional)</span><select id="a_series">${opt('', 'Not sure, Dua Garments will decide', true)}${S.pseries.map((x) => opt(x.id, x.name)).join('')}</select></label>` : ''}
      ${!staff && !d ? `<div class="small mute" style="margin-bottom:6px">Selected by</div>${facePicker('a_boss', null, 'No one')}<div style="height:12px"></div>` : ''}
      ${staff && repl ? `<div class="small mute" style="margin-bottom:6px">Who asked for the changes?</div>${facePicker('a_cboss', 'me')}<div style="height:12px"></div>` : ''}
      <h3>Rate per piece <span class="small mute" style="font-weight:400">(optional)</span></h3>
      <div class="rates">${[['front', 'Front'], ['back', 'Back'], ['arms', 'Arms'], ['lower', 'Lower']].map(([k, l]) => `<label class="f">${l}<input id="a_${k}" inputmode="decimal" value="${rv(k)}"></label>`).join('')}</div>
      <div class="total"><span class="bold">Total</span><input id="a_total" inputmode="decimal" value="${cur && cur.total != null ? cur.total : ''}" ${anyPart ? 'readonly' : ''} placeholder="-"></div>
      ${staff && !d ? `<label class="f">Received on<input id="a_date" type="date" value="${localDate()}"></label>` : ''}
      ${!d ? `<label class="f">Tags (optional, comma between)<input id="a_tags" autocapitalize="none" placeholder="text, car, dinosaur"></label>` : ''}
      <label class="f">Note (optional)<textarea id="a_note"></textarea></label>
      ${canVoice() ? `<div class="small mute">Voice note (optional)</div>${barHtml('add', 'attach')}<div style="height:10px"></div>` : ''}
      ${isMgr() && !d ? `<label class="check"><input type="checkbox" id="a_approve" checked> Approve now</label>` : ''}
      <button class="btn full" id="a_go" data-act="submitDesign"></button>
    </div>`;
  let seriesTouched = !!preset;
  const recalc = () => {
    const vals = ['front', 'back', 'arms', 'lower'].map((k) => val('a_' + k)), any = vals.some((v) => v !== ''), tot = $('#a_total');
    if (any) { tot.readOnly = true; const sum = vals.reduce((s, v) => s + (parseFloat(v) || 0), 0); tot.value = sum ? String(Math.round(sum * 100) / 100) : ''; } else tot.readOnly = false;
    const sel = isPrinter() ? null : $('#a_series');   // a printer's own series box is neither filled in from the rate nor checked against a limit
    if (sel) { if (!seriesTouched && tot.value) sel.value = suggestSeries(tot.value); const o = tot.value && overLimit(sel.value, tot.value); $('#a_exc').innerHTML = o ? `<div class="banner bad small">Rate ${money(tot.value)} is above the ${esc(o.name)} limit of ${money(o.rate_limit)}. It will be marked as an exception.</div>` : ''; }
  };
  $$('.rates input, #a_total', view).forEach((i) => { i.oninput = recalc; });
  const ss = $('#a_series'); if (ss) ss.onchange = () => { seriesTouched = true; recalc(); };
  $('#pick').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
  drawShots(); barSetup('add'); hydrate(view);
  if (S.pendingShare) { const f = S.pendingShare; S.pendingShare = null; addFiles(f); }
};
// a colour matching for an approved design: its own set of photos (front, back, arms, lower)
PAGES.color = async (view, args, alive) => {
  if (!canAdd()) { location.hash = home(); return; }
  resetAdd('color');
  const d = await rpc('get_design', { p_id: args[0] }); if (!alive()) return;
  const col = args[1] ? d.colors.find((c) => c.id === args[1]) : null;
  if (d.status !== 'approved' || (args[1] && (!col || !(col.status === 'sent_back' || canChange(col))))) { toast('This colour cannot be added or changed now.', true); location.hash = '#/design/' + d.id; return; }
  A.design = d; A.color = col;
  setTop(col ? `${col.status === 'pending' ? 'Change Color' : 'Color'} ${d.colors.indexOf(col) + 2}${col.status === 'pending' ? '' : ' again'} \u00B7 ${d.code}` : `Add colour \u00B7 ${d.code}`, true);
  view.innerHTML = `${col && col.status === 'pending' ? `<div class="banner info"><b>Change Color ${d.colors.indexOf(col) + 2} of ${esc(d.code)}</b>Add the photos of this colour again. They take the place of the ones you sent before.</div>` : col && col.review_note ? `<div class="banner bad"><b>Sent back</b>${esc(col.review_note)}</div>` : `<div class="banner info"><b>Color ${d.colors.length + 2} of ${esc(d.code)}</b>Add the photos of this colour matching. It shows on the design after approval.</div>`}
    ${photoCard('Add the front, back, arms and lower photos of this colour.')}
    <div class="card"><label class="f">Note (optional)<textarea id="a_note"></textarea></label>
    ${canVoice() ? `<div class="small mute">Voice note (optional)</div>${barHtml('add', 'attach')}<div style="height:10px"></div>` : ''}
    ${isMgr() ? `<label class="check"><input type="checkbox" id="a_approve" checked> Approve now</label>` : ''}
    <button class="btn full" id="a_go" data-act="submitColor"></button></div>`;
  $('#pick').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
  drawShots(); barSetup('add');
};
async function addFiles(files) {
  const before = A.photos.length;
  for (const f of files) {
    if (A.photos.length >= 40) { toast('At most 40 photos at a time.', true); break; }
    try { const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode(); A.photos.push({ id: uuid(), im, url, prev: url, area: ['front', 'back', 'arms', 'lower'][A.photos.length] || 'other', crop: null }); }
    catch (e) { toast('One file is not a photo and was skipped.', true); }
  }
  drawShots();
  // several photos at once for a new design: one design with several photos, or one design per photo?
  if (A.kind === 'design' && !A.design && !A.asked && before === 0 && A.photos.length > 1) {
    A.asked = true; const n = A.photos.length;
    sheet(`<h2>${n} photos</h2><p class="mute">What are these photos?</p>
      <button class="btn full choice" data-act="mode" data-m="one">One design<small>Front, back, arms and lower of the same design</small></button>
      <button class="btn line full choice" style="margin-top:10px" data-act="mode" data-m="batch">${n} separate designs<small>One design per photo, for the same printer and series</small></button>
      ${isPrinter() ? '' : `<button class="btn line full choice" style="margin-top:10px" data-act="mode" data-m="market">Market photos<small>Competitors' garments from a trip, for the bosses to decide on</small></button>`}`);
  }
}
ACT.mode = async (el) => {
  if (el.dataset.m === 'market') {   // these are market photos, not a design: hand them to the market upload
    const shots = A.photos; A.photos = []; closeSheet(); await settle(); drawShots(); marketSheet(shots); return;
  }
  A.mode = el.dataset.m; closeSheet(); drawShots();
};
function goLabel() {
  const n = A.photos.length, now = !!($('#a_approve') && $('#a_approve').checked);
  if (A.kind === 'color') return now ? 'Save colour' : 'Send colour for approval';
  if (A.design) return 'Send for approval';
  if (A.mode === 'batch') return now ? `Save ${n} designs` : `Send ${n} designs for approval`;
  return now ? 'Save design' : 'Send for approval';
}
function drawShots() {
  const el = $('#shots'); if (!el) return;
  const n = A.photos.length, canBatch = A.kind === 'design' && !A.design && n > 1;
  if (!canBatch) A.mode = 'one';
  el.classList.toggle('batch', A.mode === 'batch');
  el.innerHTML = A.photos.map((p) => `<div class="p"><img src="${p.prev}" alt=""><button class="c" data-act="cropShot" data-id="${p.id}" aria-label="Crop">\u2702</button><button class="x" data-act="dropShot" data-id="${p.id}" aria-label="Remove">\u2715</button>
    <select data-id="${p.id}">${Object.keys(AREAS).map((k) => opt(k, AREAS[k], p.area === k)).join('')}</select></div>`).join('') + `<button class="addp" data-act="pickShots">+ Add photos</button>`;
  $$('select', el).forEach((s) => { s.onchange = () => { A.photos.find((p) => p.id === s.dataset.id).area = s.value; }; });
  const m = $('#mode'); if (m) m.innerHTML = canBatch ? `<div class="small mute" style="margin:2px 0 6px">These ${n} photos are:</div><div class="chips" style="margin:0;padding:0 0 10px"><button class="chip ${A.mode === 'one' ? 'on' : ''}" data-act="mode" data-m="one">One design</button><button class="chip ${A.mode === 'batch' ? 'on' : ''}" data-act="mode" data-m="batch">${n} separate designs</button>${isPrinter() ? '' : '<button class="chip" data-act="mode" data-m="market">Market photos</button>'}</div>`
    : (n === 1 && A.kind === 'design' && !A.design && !isPrinter() ? '<button class="btn small soft" style="margin:0 0 10px" data-act="mode" data-m="market">Save as a market photo instead</button>' : '');
  const go = $('#a_go'); if (go && !go.disabled) go.textContent = goLabel();
  const ap = $('#a_approve'); if (ap) ap.onchange = () => { if (go) go.textContent = goLabel(); };
}
ACT.pickShots = () => $('#pick').click();
ACT.dropShot = (el) => { const p = A.photos.find((x) => x.id === el.dataset.id); if (p && p.job) return toast('This photo is being sent.', true); if (p) URL.revokeObjectURL(p.url); A.photos = A.photos.filter((x) => x.id !== el.dataset.id); drawShots(); };
function renderShot(p, max, q) {
  const W = p.im.naturalWidth, H = p.im.naturalHeight, c = p.crop || { x: 0, y: 0, w: 1, h: 1 };
  const sx = c.x * W, sy = c.y * H, sw = c.w * W, sh = c.h * H, k = Math.min(1, max / Math.max(sw, sh));
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(sw * k)); cv.height = Math.max(1, Math.round(sh * k));
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(p.im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('Could not prepare the photo.'))), 'image/jpeg', q));
}
// One photo goes up as two files (full size and small). What already went up is remembered on the photo, so a second
// try after a dropped connection carries on instead of starting over.
async function uploadShot(p) {
  p.up = p.up || { base: `${S.me.id}/${uuid()}`, n: 0 };
  const parts = [[p.up.base + '.jpg', 1600, 0.82], [p.up.base + '_t.jpg', 480, 0.72]];
  for (let i = p.up.n; i < parts.length; i++) {
    const blob = await renderShot(p, parts[i][1], parts[i][2]);
    const up = await within(UP.limit.file, sb.storage.from('media').upload(parts[i][0], blob, { contentType: 'image/jpeg' }));
    if (up.error && !/already exists|duplicate/i.test(up.error.message || '')) throw new Error('Photo upload failed. ' + friendly(up.error));   // "already exists": it did arrive the first time
    p.up.n = i + 1;
  }
  return { area: p.area, path: p.up.base + '.jpg', thumb_path: p.up.base + '_t.jpg' };
}
// the two files of one photo in a job the phone finishes by itself (see nSend in app.js)
function nShot(j, p) {
  p.up = p.up || { base: `${S.me.id}/${uuid()}`, n: 0 }; const b = p.up.base;
  nFile(j, b + '.jpg', 'image/jpeg', () => renderShot(p, 1600, 0.82)); nFile(j, b + '_t.jpg', 'image/jpeg', () => renderShot(p, 480, 0.72));
  return { path: b + '.jpg', thumb_path: b + '_t.jpg' };
}
// the photos of an upload that is under way stay usable until it ends, also when the page they were picked on is left
function holdShots(items) { items.forEach((p) => { p.job = true; }); return () => items.forEach((p) => { p.job = false; if (!A.photos.includes(p)) URL.revokeObjectURL(p.url); }); }
function doneShots(items) { items.forEach((p) => { p.job = false; URL.revokeObjectURL(p.url); }); A.photos = A.photos.filter((p) => !items.includes(p)); }
// a save that must not be sent twice: if the connection drops in the middle of it, stop and let the person look first
async function once(fn) { try { return await fn(); } catch (e) { if (netErr(e)) { const x = new Error('The connection dropped while saving. Check whether it went through before sending again.'); x.stop = true; throw x; } throw e; } }
ACT.cropShot = (el) => {
  const p = A.photos.find((x) => x.id === el.dataset.id); if (!p) return; if (p.job) return toast('This photo is being sent.', true);
  const o = document.createElement('div'); o.className = 'crop';
  o.innerHTML = `<div class="stage"><img src="${p.url}" alt="" draggable="false"><div class="box"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div></div><div class="bar"><button class="btn line" data-k="cancel">Cancel</button><button class="btn soft" data-k="reset">Whole photo</button><button class="btn" data-k="ok">Use this</button></div>`;
  document.body.appendChild(o);
  const stage = $('.stage', o), im = $('img', o), box = $('.box', o); let r, c = Object.assign({}, p.crop || { x: 0.04, y: 0.04, w: 0.92, h: 0.92 });
  const draw = () => Object.assign(box.style, { left: r.l + c.x * r.w + 'px', top: r.t + c.y * r.h + 'px', width: c.w * r.w + 'px', height: c.h * r.h + 'px' });
  const lay = () => { const SW = stage.clientWidth, SH = stage.clientHeight, k = Math.min(SW / p.im.naturalWidth, SH / p.im.naturalHeight), w = p.im.naturalWidth * k, h = p.im.naturalHeight * k;
    r = { l: (SW - w) / 2, t: (SH - h) / 2, w, h }; Object.assign(im.style, { left: r.l + 'px', top: r.t + 'px', width: w + 'px', height: h + 'px' }); draw(); };
  let drag = null;
  o.onpointerdown = (e) => { if (e.target.closest('.bar')) return; const k = e.target.tagName === 'I' ? e.target.className : (e.target === box ? 'move' : null); if (!k) return; o.setPointerCapture(e.pointerId); drag = { k, x: e.clientX, y: e.clientY, c: Object.assign({}, c) }; };
  o.onpointermove = (e) => { if (!drag) return; const dx = (e.clientX - drag.x) / r.w, dy = (e.clientY - drag.y) / r.h, s = drag.c, MIN = 0.08; let x1 = s.x, y1 = s.y, x2 = s.x + s.w, y2 = s.y + s.h;
    if (drag.k === 'move') { const nx = Math.min(1 - s.w, Math.max(0, s.x + dx)), ny = Math.min(1 - s.h, Math.max(0, s.y + dy)); c = { x: nx, y: ny, w: s.w, h: s.h }; }
    else { if (drag.k.includes('l')) x1 = Math.max(0, Math.min(x2 - MIN, x1 + dx)); if (drag.k.endsWith('r')) x2 = Math.min(1, Math.max(x1 + MIN, x2 + dx)); if (drag.k.startsWith('t')) y1 = Math.max(0, Math.min(y2 - MIN, y1 + dy)); if (drag.k.startsWith('b')) y2 = Math.min(1, Math.max(y1 + MIN, y2 + dy)); c = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; }
    draw(); };
  o.onpointerup = o.onpointercancel = () => { drag = null; };
  o.onclick = async (e) => { const k = e.target.dataset && e.target.dataset.k; if (!k) return;
    if (k === 'reset') { c = { x: 0, y: 0, w: 1, h: 1 }; draw(); return; }
    if (k === 'ok') { p.up = null; p.crop = (c.w > 0.995 && c.h > 0.995) ? null : c; p.prev = p.crop ? URL.createObjectURL(await renderShot(p, 480, 0.8)) : p.url; drawShots(); }
    o.remove(); };
  if (im.complete) lay(); else im.onload = lay; window.addEventListener('resize', lay, { once: true });
};
ACT.submitDesign = (btn) => busy(btn, async () => {
  const d = A.design, staff = !isPrinter(), repl = !!d && d.status === 'approved';
  if (!A.photos.length) throw new Error('Add at least one photo.');
  if (staff && !d && !val('a_printer')) throw new Error('Choose the printing company.');
  if (A.mode !== 'batch' && A.photos.length > 12) throw new Error('One design can have at most 12 photos. Choose "separate designs" or remove some.');
  const rates = {}; ['front', 'back', 'arms', 'lower', 'total'].forEach((k) => { const v = val('a_' + k); if (v !== '') { if (!/^\d+(\.\d+)?$/.test(v)) throw new Error('Rates must be numbers only.'); rates[k] = v; } });
  const approve = !!($('#a_approve') && $('#a_approve').checked);
  const cboss = staff && repl ? faceVal('a_cboss') : null;
  if (staff && repl && !cboss) throw new Error('Choose who asked for the changes.');
  if (R.state !== 'idle') throw new Error('Finish the recording first.');
  const clip = barClip('add'); let voiceOk = true;
  const finish = (msg) => toast(voiceOk ? msg : msg + ' The voice note did not upload: record it again on the design.', !voiceOk);
  // everything the save needs is read from the page now: the upload goes on even if this page is left
  const args = d ? { p_design: d.id, p_rates: rates, p_note: val('a_note') || null, p_changes_boss: cboss }
    : { p_printer: val('a_printer') || null, p_series: val('a_series') || null, p_rates: rates, p_note: val('a_note') || null, p_selected_boss: faceVal('a_boss'),
      p_received_on: val('a_date') || localDate(), p_tags: val('a_tags').split(',').map((t) => t.trim()).filter(Boolean), p_approve: approve, p_request: isPrinter() && S.addRequest ? S.addRequest.id : null };
  const items = [...A.photos], total = items.length, release = holdShots(items), mine = () => current === 'add' && document.contains(btn);
  // handed to the phone: the photos are with the app now, and the save happens when they are up
  const handed = (to) => { const here = mine(); doneShots(items); toast(HANDED); if (here) { resetAdd('design'); history.replaceState(null, '', to); route(); } refreshMe(); };
  try {
    if (!d && A.mode === 'batch') {
      // one design per photo, all in one batch. Each design is saved as soon as its photo is up, so whatever happens, what was sent is kept and the rest carries on.
      const batch = A.batch = A.batch || uuid(), left = () => items.filter((p) => !p.saved);
      if (NUPOK()) {
        const j = nJob(`${left().length} designs`, 'design'), cpath = nClip(j, clip);
        left().forEach((p) => { p.did = p.did || uuid(); const ph = nShot(j, p); nRpc(j, 'submit_design', Object.assign({ p_id: p.did, p_photos: [{ area: 'front', path: ph.path, thumb_path: ph.thumb_path }], p_batch: batch }, args), { okIf: 'already saved' }); nVoice(j, clip, cpath, p.did); });
        if (await nSend(btn, j, release)) { handed(home()); return; }
      }
      await upRun(btn, total, async (job) => {
        for (const p of left()) {
          const k = total - left().length; job.tick(k, `Saving design ${k + 1} of ${total}...`);
          const ph = await uploadShot(p); p.did = p.did || uuid();
          try { await within(UP.limit.save, rpc('submit_design', Object.assign({ p_id: p.did, p_photos: [{ area: 'front', path: ph.path, thumb_path: ph.thumb_path }], p_batch: batch }, args))); }
          catch (e) { if (!/already saved/i.test(e.message)) throw e; }   // it did go through on the earlier try
          voiceOk = await attachVoice(clip, p.did) && voiceOk;
          p.saved = true; p.job = false; URL.revokeObjectURL(p.url); if (A.photos.includes(p)) { A.photos = A.photos.filter((x) => x !== p); drawShots(); }
        }
        job.tick(total);
      }, release);
      finish(approve ? `${total} designs saved in the Library.` : `${total} designs sent for approval.`);
      if (!isPrinter()) loadLookups().catch(() => { });
      if (mine()) { resetAdd('design'); history.replaceState(null, '', isMgr() && !approve ? '#/approvals' : home()); route(); } else upLanded();
      refreshMe(); return;
    }
    const id = d ? d.id : uuid(); let saved = false;
    if (NUPOK()) {
      const j = nJob(d ? `New version of ${d.code}` : '1 design', d ? 'version' : 'design', { design: id }), cpath = nClip(j, clip);
      const photos = items.map((p) => { const ph = nShot(j, p); return { area: p.area, path: ph.path, thumb_path: ph.thumb_path }; });
      if (d) nRpc(j, 'submit_version', Object.assign({ p_photos: photos }, args), { once: true });
      else nRpc(j, 'submit_design', Object.assign({ p_id: id, p_photos: photos, p_batch: null }, args), { okIf: 'already saved' });
      nVoice(j, clip, cpath, id);
      if (await nSend(btn, j, release)) { if (mine()) S.addRequest = null; handed(d ? '#/design/' + d.id : home()); return; }
    }
    await upRun(btn, total, async (job) => {
      const photos = [];
      for (let i = 0; i < total; i++) { job.tick(i, `Uploading photo ${i + 1} of ${total}...`); const ph = await uploadShot(items[i]); photos.push({ area: items[i].area, path: ph.path, thumb_path: ph.thumb_path }); }
      job.tick(total, 'Saving...');
      if (!saved) {
        if (d) await once(() => rpc('submit_version', Object.assign({ p_photos: photos }, args)));
        else { try { await within(UP.limit.save, rpc('submit_design', Object.assign({ p_id: id, p_photos: photos, p_batch: null }, args))); } catch (e) { if (!/already saved/i.test(e.message)) throw e; } }
        saved = true;
      }
      voiceOk = await attachVoice(clip, id);
    }, release);
    const here = mine(); if (here) S.addRequest = null;
    doneShots(items);
    finish(approve ? 'Design saved in the Library.' : 'Sent for approval.');
    if (!isPrinter()) loadLookups().catch(() => { });
    if (here) { resetAdd('design'); history.replaceState(null, '', '#/design/' + id); route(); } else upLanded();
    refreshMe();
  } finally { if (document.contains(btn)) btn.textContent = goLabel(); }
});
ACT.submitColor = (btn) => busy(btn, async () => {
  const d = A.design; if (!A.photos.length) throw new Error('Add at least one photo.');
  const approve = !!($('#a_approve') && $('#a_approve').checked);
  if (R.state !== 'idle') throw new Error('Finish the recording first.');
  const clip = barClip('add'), col = A.color, note = val('a_note') || null;
  const items = [...A.photos], total = items.length, release = holdShots(items), mine = () => current === 'color' && document.contains(btn);
  try {
    let r = null, voiceOk = true;
    if (NUPOK()) {
      const j = nJob(`New colour of ${d.code}`, 'color', { design: d.id }), cpath = nClip(j, clip);
      const photos = items.map((p) => { const ph = nShot(j, p); return { area: p.area, path: ph.path, thumb_path: ph.thumb_path }; });
      nRpc(j, 'submit_color', { p_design: d.id, p_color: col ? col.id : null, p_note: note, p_photos: photos, p_approve: approve }, { once: true, keep: true }); nVoice(j, clip, cpath, d.id);
      if (await nSend(btn, j, release)) { const here = mine(); doneShots(items); toast(HANDED); if (here) { resetAdd('design'); history.replaceState(null, '', '#/design/' + d.id); route(); } refreshMe(); return; }
    }
    await upRun(btn, total, async (job) => {
      const photos = [];
      for (let i = 0; i < total; i++) { job.tick(i, `Uploading photo ${i + 1} of ${total}...`); const ph = await uploadShot(items[i]); photos.push({ area: items[i].area, path: ph.path, thumb_path: ph.thumb_path }); }
      job.tick(total, 'Saving...');
      if (!r) r = await once(() => rpc('submit_color', { p_design: d.id, p_color: col ? col.id : null, p_note: note, p_photos: photos, p_approve: approve }));
      voiceOk = await attachVoice(clip, d.id);
    }, release);
    if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { });
    const here = mine(); doneShots(items);
    toast((approve ? 'Colour saved.' : 'Colour sent for approval.') + (voiceOk ? '' : ' The voice note did not upload: record it again on the design.'), !voiceOk);
    if (here) { resetAdd('design'); D = d; DV = r.id; history.replaceState(null, '', '#/design/' + d.id); route(); } else upLanded();
    refreshMe();
  } finally { if (document.contains(btn)) btn.textContent = goLabel(); }
});
