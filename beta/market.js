'use strict';
/* Market photos (competitors' garments seen on trips), the trips album, briefs and follow-up, printers' requests, and the side menu. */

// ------------------------------------------------------------------ side menu: every section this login can open
function menuItems() {
  const r = role(), n = S.me || {};
  const disp = SRV() >= 18 ? [['dispatch', r !== 'printer' && n.dispatch_today ? `Dispatch <span class="mute small">\u00B7 ${n.dispatch_today} today</span>` : 'Dispatch']] : [];   // what the printers are sending
  if (r === 'printer') return [['mine', 'My designs'], ['requests', 'Requests', n.requests], ['pseries', 'Series']].concat(disp, [['alerts', 'Alerts', n.unseen], ['more', 'Settings']]);
  const it = [['library', 'Library']];
  if (isMgr()) it.push(['approvals', 'Approvals', n.approvals]);
  if (r !== 'viewer') { it.push(['todo', 'To-Do', n.todo_new != null ? n.todo_new : n.todo, n.todo_follow], ['market', 'Market photos', n.market_new]); if (isMgr() || n.can_market) it.push(['gallery', 'Gallery']); }   // the gallery goes with seeing market photos
  it.push(['noseries', 'Series pending', n.noseries], ['printers', 'Printers']); disp.forEach((d) => it.push(d)); it.push(['archive', 'Archive']);
  if (r === 'employee') it.push(['mine', 'My uploads']);
  it.push(['alerts', 'Alerts', n.unseen], ['more', 'Settings']);
  return it;
}
ACT.drawer = () => {
  let d = $('#drawer'); if (!d) { d = document.createElement('div'); d.id = 'drawer'; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d || e.target.closest('a')) closeDrawer(); }; }
  d.innerHTML = `<nav><div class="who2"><span class="face"><i>${esc((S.me.name || '?').trim().charAt(0).toUpperCase())}</i></span><b>${esc(S.me.name)}</b><span>${esc(S.me.printer || 'Dua Garments')}</span></div>${menuItems().map(([k, l, b, y]) => `<a href="#/${k}" class="${current === k ? 'on' : ''}">${ICON[k === 'mine' && isPrinter() ? 'library' : MENU_ICON[k]] || ''}<span class="lb">${l}</span>${b ? `<span class="dot">${b}</span>` : ''}${y ? `<span class="dot amber">${y}</span>` : ''}</a>`).join('')}</nav>`;
  d.hidden = false; requestAnimationFrame(() => d.classList.add('open'));
};
function closeDrawer() { const d = $('#drawer'); if (!d || d.hidden) return; d.classList.remove('open'); setTimeout(() => { d.hidden = true; }, 180); }

// ------------------------------------------------------------------ market photos, kept like a phone gallery: by the day they were uploaded
const MSTATE = { new: 'No decision yet', rejected: 'Rejected', sonu: 'Given, not sent to a printer yet', printer: 'With the printer', sample: 'Sample waiting for approval', done: 'Done' };
const MK = { state: 'new', sel: null, list: null };
let MQ = null;   // the photos of the list on screen, in order: for swiping from one to the next
const briefTo = () => (S.settings && S.settings.market_assignee) || null;
const isBriefLogin = () => { const t = briefTo(); return !!(t && S.me && t.id === S.me.id); };   // the login that gets the briefs (Sonu)
const canTick = () => MK.state === 'new' && (isMgr() || isBriefLogin());
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'employee';
const ago = (days) => (days <= 0 ? 'today' : days === 1 ? '1 day ago' : days + ' days ago');
const dayKey = (s) => { const d = new Date(s); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
function dayLabel(k) { const t = dayKey(new Date().toISOString()), y = dayKey(new Date(Date.now() - 864e5).toISOString()); return k === t ? 'Today' : k === y ? 'Yesterday' : fdate(k); }
// all photos, newest first, grouped by upload day
// first: photos shown ahead of the days (the ones that came back), left out of their own day
function byDay(r, first) {
  first = first || [];
  const all = [].concat(...r.trips.map((t) => t.photos)).filter((p) => !first.includes(p)).sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0)), g = [];
  all.forEach((p) => { const k = dayKey(p.created_at); if (!g.length || g[g.length - 1].k !== k) g.push({ k, photos: [] }); g[g.length - 1].photos.push(p); });
  MQ = { ids: first.concat(all).map((p) => p.id), thumbs: Object.fromEntries(first.concat(all).map((p) => [p.id, p.thumb])) }; return g;
}
// photos whose design was deleted: they wait for a new decision, ahead of everything else under New
const cameBack = (r) => [].concat(...r.trips.map((t) => t.photos)).filter((p) => p.came_back).sort((a, b) => (a.returned_at < b.returned_at ? 1 : a.returned_at > b.returned_at ? -1 : 0));
const BACKMARK = '<span class="mk back">Came back</span>';
// the small mark on a photo: what became of it
function mMark(p) {
  if (p.state === 'rejected') return '<span class="mk no" title="Rejected"></span>';
  if (p.state === 'sonu') return `<span class="mk who">${esc(firstName(p.assignee).slice(0, 5))}</span>`;
  if (p.state === 'printer') return `<span class="mk pr">${esc((p.printers[0] || {}).code || '')}${p.printers.length > 1 ? '+' : ''}</span>`;
  if (p.state === 'sample') return '<span class="mk wait">\u23F1</span>';
  if (p.state === 'done') return '<span class="mk ok">\u2713</span>';
  return '';
}
function mThumb(p, marks) {
  const picked = MK.sel && MK.sel.has(p.id);
  return MK.sel ? `<button type="button" class="mph ${picked ? 'picked' : ''}" data-act="mPick" data-id="${p.id}">${img(p.thumb)}${p.came_back ? BACKMARK : ''}<span class="tick">${picked ? '\u2713' : ''}</span></button>`
    : `<a class="mph" href="#/mphoto/${p.id}" draggable="false">${img(p.thumb)}${p.came_back ? BACKMARK : (marks ? mMark(p) : '')}${p.state === 'sonu' ? `<span class="tk ${p.opened_at ? 'seen' : ''}">\u2713\u2713</span>` : ''}${p.sample ? `<span class="inset">${img(p.sample)}</span>` : ''}</a>`;
}
const dayBlocks = (groups, marks) => groups.map((g) => `<section class="day" id="day_${g.k}"><h3>${dayLabel(g.k)} <span class="mute small">\u00B7 ${g.photos.length} ${g.photos.length === 1 ? 'photo' : 'photos'}</span></h3><div class="mgrid">${g.photos.map((p) => mThumb(p, marks)).join('')}</div></section>`).join('');
PAGES.market = async (view, _a, alive) => {
  setTop('Market photos');
  const mgr = isMgr(); if (!mgr) MK.state = 'new';
  const r = await rpc('market_list', { p_state: MK.state }); if (!alive()) return; MK.list = r;
  if (!canTick()) mkTickOff();
  const back = MK.state === 'new' ? cameBack(r) : [], groups = byDay(r, back), to = briefTo(), C = [['new', 'New'], ['sonu', 'With ' + (to ? firstName(to.name) : 'employee')], ['printer', 'With printer'], ['sample', 'Sample waiting'], ['done', 'Done']];
  const n = MK.sel ? MK.sel.size : 0;
  view.innerHTML = (mgr ? `<div class="chips">${C.map(([k, l]) => `<button class="chip" data-s="${k}">${l} (${r.counts[k] || 0})</button>`).join('')}</div>` : '') +
    (!mgr && !S.me.can_market ? '<p class="small mute" style="margin:0 0 10px">You see the photos you added that are still waiting for a decision. Tap "Add photos" to add more.</p>' : '') +
    (canTick() && (groups.length || back.length) ? `<div class="row" style="margin-bottom:10px"><span class="grow small mute">${MK.sel ? 'Tap the photos to tick them.' : 'Tap a photo to open it. Hold one to tick several.'}</span><button class="btn small soft" data-act="mSelect">${MK.sel ? 'Cancel' : 'Select several'}</button></div>` : '') +
    (back.length ? `<section class="day"><h3>Came back <span class="mute small">\u00B7 ${back.length} ${back.length === 1 ? 'photo' : 'photos'}, the design made from ${back.length === 1 ? 'it' : 'them'} was deleted</span></h3><div class="mgrid">${back.map((p) => mThumb(p, false)).join('')}</div></section>` : '') +
    (groups.length ? dayBlocks(groups, MK.state !== 'new') : back.length ? ''
      : `<div class="empty"><b>${MK.state === 'new' ? 'No market photos waiting' : 'Nothing in this list'}</b>${MK.state === 'new' ? 'Share photos from your gallery to Printing and choose "Market photos", or tap "Add photos".' : ''}</div>`) +
    (MK.sel ? `<div class="selbar">${mgr ? `<button class="btn grow" data-act="mGiveSheet" ${n ? '' : 'disabled'}>Give to ${esc(to ? firstName(to.name) : 'employee')} (${n})</button><button class="btn line" data-act="mRejectSel" ${n ? '' : 'disabled'}>Reject (${n})</button>`
      : `<button class="btn grow" data-act="mForwardSheet" ${n ? '' : 'disabled'}>Send to printer (${n})</button>`}</div>` : '');
  if (mgr) chipRow(view, () => MK.state, (v) => { MK.state = v; route(); });
  hydrate(view);
};
// ticking several market photos starts with the button or by holding a photo; Cancel, the back button or finishing ends it
function mkRedraw() { const y = window.scrollY; return route().then(() => window.scrollTo(0, y)); }
function mkTickOn(ids) { MK.sel = new Set(ids || []); tickOn(() => { MK.sel = null; if (current === 'market') mkRedraw(); }); }
function mkTickOff() { if (!MK.sel) return; MK.sel = null; tickOff(); }
ACT.mSelect = () => { if (MK.sel) mkTickOff(); else mkTickOn(); mkRedraw(); };
ACT.mPick = (el) => {   // tick in place, without reloading the page
  const id = el.dataset.id, on = !MK.sel.has(id); if (on) MK.sel.add(id); else MK.sel.delete(id);
  el.classList.toggle('picked', on); $('.tick', el).textContent = on ? '\u2713' : '';
  const n = MK.sel.size; $$('.selbar .btn').forEach((b) => { b.disabled = !n; b.textContent = b.textContent.replace(/\(\d+\)/, `(${n})`); });
};
ACT.mRejectSel = (btn) => busy(btn, async () => { await rpc('market_decide', { p_ids: [...MK.sel], p_action: 'reject', p_brief: null, p_assignee: null, p_printer: null }); mkTickOff(); toast('Rejected. They stay in the gallery.'); refreshMe(); route(); });
// hold a photo to start ticking several (the "Select several" button does the same)
let LP = null, LPBLOCK = 0;
document.addEventListener('pointerdown', (e) => {
  const a = e.target.closest && e.target.closest('a.mph'); if (!a || current !== 'market' || MK.sel || !canTick()) return;
  const id = (a.getAttribute('href') || '').split('/').pop();
  LP = { x: e.clientX, y: e.clientY, t: setTimeout(() => { LP = null; LPBLOCK = Date.now(); mkTickOn([id]); buzz(15); mkRedraw(); }, 480) };
});
const lpEnd = (e) => { if (LP && (e.type !== 'pointermove' || Math.abs(e.clientX - LP.x) + Math.abs(e.clientY - LP.y) > 12)) { clearTimeout(LP.t); LP = null; } };
['pointerup', 'pointercancel', 'pointermove'].forEach((t) => document.addEventListener(t, lpEnd));
document.addEventListener('scroll', () => { if (LP) { clearTimeout(LP.t); LP = null; } }, true);
document.addEventListener('click', (e) => { if (Date.now() - LPBLOCK < 800) { e.preventDefault(); e.stopPropagation(); } }, true);   // the finger lifting after a hold is not a tap
document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('.mph')) e.preventDefault(); });

