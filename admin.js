'use strict';
/* Printers, series, logins, alerts, the More page, and photos shared in from other apps. */

// ------------------------------------------------------------------ printing companies
PAGES.printers = async (view, _a, alive) => {
  setTop('Printers');
  S.printers = await rpc('list_printers'); if (!alive()) return;
  const canEdit = ['owner', 'boss', 'employee'].includes(role());
  view.innerHTML = (canEdit ? '<button class="btn full" data-act="printerSheet" style="margin-bottom:12px">+ Add printing company</button>' : '') +
    (S.printers.length ? `<div class="list">${S.printers.map((p) => `<a href="#/printer/${p.id}" class="${p.active ? '' : 'off'}"><div class="grow"><div class="t">${esc(p.name)} <span class="pill">${esc(p.code || '')}</span>${p.test ? ' <span class="pill tryout">Try-out</span>' : ''}${p.sent_back ? ` <span class="pill hot">${p.sent_back} sent back</span>` : ''}</div>
      <div class="s">${p.approved} approved \u00B7 ${p.total} shown in all${p.active ? '' : ' \u00B7 switched off'}</div></div><span class="go">\u203A</span></a>`).join('')}</div>`
      : '<div class="empty"><b>No printing companies yet</b>Add the companies that print for you. Each design is kept under its printer.</div>');
};
function printerForm(p) {
  p = p || {};
  return `<h2>${p.id ? 'Edit printing company' : 'Add printing company'}</h2>
    <label class="f">Company name<input id="p_name" value="${esc(p.name || '')}"></label>
    <label class="f">Short code for design codes${p.id ? '' : ' (leave empty to make it from the name)'}<input id="p_code" value="${esc(p.code || '')}" maxlength="6" autocapitalize="characters" placeholder="for example RS"></label>
    <label class="f">Contact person<input id="p_contact" value="${esc(p.contact || '')}"></label>
    <label class="f">Phone<input id="p_phone" inputmode="tel" value="${esc(p.phone || '')}"></label>
    <label class="f">Notes<textarea id="p_notes">${esc(p.notes || '')}</textarea></label>
    ${p.id ? `<label class="check"><input type="checkbox" id="p_active" ${p.active ? 'checked' : ''}> In use (untick to hide from new uploads)</label>` : ''}
    <label class="check"><input type="checkbox" id="p_series" ${p.can_series ? 'checked' : ''} ${role() === 'owner' ? '' : 'disabled'}> <span>Can choose the series when sending for approval<small>${role() === 'owner' ? 'The printer sees the series names, not the rate limits. It is a suggestion: whoever approves can change it.' : 'Only the owner can change this.'}</small></span></label>
    <button class="btn full" data-act="printerSave" data-id="${p.id || ''}">Save</button>`;
}
ACT.printerSheet = (el) => sheet(printerForm(S.printers.find((p) => p.id === el.dataset.id)));
ACT.printerSave = (btn) => busy(btn, async () => {
  const act = $('#p_active');
  await rpc('save_printer', { p_id: btn.dataset.id || null, p_name: val('p_name'), p_contact: val('p_contact'), p_phone: val('p_phone'), p_notes: val('p_notes'), p_active: act ? act.checked : true, p_code: val('p_code') || null, p_can_series: role() === 'owner' ? $('#p_series').checked : null });
  closeSheet(); toast('Saved'); S.printers = await rpc('list_printers'); route();
});
PAGES.printer = async (view, args, alive) => {
  setTop('Printer', true);
  if (!S.printers.length) S.printers = await rpc('list_printers');
  const p = S.printers.find((x) => x.id === args[0]); if (!p) { view.innerHTML = '<div class="empty"><b>Printer not found</b></div>'; return; }
  setTop(p.name, true);
  const canEdit = ['owner', 'boss', 'employee'].includes(role());
  const c = await rpc('design_counts', { p_printer: p.id }); if (!alive()) return;
  const st = { k: 'a' };   // a = all approved, s:<id> = one series, w = waiting, n = not selected
  view.innerHTML = `<div class="card"><div class="row"><div class="grow"><div class="bold" style="font-size:17px">${esc(p.name)} <span class="pill">${esc(p.code || '')}</span></div>
    <div class="small mute">${[p.contact, p.phone].filter(Boolean).map(esc).join(' \u00B7 ') || 'No contact details'}</div>${p.notes ? `<div class="small" style="margin-top:6px">${esc(p.notes)}</div>` : ''}</div>
    ${canEdit ? `<button class="btn small soft" data-act="printerSheet" data-id="${p.id}">Edit</button>` : ''}</div>
    <div class="small mute" style="margin-top:8px">${c.approved} approved \u00B7 ${c.total} shown in all</div></div>
    <div class="chips"><button class="chip" data-s="a">Approved (${c.approved})</button>${c.series.sort(byName).map((x) => `<button class="chip" data-s="s:${x.id}">${esc(x.name)} (${x.n})</button>`).join('')}<button class="chip" data-s="w">Waiting (${c.pending})</button><button class="chip ${c.sent_back ? 'hot' : ''}" data-s="b">Sent back (${c.sent_back})</button><button class="chip" data-s="n">Not selected (${c.archived})</button></div><div id="g"></div>`;
  const draw = () => grid($('#g'), () => ({ p_view: st.k === 'w' ? 'pending' : st.k === 'b' ? 'sent_back' : st.k === 'n' ? 'archive' : 'library', p_series: st.k.startsWith('s:') ? st.k.slice(2) : null, p_printer: p.id }), '<div class="empty"><b>No designs in this list</b></div>', alive);
  chipRow(view, () => st.k, (v) => { st.k = v; draw(); });
  await draw();
};

