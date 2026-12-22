/* ===== THE LOGO IS NOT A PLACE TO WAIT IN SILENCE =====
   On a 14 KB/s line the app's scripts take minutes, and the only thing on the screen was a logo: no number, no
   bar, no reason, no way to retry. This counts the scripts the page is actually waiting for and says so. Inline
   on purpose — it has to work when the app itself never arrives. */
(function(){
  var scripts = [].slice.call(document.querySelectorAll('script[src]'));
  var total = scripts.length, done = 0, failed = '';
  var txt = null, bar = null, note = null, box = null;
  function ui(){
    if (box) return box;
    var lock = document.getElementById('lock'); if (!lock) return null;
    box = document.createElement('div');
    box.id = 'lk-boot';
    box.style.cssText = 'position:fixed;left:0;right:0;bottom:26px;text-align:center;z-index:99999;direction:rtl;color:#e8eef7';
    box.innerHTML =
      '<div id="lk-boot-tx" style="font-size:12.5px;opacity:.9;margin-bottom:9px">بيحمّل… ٠ من ' + total + '</div>' +
      '<div style="width:190px;height:4px;border-radius:99px;background:rgba(255,255,255,.14);margin:0 auto;overflow:hidden">' +
      '<i id="lk-boot-bar" style="display:block;height:100%;width:0%;background:#e6b64c;transition:width .25s"></i></div>' +
      '<div id="lk-boot-note" style="font-size:11px;opacity:.62;margin-top:9px;min-height:15px;line-height:1.7"></div>' +
      '<div id="lk-boot-err" style="display:none;margin-top:10px;font-size:12px;color:#ffb7ab;line-height:1.9"></div>';
    (lock.querySelector('.lock-in') || lock).appendChild(box);
    txt = document.getElementById('lk-boot-tx');
    bar = document.getElementById('lk-boot-bar');
    note = document.getElementById('lk-boot-note');
    return box;
  }
  function paint(){
    ui(); if (!txt) return;
    /* ===== «بيحمّل… ١٤ من ١٤» بيفضل على الشاشة بعد ما التحميل يخلص =====
       العدّاد كان بيكتب آخر رقم وميقفلش. دلوقتي لما كل الملفات توصل، السطر والبار بيتشالوا — الشاشة بتسيب
       اللوجين لوحده بدل ما تقول له «بيحمّل» وهو خلص من زمان. */
    if (!failed && total && done >= total){
      txt.textContent = '';
      txt.style.display = 'none';
      if (bar){ bar.style.width = '100%'; try { if (bar.parentNode) bar.parentNode.style.display = 'none'; } catch(e){} }
      return;
    }
    txt.textContent = failed ? ('وقف تحميل ' + failed) : ('بيحمّل… ' + done + ' من ' + total);
    if (bar) bar.style.width = Math.round(done / Math.max(1, total) * 100) + '%';
  }
  function fail(name){
    if (failed) return;
    failed = name; paint();
    var e = document.getElementById('lk-boot-err');
    if (!e) return;
    e.style.display = 'block';
    e.textContent = 'الملف «' + name + '» ما وصلش — الشبكة قطعت التحميل.';
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = 'جرّب تاني';
    b.style.cssText = 'display:block;margin:9px auto 0;padding:9px 18px;border-radius:10px;border:0;background:#e6b64c;color:#1a1204;font-weight:700;font-size:13px';
    b.onclick = function(){ location.reload(); };
    e.appendChild(b);
  }
  /* ===== «الخط بطيء» بتظهر بس لو التحميل اتأخر فعلًا =====
     الاتنين كانوا بيقفلوا على `!failed` بس، فلو التحميل خلص في ثانية، السطر بيظهر بعد ١٥ ثانية ويفضل. دلوقتي
     الشرط بيشمل `done < total`، فمفيش رسالة بطء على شاشة خلص تحميلها. */
  setTimeout(function(){ ui(); if (note && !failed && done < total) note.textContent = 'النت بطيء — استنى شوية، بيفتح'; }, 15000);
  setTimeout(function(){ ui(); if (note && !failed && done < total) note.textContent = 'لسه بيحمّل — اضغط لإعادة المحاولة'; }, 40000);
  scripts.forEach(function(s){
    var name = String(s.getAttribute('src') || '').split('?')[0];
    var fin = function(ok){
      if (s.__bd) return; s.__bd = 1; done++;
      if (!ok) fail(name);
      paint();
    };
    s.addEventListener('load', function(){ fin(true); });
    s.addEventListener('error', function(){ fin(false); });
  });
  paint();
  /* THE TWO NOBODY NEEDS BEFORE THE OFFICE OPENS (110 KB): the v5 screens mount after the data is in, so they are
     fetched once the app itself has landed instead of holding the first paint hostage. */
  var appS = scripts.filter(function(s){ return /app-906789ee\.js/.test(String(s.getAttribute('src') || '')); })[0];
  /* ===== الملف ده بقى خارجي، فبقى بيتنفّذ بعد ما التطبيق نفسه حمّل =====
     كان inline فكان بيسمع `load` بتاع app-906789ee.js قبل ما يطلع. دلوقتي هو آخر سكربت مؤجّل،
     فالحدث ده عدّى خلاص قبل ما يشتغل — والقاضي على `load` مابيشتغلش أبداً، فالواجهة عمرها ما بتتركّب
     والشاشة تعلّق. الحل: دالة واحدة محروسة، بتتنادى من الحدث لو لسه مجاش ومن مؤقّت لو عدّى. */
  /* ===== مفيش مرة واحدة: الملف بيرجع 503 أحياناً =====
     v5-core.js رجّع 503 مرة واحدة على شبكة موبايل، ومحصلش retry، فالصفحة قعدت على شاشة التحميل
     للأبد. دلوقتي كل ملف من الاتنين بياخد ٣ محاولات بفاصل بيكبر، وبعد ١٠ ثواني البوّابة
     بتفتح شاشة الدخول مهما حصل — الصفحة مابتفضلش واقفة في أي حالة. */
  var _v5injected = false;
  function _v5load(src, tries, ok, bad){
    var n = 0;
    function go(){
      n++;
      var el = document.createElement('script');
      el.src = src + (n > 1 ? '&r=' + n : '');
      el.onload = function(){ ok(n); };
      el.onerror = function(){
        if (n < tries) setTimeout(go, 300 * n * n);
        else bad(n);
      };
      document.body.appendChild(el);
    }
    go();
  }
  var _injectV5 = function(){
    if (_v5injected) return; _v5injected = true;
    var uiSrc = 'v5-ui.js?v=mj-20261222-1545-v1.7.11';
    var goUi = function(){
      _v5load(uiSrc, 3, function(){
        try { document.dispatchEvent(new CustomEvent('majaal:late')); } catch(e){}
      }, function(tries){
        try { if (window.__mjDbg && window.__mjDbg.log) window.__mjDbg.log('v5-ui-fail', { tries: tries }); } catch(e){}
      });
    };
    setTimeout(function(){
      /* core may already be here: it is now a deferred shell script */
      if (window.V5) { goUi(); return; }
      _v5load('v5-core.js?v=mj-20261222-1545-v1.7.11', 3, goUi, function(tries){
        try { if (window.__mjDbg && window.__mjDbg.log) window.__mjDbg.log('v5-core-fail', { tries: tries }); } catch(e){}
        /* the login screen is the fallback, never a frozen loader */
        try { if (typeof lkShow === 'function') lkShow(); } catch(e){}
      });
    }, 200);
  };
  if (appS && !appS.__bd) appS.addEventListener('load', _injectV5);
  setTimeout(_injectV5, 700);
  /* the hard ceiling: whatever happens, the login screen is usable */
  setTimeout(function(){
    if (window.V5UI) return;
    try { if (typeof lkShow === 'function') lkShow(); } catch(e){}
    try { if (window.__mjDbg && window.__mjDbg.log) window.__mjDbg.log('v5-late-10s', { V5: typeof window.V5, V5UI: typeof window.V5UI }); } catch(e){}
  }, 10000);
  window.__bootProgress = function(){ return { done: done, total: total, failed: failed }; };
})();

/* ===== ستايلات المكتب مش محتاجة تقف قدام شاشة الدخول =====
   الملفات دي بتخص المكتب والدوكس والشات، مش شاشة الدخول. بتتحمّل في نفس اللحظة (media=print)،
   وأول ما الصفحة تخلص رسم بنفتحها — فالرسم مابيستناهاش. مش تأجيل تحميل: التحميل بيبدأ فوراً. */
(function(){
  function openLateCss(){
    try {
      var ls = document.querySelectorAll('link[data-late-css]');
      for (var i = 0; i < ls.length; i++){ ls[i].media = 'all'; }
    } catch(e){}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openLateCss);
  else openLateCss();
})();