// the gallery: every market photo, whatever became of it; the chips jump to a month
PAGES.gallery = async (view, _a, alive) => {
  if (!isMgr() && !S.me.can_market) { location.hash = home(); return; }
  setTop('Gallery');
  const r = await rpc('market_list', { p_state: 'all' }); if (!alive()) return; mkTickOff();
  const groups = byDay(r), months = []; groups.forEach((g) => { const m = g.k.slice(0, 7); if (!months.some((x) => x.m === m)) months.push({ m, k: g.k }); });
  view.innerHTML = groups.length ? `<div class="chips">${months.map((x) => `<button class="chip" data-act="dayJump" data-id="${x.k}">${new Date(x.k + 'T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</button>`).join('')}</div>${dayBlocks(groups, true)}`
    : '<div class="empty"><b>No market photos yet</b>They are kept here by the day they were uploaded.</div>';
  hydrate(view);
};
PAGES.trips = PAGES.gallery;
ACT.dayJump = (el) => { const t = document.getElementById('day_' + el.dataset.id); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); };

// adding market photos: from the + button, or from photos shared into the app
async function filesToShots(files) {
  const shots = [];
  for (const f of [...files].slice(0, 40)) { try { const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode(); shots.push({ id: uuid(), im, url, prev: url, area: 'front', crop: null }); } catch (e) { } }
  return shots;
}
// photos shared into the app by a login that cannot upload designs: they can only be market photos
async function sharedToMarket(files) { const shots = await filesToShots(files); if (shots.length) marketSheet(shots); else toast('Could not open the shared photos.', true); }
function pickPhotos(cb) {
  let inp = $('#mpick'); if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.id = 'mpick'; inp.hidden = true; document.body.appendChild(inp); }
  inp.onchange = async () => {
    const shots = await filesToShots(inp.files);
    inp.value = ''; if (shots.length) cb(shots); else toast('No photo was picked.', true);
  };
  inp.click();
}
let MSHOTS = [];
function marketSheet(shots) {
  MSHOTS = shots;
  sheet(`<h2>${shots.length} market ${shots.length === 1 ? 'photo' : 'photos'}</h2><div class="minis">${shots.slice(0, 8).map((p) => `<span class="mini"><img src="${p.prev}" alt=""></span>`).join('')}${shots.length > 8 ? `<span class="mini more">+${shots.length - 8}</span>` : ''}</div>
    <p class="small mute">They are saved under today's date, for the bosses to decide on.</p><button class="btn full" data-act="marketSave">Save market photos</button>`);
}
// Each photo is saved as soon as it is up, so what was sent is kept whatever happens, and the rest carries on by itself.
ACT.marketSave = (btn) => busy(btn, async () => {
  const items = MSHOTS, n = items.length, left = () => items.filter((p) => !p.saved); if (!n) return;
  if (NUPOK()) {
    const j = nJob(`${left().length} market ${left().length === 1 ? 'photo' : 'photos'}`, 'market');
    left().forEach((p) => { const ph = nShot(j, p); nRpc(j, 'market_add', { p_trip: null, p_trip_name: null, p_photos: [ph] }); });
    let took = false; try { took = await nSend(btn, j, () => { }); } finally { if (document.contains(btn)) btn.textContent = 'Save market photos'; }
    if (took) {
      items.forEach((p) => URL.revokeObjectURL(p.url)); const here = document.contains(btn); if (MSHOTS === items) MSHOTS = [];
      toast(HANDED); if (here) { closeSheet(); await settle(); MK.state = 'new'; if (current !== 'market') location.hash = '#/market'; }
      return;
    }
  }
  try {
    await upRun(btn, n, async (job) => {
      for (const p of left()) {
        const k = n - left().length; job.tick(k, `Uploading photo ${k + 1} of ${n}...`);
        const ph = await uploadShot(p);
        await within(UP.limit.save, rpc('market_add', { p_trip: null, p_trip_name: null, p_photos: [{ path: ph.path, thumb_path: ph.thumb_path }] }));
        p.saved = true; URL.revokeObjectURL(p.url);
      }
      job.tick(n);
    }, () => { if (!document.contains(btn)) { items.forEach((p) => { if (!p.saved) URL.revokeObjectURL(p.url); }); if (MSHOTS === items) MSHOTS = []; } });
  } finally { if (document.contains(btn)) btn.textContent = 'Save market photos'; }
  const here = document.contains(btn); if (MSHOTS === items) MSHOTS = [];
  toast(`${n} market ${n === 1 ? 'photo' : 'photos'} saved.`); refreshMe();
  if (here) { closeSheet(); await settle(); MK.state = 'new'; if (current === 'market') route(); else location.hash = '#/market'; } else upLanded();
});

