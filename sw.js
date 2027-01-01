/**
 * OVO Web —— 静态站接口代理 Service Worker
 *
 * 背景：站点改由 GitHub Pages 静态托管后，原来的 /api/* 边缘函数没有了。
 * 这个 SW 在浏览器里补回同样的能力：
 *   1) 把 /api/* 反代到官方服务器，注入 sharecode 与 X-OVO-Client，透传 X-Token；
 *   2) 前端用 POST + __method:GET 的读接口，在这里还原成 GET + query；
 *   3) /api/maintenance、/api/maintenance_log、/api/webnotice 从 GitHub 原始文件读，
 *      写操作（改维护开关）在静态版不支持，返回明确提示；
 *   4) 大文件透传 Range，音视频拖动进度可用。
 */

const HOST = 'a9dff57310a1c009a.app.workbuddy.host';
const UPSTREAM = 'https://' + HOST;
const SHARE_CODE = '2AADU6GCOD';
const CLIENT_KEY = 'OVO-CLIENT-9f3a7c1e5b284d06a7c3e1f0b95d4821';
const RAW = 'https://raw.githubusercontent.com/xuxiaofeng2026-debug/OvO/main/';

function jsonRes(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=UTF-8', 'cache-control': 'no-store' },
  });
}

async function rawJson(file) {
  try {
    const r = await fetch(RAW + file + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  }
}

async function maintenance() {
  const v = await rawJson('maintenance.json');
  if (!v) return { ok: true, on: false, reason: '', time: '', until: '' };
  let on = !!v.on;
  let expired = false;
  if (on && v.until) {
    const t = Date.parse(v.until);
    if (!isNaN(t) && Date.now() >= t) { on = false; expired = true; }
  }
  return { ok: true, on, expired, reason: on ? (v.reason || '') : '', time: v.time || '', until: v.until || '' };
}

function cookieVal(c, k) {
  if (!c) return '';
  const m = new RegExp('(?:^|;\\s*)' + k + '=([^;]*)').exec(c);
  return m ? decodeURIComponent(m[1]) : '';
}

async function forward(req) {
  const u = new URL(req.url);
  const path = u.pathname;
  const qs = new URLSearchParams(u.search);
  const qToken = qs.get('_t') || '';
  qs.delete('_t');

  let method = (req.method || 'GET').toUpperCase();
  let bodyText = null;
  if (method !== 'GET' && method !== 'HEAD') {
    try { bodyText = await req.text(); } catch (e) { bodyText = null; }
  }

  // 前端把读接口也走 POST，带 __method:'GET' 标记
  if (bodyText) {
    let j = null;
    try { j = JSON.parse(bodyText); } catch (e) { j = null; }
    if (j && j.__method) {
      const m = String(j.__method).toUpperCase();
      delete j.__method;
      if (m === 'GET' || m === 'HEAD') {
        method = m;
        for (const k of Object.keys(j)) {
          if (j[k] === undefined || j[k] === null) continue;
          qs.set(k, typeof j[k] === 'object' ? JSON.stringify(j[k]) : String(j[k]));
        }
        bodyText = null;
      } else {
        method = m;
        bodyText = JSON.stringify(j);
      }
    }
  }

  qs.set('sharecode', SHARE_CODE);
  const target = UPSTREAM + path + '?' + qs.toString();

  const h = new Headers();
  ['content-type', 'accept', 'accept-language', 'range', 'cookie'].forEach((k) => {
    const v = req.headers.get(k);
    if (v) h.set(k, v);
  });
  const tok = qToken || req.headers.get('X-Token') || cookieVal(req.headers.get('cookie') || '', 'ovo_t');
  if (tok) { h.set('X-Token', tok); h.set('Authorization', 'Bearer ' + tok); }
  h.set('X-OVO-Client', CLIENT_KEY);
  h.set('User-Agent', 'Mozilla/5.0');
  h.set('Referer', UPSTREAM + '/');

  const init = { method, headers: h, redirect: 'follow' };
  if (bodyText && method !== 'GET' && method !== 'HEAD') init.body = bodyText;

  try {
    const r = await fetch(target, init);
    const buf = await r.arrayBuffer();
    const out = new Headers();
    ['content-type', 'content-disposition', 'accept-ranges', 'content-range'].forEach((k) => {
      const v = r.headers.get(k);
      if (v) out.set(k, v);
    });
    out.set('cache-control', 'no-store');
    return new Response(buf, { status: r.status, headers: out });
  } catch (e) {
    return jsonRes({ code: 502, msg: '官方服务器连不上', reason: String((e && e.message) || e), detail: { target: HOST } }, 502);
  }
}

async function route(req) {
  const u = new URL(req.url);
  const path = u.pathname.replace(/\/+$/, '') || '/';
  if (path === '/api/maintenance') {
    if (req.method === 'POST') return jsonRes({ ok: false, code: 503, msg: '静态部署版不支持在网页上改维护状态，需要时让站长改仓库里的 maintenance.json' }, 503);
    return jsonRes(await maintenance());
  }
  if (path === '/api/maintenance_log') {
    const v = await rawJson('maintenance-log.json');
    return jsonRes({ ok: true, list: Array.isArray(v) ? v : [] });
  }
  if (path === '/api/webnotice') {
    if (req.method === 'POST') return jsonRes({ ok: false, error: '静态部署版不支持在网页上发布公告' }, 503);
    const v = await rawJson('webnotice.json');
    return jsonRes({ ok: true, notice: v || null });
  }
  if (path === '/api/srvdiag') {
    const t0 = Date.now();
    try {
      const r = await fetch(UPSTREAM + '/api/health?sharecode=' + SHARE_CODE, { headers: { 'X-OVO-Client': CLIENT_KEY, 'Accept': 'application/json' } });
      const txt = (await r.text()).replace(/\s+/g, ' ').slice(0, 200);
      return jsonRes({ ok: true, reachable: r.status >= 200 && r.status < 500, reason: '', upstream: HOST, region: 'GitHub Pages + SW', probes: [{ target: '/api/health', status: r.status, ms: Date.now() - t0, body: txt }] });
    } catch (e) {
      return jsonRes({ ok: true, reachable: false, reason: '浏览器直连官方服务器失败', upstream: HOST, region: 'GitHub Pages + SW', probes: [{ target: '/api/health', status: 0, ms: Date.now() - t0, err: String((e && e.message) || e) }] });
    }
  }
  return forward(req);
}

self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  let u;
  try { u = new URL(req.url); } catch (err) { return; }
  if (u.origin !== self.location.origin) return;
  if (!u.pathname.startsWith('/api/')) return;
  e.respondWith(route(req.clone()));
});
