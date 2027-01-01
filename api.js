/* OVO Web 前端 API 封装 —— 严格按《ovo-chatslo 服务端接口文档》3.0.30 实现
 *
 * 说明：所有请求经本地后端代理转发到官方服务器，客户端密钥、访问码等鉴权信息
 *       全部保存在后端，前端代码中不包含任何密钥。
 *       业务参数统一走 POST JSON body，由代理还原为文档定义的方法（GET/POST）与参数后转发。
 */
/* 直传/直链用的官方地址与访问码：仅用于「大文件上传、文件下载」这两条浏览器直连通道，
 * 目的是绕开 Vercel 函数 4.5MB 请求体与 10 秒执行时长限制（官方 App 里同样是明文内置）。 */
const OVO_DIRECT = 'https://a9dff57310a1c009a.app.workbuddy.host';
const OVO_SHARE = '2AADU6GCOD';
const OVO_CLIENT = 'OVO-CLIENT-9f3a7c1e5b284d06a7c3e1f0b95d4821';

const API = (() => {
  let token = localStorage.getItem('ovo_token') || '';
  let me = null;
  let lastForumId = null;
  /* 备用服务器：官方连不上时由用户手动切换，切换后所有 /api/* 走这台机器 */
  let BASE = '';
  /* 备用服务器的接口风格：
   *   path  → <base>/api/<接口>      （多数主机支持 PATH_INFO）
   *   query → <base>?p=<接口>        （少数免费主机禁用 PATH_INFO 时的兜底）
   * 第一种失败会自动切到第二种并记住。 */
  let STYLE = 'path';
  /* 旧存地址里可能带了 /api 段或重复的 index.php，加载时先清理一遍 */
  function cleanBk(u) {
    let t = String(u || '').trim().replace(/\s+/g, '');
    if (!t) return '';
    t = t.replace(/[?#].*$/, '');
    const m = /^(?:(https?):\/\/)?([^/]+)([^?#]*)/i.exec(t);
    if (!m) return '';
    const scheme = (m[1] && m[1].toLowerCase() === 'http') ? 'http://' : 'https://';
    const host = m[2].replace(/\/+$/, '');
    let path = (m[3] || '').replace(/\/+$/, '');
    const ai = path.toLowerCase().indexOf('/api/');
    if (ai >= 0) path = path.slice(0, ai);
    path = path.replace(/\/api$/i, '');
    path = path.replace(/\/(index|0)\.php(?=\/(index|0)\.php)/gi, '');
    if (!path) path = '/index.php';
    else if (!/\.php$/i.test(path)) path = path + '/index.php';
    return scheme + host + path;
  }
  try {
    BASE = cleanBk(localStorage.getItem('ovo_api_base') || '');
    STYLE = localStorage.getItem('ovo_api_style') === 'query' ? 'query' : 'path';
  } catch (e) {}
  function setBase(u) {
    const nb = cleanBk(u);
    // 换了主机就把接口风格重置回默认，避免把上一台的怪癖带过来
    if (nb !== BASE) { try { localStorage.removeItem('ovo_api_style'); } catch (e) {} STYLE = 'path'; }
    BASE = nb;
    try { if (BASE) localStorage.setItem('ovo_api_base', BASE); else localStorage.removeItem('ovo_api_base'); } catch (e) {}
  }
  function getBase() { return BASE; }
  function setStyle(s) {
    STYLE = (s === 'query') ? 'query' : 'path';
    try { localStorage.setItem('ovo_api_style', STYLE); } catch (e) {}
  }
  function getStyle() { return STYLE; }
  // 把 '/api/xxx?y=1' 映射到备用地址
  function apiHref(path) {
    path = String(path || '');
    if (!BASE || /^https?:/i.test(path) || !path.startsWith('/api/')) return path;
    const rest = path.slice(5);
    const qi = rest.indexOf('?');
    const ep = qi < 0 ? rest : rest.slice(0, qi);
    const qs = qi < 0 ? '' : rest.slice(qi + 1);
    let b = BASE.replace(/\/+$/, '').replace(/\/api$/i, '');
    const style = (arguments.length > 1 && arguments[1]) ? arguments[1] : STYLE;
    if (style === 'query') {
      // 主机禁用 PATH_INFO 时：/index.php?p=health&x=1
      return b + '?p=' + ep + (qs ? '&' + qs : '');
    }
    if (/\.php$/i.test(b)) {
      // 形如 …/0.php、…/index.php：统一走 /xxx.php/api/<接口>
      return b + '/api/' + ep + (qs ? '?' + qs : '');
    }
    return b + '/index.php/api/' + ep + (qs ? '?' + qs : '');
  }
  const POST_CACHE = {};
  // 直传用 XMLHttpRequest：在安卓浏览器上比 fetch 稳，能拿到真实状态码和进度
  function xhrUpload(url, headers, body, timeout, onprogress) {
    return new Promise((resolve) => {
      let x;
      try { x = new XMLHttpRequest(); } catch (e) { resolve({ status: 0, text: 'ERR no-xhr' }); return; }
      x.open('POST', url, true);
      x.timeout = timeout || 120000;
      if (onprogress && x.upload) x.upload.onprogress = (e) => { try { if (e.lengthComputable && e.total) onprogress(e.loaded / e.total); } catch (err) {} };
      Object.keys(headers).forEach(k => { try { x.setRequestHeader(k, headers[k]); } catch (e) {} });
      x.onload = () => resolve({ status: x.status, text: x.responseText || '' });
      x.onerror = () => resolve({ status: 0, text: 'ERR network (被拦截或断网)' });
      x.ontimeout = () => resolve({ status: 0, text: 'ERR timeout' });
      x.onabort = () => resolve({ status: 0, text: 'ERR abort' });
      x.send(body);
    });
  }


  try { me = JSON.parse(localStorage.getItem('ovo_me') || 'null'); } catch (e) {}

  function setAuth(t, user) {
    token = t; me = user;
    if (t) localStorage.setItem('ovo_token', t); else localStorage.removeItem('ovo_token');
    if (user) localStorage.setItem('ovo_me', JSON.stringify(user)); else localStorage.removeItem('ovo_me');
    /* 静态托管（GitHub Pages）时由 sw.js 代接口：<img>/<audio> 这类请求没法带 X-Token 头，
       所以把登录态同步一份同源 cookie，SW 从 cookie 里取 token 再转成请求头。 */
    try {
      document.cookie = 'ovo_t=' + encodeURIComponent(t || '') + ';path=/;max-age=' + (t ? 2592000 : 0) + ';samesite=lax';
    } catch (e) {}
  }
  function getMe() { return me; }

  function fixAvatar(a) {
    if (!a) return '';
    return a;
  }
  function normUser(u) {
    if (!u) return null;
    const uid = u.id ?? u.uid;
    return {
      uid, id: uid,
      nickname: u.name ?? u.nickname ?? u.nick_name ?? '用户' + uid,
      name: u.name ?? u.nickname ?? u.nick_name,
      avatar: fixAvatar(u.avatar),
      signature: u.signature ?? '',
      is_admin: !!(u.is_admin || u.is_admin === 1 || u.is_reviewer || uid === 1 || (typeof u.role === 'string' && /admin|owner|reviewer/i.test(u.role))),
      coins: u.coins ?? 0,
      online: !!(u.online || u.online === 1),
    };
  }

  // 归一化响应：统一为 {code, msg, data}；成功 200。
  // 官方结构：{ok:true, ...字段} 或 {ok:true, data:{...}}；失败 {ok:false, error|message}
  function normalize(j) {
    if (j == null) return { code: -1, msg: '空响应', data: {} };
    if (j.code !== undefined) return { code: j.code, msg: j.msg || j.error || '', data: j.data || {}, raw: j };
    if (j.ok === true) {
      const data = Object.assign({}, j, (j.data && typeof j.data === 'object') ? j.data : {});
      delete data.ok; delete data.data;
      return { code: 200, msg: j.msg || j.error || 'success', data, raw: j };
    }
    if (j.ok === false) {
      const err = j.error || j.message || j.msg || '请求失败';
      const code = /登录|token|未登录|失效/.test(err) ? 401 : 400;
      return { code, msg: err, data: {}, raw: j };
    }
    return { code: -1, msg: '响应格式异常', data: {}, raw: j };
  }

  function splitPath(path) {
    const i = path.indexOf('?');
    if (i < 0) return { url: path, query: {} };
    const query = {};
    new URLSearchParams(path.slice(i + 1)).forEach((v, k) => { query[k] = v; });
    return { url: path.slice(0, i), query };
  }
  function markBusy(msg, info) { try { window.__ovoBusy && window.__ovoBusy(msg, info); } catch (e) {} }
  function markOk() { try { window.__ovoOk && window.__ovoOk(); } catch (e) {} }

  // 官方服务器返回纯文本 / HTML 时，抠出可读文字给界面展示（说明原因，如“服务器维护中”）
  function serverText(raw) {
    let t = String(raw || '');
    if (!t.trim()) return '';
    t = t.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
    if (/<[a-z][\s\S]*>/i.test(t)) {
      const ti = t.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const body = t.replace(/<[^>]+>/g, '\n');
      t = (ti ? ti[1] + '\n' : '') + body;
    }
    t = t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
         .split('\n').map(x => x.trim()).filter(Boolean)
         .filter((x, i, a) => i === 0 || x !== a[i - 1]).join('\n');
    if (!t) return '';
    if (/^(404|not found|nothing matches)/i.test(t)) return '';   // 平台 404 之类没意义
    return t.slice(0, 600);
  }
  function notifySrv(text) { try { window.__ovoSrvNotice && window.__ovoSrvNotice(text); } catch (e) {} }
  const BUSY_RE = /官方服务器|繁忙|超时|稍后重试|无法连接|限流|502|503|504/i;
  // 账号被限制（安全等级过低）：官方会在错误里带“去安全中心解封”的说明
  const UNBAN_RE = /安全等级(过低|不足|不够)|限制发帖|限制发消息|前往安全中心解封|账号解封|\/unban/i;
  function notifyRestricted(msg) {
    if (!msg || !UNBAN_RE.test(String(msg))) return;
    try { window.__ovoRestricted && window.__ovoRestricted(String(msg)); } catch (e) {}
  }
  const RETRY_MAX = 6;           // 连不上先自动重试 6 次（每次上层 9s 超时，别让用户干等两分钟）
  const RETRY_GAP = 5000;        // 每次间隔 5 秒
  const RETRY_SAFE = /^\/(login|register|profile|users|friends|friend_reqs|blocks|group_list|group_info|history|stream|coin_my|checkin|announcement|login_logs|email_my|email_code|vfeed|sticker|newyear|contributors|forum_replies)/;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let DOWN_UNTIL = 0;   // 15 次重试都失败后，2 分钟内不再重复发起整套重试
  let LAST_FAIL = null; // 最近一次失败的真实原因（状态码 / 返回原文 / 请求地址），给「检测原因」用
  // 登录/注册：失败要快给结论，不要让用户在“登录中…”里干等一分半
  function authProg(t) { try { window.__ovoAuthProgress && window.__ovoAuthProgress(String(t)); } catch (e) {} }
  async function req(method, path, body, opts) {
    opts = opts || {};
    /* 关键：备用服务器是跨域请求。带 Content-Type: application/json 会触发浏览器预检（OPTIONS），
       很多免费 PHP 主机直接拦掉 OPTIONS → 表现为瞬间 "Failed to fetch"。
       文本类型属于 CORS 安全类型，发出去不预检；服务端仍然按原始字节 JSON 解析，效果完全一样。 */
    const ctype = BASE ? 'text/plain;charset=UTF-8' : 'application/json';
    const headers = { 'Content-Type': ctype };
    const isHealth = /^\/(health|login|register)/.test(path.split('?')[0]);
    const isAuth = /^\/(login|register)\b/.test(path.split('?')[0]);
    const { url, query } = splitPath(path);
    const payload = Object.assign({}, query, (body && typeof body === 'object') ? body : {});
    if (method === 'GET') payload.__method = 'GET';
    let basePath = url.startsWith('/api/') ? url : '/api' + url;
    if (token && !(opts && opts.noToken)) basePath += '?_t=' + encodeURIComponent(token);
    let finalUrl = apiHref(basePath);
    // 只对读请求和登录/注册做自动重试，避免重复发消息
    const canRetry = !(opts && opts.noRetry) && (method === 'GET' || RETRY_SAFE.test(url));
    // 已判定服务器离线：直接返回，避免轮询把重试流程叠成一堆
    if (canRetry && !isHealth && Date.now() < DOWN_UNTIL) return { code: 502, msg: '服务器繁忙，请等待 2 分钟', data: {} };
    // 备用服务器是免费主机，重试要克制：2 次、间隔 0.8s；官方仍按原策略
    const tryMax = BASE ? 2 : RETRY_MAX;
    const gap = BASE ? 800 : RETRY_GAP;
    const maxTry = canRetry ? (isAuth ? (BASE ? 2 : 2) : tryMax) : 1;
    if (isAuth) authProg(BASE ? '正在连接备用服务器…' : '正在连接官方服务器…');
    let lastMsg = '';
    let switchedStyle = false;
    for (let attempt = 1; attempt <= maxTry; attempt++) {
      const tReq = Date.now();
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) {} }, 12000) : 0;
      let retryable = false;
      try {
        const res = await fetch(finalUrl, { method: 'POST', headers, body: JSON.stringify(payload), credentials: BASE ? 'include' : 'same-origin', signal: ctl ? ctl.signal : undefined });
        if (tid) clearTimeout(tid);
        if (res.status === 502 || res.status === 503 || res.status === 504) {
          let eb = ''; try { eb = (await res.text()).slice(0, 260); } catch (e2) {}
          LAST_FAIL = { status: res.status, url: finalUrl, body: eb, ms: Date.now() - tReq, at: Date.now(), via: BASE ? 'backup' : 'official', style: BASE ? STYLE : '' };
          retryable = true;
        }
        else {
          const raw = await res.text();
          let j = null; try { j = JSON.parse(raw); } catch (e) {}
          if (!j) {
            const rawS = String(raw || '');
            const isHtml = /^\s*<(!doctype|html|head|body)/i.test(rawS) || /<\/?(html|body|div|p)\b/i.test(rawS.slice(0, 400));
            LAST_FAIL = { status: res.status, url: finalUrl, body: rawS.slice(0, 260), ms: Date.now() - tReq, at: Date.now(), via: BASE ? 'backup' : 'official', style: BASE ? STYLE : '' };
            if (isHtml || res.status === 404 || res.status === 405 || res.status === 403) {
              // 备用服务器 + PATH_INFO 风格 → 多半是主机不认 /index.php/api/xxx，换 ?p= 风格再试一次
              if (BASE && !switchedStyle && STYLE === 'path') {
                switchedStyle = true;
                setStyle('query');
                finalUrl = apiHref(basePath, 'query');
                attempt--;
                continue;
              }
              // 平台返回的是错误页（例如 EdgeOne 的 404/401 HTML），不是官方服务器的话，别当成“服务器提示”弹整页
              const who = BASE ? ('备用服务器接口地址不对（HTTP ' + res.status + '）') : ('站点接口暂不可用（HTTP ' + res.status + '）');
              lastMsg = who;
              retryable = false;
            } else {
              const t = serverText(rawS) || ('HTTP ' + res.status);
              notifySrv(t);
              lastMsg = t.split('\n')[0];
              retryable = true;
            }
            if (!retryable) return { code: -2, msg: lastMsg, data: {}, raw: rawS.slice(0, 400) };
            continue;
          }
          const out = normalize(j);
          if (j && (j.locked === 1 || j.locked === true) && j.text) notifySrv(String(j.text));
          if (out.code === 502 || out.code === 503 || BUSY_RE.test(String(out.msg || ''))) {
            LAST_FAIL = { status: res.status, url: finalUrl, body: JSON.stringify(out).slice(0, 320), msg: out.msg || '', detail: out.detail || null, ms: Date.now() - tReq, at: Date.now(), via: BASE ? 'backup' : 'official', style: BASE ? STYLE : '' };
            retryable = true;
          }
          else {
            if (out.code === 200) { DOWN_UNTIL = 0; markOk(); }
            if (out.code !== 200) notifyRestricted(out.msg || '');
            if (out.code === 401) { try { localStorage.setItem('ovo_kick_at', String(Date.now())); } catch (e) {} setAuth('', null); if (typeof onUnauthorized === 'function') onUnauthorized(); }
            return out;
          }
          lastMsg = out.msg || '';
        }
      } catch (e) {
        if (tid) clearTimeout(tid);
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return { code: -1, msg: '网络已断开，请检查网络', data: {} };
        const em = String((e && e.name === 'AbortError') ? '请求超时（20 秒没有响应）' : ((e && e.message) || e));
        LAST_FAIL = { status: 0, url: finalUrl, err: em, ms: Date.now() - tReq, at: Date.now(), via: BASE ? 'backup' : 'official', style: BASE ? STYLE : '' };
        // 备用服务器：极快失败（<800ms 且状态 0）基本是被拦/预检失败，换 ?p= 风格再试
        if (BASE && !switchedStyle && STYLE === 'path' && (Date.now() - tReq) < 1500) {
          switchedStyle = true;
          setStyle('query');
          finalUrl = apiHref(basePath, 'query');
          attempt--;
          continue;
        }
        retryable = true;
      }
      if (!retryable) return { code: -2, msg: lastMsg || '服务器繁忙，请等待 2 分钟', data: {} };
      // 别的请求已经把服务器判定为离线：本循环静默退出，不要去覆盖“等待 2 分钟”的卡片
      if (Date.now() < DOWN_UNTIL) return { code: 502, msg: BASE ? '备用服务器暂时没有响应，请稍后再试' : '服务器繁忙，请等待 2 分钟', data: {} };
      if (attempt < maxTry) {
        if (isAuth) { authProg(`没连上，正在重试（${attempt}/${maxTry - 1}）…`); await sleep(BASE ? 800 : 1200); }
        else {
          markBusy(`连接失败，正在第 ${attempt}/${maxTry} 次重试…`, { retry: attempt, total: maxTry });
          await sleep(gap);
        }
      }
    }
    if (isAuth) {
      // 登录/注册：不当成“全局断网”，只回报这一条请求的真实原因
      authProg('');
      const f = LAST_FAIL || {};
      let why = BASE ? '备用服务器连不上' : '官方服务器连不上';
      if (f.status === 0) {
        why = (f.ms != null && f.ms < 1200)
          ? '请求被浏览器直接拦截（多为站点证书不受信任、主机拦了跨域预检，或本机网络拦截）'
          : '网络到不了服务器（超时）';
      } else if (f.status === 502 || f.status === 503 || f.status === 504) {
        why = `中转节点连不上服务器（HTTP ${f.status}）`;
      } else if (f.status) {
        why = `服务器返回 HTTP ${f.status}`;
      }
      return { code: 502, msg: '登录失败：' + why, data: {} };
    }
    if (BASE) {
      DOWN_UNTIL = Date.now() + 20000;   // 免费主机别动不动锁两分钟
      markBusy('备用服务器暂时没有响应，20 秒后可再试');
      return { code: 502, msg: '备用服务器暂时没有响应，请稍后再试', data: {} };
    }
    DOWN_UNTIL = Date.now() + 120000;
    markBusy('官方服务器暂时连不上，请等待 2 分钟后再试');
    return { code: 502, msg: '服务器繁忙，请等待 2 分钟', data: {} };
  }
  const get = (p) => req('GET', p);
  const post = (p, b) => req('POST', p, b || {});

  // ============ 账号与系统 ============
  async function login(name, password) {
    // POST /login  {name, password}
    const r = await post('/login', { name, password });
    if (r.code === 200) {
      const user = normUser(r.data.user || r.data);
      if (r.data.is_reviewer) user.is_admin = true;
      r.data = { token: r.data.token, ...user, is_reviewer: !!r.data.is_reviewer, official_gid: r.data.official_gid };
    }
    return r;
  }
  async function register(data) {
    // POST /register {name, password, email, code}
    return post('/register', { name: data.nickname || data.name, password: data.password, email: data.email, code: data.code });
  }
  async function profile() {
    const r = await get('/profile');
    if (r.code === 200 && r.data.user) r.data = normUser(r.data.user);
    return r;
  }
  async function updateProfile(data) {
    // POST /profile {name, avatar, signature}
    const body = {};
    if (data.nickname !== undefined) body.name = data.nickname;
    else if (data.name !== undefined) body.name = data.name;
    if (data.avatar !== undefined) body.avatar = data.avatar;
    if (data.signature !== undefined) body.signature = data.signature;
    const r = await post('/profile', body);
    if (r.code === 200 && r.data.user) r.data = normUser(r.data.user);
    return r;
  }
  // 上游 /users 不支持关键词参数（官方 App 也是拉全量后本地过滤），这里照做
  let _usersCache = [], _usersAt = 0, _usersErr = null;
  async function allUsers(force) {
    if (!force && _usersCache.length && Date.now() - _usersAt < 30000) return _usersCache;
    const r = await get('/users');
    if (r.code === 200) {
      _usersCache = (r.data.users || r.data.list || []).map(normUser).filter(Boolean);
      _usersAt = Date.now(); _usersErr = null;
    } else _usersErr = r;
    return _usersCache;
  }
  async function users(kw) {
    const all = await allUsers();
    if (!all.length && _usersErr) return { code: _usersErr.code, msg: _usersErr.msg, data: { list: [] } };
    const k = String(kw || '').trim().toLowerCase();
    const list = !k ? all : all.filter(u =>
      String(u.uid) === k ||
      String(u.nickname || '').toLowerCase().includes(k) ||
      String(u.name || '').toLowerCase().includes(k)
    );
    return { code: 200, msg: 'success', data: { list, total: all.length } };
  }

  return {
    setAuth, getMe, get, post, normUser, fixAvatar, normalize, setBase, getBase, href: apiHref,
    setStyle, getStyle,
    lastFail: () => LAST_FAIL, clearFail: () => { LAST_FAIL = null; },
    get token() { return token; },
    ping: () => get('/health'),
    gate: () => req('GET', '/gate', null, { noRetry: true }),   // 进门检查只探一次，别卡 75 秒
    // 安全中心解封（官方 /oapi/*）：① 验证密码换人机题 + 发邮箱码 ② 提交答案与验证码
    unbanChallenge: (account, password) => req('POST', '/unban_challenge', { account, password }, { noToken: true, noRetry: true }),
    unban: (account, password, answer, code) => req('POST', '/unban', { account, password, answer, code }, { noToken: true, noRetry: true }),
    login, register, profile, updateProfile, users, searchUser: users,
    async linkMeta(url) { try { const r = await fetch(apiHref('/api/linkmeta?url=' + encodeURIComponent(url))); return await r.json(); } catch (e) { return { ok: false, error: '网络错误' }; } },

    logout: () => post('/logout', {}),
    resetPassword: (email, code, password) => post('/reset_password', { email, code, password }),
    changePassword: (oldP, newP) => post('/change_password', { old_password: oldP, new_password: newP }),
    emailCode: (email, scene) => post('/email_code', { email, scene: scene || 'register' }),
    emailBind: (email, code) => post('/email_bind', { email, code }),
    emailMy: () => get('/email_my'),
    loginLogs: () => get('/login_logs'),
    settings: () => get('/settings'),
    saveSettings: (data) => post('/settings', data || {}),
    unread: () => post('/unread', {}),
    notifications: () => get('/notifications'),
    banStatus: () => post('/my_ban_status', {}),
    emailMyBound: () => get('/email_my'),

    // ============ 好友 ============
    async friends() {
      const r = await get('/friends');
      if (r.code === 200) {
        const arr = r.data.friends || r.data.list || [];
        const my = (getMe() || {}).uid;
        r.data = { list: arr.map(normUser).filter(u => u && String(u.uid) !== String(my)) };
      }
      return r;
    },
    async friendReqs() {
      const r = await get('/friend_reqs');
      if (r.code === 200) {
        const arr = r.data.requests || r.data.list || [];
        r.data = { list: arr.map(x => ({ ...x, from: x.from ?? x.uid ?? x.id, fromUser: normUser(x.user || x.fromUser || { id: x.from }) })) };
      }
      return r;
    },
    friendReq: (uid, msg) => post('/friend_req', { to: uid, msg }),
    addFriend: (uid, msg) => post('/friend_req', { to: uid, msg }),
    friendAccept: (id, from) => post('/friend_accept', { from: from ?? id }),
    friendReject: (id, from) => post('/friend_reject', { from: from ?? id }),
    delFriend: (uid) => post('/friend_delete', { uid }),
    async blocks() {
      const r = await get('/blocks');
      if (r.code === 200) { const arr = r.data.blocks || r.data.list || []; r.data = { list: arr.map(normUser) }; }
      return r;
    },
    block: (uid) => post('/block', { uid }),
    unblock: (uid) => post('/unblock', { uid }),
    friendCard: async (uid) => { const r = await get('/profile?id=' + uid); if (r.code === 200) { const d = r.data || {}; r.data = normUser(d.user || d.profile || d); } return r; },

    // ============ 群聊 ============
    async groups() {
      const r = await get('/group_list');
      if (r.code === 200) {
        const arr = r.data.groups || r.data.list || [];
        r.data = { list: arr.map(g => ({
          gid: g.gid ?? g.id, group_name: g.name ?? g.group_name, name: g.name ?? g.group_name,
          avatar: fixAvatar(g.avatar), member_count: g.member_count ?? g.members ?? 0,
          notice: g.notice || '', my_role: g.my_role || g.role || 'member',
          all_muted: !!(g.all_muted || g.mute_all), owner: g.owner, qrcode: g.qrcode, join_link: g.join_link,
        })) };
      }
      return r;
    },
    async groupInfo(gid) {
      const r = await get('/group_info?gid=' + gid);
      if (r.code === 200) {
        const g = r.data.group || r.data;
        r.data = {
          gid: g.gid ?? g.id, group_name: g.name ?? g.group_name, avatar: fixAvatar(g.avatar),
          member_count: g.members?.length ?? g.member_count ?? 0,
          notice: g.notice || '', owner: g.owner, admins: g.admins || [],
          my_role: g.my_role || g.role || ((me && me.uid) ? ((g.members || []).find(m => (m.id ?? m.uid) == me.uid) || {}).role : '') || 'member',
          all_muted: !!(g.all_muted || g.mute_all),
          i_am_kicked: !!g.i_am_kicked, i_am_muted: !!g.i_am_muted,
          members: (g.members || []).map(m => typeof m === 'object'
            ? { ...normUser(m), role: m.role || 'member', muted: !!m.muted }
            : { uid: m, role: 'member' }),
        };
      }
      return r;
    },
    groupMembers: async (gid) => {
      const r = await get('/group_info?gid=' + gid);
      if (r.code === 200) {
        const g = r.data.group || r.data;
        const arr = g.members || [];
        r.data = { list: arr.map(m => typeof m === 'object'
          ? { ...normUser(m), role: m.role || 'member' }
          : { uid: m, nickname: '用户' + m, avatar: '', role: 'member' }) };
      }
      return r;
    },
    groupCreate: (name, members) => post('/group_create', { name, members: members || [] }),
    groupJoin: (gid) => post('/group_join', { gid }),
    groupAdd: (gid, uid) => post('/group_add', { gid, uid }),
    groupKick: (gid, uid) => post('/group_remove', { gid, uid }),
    groupTransfer: (gid, uid) => post('/group_transfer', { gid, uid }),
    groupRename: (gid, name) => post('/group_rename', { gid, name }),
    groupNotice: (gid, content) => post('/group_notice', { gid, notice: content }),
    groupNoticeAck: (gid) => post('/group_notice_ack', { gid }),
    groupQuit: (gid) => post('/group_quit', { gid }),
    groupDelete: (gid) => post('/group_delete', { gid }),
    groupMute: (gid, uid) => post('/group_mute_member', { gid, uid, on: 1 }),
    groupUnmute: (gid, uid) => post('/group_mute_member', { gid, uid, on: 0 }),
    groupAllMute: (gid, on) => post('/group_mute', { gid, on: on ? 1 : 0, mute_all: 1 }),
    groupTodo: (gid, content, title) => post('/group_todo', { gid, title: title || '', content, action: 'add' }),
    groupPoll: (gid, title, options) => post('/group_poll', { gid, title, options, action: 'add' }),
    // 以下 3.0.30 文档未定义，保留旧接口仅作兼容
    groupSetAdmin: (gid, uid, on) => post('/group_set_admin', { gid, uid, on: on ? 1 : 0 }),
    groupUnkick: (gid, uid) => post('/group_unkick', { gid, uid }),

    // ============ 消息 ============
    async getMsg(type, id) {
      const path = type === 'group' ? '/history?gid=' + id : '/history?to=' + id;
      const r = await get(path);
      if (r.code === 200) {
        const arr = r.data.messages || r.data.list || [];
        r.data = { list: arr.map(normMsg), has_more: !!r.data.has_more };
      }
      return r;
    },
    // extra：附加字段（file/audio/card 等），按官方 App 的做法与 type/content 同级提交
    sendMsg: async (type, id, msgType, content, extra) => {
      const base = type === 'group' ? { gid: Number(id) } : { to: Number(id) };
      const body = Object.assign({}, base, { type: msgType, content }, extra || {});
      const r = await post('/send', body);
      if (r.code === 200 && r.data.message) r.data = normMsg(r.data.message);
      else if (r.code === 200 && r.data.id != null) {
        const m = getMe() || {};
        r.data = Object.assign({
          id: r.data.id, msg_id: r.data.id,
          from: m.uid, from_uid: m.uid, nickname: m.nickname, avatar: m.avatar,
          type: msgType, msg_type: msgType, content,
          time: Date.now(), read: false, recalled: false,
          target_type: type, target_id: Number(id),
        }, extra || {});
      }
      return r;
    },
    async stream(cursor) {
      const r = await get('/stream?mode=poll&fast=1&cursor=' + encodeURIComponent(cursor || ''));
      if (r.code === 200) {
        const events = r.data.events || [];
        const msgs = events.filter(e => e.type === 'message' && e.message).map(e => normMsg(e.message));
        r.data = { list: msgs, cursor: r.data.cursor || r.data.next_cursor || '', events };
      }
      return r;
    },
    recall: (msgId) => post('/recall', { id: msgId }),
    editMsg: (msgId, content) => post('/msg_edit', { id: msgId, content }),
    read: (type, id, msgId) => post('/read', type === 'group' ? { ids: [msgId], gid: id } : { ids: [msgId], peer: id }),
    ack: (ids) => post('/ack', { ids: Array.isArray(ids) ? ids : [ids] }),
    react: (id, emoji) => post('/react', { id, emoji: emoji || '👍' }),
    typing: (gid, uid) => post('/typing', gid ? { gid } : { to: uid }),
    pat: (uid, gid) => post('/pat', gid ? { gid } : { to: uid }),
    newyearMsg: (text, cid) => post('/newyear_msg', { text, cid }),
    danmakuList: (mid) => post('/danmaku_list', { mid }),
    danmaku: (content, mid) => post('/danmaku_send', { mid, text: content }),

    // ============ 上传（文档：POST /upload，裸字节 + 真实 Content-Type + X-File-Name） ============
    // 上传：优先浏览器直传官方服务器（不受 Vercel 4.5MB / 10s 限制），失败再回退本站代理
    // 失败时把「直传 / 代理」各自的状态写进 msg，方便一眼看出卡在哪一步
    async upload(dataUrl, name, opts) {
      opts = opts || {};
      let payload, mime = 'application/octet-stream';
      try {
        if (typeof dataUrl === 'string' && /^data:/.test(dataUrl)) {
          const m = /^data:([^;]+);base64,/.exec(dataUrl);
          if (m) mime = m[1];
          payload = await (await fetch(dataUrl)).blob();
          if (payload.type) mime = payload.type;
        } else if (dataUrl && typeof dataUrl === 'object' && typeof dataUrl.type === 'string') {
          payload = dataUrl; mime = dataUrl.type || mime;
        } else payload = dataUrl;
      } catch (e) { return { code: -1, msg: '读取文件失败', data: {} }; }

      const fileName = name || 'file';
      const bytes = (payload && payload.size) || 0;
      // 浏览器只允许 ISO-8859-1 头部值：中文/emoji 文件名会让 fetch 直接抛错，这里做安全化
      const safeName = fileName.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '') || 'file';
      const diag = {};
      API.lastDiag = diag;

      // 1) 直传官方（最多试 2 次）；在备用服务器模式下不试官方，直接走本站
      for (let i = 1; i <= 2 && !BASE; i++) {
        try {
          const h = { 'Content-Type': mime, 'X-File-Name': safeName, 'X-OVO-Client': OVO_CLIENT };
          if (token) h['X-Token'] = token;
          const url = OVO_DIRECT + '/upload?sharecode=' + OVO_SHARE + '&filename=' + encodeURIComponent(fileName);
          const r = await xhrUpload(url, h, payload, opts.timeout || 120000, opts.onprogress);
          let j = null; let raw = r.text || '';
          try { j = JSON.parse(raw); } catch (e) {}
          if (j && (j.url || (j.data && j.data.url))) {
            const d = j.data || j;
            diag.direct1 = 'ok ' + r.status + '（直连官方成功）';
            return { code: 200, msg: 'success', data: { url: d.url, size: d.size || bytes, name: d.name || fileName, ext: d.ext, mime: d.mime || mime, type: d.type || 'file' } };
          }
          diag['direct' + i] = r.status + ' ' + (j ? (j.error || j.msg || 'no-url') : ('HTML/' + raw.slice(0, 40).replace(/\s+/g, ' ')));
          if (r.status === 401 || (j && /登录/.test(j.error || ''))) break; // 登录失效，直传重试无意义
        } catch (e) {
          diag['direct' + i] = 'ERR ' + (e && e.name === 'TypeError' ? '网络被拦截/CORS' : (e && e.message) || 'unknown');
        }
        await new Promise(r => setTimeout(r, 600));
      }

      // 2) 回退：本站代理（备用服务器模式走这里；官方模式 ≤4MB 小文件可用）
      try {
        let upUrl, headers;
        if (BASE) {
          // 备用服务器：文件名/类型走查询串、令牌走 _t、正文用 text/plain —— 全程不带自定义头，
          // 浏览器就不会发 OPTIONS 预检，免费主机的跨域拦截基本都能绕过。
          upUrl = apiHref('/api/upload?name=' + encodeURIComponent(safeName) + '&mime=' + encodeURIComponent(mime) +
                          (token ? '&_t=' + encodeURIComponent(token) : ''));
          headers = { 'Content-Type': 'text/plain;charset=UTF-8' };
        } else {
          upUrl = apiHref('/api/upload');
          headers = { 'X-File-Name': safeName, 'Content-Type': mime };
          if (token) headers['X-Token'] = token;   // 令牌走头部，别放 URL（放 URL 容易被网关判成可疑请求 403）
        }
        const res = await fetch(upUrl, { method: 'POST', headers, body: payload, credentials: BASE ? 'include' : 'same-origin' });
        const txt = await res.text();
        let j = null; try { j = JSON.parse(txt); } catch (e) {}
        if (j && (j.url || (j.data && j.data.url))) { diag.proxy = 'ok ' + res.status; return normalize(j); }
        diag.proxy = res.status + ' ' + (j ? (j.error || 'no-url') : ('HTML/' + txt.slice(0, 40).replace(/\s+/g, ' ')));
        const summary = `直传 ${diag.direct1 || '?'} ｜ 代理 ${diag.proxy}`;
        if (res.status === 413) return { code: -1, msg: '文件超过 4.5MB 且直传被拦，换 WiFi 或压缩后再试（' + summary + '）', data: {} };
        return { code: token ? -1 : 401, msg: token ? summary : '登录状态已失效，请退出后重新登录', data: {} };
      } catch (e) {
        diag.proxy = 'ERR ' + ((e && e.message) || 'unknown');
        return { code: token ? -1 : 401, msg: (token ? '直传 ' + (diag.direct1 || '?') + ' ｜ 代理网络异常' : '登录状态已失效，请退出后重新登录'), data: {} };
      }
    },

    // 上传自检：花 1KB 走一遍真实通道，把每一步结果原样返回（给「设置 → 上传自检」用）
    async uploadDiag() {
      const f = new Blob([new Uint8Array(1024)], { type: 'application/octet-stream' });
      const r = await API.upload(f, 'ovo-selftest.bin');
      return { ok: r.code === 200, msg: r.msg, diag: API.lastDiag || {}, url: (r.data && r.data.url) || '' };
    },

    // 把站内文件地址还原成官方可直连的地址（下载大文件用，绕开函数时长限制）
    directUrl(u) {
      if (BASE) return String(u || '');   // 备用服务器：地址本来就是本站绝对地址，直接用它
      const m = String(u || '').match(/^\/data\/uploads\/([^?#]+)/);
      if (!m) return '';
      return OVO_DIRECT + '/data/uploads/' + m[1] + '?sharecode=' + OVO_SHARE;
    },

    // ============ 论坛 ============
    async forumPosts(page = 1, size = 9) {
      // 官方接口：POST /forum_posts {q, page, size}（服务端把 size 卡在 9，必须翻页才能取全）
      const r = await post('/forum_posts', { q: '', page, size });
      if (r.code === 200) {
        const arr = r.data.posts || r.data.list || [];
        arr.forEach(p => { POST_CACHE[p.id] = normPost(p); });
        r.data = {
          list: arr.map(p => normPost(p)),
          has_more: typeof r.data.hasMore === 'boolean' ? r.data.hasMore : (!!r.data.has_more || arr.length >= size),
          total: Number(r.data.total || 0),
          page,
        };
      }
      return r;
    },
    // 一直翻页直到取完（上限 20 页 ≈ 180 条，防止接口异常时死循环）
    async forumAllPosts() {
      const out = []; const seen = {};
      let page = 1, hasMore = true, total = 0;
      while (hasMore && page <= 20) {
        const r = await this.forumPosts(page, 9);
        if (r.code !== 200) break;
        total = r.data.total || total;
        const list = r.data.list || [];
        for (const p of list) { if (!seen[p.id]) { seen[p.id] = 1; out.push(p); } }
        hasMore = !!r.data.has_more && list.length > 0;
        page++;
      }
      return { code: 200, msg: 'success', data: { list: out, total: total || out.length } };
    },
    async forumDetail(id) {
      // 3.0.30 文档没有 forum_detail：从列表缓存取
      let p = POST_CACHE[id];
      if (!p) {
        await this.forumAllPosts();
        p = POST_CACHE[id];
      }
      if (p) return { code: 200, msg: 'success', data: p };
      return { code: 404, msg: '帖子不存在或已被删除', data: {} };
    },
    forumPost: (title, content, imgs) => post('/forum_post', {
      text: (title ? title + '\n' : '') + (content || ''),
      images: imgs || [], video: null, tags: [],
    }),
    forumDel: (id) => post('/forum_del', { id, post_id: id }),
    forumCoin: (id, n) => post('/forum_coin', { pid: id, count: Number(n) }),
    forumLike: (id) => post('/forum_like', { pid: id }),
    forumFav: (id) => post('/forum_favorite', { post_id: id, pid: id }),
    async forumReplies(id) {
      // 文档写 POST /forum_replies {id,page,size}；实测 POST 报 unknown_forum_action，GET 可用 → 先按文档，失败回退 GET
      let r = await post('/forum_replies', { id, page: 1, size: 50 });
      if (r.code !== 200 && /unknown_forum_action/i.test(r.msg || '')) {
        r = await get('/forum_replies?id=' + id);
      }
      if (r.code === 200) {
        const arr = r.data.replies || r.data.list || [];
        r.data = { list: arr.map(x => ({
          ...x,
          uid: x.uid ?? x.user_id,
          text: x.text ?? x.content ?? '',
          time: (x.ts || x.time || 0) * (String(x.ts || x.time || '').length <= 10 ? 1000 : 1),
          user: normUser(x.user || { id: x.uid, name: x.name, avatar: x.avatar }),
        })) };
      }
      return r;
    },
    forumReply: (id, text) => post('/forum_reply', { pid: id, text }),
    forumDelReply: (id, pid) => post('/forum_del_reply', { pid: pid || '', rid: id, id }),
    forumPinReply: (id, pid) => post('/forum_pin_reply', { pid: pid || '', rid: id }),
    myFavs: async () => {
      const r = await get('/vfav_list');
      if (r.code === 200) { const arr = r.data.list || r.data.posts || r.data.videos || []; r.data = { list: arr.map(normPost) }; }
      return r;
    },

    // ============ 签到/积分/跨年 ============
    checkinMy: async () => {
      const r = await get('/checkin_my');
      if (r.code === 200) {
        const c = r.data.checkin || {};
        r.data = { checked: !!c.today, days: c.streak ?? 0, best: c.best ?? 0, total: c.total ?? 0, coins: r.data.coins ?? c.coins ?? 0 };
      }
      return r;
    },
    checkin: () => post('/checkin', {}),
    checkinRank: async () => {
      const r = await get('/checkin_rank');
      if (r.code === 200) {
        const arr = r.data.rank || r.data.list || [];
        r.data = { list: arr.map((x, i) => ({ ...normUser(x.user || x), days: x.days ?? x.streak ?? 0, rank: x.rank ?? i + 1 })) };
      }
      return r;
    },
    coinMy: async () => {
      const r = await get('/coin_my');
      if (r.code === 200) r.data = {
        coins: Number(r.data.coins ?? 0),
        today: !!(r.data.today_checkin || r.data.today),
        dailyGain: Number(r.data.daily_gain || 0),
        infinite: !!r.data.infinite,
      };
      return r;
    },
    newyear: () => get('/newyear'),
    countdown: () => get('/newyear'),
    newyearMessages: () => get('/newyear_messages'),

    // ============ 公共/管理 ============
    announcement: async () => {
      const r = await get('/announcement');
      if (r.code === 200) {
        let arr = r.data.list || r.data.announcements || [];
        if (!arr.length && r.data.notice) {
          arr = [{ title: '系统公告', content: r.data.notice.text || '', time: (r.data.notice.ts || 0) * 1000, author: r.data.notice.author }];
        }
        r.data = { list: arr };
      }
      return r;
    },
    announcementSet: (text, force) => post('/announcement_set', { text, force: force ? 1 : 0 }),
    adminList: () => get('/admin_list'),
    adminBanned: () => get('/admin_banned'),
    adminBan: (uid, on) => post('/admin_ban', { uid, on: on ? 1 : 0 }),
    adminTakedown: (id, kind) => post('/admin_takedown', { kind: kind || 'post', id, reason: '' }),
    contributors: async () => {
      const r = await get('/contributors');
      if (r.code === 200) { const arr = r.data.list || []; r.data = { list: arr.map(normUser) }; }
      return r;
    },
  };

  function normMsg(m) {
    const from = m.from ?? m.from_uid ?? m.uid;
    const to = m.to ?? m.target_id;
    return {
      id: m.id ?? m.msg_id, msg_id: m.id ?? m.msg_id, from, from_uid: from,
      to, target_id: to,
      target_type: m.target_type || (m.gid ? 'group' : 'user'), gid: m.gid,
      nickname: m.from_name || m.name || m.nickname || ('用户' + from),
      avatar: fixAvatar(m.from_avatar || m.avatar),
      type: m.type || m.msg_type || 'text', msg_type: m.type || m.msg_type || 'text',
      content: m.content ?? m.text ?? '',
      time: (m.ts || m.time || 0) * (String(m.ts || m.time || '').length <= 10 ? 1000 : 1),
      duration: m.duration,
      audio: m.audio, file: m.file, card: m.card,
      // 语音：App 发的是 audio:{url,duration}，网页发的是 content=url；两种都要能取到地址
      audio_url: m.audio_url || m.voice || (typeof m.audio === 'string' ? m.audio : ((m.audio && m.audio.url) || '')),
      // 手机端发图/视频时 content 是 "[图片]"/"[视频]"，真实地址在 image/video 字段
      image: m.image || m.img || m.image_url || '', video: m.video || m.video_url || '',
      from_role: m.from_role,
      read: !!(m.read || m.acked || (m.read_by && m.read_by.length)),
      recalled: !!(m.recalled || m.recall), edited: !!m.edited,
      quote: m.quote, mentions: m.mentions,
    };
  }
  function normPost(p) {
    return {
      ...p,
      title: p.title || (p.text ? String(p.text).split('\n')[0].slice(0, 30) : ''),
      content: p.content ?? p.text ?? '',
      text: p.text ?? p.content ?? '',
      uid: p.uid ?? p.user_id, user: normUser(p.user || { id: p.uid ?? p.user_id, name: p.name, avatar: p.avatar }),
      imgs: p.images || p.imgs || [], images: p.images || p.imgs || [],
      coins: p.coinCount ?? p.coins ?? 0,
      likes: p.likeCount ?? p.likes ?? 0, liked: !!p.liked,
      favs: p.favCount ?? p.favs ?? 0,
      reply_count: p.replyCount ?? p.reply_count ?? p.replies ?? 0,
      pinned: !!p.pinned,
      time: (p.ts || p.time || 0) * (String(p.ts || p.time || '').length <= 10 ? 1000 : 1),
    };
  }
})();
function onUnauthorized() {
  if (location.hash !== '#login' && location.hash !== '#register') { location.hash = '#login'; }
}

// 方便在控制台/自动化里自检（客户端代码，不含任何密钥）
if (typeof window !== "undefined") { window.API = API; }