// ------------------------------------------------------------------ one market photo
let M = null;
function mVoiceList(list) {
  if (!list.length) return '<div class="mute small">No voice notes yet.</div>';
  const pop = VPOP; VPOP = false;
  return list.map((n, vi) => `<div class="vn ${n.mine ? 'mine' : ''} ${pop && vi === list.length - 1 ? 'pop' : ''}" data-id="${n.id}"><button class="play" data-act="vplay" data-id="${n.id}" aria-label="Play">${ICON.play}</button>
    <div class="mid"><div class="wave" data-act="vseek" data-id="${n.id}">${bars(n.wave, 36).map((b) => `<i style="height:${b}%"></i>`).join('')}</div>
    <div class="info"><span class="tm">${mmss(n.ms)}</span><span class="who">${esc(n.by || '')} \u00B7 ${ftime(n.created_at)}</span></div>
    ${'request_id' in n ? `<div class="marks"><span class="${n.printer ? 'heard' : 'private'}">${n.printer ? 'Chat with ' + esc(n.printer) : 'Company only'}</span></div>` : ''}</div><button class="speed" data-act="vspeed">${VA.speed}x</button></div>`).join('');
}
async function uploadMClip(clip, photoId, requestId) {
  if (!clip.path) {
    const t = clip.blob.type || '', ext = /mp4|m4a|aac/.test(t) ? 'm4a' : (/ogg/.test(t) ? 'ogg' : 'webm'), path = `${S.me.id}/${uuid()}.${ext}`;
    const up = await sb.storage.from('media').upload(path, clip.blob, { contentType: ext === 'm4a' ? 'audio/mp4' : 'audio/' + ext }); if (up.error) throw new Error('The voice note did not upload. ' + friendly(up.error));
    clip.path = path;
  }
  await rpc('market_voice_add', { p_photo: photoId, p_request: requestId || null, p_path: clip.path, p_ms: clip.ms, p_wave: clip.wave });
}
const RSTATE = { waiting: 'Waiting for the sample', sample: 'Sample waiting for approval', changes: 'Changes asked', approved: 'Approved', not_selected: 'Not selected' };
// going from one market photo to the next: counter, arrows, swipe, and the next one opening after a decision
const mqOn = (id) => !!(MQ && MQ.ids.includes(id));
function mqNav(m) {
  if (!mqOn(m.id) || MQ.ids.length < 2) return ''; const i = MQ.ids.indexOf(m.id), n = MQ.ids.length;
  return `<div class="qnav"><button data-act="mqStep" data-d="-1" ${i ? '' : 'disabled'} aria-label="Previous">\u2039</button><span>${i + 1} of ${n}</span><button data-act="mqStep" data-d="1" ${i < n - 1 ? '' : 'disabled'} aria-label="Next">\u203A</button></div>`;
}
function mqGo(i) { const id = MQ && MQ.ids[i]; if (!id || (M && id === M.id)) return; history.replaceState(null, '', '#/mphoto/' + id); return route(); }
ACT.mqStep = (el) => { if (M && mqOn(M.id)) mqGo(MQ.ids.indexOf(M.id) + (+el.dataset.d)); };
function mqNext() {   // this photo has left the list: open the next one, or go back to the list after the last
  if (!M || !mqOn(M.id)) return history.back();
  const i = MQ.ids.indexOf(M.id); MQ.ids.splice(i, 1);
  if (!MQ.ids.length) { MQ = null; return history.back(); }
  mqGo(Math.min(i, MQ.ids.length - 1));
}
PSWIPE.mphoto = {   // swiping from one market photo to the next
  on: () => !!M && mqOn(M.id),
  peek: (dir) => { const id = MQ.ids[MQ.ids.indexOf(M.id) + dir]; return id ? { path: MQ.thumbs && MQ.thumbs[id] } : null; },
  go: (dir) => mqGo(MQ.ids.indexOf(M.id) + dir),
  skip: '.recbar, .vn, .qnav, .cmp, input, textarea, select',
};
const lateClass = (x) => (x.state !== 'waiting' ? '' : x.days >= 7 ? 'late' : x.days >= 3 ? 'due' : '');
PAGES.mphoto = async (view, args, alive) => {
  setTop('Market photo', true);
  const m = await rpc('market_get', { p_id: args[0] }); if (!alive()) return;
  if (((m.mine && !m.opened_at) || m.supervising) && m.state !== 'new' && m.state !== 'rejected') rpc('market_open', { p_id: m.id }).then(refreshMe).catch(() => { });
  if (!M || M.id !== m.id) barReset('mk');
  M = m; window.MV = m.voice; drawMphoto(view);
};
async function reloadM() { M = await rpc('market_get', { p_id: M.id }); window.MV = M.voice; if (current === 'mphoto') drawMphoto($('#view')); refreshMe(); }
function drawMphoto(view) {
  const m = M, to = briefTo();
  let h = mqNav(m) + `<div class="strip"><div class="shot" data-act="mView">${img(m.path)}<span class="lab">${fdate(m.created_at)}</span></div></div>
    <div class="card"><div class="row"><div class="grow bold">${MSTATE[m.state]}</div>${m.state === 'rejected' ? '<span class="mk no inline"></span>' : ''}</div>
    <div class="small mute" style="margin-top:4px">Uploaded by ${esc(m.by || '')} \u00B7 ${fdate(m.created_at)}</div></div>`;
  if (m.state === 'new') {
    if (m.came_back) h += `<div class="banner info"><b>Came back</b>The design made from this photo was deleted on ${fdate(m.returned_at)}. ${m.can_decide ? 'Decide again: give it to someone or reject it.' : 'It waits for a new decision.'}</div>`;
    h += m.can_decide ? `<div class="card"><div class="row wrap"><button class="btn grow" data-act="mGiveSheet">Give to ${esc(to ? firstName(to.name) : 'employee')}</button><button class="btn line" data-act="mReject" style="color:var(--red);border-color:var(--red)">Reject</button></div></div>`
      : (isBriefLogin() ? '<div class="card"><button class="btn full" data-act="mForwardSheet">Send to printer</button><div class="small mute" style="margin-top:8px">You take this photo up yourself and send it on. The bosses will see that you did.</div></div>'
        : '<div class="banner warn"><b>Waiting for a decision</b>An owner or boss will give it to someone or reject it.</div>');
  } else if (m.state === 'rejected') {
    h += `<div class="banner bad"><b>Rejected</b>It stays in the gallery.${m.can_decide ? '<br><br><button class="btn small" data-act="mRestore">Bring it back</button>' : ''}</div>`;
  } else {
    if (m.supervising) h += '<div class="banner info"><b>You are included as a supervisor</b>You can follow this photo and reply by voice. It stays on your To-Do until it is finished.</div>';
    const samples = m.requests.filter((r) => r.design && r.design.thumb);
    if (samples.length) h += `<div class="card"><h3>Sample made from this</h3>${samples.map((r) => `<div class="cmp"><button type="button" class="pic" data-act="mView">${img(m.thumb)}<span>Market photo</span></button>
      <a class="pic" href="#/design/${r.design.id}">${img(r.design.thumb)}<span>${esc(r.printer)}</span></a></div>
      <div class="row" style="margin:6px 0 10px"><a class="grow bold" href="#/design/${r.design.id}">${esc(r.design.code)}</a><span class="small">${RSTATE[r.state]}${r.state === 'approved' ? ' \u00B7 ' + esc(r.design.series || 'series pending') : ''}</span></div>`).join('')}</div>`;
    if (m.self) h += `<div class="card"><h3>Taken up by ${esc(m.assignee || '')}</h3><div class="askedby">${face(m.assignee_person)}<span>${esc(m.assignee || '')} took this photo up directly \u00B7 ${ftime(m.decided_at)}</span></div></div>`;
    else h += `<div class="card"><h3>Brief</h3>${m.brief ? `<div>${esc(m.brief)}</div>` : ''}
      <div class="askedby">${face(m.brief_by)}<span>From ${esc((m.brief_by || {}).name || '')} \u00B7 ${ftime(m.decided_at)}</span></div>
      <div class="askedby">${face(m.assignee_person)}<span>Given to ${esc(m.assignee || '')}<span class="tk2 ${m.opened_at ? 'seen' : ''}"> \u2713\u2713 ${m.opened_at ? 'Opened ' + ftime(m.opened_at) : 'Not opened yet'}</span></span></div></div>`;
    if (SRV() >= 18 && ((m.supervisors || []).length || m.can_supervise)) h += `<div class="card" id="sups"><div class="row"><h3 class="grow" style="margin:0">Supervisors</h3>${m.can_supervise ? `<button class="btn small line" data-act="mSupSheet">${(m.supervisors || []).length ? 'Change' : 'Include'}</button>` : ''}</div>
      ${(m.supervisors || []).length ? m.supervisors.map((x) => `<div class="askedby"><span>${esc(x.name)}<span class="tk2 ${x.opened ? 'seen' : ''}"> \u2713\u2713 ${x.opened ? 'opened' : 'not opened yet'}</span></span></div>`).join('') : '<div class="mute small" style="margin-top:6px">Nobody is included.</div>'}</div>`;
    h += `<div class="card"><h3>Printers</h3>${m.requests.length ? `<div class="list flat">${m.requests.map((r) => `<div class="item ${lateClass(r)}"><div class="grow"><div class="t">${esc(r.printer)} <span class="pill">${esc(r.code || '')}</span></div>
        <div class="s">${RSTATE[r.state]} \u00B7 sent ${ago(r.days)}<span class="tk2 ${r.opened_at ? 'seen' : ''}"> \u2713\u2713 ${r.opened_at ? 'opened' : 'not opened'}</span></div>
        ${r.design ? `<div class="s"><a href="#/design/${r.design.id}">${esc(r.design.code)}</a></div>` : ''}</div>
        ${r.state === 'waiting' && (m.can_forward || r.can_takeback) ? `<div class="acts col">${m.can_forward ? `<button class="btn small soft" data-act="mRemind" data-id="${r.id}">Remind</button>` : ''}${r.can_takeback ? `<button class="btn small line" data-act="mTakeAsk" data-id="${r.id}">Take back</button>` : ''}</div>` : ''}</div>`).join('')}</div>` : '<div class="mute small">Not sent to any printer yet.</div>'}
      ${m.can_forward ? '<button class="btn full" style="margin-top:10px" data-act="mForwardSheet">Send to printer</button>' : ''}</div>`;
  }
  if (m.state !== 'new' || m.voice.length) {
    const can = m.state !== 'rejected' && role() !== 'viewer';
    h += `<div class="card" id="voice"><h3>Voice notes</h3><div id="vlist">${mVoiceList(m.voice)}</div>
      ${can ? `${barHtml('mk', 'attach')}<div class="row" style="margin-top:8px"><select id="mv_to" class="grow">${opt('', 'Company only', true)}${m.requests.map((r) => opt(r.id, 'Chat with ' + r.printer)).join('')}</select><button class="btn" data-act="mVoiceSend">Send note</button></div>` : ''}</div>`;
  }
  if (isMgr()) h += '<div class="card"><div class="acts"><button class="btn soft" data-act="mDelete" style="color:var(--red)">Delete photo</button></div></div>';
  view.innerHTML = h; hydrate(view); barSetup('mk');
}
ACT.mView = () => openViewer([M.path], 0);
ACT.mReject = (btn) => busy(btn, async () => { await rpc('market_decide', { p_ids: [M.id], p_action: 'reject', p_brief: null, p_assignee: null, p_printer: null }); toast('Rejected. It stays in the gallery.'); refreshMe(); mqNext(); });
ACT.mRestore = (btn) => busy(btn, async () => { await rpc('market_decide', { p_ids: [M.id], p_action: 'restore', p_brief: null, p_assignee: null, p_printer: null }); toast('Brought back.'); await reloadM(); });
ACT.mDelete = () => sheet('<h2>Delete this market photo?</h2><p class="mute">The photo, its brief and voice notes are removed for everyone. Samples already made from it stay.</p><button class="btn red full" data-act="mDeleteGo">Delete</button>');
ACT.mDeleteGo = (btn) => busy(btn, async () => { const r = await rpc('market_delete', { p_id: M.id }); if (r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { }); closeSheet(); await settle(); toast('Deleted'); history.back(); });
// give one photo (or the ticked ones) to the employee who handles briefs; the boss is taken from the login
// taking a request back from a printer, as long as no sample was uploaded against it
ACT.mTakeAsk = (el) => {
  const r = M.requests.find((x) => x.id === el.dataset.id); if (!r) return;
  sheet(`<h2>Take back from ${esc(r.printer)}?</h2><p class="mute">The request disappears from their Requests tab, together with the notes and voice notes of that chat.${M.requests.length === 1 ? ` The photo goes back to ${esc(M.assignee ? firstName(M.assignee) : 'the employee')}, to send to someone else.` : ''}</p>
    <button class="btn red full" data-act="mTakeGo" data-id="${r.id}">Take back</button><button class="btn line full" style="margin-top:8px" data-act="closeSheet">Leave it with them</button>`);
};
ACT.mTakeGo = (btn) => busy(btn, async () => {
  const r = await rpc('market_takeback', { p_request: btn.dataset.id });
  if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { });
  closeSheet(); await settle(); toast('Taken back.'); refreshMe(); await reloadM();
});
let MGS = new Set();   // the supervisors ticked on the Give sheet
const supButtons = (list, on) => `<div class="sups">${list.map((x) => `<button type="button" class="sup ${on.has(x.id) ? 'on' : ''}" data-act="supTick" data-id="${x.id}">${esc(firstName(x.name))}</button>`).join('')}</div>`;
ACT.supTick = (el) => { const id = el.dataset.id; if (MGS.has(id)) MGS.delete(id); else MGS.add(id); el.classList.toggle('on', MGS.has(id)); };
ACT.mGiveSheet = async () => {
  barReset('sheet'); const to = briefTo(), many = current === 'market' && MK.sel ? MK.sel.size : 0, tryOut = (S.settings || {}).test_employee;
  let staff = []; if (!to) { try { staff = (await rpc('list_logins')).filter((l) => l.active && l.role === 'employee'); } catch (e) { } }
  let sups = []; if (SRV() >= 18) { try { sups = await rpc('supervisor_list'); } catch (e) { } }
  MGS = new Set();
  sheet(`<h2>${many > 1 ? `Give ${many} photos` : 'Give'} to ${esc(to ? firstName(to.name) : 'an employee')}</h2>
    ${to ? (tryOut ? `<label class="f">Who gets the brief<select id="mg_to">${opt('', to.name, true)}${opt(tryOut.id, tryOut.name + ' (try-out)')}</select></label>` : '') : `<label class="f">Who gets the brief<select id="mg_to">${opt('', 'Choose', true)}${staff.map((l) => opt(l.id, l.name)).join('')}</select></label><p class="small mute">Set a usual person under Settings > Market briefs go to.</p>`}
    <div class="flab">Voice note <span class="small mute">(optional)</span></div>
    ${barHtml('sheet', 'attach')}
    ${sups.length ? `<div class="flab" style="margin-top:14px">Include Supervisors</div>${supButtons(sups, MGS)}` : ''}
    <label class="f" style="margin-top:12px">Include a printer in the voice chat (optional)<select id="mg_printer">${printerOptions('No, only inside the company')}</select></label>
    <button class="btn full" style="margin-top:6px" data-act="mGive">Give</button>`);
  barSetup('sheet');
};
ACT.mGive = (btn) => busy(btn, async () => {
  const to = briefTo(), who = val('mg_to') || null, clip = barClip('sheet'), ids = current === 'market' && MK.sel ? [...MK.sel] : [M.id], sups = [...MGS];
  if (!to && !who) throw new Error('Choose who gets the brief.');
  if (R.state !== 'idle') throw new Error('Finish the recording first.');
  const r = await rpc('market_decide', { p_ids: ids, p_action: 'assign', p_brief: null, p_assignee: who, p_printer: val('mg_printer') || null });
  let ok = true, supOk = true; if (clip) { for (const p of r.photos) { try { await uploadMClip(clip, p.id, p.request); } catch (e) { ok = false; } } }
  if (sups.length) { try { await rpc('market_supervise', { p_photos: ids, p_supervisors: sups }); } catch (e) { supOk = false; } }
  barReset('sheet'); closeSheet(); await settle(); mkTickOff(); refreshMe();
  toast(!supOk ? 'Given, but the supervisors were not included. Add them on the photo.' : ok ? 'Given. It has left this list.' : 'Given, but the voice note did not upload. Record it again on the photo.', !ok || !supOk);
  if (current === 'mphoto') mqNext(); else route();
});
// who is included on a photo that is already given: owner and boss can change it from the photo
ACT.mSupSheet = async () => {
  let sups = []; try { sups = await rpc('supervisor_list'); } catch (e) { }
  MGS = new Set((M.supervisors || []).map((x) => x.id)); (M.supervisors || []).forEach((x) => { if (!sups.some((y) => y.id === x.id)) sups.push(x); });
  sheet(`<h2>Include Supervisors</h2>${sups.length ? supButtons(sups, MGS) : '<p class="mute">No login is marked as a supervisor yet. The owner sets that under Settings, Logins.</p>'}
    <p class="small mute" style="margin-top:10px">Someone newly included gets a notification, and the photo shows on their To-Do until it is finished.</p>
    ${sups.length ? '<button class="btn full" data-act="mSupSave">Save</button>' : ''}`);
};
ACT.mSupSave = (btn) => busy(btn, async () => { await rpc('market_supervise', { p_photos: [M.id], p_supervisors: [...MGS] }); closeSheet(); await settle(); toast('Saved'); await reloadM(); });
// send on to printers: a brief given to me, or (for the login that gets the briefs) undecided photos taken up directly
ACT.mForwardSheet = () => {
  const fresh = current === 'market' || (M && M.state === 'new'), many = current === 'market' && MK.sel ? MK.sel.size : 0;
  barReset('sheet'); const sent = fresh ? [] : M.requests.map((r) => r.printer_id), free = S.printers.filter((p) => p.active && !sent.includes(p.id));
  sheet(`<h2>${many > 1 ? `Send ${many} photos to printer` : 'Send to printer'}</h2><div id="mf_list">${free.length ? free.map((p) => `<label class="check"><input type="checkbox" class="mf_p" value="${p.id}"> ${esc(p.name)}</label>`).join('') : '<p class="mute">It has gone to every printing company already.</p>'}</div>
    ${canNewPrinter() ? '<button type="button" class="btn small line" id="mf_new" data-act="mfNew">+ New printing company</button>' : ''}
    <label class="f" style="margin-top:10px">Note for the printer<textarea id="mf_note" placeholder="Write it here, or record a voice note below"></textarea></label>${barHtml('sheet', 'attach')}
    <button class="btn full" style="margin-top:14px" data-act="mForward">Send</button>`);
  barSetup('sheet');
};
ACT.mfNew = (btn) => { if ($('#mf_box')) return; const box = document.createElement('div'); box.className = 'newser'; box.id = 'mf_box';
  box.innerHTML = '<label class="f">Name of the printing company<input class="np_name" placeholder="for example Sharma Printers" maxlength="60"></label><div class="row"><button type="button" class="btn small grow" data-act="mfNewSave">Add printing company</button><button type="button" class="btn small line" data-act="mfNewCancel">Cancel</button></div>';
  btn.insertAdjacentElement('afterend', box); btn.hidden = true; $('.np_name', box).focus(); };
