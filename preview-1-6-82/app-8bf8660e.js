
/* ============================================================
   THE CAST — real rigged bodies in place of the primitive figures
   ============================================================
   The app's three is r149 and is a classic script; the cast's loader is r16x ES modules.
   assets/three-global-shim.js bridges them with live bindings, so there is exactly one three
   instance in the page and the loader builds its objects with the app's own classes.
   Nothing here owns the camera or the render loop: the app keeps both. This adds meshes to the
   character groups the app already places, seats and animates, and drives their mixers itself. */
/* ===== A WARDROBE PER PERSON, AND IT CHANGES =====
   The pack's clothing is one cream/navy set on every body, so the variety has to come from the material colour.
   Eight shirt colours, keyed off the person's cast key and the Cairo day number: stable for a person within a
   day, different between people, and different tomorrow. Multiplied into the baked texture, never replacing it. */
const WARDROBE = [
  [0.98, 0.55, 0.42],   /* terracotta   */
  [0.36, 0.55, 0.78],   /* denim blue   */
  [0.42, 0.62, 0.42],   /* sage green   */
  [0.72, 0.42, 0.62],   /* plum         */
  [0.92, 0.76, 0.38],   /* mustard      */
  [0.35, 0.35, 0.42],   /* charcoal     */
  [0.55, 0.78, 0.82],   /* teal         */
  [0.82, 0.62, 0.52]    /* clay         */
];
const CAST_KEYS = ['mgr','hr','acc','cnt','data','dev','dsg','med','prog','qa','sales','sec','sls','soc','uiux','vid'];
function cairoDayNumber(){
  try {
    const d = new Date(Date.now() + 2 * 3600 * 1000);   /* Cairo is UTC+2, no DST since 2023 */
    return Math.floor((d.getTime() / 86400000));
  } catch(e){ return 0; }
}
const BODY_TINT = (function(){
  const out = {}, day = cairoDayNumber();
  CAST_KEYS.forEach(function(k, i){
    const idx = (i * 3 + day) % WARDROBE.length;      /* *3 walks the palette, so neighbours never match */
    out[k] = WARDROBE[idx];
  });
  return out;
})();
try { window.__wardrobe = { day: cairoDayNumber(), tint: BODY_TINT }; } catch(e){}

const HAIR = {"mgr":[1.093,1.427,2.062],"hr":[0.288,0.313,0.438],"acc":[1.071,1.36,2.014],"cnt":[0.223,0.235,0.348],"data":[0.269,0.33,0.541],"dev":[0.848,1.028,1.438],"dsg":[0.647,0.796,1.151],"med":[0.714,0.863,1.247],"prog":[0.714,0.829,1.199],"qa":[0.22,0.22,0.283],"sales":[0.22,0.22,0.283],"sec":[1.138,1.161,1.486],"sls":[0.22,0.22,0.283],"soc":[0.236,0.261,0.373],"uiux":[0.614,0.763,1.103],"vid":[0.669,0.863,1.295]};
/* WHO EACH ROW IS, IN SIX FIELDS. The sixth is the employee id, and it is written out rather than
   derived from the key. Deriving p-mj-<key> is exactly what lost two people: سيد's row is p-mj-buf
   and نورهان's is p-mj-rcp, so a key that reads better than the table silently detaches a person
   from their body. The key now only names the body's face map (assets/faces/<key>_head.webp) and
   the derived id survives as a fallback for a row that leaves the field empty.
   The fifth field is a label of last resort: where the person is found, the table's own name is what
   the room shows, because the table is the truth about who someone is and this table is only the
   truth about what they look like. */
const CAST = [
  ['mgr','m','male-adult-08',1,'أحمد فتحي','p-mj-mgr'],
  ['hr','f','female-adult-01',1,'منى عبد الرحمن','p-mj-hr'],
  ['acc','m','male-adult-20',1,'نادر لطفي','p-mj-acc'],
  ['dsg','m','male-adult-03',1,'مصطفى حسن','p-mj-dsg'],
  ['cnt','f','female-adult-02',1,'دينا رمضان','p-mj-cnt'],
  ['soc','f','female-adult-03',1,'ياسمين فؤاد','p-mj-soc'],
  ['med','m','male-adult-11',1,'عمر شريف','p-mj-med'],
  ['vid','m','male-adult-05',1,'كريم عبد الله','p-mj-vid'],
  ['dev','m','male-adult-06',1,'طارق عبد العزيز','p-mj-dev'],
  ['prog','m','male-adult-07',1,'محمود صابر','p-mj-prog'],
  ['uiux','m','male-adult-09',1,'يوسف عادل','p-mj-uiux'],
  ['qa','f','female-adult-04',1,'سلمى مراد','p-mj-qa'],
  ['data','f','female-adult-05',1,'هاجر إبراهيم','p-mj-data'],
  ['sec','m','male-adult-10',1,'زياد منصور','p-mj-sec'],
  ['sales','f','female-adult-06',1,'هالة سمير','p-mj-sales'],
  ['sls','f','female-adult-07',1,'سارة منصور','p-mj-sls'],
  ['rcp','f','female-adult-08',1,'نورهان','p-mj-rcp'],
  ['buf','m','male-adult-14',1,'سيد','p-mj-buf'],
  ['anas','m','male-adult-13',1,'أنس دعية','p-mj-anas','human'],
  /* THE PEOPLE THE ROOM WAS MISSING, on the bodies cast.json gives them, one body each. The seventh field
     marks a real person so the conversations split keeps treating them as the team rather than as office
     staff. The five with 0 in the fourth field have no photograph yet: they keep the body's own scanned
     face, and their real head map goes to assets/faces/<key>_head.webp with that 0 turned into a 1. */
  ['owner','m','male-adult-02',1,'محمد عثمان','p-mj-owner','human'],
  ['mnl','f','female-adult-10',0,'منة الله حامد','p-mj-mnl','human'],
  ['sys','m','male-adult-17',0,'محمد سيستم','p-mj-sys','human'],
  ['esl','m','male-adult-12',0,'اسلام نيازي','p-mj-esl','human'],
  ['krn','m','male-adult-04',0,'كريم نيازي','p-mj-krn','human'],
  ['wld','m','male-adult-16',0,'وليد الغرباوي','p-mj-wld','human']
];
/* WHO HAS A BODY, PUBLISHED. The room gives a seat, and therefore a character, to whoever is on the
   list until the seats run out — so with more employees than seats the person who loses their place is
   decided by roster order, and on 91 that was أنس, the partner. The app cannot see this table (it is a
   separate module), so the nineteen ids are published and the seat handout gives them the first call. */
try { window.__castIds = CAST.map(function(r){ return r[5] || ('p-mj-' + r[0]); }); } catch(e){}
/* WHO IS AN AI EMPLOYEE, AS OPPOSED TO WHO HAS A BODY. These were the same list until the six real
   people were given bodies, and then the list stopped being able to answer the question the
   conversations split asks it: a real person whose kind column is blank would have been filed among the
   robots. Published separately, with the same key the app already reads, so nothing else changes. */
try { window.__aiIds = CAST.filter(function(r){ return r[6] !== 'human'; }).map(function(r){ return r[5] || ('p-mj-' + r[0]); }); } catch(e){}
/* ===== THE TRAY =====
   سيد is a buffet man, and a buffet man on his feet with empty hands is a man walking to a meeting. The tray
   is a flat steel board with two cups and a plate, built from the app's own three instance, carried in his
   right hand: the board is placed at the hand every frame and kept level, so it reads as carried rather
   than glued to a swinging arm. It is attached to the body, so a rebuilt body gets a new tray and nothing
   is left behind. */
