/**
 * OVO Web —— EdgeOne Pages 边缘函数（/functions/api/[[default]].js）
 *
 * 作用：给 EdgeOne Makers 部署提供与 Vercel 版等价的 /api/* 能力。
 *   1) 除本站自有接口外，全部反代官方服务器，注入 sharecode 与 X-OVO-Client，透传 X-Token；
 *   2) /api/maintenance、/api/webnotice 读写 GitHub 仓库里的 JSON（内置令牌，异或混淆，不外显）；
 *   3) /api/srvdiag 从边缘节点探一次官方上游，返回可达性与耗时。
 * 部署位置：仓库根目录 functions/api/[[default]].js，路由 /api/任意路径。
 */

const HOST = 'a9dff57310a1c009a.app.workbuddy.host';
const UPSTREAM = 'https://' + HOST;
const SHARE_CODE = '2AADU6GCOD';
const CLIENT_KEY = 'OVO-CLIENT-9f3a7c1e5b284d06a7c3e1f0b95d4821';

const GH_REPO = 'xuxiaofeng2026-debug/OvO';
const GH_BRANCH = 'main';
const GH_KEY = 'ovo-web-note';
const GH_TOKEN_X = 'CB8bRQIHPV0PGytUXjU7fEIpLmxeHBY1Lg5eHyAHJ1VdMCMWJAMGdCIfAWk2BT0WGwIhVDMfFWo+IQJXIkQdTBAqBUtWFxIROhokFBUsUHwvNzU0JAYuHSBWL0kj';
const ADMIN_UIDS = [1008, 8486];

// 这些接口官方只认 GET：前端统一用 POST 发 JSON，这里要还原成 GET + query（与 Vercel 版一致）
const GET_APIS = new Set([
  '/api/health', '/api/email_my', '/api/users', '/api/notifications',
  '/api/friends', '/api/friend_reqs', '/api/blocks',
  '/api/group_list', '/api/group_info', '/api/group_qr_join',
  '/api/vfeed', '/api/vfav_list', '/api/videos_of',
  '/api/announcement', '/api/admin_list', '/api/admin_banned',
  '/api/checkin_my', '/api/checkin_rank', '/api/coin_my',
  '/api/newyear', '/api/newyear_messages', '/api/e2e_keys',
  '/api/sticker_list', '/api/sticker_mine', '/api/sticker_pack_list', '/api/font_list',
  '/api/history', '/api/stream', '/api/bin', '/api/contributors', '/api/forum_replies',
  '/api/profile', '/api/me', '/api/settings', '/api/search', '/api/msg_list', '/api/group_msgs',
]);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Token,Authorization,X-Maint-Key,X-OVO-Client',
  'Access-Control-Max-Age': '86400',
};

function b64d(s) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function ghToken() {
  const raw = b64d(GH_TOKEN_X);
  const k = GH_KEY;
  let s = '';
  for (let i = 0; i < raw.length; i++) s += String.fromCharCode(raw[i] ^ k.charCodeAt(i % k.length));
  return s;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ 'content-type': 'application/json; charset=UTF-8', 'cache-control': 'no-store' }, CORS),
  });
}

/* ---------- GitHub 读写 ---------- */
const cache = new Map();

async function ghRead(file) {
  const hit = cache.get(file);
  if (hit && Date.now() - hit.at < 8000) return hit.val;
  const url = 'https://raw.githubusercontent.com/' + GH_REPO + '/' + GH_BRANCH + '/' + file + '?t=' + Date.now();
  const ctl = new AbortController();
  const tid = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'ovo-edge', 'Accept': 'application/json' }, signal: ctl.signal });
    clearTimeout(tid);
    if (!r.ok) return hit ? hit.val : null;
    const val = await r.json().catch(() => null);
    if (val) cache.set(file, { at: Date.now(), val });
    return val;
  } catch (e) {
    clearTimeout(tid);
    return hit ? hit.val : null;
  }
}

async function ghWrite(file, obj, message) {
  const tok = ghToken();
  const api = 'https://api.github.com/repos/' + GH_REPO + '/contents/' + encodeURI(file);
  const h = {
    'Authorization': 'Bearer ' + tok,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'ovo-edge',
    'Content-Type': 'application/json',
  };
  let sha = '';
  try {
    const g = await fetch(api + '?ref=' + GH_BRANCH, { headers: h });
    if (g.ok) { const j = await g.json(); sha = j.sha || ''; }
  } catch (e) {}
  const body = JSON.stringify(obj, null, 2) + '\n';
  const payload = {
    message: message || ('chore: 更新 ' + file),
    content: btoa(unescape(encodeURIComponent(body))),
    branch: GH_BRANCH,
  };
  if (sha) payload.sha = sha;
  const r = await fetch(api, { method: 'PUT', headers: h, body: JSON.stringify(payload) });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error('GitHub 写入失败 ' + r.status + ' ' + t.slice(0, 160));
  }
  cache.delete(file);
  return true;
}