ACT.mfNewCancel = () => { const b = $('#mf_box'); if (b) b.remove(); if ($('#mf_new')) $('#mf_new').hidden = false; };
ACT.mfNewSave = (btn) => busy(btn, async () => {
  const p = await newPrinter($('#mf_box .np_name').value); ACT.mfNewCancel();
  const list = $('#mf_list'); if (list) { if (!$('.mf_p', list)) list.innerHTML = ''; list.insertAdjacentHTML('beforeend', `<label class="check"><input type="checkbox" class="mf_p" value="${p.id}" checked> ${esc(p.name)}</label>`); }
  toast('Printing company added: ' + p.name);
});
ACT.mForward = (btn) => busy(btn, async () => {
  const ids = $$('.mf_p:checked').map((c) => c.value), clip = barClip('sheet'); if (!ids.length) throw new Error('Choose at least one printing company.');
  if (R.state !== 'idle') throw new Error('Finish the recording first.');
  const fresh = current === 'market' ? [...MK.sel] : (M.state === 'new' ? [M.id] : null); let ok = true;
  if (fresh) {
    const r = await rpc('market_take', { p_ids: fresh, p_printers: ids, p_note: val('mf_note') || null });
    if (clip) { for (const p of r.photos) { for (const q of p.requests) { try { await uploadMClip(clip, p.id, q); } catch (e) { ok = false; } } } }
  } else {
    const r = await rpc('market_forward', { p_photo: M.id, p_printers: ids, p_note: val('mf_note') || null });
    if (clip) { for (const q of r.requests) { try { await uploadMClip(clip, M.id, q); } catch (e) { ok = false; } } }
  }
  barReset('sheet'); closeSheet(); await settle(); toast(ok ? 'Sent. It is now under Follow up.' : 'Sent, but the voice note did not upload. Record it again on the photo.', !ok);
  if (fresh) { mkTickOff(); refreshMe(); if (current === 'mphoto') mqNext(); else route(); } else await reloadM();
});
ACT.mRemind = (btn) => busy(btn, async () => { await rpc('market_remind', { p_request: btn.dataset.id }); toast('Reminder sent to the printer.'); await reloadM(); });
ACT.mVoiceSend = (btn) => busy(btn, async () => {
  const clip = barClip('mk'); if (R.state !== 'idle') throw new Error('Finish the recording first.'); if (!clip) throw new Error('Hold the mic to record a note first.');
  if (current === 'request') await uploadMClip(clip, null, RQ.id); else await uploadMClip(clip, M.id, val('mv_to') || null);
  barReset('mk'); VPOP = true; toast('Voice note sent.'); if (current === 'request') route(); else await reloadM();
});