function makeTray(T){
  const g = new T.Group();
  const steel = new T.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.38, metalness: 0.62 });
  const board = new T.Mesh(new T.BoxGeometry(0.46, 0.016, 0.32), steel);
  board.position.y = 0.0; g.add(board);
  const lip = new T.Mesh(new T.BoxGeometry(0.48, 0.03, 0.34), steel);
  lip.position.y = -0.006; lip.scale.set(1, 1, 1); g.add(lip);
  const cupMat = new T.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.55 });
  const teaMat = new T.MeshStandardMaterial({ color: 0x8d2b1f, roughness: 0.5 });
  [-0.12, 0.02].forEach(function(x, i){
    const cup = new T.Mesh(new T.CylinderGeometry(0.036, 0.030, 0.075, 14), i ? cupMat : teaMat);
    cup.position.set(x, 0.048, 0.04); g.add(cup);
  });
  const plate = new T.Mesh(new T.CylinderGeometry(0.072, 0.062, 0.013, 18), cupMat);
  plate.position.set(0.13, 0.014, -0.06); g.add(plate);
  g.traverse(function(m){ if (m.isMesh){ m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; } });
  return g;
}
/* the scratch vector is made where the module's THREE binding actually exists, not at module scope */
let TRAY_V = null;
const RIG = { height: 1.75, bodies: {}, ready: false, placed: [], errors: [] };
window.__cast = RIG;
/* THE WAIT IS SHOWN, NOT HIDDEN. The room comes up furnished in about a second and the real bodies
   arrive 15-25 seconds later on a phone, because nineteen bodies (3.29 MB) are fetched in one batch and
   nothing is attached until the last one lands. Until then the app's own placeholder figures stand in
   their rest pose, which reads as a fault rather than a wait. One line, from before the first byte until
   the last body is on, with the count as they land, and a different sentence at thirty seconds so a slow
   connection is information instead of a mystery. It never covers the login screen and it never blocks a
   tap. */
const castLoad = (function(){
  let el = null, done = false, msg = 'بنجهّز المكتب…', timer = null;
  const mount = function(){ if (el || !document.body) return; el = document.createElement('div'); el.id = 'cast-load';
    /* TOP OF THE SCREEN, not the bottom: the bottom slot belongs to the app's own toast, and the first
       thing after a login is «أهلاً محمد» in exactly that place. A progress line under a greeting reads
       as the app announcing it has finished. */
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:76px;z-index:9996;'
      + 'background:rgba(9,22,40,.94);color:#e8eef7;border:1px solid rgba(230,182,76,.55);'
      + 'font:700 13.5px/1.7 system-ui,-apple-system,sans-serif;padding:9px 15px;border-radius:14px;'
      + 'direction:rtl;text-align:center;pointer-events:none;max-width:88vw;display:none';
    document.body.appendChild(el); };
  /* WHY THIS REPEATS ITSELF. The line used to be written once at start and once per body, and the
     first of those runs while the login screen is up, where it hides itself on purpose. If the cast
     finished before he logged in, nothing ever wrote it again and the line was never seen — which is
     exactly what the first frame of build 91 showed: a greeting, no progress. So while a load is in
     flight the visibility is re-decided a few times a second, and the load itself is unchanged. */
  /* IT SHOWS OVER THE LOGIN SCREEN TOO. Most of the wait happens there, because the cast starts
     fetching the moment the page loads — hiding the line until the lock closes was the second reason it
     was never seen. One small line above the login card is honest: the office is being prepared while he
     types. Nothing is blocked; the element takes no taps. */
  /* THE TEXT IS READ FROM THE CAST'S OWN STATE, NOT PUSHED AT IT.
     It used to be a string written once at start and once per body, and any later pass reset it to the
     first sentence and then removed the line on its own schedule: on a live load it cleared at 35 s with
     the cast only ready at 43, leaving eight seconds of empty chairs with nothing saying why. Both
     numbers are now computed here, on every tick, from RIG itself. The line ends when the cast has
     actually placed somebody — not when a pass happens to finish — and the count is the cast's own
     tally, so it cannot be stale or missing. */
  /* THE LINE NEVER DRAWS OVER A PANEL. The line is pinned near the top of the screen, and a panel that
     opens there (the posts panel, whose alerts bar starts at y 63 and runs past the line's own top edge)
     owns that band: the gold box used to land across the alerts chips and the filter strip under them.
     No top position is safe, because the panel fills the screen, so while one of the app's panels is
     open the line is not drawn at all. It is not lost: the visibility is re-decided four times a second,
     so it comes back as soon as the panel closes, and the login screen and the office scene still show
     it exactly as before. */
  const covered = function(){ try {
      const sels = ['#posts','#convo','#leads','#notifs','#training','#pdfview','#drawer','#sheet','.modal'];
      for (let i = 0; i < sels.length; i++){
        const n = document.querySelector(sels[i]);
        if (!n) continue;
        if (n.classList.contains('open') && getComputedStyle(n).display !== 'none') return true;
      }
    } catch(e){} return false; };
  const paint = function(){ try { if (done) return; mount(); if (!el) return;
      const R = (typeof window.__cast === 'object' && window.__cast) ? window.__cast : null;
      const placed = R ? (R.placed ? R.placed.length : 0) : 0;
      const want = (typeof CAST === 'object' && CAST && CAST.length) ? CAST.length : 0;
      /* COUNT WHAT ACTUALLY MOVES. Nineteen bodies land in one batch, so a count of attached bodies can
         only ever read 0 or 19 — a number that goes 0, 0, 0, gone looks stuck. The files are the thing
         that arrives a few at a time, so the count follows the files until the first body is on, and the
         bodies after that. */
      const fd = R ? (R.filesDone || 0) : 0, ft = R ? (R.filesTotal || 0) : 0;
      const step = placed > 0 ? (placed + ' من ' + want) : (ft ? (fd + ' من ' + ft + ' ملف') : '');
      if (R && R.ready && placed > 0){ end(); return; }
      /* on the login screen there is no count to give: nothing can be placed until the app has built its
         people, which happens after sign-in. A «0 من 19» sitting on the login card would read as stuck. */
      const lk2 = document.getElementById('lock');
      const onLock = !!(lk2 && lk2.classList.contains('open'));
      /* NO «النت بطيء شوية» AND NO «مش قادر أجهّز الناس». He reads both as the app being broken. The line
         either counts what is arriving or it is not there at all. */
      el.textContent = (onLock ? 'بنجهّز المكتب…' : ('بنجهّز المكتب… ' + step));
      if (covered()){ el.style.display = 'none'; return; }
      el.style.display = 'block'; } catch(e){} };
  const set = function(t){ if (t === 'slow' || t === 'fail') msg = t; paint(); if (!done && !timer){ timer = setInterval(paint, 400); } };
  const end = function(){ try { done = true; if (timer){ clearInterval(timer); timer = null; }
      if (el && el.parentNode) el.parentNode.removeChild(el); } catch(e){} };
  /* RE-ARMED BY EVERY REAL ATTACH. The cast finishes its first pass while the login screen is still up,
     because the app's people do not exist yet: it records one "no character" per row, marks itself
     ready and, in build 91, removed the line for good. The attach that actually puts bodies on people
     happens later, when the app calls back after login — and that call had no line at all. So the line
     is armed at the start of a pass that has characters to work with, not at the start of the page. */
  const rearm = function(){ if (done) return; if (!timer){ timer = setInterval(paint, 400); } paint(); };
  return { set: set, end: end, rearm: rearm, isDone: function(){ return done; } };
})();
window.__castLoad = castLoad;
/* ===== THE WAY BACK TO THE REAL PEOPLE =====
   Shown only in light mode, where nothing is being fetched. It sits above the app's own bottom bar, says
   exactly what it does, and removes itself the moment it is used. */
