/**
 * OVO Web —— Vercel Serverless 反向代理
 *
 * 本文件是 Vercel 的捕获路由：/api/* 全部进入这里。
 * vercel.json 另把 /data/uploads/* 重写成 /api/__img?p=*，也由这里代理。
 *
 * 代理请求官方服务器，注入 sharecode 与 X-OVO-Client，透传 X-Token。
 * 零依赖，仅用 Node 内置模块。
 */
const https = require('https');

const HOST = 'a9dff57310a1c009a.app.workbuddy.host';
const UPSTREAM = 'https://' + HOST;
const BACKUP_IPS = ['120.53.95.193', '120.53.70.50'];
const SHARE_CODE = '2AADU6GCOD';
const CLIENT_KEY = 'OVO-CLIENT-9f3a7c1e5b284d06a7c3e1f0b95d4821';

// Serverless 单次请求有时限：超时压到 4.5s，重试 2 次
const RETRY = 2;
const TIMEOUT = 4500;          // JSON 接口：单次 4.5s，失败重试
const TIMEOUT_BIN = 30000;     // 文件流：单次 30s（下载大文件用）
const sleep = ms => new Promise(r => setTimeout(r, ms));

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
]);

function once(targetUrl, method, headers, bodyBuf, useIp, timeout) {
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrl);
    const options = {
      hostname: useIp || u.hostname, port: 443, path: u.pathname + u.search,
      method, headers, timeout: timeout || TIMEOUT, servername: useIp ? HOST : u.hostname,
    };
    const r = https.request(options, upstreamRes => {
      const chunks = [];
      upstreamRes.on('data', c => chunks.push(c));
      upstreamRes.on('end', () => resolve({
        buf: Buffer.concat(chunks),
        ct: upstreamRes.headers['content-type'] || '',
        status: upstreamRes.statusCode || 200,
        headers: upstreamRes.headers
      }));
    });
    r.on('error', reject);
    r.on('timeout', () => r.destroy(new Error('官方服务器响应超时')));
    if (bodyBuf && (method === 'POST' || method === 'PUT' || method === 'PATCH')) r.end(bodyBuf);
    else r.end();
  });
}


// 匿名访客（分享页未登录）可以读取的公开只读接口；代理会用内置游客账号补一个 token
const PUBLIC_READ = new Set([
  '/api/history', '/api/users', '/api/friends', '/api/group_list', '/api/group_info',
  '/api/vfeed', '/api/vfav_list', '/api/videos_of', '/api/announcement', '/api/checkin_rank',
  '/api/contributors', '/api/forum_replies', '/api/stream', '/api/newyear_messages',
  '/api/sticker_list', '/api/sticker_pack_list',
]);

// 内置游客账号：仅用于匿名读取群聊历史等公开内容，不代表访客身份
const GUEST_ACCOUNT = { name: 'ovotest1437', password: 'OvoTest123456' };
let guestCache = { token: '', at: 0 };

async function guestToken() {
  if (guestCache.token && Date.now() - guestCache.at < 18 * 60 * 1000) return guestCache.token;
  const body = Buffer.from(JSON.stringify(GUEST_ACCOUNT));
  const h = {
    'Content-Type': 'application/json', 'Accept': 'application/json',
    'X-OVO-Client': CLIENT_KEY, 'Host': HOST, 'User-Agent': 'Mozilla/5.0', 'Referer': UPSTREAM + '/',
  };
  try {
    const r = await once(UPSTREAM + '/api/login?sharecode=' + SHARE_CODE, 'POST', h, body, null, TIMEOUT);
    let j = {}; try { j = JSON.parse(r.buf.toString('utf8')); } catch (e) {}
    const t = j.token || (j.data && j.data.token) || '';
    if (t) { guestCache = { token: t, at: Date.now() }; return t; }
  } catch (e) { /* 游客登录失败，返回空 token */ }
  return '';
}



/* ================= 应用版：GitHub Releases 实时版本 / 安装包 ================= */
const APP_REPOS = { android: 'rswmovo/ovo-chatslo-android', ios: 'rswmovo/ovo-chatslo-ios' };
const APP_EXT = { android: 'apk', ios: 'ipa' };
// 电脑版：仓库名可能还没建，按顺序探测；资源名约定 *-portable.exe / *-setup.exe
// 电脑版安装包放在本站仓库的 release 里（desktop-3.0.55）：便携版 / 安装版两个 exe
const WIN_REPO = 'xuxiaofeng2026-debug/OvO';
const WIN_TAG = 'desktop-3.0.55';
const WIN_VERSION = '3.0.55';

