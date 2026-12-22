/* ===== الافتتاح على المكتب =====
   محمد: «التطبيق بيفتح على صفحة الرسايل لحظة قبل المكتب». السبب إن الراوت المحفوظ بيترسم
   قبل ما الكانفس يرسم أول فريم. الحل: غطاء بهوية مجال يستر أي حاجة قبل أول فريم للمكتب،
   ويشيل نفسه أول ما `__sceneReady` يبقى true — أو بعد ٢.٥ ثانية كحد أقصى، عشان مايبقاش حاجب. */
(function () {
  if (window.__mjBootCover) return;
  var css = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;'
    + 'flex-direction:column;gap:14px;background:#0E1B2A;color:#E8EEF6;font-family:inherit;transition:opacity .25s';
  var el = document.createElement('div');
  el.id = 'mj-boot-cover';
  el.setAttribute('style', css);
  el.innerHTML = '<img src="logo-mark.png" alt="" style="width:64px;height:64px;border-radius:16px">'
    + '<div style="font-size:15px;letter-spacing:.2px">بنجهّز المكتب…</div>';
  function attach() {
    if (!document.body) return setTimeout(attach, 10);
    document.body.appendChild(el);
    window.__mjBootCover = el;
    var gone = false;
    function hide(why) {
      if (gone) return; gone = true;
      try { el.style.opacity = '0'; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260); } catch (e) {}
      try { window.__mjBootHidden = why || 'ready'; } catch (e) {}
    }
    var t0 = Date.now();
    (function wait() {
      var ready = false;
      try { ready = !!window.__sceneReady; } catch (e) {}
      /* شاشة الدخول مش فيها مشهد — الغطاء لازم يختفي فورًا عشان مايحجبش الزرار */
      var login = false;
      try { login = !!document.querySelector('input[type=password]'); } catch (e) {}
      if (login) return hide('login');
      if (ready || Date.now() - t0 > 2500) return hide(ready ? 'scene' : 'timeout');
      setTimeout(wait, 60);
    })();
    setTimeout(function () { hide('cap'); }, 4000);
  }
  attach();
})();
