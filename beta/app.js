'use strict';
/* Printing - design library for Dua Garments. Core: server calls, login, navigation, design lists. */
const CFG = window.PRINTING_TEST || window.PRINTING;
const DEVICE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '') ? 'phone' : 'computer';
const CHANNEL = window.PRINTING_CHANNEL === 'beta' ? 'beta' : 'live', BUILD = window.PRINTING_BUILD || '';   // which copy of the screens this is, and its build
const sb = supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
const LOGIN_DOMAIN = '@dua-printing.local';
const S = { me: null, series: [], printers: [], bosses: [], settings: {}, pendingShare: null, addSeries: null, addRequest: null };
const PAGES = {}, ACT = {};
// ---- a page that swipes to its neighbour (a design in Approvals, a market photo): the page moves with the finger and the
// neighbour's photo comes in beside it; past a quarter of the screen, or on a flick, it lands and the neighbour opens
const PSWIPE = {};   // page name -> { on(), peek(dir) -> { path } or null, go(dir) -> promise, skip: selector }
let PSW = null, PEEK = null;
const pswKids = () => [...$('#view').children].filter((c) => !c.classList.contains('bbar'));
const pswMove = (x, ease) => pswKids().forEach((c) => { c.style.transition = ease ? 'transform .22s cubic-bezier(.2,.7,.2,1)' : ''; c.style.transform = x ? `translateX(${x}px)` : ''; });
const pswStripFirst = (s, dir) => !!s.strip && s.strip.scrollWidth > s.strip.clientWidth + 4 && ((dir > 0 && s.sl + s.strip.clientWidth < s.strip.scrollWidth - 4) || (dir < 0 && s.sl > 4));   // several photos: the swipe first moves through them
function pswPeek(s, dir) {   // the neighbour's photo, placed where its own page will show it
  const nb = s.cfg.peek(dir); if (!nb) return null;
  const top = $('.top').getBoundingClientRect().bottom, box = $('.strip .shot', $('#view')), r = box ? box.getBoundingClientRect() : null;
  const el = document.createElement('div'); el.id = 'peek'; el.style.top = top + 'px';
  el.innerHTML = `<div class="pshot" style="${r ? `left:${r.left}px;top:${Math.max(0, r.top + window.scrollY - top)}px;width:${r.width}px;height:${r.height}px` : 'left:16px;right:16px;top:60px;height:56vh'}"><img alt=""></div>`;
  const im = $('img', el), u = nb.path && fresh(nb.path) ? links[nb.path].u : null;
  if (u) im.src = u; else if (nb.path) linkFor([nb.path]).then(([x]) => { if (x && el.isConnected) im.src = x; }).catch(() => { });
  document.body.appendChild(el); return el;
}
function pswDrop(pk) {   // the neighbour's page is drawn: its photo takes over, then the stand-in goes
  const t0 = Date.now(), tick = () => {
    const im = $('#view .strip .shot img');
    if ((im && im.complete && im.naturalWidth) || Date.now() - t0 > 2500) { setTimeout(() => { pk.classList.add('out'); setTimeout(() => { pk.remove(); if (PEEK === pk) PEEK = null; }, 220); }, 260); return; }
    setTimeout(tick, 60);
  };
  tick();
}
document.addEventListener('touchstart', (e) => {
  PSW = null; const cfg = PSWIPE[current]; if (!cfg || PEEK || e.touches.length !== 1 || !cfg.on()) return;
  if (!$('#sheet').hidden || !$('#viewer').hidden || $('.crop')) return;
  if (e.target.closest(cfg.skip)) return;
  const strip = e.target.closest('.strip');
  PSW = { cfg, x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), strip, sl: strip ? strip.scrollLeft : 0, dir: 0, dx: 0 };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  const s = PSW; if (!s) return; s.seen = true; if (s.dead || e.touches.length !== 1) return;
  const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y, dir = dx < 0 ? 1 : -1;
  if (!s.drag) {
    if (Math.abs(dx) + Math.abs(dy) < 8) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.2 || !e.cancelable || pswStripFirst(s, dir)) { s.dead = true; return; }   // up and down is the page's own scrolling
    s.drag = true; s.w = window.innerWidth;
  }
  if (e.cancelable) e.preventDefault();
  if (dir !== s.dir) { if (PEEK) PEEK.remove(); s.dir = dir; PEEK = pswPeek(s, dir); }
  const off = PEEK ? dx : dx / 3; s.dx = dx;   // no neighbour on that side: the page only gives a little
  pswMove(off); if (PEEK) PEEK.style.transform = `translateX(${off + dir * s.w}px)`;
}, { passive: false });
const pswEnd = (e) => {
  const s = PSW; PSW = null; if (!s) return;
  if (!s.drag) {   // no movement was reported in between: decide from where the finger left
    if (s.seen || e.type === 'touchcancel' || !s.cfg.on()) return;
    const c = e.changedTouches[0], dx = c.clientX - s.x, dy = c.clientY - s.y, dir = dx < 0 ? 1 : -1;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 60 || Date.now() - s.t > 700 || pswStripFirst(s, dir)) return;
    s.cfg.go(dir); return;
  }
  const dir = s.dir, pk = PEEK, far = Math.abs(s.dx) > s.w / 4 || (Date.now() - s.t < 300 && Math.abs(s.dx) > 40), ease = 'transform .22s cubic-bezier(.2,.7,.2,1)';
  if (pk && far && e.type !== 'touchcancel' && s.cfg.on()) {
    pswMove(-dir * s.w, true); pk.style.transition = ease; pk.style.transform = 'translateX(0px)';
    setTimeout(async () => { try { await s.cfg.go(dir); } catch (x) { } pswDrop(pk); }, 230);
  } else {
    pswMove(0, true); if (pk) { pk.style.transition = ease; pk.style.transform = `translateX(${dir * s.w}px)`; }
    setTimeout(() => { pswKids().forEach((c) => { c.style.transition = ''; }); if (pk) { pk.remove(); if (PEEK === pk) PEEK = null; } }, 230);
  }
};
document.addEventListener('touchend', pswEnd, { passive: true });
document.addEventListener('touchcancel', pswEnd, { passive: true });
let BSEL = null;    // the designs of one batch ticked in Approvals: { batch, ids }; it lives on while a ticked design is opened and closed again
let QUEUE = null;   // the designs waiting in Approvals, in order, while the owner goes through them one after another
const qOn = (id) => !!(QUEUE && S.me && ['owner', 'boss'].includes(S.me.role) && QUEUE.ids.includes(id));

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n == null || n === '' ? '-' : '\u20B9' + (+n).toLocaleString('en-IN', { maximumFractionDigits: 2 }));
const fdate = (s) => (s ? new Date(s.length === 10 ? s + 'T00:00:00' : s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
const ftime = (s) => new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const role = () => (S.me ? S.me.role : null);
const isMgr = () => ['owner', 'boss'].includes(role());
const isPrinter = () => role() === 'printer';
// designs: owner, boss and printers always; an employee only when the login is allowed to upload designs for printers
const canAdd = () => ['owner', 'boss', 'printer'].includes(role()) || (role() === 'employee' && !!S.me.can_upload);
const canMarket = () => ['owner', 'boss', 'employee'].includes(role());   // market photos: every Dua Garments login except view-only
const canRequest = () => !!(S.me && S.me.can_request);
const STATUS = { pending: 'Waiting for approval', approved: 'Approved', sent_back: 'Sent back', archived: 'Not selected' };
const ROLES = { owner: 'Owner', boss: 'Boss', employee: 'Employee', viewer: 'View only', printer: 'Printer' };
const AREAS = { front: 'Front', back: 'Back', arms: 'Arms', lower: 'Lower', other: 'Other' };
const ICON = {
  library: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
  approvals: '<svg viewBox="0 0 24 24"><path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>',
  printers: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg>',
  archive: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  mine: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
  series: '<svg viewBox="0 0 24 24"><path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  market: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  dispatch: '<svg viewBox="0 0 24 24"><path d="M2.5 6h11v10h-11zM13.5 10h4l3.5 3.5V16h-7.5"/><circle cx="7" cy="18" r="1.9"/><circle cx="17" cy="18" r="1.9"/></svg>',
  todo: '<svg viewBox="0 0 24 24"><path d="M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
  noseries: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  requests: '<svg viewBox="0 0 24 24"><path d="M4 13l2-8h12l2 8v6H4v-6z"/><path d="M4 13h5a3 3 0 0 0 6 0h5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  gallery: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 18l5-5 3.5 3.5L15 14l5 5"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>'
};
// the picture beside each line of the side menu, and the words on the add button of each page
const MENU_ICON = { library: 'library', approvals: 'approvals', todo: 'todo', market: 'market', gallery: 'gallery', noseries: 'noseries', printers: 'printers', dispatch: 'dispatch', archive: 'archive', mine: 'upload', requests: 'requests', pseries: 'series', alerts: 'bell', more: 'settings' };
const ADD_LABEL = { library: 'Add design', mine: 'Add design', market: 'Add photos', dispatch: 'New dispatch' };

// ------------------------------------------------------------------ languages
// The screens are written in English. For Hindi or Punjabi the words are swapped as they appear on the page, from the phrase
// list of that language (lang-hi.js, lang-pa.js). A phrase that is not in the list stays in English, so nothing can go missing.
// Names, codes, notes and voice notes are never touched. The choice is kept on this phone. The word "Language" itself is
// always shown in English (data-nt marks what is not translated), so anyone can find the way back.
const LANGS = { en: 'English', hi: '\u0939\u093F\u0928\u094D\u0926\u0940', pa: '\u0A2A\u0A70\u0A1C\u0A3E\u0A2C\u0A40' };
const LANG_EN = { en: 'English', hi: 'Hindi', pa: 'Punjabi' };
let LANG = 'en'; try { const l = localStorage.getItem('printing_lang'); if (l && LANGS[l]) LANG = l; } catch (e) { }
const TR = { map: null, pats: [], on: false }, TR_ATTR = ['placeholder', 'aria-label', 'title'];
function trOne(k, deep) {   // one phrase without the spaces around it; undefined when the list has nothing for it
  const hit = TR.map[k]; if (hit !== undefined) return hit;
  for (let i = 0; i < TR.pats.length; i++) {
    const m = TR.pats[i][0].exec(k);
    // the changing part may itself be a phrase ("3 designs" inside "Uploading 3 designs"): it is looked up too, two levels at most
    if (m) return TR.pats[i][1].replace(/\{(\d)\}/g, (_, n) => { const v = m[+n] || ''; if (!/[A-Za-z]/.test(v)) return v; const t = (deep || 0) < 2 ? trOne(v, (deep || 0) + 1) : TR.map[v]; return t !== undefined ? t : v; });
  }
  // a line of parts joined by " · " ("200 series · Alpha Prints"): each part is looked up by itself; names, codes and times stay
  if ((deep || 0) < 2 && k.indexOf(' \u00B7 ') > 0) {
    let any = false;
    const out = k.split(' \u00B7 ').map((p) => { if (!/[A-Za-z]/.test(p)) return p; const t = trOne(p, (deep || 0) + 1); if (t === undefined) return p; any = true; return t; });
    if (any) return out.join(' \u00B7 ');
  }
}
function trText(v) {
  if (!v || !/[A-Za-z]/.test(v)) return v;
  const k = v.replace(/\s+/g, ' ').trim(); if (k.length < 2) return v;
  const t = trOne(k); if (t === undefined) return v;
  return v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0];
}
function trNode(n) {
  const p = n.parentNode; if (!p || p.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName) || p.closest('[data-nt]')) return;
  const v = n.nodeValue, t = trText(v); if (t !== v) n.nodeValue = t;
}
function trEl(el) { if (el.closest('[data-nt]')) return; TR_ATTR.forEach((a) => { const v = el.getAttribute(a); if (v) { const t = trText(v); if (t !== v) el.setAttribute(a, t); } }); }
function trTree(root) {
  if (root.nodeType === 3) return trNode(root);
  if (root.nodeType !== 1 || root.closest('[data-nt]')) return;
  trEl(root); root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(trEl);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), all = []; while (w.nextNode()) all.push(w.currentNode); all.forEach(trNode);
}
function trStart() {
  if (LANG === 'en' || TR.on || TR.asked) return; TR.asked = true; document.documentElement.lang = LANG;
  const s = document.createElement('script'); s.src = 'lang-' + LANG + '.js' + (window.PRINTING_BUILD ? '?v=' + encodeURIComponent(window.PRINTING_BUILD) : '');
  s.onload = () => {
    const L = window.PRINTING_LANG && window.PRINTING_LANG[LANG]; if (!L) return;
    TR.map = L.map; TR.pats = L.pats.map((p) => [new RegExp(p[0]), p[1]]); TR.on = true;
    new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') trNode(m.target); else if (m.type === 'attributes') trEl(m.target); else m.addedNodes.forEach(trTree); } })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: TR_ATTR });
    trTree(document.body);
  };
  s.onerror = () => { TR.asked = false; };   // no internet just now: the screens stay in English and it is tried again at the next start
  document.head.appendChild(s);
}
ACT.langSheet = () => sheet(`<h2 data-nt>Language</h2><div data-nt>${Object.keys(LANGS).map((l) => `<button class="btn full ${l === LANG ? '' : 'line'}" style="margin-bottom:10px" data-act="langSet" data-id="${l}">${LANGS[l]}${l === 'en' ? '' : ' \u00B7 ' + LANG_EN[l]}</button>`).join('')}</div>
  <p class="small mute">Only this ${DEVICE} changes. Names, codes, notes and notifications stay as they are.</p>`);