async function ghLatest(repo, timeout) {
  // 不走 GitHub API（有速率限制），直接读 releases/latest 的 302 跳转拿 tag
  let url = 'https://github.com/' + repo + '/releases/latest';
  for (let i = 0; i < 3; i++) {
    const r = await once(url, 'GET', { 'User-Agent': 'OVO-Web' }, null, null, timeout || 8000);
    if (r.status >= 300 && r.status < 400 && r.headers.location) {
      const loc = r.headers.location;
      const m = String(loc).match(/\/releases\/tag\/([^\/?#]+)/);
      if (m) return { tag: decodeURIComponent(m[1]) };
      url = loc.startsWith('http') ? loc : 'https://github.com' + loc;
      continue;
    }
    // 有些网络环境会直接 200 返回页面，从 HTML 里兜底找 tag
    const html = r.buf.toString('utf8');
    const m = html.match(/\/releases\/tag\/([^"'\s\/]+)/);
    if (m) return { tag: decodeURIComponent(m[1]) };
    break;
  }
  return null;
}

async function handleGhRel(req, res, which) {
  const p = String(which || 'android').toLowerCase();
  if (p === 'win') return handleWinRel(req, res, String((req.query && (Array.isArray(req.query.kind) ? req.query.kind[0] : req.query.kind)) || ''));
  const repo = APP_REPOS[p];
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
  if (!repo) { res.statusCode = 400; return res.end(JSON.stringify({ ok: false, error: '未知平台' })); }
  try {
    const info = await ghLatest(repo);
    if (!info) throw new Error('读取 Releases 失败');
    const version = String(info.tag).replace(/^v/i, '');
    const name = repo.split('/')[1] + '-' + version + '.' + APP_EXT[p];
    res.end(JSON.stringify({
      ok: true, platform: p, repo, tag: info.tag, version,
      asset: { name, url: 'https://github.com/' + repo + '/releases/download/' + encodeURIComponent(info.tag) + '/' + encodeURIComponent(name) },
      download: '/api/appdl?p=' + p + '&v=' + encodeURIComponent(version),
    }));
  } catch (e) {
    res.statusCode = 502;
    res.end(JSON.stringify({ ok: false, error: e.message || '读取失败' }));
  }
}

async function fetchAsset(url, depth) {
  const r = await once(url, 'GET', { 'User-Agent': 'OVO-Web', 'Accept': '*/*' }, null, null, 25000);
  if (r.status >= 300 && r.status < 400 && r.headers.location && (depth || 0) < 5) {
    const loc = r.headers.location;
    return fetchAsset(loc.startsWith('http') ? loc : 'https://github.com' + loc, (depth || 0) + 1);
  }
  return r;
}


/* 电脑版：便携版 / 安装版两个 exe */
async function winLatest() {
  return { repo: WIN_REPO, tag: WIN_TAG, version: WIN_VERSION };
}
function winAssetName(version, kind) {
  return 'ovo-chatslo-desktop-' + version + (kind === 'installer' ? '-setup.exe' : '-portable.exe');
}
async function handleWinRel(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
  try {
    const info = await winLatest();
    if (!info) { res.statusCode = 404; return res.end(JSON.stringify({ ok: false, error: '电脑版安装包还在制作中，稍后再来' })); }
    res.end(JSON.stringify({
      ok: true, platform: 'win', repo: info.repo, tag: info.tag, version: info.version,
      portable: { name: winAssetName(info.version, 'portable'), url: '/dl/' + winAssetName(info.version, 'portable') },
      installer: { name: winAssetName(info.version, 'installer'), url: '/dl/' + winAssetName(info.version, 'installer') },
    }));
  } catch (e) {
    res.statusCode = 502;
    res.end(JSON.stringify({ ok: false, error: e.message || '读取失败' }));
  }
}
async function handleWinDl(req, res, kind) {
  const k = kind === 'installer' ? 'installer' : 'portable';
  try {
    const info = await winLatest();
    if (!info) { res.statusCode = 404; return res.end('电脑版安装包还在制作中，稍后再来'); }
    const name = winAssetName(info.version, k);
    // 安装包作为静态文件放在本站 /dl 下，直接由 CDN 下发，不经过 GitHub 也不经过函数
    const url = '/dl/' + name;
    res.statusCode = 302;
    res.setHeader('Location', url);
    res.setHeader('Cache-Control', 'no-store');
    res.end();
  } catch (e) {
    res.statusCode = 502;
    res.end('安装包下载失败：' + (e.message || 'error'));
  }
}

async function handleAppDl(req, res, which) {
  const p = String(which || 'android').toLowerCase();
  if (p === 'win') return handleWinDl(req, res, String((req.query && (Array.isArray(req.query.kind) ? req.query.kind[0] : req.query.kind)) || 'portable'));
  const repo = APP_REPOS[p];
  if (!repo) { res.statusCode = 400; return res.end('未知平台'); }
  try {
    const info = await ghLatest(repo);
    if (!info) throw new Error('读取版本失败');
    const version = String(info.tag).replace(/^v/i, '');
    const name = repo.split('/')[1] + '-' + version + '.' + APP_EXT[p];
    const url = 'https://github.com/' + repo + '/releases/download/' + encodeURIComponent(info.tag) + '/' + encodeURIComponent(name);
    const r = await fetchAsset(url, 0);
    if (r.status !== 200) { res.statusCode = 502; return res.end('安装包下载失败：' + r.status); }
    res.setHeader('Content-Type', p === 'android' ? 'application/vnd.android.package-archive' : 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');
    res.setHeader('Content-Length', String(r.buf.length));
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.end(r.buf);
  } catch (e) {
    res.statusCode = 502;
    res.end('安装包下载失败：' + (e.message || 'error'));
  }
}

/* ================= 链接预览（/api/linkmeta?url=） ================= */
const zlib = require('zlib');

function decodeEntities(str) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', mdash: '—', ndash: '–', hellip: '…' };
  return String(str || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16) || 32))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d) || 32))
    .replace(/&([a-z]+);/gi, (m, n) => (named[n.toLowerCase()] !== undefined ? named[n.toLowerCase()] : m));
}
function cjkCount(s) { return (String(s).match(/[\u4e00-\u9fa5]/g) || []).length; }
// 把「OVO 聊天室 · Web 版」这类标题洗成「聊天室」
function niceTitle(t) {
  let s = decodeEntities(String(t || '')).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const parts = s.split(/\s*[·|｜—–\-_/]\s*/).filter(Boolean);
  if (parts.length > 1) {
    const best = parts.slice().sort((a, b) => cjkCount(b) - cjkCount(a))[0];
    if (cjkCount(best) >= 2) s = best;
  }
  const m = s.match(/^([A-Za-z0-9 .&'\u2019+]{1,24})[\s:：\-–—]+([\u4e00-\u9fa5][\s\S]*)$/);
  if (m) s = m[2];
  return s.trim().slice(0, 60);
}
function metaContent(html, key) {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const p1 = new RegExp('<meta[^>]+(?:property|name)\\s*=\\s*["\']' + esc + '["\'][^>]*content\\s*=\\s*["\']([^"\']*)["\']', 'i');
  const p2 = new RegExp('<meta[^>]+content\\s*=\\s*["\']([^"\']*)["\'][^>]*(?:property|name)\\s*=\\s*["\']' + esc + '["\']', 'i');
  const m = html.match(p1) || html.match(p2);
  return m ? decodeEntities(m[1]) : '';
}
function pageTitle(html) {
  const og = metaContent(html, 'og:title') || metaContent(html, 'twitter:title');
  if (og) return og;
  const m = html.match(/<title[^>]*>([\s\S]{0,300}?)<\/title>/i);
  return m ? decodeEntities(m[1].replace(/\s+/g, ' ').trim()) : '';
}
function isPrivateHost(host) {
  const h = String(host || '').toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(h)) {
    const p = h.split('.').map(Number);
    if (p[0] === 10 || p[0] === 127 || p[0] === 0) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
  }
  if (h === '[::1]' || h === '::1') return true;
  return false;
}
function getPage(targetUrl, timeout, depth) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(targetUrl); } catch (e) { return reject(new Error('链接格式不正确')); }
    if (!/^https?:$/.test(u.protocol)) return reject(new Error('只支持 http/https 链接'));
    if (isPrivateHost(u.hostname)) return reject(new Error('不支持内网地址'));
    const r = require('https').request({
      hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, method: 'GET',
      timeout, headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Encoding': 'identity',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.6',
      },
      servername: u.hostname,
    }, (resp) => {
      const code = resp.statusCode || 0;
      if (code >= 300 && code < 400 && resp.headers.location && (depth || 0) < 3) {
        resp.resume();
        const next = new URL(resp.headers.location, u).toString();
        return resolve(getPage(next, timeout, (depth || 0) + 1));
      }
      const chunks = []; let size = 0;
      resp.on('data', (c) => {
        size += c.length;
        if (size <= 400 * 1024) chunks.push(c);
        else { resp.destroy(); resolve({ status: code, url: u.toString(), html: Buffer.concat(chunks).toString('utf8') }); }
      });
      resp.on('end', () => {
        let buf = Buffer.concat(chunks);
        const enc = String(resp.headers['content-encoding'] || '');
        try { if (/gzip/i.test(enc)) buf = zlib.gunzipSync(buf); else if (/deflate/i.test(enc)) buf = zlib.inflateSync(buf); else if (/br/i.test(enc)) buf = zlib.brotliDecompressSync(buf); } catch (e) {}
        resolve({ status: code, url: u.toString(), html: buf.toString('utf8') });
      });
    });
    r.on('timeout', () => r.destroy(new Error('目标网站响应超时')));
    r.on('error', reject);
    r.end();
  });
}
async function handleLinkMeta(req, res, rawUrl) {
  const send = (obj, cache) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', cache ? 'public, max-age=86400, s-maxage=604800' : 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.end(JSON.stringify(obj));
  };
  const input = String(rawUrl || '').trim();
  if (!input || input.length > 2048) return send({ ok: false, error: '缺少链接' }, false);
  const fixed = /^https?:\/\//i.test(input) ? input : 'http://' + input.replace(/^\/\//, '');
  try {
    const page = await getPage(fixed, 7000, 0);
    if (page.status >= 400) return send({ ok: false, error: '目标网站返回 ' + page.status }, false);
    const html = page.html || '';
    const title = pageTitle(html);
    const desc = metaContent(html, 'og:description') || metaContent(html, 'description') || metaContent(html, 'twitter:description');
    const site = metaContent(html, 'og:site_name');
    let icon = '';
    const im = html.match(/<link[^>]+rel\s*=\s*["'][^"']*(?:icon|apple-touch-icon)[^"']*["'][^>]*>/i);
    if (im) {
      const hm = im[0].match(/href\s*=\s*["']([^"']+)["']/i);
      if (hm) { try { icon = new URL(hm[1], page.url).toString(); } catch (e) {} }
    }
    if (!icon) { try { icon = new URL('/favicon.ico', page.url).toString(); } catch (e) {} }
    send({
      ok: true,
      url: page.url,
      title: niceTitle(title) || '',
      raw_title: title || '',
      desc: String(desc || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      site: String(site || '').trim().slice(0, 40),
      icon,
    }, true);
  } catch (e) {
    send({ ok: false, error: e && e.message ? e.message : '抓取失败' }, false);
  }
}

function readBody(req, maxBytes) {
  const LIMIT = maxBytes || 64 * 1024;   // 自建接口只收小 JSON，默认 64KB
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > LIMIT) { reject(new Error('BODY_TOO_LARGE')); try { req.resume(); } catch (e) {} return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function forward(targetUrl, req, res, opts) {
  const UPLOAD_TIMEOUT = 45000;   // 上传：上游慢，给足 45s 且不重试
  const BIN_TIMEOUT = opts.slow ? UPLOAD_TIMEOUT : (opts.binary ? TIMEOUT_BIN : TIMEOUT);
  const retryCount = opts.slow ? 0 : (opts.binary ? 1 : RETRY);
  let bodyBuf = null;
  if (opts.json || opts.rawBody) bodyBuf = await readBody(req);

  let forwardMethod = req.method;

  // 前端统一 POST JSON；GET 接口在这里还原成 GET + query
  if (opts.json && bodyBuf && bodyBuf.length) {
    try {
      const params = JSON.parse(bodyBuf.toString('utf8'));
      const wantGet = params.__method === 'GET' || GET_APIS.has(new URL(targetUrl).pathname);
      delete params.__method;
      if (wantGet) {
        forwardMethod = 'GET';
        const tu = new URL(targetUrl);
        for (const k of Object.keys(params)) {
          if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
            tu.searchParams.set(k, typeof params[k] === 'object' ? JSON.stringify(params[k]) : params[k]);
          }
        }
        targetUrl = tu.toString();
        bodyBuf = null;
      } else {
        bodyBuf = Buffer.from(JSON.stringify(params));
      }
    } catch (e) { /* 非 JSON，保持原样 */ }
  } else if (opts.json && GET_APIS.has(new URL(targetUrl).pathname)) {
    forwardMethod = 'GET';
  }

  const headers = {
    'Accept': 'application/json',
    'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36',
    'Referer': UPSTREAM + '/',
    'X-OVO-Client': CLIENT_KEY,
    'Host': HOST,
  };

  let bearer = '';
  if (opts.token) bearer = opts.token;
  else if (req.headers['x-token']) bearer = req.headers['x-token'];
  else if (req.headers['authorization']) bearer = req.headers['authorization'].replace(/^Bearer\s+/i, '');
  const realToken = !!bearer;
  const publicRead = PUBLIC_READ.has(new URL(targetUrl).pathname);
  if (!bearer && publicRead) {
    try { bearer = await guestToken(); } catch (e) { bearer = ''; }
  }
  if (bearer) {
    headers['X-Token'] = bearer;
    headers['Authorization'] = 'Bearer ' + bearer;
  }
  if (req.headers['x-file-name']) headers['X-File-Name'] = req.headers['x-file-name'];
  if (bodyBuf && req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];

  let lastErr = null, result = null;
  const diag = [];
  const attempts = Math.max(1, retryCount);
  for (let i = 0; i < attempts; i++) {
    const useIp = i === 0 ? null : BACKUP_IPS[(i - 1) % BACKUP_IPS.length];
    const tStart = Date.now();
    try {
      result = await once(targetUrl, forwardMethod, headers, bodyBuf, useIp, BIN_TIMEOUT);
      const txt = result.buf.toString('utf8');
      // 匿名访客拿到的是缓存的游客 token，若被上游踢掉就清缓存重新登录一次
      if (result.status === 401 && !realToken) {
        guestCache = { token: '', at: 0 };
        const g = await guestToken();
        if (g) { bearer = g; headers['X-Token'] = g; headers['Authorization'] = 'Bearer ' + g; }
        if (i < attempts - 1) continue;
      }
      if (result.status >= 500 || /"error"\s*:\s*"[^"]*(超时|频繁|稍后|限流|繁忙)/.test(txt)) {
        diag.push({ try: i + 1, ip: useIp || 'default', status: result.status, ms: Date.now() - tStart, body: txt.slice(0, 220) });
        throw new Error('上游返回 HTTP ' + result.status + (txt ? '：' + txt.replace(/\s+/g, ' ').slice(0, 120) : ''));
      }
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e; result = null;
      if (!diag.length || diag[diag.length - 1].try !== i + 1) {
        diag.push({ try: i + 1, ip: useIp || 'default', status: 0, ms: Date.now() - tStart, err: String(e.message || e).slice(0, 220) });
      }
      if (i < attempts - 1) await sleep(200);
    }
  }

  if (!result) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    const t0 = Date.now();
    return res.end(JSON.stringify({
      ok: false,
      code: 502,
      error: '官方服务器暂时无法连接：' + (lastErr && lastErr.message ? lastErr.message : '未知原因'),
      reason: (lastErr && lastErr.message) ? String(lastErr.message) : '未知原因',
      detail: {
        target: targetUrl,
        tries: diag.slice(-6),
        at: new Date().toISOString(),
      }
    }));
  }

  let { buf, ct, status } = result;
  if (opts.binary) {
    // 先按扩展名定类型：图片、语音、视频、文档都要能被浏览器正确识别
    const urlPath = decodeURIComponent(new URL(targetUrl).pathname);
    const ext = (urlPath.split('.').pop() || '').toLowerCase();
    const BY_EXT = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
      bmp: 'image/bmp', svg: 'image/svg+xml', ico: 'image/x-icon', avif: 'image/avif',
      m4a: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav', amr: 'audio/amr', caf: 'audio/x-caf', weba: 'audio/webm',
      weba: 'audio/webm', webm: 'video/webm', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg',
      mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', '3gp': 'video/3gpp', mkv: 'video/x-matroska',
      pdf: 'application/pdf',
      txt: 'text/plain; charset=utf-8', log: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8',
      json: 'application/json; charset=utf-8', csv: 'text/csv; charset=utf-8', xml: 'text/xml; charset=utf-8',
      html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
      gz: 'application/gzip', tar: 'application/x-tar',
      apk: 'application/vnd.android.package-archive', exe: 'application/octet-stream',
      epub: 'application/epub+zip', torrent: 'application/x-bittorrent',
    };
    if (BY_EXT[ext]) ct = BY_EXT[ext];
    else if (buf.length > 11 && buf.toString('ascii', 4, 8) === 'ftyp') ct = 'audio/mp4';
    else if (buf.length > 3 && buf[0] === 0x89 && buf[1] === 0x50) ct = 'image/png';
    else if (buf.length > 3 && buf[0] === 0xFF && buf[1] === 0xD8) ct = 'image/jpeg';
    else if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) ct = 'image/gif';
    else if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') ct = 'image/webp';
    else if (buf.length > 4 && buf.toString('ascii', 0, 4) === '%PDF') ct = 'application/pdf';
    else ct = 'application/octet-stream';
  }
  if (!ct) ct = 'application/json; charset=utf-8';

  res.statusCode = status;
  res.setHeader('Content-Type', ct);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache');
  // ?dl=1 强制下载（无法在线预览的文件点一下就落到本地），可带 ?n=文件名
  const rq = req.query || {};
  const wantDl = String(Array.isArray(rq.dl) ? rq.dl[0] : rq.dl || '') === '1';
  // 无论在线预览还是下载，都带上真实文件名：否则安卓浏览器会按 Content-Type 给文件补成 .json
  const rawName = String(Array.isArray(rq.n) ? rq.n[0] : rq.n || '') || decodeURIComponent((new URL(targetUrl).pathname.split('/').pop() || 'file'));
  const safe = rawName.replace(/[\r\n"\\]/g, '_') || 'file';
  // filename= 只能是 ASCII（中文会让 Node 抛 ERR_INVALID_CHAR → 500），中文名走 filename*
  const ascii = safe.replace(/[^\x20-\x7E]/g, '_') || 'file';
  const disp = wantDl ? 'attachment' : 'inline';
  res.setHeader('Content-Disposition', disp + '; filename="' + ascii + '"; filename*=UTF-8\'\'' + encodeURIComponent(safe));
  res.end(buf);
}


/* ================= 官方网页公告（独立于协议公告 / 聊天室公告） ================= */
const WEB_REPO = 'xuxiaofeng2026-debug/OvO';
const WEB_FILE = 'webnotice.json';
const WEB_ADMIN_UID = 1008;
const MAINT_ADMIN_UIDS = [1008, 8486];   // 维护开关白名单：1008 站主 + 8486 备用管理员
const MAINT_KEY_X = 'CRILTAwEDAgQHQpWRlxbRFZLDFEMCkMeWVYVXFYVCx1fBFwIQk9ZWBBRCRdeHlsD'; // base64(xor(recover_key,'ovo-maint-note'))
function maintRecoverKey() { try { const b = Buffer.from(MAINT_KEY_X, 'base64'); const k = Buffer.from('ovo-maint-note'); let o = ''; for (let i = 0; i < b.length; i++) o += String.fromCharCode(b[i] ^ k[i % k.length]); return o; } catch (e) { return ''; } } // 紧急恢复密钥：仅我（助手）持有，用于站主被误锁时无条件解除维护
/* 维护模式白名单：1008 为站主，8486 为备用管理员（站主被自己锁在外面时用来解除维护） */
const MAINTAIN_ADMIN_UIDS = [1008, 8486];
// 发布用 GitHub 令牌（细粒度，仅本仓库 Contents 读写）：异或混淆存放，运行时解出
const WEB_GH_KEY = 'ovo-web-note';
const WEB_GH_X = 'CB8bRQIHPV0PGytUXjU7fEIpLmxeHBY1Lg5eHyAHJ1VdMCMWJAMGdCIfAWk2BT0WGwIhVDMfFWo+IQJXIkQdTBAqBUtWFxIROhokFBUsUHwvNzU0JAYuHSBWL0kj';
const WEB_GH_DEFAULT = (() => {
  const b = Buffer.from(WEB_GH_X, 'base64');
  const k = Buffer.from(WEB_GH_KEY);
  const o = Buffer.alloc(b.length);
  for (let i = 0; i < b.length; i++) o[i] = b[i] ^ k[i % k.length];
  return o.toString('utf8');
})();


/* ================= 轻量限流（方案 C：按 IP 令牌桶） ================= */
const RL_WIN = 60;                 // 时间窗（秒）
const RL_TIERS = {
  general: { max: 240, burst: 60  },   // 普通接口：每分钟 240 次，允许 60 次瞬时（同 IP 多人共用也够）
  auth:    { max: 12,  burst: 8   },   // 登录 / 注册 / 验证码 / 解封 / 改密
  write:   { max: 15,  burst: 8   },   // 维护开关 / 发布公告
  img:     { max: 600, burst: 200 },   // 聊天图片、头像（/api/__img）
};
const RL_MAP = new Map();
let RL_SWEEP = Date.now();

function rlIp(req) {
  const h = req.headers || {};
  const xf = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || String(h['cf-connecting-ip'] || '') || String(h['x-real-ip'] || '') ||
    (req.socket && req.socket.remoteAddress) || 'unknown';
}
function rlTier(method, parts) {
  const p = parts[0] || '';
  if (p === '__img') return 'img';
  if (['login', 'register', 'email_code', 'reset_password', 'change_password', 'unban', 'unban_challenge'].indexOf(p) >= 0) return 'auth';
  if (method === 'POST' && ['maintenance', 'webnotice'].indexOf(p) >= 0) return 'write';
  return 'general';
}
function rlSweep() {
  const now = Date.now();
  if (now - RL_SWEEP < 300000 && RL_MAP.size < 5000) return;
  RL_SWEEP = now;
  for (const [k, b] of RL_MAP) { if (now - b.ts > 600000) RL_MAP.delete(k); }
  if (RL_MAP.size > 20000) RL_MAP.clear();   // 兜底，防止被打爆内存
}
function rlMemoryHit(key, tier) {
  const now = Date.now();
  const cfg = RL_TIERS[tier] || RL_TIERS.general;
  const rate = cfg.max / (RL_WIN * 1000);    // 每毫秒补充的令牌
  let b = RL_MAP.get(key);
  if (!b) { b = { t: cfg.burst, ts: now }; RL_MAP.set(key, b); }
  b.t = Math.min(cfg.burst, b.t + (now - b.ts) * rate);
  b.ts = now;
  if (b.t < 1) return { ok: false, retry: Math.max(1, Math.ceil((1 - b.t) / rate / 1000)) };
  b.t -= 1;
  return { ok: true, left: Math.floor(b.t) };
}
/* 可选：配置了 Upstash Redis 就改用全局限流（多实例共享计数），没配就走内存 */
async function rlRedisHit(key, tier) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const tok = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !tok) return null;
  const cfg = RL_TIERS[tier] || RL_TIERS.general;
  const k = 'rl:' + tier + ':' + key + ':' + Math.floor(Date.now() / (RL_WIN * 1000));
  try {
    const r = await once(url + '/pipeline', 'POST', {
      'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json',
    }, Buffer.from(JSON.stringify([['INCR', k], ['EXPIRE', k, String(RL_WIN + 5)]])), null, 3000);
    const arr = JSON.parse(r.buf.toString('utf8'));
    const n = Number(arr && arr[0] && arr[0].result);
    if (!Number.isFinite(n)) return null;
    return { ok: n <= cfg.max * 2, left: Math.max(0, cfg.max * 2 - n) };
  } catch (e) { return null; }   // Redis 不通就退回内存限流，不影响正常访问
}
async function rlCheck(req, parts) {
  const tier = rlTier(req.method, parts);
  const ip = rlIp(req);
  rlSweep();
  const redis = await rlRedisHit(ip, tier);
  if (redis) return Object.assign({ tier, ip }, redis);
  return Object.assign({ tier, ip }, rlMemoryHit(tier + ':' + ip, tier));
}

