/* ===== أفعال التسليم: سلّم / نشر =====
   الزرار موجود في الكارت من `mjDlButtons`، والنداء هنا. الحالة بتتحدث في المكان من غير reload. */
(function () {
  function sb() { return window.SB || null; }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-mjdl]');
    if (!b) return;
    e.preventDefault();
    var id = b.getAttribute('data-dl'), act = b.getAttribute('data-mjdl');
    var c = sb(); if (!c || !c.rpc) return;
    b.disabled = true; var old = b.textContent; b.textContent = '…';
    var fn = act === 'deliver' ? 'delivery_deliver' : 'delivery_publish';
    c.rpc(fn, { p_delivery_id: id }).then(function (r) {
      if (r && r.error) {
        b.disabled = false; b.textContent = old;
        try { window.toast ? window.toast('مش اتنفذ: ' + r.error.message) : alert('مش اتنفذ'); } catch (x) {}
        return;
      }
      b.textContent = act === 'deliver' ? 'اتسلّم ✓' : 'اتنشر ✓';
      b.style.opacity = '.7';
      try { if (window.refreshDeliveryRoom) window.refreshDeliveryRoom(); } catch (x) {}
      try { if (window.__V5 && window.__V5.refresh) window.__V5.refresh(); } catch (x) {}
    }, function (err) {
      b.disabled = false; b.textContent = old;
      try { window.toast ? window.toast('النت قطع — حاول تاني') : alert('النت قطع'); } catch (x) {}
    });
  });
})();
