/* Loaded by every worksheet on the site: the delete button next to "start over" (code 2222).
   No keys, no accounts, no setup: the parent asked for exactly that. A static page cannot remove its own file, so this
   deletes the page in this browser: its answers, its place in the list, and opening it again. To remove a page from the
   site for everyone, the parent asks in chat. */
(function(){
  'use strict';
  var CODE = '2222', GONE = 'math-worksheets-deleted';
  var FILE = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
  function gone(){ try { var a = JSON.parse(localStorage.getItem(GONE)); return Array.isArray(a) ? a : []; } catch(e){ return []; } }
  window.MW = {deleted: gone};
  var reset = document.getElementById('reset'); if(window.top !== window || !reset) return;
  if(gone().indexOf(FILE) >= 0){ location.replace('./'); return; }
  var KEY = null;
  Array.prototype.some.call(document.scripts, function(s){ var m = /var KEY = '([^']+)'/.exec(s.src ? '' : s.textContent); if(m) KEY = m[1]; return m; });

  var css = document.createElement('style');
  css.textContent = '.mw-del{margin-inline-start:10px}.mw-d{margin:auto;border:0;border-radius:18px;padding:22px;width:min(380px,calc(100vw - 28px));color:#2d2a3e;background:#fff;font-family:"Segoe UI",Arial,sans-serif;font-size:16px;line-height:1.5;box-shadow:0 12px 40px rgba(40,20,90,.3);direction:rtl;text-align:right}' +
    '.mw-d::backdrop{background:rgba(40,20,90,.45)}.mw-d h2{font-size:21px;color:#4c1d95;margin:0 0 6px}.mw-d p{margin:0 0 8px}.mw-d label{display:block;margin:12px 0 5px;font-weight:700}' +
    '.mw-d input{box-sizing:border-box;width:100%;padding:10px;font-size:22px;letter-spacing:6px;text-align:center;direction:ltr;border:2px solid #c4b5fd;border-radius:12px;background:#fff;color:#2d2a3e}.mw-d .mw-e{min-height:24px;color:#b91c1c}' +
    '.mw-b{display:flex;gap:10px}.mw-b button{flex:1;padding:11px;border-radius:12px;border:2px solid #c4b5fd;background:#fff;color:#4c1d95;font:inherit;font-weight:700;cursor:pointer}.mw-b .red{background:#b91c1c;border-color:#b91c1c;color:#fff}.mw-d button:focus-visible,.mw-d input:focus-visible{outline:3px solid #7c3aed;outline-offset:2px}';
  document.head.appendChild(css);

  var b = document.createElement('button'); b.type = 'button'; b.className = 'btn mw-del'; b.textContent = '🗑️ מחיקת הדף';
  reset.insertAdjacentElement('afterend', b);
  b.addEventListener('click', function(){
    var d = document.createElement('dialog'); d.className = 'mw-d'; d.setAttribute('aria-labelledby', 'mw-t');
    d.innerHTML = '<form autocomplete="off"><h2 id="mw-t">למחוק את הדף?</h2><p>הדף, התשובות והכוכבים יימחקו מהמכשיר הזה, ואי אפשר יהיה להחזיר אותם.</p><label for="mw-i">סיסמה</label><input id="mw-i" type="password" inputmode="numeric" maxlength="8" autocomplete="off"><p class="mw-e" role="alert"></p><div class="mw-b"><button type="submit" class="red">מחיקה</button><button type="button">ביטול</button></div></form>';
    document.body.appendChild(d);
    var i = d.querySelector('input'), e = d.querySelector('.mw-e');
    d.addEventListener('close', function(){ d.remove(); });
    d.querySelector('button[type=button]').addEventListener('click', function(){ d.close(); });
    d.querySelector('form').addEventListener('submit', function(ev){
      ev.preventDefault();
      if(i.value.trim() !== CODE){ e.textContent = 'הסיסמה לא נכונה. אפשר לנסות שוב.'; i.value = ''; i.focus(); return; }
      try {
        var a = gone(); if(a.indexOf(FILE) < 0) a.push(FILE); localStorage.setItem(GONE, JSON.stringify(a));
        if(KEY) Object.keys(localStorage).forEach(function(k){ if(k === KEY || k.indexOf(KEY + '-') === 0) localStorage.removeItem(k); });
      } catch(x){ e.textContent = 'הדפדפן לא מאפשר לשמור את המחיקה.'; return; }
      location.replace('./');
    });
    d.showModal(); i.focus();
  });
})();