function jsonOut(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

async function ghCall(url, method, headers, bodyStr) {
  const r = await once(url, method,
    Object.assign({ 'User-Agent': 'OVO-Web', 'Accept': 'application/vnd.github+json' }, headers || {}),
    bodyStr ? Buffer.from(bodyStr) : null, null, 20000);
  let json = null;
  try { json = JSON.parse(r.buf.toString('utf8')); } catch (e) {}
  return { status: r.status, json, text: r.buf.toString('utf8') };
}

async function remoteJson(file) {
  // 读取顺序：GitHub 内容接口（带令牌、实时、无 CDN 缓存）→ raw → jsDelivr
  const urls = [
    'https://api.github.com/repos/' + WEB_REPO + '/contents/' + file + '?ref=main',
    'https://raw.githubusercontent.com/' + WEB_REPO + '/main/' + file + '?t=' + Date.now(),
    'https://cdn.jsdelivr.net/gh/' + WEB_REPO + '@main/' + file + '?t=' + Date.now(),
  ];
  for (const u of urls) {
    try {
      const isApi = u.indexOf('api.github.com') >= 0;
      const headers = isApi
        ? { 'User-Agent': 'OVO-Web', 'Accept': 'application/vnd.github.raw', 'Authorization': 'Bearer ' + WEB_GH_DEFAULT, 'X-GitHub-Api-Version': '2022-11-28' }
        : { 'User-Agent': 'OVO-Web', 'Accept': 'application/json', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' };
      const r = await once(u, 'GET', headers, null, null, 12000);
      if (r.status !== 200) continue;
      const j = JSON.parse(r.buf.toString('utf8'));
      if (j && typeof j === 'object' && (j.content || 'on' in j)) return j;
    } catch (e) { /* 换下一个源 */ }
  }
  return null;
}

async function webNoticeRead() {
  const j = await remoteJson(WEB_FILE);
  return (j && j.content) ? j : null;
}

async function purgeCdn(file) {
  try {
    await once('https://purge.jsdelivr.net/gh/' + WEB_REPO + '@main/' + file, 'GET',
      { 'User-Agent': 'OVO-Web', 'Accept': 'application/json' }, null, null, 8000);
  } catch (e) {}
}

async function requireUid1008(req, res, token) {
  if (!token) { jsonOut(res, 401, { ok: false, error: '请先登录聊天室账号' }); return false; }
  try {
    const pr = await once(UPSTREAM + '/api/profile?sharecode=' + SHARE_CODE, 'GET', {
      'X-OVO-Client': CLIENT_KEY, 'X-Token': token, 'Authorization': 'Bearer ' + token,
      'Accept': 'application/json', 'Host': HOST, 'User-Agent': 'Mozilla/5.0',
    }, null, null, 8000);
    const pj = JSON.parse(pr.buf.toString('utf8'));
    const u = (pj && (pj.user || (pj.data && (pj.data.user || pj.data)))) || {};
    const uid = Number(u.id != null ? u.id : (u.uid != null ? u.uid : 0));
    if (uid !== WEB_ADMIN_UID) { jsonOut(res, 403, { ok: false, error: '仅 UID 1008 可以操作' }); return false; }
    return true;
  } catch (e) {
    jsonOut(res, 502, { ok: false, error: '身份校验失败：' + (e.message || 'error') });
    return false;
  }
}

async function commitJson(file, payload, message, gh) {
  const token = gh || WEB_GH_DEFAULT;
  const apiUrl = 'https://api.github.com/repos/' + WEB_REPO + '/contents/' + file;
  const auth = { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' };
  let sha = '';
  try {
    const cur = await ghCall(apiUrl, 'GET', auth);
    if (cur.status === 200 && cur.json && cur.json.sha) sha = cur.json.sha;
    else if (cur.status === 401 || cur.status === 403) return { ok: false, error: 'GitHub 令牌无效或权限不足', needGh: true };
  } catch (e) { /* 不存在则新建 */ }
  const putBody = JSON.stringify({
    message, branch: 'main',
    content: Buffer.from(JSON.stringify(payload, null, 2), 'utf8').toString('base64'),
  });
  let put;
  try { put = await ghCall(apiUrl, 'PUT', auth, putBody); }
  catch (e) { return { ok: false, error: '写入失败：' + (e.message || 'error') }; }
  if (put.status >= 300) {
    try {
      const again = await ghCall(apiUrl, 'GET', auth);
      if (again.json && again.json.sha) {
        put = await ghCall(apiUrl, 'PUT', auth, JSON.stringify({
          message, branch: 'main', sha: again.json.sha,
          content: Buffer.from(JSON.stringify(payload, null, 2), 'utf8').toString('base64'),
        }));
      }
    } catch (e) {}
  }
  if (put.status >= 300) return { ok: false, error: '写入失败：' + ((put.json && put.json.message) || put.status) };
  purgeCdn(file);
  return { ok: true };
}

async function ghPutJson(file, obj, message) {
  const apiUrl = 'https://api.github.com/repos/' + WEB_REPO + '/contents/' + file;
  const auth = { 'Authorization': 'Bearer ' + WEB_GH_DEFAULT, 'Content-Type': 'application/json' };
  let sha = '';
  try {
    const cur = await ghCall(apiUrl, 'GET', auth);
    if (cur.status === 200 && cur.json && cur.json.sha) sha = cur.json.sha;
  } catch (e) {}
  const put = await ghCall(apiUrl, 'PUT', auth, JSON.stringify({
    message: message || ('update ' + file),
    content: Buffer.from(JSON.stringify(obj, null, 2), 'utf8').toString('base64'),
    branch: 'main',
    ...(sha ? { sha } : {}),
  }));
  return put;
}

/* ================= 维护模式（仅 UID 1008 可开关） ================= */
const MAINT_FILE = 'maintenance.json';

/* 维护状态优先存 Upstash Redis（切换不写仓库、不触发重新部署）；没配就退回仓库 JSON */
function kvCfg() {
  return { url: process.env.UPSTASH_REDIS_REST_URL || '', tok: process.env.UPSTASH_REDIS_REST_TOKEN || '' };
}
async function kvGet(key) {
  const c = kvCfg();
  if (!c.url || !c.tok) return null;
  try {
    const r = await once(c.url + '/get/' + encodeURIComponent(key), 'GET',
      { 'Authorization': 'Bearer ' + c.tok, 'Accept': 'application/json' }, null, null, 4000);
    const j = JSON.parse(r.buf.toString('utf8'));
    return (j && typeof j.result === 'string') ? j.result : null;
  } catch (e) { return null; }
}
async function kvSet(key, val) {
  const c = kvCfg();
  if (!c.url || !c.tok) return false;
  try {
    const r = await once(c.url + '/pipeline', 'POST',
      { 'Authorization': 'Bearer ' + c.tok, 'Content-Type': 'application/json' },
      Buffer.from(JSON.stringify([['SET', key, val], ['EXPIRE', key, '2592000']])), null, 4000);
    return r.status === 200;
  } catch (e) { return false; }
}
async function maintRead() {
  const raw = await kvGet('ovo:maint');
  if (raw) { try { const j = JSON.parse(raw); if (j && typeof j === 'object') return j; } catch (e) {} }
  const j = await remoteJson(MAINT_FILE);
  return (j && typeof j === 'object') ? j : null;
}

async function maintPurge() {
  try {
    await once('https://purge.jsdelivr.net/gh/' + WEB_REPO + '@main/' + MAINT_FILE, 'GET',
      { 'User-Agent': 'OVO-Web', 'Accept': 'application/json' }, null, null, 8000);
  } catch (e) {}
}

async function requireAdmin(req, body) {
  const token = req.headers['x-token'] || (body && body.token) || '';
  if (!token) return { ok: false, code: 401, error: '请先登录聊天室账号' };
  try {
    const pr = await once(UPSTREAM + '/api/profile?sharecode=' + SHARE_CODE, 'GET', {
      'X-OVO-Client': CLIENT_KEY, 'X-Token': token, 'Authorization': 'Bearer ' + token,
      'Accept': 'application/json', 'Host': HOST, 'User-Agent': 'Mozilla/5.0',
    }, null, null, 8000);
    const pj = JSON.parse(pr.buf.toString('utf8'));
    const u = (pj && (pj.user || (pj.data && (pj.data.user || pj.data)))) || {};
    const uid = Number(u.id != null ? u.id : (u.uid != null ? u.uid : 0));
    if (MAINTAIN_ADMIN_UIDS.indexOf(uid) < 0) return { ok: false, code: 403, error: '仅管理员可以操作' };
    return { ok: true, uid };
  } catch (e) {
    return { ok: false, code: 502, error: '身份校验失败：' + (e.message || 'error') };
  }
}

const MAINT_TOK_CACHE = new Map();   // token -> {uid, ts}，10 分钟内复用，避免反复请求官方 /api/profile
async function requireMaintAdmin(req, body) {
  const k = req.headers['x-maint-key'] || (body && body.key) || '';
  if (k && k === maintRecoverKey()) return { ok: true, uid: 'recover-key' };
  const token = req.headers['x-token'] || (body && body.token) || '';
  if (!token) return { ok: false, code: 401, error: '请先登录聊天室账号' };
  const ck = String(token).slice(0, 12);
  const hit = MAINT_TOK_CACHE.get(ck);
  if (hit && Date.now() - hit.ts < 600000) {
    return MAINT_ADMIN_UIDS.indexOf(hit.uid) >= 0
      ? { ok: true, uid: hit.uid }
      : { ok: false, code: 403, error: '仅维护管理员可以操作' };
  }
  try {
    const pr = await once(UPSTREAM + '/api/profile?sharecode=' + SHARE_CODE, 'GET', {
      'X-OVO-Client': CLIENT_KEY, 'X-Token': token, 'Authorization': 'Bearer ' + token,
      'Accept': 'application/json', 'Host': HOST, 'User-Agent': 'Mozilla/5.0',
    }, null, null, 8000);
    const pj = JSON.parse(pr.buf.toString('utf8'));
    const u = (pj && (pj.user || (pj.data && (pj.data.user || pj.data)))) || {};
    const uid = Number(u.id != null ? u.id : (u.uid != null ? u.uid : 0));
    if (MAINT_TOK_CACHE.size > 500) MAINT_TOK_CACHE.clear();
    MAINT_TOK_CACHE.set(ck, { uid, ts: Date.now() });
    if (MAINT_ADMIN_UIDS.indexOf(uid) < 0) return { ok: false, code: 403, error: '仅维护管理员可以操作' };
    return { ok: true, uid };
  } catch (e) {
    return { ok: false, code: 502, error: '身份校验失败：' + (e.message || 'error') };
  }
}

async function handleMaintenance(req, res) {
  if (req.method === 'GET') {
    const m = await maintRead();
    return jsonOut(res, 200, { ok: true, on: !!(m && m.on), reason: (m && m.reason) || '', time: (m && m.time) || '' });
  }
  if (req.method !== 'POST') return jsonOut(res, 405, { ok: false, error: 'Method Not Allowed' });
  let body = {};
  try { body = JSON.parse((await readBody(req, 8192)).toString('utf8') || '{}'); }
  catch (e) { return jsonOut(res, e.message === 'BODY_TOO_LARGE' ? 413 : 400, { ok: false, error: '请求内容不合法' }); }
  const chk = await requireMaintAdmin(req, body);
  if (!chk.ok) return jsonOut(res, chk.code, { ok: false, error: chk.error });
  const on = !!body.on;
  const reason = String(body.reason || '').trim().slice(0, 500);
  if (on && !reason) return jsonOut(res, 400, { ok: false, error: '请填写维护原因' });
  const payload = { on, reason, time: new Date().toISOString(), by: chk.uid };
  // 有 Redis 就直接写 Redis（不产生提交、不触发重新部署）；没有才写仓库 JSON
  const saved = await kvSet('ovo:maint', JSON.stringify(payload));
  if (!saved) {
    let put;
    try { put = await ghPutJson(MAINT_FILE, payload, on ? 'maintenance: on' : 'maintenance: off'); }
    catch (e) { return jsonOut(res, 502, { ok: false, error: '写入失败：' + (e.message || 'error') }); }
    if (put.status >= 300) return jsonOut(res, 502, { ok: false, error: '写入失败：' + ((put.json && put.json.message) || put.status) });
    maintPurge();
  }
  return jsonOut(res, 200, { ok: true, on: payload.on, reason: payload.reason, time: payload.time });
}

async function handleWebNotice(req, res) {
  if (req.method === 'GET') {
    const n = await webNoticeRead();
    return jsonOut(res, 200, { ok: true, notice: n });
  }
  if (req.method !== 'POST') return jsonOut(res, 405, { ok: false, error: 'Method Not Allowed' });

  let body = {};
  try { body = JSON.parse((await readBody(req, 32 * 1024)).toString('utf8') || '{}'); }
  catch (e) { return jsonOut(res, e.message === 'BODY_TOO_LARGE' ? 413 : 400, { ok: false, error: '请求内容不合法' }); }
  const token = req.headers['x-token'] || body.token || '';
  const gh = String(body.gh || '').trim() || WEB_GH_DEFAULT;
  const title = String(body.title || '').trim().slice(0, 80) || '官方网页公告';
  const content = String(body.content || '').trim().slice(0, 8000);
  if (!token) return jsonOut(res, 401, { ok: false, error: '请先登录聊天室账号' });
  if (!content) return jsonOut(res, 400, { ok: false, error: '公告内容不能为空' });

  // 身份校验：拿这个 token 去官方服务器读资料，必须是 UID 1008
  try {
    const pr = await once(UPSTREAM + '/api/profile?sharecode=' + SHARE_CODE, 'GET', {
      'X-OVO-Client': CLIENT_KEY, 'X-Token': token, 'Authorization': 'Bearer ' + token,
      'Accept': 'application/json', 'Host': HOST, 'User-Agent': 'Mozilla/5.0',
    }, null, null, 8000);
    const pj = JSON.parse(pr.buf.toString('utf8'));
    const u = (pj && (pj.user || (pj.data && (pj.data.user || pj.data)))) || {};
    const uid = Number(u.id != null ? u.id : (u.uid != null ? u.uid : 0));
    if (uid !== WEB_ADMIN_UID) return jsonOut(res, 403, { ok: false, error: '仅 UID 1008 可以发布官方网页公告' });
  } catch (e) {
    return jsonOut(res, 502, { ok: false, error: '身份校验失败：' + (e.message || 'error') });
  }

  if (!gh) return jsonOut(res, 400, { ok: false, error: '服务端未配置发布令牌' });

  const apiUrl = 'https://api.github.com/repos/' + WEB_REPO + '/contents/' + WEB_FILE;
  const auth = { 'Authorization': 'Bearer ' + gh, 'Content-Type': 'application/json' };
  let sha = '';
  try {
    const cur = await ghCall(apiUrl, 'GET', auth);
    if (cur.status === 200 && cur.json && cur.json.sha) sha = cur.json.sha;
    else if (cur.status === 401 || cur.status === 403) return jsonOut(res, 400, { ok: false, error: 'GitHub 令牌无效或权限不足', needGh: true });
  } catch (e) { /* 文件不存在，直接新建 */ }

  const payload = { title, content, time: new Date().toISOString(), by: WEB_ADMIN_UID };
  const putBody = JSON.stringify({
    message: 'webnotice: ' + title,
    content: Buffer.from(JSON.stringify(payload, null, 2), 'utf8').toString('base64'),
    branch: 'main',
  });
  let put;
  try {
    put = await ghCall(apiUrl, 'PUT', auth, putBody);
  } catch (e) {
    return jsonOut(res, 502, { ok: false, error: '写入失败：' + (e.message || 'error') });
  }
  if (put.status >= 300) {
    // 已存在但 sha 缺失时补一次
    try {
      const again = await ghCall(apiUrl, 'GET', auth);
      if (again.json && again.json.sha) {
        put = await ghCall(apiUrl, 'PUT', auth, JSON.stringify({
          message: 'webnotice: ' + title,
          content: Buffer.from(JSON.stringify(payload, null, 2), 'utf8').toString('base64'),
          branch: 'main', sha: again.json.sha,
        }));
      }
    } catch (e) {}
  }
  if (put.status >= 300) {
    return jsonOut(res, 502, { ok: false, error: '写入失败：' + ((put.json && put.json.message) || put.status) });
  }
  webNoticePurge();
  return jsonOut(res, 200, { ok: true, notice: payload });
}

/* 服务器连通性自检：从本站所在机房直接探官方上游，把真实原因（状态码/耗时/返回原文）交给前端 */
async function handleSrvDiag(req, res) {
  const probes = [];
  const list = ['/api/gate', '/api/health'];
  for (const t of list) {
    const url = UPSTREAM + t + '?sharecode=' + SHARE_CODE;
    const t0 = Date.now();
    try {
      const r = await once(url, 'GET', {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36',
        'Referer': UPSTREAM + '/',
        'X-OVO-Client': CLIENT_KEY,
        'Host': HOST,
      }, null, null, 9000);
      probes.push({ target: url, status: r.status, ms: Date.now() - t0, body: r.buf.toString('utf8').replace(/\s+/g, ' ').slice(0, 220) });
    } catch (e) {
      probes.push({ target: url, status: 0, ms: Date.now() - t0, err: String((e && e.message) || e).slice(0, 220) });
    }
  }
  const reachable = probes.length > 0 && probes.every(p => p.status === 200);
  const firstBad = probes.find(p => p.status !== 200);
  jsonOut(res, 200, {
    ok: true,
    reachable: reachable,
    reason: reachable ? '官方服务器可以正常访问' : ('探测失败：' + ((firstBad && (firstBad.err || ('HTTP ' + firstBad.status))) || '未知')),
    upstream: UPSTREAM,
    region: process.env.VERCEL_REGION || '',
    probes: probes,
    at: new Date().toISOString(),
  });
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', '*');
    return res.end();
  }

  const q = req.query || {};
  const first = v => Array.isArray(v) ? v[0] : v;

  // /api/[...slug].js：req.query.slug 是路径段数组
  let seg = q.slug;
  if (seg === undefined) {
    const raw = (req.url || '').split('?')[0];
    seg = raw.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  }
  const parts = Array.isArray(seg) ? seg.map(String) : String(seg).split('/').filter(Boolean);

  // 按 IP 令牌桶限流：挡脚本刷接口 / 简单洪水，正常用户无感
  try {
    const rl = await rlCheck(req, parts);
    if (!rl.ok) {
      res.setHeader('Retry-After', String(rl.retry || 5));
      res.setHeader('X-RateLimit-Tier', rl.tier);
      return jsonOut(res, 429, { ok: false, error: '请求过于频繁，请稍后再试', retry: rl.retry || 5 });
    }
    res.setHeader('X-RateLimit-Tier', rl.tier);
    if (rl.left != null) res.setHeader('X-RateLimit-Remaining', String(rl.left));
  } catch (e) { /* 限流本身出错时放行，不影响正常访问 */ }

  // 应用版信息 / 安装包下载（GitHub Releases 实时读取，单段路径，避开 /api 多级 404）
  if (parts[0] === 'srvdiag') return handleSrvDiag(req, res);
  if (parts[0] === 'ghrel') return handleGhRel(req, res, first(q.p));
  if (parts[0] === 'appdl') return handleAppDl(req, res, first(q.p));
  // 官方网页公告：GET 读取（所有人），POST 发布（仅 UID 1008）
  if (parts[0] === 'webnotice') return handleWebNotice(req, res);
  // 维护模式：GET 读取（所有人），POST 开关（仅 UID 1008）
  if (parts[0] === 'maintenance') return handleMaintenance(req, res);

  if (parts[0] === 'linkmeta') {
    return handleLinkMeta(req, res, first(q.url) || first(q.u));
  }

  let pathname = '';
  let binary = false;

  if (parts[0] === '__img') {
    // vercel.json 把 /data/uploads/* 重写到 /api/__img?p=*
    const p0 = first(q.p) || parts.slice(1).join('/');
    pathname = '/data/uploads/' + p0;
    binary = true;
  } else if (parts[0] === 'oapi') {
    // 安全中心解封接口在官方的 /oapi/* 下，本站没有这个目录，借代理转发
    pathname = '/oapi/' + (parts.slice(1).join('/') || first(q.p) || '');
  } else if (parts[0] === 'unban' || parts[0] === 'unban_challenge') {
    // Vercel 上 /api/* 只匹配一层，解封接口用单段路径转过去
    pathname = '/oapi/' + parts[0];
  } else {
    pathname = '/api/' + parts.join('/');
  }

  const params = new URLSearchParams();
  for (const k of Object.keys(q)) {
    if (k === 'slug' || k === 'p' || k.startsWith('__')) continue;
    const v = q[k];
    for (const item of (Array.isArray(v) ? v : [v])) {
      if (item !== undefined && item !== null && item !== '') params.set(k, String(item));
    }
  }
  const qs = params.toString();
  const target = UPSTREAM + pathname + (qs ? '?' + qs + '&sharecode=' + SHARE_CODE : '?sharecode=' + SHARE_CODE);

  try {
    await forward(target, req, res, { json: !binary, binary, rawBody: binary, token: first(q._t), slow: pathname === '/api/upload' });
  } catch (e) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: '代理异常：' + e.message }));
  }
};