// ------------------------------------------------------------------ series
PAGES.series = async (view, _a, alive) => {
  setTop('Series', true);
  S.series = await rpc('list_series'); if (!alive()) return;
  view.innerHTML = (isMgr() ? '<button class="btn full" data-act="seriesSheet" style="margin-bottom:12px">+ Add series</button>' : '') +
    (S.series.length ? `<div class="list">${S.series.map((s) => `<div class="item ${s.active ? '' : 'off'}" ${isMgr() ? `data-act="seriesSheet" data-id="${s.id}"` : ''}><div class="grow"><div class="t">${esc(s.name)} <span class="pill">${esc(s.code || '')}</span></div>
      <div class="s">${s.rate_limit != null ? 'Print rate up to ' + money(s.rate_limit) + ' per piece' : 'No rate limit set'} \u00B7 ${s.designs} designs${s.active ? '' : ' \u00B7 switched off'}</div></div>${isMgr() ? '<span class="go">\u203A</span>' : ''}</div>`).join('')}</div>
      <p class="small mute center">When a rate is typed, the app picks the series whose limit it fits. A design above the limit is marked "Exception".</p>`
      : '<div class="empty"><b>No series yet</b>Add your series with the most you spend on printing for each, for example 200 series, \u20B910.</div>');
};
ACT.seriesSheet = (el) => {
  const s = S.series.find((x) => x.id === el.dataset.id) || {};
  sheet(`<h2>${s.id ? 'Edit series' : 'Add series'}</h2>
    <label class="f">Series name<input id="se_name" value="${esc(s.name || '')}" placeholder="200 series"></label>
    <label class="f">Short code for design codes${s.id ? '' : ' (leave empty to make it from the name)'}<input id="se_code" value="${esc(s.code || '')}" maxlength="6" autocapitalize="characters" placeholder="for example 200"></label>
    <label class="f">Most you spend on printing, per piece (\u20B9)<input id="se_limit" inputmode="decimal" value="${s.rate_limit != null ? s.rate_limit : ''}" placeholder="10"></label>
    ${s.id ? `<label class="check"><input type="checkbox" id="se_active" ${s.active ? 'checked' : ''}> In use</label>` : ''}
    <button class="btn full" data-act="seriesSave" data-id="${s.id || ''}">Save</button>`);
};
ACT.seriesSave = (btn) => busy(btn, async () => {
  const lim = val('se_limit'), act = $('#se_active');
  if (lim !== '' && !/^\d+(\.\d+)?$/.test(lim)) throw new Error('The limit must be a number.');
  await rpc('save_series', { p_id: btn.dataset.id || null, p_name: val('se_name'), p_rate_limit: lim === '' ? null : +lim, p_active: act ? act.checked : true, p_code: val('se_code') || null });
  closeSheet(); toast('Saved'); S.series = await rpc('list_series'); route();
});

