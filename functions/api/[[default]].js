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
    return json({ ok: true, on: !!v.on, reason: v.reason || '', time: v.time || '' });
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
  try {
    await ghWrite('maintenance.json', obj, (obj.on ? '维护开启：' : '维护关闭：') + (obj.reason || ''));
  } catch (e) {
    return json({ ok: false, code: 503, msg: String(e.message || e) }, 503);
  }
  return json({ ok: true, on: obj.on, reason: obj.reason, time: obj.time });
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
    const tid = setTimeout(() => ctl.abort(), 6000);
    try {
      const r = await fetch(UPSTREAM + t + '?sharecode=' + SHARE_CODE, {
        headers: { 'X-OVO-Client': CLIENT_KEY, 'Accept': 'application/json' }, signal: ctl.signal,
      });
      clearTimeout(tid);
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
  const qs = search ? (search + '&sharecode=' + SHARE_CODE) : ('?sharecode=' + SHARE_CODE);
  const target = UPSTREAM + path + qs;
  const h = new Headers();
  for (const [k, v] of request.headers) {
    if (/^(content-type|accept|accept-language|x-token|authorization|range|cookie)$/i.test(k)) h.set(k, v);
  }
  h.set('X-OVO-Client', CLIENT_KEY);
  h.set('User-Agent', 'Mozilla/5.0');
  h.set('Referer', UPSTREAM + '/');
  const init = { method: request.method, headers: h, redirect: 'follow' };
  if (!/^(GET|HEAD)$/i.test(request.method)) {
    try { init.body = await request.arrayBuffer(); } catch (e) {}
  }
  const ctl = new AbortController();
  const tid = setTimeout(() => ctl.abort(), 15000);
  init.signal = ctl.signal;
  try {
    const r = await fetch(target, init);
    clearTimeout(tid);
    const buf = await r.arrayBuffer();
    const out = new Headers(CORS);
    ['content-type', 'content-disposition', 'cache-control', 'accept-ranges', 'content-encoding'].forEach(k => {
      const v = r.headers.get(k);
      if (v && k !== 'content-encoding') out.set(k, v);
    });
    return new Response(buf, { status: r.status, headers: out });
  } catch (e) {
    clearTimeout(tid);
    return json({
      code: 502, msg: '官方服务器连接失败', reason: String(e && e.name === 'AbortError' ? '请求超时' : (e.message || e)),
      detail: { target: HOST },
    }, 502);
  }
}

export async function onRequest(context) {
  const { request } = context;
  const u = new URL(request.url);
  const path = u.pathname;
  if (request.method === 'OPTIONS') return new Response('', { status: 204, headers: CORS });
  if (path === '/api/maintenance') return handleMaintenance(request);
  if (path === '/api/webnotice') return handleWebNotice(request);
  if (path === '/api/srvdiag') return handleDiag();
  return forward(request, path, u.search);
}
