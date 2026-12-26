/* ===== THE LOGO IS NOT A PLACE TO WAIT IN SILENCE =====
   On a 14 KB/s line the app's scripts take minutes, and the only thing on the screen was a logo: no number, no
   bar, no reason, no way to retry. This counts the scripts the page is actually waiting for and says so. Inline
   on purpose — it has to work when the app itself never arrives. */
(function(){
  var scripts = [].slice.call(document.querySelectorAll('script[src]'));
  var total = scripts.length, done = 0, failed = '';
  var bar = null, note = null, box = null;
  function ui(){
    if (box) return box;
    var lock = document.getElementById('lock'); if (!lock) return null;
    box = document.createElement('div');
    box.id = 'lk-boot';
    box.style.cssText = 'position:fixed;left:0;right:0;bottom:26px;text-align:center;z-index:99999;direction:rtl;color:#e8eef7';
    box.innerHTML =
      '<div style="width:190px;height:4px;border-radius:99px;background:rgba(255,255,255,.14);margin:0 auto;overflow:hidden">' +
      '<i id="lk-boot-bar" style="display:block;height:100%;width:0%;background:#e6b64c;transition:width .25s"></i></div>' +
      '<div id="lk-boot-note" style="font-size:11px;opacity:.62;margin-top:9px;min-height:15px;line-height:1.7"></div>' +
      '<div id="lk-boot-err" style="display:none;margin-top:10px;font-size:12px;color:#ffb7ab;line-height:1.9"></div>';
    (lock.querySelector('.lock-in') || lock).appendChild(box);
    bar = document.getElementById('lk-boot-bar');
    note = document.getElementById('lk-boot-note');
    return box;
  }
  function paint(){
    ui(); if (!bar) return;
    /* ===== مفيش سطر عدّاد على شاشة الدخول =====
       كان مكتوب «بيحمّل… ٠ من ١٧» بأرقام لاتينية جوه سطر عربي، فاتقرا مقلوب ومقطوع. السطر اتشال خلاص:
       البار لوحده بيورّي التحميل، والرسالة بتظهر بس لو ملف ما وصلش. */
    if (!failed && total && done >= total){
      try { if (bar.parentNode) bar.parentNode.style.display = 'none'; } catch(e){}
      return;
    }
    if (failed){ try { if (bar.parentNode) bar.parentNode.style.display = 'none'; } catch(e){} return; }
    bar.style.width = Math.round(done / Math.max(1, total) * 100) + '%';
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
  if (appS){
    appS.addEventListener('load', function(){
      setTimeout(function(){
        /* ===== الفالباك مابيحمّلش حاجة موجودة · THE FALLBACK NEVER LOADS WHAT IS ALREADY THERE =====
           The shell is now a pair of deferred tags in this page (measured: both were in hand at 1.3s and are not
           requested until 8.70s / 10.82s the old way, and the shell did not mount until ~15s). This block stays as
           the fallback for the case where those tags do not arrive: it waits 2.5s instead of 300ms, and if the
           shell is there it only dispatches the event the app listens for, so nothing is loaded twice. */
        if (typeof window.V5UI !== 'undefined') { try { document.dispatchEvent(new CustomEvent('majaal:late')); } catch(e){} return; }
        /* ONE AFTER THE OTHER, NOT TOGETHER. A script added this way is async whatever `defer` says, so the two
           were racing: when the screens won, `root.V5` did not exist yet, the module threw on its first line and
           the whole numbers bar and every v5 screen were simply missing. Chained: the screens load only after the
           data layer has run. */
        var coreS = document.createElement('script');
        coreS.src = 'v5-core.js?v=mj-20261225-1944-v2.0.91';
        coreS.onload = function(){
          var uiS = document.createElement('script');
          uiS.src = 'v5-ui.js?v=mj-20261225-1944-v2.0.91';
          uiS.onload = function(){ try { document.dispatchEvent(new CustomEvent('majaal:late')); } catch(e){} };
          document.body.appendChild(uiS);
        };
        document.body.appendChild(coreS);
      }, 2500);
    });
  }
  /* ===== «إصدار —» لازم يبقى رقم حقيقي =====
     اللابل كان بيتكتب من الـapp بعد ما يحمّل، فلو التحميل بطيء الشاشة تقعد تقول «إصدار —». هنا بنقرا
     version.json (ملف صغير على نفس الأصل) ونكتب الرقم بدري، والـapp بيكتبه تاني بعد كده لو حب. */
  try {
    var vb = document.getElementById('lk-build');
    if (vb && (!vb.textContent || vb.textContent === '—')){
      fetch('version.json', { cache: 'no-store' }).then(function(r){ return r.json(); }).then(function(v){
        var val = v && (v.public || v.version || v.build) ? String(v.public || v.version || v.build) : '';
        if (val && vb && (!vb.textContent || vb.textContent === '—')) vb.textContent = val;
      }).catch(function(){});
    }
  } catch(e){}
  /* العين بعد أول حرف، وتختفي لو الخانة فضيت */
  try {
    var _pw = document.getElementById('lk-pass');
    if (_pw){
      var _wrap = _pw.parentNode;
      var _sync = function(){ if (_wrap) _wrap.classList.toggle('has-pass', !!(_pw.value || '').length); };
      _pw.addEventListener('input', _sync);
      _pw.addEventListener('change', _sync);
      _sync();
    }
  } catch(e){}
  /* ===== التقرير بيقول المرحلة، مش رقم مخترع =====
     The bar used to be scripts-loaded only, which reaches 100% at ~1.3s while the app is still executing for
     another six seconds — a full bar over a frozen screen. Every value below is set by something that actually
     happened: the script tags fired load, the renderer object exists, a frame was drawn, the scene reported
     ready. Nothing here is a timer. */
  window.__bootProgress = function(){
    var stage = 'scripts', pct = 0;
    try {
      if (total && done < total) { stage = 'scripts'; pct = 0.05 + 0.35 * (done / Math.max(1, total)); }
      else { stage = 'app'; pct = 0.40; }
      if (window.__renderer) { stage = 'scene'; pct = 0.65; }
      if ((window.__sceneTicks || 0) > 0) { stage = 'frame'; pct = 0.85; }
      if (window.__sceneReady) { stage = 'ready'; pct = 1; }
    } catch(e){}
    return { done: done, total: total, failed: failed, stage: stage, pct: pct };
  };
  window.__bootWord = function(){
    try {
      var b = window.__bootProgress();
      if (b.failed) return 'ملف ما وصلش';
      if (b.stage === 'ready') return 'خلص — ثانية واحدة';
      if (b.stage === 'frame') return 'بنركّب الناس…';
      if (b.stage === 'scene') return 'بنبني المكتب…';
      return 'بنجهّز المكتب…';
    } catch(e){ return 'بنجهّز المكتب…'; }
  };
})();
