/* 智恨网络科技站点通用多语言引擎（/i18n/core.js）
   用法：
     1) 页面里定义 window.ZH_DICT = { 'zh-CN': {...}, en: {...}, ... }（缺的键自动回落 en → zh-CN）
     2) 引入本文件：<script src="/i18n/core.js"></script>
     3) 元素打标记：data-zh="键"（替换文本）、data-zh-html="键"（替换 HTML）、data-zh-ph="键"（替换 placeholder）
     4) 想放按钮的位置放 <span id="zhLangSlot"></span>；没有就自动变成右下角小圆按钮
*/
(function () {
  var META = [
    ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['en', 'English'], ['ja', '日本語'],
    ['ko', '한국어 / 조선어'], ['ru', 'Русский'], ['de', 'Deutsch'], ['fr', 'Français'],
    ['es', 'Español'], ['pt', 'Português'], ['ar', 'العربية'], ['vi', 'Tiếng Việt'],
    ['th', 'ไทย'], ['id', 'Bahasa Indonesia'], ['tr', 'Türkçe'], ['pl', 'Polski'],
    ['nl', 'Nederlands'], ['it', 'Italiano'], ['uk', 'Українська'], ['fa', 'فارسی']
  ];

  var COUNTRY = {
    CN: 'zh-CN', TW: 'zh-TW', HK: 'zh-TW', MO: 'zh-TW',
    JP: 'ja', KR: 'ko', KP: 'ko',
    RU: 'ru', BY: 'ru', KZ: 'ru', KG: 'ru', UZ: 'ru',
    DE: 'de', AT: 'de', CH: 'de', LI: 'de',
    FR: 'fr', BE: 'fr', LU: 'fr', MC: 'fr',
    ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', VE: 'es', UY: 'es', PY: 'es',
    BO: 'es', EC: 'es', CR: 'es', GT: 'es', PA: 'es', DO: 'es', CU: 'es', HN: 'es', SV: 'es',
    NI: 'es', PR: 'es',
    PT: 'pt', BR: 'pt', AO: 'pt', MZ: 'pt', CV: 'pt',
    SA: 'ar', AE: 'ar', EG: 'ar', DZ: 'ar', MA: 'ar', TN: 'ar', JO: 'ar', KW: 'ar', QA: 'ar',
    BH: 'ar', OM: 'ar', IQ: 'ar', LY: 'ar', LB: 'ar', YE: 'ar', SD: 'ar',
    VN: 'vi', TH: 'th', ID: 'id', TR: 'tr', PL: 'pl', NL: 'nl', IT: 'it', UA: 'uk', IR: 'fa'
  };

  var LS = 'zh_lang';
  var CUR = 'zh-CN';
  var langs = META.map(function (m) { return { code: m[0], name: m[1], dir: (m[0] === 'ar' || m[0] === 'fa') ? 'rtl' : 'ltr' }; });

  function D() { return window.ZH_DICT || {}; }
  function t(k) {
    var d = D();
    var cur = d[CUR] || {}, en = d.en || {}, zh = d['zh-CN'] || {};
    var v = cur[k];
    if (v === undefined || v === '') v = en[k];
    if (v === undefined || v === '') v = zh[k];
    return v === undefined ? '' : v;
  }

  function apply(lang, save) {
    var meta = null;
    for (var i = 0; i < langs.length; i++) if (langs[i].code === lang) meta = langs[i];
    if (!meta) meta = langs[2];
    CUR = meta.code;
    var h = document.documentElement;
    h.lang = CUR; h.dir = meta.dir;
    if (t('docTitle')) document.title = t('docTitle');

    each('[data-zh]', function (el) { var v = t(el.getAttribute('data-zh')); if (v) el.textContent = v; });
    each('[data-zh-html]', function (el) { var v = t(el.getAttribute('data-zh-html')); if (v) el.innerHTML = v; });
    each('[data-zh-ph]', function (el) { var v = t(el.getAttribute('data-zh-ph')); if (v) el.setAttribute('placeholder', v); });

    updateBtn();
    markItems();
    if (window.ZH_ONAPPLY) { try { window.ZH_ONAPPLY(CUR); } catch (e) {} }
    if (save) { try { localStorage.setItem(LS, CUR); } catch (e) {} }
    if (window.ZH_DEBUG) console.log('[ZH] lang =', CUR);
  }

  function each(sel, fn) {
    var list = document.querySelectorAll(sel);
    for (var i = 0; i < list.length; i++) fn(list[i]);
  }

  function guessByBrowser() {
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    var b = String(nav).toLowerCase(), map = [
      [/^zh/, /tw|hk|mo|hant/.test(b) ? 'zh-TW' : 'zh-CN'],
      [/^ja/, 'ja'], [/^ko/, 'ko'], [/^ru/, 'ru'], [/^de/, 'de'], [/^fr/, 'fr'],
      [/^es/, 'es'], [/^pt/, 'pt'], [/^ar/, 'ar'], [/^vi/, 'vi'], [/^th/, 'th'],
      [/^id|^ms/, 'id'], [/^tr/, 'tr'], [/^pl/, 'pl'], [/^nl/, 'nl'], [/^it/, 'it'],
      [/^uk/, 'uk'], [/^fa/, 'fa']
    ];
    for (var i = 0; i < map.length; i++) if (map[i][0].test(b)) return map[i][1];
    return 'en';
  }

  function byGeo() {
    var ctl = null, done = false;
    try { ctl = new AbortController(); } catch (e) {}
    var timer = setTimeout(function () { if (!done) { done = true; try { ctl.abort(); } catch (e) {} } }, 2500);
    fetch('https://ipwho.is/?fields=country_code', ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (done) return;
        done = true; clearTimeout(timer);
        var cc = (d && d.country_code) ? String(d.country_code).toUpperCase() : '';
        apply(COUNTRY[cc] || 'en', false);
      })
      .catch(function () { done = true; clearTimeout(timer); });
  }

  function detect() {
    var saved = '';
    try { saved = localStorage.getItem(LS) || ''; } catch (e) {}
    if (saved) {
      for (var i = 0; i < langs.length; i++) if (langs[i].code === saved) {
        apply(saved, false);
        return;   // 用户自己选过：不再被 IP 改回去
      }
    }
    apply(guessByBrowser(), false);
    byGeo();
  }

  /* ---------- 语言选择器 UI ---------- */
  var CSS = '\
  .zh-lang-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.16);border-radius:10px;\
    background:rgba(255,255,255,.05);color:inherit;font:inherit;font-size:13px;font-weight:600;padding:7px 11px;cursor:pointer;\
    max-width:46vw;line-height:1.2}\
  .zh-lang-btn:hover{border-color:rgba(255,180,0,.6);color:#ffd166}\
  .zh-lang-btn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\
  .zh-float{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:9990;\
    backdrop-filter:blur(8px);background:rgba(18,24,34,.86);color:#dbe3ef;box-shadow:0 8px 26px rgba(0,0,0,.35)}\
  .zh-mask{position:fixed;inset:0;z-index:99990;background:rgba(0,0,0,.62);backdrop-filter:blur(3px);display:none}\
  .zh-mask.on{display:block}\
  .zh-panel{position:fixed;z-index:99991;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,92vw);max-height:76vh;\
    background:#131922;color:#e9eef5;border:1px solid #26303d;border-radius:18px;display:none;flex-direction:column;overflow:hidden;\
    box-shadow:0 20px 60px rgba(0,0,0,.55);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}\
  .zh-panel.on{display:flex}\
  .zh-hd{padding:16px 18px 10px;border-bottom:1px solid #26303d}\
  .zh-hd b{font-size:15px}\
  .zh-hd input{margin-top:10px;background:#1a222e;border:1px solid #26303d;border-radius:10px;padding:9px 12px;color:#e9eef5;font-size:13px;width:100%;outline:none;box-sizing:border-box}\
  .zh-list{overflow:auto;padding:6px 8px 12px}\
  .zh-it{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 12px;border-radius:10px;cursor:pointer;font-size:14px}\
  .zh-it:hover{background:#1a222e}\
  .zh-it.on{background:rgba(255,180,0,.12);color:#ffd166}\
  .zh-it small{color:#77869a;font-size:11.5px}\
  .zh-tip{padding:0 18px 14px;color:#77869a;font-size:11.5px;line-height:1.7}';

  var mounted = false;
  function mount() {
    if (mounted) return; mounted = true;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

    var btn = document.createElement('button');
    btn.className = 'zh-lang-btn'; btn.id = 'zhLangBtn'; btn.type = 'button';
    btn.innerHTML = '🌐 <span id="zhLangNow"></span>';
    var slot = document.getElementById('zhLangSlot');
    if (slot) { btn.style.cssText = ''; slot.appendChild(btn); }
    else { btn.classList.add('zh-float'); document.body.appendChild(btn); }

    var mask = document.createElement('div'); mask.className = 'zh-mask'; mask.id = 'zhMask';
    var panel = document.createElement('div'); panel.className = 'zh-panel'; panel.id = 'zhPanel';
    panel.innerHTML = '<div class="zh-hd"><b>选择语言 / Language</b>' +
      '<input id="zhSearch" placeholder="Search 语言 / language"></div>' +
      '<div class="zh-list" id="zhList"></div>' +
      '<div class="zh-tip">其他未收录的语言按英语显示。Other languages fall back to English.</div>';
    document.body.appendChild(mask); document.body.appendChild(panel);

    btn.onclick = function () { buildList(''); document.getElementById('zhSearch').value = ''; mask.classList.add('on'); panel.classList.add('on'); };
    mask.onclick = function () { mask.classList.remove('on'); panel.classList.remove('on'); };
    document.getElementById('zhSearch').oninput = function () { buildList(this.value); };
    updateBtn();
  }

  function updateBtn() {
    var now = document.getElementById('zhLangNow');
    if (!now) return;
    for (var i = 0; i < langs.length; i++) if (langs[i].code === CUR) now.textContent = langs[i].name.split(' / ')[0];
  }

  function buildList(filter) {
    var box = document.getElementById('zhList');
    if (!box) return;
    var q = String(filter || '').toLowerCase();
    box.innerHTML = langs.filter(function (l) {
      return !q || l.name.toLowerCase().indexOf(q) >= 0 || l.code.toLowerCase().indexOf(q) >= 0;
    }).map(function (l) {
      return '<div class="zh-it' + (l.code === CUR ? ' on' : '') + '" data-code="' + l.code + '">' +
        '<span>' + l.name + '</span><small>' + l.code + '</small></div>';
    }).join('');
    each('#zhList .zh-it', function (el) {
      el.onclick = function () {
        apply(el.getAttribute('data-code'), true);
        document.getElementById('zhMask').classList.remove('on');
        document.getElementById('zhPanel').classList.remove('on');
      };
    });
  }
  function markItems() {
    each('#zhList .zh-it', function (el) { el.classList.toggle('on', el.getAttribute('data-code') === CUR); });
  }

  /* ---------- 启动 ---------- */
  function boot() { mount(); detect(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ZH = { langs: langs, country: COUNTRY, t: t, apply: apply, current: function () { return CUR; }, remount: boot };
})();