ACT.langSet = (el) => {
  const l = el.dataset.id; if (!LANGS[l]) return; if (l === LANG) return closeSheet();
  if (upHold()) return;
  try { localStorage.setItem('printing_lang', l); } catch (e) { return toast('This phone could not keep the choice.', true); }
  location.reload();
};

// ------------------------------------------------------------------ small UI helpers
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = bad ? 'bad' : ''; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 5000 : 2600);
}
function friendly(e) {
  const m = (e && e.message) || String(e);
  if (/Failed to fetch|NetworkError|\bLoad failed|network/i.test(m)) return 'No internet connection. Please try again.';   // \b: "Photo upload failed" is not a network error
  if (/schema cache|PGRST/i.test(m)) return 'Please update the app to the latest version.';
  if (/Invalid login credentials/i.test(m)) return 'Wrong username or password.';
  return m;
}
async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args || {});
  if (error) {
    if (/log in again/i.test(error.message || '')) { await logout(true); }
    throw new Error(friendly(error));
  }
  return data;
}
// run a button's work once: the button is switched off while it runs, errors are shown
async function busy(btn, fn) {
  if (btn && btn.disabled) return;
  const old = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.dataset.old = old; }
  try { return await fn(); } catch (e) { if (!(e && e.silent)) toast(friendly(e), true); } finally { if (btn && document.contains(btn)) { btn.disabled = false; } }
}
function sheet(html) {
  const s = $('#sheet'); s.innerHTML = `<div class="box">${html}</div>`; s.hidden = false;
  if (!history.state || !history.state.sheet) history.pushState({ sheet: 1 }, '');
}
function closeSheet(fromPop) {
  const s = $('#sheet'); if (s.hidden) return; s.hidden = true; s.innerHTML = '';
  if (typeof newSeriesReset === 'function') newSeriesReset();
  if (typeof newPrinterReset === 'function') newPrinterReset();
  if (window.onSheetClose) window.onSheetClose();
  if (!fromPop && history.state && history.state.sheet) history.back();
}
// ticking several things: the back button first leaves the ticking, like it closes a sheet
let TICK = null, tickBack = false;   // tickBack: our own step back is on its way
function tickOn(cancel) { TICK = cancel; if (!history.state || !history.state.tick) history.pushState({ tick: 1 }, ''); }
function tickOff(fromPop) { if (!TICK) return; TICK = null; if (!fromPop && history.state && history.state.tick) { tickBack = true; history.back(); } }
// ------------------------------------------------------------------ sending photos goes on by itself
// An upload belongs to the app, not to the page it was started on: leaving that page does not stop it. A small bar on
// every screen shows how far it is. When the connection drops it waits and carries on by itself; when something else
// is wrong it stops and offers Retry. While an upload is on, the app does not reload itself for a new build.
// work(job) does the sending and must be able to run again from where it stopped; it reports with job.tick(done, text).
const UP = { jobs: [], timer: null, limit: { file: 180000, save: 60000 } };   // limit: how long one photo, or one save, may take before it is tried again
const upBusy = () => UP.jobs.length > 0;
const netErr = (e) => !(e && e.stop) && /No internet|Failed to fetch|NetworkError|\bLoad failed|network|timed? ?out/i.test((e && e.message) || String(e));
// a request that never answers (the phone was asleep, the network changed) is given up after a while, so the upload can try again
const within = (ms, p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('The connection timed out.')), ms); })]).finally(() => clearTimeout(t)); };
const upGone = () => { const e = new Error('Upload stopped.'); e.silent = true; return e; };
function upRun(btn, total, work, release) {
  return new Promise((resolve, reject) => {
    const j = { btn, total, done: 0, text: '', state: 'queued', error: '', tries: 0, work, release, resolve, reject };
    j.tick = (done, text) => { j.done = done; if (text) j.text = text; upDraw(); };
    UP.jobs.push(j); upDraw(); upNext();
  });
}
async function upNext() {
  if (UP.jobs.some((x) => x.state === 'run')) return;
  const j = UP.jobs.find((x) => x.state === 'queued' || x.state === 'wait'); if (!j) return;
  clearTimeout(UP.timer); j.state = 'run'; j.error = ''; upDraw();
  let out, err = null;
  try { out = await j.work(j); } catch (e) { err = e; }
  if (!UP.jobs.includes(j)) return upNext();   // it was stopped or the login ended meanwhile
  if (!err) { UP.jobs.splice(UP.jobs.indexOf(j), 1); upDraw(); j.resolve(out); return upNext(); }
  if (netErr(err)) {   // no connection: wait, then carry on from where it stopped
    j.state = 'wait'; j.tries++; upDraw();
    UP.timer = setTimeout(upNext, Math.min(30000, 2000 * Math.pow(2, Math.min(j.tries - 1, 4)))); return;
  }
  if (j.btn && document.contains(j.btn)) { UP.jobs.splice(UP.jobs.indexOf(j), 1); if (j.release) j.release(); upDraw(); j.reject(err); return upNext(); }   // still on its page: the page shows what is wrong
  j.state = 'stopped'; j.error = friendly(err); upDraw(); toast('Upload stopped. ' + j.error, true); upNext();
}
function upKick() { if (UP.jobs.some((x) => x.state === 'wait') && !UP.jobs.some((x) => x.state === 'run')) { clearTimeout(UP.timer); upNext(); } }
function upDropAll() { clearTimeout(UP.timer); const all = UP.jobs; UP.jobs = []; all.forEach((j) => { if (j.release) j.release(); j.reject(upGone()); }); upDraw(); }
function upDraw() {
  const el = $('#upbar'); if (!el) return;
  const j = UP.jobs.find((x) => x.state === 'run') || UP.jobs.find((x) => x.state === 'wait') || UP.jobs[0];
  if (!j) {   // nothing from this page: show what the phone itself is uploading
    const n = NUP.jobs.find((x) => x.state === 'run') || NUP.jobs[0]; if (!n) { el.hidden = true; el.innerHTML = ''; return; }
    const np = n.total ? Math.round(100 * Math.min(n.done, n.total) / n.total) : 0, rest = NUP.jobs.length - 1, cls = n.state === 'failed' ? 'stopped' : n.state === 'token' ? 'wait' : 'run';
    const nt = n.state === 'failed' ? `Stopped: ${n.title}. ${n.error}` : n.state === 'token' ? `${n.title}: waiting for the login, it carries on in a moment.` : `Uploading ${n.title} \u00B7 ${np}%. You can close the app.`;
    el.className = cls; el.hidden = false;
    el.innerHTML = `<div class="r">${cls === 'run' ? '<i class="sp"></i>' : ''}<span class="t">${esc(nt)}${rest > 0 ? ` <span class="m">\u00B7 ${rest} more waiting</span>` : ''}</span>${cls === 'stopped' ? `<button data-act="nupRetry" data-id="${esc(n.id)}">Retry</button><button class="x" data-act="nupDropAsk" data-id="${esc(n.id)}" aria-label="Drop this upload">\u2715</button>` : ''}</div><div class="l"><i style="width:${np}%"></i></div>`;
    return;
  }
  const more = UP.jobs.length - 1, pct = j.total ? Math.round(100 * Math.min(j.done, j.total) / j.total) : 0, stay = window.Android ? ' Keep the app open.' : ' Keep this page open.';   // the page itself is working: it must stay open
  const text = j.state === 'wait' ? `No internet. ${j.done} of ${j.total} sent. It carries on by itself.` : j.state === 'stopped' ? `Stopped at ${j.done} of ${j.total}. ${j.error}` : (j.text || 'Uploading...') + stay;
  if (j.btn && document.contains(j.btn)) j.btn.textContent = j.state === 'wait' ? 'Waiting for internet...' : (j.text || j.btn.textContent);
  el.className = j.state; el.hidden = false;
  el.innerHTML = `<div class="r">${j.state === 'run' ? '<i class="sp"></i>' : ''}<span class="t">${esc(text)}${more > 0 ? ` <span class="m">\u00B7 ${more} more waiting</span>` : ''}</span>${j.state === 'stopped' ? '<button data-act="upRetry">Retry</button>' : ''}${j.state !== 'run' ? '<button class="x" data-act="upStopAsk" aria-label="Stop this upload">\u2715</button>' : ''}</div><div class="l"><i style="width:${pct}%"></i></div>`;
}
// ------------------------------------------------------------------ uploads the Android app finishes by itself
// With the newer app (1.9) the phone itself finishes an upload, also when the app is closed or swiped away. The page
// prepares the photos, hands them to the app with the list of things to save (a "job"), and the app reports how far
// it is. Without that app (a browser, an iPhone, an older app) the page does the upload itself, as above.
// CFG.native = false in config.js switches this off for everyone, without a new app.
const NUPOK = () => { try { return CFG.native !== false && !!window.Android && typeof Android.upVersion === 'function' && Android.upVersion() >= 1; } catch (e) { return false; } };
const NUP = { jobs: [], t: null, tokenAt: 0 };
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('Could not read the photo.')); r.readAsDataURL(blob); });
function nJob(title, kind, meta) { return { id: uuid(), title, kind, meta: meta || null, steps: [], files: [] }; }
function nFile(j, path, type, make) { const name = j.files.length + (type === 'image/jpeg' ? '.jpg' : '.bin'); j.files.push({ name, make }); j.steps.push({ t: 'file', file: name, path, type }); }
// okIf: words of the server that mean "saved on an earlier try"; once: never sent a second time by itself; soft: if it fails the rest still counts; keep: its answer comes back
function nRpc(j, fn, args, o) { j.steps.push(Object.assign({ t: 'rpc', fn, args }, o || {})); }
function nClip(j, clip) {
  if (!clip) return null; if (clip.path) return clip.path;
  const t = clip.blob.type || '', ext = /mp4|m4a|aac/.test(t) ? 'm4a' : (/ogg/.test(t) ? 'ogg' : 'webm');
  clip.npath = clip.npath || `${S.me.id}/${uuid()}.${ext}`; nFile(j, clip.npath, ext === 'm4a' ? 'audio/mp4' : 'audio/' + ext, async () => clip.blob); return clip.npath;
}
function nVoice(j, clip, path, designId) { if (clip && path) nRpc(j, 'add_voice_note', { p_design: designId, p_path: path, p_ms: clip.ms, p_wave: clip.wave, p_for_printer: true }, { once: true, soft: true }); }
// Prepares the files (for this part the app has to stay open), then hands the whole job to the phone.
// Answers false when the phone could not take it: the page then uploads by itself.
async function nSend(btn, j, release) {
  let taken = true;
  await upRun(btn, j.files.length, async (job) => {
    for (let i = 0; i < j.files.length; i++) {
      const f = j.files[i]; if (f.sent) continue;
      job.tick(i, `Preparing ${j.title}... ${Math.round(100 * i / j.files.length)}%`);
      let ok = false; const data = await b64(await f.make()); try { ok = Android.upFile(j.id, f.name, data) === true; } catch (e) { ok = false; }
      if (!ok) { if (i === 0) { taken = false; return; } throw new Error('The phone could not keep the photos for uploading. Free some space on the phone and try again.'); }
      f.sent = true;
    }
    job.tick(j.files.length, 'Starting the upload...');
    let s = (await sb.auth.getSession()).data.session;
    if (s && s.expires_at && s.expires_at * 1000 - Date.now() < 30 * 60000) { try { const r = await sb.auth.refreshSession(); if (r.data && r.data.session) s = r.data.session; } catch (e) { } }   // as much time left on the login as possible
    if (!s) throw new Error('Please log in again.');
    let started = false; try { started = Android.upStart(JSON.stringify({ id: j.id, uid: S.me.id, title: j.title, kind: j.kind, meta: j.meta, url: CFG.url, key: CFG.key, token: s.access_token, steps: j.steps })) === true; } catch (e) { started = false; }
    if (!started) throw new Error('The phone could not start the upload. Try again.');
  }, release);
  if (taken) nupPoll();
  return taken;
}
const HANDED = 'Uploading in the background. You can close the app.';
// how far the phone is: asked every second and a half while it has something to do
function nupPoll() {
  clearTimeout(NUP.t); if (!NUPOK() || !S.me) { NUP.jobs = []; return; }
  let list = []; try { list = JSON.parse(Android.upState() || '[]'); } catch (e) { list = []; }
  list = list.filter((x) => !x.uid || x.uid === S.me.id);
  list.filter((x) => x.state === 'done').forEach((x) => { try { Android.upForget(x.id); } catch (e) { } nupDone(x); });
  NUP.jobs = list.filter((x) => x.state !== 'done'); upDraw();
  if (NUP.jobs.some((x) => x.state === 'token') || (NUP.jobs.length && Date.now() - NUP.tokenAt > 600000)) nupToken();
  if (NUP.jobs.length) NUP.t = setTimeout(nupPoll, 1500);
}
// the phone uses the login of the screens; a job that waited for a fresh one carries on when it gets it
async function nupToken() { if (!NUPOK() || !S.me) return; NUP.tokenAt = Date.now(); try { const s = (await sb.auth.getSession()).data.session; if (s) Android.upToken(S.me.id, s.access_token); } catch (e) { } }
function nupDone(x) {
  toast(`${x.title} uploaded.${x.warn ? ' The voice note did not upload: record it again.' : ''}`, !!x.warn);
  if (x.kind === 'color' && x.result) { try { const r = JSON.parse(x.result); if (r.paths && r.paths.length) sb.storage.from('media').remove(r.paths).catch(() => { }); } catch (e) { } }   // the photos this colour replaced
  refreshMe(); if (!isPrinter()) loadLookups().catch(() => { });
  if (current === 'design' && x.meta && typeof D !== 'undefined' && D && x.meta.design === D.id && $('#sheet').hidden && $('#viewer').hidden) route(); else upLanded();
}
ACT.nupRetry = (el) => { try { Android.upRetry(el.dataset.id); } catch (e) { } nupToken(); nupPoll(); };
ACT.nupDropAsk = (el) => sheet(`<h2>Drop this upload?</h2><p class="mute">What is already saved stays. The rest of it is not sent, and you would have to add those photos again.</p><button class="btn red full" data-act="nupDrop" data-id="${esc(el.dataset.id)}">Drop the upload</button><button class="btn line full" style="margin-top:8px" data-act="closeSheet">Keep it</button>`);
ACT.nupDrop = (el) => { try { Android.upForget(el.dataset.id); } catch (e) { } closeSheet(); toast('Upload dropped.'); nupPoll(); };