// ------------------------------------------------------------------ to-do: briefs given to me, what I am waiting for from printers, and what waits for a boss
const TD = { k: 'new' };
PAGES.todo = async (view, _a, alive) => {
  setTop('To-Do');
  const r = await rpc('todo_list'); if (!alive()) return;
  const since = (at) => Math.max(0, Math.floor((Date.now() - new Date(at).getTime()) / 864e5));
  const row = (x) => (x.kind === 'design'
    ? `<a href="#/design/${x.design_id}" class="${lateClass({ state: 'waiting', days: x.days })}"><div class="th">${img(x.thumb)}</div><div class="grow"><div class="t">${esc(x.code)} \u00B7 ${esc(x.printer || '')}</div><div class="s">Sent back for changes ${ago(x.days)}</div></div><span class="go">\u203A</span></a>`
    : x.state === 'sample'
      ? `<a href="#/design/${x.design.id}"><div class="th">${img(x.design.thumb || x.thumb)}</div><div class="grow"><div class="t">${esc(x.design.code)} \u00B7 ${esc(x.printer || '')}</div><div class="s">Sample came ${ago(since(x.design.at))}. Waiting for a boss to approve.</div></div><span class="go">\u203A</span></a>`
      : `<a href="#/mphoto/${x.photo_id}" class="${lateClass(x)}"><div class="th">${img(x.thumb)}</div><div class="grow"><div class="t">${esc(x.printer || '')}</div>
      <div class="s">${RSTATE[x.state]}${x.days != null ? ' \u00B7 sent ' + ago(x.days) : ''}${x.design ? ' \u00B7 ' + esc(x.design.code) : ''}</div>${'opened' in x ? `<div class="s tk2 ${x.opened ? 'seen' : ''}">\u2713\u2713 ${x.opened ? 'opened by the printer' : 'not opened by the printer'}</div>` : ''}</div><span class="go">\u203A</span></a>`);
  const L = {
    new: r.new.map((p) => `<a href="#/mphoto/${p.id}" class="${p.opened_at ? '' : 'unread'}"><div class="th">${img(p.thumb)}</div><div class="grow"><div class="t">${p.opened_at ? '' : '<i class="udot"></i>'}${esc(p.brief || 'New brief')}</div>
      <div class="s">From ${esc((p.brief_by || {}).name || '')} \u00B7 ${ftime(p.decided_at)}</div></div><span class="go">\u203A</span></a>`),
    follow: r.follow.filter((x) => x.state !== 'sample').map(row), wait: r.follow.filter((x) => x.state === 'sample').map(row), done: r.done.map(row)
  };
  // photos this login is included on as a supervisor: under New until opened, then under Supervising until the photo is finished
  const inc = r.included || [], supRow = (p) => `<a href="#/mphoto/${p.id}" class="${p.unread ? 'unread' : ''}"><div class="th">${img(p.thumb)}</div><div class="grow"><div class="t">${p.unread ? '<i class="udot"></i>' : ''}Included as supervisor</div>
      <div class="s">By ${esc(p.included_by || '')} \u00B7 ${ftime(p.included_at)} \u00B7 ${MSTATE[p.state] || ''}</div></div><span class="go">\u203A</span></a>`;
  L.new = inc.filter((p) => p.unread).map(supRow).concat(L.new); L.sup = inc.filter((p) => !p.unread).map(supRow);
  const chips = [['new', 'New'], ['follow', 'Follow up'], ['wait', 'Waiting on approval'], ['done', 'Done']]; if ((S.me && S.me.supervisor) || inc.length) chips.splice(1, 0, ['sup', 'Supervising']);
  if (!L[TD.k]) TD.k = 'new';
  const E = { new: ['Nothing new', 'Briefs from the bosses show here until you send them to a printer.'], follow: ['Nothing to follow up', 'What you sent to printers shows here until their sample comes.'],
    wait: ['Nothing waiting on approval', 'Samples from printers show here until a boss decides on them.'], done: ['Nothing done yet', ''],
    sup: ['Nothing here', 'Market photos you are included on stay here, after you open them, until they are finished.'] };
  view.innerHTML = `<div class="chips">${chips.map(([k, l]) => `<button class="chip" data-s="${k}">${l} (${L[k].length})</button>`).join('')}</div><div id="g"></div>`;
  const draw = () => { $('#g').innerHTML = L[TD.k].length ? `<div class="list todo">${L[TD.k].join('')}</div>` : `<div class="empty"><b>${E[TD.k][0]}</b>${E[TD.k][1]}</div>`; hydrate($('#g')); };
  chipRow(view, () => TD.k, (v) => { TD.k = v; draw(); }); draw();
};

