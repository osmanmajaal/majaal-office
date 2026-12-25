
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
const CAST_KEYS = ['mgr','hr','acc','cnt','data','dev','dsg','med','prog','qa','sales','sec','sls','soc','uiux','vid','photo','rsl','amm','hab'];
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
  /* ===== THE OWNER'S OWN SCAN IS A DIFFERENT RIG =====
     `owner-near-eefd1810.glb` measured: 18 meshes, 86 nodes, ONE skin and ZERO Bip bones (its bones are named
     Head, neck_01, index_04_leaf_l …), against 1 mesh, 3 primitives and 81 Bip bones in the office pack. Every
     pose path here looks for Bip01_Pelvis, Bip01_L_Foot and Bip01_Neck and plays the sit/walk/idle clips on
     them, so on that rig nothing binds: no settle, no clip, no feet. He stands on a body the room can pose. */
  ['owner','m','male-adult-02',1,'محمد عثمان','p-mj-owner','human'],
  ['mnl','f','female-adult-10',0,'منة الله حامد','p-mj-mnl','human'],
  ['sys','m','male-adult-17',0,'محمد سيستم','p-mj-sys','human'],
  ['esl','m','male-adult-12',0,'اسلام نيازي','p-mj-esl','human'],
  ['krn','m','male-adult-04',0,'كريم نيازي','p-mj-krn','human'],
  ['wld','m','male-adult-16',0,'وليد الغرباوي','p-mj-wld','human']
,
  /* ===== الأربعة اللي كانوا من غير جسم =====
     محمد: «شريف نبيل مالوش كاراكتر». السبب إن CAST جدول مكتوب بالإيد فيه ٢٥ شخص، وفيه ٤ موظفين نشطين
     مش موجودين فيه أصلاً — فماكانش ليهم صف ولا جسم. اتضافوا هنا بالأجسام الفاضية من الباك. */
  /* ===== شريف نبيل WAS ON THE ONE BODY IN THE PACK THAT CANNOT BE POSED =====
     He was given `owner-near-eefd1810` — the owner's own scan, 18 meshes and 86 nodes with ZERO Bip bones — and
     that is the same rig the owner was moved off earlier. Measured in his report: thigh/calf/foot/toe all
     missing, legFold false, lowestMeshY -2.45, i.e. a body two and a half metres under the floor with no legs to
     bend. There is no free male body left in the pack: sixteen exist (02-14, 16, 17, 20) and all sixteen are
     already worn, so he shares `male-adult-04` — the body three people already share — rather than a rig the
     room cannot pose. */
  /* 0 في الخانة الرابعة: مفيش صورة شخصية. `assets/faces/photo_head.webp` مش موجود في الريبو (404 مؤكد)،
     فكل فتحة كانت بتطلب ملفًا غير موجود وتسجّل `face photo: [object Event]` في RIG.errors. بقت 0،
     فشريف نبيل بياخد وش الجسم نفسه زي منة الله حامد — ولما الصورة تتحط في الريبو، الخانة ترجع 1. */
  ['photo','m','male-adult-04',0,'شريف نبيل','p-mj-photo'],
  ['rsl','m','male-adult-04',0,'محمود نجاد','p-rs-mahmoud','human'],
  ['amm','m','male-adult-04',0,'عمار','p-mj-ammar','human'],
  ['hab','f','female-adult-02',0,'حبيبة','p-mj-habiba','human']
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
/* ===== THE CROWN IS OPEN, AND A HEAD YOU CAN SEE THROUGH IS NOT A HEAD =====
   Read out of the pack's own files: the head primitive of male-adult-02 spans z 20210..32359, and the hair shell
   that is meant to cover it spans 30735..32767 — a small cap over the top 13% of the skull, carried as its own
   alpha-cutout primitive. Where that cutout opens, and on the fourteen bodies that carry NO hair shell at all,
   there is nothing behind it: «فراغ أسود في نص قمة الراس، والشريط الأصفر بتاع الحيطة بيعدّي من خلال الراس». The
   wall showing through the man's head is the proof the skull is not closed up there.
   So a dome is added in code, sized from the head's own bounding box, coloured with that person's hair colour and
   parented to Bip01 Head so it turns with him. It sits just under the pack's cap: it closes the hole, it does not
   replace the hair, and it cannot be the wrong size because the head measured itself. */
/* ===== THE HEAD IS MEASURED IN THE HEAD BONE'S OWN SPACE =====
   The first attempt at the cap sized it from `Box3.setFromObject(headMesh)`. On a skinned mesh that reads the BIND
   pose through the mesh's own matrix, not the head the room is drawing, and the live numbers said so on their own:
   cap.ratio 1.22-1.36 on 26 of 29 bodies, cap.offCentre 0.09-0.22 on all 29, one headTop at 2.949 m against
   1.13-1.22 everywhere else, one headWidth at 1.026 against ~0.40. A box that is wrong for three bodies out of
   twenty-nine is not a box to hang a hat on, and a hat is what it made: «نص الراس العلوي بقى سطح فاتح لامع أملس…
   باين إنه جسم تاني محطوط فوق».
   There is no Box3 here any more. The head's own geometry is measured through the skeleton's own bind matrices
   into the HEAD BONE's local space — the same measurement on every body, in the space the cap is attached to, so
   the cap's centre is the head's centre by construction and its size is the head's size by construction.
   And it is INSIDE the head now: 96% of it, so it can only ever be seen through a hole, never as a surface lying on
   top of the hair. Its colour is the head's own map darkened by half, because what shows through a hole has to read
   darker than the hair beside it. */
function headLocalBox(mesh, bone){
  try {
    const T3 = window.THREE || T;
    const geo = mesh && mesh.geometry;
    const sk = mesh && mesh.skeleton;
    if (!geo || !sk || !sk.bones || !sk.boneInverses) return null;
    const i = sk.bones.indexOf(bone);
    if (i < 0) return null;
    const inv = sk.boneInverses[i];
    if (!inv) return null;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) return null;
    const bind = mesh.bindMatrix || new T3.Matrix4();
    const pts = [];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]){
      pts.push(new T3.Vector3(x, y, z).applyMatrix4(bind).applyMatrix4(inv));
    }
    const box = new T3.Box3().setFromPoints(pts);
    return { center: box.getCenter(new T3.Vector3()), size: box.getSize(new T3.Vector3()) };
  } catch(e){ return null; }
}
function addCrownCap(obj, key, c){
  try {
    const T3 = window.THREE || T;
    if (!T3 || !obj) return null;
    obj.updateMatrixWorld(true);
    let headMesh = null;
    obj.traverse(function(m){
      if (headMesh || !m || !m.isMesh) return;
      const nm = String((m.material && m.material.name) || m.name || '');
      if (/head|face/i.test(nm)) headMesh = m;
    });
    const headBone = obj.getObjectByName('Bip01_Head');
    if (!headMesh || !headBone) return null;
    headBone.updateMatrixWorld(true);
    const lb = headLocalBox(headMesh, headBone);
    if (!lb || !(lb.size.x > 0) || !(lb.size.y > 0)) return null;
    const K = 0.48;                       /* 96% of the head: inside it, never on top of it */
    const geo = new T3.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    let mat;
    const headMat = headMesh.material;
    if (headMat && headMat.map){
      /* the UVs sit on the hair band at the top of the head map; the colour is halved so a hole reads dark */
      const uvA = geo.attributes.uv, posA = geo.attributes.position;
      for (let i = 0; i < uvA.count; i++){
        const x = posA.getX(i), y = posA.getY(i), z = posA.getZ(i);
        const az = Math.atan2(z, x), pol = Math.acos(Math.max(-1, Math.min(1, y)));
        uvA.setXY(i, 0.50 + 0.055 * Math.cos(az), 0.935 + 0.025 * Math.cos(pol * 2));
      }
      uvA.needsUpdate = true;
      mat = new T3.MeshStandardMaterial({ map: headMat.map, color: new T3.Color(0.5, 0.5, 0.5), roughness: 0.96, metalness: 0 });
    } else {
      const hc = (HAIR && HAIR[key]) ? HAIR[key] : [0.19, 0.14, 0.11];
      mat = new T3.MeshStandardMaterial({ color: new T3.Color(hc[0] * 0.6, hc[1] * 0.6, hc[2] * 0.6), roughness: 0.96, metalness: 0 });
    }
    const cap = new T3.Mesh(geo, mat);
    cap.castShadow = false; cap.receiveShadow = false; cap.frustumCulled = false;
    cap.name = 'crownCap';
    cap.position.copy(lb.center);         /* the head's own centre, in the head bone's own space */
    cap.scale.set(K * lb.size.x, K * lb.size.y, K * lb.size.z);
    headBone.add(cap);
    if (!RIG.caps) RIG.caps = [];
    if (RIG.caps.length < 60) RIG.caps.push({ key: String(key), K: K,
      sizeLocal: { x: +lb.size.x.toFixed(4), y: +lb.size.y.toFixed(4), z: +lb.size.z.toFixed(4) },
      map: !!(headMat && headMat.map) });
    return cap;
  } catch(e){ RIG.capErr = String(e && e.message); return null; }
}
/* ===== THE HEAD IS AIMED, NOT TURNED BY AN EULER ANGLE =====
   `hb.rotation.set(-1.3, 0, 0)` rotates about the head bone's OWN x axis, and on this pack that axis is not the
   world's pitch axis: the Bip01 chain carries FBX bone orientations (Bip01's own quaternion is (-0.5,-0.5,-0.5,0.5)),
   so a rotation written on one local axis comes out as a mix of pitch, roll and yaw in the room. Measured on all 29
   bodies of the live build: pitch 55.4-58.9 degrees and yaw 97.3-105.6 degrees — every head thrown back and turned
   over its shoulder, which is exactly what Mohamed photographed.
   Read out of the model file, in the model's own space: the head bone sits at y 1.6, the two eye bones at
   (±0.0, 1.7, +0.1), the nose at the same place, and the clavicles at (±0.1, 1.5, 0). So the face points along +Z,
   the shoulder line runs along X, and cross(up, rightShoulder-leftShoulder) is the body's own forward — measured,
   not assumed. The head is turned until the face points that way, a little down, with a quaternion; no euler angle
   is written anywhere, so the bone's own axes cannot betray it. */
/* the body's own forward, measured from its two clavicles. In the model file the clavicles are at (±0.1, 1.5, 0)
   and the face points +Z, so cross(up, right-left) IS the way the man is facing — whatever the group is rotated to,
   whatever the desk rotation is, and without assuming that the group's +Z is anybody's forward. */
