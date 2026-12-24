/* ===== الأربعة القريبين بيبدأوا مع الصفحة، مش بعد المشهد =====
   محمد شاف راجل أبيض واقف في المكتب ٧٥ ثانية على ٧٢٠×١٦٠٠. السبب مش الشبكة لوحدها: أول طلب لجسم
   كان بيتبعت بعد ما الـapp كله يتحمّل ويتنفّذ، وبعد كده الموديول بيستورد GLTFLoader وmeshopt وSkeletonUtils
   قبل ما يطلب أي جسم. الملف ده بيشتغل وقت قراءة الصفحة — قبل سكريبت التطبيق نفسه — ويبدأ الأربع أجسام
   اللي أول صفوف الجدول محتاجينها، ويسجّل وعودها على `window.__castPre` عشان الموديول ياخدها جاهزة.
   كل حاجة هنا بتعدي على Cache API بنفس اسم الكاش اللي الموديول بيستخدمه، فالفتحة التانية محلية.
   وأي فشل هنا مش بيوقف حاجة: الموديول بيطلب لوحده لو مالقيش الوعد. */
(function () {
  try {
    if (window.__castPre) return;
    /* نفس ترتيب CAST في app-8bf8660e.js: أول أربع أجسام فريدة = اللي بيبدأ بيهم */
    var NAMES = ['male-adult-08', 'female-adult-01', 'male-adult-20', 'male-adult-03'];
    var V = '2';
    var CACHE = 'mj-cast-' + V;
    var out = {};
    window.__castPre = out;

    function viaCache(url) {
      if (!('caches' in window) || !caches.open) return fetch(url);
      return caches.open(CACHE).then(function (c) {
        return c.match(url).then(function (hit) {
          if (hit) return hit;
          return fetch(url).then(function (r) {
            if (r && r.ok) { try { c.put(url, r.clone()); } catch (e) {} }
            return r;
          });
        });
      }).catch(function () { return fetch(url); });
    }

    NAMES.forEach(function (f) {
      var url = 'assets/bodies/' + f + '.glb?v=' + V;
      out[f] = viaCache(url)
        .then(function (r) { return (r && r.ok) ? r.arrayBuffer() : null; })
        .catch(function () { return null; });
    });
  } catch (e) {}
})();