// ------------------------------------------------------------------ printers: requests from Dua Garments, each with a reference photo
let RQ = null;
PAGES.requests = async (view, _a, alive) => {
  setTop('Requests');
  const r = await rpc('request_list'); if (!alive()) return;
  view.innerHTML = r.length ? `<div class="list todo">${r.map((x) => `<a href="#/request/${x.id}" class="${x.unread ? 'unread' : ''}"><div class="th">${img(x.thumb)}</div><div class="grow"><div class="t">${x.unread ? '<i class="udot"></i>' : ''}${esc(x.note || 'Voice note')}</div>
    <div class="s">${RSTATE[x.state]} \u00B7 ${fdate(x.created_at)}${x.reminded && x.unread ? ' \u00B7 reminder' : ''}</div></div><span class="go">\u203A</span></a>`).join('')}</div>`
    : '<div class="empty"><b>No requests yet</b>When Dua Garments sends you a photo to make a sample from, it shows here.</div>';
  hydrate(view);
};
PAGES.request = async (view, args, alive) => {
  setTop('Request', true);
  const r = await rpc('request_get', { p_id: args[0] }); if (!alive()) return;
  if (!RQ || RQ.id !== r.id) barReset('mk');
  RQ = r; window.MV = r.voice; refreshMe();
  view.innerHTML = `<div class="strip"><div class="shot" data-act="rqView">${img(r.path)}<span class="lab">Reference</span></div></div>
    <div class="card"><div class="bold">${RSTATE[r.state]}</div>${r.note ? `<div style="margin-top:6px">${esc(r.note)}</div>` : ''}<div class="small mute" style="margin-top:4px">From Dua Garments \u00B7 ${fdate(r.created_at)}</div>
    ${r.state === 'waiting' ? '<button class="btn full" style="margin-top:12px" data-act="rqSample">Upload sample</button>' : `<a class="btn soft full" style="margin-top:12px" href="#/design/${r.design.id}">Open ${esc(r.design.code)}</a>`}</div>
    <div class="card" id="voice"><h3>Voice notes</h3><div id="vlist">${mVoiceList(r.voice)}</div>${barHtml('mk', 'attach')}<button class="btn full" style="margin-top:8px" data-act="mVoiceSend">Send note</button></div>`;
  hydrate(view); barSetup('mk');
};
ACT.rqView = () => openViewer([RQ.path], 0);
ACT.rqSample = () => { S.addRequest = { id: RQ.id, thumb: RQ.thumb }; location.hash = '#/add'; };

// ------------------------------------------------------------------ designs approved without a series
PAGES.noseries = async (view, _a, alive) => {
  setTop('Series pending');
  const canSet = ['owner', 'boss', 'employee'].includes(role()), picked = PAGES.noseries.sel || (PAGES.noseries.sel = new Set());
  const r = await rpc('list_designs', { p_view: 'noseries', p_series: null, p_printer: null, p_search: null, p_limit: 100, p_offset: 0 }); if (!alive()) return;
  [...picked].forEach((id) => { if (!r.items.some((d) => d.id === id)) picked.delete(id); });
  view.innerHTML = r.items.length ? `<p class="small mute" style="margin:0 0 10px">Approved, but the series is not chosen yet. They enter the Library once it is.${canSet ? ' Tick the designs, choose a series, and set it.' : ''}</p>
    <div class="grid">${r.items.map((d) => `<div class="tile pickable ${picked.has(d.id) ? 'picked' : ''}">${canSet ? `<button class="tick" data-act="nsPick" data-id="${d.id}" aria-label="Tick">${picked.has(d.id) ? '\u2713' : ''}</button>` : ''}<a href="#/design/${d.id}"><div class="ph">${img(d.thumb)}</div>
      <div class="meta"><div class="l1"><span>${esc(d.code)}</span><span>${d.rate != null ? money(d.rate) : ''}</span></div><div class="l2">${esc(d.printer || '')}</div></div></a></div>`).join('')}</div>
    ${canSet ? `<div class="selbar"><select id="ns_series" class="grow">${seriesOptions('', 'Choose series')}</select><button class="btn" data-act="nsSet" ${picked.size ? '' : 'disabled'}>Set for ${picked.size}</button></div>` : ''}`
    : '<div class="empty"><b>Nothing pending</b>Designs approved without a series wait here until one is chosen.</div>';
  hydrate(view);
};
ACT.nsPick = (el) => {
  const s = PAGES.noseries.sel, id = el.dataset.id, on = !s.has(id); if (on) s.add(id); else s.delete(id);
  el.textContent = on ? '\u2713' : ''; el.closest('.tile').classList.toggle('picked', on);
  if (s.size) tickOn(() => { s.clear(); if (current === 'noseries') route(); }); else tickOff();   // the back button first clears the ticks
  const b = $('[data-act="nsSet"]'); if (b) { b.disabled = !s.size; b.textContent = `Set for ${s.size}`; }
};
ACT.nsSet = (btn) => busy(btn, async () => {
  const s = val('ns_series'); if (!s) throw new Error('Choose a series first.');
  const r = await rpc('set_series', { p_ids: [...PAGES.noseries.sel], p_series: s }); PAGES.noseries.sel.clear(); tickOff();
  toast(`Series set for ${r.set}. Now in the Library.`); await loadLookups(); refreshMe(); route();
});
ACT.setSeriesOne = (btn) => busy(btn, async () => {
  const s = val('d_series'); if (!s) throw new Error('Choose a series first.');
  await rpc('set_series', { p_ids: [D.id], p_series: s }); toast('Series set. Now in the Library.'); await loadLookups(); await reloadDesign();
});
ACT.viewRef = () => { if (D && D.ref) openViewer([D.ref.path], 0); };

