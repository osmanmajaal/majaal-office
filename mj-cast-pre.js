/* ===== الأربعة القريبين بيبدأوا مع الصفحة، والملفات بتتخزن على الجهاز =====
   محمد شاف راجل أبيض واقف في المكتب ٧٥ ثانية على ٧٢٠×١٦٠٠، وقال إن ٣.٢٩ ميجا من الأجسام بتتنزّل من
   الأول في كل فتح بارد. الملف ده بيعمل حاجتين، والاتنين قبل سكريبت التطبيق نفسه:

   ١) بيبدأ تحميل الأربع أجسام اللي أول صفوف الجدول محتاجينها، وقت قراءة الصفحة — بدل ما أول طلب
      يتبعت بعد ما الـapp كله يتحمّل ويتنفّذ والموديول يستورد الـloaders.
   ٢) بيخزّن بايتات الموديلات في IndexedDB، نسخة واحدة مربوطة بـ`ASSET_V` في `app-8bf8660e.js`.
      الفتحة التانية بتقرا من الجهاز، والشبكة مش بتشوف الملفات تاني.

   المفاتيح هنا هي نفس الـURL بالظبط اللي الموديول بيطلبه (`assets/bodies/<file>.glb?v=2`)، فاللي
   بيتحفظ هنا بيتقرا هناك. أي فشل في IndexedDB (نافذة خاصة، تخزين مقفول) بيرجع للشبكة زي الأول،
   والموديول عنده Cache API كطبقة تانية. */
(function () {
  try {
    if (window.__castStore) return;
    var DB = 'mj-cast-2';          /* نفس رقم ASSET_V في app-8bf8660e.js */
    var STORE = 'files';
    var dbp = null;

    function openDB() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        if (!window.indexedDB) return rej(new Error('no indexedDB'));
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function () {
          try { var db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE); } catch (e) {}
        };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error || new Error('idb open')); };
        r.onblocked = function () { rej(new Error('idb blocked')); };
      });
      return dbp;
    }

    function idbGet(key) {
      return openDB().then(function (db) {
        return new Promise(function (res) {
          try {
            var tx = db.transaction(STORE, 'readonly');
            var q = tx.objectStore(STORE).get(key);
            q.onsuccess = function () { res(q.result || null); };
            q.onerror = function () { res(null); };
          } catch (e) { res(null); }
        });
      }).catch(function () { return null; });
    }

    function idbPut(key, buf) {
      return openDB().then(function (db) {
        return new Promise(function (res) {
          try {
            var tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put(buf, key);
            tx.oncomplete = function () { res(true); };
            tx.onerror = function () { res(false); };
            tx.onabort = function () { res(false); };
          } catch (e) { res(false); }
        });
      }).catch(function () { return false; });
    }

    /* البايتات من الجهاز الأول، وبعدين الشبكة — واللي يجي من الشبكة بيتحفظ */
    function bytes(key, url) {
      return idbGet(key).then(function (hit) {
        if (hit && hit.byteLength) { try { window.__castHits = (window.__castHits || 0) + 1; } catch (e) {} return hit; }
        return fetch(url).then(function (r) {
          if (!r || !r.ok) throw new Error('http ' + (r && r.status));
          return r.arrayBuffer().then(function (buf) {
            try { idbPut(key, buf); } catch (e) {}
            return buf;
          });
        });
      }).catch(function () { return null; });
    }

    window.__castStore = { get: idbGet, put: idbPut, bytes: bytes, db: DB };

    /* نفس ترتيب CAST في app-8bf8660e.js: أول أربع أجسام فريدة = اللي بيبدأ بيهم */
    var NAMES = ['male-adult-08', 'female-adult-01', 'male-adult-20', 'male-adult-03'];
    var out = {};
    window.__castPre = out;
    /* ===== الأربعة مش بيبدأوا مع الصفحة خلاص · THE FOUR NO LONGER START WITH THE PAGE =====
       قِيس على فتح بارد (IndexedDB وCache Storage ممسوحين، ٢٥ ديسمبر ٢:٢٧): التطبيق بيفتح على الواجهة
       العادية، وبرضه الأربع أجسام — ٤١٨ كيلو — بتتطلب في كل فتحة عند ٨.٢ ثانية، سواء حد فتح المكتب
       التلاتي أو لأ. دلوقتي بيبدأوا لما المكتب يتفتح، أو بعد ٢٠ ثانية سكون بعد `load` — الأسبق.
       `__castPre[f]` فضل Promise زي ما هو، فالموديول بيقراه بنفس الشكل ويرجع لطلبه هو لو ده ما اشتغلش. */
    var started = false;
    function start() {
      if (started) return;
      started = true;
      NAMES.forEach(function (f) {
        var url = 'assets/bodies/' + f + '.glb?v=2';
        out[f] = bytes(url, url);
      });
    }
    /* فتح المكتب هو الإشارة الحقيقية: الموديول بيحط `v5-scene` على body لما الأوضة تتعرض */
    try {
      if (document.body) {
        if (document.body.classList && document.body.classList.contains('v5-scene')) start();
        else {
          var mo = new MutationObserver(function () {
            if (document.body && document.body.classList && document.body.classList.contains('v5-scene')) {
              try { mo.disconnect(); } catch (e) {}
              start();
            }
          });
          mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        }
      }
    } catch (e) {}
    /* والزرار نفسه كمان — لو الدوسة سبقت الكلاس */
    try {
      document.addEventListener('click', function (ev) {
        var t = ev.target && ev.target.closest ? ev.target.closest('[data-v5go="scene"],[data-menu="office3d"]') : null;
        if (t) start();
      }, true);
    } catch (e) {}
    /* وبديل متأخر: تسخين البايتات بعد ما الصفحة تهدى، مش في مسار الفتح */
    try {
      var late = function () { setTimeout(start, 20000); };
      if (document.readyState === 'complete') late();
      else window.addEventListener('load', late);
    } catch (e) {}
  } catch (e) {}
})();
