/* Shared by the list page and every worksheet on the family's GitHub Pages site.
   - keeps each page's progress in the PRIVATE repo math-progress, so a girl can start on one device and go on on another;
   - deletes a page for good (from the site and the list), from inside the page, with the code 2222.
   A device is connected once with a GitHub key limited to the two repos. The key stays in that browser's storage
   and is sent only to api.github.com. It must never be written into a page or a repo. */
(function(){
  'use strict';
  var local = location.hostname === 'localhost' && window.__MW || null;
  if(!local && !/\.github\.io$/.test(location.hostname)) return;
  var API = local ? local.api : 'https://api.github.com';
  var OWNER = local ? local.owner : location.hostname.split('.')[0];
  var SITE = local ? local.site : location.pathname.split('/')[1];
  var PROG = 'math-progress', TKEY = 'mw-github-key', CODE = '2222';
  var FILE = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');

  /* ---------- small helpers ---------- */
  function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); return true; } catch(e){ return false; } }
  function lsDel(k){ try { localStorage.removeItem(k); } catch(e){} }
  function parse(s, d){ try { var x = JSON.parse(s); return x === null || x === undefined ? d : x; } catch(e){ return d; } }
  function token(){ return lsGet(TKEY); }
  function b64(s){ var b = new TextEncoder().encode(s), o = ''; for(var i = 0; i < b.length; i += 8192) o += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(o); }
  function unb64(s){ var r = atob(s.replace(/\s/g, '')), b = new Uint8Array(r.length); for(var i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return new TextDecoder().decode(b); }
  function hash(s){ var h = 5381; for(var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return s.length + '.' + h; }
  function fail(status){ var e = new Error('github ' + status); e.status = status; return e; }
  async function api(method, path, body, tok){
    var txt = body ? JSON.stringify(body) : undefined;
    var r = await fetch(API + path, {method: method, cache: 'no-store', body: txt, keepalive: !txt || txt.length < 60000,
      headers: {Authorization: 'Bearer ' + (tok || token()), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}});
    if(!r.ok) throw fail(r.status);
    return r.status === 204 ? null : r.json();
  }
  function fpath(repo, p){ return '/repos/' + OWNER + '/' + repo + '/contents/' + p.split('/').map(encodeURIComponent).join('/'); }
  async function read(repo, p){
    try { var f = await api('GET', fpath(repo, p)); if(!f.content && f.size) f = Object.assign(f, await api('GET', '/repos/' + OWNER + '/' + repo + '/git/blobs/' + f.sha)); return {sha: f.sha, text: unb64(f.content || '')}; }
    catch(e){ if(e.status === 404) return null; throw e; }
  }
  function write(repo, p, text, sha, msg){ var b = {message: msg, content: b64(text)}; if(sha) b.sha = sha; return api('PUT', fpath(repo, p), b); }
  async function remove(repo, p, msg){ var f = await read(repo, p); if(f) await api('DELETE', fpath(repo, p), {message: msg, sha: f.sha}); }
  function progPath(key){ return 'progress/' + key + '.json'; }

  /* ---------- progress as a flat map, one time stamp per answer ---------- */
  function flat(key){
    var out = {}, s = parse(lsGet(key), {}), side = parse(lsGet(key + '-side'), {});
    Object.keys(s).forEach(function(a){ if(s[a] && typeof s[a] === 'object' && !Array.isArray(s[a])) Object.keys(s[a]).forEach(function(b){ out['a|' + a + '|' + b] = s[a][b]; }); else out['r|' + a] = s[a]; });
    var big = 0; Object.keys(side).forEach(function(p){ big += JSON.stringify(side[p]).length; if(big < 400000) out['n|' + p] = side[p]; });
    return out;
  }
  function unflat(key, m){
    var s = {v: {}, s: {}}, side = {}, any = false;
    Object.keys(m).forEach(function(k){
      var i = k.indexOf('|'), kind = k.slice(0, i), rest = k.slice(i + 1), j;
      if(kind === 'n'){ side[rest] = m[k]; any = true; }
      else if(kind === 'r') s[rest] = m[k];
      else { j = rest.indexOf('|'); (s[rest.slice(0, j)] = s[rest.slice(0, j)] || {})[rest.slice(j + 1)] = m[k]; }
    });
    lsSet(key, JSON.stringify(s)); if(any) lsSet(key + '-side', JSON.stringify(side)); else lsDel(key + '-side');
  }
  function snapOf(d){ var o = {}; Object.keys(d).forEach(function(k){ o[k] = hash(JSON.stringify(d[k])); }); return o; }
  /* what changed on this device since last time gets the current time; a removed answer keeps a time with no value */
  function stamp(key){
    var meta = parse(lsGet(key + '-sync'), null), d = flat(key), first = !meta, now = Date.now(), changed = first;
    meta = meta || {t: {}, snap: {}};
    var sn = snapOf(d);
    Object.keys(sn).forEach(function(k){ if(meta.snap[k] !== sn[k]){ meta.t[k] = first ? 1 : now; changed = true; } });
    Object.keys(meta.snap).forEach(function(k){ if(!(k in sn)){ meta.t[k] = now; changed = true; } });
    meta.snap = sn;
    if(changed) lsSet(key + '-sync', JSON.stringify(meta));
    return {data: d, t: meta.t, changed: changed};
  }
  function merge(L, R){
    var out = {data: {}, t: {}}, ks = {}, only = null;
    /* mixed pages (times table): answers belong to one shuffle, so never mix two shuffles */
    if('r|seed' in L.data && 'r|seed' in R.data && L.data['r|seed'] !== R.data['r|seed']) only = (L.t['r|seed'] || 0) > (R.t['r|seed'] || 0) ? L : R;
    if(only) return {data: Object.assign({}, only.data), t: Object.assign({}, only.t)};
    [L.data, L.t, R.data, R.t].forEach(function(o){ Object.keys(o).forEach(function(k){ ks[k] = 1; }); });
    function when(x, k){ return k in x.t ? x.t[k] : (k in x.data ? 0 : -1); }
    Object.keys(ks).forEach(function(k){
      var a = when(L, k), b = when(R, k), w = a > b ? L : R;
      out.t[k] = Math.max(a, b); if(k in w.data) out.data[k] = w.data[k];
    });
    return out;
  }
  function same(a, b){ var x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every(function(k){ return k in b && JSON.stringify(a[k]) === JSON.stringify(b[k]); }); }

  async function syncKey(key, count, apply){
    for(var n = 0; ; n++){
      var L = stamp(key), f = await read(PROG, progPath(key)), R = f && parse(f.text, null) || {data: {}, t: {}};
      var m = merge(L, R), mine = same(m.data, L.data), c = count();
      if(!mine) c = {sc: Math.max(c.sc, R.sc || 0), tot: c.tot || R.tot || 0};
      if(!f || !same(m.data, R.data) || !same(m.t, R.t) || R.sc !== c.sc || R.tot !== c.tot){
        if(!Object.keys(m.data).length && !f) return false;
        try { await write(PROG, progPath(key), JSON.stringify({sc: c.sc, tot: c.tot, done: c.tot > 0 && c.sc >= c.tot, updated: new Date().toISOString(), t: m.t, data: m.data}), f && f.sha, 'progress ' + key); }
        catch(e){ if((e.status === 409 || e.status === 422) && n < 4){ await new Promise(function(r){ setTimeout(r, 300 + Math.random() * 700); }); continue; } throw e; }
      }
      if(apply && !mine){ unflat(key, m.data); lsSet(key + '-sync', JSON.stringify({t: m.t, snap: snapOf(flat(key))})); return true; }
      return false;
    }
  }
  async function status(key){ var f = await read(PROG, progPath(key)); return f ? parse(f.text, null) : null; }

  /* ---------- dialogs ---------- */
  var css = document.createElement('style');
  css.textContent = '.mw-d{margin:auto;border:0;border-radius:18px;padding:22px;width:min(420px,calc(100vw - 28px));color:#2d2a3e;background:#fff;font-family:"Segoe UI",Arial,sans-serif;font-size:16px;line-height:1.5;box-shadow:0 12px 40px rgba(40,20,90,.3);direction:rtl;text-align:right}' +
    '.mw-d::backdrop{background:rgba(40,20,90,.45)}.mw-d h2{font-size:21px;color:#4c1d95;margin:0 0 6px}.mw-d p,.mw-d ol{margin:0 0 8px}.mw-d ol{padding-right:22px}.mw-d a{color:#6d28d9}.mw-d bdi{font-weight:700}' +
    '.mw-d label{display:block;margin:12px 0 5px;font-weight:700}.mw-d input{box-sizing:border-box;width:100%;padding:10px;font-size:20px;text-align:center;direction:ltr;border:2px solid #c4b5fd;border-radius:12px;background:#fff;color:#2d2a3e}' +
    '.mw-e{min-height:24px;color:#b91c1c}.mw-b{display:flex;gap:10px}.mw-b button{flex:1;padding:11px;border-radius:12px;border:2px solid #c4b5fd;background:#fff;color:#4c1d95;font:inherit;font-weight:700;cursor:pointer}.mw-b .go{background:#6d28d9;border-color:#6d28d9;color:#fff}.mw-b .red{background:#b91c1c;border-color:#b91c1c;color:#fff}.mw-b button:disabled{opacity:.55;cursor:default}' +
    '.mw-bar{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;margin:14px auto 0;font-family:"Segoe UI",Arial,sans-serif;font-size:15px}.mw-bar button{padding:9px 16px;border-radius:12px;border:2px solid #ddd6fe;background:#fff;color:#6d28d9;font:inherit;cursor:pointer}.mw-bar .mw-del{border-color:#fecaca;color:#b91c1c}' +
    '.mw-s{padding:6px 12px;border-radius:999px;background:#ede9fe;color:#4c1d95}.mw-s.ok{background:#d1fae5;color:#065f46}.mw-s.bad{background:#fee2e2;color:#991b1b}' +
    '.mw-w{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(240,237,246,.88);color:#4c1d95;font:700 20px "Segoe UI",Arial,sans-serif;direction:rtl}' +
    '.mw-d button:focus-visible,.mw-d input:focus-visible,.mw-bar button:focus-visible{outline:3px solid #7c3aed;outline-offset:2px}';
  document.head.appendChild(css);
  function dialog(o){
    var d = document.createElement('dialog'); d.className = 'mw-d'; d.setAttribute('aria-label', o.title);
    d.innerHTML = '<form autocomplete="off"><h2>' + o.title + '</h2>' + o.html + '<label for="mw-i">' + o.label + '</label><input id="mw-i" type="password" autocomplete="off"' + (o.num ? ' inputmode="numeric" maxlength="8"' : '') + '><p class="mw-e" role="alert"></p><div class="mw-b"><button type="submit" class="' + (o.cls || 'go') + '">' + o.go + '</button><button type="button">ביטול</button></div></form>';
    document.body.appendChild(d);
    var i = d.querySelector('input'), e = d.querySelector('.mw-e'), bs = d.querySelectorAll('.mw-b button'), busy = false;
    d.addEventListener('close', function(){ d.remove(); }); d.addEventListener('cancel', function(ev){ if(busy) ev.preventDefault(); });
    bs[1].addEventListener('click', function(){ d.close(); });
    d.querySelector('form').addEventListener('submit', async function(ev){
      ev.preventDefault(); if(busy) return; busy = true; bs[0].disabled = bs[1].disabled = true; e.style.color = '#4c1d95'; e.textContent = 'רגע אחד…';
      var msg; try { msg = await o.run(i.value.trim()); } catch(x){ msg = why(x); }
      busy = false; bs[0].disabled = bs[1].disabled = false;
      if(msg){ e.style.color = ''; e.textContent = msg; i.value = ''; i.focus(); } else d.close();
    });
    d.showModal(); i.focus();
  }
  function why(x){
    if(x && x.status === 401) return 'המפתח לא תקף או שפג תוקפו. צריך לחבר את המכשיר מחדש.';
    if(x && (x.status === 403 || x.status === 404)) return 'למפתח אין הרשאה לפעולה הזאת בגיטהאב.';
    if(x && x.status) return 'גיטהאב החזיר שגיאה ' + x.status + '. אפשר לנסות שוב.';
    return 'אין חיבור לגיטהאב כרגע. כדאי לבדוק את האינטרנט ולנסות שוב.';
  }
  function connect(done){
    dialog({title: 'חיבור המכשיר לגיטהאב', label: 'מפתח', go: 'חיבור',
      html: '<p>פעולה של הורה, פעם אחת בכל מכשיר. אחריה ההתקדמות נשמרת בגיטהאב ועוברת בין המחשבים והטלפון.</p><ol><li><a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new">יצירת מפתח בגיטהאב</a> (אפשר להשתמש באותו מפתח בכל המכשירים)</li><li><bdi>Only select repositories</bdi>: לבחור <bdi>' + SITE + '</bdi> וגם <bdi>' + PROG + '</bdi></li><li><bdi>Permissions</bdi>: להוסיף <bdi>Contents</bdi> עם <bdi>Read and write</bdi></li></ol>',
      run: async function(t){
        if(!t) return 'צריך להדביק כאן את המפתח.';
        var repos = [PROG, SITE];
        for(var n = 0; n < 2; n++){
          try { await api('POST', '/repos/' + OWNER + '/' + repos[n] + '/git/blobs', {content: 'connection check', encoding: 'utf-8'}, t); }
          catch(x){ if(x.status === 401) return 'גיטהאב לא מכיר את המפתח הזה. כדאי להעתיק אותו שוב.'; if(x.status === 403 || x.status === 404) return 'למפתח אין הרשאת כתיבה ל־' + repos[n] + '.'; throw x; }
        }
        if(!lsSet(TKEY, t)) return 'הדפדפן לא מאפשר לשמור במכשיר הזה.';
        if(done) done();
      }});
  }
  function disconnect(){ lsDel(TKEY); }
  window.MW = {connected: function(){ return !!token(); }, connect: connect, disconnect: disconnect, status: status, why: why,
    pages: async function(){ if(token()){ var f = await read(SITE, 'pages.json'); return f ? parse(f.text.replace(/^\uFEFF/, ''), null) : null; } var r = await fetch('pages.json?' + Date.now(), {cache: 'no-store'}); return r.ok ? r.json() : null; }};

  /* ---------- inside a worksheet ---------- */
  if(window.top !== window) return;
  var sc = document.getElementById('sc'), tot = document.getElementById('tot'), KEY = null;
  Array.prototype.some.call(document.scripts, function(s){ var m = /var KEY = '([^']+)'/.exec(s.src ? '' : s.textContent); if(m) KEY = m[1]; return m; });
  if(!KEY || !sc || !tot) return;
  if(!token() && location.hash !== '#connect') return; /* the parent found connecting devices too complicated: show nothing about it */
  function count(){ return {sc: +sc.textContent || 0, tot: +tot.textContent || 0}; }

  var bar = document.createElement('div'); bar.className = 'mw-bar'; bar.dir = 'rtl';
  bar.innerHTML = '<span class="mw-s" role="status"></span><button type="button" class="mw-con">🔗 חיבור לגיטהאב</button><button type="button" class="mw-del">🗑️ מחיקת הדף לצמיתות</button>';
  var foot = document.querySelector('.foot'); (foot ? foot.parentNode : document.body).insertBefore(bar, foot ? foot.nextSibling : null);
  var chip = bar.querySelector('.mw-s'), bc = bar.querySelector('.mw-con'), gone = false;
  function say(t, c){ chip.textContent = t; chip.className = 'mw-s ' + (c || ''); bc.hidden = !!token() && c !== 'bad'; }

  var chain = Promise.resolve(), timer = null, dirty = false, last = 0;
  function run(apply){
    chain = chain.then(async function(){
      if(gone) return; if(!token()){ say('📴 נשמר רק במכשיר הזה'); return; }
      say('⏳ שומרת בגיטהאב…'); dirty = false;
      try {
        var reload = await syncKey(KEY, count, apply); last = Date.now(); if(gone) return;
        say('☁️ נשמר בגיטהאב', 'ok');
        if(reload) location.reload();
        return reload;
      } catch(e){ dirty = true; say('⚠️ לא נשמר בגיטהאב. ' + why(e), 'bad'); clearTimeout(timer); timer = setTimeout(function(){ run(false); }, 30000); }
    });
    return chain;
  }
  /* bring what was done elsewhere before she starts; never hold the page more than 6 seconds */
  async function pull(){
    if(!token()){ say('📴 נשמר רק במכשיר הזה'); return; }
    var w = document.createElement('div'); w.className = 'mw-w'; w.textContent = '☁️ מביאה את ההתקדמות שלך…'; document.body.appendChild(w);
    var late = false, T = setTimeout(function(){ late = true; w.remove(); }, 6000);
    chain = chain.then(async function(){
      try {
        var reload = await syncKey(KEY, count, true); last = Date.now(); say('☁️ נשמר בגיטהאב', 'ok');
        if(reload){ location.reload(); return; }
      } catch(e){ dirty = true; say('⚠️ לא נשמר בגיטהאב. ' + why(e), 'bad'); timer = setTimeout(function(){ run(false); }, 30000); }
      clearTimeout(T); w.remove();
    });
    return chain;
  }
  var raw = null;
  function look(){
    if(gone) return; var now = (lsGet(KEY) || '') + (lsGet(KEY + '-side') || '');
    if(now === raw) return; var first = raw === null; raw = now; if(first) return;
    dirty = true; clearTimeout(timer); timer = setTimeout(function(){ run(false); }, 3000);
  }
  look(); setInterval(look, 1000);
  document.addEventListener('visibilitychange', function(){
    if(gone) return;
    if(document.visibilityState === 'hidden'){ look(); if(dirty && token()){ clearTimeout(timer); run(false); } }
    else if(token() && Date.now() - last > 20000) pull();
  });
  bc.addEventListener('click', function(){ connect(function(){ pull(); }); });

  bar.querySelector('.mw-del').addEventListener('click', function(){
    if(!token()){ connect(function(){ say('☁️ המכשיר מחובר', 'ok'); pull(); }); return; }
    dialog({title: 'למחוק את הדף לצמיתות?', num: true, label: 'סיסמה', go: 'מחיקה לצמיתות', cls: 'red',
      html: '<p>הדף "' + document.title.replace(/[<&]/g, '') + '" יימחק מהאתר ומהרשימה <b>בכל המכשירים</b>, יחד עם התשובות והכוכבים. אי אפשר לבטל מכאן.</p>',
      run: async function(p){
        if(p !== CODE) return 'הסיסמה לא נכונה. אפשר לנסות שוב.';
        gone = true; clearTimeout(timer); await chain;
        try {
          for(var n = 0; ; n++){
            try {
              var f = await read(SITE, 'pages.json'), list = f ? JSON.parse(f.text.replace(/^\uFEFF/, '')) : []; if(!Array.isArray(list)) list = [list];
              var left = list.filter(function(x){ return x.file !== FILE; });
              if(left.length !== list.length) await write(SITE, 'pages.json', JSON.stringify(left, null, 2), f.sha, 'Remove ' + FILE + ' from the list');
              break;
            } catch(x){ if(x.status === 409 && n < 3) continue; throw x; }
          }
          await remove(SITE, FILE, 'Delete ' + FILE);
          await remove(PROG, progPath(KEY), 'delete progress ' + KEY);
        } catch(x){ gone = false; return 'המחיקה לא הושלמה. ' + why(x); }
        ['', '-side', '-sync', '-tab', '-snd', '-voice', '-sideshow'].forEach(function(s){ lsDel(KEY + s); });
        location.replace('./' + (local ? 'index.html' : ''));
      }});
  });
  pull();
})();
