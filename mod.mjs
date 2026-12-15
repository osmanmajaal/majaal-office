
/* ============================================================
   THE CAST — real rigged bodies in place of the primitive figures
   ============================================================
   The app's three is r149 and is a classic script; the cast's loader is r16x ES modules.
   assets/three-global-shim.js bridges them with live bindings, so there is exactly one three
   instance in the page and the loader builds its objects with the app's own classes.
   Nothing here owns the camera or the render loop: the app keeps both. This adds meshes to the
   character groups the app already places, seats and animates, and drives their mixers itself. */
const HAIR = {"mgr":[1.093,1.427,2.062],"hr":[0.288,0.313,0.438],"acc":[1.071,1.36,2.014],"cnt":[0.223,0.235,0.348],"data":[0.269,0.33,0.541],"dev":[0.848,1.028,1.438],"dsg":[0.647,0.796,1.151],"med":[0.714,0.863,1.247],"prog":[0.714,0.829,1.199],"qa":[0.22,0.22,0.283],"sales":[0.22,0.22,0.283],"sec":[1.138,1.161,1.486],"sls":[0.22,0.22,0.283],"soc":[0.236,0.261,0.373],"uiux":[0.614,0.763,1.103],"vid":[0.669,0.863,1.295]};
const CAST = [
  ['mgr','m','male-adult-08',1,'أحمد فتحي'],
  ['hr','f','female-adult-01',1,'منى عبد الرحمن'],
  ['acc','m','male-adult-20',1,'نادر لطفي'],
  ['dsg','m','male-adult-03',1,'مصطفى حسن'],
  ['cnt','f','female-adult-02',1,'دينا رمضان'],
  ['soc','f','female-adult-03',1,'ياسمين فؤاد'],
  ['med','m','male-adult-13',1,'عمر شريف'],
  ['vid','m','male-adult-05',1,'كريم عبد الله'],
  ['dev','m','male-adult-06',1,'طارق عبد العزيز'],
  ['prog','m','male-adult-07',1,'محمود صابر'],
  ['uiux','m','male-adult-09',1,'يوسف عادل'],
  ['qa','f','female-adult-04',1,'سلمى مراد'],
  ['data','f','female-adult-05',1,'هاجر إبراهيم'],
  ['sec','m','male-adult-10',1,'زياد منصور'],
  ['sales','f','female-adult-06',1,'هالة سمير'],
  ['sls','f','female-adult-07',1,'سارة منصور'],
  /* THE TWO COUNTERS. No photograph yet, so they keep the body's own face; the id is what the scene
     keys them by, and the names are the temporary ones he was given. */
  ['rcp','f','female-adult-08',0,'نورهان'],
  ['buf','m','male-adult-12',0,'سيد']
];
const RIG = { height: 1.75, bodies: {}, ready: false, placed: [], errors: [] };
window.__cast = RIG;
(async function(){
  try {
    const shim = await import('three');
    if (!shim.__bind()) throw new Error('THREE not available');
    const T = window.THREE;
    const { GLTFLoader } = await import('./assets/jsm/loaders/GLTFLoader.js');
    const { MeshoptDecoder } = await import('./assets/jsm/libs/meshopt_decoder.module.js');
    const { clone: skClone } = await import('./assets/jsm/utils/SkeletonUtils.js');
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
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

    const [walk, idle, sitM, sitF] = await Promise.all([
      loader.loadAsync('./assets/walk.glb'),
      loader.loadAsync('./assets/idle.glb'),
      loader.loadAsync('./assets/sit_m.glb'),
      loader.loadAsync('./assets/sit_f.glb')
    ]);
    const faces = {};
    await Promise.all(CAST.filter(c => c[3]).map(([k]) => tex('./assets/faces/' + k + '_head.webp').then(t => faces[k] = t)));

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

    const bodies = {};
    for (const row of CAST){
      const [key, , bodyFile] = row;
      bodies[key] = await loader.loadAsync('./assets/bodies/' + bodyFile + '.glb');
    }

    const mixers = [];
    /* THE BODIES FOLLOW THE GROUPS. placeAll is a rebuild, not a diff: it deletes every character group
       and makes new ones, so a body hung on the old group is orphaned and the person reverts to the
       primitive figure. This pass therefore runs again on demand — after every rebuild, not once on a
       timer — and it is idempotent because the mark lives on the character object, which placeAll
       recreates. That is the difference between a fix and a retry. */
    const attachAll = async function(){
      const chars = window.__chars || {};
      const people = (window.__app && window.__app.DB && window.__app.DB.people) || [];
      const byName = {}, nameOf = {};
      people.forEach(p => { if (p && p.name){ const k = String(p.name).trim(); (byName[k] = byName[k] || []).push(p.id); } });
      people.forEach(p => { if (p && p.id) nameOf[p.id] = String(p.name || '').trim(); });
      RIG.errors = []; RIG.placed = [];
    for (const [key, sex, bodyFile, hasPhoto, name] of CAST){
      /* BY ID, NOT BY NAME. The scene keys every character group by person id and the plan pins
         p-mj-<key> to its seat, so this path cannot miss on a spelling. A name match is kept only
         as a recorded fallback, because names are his to spell and ours to get wrong. */
      let ids = [], byId = false;
      if (chars['p-mj-' + key]){ ids = ['p-mj-' + key]; byId = true; }
      if (!ids.length){
        ids = (byName[String(name).trim()] || []).slice();
        Object.keys(chars).forEach(cid => { if (nameOf[cid] === String(name).trim() && ids.indexOf(cid) < 0) ids.push(cid); });
        if (ids.length) RIG.nameFallbacks = (RIG.nameFallbacks || []).concat([name]);
      }
      if (!ids.length){ RIG.errors.push('no character for ' + name + ' (' + key + ')'); continue; }
      for (const id of ids){
      const c = chars[id];
      if (!c || !c.group) continue;
      if (c.__castBody) continue;                     /* already wearing a body on this group */
      const obj = skClone(bodies[key].scene);
      /* life size, feet on the floor: measured, not assumed */
      const bb = new T.Box3().setFromObject(obj);
      const h = Math.max(0.01, bb.max.y - bb.min.y);
      const gs = c.group.scale.x || 1;
      const k = (RIG.height / h) / gs;
      obj.scale.setScalar(k);
      obj.position.set(0, -bb.min.y * k, 0);
      /* the body's yaw comes from the seat's own rotation plus the clip's 180 degree offset, so a
         desk turned 90 degrees (d-sec) or any future desk is right without a per-seat special case */
      const gw = new T.Quaternion(); c.group.getWorldQuaternion(gw);
      const gf = new T.Vector3(0, 0, 1).applyQuaternion(gw);
      const groupYaw = Math.atan2(gf.x, gf.z);
      obj.rotation.y = Math.PI + ((c.baseYaw || 0) - groupYaw);
      obj.traverse(m => {
        if (!m.isMesh) return;
        m.frustumCulled = false;
        m.castShadow = true; m.receiveShadow = true;
        const mn = (m.material && m.material.name) || '';
        const mat = m.material.clone();
        if (/head|face/i.test(mn) && hasPhoto && faces[key]) mat.map = faces[key];
        else if (mn.indexOf('_opacity') >= 0 && HAIR[key]) mat.color = new T.Color(HAIR[key][0], HAIR[key][1], HAIR[key][2]);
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
      ['core','sit','stand','walkA','walkB','armL','armR','torso','head'].forEach(k => { try { if (c[k]) c[k].visible = false; } catch(e){} });
      c.group.add(obj); c.__castBody = obj;
      const mx = new T.AnimationMixer(obj);
      const aW = mx.clipAction(walk.animations[0]);
      const aI = mx.clipAction(idle.animations[0]);
      const sitGltf = String(bodyFile).indexOf('female') === 0 ? sitF : sitM;
      const aS = sitGltf.animations[0] ? mx.clipAction(sitGltf.animations[0]) : null;
      [aW, aI, aS].forEach(a => { if (a){ a.play(); a.setEffectiveWeight(0); } });
      const st0 = c.state || '';
      /* A COUNTER IS NOT A CHAIR. The station state used to take the seated clip, which would have
         propped a sitting figure upright behind the counter; it takes the standing idle instead. */
      const seated0 = !!aS && (st0 === 'desk' || st0 === 'board' || st0 === '');
      if (seated0) aS.setEffectiveWeight(1); else if (st0 === 'walk') aW.setEffectiveWeight(1); else aI.setEffectiveWeight(1);
      mx.setTime(Math.random() * 2);
      mixers.push({ mx, aW, aI, aS, c, id, name, prim: prim, key: key, bodyFile: bodyFile, bb: { minY: bb.min.y, h: h } });
      RIG.placed.push(name + ':' + id);
      if (!RIG.mats) RIG.mats = [];
      obj.traverse(mm => { if (mm.isMesh) RIG.mats.push(((mm.material && mm.material.name) || '?') + (mm.material && mm.material.map ? '+' : '-')); });
      }
    }
    };
    await attachAll();
    /* SILENCE IS NOT AN ANSWER: a missing roster used to leave an empty office and one line in the
       page title that nobody reads. Say it on screen instead. */
    try {
      const lockEl = document.getElementById('lock');
      const onLock = !!(lockEl && lockEl.classList.contains('open'));
      /* the notice is for a roster that did not load, not for a role nobody has been hired into yet:
         the two counters are in the cast table before their rows exist, and that is not a fault */
      const missing = CAST.length - mixers.length;
      /* THE BAR NAMES THE ROSTER, SO ONLY A MISSING ROSTER MAY RAISE IT. It used to fire on a body
         count, which meant it could say «مش قادر أحمّل بيانات الموظفين» when the roster had loaded
         perfectly and a body had merely not attached. Silent is better than wrong. */
      if (!people.length && !onLock){
        const n = document.createElement('div');
        n.id = 'cast-notice';
        n.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:9998;'
          + 'background:rgba(226,86,74,.95);color:#fff;font:700 13px/1.6 system-ui,sans-serif;'
          + 'padding:10px 14px;border-radius:12px;max-width:88vw;text-align:center;direction:rtl';
        n.textContent = 'مش قادر أحمّل بيانات الموظفين — المكتب فاضي مؤقتًا. اسحب الصفحة لتحديثها.';
        document.body.appendChild(n);
        setTimeout(function(){ try { n.style.transition = 'opacity .6s'; n.style.opacity = '0'; } catch(e){} }, 9000);
      }
    } catch(e){}
    RIG.ready = true;
    RIG.diag = mixers.slice(0,3).map(m => ({ n:m.name, st:(m.c&&m.c.state)||'?', sit:!!m.aS,
      wS: m.aS? m.aS.getEffectiveWeight() : -1, wW: m.aW? m.aW.getEffectiveWeight() : -1,
      tracks: m.aS? m.aS.getClip().tracks.length : 0, dur: m.aS? m.aS.getClip().duration : -1 }));
    /* SETTLE EVERY SEATED BODY ONTO ITS CHAIR.
       The seated clips pose the legs but do not drop the root, so a body placed with its feet on
       the floor stands at seat height with the hips at ~1.02 m while the seat top is 0.426 m.
       Measure each body's own pelvis after one clip frame and lower it until the hip is on the seat.
       Measured per body, not assumed: the spread across the sixteen was 0.985 to 1.034. */
    const settleSeated = function(){
    try {
      const SEAT_TOP = 0.426;
      for (const m of mixers){
        const st = (m.c && m.c.state) || '';
        if (!(m.aS && (st === 'desk' || st === 'board' || st === ''))) continue;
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
    const tickMix = () => {
      const now = performance.now();
      for (const m of mixers){
        /* three states, not two: walking gets the walk clip, sitting gets the seated clip, and
           everything else gets the standing idle. Feeding a still figure the walk clip leaves it in
           the clip's first frame, which reads as a T-pose — that is what the open floor looked like. */
        const st = (m.c && m.c.state) || '';
        const walking = st === 'walk';
        const seated = !!m.aS && (st === 'desk' || st === 'board' || st === '');
        if (m.aW) m.aW.setEffectiveWeight(walking ? 1 : 0);
        if (m.aS) m.aS.setEffectiveWeight((!walking && seated) ? 1 : 0);
        if (m.aI) m.aI.setEffectiveWeight((!walking && !seated) ? 1 : 0);
        /* the app's own loop re-shows the primitive meshes every frame as it switches pose sets,
           so the hide has to happen after it, every frame, not once at placement */
        if (m.prim) for (let i = 0; i < m.prim.length; i++) m.prim[i].visible = false;
        m.mx.update(0.016);
      }
      requestAnimationFrame(tickMix);
    };
    tickMix();
  } catch (e){
    RIG.errors.push(String(e && e.message || e));
    try { console.error('cast failed', e); } catch(x){}
  }
})();