// ------------------------------------------------------------------ logins
let LOGINS = [];
PAGES.logins = async (view, _a, alive) => {
  setTop('Logins', true);
  LOGINS = await rpc('list_logins'); if (!alive()) return;
  view.innerHTML = `<button class="btn full" data-act="loginSheet" style="margin-bottom:12px">+ Add login</button><div class="list">${LOGINS.map((l) => `
    <div class="item ${l.active ? '' : 'off'}" data-act="loginSheet" data-id="${l.id}"><div class="grow"><div class="t">${esc(l.name)} <span class="pill">${ROLES[l.role]}</span></div>
    <div class="s">Username: ${esc(l.username)}${l.printer ? ' \u00B7 ' + esc(l.printer) : ''}${l.role === 'employee' ? (l.can_upload ? ' \u00B7 uploads designs' : ' \u00B7 no design uploads') + (l.can_market ? ' \u00B7 sees market photos' : ' \u00B7 no market photos') + (l.supervisor ? ' \u00B7 supervisor' : '') : ''}${l.test ? ' \u00B7 try-out login' : ''}${l.active ? '' : ' \u00B7 switched off'}</div></div><span class="go">\u203A</span></div>`).join('')}</div>
    <p class="small mute center">Printer logins see only their own company's designs. They cannot see other printers, your series limits or private voice notes.</p>`;
};
ACT.loginSheet = (el) => {
  const l = LOGINS.find((x) => x.id === el.dataset.id), me = l && l.id === S.me.id;
  const roles = Object.keys(ROLES).filter((r) => role() === 'owner' || !['owner', 'boss'].includes(r));
  if (l && !roles.includes(l.role)) return toast('Only the owner can change owner and boss logins.', true);
  sheet(`<h2>${l ? 'Edit login' : 'Add login'}</h2>
    <label class="f">Name<input id="lg_name" value="${esc(l ? l.name : '')}"></label>
    ${l ? `<p class="small mute">Username: <b>${esc(l.username)}</b></p>` : `<label class="f">Username (for logging in, no spaces)<input id="lg_user" autocapitalize="none" autocomplete="off"></label>`}
    <label class="f">Type<select id="lg_role" ${me ? 'disabled' : ''}>${roles.map((r) => opt(r, ROLES[r], l ? l.role === r : r === 'employee')).join('')}</select></label>
    <label class="f" id="lg_pwrap">Printing company<select id="lg_printer">${opt('', 'Choose printing company', !l || !l.printer_id)}${S.printers.filter((p) => p.active || (l && p.id === l.printer_id)).map((p) => opt(p.id, p.name, l && l.printer_id === p.id)).join('')}</select></label>
    ${l ? (me ? '' : `<label class="check"><input type="checkbox" id="lg_active" ${l.active ? 'checked' : ''}> Login is on</label>`) : `<label class="f">Password (at least 6 characters)<input id="lg_pass" type="text" autocomplete="off" autocapitalize="none"></label>`}
    <label class="check" id="lg_rwrap"><input type="checkbox" id="lg_req" ${l && l.can_request ? 'checked' : ''}> Can ask printers for changes and send voice notes</label>
    <label class="check" id="lg_uwrap"><input type="checkbox" id="lg_up" ${l && l.can_upload ? 'checked' : ''}> <span>Can upload designs for printers<small>New designs, corrected versions and colour matchings. Market photos are open to every employee.</small></span></label>
    <label class="check" id="lg_mwrap"><input type="checkbox" id="lg_mk" ${l && l.can_market ? 'checked' : ''} ${role() === 'owner' ? '' : 'disabled'}> <span>Can see market photos<small>${role() === 'owner' ? 'The full Market photos tab and the Gallery. Without it, only the photos this login added itself that are still undecided.' : 'Only the owner can change this.'}</small></span></label>
    ${SRV() >= 18 && !(l && l.test) ? `<label class="check" id="lg_swrap"><input type="checkbox" id="lg_sup" ${l && l.supervisor ? 'checked' : ''} ${role() === 'owner' ? '' : 'disabled'}> <span>Supervisor<small>${role() === 'owner' ? 'Can be included on a market photo when it is given. That photo then shows on this login\'s To-Do, without the rest of Market photos.' : 'Only the owner can change this.'}</small></span></label>` : ''}
    ${l && l.test ? '<p class="small mute">This is a try-out login. It is opened from Settings, never with a password.</p>' : ''}
    <button class="btn full" data-act="loginSave" data-id="${l ? l.id : ''}">Save</button>
    ${l && !me && !l.test ? `<button class="btn line full" style="margin-top:8px" data-act="passSheet" data-id="${l.id}">Set a new password</button>` : ''}`);
  if (l && l.test) { $('#lg_role').disabled = true; const a = $('#lg_active'); if (a) a.closest('label').hidden = true; }
  const sync = () => { $('#lg_pwrap').hidden = $('#lg_role').value !== 'printer'; $('#lg_rwrap').hidden = $('#lg_uwrap').hidden = $('#lg_mwrap').hidden = $('#lg_role').value !== 'employee'; if ($('#lg_swrap')) $('#lg_swrap').hidden = $('#lg_role').value !== 'employee'; }; $('#lg_role').onchange = sync; sync();
};
ACT.loginSave = (btn) => busy(btn, async () => {
  const id = btn.dataset.id, r = val('lg_role'), pr = r === 'printer' ? (val('lg_printer') || null) : null, req = r === 'employee' && $('#lg_req').checked, up = r === 'employee' && $('#lg_up').checked, mk = role() === 'owner' ? (r === 'employee' && $('#lg_mk').checked) : null;   // only the owner decides who sees market photos
  const was = (LOGINS.find((x) => x.id === id) || {}).supervisor || false, sup = $('#lg_sup') && role() === 'owner' ? (r === 'employee' && $('#lg_sup').checked) : null; let made = id;
  if (id) { const act = $('#lg_active'); await rpc('update_login', { p_id: id, p_name: val('lg_name'), p_role: r, p_printer: pr, p_active: act ? act.checked : true, p_can_request: req, p_can_upload: up, p_can_market: mk }); }
  else made = (await rpc('create_login', { p_username: val('lg_user').toLowerCase(), p_name: val('lg_name'), p_role: r, p_printer: pr, p_password: $('#lg_pass').value, p_can_request: req, p_can_upload: up, p_can_market: mk })).id;
  if (sup !== null && sup !== was && (r === 'employee' || was)) await rpc('set_supervisor', { p_id: made, p_on: sup });   // only the owner decides who is a supervisor
  closeSheet(); toast(id ? 'Saved' : 'Login added. Share the username and password with them.'); route();
});
ACT.passSheet = (el) => { const l = LOGINS.find((x) => x.id === el.dataset.id); sheet(`<h2>New password for ${esc(l.name)}</h2><label class="f">New password (at least 6 characters)<input id="np_pass" type="text" autocomplete="off" autocapitalize="none"></label><button class="btn full" data-act="passSave" data-id="${l.id}">Set password</button>`); };
ACT.passSave = (btn) => busy(btn, async () => { await rpc('set_login_password', { p_id: btn.dataset.id, p_password: $('#np_pass').value }); closeSheet(); toast('Password changed'); });
ACT.myPassSheet = () => sheet(`<h2>Change my password</h2><label class="f">New password (at least 6 characters)<input id="mp_1" type="password" autocomplete="new-password"></label><label class="f">New password again<input id="mp_2" type="password" autocomplete="new-password"></label><button class="btn full" data-act="myPassSave">Change password</button>`);
ACT.myPassSave = (btn) => busy(btn, async () => {
  const a = $('#mp_1').value; if (a.length < 6) throw new Error('Password must be at least 6 characters.'); if (a !== $('#mp_2').value) throw new Error('The two passwords are not the same.');
  const { error } = await sb.auth.updateUser({ password: a }); if (error) throw new Error(friendly(error));
  closeSheet(); toast('Password changed');
});