/* ---------- 管理员校验 ---------- */
async function adminUid(request) {
  const tok = request.headers.get('X-Token') || (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return 0;
  try {
    const r = await fetch(UPSTREAM + '/api/profile?sharecode=' + SHARE_CODE, {
      headers: { 'X-OVO-Client': CLIENT_KEY, 'X-Token': tok, 'Authorization': 'Bearer ' + tok, 'Accept': 'application/json' },
    });
    const j = await r.json().catch(() => null);
    const d = (j && (j.data || j)) || {};
    const uid = Number(d.uid || d.id || (d.user && d.user.uid) || 0);
    return uid;
  } catch (e) {
    return 0;
  }
}

/* ---------- 自有接口 ---------- */
async function handleMaintenance(request) {
  if (request.method === 'GET') {
    const v = await ghRead('maintenance.json');
    if (!v) return json({ ok: true, on: false, reason: '', time: '' });
    // 自动结束：维护文件里带 until 时，到点即按“已结束”返回，不需要人守着关
    let on = !!v.on, expired = false;
    if (on && v.until) {
      const t = Date.parse(v.until);
      if (!isNaN(t) && Date.now() >= t) { on = false; expired = true; }
    }
    return json({ ok: true, on, expired, reason: on ? (v.reason || '') : '', time: v.time || '', until: v.until || '' });
  }
  if (request.method !== 'POST') return json({ ok: false, msg: 'method not allowed' }, 405);
  const uid = await adminUid(request);
  if (!ADMIN_UIDS.includes(uid)) return json({ ok: false, code: 403, msg: '只有管理员可以修改维护状态' }, 403);
  let body = {};
  try { body = JSON.parse(await request.text()); } catch (e) { body = {}; }
  const obj = {
    on: body.on === true || body.on === 1 || body.on === '1' || body.on === 'true',
    reason: String(body.reason || '').slice(0, 400),
    time: new Date().toISOString(),
    by: uid,
  };
  if (obj.on && body.until) {
    const t = Date.parse(body.until);
    if (!isNaN(t)) obj.until = new Date(t).toISOString();
  }
  try {
    await ghWrite('maintenance.json', obj, (obj.on ? '维护开启：' : '维护关闭：') + (obj.reason || ''));
  } catch (e) {
    return json({ ok: false, code: 503, msg: String(e.message || e) }, 503);
  }
  // 留一条历史（失败不影响开关本身）
  try {
    const oldLog = await ghRead('maintenance-log.json');
    const list = Array.isArray(oldLog) ? oldLog : [];
    list.unshift(obj);
    await ghWrite('maintenance-log.json', list.slice(0, 60), '维护记录 +1');
  } catch (e) {}
  return json({ ok: true, on: obj.on, reason: obj.reason, time: obj.time, until: obj.until || '' });
}

async function handleMaintenanceLog(request) {
  if (request.method !== 'GET') return json({ ok: false, msg: 'method not allowed' }, 405);
  const v = await ghRead('maintenance-log.json');
  return json({ ok: true, list: Array.isArray(v) ? v : [] });
}

async function handleWebNotice(request) {
  if (request.method === 'GET') {
    const v = await ghRead('webnotice.json');
    return json({ ok: true, notice: v || null });
  }
  if (request.method !== 'POST') return json({ ok: false, msg: 'method not allowed' }, 405);
  const uid = await adminUid(request);
  if (uid !== 1008) return json({ ok: false, code: 403, error: '仅 UID 1008 可以发布官方网页公告' }, 403);
  let body = {};
  try { body = JSON.parse(await request.text()); } catch (e) { body = {}; }
  const content = String(body.content || '').trim().slice(0, 4000);
  if (!content) return json({ ok: false, error: '公告内容不能为空' }, 400);
  const obj = {
    title: String(body.title || '官方网页公告').slice(0, 60),
    content,
    time: new Date().toISOString(),
    by: uid,
  };
  try {
    await ghWrite('webnotice.json', obj, '官方网页公告更新');
  } catch (e) {
    return json({ ok: false, error: String(e.message || e) }, 503);
  }
  return json({ ok: true, notice: obj });
}

async function handleDiag() {
  const probes = [];
  for (const t of ['/api/gate', '/api/health']) {
    const t0 = Date.now();
    const ctl = new AbortController();
    const tid = setTimeout(() => ctl.abort(), 5000);
    const mark = Symbol('to');
    const tm = new Promise(res => setTimeout(() => res(mark), 5500));
    try {
      const r = await Promise.race([fetch(UPSTREAM + t + '?sharecode=' + SHARE_CODE, {
        headers: { 'X-OVO-Client': CLIENT_KEY, 'Accept': 'application/json' }, signal: ctl.signal,
      }), tm]);
      clearTimeout(tid);
      if (r === mark) { probes.push({ target: t, status: 0, ms: Date.now() - t0, err: '超时（边缘节点到官方服务器不通）' }); continue; }
      const txt = (await r.text()).replace(/\s+/g, ' ').slice(0, 200);
      probes.push({ target: t, status: r.status, ms: Date.now() - t0, body: txt });
    } catch (e) {
      clearTimeout(tid);
      probes.push({ target: t, status: 0, ms: Date.now() - t0, err: String(e && e.message || e).slice(0, 160) });
    }
  }
  const alive = probes.some(p => p.status >= 200 && p.status < 500);
  return json({ ok: true, reachable: alive, reason: alive ? '' : '边缘节点连不上官方服务器', upstream: HOST, region: 'EdgeOne', probes });
}

/* ---------- 反代官方 ---------- */
async function forward(request, path, search) {
  const qsIn = new URLSearchParams(search || '');
  // 前端把登录态放在查询参数 _t（老 Vercel 版约定）：转成 X-Token 头，再把它从查询里去掉
  const qToken = qsIn.get('_t') || '';
  qsIn.delete('_t');
  const rest = qsIn.toString();

  let method = (request.method || 'GET').toUpperCase();
  let buf = null;
  if (method !== 'GET' && method !== 'HEAD') {
    try { buf = await request.arrayBuffer(); } catch (e) { buf = null; }
  }
  // __method：前端把读接口也走 POST 时带的覆盖标记（老 Vercel 版约定）
  // 注意：不能只认 application/json —— 前端在部分场景会发 text/plain（避免跨域预检），
  // 这里按「能解析成 JSON 就算」来判断，否则 __method 会被丢掉。
  if (buf && buf.byteLength) {
    try {
      const j = JSON.parse(new TextDecoder().decode(buf));
      if (j && j.__method) {
        const m = String(j.__method).toUpperCase();
        delete j.__method;
        if (m === 'GET' || m === 'HEAD') {
          method = m;
          buf = null;
          // 参数改走查询串，否则 GET 会被当成无参请求（老实现把参数直接丢了）
          for (const k of Object.keys(j)) {
            if (j[k] === undefined || j[k] === null) continue;
            qsIn.set(k, typeof j[k] === 'object' ? JSON.stringify(j[k]) : String(j[k]));
          }
        } else { method = m; buf = new TextEncoder().encode(JSON.stringify(j)).buffer; }
      }
    } catch (e) {}
  }
  const rest2 = qsIn.toString();

  if (DOWN_UNTIL > Date.now()) return upstreamFail('刚刚连不上，60 秒内直接快速失败');
  const target = UPSTREAM + path + (rest2 ? ('?' + rest2 + '&sharecode=' + SHARE_CODE) : ('?sharecode=' + SHARE_CODE));
  const h = new Headers();
  for (const [k, v] of request.headers) {
    if (/^(content-type|accept|accept-language|x-token|authorization|range|cookie)$/i.test(k)) h.set(k, v);
  }
  const tok = qToken || h.get('X-Token') || (h.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (tok) { h.set('X-Token', tok); h.set('Authorization', 'Bearer ' + tok); }
  h.set('X-OVO-Client', CLIENT_KEY);
  h.set('User-Agent', 'Mozilla/5.0');
  h.set('Referer', UPSTREAM + '/');

  const init = { method, headers: h, redirect: 'follow' };
  if (buf && method !== 'GET' && method !== 'HEAD') init.body = buf;

  // 硬超时：不依赖 AbortController（部分边缘运行时不触发），用 Promise.race 保证 8 秒内一定有响应
  const fetchOnce = (async () => {
    const r = await fetch(target, init);
    const body = await r.arrayBuffer();
    return { r, body };
  })();
  const timeUp = new Promise(resolve => setTimeout(() => resolve(null), 8000));
  let got = null;
  try { got = await Promise.race([fetchOnce, timeUp]); } catch (e) { got = null; }
  if (!got) { markDown(); return upstreamFail('官方服务器 8 秒内没有响应'); }
  clearDown();
  const out = new Headers(CORS);
  ['content-type', 'content-disposition', 'cache-control', 'accept-ranges'].forEach(k => {
    const v = got.r.headers.get(k);
    if (v) out.set(k, v);
  });
  return new Response(got.body, { status: got.r.status, headers: out });
}

/* ---------- 熔断：连续失败就快速失败，别让每个请求都等 8 秒 ---------- */
let DOWN_UNTIL = 0, FAILS = 0;
function markDown() {
  FAILS += 1;
  if (FAILS >= 2) DOWN_UNTIL = Date.now() + 60000;
}
function clearDown() { FAILS = 0; DOWN_UNTIL = 0; }
function upstreamFail(why) {
  return json({
    code: 502, msg: '官方服务器连不上', reason: why,
    detail: { target: HOST, cooldown: DOWN_UNTIL > Date.now() },
  }, 502);
}

export async function onRequest(context) {
  const { request } = context;
  const u = new URL(request.url);
  const path = u.pathname;
  if (request.method === 'OPTIONS') return new Response('', { status: 204, headers: CORS });
  if (path === '/api/maintenance') return handleMaintenance(request);
  if (path === '/api/maintenance_log') return handleMaintenanceLog(request);
  if (path === '/api/webnotice') return handleWebNotice(request);
  if (path === '/api/srvdiag') return handleDiag();
  return forward(request, path, u.search);
}