// ------------------------------------------------------------------ dispatch: the lots a printer is sending, one design each, a photo for each colour matching
const DP = { q: '', printer: '', items: [] };
let DSH = null;   // the entry being filled in: { lot, id, 1: photo, 2: photo, 3: photo }
let DSE = null;   // a sent lot whose photos are being changed: the same shape; a photo it already has is { keep: { path, thumb_path } }
let DCUR = null;  // whichever of the two the open sheet is showing
const dispTime = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayBefore = (k) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() - 1); return d.toLocaleDateString('en-CA'); };
// Dispatch dates open and close. Today and the six days before start open, older dates closed; what is opened or closed by hand is kept on this phone.
const dayMarks = () => { try { return JSON.parse(localStorage.getItem('printing_days') || '{}') || {}; } catch (e) { return {}; } };
const dayIsOpen = (k) => { if (DP.q) return true; const m = dayMarks(); if (k in m) return !!m[k]; let e = DP.day; for (let i = 0; i < 6; i++) e = dayBefore(e); return k >= e; };
const dayBody = (k) => { const d = (DP.days || []).find((x) => x.k === k); return d ? d.items.map(DP.card).join('') : ''; };
ACT.dayTog = (el) => {
  const sec = el.closest('.day'), k = sec.dataset.k, open = sec.classList.contains('shut'), body = $('.daylots', sec);
  if (!DP.q) { const m = dayMarks(); m[k] = open ? 1 : 0; let old = DP.day; for (let i = 0; i < 90; i++) old = dayBefore(old); Object.keys(m).forEach((x) => { if (x < old) delete m[x]; }); try { localStorage.setItem('printing_days', JSON.stringify(m)); } catch (e) { } }
  sec.classList.toggle('shut', !open); el.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) { body.innerHTML = dayBody(k); hydrate(body); }
  else { const top = sec.getBoundingClientRect().top, bar = el.getBoundingClientRect().top; body.innerHTML = ''; if (top < bar) window.scrollBy(0, top - bar); }   // closed while its bar was pinned: the bar stays where it is
};
PAGES.dispatch = async (view, _a, alive) => {
  setTop('Dispatch'); const pr = isPrinter();
  if (SRV() < 18) { view.innerHTML = '<div class="empty"><b>Not ready yet</b>Dispatch opens after the server update for this version.</div>'; return; }
  view.innerHTML = (pr ? '' : '<input id="dp_q" class="dq" type="search" placeholder="Search lot number" autocomplete="off"><div id="dp_chips"></div>') + '<div id="dp_list"><div class="empty">Loading...</div></div>';
  const load = async () => {
    const r = await rpc('dispatch_list', { p_search: DP.q || null, p_printer: pr ? null : (DP.printer || null), p_limit: 120, p_offset: 0 }); if (!alive()) return;
    DP.items = r.items; DP.day = r.day; const days = []; DP.days = days;
    r.items.forEach((x) => { if (!days.length || days[days.length - 1].k !== x.sent_on) days.push({ k: x.sent_on, items: [] }); days[days.length - 1].items.push(x); });
    const dayName = (k) => (k === r.day ? 'Today' : k === dayBefore(r.day) ? 'Yesterday' : fdate(k));
    const canEdit = (x) => pr && x.can_edit && SRV() >= 19;   // the printer, for the same 2 hours in which he can delete
    const card = DP.card = (x) => `<div class="dcard"><div class="row"><div class="grow"><div class="lot">Lot ${esc(x.lot)}</div><div class="small mute">${pr ? '' : esc(x.printer || '') + ' \u00B7 '}${dispTime(x.created_at)}${x.edited_at ? ' \u00B7 edited ' + dispTime(x.edited_at) : ''}</div>${pr && x.can_delete ? `<div class="small mute">${canEdit(x) ? 'Can be changed or deleted till ' : 'Can be deleted till '}${dispTime(x.delete_until)}</div>` : ''}</div>
      ${canEdit(x) ? `<button class="btn small soft" data-act="dispEdit" data-id="${x.id}">Edit</button>` : ''}${x.can_delete ? `<button class="btn small line" data-act="dispDelAsk" data-id="${x.id}" style="color:var(--red);border-color:var(--red)">Delete</button>` : ''}</div>
      <div class="dph">${[1, 2, 3].map((c) => { const p = x.photos.find((y) => y.color === c); return p ? `<button type="button" class="dp" data-act="dispView" data-id="${x.id}" data-c="${c}">${img(p.thumb)}<span>Colour ${c}</span></button>` : `<div class="dp none"><span>Colour ${c}<br>not sent</span></div>`; }).join('')}</div></div>`;
    if (!pr) { $('#dp_chips').innerHTML = r.printers.length > 1 ? `<div class="chips"><button class="chip" data-s="">All</button>${r.printers.map((p) => `<button class="chip" data-s="${p.id}">${esc(p.name)} (${p.n})</button>`).join('')}</div>` : ''; chipRow($('#dp_chips'), () => DP.printer, (v) => { DP.printer = v; load(); }); }
    $('#dp_list').innerHTML = days.length ? days.map((d) => { const open = dayIsOpen(d.k); return `<section class="day${open ? '' : ' shut'}" data-k="${d.k}"><button type="button" class="dayhead" data-act="dayTog" aria-expanded="${open}"><b>${dayName(d.k)}</b><span>${d.items.length} ${d.items.length === 1 ? 'lot' : 'lots'}</span><i></i></button><div class="daylots">${open ? d.items.map(card).join('') : ''}</div></section>`; }).join('')
      : `<div class="empty"><b>${DP.q ? 'No lot with this number' : pr ? 'Nothing sent yet' : 'No dispatch yet'}</b>${DP.q ? 'Check the number.' : pr ? 'Tap "New dispatch" when you send a lot back: enter its lot number and add a photo of each colour matching.' : 'When a printer sends a lot, it shows here with its lot number and colour photos.'}</div>`;
    hydrate($('#dp_list'));
  };
  if (!pr) { const q = $('#dp_q'); q.value = DP.q; let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { DP.q = q.value.trim(); load(); }, 350); }; }
  await load();
};
ACT.dispView = (el) => { const x = DP.items.find((y) => y.id === el.dataset.id); if (!x) return; openViewer(x.photos.map((p) => p.path), Math.max(0, x.photos.findIndex((p) => p.color === +el.dataset.c))); };
const dispSlots = () => [1, 2, 3].map((c) => (DCUR[c] ? `<div class="dslot has">${DCUR[c].keep ? img(DCUR[c].keep.thumb_path) : `<img src="${DCUR[c].url}" alt="">`}<span>Colour ${c}</span><button type="button" class="x" data-act="dispDrop" data-c="${c}" aria-label="Remove">\u2715</button></div>`
  : `<button type="button" class="dslot" data-act="dispPick" data-c="${c}"><b>+</b><span>Colour ${c}</span></button>`)).join('');