// ------------------------------------------------------------------ bosses
let BOSS_PHOTO = null;   // a new face photo picked in the sheet, not saved yet
PAGES.bosses = async (view, _a, alive) => {
  setTop('People', true);
  S.bosses = await rpc('list_bosses'); if (!alive()) return;
  view.innerHTML = (isMgr() ? '<button class="btn full" data-act="bossSheet" style="margin-bottom:12px">+ Add person</button>' : '') +
    (S.bosses.length ? `<div class="list">${S.bosses.map((b) => `<div class="item ${b.active ? '' : 'off'}" ${isMgr() ? `data-act="bossSheet" data-id="${b.id}"` : ''}>${face(b)}<div class="grow"><div class="t">${esc(b.name)}</div><div class="s">${b.login ? 'Login: ' + esc(b.login) : 'No login attached'}${b.active ? '' : ' \u00B7 switched off'}</div></div>${isMgr() ? '<span class="go">\u203A</span>' : ''}</div>`).join('')}</div>`
      : '<div class="empty"><b>No people yet</b>Add the people who select designs, each with a face photo. A person does not need a login.</div>') +
    '<p class="small mute center">These faces are used for "Selected by" and "Who asked for the changes". When a face has a login attached, the app picks that person by itself for whoever is logged in.</p>';
  hydrate(view);
};
ACT.bossSheet = async (el) => {
  const b = S.bosses.find((x) => x.id === el.dataset.id) || {}; BOSS_PHOTO = null;
  let logins = []; try { logins = (await rpc('list_logins')).filter((l) => l.role !== 'printer' && (l.active || l.id === b.profile_id)); } catch (e) { }
  sheet(`<h2>${b.id ? 'Edit person' : 'Add person'}</h2>
    <div class="row" style="margin-bottom:12px"><span class="face big" id="bo_face">${b.photo ? img(b.photo) : '<i>?</i>'}</span><button class="btn soft small" data-act="bossPick">${b.photo ? 'Change photo' : 'Add face photo'}</button><input type="file" id="bo_file" accept="image/*" hidden></div>
    <label class="f">Name<input id="bo_name" value="${esc(b.name || '')}"></label>
    <label class="f">Login account<select id="bo_login">${opt('', 'No login', !b.profile_id)}${logins.map((l) => opt(l.id, `${l.name} (${ROLES[l.role]})`, l.id === b.profile_id)).join('')}</select></label>
    ${b.id ? `<label class="check"><input type="checkbox" id="bo_active" ${b.active ? 'checked' : ''}> In use</label>` : ''}
    <button class="btn full" data-act="bossSave" data-id="${b.id || ''}">Save</button>`);
  hydrate($('#sheet'));
  $('#bo_file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode();
      const s = Math.min(im.naturalWidth, im.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = Math.min(400, s);
      cv.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.85));
      BOSS_PHOTO = { blob, url: URL.createObjectURL(blob) }; $('#bo_face').innerHTML = `<img src="${BOSS_PHOTO.url}" alt="">`;
    } catch (err) { toast('That file is not a photo.', true); }
  };
};
ACT.bossPick = () => $('#bo_file').click();
ACT.bossSave = (btn) => busy(btn, async () => {
  const id = btn.dataset.id || null, old = S.bosses.find((x) => x.id === id) || {}; let photo = old.photo || null;
  if (!val('bo_name')) throw new Error('Enter the name.');
  if (BOSS_PHOTO) { photo = `${S.me.id}/${uuid()}.jpg`; const up = await sb.storage.from('media').upload(photo, BOSS_PHOTO.blob, { contentType: 'image/jpeg' }); if (up.error) throw new Error('Photo upload failed. ' + friendly(up.error)); }
  const act = $('#bo_active'), r = await rpc('save_boss', { p_id: id, p_name: val('bo_name'), p_photo: photo, p_active: act ? act.checked : true, p_profile: val('bo_login') || null });
  if (r.old_photo) sb.storage.from('media').remove([r.old_photo]).catch(() => { });
  BOSS_PHOTO = null; closeSheet(); toast('Saved'); S.bosses = await rpc('list_bosses'); await refreshMe(); route();
});