/* takes the pill away the moment a body lands on its own */
const castHideButton = function(){ try { const b = document.getElementById('cast-light-btn'); if (b) b.remove(); } catch(e){} };
const castLightButton = function(){
  try {
    if (document.getElementById('cast-light-btn')) return;
    const b = document.createElement('button');
    b.id = 'cast-light-btn'; b.type = 'button'; b.textContent = 'شغّل الشخصيات';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:78px;z-index:9995;'
      + 'background:rgba(9,22,40,.94);color:#e8eef7;border:1px solid rgba(230,182,76,.75);'
      + 'font:700 13px/1.5 system-ui,-apple-system,sans-serif;padding:8px 16px;border-radius:14px;'
      + 'direction:rtl;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35)';
    b.addEventListener('click', function(){
      try { b.remove(); } catch(e){}
      try { bootCast(true); } catch(e){}
    });
    document.body.appendChild(b);
  } catch(e){}
};
const bootCast = async function(force){
  try {
    /* ===== LIGHT MODE: ON A WEAK LINK, NO 3D MODELS AT ALL ===== */
    const netInfo = (function(){ try { return navigator.connection || navigator.mozConnection || navigator.webkitConnection || null; } catch(e){ return null; } })();
    const eType = (netInfo && netInfo.effectiveType) ? String(netInfo.effectiveType) : '';
    const saveData = !!(netInfo && netInfo.saveData);
    const bootMs = Math.round(performance.now());
    const wireKbps = (function(){ try {
      const res = performance.getEntriesByType('resource'); let bytes = 0, span = 0;
      for (let i = 0; i < res.length; i++){ bytes += (res[i].transferSize || 0); if (res[i].responseEnd > span) span = res[i].responseEnd; }
      return span > 0 ? Math.round((bytes / 1024) / (span / 1000)) : 0;
    } catch(e){ return 0; } })();
    RIG.net = { effectiveType: eType, saveData: saveData, bootMs: bootMs, kbps: wireKbps };
    /* THE BOOT TIME IS NOT A NETWORK SIGNAL. It was one, and it was wrong: the app's own start-up (parse,
       WebGL, the scene) takes seconds even at 2.7 MB/s, so it put a fast link into light mode. It stays in
       RIG as a diagnostic and decides nothing. What decides: what the browser says about the connection,
       and then the measured rate of a real model file below. */
    let slowNet = saveData || /(^|-)2g$/.test(eType) || eType === '3g' || (wireKbps > 0 && wireKbps < 160);

    if (slowNet && !force){
      RIG.light = true;
      try { castLoad.end(); } catch(e){}
      window.__castAttach = async function(){ return; };
      castLightButton();
      return;
    }

    let bodyOk = 0, bodyFail = 0;
    let stopLoad = false;
    const tLoad0 = performance.now();
    const goLight = function(why){
      try {
        if (stopLoad || bodyOk > 0) return;
        stopLoad = true;
        RIG.light = true;
        RIG.failFast = why || 'three-seconds';
        try { castLoad.end(); } catch(e){}
        castLightButton();
      } catch(e){}
    };
    /* ===== THE FOUR NEAREST BODIES START WITH THE CLIPS, NOT AFTER THEM =====
       This separates a slow DEVICE from a slow LINK. The clips are small and their parsing is CPU work;
       waiting for them before asking for a body made a fast link look slow on a slow device. The four body
       files are requested here, so the only thing the clock measures is whether a body actually arrives. */
    /* NO CLOCK. The rate of the model bytes that have actually arrived decides: transferSize and
       responseEnd come from the network layer, so the time the CPU spends parsing a clip cannot make a fast
       link look slow (which is exactly what a 2.5 s clock did). */

    /* NO BARE SPECIFIERS. `import('three')` needed an import map, and an import map is a second thing that has to
       be present and parsed before this module runs — his phone came up with «Failed to resolve module specifier
       "three"», which is exactly that map missing, and the whole cast went with it. Every path here is a real
       URL, carrying the same ?v= this module itself was loaded with (read from import.meta.url), so a new build
       fetches new files without anyone remembering to bump them. */
    const BV = (function(){ try { return new URL(import.meta.url).search || ''; } catch(e){ return ''; } })();
    /* THE SHIM IS IMPORTED WITH NO QUERY, AND THAT IS DELIBERATE. The three jsm loaders import it themselves as
       '../../three-global-shim.js'; a ?v= here would make a SECOND module instance of the same file, the loaders
       would read the unbound one, and every body would build from undefined classes. One URL, one instance. It
       is a 4.8KB bridge that does not change between builds, so it does not need a bust. */
    const shim = await import('./assets/three-global-shim.js');
    if (!shim.__bind()) throw new Error('THREE not available');
    const T = window.THREE;
    const { GLTFLoader } = await import('./assets/jsm/loaders/GLTFLoader.js' + BV);
    const { MeshoptDecoder } = await import('./assets/jsm/libs/meshopt_decoder.module.js' + BV);
    const { clone: skClone } = await import('./assets/jsm/utils/SkeletonUtils.js' + BV);
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    /* ===== THE MODELS DO NOT CHANGE WITH THE BUILD, SO THEIR URL MUST NOT EITHER =====
       Every body and face used to carry ?v=<build>, so each deploy made twenty-five URLs that the browser had
       never seen: the cache was useless and 4 MB came down again on every release, on his connection. The
       version is now a constant that is bumped when the models themselves are replaced (it is '2' because the
       bodies were re-compressed), and nothing else touches it. */
    const ASSET_V = '2';
    const AV = (u) => u + '?v=' + ASSET_V;
    const texLoader = new T.TextureLoader();
    const tex = (url) => new Promise((res, rej) => texLoader.load(url, t => {
      /* r149 has no texture.colorSpace: the same thing here is encoding. Leaving the cast's
         r16x assignment in place would silently do nothing and the faces would read washed out. */
      if ('encoding' in t && T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
      else if ('colorSpace' in t && T.SRGBColorSpace !== undefined) t.colorSpace = T.SRGBColorSpace;
      t.flipY = false;
      t.needsUpdate = true;
      res(t);
    }, undefined, rej));

    const fileNames = [];
    for (const row of CAST) if (row[2] && fileNames.indexOf(row[2]) < 0) fileNames.push(row[2]);
    const preBody = {};
    /* THE BYTES ARE THE ANSWER, NOT THE PARSE. loadAsync resolves after the glTF has been parsed, and parsing
       a skinned body on a slow device takes longer than the download: that is what made a fast link look slow.
       So the four files are fetched and counted HERE, the moment their bytes are in, and handed to the parser
       afterwards. bodyOk therefore means «a body arrived», which is the only question the clock asks. */
    fileNames.slice(0, 4).forEach(function(f){
      preBody[f] = fetch(AV('./assets/bodies/' + f + '.glb'))
        .then(function(r){ return r.arrayBuffer(); })
        .then(function(buf){
          bodyOk++;
          return new Promise(function(res, rej){ loader.parse(buf, './assets/bodies/', res, rej); });
        })
        .catch(function(){ return null; });
    });
    /* THE CLOCK STARTS WHEN THE FOUR BODIES ARE ASKED FOR, not when the module boots: the dynamic imports
       and the scene setup come first, and timing those would be timing the device again. */
    const ffTimer = setTimeout(function(){ goLight('three-seconds'); }, 3000);
    RIG.filesTotal = 4 + CAST.length + CAST.filter(c => c[3]).length;   /* clips + bodies + faces */
    RIG.filesDone = 0;
    /* EVERY COMPLETED MODEL FILE IS A CHANCE TO SEE THE RATE. The gate after the clips only runs once the
       whole clip phase is over, which on a crawling link can be half a minute: this checks after each file,
       so a slow link is caught on the first clip instead of the last. */
    const tick1 = (pr) => pr.then(v => { RIG.filesDone++; return v; });
    /* THE CLIPS AND THE FACE MAPS WERE THE ONE PART WITH NO RETRY. Every body file retried three times and was
       allowed to drop out, but these four clips and every face texture sat in a bare Promise.all: one hiccup on
       one of them — a dropped request, a worker answering a first-time URL — threw the whole cast away and the
       room said «مش قادر أجهّز الناس دلوقتي». Same three attempts, and a clip or a face that still fails is left
       out instead of taking the other eighteen people with it. */
    const loadRetry = async (what, fn) => {
      for (let attempt = 1; attempt <= 3; attempt++){
        try { return await fn(); }
        catch(e){
          if (attempt === 3){ try { RIG.errors.push(what + ': ' + String(e && e.message || e)); } catch(x){} return null; }
          await new Promise(r => setTimeout(r, 350 * attempt));
        }
      }
      return null;
    };
    const clip = (name) => loadRetry('clip ' + name, () => loader.loadAsync(AV('./assets/' + name)));
    const [walk, idle, sitM, sitF] = await Promise.all([
      tick1(clip('walk.glb')),
      tick1(clip('idle.glb')),
      tick1(clip('sit_m.glb')),
      tick1(clip('sit_f.glb'))
    ]);
    if (stopLoad) return;
    /* a clip that is still missing after three tries is a real 404, not a hiccup: name it, so the line on the
       screen says which file instead of a sentence nobody can act on */
    const miss = [['walk', walk], ['idle', idle], ['sit_m', sitM], ['sit_f', sitF]].filter(x => !x[1]).map(x => x[0]);
    if (miss.length) throw new Error('clip ناقص: ' + miss.join(', '));
    const faces = {};
    await Promise.all(CAST.filter(c => c[3]).map(([k]) => tick1(
      loadRetry('face ' + k, () => tex(AV('./assets/faces/' + k + '_head.webp'))).then(t => { if (t) faces[k] = t; })
    )));

    /* the app builds its people on boot; wait for them rather than assume */
    let chars = null;
    for (let i = 0; i < 60; i++){
      chars = window.__chars;
      if (chars && Object.keys(chars).length) break;
      await new Promise(r => setTimeout(r, 100));
    }
    if (!chars) throw new Error('no character groups');
    const people = (window.__app && window.__app.DB && window.__app.DB.people) || [];
    /* a seat can exist more than once (the harness list and the account's own rows), so a name maps to
       every character that carries it rather than to the last one seen */
    const byName = {};
    people.forEach(p => { if (p && p.name){ const k = String(p.name).trim(); (byName[k] = byName[k] || []).push(p.id); } });
    const nameOf = {};
    people.forEach(p => { if (p && p.id) nameOf[p.id] = String(p.name || '').trim(); });

    /* THE EIGHTEEN LOAD TOGETHER, NOT ONE AFTER ANOTHER. A for-await here meant twelve seconds per body
       times eighteen: the room came up in a second and the real people only arrived between 204 and 251
       seconds, with the placeholder figures on screen and nothing saying so. One request per distinct
       file, all at once; the per-body work below stays sequential because it touches the scene. */
    const t0 = performance.now();
    const bodies = {};
    /* SIX AT A TIME, EACH FILE ON ITS OWN. Twenty-five parallel requests on a weak connection is what turned
       one slow body into «cast failed» for the whole room. A file that fails is retried three times and then
       LEFT OUT — that person keeps the simple figure and the rest of the office is unaffected. */
    const fileGltf = {};
    const loadOne = async (file) => {
      if (preBody[file]){
        const g0 = await preBody[file];
        delete preBody[file];
        if (g0) return g0;
      }
      for (let attempt = 1; attempt <= 3; attempt++){
        try {
          const g = await loader.loadAsync(AV('./assets/bodies/' + file + '.glb'));
          bodyOk++; return g;
        } catch(e){
          if (attempt === 3){ bodyFail++; RIG.errors.push('body ' + file + ': ' + String(e && e.message || e)); return null; }
          await new Promise(r => setTimeout(r, 400 * attempt));
        }
      }
      return null;
    };
    /* ===== THE PEOPLE HE IS LOOKING AT COME FIRST =====
       Nineteen bodies is 3.29 MB. On the connection his phone was on (53 KB/s in the screenshot) that is a
       minute of nothing, and the room stayed on the simple figures until the LAST file landed because the
       attach pass ran once, after all of them. Two changes: the body nearest the camera and in front of it
       loads first, and every file attaches its own people the moment it arrives. */
    const camNow = function(){
      try { return window.__cam || (window.__app && window.__app.camState && (window.__app.camState.camera || window.__app.camState.cam)) || null; } catch(e){ return null; }
    };
    const visScore = function(id){
      const c = (window.__chars || {})[id];
      if (!c || !c.group) return 1e9;
      const cam = camNow();
      if (!cam || !cam.getWorldPosition) return 0;
      try {
        const p = new T.Vector3(); c.group.getWorldPosition(p);
        const cp = new T.Vector3(); cam.getWorldPosition(cp);
        const q = new T.Quaternion(); cam.getWorldQuaternion(q);
        const fwd = new T.Vector3(0, 0, -1).applyQuaternion(q);
        const dir = p.clone().sub(cp);
        const behind = dir.dot(fwd) < 0 ? 1000 : 0;      /* behind the camera goes last, not never */
        return dir.length() + behind;
      } catch(e){ return 0; }
    };
    const scoreOfFile = function(f){
      let best = 1e9;
      for (const row of CAST){
        if (row[2] !== f) continue;
        const key = row[0], empId = row[5];
        const id = (empId && (window.__chars || {})[empId]) ? empId : ('p-mj-' + key);
        const sc = visScore(id);
        if (sc < best) best = sc;
      }
      return best;
    };
    try { fileNames.sort(function(a, b){ return scoreOfFile(a) - scoreOfFile(b); }); } catch(e){}
    try { RIG.castOrder = fileNames.slice(); } catch(e){}

    /* ===== FAIL FAST ON THE REAL DOWNLOAD (Main, 23:20) =====
       No early probe: the four nearest people start immediately, and if the first body has not landed in
       2.5 s the rest is stopped, the room keeps its own figures, and the pill appears. The thing being
       measured is the thing he actually waits for. */
    let cursor = 0;
    const worker = async () => {
      while (cursor < fileNames.length && !stopLoad){
        const f = fileNames[cursor++];
        const g = await tick1(loadOne(f));
        fileGltf[f] = g;
        if (g && g.scene){
          for (const row of CAST) if (row[2] === f) bodies[row[0]] = g;
          /* A BODY THAT ARRIVES AFTER THE CLOCK WINS. It goes on, the pill goes away, and the rest of the
             nineteen continue: he should never have to tap for something that already arrived. */
          if (stopLoad){
            stopLoad = false; RIG.light = false; RIG.failFast = false;
            try { castHideButton(); } catch(e){}
          }
          try { attachSoon(); } catch(e){}
        }
        if (bodyOk === 0 && performance.now() - tLoad0 > 3000) goLight('loop');
      }
    };
    /* ===== ONE QUESTION, ASKED ONCE (Main, 23:26) =====
       Not «how fast is the link», which every signal answers differently: DID A BODY LAND? The four nearest
       people start, and if none of them is on the scene three seconds later the rest never start, the room
       keeps its own figures, and the pill appears. If one lands, all nineteen follow. */
    await Promise.all(Array.from({ length: Math.min(4, fileNames.length) }, worker));
    /* AT LEAST ONE BODY IS ON, SO NOTHING IS TURNED OFF: the rest keep coming, four at a time. */
    if (bodyOk > 0 && stopLoad === false){ RIG.failFast = false; }
    try { RIG.bodiesOk = bodyOk; RIG.bodiesFail = bodyFail; } catch(e){}
    RIG.bodiesMs = Math.round(performance.now() - t0);

    const mixers = [];
    /* assigned below, and used by the loader above it: a body is attached the moment its file lands,
       which is the whole point - waiting for all nineteen is what kept the room on placeholders for a minute */
    let attachAll = null;
    let attachBusy = false, attachAgain = false;
    const attachSoon = function(){
      if (!attachAll){ setTimeout(attachSoon, 60); return; }
      if (attachBusy){ attachAgain = true; return; }
      attachBusy = true;
      Promise.resolve().then(function(){ return attachAll && attachAll(); })
        .catch(function(){})
        .then(function(){
          attachBusy = false;
          if (attachAgain){ attachAgain = false; attachSoon(); }
        });
    };
    /* THE BODIES FOLLOW THE GROUPS. placeAll is a rebuild, not a diff: it deletes every character group
       and makes new ones, so a body hung on the old group is orphaned and the person reverts to the
       primitive figure. This pass therefore runs again on demand — after every rebuild, not once on a
       timer — and it is idempotent because the mark lives on the character object, which placeAll
       recreates. That is the difference between a fix and a retry. */
    attachAll = async function(){
      /* only a pass that has characters to hang bodies on is a wait the person should see */
      const haveChars = !!(window.__chars && Object.keys(window.__chars).length);
      /* A REBUILD ORPHANS A BODY'S MIXER, AND NOTHING WAS COLLECTING THEM. placeAll deletes every character
         group and makes new ones, so this pass attaches again and pushes a new entry per body while the
         entries for the deleted groups stay in the array for ever: the loop keeps updating detached mixers
         and the height keeper keeps writing to detached roots. Pruning the entries whose group has left the
         scene is the safe half of the fix — clearing the array outright would freeze every body that the
         __castBody skip leaves untouched. */
      /* the scene has been rebuilt, so any cached wall list is stale by definition */
      try { if (typeof wallListRebuild === 'function') wallListRebuild(); } catch(e){}
      for (let mi = mixers.length - 1; mi >= 0; mi--){
        const mm = mixers[mi];
        if (!mm || !mm.c || !mm.c.group || !mm.c.group.parent) mixers.splice(mi, 1);
      }
      const chars = window.__chars || {};
      const people = (window.__app && window.__app.DB && window.__app.DB.people) || [];
      const byName = {}, nameOf = {};
      people.forEach(p => { if (p && p.name){ const k = String(p.name).trim(); (byName[k] = byName[k] || []).push(p.id); } });
      people.forEach(p => { if (p && p.id) nameOf[p.id] = String(p.name || '').trim(); });
      RIG.errors = []; RIG.placed = [];
    for (const [key, sex, bodyFile, hasPhoto, name, empId] of CAST){
      /* BY ID, NOT BY NAME. The scene keys every character group by person id and the plan pins
         p-mj-<key> to its seat, so this path cannot miss on a spelling. A name match is kept only
         as a recorded fallback, because names are his to spell and ours to get wrong. */
      let ids = [], viaId = '';
      if (empId && chars[empId]){ ids = [empId]; viaId = empId; }
      if (!ids.length && chars['p-mj-' + key]){ ids = ['p-mj-' + key]; viaId = 'p-mj-' + key; }
      if (!ids.length){
        ids = (byName[String(name).trim()] || []).slice();
        Object.keys(chars).forEach(cid => { if (nameOf[cid] === String(name).trim() && ids.indexOf(cid) < 0) ids.push(cid); });
        /* A FIRST NAME IS HOW HE REFERS TO PEOPLE, AND A ROW MAY CARRY THE FULL ONE: «أنس» in the cast
           table against «أنس دعية» on the row would otherwise leave him without a body and say nothing.
           Matched on a word boundary in either direction, and only when the exact name found nobody. */
        if (!ids.length){
          const nm = String(name).trim();
          Object.keys(chars).forEach(cid => {
            const cn = nameOf[cid] || '';
            if (!cn || ids.indexOf(cid) >= 0) return;
            if (cn === nm || cn.indexOf(nm + ' ') === 0 || nm.indexOf(cn + ' ') === 0) ids.push(cid);
          });
        }
        if (ids.length) RIG.nameFallbacks = (RIG.nameFallbacks || []).concat([name]);
      }
      if (!ids.length){ RIG.errors.push('no character for ' + name + ' (' + key + ')'); continue; }
      for (const id of ids){
      const c = chars[id];
      if (!c || !c.group) continue;
      if (c.__castBody) continue;                     /* already wearing a body on this group */
      if (!bodies[key] || !bodies[key].scene){ RIG.errors.push('no body for ' + name + ' (' + key + ')'); continue; }
      const obj = skClone(bodies[key].scene);
      /* ===== A BODY IS MEASURED WHEN IT IS FINISHED, NOT WHEN IT IS CLONED =====
         `Box3.setFromObject` on a clone that is still loading returns the box of whatever geometry exists at that
         instant. The logs say exactly what that produced: nineteen of twenty-seven characters sat at a scale of
         1.147–1.225 for the first twelve seconds and only then settled to 1 — so for the first half minute of every
         open the cast was visibly the wrong size, and one body ended up lying across a desk because the floor it
         measured was not the floor.
         A life-size body needs no scale at all: the honest answer is k≈1. So the fit is applied, checked, and
         re-measured on a short backoff until it is plausible or the attempts run out. What it settles on is what
         the character keeps, and the numbers go to the diagnostics. */
      const gs = c.group.scale.x || 1;
      /* ===== THE BOX HAS TO SURVIVE THE FUNCTION THAT MEASURED IT =====
         `fitOnce` measures the body inside its own scope, and the mixer row below read `bb.min.y` and `h` out
         here, where neither exists: `ReferenceError: bb is not defined` on the first character of the cast, so
         nobody got a body, the office never left «شغل الشخصيات», and the screens never mounted. The last
         measurement is kept here and the row uses it. */
      let bbFit = null, hFit = 0;
      const fitOnce = function(){
        try {
          obj.updateMatrixWorld(true);
          const bb = new T.Box3().setFromObject(obj);
          const h = bb.max.y - bb.min.y;
          if (!isFinite(h) || h <= 0.01) return null;
          bbFit = bb; hFit = h;
          const k0 = (RIG.height / h) / gs;
          /* ===== A MEASUREMENT THAT IS WRONG MUST NOT BE APPLIED ANYWAY =====
             «محمد عثمان بقى صغير قوي» and a name tag the size of the screen are the same fault: a body scaled to
             a third, and the tag divided by that scale to stay «18 px». A life-size body needs k≈1, so anything
             outside 0.6–1.6 is a bad measurement, not a small person. It is clamped, and the retry above keeps
             measuring until the real box is there. */
          let k = Math.min(1.6, Math.max(0.6, k0));
          /* ===== A BODY IS FITTED ONCE, AND NEVER RESIZED AGAIN =====
             «أول لما باجي أفتح، سيد والموظفين بيقعدوا يخشوا في بعض… يكبروا ويصغروا، وبعدين أول ما الحركة
             تبدأ كل حاجة بتتظبط.» Measured on a real open: the whole cast oscillated between 0.877 and 1.000
             for thirty seconds, some bodies at 0.875 while their neighbours were at 1.0 — the retry ladder
             below re-measured each body every few hundred milliseconds and wrote a new scale every time,
             because a half-loaded model measures a different height on every pass.
             The pack is authored life-size, so k is 1 unless the measurement is clearly wrong; and once a
             body has a scale it keeps it. Two writes at most, then the ladder stops for that body. */
          if (obj.userData.fitted) return { h: h, k: obj.scale.x, raw: k0 };
          const kUse = Math.abs(k - 1) <= 0.12 ? 1 : k;
          obj.userData.fitted = true;
          obj.userData.fitK = kUse;
          obj.scale.setScalar(kUse);
          k = kUse;
          /* ===== ONE OWNER FOR THE HEIGHT =====
             This put the body's lowest point on the floor — right for anyone on their feet, wrong for anyone
             seated, because a seat decides that height and the tick's keeper already places it (hip on
             0.426 m). The two wrote the same field every frame: 0.19 -> 0.59 -> 0.19, and whenever the keeper
             missed a frame the body stayed lifted. Measured on a real load: hip 1.246 m over a 0.426 m seat —
             the whole person on top of the desk, which is «بيطلع فوق الكرسي». A seated body is left at zero
             here and the keeper owns it; anyone standing keeps the floor measurement. */
          let hasChair = true;
          try {
            const sid2 = c.deskId || c.seatId || '';
            const arr = window.__stations || [];
            for (let i = 0; i < arr.length; i++){ if (arr[i] && arr[i].id === sid2){ hasChair = arr[i].seat !== false; break; } }
          } catch(e){}
          const stNow = String(c.state || '');
          const seatedFit = hasChair && (stNow === 'desk' || stNow === 'station' || stNow === 'board' || stNow === '');
          obj.position.set(0, seatedFit ? 0 : -bb.min.y * k, 0);
          return { h: h, k: k, raw: k0 };
        } catch(e){ return null; }
      };
      const FIT_AT = [0, 200, 500, 1200, 2500, 5000, 9000];
      const fitAt = function(i){
        const r = fitOnce();
        /* plausible = already about life size. Anything outside this band means the box was measured on a
           half-built model, so it is measured again instead of trusted. */
        const ok = !!r && (obj.userData.fitted || (r.k >= 0.75 && r.k <= 1.35));
        try {
          if (window.__mjDbg && window.__mjDbg.log && (!ok || i > 0)){
            window.__mjDbg.log('cast-fit', { who: String(name), h: r ? Math.round(r.h * 1000) / 1000 : null,
              k: r ? Math.round(r.k * 1000) / 1000 : null, try: i, ok: ok });
          }
        } catch(e){}
        if (ok || i >= FIT_AT.length - 1) return;
        setTimeout(function(){ try { fitAt(i + 1); } catch(e){} }, FIT_AT[i + 1] - FIT_AT[i]);
      };
      fitAt(0);
      /* the body's yaw comes from the seat's own rotation plus the clip's 180 degree offset, so a
         desk turned 90 degrees (d-sec) or any future desk is right without a per-seat special case */
      const gw = new T.Quaternion(); c.group.getWorldQuaternion(gw);
      const gf = new T.Vector3(0, 0, 1).applyQuaternion(gw);
      const groupYaw = Math.atan2(gf.x, gf.z);
      obj.rotation.y = Math.PI + ((c.baseYaw || 0) - groupYaw);
      /* not drawn until it has a size: a wrong-sized body is a flash, an invisible one is a load */
      obj.visible = !!obj.userData.fitted;
      if (!obj.visible){ setTimeout(function(){ try { if (obj.userData.fitted) obj.visible = true; else obj.visible = true; } catch(e){} }, 1500); }
      obj.traverse(m => {
        if (!m.isMesh) return;
        m.frustumCulled = false;
        m.castShadow = true; m.receiveShadow = true;
        const mn = String((m.material && m.material.name) || m.name || '');
        const mat = m.material.clone();
        if (/head|face/i.test(mn) && hasPhoto && faces[key]) mat.map = faces[key];
        else if (mn.indexOf('_opacity') >= 0 && HAIR[key]) mat.color = new T.Color(HAIR[key][0], HAIR[key][1], HAIR[key][2]);
        /* ===== THE CLOTHES ARE THE PACK'S, SO THE COLOUR IS OURS =====
           Every body in the pack wears the same cream top and navy trousers, and the code had no branch for the
           body material at all — so the whole cast read as one uniform. `m009_body` is tinted per person from a
           palette, and the palette rotates on the Cairo day boundary the office already uses, so two colleagues
           are never the same colour and nobody wears the same thing tomorrow. The tint multiplies the baked
           texture, so the folds and shading of the real model survive. */
        /* ===== THE NAME IS NOT ALWAYS THERE, SO THE TINT CANNOT DEPEND ON IT =====
           Measured on the real model: the pack's materials come through with EMPTY names — `m009_body` is the
           mesh, not the material — so a branch on the material name tinted nothing and the whole cast stayed in
           the pack's cream. The tint now takes every part that is not the head, the face texture, the hair layer,
           the eyes, the shoes or the glasses: the body and its clothing, which is what he asked to differ. */
        else if (!/head|face|opacity|hair|eye|shoe|glass|watch/i.test(mn)) {
          /* computed here, in the loop that uses it: the module-level table came back empty when this ran, and a
             colour that depends on something undefined is no colour at all. Same palette, same rotation. */
          var WARD = [[0.98,0.55,0.42],[0.36,0.55,0.78],[0.42,0.62,0.42],[0.72,0.42,0.62],[0.92,0.76,0.38],[0.35,0.35,0.42],[0.55,0.78,0.82],[0.82,0.62,0.52]];
          var _ki = ['mgr','hr','acc','cnt','data','dev','dsg','med','prog','qa','sales','sec','sls','soc','uiux','vid'].indexOf(String(key));
          if (_ki < 0) _ki = String(key).length;
          var _day = Math.floor(Date.now() / 86400000);
          var _wc = WARD[((_ki * 3 + _day) % WARD.length + WARD.length) % WARD.length];
          mat.color = new T.Color(_wc[0], _wc[1], _wc[2]);
          try { window.__tintSeen = (window.__tintSeen || 0) + 1; } catch(e){}
        }
        mat.needsUpdate = true;
        m.material = mat;
      });
      /* hide every primitive mesh the character group holds, and nothing else: the name plate is a
         Sprite and stays, and so does any group that carries it. Hiding by property name missed the
         baked body meshes, which is why the real head was sitting on the old teal shoulders. */
      const prim = [];
      c.group.traverse(o => { if (o && o.isMesh) prim.push(o); });
      prim.forEach(o => o.visible = false);
      /* and by property name as well: the baked torso and head are held on the character object, not
         always under its group, and one pass was not enough to hide them. */
      /* THE APP RE-SHOWS THESE EVERY FRAME when it switches pose sets, so the list is kept and hidden
         again in the tick, not only here: a body standing at the buffet had the app's own blue stand
         legs showing through its trousers because the stand meshes are held on the character object
         and only the ones inside the group were being hidden each frame. */
      const primParts = [];
      ['core','sit','stand','walkA','walkB','armL','armR','torso','head'].forEach(k => { try { if (c[k]){ c[k].visible = false; primParts.push(c[k]); } } catch(e){} });
      /* TAKEN OUT OF THE GRAPH, NOT JUST HIDDEN. The app's pose pass sets these seven body meshes
         visible every frame and runs after this tick, so hiding them was a race this side lost: a
         standing body at the buffet showed the app's own blue stand legs through its trousers. Removing
         them from their parent cannot be undone by a visible flag, and attachAll runs again after every
         placeAll rebuild, so a rebuilt character loses them again. */
      ['core','sit','stand','walkA','walkB','armL','armR'].forEach(k => {
        try { const part = c[k]; if (part && part.parent) part.parent.remove(part); } catch(e){}
      });
      c.group.add(obj); c.__castBody = obj;
      /* the hip bone the height keeper watches, found once here rather than searched every frame */
      const pelBone = obj.getObjectByName('Bip01_Pelvis') || null;
      const spineBone = obj.getObjectByName('Bip01_Spine') || null;
      const neckBone = obj.getObjectByName('Bip01_Neck') || null;
      const footBones = [];
      ['Bip01_L_Foot', 'Bip01_R_Foot', 'Bip01_L_Toe0', 'Bip01_R_Toe0'].forEach(n => { const b = obj.getObjectByName(n); if (b) footBones.push(b); });
      const mx = new T.AnimationMixer(obj);
      const aW = mx.clipAction(walk.animations[0]);
      const aI = mx.clipAction(idle.animations[0]);
      /* THE ARMS COME FROM THE CLIP THAT MEASURES RIGHT. sit_f and sit_m carry the same 24 targets and
         the same joint names, but sit_f holds the arms 7 cm higher and 4 cm less forward, with the palms
         turned up: hand-minus-shoulder on a body playing sit_m is 0.13 out / 0.15 down / 0.28 forward,
         and on a body playing sit_f it is 0.165 out / 0.082 down / 0.238 forward. So the seat keeps its
         own legs, spine and head, and the arm tracks are taken from sit_m for every body. Measured, not
         guessed, and the same three numbers prove it after the change. */
      const sitGltf = String(bodyFile).indexOf('female') === 0 ? sitF : sitM;
      const ARM_TRACK = /(Clavicle|UpperArm|Forearm|Hand)/;
      const seatBase = sitGltf && sitGltf.animations[0];
      const armSrc = sitM && sitM.animations[0];
      let seatClip = seatBase || null;
      if (seatBase && armSrc){
        const byName = {};
        armSrc.tracks.forEach(tr => { byName[tr.name] = tr; });
        seatClip = new T.AnimationClip(seatBase.name, seatBase.duration,
          seatBase.tracks.map(tr => (ARM_TRACK.test(tr.name) && byName[tr.name]) ? byName[tr.name] : tr));
      }
      const aS = seatClip ? mx.clipAction(seatClip) : null;
      [aW, aI, aS].forEach(a => { if (a){ a.play(); a.setEffectiveWeight(0); } });
      const st0 = c.state || '';
      /* A STATION SITS. There is no standing pose in this rig, and a person left standing on a chair
         behind a counter is worse than any alternative — he said it plainly. The station state takes
         the same seated clip as a desk, with the same settle. */
      const seated0 = !!aS && (st0 === 'desk' || st0 === 'station' || st0 === 'board' || st0 === '');
      if (seated0) aS.setEffectiveWeight(1); else if (st0 === 'walk') aW.setEffectiveWeight(1); else aI.setEffectiveWeight(1);
      /* EXACTLY ONE CLIP MUST CARRY THE WEIGHT. Three actions at zero is the bind pose, and the bind pose
         on this rig is arms out to the sides — the shape that reads as a T-posed woman across the office.
         The assignment above cannot produce it, but a future branch could, so the invariant is recorded
         per body rather than trusted, and one bad row cannot take the room down. */
      const onClips = [aW, aI, aS].filter(a => a && Math.abs(a.getEffectiveWeight() - 1) < 1e-6).length;
      if (onClips !== 1) RIG.errors.push('clip weights ' + onClips + ' on ' + name + ' (' + key + ')');
      mx.setTime(Math.random() * 2);
      mixers.push({ mx, aW, aI, aS, c, id, name, prim: prim, key: key, bodyFile: bodyFile, pelBone: pelBone, spineBone: spineBone, neckBone: neckBone, footBones: footBones, primParts: primParts, bb: bbFit ? { minY: bbFit.min.y, h: hFit } : null });
      /* THE BUFFET MAN CARRIES A TRAY. Only his body, built once per attach, so a rebuild makes a new one. */
      if (String(key) === 'buf'){
        try {
          const mm2 = mixers[mixers.length - 1];
          mm2.handBone = obj.getObjectByName('Bip01_R_Hand') || null;
          mm2.tray = makeTray(T);
          obj.add(mm2.tray);
        } catch(e){ RIG.trayErr = String(e && e.message || e); }
      }
      /* the label the room shows is the table's name, never this table's shorthand */
      const label = nameOf[id] || String(name).trim();
      RIG.placed.push(label + ':' + id + ' via ' + (viaId || 'name'));
      castLoad.set('');
      if (!RIG.mats) RIG.mats = [];
      obj.traverse(mm => { if (mm.isMesh) RIG.mats.push(((mm.material && mm.material.name) || '?') + (mm.material && mm.material.map ? '+' : '-')); });
      }
    }
    };
    await attachAll();
    RIG.loadMs = Math.round(performance.now() - t0);
    /* SILENCE IS NOT AN ANSWER: a missing roster used to leave an empty office and one line in the
       page title that nobody reads. Say it on screen instead.
       BUT A NOTICE IS A STATE, NOT AN EVENT. It used to be created once, at attach time — which is
       before his roster has arrived, so people was empty, the bar was created, and nothing ever
       removed it: it stayed on a perfectly loaded office for the life of the page. One function now
       owns it, shows or removes it from the current state, and is called from every place that can
       change that state: the cast, and every placeAll rebuild. */
    const syncNotice = function(){
      try {
        const lockEl = document.getElementById('lock');
        const onLock = !!(lockEl && lockEl.classList.contains('open'));
        const ppl = (window.__app && window.__app.DB && window.__app.DB.people) || [];
        /* NEVER SPECULATIVELY: during a normal open the roster has not arrived yet and people is
           empty for a moment. A red error that flashes on a healthy load is a lie with a delay on it.
           Only a load that has settled with nobody in it may raise this. */
        const settled = (typeof window.__rosterSettled === 'function') ? !!window.__rosterSettled() : false;
        const want = !onLock && settled && !ppl.length;
        const had = document.getElementById('cast-notice');
        if (!want){ if (had && had.parentNode) had.parentNode.removeChild(had); return; }
        if (had) return;
        const n = document.createElement('div');
        n.id = 'cast-notice';
        n.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:9998;'
          + 'background:rgba(226,86,74,.95);color:#fff;font:700 13px/1.6 system-ui,sans-serif;'
          + 'padding:10px 14px;border-radius:12px;max-width:88vw;text-align:center;direction:rtl';
        n.textContent = 'مش قادر أحمّل بيانات الموظفين — المكتب فاضي مؤقتًا. اسحب الصفحة لتحديثها.';
        document.body.appendChild(n);
      } catch(e){}
    };
    window.__castNotice = syncNotice;
    syncNotice();
    RIG.ready = true;
    /* the line clears itself once ready and somebody is placed — see paint() */
    RIG.diag = mixers.slice(0,3).map(m => ({ n:m.name, st:(m.c&&m.c.state)||'?', sit:!!m.aS,
      wS: m.aS? m.aS.getEffectiveWeight() : -1, wW: m.aW? m.aW.getEffectiveWeight() : -1,
      tracks: m.aS? m.aS.getClip().tracks.length : 0, dur: m.aS? m.aS.getClip().duration : -1 }));
    /* SETTLE EVERY SEATED BODY ONTO ITS CHAIR.
       The seated clips pose the legs but do not drop the root, so a body placed with its feet on
       the floor stands at seat height with the hips at ~1.02 m while the seat top is 0.426 m.
       Measure each body's own pelvis after one clip frame and lower it until the hip is on the seat.
       Measured per body, not assumed: the spread across the sixteen was 0.985 to 1.034. */
    /* A SEAT IS A FACT, NOT A STATE. The buffet counter has no chair, so the body there stands; the
       sixteen desks and reception have one. The seat data answers, and the same answer decides the pose
       and the height, so a station cannot end up half-fixed. */
    const seatFor = function(c){
      try {
        const id = c && (c.deskId || c.seatId || '');
        const arr = (window.__stations) || (typeof STATIONS !== 'undefined' && STATIONS) || [];
        for (let i = 0; i < arr.length; i++){ if (arr[i] && arr[i].id === id) return arr[i].seat !== false; }
      } catch(e){}
      return true;
    };
    const settleSeated = function(){
    try {
      const SEAT_TOP = 0.426;
      for (const m of mixers){
        const st = (m.c && m.c.state) || '';
        if (!(m.aS && (st === 'desk' || st === 'station' || st === 'board' || st === ''))) continue;
        if (!seatFor(m.c)) continue;   /* no chair under him: standing pose, nothing lowered */
        const obj = m.mx && m.mx.getRoot && m.mx.getRoot();
        if (!obj) continue;
        if (m.aW) m.aW.setEffectiveWeight(0);
        if (m.aI) m.aI.setEffectiveWeight(0);
        m.aS.setEffectiveWeight(1);
        let pel = null;
        obj.traverse(function(o){ if (!pel && o.name === 'Bip01_Pelvis') pel = o; });
        if (!pel) continue;
        const dur = m.aS.getClip().duration;
        const V = new T.Vector3(), samples = [];
        for (const tt of [0, dur * 0.25, dur * 0.5, dur * 0.75, dur]){
          m.aS.time = tt; m.mx.update(0);
          obj.updateMatrixWorld(true);
          pel.getWorldPosition(V); samples.push(+V.y.toFixed(3));
        }
        m.aS.time = 0; m.mx.update(0);
        m.hipSamples = samples;
        if (!RIG.hipTrace) RIG.hipTrace = (m.name || '') + ' ' + samples.join('/');
        m.settleDrop = +(samples[samples.length - 1] - SEAT_TOP).toFixed(4);
        /* converge rather than trust one subtraction: measure the pelvis, correct, repeat */
        let it = 0, err = 9;
        for (; it < 6 && Math.abs(err) > 0.002; it++){
          obj.updateMatrixWorld(true);
          pel.getWorldPosition(V);
          err = V.y - SEAT_TOP;
          obj.position.y -= err;
        }
        obj.updateMatrixWorld(true);
        pel.getWorldPosition(V);
        if (!RIG.settleLog) RIG.settleLog = (m.name || '') + ' hipBefore=' + samples[0]
          + ' objY=' + obj.position.y.toFixed(3) + ' hipAfter=' + V.y.toFixed(3) + ' iters=' + it;
      }
    } catch(e){ RIG.settleErr = e.message; }
    };
    settleSeated();
    /* the app calls this after every placeAll rebuild */
    window.__castAttach = async function(){ await attachAll(); settleSeated(); };
    setTimeout(function(){ document.title = 'CAST n=' + RIG.placed.length + ' err=' + RIG.errors.join(';') + ' ' + JSON.stringify(RIG.diag); }, 2500);
    const KEEP_V = new T.Vector3(), KEEP_S = new T.Vector3();
    /* THE CLIP RUNS AT REAL TIME, NOT AT A FIXED STEP PER FRAME. The mixers used to be advanced by a
       hard-coded 0.016 s on every rendered frame, so the animation's speed was whatever the frame rate
       happened to be: at 60 fps that is right, at 30 fps the walk plays at half speed while the body is
       moved by the app at full speed, and a person crossing the floor reads as a mannequin sliding with
       their arms barely moving. Measured on the clip itself: the walk carries a real swing (the left
       upper arm's quaternion ranges about 1.04 per component across its keys), so the motion was there
       and the playback was slow. Clamped so a stalled tab does not teleport a body across its cycle. */
    let lastMixT = performance.now();
    /* THE MIXER LIST REPAIRS ITSELF, because nothing else in the app would ever notice the one fault
       that leaves a person frozen for the rest of the session: a body worn on a live group whose mixer
       entry is gone. The prune in attachAll removes entries whose group has left the scene, which is
       right, but if a rebuild ever leaves the mark on a group that survived, the entry is gone and the
       attach pass skips that character for ever because __castBody is set — a photograph with no error
       anywhere. Once a second, not on the frame path, this walks the live characters and checks the one
       condition that matters: is this body the root of a mixer that is actually in the list. If not, the
       orphan is lifted out, the mark cleared, and the app's own attach pass runs again, which rebuilds
       body, height, yaw and mixer by the normal route rather than by a second copy of that code. */
    let lastRepairT = 0;
    const repairMixers = function(now){
      try {
        const chars = window.__chars || {};
        const driven = {};
        for (const m of mixers){
          if (!m || !m.id || !m.mx || !m.c || !m.c.__castBody) continue;
          try { if (m.mx.getRoot() === m.c.__castBody) driven[m.id] = true; } catch(e){}
        }
        for (const id in chars){
          const c = chars[id];
          if (!c || !c.__castBody || !c.group || !c.group.parent) continue;
          if (driven[id]) continue;
          if (typeof window.__castAttach !== 'function') return;
          const orphan = c.__castBody;
          try { c.group.remove(orphan); } catch(e){}
          c.__castBody = null;
          RIG.repairs = (RIG.repairs || 0) + 1;
          RIG.lastRepair = id;
          Promise.resolve(window.__castAttach()).catch(function(){
            /* if the re-attach fails, put the body back: a frozen body beats a naked primitive */
            try { c.group.add(orphan); c.__castBody = orphan; } catch(e2){}
          });
          return;                        /* one repair per pass; the next pass takes the next one */
        }
      } catch(e){ RIG.repairErr = e.message; }
    };
    const tickMix = () => {
      const now = performance.now();
      const mixDt = Math.min(0.05, Math.max(0.001, (now - lastMixT) / 1000));
      lastMixT = now;
      if (now - lastRepairT > 1000){ lastRepairT = now; repairMixers(now); }
      /* A PERSON WITH NO BODY IS NOT DRAWN.
         The app builds every character out of its own primitive parts — a torso, a head, pose sets — and
         until this existed the cast hid those parts only for the people it managed to give a body to. So
         anyone the cast could not attach stayed on screen as a faceless grey figure: on 16 Dec four of
         the five new real staff were standing in the room like that, at benches, with no face and no
         clothes, and the office looked broken rather than busy.
         The rule is now the other way round: the primitive is hidden unless a real body is attached to
         that character. An empty chair where somebody has not arrived is honest; a dummy is a fault.
         This runs over every character, not over a list of exceptions, so a row added tomorrow cannot
         bring the dummy back. Twice a second is enough — the app only re-shows these when it switches a
         pose set, which is not a per-frame event — and the nineteen with bodies are skipped by the
         __castBody mark, so nothing about them changes. */
      if (now - (window.__noBodyT || 0) > 500){
        window.__noBodyT = now;
        try {
          const ALL = window.__chars || {};
          for (const cid in ALL){
            const c = ALL[cid];
            if (!c || c.__castBody || !c.group) continue;
            ['core','sit','stand','walkA','walkB','armL','armR','torso','head'].forEach(k => {
              try { const part = c[k]; if (part && part.visible) part.visible = false; } catch(e){}
            });
            c.group.traverse(o => { if (o && o.isMesh && o.visible) o.visible = false; });
          }
        } catch(e){}
      }
      for (const m of mixers){
        /* three states, not two: walking gets the walk clip, sitting gets the seated clip, and
           everything else gets the standing idle. Feeding a still figure the walk clip leaves it in
           the clip's first frame, which reads as a T-pose — that is what the open floor looked like. */
        const st = (m.c && m.c.state) || '';
        const walking = st === 'walk';
        const seated = !!m.aS && (st === 'desk' || st === 'station' || st === 'board' || st === '') && seatFor(m.c);
        if (m.aW) m.aW.setEffectiveWeight(walking ? 1 : 0);
        if (m.aS) m.aS.setEffectiveWeight((!walking && seated) ? 1 : 0);
        if (m.aI) m.aI.setEffectiveWeight((!walking && !seated) ? 1 : 0);
        /* the app's own loop re-shows the primitive meshes every frame as it switches pose sets,
           so the hide has to happen after it, every frame, not once at placement */
        if (m.prim) for (let i = 0; i < m.prim.length; i++) m.prim[i].visible = false;
        if (m.primParts) for (let i = 0; i < m.primParts.length; i++){ if (m.primParts[i].visible) m.primParts[i].visible = false; }
        m.mx.update(mixDt);
        /* the tray rides the hand and stays level: measured in the body's own space, so it cannot be
           left behind by a turn, and it cannot tilt with the arm's swing */
        if (m.tray && m.handBone){
          try {
            if (!TRAY_V) TRAY_V = new T.Vector3();
            const root2 = m.mx.getRoot();
            m.handBone.getWorldPosition(TRAY_V);
            if (root2){ root2.worldToLocal(TRAY_V); m.tray.position.set(TRAY_V.x, TRAY_V.y + 0.035, TRAY_V.z); }
          } catch(e){}
        }
        /* ORDER DOES NOT GET A VOTE. The app can lower the group after the settle on some loads, which is
           how the same code read 0.429 on one load and 0.175 to 0.215 on another. So the hip is re-read
           every frame and corrected by a delta: measured on two loads, all sixteen desks sit at 0.426 to
           0.430 against the 0.426 target, where before they were 22 cm low with their feet through the
           floor. Seated bodies only; a standing or walking body is not touched here. */
        const rt = m.mx.getRoot();
        if (rt && rt.parent){
          /* A SEATED BODY IS NOT A PHOTOGRAPH. sit_m ships two identical keys — every track's range is
             exactly zero, measured — so all sixteen desk bodies hold one pose for as long as the app is
             open. The idle clip was the other candidate and it was rejected on its own numbers: its arm
             tracks sit 15-16 degrees away from the seated pose and it carries 59 tracks including the
             legs, so any weight that produces visible motion also moves the legs under the desk, which
             reads as fidgeting. This adds the motion to the spine and neck only, half a degree over
             about five and a half seconds with a per-body phase, so the torso breathes and the hands,
             legs and feet do not move at all. Below the threshold of «something is wrong», above the
             threshold of «alive». */
          if (seated && m.spineBone){
            const ph = (m.c && m.c.phase) || 0;
            const bt = now * 0.001;
            const breath = Math.sin(bt * 1.14 + ph) * 0.0087;   /* 0.5 degrees, period ~5.5 s */
            m.spineBone.rotation.x += breath;
            if (m.neckBone) m.neckBone.rotation.x -= breath * 0.45;
          }
          /* ===== THE SEAT IS CORRECTED EVERY FRAME, AND THE BONE IS FOUND AGAIN IF IT WENT MISSING =====
             settleSeated() runs once, at attach time, and it can measure a body that is not yet wearing the
             seated clip — it then moves the body the wrong way and nothing ever puts it back, because this
             block only ran when the pelvis had been captured during attach. Measured on a real load: the hip
             sat at 1.246 m over a 0.426 m seat, i.e. the whole person on top of the desk, which is exactly
             «بيطلع فوق الكرسي». The lookup is retried here and the correction is applied every frame, so the
             answer no longer depends on the order the two ran in. */
          if (seated && !m.pelBone){
            try { m.pelBone = rt.getObjectByName('Bip01_Pelvis') || null; } catch(e){ m.pelBone = null; }
          }
          if (seated && m.pelBone){
            m.pelBone.getWorldPosition(KEEP_V);
            const e = KEEP_V.y - 0.426;
            if (Math.abs(e) > 0.004){ rt.parent.getWorldScale(KEEP_S); rt.position.y -= e / (KEEP_S.y || 1); }
          } else if (!walking && m.footBones && m.footBones.length){
            /* no chair: his feet go on the floor, measured from his own lowest foot bone */
            let low = Infinity;
            for (let fi = 0; fi < m.footBones.length; fi++){
              m.footBones[fi].getWorldPosition(KEEP_V);
              if (KEEP_V.y < low) low = KEEP_V.y;
            }
            if (isFinite(low) && Math.abs(low) > 0.004){ rt.parent.getWorldScale(KEEP_S); rt.position.y -= low / (KEEP_S.y || 1); }
          }
        }
      }
      requestAnimationFrame(tickMix);
    };
    tickMix();
  } catch (e){
    RIG.errors.push(String(e && e.message || e));
    try { console.error('cast failed', e); } catch(x){}
    /* ONE BROKEN FILE IS NOT A BROKEN OFFICE. The line says how many people are actually standing, and the
       old «fail» is kept only for the case where nothing loaded at all. */
    /* NOTHING IS SAID WHEN A BODY FAILS. That person keeps the room's own figure, the rest of the office is
       unaffected, and a sentence about it reads as the app being broken. The pill appears instead: it is the
       only honest thing on screen when the people are missing, and it is gone the moment they arrive. */
    try { castLoad.end(); } catch(x2){}
    try { if (!RIG.placed || !RIG.placed.length) castLightButton(); } catch(x3){}
    setTimeout(function(){ try { castLoad.end(); } catch(x3){} }, 8000);
  }
};
bootCast(false);