const dispDraw = () => { const el = $('#ds_slots'); if (el) { el.innerHTML = dispSlots(); hydrate(el); } };
const dispFree = (p) => { if (p && p.url && !p.keep) URL.revokeObjectURL(p.url); };
ACT.dispSheet = () => {
  DSH = DSH || { lot: '' }; DCUR = DSH;
  sheet(`<h2>New dispatch</h2><label class="f">Lot number<input id="ds_lot" maxlength="20" autocomplete="off" autocapitalize="characters" placeholder="for example 245" value="${esc(DSH.lot || '')}"></label>
    <div class="flab">Photos of the colour matchings <span class="small mute">(add the ones you are sending)</span></div><div class="dslots" id="ds_slots">${dispSlots()}</div>
    <p class="small mute" style="margin-top:10px">One lot is one design. A lot number can be entered only once. ${SRV() >= 19 ? 'You can change or delete an entry for 2 hours after sending it.' : 'You can delete an entry for 2 hours after sending it.'}</p>
    <button class="btn full" data-act="dispSend">Send</button>`);
  $('#ds_lot').oninput = (e) => { DSH.lot = e.target.value; };
};
ACT.dispPick = (el) => {
  let inp = $('#dpick'); if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.id = 'dpick'; inp.hidden = true; document.body.appendChild(inp); }
  const first = +el.dataset.c;
  inp.onchange = async () => {   // several photos picked together fill this colour and the empty ones after it
    const st = DCUR, shots = await filesToShots([...inp.files].slice(0, 3)); inp.value = ''; if (!st || st !== DCUR) { shots.forEach(dispFree); return; } if (!shots.length) return toast('Could not open this photo.', true);
    const free = [first].concat([1, 2, 3].filter((c) => c !== first && !st[c] && c > first), [1, 2, 3].filter((c) => c !== first && !st[c] && c < first));
    shots.forEach((p, i) => { if (free[i]) { dispFree(st[free[i]]); st[free[i]] = p; } else dispFree(p); });
    dispDraw();
  };
  inp.click();
};
ACT.dispDrop = (el) => { const c = +el.dataset.c, st = DCUR; if (!st || !st[c]) return; if (st.busy) return toast('This photo is being sent.', true); dispFree(st[c]); st[c] = null; dispDraw(); };
// change the colour photos of a lot already sent: add a missing colour, replace or remove one (the printer, within the 2 hours)
ACT.dispEdit = (el) => {
  const x = DP.items.find((y) => y.id === el.dataset.id); if (!x) return;
  if (!DSE || DSE.id !== x.id || !DSE.busy) { DSE = { id: x.id, lot: x.lot }; x.photos.forEach((p) => { DSE[p.color] = { keep: { path: p.path, thumb_path: p.thumb } }; }); }
  DCUR = DSE;
  sheet(`<h2>Lot ${esc(x.lot)}</h2><div class="flab">Photos of the colour matchings</div><div class="dslots" id="ds_slots">${dispSlots()}</div>
    <p class="small mute" style="margin-top:10px">Add a missing colour, or remove a photo and add the right one. At least one photo stays. To change the lot number, delete the lot and enter it again.</p>
    <button class="btn full" data-act="dispSave">Save</button>`);
  hydrate($('#ds_slots'));
};
ACT.dispSave = (btn) => busy(btn, async () => {
  const st = DSE; if (!st) return;
  const items = [1, 2, 3].filter((c) => st[c]).map((c) => ({ c, p: st[c] })); if (!items.length) throw new Error('Keep at least one photo.');
  const fresh = items.filter((x) => !x.p.keep), total = fresh.length, lot = st.lot;
  const kept = (x) => ({ color: x.c, path: x.p.keep.path, thumb_path: x.p.keep.thumb_path });
  const done = async (msg) => { fresh.forEach((x) => dispFree(x.p)); if (DSE === st) DSE = null; const here = document.contains(btn); toast(msg); if (here) { closeSheet(); await settle(); } };
  const clean = (r) => { if (r && r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { }); };   // the files this lot no longer uses
  st.busy = true;
  if (!total) {   // nothing new to upload: one quick save
    try { clean(await rpc('dispatch_edit', { p_id: st.id, p_photos: items.map(kept) })); } finally { st.busy = false; }
    await done(`Lot ${lot} updated.`); if (current === 'dispatch' && $('#sheet').hidden) route(); return;
  }
  if (NUPOK()) {   // the Android app takes the job and finishes it with the app closed
    const j = nJob(`Lot ${lot}`, 'dispatch'), photos = items.map((x) => { if (x.p.keep) return kept(x); const ph = nShot(j, x.p); return { color: x.c, path: ph.path, thumb_path: ph.thumb_path }; });
    nRpc(j, 'dispatch_edit', { p_id: st.id, p_photos: photos });
    let took = false; try { took = await nSend(btn, j, () => { st.busy = false; }); } finally { if (document.contains(btn)) btn.textContent = 'Save'; if (!took) st.busy = true; }
    if (took) { st.busy = false; await done(HANDED); return; }
  }
  try {
    await upRun(btn, total, async (job) => {
      const up = new Map();
      for (let i = 0; i < total; i++) { job.tick(i, `Uploading photo ${i + 1} of ${total}...`); up.set(fresh[i].c, await uploadShot(fresh[i].p)); }
      job.tick(total, 'Saving...');
      clean(await within(UP.limit.save, rpc('dispatch_edit', { p_id: st.id, p_photos: items.map((x) => (x.p.keep ? kept(x) : { color: x.c, path: up.get(x.c).path, thumb_path: up.get(x.c).thumb_path })) })));   // the same change sent twice is saved once
    }, () => { st.busy = false; });
  } finally { st.busy = false; if (document.contains(btn)) btn.textContent = 'Save'; }
  await done(`Lot ${lot} updated.`);
  if (current === 'dispatch' && $('#sheet').hidden) route();
});
ACT.dispSend = (btn) => busy(btn, async () => {
  const st = DSH, lot = (($('#ds_lot') || {}).value || '').trim(); if (!lot) throw new Error('Enter the lot number.');
  const items = [1, 2, 3].filter((c) => st[c]).map((c) => ({ c, p: st[c] })), total = items.length; if (!total) throw new Error('Add at least one photo.');
  const id = st.id = st.id || uuid(); st.busy = true;
  if (NUPOK()) {
    const j = nJob(`Lot ${lot}`, 'dispatch'), photos = items.map((x) => { const ph = nShot(j, x.p); return { color: x.c, path: ph.path, thumb_path: ph.thumb_path }; });
    nRpc(j, 'dispatch_add', { p_id: id, p_lot: lot, p_photos: photos });
    let took = false; try { took = await nSend(btn, j, () => { st.busy = false; }); } finally { if (document.contains(btn)) btn.textContent = 'Send'; if (!took) st.busy = true; }
    if (took) { st.busy = false; items.forEach((x) => URL.revokeObjectURL(x.p.url)); if (DSH === st) DSH = null; const here = document.contains(btn); toast(HANDED); if (here) { closeSheet(); await settle(); } return; }
  }
  try {
    await upRun(btn, total, async (job) => {
      const photos = [];
      for (let i = 0; i < total; i++) { job.tick(i, `Uploading photo ${i + 1} of ${total}...`); const ph = await uploadShot(items[i].p); photos.push({ color: items[i].c, path: ph.path, thumb_path: ph.thumb_path }); }
      job.tick(total, 'Saving...');
      await within(UP.limit.save, rpc('dispatch_add', { p_id: id, p_lot: lot, p_photos: photos }));   // the same entry sent twice is saved once
    }, () => { st.busy = false; });
  } finally { st.busy = false; if (document.contains(btn)) btn.textContent = 'Send'; }
  items.forEach((x) => URL.revokeObjectURL(x.p.url)); if (DSH === st) DSH = null;
  const here = document.contains(btn); toast(`Lot ${lot} sent.`);
  if (here) { closeSheet(); await settle(); }
  if (current === 'dispatch' && $('#sheet').hidden) route();
});
ACT.dispDelAsk = (el) => { const x = DP.items.find((y) => y.id === el.dataset.id); if (!x) return;
  sheet(`<h2>Delete lot ${esc(x.lot)}?</h2><p class="mute">The entry and its photos are removed for everyone. The lot number can then be entered again.</p><button class="btn red full" data-act="dispDel" data-id="${x.id}">Delete</button>`); };
ACT.dispDel = (btn) => busy(btn, async () => { const r = await rpc('dispatch_delete', { p_id: btn.dataset.id }); if (r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { }); closeSheet(); await settle(); toast('Deleted'); refreshMe(); route(); });