// ------------------------------------------------------------------ alerts
PAGES.alerts = async (view, _a, alive) => {
  setTop('Alerts', true);
  const items = await rpc('list_alerts', { p_limit: 60 }); if (!alive()) return;
  S.me.unseen = 0; drawBell();
  const text = (a) => ({ submitted: 'New design sent for approval', resubmitted: 'Corrected design sent again', 'replacement sent': 'Replacement sent for approval', approved: 'Approved' + (a.detail ? ' for ' + a.detail : ''), replaced: 'Replacement approved',
    'sent back': 'Sent back' + (a.detail ? ': ' + a.detail : ''), 'not selected': 'Not selected' + (a.detail ? ': ' + a.detail : ''), 'voice note': 'New voice note', 'series changed': 'Moved to ' + (a.detail || 'another series'),
    'changes asked': 'Changes asked' + (a.detail ? ': ' + a.detail : ''), 'series set': 'Series chosen' + (a.detail ? ': ' + a.detail : ''), 'colour added': 'Colour matching sent for approval', 'colour approved': 'Colour matching approved',
    'colour sent back': 'Colour sent back' + (a.detail ? ': ' + a.detail : ''), 'colour not selected': 'Colour not selected', 'colour removed': 'Colour removed', 'copied as it is': 'Used in another series, as it is', 'copied with changes': 'Used in another series, with changes', 'copied to another series': 'Copied to another series' }[a.action] || a.action);
  view.innerHTML = items.length ? `<div class="list">${items.map((a) => `<a href="#/design/${a.design_id}"><div class="th">${img(a.thumb)}</div><div class="grow"><div class="t">${a.new ? '\u25CF ' : ''}${esc(a.code)}</div>
    <div class="s">${esc(text(a))}</div><div class="s">${ftime(a.at)}${a.by ? ' \u00B7 ' + esc(a.by) : ''}</div></div><span class="go">\u203A</span></a>`).join('')}</div>`
    : '<div class="empty"><b>No alerts yet</b>Approvals, designs sent back and new uploads will show here.</div>';
  hydrate(view);
};

