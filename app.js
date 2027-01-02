/* OVO 聊天室 Web 版 —— 主应用 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* 多语言取词：zh_lang 由 /i18n/core.js 管理，词库缺失时用中文兜底 */
const ZT = (k, fb) => { try { return (window.ZH && window.ZH.t(k)) || fb; } catch (e) { return fb; } };
const DEFAULT_AV = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" rx="16" fill="#5B8DEF"/><text x="40" y="54" font-size="40" fill="#fff" text-anchor="middle" font-family="sans-serif">O</text></svg>');
const avatar = (u, size = '', uid = null) => `<img class="avatar ${size}${uid ? ' clickable' : ''}" src="${esc(u.avatar || DEFAULT_AV)}" alt="" ${uid ? `data-uid="${uid}" onclick="openUserCard(event,${uid})" title="查看名片"` : ''} onerror="this.onerror=null;this.src='${DEFAULT_AV}'">`;
const fmtTime = t => { const d = new Date(Number(t) || 0), n = new Date(); if (!t || isNaN(d.getTime())) return ''; if (d.toDateString() === n.toDateString()) return d.toTimeString().slice(0, 5); return `${d.getMonth() + 1}/${d.getDate()}`; };
const fmtFull = t => new Date(t).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const ICON = {
  menu: '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  fs: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  card: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2"/><path d="M15 10h4M15 14h3"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8A8.5 8.5 0 0 1 12 20a8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3 8.4 8.4 0 0 1 16.3 4.4 8.5 8.5 0 0 1 21 11.5z"/></svg>',
  friends: '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>',
  group: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5.1a3 3 0 0 1 0 5.8M22 20a6 6 0 0 0-3-5.2"/></svg>',
  forum: '<svg viewBox="0 0 24 24"><path d="M4 4h16v12H8l-4 4z"/><path d="M8 8h8M8 12h5"/></svg>',
  checkin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12l2.5 2.5L16 9"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21h-4v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3.1V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1H21v4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  admin: '<svg viewBox="0 0 24 24"><path d="M12 2l8 4v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
  emoji: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>',
  image: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
  video: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="2"/><path d="M16 10l6-3v10l-6-3z"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 10h6M9 14h6"/></svg>',
  like: '<svg viewBox="0 0 24 24"><path d="M7 10v11H3V10zM7 10l5-8a2 2 0 0 1 3 2l-1 6h6a2 2 0 0 1 2 2.4l-2 8a2 2 0 0 1-2 1.6H7"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l3 6 6 .9-4.5 4.4 1 6.2L12 17l-5.5 2.5 1-6.2L3 8.9 9 8z"/></svg>',
  comment: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8A8.5 8.5 0 0 1 12 20a8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3 8.5 8.5 0 0 1 21 11.5z"/></svg>',
  qr: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM19 19h2v2h-2z"/></svg>',
};

const S = { view: 'chat', chatType: null, chatId: null, search: '', listTab: 'all', unread: {}, pollTimer: null, cursor: 0, pollTick: 0 };

/* ============ 首屏加载层 ============ */
const SPLASH_MIN = 1600;                 // 加载界面至少停留 1.6s，让圆环完整转几圈
const SPLASH_AT = Date.now();
let splashDone = false;
function splashOut(force) {
  const el = document.getElementById('splash');
  if (!el || splashDone) return;
  splashDone = true;
  const wait = force ? 0 : Math.max(0, SPLASH_MIN - (Date.now() - SPLASH_AT));
  const go = () => {
    el.classList.add('out');
    setTimeout(() => { try { el.remove(); } catch (e) {} }, 520);
  };
  if (wait) setTimeout(go, wait); else go();
}
setTimeout(() => { if (!API.token) splashOut(); }, 3200);   // 未登录时别一直转

