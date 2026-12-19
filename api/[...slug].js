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
      method, headers, timeout: timeout || TIMEOUT, servername: HOST,
    };
    const r = https.request(options, upstreamRes => {
      const chunks = [];
      upstreamRes.on('data', c => chunks.push(c));
      upstreamRes.on('end', () => resolve({
        buf: Buffer.concat(chunks),
        ct: upstreamRes.headers['content-type'] || '',
        status: upstreamRes.statusCode || 200
      }));
    });
    r.on('error', reject);
    r.on('timeout', () => r.destroy(new Error('官方服务器响应超时')));
    if (bodyBuf && (method === 'POST' || method === 'PUT' || method === 'PATCH')) r.end(bodyBuf);
    else r.end();
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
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
  if (bearer) {
    headers['X-Token'] = bearer;
    headers['Authorization'] = 'Bearer ' + bearer;
  }
  if (req.headers['x-file-name']) headers['X-File-Name'] = req.headers['x-file-name'];
  if (bodyBuf && req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];

  let lastErr = null, result = null;
  const attempts = Math.max(1, retryCount);
  for (let i = 0; i < attempts; i++) {
    const useIp = i === 0 ? null : BACKUP_IPS[(i - 1) % BACKUP_IPS.length];
    try {
      result = await once(targetUrl, forwardMethod, headers, bodyBuf, useIp, BIN_TIMEOUT);
      const txt = result.buf.toString('utf8');
      if (result.status >= 500 || /"error"\s*:\s*"[^"]*(超时|频繁|稍后|限流|繁忙)/.test(txt)) {
        throw new Error('上游返回异常: ' + result.status);
      }
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e; result = null;
      if (i < attempts - 1) await sleep(200);
    }
  }

  if (!result) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.end(JSON.stringify({ ok: false, code: 502, error: '官方服务器暂时无法连接：' + (lastErr && lastErr.message ? lastErr.message : '未知原因') + '，请稍后重试' }));
  }

  let { buf, ct, status } = result;
  if (opts.binary) {
    // 先按扩展名定类型：图片、语音、视频、文档都要能被浏览器正确识别
    const urlPath = decodeURIComponent(new URL(targetUrl).pathname);
    const ext = (urlPath.split('.').pop() || '').toLowerCase();
    const BY_EXT = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
      bmp: 'image/bmp', svg: 'image/svg+xml', ico: 'image/x-icon', avif: 'image/avif',
      m4a: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav',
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

  let pathname = '';
  let binary = false;

  if (parts[0] === '__img') {
    // vercel.json 把 /data/uploads/* 重写到 /api/__img?p=*
    const p0 = first(q.p) || parts.slice(1).join('/');
    pathname = '/data/uploads/' + p0;
    binary = true;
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