// after an upload that finished while the user was elsewhere: show the new things if a list is on screen and nothing is open
function upLanded() {
  if (!S.me || !['library', 'mine', 'approvals', 'market', 'gallery', 'noseries', 'todo', 'dispatch'].includes(current)) return;
  if (!$('#sheet').hidden || !$('#viewer').hidden || TICK) return;
  const y = window.scrollY; route().then(() => window.scrollTo(0, y));
}

const val = (id) => { const el = document.getElementById(id); const v = el ? el.value.trim() : ''; return v === '__new' || v === '__newp' ? '' : v; };   // '__new' is the "+ New series" line of a series list, never a value
const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(label)}</option>`;

// ------------------------------------------------------------------ photos: private files opened through short-lived links
const LINK_HOURS = 20;
let links = {};
try { links = JSON.parse(localStorage.getItem('links') || '{}'); } catch (e) { links = {}; }
const fresh = (p) => links[p] && Date.now() - links[p].t < LINK_HOURS * 3600e3;
function saveLinks() {
  const keys = Object.keys(links);
  if (keys.length > 1500) keys.sort((a, b) => links[a].t - links[b].t).slice(0, keys.length - 1000).forEach((k) => delete links[k]);
  try { localStorage.setItem('links', JSON.stringify(links)); } catch (e) { }
}
async function linkFor(paths) {
  const need = [...new Set(paths.filter((p) => p && !fresh(p)))];
  for (let i = 0; i < need.length; i += 60) {
    const { data } = await sb.storage.from('media').createSignedUrls(need.slice(i, i + 60), 86400);
    (data || []).forEach((d) => { if (d.signedUrl) links[d.path] = { u: d.signedUrl, t: Date.now() }; });
  }
  if (need.length) saveLinks();
  return paths.map((p) => (links[p] ? links[p].u : null));
}
const img = (p, cls) => (p ? `<img ${cls ? `class="${cls}" ` : ''}data-p="${esc(p)}" alt="" loading="lazy">` : '');
async function hydrate(root) {
  const imgs = $$('img[data-p]:not([src])', root || document); if (!imgs.length) return;
  try { await linkFor(imgs.map((i) => i.dataset.p)); } catch (e) { }
  imgs.forEach((i) => { const l = links[i.dataset.p]; if (l) { i.src = l.u; i.onerror = () => { delete links[i.dataset.p]; i.classList.add('broken'); }; } else i.classList.add('broken'); });
}

// ------------------------------------------------------------------ login and first-time setup
async function boot() {
  trStart();
  // photos fade in as they arrive (a class on the page turns it on, so nothing is hidden if this part never runs)
  document.documentElement.classList.add('fx');
  const shown = (e) => { const t = e.target; if (t && t.tagName === 'IMG') t.classList.add('lit'); };
  document.addEventListener('load', shown, true); document.addEventListener('error', shown, true);
  setInterval(() => document.querySelectorAll('img:not(.lit)').forEach((i) => { if (i.complete) i.classList.add('lit'); }), 1500);   // a safety net
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', (e) => {
    tickBack = false;
    if (!$('#sheet').hidden && !(e.state && e.state.sheet)) closeSheet(true);
    if (!$('#viewer').hidden && !(e.state && e.state.viewer)) closeViewer(true);
    if (TICK && !(e.state && (e.state.tick || e.state.sheet || e.state.viewer))) { const c = TICK; TICK = null; c(); }
  });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) { if (e.target.id === 'sheet') closeSheet(); return; }
    const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { upKick(); if (S.me) { refreshMe(); nupToken(); nupPoll(); } checkBuild(); } });
  window.addEventListener('online', upKick);
  window.addEventListener('beforeunload', (e) => { if (upBusy() && !window.Android) { e.preventDefault(); e.returnValue = ''; } });   // a browser asks before closing the page in the middle of an upload
  setInterval(() => { if (!document.hidden && S.me) refreshMe(); }, 90000);
  try {
    const { data } = await sb.auth.getSession();
    if (data && data.session) { await enter(); return; }
  } catch (e) { }
  await showGate();
}
async function showGate() {
  let setup = false;
  try { setup = await rpc('needs_setup'); } catch (e) {
    $('#app').innerHTML = `<div class="login"><img class="logo" src="icon-192.png" alt=""><h1>Printing</h1><p class="sub">${esc(friendly(e))}</p><button class="btn full" data-act="retry">Try again</button></div>`; return;
  }
  $('#app').innerHTML = setup ? `
    <div class="login"><img class="logo" src="icon-192.png" alt=""><h1>Printing</h1><p class="sub">First-time setup: create the owner login</p>
    <label class="f">Your name<input id="s_name" autocomplete="name"></label>
    <label class="f">Username (for logging in)<input id="s_user" autocapitalize="none" autocomplete="username" placeholder="for example: rubal"></label>
    <label class="f">Password<input id="s_pass" type="password" autocomplete="new-password"></label>
    <label class="f">Password again<input id="s_pass2" type="password" autocomplete="new-password"></label>
    <button class="btn full" data-act="setup">Create owner login</button></div>` : `
    <div class="login"><img class="logo" src="icon-192.png" alt=""><h1>Printing</h1><p class="sub">Dua Garments design library</p>
    <label class="f">Username<input id="l_user" autocapitalize="none" autocomplete="username"></label>
    <label class="f">Password<input id="l_pass" type="password" autocomplete="current-password"></label>
    <button class="btn full" data-act="login">Log in</button><p class="center" style="margin:18px 0 0"><button class="btn small soft" data-act="langSheet" data-nt>Language \u00B7 ${LANGS[LANG]}</button></p>${CHANNEL === 'beta' ? `<p class="small mute center" style="margin-top:18px">This ${DEVICE} is on the Beta version. <a href="#" data-act="betaOff">Switch to Live</a></p>` : ''}</div>`;
}
// ------------------------------------------------------------------ new builds, and the Beta copy of the screens
// The screens are loaded from the internet. When a newer build is online, the app reloads itself at a quiet moment.
let NEWBUILD = '', buildAsked = 0;
async function checkBuild() {
  if (!BUILD || Date.now() - buildAsked < 5 * 60e3) return; buildAsked = Date.now();
  try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const v = await r.json(); if (v && v.build && String(v.build) !== BUILD) { NEWBUILD = String(v.build); applyBuild(); } } catch (e) { }
}
function applyBuild() {
  if (!NEWBUILD) return;
  const quiet = $('#sheet').hidden && $('#viewer').hidden && !TICK && !$('.crop') && !['add', 'color'].includes(current) && (typeof R === 'undefined' || R.state === 'idle') && !upBusy();   // never in the middle of an upload
  if (quiet) location.reload();
}
const upHold = () => { if (!upBusy()) return false; toast('An upload is still running. Wait for it to finish first.', true); return true; };
function setChannel(beta) {
  if (upHold()) return;
  try { if (beta) localStorage.setItem('printing_channel', 'beta'); else localStorage.removeItem('printing_channel'); } catch (e) { }
  if ((CHANNEL === 'beta') === !!beta) return route();
  location.replace((beta ? 'beta/' : '../') + '#/more');
}
// ------------------------------------------------------------------ trying the app out as a printer or an employee (owner only)
// The server keeps a dummy company and two dummy logins. It hands this app a one-time password for the one asked for;
// the owner's own login is put aside on this phone and taken up again with "Back to my login".
const TESTKEY = 'printing_own_login';
ACT.testEnter = (btn) => busy(btn, async () => {
  if (upHold()) return;
  const kind = btn.dataset.id, r = await rpc('test_enter', { p_kind: kind });
  const own = (await sb.auth.getSession()).data.session; if (!own) throw new Error('Please log in again.');
  try { localStorage.setItem(TESTKEY, JSON.stringify({ a: own.access_token, r: own.refresh_token })); } catch (e) { throw new Error('This browser cannot keep your login aside. Try in the app.'); }
  const { error } = await sb.auth.signInWithPassword({ email: r.email, password: r.password });
  if (error) { localStorage.removeItem(TESTKEY); throw new Error('Could not open the test login. Try again.'); }
  closeSheet(); S.me = null; location.hash = '#/'; await enter();
  toast(kind === 'printer' ? 'You are now seeing what a printer sees.' : 'You are now seeing what an employee sees.');
});
ACT.testBack = (btn) => busy(btn, async () => {
  if (upHold()) return;
  let own = null; try { own = JSON.parse(localStorage.getItem(TESTKEY) || 'null'); } catch (e) { }
  try { localStorage.removeItem(TESTKEY); } catch (e) { }
  if (own) { const { error } = await sb.auth.setSession({ access_token: own.a, refresh_token: own.r }); if (!error) { S.me = null; location.hash = '#/more'; await enter(); return; } }
  await logout(true); toast('Log in again with your own login.');   // the login put aside is gone or too old
});
ACT.betaOff = () => setChannel(false);
ACT.betaOn = () => setChannel(true);
ACT.betaSheet = () => sheet(`<h2>Beta version</h2><p>This ${DEVICE} is using the Beta version of Printing. New builds come here first, before everyone gets them.</p>
  <p class="small mute">Beta works on the same real designs, photos and logins as the Live version. Whatever you do here is real.</p>
  <button class="btn full" data-act="betaOff">Switch this ${DEVICE} to Live</button>`);
ACT.betaAsk = () => sheet(`<h2>Use the Beta version?</h2><p>New builds come to Beta first, so you can try them before they go Live for everyone. Only this ${DEVICE} changes.</p>
  <p class="small mute">Beta works on the same real designs, photos and logins. Whatever you do there is real. You can switch back any time from the BETA mark at the top.</p>
  <button class="btn full" data-act="betaOn">Switch this ${DEVICE} to Beta</button>`);
// ------------------------------------------------------------------ notifications on the phone (Android app only)
window.onPushToken = (t) => {
  if (!t) return; try { localStorage.setItem('push_token', t); } catch (e) { }
  if (S.me) rpc('push_register', { p_token: t, p_device: (navigator.userAgent || '').slice(0, 150) }).catch(() => { });
};
let pushRoute = null;
window.onPushOpen = (r) => { if (!/^#\/[a-z]+(\/[0-9a-f-]+)?$/.test(r || '')) return; if (S.me && $('#view')) { closeSheet(); if (location.hash === r) route(); else location.hash = r; } else pushRoute = r; };
function pushStart() { if (S.me && S.me.is_test) return; try { if (window.Android && window.Android.pushStart) window.Android.pushStart(); } catch (e) { } }   // a try-out login never takes over the phone's notifications
async function pushStop() { let t = ''; try { t = localStorage.getItem('push_token') || ''; } catch (e) { } if (t) { try { await sb.rpc('push_unregister', { p_token: t }); } catch (e) { } } }
ACT.retry = () => showGate();
ACT.setup = (btn) => busy(btn, async () => {
  const name = val('s_name'), user = val('s_user').toLowerCase(), pass = $('#s_pass').value;
  if (pass !== $('#s_pass2').value) throw new Error('The two passwords are not the same.');
  await rpc('claim_owner', { p_username: user, p_name: name, p_password: pass });
  await signIn(user, pass);
});
ACT.login = (btn) => busy(btn, () => signIn(val('l_user').toLowerCase(), $('#l_pass').value));
async function signIn(user, pass) {
  if (!user || !pass) throw new Error('Enter your username and password.');
  const { error } = await sb.auth.signInWithPassword({ email: user + LOGIN_DOMAIN, password: pass });
  if (error) throw new Error(friendly(error));
  await enter();
}
async function enter() {
  try { S.me = await rpc('me'); } catch (e) { if (!S.me) { await sb.auth.signOut().catch(() => { }); await showGate(); toast(friendly(e), true); } return; }
  if (isPrinter()) {
    try { S.bosses = await rpc('list_bosses'); } catch (e) { S.bosses = []; }
    S.pseries = []; if (S.me.can_series) { try { S.pseries = await rpc('series_names'); } catch (e) { } }   // only where the owner lets this printer suggest a series
  } else await loadLookups();
  $('#app').innerHTML = `${S.me.is_test ? `<div id="testbar"><span>Trying the ${S.me.role === 'printer' ? "printer's" : "employee's"} view</span><button data-act="testBack">Back to my login</button></div>` : ''}<header class="top" id="top"></header><div id="upbar" hidden></div><main id="view"></main><nav class="tabs" id="tabs"></nav><button class="fab" id="fab" data-act="add" hidden aria-label="Add design">+</button>`;
  const shared = S.pendingShare; if (shared && !canAdd()) S.pendingShare = null;
  const want = (shared && canAdd()) ? '#/add' : (shared && canMarket() ? '#/market' : (pushRoute || ((!location.hash || location.hash === '#/') ? home() : location.hash))); pushRoute = null;
  if (location.hash !== want) location.hash = want; else await route();
  if (shared && !canAdd() && canMarket()) setTimeout(() => sharedToMarket(shared), 400);
  upDraw(); pushStart(); nupToken(); nupPoll();
}
async function loadLookups() {
  const [s, p, b, g] = await Promise.all([rpc('list_series'), rpc('list_printers'), rpc('list_bosses'), rpc('get_settings')]); S.series = s; S.printers = p; S.bosses = b; S.settings = g || {};
}
async function refreshMe() {
  try { S.me = await rpc('me'); drawTabs(); drawBell(); } catch (e) { }
}
async function logout(silent) {
  if (!silent && upHold()) return;
  upDropAll();   // what is not sent yet cannot be sent under another login
  try { localStorage.removeItem(TESTKEY); } catch (e) { }
  if (!silent) await pushStop();
  S.me = null; try { await sb.auth.signOut(); } catch (e) { }
  links = {}; try { localStorage.removeItem('links'); } catch (e) { }
  location.hash = ''; await showGate(); if (silent) toast('Please log in again.', true);
}
ACT.logout = () => logout();

// ------------------------------------------------------------------ navigation
const home = () => (isPrinter() ? (SRV() >= 18 ? '#/dispatch' : '#/mine') : '#/library');
// which build the server is on: screens that need a newer server stay out of the way until it is there
const SRV = () => (S.me && S.me.server) || 0;
function tabsFor() {
  const r = role();
  if (r === 'printer') return (SRV() >= 18 ? [['dispatch', 'Dispatch', 'dispatch']] : []).concat([['requests', 'Requests', 'requests'], ['pseries', 'Series', 'series'], ['mine', 'My designs', 'library']]);   // a printer's day starts with the lots he sends back
  const t = [['library', 'Library', 'library']];
  if (isMgr()) t.push(['approvals', 'Approvals', 'approvals'], ['market', 'Market', 'market']);
  if (r === 'employee') t.push(['todo', 'To-Do', 'todo'], ['market', 'Market', 'market']);
  if (SRV() >= 18) t.push(['dispatch', 'Dispatch', 'dispatch']);   // what the printers are sending; Printers is in the side menu
  t.push(['noseries', 'Series pending', 'noseries']);
  return t;
}
let current = '', tabWas = '';
function drawTabs() {
  const el = $('#tabs'); if (!el) return;
  const fresh = current !== tabWas; tabWas = current;   // the highlight moves in only when the tab changes, not on every redraw
  el.innerHTML = tabsFor().map(([k, label, ic]) => `<a href="#/${k}" class="${current === k ? 'on' + (fresh ? ' new' : '') : ''}">${ICON[ic]}${label}${tabDots(k)}</a>`).join('');
}
// the number circles on a tab. To-Do has two: red for New, yellow for Follow up. A printer's My designs counts what was sent back.
function tabDots(k) {
  const m = S.me || {}, dot = (n, cls) => (n ? `<span class="dot ${cls || ''}">${n > 99 ? '99+' : n}</span>` : '');
  if (k === 'todo' && m.todo_new != null) return dot(m.todo_new) + dot(m.todo_follow, 'amber left');
  if (k === 'mine') return isPrinter() ? dot(m.sent_back) : '';
  if (k === 'dispatch') return isPrinter() ? '' : dot(m.dispatch_today, 'calm');   // lots sent today: a count, not an alarm
  return dot(m[k]);
}
function drawBell() { const b = $('#bell'); if (b) b.innerHTML = ICON.bell + (S.me.unseen ? `<span class="dot">${S.me.unseen > 99 ? '99+' : S.me.unseen}</span>` : ''); }
function setTop(title, back) {
  $('#top').innerHTML = `${back ? `<button class="icon back" data-act="back" aria-label="Back">${ICON.back}</button>` : `<button class="icon menu" data-act="drawer" aria-label="Menu">${ICON.menu}</button>`}<h1>${esc(title)}</h1>${CHANNEL === 'beta' ? '<button class="betamark" data-act="betaSheet">BETA</button>' : ''}<button class="icon" id="bell" data-act="alerts" aria-label="Alerts"></button>`;
  drawBell();
}
ACT.back = () => { if (history.length > 1) history.back(); else location.hash = home(); };
ACT.alerts = () => { location.hash = '#/alerts'; };
ACT.add = () => { if (current === 'market') return pickPhotos(marketSheet); if (current === 'dispatch') return ACT.dispSheet(); S.addRequest = null; S.addSeries = current === 'library' && PAGES.library.st ? PAGES.library.st.series : null; location.hash = '#/add'; };
let routeNo = 0;
async function route() {
  if (!S.me || !$('#view')) return;
  closeSheet(true);
  if (BSEL && !TICK && history.state && history.state.tick && /^#\/approvals/.test(location.hash)) TICK = bOff;   // back from an opened design of a batch: its ticks are still on
  if (history.state && history.state.tick && !TICK && !tickBack) { tickBack = true; history.back(); }   // a left-over step from ticking that is no longer on
  const parts = location.hash.replace(/^#\/?/, '').split('/'); const name = parts[0] || home().slice(2);
  const page = PAGES[name]; if (!page) { location.hash = home(); return; }
  if (BSEL && name !== 'approvals' && name !== 'design') { BSEL = null; TICK = null; }
  if (LSEL && name !== 'library') { LSEL = null; TICK = null; }   // the ticks of the Library end when it is left   // the ticks of a batch end when Approvals is left for another page
  if (!['design', 'approvals', 'add', 'color'].includes(name)) QUEUE = null;
  if (typeof closeDrawer === 'function') closeDrawer();
  if (typeof MQ !== 'undefined' && !['mphoto', 'market', 'gallery', 'trips'].includes(name)) MQ = null;
  current = name; const no = ++routeNo; const view = $('#view');
  const isTab = tabsFor().some((t) => t[0] === name) || menuItems().some((t) => t[0] === name);   // every page of the bottom bar and the side menu
  $('#tabs').hidden = !isTab; $('#fab').hidden = !((canAdd() && ['library', 'mine'].includes(name)) || (name === 'market' && canMarket()) || (name === 'dispatch' && isPrinter() && SRV() >= 18));
  { const f = $('#fab'), lab = ADD_LABEL[name] || 'Add'; f.innerHTML = ICON.plus + '<span>' + lab + '</span>'; f.setAttribute('aria-label', lab); }
  if (NEWBUILD && isTab) { applyBuild(); }
  drawTabs(); clearTimeout(enterT); view.classList.add('enter'); view.innerHTML = '<div class="spin"></div>'; window.scrollTo(0, 0);
  try { await page(view, parts.slice(1), () => no === routeNo); } catch (e) { if (no === routeNo) view.innerHTML = `<div class="empty"><b>Could not load</b>${esc(friendly(e))}<br><br><button class="btn" data-act="reload">Try again</button></div>`; }
  if (no === routeNo) enterT = setTimeout(() => view.classList.remove('enter'), 700);
}
ACT.reload = () => route();
let enterT = 0;
ACT.upRetry = () => { const j = UP.jobs.find((x) => x.state === 'stopped'); if (j) { j.state = 'queued'; j.tries = 0; upDraw(); upNext(); } };
ACT.upStopAsk = () => sheet('<h2>Stop this upload?</h2><p class="mute">What is already saved stays. The photos that are not sent yet are dropped, and you would have to add them again.</p><button class="btn red full" data-act="upStop">Stop the upload</button><button class="btn line full" style="margin-top:8px" data-act="closeSheet">Keep it going</button>');
ACT.upStop = () => { const j = UP.jobs.find((x) => x.state === 'stopped') || UP.jobs.find((x) => x.state === 'wait'); closeSheet(); if (!j) return; UP.jobs.splice(UP.jobs.indexOf(j), 1); if (j.release) j.release(); j.reject(upGone()); upDraw(); toast('Upload stopped.'); upNext(); };

// ------------------------------------------------------------------ design lists
function tile(d, o) {
  o = o || {}; const tags = [];
  if (o.status || d.status !== 'approved') tags.push(`<span class="pill ${d.status}">${STATUS[d.status]}</span>`);
  if (d.status === 'approved' && d.pending) tags.push('<span class="pill pending">New version waiting</span>');
  if (d.exception) tags.push('<span class="pill exc">Exception</span>');
  if (d.pending_color) tags.push('<span class="pill pending">Colour waiting</span>');
  const l2 = [d.series, isPrinter() ? null : d.printer].filter(Boolean).join(' \u00B7 ') || (d.copy_of ? 'Copy of ' + d.copy_of : '\u00A0');
  return `<a class="tile" href="#/design/${d.id}"><div class="ph">${img(d.thumb)}<div class="tags">${tags.join('')}</div></div>
    <div class="meta"><div class="l1"><span>${esc(d.code)}</span><span>${d.rate != null ? money(d.rate) : ''}</span></div><div class="l2">${esc(l2)}</div>${d.also && d.also.length ? `<div class="also">Also in ${esc(d.also.length === 1 ? d.also[0] : d.also.length + ' series')}</div>` : ''}</div></a>`;
}
// a grid that loads one page at a time. filters() returns the list_designs arguments.
async function grid(box, filters, emptyHtml, alive, o) {
  const PAGE = 30; let offset = 0;
  box.innerHTML = '<div class="spin"></div>';
  const load = async () => {
    const r = await rpc('list_designs', Object.assign({ p_view: 'library', p_series: null, p_printer: null, p_search: null, p_limit: PAGE, p_offset: offset }, filters()));
    if (alive && !alive()) return;
    if (offset === 0) box.innerHTML = r.items.length ? '<div class="grid"></div>' : emptyHtml;
    const g = $('.grid', box); if (!g) return;
    g.insertAdjacentHTML('beforeend', r.items.map((d) => tile(d, o)).join(''));
    offset += r.items.length; const old = $('.more', box); if (old) old.remove();
    if (offset < r.total) { box.insertAdjacentHTML('beforeend', `<button class="btn soft more">Show more (${r.total - offset})</button>`); $('.more', box).onclick = (e) => busy(e.target, load); }
    hydrate(box); libPaint();
  };
  await load();
}
// a row of filter chips: tap one to filter, tap it again to remove the filter (back to the first chip)
function chipRow(root, get, set, attr) {
  attr = attr || 's'; const all = $$('.chip[data-' + attr + ']', root);
  const paint = () => all.forEach((x) => x.classList.toggle('on', x.dataset[attr] === get()));
  all.forEach((c) => { c.onclick = () => { set(c.dataset[attr] === get() ? all[0].dataset[attr] : c.dataset[attr]); paint(); }; });
  paint();
}
function searchBox(ph) { return `<input class="in search" id="q" type="search" placeholder="${esc(ph)}" enterkeyhint="search">`; }
function onSearch(fn) { const q = $('#q'); if (!q) return; let t; q.oninput = () => { clearTimeout(t); t = setTimeout(fn, 350); }; }

PAGES.library = async (view, _a, alive) => {
  setTop('Library');
  const st = PAGES.library.st || (PAGES.library.st = { series: null });
  if (_a && _a[0] && S.series.some((s) => s.id === _a[0])) { st.series = _a[0]; history.replaceState(history.state, '', '#/library'); }   // opened from a notification about one series
  const chips = [`<button class="chip ${st.series ? '' : 'on'}" data-s="">All</button>`].concat(S.series.filter((s) => s.active).map((s) => `<button class="chip ${st.series === s.id ? 'on' : ''}" data-s="${s.id}">${esc(s.name)}</button>`));
  view.innerHTML = `${searchBox('Search by code, tag or printer')}<div class="chips">${chips.join('')}</div><div id="g"></div>`;
  const draw = () => grid($('#g'), () => ({ p_view: 'library', p_series: st.series, p_search: val('q') || null }),
    `<div class="empty"><b>No designs here yet</b>${canAdd() ? 'Tap "Add design" to add the first design.' : 'Approved designs will show here.'}</div>`, alive);
  chipRow(view, () => st.series || '', (v) => { st.series = v || null; draw(); });
  onSearch(draw); await draw();
  if (LSEL) { libBar(); if (!TICK) tickOn(libCancel); }
};
// ---- ticking several designs in the Library (owner, boss) to use them in another series: hold a design, then tap others.
// The ticks stay while the series chip or the search changes, so designs of different series can be gathered.
let LSEL = null;
const libCan = () => isMgr() && SRV() >= 22;
const libId = (a) => (a.getAttribute('href') || '').split('/').pop();
function libPaint() {
  if (current !== 'library') return; const g = $('#g .grid'); if (!g) return;
  g.classList.toggle('picking', !!LSEL); $$('a.tile', g).forEach((t) => t.classList.toggle('picked', !!LSEL && LSEL.has(libId(t))));
}
function libBar() {
  let bar = $('#lbar'); if (!LSEL || current !== 'library') { if (bar) bar.remove(); return; }
  if (!bar) { $('#view').insertAdjacentHTML('beforeend', '<div id="lbar" class="bbar lbar"></div>'); bar = $('#lbar'); }
  const n = LSEL.size;
  bar.innerHTML = `<div class="row" style="align-items:center"><b class="grow">${n} selected</b><button class="btn line small" data-act="libCancelBtn">Cancel</button></div><button class="btn full" data-act="libCopy" ${n ? '' : 'disabled'}>Use in another series</button>`;
  $('#fab').hidden = true;
}
function libCancel() { LSEL = null; if (current === 'library') { libPaint(); libBar(); $('#fab').hidden = !canAdd(); } }
function libOff() { if (!LSEL) return; libCancel(); tickOff(); }
ACT.libCancelBtn = () => libOff();
ACT.libCopy = () => { if (LSEL && LSEL.size) copyForm([...LSEL]); };
function libOn(id) { LSEL = new Set([id]); libPaint(); libBar(); tickOn(libCancel); }
let LLP = null;
document.addEventListener('pointerdown', (e) => {
  const a = e.target.closest && e.target.closest('#g a.tile'); if (!a || current !== 'library' || LSEL || !libCan()) return;
  LLP = { x: e.clientX, y: e.clientY, t: setTimeout(() => { LLP = null; LPBLOCK = Date.now(); buzz(15); libOn(libId(a)); }, 480) };
});
const llpEnd = (e) => { if (LLP && (e.type !== 'pointermove' || Math.abs(e.clientX - LLP.x) + Math.abs(e.clientY - LLP.y) > 12)) { clearTimeout(LLP.t); LLP = null; } };
['pointerup', 'pointercancel', 'pointermove'].forEach((t) => document.addEventListener(t, llpEnd));
document.addEventListener('scroll', () => { if (LLP) { clearTimeout(LLP.t); LLP = null; } }, true);
document.addEventListener('contextmenu', (e) => { if (current === 'library' && libCan() && e.target.closest && e.target.closest('#g a.tile')) e.preventDefault(); });
document.addEventListener('click', (e) => {   // while ticking, a tap on a design ticks it instead of opening it
  if (!LSEL || current !== 'library') return; const a = e.target.closest && e.target.closest('#g a.tile'); if (!a) return;
  e.preventDefault(); e.stopPropagation(); if (Date.now() - LPBLOCK < 800) return;   // the finger lifting after the hold
  const id = libId(a);
  if (LSEL.has(id)) LSEL.delete(id); else { if (LSEL.size >= 40) return toast('At most 40 designs at a time.', true); LSEL.add(id); }
  a.classList.toggle('picked', LSEL.has(id)); libBar();
}, true);

PAGES.archive = async (view, _a, alive) => {
  setTop('Archive');
  view.innerHTML = `${searchBox('Search not-selected designs')}<div id="g"></div>`;
  const draw = () => grid($('#g'), () => ({ p_view: 'archive', p_search: val('q') || null }),
    '<div class="empty"><b>Nothing in the archive</b>Designs that were shown but not selected are kept here.</div>', alive, { status: false });
  onSearch(draw); await draw();
};

PAGES.approvals = async (view, _a, alive) => {
  setTop('Approvals');
  const r = await rpc('list_designs', { p_view: 'approvals', p_series: null, p_printer: null, p_search: null, p_limit: 100, p_offset: 0 });
  if (!alive()) return;
  // designs uploaded together are shown as one batch with "Approve all"; each can still be opened on its own
  const groups = {}; r.items.forEach((d) => { if (d.batch_id && d.pending) (groups[d.batch_id] = groups[d.batch_id] || []).push(d); });
  const done = new Set(), out = [], rows = [], order = [];
  const flush = () => { if (rows.length) { out.push(`<div class="list">${rows.join('')}</div>`); rows.length = 0; } };
  const sel = (d) => (d.selected ? `<div class="s who">${face(d.selected)}Selected by ${esc(d.selected.name)}</div>` : '');
  const row = (d) => `<a href="#/design/${d.id}"><div class="th">${img(d.thumb)}</div><div class="grow"><div class="t">${esc(d.code)}${d.rate != null ? ' \u00B7 ' + money(d.rate) : ''}</div>
    <div class="s">${esc(d.printer || '')}</div>${sel(d)}<div class="s"><span class="pill ${d.pending && d.status !== 'approved' ? 'pending' : 'info'}">${d.pending ? (d.status === 'approved' ? 'Replacement' : 'New design') : 'Colour matching'}</span></div></div><span class="go">\u203A</span></a>`;
  r.items.forEach((d) => {
    const g = d.batch_id && d.pending ? groups[d.batch_id] : null;
    if (!g || g.length < 2) { rows.push(row(d)); order.push(d.id); return; }
    if (done.has(d.batch_id)) return; done.add(d.batch_id); flush(); g.sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true })); g.forEach((x) => order.push(x.id));
    const same = g.every((x) => x.series_id === g[0].series_id) ? g[0].series_id : null;
    const who = g[0].selected && g.every((x) => x.selected && x.selected.id === g[0].selected.id) ? g[0] : null;
    const canPick = isMgr() && SRV() >= 21, pk = canPick && BSEL && BSEL.batch === d.batch_id ? BSEL.ids : null;
    if (pk) [...pk].forEach((id) => { if (!g.some((x) => x.id === id)) pk.delete(id); });   // decided meanwhile
    out.push(`<div class="card batch${pk ? ' picking' : ''}" data-b="${d.batch_id}"><h3>${g.length} designs together \u00B7 ${esc(g[0].printer || '')}</h3>${who ? sel(who) : ''}<div class="minis">${g.map((x) => `<a class="mini${pk && pk.has(x.id) ? ' picked' : ''}" href="#/design/${x.id}" data-id="${x.id}">${img(x.thumb)}${pk ? `<span class="tk" role="button" data-act="bTick" data-id="${x.id}">${pk.has(x.id) ? '\u2713' : ''}</span>` : ''}</a>`).join('')}</div>
      <div class="small mute" style="margin-bottom:8px">${pk ? 'Tap a circle to tick a design. Tap a photo to open it: you can tick it there too, and swipe to the next.' : 'Tap a photo to go through them one by one: swipe for the next, and the next opens by itself after you decide.' + (canPick ? ' Hold a photo to tick several.' : '')}</div>
      <label class="f">${pk ? 'Series for the ticked ones' : 'Series for all'}<select id="bs_${d.batch_id}">${seriesOptions(same, 'Decide later (series pending)')}</select></label>
      ${pk ? `<div class="row bselrow"><b class="grow bcount">${pk.size} selected</b><button class="btn line small" data-act="bAll">${pk.size === g.length ? 'Untick all' : 'Select all'}</button><button class="btn line small" data-act="bCancel">Cancel</button></div>
        <div class="row bacts"><button class="btn green grow" data-act="bApprove" ${pk.size ? '' : 'disabled'}>Approve</button><button class="btn amber soft grow" data-act="bBack" ${pk.size ? '' : 'disabled'}>Send back</button><button class="btn line grow" data-act="bReject" ${pk.size ? '' : 'disabled'}>Not selected</button></div>`
      : `<button class="btn green full" data-act="approveBatch" data-b="${d.batch_id}">Approve all ${g.length}</button>${canPick ? `<button class="btn amber soft full ball" data-act="bBackAll">Send all back</button>` : ''}`}</div>`);
  });
  flush();
  QUEUE = order.length ? { ids: order, series: {}, thumbs: Object.fromEntries(r.items.map((x) => [x.id, x.thumb])) } : null;
  view.innerHTML = out.length ? out.join('') : '<div class="empty"><b>Nothing waiting</b>New uploads, replacements and colour matchings will show here for your approval.</div>';
  hydrate(view);
  // ticks made here or on an opened design: the back button first lets go of them
  if (BSEL && !(groups[BSEL.batch] && groups[BSEL.batch].length > 1 && done.has(BSEL.batch))) { BSEL = null; tickOff(); }
  else if (BSEL && !TICK) tickOn(bOff);
};
// ticking several designs of a batch (owner, boss): hold a photo, or tap the circle on an opened design
const bRedraw = () => { const y = window.scrollY; return route().then(() => window.scrollTo(0, y)); };
function bOff() {   // Back on the batch lets go of the ticks; opening one of its designs keeps them
  if (/^#\/design\//.test(location.hash)) return;
  BSEL = null; if (current === 'approvals' && /^#\/approvals/.test(location.hash)) bRedraw();
}
ACT.bCancel = () => { BSEL = null; tickOff(); bRedraw(); };
const bShow = (card) => {   // the ticks, the count and the buttons of a batch card follow BSEL
  const n = BSEL.ids.size, all = $$('a.mini', card);
  all.forEach((a) => { const on = BSEL.ids.has(a.dataset.id), tk = $('.tk', a); a.classList.toggle('picked', on); if (tk) tk.textContent = on ? '\u2713' : ''; });
  $('.bcount', card).textContent = n + ' selected'; $$('.bacts .btn', card).forEach((b) => { b.disabled = !n; });
  const ab = $('[data-act="bAll"]', card); if (ab) ab.textContent = n === all.length ? 'Untick all' : 'Select all';
};
ACT.bAll = (el) => {   // every design of the batch, or none when all are ticked already
  if (!BSEL) return; const card = el.closest('.card.batch'), ids = $$('a.mini', card).map((a) => a.dataset.id);
  if (BSEL.ids.size === ids.length) BSEL.ids.clear(); else ids.forEach((id) => BSEL.ids.add(id));
  bShow(card);
};
ACT.bBackAll = (el) => {   // the whole batch goes back with one note or voice note
  const ids = $$('a.mini', el.closest('.card.batch')).map((a) => a.dataset.id);
  if (ids.length) openSendBack('many', ids, `Send back ${ids.length} ${ids.length === 1 ? 'design' : 'designs'}`, 'What you write or say here goes to every design in the batch.');
};
ACT.bTick = (el) => {
  if (!BSEL) return; const id = el.dataset.id, on = !BSEL.ids.has(id); if (on) BSEL.ids.add(id); else BSEL.ids.delete(id);
  bShow(el.closest('.card.batch'));
};
let BLP = null;
document.addEventListener('pointerdown', (e) => {
  const a = e.target.closest && e.target.closest('.card.batch a.mini'); if (!a || current !== 'approvals' || !isMgr() || SRV() < 21) return;
  const b = a.closest('.card.batch').dataset.b; if (BSEL && BSEL.batch === b) return;
  BLP = { x: e.clientX, y: e.clientY, t: setTimeout(() => { BLP = null; LPBLOCK = Date.now(); BSEL = { batch: b, ids: new Set([a.dataset.id]) }; buzz(15); bRedraw(); }, 480) };
});
const blpEnd = (e) => { if (BLP && (e.type !== 'pointermove' || Math.abs(e.clientX - BLP.x) + Math.abs(e.clientY - BLP.y) > 12)) { clearTimeout(BLP.t); BLP = null; } };
['pointerup', 'pointercancel', 'pointermove'].forEach((t) => document.addEventListener(t, blpEnd));
document.addEventListener('scroll', () => { if (BLP) { clearTimeout(BLP.t); BLP = null; } }, true);
document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('.card.batch a.mini')) e.preventDefault(); });
ACT.approveBatch = (btn) => busy(btn, async () => {
  const s = val('bs_' + btn.dataset.b);
  const r = await rpc('review_batch', { p_batch: btn.dataset.b, p_series: s || null, p_later: !s });
  toast(`${r.approved} designs approved`); await loadLookups(); refreshMe(); route();
});

const byName = (a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
// printers: all my company's designs. employees: what I uploaded.
PAGES.mine = async (view, _a, alive) => {
  const st = PAGES.mine.st || (PAGES.mine.st = { f: '' });
  if (isPrinter()) {
    setTop(S.me.printer || 'My designs');
    const c = await rpc('design_counts', { p_printer: null }); if (!alive()) return;
    const F = [['', 'All', c.total], ['pending', 'Waiting', c.pending], ['sent_back', 'Sent back', c.sent_back], ['archive', 'Not selected', c.archived]];
    if (!F.some((f) => f[0] === st.f)) st.f = '';
    view.innerHTML = `<div class="chips">${F.map(([k, l, n]) => `<button class="chip ${k === 'sent_back' && n ? 'hot' : ''}" data-s="${k}">${l} (${n})</button>`).join('')}</div><div id="g"></div>`;   // Sent back stays red until the corrected design is uploaded
    const draw = () => grid($('#g'), () => ({ p_view: st.f || 'all' }), `<div class="empty"><b>${c.total ? 'Nothing in this list' : 'No designs yet'}</b>${c.total ? '' : 'Tap "Add design" to send a design for approval.'}</div>`, alive, { status: true });
    chipRow(view, () => st.f, (v) => { st.f = v; draw(); });
    await draw(); return;
  }
  setTop('My uploads');
  const r = await rpc('list_designs', { p_view: 'mine', p_series: null, p_printer: null, p_search: null, p_limit: 100, p_offset: 0 });
  if (!alive()) return;
  const F = [['', 'All'], ['pending', 'Waiting'], ['sent_back', 'Sent back'], ['approved', 'Approved']];
  if (!F.some((f) => f[0] === st.f)) st.f = '';
  const draw = () => {
    const items = r.items.filter((d) => !st.f || d.status === st.f);
    $('#g').innerHTML = items.length ? `<div class="grid">${items.map((d) => tile(d, { status: true })).join('')}</div>`
      : `<div class="empty"><b>${r.items.length ? 'Nothing in this list' : 'No designs yet'}</b>${r.items.length ? '' : 'Tap "Add design" to add a design.'}</div>`;
    hydrate($('#g'));
  };
  view.innerHTML = `<div class="chips">${F.map(([k, l]) => `<button class="chip" data-s="${k}">${l}${k ? ` (${r.items.filter((d) => d.status === k).length})` : ''}</button>`).join('')}</div><div id="g"></div>`;
  chipRow(view, () => st.f, (v) => { st.f = v; draw(); });
  draw();
};
// printers: approved designs, with a chip for each series they have approved designs in
PAGES.pseries = async (view, _a, alive) => {
  setTop('Series');
  const st = PAGES.pseries.st || (PAGES.pseries.st = { s: '' });
  const c = await rpc('design_counts', { p_printer: null }); if (!alive()) return;
  const ser = c.series.sort(byName), wait = c.noseries || 0; if (st.s === 'none' ? !wait : !ser.some((x) => x.id === st.s)) st.s = '';
  view.innerHTML = `<div class="chips"><button class="chip" data-s="">All approved (${c.approved})</button>${wait ? `<button class="chip" data-s="none">Series pending (${wait})</button>` : ''}${ser.map((x) => `<button class="chip" data-s="${x.id}">${esc(x.name)} (${x.n})</button>`).join('')}</div><div id="g"></div>`;
  const draw = () => grid($('#g'), () => (st.s === 'none' ? { p_view: 'noseries', p_series: null } : { p_view: st.s ? 'library' : 'approved', p_series: st.s || null }), '<div class="empty"><b>No approved designs yet</b>A series shows here once one of your designs is approved for it.</div>', alive);
  chipRow(view, () => st.s, (v) => { st.s = v; draw(); });
  await draw();
};

// ------------------------------------------------------------------ bosses: a face photo and a name, picked for "Selected by" and "Who asked"
function face(b) { return b ? `<span class="face">${b.photo ? img(b.photo) : `<i>${esc(String(b.name || '?').trim().charAt(0).toUpperCase())}</i>`}</span>` : ''; }
function facePicker(id, sel, noneLabel) {
  if (sel === 'me') sel = S.me.person && S.bosses.some((b) => b.id === S.me.person && b.active) ? S.me.person : null;   // the face attached to this login
  const list = S.bosses.filter((b) => b.active || b.id === sel);
  return `<div class="faces" id="${id}" data-v="${sel || ''}">${list.map((b) => `<button type="button" class="pick ${b.id === sel ? 'on' : ''}" data-b="${b.id}">${face(b)}<span>${esc(b.name)}</span></button>`).join('')}${noneLabel ? `<button type="button" class="pick ${sel ? '' : 'on'}" data-b=""><span class="face none"><i>\u2013</i></span><span>${esc(noneLabel)}</span></button>` : ''}</div>${list.length ? '' : `<div class="small mute" style="margin-top:4px">${isMgr() ? 'Add the people with their photos under Settings > People.' : (isPrinter() ? '' : 'The owner adds the people under Settings > People.')}</div>`}`;
}
const faceVal = (id) => { const el = document.getElementById(id); return el && el.dataset.v ? el.dataset.v : null; };
document.addEventListener('click', (e) => { const p = e.target.closest('.faces .pick'); if (!p) return; const box = p.parentNode; box.dataset.v = p.dataset.b; [...box.children].forEach((c) => c.classList.toggle('on', c === p)); });