// ------------------------------------------------------------------ more
PAGES.more = async (view) => {
  setTop('Settings');
  const owner = role() === 'owner' && !S.me.is_test; if (owner) { try { S.settings = await rpc('get_settings') || {}; } catch (e) { } }
  const rows = [];
  if (!isPrinter()) rows.push(['#/series', 'Series', isMgr() ? 'Names and print rate limits' : 'See the series and their limits']);
  if (!isPrinter()) rows.push(['#/bosses', 'People', 'Names and face photos, and the login each one uses']);
  if (isMgr()) rows.push(['#/logins', 'Logins', 'Employees, view-only and printer logins']);
  view.innerHTML = `<div class="card"><div class="bold" style="font-size:17px">${esc(S.me.name)}</div><div class="small mute">${ROLES[S.me.role]}${S.me.printer ? ' \u00B7 ' + esc(S.me.printer) : ''} \u00B7 username ${esc(S.me.username)}</div></div>
    <div class="list">${rows.map(([h, t, s]) => `<a href="${h}"><div class="grow"><div class="t">${t}</div><div class="s">${s}</div></div><span class="go">\u203A</span></a>`).join('')}
    ${isMgr() ? `<div class="item" data-act="briefToSheet"><div class="grow"><div class="t">Market briefs go to</div><div class="s">${esc((S.settings.market_assignee || {}).name || 'Nobody chosen yet')}</div></div><span class="go">\u203A</span></div>` : ''}
    <div class="item" data-act="langSheet" data-nt><div class="grow"><div class="t">Language</div><div class="s">${LANGS[LANG]}${LANG === 'en' ? '' : ' \u00B7 ' + LANG_EN[LANG]}</div></div><span class="go">\u203A</span></div>
    <div class="item" data-act="upHelp"><div class="grow"><div class="t">Uploads with the app closed</div><div class="s">${NUPOK() ? 'On for this phone. After "You can close the app", the phone finishes by itself.' : window.Android ? 'Needs the newer app (1.9). Until then, keep the app open while photos upload.' : 'Only in the Android app. Here, keep this page open while photos upload.'}</div></div><span class="go">\u203A</span></div>
    ${isMgr() || CHANNEL === 'beta' ? `<div class="item" data-act="${CHANNEL === 'beta' ? 'betaSheet' : 'betaAsk'}"><div class="grow"><div class="t">Beta version</div><div class="s">${CHANNEL === 'beta' ? `On for this ${DEVICE}. New builds come here first.` : `Off. This ${DEVICE} uses the Live version.`}</div></div><span class="go">\u203A</span></div>` : ''}
    ${owner ? `<div class="item" data-act="testEnter" data-id="printer"><div class="grow"><div class="t">Try the printer's view</div><div class="s">See the app as a printing company does, on a dummy company called Test Printer</div></div><span class="go">\u203A</span></div>
    <div class="item" data-act="testEnter" data-id="employee"><div class="grow"><div class="t">Try the employee's view</div><div class="s">See the app as an employee does, on a dummy login</div></div><span class="go">\u203A</span></div>
    ${S.settings.test_data ? `<div class="item" data-act="testClearAsk"><div class="grow"><div class="t">Remove test data</div><div class="s">${S.settings.test_data} ${S.settings.test_data === 1 ? 'thing' : 'things'} left from trying out</div></div><span class="go">\u203A</span></div>` : ''}` : ''}
    ${S.me.is_test ? `<div class="item" data-act="testBack"><div class="grow"><div class="t">Back to my login</div><div class="s">Leave the try-out view</div></div><span class="go">\u203A</span></div></div>`
      : `<div class="item" data-act="myPassSheet"><div class="grow"><div class="t">Change my password</div></div><span class="go">\u203A</span></div>
    <div class="item" data-act="logout"><div class="grow"><div class="t" style="color:var(--red)">Log out</div></div></div></div>`}
    <p class="small mute center">Printing ${esc(appVersion())} \u00B7 Dua Garments</p>`;
  checkBuild();
};
ACT.testClearAsk = () => sheet(`<h2>Remove test data?</h2><p class="mute">Everything under Test Printer and everything the two try-out logins made is deleted: designs, requests, market photos and voice notes. Real designs and photos are not touched. This cannot be undone.</p>
  <button class="btn red full" data-act="testClear">Remove test data</button><button class="btn line full" style="margin-top:8px" data-act="closeSheet">Keep it</button>`);