/* ============ 网站背景颜色 ============ */
const BG_PRESETS = [
  { n: '默认深黑', c: '' },
  { n: '藏青', c: '#0f1a2b' },
  { n: '墨绿', c: '#0e1a16' },
  { n: '紫罗兰', c: '#171226' },
  { n: '酒红', c: '#1d1013' },
  { n: '石墨', c: '#141414' },
  { n: '深棕', c: '#1a1512' },
  { n: '海蓝', c: '#0c1720' },
];
function hex2rgb(h) {
  let v = String(h || '').replace('#', '');
  if (v.length === 3) v = v.split('').map(x => x + x).join('');
  if (!/^[0-9a-f]{6}$/i.test(v)) return null;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
function mixHex(base, to, t) {
  const a = hex2rgb(base), b = hex2rgb(to);
  if (!a || !b) return base;
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
function applySiteBg(color) {
  const root = document.documentElement;
  const vars = ['--bg', '--bg2', '--panel', '--panel2', '--panel3'];
  if (!color) { vars.forEach(v => root.style.removeProperty(v)); return; }
  const base = /^#[0-9a-f]{3,6}$/i.test(color) ? color : '#0f1012';
  root.style.setProperty('--bg', base);
  root.style.setProperty('--bg2', mixHex(base, '#ffffff', .05));
  root.style.setProperty('--panel', mixHex(base, '#ffffff', .09));
  root.style.setProperty('--panel2', mixHex(base, '#ffffff', .14));
  root.style.setProperty('--panel3', mixHex(base, '#ffffff', .20));
}
function bgName() {
  const c = localStorage.getItem('ovo_bg') || '';
  const hit = BG_PRESETS.find(p => p.c === c);
  return hit ? hit.n : (c ? c.toUpperCase() : '默认');
}
function setSiteBg(c) {
  if (c) localStorage.setItem('ovo_bg', c); else localStorage.removeItem('ovo_bg');
  applySiteBg(c || '');
  closeModal();
  toast(c ? '背景颜色已更新' : '已恢复默认背景');
  renderSettingsView();
}
/* ============ 全屏 / 沉浸模式（安卓、iOS 都能用） ============ */
function fsSupported() {
  const d = document.documentElement;
  return !!(d.requestFullscreen || d.webkitRequestFullscreen || d.mozRequestFullScreen || d.msRequestFullscreen);
}
function fsNative() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
}
function fsLabel() {
  if (fsNative()) return '已全屏';
  if (document.documentElement.classList.contains('fs-mode')) return '沉浸模式';
  return '点击进入';
}
function refreshFsLabel() {
  const el = document.getElementById('fsVal');
  if (el) el.textContent = fsLabel();
}
function applyFsImmersive(on) {
  document.documentElement.classList.toggle('fs-mode', !!on);
  try { on ? localStorage.setItem('ovo_fs_im', '1') : localStorage.removeItem('ovo_fs_im'); } catch (e) {}
  ensureFsExit();
}
async function toggleFullscreen() {
  const d = document.documentElement;
  if (fsNative()) {
    try { (document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen).call(document); } catch (e) {}
    toast('已退出全屏'); refreshFsLabel();
    return;
  }
  if (d.classList.contains('fs-mode')) { applyFsImmersive(false); toast('已退出沉浸模式'); refreshFsLabel(); return; }
  let ok = false;
  try {
    if (d.requestFullscreen) {
      ok = await d.requestFullscreen({ navigationUI: 'hide' }).then(() => true).catch(() => false);
    } else if (d.webkitRequestFullscreen) { d.webkitRequestFullscreen(); ok = true; }
    else if (d.mozRequestFullScreen) { d.mozRequestFullScreen(); ok = true; }
    else if (d.msRequestFullscreen) { d.msRequestFullscreen(); ok = true; }
  } catch (e) { ok = false; }
  if (!ok) {
    applyFsImmersive(true);
    // iOS Safari：往下滑一点能让地址栏自动收起，尽量多占屏幕
    try { setTimeout(() => window.scrollTo(0, 1), 60); } catch (e) {}
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (ios) { iosFullscreenHelp(); }
    else toast('已进入沉浸模式（当前浏览器不支持原生全屏）');
  } else {
    toast('已进入全屏，按 Esc 或点右上角「退出全屏」');
    setTimeout(ensureFsExit, 60);
  }
  refreshFsLabel();
}
function ensureFsExit() {
  let b = document.getElementById('fsExit');
  if (!b) {
    b = document.createElement('button');
    b.id = 'fsExit'; b.type = 'button'; b.className = 'fs-exit'; b.textContent = '退出全屏';
    b.onclick = () => toggleFullscreen();
    document.body.appendChild(b);
  }
  const on = fsNative() || document.documentElement.classList.contains('fs-native') || document.documentElement.classList.contains('fs-mode');
  // 聊天页头部已有全屏按钮，不再重复浮一个；列表/其他页用浮动按钮退出
  b.style.display = (on && !document.body.classList.contains('in-chat')) ? 'flex' : 'none';
}
function syncFsClass() {
  const on = fsNative();
  document.documentElement.classList.toggle('fs-native', on);
  if (on) document.documentElement.classList.remove('fs-mode');
  ensureFsExit();
}
document.addEventListener('fullscreenchange', () => { syncFsClass(); refreshFsLabel(); });
document.addEventListener('webkitfullscreenchange', () => { syncFsClass(); refreshFsLabel(); });

/* iPhone 上 Safari 不允许网页隐藏地址栏：引导用户添加到主屏幕，从桌面图标打开就是真全屏 */
function iosFullscreenHelp() {
  modal('开启 iPhone 真全屏',
    `<div class="fs-help">
      <p class="muted small" style="line-height:1.8">iPhone 的 Safari 不允许网页自己隐藏地址栏和状态栏，所以先进入了「沉浸模式」。想要真正全屏，用 20 秒添加一次即可：</p>
      <ol class="fs-steps">
        <li>点 Safari 底部（或顶部）的 <b>分享</b> 图标 <span class="kbd">⬆︎</span></li>
        <li>在列表里选 <b>「添加到主屏幕」</b></li>
        <li>回到桌面，点 <b>OVO</b> 图标打开</li>
      </ol>
      <p class="muted small">从桌面图标打开后没有地址栏、没有浏览器状态框，和 App 一样；安卓手机用 Chrome 则可以直接全屏。</p>
    </div>`,
    `<button class="btn" onclick="closeModal()">知道了</button><button class="btn btn-primary" onclick="copySiteUrl(this)">复制网址</button>`);
}
function copySiteUrl(btn) {
  const url = location.origin + '/';
  const done = () => { if (btn) { btn.textContent = '已复制'; } toast('网址已复制，粘贴到 Safari 打开后添加到主屏幕'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(() => { prompt('复制这个网址', url); });
  else prompt('复制这个网址', url);
}

function modalBgColor() {
  const cur = localStorage.getItem('ovo_bg') || '';
  const chips = BG_PRESETS.map(p => `<button class="bg-chip ${p.c === cur ? 'on' : ''}" onclick="setSiteBg('${p.c}')">
      <i style="background:${p.c || '#0f1012'}"></i><span>${p.n}</span></button>`).join('');
  modal('网站背景颜色',
    `<p class="muted small" style="margin-bottom:12px">选一个底色，界面面板会自动跟着配色；只影响你这台设备。</p>
     <div class="bg-grid">${chips}</div>
     <div class="row mt16" style="gap:10px;align-items:center">
       <input type="color" id="bgPick" value="${cur || '#0f1012'}" style="width:52px;height:38px;border:none;background:none;padding:0">
       <button class="btn" style="flex:1" onclick="setSiteBg(document.getElementById('bgPick').value)">使用这个颜色</button>
     </div>`,
    `<button class="btn" onclick="closeModal()">关闭</button>`);
}

/* ============ 轻量内存缓存：进会话不再重复请求 ============ */
const MEM = { friends: null, friendsAt: 0, groups: null, groupsAt: 0, ginfo: {}, ginfoAt: {}, TTL: 30000 };
async function cachedFriends(force) {
  if (!force && MEM.friends && Date.now() - MEM.friendsAt < MEM.TTL) return MEM.friends;
  const r = await API.friends();
  if (r.code === 200) { MEM.friends = r.data.list || []; MEM.friendsAt = Date.now(); }
  return MEM.friends || (r.data ? (r.data.list || []) : []);
}
async function cachedGroups(force) {
  if (!force && MEM.groups && Date.now() - MEM.groupsAt < MEM.TTL) return MEM.groups;
  const r = await API.groups();
  if (r.code === 200) { MEM.groups = r.data.list || []; MEM.groupsAt = Date.now(); }
  return MEM.groups || (r.data ? (r.data.list || []) : []);
}
async function cachedGroupInfo(id) {
  const key = String(id);
  const hit = MEM.ginfo[key];
  if (hit && Date.now() - (MEM.ginfoAt[key] || 0) < MEM.TTL) return hit;
  const r = await API.groupInfo(id);
  if (r.code === 200) { MEM.ginfo[key] = r.data; MEM.ginfoAt[key] = Date.now(); return r.data; }
  return hit || r.data || {};
}
function invalidateChatCache() { MEM.friendsAt = 0; MEM.groupsAt = 0; MEM.ginfo = {}; MEM.ginfoAt = {}; }

/* ============ 聊天滚动：进入会话直接停在最新一条 ============ */
S.stickBottom = true;
function nearBottom(el, tol = 120) { return el.scrollHeight - el.scrollTop - el.clientHeight <= tol; }
function pinBottom(el, force) {
  if (!el) return;
  if (!force && !S.stickBottom) return;
  el.scrollTop = el.scrollHeight;
}
/* 图片、字体等异步撑高后，只要用户原本就在底部，就继续贴底 */
function watchChatScroll(el) {
  if (!el || el.__watch) return;
  el.__watch = true;
  el.addEventListener('scroll', () => { S.stickBottom = nearBottom(el); }, { passive: true });
  el.addEventListener('load', e => { if (e.target && e.target.tagName === 'IMG' && S.stickBottom) pinBottom(el, true); }, true);
  el.addEventListener('error', e => { if (e.target && e.target.tagName === 'IMG' && S.stickBottom) pinBottom(el, true); }, true);
  window.addEventListener('resize', () => { if (S.stickBottom && document.getElementById('msgBody') === el) pinBottom(el, true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => pinBottom(el, true));
}
/* 打开会话 / 刷新 / 切回来：连打几拍贴底，避免图片加载后又被顶上去 */
function settleToLatest(el) {
  if (!el) return;
  S.stickBottom = true;
  watchChatScroll(el);
  pinBottom(el, true);
  [0, 30, 80, 160, 320, 600, 1000].forEach(ms => setTimeout(() => {
    if (document.getElementById('msgBody') === el) pinBottom(el, true);
  }, ms));
  if (window.requestAnimationFrame) {
    requestAnimationFrame(() => pinBottom(el, true));
    requestAnimationFrame(() => requestAnimationFrame(() => pinBottom(el, true)));
  }
}

function toast(msg, ms = 2200) {
  $$('.toast').forEach(t => t.remove());
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  document.body.appendChild(el); setTimeout(() => el.remove(), ms);
}
/* ============ 官方服务器连不上：卡片提示 + 2 分钟等待倒计时 ============ */
let BUSY_TIMER = null, BUSY_LEFT = 0, BUSY_RETRY = null;
function renderBusyCard() {
  const el = document.getElementById('busyCard'); if (!el) return;
  if (BUSY_RETRY) {
    el.innerHTML = `<button class="bc-x" onclick="busyCardClose()" aria-label="关闭">×</button>
      <div class="bc-ic bc-spin">⏳</div>
      <div class="bc-main"><b>正在重新连接</b>
        <p>${esc(BUSY_RETRY.msg || '服务器暂时连不上，正在自动重试…')}</p>
      </div>`;
    el.classList.add('on');
    return;
  }
  const mm = Math.floor(BUSY_LEFT / 60), ss = String(BUSY_LEFT % 60).padStart(2, '0');
  el.innerHTML = `<button class="bc-x" onclick="busyCardClose()" aria-label="关闭">×</button>
    <div class="bc-ic">⚠</div>
    <div class="bc-main"><b>服务器繁忙</b>
      <p>${BUSY_LEFT > 0 ? `官方服务器暂时连不上，请等待 <span class="bc-t">${mm}:${ss}</span> 后再试` : '等待时间到了，点「重试」再连一次'}</p>
      ${failReasonText() ? `<p class="bc-reason">${esc(failReasonText())}</p>` : ''}
    </div>
    <div class="bc-acts">
      <button class="bc-btn" onclick="busyRetry()">重试</button>
      <button class="bc-btn" onclick="openSrvDiag()">检测原因</button>
      ${onBackupServer() ? '<button class="bc-btn" onclick="toggleAuthServer()">切回官方</button>' : '<button class="bc-btn" onclick="toggleAuthServer()">用备用服务器</button>'}
    </div>`;
  el.classList.add('on');
  // 一直连不上：自动问一次「要不要切备用服务器」，用户自己决定
  if (BUSY_LEFT > 0 && !onBackupServer()) {
    let asked = ''; try { asked = sessionStorage.getItem('ovo_bk_offered') || ''; } catch (e) {}
    if (asked === 'off') return;
    if (!asked) { try { sessionStorage.setItem('ovo_bk_offered', '1'); } catch (e) {} setTimeout(() => { try { openBackupSwitch(); } catch (e) {} }, 600); }
  }
}
let BUSY_EVER_SHOWN = false;   // 15 次连接异常提示：一次页面加载只出现一次，刷新后才会再显示
function busyCardShow(msg, info) {
  if (!document.body) return;
  // 已经在整页显示服务器原文，就别再叠一张小卡片
  const sn = document.getElementById('srvNotice');
  if (sn && sn.classList.contains('on')) return;
  let el = document.getElementById('busyCard');
  if (!el) { el = document.createElement('div'); el.id = 'busyCard'; el.className = 'busy-card'; document.body.appendChild(el); }
  // 已经提示过一次：除非用户刷新页面，否则后续连接异常静默处理，不再弹窗
  if (!el.classList.contains('on') && BUSY_EVER_SHOWN) return;
  BUSY_EVER_SHOWN = true;
  // 自动重试阶段：只显示进度，不启动 2 分钟倒计时
  if (info && info.retry) {
    BUSY_RETRY = { msg: msg || `服务器连接失败，正在第 ${info.retry}/${info.total} 次重试…` };
    if (BUSY_TIMER) { clearInterval(BUSY_TIMER); BUSY_TIMER = null; }
    BUSY_LEFT = 0;
    renderBusyCard();
    return;
  }
  BUSY_RETRY = null;
  if (!BUSY_LEFT) BUSY_LEFT = 120;
  renderBusyCard();
  if (BUSY_TIMER) return;
  BUSY_TIMER = setInterval(() => {
    BUSY_LEFT = Math.max(0, BUSY_LEFT - 1);
    renderBusyCard();
    if (BUSY_LEFT <= 0) {
      clearInterval(BUSY_TIMER); BUSY_TIMER = null;
      // 两分钟到了自动悄悄重连一次：成功就收卡片，失败会重新开始倒计时
      API.ping().then(r => { if (r.code === 200) { busyCardHide(); toast('服务器已恢复连接'); } }).catch(() => {});
    }
  }, 1000);
}
function busyCardClose() {
  BUSY_EVER_SHOWN = true;
  busyCardHide();
  try { sessionStorage.setItem('ovo_bk_offered', 'off'); } catch (e) {}
}
function busyCardHide() {
  const el = document.getElementById('busyCard'); if (el) el.classList.remove('on');
  if (BUSY_TIMER) { clearInterval(BUSY_TIMER); BUSY_TIMER = null; }
  BUSY_LEFT = 0; BUSY_RETRY = null;
}
async function busyRetry() {
  toast('正在重连…');
  const r = await API.ping();
  if (r.code === 200) { busyCardHide(); toast('已恢复连接'); }
  else { BUSY_LEFT = 120; renderBusyCard(); toast('还是连不上，请再等一会儿'); }
}
/* ============ 服务器返回了文字（维护/封禁）：独立整页显示原因 ============ */
let SRV_TEXT = '', SRV_POLL = null;
function srvNoticeShow(text) {
  const t = String(text || '').trim(); if (!t) return;
  SRV_TEXT = t;
  let el = document.getElementById('srvNotice');
  if (!el) {
    el = document.createElement('div');
    el.id = 'srvNotice';
    el.className = 'srv-screen';
    el.innerHTML = `<div class="srv-card">
        <div class="srv-ic">🛠</div>
        <h2>服务器提示</h2>
        <p class="srv-sub">这是官方服务器返回的原文，不是你的网络问题</p>
        <div class="srv-text" id="srvText"></div>
        <div class="srv-btns">
          <button class="btn" onclick="srvNoticeHide()">稍后再说</button>
        </div>
        <p class="srv-foot">服务器恢复后本页会自动消失</p>
      </div>`;
    document.body.appendChild(el);
  }
  const tx = document.getElementById('srvText'); if (tx) tx.textContent = t;
  el.classList.add('on');
  document.documentElement.classList.add('srv-lock');
  busyCardHide();
  // 没有“重新连接”按钮了：后台每 15 秒问一次 gate，解封就自动收起
  if (!SRV_POLL) SRV_POLL = setInterval(async () => {
    if (!document.getElementById('srvNotice') || !document.getElementById('srvNotice').classList.contains('on')) return;
    checkGate(true);
  }, 15000);
}
function srvNoticeHide() {
  const el = document.getElementById('srvNotice'); if (el) el.classList.remove('on');
  document.documentElement.classList.remove('srv-lock');
  if (SRV_POLL) { clearInterval(SRV_POLL); SRV_POLL = null; }
}
window.__ovoSrvNotice = srvNoticeShow;

/* 每次进入网站都检测一次服务器状态（进站 / 回到前台 / 重新联网） */
let GATE_BUSY = false, GATE_AT = 0;
async function checkGate(force) {
  if (GATE_BUSY) return;
  if (!force && Date.now() - GATE_AT < 10000) return;
  GATE_BUSY = true;
  try {
    const r = await API.gate();
    GATE_AT = Date.now();
    if (!r || r.code !== 200) return;
    const d = r.data || {};
    if ((d.locked === 1 || d.locked === true) && d.text) srvNoticeShow(String(d.text));
    else if (!d.locked && document.getElementById('srvNotice') && document.getElementById('srvNotice').classList.contains('on')) srvNoticeHide();
  } catch (e) {} finally { GATE_BUSY = false; }
}
window.addEventListener('pageshow', () => checkGate(true));
window.addEventListener('online', () => checkGate(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkGate(true); });

/* ============ 账号被限制（安全等级过低）：提示页 → 跳官方解封页 ============ */
const UB_RE = /安全等级(过低|不足|不够)|限制发帖|限制发消息|前往安全中心解封|账号解封|\/unban/i;
const UB_OFFICIAL = 'https://a9dff57310a1c009a.app.workbuddy.host/unban?sharecode=2AADU6GCOD';
function showUnbanScreen(reason) {
  let el = document.getElementById('unbanScreen');
  if (!el) {
    el = document.createElement('div');
    el.id = 'unbanScreen';
    el.className = 'unban-screen';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="ub-card">
      <div class="ub-ic">🛡</div>
      <h2>账号安全等级过低</h2>
      <p class="ub-sub">你的账号因安全等级过低，已被限制发帖与发消息。<br>完成官方安全验证后限制会立即解除。</p>
      ${reason ? `<div class="ub-reason" id="ubReason"></div>` : ''}
      <a class="btn btn-primary btn-block ub-go" href="${UB_OFFICIAL}" rel="noopener">前往安全中心解封</a>
      <div class="ub-foot">
        <button class="ub-link" onclick="hideUnbanScreen()">稍后再说</button>
      </div>
    </div>`;
  if (reason) { const r = document.getElementById('ubReason'); if (r) r.textContent = reason; }
  el.classList.add('on');
  document.documentElement.classList.add('srv-lock');
}
function hideUnbanScreen() {
  const el = document.getElementById('unbanScreen'); if (el) el.classList.remove('on');
  document.documentElement.classList.remove('srv-lock');
}
/* 进限制页之前先核实：profile 有封禁/限制标记，或最近 30 分钟真的被限制过 */
function markRestricted(reason) {
  try {
    localStorage.setItem('ovo_restricted_at', String(Date.now()));
    if (reason) localStorage.setItem('ovo_restricted_reason', String(reason).slice(0, 300));
  } catch (e) {}
}
async function checkRestriction() {
  try {
    const r = await API.profile();
    const u = (r.data && (r.data.user || r.data)) || {};
    if (u.banned === 1 || u.banned === true) return { restricted: true, reason: '账号已被封禁，请联系站长' };
    for (const k of ['limited', 'muted', 'restricted', 'is_limited', 'security_low']) {
      if (u[k] === 1 || u[k] === true) return { restricted: true, reason: '账号功能受限' };
    }
  } catch (e) {}
  const at = Number(localStorage.getItem('ovo_restricted_at') || 0);
  if (at && Date.now() - at < 30 * 60 * 1000) return { restricted: true, reason: localStorage.getItem('ovo_restricted_reason') || '' };
  return { restricted: false };
}
async function openUnbanFlow(reason) {
  const st = await checkRestriction();
  if (!st.restricted) { showSafeScreen(); return; }
  showUnbanScreen(reason || st.reason || '');
}
function showSafeScreen() {
  let el = document.getElementById('safeScreen');
  if (!el) { el = document.createElement('div'); el.id = 'safeScreen'; el.className = 'unban-screen'; document.body.appendChild(el); }
  el.innerHTML = `<div class="ub-card">
      <div class="ub-ic safe">🛡</div>
      <h2>你的账号安全</h2>
      <p class="ub-sub">当前账号没有被限制发帖或发消息。<br>账号状态正常，可以放心使用。</p>
      <button class="btn btn-primary btn-block ub-go" onclick="hideSafeScreen()">知道了</button>
      <div class="ub-foot"><button class="ub-link" onclick="hideSafeScreen();go('security')">打开安全中心</button></div>
    </div>`;
  el.classList.add('on');
  document.documentElement.classList.add('srv-lock');
}
function hideSafeScreen() {
  const el = document.getElementById('safeScreen'); if (el) el.classList.remove('on');
  document.documentElement.classList.remove('srv-lock');
}
window.__ovoRestricted = (msg) => {
  markRestricted(msg);
  try { if (sessionStorage.getItem('ovo_unban_shown') === '1') return; sessionStorage.setItem('ovo_unban_shown', '1'); } catch (e) {}
  openUnbanFlow(msg);
};
// 历史消息 / 公告里出现限制说明，也自动弹一次
function scanRestricted(text) {
  const t = String(text || '');
  if (!UB_RE.test(t)) return;
  if (!t.includes('unban') && !/安全等级(过低|不足|不够)|限制发帖|限制发消息/.test(t)) return;
  markRestricted(t);
  try { if (sessionStorage.getItem('ovo_unban_shown') === '1') return; sessionStorage.setItem('ovo_unban_shown', '1'); } catch (e) {}
  openUnbanFlow(t.slice(0, 300));
}


/* ============ 进站检测设备：建议安装应用版 ============ */
function devicePlatform() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)) return 'ios';
  return 'desktop';
}
function verNum(v) { return String(v || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0); }
function verCmp(a, b) {
  const A = verNum(a), B = verNum(b);
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const x = A[i] || 0, y = B[i] || 0; if (x !== y) return x > y ? 1 : -1; }
  return 0;
}
async function checkAppCard(force) {
  const p = devicePlatform();
  let info = null;
  if (p !== 'desktop') {
    try {
      const r = await fetch(API.href('/api/ghrel?p=' + p), { cache: 'no-store' });
      const j = await r.json();
      if (j && j.ok) info = j;
    } catch (e) {}
  }
  // 后端接口拿不到版本时，直接用直链里写死的版本号，避免一直显示“版本读取中”
  if (!info || !info.version) info = Object.assign({}, info || {}, { version: (DL_VER[p] || WIN_VER || '') });
  const lastVer = localStorage.getItem('ovo_appver_' + p) || '';
  const isNew = !!(info && lastVer && verCmp(info.version, lastVer) > 0);
  // 每次进入网站都弹一次（不再按会话节流）
  showAppCard(p, info, isNew);
  if (info && info.version) localStorage.setItem('ovo_appver_' + p, info.version);
}
function showAppCard(p, info, isNew) {
  let el = document.getElementById('appCard');
  if (!el) { el = document.createElement('div'); el.id = 'appCard'; el.className = 'app-card'; document.body.appendChild(el); }
  const ver = info ? (info.version || info.tag || '') : '';
  const verLine = ver ? `最新版本 v${esc(ver)}` : '版本读取中…';
  let body;
  if (p === 'desktop') {
    body = `<div class="ac-ic"><img src="/ovo-icon.png" alt="OVO"></div>
      <div class="ac-main">
        <b>下载 OVO 电脑版</b>
        <p>提供便携版与安装版，选择适合你的方式。</p>
      </div>
      <button class="ac-x" onclick="hideAppCard()" aria-label="关闭">×</button>
      <div class="ac-btns">
        <button class="btn btn-primary" onclick="hideAppCard();showWinDownload()">下载电脑版</button>
        <button class="btn" onclick="hideAppCard()">继续用网页版</button>
      </div>`;
  } else {
    const isIos = p === 'ios';
    body = `<div class="ac-ic"><img src="/ovo-icon.png" alt="OVO"></div>
      <div class="ac-main">
        <b>建议使用${isIos ? ' iOS ' : '安卓'}应用版</b>
        <p>${isIos ? '消息推送更及时，功能与网页版同步。' : '消息更及时，聊天、视频、论坛都在一个 App 里。'}</p>
        <div class="ac-ver">${verLine}${isNew ? '<span class="ac-new">发现新版本</span>' : ''}</div>
        ${isIos ? '<div class="ac-tip">IPA 需用 AltStore / 自签工具安装</div>' : ''}
      </div>
      <button class="ac-x" onclick="hideAppCard()" aria-label="关闭">×</button>
      <div class="ac-btns">
        <a class="btn btn-primary" href="${isIos ? DL_LINKS.ios : DL_LINKS.android}" rel="noopener" download>${isIos ? '下载 IPA' : '下载安装包'}</a>
        <button class="btn" onclick="hideAppCard()">继续用网页版</button>
      </div>`;
  }
  el.innerHTML = body;
  el.classList.add('on');
}
function hideAppCard() {
  const el = document.getElementById('appCard'); if (el) el.classList.remove('on');
  if (WEB_NOTICE) setTimeout(() => { try { renderWebNoticeCard(); } catch (e) {} }, 500);
}
// 打开本站其他官网页面（新标签页，不打断聊天室会话）
function openSite(path) { window.open(location.origin + path, '_blank', 'noopener'); }


/* ============ 网站维护模式（UID 1008 专属开关） ============ */
let MAINT = null;
/* 备用服务器（单文件 PHP）维护接口：填上后优先用它，官方/Vercel 连不上也不影响维护判断 */
const MNT_BACKUP = '';   // 例：'https://bak.example.com/ovo-backup.php?p=maintenance'
function mntSources() {
  const list = [];
  let custom = '';
  try { custom = (localStorage.getItem('ovo_maint_api') || MNT_BACKUP || '').trim(); } catch (e) { custom = MNT_BACKUP || ''; }
  const add = (u) => { u = String(u || '').trim(); if (u && list.indexOf(u) < 0) list.push(u); };
  let viaBase = false;
  try { if (API.getBase()) { add(API.href('/api/maintenance?t=' + Date.now())); viaBase = true; } } catch (e) {}
  if (custom) add(custom + (custom.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now());
  add('/api/maintenance?t=' + Date.now());
  // 接口层整个挂掉（站点 504）时，直接读仓库里的 maintenance.json，维护开关照样生效
  add('https://raw.githubusercontent.com/xuxiaofeng2026-debug/OvO/main/maintenance.json?t=' + Date.now());
  if (!viaBase) {
    add('./index.php?p=maintenance&t=' + Date.now());
    add('./0.php?p=maintenance&t=' + Date.now());
    add('./ovo-backup.php?p=maintenance&t=' + Date.now());
  }
  return list;
}
/* 自动结束：维护文件里若带 until（ISO 时间），到点后一律按“已结束”处理，
   不需要有人守着去点“结束维护”。服务端 GET 也做同样判断，这里再兜一层，
   避免读到缓存或旧版接口时又把站点锁住。 */
function mntNormalize(m) {
  if (!m || typeof m !== 'object') return m;
  const u = m.until ? Date.parse(m.until) : 0;
  if (m.on && u && Date.now() >= u) return Object.assign({}, m, { on: false, expired: true });
  return m;
}
async function fetchMaintenance(force) {
  // 免费主机经不起每 5 秒打一次：成功结果缓存 15 秒，期间直接用上一次的结论。
  // 失败不缓存，恢复后立即生效。
  if (!force && MNT_AT && Date.now() - MNT_AT < 15000) return MNT_VAL;
  for (const u of mntSources()) {
    try {
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) {} }, 5000) : 0;
      const r = await fetch(u, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (tid) clearTimeout(tid);
      if (!r.ok) continue;
      const j = await r.json();
      const raw = (j && j.maintenance) ? j.maintenance : j;
      if (raw && typeof raw === 'object' && ('on' in raw)) {
        const m = mntNormalize(raw);
        MAINT = m; MNT_AT = Date.now(); MNT_VAL = m; return m;
      }
    } catch (e) {}
  }
  return null;
}
let MNT_AT = 0, MNT_VAL = null;
/* 维护历史：专属功能三用来回看“当时那一次”维护的界面到底长什么样 */
async function fetchMaintLog() {
  const srcs = [];
  try { if (API.getBase()) srcs.push(API.href('/api/maintenance_log?t=' + Date.now())); } catch (e) {}
  srcs.push('/api/maintenance_log?t=' + Date.now());
  srcs.push('https://raw.githubusercontent.com/xuxiaofeng2026-debug/OvO/main/maintenance-log.json?t=' + Date.now());
  if (!onBackupServer()) srcs.push('./index.php?p=maintenance_log&t=' + Date.now());
  for (const u of srcs) {
    try {
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) {} }, 6000) : 0;
      const r = await fetch(u, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (tid) clearTimeout(tid);
      if (!r.ok) continue;
      const j = await r.json();
      const list = Array.isArray(j) ? j : (j && Array.isArray(j.list) ? j.list : null);
      if (list) return list;
    } catch (e) {}
  }
  return [];
}
function mntFmt(t) {
  const d = t ? new Date(t) : null;
  if (!d || isNaN(d.getTime())) return '';
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* ============ 备用服务器（官方连不上时由用户选择是否使用） ============ */
function escapeless(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function onBackupServer() { try { return !!API.getBase(); } catch (e) { return false; } }
function backupAddr() { try { return (API.getBase() || localStorage.getItem('ovo_api_base') || '').trim(); } catch (e) { return ''; } }
/* 备用地址规范化：必须有开头（http/https）和结尾（.php，默认 index.php）
 *   lumina2.gt.tc            → https://lumina2.gt.tc/index.php
 *   lumina2.gt.tc/           → https://lumina2.gt.tc/index.php
 *   lumina2.gt.tc/sub        → https://lumina2.gt.tc/sub/index.php
 *   https://x/0.php          → 原样保留（用户明确指定文件名）
 *   带 ?a=1 #x               → 丢掉查询串和锚点
 */
function normalizeBkAddr(u) {
  let t = String(u == null ? '' : u).trim().replace(/\s+/g, '');
  if (!t) return '';
  t = t.replace(/[?#].*$/, '');
  const m = /^(?:(https?):\/\/)?([^/]+)([^?#]*)/i.exec(t);
  if (!m) return '';
  const scheme = (m[1] && m[1].toLowerCase() === 'http') ? 'http://' : 'https://';
  const host = m[2].replace(/\/+$/, '');
  let path = (m[3] || '').replace(/\/+$/, '');
  // 已经带了 /api/… 的，截到接口段之前，避免把接口名当成文件名
  const ai = path.toLowerCase().indexOf('/api/');
  if (ai >= 0) path = path.slice(0, ai);
  path = path.replace(/\/api$/i, '');
  // 去掉相邻重复的同名文件：/index.php/index.php → /index.php
  path = path.replace(/\/(index|0)\.php(?=\/(index|0)\.php)/gi, '');
  if (!path) path = '/index.php';
  // 末尾若已是 .php（index.php / 0.php）就保留，否则补 index.php
  else if (!/\.php$/i.test(path)) path = path + '/index.php';
  return scheme + host + path;
}
/* 实时提示：开头/后缀是否已自动补齐，以及实际会请求哪个地址 */
function bkPreview(v, fixId) {
  const box = document.getElementById(fixId || 'bkFix');
  const raw = String(v == null ? '' : v).trim();
  const fixed = normalizeBkAddr(raw);
  if (!box) return fixed;
  if (!raw) { box.innerHTML = '<span class="bk-tip">填一个地址，这里会显示补齐后的结果</span>'; return fixed; }
  const hadScheme = /^https?:\/\//i.test(raw);
  const hadSuffix = /\.php([?#]|$)/i.test(raw);
  const st = (function () { try { return API.getStyle ? API.getStyle() : 'path'; } catch (e) { return 'path'; } })();
  const probe = st === 'query' ? (fixed + '?p=health') : (fixed + '/api/health');
  box.innerHTML =
    '<span class="bk-tip">开头 ' + (hadScheme ? '<b class="bk-ok">✔</b>' : '已补 <b class="bk-ok">https://</b>') + '</span> · ' +
    '<span class="bk-tip">后缀 ' + (hadSuffix ? '<b class="bk-ok">✔</b>' : '已补 <b class="bk-ok">/index.php</b>') + '</span><br>' +
    '<span class="bk-tip">实际地址：</span><code class="bk-code">' + escapeless(fixed) + '</code><br>' +
    '<span class="bk-tip">测试会请求：</span><code class="bk-code">' + escapeless(probe) + '</code>' +
    (st === 'query' ? '<br><span class="bk-tip">（这台主机不支持路径式接口，已自动改用 <code class="bk-code">?p=</code> 形式）</span>' : '');
  return fixed;
}
/* 失焦时把输入框直接改成补齐后的样子 */
function bkFixInput(id) {
  const el = document.getElementById(id || 'bkUrl');
  if (!el) return;
  const fixed = normalizeBkAddr(el.value);
  if (fixed) el.value = fixed;
  bkPreview(el.value);
}
function saveBkAddr(u) { try { localStorage.setItem('ovo_bk_url', normalizeBkAddr(u)); } catch (e) {} }
/* 当前要用的备用地址：用户自己填过的优先，没填过就用内置那个 */
function backupSaved() {
  let u = '';
  try { u = localStorage.getItem('ovo_bk_url') || ''; } catch (e) {}
  return normalizeBkAddr(u) || BACKUP_BUILTIN;
}
function useBackupServer(u) {
  u = normalizeBkAddr(u);
  if (!/^https?:\/\//i.test(u)) { toast('请填写完整地址，例如 https://bak.example.com/index.php'); return; }
  saveBkAddr(u);
  API.setBase(u);
  toast('已切换到备用服务器，正在重新连接…');
  setTimeout(() => location.reload(), 600);
}
/* 逐步测试一个备用地址：不改变当前正在使用的服务器，只做探测
 * 探测三件事：① 能否读到 /api/health（path 风格） ② 读不到时试 ?p=health（query 风格）
 *            ③ 能不能 POST（真正的业务请求要写入，只读通不代表能用） */
function bkProbe(url, ms) {
  return new Promise((resolve) => {
    let ctl = null;
    try { ctl = new AbortController(); } catch (e) {}
    const tid = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) {} }, ms || 8000) : 0;
    const t0 = Date.now();
    fetch(url, { method: 'GET', cache: 'no-store', credentials: 'include', headers: { 'Accept': 'application/json' }, signal: ctl ? ctl.signal : undefined })
      .then(async res => {
        const raw = (await res.text()).slice(0, 4000);
        if (tid) clearTimeout(tid);
        let j = null; try { j = JSON.parse(raw); } catch (e) {}
        resolve({ ok: true, status: res.status, json: j, raw, ms: Date.now() - t0, url });
      })
      .catch(e => { if (tid) clearTimeout(tid); resolve({ ok: false, err: e, ms: Date.now() - t0, url }); });
  });
}
function bkIsInterstitial(raw) {
  const t = String(raw || '');
  return /security check|checking your browser|just a moment|__cf_chl|i=1|__test|Enable JavaScript and cookies/i.test(t);
}
async function bkPostProbe(url, ms) {
  let ctl = null;
  try { ctl = new AbortController(); } catch (e) {}
  const tid = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) {} }, ms || 8000) : 0;
  const t0 = Date.now();
  try {
    const res = await fetch(url, { method: 'POST', cache: 'no-store', credentials: 'include', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: '{}', signal: ctl ? ctl.signal : undefined });
    const raw = (await res.text()).slice(0, 3000);
    clearTimeout(tid);
    let j = null; try { j = JSON.parse(raw); } catch (e) {}
    return { ok: true, status: res.status, json: j, raw, ms: Date.now() - t0, url };
  } catch (e) { clearTimeout(tid); return { ok: false, err: e, ms: Date.now() - t0, url }; }
}
async function testBackup(addr, outId, btn) {
  const u = normalizeBkAddr(addr);
  const box = document.getElementById(outId || 'bkOut');
  const say = html => { if (box) box.innerHTML = html; };
  if (!u) { say('<span class="bk-bad">先填一个地址</span>'); return; }
  if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = '测试中…'; btn.style.pointerEvents = 'none'; }
  const t0 = Date.now();
  say('<span class="bk-wait">正在测试 ' + escapeless(u) + ' …</span>');
  try {
    // ① 两种接口风格轮流读 health
    const hp = await bkProbe(u + '/api/health');
    let style = 'path', health = hp;
    let hq = null;
    if (!(hp.ok && hp.json && (hp.json.ok || hp.json.server || hp.json.users !== undefined))) {
      hq = await bkProbe(u + '?p=health');
      if (hq.ok && hq.json && (hq.json.ok || hq.json.server || hq.json.users !== undefined)) { style = 'query'; health = hq; }
    }
    const good = health.ok && health.json && (health.json.ok || health.json.server !== undefined || health.json.users !== undefined);

    if (!good) {
      // 读都不通：把最直观的原因说清楚
      const r = health;
      if (!r.ok) {
        const e = r.err;
        let why = (e && e.name === 'AbortError') ? '超时（8 秒没有任何响应，主机可能挂着或很慢）' : ((e && e.message) || '未知错误');
        let extra = '';
        if (e && e.name === 'TypeError') {
          let reached = false;
          try { await fetch(u + '/api/health', { method: 'GET', mode: 'no-cors', cache: 'no-store' }); reached = true; } catch (e2) { reached = false; }
          if (reached) {
            why = '能连上，但服务器没给跨域(CORS)响应头，浏览器拦下了这次读取';
            extra = '在浏览器里直接打开这个地址能看到 JSON，但网页读不到 —— 说明文件是旧版本（没带跨域头），换成新版 index.php 即可。';
          } else {
            why = '根本没有连上（域名解析不到 / 证书不对 / 主机返回了断连 / https 与 http 不匹配）';
            extra = '常见原因：主机整站 503、域名还没解析、https 证书无效。' +
              (location.protocol === 'https:' ? ' 页面是 https，备用地址也必须是 https。' : '');
          }
        }
        say('<span class="bk-bad">❌ 连不上</span>（' + r.ms + 'ms）<br><span class="bk-tip">' + escapeless(why) + '</span>' +
            (extra ? '<br><span class="bk-tip">' + escapeless(extra) + '</span>' : '') +
            '<br><span class="bk-tip">先点下面按钮在新标签直接打开这个地址：能看到深色状态页＝文件没问题，问题在跨域/证书。</span>' +
            '<br><a class="btn btn-block mt8" href="' + escapeless(u) + '" target="_blank" rel="noopener">在浏览器里打开 ' + escapeless(u) + '</a>');
        return;
      }
      // 有响应但不是 JSON
      const raw = r.raw || '';
      if (bkIsInterstitial(raw)) {
        say('<span class="bk-bad">⚠️ 主机反爬校验页</span>（HTTP ' + r.status + ' · ' + r.ms + 'ms）<br>' +
            '<span class="bk-tip">这台免费主机对陌生请求弹了「安全检查」页（常见于 InfinityFree / ByetHost）。' +
            '先点下面按钮用浏览器打开一次、等它自动跳转完，再回来重新测。</span>' +
            '<br><a class="btn btn-block mt8" href="' + escapeless(u) + '" target="_blank" rel="noopener">先打开一次通过校验</a>');
      } else if (r.status >= 500) {
        say('<span class="bk-bad">❌ 主机自己出错了</span>（HTTP ' + r.status + ' · ' + r.ms + 'ms）<br>' +
            '<span class="bk-tip">' + escapeless((raw || '').replace(/\s+/g, ' ').slice(0, 160) || '服务器没有返回内容') + '</span><br>' +
            '<span class="bk-tip">这是主机的故障页（和文件无关），换台主机或等它恢复。</span>');
      } else if (r.status === 404 || r.status === 403) {
        say('<span class="bk-bad">⚠️ 路径不对</span>（HTTP ' + r.status + ' · ' + r.ms + 'ms）<br>' +
            '<span class="bk-tip">主机上找不到 <code class="bk-code">' + escapeless(u) + '</code>。确认文件已传到这个目录（多数主机是 <code>htdocs</code>），文件名大小写一致。</span>');
      } else {
        say('<span class="bk-bad">⚠️ 有响应但不是备用服务器</span>（HTTP ' + r.status + ' · ' + r.ms + 'ms）<br>' +
            '<span class="bk-tip">' + escapeless(prettyErr(raw, 200) || '返回内容无法识别') + '</span><br>' +
            '<span class="bk-tip">多半是地址写到别的页面了，或上传的是旧文件。</span>');
      }
      return;
    }

    // ② 读通了：再验证 POST 通道（真正的登录/发消息都走 POST）
    const postUrl = style === 'query' ? (u + '?p=gate') : (u + '/api/gate');
    const pp = await bkPostProbe(postUrl);
    const postGood = pp.ok && pp.json && (pp.json.ok !== undefined || pp.json.code !== undefined);
    const ms = Date.now() - t0;
    const j = health.json || {};
    const parts = [];
    if (j.server) parts.push('标识 ' + escapeless(j.server));
    if (j.users !== undefined) parts.push('用户 ' + j.users);
    if (j.groups !== undefined) parts.push('群 ' + j.groups);
    if (j.messages !== undefined) parts.push('消息 ' + j.messages);
    if (j.version) parts.push('版本 ' + escapeless(j.version));
    if (j.degraded) parts.push('<b class="bk-bad">数据库异常</b>' + (j.db_error ? '（' + escapeless(j.db_error) + '）' : ''));

    // 记下这台主机认的接口风格，切过去以后不会再走错路
    try { API.setStyle(style); } catch (e) {}
    const el = document.getElementById('bkUrl');
    if (el) { el.value = u; try { saveBkAddr(u); } catch (e) {} }

    say('<span class="bk-ok">✅ 可用</span>（HTTP ' + health.status + ' · ' + ms + 'ms · 接口风格 ' +
        (style === 'query' ? 'query（该主机不支持路径式接口，已自动记住）' : 'path') + '）' +
        (parts.length ? '<br>' + parts.join(' · ') : '') +
        (postGood ? '<br><span class="bk-tip">写入通道正常（POST 通了），登录、发消息都能用。</span>'
          : '<br><span class="bk-bad">⚠️ 只读可用、写入被拦</span><span class="bk-tip">（POST ' +
            (pp.ok ? 'HTTP ' + pp.status : '失败 ' + pp.ms + 'ms') + '）—— 主机或防火墙拦了 POST，登录会失败。' +
            '先在浏览器打开一次该地址过掉主机校验，或换一台主机。</span>') +
        '<br><span class="bk-tip">可以直接点「用这个地址登录」。</span>');
    if (hq && style === 'query') {
      // 顺带说明为什么换了风格，避免用户以为地址填错
      try { console.info('[OVO] path 风格失败，已切 query 风格', hp); } catch (e) {}
    }
  } catch (e) {
    say('<span class="bk-bad">❌ 测试中断</span>（' + (Date.now() - t0) + 'ms）<br><span class="bk-tip">' +
        escapeless((e && e.message) || '未知错误') + '</span>');
  } finally {
    if (btn) { btn.disabled = false; btn.style.pointerEvents = ''; if (btn.dataset.t) btn.textContent = btn.dataset.t; }
  }
}
function applyBackup(addr) {
  const u = normalizeBkAddr(addr);
  if (!/^https?:\/\//i.test(u)) { toast('请填写完整地址'); return; }
  saveBkAddr(u);
  API.setBase(u);
  try { sessionStorage.removeItem('ovo_force_official'); } catch (e) {}
  try { const b = document.getElementById('bkBadge'); if (b) b.remove(); } catch (e) {}
  toast('已切到备用服务器，登录与注册都走这台');
  try { closeModal(); } catch (e) {}
  if (API.token) {
    // 官方令牌在备用服务器上无效：切过去就按“未登录”重新走，避免一直报登录失效
    API.setAuth('', null);
    location.hash = '#login-bak';
    setTimeout(() => { try { location.reload(); } catch (e) {} }, 200);
    return;
  }
  authBakRoute(true);
  setTimeout(() => { try { renderAuth(); } catch (e) {} }, 60);
}
function backToOfficial() {
  const hadToken = !!API.token;
  API.setBase('');
  try { localStorage.removeItem('ovo_api_style'); } catch (e) {}
  try { const b = document.getElementById('bkBadge'); if (b) b.remove(); } catch (e) {}
  try { closeModal(); } catch (e) {}
  toast('已切回官方服务器');
  // 把地址里的 -bak 去掉；备用服务器的令牌在官方这边无效，直接当成未登录
  const h = (location.hash || '').replace('#', '');
  const clean = h.replace(/-bak$/, '') || 'login';
  const authPage = /^(login|register)/.test(clean) || !clean;
  if (hadToken) {
    API.setAuth('', null);
    location.hash = '#login';
    setTimeout(() => { try { location.reload(); } catch (e) {} }, 200);
    return;
  }
  if (authPage) {
    location.hash = '#' + clean;
    setTimeout(() => { try { renderAuth(); } catch (e) {} }, 60);
  } else {
    setTimeout(() => location.reload(), 300);
  }
}
/* 一个入口、一个弹窗：官方 / 备用都在这里切，登录页上只保留这一个按钮 */
function openBackupSwitch() {
  const on = onBackupServer();
  const cur = backupAddr() || backupSaved();
  const hasSaved = !!backupAddr();
  modal('切换服务器', `
    <div class="srv-cur">
      <span class="srv-dot ${on ? 'bak' : 'off'}"></span>
      <div><b>当前：${on ? '备用服务器' : '官方服务器'}</b>
        <div class="tiny muted2">${on ? esc(backupAddr() || '') : '走本站 /api 中转官方服务器'}</div></div>
    </div>
    <div class="srv-seg">
      <button class="btn ${on ? '' : 'btn-primary'}" onclick="${on ? 'backToOfficial()' : 'toast(\'当前就是官方服务器\')'}">使用官方服务器</button>
      <button class="btn ${on ? 'btn-primary' : ''}" onclick="useBackupQuick()">使用备用服务器</button>
    </div>
    <p class="tiny muted2 mb8" style="margin-top:14px">备用服务器是独立的一套账号，和官方不互通。填地址后可以先点「测试连接」确认能用，再点「用这个地址登录」。开头会自动补 <code>https://</code>，结尾会补 <code>/index.php</code>。</p>
    <div class="field"><label>备用服务器地址</label><input id="bkUrl" placeholder="https://你的域名/index.php" value="${esc(cur)}" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="url" oninput="bkPreview(this.value)" onblur="bkFixInput()" onchange="bkPreview(this.value)"></div>
    <div id="bkFix" class="bk-fix"></div>
    <div id="bkOut" class="bk-out"></div>
    <div class="row mt12">
      <button class="btn" onclick="testBackup(document.getElementById('bkUrl').value,'bkOut',this)">测试连接</button>
      <button class="btn btn-primary" onclick="applyBackup(document.getElementById('bkUrl').value)">用这个地址登录</button>
    </div>
    <button class="btn btn-block mt8" onclick="window.open(normalizeBkAddr(document.getElementById('bkUrl').value)||'about:blank','_blank','noopener')">在浏览器里直接打开看看</button>
    <p class="tiny muted2 mt8">${hasSaved ? '上面填的地址会记住。' : '没填过地址时，「使用备用服务器」会提示你先填一个。'}测试通过后点「用这个地址登录」才会真的切过去。</p>`);
  setTimeout(() => { try { bkPreview(document.getElementById('bkUrl').value); } catch (e) {} }, 30);
}
/* 弹窗里的「使用备用服务器」：有存过的地址就直接切，没有就把光标放到输入框 */
function useBackupQuick() {
  let saved = '';
  try { saved = normalizeBkAddr(localStorage.getItem('ovo_bk_url') || ''); } catch (e) {}
  const input = document.getElementById('bkUrl');
  const typed = normalizeBkAddr(input ? input.value : '');
  const target = typed || saved;
  if (!target) {
    toast('先填一个备用服务器地址');
    if (input) { try { input.focus(); } catch (e) {} }
    return;
  }
  applyBackup(target);
}

/* 把平台错误页（EdgeOne 的 401/404/504 HTML）压成一句人话，别把整页 HTML 塞进卡片 */
function prettyErr(v, max) {
  let t = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const isHtml = /^<(!doctype|html|head|body)/i.test(t) || /<\/?(html|body|style|div)\b/i.test(t);
  if (isHtml) {
    const ti = /<title>([^<]{0,60})<\/title>/i.exec(t);
    const code = /\b(401|403|404|429|500|502|503|504)\b/.exec(t);
    return (ti && ti[1].trim() ? ti[1].trim() : '平台返回错误页') + (code ? '（HTTP ' + code[1] + '）' : '') + ' · 非官方服务器响应';
  }
  return t.slice(0, max || 120);
}
function failReasonText() {
  let f = null; try { f = API.lastFail && API.lastFail(); } catch (e) {}
  if (!f) return '';
  let tip = '';
  if (f.detail && f.detail.tries && f.detail.tries.length) {
    const t = f.detail.tries[f.detail.tries.length - 1];
    tip = t.err ? t.err : ('上游 HTTP ' + t.status + (t.body ? '：' + t.body : ''));
  } else if (f.err) tip = f.err;
  else if (f.body) tip = f.body;
  else tip = 'HTTP ' + f.status;
  tip = prettyErr(tip, 80);
  return tip ? '原因：' + tip : '';
}
function srvDiagModal(html) {
  modal('服务器检测结果', html);
}
/* 备用服务器自检：直接对填的地址做 GET / POST 两项实测，不经过任何中转 */
async function openBkDiag() {
  const u = backupAddr() || backupSaved();
  const st = (function () { try { return API.getStyle ? API.getStyle() : 'path'; } catch (e) { return 'path'; } })();
  const rows = [];
  rows.push(`<div class="diag-line"><b>备用服务器</b><code>${esc(u || '未填写')}</code></div>`);
  rows.push(`<div class="diag-line"><b>接口风格</b>${st === 'query' ? '<code>?p=</code>（该主机不认路径式接口）' : '<code>/api/</code>（路径式）'}</div>`);
  srvDiagModal(`<div class="diag"><p class="tiny muted2 mb8">正在直连备用服务器自检…</p>${rows.join('')}</div>`);
  if (!u) { srvDiagModal('<div class="diag">还没填备用服务器地址。</div>'); return; }
  const hp = await bkProbe(u + '/api/health');
  const hq = (hp.ok && hp.json) ? null : await bkProbe(u + '?p=health');
  const pick = (hp.ok && hp.json) ? hp : ((hq && hq.json) ? hq : hp);
  const usedStyle = (pick === hp) ? 'path' : 'query';
  const good = !!(pick.ok && pick.json && (pick.json.ok || pick.json.server !== undefined));
  const pp = good ? await bkPostProbe(usedStyle === 'query' ? (u + '?p=gate') : (u + '/api/gate')) : null;
  const line = (label, r) => `<div class="diag-line"><b>${label}</b>${r
    ? (r.ok ? ('HTTP ' + r.status + ' · ' + r.ms + ' ms' + (r.json ? '' : ' · 返回不是 JSON'))
            : ('连接失败 · ' + r.ms + ' ms · ' + esc((r.err && r.err.name) || (r.err && r.err.message) || '')))
    : '未执行'}</div>`;
  rows.push(line('读通道（GET health）', pick));
  rows.push(line('写通道（POST gate）', pp));
  if (good && pick.json && pick.json.degraded) {
    rows.push(`<div class="diag-line"><b>数据库</b><span class="bk-bad">异常：${esc(pick.json.db_error || '未知')}</span></div>`);
  }
  if (!good) {
    const raw = (pick && pick.raw) ? pick.raw : '';
    if (bkIsInterstitial(raw)) rows.push('<div class="diag-line"><b>判断</b>主机弹了反爬校验页，先在浏览器打开一次该地址再回来自检。</div>');
    else if (pick && !pick.ok) rows.push('<div class="diag-line"><b>判断</b>根本连不上：域名/证书/主机宕机，或 https 被拦。</div>');
    else rows.push('<div class="diag-line"><b>判断</b>有响应但不是本服务器（地址写错 / 上传了别的文件 / 旧版本）。</div>');
    if (raw) rows.push(`<div class="diag-line"><b>返回原文</b><div class="diag-pre">${esc(prettyErr(raw, 260))}</div></div>`);
  } else if (pp && (!pp.ok || !pp.json)) {
    rows.push('<div class="diag-line"><b>判断</b>只读通、写入被拦（登录会失败）。先浏览器打开一次该地址，仍不行就换主机。</div>');
  } else {
    rows.push('<div class="diag-line"><b>判断</b>读写都正常，可以直接用。</div>');
  }
  rows.push(`<div class="row mt12"><button class="btn" onclick="toggleApiStyle()">改用另一种接口风格</button>
    <button class="btn" onclick="closeModal();openBackupSwitch()">换个地址</button></div>
    <p class="tiny muted2 mt8">两种风格：<code>地址/api/接口</code> 与 <code>地址?p=接口</code>，都是同一个文件在应答，内容一样。</p>`);
  srvDiagModal(`<div class="diag">${rows.join('')}</div>`);
}
function toggleApiStyle() {
  let st = 'path'; try { st = API.getStyle ? API.getStyle() : 'path'; } catch (e) {}
  const next = st === 'query' ? 'path' : 'query';
  try { API.setStyle(next); } catch (e) {}
  toast(next === 'query' ? '已改用 ?p= 接口风格' : '已改回 /api/ 接口风格');
  setTimeout(() => { try { closeModal(); openSrvDiag(); } catch (e) {} }, 120);
}
async function openSrvDiag() {
  // 备用服务器模式下没有 /api/srvdiag（那是 EdgeOne 边缘函数的功能），改为直接自检备用链路
  if (onBackupServer()) return openBkDiag();
  let f = null; try { f = API.lastFail && API.lastFail(); } catch (e) {}
  const rows = [];
  rows.push(`<div class="diag-line"><b>当前接口地址</b><code>${esc(API.getBase() || '本站 /api（官方 Vercel 代理）')}</code></div>`);
  if (f) {
    rows.push(`<div class="diag-line"><b>最后一次失败</b><code>${esc(f.url || '')}</code></div>`);
    rows.push(`<div class="diag-line"><b>时间 / 状态</b>${f.status ? ('HTTP ' + f.status) : '未拿到状态码（超时或被拦截）'} · ${f.ms ? f.ms + ' ms' : ''}</div>`);
    const body = f.detail && f.detail.tries && f.detail.tries.length
      ? (f.detail.tries[f.detail.tries.length - 1].err || ('上游 HTTP ' + f.detail.tries[f.detail.tries.length - 1].status + ' ' + (f.detail.tries[f.detail.tries.length - 1].body || '')))
      : (f.err || f.body || f.msg || '');
    if (body) rows.push(`<div class="diag-line"><b>返回原文</b><div class="diag-pre">${esc(prettyErr(body, 260))}</div></div>`);
    if (f.detail && f.detail.target) rows.push(`<div class="diag-line"><b>本站转发目标</b><code>${esc(f.detail.target)}</code></div>`);
  }
  srvDiagModal(`<div class="diag"><p class="tiny muted2 mb8">正在从本站机房探测官方服务器…</p>${rows.join('')}</div>`);
  let d = null;
  try {
    const r = await fetch(API.href('/api/srvdiag?t=' + Date.now()), { cache: 'no-store' });
    d = await r.json();
  } catch (e) { d = null; }
  if (!d || !d.ok) {
    rows.push('<div class="diag-line"><b>机房探测</b>失败（连本站的 /api/srvdiag 也没通，说明是本站代理这一层的问题）</div>');
    srvDiagModal(`<div class="diag">${rows.join('')}</div>`);
    return;
  }
  const list = (d.probes || []).map(p => `<div class="diag-p"><div class="diag-u">${esc(p.target)}</div>
    <div class="diag-s ${p.status === 200 ? 'ok' : 'bad'}">${p.status ? ('HTTP ' + p.status) : '连接失败'} · ${p.ms} ms</div>
    <pre class="diag-pre">${esc((p.err || p.body || '').slice(0, 240))}</pre></div>`).join('');
  srvDiagModal(`<div class="diag">
    <div class="diag-line"><b>结论</b>${d.reachable ? '官方服务器可以正常访问（刚才大概率是短时抖动或限流）' : esc(d.reason || '官方服务器当前不可达')}</div>
    <div class="diag-line"><b>官方源地址</b><code>${esc(d.upstream || '')}</code></div>
    <div class="diag-line"><b>探测机房</b>${esc(d.region || '未知')} · ${esc(d.at || '')}</div>
    ${rows.join('')}
    <div class="mt8">${list}</div>
    <p class="tiny muted2 mt8">如果这里显示官方正常，但聊天还是连不上，点「用备用服务器」换成你自己的备用服务器。</p>
  </div>`);
}
function renderBackupBadge() {
  if (!onBackupServer()) return;
  // 登录/注册页已经有唯一的「切换」入口，这里不再重复显示
  try { if (document.querySelector('#app .auth')) return; } catch (e) {}
  if (document.getElementById('bkBadge')) return;
  const d = document.createElement('div');
  d.id = 'bkBadge';
  d.className = 'bk-badge';
  d.innerHTML = '<i></i>备用服务器<span>切回官方</span>';
  d.title = backupAddr();
  d.onclick = () => confirmBox('切回官方服务器？', () => backToOfficial());
  document.body.appendChild(d);
}

/* ==================== 20261221Z35 安全中心 ==================== */const MAINT_ADMIN_UIDS = [1008, 8486];   // 维护模式白名单：1008 站主 + 8486 备用管理员
function isMaintAdmin() { return MAINT_ADMIN_UIDS.indexOf(myUid()) >= 0; }
/* 身份复核：优先用本会话缓存，避免每次进站都去打扰官方服务器（官方服务器会“服务器繁忙”） */
async function maintAdminPass() {
  if (!isMaintAdmin()) return false;
  const uid = myUid();
  try {
    if (sessionStorage.getItem('ovo_mnt_admin_ok') === String(uid)) return true;
  } catch (e) {}
  // 本机已有可信资料（有 id/uid 且命中白名单）时直接放行，不再请求官方接口
  const me = API.getMe() || {};
  if (uid && (me.id != null || me.uid != null)) {
    try { sessionStorage.setItem('ovo_mnt_admin_ok', String(uid)); } catch (e) {}
    return true;
  }
  try {
    const r = await API.profile();
    if (r && r.code === 200) {
      const u = r.data || {};
      const id = Number(u.id != null ? u.id : (u.uid != null ? u.uid : 0));
      if (MAINT_ADMIN_UIDS.indexOf(id) >= 0) {
        try { sessionStorage.setItem('ovo_mnt_admin_ok', String(id)); } catch (e) {}
        return true;
      }
      return false;
    }
    if (r && r.code === 401) return false;
  } catch (e) {}
  return true;   // 网络异常时按本地身份放行，避免站主被自己锁在外面
}
const MNT_LS = 'ovo_mnt_state';
let mntBusy = false, mntOrigTitle = document.title;
function mntSaveOn(m) { try { localStorage.setItem(MNT_LS, JSON.stringify({ on: true, reason: m.reason || '', time: m.time || '' })); } catch (e) {} }
function mntSavedState() { try { return JSON.parse(localStorage.getItem(MNT_LS) || 'null'); } catch (e) { return null; } }
function mntClear() { try { localStorage.removeItem(MNT_LS); } catch (e) {} }
function mntRefreshReason(m) {
  const r = document.querySelector('#mntScreen .mnt-reason');
  const t = String(m.reason || '服务器正在维护，请稍后再来。');
  if (r && r.textContent !== t) r.innerHTML = esc(t).replace(/\n/g, '<br>');
}
/* 每 5 秒静默检测一次：只判断维护是开还是关（不是倒计时自动消失），被锁保持锁定、结束则原地恢复 */
async function mntTick() {
  if (mntBusy) return;
  mntBusy = true;
  let m = null;
  try { m = await fetchMaintenance(); } catch (e) {}
  mntBusy = false;
  if (!m || typeof m.on === 'undefined') return;   // 读不到就保持现状，避免“刷新/断网”绕过维护
  const locked = !!document.querySelector('#mntScreen.on');
  if (m.on) {
    if (isMaintAdmin()) { if (!document.getElementById('mntBar')) showMaintenanceBanner(m); return; }
    if (!locked) showMaintenanceScreen(m); else mntRefreshReason(m);
  } else if (locked) {
    mntResume();
  }
}
function startMntWatch() { if (!window.__mntPoll) window.__mntPoll = setInterval(mntTick, 5000); }
function stopMntWatch() { if (window.__mntPoll) { clearInterval(window.__mntPoll); window.__mntPoll = null; } }
function mntResume() {
  stopMntWatch();
  const el = document.getElementById('mntScreen'); if (el) { el.classList.remove('on'); el.innerHTML = ''; }
  document.documentElement.classList.remove('srv-lock');
  document.title = mntOrigTitle || 'OVO 聊天室';
  mntClear();
  toast('维护已结束，正在恢复…');
  try { boot(); } catch (e) {}
  // 维护期间消息轮询是停的：恢复后立刻补拉一次会话与当前聊天，再重启轮询（修复“维护结束后消息不同步”）
  setTimeout(async () => {
    try { await loadConversations(); } catch (e) {}
    try { if (S.chatId && S.view === 'chat') await loadMessages(); } catch (e) {}
    try { startPolling(); } catch (e) {}
  }, 400);
}

function showMaintenanceScreen(m) {
  document.documentElement.classList.add('srv-lock');
  let el = document.getElementById('mntScreen');
  if (!el) { el = document.createElement('div'); el.id = 'mntScreen'; el.className = 'mnt-screen'; document.body.appendChild(el); }
  const reason = String(m.reason || '服务器正在维护，请稍后再来。');
  const t = m.time ? new Date(m.time) : null;
  const timeStr = t ? `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` : '';
  const tu = m.until ? new Date(m.until) : null;
  const untilStr = (tu && !isNaN(tu.getTime())) ? `${tu.getFullYear()}/${tu.getMonth() + 1}/${tu.getDate()} ${String(tu.getHours()).padStart(2, '0')}:${String(tu.getMinutes()).padStart(2, '0')}` : '';
  el.innerHTML = `<div class="mnt-wrap">
      <div class="mnt-ic">🛠️</div>
      <h1>站点维护中</h1>
      <div class="mnt-reason">${esc(reason).replace(/\n/g, '<br>')}</div>
      ${timeStr ? `<div class="mnt-time">开始时间 · ${timeStr}</div>` : ''}
      ${untilStr ? `<div class="mnt-time">预计恢复 · ${untilStr}（到点自动结束，无需手动操作）</div>` : ''}
      <div class="mnt-tip">维护期间无法进入聊天室，页面会自动检测，维护结束后自动恢复。</div>
      <div class="mnt-dot"><i></i><i></i><i></i></div>
    </div>`;
  el.classList.add('on');
  document.title = '站点维护中 · OVO 聊天室';
  if (!mntOrigTitle) mntOrigTitle = document.title;
  mntSaveOn(m);
  // 维护期间停止消息轮询，避免无意义请求；恢复时再补拉
  if (S.pollTimer) { clearInterval(S.pollTimer); S.pollTimer = null; }
  startMntWatch();
}
function showMaintenanceBanner(m) {
  let el = document.getElementById('mntBar');
  if (!el) {
    el = document.createElement('div'); el.id = 'mntBar'; el.className = 'mnt-bar';
    document.body.appendChild(el);
    // 上滑 / 双击都能收起这条提示，不挡内容
    let sy = 0;
    el.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', e => {
      const dy = (e.changedTouches[0].clientY || 0) - sy;
      if (dy < -18) hideMaintenanceBanner(true);
    }, { passive: true });
    el.addEventListener('dblclick', () => hideMaintenanceBanner(true));
  }
  el.innerHTML = `<span>🛠️ 维护模式进行中 · 仅管理员可访问</span>
    <button class="mnt-bar-btn" onclick="openMaintAdmin()">修改 / 结束</button>
    <button class="mnt-bar-x" onclick="hideMaintenanceBanner(true)" aria-label="收起">×</button>`;
  el.classList.remove('hide');
  el.classList.add('on');
}
function hideMaintenanceBanner(soft) {
  const el = document.getElementById('mntBar'); if (!el) return;
  if (soft) {
    el.classList.add('hide');
    toast('已收起提示，刷新页面会重新出现');
    setTimeout(() => { if (el && el.classList.contains('hide')) el.remove(); }, 400);
    return;
  }
  el.remove();
}
/* ============ 专属功能三（仅 UID 1008）：网站维护记录 ============ */
const FEATURE3_READY = true;
async function openFeature3() {
  if (myUid() !== 1008) { toast('该功能仅 UID 1008 可用'); return; }
  try { hideAppCard(); } catch (e) {}
  const c0 = document.getElementById('wnCard'); if (c0) c0.remove();
  modal('专属功能三 · 网站维护记录', `
    <div class="f3-tip">这是本站每一次开启/关闭维护留下的记录，点任意一条可以回看当时访客看到的维护界面。</div>
    <div id="f3List" class="f3-list"><div class="f3-empty">读取中…</div></div>`,
    `<button class="btn" onclick="openMaintAdmin()">打开维护开关</button>
     <button class="btn btn-primary" onclick="closeModal()">关闭</button>`);
  const box = document.getElementById('f3List');
  const list = await fetchMaintLog();
  if (!box) return;
  if (!list.length) {
    box.innerHTML = '<div class="f3-empty">还没有维护记录（开启或结束一次维护后就会出现在这里）</div>';
    return;
  }
  box.innerHTML = list.map((r, i) => {
    const on = !!r.on;
    return `<div class="f3-row" onclick="previewMaintRecord(${i})">
      <div class="f3-row-top"><span class="f3-dot ${on ? 'on' : 'off'}"></span>
        <b>${on ? '开启维护' : '结束维护'}</b><span class="f3-time">${esc(mntFmt(r.time))}</span></div>
      <div class="f3-row-body">${esc(String(r.reason || '（未填写原因）').split('\n')[0]).slice(0, 48)}</div>
      ${r.until ? `<div class="f3-row-sub">自动结束于 ${esc(mntFmt(r.until))}</div>` : ''}
    </div>`;
  }).join('');
  window.__F3LIST = list;
}
function previewMaintRecord(i) {
  const r = (window.__F3LIST || [])[i];
  if (!r) return;
  const body = `<div class="f3-preview">
      <div class="f3-preview-hd">${esc(mntFmt(r.time))}${r.by ? ' · UID ' + esc(String(r.by)) : ''}</div>
      <div class="mnt-wrap f3-mnt">
        <div class="mnt-ic">🛠️</div>
        <h1>站点维护中</h1>
        <div class="mnt-reason">${esc(String(r.reason || '服务器正在维护，请稍后再来。')).replace(/\n/g, '<br>')}</div>
        ${r.time ? `<div class="mnt-time">开始时间 · ${esc(mntFmt(r.time))}</div>` : ''}
        ${r.until ? `<div class="mnt-time">预计恢复 · ${esc(mntFmt(r.until))}</div>` : ''}
        <div class="mnt-tip">维护期间无法进入聊天室，页面会自动检测，维护结束后自动恢复。</div>
      </div>
      <div class="f3-preview-ft">这就是当时访客打开网站看到的界面${r.on ? '（状态：维护开启）' : '（状态：维护关闭）'}</div>
    </div>`;
  modal('维护记录 · ' + mntFmt(r.time), body, `<button class="btn" onclick="openFeature3()">返回列表</button>
     <button class="btn btn-primary" onclick="closeModal()">关闭</button>`);
}

function openMaintAdmin() {
  if (!isMaintAdmin()) { toast('该功能仅管理员可用'); return; }
  try { hideAppCard(); } catch (e) {}
  const c0 = document.getElementById('wnCard'); if (c0) c0.remove();
  const m = MAINT || {};
  const untilLocal = (function () {
    const u = m.until ? new Date(m.until) : null;
    if (!u || isNaN(u.getTime())) return '';
    const p = n => String(n).padStart(2, '0');
    return `${u.getFullYear()}-${p(u.getMonth() + 1)}-${p(u.getDate())}T${p(u.getHours())}:${p(u.getMinutes())}`;
  })();
  modal('网站维护 · 管理员', `
    <div class="field"><label>维护原因（访客会看到这段文字）</label>
      <textarea id="mntReason" style="width:100%;min-height:130px;background:var(--panel2);border:1px solid var(--line2);border-radius:10px;padding:12px;color:var(--ink);outline:none;line-height:1.7" placeholder="例如：服务器正在维护，预计今晚 22:00 恢复。">${esc(m.reason || '')}</textarea></div>
    <div class="field" style="margin-top:10px"><label>自动结束时间（留空＝只能手动结束）</label>
      <input id="mntUntil" type="datetime-local" value="${esc(untilLocal)}"></div>
    <div class="field" style="margin-top:10px"><label>维护密钥（只有备用服务器连不上官方时才需要，可留空）</label>
      <input id="mntKey" type="password" value="${esc((function(){try{return localStorage.getItem('ovo_maint_key')||''}catch(e){return ''}})())}" placeholder="备用服务器的 RECOVER_KEY"></div>
    <div class="tiny muted2">开启后，除管理员（UID 1008 / 8486）外的所有访客（含未登录）进入网站都只会看到维护页，无法进入聊天室；关闭后约 5 秒内自动恢复。填了「自动结束时间」就到点自动恢复，不用守着点按钮。</div>
    <div class="mnt-state ${m.on ? 'on' : ''}">当前状态：${m.on ? '维护中（已开启）' : '正常运行'}${m.until && m.on ? ' · 自动结束于 ' + esc(m.until.replace('T', ' ').slice(0, 16)) : ''}</div>`,
    `${m.on ? '<button class="btn" onclick="setMaintenance(false)">结束维护</button>' : ''}
     <button class="btn btn-primary" onclick="setMaintenance(true)">开启维护</button>`);
  // 维护面板打开期间不要让官方公告小卡片压在弹窗上面
  setTimeout(() => { const c = document.getElementById('wnCard'); if (c && document.getElementById('mntReason')) c.remove(); }, 300);
}
async function setMaintenance(on) {
  const reason = ($('#mntReason') || {}).value || '';
  if (on && !reason.trim()) return toast('请填写维护原因');
  const btn = document.querySelector('#modal-root .btn-primary');
  if (btn) { btn.disabled = true; btn.textContent = '提交中…'; }
  const keyEl = document.getElementById('mntKey');
  const mkey = keyEl ? keyEl.value.trim() : '';
  const untilEl = document.getElementById('mntUntil');
  // datetime-local 的值是浏览器本地时间（中国区即北京时间），转成带时区的 ISO 再上报
  let until = '';
  if (on && untilEl && untilEl.value) {
    const d = new Date(untilEl.value);
    if (!isNaN(d.getTime())) until = d.toISOString();
  }
  try { if (mkey) localStorage.setItem('ovo_maint_key', mkey); } catch (e) {}
  let custom = '';
  try { custom = (localStorage.getItem('ovo_maint_api') || MNT_BACKUP || '').trim(); } catch (e) { custom = MNT_BACKUP || ''; }
  const targets = [];
  if (custom) targets.push(custom);
  targets.push('/api/maintenance');
  let j = { ok: false, error: '网络异常，请重试' };
  for (const u of targets) {
    try {
      const h = { 'Content-Type': 'application/json' };
      if (mkey) h['X-Maint-Key'] = mkey;
      if (API.token) h['X-Token'] = API.token;
      const r = await fetch(u, { method: 'POST', headers: h, body: JSON.stringify({ on: !!on, reason: reason.trim(), until: until, key: mkey }) });
      const t = await r.json();
      j = t || j;
      if (t && t.ok) break;
    } catch (e) { j = { ok: false, error: '网络异常，请重试' }; }
  }
  if (btn) { btn.disabled = false; btn.textContent = '提交'; }
  if (j && j.ok) {
    MAINT = { on: !!j.on, reason: j.reason || '', time: j.time || '', until: j.until || '' };
    toast(on ? '维护已开启，其他访客将只能看到维护页' : '维护已结束，网站恢复正常');
    closeModal();
    if (on) showMaintenanceBanner(MAINT); else hideMaintenanceBanner();
  } else {
    toast((j && j.error) || '提交失败');
  }
}

/* ============ 官方网页公告（仅 UID 1008 可发布，独立于协议公告与聊天室公告） ============ */
let WEB_NOTICE = null;
function webNoticeHideKey(n) { return 'ovo_wn_hide_' + ((n && n.time) || '0'); }
async function loadWebNotice(force) {
  WEB_NOTICE = null;
  // ① 先读本站部署里的静态文件（发布后新部署生效，最稳）
  try {
    const r = await fetch('/webnotice.json?t=' + Date.now(), { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      if (j && j.content) WEB_NOTICE = j;
    }
  } catch (e) {}
  // ② 兜底走接口（jsDelivr / GitHub 接口）
  if (!WEB_NOTICE) {
    try {
      const r2 = await fetch(API.href('/api/webnotice?t=' + Date.now()), { cache: 'no-store' });
      const j2 = await r2.json();
      if (j2 && j2.ok && j2.notice && j2.notice.content) WEB_NOTICE = j2.notice;
    } catch (e) {}
  }
  renderWebNoticeCard();
}
function renderWebNoticeCard() {
  const old = document.getElementById('wnCard'); if (old) old.remove();
  if (!WEB_NOTICE || !WEB_NOTICE.content) return;
  // 任何弹窗（维护面板 / 发布面板 / 全文）打开时都不要覆盖在弹窗上
  if (document.querySelector('#modal-root .modal, #modal-root .modal-box, #modal-root .modal-backdrop') || document.getElementById('mntReason')) return;
  // 应用下载卡片正开着时先让位，等它关掉再出公告卡片
  if (document.querySelector('#appCard.on')) {
    if (!renderWebNoticeCard._t) {
      renderWebNoticeCard._t = setTimeout(() => { renderWebNoticeCard._t = null; renderWebNoticeCard(); }, 1500);
    }
    return;
  }
  try {
    if (sessionStorage.getItem(webNoticeHideKey(WEB_NOTICE)) === '1') return;
    if (localStorage.getItem('ovo_wn_never_' + (WEB_NOTICE.time || '0')) === '1') return;
  } catch (e) {}
  const txt = String(WEB_NOTICE.content);
  const prev = txt.replace(/\s+/g, ' ').slice(0, 60);
  const el = document.createElement('div');
  el.id = 'wnCard'; el.className = 'wn-card';
  el.innerHTML = `<div class="wn-top"><span class="wn-tag">官方网页公告</span><button class="wn-x" onclick="hideWebNotice()" aria-label="关闭">×</button></div>
    <b class="wn-title">${esc(WEB_NOTICE.title || '官方网页公告')}</b>
    <p class="wn-prev">${esc(prev)}${txt.length > 60 ? '…' : ''}</p>
    <div class="wn-acts">
      <button class="btn btn-sm btn-primary" onclick="openWebNotice()">查看全文</button>
      <button class="btn btn-sm" style="margin-left:auto" onclick="hideWebNotice()">稍后</button>
      <button class="wn-never" onclick="neverWebNotice()">以后不再显示</button>
    </div>`;
  document.body.appendChild(el);
}
function neverWebNotice() {
  try { if (WEB_NOTICE) localStorage.setItem('ovo_wn_never_' + (WEB_NOTICE.time || '0'), '1'); } catch (e) {}
  const el = document.getElementById('wnCard'); if (el) el.remove();
  toast('已设置：这条公告以后不再弹出');
}
function hideWebNotice() {
  const el = document.getElementById('wnCard'); if (el) el.remove();
  try { if (WEB_NOTICE) sessionStorage.setItem(webNoticeHideKey(WEB_NOTICE), '1'); } catch (e) {}
}
function openWebNotice() {
  if (!WEB_NOTICE) { loadWebNotice(true); return; }
  const c0 = document.getElementById('wnCard'); if (c0) c0.remove();
  try { hideAppCard(); } catch (e) {}
  const t = WEB_NOTICE.time ? new Date(WEB_NOTICE.time) : null;
  const timeStr = t ? `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` : '';
  modal('官方网页公告', `<div class="wn-full"><div class="wn-full-t">${esc(WEB_NOTICE.title || '官方网页公告')}${timeStr ? `<span>${timeStr}</span>` : ''}</div>
      <div class="wn-content">${esc(WEB_NOTICE.content).replace(/\n/g, '<br>')}</div></div>${dlPanel()}`);
}
function isWebNoticeAdmin() { return myUid() === 1008; }
function openWebNoticeAdmin() {
  if (!isWebNoticeAdmin()) { toast('该功能仅 UID 1008 可用'); return; }
  try { hideAppCard(); } catch (e) {}
  const c0 = document.getElementById('wnCard'); if (c0) c0.remove();
  const saved = localStorage.getItem('ovo_gh_token') || '';
  modal('官方网页公告 · 发布', `
    <div class="field"><label>标题</label><input id="wnaTitle" value="${esc((WEB_NOTICE && WEB_NOTICE.title) || '官方网页公告')}" placeholder="官方网页公告"></div>
    <div class="field"><label>公告内容</label><textarea id="wnaContent" style="width:100%;min-height:150px;background:var(--panel2);border:1px solid var(--line2);border-radius:10px;padding:12px;color:var(--ink);outline:none;line-height:1.7" placeholder="写点什么…每行会按换行显示">${esc((WEB_NOTICE && WEB_NOTICE.content) || '')}</textarea></div>
    <div class="wn-gh-ok" style="margin-bottom:8px">✓ 发布密钥已内置，无需填写，直接点「发布」即可</div>
    <div class="tiny muted2">发布后所有访客进入主界面都会看到这张小卡片；与「协议公告」「聊天室系统公告」互不影响。</div>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="wnaPub" onclick="publishWebNotice()">发布</button>`);
}
function clearGhToken() { localStorage.removeItem('ovo_gh_token'); toast('已清除本机令牌'); openWebNoticeAdmin(); }
async function publishWebNotice() {
  const title = ($('#wnaTitle') || {}).value || '';
  const content = ($('#wnaContent') || {}).value || '';
  if (!content.trim()) return toast('公告内容不能为空');
  const gh = localStorage.getItem('ovo_gh_token') || '';
  const btn = $('#wnaPub'); if (btn) { btn.disabled = true; btn.textContent = '发布中…'; }
  let j = {};
  try {
    const r = await fetch(API.href('/api/webnotice'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Token': API.token },
      body: JSON.stringify({ title: title.trim(), content: content.trim(), gh })
    });
    j = await r.json();
  } catch (e) { j = { ok: false, error: '网络异常，请重试' }; }
  if (btn) { btn.disabled = false; btn.textContent = '发布'; }
  if (j && j.ok) {
    WEB_NOTICE = j.notice;
    toast('已发布，所有访客都能看到');
    closeModal();
    renderWebNoticeCard();
    setTimeout(() => loadWebNotice(true), 3000);
  } else {
    toast((j && j.error) || '发布失败');
  }
}

/* ============ 进站公告 / 使用协议 / 官方下载入口 ============ */
/* ============ 安装包直链：统一走官网域名 glmegf-ef.xin/dl/ ============ */
const DL_LINKS = {
  android: 'https://glmegf-ef.xin/dl/ovo-3.0.76-android.apk',
  ios: 'https://glmegf-ef.xin/dl/ovo-3.0.76-ios.ipa',
  winPortable: 'https://github.com/xuxiaofeng2026-debug/OvO/releases/download/desktop-3.0.55/ovo-chatslo-desktop-3.0.55-portable.exe',
  winSetup: 'https://github.com/xuxiaofeng2026-debug/OvO/releases/download/desktop-3.0.55/ovo-chatslo-desktop-3.0.55-setup.exe',
  cer: '/dl/OVO-Chat.cer'
};

function dlVer(u) { const m = /-(\d+\.\d+\.\d+)-(?:android|ios)\./.exec(String(u || '')); return m ? m[1] : ''; }
const DL_VER = { android: dlVer(DL_LINKS.android), ios: dlVer(DL_LINKS.ios) };

const DL_ITEMS = {
  android: { name: '安卓版聊天室', note: '最新版 · APK 直装',
             href: DL_LINKS.android, dl: 'OVO聊天-安卓版.apk' },
  ios:     { name: '苹果版', note: '最新版 · IPA（需 AltStore / 自签）',
             href: DL_LINKS.ios, dl: 'OVO聊天-苹果版.ipa' },
  win:     { name: 'Windows 电脑版', note: '便携版 · 正式版（安装版），均为修复版',
             action: 'openDlFromNotice()' }
};
function dlChip(kind) {
  const it = DL_ITEMS[kind];
  if (!it) return '';
  if (it.action) return `<button class="dl-chip" onclick="${it.action}">下载</button>`;
  return `<a class="dl-chip" href="${it.href}" download="${it.dl}">下载</a>`;
}
function dlRow(kind) {
  const it = DL_ITEMS[kind];
  if (!it) return '';
  return `<div class="dl-row"><div class="dl-txt"><b>${it.name}</b><span>${it.note}</span></div>${dlChip(kind)}</div>`;
}
function dlPanel() {
  return `<div class="nt-dl">
      <div class="nt-dl-t">官方下载入口</div>
      ${dlRow('android')}${dlRow('ios')}${dlRow('win')}
      <div class="nt-dl-note">链接已全部换成本站直链，点右侧小按钮直接下载，不用复制、不会乱跳。</div>
    </div>`;
}
function openDlFromNotice() {
  // 公告里的电脑版按钮：直接进本站电脑版下载页（便携版 / 正式版）
  try { showWinDownload(); } catch (e) {}
}

function noticeBody() {
  return `<div class="nt-box">
      <h4>OVO 聊天室 · 网站版使用协议</h4>
      <h5>一、网站性质与法律遵循</h5>
      <p>本网站属于网络聊天类站点，提供文字、图片、文件等交流功能，内容由用户自行发布。使用本站须遵守《中华人民共和国网络安全法》《互联网信息服务管理办法》《网络信息内容生态治理规定》等法律法规，以及本协议全部条款。</p>
      <h5>二、禁止内容（违者后果自负）</h5>
      <p>严禁制作、复制、发布、传播：淫秽色情内容；毒品、吸毒工具与涉毒信息；暴力、血腥、恐怖主义与教唆犯罪内容；赌博、诈骗、传销与非法集资；危害国家安全、泄露国家秘密、破坏民族团结与散布谣言的内容；侵害未成年人权益的内容；侮辱诽谤他人、曝光他人隐私、恶意引战与垃圾广告。</p>
      <p>一经发现，本站有权立即删除内容、禁言、封禁账号；情节严重的，将保存日志并配合有关部门处理，由此产生的一切法律后果由发布者本人承担。</p>
      <h5>三、所有权与版权</h5>
      <p>本站的站点名称、界面设计、程序代码、图标素材及站点内数据归站点所有者所有。未经书面许可，不得镜像、抓取、二次分发，或用于任何商业用途；转载他人作品须获得授权并注明来源。</p>
      <h5>四、非官方声明</h5>
      <p>本站由个人开发者制作与维护，<b>并非 OvO 聊天室官方客户端</b>。本站已获 OvO 聊天室官方同意使用其名称与接口，官方联系 QQ：<b>3843961211</b>。任何以“官方”名义收取费用、代充、卖号、索要密码的行为均与官方无关，请第一时间向官方核实。</p>
      <h5>五、代理与正盗版说明</h5>
      <p>本站的网页版与电脑版由 <b>徐文橙</b> 代理运营，站点官方联系 QQ：<b>2829169375</b>。原发布账号为「<b>看清所有事</b>」，该账号已不再代表本站。除上述渠道外，以本站名义收费、售卖账号、索取密码或提供“破解版”的，均为盗版或冒充，请勿相信，并欢迎向上述 QQ 举报。请大家认准正版，理清正盗版。</p>
      <h5>六、账号与数据安全</h5>
      <p>请妥善保管账号密码与验证码；本站不会以任何理由索要你的密码。你在本站发布的内容可能被其他用户看到，请勿发布身份证号、住址、联系方式等敏感个人信息。</p>
      <h5>七、协议的接受</h5>
      <p>点击「同意并继续」即表示你已完整阅读并接受本协议；不同意请点击「不同意」离开本站。本站可能根据法律法规或运营情况更新协议，更新后继续使用即视为接受新版协议。</p>
    </div>`;
}
function noticeHtml(agreed) {
  return `<div class="nt-head">
      <div class="nt-ic">⚠️</div>
      <div><b>网站公告</b><p>${agreed ? '本站曾被投诉警告。你已同意使用协议，请遵守协议内容后进入聊天室。' : '本网站曾被投诉警告。为保障大家安全使用，请先阅读并同意下面的协议。'}</p></div>
    </div>
    <div class="nt-bar"><i></i></div>
    ${noticeBody()}
    <div class="nt-btns">
      ${agreed
        ? `<button class="btn btn-primary btn-block" onclick="noticeEnter()">立即进入主界面</button>
           <div class="nt-count">已同意协议 · <b id="ntSec">5</b> 秒后自动进入主界面</div>`
        : `<button class="btn btn-primary btn-block" onclick="noticeAgree()">同意并继续</button>
           <button class="btn btn-block" onclick="noticeRefuse()">不同意</button>`}
    </div>
    <div class="nt-foot">依据《中华人民共和国网络安全法》等法律法规展示 · 版本 ${esc(BUILD)}</div>`;
}
let noticeGateShown = false;
let noticeTimer = null;
const NOTICE_AGREED_KEY = 'ovo_notice_agreed';
function noticeAgreedBefore() {
  try { return sessionStorage.getItem(NOTICE_AGREED_KEY) === '1'; } catch (e) { return false; }
}
function showNoticeGate(after, agreed) {
  noticeGateShown = true;
  const isAgreed = !!(agreed || noticeAgreedBefore());
  let el = document.getElementById('noticeGate');
  if (!el) { el = document.createElement('div'); el.id = 'noticeGate'; el.className = 'nt-screen'; document.body.appendChild(el); }
  el.innerHTML = noticeHtml(isAgreed);
  el.classList.add('on');
  el.scrollTop = 0;
  document.documentElement.classList.add('srv-lock');
  window.__noticeAfter = after || null;
  if (noticeTimer) { clearInterval(noticeTimer); noticeTimer = null; }
  if (isAgreed) {
    let n = 5;
    const tick = () => {
      const s = document.getElementById('ntSec');
      if (s) s.textContent = String(n);
      if (n <= 0) { clearInterval(noticeTimer); noticeTimer = null; noticeEnter(); return; }
      n--;
    };
    noticeTimer = setInterval(tick, 1000);
    tick();
  }
}
function noticeAgree() {
  try { sessionStorage.setItem(NOTICE_AGREED_KEY, '1'); } catch (e) {}
  noticeEnter();
}
function noticeEnter() {
  if (noticeTimer) { clearInterval(noticeTimer); noticeTimer = null; }
  const el = document.getElementById('noticeGate');
  if (el) { el.classList.remove('on'); el.innerHTML = ''; }
  document.documentElement.classList.remove('srv-lock');
  noticeGateShown = false;
  const after = window.__noticeAfter; window.__noticeAfter = null;
  if (typeof after === 'function') after();
  else setTimeout(() => { try { checkAppCard(); } catch (e) {} }, 300);
}
function noticeRefuse() {
  const el = document.getElementById('noticeGate');
  if (!el) return;
  if (noticeTimer) { clearInterval(noticeTimer); noticeTimer = null; }
  el.innerHTML = `<div class="nt-head"><div class="nt-ic">🚫</div><div><b>尚未同意协议</b><p>本站需同意使用协议后才能进入，请重新阅读并选择「同意并继续」。</p></div></div>
    <div class="nt-btns">
      <button class="btn btn-primary btn-block" onclick="showNoticeGate(window.__noticeAfter)">重新阅读并同意</button>
      <button class="btn btn-block" onclick="window.close();location.href='about:blank'">关闭页面</button>
    </div>`;
}
function showNoticeDoc() {
  modal('网站公告与使用协议', `<div class="policy-box">${noticeBody()}</div>`);
}

/* 系统公告里的下载链接：全部换成本站直链 + 小按钮 */
function annKindOf(text) {
  const t = String(text || '');
  if (/安卓|android|apk|APK/i.test(t)) return 'android';
  if (/苹果|ios|ipa|iOS|IPA|iPhone/i.test(t)) return 'ios';
  if (/windows|电脑|便携版|便捷版|安装版|exe|desktop|win64|win32/i.test(t)) return 'win';
  return null;
}
function annRich(text) {
  const raw = String(text || '');
  const lines = raw.split(/\r?\n/);
  const html = lines.map(line => {
    const lineKind = annKindOf(line);
    let got = false;
    let out = '';
    let last = 0;
    const re = /https?:\/\/[^\s<"'）)】]+/g;
    let m;
    while ((m = re.exec(line))) {
      const url = m[0];
      const k = lineKind || annKindOf(url);
      out += esc(line.slice(last, m.index));
      if (k) { out += `<span class="ann-dl">${dlChip(k)}</span>`; got = true; }
      else out += esc(url);
      last = m.index + url.length;
    }
    out += esc(line.slice(last));
    // 有「下载」字样、能看出平台、但这一行没有链接：直接补一个小按钮
    if (!got && lineKind && /下载|安装|获取/.test(line)) {
      out += ` <span class="ann-dl">${dlChip(lineKind)}</span>`;
    }
    return out;
  }).join('<br>');
  return `<div class="ann-body small">${html}</div>${dlPanel().replace('官方下载入口', '官方下载入口（链接已全部换成本站直链）')}`;
}

/* ============ 电脑版下载：便携版 / 安装版 ============ */
const PORTABLE_SIZE = 80260144, SETUP_SIZE = 80662640;
const PORTABLE_SHA = '4a9db3d6526a16e6eeb2483d7a56a2d57225b5d6b727d50b3721f439daa898b0';
const SETUP_SHA = '5046130c12e5c1a52f0eca9ac936e4206c923d32002109121d3a4a5e219b5617';

function showWinDownload() {
  let el = document.getElementById('winScreen');
  if (!el) { el = document.createElement('div'); el.id = 'winScreen'; el.className = 'win-screen'; document.body.appendChild(el); }
  const v = (typeof WIN_VER !== 'undefined' && WIN_VER) ? WIN_VER : '3.0.55';
  el.innerHTML = `<div class="win-head">
      <img class="win-logo" src="/ovo-icon.png" alt="OVO">
      <div><b>下载 OVO 电脑版</b><p>便携版 / 安装版 · <span>Windows x64 · 版本 ${esc(v)}</span> <span class="win-badge-sign">已签名</span></p></div>
      <button class="ac-x" onclick="hideWinDownload()" aria-label="关闭">×</button>
    </div>
    <div class="win-opt">
      <div class="wo-top"><b>便携版</b><span class="wo-badge">免安装</span></div>
      <p>双击即用，免安装、不写注册表，适合放 U 盘随身带走。</p>
      <a class="btn btn-primary btn-block" href="${DL_LINKS.winPortable}" rel="noopener" onclick="winDownloadStart()">下载便携版 .exe</a>
      <div class="wo-sub">${(PORTABLE_SIZE/1048576).toFixed(1)+' MB'} · SHA-256 ${esc(PORTABLE_SHA.slice(0, 16))}…&nbsp;<span>·</span>&nbsp;<a href="${DL_LINKS.cer}" download="OVO-Chat.cer">签名证书</a></div>
    </div>
    <div class="win-opt">
      <div class="wo-top"><b>安装版</b><span class="wo-badge brand">推荐</span></div>
      <p>安装后常驻系统，自动创建桌面与开始菜单快捷方式，长期使用更省心。</p>
      <a class="btn btn-primary btn-block" href="${DL_LINKS.winSetup}" rel="noopener" onclick="winDownloadStart()">下载安装版 .exe</a>
      <div class="wo-sub">${(SETUP_SIZE/1048576).toFixed(1)+' MB'} · SHA-256 ${esc(SETUP_SHA.slice(0, 16))}…&nbsp;<span>·</span>&nbsp;<a href="${DL_LINKS.cer}" download="OVO-Chat.cer">签名证书</a></div>
    </div>
    <div class="win-faq">
      <b>下载被拦截 / 提示「通常不会下载」？</b>
      <div>1. 在下载列表里点「…」→「保留」；<br>2. 运行时若出现「Windows 已保护你的电脑」，点「更多信息」→「仍要运行」；<br>3. 想让发布者显示为「OVO Chat」：下载上面的签名证书，双击安装到「受信任的根证书颁发机构」。</div>
      <div class="faq-note">原因：未购买商业代码签名证书，SmartScreen 对新发布的程序会先拦截提示；文件本身已用 OVO Chat 证书签名（SHA-256 + 时间戳），未被篡改。</div>
    </div>
    <div class="win-note">安装包由 GitHub Releases 直链提供，点击即开始下载。</div>
    <button class="ub-link win-later" onclick="hideWinDownload()">稍后再说</button>`;
  el.classList.add('on');
  document.documentElement.classList.add('srv-lock');
}
function hideWinDownload() {
  const el = document.getElementById('winScreen'); if (el) el.classList.remove('on');
  document.documentElement.classList.remove('srv-lock');
}
function winDownloadStart() {
  toast('已开始下载，请留意浏览器下载列表');
  setTimeout(hideWinDownload, 1200);
}
/* 兼容旧入口：直接指向本站文件，不再走跳转中转 */
function winDownload(kind) {
  location.href = kind === 'installer' ? DL_LINKS.winSetup : DL_LINKS.winPortable;
}

window.__ovoBusy = (m, i) => busyCardShow(m, i);
window.__ovoOk = () => busyCardHide();
function modal(title, bodyHtml, footHtml) {
  closeModal();
  // 下载卡是浮在最上层的，会盖住弹窗底部的按钮：弹窗期间先收起来，关掉再放回
  const ac = document.getElementById('appCard');
  if (ac) { try { ac.dataset.prevDisplay = ac.style.display || ''; ac.style.display = 'none'; } catch (e) {} }
  const m = document.createElement('div'); m.className = 'mask';
  m.innerHTML = `<div class="modal"><h3>${title}</h3><div class="modal-body">${bodyHtml}</div><div class="modal-foot">${footHtml || '<button class="btn" onclick="closeModal()">关闭</button>'}</div></div>`;
  m.id = 'modal-root'; m.onclick = e => { if (e.target === m) closeModal(); };
  document.body.appendChild(m);
}
function closeModal() {
  const m = $('#modal-root'); if (m) m.remove();
  const ac = document.getElementById('appCard');
  if (ac && ac.dataset && ac.dataset.prevDisplay !== undefined) {
    try { ac.style.display = ac.dataset.prevDisplay; delete ac.dataset.prevDisplay; } catch (e) {}
  }
  if (typeof WEB_NOTICE !== 'undefined' && WEB_NOTICE) setTimeout(() => { try { renderWebNoticeCard(); } catch (e) {} }, 250);
}
function confirmBox(text, onYes) {
  modal('确认操作', `<p style="color:var(--ink2);line-height:1.7">${esc(text)}</p>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="cfmYes">确定</button>`);
  $('#cfmYes').onclick = () => { closeModal(); onYes(); };
}

/* 语言切换后：登录页与侧栏标签就地换语言 */
window.ZH_ONAPPLY = () => {
  try {
    const h = location.hash || '';
    if (document.querySelector('.auth') || h.indexOf('login') >= 0 || h.indexOf('register') >= 0) { renderAuth(); return; }
    $$('.rail-item[data-nav], .mnav-item[data-nav]').forEach(b => {
      const k = NKEY[b.dataset.nav];
      if (!k) return;
      const sp = b.querySelector('span');
      if (sp) sp.textContent = ZT(k, sp.textContent);
    });
  } catch (e) {}
};

/* ============ 登录页 ============ */
/* 内置备用地址留空：旧的那台（lumina2.gt.tc）已整站宕机，填进去只会让人白等。
   现在只认用户自己填过、并测试通过的地址。 */
const BACKUP_BUILTIN = '';
function authBakRoute(on) {
  const reg = (location.hash || '').indexOf('register') >= 0;
  if (on) location.hash = reg ? '#register-bak' : '#login-bak';
  else location.hash = reg ? '#register' : '#login';
}
function toggleAuthServer() {
  // 统一入口：不管当前在哪台，都打开同一个「切换服务器」弹窗，避免页面上出现好几个开关
  openBackupSwitch();
}
/* 登录页只留这一个入口：显示当前在用哪台，点一下弹出切换面板 */
function authServerBar() {
  const on = onBackupServer();
  let host = '';
  try { host = on ? (new URL(backupAddr())).host : ''; } catch (e) { host = backupAddr(); }
  return `<div class="auth-srv${on ? ' on' : ''}">
    <span class="auth-srv-t">${on ? '<i></i>备用服务器 · ' + escapeless(host) : '官方服务器'}</span>
    <button type="button" class="auth-srv-btn" onclick="openBackupSwitch()">切换</button>
  </div>`;
}
function renderAuth() {
  const h0 = (location.hash || '').replace('#', '');
  const isBak = /-bak$/.test(h0);
  // 手机直接打开 #login-bak 且以前配过备用地址：接上备用通道（没配过就按官方走）
  if (isBak && !onBackupServer()) {
    let saved = '';
    try { saved = localStorage.getItem('ovo_bk_url') || ''; } catch (e) {}
    if (saved) API.setBase(backupSaved());
  }
  /* 以“实际在用哪台”为准校正地址栏：表单标注和真正发出的请求必须是同一台，
     否则会出现“界面写着官方服务器，登录却发到备用服务器” */
  const baseOn = onBackupServer();
  const wantReg = h0.indexOf('register') >= 0;
  const want = baseOn ? (wantReg ? 'register-bak' : 'login-bak') : (wantReg ? 'register' : 'login');
  if (h0 !== want) { location.replace('#' + want); return; }
  // 登录页只留一个服务器入口：悬浮的「备用服务器」徽标在这里不显示
  try { const bb = document.getElementById('bkBadge'); if (bb) bb.remove(); } catch (e) {}
  const mode = wantReg ? 'register' : 'login';
  $('#app').innerHTML = `<div class="auth">
    <div class="auth-card">
      <div class="auth-logo"><img src="/ovo-icon.png?v=20261219f" alt="OVO"></div>
      <h1>OVO 聊天室</h1>
      <p class="sub">${ZT('auth_sub', '聊天 · 视频 · 论坛 · Web 版')}</p>
      <div class="tabs-auth">
        <button class="${mode === 'login' ? 'on' : ''}" onclick="location.hash='${baseOn ? '#login-bak' : '#login'}'">${ZT('auth_login', '登录')}</button>
        <button class="${mode === 'register' ? 'on' : ''}" onclick="location.hash='${baseOn ? '#register-bak' : '#register'}'">${ZT('auth_register', '注册')}</button>
      </div>
      <div id="authForm"></div>
      ${authServerBar()}
      <div class="auth-foot">© 2026 ovo-chatslo · Web 版<br>
        <span class="auth-by">${ZT('auth_by', '由 <a href="/zhihenkeji/">智恨网络科技</a> 出品')} ·
        <a href="/zhihenkeji/#apps">${ZT('auth_dl', '软件下载')}</a> ·
        <a href="/COVEPVP/">${ZT('auth_game', 'COVE PVP 官网')}</a></span></div>
    </div>
  </div>`;
  renderAuthForm(mode);
}
function renderAuthForm(mode) {
  const box = $('#authForm'); if (!box) return;
  if (mode === 'login') {
    const bakNow = onBackupServer();
    box.innerHTML = `<div class="field"><label>${ZT('auth_uid', '账号 ID / 邮箱')}</label><input id="aUid" placeholder="${ZT('auth_uid_ph', '输入官方账号 ID 或邮箱')}" value=""></div>
      <div class="field"><label>${ZT('auth_pwd', '密码')}</label><input id="aPwd" type="password" placeholder="${ZT('auth_pwd_ph', '输入密码')}" value=""></div>
      <div class="auth-err" id="authErr">${(() => { const t = Number(localStorage.getItem('ovo_kick_at') || 0); return (t && Date.now() - t < 10 * 60 * 1000) ? '登录状态刚刚失效（可能在其他设备登录），请重新登录' : ''; })()}</div>
      <button class="btn btn-primary btn-block" id="authSubmit">${ZT('auth_submit', '登 录')}</button>
      <div class="demo-tip">${bakNow ? '正在用 <b>备用服务器</b> 登录（独立账号，与官方不互通）' : ZT('auth_tip', '使用你的 <b>OVO 官方账号</b> 登录（与安卓 App 同一账号体系）')}</div>`;
    $('#authSubmit').onclick = async () => {
      const btn = $('#authSubmit'); btn.disabled = true; btn.textContent = '登录中…';
      window.__ovoAuthProgress = t => { try { if (btn && btn.disabled) btn.textContent = t || '登录中…'; } catch (e) {} };
      const r = await API.login($('#aUid').value.trim(), $('#aPwd').value);
      window.__ovoAuthProgress = null;
      btn.disabled = false; btn.textContent = '登 录';
      if (r.code === 200) { API.setAuth(r.data.token, r.data); secMarkWebLogin(); location.hash = '#chat'; await boot(); }
      else {
        const msg = (onBackupServer() ? '[备用服务器] ' : '') + (r.msg || '登录失败');
        const cert = /证书|拦截|拒绝/.test(String(r.msg || ''));
        $('#authErr').innerHTML = escapeless(msg)
          + (cert ? '<div class="auth-err-sub">地址栏若提示「证书不安全」，说明这个域名还没配好有效证书；也可以点下面的「切换」改用备用服务器。</div>' : '');
      }
    };
    $('#aPwd').onkeydown = e => { if (e.key === 'Enter') $('#authSubmit').click(); };
  } else if (onBackupServer()) {
    // 备用服务器：不要邮箱、不要验证码，注册即用；首个注册账号自动获得 UUID 1（官方账号）
    box.innerHTML = `<div class="field"><label>昵称</label><input id="rNick" placeholder="给自己起个昵称"></div>
      <div class="field"><label>密码（至少 3 位）</label><input id="rPwd" type="password" placeholder="设置密码"></div>
      <div class="auth-err" id="authErr"></div>
      <button class="btn btn-primary btn-block" id="authSubmit">注 册</button>
      <div class="demo-tip">备用服务器不需要邮箱。第一个注册的账号自动获得 <b>UUID 1</b>（官方账号位）。</div>`;
    $('#rPwd').onkeydown = e => { if (e.key === 'Enter') $('#authSubmit').click(); };
    $('#authSubmit').onclick = async () => {
      const nick = $('#rNick').value.trim(), pwd = $('#rPwd').value;
      if (nick.length < 2) { $('#authErr').textContent = '昵称至少 2 个字符'; return; }
      if (pwd.length < 3) { $('#authErr').textContent = '密码至少 3 位'; return; }
      const btn = $('#authSubmit'); btn.disabled = true; btn.textContent = '注册中…';
      const r = await API.register({ nickname: nick, password: pwd });
      btn.disabled = false; btn.textContent = '注 册';
      if (r.code === 200 && r.data.token) {
        API.setAuth(r.data.token, API.normUser(r.data.user || r.data));
        secMarkWebLogin(); toast('注册成功'); location.hash = '#chat'; await boot();
      } else $('#authErr').textContent = '[备用服务器] ' + (r.msg || '注册失败');
    };
  } else {
    box.innerHTML = `<div class="field"><label>邮箱</label><input id="rEmail" placeholder="用于接收验证码"></div>
      <div class="field"><label>邮箱验证码</label><div class="row"><input id="rCode" placeholder="6 位验证码" style="flex:1"><button class="btn btn-sm" id="rSendCode">获取验证码</button></div></div>
      <div class="field"><label>昵称</label><input id="rNick" placeholder="你的昵称"></div>
      <div class="field"><label>密码（至少 3 位）</label><input id="rPwd" type="password" placeholder="设置密码"></div>
      <div class="auth-err" id="authErr"></div>
      <button class="btn btn-primary btn-block" id="authSubmit">注 册</button>`;
    let codeTimer = null;
    $('#rSendCode').onclick = async () => {
      const email = $('#rEmail').value.trim();
      if (!email.includes('@')) { $('#authErr').textContent = '请先填写有效邮箱'; return; }
      const r = await API.emailCode(email);
      if (r.code === 200) {
        toast('验证码已发送，请查收邮箱');
        let s = 60; $('#rSendCode').disabled = true;
        codeTimer = setInterval(() => { $('#rSendCode').textContent = s + 's'; if (--s < 0) { clearInterval(codeTimer); $('#rSendCode').disabled = false; $('#rSendCode').textContent = '重新获取'; } }, 1000);
      } else $('#authErr').textContent = r.msg || '发送失败';
    };
    $('#authSubmit').onclick = async () => {
      const r = await API.register({ email: $('#rEmail').value.trim(), code: $('#rCode').value.trim(), nickname: $('#rNick').value.trim(), password: $('#rPwd').value });
      if (r.code === 200) {
        // 注册成功后官方可能直接返回 token，否则引导登录
        if (r.data.token) { API.setAuth(r.data.token, API.normUser(r.data.user || r.data)); secMarkWebLogin(); location.hash = '#chat'; boot(); }
        else { $('#authErr').style.color = 'var(--green)'; $('#authErr').textContent = '注册成功，请切换到登录页登录'; }
      } else $('#authErr').textContent = (onBackupServer() ? '[备用服务器] ' : '') + (r.msg || '注册失败');
    };
  }
}

/* ============ 主框架 ============ */
const NKEY = { chat: 'nav_chat', friends: 'nav_friends', groups: 'nav_groups', forum: 'nav_forum', checkin: 'nav_checkin', settings: 'nav_me', admin: 'nav_admin' };
const NAV = [
  { key: 'chat', icon: 'chat', label: ZT('nav_chat', '消息') },
  { key: 'friends', icon: 'friends', label: ZT('nav_friends', '好友') },
  { key: 'groups', icon: 'group', label: ZT('nav_groups', '群聊') },
  { key: 'forum', icon: 'forum', label: ZT('nav_forum', '论坛') },
  { key: 'checkin', icon: 'checkin', label: ZT('nav_checkin', '签到') },
  { key: 'settings', icon: 'settings', label: ZT('nav_me', '我的') },
];
function renderShell() {
  const me = API.getMe();
  const isAdmin = me.is_admin;
  const navs = [...NAV];
  if (isAdmin) navs.splice(7, 0, { key: 'admin', icon: 'admin', label: ZT('nav_admin', '管理') });
  $('#app').innerHTML = `<div class="shell" id="shell">
    <div class="rail" id="rail">
      <button class="rail-expand" onclick="toggleRail()" title="展开侧边栏">»</button>
      <div class="rail-top"><div class="rail-logo">O</div><button class="rail-toggle" onclick="toggleRail()" title="隐藏侧边栏">«</button></div>
      ${navs.map(n => `<button class="rail-item ${S.view === n.key ? 'on' : ''}" data-nav="${n.key}">${ICON[n.icon]}<span>${n.label}</span>${n.key === 'friends' ? '<i class="badge hidden" id="reqBadge"></i>' : ''}</button>`).join('')}
      <div class="rail-spacer"></div>
      <button class="rail-item rail-site" onclick="openSite('/zhihenkeji/')" title="智恨网络科技官网 · 公司与软件下载"><span class="rs-ic">🏢</span><span>智恨科技</span></button>
      <button class="rail-item rail-site" onclick="openSite('/COVEPVP/')" title="COVE PVP 游戏官网"><span class="rs-ic">🎮</span><span>COVE PVP</span></button>
      <img class="rail-me" src="${esc(me.avatar)}" title="${esc(me.nickname)}" onclick="go('settings')">
    </div>
    <nav class="mnav" id="mnav">${navs.map(n => `<button class="mnav-item ${S.view === n.key ? 'on' : ''}" data-nav="${n.key}">${ICON[n.icon]}<span>${n.label}</span>${n.key === 'friends' ? '<i class="badge hidden" id="reqBadgeM"></i>' : ''}</button>`).join('')}</nav>
    <div class="main-col"><button class="list-restore" onclick="toggleListPane(false)" title="显示侧边栏">${ICON.menu}</button><div id="stage"></div></div>
  </div>`;
  $$('[data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
  if (localStorage.getItem('ovo_rail') === 'hidden') document.body.classList.add('rail-collapsed');
  document.body.classList.toggle('list-hidden', localStorage.getItem('ovo_list_hidden') === '1');
  loadReqBadge();
}
function toggleListPane(hide) {
  const hid = hide === undefined ? !document.body.classList.contains('list-hidden') : !!hide;
  document.body.classList.toggle('list-hidden', hid);
  localStorage.setItem('ovo_list_hidden', hid ? '1' : '0');
  document.querySelectorAll('.side-hide').forEach(b => { b.title = hid ? '显示侧边栏' : '隐藏侧边栏'; });
}
function ensureSideControls() {
  document.querySelectorAll('.list-head').forEach(h => {
    if (h.querySelector('.side-hide')) return;
    const b = document.createElement('button');
    b.className = 'icon-btn side-hide';
    b.title = document.body.classList.contains('list-hidden') ? '显示侧边栏' : '隐藏侧边栏';
    b.innerHTML = ICON.menu;
    b.onclick = (e) => { e.stopPropagation(); toggleListPane(); };
    h.appendChild(b);
  });
}
function toggleRail() {
  const collapsed = document.body.classList.toggle('rail-collapsed');
  localStorage.setItem('ovo_rail', collapsed ? 'hidden' : 'shown');
}
let reqCount = 0;
function setReqBadges(n) {
  reqCount = n || 0;
  const txt = reqCount > 99 ? '99+' : String(reqCount);
  ['#reqBadge', '#reqBadgeM'].forEach(sel => {
    const b = $(sel); if (!b) return;
    b.classList.add('green');
    if (reqCount) { b.textContent = txt; b.classList.remove('hidden'); b.classList.add('pulse'); }
    else { b.classList.add('hidden'); b.classList.remove('pulse'); }
  });
  const dot = $('#reqTabDot');
  if (dot) { if (reqCount) { dot.textContent = txt; dot.classList.remove('hidden'); } else dot.classList.add('hidden'); }
  const mm = $('#mnav'); if (mm) mm.classList.toggle('has-req', !!reqCount);
}
function loadReqBadge() {
  API.friendReqs().then(r => {
    if (!r || r.code !== 200) { setReqBadges(0); return; }
    setReqBadges((r.data.list || []).length);
  }).catch(() => setReqBadges(0));
}
function go(view) {
  S.view = view;
  if (view !== 'chat') document.body.classList.remove('in-chat');
  $$('.rail-item, .mnav-item').forEach(b => b.classList.toggle('on', b.dataset.nav === view));
  renderView();
}
function renderView() {
  if (!$('#stage')) return;
  if (S.view === 'chat') renderChatView();
  else if (S.view === 'friends') renderFriendsView();
  else if (S.view === 'groups') renderGroupsView();
  else if (S.view === 'forum') renderForumView();
  else if (S.view === 'checkin') renderCheckinView();
  else if (S.view === 'admin') renderAdminView();
  else if (S.view === 'settings') renderSettingsView();
  else if (S.view === 'security') renderSecurityView();
  setTimeout(ensureSideControls, 60);
}

/* ============ 消息：会话 + 聊天 ============ */
let convData = [];
async function renderChatView(stage) {
  const me = API.getMe();
  stage = stage || $('#stage');
  if (!stage) return;
  stage.innerHTML = `<div class="list-pane" id="convPane">
      <div class="list-head"><h2>消息</h2>
        <div class="row"><button class="icon-btn" title="发起群聊" onclick="go('groups')">${ICON.plus}</button><button class="icon-btn" title="搜索用户" onclick="modalSearchUser()">${ICON.search}</button></div>
      </div>
      <div class="searchbar">${ICON.search}<input id="convSearch" placeholder="搜索会话" value="${esc(S.search)}"></div>
      <div class="list-scroll" id="convList"></div>
    </div>
    <div class="chat-pane" id="chatPane"></div>`;
  $('#convSearch').oninput = e => { S.search = e.target.value; renderConvList(); };
  const convTask = loadConversations();
  if (S.chatId) await Promise.all([convTask, openChat(S.chatType, S.chatId, true)]);
  else { await convTask; renderChatPlaceholder(); }
}
async function loadConversations() {
  const [frList, grList] = await Promise.all([cachedFriends(), cachedGroups()]);
  const list = [];
  (frList || []).forEach(u => list.push({ type: 'user', id: u.uid, name: u.nickname, avatar: u.avatar, sub: u.signature || '[消息]', time: 0, web: u.uid === 1 }));
  (grList || []).forEach(g => list.push({ type: 'group', id: g.gid, name: g.group_name, avatar: g.avatar, sub: g.notice || '群聊', time: 0 }));
  const sr = await API.stream(S.cursor);
  (sr.data.list || []).forEach(m => {
    const c = list.find(x => x.type === m.target_type && String(x.id) === String(m.target_type === 'group' ? m.target_id : (m.from == API.getMe().uid ? m.target_id : m.from)));
    if (c) { c.sub = (m.recalled ? '[消息已撤回]' : (m.type === 'text' ? m.content : ({ image: '[图片]', video: '[视频]', audio: '[语音]', voice: '[语音]', file: '[文件]', card: '[名片]' }[m.type] || '[消息]'))); c.time = m.time; c.raw = m; }
  });
  const P = pinsLoad();
  convData = list.sort((a, b) => {
    const ia = P.indexOf(pinKey(a.type, a.id)), ib = P.indexOf(pinKey(b.type, b.id));
    const pa = ia >= 0, pb = ib >= 0;
    if (pa !== pb) return pa ? -1 : 1;
    if (pa && pb) return ia - ib;
    return b.time - a.time;
  });
  renderConvList();
}
/* ---------- 置顶聊天（本地保存，群聊 / 好友私信都能置顶） ---------- */
function pinKey(type, id) { return type + ':' + String(id); }
function pinsLoad() {
  try { const a = JSON.parse(localStorage.getItem('ovo_pins') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function isPinned(type, id) { return pinsLoad().indexOf(pinKey(type, id)) >= 0; }
function togglePin(type, id) {
  const k = pinKey(type, id);
  const arr = pinsLoad();
  const i = arr.indexOf(k);
  if (i < 0) arr.unshift(k); else arr.splice(i, 1);
  try { localStorage.setItem('ovo_pins', JSON.stringify(arr)); } catch (e) {}
  sortConvData();
  renderConvList();
  toast(i < 0 ? '已置顶，会固定在最前面' : '已取消置顶');
}
function sortConvData() {
  const P = pinsLoad();
  convData.sort((a, b) => {
    const ia = P.indexOf(pinKey(a.type, a.id)), ib = P.indexOf(pinKey(b.type, b.id));
    const pa = ia >= 0, pb = ib >= 0;
    if (pa !== pb) return pa ? -1 : 1;
    if (pa && pb) return ia - ib;
    return (b.time || 0) - (a.time || 0);
  });
}
function pinMenu(type, id) {
  const on = isPinned(type, id);
  modal('会话操作',
    `<p class="muted small" style="line-height:1.7">${on ? '这个聊天已经置顶，会一直排在最前面。' : '置顶后，群聊或好友私信会固定排在最前面。'}</p>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="closeModal();togglePin('${type}','${id}')">${on ? '取消置顶' : '置顶聊天'}</button>`);
}
/* 长按 / 右键弹出置顶菜单；长按后抬手不再触发进入聊天 */
let convGestureBound = false, convSuppressUntil = 0;
function initConvGestures() {
  if (convGestureBound) return;
  convGestureBound = true;
  let timer = null, sx = 0, sy = 0;
  const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
  document.addEventListener('pointerdown', e => {
    const row = e.target && e.target.closest && e.target.closest('#convList .conv'); if (!row) return;
    sx = e.clientX; sy = e.clientY; cancel();
    timer = setTimeout(() => { timer = null; convSuppressUntil = Date.now() + 800; pinMenu(row.dataset.type, row.dataset.id); }, 520);
  });
  document.addEventListener('pointermove', e => { if (timer && (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10)) cancel(); });
  ['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, cancel));
  document.addEventListener('contextmenu', e => {
    const row = e.target && e.target.closest && e.target.closest('#convList .conv'); if (!row) return;
    e.preventDefault(); cancel(); convSuppressUntil = Date.now() + 800;
    pinMenu(row.dataset.type, row.dataset.id);
  });
  document.addEventListener('click', e => {
    if (Date.now() < convSuppressUntil && e.target && e.target.closest && e.target.closest('#convList')) {
      e.preventDefault(); e.stopPropagation();
    }
  }, true);
}
function renderConvList() {
  const el = $('#convList'); if (!el) return;
  const q = S.search.trim();
  const list = convData.filter(c => !q || c.name.includes(q));
  if (!list.length) { const h = `<div class="empty">${ICON.chat}<p>还没有会话，去好友或群聊页发起吧</p></div>`; if (el.dataset.sig !== h) { el.dataset.sig = h; el.innerHTML = h; } return; }
  const html = list.map(c => {
    const pin = isPinned(c.type, c.id);
    return `<div class="conv${pin ? ' pinned' : ''} ${S.chatType === c.type && String(S.chatId) === String(c.id) ? 'on' : ''}" data-type="${c.type}" data-id="${c.id}" onclick="openChat('${c.type}','${c.id}')">
      ${avatar({ avatar: c.avatar }, '')}
      <div class="conv-main"><div class="conv-top"><span class="conv-name">${pin ? '<span class="pin-ico">📌</span>' : ''}${esc(c.name)}${c.web ? '<span class="tag-web">站长</span>' : ''}</span><span class="conv-time">${c.time ? fmtTime(c.time) : ''}</span></div>
      <div class="conv-msg">${esc(c.sub)}</div></div>
      <button class="conv-pin${pin ? ' on' : ''}" title="${pin ? '取消置顶' : '置顶聊天'}" onclick="event.stopPropagation();togglePin('${c.type}','${c.id}')">${pin ? '📌' : '置顶'}</button>
    </div>`;
  }).join('');
  if (el.dataset.sig === html) return;   // 内容没变就不重画，列表不闪
  el.dataset.sig = html;
  el.innerHTML = html;
  initConvGestures();
}
function renderChatPlaceholder() {
  const pane = $('#chatPane'); if (!pane) return;
  pane.innerHTML = `<div class="content-pane"><div class="hero-empty" style="margin:auto"><div class="big">💬</div><h2 style="color:var(--ink)">OVO 聊天室</h2><p>选择一个会话开始聊天，或从好友 / 群聊页发起新对话</p></div></div>`;
}
function chatHeadHtml(info, type, id) {
  return `<div class="chat-head">
      <button class="icon-btn side-hide-desk" onclick="toggleListPane(true)" title="隐藏侧边栏">${ICON.menu}</button>
      <button class="icon-btn back-btn" onclick="backToList()" title="返回会话列表">${ICON.back}</button>
      ${avatar({ avatar: info.av }, 'sm', type === 'user' ? id : null)}
      <div class="info"><h3>${esc(info.title)}${info.web ? '<span class="tag-web">站长</span>' : ''}${info.role === 'owner' ? '<span class="chip gold">群主</span>' : info.role === 'admin' ? '<span class="chip brand">管理员</span>' : ''}</h3><p>${esc(info.sub || '')}</p></div>
      <button class="icon-btn fs-btn" onclick="toggleFullscreen()" title="全屏（隐藏浏览器地址栏）">${ICON.fs}</button>
      ${type === 'group' ? `<button class="icon-btn" onclick="openGroupInfo(${id})">${ICON.more}</button>` : `<button class="icon-btn" onclick="openFriendCard(${id})">${ICON.more}</button>`}
    </div>`;
}
function chatFootHtml(type, id) {
  return `<div class="chat-foot">
      <div class="toolbar">
        <button title="表情" onclick="toggleEmoji()">${ICON.emoji}</button>
        <button title="图片" onclick="sendImage('${type}','${id}')">${ICON.image}</button>
        <button title="视频" onclick="sendVideo('${type}','${id}')">${ICON.video}</button>
        <button title="发送好友名片" onclick="openCardPicker('${type}','${id}')">${ICON.card}</button>
        <button title="发送文件（文档、压缩包、视频等）" onclick="sendFile('${type}','${id}')">📎</button>
        <button title="群公告" onclick="${type === 'group' ? `openGroupInfo(${id})` : `toast('个人聊天')`}">${ICON.more}</button>
      </div>
      <div class="quote-bar hidden" id="quoteBar"><div class="qb-body"><b id="qbName"></b><span id="qbText"></span></div><button class="qb-x" onclick="clearQuote()" title="取消引用">×</button></div>
      <div class="composer"><textarea id="msgInput" placeholder="发消息…"></textarea><button class="send-btn" onclick="doSend()">发送</button></div>
      <div class="emoji-pop hidden" id="emojiPop"></div>
    </div>`;
}
async function openChat(type, id, keepScroll) {
  stopVoiceIfAny();
  try { stopVoicePlay(); } catch (e) {}
  document.body.classList.add('in-chat');
  try { ensureFsExit(); } catch (e) {}
  S.chatType = type; S.chatId = id;
  $$('.conv').forEach(c => c.classList.remove('on'));
  const pane = $('#chatPane');
  if (!pane) return;

  // ① 先用本地已有信息立刻画出头部与骨架，肉眼 0 等待
  const known = (typeof convData !== 'undefined' ? convData : []).find(c => c.type === type && String(c.id) === String(id)) || {};
  const knownSub = (known.sub && !['[消息]', '群聊', ''].includes(String(known.sub))) ? known.sub : '正在加载…';
  let info = { title: known.name || (type === 'group' ? '群聊' : '用户 ' + id), sub: knownSub, av: known.avatar || '', role: '', web: type === 'user' && id == 1 };
  pane.innerHTML = chatHeadHtml(info, type, id) +
    `<div class="chat-body" id="msgBody"><div class="chat-loading"><span class="ring"></span><p>正在加载消息…</p></div></div>` +
    chatFootHtml(type, id);
  const cp = $('#convPane'); if (cp) cp.classList.add('hide');
  const input = $('#msgInput');
  if (input) input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };
  buildEmoji();

  // ② 资料与消息并行拉取
  const infoTask = (async () => {
    if (type === 'group') {
      let g = null;
      try { g = await cachedGroupInfo(id); } catch (e) {}
      if (!g || !g.group_name) { try { g = (await API.groupInfo(id)).data; } catch (e) {} }
      g = g || {};
      if (g.group_name || g.member_count) {
        info = { title: g.group_name || info.title, av: g.avatar || info.av, role: g.my_role || '', sub: `${g.member_count || 0} 位成员` + (g.notice ? ' · ' + g.notice : ''), web: false };
        refreshChatHead(info, type, id);
      }
    } else {
      try {
        const u = (await API.friendCard(id)).data;
        if (u && (u.nickname || u.avatar)) {
          info = { ...info, title: u.nickname || info.title, av: u.avatar || info.av, sub: u.signature || info.sub, web: id == 1 };
          refreshChatHead(info, type, id);
        }
      } catch (e) {}
    }
  })();

  await Promise.all([infoTask, loadMessages()]);
  const mb = $('#msgBody');
  if (keepScroll) watchChatScroll(mb); else settleToLatest(mb);
}
function refreshChatHead(info, type, id) {
  const old = document.querySelector('#chatPane .chat-head');
  if (!old) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = chatHeadHtml(info, type, id);
  old.replaceWith(tmp.firstElementChild);
}
function backToList() { stopVoiceIfAny(); try { stopVoicePlay(); } catch (e) {} S.chatId = null; document.body.classList.remove('in-chat'); try { ensureFsExit(); } catch (e) {} renderChatView(); const cp = $('#convPane'); if (cp) cp.classList.remove('hide'); }
function buildEmoji() {
  const set = ['😀','😂','🥰','😍','😎','🤔','😭','😡','👍','👎','👏','🙏','💪','🎉','❤️','🔥','✨','🌈','☀️','🌙','🍔','☕','🎮','💯'];
  $('#emojiPop').innerHTML = set.map(e => `<button onclick="insertEmoji('${e}')">${e}</button>`).join('');
}
function insertEmoji(e) { const i = $('#msgInput'); i.value += e; i.focus(); }
function toggleEmoji() { $('#emojiPop').classList.toggle('hidden'); }
function doSend() {
  const i = $('#msgInput'), text = i.value.trim(); if (!text) return;
  const extra = quoteField();
  i.value = ''; clearQuote();
  API.sendMsg(S.chatType, S.chatId, 'text', text, extra).then(r => { if (r.code === 200) { appendLocalMsg(r.data); } else toast(r.msg); });
}
/* ============ 引用（回复）============ */
const MSGMAP = {};
const QUOTE = { cur: null };
function cacheMsgs(list) { (list || []).forEach(m => { if (m && m.id != null) MSGMAP[String(m.id)] = m; }); }
function msgLabel(m) {
  const t = m.type || m.msg_type || 'text';
  if (t === 'text') return String(m.content || '');
  if (t === 'image') return '[图片]';
  if (t === 'audio' || t === 'voice') return '[语音]';
  if (t === 'video') return '[视频]';
  if (t === 'file') { const f = fileMeta(m); return '[文件]' + (f.name && f.name !== '文件' ? ' ' + f.name : ''); }
  if (t === 'card') return `[名片] ${(m.card && (m.card.name || m.card.nickname)) || ''}`.trim();
  return '[消息]';
}
function ellipsis(str, n) { const t = String(str || '').replace(/\s+/g, ' '); return t.length > n ? t.slice(0, n) + '…' : t; }
function setQuote(id) {
  const m = MSGMAP[String(id)];
  if (!m) return;
  const me = API.getMe() || {};
  const mine = m.from == me.uid || m.from_uid == me.uid;
  QUOTE.cur = { id: String(id), name: mine ? (me.nickname || '我') : (m.nickname || '对方'), text: ellipsis(msgLabel(m) || '[消息]', 60) };
  const bar = $('#quoteBar'); if (bar) {
    bar.classList.remove('hidden');
    $('#qbName').textContent = '引用 ' + QUOTE.cur.name + '：';
    $('#qbText').textContent = QUOTE.cur.text;
  }
  const inp = $('#msgInput'); if (inp) inp.focus();
}
function clearQuote() {
  QUOTE.cur = null;
  const bar = $('#quoteBar'); if (bar) bar.classList.add('hidden');
}
function quoteField() { return QUOTE.cur ? { quote: JSON.stringify(QUOTE.cur) } : {}; }
function quoteOf(m) {
  let q = m.quote;
  if (!q) return null;
  if (typeof q === 'string') { try { q = JSON.parse(q); } catch (e) { return null; } }
  if (!q || typeof q !== 'object' || (!q.text && !q.name)) return null;
  return q;
}
function quoteHtml(q) {
  if (!q) return '';
  return `<div class="msg-quote" onclick="event.stopPropagation();jumpToMsg('${esc(String(q.id || ''))}')"><b>${esc(q.name || '')}</b><span>${esc(q.text || '')}</span></div>`;
}
function isRecalled(m) {
  if (!m) return false;
  if (m.recalled || m.is_recalled || m.deleted || m.revoked) return true;
  const c = typeof m.content === 'string' ? m.content.trim() : '';
  return /^\[?(该)?消息已撤回\]?$/.test(c);
}
function recallLabel(m) {
  const t = m.type || m.msg_type || '';
  const map = { image: '[图片]', audio: '[语音]', voice: '[语音]', video: '[视频]', file: '[文件]', card: '[名片]' };
  return (map[t] || '消息') + ' 已撤回';
}
function jumpToMsg(id) {
  if (!id) return;
  const el = document.querySelector(`[data-mid="${id}"]`);
  if (!el) { toast('原消息已不在当前列表'); return; }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('msg-flash');
  setTimeout(() => el.classList.remove('msg-flash'), 1200);
}

/* ============ 语音消息：点一下开始，再点一下发送 ============ */
const REC = { mr: null, chunks: [], t0: 0, timer: null, btn: null, stream: null };
function recSupported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
function pickMime() {
  const cands = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
  for (const c of cands) { try { if (MediaRecorder.isTypeSupported(c)) return c; } catch (e) {} }
  return '';
}
function recUI(on) {
  const btn = REC.btn; if (btn) { btn.classList.toggle('rec', on); btn.title = on ? '录音中，点一下结束并发送' : '点一下开始录音，再点一下发送'; }
  let chip = document.getElementById('recChip');
  if (on) {
    if (!chip) { chip = document.createElement('div'); chip.id = 'recChip'; chip.className = 'rec-chip'; chip.innerHTML = '<i></i><span>0″</span>　点麦克风发送'; document.body.appendChild(chip); }
  } else if (chip) chip.remove();
}
const VOICE_SEND_ENABLED = false;   // 语音发送功能已下架（接收与播放保留）
async function toggleVoice(btn) {
  if (!VOICE_SEND_ENABLED) { toast('语音发送功能已下架'); return; }
  if (REC.mr && REC.mr.state === 'recording') { try { REC.mr.stop(); } catch (e) {} return; }
  if (!S.chatId) { toast('请先选择一个会话'); return; }
  if (!recSupported()) { toast('当前浏览器不支持录音，请用 Chrome / Safari 最新版并确保是 HTTPS'); return; }
  REC.btn = btn;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mime = pickMime();
    const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    REC.stream = stream; REC.chunks = []; REC.t0 = Date.now(); REC.mr = mr;
    REC.ctx = { type: S.chatType, id: S.chatId }; REC.finishing = false;
    mr.ondataavailable = e => { if (e.data && e.data.size) REC.chunks.push(e.data); };
    mr.onstop = () => finishVoice();
    mr.start(200); recUI(true);
    REC.timer = setInterval(() => {
      const s = Math.floor((Date.now() - REC.t0) / 1000);
      const t = document.querySelector('#recChip span'); if (t) t.textContent = s + '″';
      if (s >= 60) { try { mr.stop(); } catch (e) {} }
    }, 200);
  } catch (e) {
    recUI(false);
    const n = (e && e.name) || '';
    const tip = n === 'NotAllowedError' || n === 'SecurityError' ? '麦克风权限被拒绝：请在浏览器地址栏左侧的「锁」图标里允许麦克风，或到系统设置里给浏览器开麦克风权限'
      : (n === 'NotFoundError' || n === 'DevicesNotFoundError' || /device not found/i.test(String(e && e.message))) ? '没有检测到麦克风（这个设备/浏览器没有可用的录音设备）'
      : n === 'NotReadableError' ? '麦克风被其他程序占用了，关掉录音/通话软件后再试'
      : ('无法录音：' + ((e && e.message) || '未知错误'));
    toast(tip);
    REC.mr = null; REC.chunks = []; REC.stream = null;
  }
}
async function finishVoice() {
  if (REC.finishing) return;
  REC.finishing = true;
  clearInterval(REC.timer);
  const { mr, chunks, t0, stream, ctx } = REC;
  REC.mr = null; REC.chunks = []; REC.stream = null;
  if (stream) stream.getTracks().forEach(t => t.stop());
  recUI(false);
  const dur = Math.max(1, Math.round((Date.now() - t0) / 1000));
  const mime = (mr && mr.mimeType) || 'audio/webm';
  const blob = new Blob(chunks, { type: mime });
  if (!blob.size) { REC.finishing = false; toast('没有录到声音，请检查麦克风后重试'); return; }
  // 录音期间切了会话：直接丢弃，避免把语音发到别的聊天里
  if (ctx && (ctx.id !== S.chatId || ctx.type !== S.chatType)) {
    REC.finishing = false; toast('已取消发送（录音时切换了会话）'); return;
  }
  toast('正在发送语音…');
  const ext = /mp4|m4a|aac/.test(mime) ? 'm4a' : 'weba';
  const up = await API.upload(blob, 'voice-' + Date.now() + '.' + ext);
  if (up.code !== 200) { REC.finishing = false; toast('语音上传失败：' + (up.msg || '')); return; }
  const url = up.data.url || up.data.path || '';
  if (!url) { REC.finishing = false; toast('语音上传失败：服务器没有返回地址'); return; }
  const audio = { url, duration: dur };
  const r = await API.sendMsg(S.chatType, S.chatId, 'audio', '[语音]', Object.assign({ audio, duration: dur }, quoteField()));
  if (r.code !== 200) { REC.finishing = false; toast('发送失败：' + (r.msg || '')); return; }
  appendLocalMsg(Object.assign({}, r.data, { type: 'audio', msg_type: 'audio', content: '[语音]', audio, audio_url: url, duration: dur }));
  clearQuote(); REC.finishing = false; toast('语音已发送');
}
/* 语音：兼容三种存法 —— audio:{url,duration} / voice:"url" / content:"url" */
function audioUrl(m) {
  const cands = [
    m.audio_url,
    (m.audio && (m.audio.url || m.audio.path || m.audio.src)),
    m.voice, m.voice_url, m.audio_src,
    typeof m.audio === 'string' ? m.audio : '',
    m.content,
  ];
  for (const c of cands) {
    if (typeof c === 'string' && /^(\/data\/uploads\/|https?:\/\/)/.test(c.trim())) return c.trim();
  }
  return '';
}
function audioDur(m) {
  const d = Number((m.audio && m.audio.duration) || m.duration || m.audio_duration || 0);
  return isFinite(d) && d > 0 ? Math.round(d) : 0;
}
function stopVoiceIfAny() { if (REC.mr && REC.mr.state === 'recording') { try { REC.mr.stop(); } catch (e) {} } }
const VPLAY = { el: null, a: null };
function stopVoicePlay() {
  if (VPLAY.a) { try { VPLAY.a.pause(); } catch (e) {} }
  if (VPLAY.el) {
    VPLAY.el.classList.remove('playing');
    const p = VPLAY.el.querySelector('.play'); if (p) p.textContent = '▶';
  }
  VPLAY.el = null; VPLAY.a = null;
  if (S.pendingChatRender && S.view === 'chat') { S.pendingChatRender = false; setTimeout(() => { try { loadMessages(); } catch (e) {} }, 0); }
}
const VOICE_MIME = { m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm', weba: 'audio/webm', amr: 'audio/amr', caf: 'audio/x-caf', slk: 'audio/silk' };
/* 兜底播放：把音频取成 blob 再播，绕开「服务器给的 MIME 不对 / 直链被拦」导致的播放失败 */
async function voiceBlobPlay(el, src) {
  try {
    const r = await fetch(src, { cache: 'force-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const raw = await r.blob();
    if (!raw.size) throw new Error('空文件');
    const ext = (String(src).match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i) || [])[1];
    const mime = (raw.type && raw.type !== 'application/octet-stream') ? raw.type : (VOICE_MIME[String(ext || '').toLowerCase()] || 'audio/mp4');
    const url = URL.createObjectURL(new Blob([raw], { type: mime }));
    const a = new Audio();
    a.src = url; a.playsInline = true; a.setAttribute('playsinline', '');
    const old = VPLAY.a; if (old) { try { old.pause(); } catch (e) {} }
    VPLAY.a = a; VPLAY.el = el;
    el.classList.add('playing');
    const p = el.querySelector('.play'); if (p) p.textContent = '⏸';
    a.onended = () => { stopVoicePlay(); URL.revokeObjectURL(url); };
    a.onerror = () => { stopVoicePlay(); URL.revokeObjectURL(url); toast('这段语音用了浏览器不支持的编码（常见于 AMR/丝绢），建议在手机 App 里播放'); };
    await a.play();
    return true;
  } catch (e) {
    stopVoicePlay();
    toast('这段语音无法播放：' + (e && e.message ? e.message : '地址失效或格式不支持'));
    return false;
  }
}
function restoreVoiceUI() {
  if (!VPLAY.a || !VPLAY.mid) return;
  const b = document.querySelector('[data-mid="' + VPLAY.mid + '"] .msg-audio');
  if (!b) return;
  VPLAY.el = b;
  b.classList.add('playing');
  const p = b.querySelector('.play');
  if (p) p.textContent = VPLAY.a.paused ? '▶' : '⏸';
}
function playVoice(el) {
  const raw = el.getAttribute('data-src');
  if (!raw || raw === '[语音]') { toast('这条语音没有地址，可能是老版本发出的'); return; }
  // 同一段再点一下 = 暂停 / 继续
  if (VPLAY.el === el && VPLAY.a) {
    if (VPLAY.a.paused) { VPLAY.a.play().catch(() => stopVoicePlay()); const p = el.querySelector('.play'); if (p) p.textContent = '⏸'; }
    else { VPLAY.a.pause(); const p = el.querySelector('.play'); if (p) p.textContent = '▶'; }
    return;
  }
  stopVoicePlay();
  const src = viewHref(raw);
  const a = new Audio();
  a.preload = 'auto';
  a.playsInline = true;
  a.setAttribute('playsinline', '');
  a.src = src;
  VPLAY.el = el; VPLAY.a = a;
  const row = el.closest && el.closest('.msg-row');
  VPLAY.mid = row ? row.getAttribute('data-mid') : '';
  el.classList.add('playing');
  const p0 = el.querySelector('.play'); if (p0) p0.textContent = '⏸';
  a.onended = () => stopVoicePlay();
  a.onerror = () => {
    if (el.dataset.fb !== '1') { el.dataset.fb = '1'; stopVoicePlay(); voiceBlobPlay(el, src); return; }
    stopVoicePlay(); toast('这段语音无法播放（格式不支持或地址已失效）');
  };
  const pr = a.play();
  if (pr && pr.catch) pr.catch(err => {
    const msg = String((err && err.name) || '');
    if (/NotAllowed/i.test(msg)) {
      // 浏览器要求必须有真实点击才出声：保留已加载好的音频，提示再点一下即可继续
      try { a.pause(); } catch (e) {}
      el.classList.remove('playing');
      const p1 = el.querySelector('.play'); if (p1) p1.textContent = '▶';
      toast('再点一次就能播放（浏览器要求点击后才允许出声）');
      return;
    }
    if (/NotSupported|NotImplemented/i.test(msg) && el.dataset.fb !== '1') {
      el.dataset.fb = '1';
      stopVoicePlay();
      voiceBlobPlay(el, src);
      return;
    }
    stopVoicePlay();
    toast('播放失败，请检查网络或语音格式');
  });
}
// 大图先压缩再传：安卓手机照片动辄 4~8MB，压到 1MB 内可以绕开各种拦截
function compressImage(file, maxSide = 1600, quality = 0.85) {
  return new Promise((resolve) => {
    try {
      const rd = new FileReader();
      rd.onerror = () => resolve(file);
      rd.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(file);
        img.onload = () => {
          try {
            let w = img.width, h = img.height;
            const k = Math.min(1, maxSide / Math.max(w, h));
            w = Math.round(w * k); h = Math.round(h * k);
            const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            cv.getContext('2d').drawImage(img, 0, 0, w, h);
            cv.toBlob(b => resolve(b && b.size < file.size ? b : file), 'image/jpeg', quality);
          } catch (e) { resolve(file); }
        };
        img.src = rd.result;
      };
      rd.readAsDataURL(file);
    } catch (e) { resolve(file); }
  });
}
function sendImage(type, id) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => { let f = inp.files[0]; if (!f) return; toast('上传中…');
    if (/^image\//.test(f.type) && f.size > 1200 * 1024 && !/gif/i.test(f.type)) { toast('图片较大，正在压缩…'); f = await compressImage(f); }
    const r = await API.upload(f, f.name); if (r.code === 200) { const s = await API.sendMsg(type, id, 'image', '[图片]', Object.assign({ image: r.data.url }, quoteField())); appendLocalMsg(Object.assign({}, s.data, { image: r.data.url })); clearQuote(); toast('已发送'); } else toast('上传失败：' + (r.msg || '请重试')); };
  inp.click();
}
/* 渲染签名：只跟“消息本身”有关（不含相对时间），避免轮询每分钟把整块 DOM 重画 */
function msgSig(list) {
  return list.map(m => [m.id, m.type || m.msg_type, m.edited ? 1 : 0, m.recalled || m.recall ? 1 : 0,
    typeof m.content === 'string' ? m.content.length + ':' + String(m.content).slice(-24) : '',
    (m.audio && m.audio.url) ? 1 : 0, (m.image || m.img) ? 1 : 0, (m.video || m.video_url) ? 1 : 0].join('~')).join('|');
}
async function loadMessages() {
  const body = $('#msgBody'); if (!body) return;
  const key = S.chatType + ':' + S.chatId;
  if (!body.querySelector('.msg-row')) body.innerHTML = `<div class="chat-loading"><span class="ring"></span><p>正在加载消息…</p></div>`;
  const r = await API.getMsg(S.chatType, S.chatId, 0);
  if (!body.isConnected) return;
  // 请求期间切换了会话：结果作废，避免把上一个会话的消息画到新会话里
  if (key !== S.chatType + ':' + S.chatId) return;
  let list = r.data.list || [];
  if (!list.length) { body.dataset.sig = key + '|empty'; body.innerHTML = `<div class="empty" style="margin:auto">还没有消息，打个招呼吧</div>`; return; }
  const MAX = 250;
  const trimmed = list.length > MAX ? list.slice(-MAX) : list;
  cacheMsgs(list);
  // 官方把“安全等级过低”的提示当消息/公告发过来时，自动弹解封页
  if (S.chatType === 'group') trimmed.slice(-30).forEach(m => { if (typeof m.content === 'string') scanRestricted(m.content); });
  const sig = key + '|' + msgSig(trimmed) + '|' + (list.length > MAX ? MAX : 0);
  if (body.dataset.sig === sig) return;              // 没变化：一个字节都不动，界面不会闪
  const ids = trimmed.map(m => m.id).join(',');
  const prevIds = body.dataset.ids || '';
  const prevCnt = parseInt(body.dataset.cnt || '0', 10);
  // 只多了新消息：追加到末尾，不重画整块（不闪、不跳、不打断正在播的语音）
  const canAppend = body.dataset.key === key && !!prevIds && ids.indexOf(prevIds + ',') === 0 && trimmed.length > prevCnt;
  if (canAppend) {
    body.insertAdjacentHTML('beforeend', trimmed.slice(prevCnt).map(msgBubble).join(''));
  } else {
    body.innerHTML = (list.length > MAX ? `<div class="more-hint">仅显示最近 ${MAX} 条消息</div>` : '') + trimmed.map(msgBubble).join('');
  }
  body.dataset.key = key;
  body.dataset.ids = ids;
  body.dataset.cnt = String(trimmed.length);
  body.dataset.sig = sig;
  hydrateLinkCards(body);
  restoreVoiceUI();
  if (S.stickBottom) pinBottom(body, true);
}
const isAddr = v => typeof v === 'string' && /^(\/data\/uploads\/|https?:\/\/)/.test(v.trim());
// 手机端发来的图片：content 是 "[图片]"，地址在 image 字段；老版本则直接把地址放 content
function mediaUrl(m, kind) {
  const cands = kind === 'video'
    ? [m.video, m.video_url, m.content]
    : [m.image, m.img, m.image_url, m.content];
  for (const c of cands) {
    if (isAddr(c)) return c.trim();
    if (c && typeof c === 'object') {
      const u = c.url || c.path || c.src;
      if (isAddr(u)) return u.trim();
    }
  }
  return '';
}
function imgRetry(img) {
  if (!img || img.dataset.retried) return;
  img.dataset.retried = '1';
  const src = img.getAttribute('src') || '';
  img.src = src + (src.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now();
}
function msgBubble(m) {
  const me = API.getMe(); const mine = m.from == me.uid || m.from_uid == me.uid;
  let inner;
  if (isRecalled(m)) inner = `<div class="msg-recall">${esc(recallLabel(m))}</div>`;
  else if (m.type === 'image' || m.msg_type === 'image') {
    const u = mediaUrl(m, 'image');
    inner = u
      ? `<span class="img-wrap"><img class="msg-img" src="${esc(viewHref(u))}" alt="图片" decoding="async" onclick="openFile('${esc(u)}','${esc('图片.' + (extOf(u) || 'jpg'))}')" onload="this.classList.add('ok');var w=this.parentNode;if(w)w.classList.add('ok')" onerror="imgRetry(this)"></span>`
      : `<div class="msg-bubble muted">[图片已失效]</div>`;
    if (u) inner = `<div class="msg-bubble img-bubble">${inner}</div>`;
  }
  else if (m.type === 'video' || m.msg_type === 'video') {
    const u = mediaUrl(m, 'video');
    inner = u
      ? `<div class="vid-wrap"><video class="msg-video" src="${esc(viewHref(u))}" controls playsinline preload="metadata" onerror="this.parentNode.classList.add('dead')"></video><button class="vid-open" title="新窗口打开" onclick="event.stopPropagation();openFile('${esc(u)}','${esc('视频.' + (extOf(u) || 'mp4'))}')">↗</button><div class="vid-dead">视频加载失败，点右上角在新窗口打开</div></div>`
      : `<div class="msg-bubble muted">[视频已失效]</div>`;
    if (u) inner = `<div class="msg-bubble img-bubble">${inner}</div>`;
  }
  else if (m.type === 'audio' || m.type === 'voice' || m.msg_type === 'audio' || m.msg_type === 'voice') {
    const au = audioUrl(m), ad = audioDur(m);
    inner = au
      ? `<div class="msg-audio" data-src="${esc(au)}" onclick="playVoice(this)" style="min-width:${Math.min(210, 84 + ad * 6)}px"><span class="play">▶</span><span class="vlen">${ad ? ad + '″' : '语音'}</span><i class="vwave"><b></b><b></b><b></b></i></div>`
      : `<div class="msg-bubble muted">[语音已失效]</div>`;
  }
  else if (m.type === 'file' || m.msg_type === 'file') inner = fileBubble(m);
  else if (m.type === 'card' || m.msg_type === 'card') inner = cardBubble(m);
  else {
    const lk = pickLink(m.content);
    inner = lk
      ? `<div class="msg-lc">${lcCardHtml(lk.url, lk.rest)}</div>`
      : `<div class="msg-bubble">${renderText(m.content)}</div>`;
  }
  return `<div class="msg-row ${mine ? 'me' : ''}" data-mid="${m.id}">
    ${avatar({ avatar: m.avatar }, 'msg-avatar', mine ? null : (m.from ?? m.from_uid))}
    <div class="msg-col">${!mine && m.nickname ? `<span class="msg-sender">${esc(m.nickname)}${m.from == 1 ? '<span class="tag-web">站长</span>' : ''}</span>` : ''}
      ${isRecalled(m) ? '' : quoteHtml(quoteOf(m))}
      ${inner}
      <div class="msg-actions"><button onclick="setQuote('${m.id}')">引用</button>${mine ? `<button onclick="editMsg('${m.id}')">修改</button><button onclick="recallMsg('${m.id}')">撤回</button>` : ''}<button onclick="openShare('${m.id}')">转发</button></div>
      <span class="msg-time">${fmtTime(m.time)}</span>
    </div></div>`;
}
/* ============ 转发分享：生成短链，选应用复制到剪贴板 ============ */
function shareLinkOf(m) {
  const id = String(m.id || '');
  if (!id) return location.origin + '/';
  if (m.gid) return location.origin + '/' + id + '?g=' + m.gid;
  const me = API.getMe() || {};
  const peer = String(m.from) === String(me.uid) ? (m.to || m.target_id) : (m.from || m.from_uid);
  return location.origin + '/' + id + '?u=' + (peer || '');
}
function copyText(txt) {
  return new Promise(resolve => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(() => resolve(true)).catch(() => resolve(fallbackCopy(txt))); return; }
    } catch (e) {}
    resolve(fallbackCopy(txt));
  });
}
function fallbackCopy(txt) {
  try {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}
const SHARE_APPS = [
  { k: 'wechat', n: '微信', ic: '💬', c: '#2fbf59' },
  { k: 'qq', n: 'QQ', ic: '🐧', c: '#2f8ee0' },
  { k: 'ding', n: '钉钉', ic: '📌', c: '#2f7ee0' },
  { k: 'weibo', n: '微博', ic: '🌐', c: '#e6703a' },
  { k: 'browser', n: '浏览器', ic: '🧭', c: '#5b8def' },
  { k: 'copy', n: '复制链接', ic: '🔗', c: '#6b7684' },
];
function openShare(id) {
  const m = MSGMAP[String(id)];
  if (!m) { toast('消息还不完整，稍后再试'); return; }
  const link = shareLinkOf(m);
  const apps = SHARE_APPS.map(a => `<button class="share-app" onclick="doShare('${esc(String(id))}','${a.k}')">
      <span class="sa-ic" style="background:${a.c}">${a.ic}</span><span>${a.n}</span></button>`).join('');
  modal('转发这条消息',
    `<p class="muted small" style="line-height:1.7;margin-bottom:10px">选择要发到哪里。会先把链接复制到剪贴板，粘贴给对方即可打开；对方看到的是这条消息本身。</p>
     <div class="share-grid">${apps}</div>
     <div class="share-link"><span>${esc(link)}</span><button class="btn btn-sm" onclick="doShare('${esc(String(id))}','copy')">复制</button></div>`,
    `<button class="btn" onclick="closeModal()">取消</button>`);
}
async function doShare(id, app) {
  const m = MSGMAP[String(id)] || {};
  const link = shareLinkOf(m);
  const name = (SHARE_APPS.find(a => a.k === app) || {}).n || '应用';
  if (app === 'system' && navigator.share) {
    try { await navigator.share({ title: 'OVO 消息', text: '来自 OVO 聊天室的消息', url: link }); closeModal(); return; } catch (e) {}
  }
  const ok = await copyText(link);
  closeModal();
  if (!ok) { modal('复制链接', `<p class="small">自动复制被浏览器拦住了，长按选中复制：</p><p class="share-link"><span>${esc(link)}</span></p>`, '<button class="btn btn-primary" onclick="closeModal()">关闭</button>'); return; }
  toast(app === 'copy' ? '链接已复制' : `链接已复制，打开${name}粘贴发送即可`);
}

/* ============ 文件消息：在线查看 + 下载 ============ */
function fileMeta(m) {
  let f = m.file || m.file_info || m.fileInfo || null;
  if (typeof f === 'string') { try { f = JSON.parse(f); } catch (e) { f = null; } }
  f = f || {};
  const c = typeof m.content === 'string' ? m.content : '';
  const isUrl = v => /^(\/data\/uploads\/|https?:\/\/)/.test(v);
  let url = f.url || f.path || '';
  if (!url && isUrl(c)) url = c;
  let name = f.name || f.filename || '';
  if (!name) { const t = c.replace(/^\[文件\]\s*/, ''); if (t && !isUrl(t)) name = t; }
  if (!name && url) name = decodeURIComponent(url.split('?')[0].split('/').pop() || '文件');
  return { url, name: name || '文件', size: Number(f.size || f.bytes || 0), mime: f.mime || f.type || '' };
}
const fmtSize = b => !b ? '' : b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const extOf = n => (String(n || '').split('?')[0].split('.').pop() || '').toLowerCase();
function fileIcon(n) {
  const e = extOf(n);
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'heic'].includes(e)) return '🖼️';
  if (['mp4', 'mov', 'mkv', 'webm', 'avi', '3gp', 'm4v'].includes(e)) return '🎬';
  if (['mp3', 'm4a', 'wav', 'aac', 'ogg', 'flac', 'opus'].includes(e)) return '🎵';
  if (e === 'pdf') return '📕';
  if (['doc', 'docx'].includes(e)) return '📄';
  if (['xls', 'xlsx', 'csv'].includes(e)) return '📊';
  if (['ppt', 'pptx'].includes(e)) return '📽️';
  if (['zip', 'rar', '7z', 'gz', 'tar'].includes(e)) return '🗜️';
  if (e === 'apk') return '🤖';
  return '📎';
}
function fileKind(n, mime) {
  const e = extOf(n), mt = String(mime || '');
  if (/^image\//.test(mt) || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'].includes(e)) return 'image';
  if (/^video\//.test(mt) || ['mp4', 'mov', 'mkv', 'webm', 'm4v', '3gp'].includes(e)) return 'video';
  if (/^audio\//.test(mt) || ['mp3', 'm4a', 'wav', 'aac', 'ogg', 'flac', 'opus'].includes(e)) return 'audio';
  if (/^text\//.test(mt) || ['txt', 'log', 'md', 'json', 'csv', 'xml', 'html', 'htm', 'js', 'css', 'ini', 'conf', 'yml', 'yaml', 'java', 'py', 'c', 'cpp', 'h', 'sql', 'sh'].includes(e)) return 'text';
  if (e === 'pdf' || mt === 'application/pdf') return 'pdf';
  return 'other';
}
function fileBubble(m) {
  const f = fileMeta(m);
  if (!f.url) return `<div class="msg-file dead" onclick="toast('这条文件消息没有文件地址')"><span class="fi">📎</span><div class="fmeta"><b>${esc(f.name)}</b><small>文件地址缺失</small></div></div>`;
  return `<div class="msg-file" onclick="openFile('${esc(f.url)}','${esc(f.name)}')">
    <span class="fi">${fileIcon(f.name)}</span>
    <div class="fmeta"><b>${esc(f.name)}</b><small>${fmtSize(f.size) ? fmtSize(f.size) + ' · ' : ''}点击查看</small></div>
    <button class="fdl" onclick="event.stopPropagation();downloadFile('${esc(f.url)}','${esc(f.name)}')">下载</button>
  </div>`;
}
function cardBubble(m) {
  let c = m.card; if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = null; } } c = c || {};
  const isGroup = c.kind === 'group';
  const cid = c.uid ?? c.id;
  const name = c.name || (typeof m.content === 'string' ? m.content.replace(/^\[名片\]\s*/, '') : (isGroup ? '群名片' : '个人名片'));
  const desc = c.desc || '';
  const act = cid == null ? '' : (isGroup ? `onclick="openChat('group',${cid})"` : `onclick="openUserCard(event,${cid})"`);
  return `<div class="msg-card" ${act}>
      <div class="mc-top">${avatar({ avatar: c.avatar || '' }, 'sm')}
        <div class="mc-meta"><b>${esc(name)}</b><span class="small muted">${isGroup ? '群聊 · 点击进入' : '个人名片 · 点击查看资料'}</span></div></div>
      ${desc ? `<div class="small muted mc-desc">${esc(desc)}</div>` : ''}
    </div>`;
}
function dlHref(url, name) {
  const q = 'dl=1&n=' + encodeURIComponent(name || 'file');
  const m = String(url).match(/^\/data\/uploads\/([^?#]+)/);
  if (m) return '/api/__img?p=' + encodeURIComponent(m[1]) + '&' + q;
  return url + (url.includes('?') ? '&' : '?') + q;
}
// 媒体预览：把 /data/uploads/x 转成 /api/__img?p=x（带正确 MIME，音频/视频才放得出来）
function viewHref(url) {
  const s = String(url || '');
  const m = s.match(/^\/data\/uploads\/([^?#]+)/);
  if (m) return '/api/__img?p=' + encodeURIComponent(m[1]);
  return s;
}
const MIME_BY_EXT = {
  txt: 'text/plain', log: 'text/plain', md: 'text/markdown', json: 'application/json',
  csv: 'text/csv', xml: 'text/xml', html: 'text/html', htm: 'text/html', js: 'text/javascript', css: 'text/css',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif', heic: 'image/heic',
  mp4: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm', m4v: 'video/mp4', '3gp': 'video/3gpp',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac', opus: 'audio/opus',
  pdf: 'application/pdf', zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
  apk: 'application/vnd.android.package-archive',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const mimeForName = n => MIME_BY_EXT[extOf(n)] || '';
function saveBlob(blob, name) {
  const want = mimeForName(name);
  // 官方文件直链的 Content-Type 恒为 application/json，安卓下载器会据此把文件改名成 .json
  const fixed = want && blob.type !== want ? new Blob([blob], { type: want }) : blob;
  const o = URL.createObjectURL(fixed);
  const a = document.createElement('a');
  a.href = o; a.download = name || 'file'; a.rel = 'noopener';
  document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(o); }, 5000);
}
async function downloadFile(url, name) {
  const fname = name || '文件';
  toast('开始下载：' + fname);
  const direct = (typeof API.directUrl === 'function') ? API.directUrl(url) : '';
  if (direct) {
    try {
      const r = await fetch(direct, { mode: 'cors' });
      if (r.ok) { saveBlob(await r.blob(), fname); return; }
    } catch (e) { /* 直链失败，退回本站代理 */ }
  }
  const a = document.createElement('a');
  a.href = dlHref(url, fname); a.download = fname; a.rel = 'noopener';
  document.body.appendChild(a); a.click();
  setTimeout(() => a.remove(), 1500);
}
// 预览用：优先拿直链 blob（不经过函数转发，大图也不超时）
async function blobPreview(url, tag, name) {
  const direct = (typeof API.directUrl === 'function') ? API.directUrl(url) : '';
  const tryList = direct ? [direct, viewHref(url)] : [viewHref(url)];
  for (const src of tryList) {
    try {
      const r = await fetch(src, { mode: 'cors' });
      if (!r.ok) continue;
      const b = await r.blob();
      return URL.createObjectURL(b);
    } catch (e) { /* next */ }
  }
  return url;
}
function openFile(url, name) {
  const kind = fileKind(name, '');
  const body = (html) => `<div class="file-prev">${html}</div>`;
  const dlBtn = `<button class="btn btn-primary" onclick="downloadFile('${esc(url)}','${esc(name)}')">下载到本地</button>`;
  const failHint = '加载失败或文件已失效，已自动为你下载';
  let html = '';
  const vurl = viewHref(url);
  if (kind === 'image') html = body(`<img id="imgPrev" src="${esc(vurl)}" alt="" onerror="downloadFile('${esc(url)}','${esc(name)}')">`);
  else if (kind === 'video') html = body(`<video src="${esc(vurl)}" controls playsinline preload="metadata" onerror="downloadFile('${esc(url)}','${esc(name)}')"></video>`);
  else if (kind === 'audio') html = body(`<audio src="${esc(vurl)}" controls preload="metadata" style="width:100%" onerror="downloadFile('${esc(url)}','${esc(name)}')"></audio>`);
  else if (kind === 'pdf') html = body(`<iframe class="pdf-frame" src="${esc(vurl)}" title="${esc(name)}"></iframe>`);
  else if (kind === 'text') html = body(`<pre class="txt-prev" id="txtPrev">加载中…</pre>`);
  else html = body(`<div class="pf-none"><div style="font-size:44px">${fileIcon(name)}</div><p class="muted">这类文件（${esc(extOf(name) || '未知格式')}）浏览器无法直接预览，已开始下载，请在本地打开。</p></div>`);
  modal(name || '文件', html, `${dlBtn}<button class="btn" onclick="closeModal()">关闭</button>`);
  if (kind === 'other') downloadFile(url, name);
  if (kind === 'image') blobPreview(url, '#imgPrev', name).then(src => { const el = $('#imgPrev'); if (el && src) el.src = src; }).catch(() => {});
  if (kind === 'text') {
    const tsrc = (typeof API.directUrl === 'function' && API.directUrl(url)) || url;
    fetch(tsrc, { mode: 'cors' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(t => { const el = $('#txtPrev'); if (el) el.textContent = t.length > 200000 ? t.slice(0, 200000) + '\n\n…（内容过长，已截断，完整内容请下载）' : t; })
      .catch(() => {
        const el = $('#txtPrev'); if (el) el.innerHTML = '<span class="muted">' + failHint + '</span>';
        downloadFile(url, name);
      });
  }
}
function myUid() {
  const me = API.getMe() || {};
  return Number(me.uid ?? me.id ?? me.user_id ?? 0);
}
function isSelfUid(uid) {
  const a = Number(uid), b = myUid();
  return !!b && a === b;
}
async function openUserCard(ev, uid) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (uid === undefined || uid === null) return;
  modal('个人名片', `<div id="ucBody"><p class="muted small">加载中…</p></div>`, `<button class="btn" onclick="closeModal()">关闭</button>`);
  let u = null;
  try { const r = await API.friendCard(uid); if (r && r.code === 200) u = r.data; } catch (e) {}
  if (!u) { try { const all = await API.users(''); u = (all.data.list || []).find(x => x.uid == uid); } catch (e) {} }
  u = u || { uid, nickname: '用户 ' + uid, avatar: '', signature: '' };
  const me = API.getMe() || {};
  const targetUid = Number(u.uid ?? u.id ?? uid);
  const isMe = isSelfUid(targetUid) || isSelfUid(uid);
  let isFriend = false;
  if (!isMe) { try { const fr = await API.friends(); isFriend = (fr.data.list || []).some(x => String(x.uid) === String(uid)); } catch (e) {} }
  const box = $('#ucBody'); if (!box) return;
  box.innerHTML = `<div class="pf-card">
      <div class="pf-top">${avatar(u, 'lg')}
        <div class="pf-name"><h3>${esc(u.nickname)}${u.uid == 1 ? '<span class="tag-web">站长</span>' : ''}</h3>
          <p class="muted small">UID ${esc(u.uid ?? uid)} ${u.online ? '<span class="pf-on">· 在线</span>' : '· 离线'}</p></div>
      </div>
      <p class="pf-sign">${esc(u.signature || '这个人很懒，什么都没写')}</p>
      <div class="pf-actions">
        ${isMe ? '<span class="muted small">这是你自己的名片</span>' : `<button class="btn btn-primary" onclick="startChatWith(${targetUid},'${esc(u.nickname)}','${esc(u.avatar)}');closeModal()">发消息</button>`}
        ${isMe ? '<button class="btn" disabled id="pfSelf">不能加自己</button>' : (isFriend ? '<button class="btn" disabled>已是好友</button>' : '<button class="btn" id="pfAdd">加好友</button>')}
        ${isMe ? '' : `<button class="btn danger" onclick="blockUser(${targetUid});closeModal()">拉黑</button>`}
      </div>
    </div>`;
  const addBtn = $('#pfAdd');
  if (addBtn) addBtn.onclick = async () => {
    if (isSelfUid(uid)) { addBtn.disabled = true; addBtn.textContent = '不能加自己'; toast('这是你自己，不能加自己为好友'); return; }
    addBtn.disabled = true; addBtn.textContent = '发送中…';
    const r = await API.friendReq(uid, '你好，我是 ' + (me.nickname || ''));
    if (r.code === 200) { addBtn.textContent = '已发送请求'; toast('好友请求已发送'); loadReqBadge(); }
    else { addBtn.disabled = false; addBtn.textContent = '加好友'; toast(r.msg || '发送失败'); }
  };
}
async function openCardPicker(type, id) {
  modal('发送好友名片', `<div class="field"><input id="cpKw" placeholder="搜索好友昵称"></div><div id="cpList" class="mt12"><p class="muted small">加载中…</p></div>`, `<button class="btn" onclick="closeModal()">取消</button>`);
  let list = [];
  try { list = await cachedFriends() || []; } catch (e) {}
  const box = $('#cpList'); if (!box) return;
  const draw = (kw) => {
    const arr = list.filter(u => !isSelfUid(u.uid)).filter(u => !kw || String(u.nickname || '').includes(kw) || String(u.uid).includes(kw));
    box.innerHTML = arr.length
      ? arr.slice(0, 60).map(u => `<div class="friend-row">${avatar(u, 'sm')}<div class="meta"><h4>${esc(u.nickname)}</h4><p>UID ${esc(u.uid)}</p></div>
          <button class="btn btn-sm btn-primary" onclick="sendCardTo('${type}','${id}',${u.uid})">发送</button></div>`).join('')
      : `<p class="muted small">${list.length ? '没有匹配的好友' : '还没有好友，先去通讯录添加'}</p>`;
  };
  draw('');
  const kw = $('#cpKw'); if (kw) kw.oninput = () => draw(kw.value.trim());
}
async function sendCardTo(type, id, uid) {
  let u = null;
  try { const r = await API.friendCard(uid); if (r && r.code === 200) u = r.data; } catch (e) {}
  if (!u) { try { const a = await API.users(''); u = (a.data.list || []).find(x => String(x.uid) === String(uid)); } catch (e) {} }
  u = u || { uid, nickname: '用户 ' + uid, avatar: '', signature: '' };
  const card = { kind: 'user', id: u.uid ?? uid, uid: u.uid ?? uid, name: u.nickname || ('用户 ' + uid), avatar: u.avatar || '', desc: u.signature || '' };
  const content = '[名片] ' + card.name;
  const s = await API.sendMsg(type, id, 'card', content, Object.assign({ card }, quoteField()));
  if (s.code === 200) {
    appendLocalMsg(Object.assign({}, s.data, { type: 'card', msg_type: 'card', content, card }));
    clearQuote(); toast('名片已发送'); closeModal();
  } else toast(s.msg || '发送失败');
}
/* ============ 上传进度提示 ============ */
function upProgShow(title) {
  let el = document.getElementById('upProg');
  if (!el) {
    el = document.createElement('div');
    el.id = 'upProg'; el.className = 'up-prog';
    el.innerHTML = '<div class="up-row"><span class="up-title"></span><b class="up-pct">0%</b></div><div class="up-bar"><i></i></div><div class="up-tip">请不要关闭页面</div>';
    document.body.appendChild(el);
  }
  el.querySelector('.up-title').textContent = title || '正在上传';
  el.querySelector('.up-pct').textContent = '0%';
  el.querySelector('.up-bar i').style.width = '0%';
  el.classList.add('on');
}
function upProgSet(p) {
  const el = document.getElementById('upProg'); if (!el) return;
  const pct = Math.max(0, Math.min(100, Math.round((p || 0) * 100)));
  el.querySelector('.up-pct').textContent = pct + '%';
  el.querySelector('.up-bar i').style.width = pct + '%';
}
function upProgHide() {
  const el = document.getElementById('upProg');
  if (el) { el.classList.remove('on'); setTimeout(() => { try { el.remove(); } catch (e) {} }, 320); }
}
function sendVideo(type, id) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'video/*';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const isVid = /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|3gp|mkv|avi)$/i.test(f.name);
    if (!isVid) return toast('请选择视频文件');
    if (f.size > 100 * 1024 * 1024) return toast('视频不能超过 100MB');
    if (f.size > 60 * 1024 * 1024) toast('视频较大，上传会比较久');
    upProgShow('正在上传视频');
    const r = await API.upload(f, f.name, { timeout: 240000, onprogress: p => upProgSet(p) });
    if (r.code !== 200 || !r.data || !r.data.url) {
      upProgHide();
      return toast(r.code === 401 ? '登录状态已失效，请退出后重新登录再发' : ('视频上传失败：' + (r.msg || '请重试')));
    }
    const url = r.data.url;
    upProgShow('正在发送视频'); upProgSet(1);
    const s = await API.sendMsg(type, id, 'video', '[视频]', Object.assign({ video: url }, quoteField()));
    upProgHide();
    if (s.code === 200) {
      appendLocalMsg(Object.assign({}, s.data, { type: 'video', msg_type: 'video', content: '[视频]', video: url }));
      clearQuote(); toast('视频已发送');
    } else toast(s.msg || '发送失败');
  };
  inp.click();
}
function sendFile(type, id) {
  const inp = document.createElement('input'); inp.type = 'file';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 100 * 1024 * 1024) return toast('文件不能超过 100MB');
    toast('上传中…');
    const r = await API.upload(f, f.name);
    if (r.code !== 200 || !r.data || !r.data.url) return toast(r.code === 401 ? '登录状态已失效，请退出后重新登录再发' : ('上传失败：' + (r.msg || '请重试')));
    const info = { url: r.data.url, name: f.name, size: f.size, mime: f.type || 'application/octet-stream' };
    const s = await API.sendMsg(type, id, 'file', '[文件] ' + f.name, Object.assign({ file: info }, quoteField()));
    if (s.code === 200) { appendLocalMsg(Object.assign({}, s.data, { type: 'file', msg_type: 'file', content: '[文件] ' + f.name, file: info })); clearQuote(); toast('已发送'); }
    else toast(s.msg || '发送失败');
  };
  inp.click();
}


const LINK_RE = /(?:(?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|cn|net|org|top|xyz|xin|io|me|cc|tv|info|site|online|app|dev|link|club|shop|vip|fun|pro|tech|icu|buzz|wiki|ai|gg|so|to|co|la|hk|tw|jp|us|uk|eu|ru|in)\b(?:\/[^\s<>"']*)?)/gi;
function linkifyEsc(s) {
  return s.replace(LINK_RE, (m) => {
    let trail = '';
    const mm = m.match(/[.,;:!?、。，；：！？)\]】」』]+$/);
    if (mm) { trail = mm[0]; m = m.slice(0, -trail.length); }
    if (!m || m.length < 4) return m + trail;
    const href = /^https?:\/\//i.test(m) ? m : 'http://' + m.replace(/^\/\//, '');
    return `<a class="msg-link" href="${href}" target="_blank" rel="noopener noreferrer nofollow" onclick="event.stopPropagation()">${m}</a>` + trail;
  });
}
function renderText(t) {
  const plain = esc(t);
  if (plain.length > 300) return plain.slice(0, 300) + `<span class="msg-fold" onclick="this.parentElement.innerHTML='${plain.replace(/'/g, "\\'")}'">… 全文</span>`;
  return linkifyEsc(plain);
}
/* ============ 链接卡片（发送网页链接时自动变成卡片） ============ */
const LC = { cache: {}, pending: {} };
try { LC.cache = JSON.parse(localStorage.getItem('ovo_lc') || '{}') || {}; } catch (e) { LC.cache = {}; }
function lcSave() {
  try {
    const keys = Object.keys(LC.cache);
    if (keys.length > 300) keys.slice(0, keys.length - 300).forEach(k => delete LC.cache[k]);
    localStorage.setItem('ovo_lc', JSON.stringify(LC.cache));
  } catch (e) {}
}
function lcHost(u) {
  try { return new URL(/^https?:\/\//i.test(u) ? u : 'http://' + u).host.replace(/^www\./, ''); }
  catch (e) { return String(u || '').replace(/^https?:\/\//i, '').split('/')[0]; }
}
function lcAbs(u) { return /^https?:\/\//i.test(u) ? u : 'http://' + String(u).replace(/^\/\//, ''); }
const LC_SKIP = /\.(png|jpe?g|gif|webp|bmp|svg|mp4|mov|mp3|m4a|wav|aac|zip|rar|7z|apk|pdf|docx?|xlsx?|pptx?|txt)([?#]|$)/i;
function pickLink(text) {
  const s = String(text || '');
  const m = s.match(LINK_RE);
  if (!m) return null;
  let raw = m[0].replace(/[.,;:!?、。，；：！？)\]】」』]+$/, '');
  if (LC_SKIP.test(raw)) return null;
  const url = lcAbs(raw);
  const rest = s.replace(m[0], '').replace(/\s+/g, ' ').trim();
  return { url, rest: rest.length > 120 ? rest.slice(0, 120) + '…' : rest };
}
function lcCardHtml(url, rest) {
  const host = lcHost(url);
  const hit = lcGet(url);
  const title = hit && hit.title ? hit.title : host;
  const desc = hit ? (hit.desc || '点击打开链接') : '正在识别链接…';
  const icon = hit && hit.icon ? hit.icon : '';
  return `<a class="lc-card" data-url="${esc(url)}" href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow" onclick="event.stopPropagation()">
      <div class="lc-main">
        <div class="lc-title">${esc(title)}</div>
        <div class="lc-desc">${esc(desc)}</div>
        <div class="lc-url">${esc(host)}</div>
      </div>
      <div class="lc-thumb">${icon ? `<img src="${esc(icon)}" alt="" onerror="this.parentNode.textContent='🔗'">` : '🔗'}</div>
    </a>` + (rest ? `<div class="lc-cap">${renderText(rest)}</div>` : '');
}
function lcApply(el, m) {
  if (!el || !m) return;
  const t = el.querySelector('.lc-title'), d = el.querySelector('.lc-desc'), u = el.querySelector('.lc-url'), th = el.querySelector('.lc-thumb');
  if (t && m.title) t.textContent = m.title;
  if (d) d.textContent = m.desc || '点击打开链接';
  if (u && m.url) u.textContent = lcHost(m.url);
  if (th && m.icon && !th.querySelector('img')) {
    const img = document.createElement('img');
    img.src = m.icon; img.alt = ''; img.onerror = () => { th.textContent = '🔗'; };
    th.textContent = ''; th.appendChild(img);
  }
}
const LC_TTL = 3 * 24 * 3600 * 1000;
function lcGet(url) { const v = LC.cache[url]; if (!v) return null; if (v.ts && Date.now() - v.ts > LC_TTL) { delete LC.cache[url]; return null; } return v; }
function lcFetch(url) {
  const cached = lcGet(url);
  if (cached) return Promise.resolve(cached);
  if (LC.pending[url]) return LC.pending[url];
  LC.pending[url] = API.linkMeta(url).then(j => {
    const m = (j && j.ok) ? j : null;
    if (m) { m.ts = Date.now(); LC.cache[url] = m; lcSave(); }
    delete LC.pending[url];
    return m;
  }).catch(() => { delete LC.pending[url]; return null; });
  return LC.pending[url];
}
function hydrateLinkCards(root) {
  const scope = root || document;
  scope.querySelectorAll('.lc-card[data-url]').forEach(el => {
    if (el.dataset.hyd) return;
    el.dataset.hyd = '1';
    const url = el.dataset.url;
    const hit = lcGet(url);
    if (hit) lcApply(el, hit);
    else lcFetch(url).then(m => {
      if (m) return lcApply(el, m);
      // 识别不到网页内容：标题退回域名，并提示这是可点的链接
      const t = el.querySelector('.lc-title'), d = el.querySelector('.lc-desc'), u = el.querySelector('.lc-url');
      if (t) t.textContent = lcHost(url);
      if (d) d.textContent = '点击打开链接';
      if (u) u.textContent = url.replace(/^https?:\/\//i, '');
    });
  });
}
function appendLocalMsg(m) {
  const body = $('#msgBody'); if (!body) return;
  const empty = body.querySelector('.empty'); if (empty) empty.remove();
  cacheMsgs([m]);
  body.insertAdjacentHTML('beforeend', msgBubble({ ...m, from: m.from, nickname: API.getMe().nickname, avatar: API.getMe().avatar }));
  hydrateLinkCards(body);
  restoreVoiceUI();
  pinBottom(body, true);
  // 同步增量渲染的游标：避免下一次轮询把整块消息重画一遍
  if (m.id) {
    body.dataset.ids = (body.dataset.ids ? body.dataset.ids + ',' : '') + m.id;
    body.dataset.cnt = String((parseInt(body.dataset.cnt || '0', 10) || 0) + 1);
  }
  S.cursor = Math.max(S.cursor, m.id || 0);
}
function recallMsg(id) { confirmBox('确定撤回这条消息？', async () => { const r = await API.recall(id); if (r.code === 200) { const el = $(`[data-mid="${id}"] .msg-col`); if (el) { const mm = MSGMAP[String(id)] || {}; el.innerHTML = `<div class="msg-recall">${esc(recallLabel(mm))}</div>`; } } else toast(r.msg); }); }
function editMsg(id) {
  modal('修改消息', `<div class="field"><label>新内容</label><input id="editTxt" value=""></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="editOk">保存</button>`);
  $('#editOk').onclick = async () => { const r = await API.editMsg(id, $('#editTxt').value); if (r.code === 200) { closeModal(); loadMessages(); } else toast(r.msg); };
}

/* 后续页面在 app2.js 中 */

/* ============ 好友 / 通讯录 ============ */
let friendTab = 'friends';
async function renderFriendsView() {
  const stage = $('#stage');
  stage.innerHTML = `<div class="list-pane" id="friendPane">
      <div class="list-head"><h2>通讯录</h2>
        <div class="row"><button class="icon-btn" title="添加好友" onclick="modalSearchUser()">${ICON.plus}</button></div>
      </div>
      <div class="seg">
        <button class="${friendTab === 'friends' ? 'on' : ''}" onclick="friendTab='friends';renderFriendsView()">好友</button>
        <button class="${friendTab === 'reqs' ? 'on' : ''}" onclick="friendTab='reqs';renderFriendsView()">好友请求<span class="tab-count hidden" id="reqTabDot"></span></button>
        <button class="${friendTab === 'blocks' ? 'on' : ''}" onclick="friendTab='blocks';renderFriendsView()">黑名单</button>
      </div>
      <div class="list-scroll" id="friendList"></div>
    </div>
    <div class="content-pane" id="friendDetail"><div class="hero-empty" style="margin:auto"><div class="big">👥</div><p>选择一位好友查看资料或发起聊天</p></div></div>`;
  const el = $('#friendList');
  if (friendTab === 'friends') {
    const raw = await cachedFriends(); const list = (raw || []).filter(u => !isSelfUid(u.uid));
    el.innerHTML = list.length ? `<div class="section-title">我的好友 · ${list.length}</div>` + list.map(u => `<div class="friend-row" onclick="startChatWith(${u.uid},'${esc(u.nickname)}','${esc(u.avatar || '')}')">
        ${avatar(u, '')}<div class="meta"><h4>${esc(u.nickname)}${u.uid === 1 ? '<span class="tag-web">站长</span>' : ''}</h4><p>${esc(u.signature || '这个人很安静')}</p></div>
        ${u.online ? '<i class="online-dot"></i>' : ''}
        <button class="icon-btn" title="查看资料" onclick="event.stopPropagation();openFriendCard(${u.uid})">${ICON.more}</button></div>`).join('') : `<div class="empty">还没有好友，点右上角添加</div>`;
  } else if (friendTab === 'reqs') {
    const r = await API.friendReqs(); const list = r.data.list || [];
    el.innerHTML = list.length ? list.map(q => `<div class="friend-row">
        ${avatar(q.fromUser || {}, '')}<div class="meta"><h4>${esc(q.fromUser?.nickname || '用户 ' + q.from)}</h4><p>${esc(q.msg || '请求加你为好友')}</p></div>
        <button class="btn btn-sm" onclick="event.stopPropagation();acceptReq(${q.id},${q.from})">接受</button>
        <button class="btn btn-sm" onclick="event.stopPropagation();rejectReq(${q.id},${q.from})">拒绝</button></div>`).join('') : `<div class="empty">没有新的好友请求</div>`;
  } else {
    const r = await API.blocks(); const list = r.data.list || [];
    el.innerHTML = list.length ? list.map(u => `<div class="friend-row">${avatar(u, '')}<div class="meta"><h4>${esc(u.nickname)}</h4><p>已拉黑</p></div><button class="btn btn-sm" onclick="unblock(${u.uid})">解除</button></div>`).join('') : `<div class="empty">黑名单为空</div>`;
  }
}
async function acceptReq(id, from) { const r = await API.friendAccept(id, from); invalidateChatCache(); toast(r.msg || '已接受'); loadReqBadge(); renderFriendsView(); }
async function rejectReq(id, from) { const r = await API.friendReject(id, from); invalidateChatCache(); toast(r.msg); loadReqBadge(); renderFriendsView(); }
async function unblock(uid) { const r = await API.unblock(uid); toast(r.msg); renderFriendsView(); }
function openFriendCard(uid) {
  API.users('').then(async r => {
    let u = (r.data.list || []).find(x => x.uid == uid);
    if (!u) { const p = await API.profile(); u = p.data.uid == uid ? p.data : { uid, nickname: '用户 ' + uid, avatar: '' }; }
    const isMe = u.uid == API.getMe().uid;
    const detail = $('#friendDetail'); if (!detail) return;
    detail.innerHTML = `<div class="content-scroll" style="max-width:640px;margin:0 auto">
      <div class="card" style="text-align:center;padding:32px">
        ${avatar(u, 'lg')}<h2 style="margin-top:14px;font-size:22px">${esc(u.nickname)}${u.uid === 1 ? '<span class="tag-web">站长</span>' : ''}</h2>
        <p class="muted mt8">UID: ${u.uid}</p>
        <p class="mt16" style="color:var(--ink2)">${esc(u.signature || '这个人很懒，什么都没写')}</p>
        <div class="row" style="justify-content:center;gap:10px;margin-top:18px">
          ${isMe ? '' : `<button class="btn btn-primary" onclick="startChatWith(${u.uid},'${esc(u.nickname)}','${esc(u.avatar)}')">发消息</button>`}
          ${isMe ? '' : `<button class="btn" onclick="blockUser(${u.uid})">拉黑</button>`}
        </div>
      </div></div>`;
  });
}
function startChatWith(uid, name, av) {
  uid = Number(uid);
  if (!convData.find(c => c.type === 'user' && String(c.id) === String(uid))) {
    convData.unshift({ type: 'user', id: uid, name: name || ('用户 ' + uid), avatar: av || '', sub: '[消息]', time: Date.now() });
  }
  S.chatType = 'user'; S.chatId = uid;
  if (S.view === 'chat') { renderChatView(); } else { go('chat'); }
}
async function blockUser(uid) { const r = await API.block(uid); toast(r.msg); }
function modalSearchUser() {
  modal('添加好友 / 搜索用户', `<div class="field"><label>输入昵称或 UID 搜索</label><input id="suKw" placeholder="输入关键词"></div><div id="suResult" class="mt12"></div>`,
    `<button class="btn" onclick="closeModal()">关闭</button>`);
  let seq = 0;
  const doSearch = async () => {
    const my = ++seq;
    const box = $('#suResult'); if (!box) return;
    const kw = $('#suKw').value.trim();
    const r = await API.users(kw);
    if (my !== seq || !$('#suResult')) return;
    const list = (r.data && r.data.list) || [];
    if (r.code !== 200 && !list.length) { box.innerHTML = `<p class="muted small">搜索失败：${esc(r.msg || '请稍后重试')}</p>`; return; }
    if (!list.length) { box.innerHTML = `<p class="muted small">没有匹配的用户</p>`; return; }
    box.innerHTML = `<div class="section-title">${kw ? '搜索结果' : '全部用户'} · ${list.length}</div>` + list.slice(0, 50).map(u => `<div class="friend-row">${avatar(u, '')}<div class="meta"><h4>${esc(u.nickname)}</h4><p>UID: ${u.uid}</p></div><button class="btn btn-sm" onclick="sendFriendReq(${u.uid})">加好友</button></div>`).join('') + (list.length > 50 ? '<p class="muted small">仅显示前 50 条，继续输入关键词缩小范围</p>' : '');
  };
  let t = null;
  $('#suKw').oninput = () => { clearTimeout(t); t = setTimeout(doSearch, 220); };
  doSearch();
}
async function sendFriendReq(uid) { if (isSelfUid(uid)) { toast('这是你自己，不能加自己为好友'); return; } const r = await API.friendReq(uid, '你好，加个好友'); toast(r.msg); loadReqBadge(); }

/* ============ 群聊 ============ */
async function renderGroupsView() {
  const stage = $('#stage');
  stage.innerHTML = `<div class="list-pane" id="groupPane">
      <div class="list-head"><h2>群聊</h2><button class="icon-btn" title="创建群聊" onclick="modalCreateGroup()">${ICON.plus}</button></div>
      <div class="searchbar">${ICON.search}<input id="grpSearch" placeholder="搜索群聊"></div>
      <div class="list-scroll" id="groupList"></div>
    </div>
    <div class="content-pane" id="groupDetail"><div class="hero-empty" style="margin:auto"><div class="big">👥</div><p>选择一个群聊查看资料或发起聊天</p></div></div>`;
  $('#grpSearch').oninput = e => renderGroupList(e.target.value);
  const r = await API.groups();
  window._groups = r.data.list || [];
  renderGroupList('');
}
function renderGroupList(q) {
  const el = $('#groupList'); if (!el) return;
  const list = (window._groups || []).filter(g => !q || g.group_name.includes(q));
  el.innerHTML = list.length ? list.map(g => `<div class="conv" onclick="openGroupInfo(${g.gid})">${avatar(g, '')}
      <div class="conv-main"><div class="conv-top"><span class="conv-name">${esc(g.group_name)}</span></div><div class="conv-msg">${g.member_count} 位成员 · ${esc(g.notice || '暂无公告')}</div></div></div>`).join('') : `<div class="empty">还没有群聊，点右上角创建</div>`;
}
function modalCreateGroup() {
  modal('创建群聊', `<div class="field"><label>群名称</label><input id="gName" placeholder="给群取个名字"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="gCreate">创建</button>`);
  $('#gCreate').onclick = async () => { const r = await API.groupCreate($('#gName').value.trim() || '新群聊'); if (r.code === 200) { closeModal(); toast(r.msg); renderGroupsView(); } else toast(r.msg); };
}
async function openGroupInfo(gid) {
  const [gi, gm] = await Promise.all([API.groupInfo(gid), API.groupMembers(gid)]);
  const g = gi.data, members = gm.data.list || [];
  const isOwner = g.my_role === 'owner', canManage = isOwner || g.my_role === 'admin';
  const detail = $('#groupDetail') || $('#stage');
  const roleLabel = g.my_role === 'owner' ? '群主' : g.my_role === 'admin' ? '管理员' : '普通成员';
  detail.innerHTML = `<div class="content-scroll" style="max-width:760px;margin:0 auto">
    <div class="card">
      <div class="row">${avatar(g, 'lg')}<div><h2 style="font-size:20px">${esc(g.group_name)}</h2><p class="muted small">群号 ${g.gid} · 你是${roleLabel}</p></div></div>
      <div class="card mt16" style="background:var(--panel2)"><div class="between"><b>群公告</b>${canManage ? `<button class="btn btn-sm" onclick="editNotice(${g.gid})">编辑</button>` : ''}</div><p class="muted mt8">${esc(g.notice || '暂无公告')}</p></div>
      <div class="row mt16" style="gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="startChatWithGroup(${g.gid},'${esc(g.group_name)}','${esc(g.avatar)}')">发消息</button>
        ${!isOwner && !g.i_am_kicked ? `<button class="btn" onclick="quitGroup(${g.gid})">退群</button>` : ''}
        ${isOwner ? `<button class="btn danger" onclick="dissolveGroup(${g.gid})">解散群</button>` : ''}
        <button class="btn" onclick="modalInvite(${g.gid})">邀请好友</button>
      </div>
    </div>
    <div class="section-title">群成员 · ${members.length}</div>
    <div class="card">
      ${members.map(m => `<div class="member-row">${avatar(m, '', m.uid)}<div class="meta"><h4>${esc(m.nickname)}${m.uid === 1 ? '<span class="tag-web">站长</span>' : ''} ${m.role === 'owner' ? '<span class="chip gold">群主</span>' : m.role === 'admin' ? '<span class="chip brand">管理员</span>' : ''} ${m.muted ? '<span class="chip red">禁言中</span>' : ''}</h4><p>UID: ${m.uid}</p></div>
        ${canManage && m.role !== 'owner' && m.uid != API.getMe().uid ? `<div class="modal-actions">
          ${m.role === 'admin' ? `<button onclick="setAdmin(${g.gid},${m.uid},false)">取消管理</button>` : `<button onclick="setAdmin(${g.gid},${m.uid},true)">设管理员</button>`}
          <button onclick="muteMember(${g.gid},${m.uid})">禁言</button>
          <button class="danger" onclick="kickMember(${g.gid},${m.uid})">移出</button>
        </div>` : ''}
      </div>`).join('')}
    </div>
    ${canManage ? `<div class="card mt16"><b>群工具</b><div class="modal-actions mt12">
      <button onclick="allMute(${g.gid},${!g.all_muted})">${g.all_muted ? '关闭全员禁言' : '开启全员禁言'}</button>
      <button onclick="modalRename(${g.gid})">修改群名</button>
      <button onclick="modalTodo(${g.gid})">发布待办</button>
      <button onclick="modalPoll(${g.gid})">发起投票</button>
      ${isOwner ? `<button onclick="modalTransfer(${g.gid})">转让群主</button>` : ''}
    </div></div>` : ''}
  </div>`;
}
function startChatWithGroup(gid, name, av) {
  if (!convData.find(c => c.type === 'group' && c.id == gid)) convData.unshift({ type: 'group', id: gid, name, avatar: av, sub: '群聊', time: Date.now() });
  go('chat'); setTimeout(() => openChat('group', gid), 50);
}
async function quitGroup(gid) { confirmBox('确定退出该群？退出后将不再接收该群消息。', async () => { const r = await API.groupQuit(gid); toast(r.msg); renderGroupsView(); }); }
async function dissolveGroup(gid) { confirmBox('解散后所有成员都会被移出，无法恢复。确定解散？', async () => { const r = await API.groupDelete(gid); toast(r.msg); renderGroupsView(); }); }
function editNotice(gid) {
  modal('修改群公告', `<div class="field"><label>公告内容</label><textarea id="nContent" style="width:100%;min-height:100px;background:var(--panel2);border:1px solid var(--line2);border-radius:10px;padding:12px;color:var(--ink);outline:none"></textarea></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="nOk">保存</button>`);
  $('#nOk').onclick = async () => { const r = await API.groupNotice(gid, $('#nContent').value); toast(r.msg); closeModal(); openGroupInfo(gid); };
}
function modalInvite(gid) {
  modal('邀请好友入群', `<div id="invList"></div>`, `<button class="btn" onclick="closeModal()">关闭</button>`);
  API.friends().then(r => { $('#invList').innerHTML = (r.data.list || []).map(u => `<div class="friend-row">${avatar(u, '')}<div class="meta"><h4>${esc(u.nickname)}</h4></div><button class="btn btn-sm" onclick="inviteOk(${gid},${u.uid},this)">邀请</button></div>`).join('') || '<p class="muted">没有好友</p>'; });
}
async function inviteOk(gid, uid, btn) { const r = await API.groupAdd(gid, uid); toast(r.msg); btn.textContent = '已邀请'; btn.disabled = true; }
async function setAdmin(gid, uid, on) { const r = await API.groupSetAdmin(gid, uid, on); toast(r.msg); openGroupInfo(gid); }
function muteMember(gid, uid) {
  modal('禁言成员', `<div class="field"><label>时长（秒）</label><input id="mDur" type="number" value="3600"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="mOk">禁言</button>`);
  $('#mOk').onclick = async () => { const r = await API.groupMute(gid, uid, $('#mDur').value); toast(r.msg); closeModal(); openGroupInfo(gid); };
}
async function kickMember(gid, uid) { confirmBox('确定移出该成员？', async () => { const r = await API.groupKick(gid, uid); toast(r.msg); openGroupInfo(gid); }); }
async function allMute(gid, on) { const r = await API.groupAllMute(gid, on); toast(r.msg); openGroupInfo(gid); }
function modalRename(gid) { modal('修改群名', `<div class="field"><label>新群名</label><input id="rnName"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="rnOk">保存</button>`); $('#rnOk').onclick = async () => { const r = await API.groupRename(gid, $('#rnName').value); toast(r.msg); closeModal(); renderGroupsView(); openGroupInfo(gid); }; }
function modalTransfer(gid) { modal('转让群主', `<p class="muted small">输入要转让给成员的 UID</p><div class="field mt12"><label>目标 UID</label><input id="trUid" type="number"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="trOk">转让</button>`); $('#trOk').onclick = async () => { const r = await API.groupTransfer(gid, $('#trUid').value); toast(r.msg); closeModal(); openGroupInfo(gid); }; }
function modalTodo(gid) { modal('发布群待办', `<div class="field"><label>待办内容</label><input id="tdContent" placeholder="输入待办内容"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="tdOk">发布</button>`); $('#tdOk').onclick = async () => { const r = await API.groupTodo(gid, $('#tdContent').value); toast(r.msg); closeModal(); }; }
function modalPoll(gid) { modal('发起群投票', `<div class="field"><label>投票标题</label><input id="plTitle"></div><div class="field"><label>选项（逗号分隔）</label><input id="plOpts" value="赞成,反对"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="plOk">发起</button>`); $('#plOk').onclick = async () => { const r = await API.groupPoll(gid, $('#plTitle').value, $('#plOpts').value.split(',')); toast(r.msg); closeModal(); }; }

/* ============ 论坛 ============ */
let forumPage = 1, forumDetailId = null;
async function renderForumView() {
  const stage = $('#stage');
  if (forumDetailId) return renderForumDetail(forumDetailId);
  stage.innerHTML = `<div class="content-pane">
    <div class="content-head"><h2>论坛</h2><div class="spacer"></div>
      <button class="btn btn-primary btn-sm" onclick="modalCompose()">${ICON.plus} 发帖</button></div>
    <div class="content-scroll"><div class="detail-wrap">
      <div class="seg" style="padding:0 0 14px"><button class="on">最新</button><button onclick="toast('热门：按互动排序')">热门</button><button onclick="renderMyFavs()">我的收藏</button></div>
      <div class="muted small" id="postCount" style="padding:0 2px 8px"></div>
      <div id="postList"></div>
    </div></div></div>`;
  const r = await API.forumAllPosts();
  const el = $('#postList'); if (!el) return;
  const list = r.data.list || [];
  const cnt = $('#postCount'); if (cnt) cnt.textContent = list.length ? `共 ${r.data.total || list.length} 条` : '';
  el.innerHTML = list.length ? list.map(p => `<div class="post" onclick="openForumDetail(${p.id})">
      <div class="row">${avatar(p.user, 'sm')}<div><b style="font-size:13px">${esc(p.user?.nickname || '用户')}</b>${p.uid === 1 ? '<span class="tag-web">站长</span>' : ''}<div class="muted small">${fmtFull(p.time)}</div></div></div>
      <h3>${p.pinned ? '<span class="pin">📌 置顶</span> ' : ''}${esc(p.title)}</h3>
      <p class="excerpt">${esc(p.content)}</p>
      ${p.imgs?.length ? `<div class="row mt8">${p.imgs.slice(0, 2).map(i => `<img src="${esc(i)}" style="width:80px;height:60px;border-radius:8px">`).join('')}</div>` : ''}
      <div class="post-actions"><span>${ICON.coin} ${p.coins}</span><span>${ICON.like} ${p.likes}</span><span>${ICON.comment} ${p.reply_count || 0}</span><span>${ICON.star} ${p.favs}</span></div>
    </div>`).join('') : `<div class="empty">还没有帖子，发第一条</div>`;
}
function modalCompose() {
  modal('发一条新帖子', `<div class="field"><label>标题</label><input id="pTitle" placeholder="输入标题"></div>
    <div class="field"><label>正文</label><textarea id="pContent" style="width:100%;min-height:120px;background:var(--panel2);border:1px solid var(--line2);border-radius:10px;padding:12px;color:var(--ink);outline:none" placeholder="写点什么…"></textarea></div>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="pOk">发布</button>`);
  $('#pOk').onclick = async () => { const r = await API.forumPost($('#pTitle').value.trim(), $('#pContent').value); if (r.code === 200) { closeModal(); toast(r.msg); forumPage = 1; renderForumView(); } else toast(r.msg); };
}
async function openForumDetail(id) { forumDetailId = id; await renderForumDetail(id); }
async function renderForumDetail(id) {
  const [p, rp] = await Promise.all([API.forumDetail(id), API.forumReplies(id)]);
  const post = p.data; if (!post) { forumDetailId = null; return renderForumView(); }
  const replies = rp.data.list || [];
  const me = API.getMe();
  $('#stage').innerHTML = `<div class="content-pane"><div class="content-head"><button class="icon-btn" onclick="forumDetailId=null;renderForumView()">${ICON.back}</button><h2>帖子详情</h2></div>
    <div class="content-scroll"><div class="detail-wrap">
      <div class="row">${avatar(post.user, 'sm')}<div><b>${esc(post.user?.nickname || '用户')}</b>${post.uid === 1 ? '<span class="tag-web">站长</span>' : ''}<div class="muted small">${fmtFull(post.time)}</div></div></div>
      <h1 class="detail-title mt16">${esc(post.title)}</h1>
      <div class="detail-body">${esc(post.content)}</div>
      ${post.imgs?.length ? `<div class="row mt8" style="flex-wrap:wrap">${post.imgs.map(i => `<img src="${esc(i)}" style="width:120px;height:90px;border-radius:10px;cursor:zoom-in" onclick="window.open('${esc(i)}')">`).join('')}</div>` : ''}
      <div class="stat-bar">
        <button onclick="coinPost(${post.id})">${ICON.coin} 投币 ${post.coins}</button>
        <button onclick="likePost(${post.id},this)">${ICON.like} 点赞 ${post.likes}</button>
        <button onclick="favPost(${post.id},this)">${ICON.star} 收藏 ${post.favs}</button>
      </div>
      <div class="section-title">评论 · ${replies.length}</div>
      <div id="replyList">${replies.length ? replies.map(r => `<div class="reply" data-rid="${r.id}">
        <div class="meta">${avatar(r.user, 'xs')}<b>${esc(r.user?.nickname || '用户')}</b>${r.pinned ? '<span class="chip gold">置顶</span>' : ''}<span class="muted small">${fmtFull(r.time)}</span></div>
        <div class="text" style="margin-left:38px">${esc(r.text)}</div>
        <div class="row mt8" style="margin-left:38px;gap:10px"><button class="small muted" onclick="toast('已点赞')">赞 ${r.likes || 0}</button><button class="small muted" onclick="replyTo(${r.id},${r.uid},'${esc(r.user?.nickname || '')}')">回复</button>
          ${r.uid == me.uid || me.is_admin ? `<button class="small muted" onclick="delReply(${r.id})">删除</button>` : ''}${me.is_admin ? `<button class="small muted" onclick="pinReply(${r.id})">${r.pinned ? '取消置顶' : '置顶'}</button>` : ''}</div>
      </div>`).join('') : '<p class="muted">还没有评论，来坐第一排</p>'}</div>
      <div class="card mt24"><div class="composer"><textarea id="replyInput" placeholder="写评论…" style="flex:1;background:var(--panel2);border:1px solid var(--line2);border-radius:10px;padding:10px;outline:none;resize:none;min-height:44px"></textarea><button class="send-btn" onclick="sendReply(${post.id})">发送</button></div></div>
    </div></div></div>`;
}
async function coinPost(id) { modal('投币', `<p class="muted small">一次最多投 10 枚，投币会消耗你的硬币。</p><div class="field mt12"><label>投币数量</label><input id="coinNum" type="number" value="1" min="1" max="10"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="coinOk">确认投币</button>`); $('#coinOk').onclick = async () => { const r = await API.forumCoin(id, $('#coinNum').value); toast(r.msg); closeModal(); if (r.code === 200) renderForumDetail(id); }; }
async function likePost(id, btn) { const r = await API.forumLike(id); toast(r.msg); if (r.code === 200) btn.classList.toggle('on', r.data.liked); }
async function favPost(id, btn) { const r = await API.forumFav(id); toast(r.msg); if (r.code === 200) btn.classList.toggle('on', r.data.faved); }
function replyTo(rid, uid, name) { const i = $('#replyInput'); i.value = `回复 @${name}：`; i.focus(); }
async function sendReply(id) { const i = $('#replyInput'); const t = i.value.trim(); if (!t) return; const r = await API.forumReply(id, t); if (r.code === 200) { i.value = ''; toast(r.msg); renderForumDetail(id); } else toast(r.msg); }
async function delReply(id) { confirmBox('确定删除这条评论？删除后无法恢复。', async () => { const r = await API.forumDelReply(id, forumDetailId); toast(r.msg); renderForumDetail(forumDetailId); }); }
async function pinReply(id) { const r = await API.forumPinReply(id, forumDetailId); toast(r.msg); renderForumDetail(forumDetailId); }
async function renderMyFavs() { const r = await API.myFavs(); const list = r.data.list || []; $('#stage').querySelector('.content-scroll').innerHTML = `<div class="detail-wrap"><h2 class="mb16">我的收藏</h2>${list.length ? list.map(p => `<div class="post" onclick="openForumDetail(${p.id})"><h3>${esc(p.title)}</h3><p class="excerpt">${esc(p.content)}</p></div>`).join('') : '<div class="empty">还没有收藏的帖子</div>'}</div>`; }

/* ============ 签到 ============ */
async function renderCheckinView() {
  const stage = $('#stage');
  stage.innerHTML = `<div class="content-pane"><div class="content-head"><h2>签到与排行榜</h2></div>
    <div class="content-scroll"><div class="detail-wrap">
      <div class="checkin-hero"><div class="coin">🪙</div><h2>每日签到</h2><p class="muted">每天签到领取 1 枚硬币，连续签到有惊喜</p>
        <button class="checkin-btn" id="checkinBtn">立即签到 · 硬币 +1</button></div>
      <div class="grid-cards mt24">
        <div class="card"><b>我的硬币</b><div style="font-size:34px;color:var(--gold);font-weight:800" id="myCoins">—</div></div>
        <div class="card"><b>连续签到</b><div style="font-size:34px;color:var(--brand);font-weight:800" id="myDays">—</div></div>
      </div>
      <div class="section-title">签到排行榜 · 前三</div>
      <div class="card" id="rankList"></div>
    </div></div></div>`;
  const my = await API.checkinMy();
  $('#myCoins').textContent = my.data.coins ?? '—';
  $('#myDays').textContent = (my.data.days ?? '—') + ' 天';
  const btn = $('#checkinBtn');
  if (my.data.checked) { btn.textContent = '今天已签到 ✓'; btn.disabled = true; btn.style.opacity = '.6'; }
  btn.onclick = async () => { const r = await API.checkin(); toast(r.msg); if (r.code === 200) renderCheckinView(); };
  const rank = await API.checkinRank();
  $('#rankList').innerHTML = rank.data.list?.map(u => `<div class="rank-row"><span class="num">${u.rank}</span>${avatar(u, 'sm')}<div style="flex:1"><b>${esc(u.nickname)}</b>${u.uid === 1 ? '<span class="tag-web">站长</span>' : ''}</div><span class="chip gold">连续 ${u.days} 天</span></div>`).join('') || '';
}

/* ============ 管理 ============ */
async function renderAdminView() {
  const stage = $('#stage');
  stage.innerHTML = `<div class="content-pane"><div class="content-head"><h2>管理后台</h2><div class="spacer"></div><button class="btn btn-sm" onclick="modalAnnounce()">发布公告</button></div>
    <div class="content-scroll"><div class="detail-wrap" id="adminBody"><p class="muted">加载中…</p></div></div></div>`;
  const r = await API.adminList();
  if (r.code !== 200) { $('#adminBody').innerHTML = `<div class="empty">仅管理员可访问</div>`; return; }
  $('#adminBody').innerHTML = `<div class="section-title">用户 · ${r.data.users.length}</div><div class="card">
      ${r.data.users.map(u => `<div class="member-row">${avatar(u, '')}<div class="meta"><h4>${esc(u.nickname)} ${u.is_admin ? '<span class="chip brand">管理员</span>' : ''}${u.uid === 1 ? '<span class="chip gold">站长</span>' : ''}</h4><p>UID: ${u.uid} · 硬币 ${u.coins}</p></div></div>`).join('')}</div>
    <div class="section-title">帖子 · ${r.data.posts.length}</div><div class="card">
      ${r.data.posts.map(p => `<div class="member-row"><div class="meta"><h4>${esc(p.title)}</h4><p>作者 UID ${p.uid}</p></div><button class="btn btn-sm danger" onclick="takedown(${p.id})">下架</button></div>`).join('')}</div>`;
}
async function takedown(id) { confirmBox('确定下架这个帖子？', async () => { const r = await API.adminTakedown(id, 'post'); toast(r.msg); renderAdminView(); }); }
function modalAnnounce() { modal('发布系统公告', `<div class="field"><label>标题</label><input id="anTitle" value="系统公告"></div><div class="field"><label>内容</label><textarea id="anContent" style="width:100%;min-height:90px;background:var(--panel2);border:1px solid var(--line2);border-radius:10px;padding:12px;color:var(--ink);outline:none"></textarea></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="anOk">发布</button>`); $('#anOk').onclick = async () => { const r = await API.announcementSet($('#anContent').value, 1); toast(r.msg); closeModal(); }; }

/* ============ 我的 / 设置 ============ */
const WIN_VER = '3.0.55';
const BUILD = '20270102Z3';

/* ---------- 身份识别：站长 / 管理员 / 审核员 / 群主 / 群管理员 / 普通成员 ---------- */
let IDENT = null;
async function detectIdentity(force) {
  if (IDENT && !force) return IDENT;
  const me = API.getMe() || {};
  const c = { root: false, adminPerm: false, adminChecked: false, adminFlag: false, reviewer: false, ownerGroups: 0, adminGroups: 0, member: true };

  // 1) 站长
  c.root = String(me.uid) === '1';

  // 2) 后台管理员权限：/admin_list 能返回 200 就说明有后台权限
  try {
    const ar = await API.adminList();
    if (ar && ar.code === 200) c.adminPerm = true;
    c.adminChecked = true;
  } catch (e) { c.adminChecked = false; }

  // 3) 群身份
  try {
    const gl = await API.groups();
    const gs = (gl && gl.data && gl.data.list) || [];
    c.ownerGroups = gs.filter(g => g.my_role === 'owner').length;
    c.adminGroups = gs.filter(g => g.my_role === 'admin').length;
  } catch (e) {}

  c.adminFlag = !!(me.is_admin || c.adminPerm);
  c.reviewer = !!me.is_reviewer;

  let label, kind, note;
  if (c.root) { label = '站长'; kind = 'owner'; note = '站长账号 · 拥有全部管理权限'; }
  else if (c.adminPerm || c.adminFlag) { label = '管理员'; kind = 'admin'; note = '拥有后台管理权限（可管理用户与帖子）'; }
  else if (c.reviewer) { label = '审核员'; kind = 'reviewer'; note = '拥有内容审核权限'; }
  else if (c.ownerGroups) { label = '群主'; kind = 'gowner'; note = '你创建的群 · ' + c.ownerGroups + ' 个，群内拥有管理权限'; }
  else if (c.adminGroups) { label = '群管理员'; kind = 'gadmin'; note = '管理的群 · ' + c.adminGroups + ' 个，群内拥有管理权限'; }
  else { label = '普通成员'; kind = 'member'; note = '正常账号 · 仅基础聊天权限'; }
  if (!c.adminChecked) note += '（权限检测未完成，可点“重新检测”）';

  const m2 = API.getMe();
  if (m2) { m2.is_admin = c.adminFlag; m2.is_reviewer = c.reviewer; m2.identity = label; }
  IDENT = { label, kind, note, checks: c, canAdmin: c.adminPerm || c.root, uid: me.uid };
  return IDENT;
}
function identChecksHtml(c) {
  const row = (k, v, good) => `<div class="ic-row"><span class="ic-k">${esc(k)}</span><span class="ic-v${good ? ' good' : ''}">${esc(v)}</span></div>`;
  const grp = c.ownerGroups || c.adminGroups
    ? [c.ownerGroups ? c.ownerGroups + ' 个群主' : '', c.adminGroups ? c.adminGroups + ' 个群管理' : ''].filter(Boolean).join(' · ')
    : '无';
  return `<div class="ident-checks">
    ${row('后台管理员权限', c.adminPerm ? '有' : (c.adminChecked ? '无' : '未检测到'), c.adminPerm)}
    ${row('管理员身份', c.adminFlag ? '是' : '否', c.adminFlag)}
    ${row('审核员', c.reviewer ? '是' : '否', c.reviewer)}
    ${row('群主 / 群管理员', grp, !!(c.ownerGroups || c.adminGroups))}
    ${row('正常账号（普通成员）', '是', true)}
  </div>`;
}
async function refreshIdentity() {
  IDENT = null;
  const b = $('#myIdent'), t = $('#myIdentTip'), box = $('#identChecks');
  if (b) { b.className = 'ident-badge member'; b.textContent = '检测中…'; }
  if (t) t.textContent = '正在校验权限…';
  try {
    const idt = await detectIdentity(true);
    if (b) { b.className = 'ident-badge ' + idt.kind; b.textContent = idt.label; }
    if (t) t.textContent = idt.note;
    if (box) box.innerHTML = identChecksHtml(idt.checks);
  } catch (e) {
    if (b) { b.className = 'ident-badge member'; b.textContent = '普通成员'; }
    if (t) t.textContent = '检测失败：' + (e.message || '网络异常') + '，可点“重新检测”';
    if (box) box.innerHTML = identChecksHtml({ adminPerm: false, adminChecked: false, adminFlag: false, reviewer: false, ownerGroups: 0, adminGroups: 0 });
  }
}

async function runUploadDiag() {
  modal('上传自检', '<p class="muted small" id="dgBody">正在用 1KB 测试文件走一遍上传通道…</p>', '<button class="btn" onclick="closeModal()">关闭</button>');
  try {
    const r = await API.uploadDiag();
    const d = r.diag || {};
    const fmt = k => esc(String(d[k] || '未执行'));
    const box = document.getElementById('dgBody');
    if (!box) return;
    box.innerHTML = `<div class="card" style="text-align:left">
      <p><b>结果：</b>${r.ok ? '<span style="color:var(--ok,#2bb673)">通道正常 ✓</span>' : '<span style="color:#e5484d">被拦截 ✗</span>'}</p>
      <p class="small"><b>直传官方：</b>${fmt('direct1')}</p>
      <p class="small"><b>直传重试：</b>${fmt('direct2')}</p>
      <p class="small"><b>本站代理：</b>${fmt('proxy')}</p>
      ${r.url ? `<p class="small muted">测试文件：${esc(r.url)}</p>` : ''}
      <p class="small muted">把这块截图发我，就能定位到底是哪一步被拦。</p>
    </div>`;
  } catch (e) {
    const box = document.getElementById('dgBody');
    if (box) box.textContent = '自检失败：' + e.message;
  }
}
async function renderSettingsView() {
  const stage = $('#stage'); const me = API.getMe();
  stage.innerHTML = `<div class="content-pane"><div class="content-head"><h2>我的</h2></div>
    <div class="content-scroll"><div class="detail-wrap">
      <div class="card"><div class="row">${avatar(me, 'lg')}<div><h2 style="font-size:20px">${esc(me.nickname)}${me.uid === 1 ? '<span class="tag-web">站长</span>' : ''}</h2><p class="muted small">UID: ${me.uid}</p><p class="mt8" style="color:var(--ink2)">${esc(me.signature || '这个人很懒，什么都没写')}</p></div></div>
        <button class="btn mt16" style="width:100%" onclick="modalEditProfile()">编辑资料</button></div>
      <div class="grid-cards mt16 me-cards">
        <div class="card stat-card coin-card" style="text-align:center">
          <div class="stat-num" id="myCoinNum" style="color:var(--gold)">…</div>
          <div class="muted small">我的硬币</div>
          <div class="tiny muted2" id="myCoinSub">读取中…</div>
          <button class="mini-btn" onclick="loadMyCoins(true)">刷新硬币</button>
        </div>
        <div class="card stat-card ident-card">
          <div class="ident-badge member" id="myIdent">普通成员</div>
          <div class="muted small" style="margin-top:6px">我的身份</div>
          <div class="tiny muted2" id="myIdentTip">正在校验权限…</div>
          <div id="identChecks"></div>
          <button class="mini-btn" onclick="refreshIdentity()">重新检测</button>
        </div>
      </div>
      <div class="setting-group mt16">
        <div class="setting-row" onclick="openSite('/zhihenkeji/')"><span class="label">🏢 智恨科技官网</span><span class="val">公司与作品下载</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="openSite('/COVEPVP/')"><span class="label">🎮 COVE PVP 官网</span><span class="val">战术竞技射击游戏</span><span class="arrow">›</span></div>
      </div>
      <div class="setting-group mt16">
        <div class="setting-row sec-entry" onclick="go('security')"><span class="label"><i class="sec-entry-ic">🛡️</i>安全中心</span><span class="val" id="secEntryVal">账号与隐私</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="openBackupSwitch()"><span class="label">备用服务器<span class="wn-admin-tag">官方连不上时</span></span><span class="val">${onBackupServer() ? '已启用' : '未启用'}</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="toggleTheme()"><span class="label">外观（系统 / 深色 / 浅色）</span><span class="val" id="themeVal">${themePref() === 'system' ? ('跟随系统 · ' + (sysTheme() === 'light' ? '浅色' : '深色')) : (themePref() === 'light' ? '浅色' : '深色')}</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="toggleFullscreen()"><span class="label">全屏显示</span><span class="val" id="fsVal">${fsLabel()}</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="modalBgColor()"><span class="label">网站背景颜色</span><span class="val"><i class="bg-dot" style="background:${localStorage.getItem('ovo_bg') || '#0f1012'}"></i>${bgName()}</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="modalChangePwd()"><span class="label">修改密码</span><span class="arrow">›</span></div>
        ${myUid() === 1008 ? `<div class="setting-row" onclick="openWebNoticeAdmin()"><span class="label">官方网页公告<span class="wn-admin-tag">UID 1008</span></span><span class="arrow">›</span></div>` : ''}
        ${myUid() === 1008 ? `<div class="setting-row" onclick="openFeature3()"><span class="label">专属功能三<span class="wn-admin-tag">UID 1008</span></span><span class="val">预留中</span><span class="arrow">›</span></div>` : ''}
        ${isMaintAdmin() ? `<div class="setting-row" onclick="openMaintAdmin()"><span class="label">网站维护<span class="wn-admin-tag">管理员</span></span><span class="arrow">›</span></div>` : ''}
        <div class="setting-row" onclick="showAnnouncements()"><span class="label">系统公告</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="showContributors()"><span class="label">贡献者</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="runUploadDiag()"><span class="label">上传自检（发文件失败时点这里）</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="forceUpdate()"><span class="label">检查更新 / 清缓存</span><span class="val">${BUILD}</span><span class="arrow">›</span></div>
        <div class="setting-row" onclick="toast('当前版本 3.0.23-web · ${BUILD}')"><span class="label">关于</span><span class="val">v3.0.23-web · ${BUILD}</span><span class="arrow">›</span></div>
      </div>
      <button class="btn danger" style="width:100%" onclick="confirmBox('确定退出登录？',()=>{API.setAuth('',null);location.hash='#login';boot()})">退出登录</button>
    </div></div></div>`;
  loadMyCoins();
  refreshIdentity();
}
async function forceUpdate() {
  toast('正在检查新版本…');
  let build = BUILD;
  try { const r = await fetch('/build.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); build = j.build || BUILD; } } catch (e) {}
  try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) {}
  try { if (navigator.serviceWorker) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } } catch (e) {}
  const u = new URL(location.href);
  u.searchParams.set('v', String(build));
  if (build !== BUILD) toast('发现新版本 ' + build + '，正在更新…'); else toast('已是最新 ' + BUILD);
  setTimeout(() => location.replace(u.toString()), 600);
}
/* 硬币：/coin_my 是权威数据；失败再退回签到接口，两个都失败给出可点重试的提示 */
async function loadMyCoins(manual) {
  const num = $('#myCoinNum'), sub = $('#myCoinSub');
  if (num) num.textContent = '…';
  if (sub) sub.textContent = manual ? '正在重新读取…' : '读取中…';
  let coins = null, today = false, infinite = false, err = '';
  try {
    const c = await API.coinMy();
    if (c && c.code === 200 && c.data && c.data.coins != null) { coins = Number(c.data.coins); today = !!c.data.today; infinite = !!c.data.infinite; }
    else err = (c && c.msg) || '硬币接口异常';
  } catch (e) { err = e.message || '网络异常'; }
  if (coins == null) {
    try {
      const c2 = await API.checkinMy();
      if (c2 && c2.code === 200 && c2.data && c2.data.coins != null) { coins = Number(c2.data.coins); today = !!c2.data.checked; }
    } catch (e) { if (!err) err = e.message || '网络异常'; }
  }
  const n2 = $('#myCoinNum'), s2 = $('#myCoinSub');
  if (n2) n2.textContent = coins == null ? '读取失败' : (infinite ? '∞' : coins);
  if (s2) s2.textContent = coins == null
    ? ((err || '接口无响应') + ' · 点“刷新硬币”重试')
    : (infinite ? '无限硬币' : (today ? '今天已签到 · 每日签到 +1' : '每天签到可领 1 枚'));
}
function modalEditProfile() {
  const me = API.getMe();
  modal('编辑资料', `<div class="field"><label>昵称</label><input id="epNick" value="${esc(me.nickname)}"></div><div class="field"><label>个性签名</label><input id="epSig" value="${esc(me.signature || '')}"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="epOk">保存</button>`);
  $('#epOk').onclick = async () => { const r = await API.updateProfile({ nickname: $('#epNick').value, signature: $('#epSig').value }); if (r.code === 200) { API.setAuth(API.token, { ...me, ...r.data }); toast(r.msg); closeModal(); renderSettingsView(); } else toast(r.msg); };
}
function modalChangePwd() { modal('修改密码', `<div class="field"><label>原密码</label><input id="cpOld" type="password"></div><div class="field"><label>新密码（至少 6 位）</label><input id="cpNew" type="password"></div>`, `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="cpOk">修改</button>`); $('#cpOk').onclick = async () => { const r = await API.changePassword($('#cpOld').value, $('#cpNew').value); toast(r.msg); if (r.code === 200) { closeModal(); setTimeout(() => { API.setAuth('', null); location.hash = '#login'; boot(); }, 1200); } }; }
function toggleTheme() {
  const cur = themePref();
  const next = cur === 'system' ? 'dark' : cur === 'dark' ? 'light' : 'system';
  if (next === 'system') localStorage.removeItem('ovo_theme'); else localStorage.setItem('ovo_theme', next);
  applyTheme();
  toast(next === 'system' ? ('已跟随系统外观（当前' + (sysTheme() === 'light' ? '浅色' : '深色') + '）') : ('已切换为' + (next === 'light' ? '浅色' : '深色') + '模式'));
  renderSettingsView();
}
async function showAnnouncements() {
  const r = await API.announcement();
  const list = (r.data && r.data.list) || [];
  modal('系统公告', list.map(a => `<div class="card mb8"><b>${esc(a.title)}</b><div class="mt8">${annRich(a.content)}</div><div class="muted small mt8">${fmtFull(a.time)}</div></div>`).join('') || '<p class="muted">暂无公告</p>');
}
async function showContributors() {
  const r = await API.contributors();
  const list = (r.data && r.data.list) || [];
  if (r.code !== 200) { modal('贡献者', `<p class="muted">加载失败：${esc(r.msg || '请稍后重试')}</p>`); return; }
  if (!list.length) { modal('贡献者', `<p class="muted" style="text-align:center;padding:18px 0">暂无贡献者</p>`); return; }
  modal('贡献者', list.map(c => `<div class="friend-row">${avatar(c, '')}<div class="meta"><h4>${esc(c.nickname)}</h4><p>${esc(c.role || '贡献者')}</p></div></div>`).join(''));
}

/* ============ 轮询新消息 ============ */
function startPolling() {
  if (S.pollTimer) clearInterval(S.pollTimer);
  S.pollTimer = setInterval(async () => {
    if (!API.token) return;
    if (++S.pollTick % 5 === 1) loadReqBadge();
    const r = await API.stream(S.cursor);
    if (r.code === 200 && r.data.list?.length) {
      r.data.list.forEach(m => { S.cursor = Math.max(S.cursor, m.id); });
      if (S.chatId && r.data.list.some(m => (m.target_type === S.chatType && String(m.target_type === 'group' ? m.target_id : (m.from == API.getMe().uid ? m.target_id : m.from)) === String(S.chatId)))) {
        if (S.view === 'chat') loadMessages();
      }
      loadConversations();
    }
  }, 4000);
}

/* ============ 启动 ============ */
let booting = false;
async function boot() {
  // 每次进站先看官方大门状态：维护/封禁时立刻整页显示服务器原文
  checkGate(true);
  // 设备检测：安卓 / iOS 推荐应用版并给下载，电脑提示下载电脑版
  // 公告门存在时由「同意并继续」回调触发，避免被盖住或重复弹
  setTimeout(() => { if (!noticeGateShown) { try { checkAppCard(); } catch (e) {} } }, 1800);
  // 官方网页公告：进入主界面后加载小卡片
  setTimeout(() => { if (API.token) { try { loadWebNotice(); } catch (e) {} } }, 2600);
  if (!API.token) { renderAuth(); splashOut(); return; }
  // 有登录态时才显示「备用服务器」悬浮徽标（登录页不显示，避免和切换入口重复）
  try { renderBackupBadge(); } catch (e) {}
  // 应用锁：本次会话没解锁过就先停在锁屏，任何视图都不渲染
  if (lockOn() && !sessionStorage.getItem('ovo_unlocked')) { splashOut(); showLockScreen(); return; }
  if (booting) return;
  booting = true;
  const hash = location.hash.replace('#', '');
  S.view = ['chat','friends','groups','forum','checkin','admin','settings','security'].includes(hash) ? hash : 'chat';
  try {
    // ① 本地已缓存过身份：先立刻上屏，不等网络
    if (API.getMe()) { renderShell(); renderView(); splashOut(); startPolling(); secBootCheck(); }
    // ② 再用服务器资料校正（慢一点没关系）
    const r = await API.profile();
    if (r.code === 401) { renderAuth(); splashOut(); return; }
    if (r.code === 200) {
      API.setAuth(API.token, { ...(API.getMe() || {}), ...r.data });
      if (!document.querySelector('#app .shell')) { renderShell(); renderView(); splashOut(); startPolling(); }
      else { const me = API.getMe(); const av = document.querySelector('.rail-me'); if (av && me.avatar) av.src = me.avatar; }
    }
    // ③ 管理员权限后台探测，不阻塞界面
    API.adminList().then(ar => {
      const m = API.getMe();
      if (ar.code === 200 && m && !m.is_admin) { m.is_admin = true; renderShell(); renderView(); }
    }).catch(() => {});
    if (!document.querySelector('#app .shell')) { renderShell(); renderView(); splashOut(); startPolling(); }
  } catch (e) {
    if (!document.querySelector('#app .shell')) { renderShell(); renderView(); splashOut(); startPolling(); }
  } finally { booting = false; }
}
window.addEventListener('hashchange', () => {
  const h0 = (location.hash || '').replace('#', '');
  if (/-bak$/.test(h0)) { renderAuth(); return; }
  if (h0 === 'login' || h0 === 'register') { renderAuth(); return; }   // 整页重绘：底部备用条也要跟着变
  if (!API.token) { renderAuthForm('login'); return; }
  const h = h0;
  if (['chat','friends','groups','forum','checkin','admin','settings','security'].includes(h)) go(h);
});
/* 外观：没手动选过就跟随手机/电脑的系统深浅色 */
function sysTheme() {
  try { return (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark'; }
  catch (e) { return 'dark'; }
}
function themePref() { const t = localStorage.getItem('ovo_theme'); return (t === 'light' || t === 'dark') ? t : 'system'; }
function applyTheme() { document.documentElement.dataset.theme = themePref() === 'system' ? sysTheme() : themePref(); }
applyTheme();
try {
  const mq = matchMedia('(prefers-color-scheme: light)');
  const onSys = () => { if (themePref() === 'system') applyTheme(); };
  if (mq.addEventListener) mq.addEventListener('change', onSys); else if (mq.addListener) mq.addListener(onSys);
} catch (e) {}
try { initConvGestures(); } catch (e) {}
try { applySiteBg(localStorage.getItem('ovo_bg') || ''); } catch (e) {}
try { localStorage.removeItem('ovo_fs_im'); ensureFsExit(); } catch (e) {}

/* 手机识别：UA 命中 或 窄屏+触摸。桌面版网页模式（980px 虚拟宽）也能正确识别 */
const IS_MOBILE = (() => {
  const ua = navigator.userAgent || '';
  const uaHit = /Android|iPhone|iPod|iPad|Mobile|HarmonyOS|MiuiBrowser|UCBrowser|MicroMessenger|QQBrowser/i.test(ua);
  const coarse = (window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const small = Math.min(screen.width || 0, screen.height || 0) <= 900;
  return uaHit || (coarse && small);
})();
if (IS_MOBILE) document.documentElement.classList.add('is-mobile');

/* 版本自检：发现线上有新构建就自动换一次缓存（只换一次，避免死循环） */
async function checkBuild() {
  try {
    const r = await fetch('/build.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    const b = j && j.build;
    if (!b || b === BUILD) return;
    const key = 'ovo_build_reload';
    if (sessionStorage.getItem(key) === b) return;
    sessionStorage.setItem(key, b);
    const u = new URL(location.href);
    u.searchParams.set('v', b);
    location.replace(u.toString());
  } catch (e) {}
}
if (API.token) checkBuild();
/* 进站公告与协议：独立于 boot() 启动，保证每次打开网站都先弹出，不会被其他初始化流程吞掉 */
function runNoticeGate() {
  if (document.getElementById('noticeGate') && document.getElementById('noticeGate').classList.contains('on')) return;
  try {
    showNoticeGate(() => setTimeout(() => { try { checkAppCard(); } catch (e) {} }, 500));
  } catch (e) {
    const ok = window.confirm('网站公告\n\n本网站曾被投诉警告。本网站属于聊天类站点，须遵守《中华人民共和国网络安全法》，不得发布色情、毒品、暴力等违法内容，违者后果自负。\n\n本站非 OvO 聊天室官方，已获官方同意，官方 QQ：3843961211；网页版与电脑版由徐文橙代理，站点官方 QQ：2829169375，原账号「看清所有事」已不代表本站，请注意辨别正盗版。\n\n点击“确定”表示同意以上协议。');
    if (ok) noticeAgree();
  }
}

/* 启动总闸：先看维护模式，维护中（且不是 UID 1008）直接锁在维护页，什么都不加载 */
(async function ovoStartup() {
  try { renderBackupBadge(); } catch (e) {}
  let mnt = null;
  try {
    // 维护检测最多等 8 秒：外部数据源再慢也不能卡住进站
    mnt = await Promise.race([fetchMaintenance(), new Promise(r => setTimeout(() => r(null), 8000))]);
  } catch (e) {}
  const stuck = mntSavedState();
  const state = (mnt && typeof mnt.on !== 'undefined') ? mnt : (stuck && stuck.on ? stuck : null);
  if (state && state.on) {
    const admin = await maintAdminPass();
    if (!admin) { splashOut(true); showMaintenanceScreen(state); return; }
    showMaintenanceBanner(state);
    startMntWatch();
  } else if (mnt && !mnt.on) { mntClear(); }
  const go = () => { runNoticeGate(); boot(); startMntWatch(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
})();

/* 从分享页点发送人过来：自动弹出加好友名片 */
(function () {
  const addUid = new URLSearchParams(location.search).get('add');
  if (!addUid) return;
  let n = 0;
  const t = setInterval(() => {
    if (++n > 20) { clearInterval(t); return; }
    if (!API.token || !document.querySelector('.shell')) return;
    clearInterval(t);
    /* 先切到「好友」页，再填右侧名片，否则名片填进隐藏容器看不到 */
    try { S.view = 'friends'; renderFriendsView(); } catch (e) {}
    setTimeout(() => {
      try { openFriendCard(Number(addUid)); toast('已打开 TA 的名片，可直接加好友'); } catch (e) {}
    }, 700);
  }, 400);
})();

/* ==================== 20261221Z35 安全中心 ==================== */
const SEC = { logs: null, at: 0, seen: null };
function secPin(p) { let h = 5381; const s = 'ovo|' + String(p); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
function lockOn() { try { return !!localStorage.getItem('ovo_pin'); } catch (e) { return false; } }
function secLastSeen() { try { return JSON.parse(localStorage.getItem('ovo_last_login') || 'null'); } catch (e) { return null; } }
function secMarkSeen(log) { try { if (log) localStorage.setItem('ovo_last_login', JSON.stringify({ ip: log.ip || '', device: log.device || '', time: log.time || '' })); } catch (e) {} }
function secNewLogin() {
  const logs = (SEC.logs || []).slice();
  if (!logs.length) return null;
  const last = secLastSeen();
  const top = logs[0];
  if (!last) return top;
  return (String(top.ip) !== String(last.ip) || String(top.device) !== String(last.device)) ? top : null;
}
/* 登录来源判定：
   网页版每次登录/注册成功，都会把「本次登录记录的时间戳」写进本机 ovo_web_logins 作为标记，
   有标记 = 网站登录；没有标记 = 软件（App）登录。
   老记录（还没有标记机制时）退回旧规则：官方记录里 device 有设备名才算软件。 */
function secWebKey(l) { return String((l && (l.ts || l.time)) || ''); }
function secWebSet() {
  try { return new Set((JSON.parse(localStorage.getItem('ovo_web_logins') || '[]') || []).map(String)); }
  catch (e) { return new Set(); }
}
function secMarkWebLogin() {
  API.loginLogs().then(r => {
    if (r.code !== 200) return;
    const logs = (r.data && r.data.logs) || [];
    const top = logs[0]; if (!top) return;
    const arr = [];
    try { (JSON.parse(localStorage.getItem('ovo_web_logins') || '[]') || []).forEach(x => arr.push(String(x))); } catch (e) {}
    const firstTime = localStorage.getItem('ovo_web_mark_v1') !== '1';
    // 首次启用标记：把历史上 device 为空的记录一并补成“网站”（App 登录会带设备名）
    if (firstTime) logs.forEach(l => {
      const d = String(l.device || '').trim();
      if (!d || d === '未知设备') { const kk = secWebKey(l); if (kk && !arr.includes(kk)) arr.push(kk); }
    });
    const k = secWebKey(top);
    if (k && !arr.includes(k)) arr.push(k);
    try {
      localStorage.setItem('ovo_web_logins', JSON.stringify(arr.slice(-300)));
      localStorage.setItem('ovo_web_mark_v1', '1');
    } catch (e) {}
  }).catch(() => {});
}
const secDev = l => secIsApp(l) ? ('软件' + ((l && l.device && l.device !== '未知设备') ? ' · ' + l.device : '')) : '网站';
function secIsApp(l) {
  if (localStorage.getItem('ovo_web_mark_v1') === '1') return !secWebSet().has(secWebKey(l));
  const d = (l && l.device ? String(l.device) : '').trim();
  return !!d && d !== '未知设备';
}
function secRow(icon, label, sub, onclick, val) {
  return `<div class="sec-row" onclick="${onclick}">
    <span class="sec-ico">${icon}</span>
    <div class="sec-main"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div>
    ${val ? `<span class="sec-val">${val}</span>` : ''}<span class="arrow">›</span></div>`;
}
async function renderSecurityView() {
  const stage = $('#stage'); if (!stage) return;
  const me = API.getMe() || {};
  stage.innerHTML = `<div class="content-pane"><div class="content-head">
      <button class="icon-btn" onclick="go('settings')">${ICON.back}</button><h2>安全中心</h2></div>
    <div class="content-scroll"><div class="detail-wrap sec-wrap">
      <div class="sec-hero">
        <div class="sec-shield">🛡️</div>
        <div class="sec-hero-txt"><h3>账号安全</h3>
          <p id="secHeroTip">正在检查登录记录…</p></div>
        <span class="sec-badge" id="secBadge">检测中</span>
      </div>
      <div class="sec-group">
        <div class="sec-group-t">账号与身份</div>
        ${secRow('🔑', '修改密码', '修改成功后当前账号会自动退出登录', "modalChangePwd()")}
        ${secRow('✉️', '绑定邮箱', '用于找回账号、重置密码', 'secEmailModal()', '<span id="secEmailVal">…</span>')}
        ${secRow('🕘', '登录记录', '查看最近登录的时间、IP 与设备', 'secLogsModal()')}
        ${secRow('🔔', '登录提醒', '新设备登录时在应用内提醒', 'secToggleNotice()', '<span id="secNoticeVal">…</span>')}
        ${secRow('🔁', '切换账号', '退出当前账号后用另一个账号登录', "secSwitchAccount()")}
      </div>
      <div class="sec-group">
        <div class="sec-group-t">账号限制</div>
        ${secRow('🛡', '账号解封', '先检测受限状态，受限就去官方解封页', 'openUnbanFlow()')}
      </div>
      <div class="sec-group">
        <div class="sec-group-t">应用锁</div>
        ${secRow('🔒', '应用锁', '用 4-6 位数字密码锁住网页版', 'secToggleLock()', '<span id="secLockVal">…</span>')}
        ${secRow('⏱️', '自动锁定', '离开页面超过 5 分钟后自动重新上锁', "secToggleAutoLock()", '<span id="secAutoVal">…</span>')}
      </div>
      <div class="sec-group">
        <div class="sec-group-t">数据与隐私</div>
        ${secRow('🧹', '清理缓存', '只清图片、链接预览等临时文件，聊天文字不丢', 'secClearCache()')}
        ${secRow('🗑️', '清除本机聊天记录', '清除后本机看不到历史消息，服务器不受影响', 'secClearChats()')}
        ${secRow('📄', '隐私政策', '我们收集什么、如何使用与保护', "secPolicy('privacy')")}
        ${secRow('📃', '用户守则', '社区规范与违规处理', "secPolicy('terms')")}
        ${secRow('📢', '网站公告与协议', '警告说明、官方与代理、正盗版辨别', 'showNoticeDoc()')}
      </div>
      <div class="sec-group">
        <div class="sec-group-t">网络与诊断</div>
        ${secRow('🩺', '网络诊断', '检查服务器可达性与接口延迟', 'secDiagnose()')}
        ${secRow('📋', '复制诊断日志', '日志留在本机，复制后可发给站长定位', 'secCopyLogs()')}
      </div>
      <p class="sec-foot">登录记录来自官方服务器；经网页代理访问时 IP 会显示为服务器地址，重点看登录时间与设备。<br>当前版本 ${BUILD} · 登录状态与账号数据由官方服务器校验</p>
    </div></div></div>`;
  // 邮箱
  API.emailMy().then(r => {
    const v = $('#secEmailVal');
    if (v) v.textContent = (r.code === 200 && r.data && r.data.email) ? r.data.email : '未绑定';
  }).catch(() => { const v = $('#secEmailVal'); if (v) v.textContent = '读取失败'; });
  // 开关状态
  const lv = $('#secLockVal'); if (lv) lv.textContent = lockOn() ? '已开启' : '未开启';
  const av = $('#secAutoVal'); if (av) av.textContent = localStorage.getItem('ovo_autolock') === '0' ? '已关闭' : '开启';
  const nv = $('#secNoticeVal'); if (nv) nv.textContent = localStorage.getItem('ovo_login_notice') === '0' ? '已关闭' : '开启';
  // 登录记录 → 异常提示（顺便给本次网页登录打上“网站”标记）
  const r = await API.loginLogs();
  if (r.code === 200) secMarkWebLogin();
  if (r.code === 200) {
    SEC.logs = (r.data && r.data.logs) || [];
    SEC.at = Date.now();
    const nl = secNewLogin();
    const tip = $('#secHeroTip'), badge = $('#secBadge');
    if (nl && localStorage.getItem('ovo_login_notice') !== '0') {
      if (tip) tip.textContent = `检测到新设备登录：${nl.time || ''} · ${secDev(nl)} · ${nl.ip || ''}`;
      if (badge) { badge.textContent = '新登录'; badge.className = 'sec-badge warn'; }
      secMarkSeen(nl);
      toast('检测到新设备登录，请确认是你本人');
    } else {
      if (tip) tip.textContent = SEC.logs[0] ? `最近登录：${SEC.logs[0].time || ''} · ${secDev(SEC.logs[0])}` : '暂无登录记录';
      if (badge) { badge.textContent = '正常'; badge.className = 'sec-badge ok'; }
    }
  } else {
    const tip = $('#secHeroTip'); if (tip) tip.textContent = '登录记录读取失败：' + (r.msg || '请稍后重试');
    const badge = $('#secBadge'); if (badge) { badge.textContent = '未知'; badge.className = 'sec-badge'; }
  }
}
function secEmailModal() {
  modal('绑定邮箱', `<div class="field"><label>当前邮箱</label><input id="emCur" value="读取中…" disabled></div>
    <div class="field"><label>新邮箱</label><input id="emNew" placeholder="用于找回账号、重置密码" inputmode="email"></div>
    <div class="field"><label>验证码</label><div class="row" style="gap:8px"><input id="emCode" placeholder="邮箱收到的验证码" style="flex:1"><button class="btn btn-sm" id="emSend" style="white-space:nowrap">获取验证码</button></div></div>
    <p class="tiny muted2" id="emTip">换绑会覆盖旧邮箱；未绑定可直接绑定。</p>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="emOk">保存</button>`);
  API.emailMy().then(r => { const c = $('#emCur'); if (c) c.value = (r.code === 200 && r.data && r.data.email) ? r.data.email : '未绑定'; });
  $('#emSend').onclick = async () => {
    const em = ($('#emNew').value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return toast('先填正确的邮箱');
    const b = $('#emSend'); b.disabled = true; b.textContent = '发送中…';
    const r = await API.emailCode(em, 'bind');
    b.disabled = false; b.textContent = '获取验证码';
    toast(r.msg || (r.code === 200 ? '验证码已发送' : '发送失败'));
  };
  $('#emOk').onclick = async () => {
    const em = ($('#emNew').value || '').trim(), code = ($('#emCode').value || '').trim();
    if (!em || !code) return toast('邮箱和验证码要填完整');
    const r = await API.emailBind(em, code);
    toast(r.msg || (r.code === 200 ? '邮箱已绑定' : '绑定失败'));
    if (r.code === 200) { closeModal(); renderSecurityView(); }
  };
}
async function secLogsModal() {
  modal('登录记录', '<div class="spin" style="margin:24px auto"></div>');
  const r = await API.loginLogs();
  if (r.code !== 200) { modal('登录记录', `<p class="muted">加载失败：${esc(r.msg || '请稍后重试')}</p>`); return; }
  const logs = (r.data && r.data.logs) || [];
  SEC.logs = logs;
  if (!logs.length) { modal('登录记录', '<p class="muted" style="text-align:center;padding:18px 0">暂无登录记录</p>'); return; }
  const last = secLastSeen();
  modal('登录记录', `<p class="tiny muted2 mb8">共 ${logs.length} 条，最近 20 条。发现陌生设备请立即修改密码。</p>` +
    logs.slice(0, 20).map((l, i) => `<div class="log-row">
      <div class="log-dot ${i === 0 ? 'now' : ''}"></div>
      <div class="log-main"><b><span class="log-src ${secIsApp(l) ? 'app' : 'web'}">${secIsApp(l) ? '软件' : '网站'}</span>${esc(secIsApp(l) ? (l.device || '安卓客户端') : '网页版 · 浏览器')}${i === 0 ? '<span class="log-now">本次</span>' : ''}</b>
        <small>${esc(l.time || '')} · IP ${esc(l.ip || '未知')}</small>
        <small class="log-ua">${esc(String(l.ua || '').slice(0, 70) || '无客户端信息')}</small></div>
    </div>`).join('') +
    (last ? `<p class="tiny muted2 mt8">上次记录：${esc(last.time || '')} · ${esc(secDev(last))}</p>` : ''));
  secMarkSeen(logs[0]);
}
function secToggleNotice() {
  const off = localStorage.getItem('ovo_login_notice') === '0';
  localStorage.setItem('ovo_login_notice', off ? '1' : '0');
  toast(off ? '已开启登录提醒' : '已关闭登录提醒');
  renderSecurityView();
}
function secSwitchAccount() {
  confirmBox('切换账号？当前登录状态会退出，需要重新输入账号密码。', () => {
    API.setAuth('', null);
    try { sessionStorage.removeItem('ovo_unlocked'); } catch (e) {}
    location.hash = '#login'; location.reload();
  });
}
/* ---- 应用锁 ---- */
function secToggleLock() {
  if (lockOn()) {
    confirmBox('关闭应用锁？关闭后进入网页版不再需要密码。', () => {
      localStorage.removeItem('ovo_pin'); localStorage.removeItem('ovo_pin_len');
      try { sessionStorage.removeItem('ovo_unlocked'); } catch (e) {}
      toast('已关闭应用锁');
      renderSecurityView();
    });
  } else secSetPinModal();
}
function secSetPinModal() {
  modal('设置应用锁', `<p class="tiny muted2 mb8">设置 4-6 位数字密码。密码只保存在本机，不会上传服务器；忘记后可用账号密码重新登录清除。</p>
    <div class="field"><label>数字密码</label><input id="pin1" type="password" inputmode="numeric" maxlength="6" placeholder="4-6 位数字"></div>
    <div class="field"><label>再输一次</label><input id="pin2" type="password" inputmode="numeric" maxlength="6" placeholder="确认密码"></div>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="pinOk">开启</button>`);
  $('#pinOk').onclick = () => {
    const a = ($('#pin1').value || '').trim(), b = ($('#pin2').value || '').trim();
    if (!/^\d{4,6}$/.test(a)) return toast('请输入 4-6 位数字');
    if (a !== b) return toast('两次输入不一致');
    localStorage.setItem('ovo_pin', secPin(a));
    localStorage.setItem('ovo_pin_len', String(a.length));
    try { sessionStorage.setItem('ovo_unlocked', '1'); } catch (e) {}
    closeModal(); toast('已开启，下次进入需要解锁'); renderSecurityView();
  };
}
function secToggleAutoLock() {
  const off = localStorage.getItem('ovo_autolock') === '0';
  localStorage.setItem('ovo_autolock', off ? '1' : '0');
  toast(off ? '已开启自动锁定' : '已关闭自动锁定');
  renderSecurityView();
}
function showLockScreen(msg) {
  if (!lockOn()) return;
  if ($('#lockWrap')) return;
  const w = document.createElement('div');
  w.id = 'lockWrap'; w.className = 'lock-wrap';
  w.innerHTML = `<div class="lock-card">
      <div class="lock-logo"><img src="/ovo-icon.png" alt="OVO"></div>
      <h2>解锁 OVO</h2>
      <p class="lock-tip" id="lockTip">${esc(msg || '输入应用锁密码继续')}</p>
      <div class="lock-dots" id="lockDots"></div>
      <div class="lock-pad">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="lock-key" data-k="${n}">${n}</button>`).join('')}
        <button class="lock-key ghost" data-k="forget">忘记</button>
        <button class="lock-key" data-k="0">0</button>
        <button class="lock-key ghost" data-k="del">⌫</button>
      </div>
      <button class="btn btn-primary lock-ok" id="lockOk" disabled>解锁</button>
    </div>`;
  document.body.appendChild(w);
  let buf = '';
  const need = Math.min(6, Math.max(4, Number(localStorage.getItem('ovo_pin_len') || 6) || 6));
  const dots = $('#lockDots'), ok = $('#lockOk');
  const paint = () => {
    dots.innerHTML = Array.from({ length: need }, (_, i) => `<i class="${i < buf.length ? 'on' : ''}"></i>`).join('');
    ok.disabled = buf.length !== need;
  };
  paint();
  w.querySelectorAll('.lock-key').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === 'del') buf = buf.slice(0, -1);
    else if (k === 'forget') {
      confirmBox('忘记应用锁密码？需要用账号密码重新登录，应用锁会被清除。', () => {
        localStorage.removeItem('ovo_pin'); localStorage.removeItem('ovo_pin_len');
        API.setAuth('', null);
        location.hash = '#login'; location.reload();
      });
      return;
    } else if (buf.length < need) buf += k;
    paint();
    if (buf.length === need) tryUnlock();
  });
  const tryUnlock = () => {
    if (buf.length !== need) return;
    if (secPin(buf) === localStorage.getItem('ovo_pin')) {
      try { sessionStorage.setItem('ovo_unlocked', '1'); } catch (e) {}
      w.classList.add('out');
      setTimeout(() => { w.remove(); boot(); }, 220);
    } else {
      const tip = $('#lockTip');
      if (tip) tip.textContent = '密码不正确，请重试';
      buf = ''; paint();
      w.classList.add('shake');
      setTimeout(() => w.classList.remove('shake'), 320);
    }
  };
  ok.onclick = tryUnlock;
}
/* ---- 数据与隐私 ---- */
async function secClearCache() {
  let n = 0;
  try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); n += ks.length; } } catch (e) {}
  try { localStorage.removeItem('ovo_lc'); n++; } catch (e) {}
  LC.cache = {}; MEM.friendsAt = 0; MEM.groupsAt = 0; MEM.ginfo = {}; MEM.ginfoAt = {};
  toast('缓存已清理' + (n ? '' : '（已经是空的）'));
}
function secClearChats() {
  confirmBox('清除本机聊天记录？清除后本机看不到历史消息，再进会话会从服务器重新拉一份，服务器不受影响。', () => {
    try { localStorage.removeItem('ovo_lc'); } catch (e) {}
    MEM.friendsAt = 0; MEM.groupsAt = 0; MEM.ginfo = {}; MEM.ginfoAt = {};
    toast('聊天记录已清除，重新进入会话会重新加载');
    if (S.view === 'chat') loadConversations();
  });
}
function secPolicy(kind) {
  const privacy = `<h3>我们收集的信息</h3>
    <p>账号注册登录所需的账号名、密码（加密存储，我们无法查看明文）、昵称、头像与个性签名；你主动发布的内容、上传的图片/视频/语音/文件；设备型号、操作系统版本、访问时间与错误日志。</p>
    <h3>收集与使用目的</h3>
    <p>1. 提供账号登录、内容发布、评论互动、消息通知等核心功能；<br>2. 保障服务安全：识别异常登录、拦截攻击与垃圾信息、防范欺诈；<br>3. 改进产品体验：统计功能使用情况与崩溃信息，该统计不用于识别你的个人身份。</p>
    <h3>我们如何保护你的数据</h3>
    <p>传输加密、密码加密存储、访问控制、日志审计；登录凭证与偏好设置仅保存在你的设备本地；我们不会出售你的个人信息，也不会将其用于本政策未载明的其他目的。</p>
    <h3>你的权利</h3>
    <p>你可以查阅、复制、更正、删除自己发布的内容，可以在「我的」修改昵称与签名，可以通过应用内反馈渠道申请注销账号；注销后我们将删除或匿名化你的个人信息，法律法规另有规定的除外。</p>
    <h3>未成年人保护</h3>
    <p>未满十八周岁的用户应在监护人陪同并同意下使用本应用；我们不会主动收集不满十四周岁儿童的个人信息。</p>
    <h3>联系我们</h3>
    <p>如对本政策有任何疑问、意见或投诉，可通过应用内反馈渠道联系我们，我们将在十五个工作日内答复。</p>`;
  const terms = `<h3>一、账号与身份</h3>
    <p>你应使用真实、合法的信息注册账号，不得冒用他人身份、不得批量注册或买卖账号；账号及密码由你自行保管，发现账号被盗用应立即修改密码并通过应用内反馈渠道告知我们。</p>
    <h3>二、内容规范</h3>
    <p>禁止发布：危害国家安全、泄露国家秘密、颠覆国家政权、破坏国家统一与民族团结的内容；宣扬邪教和封建迷信、散布谣言、扰乱社会秩序的内容；淫秽色情、暴力、恐怖或教唆犯罪的内容；侮辱诽谤他人、侵害他人合法权益、恶意曝光他人隐私、诈骗与垃圾广告、木马病毒及任何形式的引流欺诈内容；民族歧视、地域歧视、性别歧视及任何形式的仇恨言论；诱导自残或其他侵害未成年人权益的内容。</p>
    <h3>三、社区行为</h3>
    <p>理性表达，禁止人身攻击与骚扰；禁止利用技术手段刷量、刷关注、刷评论，或使用自动化脚本干扰服务正常运行；转载他人作品须获得授权并注明来源。</p>
    <h3>四、违规处理</h3>
    <p>对违反本守则的内容，我们有权采取删除内容、限制功能、禁言、暂停或终止账号等措施；涉嫌违法犯罪的，我们将依法保存记录并向有关主管部门报告。</p>
    <h3>五、其他</h3>
    <p>本守则依据《中华人民共和国网络安全法》《数据安全法》《个人信息保护法》《未成年人保护法》《民法典》《互联网信息服务管理办法》《网络信息内容生态治理规定》等法律法规制定，执行与解释适用中华人民共和国法律。</p>`;
  modal(kind === 'privacy' ? '隐私政策' : '用户守则',
    `<div class="policy-box">${kind === 'privacy' ? privacy : terms}</div>`);
}
function secCopyUid() {
  const me = API.getMe() || {};
  copyText(String(me.uid || '')).then(ok => toast(ok ? '账号 ID 已复制：' + me.uid : '复制失败，请手动记录：' + me.uid));
}
async function secDiagnose() {
  modal('网络诊断', `<div id="diagBox"><div class="spin" style="margin:20px auto"></div><p class="tiny muted2" style="text-align:center">正在检测服务器…</p></div>`);
  const lines = [];
  const t0 = Date.now();
  let okCount = 0, ms = [];
  for (let i = 0; i < 3; i++) {
    const s = Date.now();
    const r = await API.ping();
    const d = Date.now() - s;
    if (r.code === 200) { okCount++; ms.push(d); }
    lines.push(`第 ${i + 1} 次：${r.code === 200 ? '可达' : '失败'} · ${d} ms`);
  }
  const avg = ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : 0;
  const box = $('#diagBox'); if (!box) return;
  box.innerHTML = `<div class="diag-head ${okCount ? 'ok' : 'bad'}">${okCount ? '服务器可达' : '服务器不可达'}</div>
    <div class="diag-grid">
      <div><b>${avg || '-'}</b><small>平均延迟 (ms)</small></div>
      <div><b>${okCount}/3</b><small>连通次数</small></div>
      <div><b>${Date.now() - t0}</b><small>总耗时 (ms)</small></div>
    </div>
    <pre class="diag-pre">${esc(lines.join('\n'))}\n版本：${esc(BUILD)}\n网络：${esc((navigator.connection && navigator.connection.effectiveType) || '未知')}\n在线：${navigator.onLine ? '是' : '否'}</pre>
    <p class="tiny muted2">若服务器不可达，请检查网络或稍后重试；接口延迟长期偏高可切换网络再试。</p>`;
}
function secCopyLogs() {
  const me = API.getMe() || {};
  const nl = (SEC.logs && SEC.logs[0]) || secLastSeen() || {};
  const txt = [
    'OVO Web 诊断日志',
    '版本：' + BUILD,
    '时间：' + new Date().toLocaleString('zh-CN'),
    '账号：' + (me.uid || '') + ' / ' + (me.nickname || ''),
    'UA：' + navigator.userAgent,
    '语言：' + navigator.language,
    '在线：' + (navigator.onLine ? 'yes' : 'no'),
    '屏幕：' + innerWidth + 'x' + innerHeight + ' dpr=' + (window.devicePixelRatio || 1),
    '最近登录：' + [nl.time, nl.device, nl.ip].filter(Boolean).join(' · '),
    '应用锁：' + (lockOn() ? 'on' : 'off'),
  ].join('\n');
  copyText(txt).then(ok => toast(ok ? '日志已复制' : '复制失败，请长按选择'));
}

/* 自动锁定：离开超过 5 分钟回来要重新解锁 */
let __lockHiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { __lockHiddenAt = Date.now(); return; }
  const on = lockOn() && localStorage.getItem('ovo_autolock') !== '0';
  if (on && __lockHiddenAt && Date.now() - __lockHiddenAt > 5 * 60 * 1000) {
    try { sessionStorage.removeItem('ovo_unlocked'); } catch (e) {}
    showLockScreen('离开较久，已自动上锁');
  }
});
/* 启动时做一次登录异常检测（每次启动只提醒一次） */
function secBootCheck() {
  if (!API.token || localStorage.getItem('ovo_login_notice') === '0') return;
  if (sessionStorage.getItem('ovo_login_checked')) return;
  sessionStorage.setItem('ovo_login_checked', '1');
  API.loginLogs().then(r => {
    if (r.code !== 200) return;
    SEC.logs = (r.data && r.data.logs) || [];
    const nl = secNewLogin();
    if (nl) { toast('检测到新设备登录：' + (nl.time || '') + ' · ' + secDev(nl)); secMarkSeen(nl); }
    else if (SEC.logs[0]) secMarkSeen(SEC.logs[0]);
  }).catch(() => {});
}