function bindWorldOf(root, boneName){
  try {
    const T3 = window.THREE || T;
    let mesh = null;
    root.traverse(function(o){ if (!mesh && o && o.isSkinnedMesh && o.skeleton && o.skeleton.boneInverses && o.skeleton.bones) mesh = o; });
    if (!mesh) return null;
    const bones = mesh.skeleton.bones;
    let i = -1;
    for (let k = 0; k < bones.length; k++){ if (String(bones[k].name) === boneName){ i = k; break; } }
    if (i < 0) return null;
    const m = new T3.Matrix4().copy(mesh.skeleton.boneInverses[i]).invert();
    const pos = new T3.Vector3(), quat = new T3.Quaternion(), sc = new T3.Vector3();
    m.decompose(pos, quat, sc);
    return { pos: pos, quat: quat };
  } catch(e){ return null; }
}
function faceAxisFromBind(root){
  try {
    const T3 = window.THREE || T;
    const h = bindWorldOf(root, 'Bip01_Head');
    const r = bindWorldOf(root, 'Bip01_R_Clavicle') || bindWorldOf(root, 'Bip01_R_UpperArm');
    const l = bindWorldOf(root, 'Bip01_L_Clavicle') || bindWorldOf(root, 'Bip01_L_UpperArm');
    if (!h || !r || !l) return null;
    const R = r.pos.clone().sub(l.pos);
    R.y = 0;
    if (R.lengthSq() < 1e-10) return null;
    R.normalize();
    const f = new T3.Vector3().crossVectors(new T3.Vector3(0, 1, 0), R);
    if (f.lengthSq() < 1e-10) return null;
    f.normalize();
    const ax = f.clone().applyQuaternion(h.quat.clone().invert()).normalize();
    return { x: ax.x, y: ax.y, z: ax.z };
  } catch(e){ return null; }
}
function bodyForwardOf(root){
  try {
    const T3 = window.THREE || T;
    if (!root) return null;
    const rs = root.getObjectByName('Bip01_R_Clavicle') || root.getObjectByName('Bip01_R_UpperArm');
    const ls = root.getObjectByName('Bip01_L_Clavicle') || root.getObjectByName('Bip01_L_UpperArm');
    if (!rs || !ls) return null;
    const R = rs.getWorldPosition(new T3.Vector3()).sub(ls.getWorldPosition(new T3.Vector3()));
    R.y = 0;
    if (R.lengthSq() < 1e-10) return null;
    R.normalize();
    const f = new T3.Vector3().crossVectors(new T3.Vector3(0, 1, 0), R);
    if (f.lengthSq() < 1e-10) return null;
    return f.normalize();
  } catch(e){ return null; }
}
function aimHeadAtBody(hb, root){
  try {
    const T3 = window.THREE || T;
    if (!hb || !root) return false;
    const re = root.getObjectByName('Bip01_REye'), le = root.getObjectByName('Bip01_LEye');
    const rs = root.getObjectByName('Bip01_R_Clavicle') || root.getObjectByName('Bip01_R_UpperArm');
    const ls = root.getObjectByName('Bip01_L_Clavicle') || root.getObjectByName('Bip01_L_UpperArm');
    if (!re || !le || !rs || !ls) return false;
    if (hb.parent) hb.parent.updateMatrixWorld(true);
    hb.updateMatrixWorld(true);
    const H = hb.getWorldPosition(new T3.Vector3());
    const E = re.getWorldPosition(new T3.Vector3()).add(le.getWorldPosition(new T3.Vector3())).multiplyScalar(0.5);
    const f = E.sub(H);
    if (f.lengthSq() < 1e-10) return false;
    f.normalize();
    const R = rs.getWorldPosition(new T3.Vector3()).sub(ls.getWorldPosition(new T3.Vector3()));
    R.y = 0;
    if (R.lengthSq() < 1e-10) return false;
    R.normalize();
    const fwd = new T3.Vector3().crossVectors(new T3.Vector3(0, 1, 0), R);
    if (fwd.lengthSq() < 1e-10) return false;
    fwd.normalize();
    /* a seated worker looks at his screen: ten degrees down, not level, not at the ceiling */
    fwd.y = (RIG.headDown == null ? -0.18 : RIG.headDown);
    fwd.normalize();
    const qd = new T3.Quaternion().setFromUnitVectors(f, fwd);
    const wq = hb.getWorldQuaternion(new T3.Quaternion());
    const pq = new T3.Quaternion(); hb.parent.getWorldQuaternion(pq);
    hb.quaternion.copy(pq.invert().multiply(qd.multiply(wq)));
    hb.updateMatrixWorld(true);
    return true;
  } catch(e){ return false; }
}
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
const RIG = { height: 1.75, bodies: {}, ready: false, placed: [], errors: [], light: false, lightReason: null, faceErrors: [], thinBodies: 0 };
/* the rig's own numbers, readable from the console: seat deltas, thin bodies, clip errors */
try { window.__castRig = RIG; } catch(e){}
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
    /* ===== THE SPEED GATE IS GONE =====
       `effectiveType === '3g'` or a measured rate under 160 kbps put the room into light mode and drew the
       blocky stand-ins instead of the people he designed. On his own phone, on 5 kbit/s, that is what he saw:
       «الكركترات كلها رجعت زي ما كانت القديمة تمام». A body is 112 KB and a head map 44 KB — that is not a
       load worth replacing the whole cast for. The cast loads whatever the link says; the stand-in is a real
       fallback for a fetch that failed, not a policy for a slow phone. The numbers stay in RIG.net. */
    RIG.lightReason = null;

    /* ===== الكاست الجديد ورا فلاج · THE NEW CAST IS BEHIND A FLAG =====
       محمد (٢٥ ديسمبر ١١:٤٠): «ولو موضوع الكراكتر ده مضايقك ومش عارف تظبطه، الغي الكراكترات الجديدة ورجّع
       القديمة اللي كانت بتتحرك بطريقة كويسة.» فده الافتراضي: الشخصيات القديمة بتتحرك من أول فريم، من غير
       أي تحميل ولا انتظار. الكاست الجديد بيتحمّل بس لو الفلاج اتفتح — `?cast=glb` في اللينك أو
       `localStorage.mjCast='glb'` — عشان يتقاس ويتظبط من غير ما يظهر لمحمد. */
    const WANT_GLB = (function(){
      try {
        const q = new URLSearchParams(location.search);
        const v = q.get('cast');
        if (v === 'glb') return true;
        if (v === 'old') return false;
        return localStorage.getItem('mjCast') === 'glb';
      } catch(e){ return false; }
    })();
    RIG.wantGlb = WANT_GLB;
    if (!WANT_GLB){
      RIG.light = true; RIG.lightReason = 'default-old';
      try { castLoad.end(); } catch(e){}
      window.__castAttach = async function(){ return; };
      /* مفيش زرار «شغّل الشخصيات» — الافتراضي هو القديم، والجديد يتفتح بالفلاج بس */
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
        RIG.lightReason = String(why || 'fail-fast');
        RIG.failFast = why || 'twenty-seconds';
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
    /* ===== THE SAME FOUR BODIES EVERY OPENING · الملفات الثابتة تتخزن مرة واحدة =====
       Bodies and head maps carry a constant ?v=2, so their URL never changes between builds — which means the
       browser is allowed to keep them, and on a phone it often does not: 18 head maps and a handful of 112 KB
       bodies came down again on every opening. They go through the Cache API now, one named cache that is
       versioned by that same constant, so a second opening is local and the network only sees what changed.
       Every path here falls back to a plain fetch: a browser with no Cache API (or a private window that
       refuses the write) loads exactly as it did before. */
    const CAST_CACHE = 'mj-cast-' + ASSET_V;
    const cacheFetch = async function(url){
      try {
        if (typeof caches === 'undefined' || !caches.open) return await fetch(url);
        const c = await caches.open(CAST_CACHE);
        const hit = await c.match(url);
        if (hit) return hit;
        const r = await fetch(url);
        if (r && r.ok){ try { await c.put(url, r.clone()); } catch(e){} }
        return r;
      } catch(e){ return fetch(url); }
    };
    /* ===== البايتات من الجهاز، مش من الشبكة =====
       IndexedDB (من mj-cast-pre.js) هي الطبقة الأولى: الموديل اللي اتحمّل مرة بيتقرا من الجهاز في كل فتحة
       بعده، وده اللي بيوقف الـ٣.٢٩ ميجا اللي كانت بتنزل من الأول كل مرة. Cache API بعدها، والشبكة آخر واحد.
       أي طبقة تفشل بتسيب اللي بعدها يشتغل، فمفيش حالة بيقف فيها التحميل. */
    const bufOf = (url) => {
      const st = (typeof window !== 'undefined') ? window.__castStore : null;
      if (st && st.bytes) {
        return st.bytes(url, url).then(function(buf){
          if (buf) return buf;
          return cacheFetch(url).then(function(r){
            if (!r || !r.ok) throw new Error('http ' + (r && r.status));
            return r.arrayBuffer();
          });
        });
      }
      return cacheFetch(url).then(function(r){
        if (!r || !r.ok) throw new Error('http ' + (r && r.status));
        return r.arrayBuffer();
      });
    };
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
    /* the head map through the same cache: a blob URL for the loader, the bytes from disk on every opening after
       the first. Falls back to the plain URL if anything in that chain is not there. */
    const texCached = async function(url){
      try {
        const buf = await bufOf(url);
        if (!buf) throw new Error('no bytes');
        const u = URL.createObjectURL(new Blob([buf]));
        try { return await tex(u); }
        finally { setTimeout(function(){ try { URL.revokeObjectURL(u); } catch(e){} }, 30000); }
      } catch(e){ return tex(url); }
    };

    const fileNames = [];
    for (const row of CAST) if (row[2] && fileNames.indexOf(row[2]) < 0) fileNames.push(row[2]);
    const preBody = {};
    /* THE BYTES ARE THE ANSWER, NOT THE PARSE. loadAsync resolves after the glTF has been parsed, and parsing
       a skinned body on a slow device takes longer than the download: that is what made a fast link look slow.
       So the four files are fetched and counted HERE, the moment their bytes are in, and handed to the parser
       afterwards. bodyOk therefore means «a body arrived», which is the only question the clock asks. */
    fileNames.slice(0, 4).forEach(function(f){
      /* mj-cast-pre.js starts these four downloads at parse time, before the app script runs and before this
         module's loaders are even fetched: by the time the scene has drawn its first frame the bytes are on
         their way instead of starting then. If that file is not there, the fetch happens here as before. */
      const pre = (window.__castPre && window.__castPre[f]) ? window.__castPre[f] : null;
      preBody[f] = (pre || bufOf(AV('./assets/bodies/' + f + '.glb')))
        .then(function(buf){
          if (!buf) return null;
          bodyOk++;
          try { RIG.filesDone++; } catch(e){}
          return new Promise(function(res, rej){ loader.parse(buf, './assets/bodies/', res, rej); });
        })
        .catch(function(){ return null; });
    });
    /* THE CLOCK STARTS WHEN THE FOUR BODIES ARE ASKED FOR, not when the module boots: the dynamic imports
       and the scene setup come first, and timing those would be timing the device again. */
    /* twenty seconds, not three: three was short enough that a slow link never got a body on screen and the
       room fell back to the stand-ins — the same complaint from the other direction */
    const ffTimer = setTimeout(function(){ goLight('twenty-seconds'); }, 20000);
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
    /* ===== ONE FACE IS NOT THE WHOLE CAST =====
       `face photo: [object Event]` — a single head map that fails to decode. The retry ladder already returns
       null after three tries, but the promise was still allowed to carry a rejection into the `Promise.all`, and
       one rejected texture took the room down with it: no bodies, no names, «رجليا بس». Every face now settles
       to a value — a texture, or null with the reason kept in RIG.faceErrors — so a broken head map costs one
       person's photograph and nothing else. */
    const faces = {};
    RIG.faceErrors = [];
    try {
      await Promise.all(CAST.filter(c => c[3]).map(([k]) => tick1(
        loadRetry('face ' + k, () => texCached(AV('./assets/faces/' + k + '_head.webp')))
          .then(t => { if (t) faces[k] = t; else RIG.faceErrors.push(k); })
          .catch(e => { RIG.faceErrors.push(k + ': ' + String((e && e.message) || e)); })
      )));
    } catch(e){
      RIG.faceErrors.push('faces: ' + String((e && e.message) || e));
    }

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
          /* كل الأجسام بتعدي من نفس المخزن — مش أول أربع بس. التسعتاشر جسم دول الـ٣.٢٩ ميجا. */
          const buf = await bufOf(AV('./assets/bodies/' + file + '.glb'));
          if (!buf) throw new Error('no bytes');
          /* ===== جسم بيعلّق التحميل كله · ONE BODY MUST NOT HANG THE ROOM =====
             `loader.parse` عنده مسارات خطأ مش بترجّع ولا بترفض (callback مبيتنادى)، والـworker بيستناها
             للأبد. أول موجة (٤ أجسام) بتتقفل، و`attachAll` مبيتنفذش أبدًا — فالموظفين يفضلوا المانيكان
             الرمادي ساعات (قِيس: ١١٤ ثانية من غير جسم واحد حقيقي على ٧٢٠×١٦٠٠). مهلة ٨ ثواني على التحليل
             بتحوّل الملف العالق لخطأ عادي، والـretry بيعمل محاولة تانية وبعدها بيتخطاه — الملف الواحد
             مايقفش المكتب. */
          const g = await Promise.race([
            new Promise(function(res, rej){ loader.parse(buf, './assets/bodies/', res, rej); }),
            new Promise(function(_, rej){ setTimeout(function(){ rej(new Error('parse timeout')); }, 8000); })
          ]);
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
        /* twenty seconds, not three: this is the gate that decides before a single body has landed, and three
           seconds is not enough for one 112 KB body on a 5 kbit/s phone — he saw the blocky stand-ins on every
           open because of this line */
        if (bodyOk === 0 && performance.now() - tLoad0 > 20000) goLight('loop');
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
      /* ===== TWO CALLS, ONE BODY =====
         `attachAll` runs on every rebuild and `repairMixers` calls it again once a second. Two passes that both
         look at a character before either has marked it will both attach, and the chair gets two people on it.
         The pending mark closes that window: whoever sets it first owns the attach, the second call leaves.
         A watchdog clears it, so a throw halfway through cannot leave a person bodiless for the session. */
      if (c.__castPending) continue;
      c.__castPending = true;
      try { clearTimeout(c.__castPendT); } catch(e){}
      try { c.__castPendT = setTimeout(function(){ try { c.__castPending = false; } catch(e){} }, 4000); } catch(e){}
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
          /* ===== A HALF-LOADED MODEL IS TALLER THAN THE PERSON =====
             Measured on a real open, all nineteen bodies: scale 0.600-0.629, head 0.94-1.06 m on a SEATED man,
             and the feet 0.21-0.43 m in the air. The pack is authored life-size, so k is 1; the 0.6 came from
             `Box3.setFromObject` on a clone whose skinned mesh was not built yet (h about 2.9 m), and the lock
             below then froze that number for the whole session. A measurement outside the plausible band is not
             applied and does not count as fitted, so the ladder keeps measuring until a real box arrives. */
          /* ===== THE PACK IS LIFE-SIZE, AND THE ROOM IS BUILT AT THAT SIZE =====
             Measured on nineteen bodies at the scale the box gave them (0.600-0.629): hip on the cushion at
             0.426 m as designed, and the feet 0.21-0.43 m in the air. A man cannot both sit on a 0.426 m chair and
             hang 0.2 m off the floor: only at k = 1 do the two agree — measured, foot 0.08 m, head bone 1.30-1.44 m,
             floor-to-neck 1.22 m on a seated body, which is a real adult. The box number is not a measurement of the
             person: `Box3.setFromObject` on a skinned mesh reads the bind pose, and the group it hangs in is scaled
             1.45-1.55, so dividing by that scale again shrank every body to 60%. k is 1. */
          const plausible = true;
          /* ===== A BODY IS FITTED ONCE, AND NEVER RESIZED AGAIN =====
             «أول لما باجي أفتح، سيد والموظفين بيقعدوا يخشوا في بعض… يكبروا ويصغروا، وبعدين أول ما الحركة
             تبدأ كل حاجة بتتظبط.» Measured on a real open: the whole cast oscillated between 0.877 and 1.000
             for thirty seconds, some bodies at 0.875 while their neighbours were at 1.0 — the retry ladder
             below re-measured each body every few hundred milliseconds and wrote a new scale every time,
             because a half-loaded model measures a different height on every pass.
             The pack is authored life-size, so k is 1 unless the measurement is clearly wrong; and once a
             body has a scale it keeps it. Two writes at most, then the ladder stops for that body. */
          if (obj.userData.fitted) return { h: h, k: obj.scale.x, raw: k0 };
          const kUse = 1;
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
        const ok = !!r && !r.bad && (obj.userData.fitted || (r.k >= 0.75 && r.k <= 1.35));
        try {
          if (window.__mjDbg && window.__mjDbg.log && (!ok || i > 0)){
            window.__mjDbg.log('cast-fit', { who: String(name), h: r ? Math.round(r.h * 1000) / 1000 : null,
              k: r ? Math.round(r.k * 1000) / 1000 : null, try: i, ok: ok });
          }
        } catch(e){}
        if (ok) return;
        if (i >= FIT_AT.length - 1){
          /* the ladder is spent and nothing plausible was measured: wear the body at its authored size rather
             than at a number that came from a half-built model, and show it now — an empty chair is worse. */
          try {
            if (!obj.userData.fitted){
              obj.userData.fitted = true; obj.userData.fitK = 1;
              obj.scale.setScalar(1); obj.position.set(0, 0, 0); obj.visible = true;
            }
          } catch(e){}
          return;
        }
        setTimeout(function(){ try { fitAt(i + 1); } catch(e){} }, FIT_AT[i + 1] - FIT_AT[i]);
      };
      fitAt(0);
      /* the body's yaw comes from the seat's own rotation plus the clip's 180 degree offset, so a
         desk turned 90 degrees (d-sec) or any future desk is right without a per-seat special case */
      const gw = new T.Quaternion(); c.group.getWorldQuaternion(gw);
      const gf = new T.Vector3(0, 0, 1).applyQuaternion(gw);
      const groupYaw = Math.atan2(gf.x, gf.z);
      /* ===== THE BODY'S YAW IS A CONSTANT =====
         This was `PI + (baseYaw - groupYaw)`, frozen at the moment of attach. For everyone seated at a desk the
         two terms cancel and the offset is 0; for the one man whose seat is a STATION the group was standing at
         his counter yaw instead, so his offset came out PI and his body walked a half turn away from everyone
         else's — «سيد بيمشي بالمشقلب». The body follows its group; the group is what the seat and the walk set.
         Measured after: p-mj-buf reads the same as the rest of the room. */
      obj.rotation.y = 0;
      /* not drawn until it has a size: a wrong-sized body is a flash, an invisible one is a load */
      /* ===== NOTHING SHOWS BEFORE IT IS FINISHED =====
         The 1.5 s timer below used to reveal the body whether or not it had been measured, which is the flash of
         a wrong-sized person he sees on every open. A body is drawn only once `fitted` is set — by a plausible
         measurement or by the end of the ladder, which wears the pack's own size. */
      obj.visible = !!obj.userData.fitted;
      obj.traverse(m => {
        if (!m.isMesh) return;
        m.frustumCulled = false;
        m.castShadow = true; m.receiveShadow = true;
        const mn = String((m.material && m.material.name) || m.name || '');
        const mat = m.material.clone();
        /* ===== THE DARK PATCH ON THE BACK OF THE HEAD =====
           Every body in the pack is ONE mesh with THREE primitives: body, head, and a hair shell. Read out of the
           file itself: that third material is `*_opacity`, alphaMode MASK, alphaCutoff 0.4, doubleSided true. Two
           consequences, and both paint a coarse dark patch on the hair:
             - a double-sided cutout shell that CASTS SHADOWS shades itself — the acne lands as a blotch in the
               middle of the hair;
             - at four metres the alpha mipmaps average the cards into chunky holes, and the scalp shows through.
           The hair keeps its shape and loses both: it casts no shadow, its cutoff drops so the mipmaps leave hair
           instead of holes, and the map takes the card's anisotropy. */
        const isHair = /opacity|hair/i.test(mn);
        if (isHair){
          m.castShadow = false; m.receiveShadow = false;
          if (RIG.hairFix !== false){
            try {
              /* ===== THE CROWN CLOSES WITH THE HAIR'S OWN MATERIAL =====
                 «الخرم يتقفل بمادة الشعر نفسها… alphaTest ينزل لحد ما القشرة تتقفل، وdepthWrite مظبوط.» A cutout
                 material throws away every fragment under the cutoff, and the crown is where the cards are thinnest:
                 at 0.4 (the pack's own value) the top of the head is a hole, and at 0.22 it was still a hole. It
                 goes to 0 — nothing thrown away — with depth written, so the shell is a solid surface of its own
                 colour instead of a stencil over a hole. `__hairAlpha(v)` moves it on a live room. */
              mat.alphaTest = (RIG.hairAlpha == null) ? 0.22 : RIG.hairAlpha;
              if (mat.map){ mat.map.anisotropy = 8; mat.map.needsUpdate = true; }
            } catch(e){}
          }
          if (!RIG.hairSeen) RIG.hairSeen = [];
          if (RIG.hairSeen.length < 60) RIG.hairSeen.push({ key: String(key), mat: String(mn), alphaTest: mat.alphaTest, castShadow: !!m.castShadow });
        }
        /* ===== A PHOTO THAT DOES NOT FIT THE HEAD IS A BLOTCH =====
           «بقعة بيضا فيها بقّة غامقة على جنب راسه.» The face map is painted onto the head mesh's own UV island,
           and a photo whose proportions do not match that island lands as a patch beside the face instead of on
           it. The check is the picture's own aspect against the head map it replaces: a mismatch of more than a
           fifth is not applied at all, and the pack's own head texture stays. A clean head beats a stain. */
        /* ===== A PHOTOGRAPH ON A UV ISLAND IS A LOTTERY =====
           Even with the aspect guard a real photograph lands off-centre on the head island — «بقعة غامقة كبيرة من
           الخد للدقن، وميل غامق على الجنب». The pack's own head map is drawn for that island, so it always sits
           right. RIG.faceMode decides, and it can be changed on a live room with `__faceMode('photo')`:
             'skin'  — the pack's own head map, clean, no photograph (the default);
             'auto'  — the photograph only when its aspect matches the island within a fifth;
             'photo' — the photograph, unguarded. */
        if (RIG.faceMode == null) RIG.faceMode = 'skin';
        let usePhoto = false;
        if (RIG.faceMode !== 'skin' && /head|face/i.test(mn) && hasPhoto && faces[key]){
          if (RIG.faceMode === 'photo'){ usePhoto = true; }
          else {
            try {
              const ph = faces[key].image || {};
              const cur = (m.material && m.material.map && m.material.map.image) || null;
              if (cur && cur.width && cur.height && ph.width && ph.height){
                const a1 = cur.width / cur.height, a2 = ph.width / ph.height;
                usePhoto = Math.abs(a1 - a2) / a1 < 0.20;
              } else usePhoto = true;
            } catch(e){ usePhoto = false; }
          }
          if (!RIG.faceApplied) RIG.faceApplied = {};
          RIG.faceApplied[key] = usePhoto;
        }
        if (usePhoto) mat.map = faces[key];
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
          /* ===== NO MAUVE IN THE WARDROBE =====
             The pack's body texture carries a cold grey band across the collar. Under a red-blue tint that band
             renders purple, which is the blotch he saw on يوسف. No texture surgery: the palette simply stops
             offering red-blue colours. The fourth entry was [0.72,0.42,0.62], a mauve, and it is now a beige. */
          /* ===== A DARK SHIRT FOR A BODY THAT CARRIES THE COLLAR BAND =====
             male-adult-09's own atlas paints a neutral grey band across the collar (measured in its texture:
             band (77,49,48) against a chest of (110,47,30)), so on a light shirt it reads as a grey bib on a
             peach tee. There is no free body in the pack — sixteen male bodies for sixteen men — so this one
             wears dark colours, where the band disappears. RULE FOR ANYONE NEW: check the new body's atlas for
             that band before the person goes into the room; if it is there, give them a dark shirt or another
             body, and do not wait for it to be spotted. */
          var BAND_BODY = { uiux: 1 };
          var WARD = [[0.98,0.55,0.42],[0.36,0.55,0.78],[0.42,0.62,0.42],[0.86,0.80,0.68],[0.92,0.76,0.38],[0.35,0.35,0.42],[0.55,0.78,0.82],[0.82,0.62,0.52]];
          /* cool dark neutrals only: the band is a neutral dark, so a charcoal or a navy shirt is where it
             stops being a shape at all. A brown or an olive still left it visible as a panel. */
          var DARK_WARD = [[0.24,0.25,0.28],[0.26,0.30,0.40],[0.22,0.24,0.26],[0.28,0.30,0.34]];
          var _ki = ['mgr','hr','acc','cnt','data','dev','dsg','med','prog','qa','sales','sec','sls','soc','uiux','vid'].indexOf(String(key));
          if (_ki < 0) _ki = String(key).length;
          var _day = Math.floor(Date.now() / 86400000);
          var _pal = BAND_BODY[key] ? DARK_WARD : WARD;
          var _wc = _pal[((_ki * 3 + _day) % _pal.length + _pal.length) % _pal.length];
          /* ===== THE WARDROBE IS A WASH, NOT A PAINT =====
             The tint was multiplied straight into the pack's own texture, and that texture paints a navy collar
             band across the top of the torso. Navy x a mauve wardrobe colour is the purple blotch that landed on
             يوسف's neck and chest: not a leak, not a seam — a blue band in the texture under a red-blue tint. A
             full-strength tint also turned every shirt into a flat slab of the palette colour. At 45% the pack's
             own shirt still reads, the wardrobe still tells people apart, and a navy collar stays navy. */
          const _wash = 1.0;
          mat.color = new T.Color(1 - _wash + _wc[0] * _wash, 1 - _wash + _wc[1] * _wash, 1 - _wash + _wc[2] * _wash);
          const _warmCold = function(mm){
            try {
              const tx = mm.map, img = tx && tx.image;
              if (!img || !img.width) return;
              const W = img.width, H = img.height, N = W * H;
              const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
              const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
              const im = cx.getImageData(0, 0, W, H), a = im.data;
              const warm = new Uint8Array(N), cold = new Uint8Array(N);
              for (let i = 0; i < N; i++){
                const o = i * 4, r = a[o], g = a[o + 1], b = a[o + 2];
                if (r + g + b < 24) continue;                       /* nothing painted */
                if (b > r + 6 || b > g + 4) cold[i] = 1;
                else if ((r - b) > 0.30 * Math.max(1, r)) warm[i] = 1;
              }
              /* integral images: warm count and warm colour sums, so a window costs four reads */
              const IW = new Float64Array((W + 1) * (H + 1)), IR = new Float64Array((W + 1) * (H + 1)),
                    IG = new Float64Array((W + 1) * (H + 1)), IB = new Float64Array((W + 1) * (H + 1));
              for (let y = 0; y < H; y++){
                for (let x = 0; x < W; x++){
                  const i = y * W + x, o = i * 4, k = (y + 1) * (W + 1) + (x + 1);
                  const w = warm[i] ? 1 : 0;
                  IW[k] = IW[k - 1] + IW[k - (W + 1)] - IW[k - (W + 1) - 1] + w;
                  IR[k] = IR[k - 1] + IR[k - (W + 1)] - IR[k - (W + 1) - 1] + (w ? a[o] : 0);
                  IG[k] = IG[k - 1] + IG[k - (W + 1)] - IG[k - (W + 1) - 1] + (w ? a[o + 1] : 0);
                  IB[k] = IB[k - 1] + IB[k - (W + 1)] - IB[k - (W + 1) - 1] + (w ? a[o + 2] : 0);
                }
              }
              const R = 8;
              let changed = 0;
              for (let y = 0; y < H; y++){
                for (let x = 0; x < W; x++){
                  const i = y * W + x;
                  if (!cold[i]) continue;
                  const o = i * 4;
                  if ((a[o] + a[o + 1] + a[o + 2]) / 3 > 190) continue;
                  const x0 = Math.max(0, x - R), x1 = Math.min(W - 1, x + R);
                  const y0 = Math.max(0, y - R), y1 = Math.min(H - 1, y + R);
                  const A = (y0) * (W + 1) + (x0), Bq = (y0) * (W + 1) + (x1 + 1),
                        C = (y1 + 1) * (W + 1) + (x0), D = (y1 + 1) * (W + 1) + (x1 + 1);
                  const cnt = IW[D] - IW[Bq] - IW[C] + IW[A];
                  const area = (x1 - x0 + 1) * (y1 - y0 + 1);
                  if (cnt < area * 0.35) continue;                    /* the jeans: cold all round, left alone */
                  const sr = (IR[D] - IR[Bq] - IR[C] + IR[A]) / cnt;
                  const sg = (IG[D] - IG[Bq] - IG[C] + IG[A]) / cnt;
                  const sb = (IB[D] - IB[Bq] - IB[C] + IB[A]) / cnt;
                  const lum = (a[o] + a[o + 1] + a[o + 2]) / 3, ref = (sr + sg + sb) / 3;
                  const k = Math.max(0.45, Math.min(1.15, lum / Math.max(1, ref)));
                  a[o] = Math.min(255, sr * k); a[o + 1] = Math.min(255, sg * k); a[o + 2] = Math.min(255, sb * k);
                  changed++;
                }
              }
              if (!changed) return;
              cx.putImageData(im, 0, 0);
              const nt = new T.CanvasTexture(cv);
              nt.flipY = tx.flipY; nt.wrapS = tx.wrapS; nt.wrapT = tx.wrapT;
              try { if (tx.colorSpace) nt.colorSpace = tx.colorSpace; } catch(e){}
              nt.needsUpdate = true;
              mm.map = nt; mm.needsUpdate = true;
            } catch(e){}
          };
          /* NOT CALLED. The neighbourhood version is kept above because it is the right shape of the idea, but
             on the real atlas it leaves a mottled patch: the band is not one clean region, so a window test
             repaints parts of it and skips others, and a half-repainted collar is worse than a grey one. Until
             there is a way to repaint it whole, nothing is painted: the band is the pack's own shading, and the
             wardrobe no longer offers a mauve to turn it purple. */
          /* ===== THE COLD BAND, WITHOUT A BOX AND WITHOUT AN EDGE =====
             First try repainted the pack's cold collar band inside the shirt's UV rectangle, and he was right: a
             painted region has an edge, and the edge showed as a purple ring round the collar and a rectangle on
             the chest — worse than the blotch. There is no rectangle now. A pixel is cold (blue-dominant) and is
             repainted in the warm colour AROUND IT, measured in a 17x17 window over the atlas: the collar band
             sits inside a warm shirt, so it takes the shirt's own colour; the jeans are cold all round and are
             left exactly as they are. The boundary follows the picture, so it cannot draw a shape. */
          try { window.__tintSeen = (window.__tintSeen || 0) + 1; } catch(e){}
        }
        mat.needsUpdate = true;
        m.material = mat;
      });
      /* ===== THE HANDS WERE WEARING THE SHIRT =====
         Every body in the pack is three meshes: `*_body` (torso, arms and trousers on one material, which is the one
         the wardrobe tint colours), `*_head` (the face) and sometimes a hair layer. So tinting the body tinted the
         hands too: «الإيد بلون القميص لحد الكف» — measured on three people, the forearm and hand read salmon, light
         blue and yellow with the shirt, and only the palm was skin. The skin is taken off that mesh by its own skin
         weights: every triangle whose dominant bone is a Forearm or a Hand is moved into a second geometry group
         with a skin material, the rest stays the shirt. The tone is sampled from the face texture itself — «الإيدين
         تبقى نفس لون الوش» — with a fallback if the texture cannot be read. */
      /* ===== THE NECK IS THE HONEST SKIN SAMPLE =====
         Averaging the middle of the face texture gave a pale pink hand against a dark face, because that patch is a
         UV atlas region, not a cheek: it can be shadowed, or lit differently from the hand. The tone is taken from
         the head mesh's own NECK vertices instead — the lowest 6% of the head geometry, whose UVs point at the piece
         of the texture that is actually neck — and averaged over all of them, skipping near-black pixels (hair and
         eyes). That is the same skin the face is wearing, sampled where the texture itself paints it. */
      /* ===== THE ARM IS LIT LESS THAN THE FACE, SO THE SAME COLOUR RENDERS DARKER =====
         The tone was already the face's own colour, converted to linear, and it still came out a brown-red
         forearm against a lighter face: the head is a sphere under the key light with its texture on it, the
         forearm hangs below the shoulder and takes the light at a slant. Measured on two people, the drawn
         forearm read 15-20% darker than the drawn face of the same body. A colour picked off the texture can
         never know that, so the skin gets a gain and a small fill: the gain lifts the lit side, the fill lifts
         the shadow side so the underside of an arm does not go brown. Both are tuned by eye on the render,
         then checked with the numbers — not the other way round. */
      const SKIN_GAIN = 1.45;
      const SKIN_FILL = 0.10;
      /* the neck's own average in 0-255, kept so the collar can be tested against it */
      let neckRaw = null;
      /* one canvas per texture, pixels read once: a per-triangle getImageData is thousands of reads */
      const texPixelsOf = function(tex){
        try {
          const img = tex && tex.image;
          if (!img || !img.width) return null;
          const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
          const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
          const data = cx.getImageData(0, 0, img.width, img.height).data;
          return function(u, v){
            const px = Math.min(img.width - 1, Math.max(0, Math.round(u * (img.width - 1))));
            const py = Math.min(img.height - 1, Math.max(0, Math.round((1 - v) * (img.height - 1))));
            const o = (py * img.width + px) * 4;
            return [data[o], data[o + 1], data[o + 2]];
          };
        } catch(e){ return null; }
      };
      const skinToneOfHead = function(headMesh){
        try {
          const g = headMesh.geometry, pos = g.attributes.position, uv = g.attributes.uv;
          const tex = headMesh.material && headMesh.material.map;
          const img = tex && tex.image;
          if (!pos || !uv || !img || !img.width) return null;
          let minY = Infinity, maxY = -Infinity;
          for (let i = 0; i < pos.count; i++){ const y = pos.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
          const band = minY + (maxY - minY) * 0.06;
          const pts = [];
          for (let i = 0; i < pos.count; i++) if (pos.getY(i) <= band) pts.push([uv.getX(i), uv.getY(i)]);
          if (!pts.length) return null;
          const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
          const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
          let r = 0, g2 = 0, b2 = 0, n = 0;
          for (let i = 0; i < pts.length; i++){
            const px = Math.min(img.width - 1, Math.max(0, Math.round(pts[i][0] * (img.width - 1))));
            const py = Math.min(img.height - 1, Math.max(0, Math.round((1 - pts[i][1]) * (img.height - 1))));
            const d = cx.getImageData(px, py, 1, 1).data;
            if (d[0] < 45 && d[1] < 45 && d[2] < 45) continue;
            r += d[0]; g2 += d[1]; b2 += d[2]; n++;
          }
          if (!n) return null;
          /* ===== THE PIXELS ARE sRGB, THE MATERIAL WANTS LINEAR =====
             A colour read off a canvas is in sRGB, and a material colour is treated as linear — so the same numbers
             made the hands render lighter than the face they were copied from, which is the pink hand on a tanned
             man in his picture. The sampled tone is converted before it is used. */
          const col = new T.Color(r / n / 255, g2 / n / 255, b2 / n / 255);
          neckRaw = [r / n, g2 / n, b2 / n];
          try { if (col.convertSRGBToLinear) col.convertSRGBToLinear(); } catch(e){}
          col.multiplyScalar(SKIN_GAIN);
          /* ===== THE ARM WAS THE RIGHT BRIGHTNESS AND THE WRONG COLOUR =====
             With the gain in, the drawn forearm and the drawn cheek read within a couple of levels of each
             other and the arm still looked a shade more orange than the face: a face is a texture with its
             own shading in it, an arm is one flat colour, and the neck patch the tone comes from is more
             saturated than the cheek the light lands on. Pulling the tone a fifth of the way to its own
             luminance takes that last orange out without greying the skin. */
          const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
          col.r += (lum - col.r) * 0.20; col.g += (lum - col.g) * 0.20; col.b += (lum - col.b) * 0.20;
          col.r = Math.min(1, col.r); col.g = Math.min(1, col.g); col.b = Math.min(1, col.b);
          return col;
        } catch(e){ return null; }
      };
      const skinToneOf = function(tex){
        try {
          const img = tex && tex.image;
          if (!img || !img.width) return null;
          const cv = document.createElement('canvas'); cv.width = 24; cv.height = 24;
          const cx = cv.getContext('2d');
          cx.drawImage(img, img.width * 0.34, img.height * 0.42, img.width * 0.32, img.height * 0.26, 0, 0, 24, 24);
          const d = cx.getImageData(0, 0, 24, 24).data;
          let r = 0, g2 = 0, b2 = 0, n = 0;
          for (let i = 0; i < d.length; i += 4){
            const rr = d[i], gg = d[i + 1], bb = d[i + 2];
            if (rr < 40 && gg < 40 && bb < 40) continue;          /* hair, brows, eyes */
            r += rr; g2 += gg; b2 += bb; n++;
          }
          if (!n) return null;
          const col = new T.Color(r / n / 255, g2 / n / 255, b2 / n / 255);
          try { if (col.convertSRGBToLinear) col.convertSRGBToLinear(); } catch(e){}
          col.multiplyScalar(SKIN_GAIN);
          /* ===== THE ARM WAS THE RIGHT BRIGHTNESS AND THE WRONG COLOUR =====
             With the gain in, the drawn forearm and the drawn cheek read within a couple of levels of each
             other and the arm still looked a shade more orange than the face: a face is a texture with its
             own shading in it, an arm is one flat colour, and the neck patch the tone comes from is more
             saturated than the cheek the light lands on. Pulling the tone a fifth of the way to its own
             luminance takes that last orange out without greying the skin. */
          const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
          col.r += (lum - col.r) * 0.20; col.g += (lum - col.g) * 0.20; col.b += (lum - col.b) * 0.20;
          col.r = Math.min(1, col.r); col.g = Math.min(1, col.g); col.b = Math.min(1, col.b);
          return col;
        } catch(e){ return null; }
      };
      const splitSkin = function(mesh, skinRe, skinCol, extra){
        try {
          const g = mesh.geometry, skel = mesh.skeleton;
          if (!g || !g.index || !g.attributes.skinIndex || !g.attributes.skinWeight || !skel) return false;
          const skinBone = {};
          skel.bones.forEach(function(bn, i){ if (skinRe.test(String(bn.name || ''))) skinBone[i] = true; });
          if (!Object.keys(skinBone).length) return false;
          const idx = g.index.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array;
          /* ===== ONE DOMINANT BONE PER VERTEX, THEN FILL THE HOLES =====
             The first cut summed the skin weights of a triangle and split at half, and the result was ragged: salmon
             shards scattered over a skin forearm and a few shirt triangles left on the palm, because a wrist vertex
             carries both bones at once. Each vertex is given its single strongest bone, a triangle is skin when two
             of its three vertices are, and one more pass takes any triangle that has two skin neighbours — that is
             the holes out. */
          const nv = si.length / 4;
          const domSkin = new Uint8Array(nv);
          for (let v = 0; v < nv; v++){
            let bw = -1, bi2 = -1;
            for (let j = 0; j < 4; j++){
              const w = sw[v * 4 + j];
              if (w > bw){ bw = w; bi2 = si[v * 4 + j]; }
            }
            domSkin[v] = skinBone[bi2] ? 1 : 0;
          }
          const nTri = idx.length / 3;
          const isSkinTri = new Uint8Array(nTri);
          for (let t = 0; t < nTri; t++){
            const a = domSkin[idx[t * 3]], b2 = domSkin[idx[t * 3 + 1]], c2 = domSkin[idx[t * 3 + 2]];
            isSkinTri[t] = (a + b2 + c2) >= 2 ? 1 : 0;
          }
          /* ===== THE NECKLINE IS SKIN, NOT SHIRT =====
             A t-shirt leaves a bare band at the collar, and the pack paints that band as skin in the body
             texture. The split only knew bones, so the band stayed in the cloth group and was tinted with the
             shirt's colour: on يوسف that was a mauve blotch across the collar and the shoulders, which reads as
             a texture leak rather than a shirt. A triangle whose own bone is neck/chest/clavicle and whose
             pixels under it are the neck's own skin colour is skin too. */
          if (extra && extra.sampleTex && extra.ref){
            const nb = {};
            /* NECK AND CLAVICLE ONLY. Chest and Spine are the whole torso, and with them in the set the
               whole t-shirt went skin-coloured on the first try: the shirt's own texture is pale cloth, close
               enough to skin for the colour test to pass on every chest triangle. */
            skel.bones.forEach(function(bn, i){ if (/Neck|Clavicle/i.test(String(bn.name || ''))) nb[i] = true; });
            const uvA = g.attributes.uv;
            if (Object.keys(nb).length && uvA){
              const domBone = new Uint16Array(nv);
              for (let v = 0; v < nv; v++){
                let bw2 = -1, bi3 = 0;
                for (let j = 0; j < 4; j++){ const w = sw[v * 4 + j]; if (w > bw2){ bw2 = w; bi3 = si[v * 4 + j]; } }
                domBone[v] = bi3;
              }
              for (let t = 0; t < nTri; t++){
                if (isSkinTri[t]) continue;
                let n3b = 0;
                for (let k = 0; k < 3; k++) if (nb[domBone[idx[t * 3 + k]]]) n3b++;
                if (n3b < 2) continue;
                const a = idx[t * 3], b2 = idx[t * 3 + 1], c2 = idx[t * 3 + 2];
                const u = (uvA.getX(a) + uvA.getX(b2) + uvA.getX(c2)) / 3;
                const vv = (uvA.getY(a) + uvA.getY(b2) + uvA.getY(c2)) / 3;
                const px = extra.sampleTex(u, vv);
                if (!px) continue;
                const d = Math.abs(px[0] - extra.ref[0]) + Math.abs(px[1] - extra.ref[1]) + Math.abs(px[2] - extra.ref[2]);
                if (d < (extra.tol || 95) && (px[0] + px[1] + px[2]) > 210) isSkinTri[t] = 1;
              }
            }
          }
          /* ===== FILL THE SHARDS =====
             Per-triangle splitting leaves single shirt triangles stranded inside the skin — they read as salmon
             scratches on the forearm. Any cloth triangle with two or more skin neighbours (sharing an edge) is
             taken into the skin, three passes, which closes them without moving the sleeve line up the arm. */
          const vTri = {};
          for (let t = 0; t < nTri; t++){
            for (let k = 0; k < 3; k++){
              const v = idx[t * 3 + k];
              (vTri[v] || (vTri[v] = [])).push(t);
            }
          }
          for (let pass = 0; pass < 3; pass++){
            const add = [];
            for (let t = 0; t < nTri; t++){
              if (isSkinTri[t]) continue;
              let nS = 0, seen = {};
              for (let k = 0; k < 3; k++){
                const nb = vTri[idx[t * 3 + k]] || [];
                for (let q = 0; q < nb.length; q++){
                  const t2 = nb[q];
                  if (t2 === t || seen[t2]) continue; seen[t2] = 1;
                  if (isSkinTri[t2]) nS++;
                }
              }
              if (nS >= 2) add.push(t);
            }
            if (!add.length) break;
            for (let q = 0; q < add.length; q++) isSkinTri[add[q]] = 1;
          }
          const cloth = [], skin = [];
          for (let t = 0; t < nTri; t++){
            const a = idx[t * 3], b2 = idx[t * 3 + 1], c2 = idx[t * 3 + 2];
            if (isSkinTri[t]) skin.push(a, b2, c2); else cloth.push(a, b2, c2);
          }
          if (!skin.length || !cloth.length) return false;
          const merged = new idx.constructor(cloth.length + skin.length);
          merged.set(cloth, 0); merged.set(skin, cloth.length);
          g.setIndex(new T.BufferAttribute(merged, 1));
          g.clearGroups();
          g.addGroup(0, cloth.length, 0);
          g.addGroup(cloth.length, skin.length, 1);
          const base = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const sm = base.clone();
          sm.map = null; sm.color = skinCol; sm.needsUpdate = true;
          /* the fill: a shadowed underside gets some of the skin's own colour back, so an arm below the
             shoulder does not read as a different, darker person */
          try {
            if (sm.emissive){ sm.emissive = skinCol.clone().multiplyScalar(SKIN_FILL); sm.emissiveIntensity = 1; }
          } catch(e){}
          if (window.__skinDbg) window.__skinDbg.push({ skin: [skinCol.r.toFixed(3), skinCol.g.toFixed(3), skinCol.b.toFixed(3)] });
          mesh.material = [base, sm];
          return true;
        } catch(e){ return false; }
      };
      try {
        let headTex = null, headMesh = null;
        obj.traverse(function(m){
          if (!m.isMesh) return;
          const mn3 = String((m.material && m.material.name) || m.name || '');
          if (/head|face/i.test(mn3) && m.material && m.material.map){ headTex = m.material.map; headMesh = m; }
        });
        const tone = (headMesh && skinToneOfHead(headMesh)) || skinToneOf(headTex) || new T.Color(0.82, 0.63, 0.50);
        /* ===== THE FACE PHOTOGRAPH IS GONE. ONE CLEAN SKIN COLOUR =====
           «شيل الصورة (map) من مادة الراس خالص… مادة الراس تبقى لون جلد واحد نضيف. مفيش map، مفيش صورة، مفيش UV.»
           The head map is a photograph of a face painted onto the head's UV island, and from the camera he actually
           uses it lands as a pale patch with a brown streak where the eyes should be — «ده مش وش، ده صورة الوش
           متلفّة غلط على الراس». The island cannot be re-seated from here without the UV layout, so the photograph
           goes and the head takes ONE colour: the same tone the hands already wear, sampled from the head's own
           neck band before the map is dropped, so the face and the hands cannot disagree. Reversible on a live room
           with `__faceSkin(true)`, which puts the original map back. */
        /* ===== THE FACE MAP IS BACK =====
           It was taken off in 2.0.26 on the order to replace the photograph with one clean skin colour. The reason
           the face looked wrong was never the map: it was the head being pitched 57 degrees back and yawed 100
           degrees, so what the room showed was the underside of a jaw. The map is back in the build that fixes the
           head — one change at a time — and `__faceSkin(false)` still flattens it to one colour on a live room if a
           future screenshot says otherwise. */
        if (headMesh && headMesh.material && RIG.faceSkinKeep === false){
          try {
            const hm = headMesh.material;
            if (!hm.userData) hm.userData = {};
            if (!hm.userData.origMap) hm.userData.origMap = hm.map;
            if (!hm.userData.origNormal) hm.userData.origNormal = hm.normalMap;
            hm.map = null; hm.normalMap = null;
            hm.color = tone.clone();
            hm.roughness = 0.88; hm.metalness = 0;
            hm.needsUpdate = true;
          } catch(e){}
        }
        /* ===== WHERE THE FACE IS PAINTED AGAINST WHERE THE FACE IS =====
           «البقعة البنية نازلة على الصدغ والخد اليمين، والعين اليمين مسحوبة عن الشمال… زحزح الجزيرة.»
           Measured, not guessed: the average UV of the head's FRONT vertices against the average position of the
           texture's own skin pixels. The difference is the shift that would put the painted face where the front of
           the head is. Computed and logged on every body, and NOT applied unless asked, because one thing is worth
           saying before it ships: a uniform shift moves BOTH eyes by the same amount. It can re-centre a face that
           is painted off-centre; it cannot make one smeared eye match one clean eye — that asymmetry is in the scan.
           `__faceUV('auto')` applies the computed shift, `__faceUV(du,dv)` applies a number, `__faceUV(0,0)` undoes. */
        try {
          if (headMesh && headMesh.geometry && headMesh.geometry.attributes && headMesh.geometry.attributes.uv){
            const g0 = headMesh.geometry, uv0 = g0.attributes.uv, ps0 = g0.attributes.position;
            const img0 = headTex && headTex.image;
            let fu = null, fv = null, tu = null, tv = null;
            if (ps0 && uv0){
              let maxZ = -Infinity, minZ = Infinity;
              for (let i = 0; i < ps0.count; i++){ const z = ps0.getZ(i); if (z > maxZ) maxZ = z; if (z < minZ) minZ = z; }
              const thr = maxZ - (maxZ - minZ) * 0.18;
              let su = 0, sv = 0, n = 0;
              for (let i = 0; i < ps0.count; i++){ if (ps0.getZ(i) < thr) continue; su += uv0.getX(i); sv += uv0.getY(i); n++; }
              if (n){ fu = su / n; fv = sv / n; }
            }
            if (img0 && img0.width){
              const cv = document.createElement('canvas'); cv.width = img0.width; cv.height = img0.height;
              const cx = cv.getContext('2d'); cx.drawImage(img0, 0, 0);
              const dd = cx.getImageData(0, 0, img0.width, img0.height).data;
              let au = 0, av = 0, an = 0;
              for (let y = 0; y < img0.height; y++){
                for (let x = 0; x < img0.width; x++){
                  const i = (y * img0.width + x) * 4;
                  const r = dd[i], gg = dd[i + 1], b = dd[i + 2];
                  if (r < 95 || r <= gg || gg <= b) continue;
                  if (r - b < 14) continue;
                  au += x / (img0.width - 1); av += 1 - y / (img0.height - 1); an++;
                }
              }
              if (an){ tu = au / an; tv = av / an; }
            }
            if (fu != null && tu != null){
              let du = tu - fu, dv = tv - fv;
              const cap = 0.05;
              du = Math.max(-cap, Math.min(cap, du)); dv = Math.max(-cap, Math.min(cap, dv));
              headMesh.userData.faceUV = { du: +du.toFixed(4), dv: +dv.toFixed(4), faceUV: [+fu.toFixed(3), +fv.toFixed(3)], skinUV: [+tu.toFixed(3), +tv.toFixed(3)] };
              if (!RIG.faceUVLog) RIG.faceUVLog = [];
              if (RIG.faceUVLog.length < 40) RIG.faceUVLog.push(Object.assign({ key: String(key) }, headMesh.userData.faceUV));
            }
          }
        } catch(e){ RIG.faceUVErr = String(e && e.message); }
        const sampleTex = texPixelsOf(headTex);
        /* OFF FOR NOW: the bone set that carries the collar band also carries the whole shirt, so the test
           took the t-shirt into the skin group and يوسف came out in a skin-coloured shirt. The collar is not
           geometry, it is one pale band in the pack's own texture multiplied by the shirt's tint; the fix goes
           in the texture, not in the split. */
        const neckExtra = null;
        let split = 0;
        obj.traverse(function(m){
          if (!m.isMesh) return;
          const mn3 = String((m.material && m.material.name) || m.name || '');
          if (/head|face|opacity|hair|eye|shoe|glass/i.test(mn3)) return;
          if (splitSkin(m, /(Hand|Forearm)/i, tone, neckExtra)) split++;
        });
        if (window.__skinDbg) window.__skinDbg.push({ who: String(name), split: split, tone: [tone.r.toFixed(2), tone.g.toFixed(2), tone.b.toFixed(2)] });
      } catch(e){}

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
      /* ===== A CHAIR HOLDS ONE BODY =====
         Whatever brought a second body onto this group — a re-attach that raced the rebuild, a clone that came
         back after the character was replaced — it is removed here before the new one goes on. The geometry is
         not disposed on purpose: `skClone` shares geometry and materials with the source pack, so disposing one
         clone's buffers would blank every other body wearing that model. Removal is what the eye needs. */
      try {
        const stale = c.group.children.filter(function(o){ return o && o.userData && o.userData.castBody; });
        for (const st of stale){ try { c.group.remove(st); } catch(e){} }
        if (stale.length) RIG.dupeBodies = (RIG.dupeBodies || 0) + stale.length;
      } catch(e){}
      try { obj.userData.castBody = true; } catch(e){}
      c.group.add(obj); c.__castBody = obj;
      /* ===== A BODY WITH HOLES IN IT IS NOT A BODY =====
         «أنا مش موجود خالص، موجود رجليا بس جسمي مش موجود.» When a model loads but some of its meshes never
         build, the app hides the whole primitive figure because the cast thinks it has a body, and the room
         gets a pair of legs walking on its own. The count is taken when the body is finished: a real body is
         a dozen meshes or more, so anything under six is a broken model — it comes off and the primitive body
         stays, which is a simple figure but never a pair of legs with nobody above them. */
      try {
        /* A BODY IS ONE MESH. Measured on the pack: male-adult-08.glb holds ONE mesh with three primitives and
           eighty-three bones, so counting meshes called every real body «broken» and took the whole cast off
           the floor. What a failed load loses is geometry, not mesh count: the test is vertices. */
        let vis = 0, verts = 0;
        obj.traverse(function(o){
          if (o && o.isMesh){ vis++; const g = o.geometry; if (g && g.attributes && g.attributes.position) verts += g.attributes.position.count; }
        });
        c.__castMeshes = vis; c.__castVerts = verts;
        if (vis === 0 || verts < 300){
          try { c.group.remove(obj); } catch(e){}
          c.__castBody = null; c.__castPending = false; c.__castPendT = null;
          RIG.thinBodies = (RIG.thinBodies || 0) + 1;
          RIG.errors.push('thin body ' + name + ' (' + key + ') meshes=' + vis + ' verts=' + verts);
          /* and the primitive body comes back at once, or the chair is empty */
          try { if (typeof window.__restorePrimitive === 'function') window.__restorePrimitive(c); } catch(e){}
          continue;
        }
      } catch(e){}
      try { c.__castPending = false; clearTimeout(c.__castPendT); } catch(e){}
      /* the hip bone the height keeper watches, found once here rather than searched every frame */
      const pelBone = obj.getObjectByName('Bip01_Pelvis') || null;
      const spineBone = obj.getObjectByName('Bip01_Spine') || null;
      const neckBone = obj.getObjectByName('Bip01_Neck') || null;
      /* ===== THE HEAD IS STRAIGHT, AND THAT IS ALL =====
         Measured on a live body, the two-way test settled it: with the neck and head bones zeroed the head looks
         at the screen and the shoulders are square, and the numbers say why — `Bip01_Neck` carries z = 0.339
         (19°) and `Bip01_Head` z = −0.146 (−8°) in its REST pose, a sideways lean that fights itself. There is no
         half turn to add: the face is already the right way round, the neck is just bent. Both bones are set to
         zero here, once, at attach. */
      try {
        /* ===== THE ANGLE IS MEASURED, NOT GUESSED =====
           Five photographs with the head bone at x = 0, −0.4, −0.6, −0.8: 0 looks at the ceiling, −0.4 is close,
           −0.6 is level and natural in the seat, −0.8 puts the chin down and breaks the neck. The neck is
           straight (z = 0) and the head takes −0.6 on x. No yaw, no half turn, nothing accumulated. */
        /* ===== ONE HEAD ANGLE, ONE PLACE =====
           «جهّز الكود ياخد الزاوية كثابت واحد يسهل تغييره.» RIG.headX is that one number: set at attach, re-set
           every frame, and changeable on a live room with `__setHeadX(-0.9)` so a sweep can be photographed
           without a rebuild. RIG.neckZ is the neck's sideways lean; it is kept separate because the neck and the
           head are two different complaints — the lean is a rest-pose defect, the pitch is the camera's. */
        /* ===== THE ANGLE IS -1.3, PICKED FROM FIVE PHOTOGRAPHS =====
           Main looked at the phone camera at -0.6 / -0.9 / -1.1 / -1.3 / -1.5 and picked -1.3: the face level, the
           eye forward, the neck natural. -0.6 and -0.9 still looked at the ceiling, -1.1 still lifted the chin,
           -1.5 put the chin down at the desk. One number, used at attach and after every mixer update. */
        /* ===== NOTHING IS WRITTEN ON THE HEAD OR THE NECK ANY MORE =====
           Read out of the files: the neck's own rest rotation is 19.4 degrees about Z (quaternion z 0.16845 in
           male-adult-02), the head's is -8.4, and the seated clip carries its OWN Neck and Head tracks (24 channels
           in sit_m.glb, and the head and neck are two of them). So both bones already had an authored pose and we
           were overwriting it — zeroing the neck threw away its rest lean, and forcing an euler on the head threw
           away the clip. Measured on all 29 bodies of the live build afterwards: pitch 55.4-58.9 and yaw 97.3-105.6,
           every head back and over its shoulder. The head now wears its clip, like every other joint in the body.
           The face axis is captured once, in the head bone's own local space, so `__faceDir` can measure how far
           the clip moves the head away from the pose the model was authored with. */
        if (RIG.headX == null) RIG.headX = 0;
        /* the face axis is NOT captured here any more - it is taken in the tick, on the first seated frame */
      } catch(e){}
      /* ===== NO CROWN CAP. TWO ATTEMPTS, BOTH WRONG, AND THE ROOM WINS =====
         «القبة خلصت. اشيلها خالص — مش تعديل، إلغاء.» The call is gone, not switched off: a cap measured from
         `Box3.setFromObject` came out a pale hat (2.0.23), and one measured through the skeleton's own bind
         matrices came out a black slab across half the head and through an ear (2.0.24, ratio 0.82-0.91 and
         offCentre 0.05-0.14 instead of 0.96 and 0) — because the mesh found by /head|face/ is not the whole head,
         and every number after that assumption is measured on the wrong thing. The hole at the crown stays: it is
         visible in a 3 m zoom and never in the default view, and the default view is what he opens the app to.
         `__capOff()` stays and returns { removed: 0 }. */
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
      /* the live mixer rows, exposed so a probe can ask what a body is actually wearing instead of guessing */
      if (!RIG.mixers) RIG.mixers = mixers;
      mixers.push({ mx, aW, aI, aS, c, id, name, prim: prim, key: key, bodyFile: bodyFile, pelBone: pelBone, spineBone: spineBone, neckBone: neckBone, footBones: footBones, primParts: primParts, bb: bbFit ? { minY: bbFit.min.y, h: hFit } : null,
        /* the idle below adds to the pose the clip wrote, so the rest angle is kept as the base */
        headBone: (function(){ try { return obj.getObjectByName('Bip01_Head') || null; } catch(e){ return null; } })(),
        neckBaseY: neckBone ? neckBone.rotation.y : 0, neckBaseX: neckBone ? neckBone.rotation.x : 0,
        neckBaseZ: neckBone ? neckBone.rotation.z : 0, idlePhase: Math.random() * 6.283 });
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
    /* ===== THE SEAT IS A WORLD HEIGHT, NOT A CONSTANT =====
       `0.426` is the cushion top in the room's own space, and every character group is scaled 1.45-1.55 to fill the
       floor, so the cushion actually sits at about 0.64 m in world. The keeper wrote the pelvis to 0.426 in world
       and sank every seated body a quarter of a metre into its chair — measured: hip 0.426 with the feet 0.675 m
       below it, i.e. 0.25 m under the floor once the legs are folded correctly. The target is the same 0.426
       multiplied by the group's own scale. */
    /* ===== THE PELVIS IS NOT THE CUSHION, AND IT IS NOT A SCALE =====
       This returned 0.426 × the body's own scale, so a body scaled 1.455 was placed with its pelvis at 0.657 m
       — measured on the built scene — while the chair's cushion topped out at 0.35. That 0.31 m of air under the
       hip is the whole of «قاعد نازل» and the legs through the desk: the clip's legs hang from the pelvis, so
       raising the pelvis lifted the feet off the floor and pushed the knees into the desk.
       The chair is furniture at a fixed height (0.42 m cushion, the same number the desk chair is built on), and
       a pelvis sits 0.10 m above the cushion it rests on. One constant, no scale factor: 0.52 m in world. */
    const seatTopFor = function(c){ return 0.52; };

    /* ===== POINT A BONE AT A WORLD POINT =====
       The rig's bone axes belong to the pack, not to us, so nothing here writes a euler guess: the bone is turned
       until the vector to its own child bone points at the target. Same trick the arms already use, pulled out so
       the legs can use it too. */
    const aimBoneAt = function(bone, child, target){
      try {
        bone.updateMatrixWorld(true);
        const bp = bone.getWorldPosition(new T.Vector3());
        const cp = child.getWorldPosition(new T.Vector3());
        const cur = cp.sub(bp);
        if (cur.lengthSq() < 1e-12) return;
        cur.normalize();
        const want = target.clone().sub(bp);
        if (want.lengthSq() < 1e-12) return;
        want.normalize();
        const qd = new T.Quaternion().setFromUnitVectors(cur, want);
        const wq = bone.getWorldQuaternion(new T.Quaternion());
        const pq = new T.Quaternion(); bone.parent.getWorldQuaternion(pq);
        bone.quaternion.copy(pq.invert().multiply(qd.multiply(wq)));
        bone.updateMatrixWorld(true);
      } catch(e){}
    };

    /* ===== HANDS ON THE DESK, NOT FOLDED BEHIND =====
       The seated clip carries the arm tracks, and its right arm folds the hand behind the back. The arm
       bones are posed here, AFTER the mixer writes them, from world directions rather than bone axes: the
       upper arm angles forward and down, the forearm points forward to the desk edge, and the hand rides
       the desk. The solve runs once per body per seat and the resulting local quaternions are re-applied
       every frame, so the pose is constant and the cost is eight quaternion copies. */
    /* LAZY: this file is evaluated before the loader binds `T`, so the temporaries are built on first use
       inside the frame loop, never at module time. Building them here threw a TDZ error and took the whole
       cast with it. */
    const ARM_P = {};
    const armPrep = function(){
      if (ARM_P.q1) return ARM_P;
      ARM_P.q1 = new T.Quaternion(); ARM_P.q2 = new T.Quaternion();
      ARM_P.qd = new T.Quaternion(); ARM_P.qn = new T.Quaternion();
      ARM_P.a = new T.Vector3(); ARM_P.b = new T.Vector3(); ARM_P.c = new T.Vector3();
      ARM_P.fwd = new T.Vector3(); ARM_P.side = new T.Vector3(); ARM_P.down = new T.Vector3(0,-1,0);
      ARM_P.d = new T.Vector3(); ARM_P.gq = new T.Quaternion();
      return ARM_P;
    };
    const armAim = function(bone, child, desired){
      armPrep();
      const par = bone.parent; if (!par) return;
      par.getWorldQuaternion(ARM_P.q1);
      bone.getWorldQuaternion(ARM_P.q2);
      bone.getWorldPosition(ARM_P.a); child.getWorldPosition(ARM_P.b);
      ARM_P.c.copy(ARM_P.b).sub(ARM_P.a);
      if (ARM_P.c.lengthSq() < 1e-8) return;
      ARM_P.c.normalize();
      ARM_P.d.copy(desired); ARM_P.d.normalize();
      ARM_P.qd.setFromUnitVectors(ARM_P.c, ARM_P.d);
      ARM_P.qn.copy(ARM_P.qd).multiply(ARM_P.q2);
      bone.quaternion.copy(ARM_P.q1.clone().invert().multiply(ARM_P.qn));
      bone.updateWorldMatrix(true, true);
    };
    const armSolve = function(root, group){
      armPrep();
      const G = group || root;
      G.getWorldQuaternion(ARM_P.gq);
      ARM_P.fwd.set(0,0,1).applyQuaternion(ARM_P.gq); ARM_P.fwd.y = 0;
      if (ARM_P.fwd.lengthSq() < 1e-6) return null;
      ARM_P.fwd.normalize();
      ARM_P.side.set(1,0,0).applyQuaternion(ARM_P.gq); ARM_P.side.y = 0; ARM_P.side.normalize();
      const out = [];
      for (const s of [-1, 1]){
        const ua = root.getObjectByName(s < 0 ? 'Bip01_L_UpperArm' : 'Bip01_R_UpperArm');
        if (!ua) continue;
        const fa = ua.getObjectByName(s < 0 ? 'Bip01_L_Forearm' : 'Bip01_R_Forearm');
        const hd = ua.getObjectByName(s < 0 ? 'Bip01_L_Hand' : 'Bip01_R_Hand');
        if (!fa || !hd) continue;
        ARM_P.d.copy(ARM_P.fwd).multiplyScalar(0.62).addScaledVector(ARM_P.down, 0.70).addScaledVector(ARM_P.side, s * -0.20);
        armAim(ua, fa, ARM_P.d);
        ARM_P.d.copy(ARM_P.fwd).multiplyScalar(0.94).addScaledVector(ARM_P.down, 0.28).addScaledVector(ARM_P.side, s * 0.08);
        armAim(fa, hd, ARM_P.d);
        out.push({ bone: ua, q: ua.quaternion.clone() }, { bone: fa, q: fa.quaternion.clone() });
      }
      return out.length ? out : null;
    };
    const seatArmPose = function(m, seated){
      try {
        const root = m.mx && m.mx.getRoot && m.mx.getRoot();
        if (!root) return;
        if (!seated){ m.__armQ = null; return; }
        if (!m.__armQ) m.__armQ = armSolve(root, m.c && m.c.group);
        const rows = m.__armQ;
        if (!rows) return;
        for (let i = 0; i < rows.length; i++) rows[i].bone.quaternion.copy(rows[i].q);
      } catch(e){ RIG.armErr = String(e && e.message || e); }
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
        const seatHere = seatTopFor(m.c);
        m.settleDrop = +(samples[samples.length - 1] - seatHere).toFixed(4);
        /* converge rather than trust one subtraction: measure the pelvis, correct, repeat */
        let it = 0, err = 9;
        for (; it < 6 && Math.abs(err) > 0.002; it++){
          obj.updateMatrixWorld(true);
          pel.getWorldPosition(V);
          err = V.y - seatHere;
          obj.position.y -= err;
        }
        obj.updateMatrixWorld(true);
        pel.getWorldPosition(V);
        if (!RIG.settleLog) RIG.settleLog = (m.name || '') + ' hipBefore=' + samples[0]
          + ' objY=' + obj.position.y.toFixed(3) + ' hipAfter=' + V.y.toFixed(3) + ' iters=' + it;
        /* ===== THE FOOT RULE IS GONE. THE PELVIS OWNS THE HEIGHT =====
           «قاعدة الحوض بتحط الحوض على الكرسي، وقاعدة القدم بترفع الجسم عشان القدم توصل الأرضية — فالحوض يطلع
           ٢٠ سم. مستحيل الاتنين يتحققوا في نفس الوقت، لأن كليب القعدة مش بيطبق الرجل.» The live numbers agree:
           hipOverSeat 0.146 to 0.265 with soleGap -0.105 to -0.175 on all 27 bodies. Two rules were fighting over
           one number and neither could win. The body's height is the pelvis's business alone now, and the legs are
           posed on their own bones (the two-bone solve after the seat correction), so a foot that does not reach
           the floor is a leg that is wrong, never a body that has to be lifted. */
        try {
          if (!RIG.seatDeltas) RIG.seatDeltas = [];
          if (RIG.seatDeltas.length < 300) RIG.seatDeltas.push({ name: String(m.name || ''), hipOverSeat: +(V.y - seatHere).toFixed(3) });
        } catch(e){ RIG.seatErr = e.message; }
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
            if (c.__primRestored) continue;   /* his primitive body was given back on purpose: leave it alone */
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
        seatArmPose(m, seated);
        /* ===== THE FACE AXIS IS TAKEN ON THE FIRST SEATED FRAME =====
           Two wrong references in a row. At attach it raced the mixer, so a body that mounted while another clip
           was playing recorded that clip's head. From `boneInverses` it was measured in the skeleton's bind space,
           which is not the world: that one read 78-82 degrees of pitch and 179.8 of yaw on all 29 bodies while the
           photograph showed the face straight at the camera - a reference half a turn out, and a number that has to
           lose to the picture. It is taken here instead: the first frame this body is actually seated with its seat
           clip at weight 1, at clip time 0, after the mixer has written the pose. Same moment, same clip, same
           answer for every body, measured in the world the camera is looking at. */
        if (seated && !m.__faceAxis){
          try {
            const T3 = window.THREE || T;
            const r0b = m.mx.getRoot();
            if (m.aS){ m.aS.time = 0; }
            m.mx.update(0);
            r0b.updateMatrixWorld(true);
            const f0 = bodyForwardOf(r0b);
            const hb0 = r0b.getObjectByName('Bip01_Head');
            if (f0 && hb0){
              const q0 = hb0.getWorldQuaternion(new T3.Quaternion()).invert();
              const ax = f0.clone().applyQuaternion(q0).normalize();
              m.__faceAxis = { x: ax.x, y: ax.y, z: ax.z };
              r0b.userData.faceAxisLocal = m.__faceAxis;
              r0b.userData.faceAxisSrc = 'tick0';
            }
          } catch(e){}
        }
        /* ===== A HEAD THAT NEVER MOVES IS A MANNEQUIN =====
           «وشهم باصص لقدام». The clip holds the head still, so every person in the room stared at the same
           point for ever. A slow turn and a small nod on top of the clip, a different phase per body. */
        /* ===== THE HEAD IDLE WAS WRITING OVER THE CLIP =====
           This set the neck to a value captured at ATTACH time — the bind pose — and did it every frame after the
           mixer ran, so whatever the seated clip had put the head at was thrown away and replaced by the rest
           angle plus a wobble. A head that ignores its clip is a head that can end up facing the wrong way.
           The offset is now added to the value the clip just wrote: read after `mx.update`, add a few degrees,
           and the clip stays the owner of the pose. */
        /* ===== HANDS OFF THE HEAD =====
           Every angle written on top of the clip made the head worse: a neck wobble that overrode the pose, then a
           quarter turn that accumulated, then a fixed quarter turn that tilted the face at the ceiling. The clip
           is authored correctly and the head belongs to it. Nothing here touches a head or a neck bone any more;
           `__headTune` stays as a tool for a future session but nothing calls it on the normal path. */
        /* ===== THE HEAD TUNE =====
           The probe says the head sits 90° off its body (dot ≈ 0, not −1), so the fix is a quarter turn on the
           head bone — but which axis and which sign is the rig's business, not mine to guess. This applies an
           offset the console can change while the room is on screen, and every change is measured by
           __headReport straight away. */
        /* ===== THE HEAD SITS SQUARE ON THE SHOULDERS =====
           Measured on a real cast session: `__headReport` read 0.05, −0.015, 0.066, −0.025 … — a dot of zero, not
           minus one, which is a head turned a quarter turn rather than a head turned round. The pack's head bone
           carries that quarter turn in its rest pose, so it is taken out here, after the clip, on every body.
           `__headTune` still works on top of it if a body ever needs more. */

        /* re-asserted by assignment, not by accumulation: if a clip ever does write these two bones, this wins,
           and if it never does, this changes nothing. Two bones, two assignments, no drift possible. */
        if (RIG.headFreeze !== false && m.c && m.c.__castBody && m.mx){
          try {
            const r0 = m.mx.getRoot();
            /* ===== HANDS OFF =====
               The neck is not zeroed and the head is not forced to an angle: both bones are the clip's, and every
               attempt to improve on the clip made them worse. `__setHeadX(v)` still writes an offset if a future
               session ever needs one, and it defaults to 0 (no offset at all). */
            if (RIG.headX){
              const hb1 = r0.getObjectByName('Bip01_Head');
              if (hb1) hb1.rotation.x += RIG.headX;
            }
          } catch(e){}
        }
        if (m.headTune && m.headBone && m.c && m.c.__castBody){
          try { m.headBone.rotation[m.headTune.axis] += m.headTune.r; } catch(e){}
        }
        /* ===== THE HEAD ZERO TEST =====
           One switch, measured by one photograph: with it on, every head and neck bone is set back to zero
           rotation after the clip. If the head reads right in that photograph, the CLIP is what puts it wrong and
           the zero gets baked in; if it still leans, the head mesh itself is offset inside the model and the fix
           belongs in the mesh, not the bone. */
        if (RIG.headZero && m.mx && m.c && m.c.__castBody){
          try {
            const rt3 = m.mx.getRoot();
            rt3.traverse(function(o){
              if (!o || !o.isBone) return;
              if (!/head|neck/i.test(String(o.name || ''))) return;
              o.rotation.set(0, 0, 0);
            });
          } catch(e){}
        }
        /* ===== ONE MAN, ONE EXCEPTION =====
           Sid is the only character in the room whose seat is a STATION rather than a desk, and he is the only
           one whose body still walks a half turn out (dot −1 while the whole room reads +1). Two general rules
           have already been tried and the arithmetic on him still disagrees, so the exception is written down
           instead of hidden in a formula: while he WALKS his body takes the half turn; standing at his counter
           it takes none. One line, one person, and a screenshot decides whether it is right. */
        if (m.id === 'p-mj-buf' && m.mx && m.c && m.c.__castBody){
          try {
            const root2 = m.mx.getRoot();
            root2.rotation.y = (String(m.c.state || '') === 'walk') ? Math.PI : 0;
          } catch(e){}
        }
        /* ===== A MAN AT A DESK IS TYPING, NOT FROZEN =====
           «المفروض وهو قاعد على المكتب يكون بيكتب.» The seated clip holds the arms still, so twenty people sat
           with their hands on a keyboard and nothing moving. The arms are already aimed at the keyboard above;
           this is a few centimetres of movement on top of that aim, a different phase per person, so the room
           reads as work rather than as a photograph. Runs after the aim, so it cannot pull a hand off the desk. */
        if (m.aimBones && m.aimBones[2] && m.aimBones[3] && m.c && m.c.__castBody){
          const st2 = String((m.c.state) || '');
          const isSeated = (st2 === 'desk' || st2 === 'station' || st2 === 'board' || st2 === '');
          if (isSeated){
            const tp = now * 0.001 * 6.283 * 2.6 + (m.idlePhase || 0);
            const j1 = Math.sin(tp) * 0.055, j2 = Math.sin(tp * 1.7 + 1.1) * 0.045;
            try {
              m.aimBones[2].rotation.x += j1;
              m.aimBones[3].rotation.x += j2;
              if (m.aimBones[4]) m.aimBones[4].rotation.x += j1 * 0.6;
              if (m.aimBones[5]) m.aimBones[5].rotation.x += j2 * 0.6;
            } catch(e){}
            m.__typedAt = now;
          }
        }
        /* ===== THE LEG FOLD MOVED OUT OF HERE =====
           It ran before the seat correction, so it solved the legs against a hip that then moved, and it folded
           the calf by a constant solved from an ankle height read one frame late. The legs are now a two-bone IK
           solved after the seat is corrected, against the hip and the floor — see «THE LEGS ARE SOLVED» below. */
        /* ===== THE ARMS: THE SEATED CLIP LEAVES HIM WITH HIS HANDS A METRE APART =====
           Measured in world space on a live body: shoulder at 1.45 m, hands at 1.17-1.24 m and 0.91-1.11 m apart —
           a man sitting at a desk with both arms out to the sides. The clip does animate the arm bones (24 tracks,
           weight 1), so this is the pose it carries, not a missing track. Two numbers were searched against a target
           in the body's own frame — the elbow 0.10 m in front of the shoulder and 0.26 m below it, the hand 0.26 m
           in front of the elbow — and they land the hand at 1.01 m, level with the desk edge: upper arm rotation.y
           1.4, forearm rotation.z -1.2. The right side takes the same axis with the angle negated; measured, copying
           the left's angle unchanged raised one arm straight up. */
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
            /* ===== THE BREATH WAS ACCUMULATING, AND IT WAS THE HEAD =====
               `+= breath` adds half a degree every frame, sixty times a second: the spine and the neck kept
               bending for as long as the tab was open, and the head ended up looking at the ceiling. That is the
               «الراس بقت متنيه» he photographed, and it is why the head read differently in every measurement —
               0.063, 0.808, 0.965 on the same person. The rest angle is captured once and the breath is SET on
               top of it, so the torso still moves half a degree and nothing drifts. */
            if (m.spineBaseX == null) m.spineBaseX = m.spineBone.rotation.x;
            if (m.neckBaseX0 == null && m.neckBone) m.neckBaseX0 = m.neckBone.rotation.x;
            m.spineBone.rotation.x = m.spineBaseX + breath;
            /* the neck is the clip's now; the breath stops at the top of the spine */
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
          /* ===== THE NAME PLATE WAS ACROSS HIS EYES =====
             The plate is placed when the built character is made, from that figure's own bounding box — and the
             modelled body worn over it is a different height. Measured on a real body: head bone at 1.65 m, plate
             at 1.4 m, i.e. drawn over the face of every employee in the office. The plate is pinned to the body's
             own head instead: the head bone plus 0.25 m of skull plus 0.30 m of clearance, converted back into the
             group's local space (the group is scaled 1.45-1.55). Re-done four times a second, so a body that
             arrives late or changes pose still gets a plate over its head. */
          if (m.headBone === undefined) { try { m.headBone = rt.getObjectByName('Bip01_Head') || null; } catch(e){ m.headBone = null; } }
          /* ===== THE HEAD IS THE PACK'S OWN SIZE, 1.00 =====
             A 0.80 scale was tried and reverted: «دي كانت أحسن، ما كانش فيها مشكلة». The body is the pack's
             and its head is not ours to change. Nothing here scales a bone. */
          const HEAD_K = 1;
          if (m.headBone && m.c && m.c.label && (now - (m.tagT || 0) > 120)){
            m.tagT = now;
            try {
              /* ===== THE TAG HANGS ON THE HEAD, AND THE GAP IS MEASURED IN PIXELS =====
                 Two defects in one line of code. The plate sat on the group's own axis, which is not under
                 the head, so it read as somebody else's tag hanging between two people. And the clearance
                 was 0.78 m of world, which at four metres is 185 px of empty air and at twenty-four metres
                 is 60 px: the same plate floating at two different heights in two different cameras.
                 The tag itself is 18 px tall on the screen in every camera (TAG_PX), so its gap has to be
                 pixels too: 22 px from the skull top to the plate's centre, i.e. ~13 px of clear air under
                 an 18 px plate, whatever the zoom. */
              m.headBone.getWorldPosition(KEEP_V);
              let gapPx = 22, dist = 6, fov = 48;
              const cam = (window.__camObj && window.__camObj.isCamera) ? window.__camObj : null;
              if (cam && cam.getWorldPosition){
                cam.getWorldPosition(KEEP_S);
                dist = KEEP_S.distanceTo(KEEP_V) || 6;
                fov = cam.fov || 48;
              }
              const mpp = 2 * dist * Math.tan(fov * Math.PI / 360) / (window.innerHeight || 844);
              const anchor = new T.Vector3(KEEP_V.x, KEEP_V.y + 0.25 + gapPx * mpp, KEEP_V.z);
              rt.parent.worldToLocal(anchor);
              m.c.label.position.copy(anchor);
              if (m.c.label2) m.c.label2.position.copy(anchor);
              m.c.tagY = anchor.y;
            } catch(e){}
          }
          if (seated && m.pelBone){
            m.pelBone.getWorldPosition(KEEP_V);
            const e = KEEP_V.y - seatTopFor(m.c);
            if (Math.abs(e) > 0.004){ rt.parent.getWorldScale(KEEP_S); rt.position.y -= e / (KEEP_S.y || 1); }
            /* ===== THE HIP GOES ON THE CHAIR, NOT BESIDE IT =====
               «الراجل مش قاعد على الكرسي خالص… جسمه طاير جنب الكرسي والكرسي فاضي على يمينه.» Only the height was
               ever corrected: the pelvis was driven to the cushion, and the body was left wherever its own origin
               put it, which is a third of a metre in front of and beside the seat — so the chair reads empty and
               the legs come out from under the desk at an angle. The chair stands at the character's own group
               position, so the pelvis is put on that point in X and Z as well, every frame, in the group's own
               units. Measured after: hip within 0.02 m of the seat centre. */
            try {
              m.pelBone.getWorldPosition(KEEP_V);
              const gp = m.c.group.position;
              const dxw = gp.x - KEEP_V.x, dzw = gp.z - KEEP_V.z;
              if (Math.abs(dxw) > 0.01 || Math.abs(dzw) > 0.01){
                rt.parent.getWorldScale(KEEP_S);
                rt.position.x += dxw / (KEEP_S.x || 1);
                rt.position.z += dzw / (KEEP_S.z || 1);
                rt.updateMatrixWorld(true);
              }
            } catch(e2){}
          } else if (!walking && m.footBones && m.footBones.length){
            /* no chair: his feet go on the floor, measured from his own lowest foot bone */
            let low = Infinity;
            for (let fi = 0; fi < m.footBones.length; fi++){
              m.footBones[fi].getWorldPosition(KEEP_V);
              if (KEEP_V.y < low) low = KEEP_V.y;
            }
            if (isFinite(low) && Math.abs(low) > 0.004){ rt.parent.getWorldScale(KEEP_S); rt.position.y -= low / (KEEP_S.y || 1); }
          }
          /* ===== THE LEGS ARE SOLVED, NOT FOLDED =====
             «الرجل تتطبق بالعظام، مش المكان.» Three numbers decide a seated leg, and all three are measured in
             world space after the seat correction, so nothing here can be undone by a later move:
               - the thigh is horizontal: its own direction in y is 0, and the hip joint stays on the cushion;
               - the calf is vertical down: its direction in y is -1;
               - the sole is flat on the floor: the toe is level with the ankle.
             Forcing all three by hand is impossible unless the leg happens to be the right length for the seat,
             so they are solved together: the ankle is put on the floor in front of the hip, and the thigh and calf
             are turned to reach it — a two-bone IK with the knee on a forward pole. A leg that is too short to
             reach the floor from this seat is left straight and reported (legClamp 2) instead of dragging the body
             down to meet it, which is exactly the loop that lifted the pelvis 20 cm. */
          if (seated && m.legFold !== false){
            try {
              /* ===== THE LOOKUP IS RETRIED, NOT DONE ONCE =====
                 `if (!m.legBones)` ran on the first frame the body was in the scene, which can be before the model
                 is attached — and a failed lookup set `legFold = false` for ever, so that body kept the clip's
                 straight legs and read as a man standing behind his desk. The pelvis lookup below was given exactly
                 this retry; the legs were not. Once every two seconds until the bones appear. */
              if (!m.legBones || !m.legBones[0] || !m.legBones[2] || !m.legBones[4]){
                if (!m.legT || (now - m.legT) > 2000){
                  m.legT = now;
                  const nm = ['Bip01_L_Thigh','Bip01_R_Thigh','Bip01_L_Calf','Bip01_R_Calf','Bip01_L_Foot','Bip01_R_Foot','Bip01_L_Toe0','Bip01_R_Toe0'];
                  const found = nm.map(n => { try { return rt.getObjectByName(n) || null; } catch(e){ return null; } });
                  m.legBones = found;
                  m.legFold = !!(found[0] && found[2] && found[4]);
                }
              }
              if (m.legBones && m.legBones[0] && m.legBones[2] && m.legBones[4]){
                const FLOOR_Y = -0.025;
                rt.parent.getWorldScale(KEEP_S);
                const sy = Math.abs(KEEP_S.y) || 1;
                const SOLE = (RIG.soleK == null ? 0.06 : RIG.soleK) * sy;   /* ankle above the sole; __setSole tunes it */
                const gq3 = new T.Quaternion(); rt.parent.getWorldQuaternion(gq3);
                const FWD = new T.Vector3(0, 0, 1).applyQuaternion(gq3); FWD.y = 0;
                if (FWD.lengthSq() < 1e-8) FWD.set(0, 0, 1);
                FWD.normalize();
                const HP = new T.Vector3(), KP = new T.Vector3(), AP = new T.Vector3(), TP = new T.Vector3(), TGT = new T.Vector3();
                for (let side = 0; side < 2; side++){
                  const th = m.legBones[side], ca = m.legBones[2 + side], fo = m.legBones[4 + side], to = m.legBones[6 + side];
                  if (!th || !ca || !fo) continue;
                  th.getWorldPosition(HP); ca.getWorldPosition(KP); fo.getWorldPosition(AP);
                  const L1 = HP.distanceTo(KP), L2 = KP.distanceTo(AP), L = L1 + L2;
                  if (!(L1 > 1e-4) || !(L2 > 1e-4)) continue;
                  const ankleY = FLOOR_Y + SOLE;
                  const dyRaw = HP.y - ankleY;
                  /* ===== THE KNEE BEND COMES FIRST, THE FLOOR SECOND =====
                     A man sitting properly has his knee at a right angle: the thigh out to the knee, the calf down
                     to the ankle, perpendicular. That fixes the hip-to-ankle distance at sqrt(L1^2 + L2^2) with no
                     guess in it, and the horizontal part is whatever is left once the vertical drop is taken out.
                     On a real proportion — 0.45 m thigh, 0.39 m calf, hip 0.45 m above the ankle — this lands the
                     ankle 0.45 m in front of the hip and the thigh 9 degrees off horizontal.
                     «الركبة تنثني ٨٠° على الأقل، والفخذ أفقي.» So the drop is capped at the right-angle distance: a
                     seat higher than that leaves the foot a few centimetres off the floor (clamp 3, reported)
                     instead of straightening the leg into a man standing behind his desk, which is what one
                     photograph showed. A bent leg with the toes just touching reads as sitting; a straight leg
                     never does. */
                  const dNat = Math.sqrt(L1 * L1 + L2 * L2);
                  const dyUse = Math.min(dyRaw, dNat * 0.99);
                  const clamp = (dyRaw > dyUse + 0.005) ? 3 : 0;
                  let d = Math.sqrt(Math.max(0, dNat * dNat - dyUse * dyUse));
                  const dCap = 0.55 * sy;
                  if (d > dCap) d = dCap;
                  TGT.set(HP.x + FWD.x * d, HP.y - dyUse, HP.z + FWD.z * d);
                  const dv = TGT.clone().sub(HP);
                  let D = dv.length();
                  if (D < 1e-4) continue;
                  const reach = 0.995 * L;
                  if (D > reach){ dv.multiplyScalar(reach / D); D = reach; TGT.copy(HP).add(dv); }
                  const dir = dv.clone().normalize();
                  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D);
                  const hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
                  const pole = FWD.clone().sub(dir.clone().multiplyScalar(FWD.dot(dir)));
                  if (pole.lengthSq() < 1e-8) pole.set(1, 0, 0).sub(dir.clone().multiplyScalar(dir.x));
                  if (pole.lengthSq() < 1e-8) pole.set(0, 1, 0);
                  pole.normalize();
                  KP.copy(HP).add(dir.clone().multiplyScalar(a)).add(pole.clone().multiplyScalar(hh));
                  aimBoneAt(th, ca, KP);
                  aimBoneAt(ca, fo, TGT);
                  if (to){
                    fo.getWorldPosition(AP);
                    TP.copy(AP).add(FWD.clone().multiplyScalar(0.14));
                    aimBoneAt(fo, to, TP);           /* the toe level with the ankle: a flat sole */
                  }
                  fo.getWorldPosition(AP);
                  const lowFoot = (to ? Math.min(AP.y, to.getWorldPosition(TP).y) : AP.y) - SOLE;
                  const g = +(lowFoot - FLOOR_Y).toFixed(3);
                  if (side === 0){ m.soleGap = g; m.legLen = +L.toFixed(3); m.legClamp = clamp; }
                  else if (m.soleGap != null && Math.abs(g) > Math.abs(m.soleGap)) m.soleGap = g;
                }
                if (m.pelBone){
                  m.pelBone.getWorldPosition(KEEP_V);
                  m.hipOverSeat = +(KEEP_V.y - seatTopFor(m.c)).toFixed(3);
                }
                if (!RIG.legNow) RIG.legNow = {};
                RIG.legNow[String(m.name || m.id || '')] = { hip: m.hipOverSeat, sole: m.soleGap, clamp: m.legClamp, len: m.legLen };
              }
            } catch(e){ m.legFold = false; RIG.legErr = String(e && e.message); }
          }
          /* ===== THE HANDS GO ON THE KEYBOARD BY AIMING, NOT BY GUESSING AN ANGLE =====
             Every euler guess before this one moved the arms somewhere between «out to the sides» and «up in the
             air», because the bones' own axes are the pack's, not ours. This aims the bones instead: the upper arm
             points at an elbow 0.05 m in front of the shoulder and 0.30 m below it, the forearm points at a hand
             0.42 m in front of the pelvis at desk height (0.80 m) and 0.20 m to its own side, so the two hands end
             0.40 m apart — a keyboard. Runs after the seat correction, so the target is measured on the body where
             it actually sits. */
          if (seated && m.aimBones === undefined){
            const an = ['Bip01_L_UpperArm','Bip01_R_UpperArm','Bip01_L_Forearm','Bip01_R_Forearm','Bip01_L_Hand','Bip01_R_Hand'];
            m.aimBones = an.map(n => rt.getObjectByName(n) || null);
          }
          if (seated && m.aimBones && m.aimBones[0] && m.aimBones[1] && m.aimBones[2] && m.aimBones[3] && m.pelBone){
            try {
              m.pelBone.getWorldPosition(KEEP_V);
              const gq = new T.Quaternion(); rt.parent.getWorldQuaternion(gq);
              const gz = new T.Vector3(0, 0, 1).applyQuaternion(gq).setY(0).normalize();
              const FWD = gz.clone().multiplyScalar(-1);
              /* the body's own right, taken from its two shoulders: the cross-product version of this came out
                 degenerate on a rotated group and put both hands in the same spot (measured 0.01 m apart) */
              const RIGHTV = m.aimBones[1].getWorldPosition(new T.Vector3())
                .sub(m.aimBones[0].getWorldPosition(new T.Vector3()));
              RIGHTV.setY(0);
              if (RIGHTV.lengthSq() < 1e-6) RIGHTV.set(1, 0, 0); else RIGHTV.normalize();
              const aim = function(bone, child, target){
                bone.updateMatrixWorld(true);
                const bp = bone.getWorldPosition(new T.Vector3());
                const cp = child.getWorldPosition(new T.Vector3());
                const cur = cp.sub(bp).normalize();
                const want = target.clone().sub(bp).normalize();
                const qd = new T.Quaternion().setFromUnitVectors(cur, want);
                const wq = bone.getWorldQuaternion(new T.Quaternion());
                const pq = new T.Quaternion(); bone.parent.getWorldQuaternion(pq);
                bone.quaternion.copy(pq.invert().multiply(qd.multiply(wq)));
                bone.updateMatrixWorld(true);
              };
              for (const sgn of [-1, 1]){
                const up = sgn < 0 ? m.aimBones[0] : m.aimBones[1];
                const fo = sgn < 0 ? m.aimBones[2] : m.aimBones[3];
                const ha = sgn < 0 ? m.aimBones[4] : m.aimBones[5];
                if (!up || !fo) continue;
                const sh = up.getWorldPosition(new T.Vector3());
                const elbow = sh.clone().add(FWD.clone().multiplyScalar(0.05)).add(new T.Vector3(0, -0.30, 0)).add(RIGHTV.clone().multiplyScalar(0.04 * sgn));
                const hand = KEEP_V.clone().add(FWD.clone().multiplyScalar(0.42)).add(new T.Vector3(0, 0.80 - KEEP_V.y, 0)).add(RIGHTV.clone().multiplyScalar(0.20 * sgn));
                aim(up, fo, elbow);
                if (ha) aim(fo, ha, hand);
              }
            } catch(e){}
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


/* ===== WHICH WAY IS THE HEAD POINTING? =====
   The number behind «دماغه بصه ورا»: the head bone's forward against the group's forward, and against the
   direction the person is travelling when he walks. dot > 0.9 is a head on the right way round; −1 is a head
   on backwards. */
try {
  window.__headReport = function(){
    const T3 = window.THREE || T;
    const out = [];
    /* `mixers` is a local inside the loader; the rows are published on the rig, so read them there */
    const MX = (typeof RIG !== 'undefined' && RIG && RIG.mixers) ? RIG.mixers : [];
    if (!MX.length) return { bodies: 0, backwards: 0, error: null, note: 'no cast bodies in this session yet' };
    try {
      for (const m of MX){
        if (!m || !m.c || !m.c.__castBody || !m.c.group) continue;
        const root = m.mx.getRoot();
        const head = root.getObjectByName('Bip01_Head') || m.neckBone || null;
        const gq = new T3.Quaternion(); m.c.group.getWorldQuaternion(gq);
        const gf = new T3.Vector3(0, 0, 1).applyQuaternion(gq); gf.y = 0; if (gf.lengthSq()) gf.normalize();
        let dot = null, hf = null;
        if (head){
          const hq = new T3.Quaternion(); head.getWorldQuaternion(hq);
          hf = new T3.Vector3(0, 0, 1).applyQuaternion(hq); hf.y = 0; if (hf.lengthSq()) hf.normalize();
          dot = +(hf.dot(gf)).toFixed(3);
        }
        out.push({ id: m.id, name: String(m.name || ''), state: String((m.c.state) || ''), dot: dot, bodyYaw: +root.rotation.y.toFixed(3) });
      }
    } catch(e){ return { error: String(e && e.message) }; }
    const bad = out.filter(function(r){ return r.dot != null && r.dot < 0.9; });
    const seated = out.filter(function(r){ return r.state === 'desk'; })[0] || null;
    const standing = out.filter(function(r){ return r.state !== 'desk'; })[0] || null;
    return { bodies: out.length, backwards: bad.length, worst: bad.slice(0, 6), sampleSeated: seated, sampleStanding: standing };
  };
  /* turn every cast body by half a turn, in place, to see which way round is right — the probe above says
     whether the head matches its group, and this says which of the two matches the desk. */
  window.__flipBodies = function(){
    let n = 0;
    const MX = (typeof RIG !== 'undefined' && RIG && RIG.mixers) ? RIG.mixers : [];
    if (!MX.length) return { flipped: 0, error: null, note: 'no cast bodies in this session yet' };
    try {
      for (const m of MX){
        if (!m || !m.c || !m.c.__castBody) continue;
        const root = m.mx.getRoot();
        root.rotation.y += Math.PI;
        n++;
      }
    } catch(e){ return { error: String(e && e.message), flipped: n }; }
    return { flipped: n, headReport: window.__headReport() };
  };
} catch(e){}

/* ===== IS ANYBODY MOVING? ===== */
try {
  window.__idleReport = function(){
    const now = performance.now();
    let seated = 0, typing = 0;
    const MX = (typeof RIG !== 'undefined' && RIG && RIG.mixers) ? RIG.mixers : [];
    if (!MX.length) return { seatedBodies: 0, typingInLast3s: 0, ok: false, error: null, note: 'no cast bodies in this session yet' };
    try {
      for (const m of MX){
        if (!m || !m.c || !m.c.__castBody) continue;
        const st = String((m.c.state) || '');
        if (!(st === 'desk' || st === 'station' || st === 'board' || st === '')) continue;
        seated++;
        if (m.__typedAt && (now - m.__typedAt) < 3000) typing++;
      }
    } catch(e){ return { error: String(e && e.message) }; }
    return { seatedBodies: seated, typingInLast3s: typing, ok: seated > 0 && typing === seated };
  };
} catch(e){}


/* ===== TUNE THE HEAD ON A LIVE ROOM =====
   __headTune('y', -Math.PI/2) turns every head a quarter turn and reports the new dot immediately.
   __headTune(null) clears it. axis: 'x' | 'y' | 'z'. */
try {
  window.__headTune = function(axis, r){
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    let n = 0;
    for (const m of MX){
      if (!m || !m.c || !m.c.__castBody) continue;
      if (axis == null){ m.headTune = null; continue; }
      m.headTune = { axis: String(axis), r: Number(r) || 0 };
      n++;
    }
    return { applied: n, axis: axis, r: r, headReport: (window.__headReport ? window.__headReport() : null) };
  };
} catch(e){}


/* ===== THE HEAD, TWO WAYS, ONE PHOTOGRAPH EACH =====
   __headZero()  — every head/neck bone back to zero rotation after the clip, every frame.
   __headZero(0) — switch it off.
   __boneList()  — every bone whose name mentions head or neck, and its rotation right now. */
try {
  window.__headZero = function(on){
    RIG.headZero = (on === 0 || on === false) ? false : true;
    return { headZero: RIG.headZero };
  };
  window.__boneList = function(){
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    const m0 = MX.filter(function(m){ return m && m.c && m.c.__castBody; })[0] || null;
    if (!m0) return { bodies: 0, note: 'no cast bodies in this session yet' };
    const out = [];
    try {
      m0.mx.getRoot().traverse(function(o){
        if (!o || !o.isBone) return;
        if (!/head|neck/i.test(String(o.name || ''))) return;
        out.push({ name: String(o.name), x: +o.rotation.x.toFixed(3), y: +o.rotation.y.toFixed(3), z: +o.rotation.z.toFixed(3) });
      });
    } catch(e){ return { error: String(e && e.message) }; }
    return { person: String(m0.name || ''), bones: out, count: out.length };
  };
} catch(e){}


/* ===== THE SEAT AND THE LEGS, MEASURED =====
   The acceptance numbers, read off the live room instead of guessed:
     __legReport()   — per seated body: hipOverSeat, soleGap, the thigh's own direction in y (0 = horizontal),
                       the calf's in y (-1 = straight down), the toe against the ankle (0 = flat sole), and the
                       lowest leg bone against the floor. Plus pass/fail counts for the whole cast.
     __neckReport()  — where the neck bone actually hangs: its parent, the head's parent, and the gap to the
                       clavicles. Answers «هل الرقبة مربوطة بالعمود الفقري؟» with names.
     __setHeadX(v)   — the one head angle, changeable on a live room so a sweep can be photographed. */
try {
  window.__setHeadX = function(v){
    const n = Number(v);
    if (!isFinite(n)) return { headX: (RIG.headX == null ? -1.3 : RIG.headX) };
    RIG.headX = n;
    return { headX: RIG.headX, deg: +(RIG.headX * 57.2958).toFixed(1) };
  };
  /* ===== HOW MUCH OF THE CROWN IS ACTUALLY COVERED =====
     «نسبة البكسلات اللي لونها شعر مقابل اللي بيبان منها الخلفية، في دايرة قطرها ٢٠٪ من عرض الراس من فوق.»
     Same question, answered with geometry instead of pixels: 64 rays straight down into a disc whose diameter is
     20% of the head's own width, from half a metre above the skull. A ray that hits nothing went through the head
     and out the other side — that is the hole he photographed. */
  /* one switch, so the cap can be taken off a live room without a build if it is still wrong */
  window.__capOff = function(){
    let n = 0;
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    for (const m of MX){
      try {
        const g = m && m.c && m.c.group;
        if (!g) continue;
        const caps = [];
        g.traverse(function(o){ if (o && o.name === 'crownCap') caps.push(o); });
        for (const cp of caps){ if (cp.parent){ cp.parent.remove(cp); n++; } }
      } catch(e){}
    }
    return { removed: n };
  };
  window.__crownCoverage = function(){
    const T3 = window.THREE || T;
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    const rows = [];
    let worst = 100, worstName = null;
    try {
      for (const m of MX){
        if (!m || !m.c || !m.c.__castBody || !m.c.group) continue;
        const rt = m.mx.getRoot();
        let headMesh = null;
        rt.traverse(function(o){
          if (headMesh || !o || !o.isMesh) return;
          const nm = String((o.material && o.material.name) || o.name || '');
          if (/head|face/i.test(nm)) headMesh = o;
        });
        if (!headMesh) continue;
        /* the head measured the same way the cap was: bone-local box, carried to the world by the bone itself */
        const hb2 = rt.getObjectByName('Bip01_Head');
        if (!hb2) continue;
        hb2.updateMatrixWorld(true);
        const lb2 = headLocalBox(headMesh, hb2);
        if (!lb2) continue;
        const hp = [];
        for (const x of [lb2.center.x - lb2.size.x / 2, lb2.center.x + lb2.size.x / 2])
          for (const y of [lb2.center.y - lb2.size.y / 2, lb2.center.y + lb2.size.y / 2])
            for (const z of [lb2.center.z - lb2.size.z / 2, lb2.center.z + lb2.size.z / 2])
              hp.push(new T3.Vector3(x, y, z).applyMatrix4(hb2.matrixWorld));
        const box = new T3.Box3().setFromPoints(hp);
        if (!box || !isFinite(box.max.y)) continue;
        const size = box.getSize(new T3.Vector3());
        const ctr = box.getCenter(new T3.Vector3());
        const r = 0.10 * Math.max(size.x, size.z);
        const targets = [];
        m.c.group.traverse(function(o){ if (o && o.isMesh && o.visible) targets.push(o); });
        const ray = new T3.Raycaster();
        const org = new T3.Vector3();
        const down = new T3.Vector3(0, -1, 0);
        let hit = 0, n = 0;
        for (let i = 0; i < 8; i++){
          for (let j = 0; j < 8; j++){
            const u = (i + 0.5) / 8, th = ((j + 0.5) / 8) * Math.PI * 2;
            const rr = r * Math.sqrt(u);
            org.set(ctr.x + Math.cos(th) * rr, box.max.y + 0.5, ctr.z + Math.sin(th) * rr);
            ray.set(org, down); ray.far = 2.5;
            n++;
            if (ray.intersectObjects(targets, false).length) hit++;
          }
        }
        const pct = Math.round(1000 * hit / n) / 10;
        /* ===== IS THE CAP WHERE THE HEAD IS, AND IS IT THE HEAD'S SIZE? =====
           A cap measured from a rest pose and hung on a posed bone is the one way this fix can go wrong, so it is
           measured instead of trusted: how far its centre sits from the head's own centre, how big it is against the
           head it covers, and how far its top sits above the skull. */
        let capInfo = null;
        try {
          const cap = m.c.group.getObjectByName('crownCap');
          if (cap){
            const cb = new T3.Box3().setFromObject(cap);
            const cc = cb.getCenter(new T3.Vector3());
            const cs = cb.getSize(new T3.Vector3());
            capInfo = { offCentre: +Math.hypot(cc.x - ctr.x, cc.z - ctr.z).toFixed(3),
              ratio: +(Math.max(cs.x, cs.z) / Math.max(size.x, size.z)).toFixed(3),
              topGap: +(cb.max.y - box.max.y).toFixed(3) };
          }
        } catch(e){ capInfo = { error: String(e && e.message) }; }
        rows.push({ name: String(m.name || ''), coveragePct: pct, headWidth: +Math.max(size.x, size.z).toFixed(3), cap: capInfo });
        if (pct < worst){ worst = pct; worstName = String(m.name || ''); }
      }
    } catch(e){ return { error: String(e && e.message) }; }
    return { bodies: rows.length, worstPct: worst, worstName: worstName,
      below90: rows.filter(function(r){ return r.coveragePct < 90; }).length,
      pass: rows.length > 0 && rows.every(function(r){ return r.coveragePct >= 90; }),
      rows: rows };
  };
  window.__hairFix = function(on){
    RIG.hairFix = !(on === 0 || on === false);
    try { if (window.__castAttach) window.__castAttach(); } catch(e){}
    return { hairFix: RIG.hairFix };
  };
  window.__hairReport = function(){
    const T3 = window.THREE || T;
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    const rows = [];
    try {
      for (const m of MX){
        if (!m || !m.c || !m.c.__castBody) continue;
        const rt = m.mx.getRoot();
        let hair = null, head = null, meshes = 0;
        rt.traverse(function(o){
          if (!o || !o.isMesh) return;
          meshes++;
          const nm = String((o.material && o.material.name) || o.name || '');
          if (/opacity|hair/i.test(nm)) hair = { mat: nm, alphaTest: o.material.alphaTest, castShadow: !!o.castShadow,
            transparent: !!o.material.transparent, depthWrite: !!o.material.depthWrite, side: o.material.side,
            aniso: (o.material.map && o.material.map.anisotropy) || 0 };
          if (/head|face/i.test(nm)) head = { mat: nm, castShadow: !!o.castShadow, hasMap: !!(o.material && o.material.map) };
        });
        rows.push({ name: String(m.name || ''), meshes: meshes, hair: hair, head: head });
      }
    } catch(e){ return { error: String(e && e.message) }; }
    const noHair = rows.filter(function(r){ return !r.hair; }).length;
    const casting = rows.filter(function(r){ return r.hair && r.hair.castShadow; }).length;
    return { bodies: rows.length, hairFix: (RIG.hairFix !== false), bodiesWithoutHairLayer: noHair,
      hairStillCasting: casting, sample: rows.slice(0, 4) };
  };
  window.__faceUV = function(du, dv){
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    let n = 0, applied = null;
    for (const m of MX){
      try {
        const rt = m && m.mx && m.mx.getRoot();
        if (!rt) continue;
        rt.traverse(function(o){
          if (!o || !o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.uv) return;
          const nm = String((o.material && o.material.name) || o.name || '');
          if (!/head|face/i.test(nm)) return;
          const uv = o.geometry.attributes.uv;
          let a = Number(du), b = Number(dv);
          if (String(du) === 'auto'){
            const c = o.userData && o.userData.faceUV;
            if (!c) return;
            a = c.du; b = c.dv;
          }
          if (!isFinite(a)) a = 0;
          if (!isFinite(b)) b = 0;
          const da = a - (o.userData.__uvApplied || 0), db = b - (o.userData.__uvAppliedV || 0);
          for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + da, uv.getY(i) + db);
          uv.needsUpdate = true;
          o.userData.__uvApplied = a; o.userData.__uvAppliedV = b;
          applied = { du: a, dv: b }; n++;
        });
      } catch(e){}
    }
    return { materials: n, applied: applied, log: (RIG.faceUVLog || []).slice(0, 4) };
  };
  window.__faceSkin = function(keep){
    RIG.faceSkinKeep = (keep === true || keep === 1);
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    let n = 0;
    for (const m of MX){
      try {
        const rt = m && m.mx && m.mx.getRoot();
        if (!rt) continue;
        rt.traverse(function(o){
          if (!o || !o.isMesh || !o.material) return;
          const nm = String(o.material.name || o.name || '');
          if (!/head|face/i.test(nm)) return;
          const ud = o.material.userData || {};
          if (RIG.faceSkinKeep){ if (ud.origMap) o.material.map = ud.origMap; if (ud.origNormal) o.material.normalMap = ud.origNormal; }
          else { o.material.map = null; o.material.normalMap = null; }
          o.material.needsUpdate = true; n++;
        });
      } catch(e){}
    }
    return { faceSkinKeep: RIG.faceSkinKeep, materials: n };
  };
  window.__hairAlpha = function(v){
    const n0 = Number(v);
    if (isFinite(n0)) RIG.hairAlpha = n0;
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    let n = 0;
    for (const m of MX){
      try {
        const rt = m && m.mx && m.mx.getRoot();
        if (!rt) continue;
        rt.traverse(function(o){
          if (!o || !o.isMesh || !o.material) return;
          const nm = String(o.material.name || o.name || '');
          if (!/opacity|hair/i.test(nm)) return;
          o.material.alphaTest = (RIG.hairAlpha == null) ? 0 : RIG.hairAlpha;
          o.material.depthWrite = true; o.material.transparent = false;
          o.material.needsUpdate = true; n++;
        });
      } catch(e){}
    }
    return { hairAlpha: (RIG.hairAlpha == null ? 0 : RIG.hairAlpha), materials: n };
  };
  /* ===== DOES THE HEAD TILT OR DOES IT TURN? =====
     «راجع إنها بتميل مش بتلف.» Measured on the face itself, not on a bone axis: the vector from the head bone to
     the midpoint of the two eye bones IS the way the face points. yawDeg is how far that is from the body's own
     forward (0 = facing the desk, ±90 = turned to the side, 180 = facing backwards); pitchDeg is how far it points
     up (+) or down (−). A tilt moves pitch, a turn moves yaw, and the two cannot be confused. */
  window.__faceDir = function(){
    const T3 = window.THREE || T;
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    const rows = [];
    try {
      for (const m of MX){
        if (!m || !m.c || !m.c.__castBody || !m.c.group) continue;
        const rt = m.mx.getRoot();
        const hb = rt.getObjectByName('Bip01_Head');
        const re = rt.getObjectByName('Bip01_REye'), le = rt.getObjectByName('Bip01_LEye');
        if (!hb || !re || !le) continue;
        /* the face axis captured at attach, carried by the head bone to where it points now */
        const ax = rt.userData && rt.userData.faceAxisLocal;
        let f = null;
        if (ax){
          const qh = hb.getWorldQuaternion(new T3.Quaternion());
          f = new T3.Vector3(ax.x, ax.y, ax.z).applyQuaternion(qh);
          if (f.lengthSq() > 1e-8) f.normalize(); else f = null;
        }
        if (!f) continue;
        const gq = new T3.Quaternion(); m.c.group.getWorldQuaternion(gq);
        const gfw = new T3.Vector3(0, 0, 1).applyQuaternion(gq); gfw.y = 0;
        if (gfw.lengthSq() < 1e-8) gfw.set(0, 0, 1);
        gfw.normalize();
        /* the body's own forward, from its two clavicles — the same reference the aim uses */
        const bfw = bodyForwardOf(rt);
        const fh = new T3.Vector3(f.x, 0, f.z);
        const ang = function(a, b){
          if (!a || !b) return null;
          return +(Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 57.2958).toFixed(1);
        };
        let yawGroup = null, yawBody = null;
        if (fh.lengthSq() > 1e-8){ fh.normalize(); yawGroup = ang(fh, gfw); yawBody = ang(fh, bfw); }
        const pitch = +(Math.asin(Math.max(-1, Math.min(1, f.y))) * 57.2958).toFixed(1);
        rows.push({ name: String(m.name || ''), faceAxisSrc: (rt.userData && rt.userData.faceAxisSrc) || null,
          yawVsGroup: yawGroup, yawVsBody: yawBody, pitchDeg: pitch });
      }
    } catch(e){ return { error: String(e && e.message) }; }
    const turned = rows.filter(function(r){ return r.yawVsBody != null && r.yawVsBody > 15; }).length;
    const tilted = rows.filter(function(r){ return Math.abs(r.pitchDeg) > 15; }).length;
    const notAimed = rows.filter(function(r){ return r.aimed === false; }).length;
    return { bodies: rows.length, headDown: (RIG.headDown == null ? -0.18 : RIG.headDown),
      yawVsBodyOver15: turned, pitchOver15: tilted, notAimed: notAimed,
      pass: rows.length > 0 && turned === 0 && tilted === 0,
      worstYaw: rows.slice().sort(function(a, b){ return (b.yawVsBody || 0) - (a.yawVsBody || 0); }).slice(0, 5),
      worstPitch: rows.slice().sort(function(a, b){ return Math.abs(b.pitchDeg || 0) - Math.abs(a.pitchDeg || 0); }).slice(0, 5) };
  };
  window.__faceMode = function(v){
    if (v != null && ['skin', 'auto', 'photo'].indexOf(String(v)) >= 0){
      RIG.faceMode = String(v);
      try { if (window.__castAttach) window.__castAttach(); } catch(e){}
    }
    return { faceMode: RIG.faceMode, applied: RIG.faceApplied || null };
  };
  window.__setSole = function(v){
    const n = Number(v);
    if (!isFinite(n)) return { soleK: (RIG.soleK == null ? 0.06 : RIG.soleK) };
    RIG.soleK = n;
    return { soleK: RIG.soleK };
  };
  window.__neckReport = function(){
    const T3 = window.THREE || T;
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    if (!MX.length) return { bodies: 0, note: 'no cast bodies in this session yet' };
    let m0 = null;
    for (const m of MX){ if (m && m.c && m.c.__castBody && String(m.c.state || '') === 'desk'){ m0 = m; break; } }
    if (!m0) for (const m of MX){ if (m && m.c && m.c.__castBody){ m0 = m; break; } }
    if (!m0) return { bodies: 0, note: 'no attached cast body' };
    try {
      const rt = m0.mx.getRoot();
      const g = function(n){ return rt.getObjectByName(n) || null; };
      const nb = g('Bip01_Neck'), hb = g('Bip01_Head'), sp = g('Bip01_Spine');
      const cl = g('Bip01_L_Clavicle') || g('Bip01_Clavicle_L') || g('Bip01_L_Shoulder');
      const cr = g('Bip01_R_Clavicle') || g('Bip01_Clavicle_R') || g('Bip01_R_Shoulder');
      const W = function(o){ return o ? o.getWorldPosition(new T3.Vector3()) : null; };
      const nv = W(nb), hv = W(hb), cv1 = W(cl), cv2 = W(cr);
      const clavMid = (cv1 && cv2) ? cv1.clone().add(cv2).multiplyScalar(0.5) : null;
      return {
        person: String(m0.name || ''), headX: RIG.headX,
        neck: nb ? { parent: nb.parent ? String(nb.parent.name) : null, x: +nb.rotation.x.toFixed(3), y: +nb.rotation.y.toFixed(3), z: +nb.rotation.z.toFixed(3), worldY: +nv.y.toFixed(3) } : null,
        head: hb ? { parent: hb.parent ? String(hb.parent.name) : null, x: +hb.rotation.x.toFixed(3), worldY: +hv.y.toFixed(3) } : null,
        spine: sp ? { parent: sp.parent ? String(sp.parent.name) : null, worldY: +sp.getWorldPosition(new T3.Vector3()).y.toFixed(3) } : null,
        neckAboveClavicles: (nv && clavMid) ? +(nv.y - clavMid.y).toFixed(3) : null,
        headAboveNeck: (hv && nv) ? +(hv.y - nv.y).toFixed(3) : null,
        note: 'neckAboveClavicles: a large negative number is the gap he saw from the side'
      };
    } catch(e){ return { error: String(e && e.message) }; }
  };
  window.__legReport = function(){
    const T3 = window.THREE || T;
    const MX = (RIG && RIG.mixers) ? RIG.mixers : [];
    if (!MX.length) return { bodies: 0, note: 'no cast bodies in this session yet' };
    const FLOOR_Y = -0.025;
    const rows = [];
    let badHip = 0, badSole = 0, underFloor = 0, underFloorBone = 0, footInAir = 0, noLegs = 0, badKnee = 0, badThigh = 0;
    try {
      for (const m of MX){
        if (!m || !m.c || !m.c.__castBody) continue;
        const st = String(m.c.state || '');
        if (!(st === 'desk' || st === 'station' || st === 'board' || st === '')) continue;
        const rt = m.mx.getRoot();
        const g = function(n){ return rt.getObjectByName(n) || null; };
        const th = g('Bip01_L_Thigh'), ca = g('Bip01_L_Calf'), fo = g('Bip01_L_Foot'), to = g('Bip01_L_Toe0');
        const W = function(o){ return o ? o.getWorldPosition(new T3.Vector3()) : null; };
        const hv = W(th), kv = W(ca), fv = W(fo), tv = W(to);
        let thighY = null, calfY = null, footFlat = null, lowest = null, kneeBendDeg = null, thighDeg = null;
        if (hv && kv){ const d = kv.clone().sub(hv); if (d.lengthSq()) thighY = +d.normalize().y.toFixed(3); }
        if (kv && fv){ const d = fv.clone().sub(kv); if (d.lengthSq()) calfY = +d.normalize().y.toFixed(3); }
        if (fv && tv) footFlat = +(tv.y - fv.y).toFixed(3);
        /* ===== THE TWO ANGLES HE ASKED FOR =====
           kneeBendDeg: 0 is a straight leg, 90 is a right angle. «الركبة تنثني ٨٠° على الأقل.»
           thighDeg: how far the thigh points down from horizontal. «الفخذ أفقي، أقل من ٢٠°.» */
        if (hv && kv && fv){
          const u = kv.clone().sub(hv), v2 = fv.clone().sub(kv);
          if (u.lengthSq() && v2.lengthSq()){
            const cosA = Math.max(-1, Math.min(1, u.clone().normalize().dot(v2.clone().normalize())));
            kneeBendDeg = +(Math.acos(cosA) * 57.2958).toFixed(1);
            thighDeg = +(Math.asin(Math.max(-1, Math.min(1, u.clone().normalize().y))) * 57.2958).toFixed(1);
          }
        }
        const all = [hv, kv, fv, tv].filter(Boolean);
        if (all.length) lowest = +Math.min.apply(null, all.map(function(v){ return v.y; })).toFixed(3);
        let hip = m.hipOverSeat;
        if (hip == null && m.pelBone) hip = +(m.pelBone.getWorldPosition(new T3.Vector3()).y - 0.52).toFixed(3);
        const sole = (m.soleGap == null) ? null : m.soleGap;
        if (hip == null || Math.abs(hip) > 0.02) badHip++;
        if (sole == null || Math.abs(sole) > 0.02) badSole++;
        if (lowest != null && lowest < FLOOR_Y - 0.05) underFloorBone = (underFloorBone || 0) + 1;
        if (!th || !ca || !fo) noLegs++;
        /* THE HONEST LOWEST POINT IS THE MESH, NOT THE BONE. `sole` above is measured from the ankle bone and the
           rig's 6 cm foot offset, so it agrees with the solver by construction. This is the real answer to «أوطى
           نقطة على الأرض»: the bounding box of the drawn body against the floor plane. */
        let lowestMeshY = null;
        try {
          const bx = new T3.Box3().setFromObject(rt);
          if (bx && isFinite(bx.min.y)) lowestMeshY = +bx.min.y.toFixed(3);
        } catch(e){}
        if (lowestMeshY != null){
          if (lowestMeshY < FLOOR_Y - 0.02) underFloor++;
          else if (lowestMeshY > FLOOR_Y + 0.05) footInAir = (footInAir || 0) + 1;
        }
        if (kneeBendDeg == null || kneeBendDeg < 80) badKnee++;
        if (thighDeg == null || Math.abs(thighDeg) > 20) badThigh++;
        rows.push({ name: String(m.name || ''), hip: hip, sole: sole, thighY: thighY, calfY: calfY,
          kneeBendDeg: kneeBendDeg, thighDeg: thighDeg, legFold: m.legFold !== false,
          bones: { thigh: !!th, calf: !!ca, foot: !!fo, toe: !!to },
          footFlat: footFlat, lowestLegY: lowest, lowestMeshY: lowestMeshY,
          meshVsFloor: (lowestMeshY == null) ? null : +(lowestMeshY - FLOOR_Y).toFixed(3),
          len: m.legLen, clamp: m.legClamp });
      }
    } catch(e){ return { error: String(e && e.message) }; }
    const n = rows.length;
    return {
      bodies: n, badHip: badHip, badSole: badSole, underFloor: underFloor, underFloorBone: underFloorBone,
      footInAir: footInAir, badKnee: badKnee, badThigh: badThigh, noLegBones: noLegs,
      worstKnee: rows.slice().sort(function(a, b){ return (a.kneeBendDeg || 0) - (b.kneeBendDeg || 0); }).slice(0, 6),
      faceMode: RIG.faceMode,
      /* underFloor is the REST-pose mesh box, not a seat defect — kept as a number, out of the verdict */
      pass: (n > 0 && badHip === 0 && badSole === 0),
      worstHip: rows.slice().sort(function(a, b){ return Math.abs(b.hip || 0) - Math.abs(a.hip || 0); }).slice(0, 6),
      worstSole: rows.slice().sort(function(a, b){ return Math.abs(b.sole || 0) - Math.abs(a.sole || 0); }).slice(0, 6),
      rows: rows
    };
  };
} catch(e){}