ACT.testClear = (btn) => busy(btn, async () => {
  const r = await rpc('test_clear');
  if (r.paths && r.paths.length) { for (let i = 0; i < r.paths.length; i += 100) await sb.storage.from('media').remove(r.paths.slice(i, i + 100)).catch(() => { }); }
  closeSheet(); toast('Test data removed.'); await loadLookups(); refreshMe(); route();
});
ACT.briefToSheet = async () => {
  const logins = (await rpc('list_logins')).filter((l) => l.active && ['employee', 'boss', 'owner'].includes(l.role)), cur = (S.settings.market_assignee || {}).id;
  sheet(`<h2>Market briefs go to</h2><p class="small mute">When a boss gives a market photo to someone, it goes to this login unless another is chosen.</p>
    <label class="f">Login<select id="bt_login">${opt('', 'Nobody', !cur)}${logins.map((l) => opt(l.id, `${l.name} (${ROLES[l.role]})`, l.id === cur)).join('')}</select></label><button class="btn full" data-act="briefToSave">Save</button>`);
};
ACT.briefToSave = (btn) => busy(btn, async () => { await rpc('set_setting', { p_key: 'market_assignee', p_value: val('bt_login') || null }); S.settings = await rpc('get_settings'); closeSheet(); toast('Saved'); route(); });
function appVersion() {
  let shell = ''; try { if (window.Android && window.Android.appVersion) shell = ' \u00B7 app ' + window.Android.appVersion(); } catch (e) { }
  return `version ${CFG.version}${CHANNEL === 'beta' ? ' Beta' : ''}${BUILD && BUILD !== CFG.version ? ' (' + BUILD + ')' : ''}${shell}`;
}

// ------------------------------------------------------------------ photos shared from WhatsApp or the gallery (Share > Printing)
window.onShared = async function (names) {
  try {
    const files = [];
    for (const n of names || []) { const r = await fetch('__shared/' + encodeURIComponent(n)); if (r.ok) { const b = await r.blob(); files.push(new File([b], n, { type: b.type || 'image/jpeg' })); } }
    if (!files.length) return;
    if (!S.me) { S.pendingShare = files; toast('Log in to add the shared photos.'); return; }
    if (!canAdd()) { if (canMarket()) return sharedToMarket(files); return toast('This login cannot add designs.', true); }
    if (current === 'add' && $('#shots')) { addFiles(files); return; }
    S.pendingShare = files; if (location.hash === '#/add') route(); else location.hash = '#/add';
  } catch (e) { toast('Could not open the shared photos.', true); }
};

boot().then(() => { window.PRINTING_BOOTED = true; const k = document.getElementById('stuck'); if (k) k.remove(); try { if (window.Android && window.Android.pageReady) window.Android.pageReady(); } catch (e) { } });

ACT.upHelp = () => sheet(`<h2>Uploads with the app closed</h2>${NUPOK() ? `<p>After you send photos, the app first prepares them. Keep it open for those few seconds. When it says <b>You can close the app</b>, the phone uploads by itself and shows a notification with the progress.</p>
  <p class="mute">If uploads stop when the app is closed, the phone is saving battery. Open the phone's Settings, then Apps, Printing, Battery, and choose <b>Unrestricted</b> (on Xiaomi, Oppo, Vivo and Realme also allow <b>Autostart</b>).</p>
  <p class="mute">If the phone has no internet for more than about an hour, open the app once and the upload carries on.</p>` : window.Android ? '<p>This needs the newer Printing app (1.9). With this app, keep it open until the bar at the top is gone.</p>'
  : '<p>A web page cannot upload after it is closed, on a computer or on an iPhone. Keep this page open until the bar at the top is gone. It can stay in the background on a computer; on an iPhone keep it on screen.</p><p class="mute">The Android app uploads by itself with the app closed.</p>'}
  <button class="btn full" data-act="closeSheet">OK</button>`);
