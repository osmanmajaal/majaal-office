/* ===== f1.js ===== */
/* ============================================================
   مجال أجنسي · v4
   single-file app: three.js scene + local data model
   ============================================================ */
(function(){
'use strict';
const Q = new URLSearchParams(location.search);
const TEST = Q.get('__t');
const FRAMES = Number(Q.get('frames') || 0);
if (TEST) window.__nosave = true;

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const $$ = s => Array.prototype.slice.call(document.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad2 = n => (n < 10 ? '0' : '') + n;
const uid = p => p + '-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10));
function isoDay(off){ const d = new Date(); d.setDate(d.getDate() + (off || 0)); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function daysLeft(iso){ if (!iso) return null; const t = new Date(iso + 'T00:00:00'); const n = new Date(); n.setHours(0, 0, 0, 0); return Math.round((t - n) / 86400000); }
function fmtDay(iso){ if (!iso) return 'بدون ميعاد'; const d = new Date(iso + 'T00:00:00'); const dl = daysLeft(iso);
  const md = pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1);
  if (dl === 0) return 'النهاردة'; if (dl === 1) return 'بكرة'; if (dl === -1) return 'امبارح';
  if (dl < 0) return 'متأخر ' + Math.abs(dl) + ' يوم'; return md; }
function fmtClock(ts){ const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2000); }
function hexCss(n){ return '#' + ('000000' + n.toString(16)).slice(-6); }

/* ---------- roles ---------- */
const ROLES = {
  manager:    { label:'مدير الشركة',            short:'مدير الشركة',   color:0x2f6fb8, dept:'الإدارة' },
  hr:         { label:'HR — موارد بشرية',       short:'HR',            color:0x7b6cf6, dept:'الإدارة' },
  frontend:   { label:'مطور واجهات',            short:'فرونت',         color:0x5b8def, dept:'التطوير' },
  backend:    { label:'مطور باك إند',           short:'باك',           color:0x3f7fd6, dept:'التطوير' },
  uiux:       { label:'مصمم UI/UX',             short:'UI/UX',         color:0x9b7bd6, dept:'التطوير' },
  security:   { label:'سايبر سيكيورتي',          short:'سكيورتي',       color:0x4f6b8f, dept:'التطوير' },
  developer:  { label:'مطور',                   short:'مطور',          color:0x5b8def, dept:'التطوير' },
  dev:        { label:'مطور',                   short:'مطور',          color:0x5b8def, dept:'التطوير' },
  qa:         { label:'مختبر QA',               short:'QA',            color:0x6aa86a, dept:'التطوير' },
  dataentry:  { label:'داتا انتري',             short:'داتا انتري',    color:0x4f8df0, dept:'التطوير' },
  telesales:  { label:'تيلي سيلز',              short:'تيلي',          color:0xe08a4b, dept:'المبيعات' },
  legal:      { label:'قانوني',                 short:'قانوني',        color:0x8a7b5a, dept:'الحسابات' },
  research:   { label:'بحث ونشر',               short:'بحث',           color:0x6aa86a, dept:'المبيعات' },
  accounting: { label:'محاسب',                  short:'محاسب',         color:0x2fbf71, dept:'المالية' },
  saleslead:  { label:'قائد فريق المبيعات',      short:'قائد المبيعات', color:0xd9a53a, dept:'المبيعات' },
  sales:      { label:'تنفيذي مبيعات',           short:'مبيعات',        color:0xf0a23a, dept:'المبيعات' },
  design:     { label:'ديزاينر',                short:'ديزاينر',       color:0xe2564a, dept:'الإبداع' },
  video:      { label:'فيديو إديتور',            short:'فيديو',         color:0xc94f8f, dept:'الإبداع' },
  content:    { label:'كونتنت كريتور',           short:'كونتنت',        color:0x24b3b3, dept:'الإبداع' },
  media:      { label:'ميديا باير',              short:'ميديا باير',    color:0x4f8df0, dept:'الأداء' },
  social:     { label:'سوشيال ميديا سبيشياليست', short:'سوشيال',        color:0x8bc34a, dept:'الأداء' },
  reception:  { label:'استقبال',                short:'استقبال',       color:0x4aa3c9, dept:'التشغيل' },
  buffet:     { label:'بوفيه',                  short:'بوفيه',         color:0xc98b4a, dept:'التشغيل' }
};
const ROLE_KEYS = Object.keys(ROLES);
/* A role key that is not in the map used to print itself, so a new employee's card read «developer» in
   Latin. The record's own Arabic role (data.role_ar, written by the bridge) wins, then the map, then a
   plain Arabic word. No caller of these two can reach a raw key. */
function roleOf(p){
  const r = (p && ROLES[p.role]) || null;
  const ar = String((p && (p.role_ar || (p.data && p.data.role_ar))) || '').trim();
  /* an unknown key prints NOTHING, not a team name: «فريق مجال» where a job should be reads as if the
     team were his job. A blank line is a gap he can see and we can fix; a wrong job is a lie. */
  let label = ar || (r && r.label) || '';
  let short = ar || (r && r.short) || '';
  /* «manager» is a company-level key, and two people carry it. The one who manages a department is
     that department's manager, not the company's: his title names the department. Same rule the old
     person-row helper used, moved here so every screen gets it, not just the one that remembered. */
  try {
    if (!ar && p && p.role === 'manager' && p._dept && !isCompanyManager(p)){
      const dn = deptName(p._dept);
      if (dn){ label = 'مدير ' + dn; short = 'مدير ' + dn; }
    }
  } catch(e){}
  return { label: label, short: short, color: (r && r.color) || 0x8899aa };
}
const STATUS = [ {k:'new', l:'جديد', c:'#8fa3bc'}, {k:'doing', l:'شغال', c:'#4f8df0'}, {k:'review', l:'مراجعة', c:'#7b6cf6'}, {k:'done', l:'خلص', c:'#2fbf71'} ];
const PRIO = { 1:{l:'عالي', c:'p1'}, 2:{l:'متوسط', c:'p2'}, 3:{l:'عادي', c:'p3'} };
const TYPES = { design:'تصميم', video:'فيديو', ads:'إعلانات', report:'تقرير', copy:'محتوى', other:'أخرى' };
const DELIV = [
  { k:'draft',    l:'مسودة',  c:'#8fa3bc', hex:0x8fa3bc },
  { k:'review',   l:'مراجعة', c:'#7b6cf6', hex:0x7b6cf6 },
  { k:'approved', l:'معتمد',  c:'#2fbf71', hex:0x2fbf71 },
  { k:'ready',    l:'جاهز',   c:'#2fbf71', hex:0x2fbf71 },   /* what the bridge writes today */
  { k:'rejected', l:'مرفوض',  c:'#ff6b6b', hex:0xff6b6b },   /* he rejected it: never sendable */
  { k:'sent',     l:'اتبعت',  c:'#e6b64c', hex:0xe6b64c }
];
const DAYS = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];

/* ---------- org: one slot per role, one desk each ---------- */
const DESKS = [
  /* id, world position, facing, room, and the person pinned to the seat.
     Positions are the approved plan's seat centres: wx = plan_x - 16, wz = 11 - plan_z. */
  { id:'d-mgr',   x:  0.0, z: -8.70, rot:Math.PI,       room:'manager',    person:'p-mj-mgr',   role:'manager'    },
  { id:'d-hr',    x: -7.0, z: -8.60, rot:Math.PI,       room:'hr',         person:'p-mj-hr',    role:'hr'         },
  { id:'d-acc',   x:  6.0, z: -8.60, rot:Math.PI,       room:'accounting', person:'p-mj-acc',   role:'accounting' },
  { id:'d-dsg',   x:-12.8, z: -1.50, rot:Math.PI,       room:'studio',     person:'p-mj-dsg',   role:'design'     },
  { id:'d-cnt',   x:-12.8, z:  0.30, rot:0,             room:'studio',     person:'p-mj-cnt',   role:'content'    },
  { id:'d-soc',   x: -8.8, z: -1.50, rot:Math.PI,       room:'studio',     person:'p-mj-soc',   role:'social'     },
  { id:'d-med',   x: -8.8, z:  0.30, rot:0,             room:'studio',     person:'p-mj-med',   role:'media'      },
  { id:'d-vid',   x:-12.7, z: -5.40, rot:0,             room:'photo',      person:'p-mj-vid',   role:'video'      },
  { id:'d-dev',   x:  8.0, z: -1.90, rot:Math.PI,       room:'lab',        person:'p-mj-dev',   role:'manager'    },
  { id:'d-prog',  x:  8.0, z: -0.10, rot:0,             room:'lab',        person:'p-mj-prog',  role:'developer'  },
  { id:'d-uiux',  x: 12.0, z: -1.90, rot:Math.PI,       room:'lab',        person:'p-mj-uiux',  role:'uiux'       },
  { id:'d-qa',    x: 12.0, z: -0.10, rot:0,             room:'lab',        person:'p-mj-qa',    role:'qa'         },
  { id:'d-data',  x:  8.0, z:  2.70, rot:Math.PI,       room:'lab',        person:'p-mj-data',  role:'dataentry'  },
  { id:'d-sec',   x: 14.0, z:  2.70, rot:Math.PI / 2,   room:'lab',        person:'p-mj-sec',   role:'security'   },
  { id:'d-sales', x: -6.6, z:  6.50, rot:Math.PI,       room:'sales',      person:'p-mj-sales', role:'saleslead'  },
  { id:'d-sls',   x: -6.6, z:  8.30, rot:0,             room:'sales',      person:'p-mj-sls',   role:'sales'      }
];
/* ---------- the seats the plan did not name ----------
   Two more in the production studio, one in the photo studio, two in the dev lab: the rooms the
   overflow goes to when the employee list is longer than the sixteen plan seats. Same furniture and
   the same hit target as a plan desk, so nothing downstream has to know they are not original. */
const EXTRA_SEATS = [
  { id:'x-dsg',   x:-12.8, z:  2.3, rot:Math.PI, room:'studio', role:'design'    },   /* plan  3.2, 8.7 */
  { id:'x-cnt',   x: -8.8, z:  2.3, rot:Math.PI, room:'studio', role:'content'   },   /* plan  7.2, 8.7 */
  { id:'x-vid',   x:-12.7, z: -8.5, rot:Math.PI, room:'photo',  role:'video'     },   /* plan  3.3,19.5 */
  { id:'x-prog',  x: 12.0, z:  2.7, rot:Math.PI, room:'lab',    role:'developer' },   /* plan 28.0, 8.3 */
  { id:'x-qa',    x: 10.0, z: -1.9, rot:Math.PI, room:'lab',    role:'qa'        }    /* plan 26.0,12.9 */
];
EXTRA_SEATS.forEach(d => DESKS.push(d));
/* ---------- the two counters that must never be empty ----------
   The reception counter and the coffee bar in the courtyard. They are stations, not people: whoever
   the list has spare stands at them and works. Nothing is added to his list to staff them. */
const STATIONS = [
  /* THE COUNTERS ARE SEATS. The hire rows carry desk d-rcp and d-buf, so the two counters answer to
     those ids; the station flag still says the person stands there rather than sitting. */
  /* behind the counter, not in front of it: the counter is at world z 6.35 and the visitor side is the
     larger z, so the staff point is the chair's own spot at 5.5, facing the entrance (+Z). */
  { id:'d-rcp', x: -0.4, z: 5.5, rot: Math.PI,     room:'reception', station:'reception' },  /* plan 15.6, 5.5 */
  { id:'d-buf', x:  6.1, z: -1.5, rot: Math.PI / 2, room:'open',      station:'bar'       }   /* plan 22.1,12.5  */
];


/* ---------- department floor rectangles (world units, floor at y=0, y up) ----------
   The open block is one 8.8 x 5.2 patch centred on the origin and holds every shared desk,
   so it is split by x into three strips that match the seating that is actually there today:
   sales on the left where d-1 is, development on the right where the empty d-4 is, operations
   in the middle where the five operations desks are. The four side rooms keep their own
   existing floor patches. Nothing here invents space: each rectangle is a patch that exists. */
const DEPT_ZONES = {
  operations:  { x:-11.0, z:  0.5, w: 10.0, d: 8.0, room:'studio',
                 note:'استوديو الإنتاج: أربع كراسي (مصطفى، دينا، ياسمين، عمر) حوالين طاولة الشغل.' },
  photo:       { x:-12.75, z: -7.25, w: 6.5, d: 7.5, room:'photo',
                 note:'استوديو التصوير والمونتاج: كرسي كريم جوه غرفة قافلة، والخلفية البيضا في الركن.' },
  development: { x: 11.0, z:  0.5, w: 10.0, d: 8.0, room:'lab',
                 note:'لاب التطوير: ست كراسي في تلات أزواج، وبنش الاختبار على الحيطة الشرقية.' },
  sales:       { x: -6.6, z:  7.4, w: 5.5, d: 6.5, room:'sales',
                 note:'المبيعات: كرسيين على بعض وركن العميل، مفتوحة على الاستقبال.' },
  accounts:    { x:  6.0, z: -8.0, w: 5.0, d: 7.5, room:'accounting',
                 note:'الحسابات: كرسي نادر، الخزنة، ودولاب الملفات.' },
  hr:          { x: -7.0, z: -8.0, w: 5.5, d: 7.5, room:'hr',
                 note:'الموارد البشرية: كرسي منى، طاولة المقابلة، ومكتبة التدريب.' },
  manager:     { x:  0.0, z: -8.0, w: 8.0, d: 7.5, room:'manager',
                 note:'مكتب مدير الشركة على راس المحور، بزجاج على الحوش.' },
  open:        { x:  0.0, z:  0.5, w: 12.0, d: 8.0, room:'courtyard',
                 note:'الحوش: الطاولة الطويلة والضيافة — بيت الشركة.' }
};

/* which desks fall inside each rectangle, computed from DESKS and nothing else */
function deptZones(){
  const out = {};
  Object.keys(DEPT_ZONES).forEach(k => {
    const z = DEPT_ZONES[k];
    const x0 = z.x - z.w / 2, x1 = z.x + z.w / 2, z0 = z.z - z.d / 2, z1 = z.z + z.d / 2;
    out[k] = {
      x: z.x, z: z.z, w: z.w, d: z.d, room: z.room,
      bounds: { x0: x0, x1: x1, z0: z0, z1: z1 },
      desks: DESKS.filter(d => d.x >= x0 && d.x <= x1 && d.z >= z0 && d.z <= z1).map(d => d.id)
    };
  });
  return out;
}
/* department_id as the database spells it, to the floor rectangle that department owns */
const DEPT_ZONE_OF = { ops:'operations', dev:'development', sales:'sales', accounts:'accounts', hr:'hr', manager:'manager' };
/* A person with no desk_id gets a free desk inside their own department, not a desk chosen by
   their role: the department decides where somebody sits. Falls back to the role slot only when
   the department's strip is full, and to any free desk after that, so nobody is ever seatless. */
function pickSeatFor(p, taken){
  taken = taken || {};
  const dept = (p && p._dept) || '';
  const zk = DEPT_ZONE_OF[dept] || dept;
  let z = null;
  try { z = deptZones()[zk] || null; } catch (e) {}
  if (z){
    const free = z.desks.filter(id => !taken[id]);
    if (free.length) return free[0];
  }
  const s = ORG.find(o => o.role === p.role);
  if (s && !taken[s.desk]) return s.desk;
  /* never park somebody in a manager's or an accountant's room as a last resort: the open
     block first, then anywhere that is free */
  const open = DESKS.filter(d => d.room === 'open' && !taken[d.id]).map(d => d.id);
  if (open.length) return open[0];
  const any = DESKS.map(d => d.id).filter(id => !taken[id]);
  return any.length ? any[0] : null;
}

const ORG = [
  { role:'manager',    desk:'d-mgr'   },
  { role:'hr',         desk:'d-hr'    },
  { role:'accounting', desk:'d-acc'   },
  { role:'design',     desk:'d-dsg'   },
  { role:'content',    desk:'d-cnt'   },
  { role:'social',     desk:'d-soc'   },
  { role:'media',      desk:'d-med'   },
  { role:'video',      desk:'d-vid'   },
  { role:'manager',    desk:'d-dev'   },
  { role:'developer',  desk:'d-prog'  },
  { role:'uiux',       desk:'d-uiux'  },
  { role:'qa',         desk:'d-qa'    },
  { role:'dataentry',  desk:'d-data'  },
  { role:'security',   desk:'d-sec'   },
  { role:'saleslead',  desk:'d-sales' },
  { role:'sales',      desk:'d-sls'   }
];

const ROOMS = [
  { id:'manager',    name:'مكتب المدير',       x:  0.0, z: -8.0, look:[  0.0, 0.9, -8.0], r:6.5, px:-2.4, py:2.28, pz:0.8 },
  { id:'meeting',    name:'قاعة الاجتماعات',   x:  9.6, z:  7.8, look:[  9.6, 0.8,  7.8], r:7.5 },
  { id:'hr',         name:'الموارد البشرية',   x: -7.0, z: -8.0, look:[ -7.0, 0.9, -8.0], r:6.0 },
  { id:'accounting', name:'الحسابات',          x:  6.0, z: -8.0, look:[  6.0, 0.9, -8.0], r:5.5 },
  { id:'garage',     name:'الجراج',            x:-13.8, z:  7.6, look:[-13.8, 0.9,  7.6], r:6.0 },
  { id:'reception',  name:'الاستقبال',         x: -0.3, z:  8.0, look:[ -0.3, 0.9,  8.0], r:6.5 },
  { id:'deliveries', name:'التسليمات',         x: -2.5, z: 10.0, look:[ -2.5, 0.85,10.0], r:4.5 },
  { id:'sales',      name:'المبيعات',          x: -6.6, z:  7.4, look:[ -6.6, 0.9,  7.4], r:6.0 },
  { id:'studio',     name:'استوديو الإنتاج',   x:-11.0, z:  0.5, look:[-11.0, 0.9,  0.5], r:7.0 },
  { id:'photo',      name:'استوديو التصوير',   x:-12.5, z: -7.0, look:[-12.5, 0.9, -7.0], r:6.0 },
  { id:'lab',        name:'التطوير',           x: 11.0, z:  0.5, look:[ 11.0, 0.9,  0.5], r:7.0 },
  { id:'archive',    name:'الأرشيف',           x: 12.5, z: -7.0, look:[ 12.5, 0.9, -7.0], r:6.0 },
  { id:'open',       name:'الحوش',             x:  0.0, z:  0.5, look:[  0.0, 0.9,  0.5], r:8.5 }
];


/* ---------- طريقة التشغيل: sensible default per role ---------- */
const METHODS = {
  design: [
    ['ستايل البيت', 'بسيط ونضيف. مساحة فاضية كتير، لون أساسي واحد + لون تأكيد، ومش أكتر من 3 ألوان في التصميم. العنصر المهم بياخد أكبر حجم.'],
    ['المقاسات', 'بوست 1080×1080 · كاروسيل 1080×1350 · ستوري وريلز 1080×1920 · غلاف 1200×628 · صورة بروفايل 400×400'],
    ['الخطوط', 'Cairo Bold للعناوين، Tajawal أو Almarai للنصوص. العنوان 72–96px والنص 36–44px على مقاس 1080.'],
    ['من البريف للتسليم', '1) أقرا البريف وأكتب الهدف في سطر واحد.\n2) 3 أفكار سريعة قبل ما أفتح برنامج التصميم.\n3) أول نسخة، وأشوفها على الموبايل مش على الشاشة بس.\n4) تصدير PNG + نسخة مضغوطة للسوشيال.\n5) أرفع في غرفة التسليمات مع ملاحظة باللي اتعمل.'],
    ['لكل عميل', 'ألتزم بألوان وخطوط البراند كيت. لو التصميم محتاج لون برّه البالِت، أسأل الأول. مفيش صور ستوك بتبان رخيصة.']
  ],
  video: [
    ['الصيغ اللي بشتغلها', 'CGI / 3D · UGC (تصوير موبايل وستايل طبيعي) · موشن جرافيك · مونتاج سينمائي (كولور جرادينج وصوت).'],
    ['المقاسات', 'ريلز وتيك توك 1080×1920 (9:16) · يوتيوب 1920×1080 (16:9) · ستوري 1080×1920 · مربع 1080×1080. مدة الريل 15–30 ثانية.'],
    ['الإيقاع والصوت', 'أول 3 ثواني فيها الهوك. قطع كل 1.5–2.5 ثانية. سب تايتل عربي دايماً. الموسيقى تحت −18dB والفويس أوفر −6dB.'],
    ['خطوات التسليم', '1) سكريبت أو ستوري بورد.\n2) ريفرنس واحد قبل التنفيذ.\n3) نسخة أولى V1 مع سب تايتل.\n4) تعديل واحد مجاني.\n5) تصدير H.264 + نسخة مضغوطة + صورة غلاف.'],
    ['لكل عميل', 'ألتزم بألوان وخطوط البراند في الجرافيك. اللوجو يظهر في أول 3 ثواني أو آخر 2 ثانية.']
  ],
  content: [
    ['نبرة الكتابة', 'مصري عامي بسيط، جمل قصيرة، بدون مبالغة ولا كلام تسويقي فاضي. كل بوست فيه فايدة واضحة.'],
    ['أعمدة المحتوى', 'تعليمي 40% · ترفيهي 30% · براند ومنتج 20% · دعم وتعليقات 10%.'],
    ['الكادنس', '3 بوستات في الأسبوع + ستوري يومي. كل بوست: هوك + فايدة + كول تو أكشن واحد.'],
    ['خطوات', '1) أفكار الشهر في شيت قبل أي كتابة.\n2) سكريبت أو كابشن.\n3) مراجعة عربي وإملاء.\n4) تسليم مع 3 هاشتاجات أساسية.'],
    ['لكل عميل', 'أستخدم نبرة العميل من البراند كيت، مش نبرتي أنا.']
  ],
  social: [
    ['المنصات', 'انستجرام، فيسبوك، تيك توك، لينكدإن — حسب اللي مكتوب في البراند كيت بتاع العميل.'],
    ['جدول النشر', 'ألتزم بجدول النشر بتاع العميل باليوم والساعة. لو يوم فات، أعلّم عليه في التسليمات وأقوله.'],
    ['الهاشتاجات', '3–5 هاشتاجات: واحد للبراند، واحد للخدمة، واحد للمنطقة. مفيش هاشتاجات محشوّة.'],
    ['خطوات', '1) جدول الشهر.\n2) جدولة البوستات.\n3) متابعة التعليقات أول ساعة.\n4) تقرير أسبوعي بأرقام مش كلام.'],
    ['لكل عميل', 'التقرير فيه: الوصول، التفاعل، أفضل بوست، وأقل بوست — وليه.']
  ],
  media: [
    ['هيكل الحملات', 'حملة واحدة لكل هدف (وعي / رسائل / مبيعات). كل حملة 2–3 أدسِت، وكل أدسِت 3 إعلانات بزوايا مختلفة.'],
    ['الميزانية', '70% على اللي شغال، 20% اختبار، 10% أفكار جديدة. تعديل الميزانية كل 3 أيام، مش كل يوم.'],
    ['المؤشرات', 'CTR أعلى من 1.2% · CPM حسب السوق · اللي يهم فعلاً هو CPL. أوقف الإعلان لو CPL زاد 40%.'],
    ['خطوات', '1) خطة الميزانية.\n2) بناء الحملة والجمهور.\n3) مراجعة بعد 72 ساعة.\n4) تقرير أسبوعي بالأرقام.'],
    ['لكل عميل', 'ميزانية الإعلانات بتيجي من البلان الشهري — مفيش زيادة بدون موافقة العميل.']
  ],
  saleslead: [
    ['مراحل البايبلاين', 'Lead → أول تواصل → اجتماع → عرض سعر → تفاوض → إغلاق.'],
    ['العرض', 'صفحة واحدة: المشكلة، الحل، الباقة، السعر، مدة التنفيذ. مفيش عرض من غير رقم.'],
    ['المتابعة', 'متابعة بعد 48 ساعة من العرض، وبعد 5 أيام، وبعد 10 أيام. بعد كده أرشفة.'],
    ['مراجعة الفريق', 'مراجعة أسبوعية لكل مندوب: عدد التواصل، الاجتماعات، العروض، الإغلاقات.'],
    ['لكل عميل', 'أي عميل جديد يتعمله براند كيت وبلان قبل أول تاسك.']
  ],
  sales: [
    ['التواصل الأول', 'رسالة قصيرة: مين أنا، ليه بكلمه، وسؤال واحد. بدون بروشور ولا لينك.'],
    ['التأهيل', 'أسأل عن: البيزنس، المنصات الحالية، الميزانية، ومين بيوافق في الآخر.'],
    ['العرض', 'أستخدم قالب العرض الموحد. مفيش سعر شفهي على التليفون.'],
    ['المتابعة', 'كل متابعة فيها حاجة جديدة (فكرة، مثال، رقم) مش "بتفكر في إيه".'],
    ['لكل عميل', 'أسجل كل عميل محتمل في قائمة المبيعات في نفس اليوم.']
  ],
  hr: [
    ['التوظيف', 'إعلان → فرز → مقابلة أولى 20 دقيقة → تاسك صغير → مقابلة نهائية.'],
    ['الأونبوردينج', 'أول يوم: إيميل، أدوات، ملف العميل الأول، وشخص مسؤول عن الموظف الجديد.'],
    ['التقييم', 'مراجعة 30 و60 و90 يوم لكل موظف جديد، وتقييم ربع سنوي بعد كده.'],
    ['الملفات', 'عقد، بيانات، تقييمات — كلها في ملف الموظف.'],
    ['لكل موظف', 'أي موظف جديد يقرا طريقة التشغيل بتاعته في أول أسبوع.']
  ],
  accounting: [
    ['الفواتير', 'فاتورة أول الشهر، تذكير بعد 7 أيام، ومتابعة بعد 14 يوم.'],
    ['الإقفال الشهري', 'آخر يوم عمل في الشهر: فواتير، مصاريف، رواتب، تقرير.'],
    ['المصاريف', 'كل مصروف له فئة، ومربوط بعميل لو هو مصروف عليه.'],
    ['خطوات', '1) تسجيل.\n2) مراجعة.\n3) إقفال.\n4) تقرير للمدير.'],
    ['لكل عميل', 'أعرف سعر الباقة قبل أي خصم — والخصم بموافقة المدير.']
  ],
  manager: [
    ['الإيقاع', 'اجتماع أسبوعي 30 دقيقة لكل فريق + مراجعة أرقام شهرية.'],
    ['المعايير', 'أي شغل يخرج لازم يعدي على مراجعة قبل ما يتسلّم للعميل.'],
    ['القرارات', 'أي التزام بزيادة نطاق أو خصم يتكتب قبل التنفيذ.'],
    ['خطوات', '1) أرقام.\n2) عوائق.\n3) أولويات الأسبوع.'],
    ['لكل عميل', 'كل عميل عنده براند كيت وبلان وجدول نشر قبل أي شغل.']
  ]
};
function defaultMethod(role){
  return (METHODS[role] || METHODS.content).map(s => ({ label: s[0], value: s[1] }));
}

/* ---------- seed: one client only ---------- */
const LOGO_NOTE = 'شعار مجال: دائرة ذهبية بحرف M، و"EMPOWERING YOU" فوق و"Majaal Agency" تحت.';
function freshBrand(){
  return {
    colors: [
      { name:'الأزرق العميق', hex:'#0b1f3a' },
      { name:'الذهبي',       hex:'#e6b64c' },
      { name:'الأسود',       hex:'#0e1726' },
      { name:'الأبيض',       hex:'#f6f8fc' }
    ],
    logo: LOGO_NOTE,
    tone: 'مصري عامي بسيط وواثق، جمل قصيرة، بدون مبالغة. بنكلّم العميل كشريك مش كعميل.',
    sizes: 'بوست 1080×1080 · ريلز وستوري 1080×1920 · غلاف 1200×628',
    platforms: 'انستجرام · فيسبوك · تيك توك · لينكدإن'
  };
}
function freshPlan(){
  return [
    { k:'posts',   l:'بوستات صور',      t:0, d:0 },
    { k:'reels',   l:'ريلز',            t:0, d:0 },
    { k:'stories', l:'ستوريز',          t:0, d:0 },
    { k:'reports', l:'تقارير',          t:0, d:0 },
    { k:'ads',     l:'ميزانية إعلانات', t:0, d:0 }
  ];
}
function seed(){
  return {
    v: 4,
    agency: { name:'مجال أجنسي', tagline:'سوشيال ميديا · محتوى · إعلانات', phone:'' },
    people: [],
    accounts: [],
    tasks: [],
    deliveries: [],
    ui: { onboarded:false }
  };
}

/* ---------- storage: shared server (Supabase) ---------- */
const BUILD = 'mj-20261215-2205-v6cast53';   /* the id this page carries; version.json must match it */
const SB_URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
const SB_KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';
const SB = supabase.createClient(SB_URL, SB_KEY);

const KEY = 'majaal_office_v4';        // legacy only: where the old data still sits, never written again
const TABLES = ['employees', 'clients', 'tasks', 'deliveries', 'messages'];
let DB = seed();
let SNAP = null;                        // last state the server confirmed
let DIRTY = false;
let LAST_SEEN = new Date(0).toISOString();

const mapEmployee = r => {
  const o = { ...(r.data || {}), id:r.id, name:r.name, role:r.role_key, deskId:r.desk_id, gender:r.gender,
    phone:r.phone || '', hairStyle:r.hair_style || undefined, glasses:!!r.glasses, method:r.method || [], chat:[] };
  /* the department is read but kept off the object, for the same reason the delivery file
     columns are: the sync writer turns unknown keys into data jsonb */
  try { Object.defineProperty(o, '_dept', { enumerable:false, configurable:true, value: r.department_id || '' }); } catch(e){}
  return o;
};
const mapClient = r => ({ ...(r.data || {}), id:r.id, name:r.name, platforms:r.platforms || [], status:r.status,
  fee:Number(r.fee) || 0, notes:r.notes || '', brand:r.brand || {}, plan:r.plan || [], publish:r.publish || {}, team:r.team || [] });
const mapTask = r => ({ ...(r.data || {}), id:r.id, title:r.title, brief:r.brief || '', person:r.person_id, account:r.client_id,
  type:r.type, prio:Number(r.prio) || 2, due:r.due || '', status:r.status, notes:r.notes || [], history:r.history || [], fromChat:!!r.from_chat });
const mapDeliv = r => {
  const o = { ...(r.data || {}), id:r.id, taskId:r.task_id, title:r.title || '', accountId:r.client_id, personId:r.person_id,
    type:r.type, date:r.date || '', note:r.note || '', link:r.link || '', status:r.status, history:r.history || [] };
  /* the file columns are read but kept OFF the object on purpose: the sync writer puts every
     unknown key into the row's `data` jsonb, and a non-enumerable property is invisible to it
     and to the diff, so nothing gets rewritten because of a read. */
  try {
    Object.defineProperty(o, '_createdAt', { enumerable:false, configurable:true, value: r.created_at || '' });
  } catch(e){}
  try {
    Object.defineProperty(o, '_file', { enumerable:false, configurable:true, value:{
      path: r.file_path || '', name: r.file_name || '', mime: r.file_mime || '', size: Number(r.file_size) || 0
    } });
  } catch(e){}
  return o;
};
/* portraits shipped with the build, keyed by employee id. data.portrait on the employee record always wins,
   so a newer face replaces one of these with no other change. */
const PORTRAITS = {"p-mj-cnt": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCACoAKgDASIAAhEBAxEB/8QAHAAAAQQDAQAAAAAAAAAAAAAAAAECAwQFBgcI/8QAPhAAAgEDAgQEBAQEBAQHAAAAAQIDAAQRBSEGEjFBEyJRYQcycYEUI0KRFVKhsWLB0fAIFheCJDNjcpLh8f/EABkBAAIDAQAAAAAAAAAAAAAAAAAEAgMFAf/EACIRAAIDAAIDAAMBAQAAAAAAAAABAgMRBCESMUETIlEyI//aAAwDAQACEQMRAD8A850oFAFFa4kFFFFABRRRXcAKKckbSHAFWZIeTkiRVEjbHmPT/SqLb4w6+lkKnIhFuSmSyg9cE1ILNfD5jKmevKDVa4JjJRJeYH+U9asWlqxiDyMFLDPNnmI9sUnK+b+jCrihEsZJF5guAP1dRUJjcEjHSrUttdK2UdRH1PORk/aoHUuhbbxB3B8prsORJezkqkyPPrRTHkZCPEXApwIIyu4puu6MiiVbQtFFFXlYUUUVwAoxRRQAlFKRRQdCiiig4FFFLXQEqaGBnOQpIXc1GpAIJ6VmIo1k04mNWU4y7k4GKWvu8FiLqq/LtiQCG3yWK+IRuF3A9vpVK5RLlgYieUDHMTux9/erdu1q0hW6IEIXm5SeUGqjyHUPxP4dQsMe2FG56/6Vnt72N58IodMFxOSsiCNRknOw9c1Kwt41RQJAx+QMQoPuabAJFxA7hEAy4UdB71DeTQTyEJGeUbFmbmY/f/SuARXUMit/5sMmRnKSc32+tTWEZicFyrxtsR2p1pp/4psorAKMkd/erZ0y5xy+Eyqep/31qLkkSUGypcxqHliJ5gpwp61BCoxtgY7Adqt3NvNCZMoPN79vSqdor84XAyD61NP6iDX9HdCdxQDmn3cfhSgt0Yde1Mxk5FPU370xayrO0FJS5BopsoEooorgBRRRQAUUUUAFKdhRQn5kyxjqelclJRWs7FNvEWrO3a5yiqck5JPRQO9WIZnmUWkYCQRncnfmb/So4+ccsatgE5JHpTbp0jkENqx5R1c+tZVk/KTZoQj4xwnlt7eFZZGId3OAxGcAelR2cqW9q4QP4su4U7cw7fQUqQ+Jdvzt5F8oz/KB/amLJGoaST5nPlX+Ve1QOjLmNLaAiR1knkPmC9B7Vk+HNAfUJuZYWdgQqgDYUmj6XJr99HFbwFYgfTc+5NejfhtwRZ6FbLNLCpmxtnel7rlHpexqihy/Z+jSuH/ht4MavLZSDI3LDGc9a2RuB7URnMKj0wPlrot5yqmAMCsRM/KD0OazJzk2asIRSzDknFPw+Z4i8UUTheoAINcu1fQTpEhfw2MJOGJO616flCyKRgb1zj4i8MJNam6hiJOPOB/f60zRe00mKcihNOSOHyyloldDsBgqd8VAit8ydCdwO1WL2DwLt0XCbA+bp9CO9NtAOYj9J+XB2/etNP6ZWDV9+tOpDnmJIwfSitSqXlFMRsjkgpKU0lWkAooorgBSikpRXQFAz2zU6yiFfEjH5hyu/pjc/wC/WoIm5WySwB2ODVv+HTXETSRHkVVMn1wD3pLlT6wZoh9AXzCF4SeUEb7Ac2Pf96aIg+ZZNmY8wVeiqdhUd3exCNoYkBRgrZxuMDfemmee4hSablVegx3A7UiNaOuZmgwEOFkUg4+u4pbGNr+6VO3YVVl88DofnQiQeuD1/sKzXBOmanrOqCLS1jDAAtLIQAtcm8iSrWySO5/DDgpba0S4kjHOQK6tbwCBAoHSuMLa/ErQrZWsr23mRR8kbKR9NxWc4I4z4un1JLTX7SJon28WMAFT6HBrNlWv9eWmpCx/58WjpVynMpyOnU1hryS2tkMtxOkSLuS7YFZPUJ3jgDBTg1wvifQb7XNYmk1TV2S0R/kB2Vc7VCMYt9sslOUV+q03XUviJw1Zyci3nit/6Klqs6fr+icSoYILmN3Zd4JPK+P/AGn/ACrULSTg7hTkR7eN7hv1XHKXP2Y7fsK2nT9Q4d1+JWS3tzJEQQ6JySRntuMHH9DUpRgvSZBSm/bRxr4u8Grol+l5aD/w0xOAf0nuK59b3RhjWNwAOfIPevSXxO0dNU4UuXUc7Q/mj1OOv9Ca5Hwbptp/AbyS6sLa5Zr5LUvKufIyZwvoeu9N1Xf89fwSs4+2+K+mn+KZZGVBupH7U4HfFRxotld3ESsWCSMit6gEgVLIcuTggnqK0+NZjwzroatFpDQDmg1oiYlFFFABTqbTqAJ7RowziQZDDG3aprmdkjRRIVjwcqvXH/3UVtafiCCHChck5O7HGwHvTLi6HlhiQqGYAlxkkfSsm+flJmhVHIifh1e2BVI4lGASWyzE1FGwaUIclVGM+g71NFp7GY+LKqRqxy+ep9qdqskTANCOUBRDt3wMk+1VEyh+IMs5d15Q2dh6f7xW28E6hPoVrcXNvGWdslAATvWrSmBLdViy0n6ie1dt+F3C0Nxo8RmQF3Xv71RyZqMexniVuU+jAXGq8YXuhw6jHcTzfiBIohtwrNE23Jzg9ARnoOwrOcGnX4tRs/xFwrOUEkinI5T/AC/X/e1bxL8OXkAWKfw0HTEQJH0JrNaBwBY6CGu25pbkjd33IFKTtjKOJD9dEoy1y02S7US6IkvL5sb5rh19ZXEuqyTzzmKL8RljkjlT1XAPmPQHt1612+6lI0YjH6j961Kyhs55fCnROZzy+bbP0qpSx6XOGrDlN7w5psHFUeqWRjnsonZ4rWZAAMnJVmG7DJ6nJxtWW4b4WaDU2ubOV1WQlnWPyxrk55VHYD0rpr8FaSD4v4aNj6FR1qcafFDhI40RV/lGwqdl85LCuviQi9Rib+0D6Y9u45hIpQg+4xXFLvUG03hjUYI0XxLbFwhCgYcHlBOOvWu8amvLbHHYiuTcUcNW83DGtNDKFnzLMxOwwuTymuVPOmctXtr+M4lCzc6tzZY75Pr61c8ssDEE86NjeqCOEVc96vSnlV3TB5gObHY461rrpmIEZYqvMMHuKfSO/O7YPTAHuMUtalMvKCEbI5IbRRRVpAKcql25RjNNqYxrGqSqcZG575qq2WRJ1rWCs0IB5ubnBUEfpNK1wBa+C8Q516E7kD60+E4mUuRICeXodhiq7GOWVhGpYZ/VWU/ZoL0QI82RMQ3KG6npnrTGYuSu/l3xUjk84VDnbB22H0prryTlR8q7feuHCJ0kROc5PNlj32r0z8JGabTYjKVKcqlMdhjpXmqdvEYBcgKoAFdy+DurOOHLd+vhExsPQg0ty1+qY7wZZNo7rLqENnbhyVYr2rVrbiCXW9ckgeUQ2lupdt8c7dl/uftWI4g4jaK0Y75OwA7n0rIcJaEjaLL/ABCNWe780gb9Oe1IN6a/S9Gyy6/pn8JKK6tvknOcVoOtalpE9teOl0izxqWRQ3mVxuMD1zTtU4Vj0u3WLS54lQMTyeIML9d611bWxil5Lu7tsg5blYHf7VJLSt78RuvDnFBvbCNLh8TBRnPesmdR5j1BGa59qN7pFtHF4eoRJKTyxiOQczH0x3rN6f8AiGhjkdvnGai+vZJT3ozl9cCeJgn7jvvXnnjr4k3mpRXvD1vbRwW4uXSWUNlpUVzgewON67vf3cWlaPc3kxCrDE0rZ7BRn/KvJ01wZxLK4/MlYuSepJOT/emuLBSbbM7mWOKSX0iw0hXAznoKu5mhxlBzY3A35gfWoba3aTnZf0rmnW8hjkKkbjcHuKfM0nSTEZUjC8uAVXJz6UL0pRKXPLzdNz6b0gO/tT3FfsWvQUUUU4LhSkZFJSiuNaAXLsgj5H+YgnA/vUl3ztGirnlxn5jt600Jz4X1OR7U+6KwxjI5wNwR0ye9ZV0fGRoVy2JQiyZ+VTg9iegpbjw4SvLOJWPXlGwNMZyr80eft2oktZmQTFSqt0Y7A1UTC2Yq/OVBA/2a6T8Fdfgs9VutFumwl0PEhJP6x1H7YP2Nc6gyIxsSCdvekWeWzuRcQyNHLEweN1O6kdCKhZDzi4k6puElI9SX1jFcWjdBIhyCB3HSsRrfDmqw2kE8esX0tvjLQnBVfsB/esJwJ8QIOJbURXLKl9EAJkz83+Iex/pXUrWYXNuBGAxxgisnuuXZt12KSUkc1bSYZrVWXWmExOCrWoIHrvmsY+jwrKsFvPdXkn+FQg++On710u/4NbUH51ghB9WXemQcLPp46xgdwgwKv/N1qQxKxNejVtE4JtbNjeTRq10R853K+wNbFG5iVIsdNs1dlX8OhLHBHata1zXItNt5blhzFFJVB1Y0u25PRZtI1b408XLaaOmhQSjx73DTYPyQg9P+4jH0BriaRqxPMCT2GcYqzrWp3Ws6vc3t5LzzyvzH0A7AegA2AqAOIfNjmZtskbVrUw8I4Y11nnPSWIm3GFbdhgClVCmRlWPfFQGfxCCcBunTY1MiRhcScyE7rg7E+9WlQ4kSsCiBcAZYHIO9P6tnNNSZnDeUgbD6+9PHSn+NDFopdLXgUUUU2UBSikooAlWZgjxkAoemRuKFkijAjbBU9Cex7/ao8jvUU3I67vjBzt1pK6mKTafYzXa20mLOFVZPCxg9x3FMeaWZB4rsQowuR0HoOwqPnAOV5txjHX/8pGYlxzSBzjcE9KRGizEVgtCTzOzk7Y6Y96rPMJJGyo3GTUpVwwR9vVc9aEhXzIBzSN0I7VzTpa4aM0GrpLbuyOp8rDrXduE+L57F40vchD+odBXIuFdKkbUVYowUdyK7BYaTHJCMoCMUhyppyNDixaRvx4rtxBlZl3qhPxNbkZ8QFj3zWpT6CyjyMVHYVS/hFwDvK+PTOKXTQ55v+Gc1TXPxJ8OI5Y9h2rXtZsnubN1PmZhislZ2IiI23rIG2WQjIyBUPLGRa1HAuJ+HZbC7MixnlIGSP5h1rDSIDF2z656V6B1Xh6C+TLICT/WtM1H4d20shwhjY/qWn6uSvUhC3jPdicuTmQZyHHuN6m8PnYM3XqB0rYtb4L1LRUacQm5tlGTJEu6D3Xrj3GawKsrjKkEeorX49dc+1LTLulOHTWAAe/WlNFJT6WLEKt69YUUUUHBQCTgU4IM4NKPKuB360mcGkbb3LqPoarqS7ZXcc7so6CognOp9KlV8SSAjfciiBfyzn0pctKWGA2JGDmslo4S71e0juVQLLII3YDGc7b1VRcg/WlUFWGCQRuD6VFrUdTx6dHv/AIZTIw8GVlTfK4zj6Uad8PmgnEsnm2xgjpXXPhteW/HPClvecqfiovyLlR2kUdfuMH71nZ+D8fIuCazJWzX6s1YVQkvJHPdH4VS3AKJv9K2uztDCVRlwD2rJw8O31u/kwfrV9NKumx4iKoHelp9jEFhhrmzwowP3rHS2pJIwordjpnOg5sGqT6THzHK96gtJmpi2C71IkXpms1eaf5iFAAHpWOlRoRgLmuo4yPwcLvVV7RZTkipXllfYIc96khjkYbjGKl0RSZTlskVCCATXBOPdIi0Xii6htsJFIBMqrsE5uo/fNejjbYQs2ygZJNeceO9cTiDiW7u4TmBT4MJ9UXbP3OTTnC8vJtCfNzxRglmcdfNUizKeuRUPWkxmteN819Ml1xZZ5ge4oquciir1yV9RW6f4y0Xy3U01mwetNDHHXemsdxSYwNcfmu3+ECpI9oj70xz5CfU075YB70AMQbkUSeUgilj3omO+1AG/fB74g/8AIvEitdORpd9iK6HXw/5ZPt39ia9ZRXMdxCkkZR0dQyspyGB6EGvByHvXaPg38YotDgj4d4huCliDi0u33EH+B/RfQ9unTopyKW/2iN8a5L9ZHohsDcVG5Z9tsVFFcR3EUcsTpLE4DI6NlWHqCOtToo2bvWezRRWKlc9fpVeYeU1cn336VTl2Ug1WyaKbKgGCOtV3to3OyCrMhB2/tSxggUI6ygbFAc8uwpfw8YX5RV9gMb1qvG3HOlcF2Jlu5RJcup8C1Q/mSn/Jfc1OMXJ4iEpKK1mq/GDixNC0JtNtpMXt+DGAp3SP9Tf5D6+1efTv0+lZLiDXrziPVZ9SvpOaaU9B8qL2UewrG9K16avxxwx7rfyS0XoMUKd96Q0gO+atKRX6HFFMLZYiigCUORTWO+aKKAEZvyx7mpZGxGB7UUUHRI22pshyc96KKAEU4p3Pg7UUUAbJwn8ReI+DJMaTqDrBnLWs35kLf9p6fUYrrGh/8S1pIqpreiTQv+qWykDr/wDFsEfuaKKqnTCftFsLpx9M2+z+OHA18gzrJtWP6bmB0x98Ef1q/wD9SeDZ48pxPpJHvcAEfvRRSs+NBDMOVNlOb4m8FW+S/Emmk/4JCx/oDWFv/jtwbZKwguLy+b0gtyAfu2BRRUocWD9nJ8ua9Gg8TfH7Vb9Hg0Oyj02M7ePKRJN9h8o/rXLb3ULnUbl7q7uJbieQ5eWVizMfcmiimoVxh/lCs7JTf7MgJxtSZ3xRRUysQtQKKKAIQx52HvRRRQB//9k=", "p-mj-acc": "data:image/jpeg;base64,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", "p-mj-dev": "data:image/jpeg;base64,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", "p-mj-dsg": "data:image/jpeg;base64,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", "p-mj-hr": "data:image/jpeg;base64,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", "p-mj-med": "data:image/jpeg;base64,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", "p-mj-mgr": "data:image/jpeg;base64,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", "p-mj-sales": "data:image/jpeg;base64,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", "p-mj-sls": "data:image/jpeg;base64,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", "p-mj-soc": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCACoAKgDASIAAhEBAxEB/8QAHAAAAQQDAQAAAAAAAAAAAAAAAAECAwQFBgcI/8QAPRAAAQMCBAMFBAgFBAMAAAAAAQACAwQRBRIhMQZBURMiYXGRBzKBoRQjQrHB0eHwFTNSYvEIFiRyJVOi/8QAGQEAAgMBAAAAAAAAAAAAAAAAAAQBAwUC/8QAIhEAAwACAwEBAAMBAQAAAAAAAAECAxEEEiExQRMiMlFx/9oADAMBAAIRAxEAPwDzmlCAhaYoCEIUgCEIQAJQCTonRxukdZo1WWpKOMRdpILt5E/a8lVkzKPP07jG6MVHC+R2VjS4+AvZSGjmae+1rR4uWSkdIXFkbXNb0bpf4BRGhnvmIeD0KWrPbLlikx74JG/Zv5FQZtSHAi3VZOR0sUdtct+YBVWok7Vt3sBcNnN5eaFyLQPEiAa7IUboDGTJTlzor2sNLfBPY9rxcfEdEzjyq/8A0puHIqEtkitOAQhCABCEKAEQlKEACEIUgCEJUAInAXNhuhPy5IS86X0+H70XGS+k7Oons9Fugia+73j6pv8A9n8ll4RmeHVAJB91jef6KnSNEbWudqW20toD+miyMJOcA6yvFy7kwfmeizm2/WOJaCqndE3LBEA4924+661/FZZILtmkPaE+4Dt5raJnMpmksuZGtv8A9f1+5VeHODKziOs7Qgtjcb6g6quqUrbLJirepNNhjqJyTE2Qga3AV52G1zA0vacpsQ4c13jAuAG4deOVjbEbEb+H6rNVPCFM2mLAxguOY28kvXKlMYnh016eeGROillEvcu0ZgBfVYqUFspdHqRv4rofHHDtRhfayQMcI3a3BuFzp2YPzC1+Y5JnHk2lUiuTG5fWiZjg9oI2KVQx9192izH8uhU608V952I3PV6ESJyRWHIiEIQAIQhQAIQhSAJyQJUAOjbmkaDoCdVK8iSrY0atYdh1UcOji47NFymxPu5zrd46aJLk1ukhnCtS2ZUStGrj3dT5gbn1upqeoMEZlk1mkBfY/ZH57BV2xAFwePq4w3N8NbfE6KvnMswzH3jc25DkEtsv0bPw/h02KzxU/OVwfIfDkP30C9I8I8OQ4dQRBrQLBct9lOEmzamRnfk28Au50sWWnF7iyzs1971+I1MGPpG/1kNRSszZha6xlVCBGTc68is05122uLKlUxlwIGo5pa1sal6NE4ioIqunfFI0OZbovPfFGAuwfE5o9fo5N2OK9O4hTuDXOLTouae0PCDW4XJJEz65gJuN7K7j5HFafwX5WL+Sdr6jh0kZjuDqPeaRzUjTcApW6scxw1by/JMi0blBuBt5Ld41arX/AEws0+bHoQhPCwiRKUigAQhCABKEiUIAVCEKSBXEiB9rd7RGHsz1UTAdCblMlPcaPirGDjI6WZ+lmE+WizMz3bY7jX9UizWzjLkGxcXuIUeFwVFXWRspoTNLIbiMG1xyF+SgdeRoad36nwH+FksBxH+F1xqg0OcwWAPU8vRUU2l4XQk69OxcO8W1fDlLGzFuGKuKNo9+M3/Bb5gXtHwPGJGQNM9NM7TLKy1j0uuRVXHeOUjWsqqNzWOgZO0GQNc5jnZRYBpF/AnTqtwwWohfV9liGHtjrIiHujkYA8c7m2/mPklLnqtuTQx32eprZ11zRuTdu91onF3H1Pg0r6aio5q6rGmVuwPit8mmYMFFQLWI+VlyPEsS7Wvcyng+umeWsDQA5/lf7zoBqqZS382XU3r7orDGuO+IHhtNS0uGUx3lkbe3wOvyT5cKxigH/PxWDEIHXLw6LI9h/tI5eBWoVPEON1uLGgo6CGB7BKXNkmkDm5CQQ5+xvbcC2yu8G4xVY9K6mlbMHMPfzm/zVuSaS20tFOOop6TbZyzHacUPENbBazRIcvkdQsedJPArbvarRtpMeikt/NaQSOoWoHWx8U9x7/zRnZ406kehCFsGaCQpUhUEiIQhAAnJqcgAQhA1NkEDKjQstfb8E6A5adwvo6w81HOc0ltSfBTWGZjL91gu49f3ssmnt7NCVpEnuxEk95w+X6rovs74RbitEJZ2B13ZrOFwueQNdUVDW6XLtbL0x7L6BsOGRd0ZSAleTblJIe4eNW22VWcHuIY0UkJDBZhL3HLz0BvbZbLhvCf0SITVGQSEm1mjNrvc7rdYY4WMD7gWWPxKsErg2DUAEudyAStN69Y8pW/EVa5pGATtDu60EWWpYdgsVdGXsDWzFo1cwOuPit6dSslwV7S/ca67rUOH6n6HXtikIdCXOYLbsI/Cyj56d+UYiq4TmlmcH01K4n7RDr79FNRYBHg7HvZZrnanKLBdBqXRloII1G61HH5xEDd3d2XNNvzYTMr04B7aZmnFKSNo1Ac77lolOSSQVsPtGqPpnEcriSQxoYL+JWGDBn0300WnhWoRi532yNjEIcLOI6FC2k9rZlPxghCEEjUIQpAE5NTlAAlabEnokSP0jcR5KvNXWGzrGt0hoLny62DALmyZ2l5D1OqYXhkLuZcefRMpzZrpHal2yzB4y+CSR/xWmgcD9Y6wK9I8H1E1DQsablmmvReVmSPgdFVR+/E8PHwK9RcBYtT4lg1PPEQ5r2g26JTlJ+Mf4VLbRsdTxAZJm0tPd0rtTYbBZCroZazDGspp5aeQD+Y3c33uoaig7Ruenf2ErxZ0jALj1Wstq+JaapfSPxONzmE2JiEeZvLUX1ScLszRW68Q/ERi+GMjooKl8jXXs5zruVTAsKqqSftqiSR5uTqbgXS4jJxG/uFsry4XzB4Nh4Gy12tmx2nOWKodFK7QNMucuPiLK3+Nvwlw0tnQRXzQWje8vZ9k2tbwWAxiSSpkcXXDG335lZLhuOqgo2uxieOaoDTIcrMoBtpzWp+0DHo8JwSqqnFolcDkb1cdAFVCbrSK7vU7ZwviGp+lY5XuvdgnLG+QRRsLpHHYArG0+Z+QvJLnkuPiSf1Waom5S8HUtv8AgtdLS0YW9vZTm/nSf9imIcc0jz/cfvQtTE9whDJ/pghCFYcjUIQoJBOTUoQAqZOSI226qRou4AKtUOOcjk1K8qvFJfgn1srynO9reSlOw6bfBQs1c49VaEZMgB0JHokxgfTsaYyxw3Zceq2n2YcTzYNiTqCZ5+hyHM0/0H8lrjBlcCB7pH5fin4SzJj8A/qJC4yJVLTLMdOaTR6vwPFGVMLMzwTbQg7q5iNA2uGrDnb7rhuFyXCZqzC2sfATJDa+Xp5LqvC3ElJWU7Hl7WyDRzXbgrKc6fhszezC1FFjDXFkbmlhuMxa69vuTKTB3wSGaoGeXe5H3LfZ8Vpub22t1WpcVcRU1NE4NeM1tAFLbfmyx22vTDYviIhc6Nzg3S7tdguAe0jH341jIp4nf8SD3f7ndVueOV9RXvldmIY86+Ph5Ll2Is/8tMOia40JVszeVkbnSJqGIPkbf3QFfa8tklsdiQfRRUGjHOAub6C3kEjTftXOHvEkDzO6dESC1tTuhTSstESdwVCn+O9xoTzL+2wQhIVeViIQhSAJQkQ4hrC53uhcukltglt6RZpWXJJ6LGVRs94vqTa5WQZU2iPZt1y2B8VQazPN3thuVm5b71sdies6HUsBlljjAtmI9FfxGNsU9hvqNPJS4HB2k3aHYED1P6KXEI2vmLxzcSFwdEbWtfHn0Bc039EyA9nidLLyzgO8E4ExwtI2sQfVDWg5HW0BBHqofw6X073w/TtqKFoyhzS26bWYM+GbtadxYbctFDwNUg4dEQ/YBbzNA2WIZxYkbhZFeM2J9Rz2c1cZOaR3hcrGzwS1D7yuLr8yt0rsOzOOVxt5Ki2hbG1xyknxUdiWjS8QpRHTOu2wHzXKcQZfEKlw2zALs3EX8h4AtzXH8QafpTzaxc69ug5fJO8YR5X4WKJpZROfe3PfxUYsC9rddB8k5jgKCxPI6KOA3LDzcNU4hNkko+qcCVUU7ycg13Cx75XMkPNp5FMYMih+lGWOy8LKQqJs1/sp4cE2skv4xdy1+CoQhdkBzNuSW199QdCClt9ZrzF05o58hus66dfRuUl8GyObBCGC+YmwHMqvG1xa427u2ikID5XPItYaeCtNjyUeo7ziFUWGQweMRQNeRbMS438AVWfJnqAL7DX4q4XCnob/ANvPxWJpyXPe+/7GiCS3kvA3pqfn+qKItexrHaG5BPxTpJA2Bw5C4PqFjXTFkQsSNd/VQSmd49m0DpKV9M73g0FvkuliCRkIaRcgC64l7N+NcPpXUzMVqPos8Y7Mvc0lkgvpqNuW69BYfNTYjRRVFJNHNBKLskjcHNcPAhZmbG0/TTxZE14YB9FLK7VtgeaixDDTHTEgEkrbo4Gt6KKrgbKMp2Cq6Fvc47xRQGOgmc6/es3blzXG8Ya2PEix3vAhz/C50Hou2e17iPDsDgbRmRs2IFwf9HYdQOrj9keepXnv6TJVV81RMc0j3ZnFPcaHrbEeTa3pFlgNjGeRIPqo4HZOzvyOvr+imqvq6u/J9nD4j/KilDSPI/v702KMszNGYtb1uFiZ2nO8HzWRa/OS0b5Lj4FVK8ZZwRs5pspOSGNnX5KXLY7nXbVDW66dEbyW6BdI5YlrbEoTndPVC6VNfGc6T+jvtDXnZPuQ3XfkozuPAqdjdb325eC4Z2voyJheQw6X3WSDQ8tvsDzVKms5xN+V/JPlqiS7JYNaLXIXJ2Lic4NmtfcHVVqI3jF/tH5XVSR+d5O6u0zdABa40QH0K9+WnLQdz+/uVSe/Zi/IC6lqnCSRotu4en+AoJ3aOI5963QIIJad7rnx118F6T/071rZuDpKU3tBVSN12F7O09V5qiuRa3kurewXin+FcQHCao2pq9w7N7jbJKBp6jTzsq809oLcNdbWz0xlDPEdEx7b3FhdPa8OaDflutC9s/FP+2+D5200mSvriaaAg6tBHff8G/MhIzPZ6RoVXVbZ549qVfS4nx7jVTh7s1M+fKH3uHFrQ0uHhcGy1Smb/NcdUS6NJ+ASwkMpHE9VpJaWjKb29lisk7QQkf8ArA3ToLTRn+oC5H4qkX6svbQAKSGQwyB7Tp08EATwuAkDv3ayMRb9Wwjdtj6olaI5mvA+rfqB94U9VFmpX3N8ux6qSCqQMkbm7G6jbu49TZOYc1PGSD3T96a2zWk9FKOWMlcT3W7u0+CE2DUF7tzt5IUkE0hO/RXIm5qKaW+4Db9EIUM6n6MjPZUL3jnoFQc6zO8SSdgOqELk6YRgNc3PsCSVbieAC6/KwQhAIruIdKTyGihe45jfd10IUkFljczWP2BHoVZhc+CRkkZLHscHNc06gjUEIQhAz1R7MOM4+KOHGzVD2Mr6UZKpl7C9tH+RAv4G64F7U+KTxZxXNUQuP8Ppx2FKD/QDq7zcdfKyEKjFCWStfgxmtvHO/wBNHqTd1hsEy5MYYGtsTqhCvF0NNzJzKR7ix2mgQhAFyB30imdGPeaczBdXoHNkhyO2cP8AKEIAx7c0cBa8atcWnyUdQckBHM6IQpRDCAWaLoQhdHJ//9k=", "p-mj-vid": "data:image/jpeg;base64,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", "p-mj-prog": "data:image/jpeg;base64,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", "p-mj-uiux": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wgARCACoAKgDASIAAhEBAxEB/8QAGwABAAIDAQEAAAAAAAAAAAAAAAEGAgMEBQf/xAAZAQADAQEBAAAAAAAAAAAAAAAAAQIEAwX/2gAMAwEAAhADEAAAAfnI18AAGEyjGZiLNUy80ZdIhMUgQAAMBCWRIGadObsjOed6Z6OxHmZb+dkzjlq4IlcwEAAAkY2a98vTa/Hv+HZ5myfWy7OT0du0PNr9r4E/lGXr+R6XmEtPCImABCYlgA6OfsivQulVyxa7J6fzbu5dvomXkeHN2/hpvS54PAsPhasmsbcsJhOACYkABa6p7+bT6vm2jgzd63s9rlTy1WzmnrVd1hyc1/1NvO1RR6nlomEAMiQAFnrG6L+j5171PP3eh43V5PPtb9XhewHbu4dk3yVP0Knsxc43YUTCZAExIACYlr1bJTLbi17/ADu7fl1zsw9h9eHpy8WOdT4Yev5QVMBOACYBIAYI3XSj27Dsj26rjy6X/dSeienTlPZL+azq2et5cxMUhAAgmE5YYcry15Y876O/z8pq2cnZ15dfJ60901nXLB88qfKxyx2YtmWpc7owy6xIqcNcsvdEgmJxDfox1Itln+Y3LhosHZ11/j30UHby6sm1o29OeQCEwGTFSQS5kAAQBjiIsfhCrDIqQAAQAAf/xAAmEAACAQMEAQUBAQEAAAAAAAACAwEABBEFEhMwIRAUICIxIzJA/9oACAEBAAEFAv8AsiM14rdWfTPeMZr9kpr8r6VEzM+Z75xFbqBZY4ahczMWDSE7dyq3YnPnrCMyUSwrXStoigK9goqTYJXOyIo0hNXemrbErkGda6tQjmeXgf0PwfRlHFaiGLjrVirGN9w+MSARQBFcc1CqIMUdarH9+vhYtOnOXZzfXjbo+O5ire/uFSnUlsi81JxyHvG1lyavzi4Xxns6rdW5SrUPZsURFCn7rpOwtPsFvTCp9uKHwwIbystsHq6ttn1CyfYWa49nI7a2op205sw2rYArbAW8VhdNWQhrzNtt1aNg6t/5rIBmdi8cqpbasWQyazYIrmdgxRxDLnXDzc9Smmk9JeTB5JyTswy2hlW9sxMAkVERVyZG81ArNz3HcN69NbxXOcE1cmsZuaUNxU88SCmiRFV83muexPhz/oaSmpCSoIZErjEOOnsmQ7R/3ef6Q3yDYodtScRV3cZMlSFpHZu8l4GXRcq2znnNcxqJzUOc2rW2+16UCiOspxS/2fMWLMRszErzSBGhXQjsHV3bbf0z881M+gftKLYy3OpCNyxGhiKYzEai/mdU+uaz6SXxj9qSirQ+RYL5FwMxQROL90JAprPyz8onzMyVYoGEstN1jYRbavtTCyF1wb2TkqxMVBZ7pGvtFWmrmi3YwmFjp//EACIRAAICAgIBBQEAAAAAAAAAAAABAhEDIBIhMQQQEzBRQf/aAAgBAwEBPwHTgcBqvoiqKOLKJKto+TGhJHgcU0ZVW0PJB0LL+jnQsz/qM3fjb0z7aFE4HxqhQJVGEtscuMrMcr7ROQpF2eoyquO+B9C/S0N0N272owrqhPifIKPVslGtErFH2g6ZViRllS9nEcdseReGN12yc+WlLZyb2//EACIRAAICAgEEAwEAAAAAAAAAAAABAhEDIBIEECExEzBRQf/aAAgBAgEBPwHR5EfKKSf0TlbLLLIStbS9E2NvspUzC9p+iSs+MUR4kYPHvbqV4GzkcxyMdyktskeUaJx4+GRGu3TYnfJ79SvInQ2e2RVKtm6M0rdlWcRv8ISvRySHk/O01aLobMcbfZTaFNPacP6irIR46cnsorb/xAAwEAABAwIDBgQFBQAAAAAAAAABAAIRITEDEjAQIkFRYXEEMkByEyBCgaEzUmKRsf/aAAgBAQAGPwL11FdX9B0RUBQTGzdgKo1wD99hMFSrKchVQVXWHFB2IKqyspyqyq0IxdFp4U1Cmnqm9vnd11DKY3moV/m7jUGM5u4/ylOxsZrpiGqGDI3kVIxfyt7EzDqv1Gz3WXwz+5Cl3iFOdMP1hB+U5Oem+atDWiFjEtBh1D2RyNCGV3DspYSRzRe8HM6xUWLSWlbj9w8UWuFE413S1O4BsQBptP8AKCvh91DmnvCusrf7Qoi4jcffoVRwH3W4C49AoPne4H8pjJq93+aeIwoNny02TCOI5wAaYhTNCoa8EjgoLRKomchVMw/2N08+G4td0WMHGTIOyFQIS4xyWYNrzUi42DIAZHFHFxDLjqRweMqKPw3Qbrec1UIj3KA+Csz8SZ6LsnHgKarPcERtuFXY6ODSdZvuCKg7BbZkZUrEJuWnVgKQg8XO2ytlWYp/t18qnZau0t4upr9Csp+WODdU7QfqbdSrbCSb2Ck+gBbQ9F8PxFj9fJSFlAz4h4IvxHSfRXRwnDNHkRc6pOl//8QAKBABAAICAQMEAgIDAQAAAAAAAQARITFBMFFhEHGBkSChsdFAwfDh/9oACAEBAAE/If8AMXQuD7v7lqwCN8vxlo1nDTEw661q3A3AyMA1Uq7+7iA0nE5U/rc0QeZn2q7muPZg31X2Y/KLu5kmXxqFtIqAt8BKUQ8EZgvg5d3Gnh1FwcZhwbBXvC10upapFTbwhnIzVCTKfTiYK74/lX26hveiWrrKXMY7I2fYnxmB4iHUolpELX1M/iilmVK22CNYdUq0yzKw+UrTkZhcZCOh79Ne0BO5CRUBC3zBjuFM+7Ndngg+Hycpo+DSbjXQwKz7gwg+YOTZ5KsYNhtRA7kQaaaK4XpiUIl3Lz9XHrx+8FIbEMuWiZG00S6D8QfKQq7+Jn1ihqou1rj5uOxrCsLDnEujy2FX8cQLnsb3c/qUwrti2dOknS+rH6mKtmC94WO1wsP1AP73BQV4aUHtKsUAxLkfFL8nsxL6CkqfaV1zE2wVw0o+J5SD2/8AVdPwBkKvZX9QmYZKEFyv6gVh+ZhKY9KQvQqm8XhQluABhrDB/I9MMEcxQzQz6DL37xm8jPASxQCKLuL9kV5WXU7Cdk5VB6lInYf6j4iZ7HDE1RH1KZlINTdgVmmuMYBCPaKHbSvx1VZ/4uX4C4Ivia36lKKpnafEpN6hm9h9Q6rT/kzMfelEeKSu1WZhyokQygsP1FYdRw5mNHYNk0aGSI4NQ77CAGsG4O8A2HuzsFb+I6D2gjroqG5kd5vmQRLmprsy5NNhg16RXTwvS6YSI/itelVjqYL0q7eBnuMFZ+4Omz6lzvCzMes8UYJx6ElvRHWJb6cxhqRL+7lWN4xynDGA59NIV4qVlnDkZar5WUcmY6h+Az8CMAVzxR2iiIElzhKwy6qY+RLzA+YgBo8Dyx0z/rwQexLdk1NP5m09D0olSpbHgh91GXbx7RWl9qwp61+X/9oADAMBAAIAAwAAABB//wB3kK51/wDzv+bfZA3rGP8A/wD1pBZDQ8yc/p8oSIVpTBm988fsLgEUBXBd8+zLHBgjWN585OS4hmF49t05inHKBWs/1LwdKzZc+e/QcUSSPegFww8dAceAc/8AQPP/xAAgEQEAAgMAAgIDAAAAAAAAAAABABEgITEQUUFhMHGx/9oACAEDAQE/EPIXBPZ+8Xr8BiW9QTkWaZayFghruONko4JvRN49ZBdCDvHNCoYu59AlUu2LCGfJAdRIXcAFEEbuFD2f28WU0i/iYVUT3kQLGIZ7e8Xw9j1ALSDFAwg1HZfOQnkIUOptyJaCL6wXiCdnJtJQXBJbngXkQzQJhc1zBbIAF5l//8QAIBEBAAICAwACAwAAAAAAAAAAAQARITEQIFFBYTBxsf/aAAgBAgEBPxDioobgtZgPkmsfwPQalIk3A7J+y7OmxqgnDMu2JiZej6SurB3xkuRlrVRWnMKgw7IlPYpTBuKilbjpqIP7/nD0tpb1EKtvCtYZQaqx3Gr7NBhBASuCQ+OwjMYPhEGPqZQgTncXnYR2FVt4SyqKypeN5nmFvlY7AaolL7l8hYHsBU7f/8QAKBABAAICAgEEAgMAAwEAAAAAAQARITFBUWEQIHGBkcEwobHR4fDx/9oACAEBAAE/EIH8NMr+CvQPdUTS4ZfEzXICh0PSA0Qq1SiJqFyDLAAWLVVcsQsVpVwQbLXK9ye6pnjkP1HUPMBnh8zGIXkGkviILKlhtb76mDRAcNlH6/7moWi2BXcatvIdymlpFQNtbuBmCfMr+Q0wCPCxx/ktTm8ld8PzMERS+zcoYV8uo5Gw/Qg7CNmT6lIKGKTHxBa+xaNwahb6Xv8A+Uetfw4HtNDt4mdxSG7bv7uFWtW+oO3DqZ5ucQdIs06+WHwXVuoKqPaGEHe2hVPFTICiRu8SqAd1nw/wHrXDgFspYUS63iGYzADiILvxGUSiwLWAeWXmMI0g4qZV67hVsCK27I7UKLam5XtPZQhusT/31Hy3iuCnOPEPAhMvUI4L4YALp+ZQFE6i/u5wQ+WKjgcmahl+izzVjDgK7eqR9T2WMaDsO663AMSXBbW5xit9wAspAG+D/OIa8+Gp+YA6tZSnzX7ncRCBXi5SeFsB1bmZxPI/qpC5U0iF5y3/ALALnmNGg7yEuuyy+5D0fetCy3ulMCHDwF9y8RtF6EPTn8x65Ve3aUyng3AVNCLCJdbBhN3WY1YwqkhuzBOnfcHwyNR4QglAolUFb5uYpMZyd8t9fiPJdBAOFtl8YmsdywTS/I/MrMOMA/7ufYnuI11kr2At+EQ1HcvJ/wAzjxUOpWN6rzsn2Q+/xR/qoaMtAYXeW2DgWRWjUZxRVYEqx0BfkjFWdjF+mFuA0pr50fbDAgBdiCD4AX4jVR1rfN/r8Pcew3DZ7ob5deuKRXxfmH1WctG7p80kcnZq4dU4WuWojWIeLou3jb/UrSwNJ/UREtTK+Eh0X1i5Rmg5jJJS0Lqmx/NSiTY0+ZPugz5j6Po+03BDKg1NOx7HqLMSTjCI/wBhB+V0LGy1GKcssqNlG3zFJrbHD9ePEqOCmma6l06c8DkYZVoNRyX50rCteYFhI0KACgDgD1f4cPCPk3/Yr7nYFl+Y40qzL6qMoCwApfuoNKVQWfvJHuhcpfN4l9RJQMripizBb7YOSkfGz+b9j7D0PQeJiOwevrKevNXkv9QNkoqYDC8iMTgWMJr4ibI7BlhDdAYIg8UQ6pV93FYLt3H1Y69T2uJhRH6xltQtk3BJbOHhlHC8DBepyUQp4FXUrAK1Q4GKhZl+UFRyeq+j7rqCgW76IgVHY4RxESKL1PMrbdHqDLFGqgn5vMw+xizaHYR9e7bkZYbRH+0z/p/kNtXL95ASzboJSo3TjiIGTiG10kcNtXxM4fpFtC3qXwYOE3MGsnohiYvbUAh0Xh2/iOD4mCil78ygtyTSPsBdFwPKJDdviI264xDicpmYnqoZIeJNZ10wF0dpqhfDmOAK95QIq6POvojAAAv4jviA8zaWB8wvIgp89kXmmB4PXpeFB0Sxy2zioFgjyPmfMK/cVbgmcmzUcjo3PhvOMPxDnsn5mD3OyKCALxAIgVOXwRduJrtgGwD1DeE5HfoktOZsMnmVcoS5ombBqKq0Hyy4P/bucJNcEEUPY9wq54FZPJYrtNdRFEEEDYncGcV30Ph48bZiwvXB6OCbTA0QyRCzHgjdx7jHcYOIj8iMFEczNdFs+ESyj1BQonmLaM64vzfyOsnVdjujv/HiHZcruBiEpd0X3NejDdxn/9k=", "p-mj-qa": "data:image/jpeg;base64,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", "p-mj-data": "data:image/jpeg;base64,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", "p-mj-sec": "data:image/jpeg;base64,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"};
function portraitOf(p){ if (!p) return ''; return p.portrait || p.photo || PORTRAITS[p.id] || ''; }
/* every avatar on the page that knows which person it belongs to */
function paintPortraits(root){
  try {
    (root || document).querySelectorAll('[data-pid]').forEach(el => {
      const src = portraitOf(P(el.getAttribute('data-pid'))); if (!src) return;
      el.style.backgroundImage = 'url("' + src + '")';
      el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center 28%';
      el.style.backgroundRepeat = 'no-repeat';
      el.textContent = '';
    });
  } catch(e){}
}
const mapMsg = r => ({ ...(r.data || {}), __raw:(r.data || {}), id:r.id, who:r.who || 'me', ts:r.ts ? new Date(r.ts).getTime() : Date.now(),
  text:r.body || '', taskId:r.task_id || undefined, title:r.title || undefined,
  senderId:r.sender_id || '', readAt:r.read_at || null,
  filePath:r.attachment_path || '', fileName:r.attachment_name || '',
  fileMime:r.attachment_mime || '', fileSize:Number(r.attachment_size) || 0,
  threadId:r.thread_id || '', createdAt:r.created_at || '' });

/* ===== THE ORDER OF A THREAD =====
   A message list is chronological in memory, not only where it happens to be drawn. It was neither:
   the read had no ORDER BY, so the array was whatever order the rows came back in, and Postgres
   rewrites a row on every UPDATE (a read_at mark, a reaction, an upload) and moves it to the end of
   the scan. That is why opening a thread rearranged it and why his own words drifted to the bottom.
   One comparator, used by every path that builds or extends a thread. Time first, then the row's own
   created_at/id so two messages in the same second still have a fixed order. */
function chatTime(m){ const t = Number(m && m.ts); return isFinite(t) ? t : 0; }
function chatTie(m){ return String((m && (m.createdAt || m.id)) || ''); }
function chatSort(list){
  return (list || []).slice().sort(function(a, b){
    const d = chatTime(a) - chatTime(b);
    if (d) return d;
    const ka = chatTie(a), kb = chatTie(b);
    return ka < kb ? -1 : (ka > kb ? 1 : 0);
  });
}

function assemble(pe, cl, ta, de, ms, of){
  const out = {
    v: 4,
    agency: of ? { name: of.name || '', tagline: of.tagline || '', phone: of.phone || '' } : { name:'مجال أجنسي', tagline:'', phone:'' },
    people: (pe || []).map(mapEmployee),
    accounts: (cl || []).map(mapClient),
    tasks: (ta || []).map(mapTask),
    deliveries: (de || []).map(mapDeliv),
    ui: { onboarded: (cl || []).length > 0, logo: of && of.logo ? of.logo : '' }
  };
  const byId = {};
  out.people.forEach(p => { byId[p.id] = p; });
  (ms || []).forEach(r => { const p = byId[r.person_id]; if (p) p.chat.push(mapMsg(r)); });
  /* sort once, here: every screen that reads p.chat afterwards (this thread, the person sheet, the
     chats list, and every "who spoke last" check) then gets the real order without knowing about it */
  out.people.forEach(p => { p.chat = chatSort(p.chat); });
  return out;
}

/* ---------- department shell: departments, their threads, who sits where, the training library ---------- */
/* a conversation opened on one person from the today screen; null means the ops manager */
let cvPerson = null;
function convoPeer(){ return cvPerson ? P(cvPerson) : opsManager(); }
async function loadShell(){
  DB.threadsState = 'loading';
  try{
    const res = await Promise.all([SB.from('departments').select('*'), SB.from('threads').select('*'),
      SB.from('team_directory').select('*'), SB.from('training_items').select('*'), SB.from('training_assignments').select('*')]);
    const [dp, th, td, ti, ta] = res.map(x => (x && !x.error && x.data) ? x.data : []);
    const thFailed = !!(res[1] && res[1].error);   /* the threads query itself failed, not "no threads" */
    DB.depts = dp.slice().sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0)).map(d => ({
      id: d.id, kind: d.kind || d.id, name: d.name_ar || d.name_en || d.id, nameEn: d.name_en || '',
      sort: Number(d.sort) || 0, manager: d.manager_employee_id || null }));
    DB.threads = th.map(t => ({ id: t.id, kind: t.kind || '', title: t.title || '',
      owner: t.owner_person_id || null, people: t.participants || [] }));
    DB.deptOf = {};
    td.forEach(x => { if (x && x.id){ DB.deptOf[x.id] = x.department_id || null;
      if (x.desk_id){ const p = P(x.id); if (p) p.deskId = x.desk_id; } } });
    DB.training = {
      items: ti.map(x => ({ id: x.id, title: x.title || x.name_ar || '', kind: x.kind || '', url: x.url || '' })),
      assignments: ta.map(x => ({ id: x.id, person: x.person_id || x.employee_id || null,
        item: x.training_item_id || x.item_id || null, status: x.status || '', due: x.due || null }))
    };
    /* the thread list is what decides the department views; nothing after it can downgrade that */
    DB.threadsState = thFailed ? 'fail' : 'ok';
    return true;
  } catch(e){ if (DB.threadsState !== 'ok') DB.threadsState = 'fail'; return false; }
}
/* ---------- v5 shell: the new IA and screens. Additive: it mounts into its own #v5 root
   and reads DB, so nothing else in the app changes shape. ---------- */
let V5_CARDS = [];
async function v5LoadCards(){
  try { const r = await SB.from('v_post_cards').select('*'); V5_CARDS = (r && !r.error && r.data) ? r.data : []; }
  catch(e){ V5_CARDS = []; }
  return V5_CARDS;
}
async function v5Boot(){
  if (typeof V5UI === 'undefined') return;
  if (window.__V5){ try { window.__V5.refresh(); } catch(e){} return; }
  await v5LoadCards();
  /* the departments table is what the v5 IA draws. The legacy shell only loaded it on demand, so the
     new screens were reading an empty DB.depts and would have fallen back to ids. Load it before paint. */
  if (!DB.depts || !DB.depts.length) { try { await loadShell(); } catch(e){} }
  try {
    window.__V5 = V5UI.mount({
      DB: () => DB, cards: () => V5_CARDS, me: () => ME(), isMine: convoIsMine, agency: DB.agency,
      route: 'scene',
      /* the card cannot reach these as globals: this script keeps them in its own scope */
      pathOf: delivPathOf,
      signedUrl: delivSignedUrl,
      portraitOf: portraitOf,
      /* the conversation opener lives in this script's scope, not on window: hand it over like the rest */
      openPerson: openConvo,
      roleOf: roleOf,
      /* the note rows name a profile id or an employee id, and both resolve through this list */
      profiles: function(){ return PROFILES; },
      notes: async function(card){
        const ids = [card.design_id, card.content_id].filter(Boolean);
        if (!ids.length) return { ok: true, rows: [] };
        try {
          let q = SB.from('notes').select('*').in('target_id', ids);
          if (card.client_id) q = q.eq('client_id', card.client_id);
          const r = await q;
          if (r && r.error) return { ok: false, msg: r.error.message || '' };
          return { ok: true, rows: (r && r.data) || [] };
        } catch(e){ return { ok: false, msg: (e && e.message) || '' }; }
      },
      onRoute: function(r){ document.body.classList.toggle('v5-panel', r !== 'scene'); }
    });
  } catch(e){ console.warn('[v5] mount', e); }
}

/* THE ONE READ WITH NO ORDER AND NO WINDOW. `select('*')` returns rows in whatever order the table is
   in, and the REST layer stops at its row cap without returning an error, so past the cap the newest
   messages were never fetched at all, and his own words were simply not in the app. Read them ordered,
   a page at a time, until the table is exhausted. */
const MSG_PAGE = 500;
async function loadMessages(){
  const out = [];
  for (let from = 0; from < 200000; from += MSG_PAGE){
    let r = null;
    for (let attempt = 0; attempt < 2; attempt++){
      r = await SB.from('messages').select('*')
        .order('ts', { ascending: true }).order('id', { ascending: true })
        .range(from, from + MSG_PAGE - 1);
      if (r && !r.error) break;
      await new Promise(res => setTimeout(res, 400));
    }
    /* a page that never arrived must not block the whole office from opening, and it must not be
       presented as "all of it" either: the caller says so on screen */
    if (r && r.error) return { data: out, error: r.error, partial: true };
    const rows = (r && r.data) || [];
    out.push.apply(out, rows);
    if (rows.length < MSG_PAGE) break;
  }
  return { data: out, error: null };
}
async function loadAll(){
  /* TEST SEED: ?v6=1 is a screenshot fixture, so it must not be unioned with the account's rows */
  if (/[?&]v6=1/.test(location.search)){ try { normalize(); } catch(e){} return; }

  const res = await Promise.all(TABLES.filter(t => t !== 'messages').map(t => SB.from(t).select('*'))
    .concat([loadMessages(), SB.from('office').select('*').eq('id', 1).maybeSingle()]));
  const bad = res.find(r => r.error && !r.partial);
  if (bad){ toast('مش قادر أجيب البيانات'); return false; }
  if (res.some(r => r && r.partial)) toast('مش قادر أجيب كل الرسائل. اللي وصل ظاهر، جرّب تحديث الصفحة');
  const [pe, cl, ta, de, ms, of] = res.map(r => r.data);
  DB = assemble(pe, cl, ta, de, ms, of);
  if (typeof v5Boot === 'function') v5Boot();
  if (typeof paintBrand === 'function') paintBrand();
  if (typeof rosterMark === 'function') rosterMark();
  normalize();
  SNAP = MajaalSync.toRows(DB);
  LAST_SEEN = new Date().toISOString();
  return true;
}

function save(){
  if (!CURRENT) return;                 // never write before a login
  DIRTY = true;
  clearTimeout(save._t);
  save._t = setTimeout(flush, 400);
}

async function flush(){
  if (!DIRTY || !CURRENT) return;
  DIRTY = false;
  const now = MajaalSync.toRows(DB);
  const ops = MajaalSync.diff(SNAP || now, now);
  if (MajaalSync.isEmpty(ops)) return;
  try {
    for (const t of TABLES) if (ops.insert[t] && ops.insert[t].length){
      const { error } = await SB.from(t).insert(ops.insert[t]); if (error) throw error;
    }
    for (const t of TABLES) for (const row of (ops.update[t] || [])){
      const { error } = await SB.from(t).update(row).eq('id', row.id); if (error) throw error;
    }
    for (const t of TABLES) if (ops.remove[t] && ops.remove[t].length){
      const { error } = await SB.from(t).delete().in('id', ops.remove[t]); if (error) throw error;
    }
    const off = (now.office || [])[0];
    if (off && JSON.stringify((SNAP || {}).office) !== JSON.stringify(now.office)){
      const { error } = await SB.from('office').update(off).eq('id', 1); if (error) throw error;
    }
    SNAP = now;
    LAST_SEEN = new Date().toISOString();
  } catch (e) {
    DIRTY = true;
    toast('مش قادر أحفظ — ' + (e && e.message ? e.message : ''));
    await loadAll(); placeAll(); refreshDeliveryRoom(); renderDrawer();
  }
}

function mergeRow(t, row){
  if (t === 'employees'){ const r = mapEmployee(row); const i = DB.people.findIndex(x => x.id === r.id); if (i >= 0){ r.chat = DB.people[i].chat; DB.people[i] = r; } else DB.people.push(r); }
  else if (t === 'clients'){ const r = mapClient(row); const i = DB.accounts.findIndex(x => x.id === r.id); if (i >= 0) DB.accounts[i] = r; else DB.accounts.push(r); }
  else if (t === 'tasks'){ const r = mapTask(row); const i = DB.tasks.findIndex(x => x.id === r.id); if (i >= 0) DB.tasks[i] = r; else DB.tasks.unshift(r); }
  else if (t === 'deliveries'){ const r = mapDeliv(row); const i = DB.deliveries.findIndex(x => x.id === r.id); if (i >= 0) DB.deliveries[i] = r; else DB.deliveries.unshift(r); }
  else if (t === 'messages'){ const m = mapMsg(row); const p = P(row.person_id); if (!p) return; const i = p.chat.findIndex(x => x.id === m.id); if (i >= 0) p.chat[i] = m; else p.chat.push(m); p.chat = chatSort(p.chat); }
}

async function pull(){
  if (!CURRENT || DIRTY) return;
  let changed = false, lost = false;
  /* THE WINDOW STEPPED OVER ROWS IT NEVER SAW: the mark was stamped with the clock after the queries
     came back and it moved even when one failed, so anything written in that gap was never fetched
     again until he reloaded the whole page. Read a minute back (the merge is by id, so an overlap
     costs nothing) and only move the mark when every read succeeded. */
  const t0 = Date.parse(LAST_SEEN);
  const since = new Date((isFinite(t0) ? t0 : Date.now()) - 60000).toISOString();
  for (const [t, col] of [['employees','updated_at'], ['clients','updated_at'], ['tasks','updated_at'],
                          ['deliveries','updated_at'], ['messages','created_at'], ['office','updated_at']]){
    const q = SB.from(t).select('*').gt(col, since);
    const { data, error } = t === 'messages' ? await q.order(col, { ascending: true }) : await q;
    if (error){ lost = true; continue; }
    if (!data || !data.length) continue;
    if (t === 'messages'){
      const touched = [];
      data.forEach(r => { const p = P(r.person_id); if (!p) return; const m = mapMsg(r);
        const i = p.chat.findIndex(x => x.id === m.id); if (i >= 0) p.chat[i] = m; else p.chat.push(m);
        if (touched.indexOf(p) < 0) touched.push(p);
        try { if (window.__ntMessage) window.__ntMessage(r); } catch(e){} });
      touched.forEach(p => { p.chat = chatSort(p.chat); });
    } else if (t === 'office'){
      const o = data[data.length - 1];
      DB.agency = { name:o.name || '', tagline:o.tagline || '', phone:o.phone || '' };
      if (o.logo) { DB.ui.logo = o.logo; setLogo(o.logo); }
    } else data.forEach(row => mergeRow(t, row));
    changed = true;
  }
  if (!lost) LAST_SEEN = new Date().toISOString();
  if (changed){
    /* a fetched message that is not his ends the wait, and the open thread has to be redrawn or the
       answer sits in memory while the screen still shows the old last line */
    try {
      if (__awaitAt && lastFromThem(convoKeyNow())) awaitClear();
    } catch(e){}
    SNAP = MajaalSync.toRows(DB);
    placeAll(); refreshDeliveryRoom(); renderDrawer();
    try { if (convoOpenNow()) convoRender(); } catch(e){}
    if ($('#sheet').classList.contains('open') && selectedId) renderSheet(P(selectedId));
  }
}
/* ---------- live: realtime subscription, pull stays the fallback ---------- */
let LIVE = 'off';
function livePatchSnap(t, row, removed){
  if (!SNAP) return;
  const arr = SNAP[t]; if (!Array.isArray(arr)) return;
  const i = arr.findIndex(r => r.id === row.id);
  if (removed){ if (i >= 0) arr.splice(i, 1); return; }
  if (i >= 0) arr[i] = row; else arr.push(row);
}
function liveRender(){
  try {
    if ($('#convo').classList.contains('open')){ try { if (__awaitAt) awaitClear(); } catch(e){} convoRender(); }
    if ($('#drawer').classList.contains('open')) renderDrawer();
    if ($('#sheet').classList.contains('open') && selectedId) renderSheet(P(selectedId));
    refreshDeliveryRoom();
    if (window.__V5) window.__V5.refresh();
  } catch(e){}
}
function liveRowPatch(t, partial){
  try {
    const rows = MajaalSync.toRows(DB)[t] || [];
    const old = rows.find(r => r.id === partial.id) || {};
    return Object.assign({}, old, partial);
  } catch(e){ return partial; }
}
function liveAdoptPlan(accId, before, after){
  if (!intakeDraft || intakeDraft.id !== accId) return;
  try {
    if (JSON.stringify(intakeDraft.plan) !== JSON.stringify(before ? before.plan : null)) return; /* the open sheet has its own plan edits */
    intakeDraft.plan = JSON.parse(JSON.stringify(after.plan));
    if (after.data && Object.prototype.hasOwnProperty.call(after.data, 'contentPlan'))
      intakeDraft.contentPlan = JSON.parse(JSON.stringify(after.data.contentPlan));
    renderDrawer();
  } catch(e){}
}
function liveApply(t, payload){
  if (!CURRENT || !payload) return;
  __lastEvent = Date.now();
  const ev = payload.eventType || payload.type;
  try {
    if (t === 'office'){
      const o = payload.new; if (!o) return;
      const base = { id:1, name:DB.agency.name, tagline:DB.agency.tagline, phone:DB.agency.phone, logo:(DB.ui && DB.ui.logo) || '' };
      const m = Object.assign({}, base, o);
      DB.agency = { name:m.name || '', tagline:m.tagline || '', phone:m.phone || '' };
      if (o.logo !== undefined){ DB.ui.logo = o.logo || ''; try { setLogo(DB.ui.logo); } catch(e){} }
    } else if (ev === 'DELETE'){
      const id = payload.old && payload.old.id; if (!id) return;
      if (t === 'employees') DB.people = DB.people.filter(x => x.id !== id);
      if (t === 'clients') DB.accounts = DB.accounts.filter(x => x.id !== id);
      if (t === 'tasks') DB.tasks = DB.tasks.filter(x => x.id !== id);
      if (t === 'deliveries') DB.deliveries = DB.deliveries.filter(x => x.id !== id);
      if (t === 'messages') DB.people.forEach(p => { p.chat = (p.chat || []).filter(m => m.id !== id); });
      livePatchSnap(t, { id }, true);
    } else {
      const row = payload.new; if (!row || !row.id) return;
      let before = null;
      try { before = (MajaalSync.toRows(DB)[t] || []).find(r => r.id === row.id) || null; } catch(e){}
      const full = ev === 'UPDATE' ? liveRowPatch(t, row) : row;
      mergeRow(t, full); try { if (window.__ntEvent) window.__ntEvent(t, ev, before, full); if (window.__voiceEvent) window.__voiceEvent(t, ev, full); } catch(e){}
      livePatchSnap(t, full, false);
      if (t === 'clients') liveAdoptPlan(full.id, before, full);
    }
    liveRender();
  } catch(e){}
}
function liveStart(){
  if (!SB || typeof SB.channel !== 'function') return;
  if (window.__live) return;
  try {
    const ch = SB.channel('majaal-office-live');
    ['employees','clients','tasks','deliveries','messages','office'].forEach(t => {
      ch.on('postgres_changes', { event:'*', schema:'public', table:t }, p => liveApply(t, p));
    });
    ch.subscribe(st => { LIVE = st; if (st === 'SUBSCRIBED') pull(); });
    window.__live = ch;
  } catch(e){ LIVE = 'error'; }
}
function liveStop(){
  try { if (window.__live){ SB.removeChannel(window.__live); window.__live = null; } } catch(e){}
  LIVE = 'off';
}
/* ---------- the instant state, client-side only ----------
   He sends and the screen must say something immediately. This writes nothing to the database and puts no
   words in the employee's mouth: it is a status line under the last message, drawn by the app, and it ends
   the moment a real message from that person arrives, or turns into a plain failure line if none does.
   The employee's own acknowledgement is the bridge's to write, not ours. */
let __awaitAt = 0, __awaitKey = '';
const AWAIT_LATE_MS = 45000;
function convoKeyNow(){
  try {
    const p = convoPeer(); return p ? 'p:' + p.id : '';
  } catch(e){ return ''; }
}
function awaitMark(){ __awaitAt = Date.now(); __awaitKey = convoKeyNow(); }
function awaitClear(){ __awaitAt = 0; __awaitKey = ''; }
function awaitState(){
  if (!__awaitAt) return '';
  if (convoKeyNow() !== __awaitKey) return '';
  return (Date.now() - __awaitAt) > AWAIT_LATE_MS ? 'late' : 'working';
}
/* did the other side speak last? that is what ends the wait */
function lastFromThem(key){
  try {
    const p = convoPeer(); if (!p) return false;
    const list = convoMsgList(p); const last = list[list.length - 1];
    return !!(last && !convoIsMine(last));
  } catch(e){ return false; }
}
function awaitHTML(){
  const st = awaitState();
  if (!st) return '';
  if (st === 'late') return '<div class="cv-await late">الرسالة اتبعتت، ومفيش رد لسه. مش هفضل أقول إن حد شغال من غير رد — استنى شوية أو ابعت تاني.</div>';
  return '<div class="cv-await working"><i></i> مستني رد…</div>';
}
/* a feed that says it is alive but delivers nothing is worse than a dead one: if the channel
   claims SUBSCRIBED but nothing has arrived while he is waiting on a reply, poll anyway */
let __lastEvent = Date.now();
function threadWaiting(){
  try {
    if (!$('#convo') || !$('#convo').classList.contains('open')) return false;
    const list = convoMsgList(opsManager());
    const last = list[list.length - 1];
    return !!(last && convoIsMine(last));
  } catch(e){ return false; }
}
/* THE POLL USED TO STOP THE MOMENT THE EMPLOYEE SPOKE: threadWaiting() is true only while the last message
   in the thread is his, so as soon as a reply landed the fetch stopped and nothing more arrived until he
   left the app and came back. An open thread now polls whoever spoke last. */
function convoOpenNow(){
  try { return !!($('#convo') && $('#convo').classList.contains('open')); } catch(e){ return false; }
}
setInterval(() => {
  try {
    if (document.hidden || !mjCurrent()) return;
    const stale = (Date.now() - __lastEvent) > 15000;
    if (LIVE !== 'SUBSCRIBED' || convoOpenNow() || (stale && threadWaiting())) pull();
  } catch(e){}
}, 5000);
/* and while he is actually waiting on a reply, every two seconds: five seconds of silence is the thing he
   called slow. This stops by itself when the reply lands, because awaitState() goes empty. */
setInterval(() => {
  try {
    if (document.hidden || !mjCurrent()) return;
    if (awaitState() && convoOpenNow()) pull();
  } catch(e){}
}, 2000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && CURRENT) pull(); });
function normalize(){
  if (!DB.agency) DB.agency = { name:'مجال أجنسي', tagline:'', phone:'' };
  if (!Array.isArray(DB.people)) DB.people = [];
  if (!Array.isArray(DB.accounts)) DB.accounts = [];
  if (!Array.isArray(DB.tasks)) DB.tasks = [];
  if (!Array.isArray(DB.deliveries)) DB.deliveries = [];
  if (!DB.ui) DB.ui = { onboarded:false };
  /* who already has a seat, before anybody without one is placed */
  const takenSeats = {};
  DB.people.forEach(p => { if (p && p.deskId) takenSeats[p.deskId] = true; });
  DB.people.forEach(p => {
    if (!Array.isArray(p.chat)) p.chat = [];
    if (!Array.isArray(p.method) || !p.method.length) p.method = defaultMethod(p.role);
    if (!p.deskId){
      const seat = pickSeatFor(p, takenSeats);
      if (seat){ p.deskId = seat; takenSeats[seat] = true; }
    }
    if (p.age == null) p.age = '';
    if (p.bio == null) p.bio = '';
  });
  DB.accounts.forEach(a => {
    if (!a.brand) a.brand = freshBrand();
    if (!a.links || typeof a.links !== 'object') a.links = freshLinks();
    ['site','facebook','instagram','tiktok','linkedin','whatsapp','x'].forEach(k => { if (typeof a.links[k] !== 'string') a.links[k] = ''; });
    if (!['site','facebook','instagram','tiktok','linkedin','whatsapp','x'].some(k => String(a.links[k] || '').trim())){
      const sc = a.social || {};
      if (a.pageUrl) a.links.site = a.pageUrl;
      if (sc.facebook) a.links.facebook = sc.facebook;
      if (sc.instagram) a.links.instagram = sc.instagram;
      if (sc.tiktok) a.links.tiktok = sc.tiktok;
      if (sc.linkedin) a.links.linkedin = sc.linkedin;
    }
    if (Array.isArray(a.plan)) a.plan = { v:2, items: (a.plan.length ? a.plan : freshPlan()), log: [] };
    else if (!a.plan || typeof a.plan !== 'object' || !Array.isArray(a.plan.items)) a.plan = { v:2, items: freshPlan(), log: [] };
    else { if (!a.plan.items.length) a.plan.items = freshPlan(); if (!Array.isArray(a.plan.log)) a.plan.log = []; }
    if (!a.publish) a.publish = { days:[], time:'', note:'' };
    if (!Array.isArray(a.platforms)) a.platforms = [];
    if (!Array.isArray(a.team)) a.team = [];
    if (!a.baseline) a.baseline = { followers:'', posts:'', engagement:'', reach:'', note:'' };
    if (a.brand && a.brand.logoImg === undefined) a.brand.logoImg = null;
    if (!Array.isArray(a.refs)) a.refs = [];
  });
  DB.tasks.forEach(t => { if (!Array.isArray(t.history)) t.history = [{ ts: Date.now(), status: t.status }]; });
}
normalize();

/* ---------- accessors ---------- */
const P = id => DB.people.find(x => x.id === id);
const A = id => DB.accounts.find(x => x.id === id);

/* ---------- live plan · items + change log ride inside the plan JSONB column ---------- */
function planOf(a){
  if (!a) return [];
  const p = a.plan;
  if (Array.isArray(p)) return p;
  if (p && Array.isArray(p.items)) return p.items;
  return [];
}
function planLogOf(a){
  const p = a && a.plan;
  if (p && !Array.isArray(p) && Array.isArray(p.log)) return p.log;
  return [];
}
function planSet(a, items, log){
  a.plan = { v: 2, items: items || planOf(a), log: (log || planLogOf(a)).slice(-5) };
}
function planLogAdd(a, entry){
  const log = planLogOf(a).slice();
  log.push(entry);
  planSet(a, planOf(a), log);
}
function cpLogAdd(a, text){
  planLogAdd(a, { ts: Date.now(), by: (ME() || {}).name || '', text: text, clock: clockNow() });
}
function canEditPlan(){ const u = ME(); return !!u && (u.role === 'super' || u.role === 'manager'); }
function whoLabel(){
  const u = ME(); if (!u) return 'حد';
  if (u.role === 'super') return 'السوبر أدمن';
  if (u.role === 'manager') return 'المدير';
  return u.name || 'موظف';
}
function clockNow(){
  try { return new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'Africa/Cairo' }); }
  catch(e){ const d = new Date(); return ('0'+d.getHours()).slice(-2) + ':' + ('0'+d.getMinutes()).slice(-2); }
}
function planChangeText(it, from, to){
  const unit = it.k === 'ads' ? ' جنيه' : '';
  return whoLabel() + ' عدّل ' + it.l + ' من ' + from + ' لـ ' + to + unit;
}
function lastChg(a){
  const lg = planLogOf(a);
  if (!lg.length) return '';
  const e = lg[lg.length - 1];
  return '<p style="margin-top:5px;font-size:10px;color:#e6b64c;opacity:.92">' + esc(e.text) + ' — ' + esc(e.clock) + '</p>';
}
function planChangeLineHTML(a, n){
  const lg = planLogOf(a);
  if (!lg.length) return '';
  return '<div style="margin-bottom:8px;padding:7px 9px;border-radius:9px;background:rgba(230,182,76,.10);border:1px solid rgba(230,182,76,.22)">' +
    lg.slice(-(n || 3)).reverse().map(e => '<div style="font-size:10px;color:#e6b64c;line-height:1.7">' + esc(e.text) + ' — ' + esc(e.clock) + '</div>').join('') +
    '</div>';
}
/* ---------- commit the open sheet to the stored client (no toast, no navigation) ---------- */
function commitDraft(a){
  if (!a || !a.id) return false;
  const i = DB.accounts.findIndex(x => x.id === a.id);
  if (i < 0) return false;                     /* a brand-new client that was never saved */
  const clean = JSON.parse(JSON.stringify(a));
  delete clean._new;
  DB.accounts[i] = clean;
  if (intakeDraft && intakeDraft.id === clean.id) intakeDraft = JSON.parse(JSON.stringify(clean));
  save();
  return true;
}

/* retire the tasks a previous plan created, so a regenerate replaces its own work instead of stacking.
   Untouched tasks (still 'new', no delivery) are removed; anything someone has started is kept and counted. */
function retirePlanTasks(a){
  const old = (a && a.contentPlan && a.contentPlan.items) || [];
  const ids = old.map(i => i.taskId).filter(Boolean);
  let removed = 0, kept = 0;
  ids.forEach(id => {
    const t = DB.tasks.find(x => x.id === id);
    if (!t){ return; }
    const started = t.status && t.status !== 'new';
    const hasDeliv = (DB.deliveries || []).some(d => d.taskId === id);
    if (!started && !hasDeliv){ DB.tasks = DB.tasks.filter(x => x.id !== id); removed++; }
    else kept++;
  });
  return { removed: removed, kept: kept, total: ids.length };
}
/* ---------- client links · data.links, top level so intakeCollect cannot wipe it ---------- */
const LINKS = [
  ['site',      'الموقع',    'https://…'],
  ['facebook',  'فيسبوك',    'https://facebook.com/…'],
  ['instagram', 'انستجرام',  'https://instagram.com/…'],
  ['tiktok',    'تيك توك',   'https://tiktok.com/@…'],
  ['linkedin',  'لينكدإن',   'https://linkedin.com/…'],
  ['whatsapp',  'واتساب',    '01xxxxxxxxx أو رابط wa.me'],
  ['x',         'إكس',       'https://x.com/…']
];
function freshLinks(){ return { site:'', facebook:'', instagram:'', tiktok:'', linkedin:'', whatsapp:'', x:'' }; }
function linksCount(a){
  const L = (a && a.links) || {};
  return LINKS.filter(l => String(L[l[0]] || '').trim()).length;
}
function linkHref(v, key){
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (key === 'whatsapp'){
    let digits = s.replace(/[^\d]/g, '');
    if (digits.charAt(0) === '0') digits = '20' + digits.slice(1);   /* 01xxxxxxxxx -> 201xxxxxxxxx */
    if (digits.length >= 9) return 'https://wa.me/' + digits;
  }
  if (/^@/.test(s)) return '';
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(s)) return 'https://' + s;
  return '';
}
function linksCardHTML(a){
  const L = (a && a.links) || {};
  const rows = LINKS.filter(l => String(L[l[0]] || '').trim());
  if (!rows.length) return '';
  let h = '<div class="sec"><b>روابط</b><span>' + rows.length + ' رابط</span></div><div class="card">';
  rows.forEach(l => {
    const v = String(L[l[0]] || '').trim();
    const href = linkHref(v, l[0]);
    h += '<div class="kv"><b>' + l[1] + '</b><span>' + (href
      ? '<a href="' + esc(href) + '" target="_blank" rel="noopener" style="color:#e6b64c;text-decoration:none;word-break:break-all">' + esc(v) + '</a>'
      : esc(v)) + '</span></div>';
  });
  return h + '</div>';
}
/* ---------- sign out ---------- */
let signOutArmed = 0;
async function doSignOut(){
  try { liveStop(); } catch(e){}
  try { await SB.auth.signOut({ scope: 'global' }); }
  catch(e){ try { await SB.auth.signOut(); } catch(e2){} }
  try {
    for (let i = localStorage.length - 1; i >= 0; i--){
      const k = localStorage.key(i);
      if (k && k.indexOf('sb-') === 0) localStorage.removeItem(k);
    }
  } catch(e){}
  CURRENT = null; PROFILES = [];
  location.reload();
}
/* one target edit, with its change line. Returns true when something changed. */
function applyPlanEdit(a, idx, newT, newD){
  const items = planOf(a); const it = items[idx];
  if (!a || !it) return false;
  const fromT = Number(it.t) || 0, fromD = Number(it.d) || 0;
  const nt = Math.max(0, Number(newT) || 0), nd = Math.max(0, Number(newD) || 0);
  if (nt === fromT && nd === fromD) return false;
  it.t = nt; it.d = nd;
  if (nt !== fromT) planLogAdd(a, { ts: Date.now(), by: (ME() || {}).name || '', text: planChangeText(it, fromT, nt), clock: clockNow() });
  if (nd !== fromD) planLogAdd(a, { ts: Date.now(), by: (ME() || {}).name || '', text: whoLabel() + ' سجّل ' + it.l + ' ' + nd + ' من ' + it.t, clock: clockNow() });
  planSet(a, items, planLogOf(a));
  save();
  return true;
}
const T = id => DB.tasks.find(x => x.id === id);
const deskOf = id => DESKS.find(d => d.id === id) || STATIONS.find(st => st.id === id);
const slotPerson = deskId => {
  /* the approved plan pins a person to a seat; a stored desk_id is only the fallback */
  const d = DESKS.find(x => x.id === deskId);
  if (d && d.person){
    const pinned = (DB.people || []).find(p => p.id === d.person);
    if (pinned) return pinned;
  }
  /* A SEAT'S PERSON IS THE PERSON THE DESK PINS. There is deliberately no fallback to a stored
     desk_id: his rows carry d-1..d-7 and d-s2, which are not seats, so matching on desk_id put a
     name at somebody else's seat and gave six of sixteen the wrong job. */
  return null;
};
function personTasks(id){ return DB.tasks.filter(t => t.person === id); }
function openTasks(id){ return personTasks(id).filter(t => t.status !== 'done'); }
function isLate(t){ const d = daysLeft(t.due); return t.status !== 'done' && d !== null && d < 0; }
function delivList(){
  const arr = (DB.deliveries || []).slice();
  arr.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
  return arr;
}
function delivOfTask(id){ return (DB.deliveries || []).find(d => d.taskId === id); }
function delivStatus(k){
  const hit = DELIV.find(s => s.k === k);
  if (hit) return hit;
  /* never dress an unknown status as a known one: show the row's own word */
  return { k:k, l:(String(k || '').trim() || 'بدون حالة'), c:'#8fa3bc', hex:0x8fa3bc };
}
function ensureDelivery(task){
  if (!task) return null;
  const had = delivOfTask(task.id);
  if (had) return had;
  const d = {
    id: uid('dl'), taskId: task.id, title: task.title, accountId: task.account || null,
    personId: task.person || null, type: task.type || 'other', date: isoDay(0),
    note: task.brief || '', link: '', status: 'draft', history: [{ ts: Date.now(), status: 'draft' }]
  };
  DB.deliveries.unshift(d);
  return d;
}

/* ===== f2.js ===== */
/* ============================================================
   SCENE — renderer, lights, shell, branding, wall art
   ============================================================ */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
/* one place to change: 1.5 is the balance between sharpness on a 6.7 inch screen and the fill rate a
   mid-range phone can afford. Raise to 1.75 if it ever reads soft; nothing else needs touching. */
const MAX_PIXEL_RATIO = 1.5;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
renderer.setSize(window.innerWidth, window.innerHeight, false);
if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
if ('toneMapping' in renderer){
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const SKY = (function(){
  const c = document.createElement('canvas'); c.width = 8; c.height = 256;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  if ('sRGBEncoding' in THREE) t.encoding = THREE.sRGBEncoding;
  scene.background = t;
  function draw(top, mid, bot){
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(0.45, mid); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
    t.needsUpdate = true;
  }
  draw('#050e1a', '#0a1e34', '#123049');
  return { draw: draw };
})();
scene.fog = new THREE.Fog(0x0d2440, 70, 120);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 200);

/* ---------- lights ---------- */
const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x171d28, 0.30); scene.add(hemi);
const amb = new THREE.AmbientLight(0x223044, 0.10); scene.add(amb);
const sun = new THREE.DirectionalLight(0xfff1d8, 0.98);
sun.position.set(11, 23, 14);
sun.castShadow = true;
const big = Math.min(window.innerWidth, 900) > 700;
sun.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024);
sun.shadow.camera.left = -19.5; sun.shadow.camera.right = 19.5;
sun.shadow.camera.top = 19.5; sun.shadow.camera.bottom = -19.5;
sun.shadow.camera.near = 2; sun.shadow.camera.far = 78;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.022;
sun.shadow.radius = 2.2;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9ec2ff, 0.22);
fill.position.set(-11, 8, -9); scene.add(fill);
const POINTS = [];
[[6.9, 2.5, 4.8, 0xffd39a, 0.55, 11], [-6.8, 2.5, -5.0, 0xbcd6ff, 0.45, 10],
 [6.8, 2.4, 0.2, 0x9fe4d8, 0.35, 9]]
  .forEach(l => {
    const p = new THREE.PointLight(l[3], l[4], l[5]); p.position.set(l[0], l[1], l[2]);
    p.userData.base = l[4]; POINTS.push(p); scene.add(p);
  });

/* ---------- Cairo time ----------
   The room runs on Cairo's clock, not the device's: the lighting and the wall clock both read
   the same source, so a phone set to another timezone still shows the office as it is in Cairo. */
const CAIRO_TZ = 'Africa/Cairo';
function cairoNow(){
  const now = new Date();
  try {
    const t = o => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: CAIRO_TZ }, o)).format(now);
    const hour = Number(t({ hour: '2-digit', hourCycle: 'h23' }));
    const min = Number(t({ minute: '2-digit' }));
    const day = t({ day: '2-digit' }), mon = t({ month: '2-digit' }), year = t({ year: 'numeric' });
    const wd = new Intl.DateTimeFormat('ar-EG', { timeZone: CAIRO_TZ, weekday: 'long' }).format(now);
    return { hour: hour, min: min, day: day, mon: mon, year: year, wd: wd,
      hours: hour + min / 60, dateKey: year + '-' + mon + '-' + day,
      text: String(hour).padStart(2, '0') + ':' + String(min).padStart(2, '0') };
  } catch (e) {
    /* an old browser without timezone support still gets a clock, from the device */
    return { hour: now.getHours(), min: now.getMinutes(), day: String(now.getDate()).padStart(2, '0'),
      mon: String(now.getMonth() + 1).padStart(2, '0'), year: String(now.getFullYear()), wd: '',
      hours: now.getHours() + now.getMinutes() / 60,
      dateKey: now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate(),
      text: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') };
  }
}
/* one curve for the whole day: sun colour and strength, fill light, and the fog that sets depth */
const LIGHT_KEYS = [
  { h: 0,  sun: 0x9aa6d4, si: 0.30, hemi: 0.30, amb: 0.15, pl: 1.05, fog: 0x141c2c, s1: 0x080c16, s2: 0x10182a, s3: 0x1c2436 },
  { h: 5,  sun: 0x9aa6d4, si: 0.30, hemi: 0.30, amb: 0.15, pl: 1.05, fog: 0x141c2c, s1: 0x080c16, s2: 0x10182a, s3: 0x1c2436 },
  { h: 7,  sun: 0xffd7a4, si: 0.62, hemi: 0.24, amb: 0.09,  pl: 0.80, fog: 0x2a4a5e, s1: 0x1a3048, s2: 0x3a6076, s3: 0x6a8a96 },
  { h: 10, sun: 0xfff0d4, si: 0.98, hemi: 0.33, amb: 0.10,  pl: 0.92, fog: 0x2c5c85, s1: 0x1c3c5c, s2: 0x356b96, s3: 0x74a0bc },
  { h: 13, sun: 0xfffaf0, si: 1.06, hemi: 0.37, amb: 0.11,  pl: 1.00, fog: 0x2f6a94, s1: 0x1f4468, s2: 0x3a78a4, s3: 0x82b0c8 },
  { h: 16, sun: 0xffe9c4, si: 0.94, hemi: 0.32, amb: 0.10,  pl: 0.95, fog: 0x2b5c82, s1: 0x1d3e5c, s2: 0x356a92, s3: 0x769cb4 },
  { h: 18, sun: 0xffa860, si: 0.58, hemi: 0.22, amb: 0.08,  pl: 0.85, fog: 0x53344a, s1: 0x2e1e34, s2: 0x6a3f52, s3: 0xb0706a },
  { h: 20, sun: 0xb9a8d8, si: 0.36, hemi: 0.34, amb: 0.17, pl: 1.15, fog: 0x1a2438, s1: 0x0b1220, s2: 0x141e30, s3: 0x24304a },
  { h: 24, sun: 0x9aa6d4, si: 0.30, hemi: 0.30, amb: 0.15, pl: 1.05, fog: 0x141c2c, s1: 0x080c16, s2: 0x10182a, s3: 0x1c2436 }
];
const _cA = new THREE.Color(), _cB = new THREE.Color(), _cMix = new THREE.Color();
function applyCairoLight(forceHour){
  if (typeof forceHour !== 'number' && typeof window.__forcedHour === 'number') forceHour = window.__forcedHour;
  let h = (typeof forceHour === 'number') ? forceHour : cairoNow().hours;
  h = ((h % 24) + 24) % 24;
  let a = LIGHT_KEYS[0], b = LIGHT_KEYS[LIGHT_KEYS.length - 1];
  for (let i = 0; i < LIGHT_KEYS.length - 1; i++){
    if (h >= LIGHT_KEYS[i].h && h <= LIGHT_KEYS[i + 1].h){ a = LIGHT_KEYS[i]; b = LIGHT_KEYS[i + 1]; break; }
  }
  const t = (b.h === a.h) ? 0 : (h - a.h) / (b.h - a.h);
  _cA.setHex(a.sun); _cB.setHex(b.sun); _cMix.copy(_cA).lerp(_cB, t);
  sun.color.copy(_cMix);
  sun.intensity = a.si + (b.si - a.si) * t;
  hemi.intensity = a.hemi + (b.hemi - a.hemi) * t;
  amb.intensity = a.amb + (b.amb - a.amb) * t;
  _cA.setHex(a.fog); _cB.setHex(b.fog); _cMix.copy(_cA).lerp(_cB, t);
  if (scene.fog) scene.fog.color.copy(_cMix);
  const pl = a.pl + (b.pl - a.pl) * t;
  if (typeof POINTS !== 'undefined') POINTS.forEach(p => { p.intensity = p.userData.base * pl; });
  if (typeof SKY !== 'undefined' && SKY && SKY.draw){
    const mix = (x, y) => { _cA.setHex(x); _cB.setHex(y); return '#' + _cMix.copy(_cA).lerp(_cB, t).getHexString(); };
    SKY.draw(mix(a.s1, b.s1), mix(a.s2, b.s2), mix(a.s3, b.s3));
  }
  window.__lightHour = h;
}
try { applyCairoLight(); } catch (e) {}
/* a test hook: the hour can be forced so a screenshot can prove 9am and 11pm look different */
window.__setHour = function(h){ try { window.__forcedHour = h; applyCairoLight(h); } catch (e) {} };

/* ---------- materials ---------- */
const MAT = {};
function mat(color, opt){
  const key = color + '|' + JSON.stringify(opt || {});
  if (MAT[key]) return MAT[key];
  const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.86, metalness: 0.02 }, opt || {}));
  MAT[key] = m; return m;
}
function glassMat(){
  if (!MAT.glass) MAT.glass = new THREE.MeshStandardMaterial({
    color: 0xbcd8f2, transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.35,
    depthWrite: false, side: THREE.DoubleSide });
  return MAT.glass;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
function box(w, h, d, color, x, y, z, parent, opt){
  const m = new THREE.Mesh(BOX, typeof color === 'object' ? color : mat(color, opt));
  m.scale.set(w, h, d); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  (parent || scene).add(m); return m;
}
function cyl(rt, rb, h, seg, color, x, y, z, parent){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  (parent || scene).add(m); return m;
}
function sphere(r, color, x, y, z, parent){
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  (parent || scene).add(m); return m;
}

const W = 32, D = 22, H = 3.0;

/* ---------- canvas texture helpers ---------- */
function canvasTex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if ('sRGBEncoding' in THREE) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.needsUpdate = true;
  return t;
}
function roundRect(g, x, y, w, h, r){
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const AR = '-apple-system,"SF Arabic","Segoe UI","Noto Sans Arabic",Tahoma,Arial,sans-serif';
function textTexture(lines, opt){
  opt = opt || {};
  const w = opt.w || 512, h = opt.h || 160;
  return canvasTex(w, h, (g) => {
    if (opt.bg){ g.fillStyle = opt.bg; roundRect(g, 4, 4, w - 8, h - 8, opt.r || 26); g.fill(); }
    if (opt.border){ g.strokeStyle = opt.border; g.lineWidth = opt.lw || 5; roundRect(g, 6, 6, w - 12, h - 12, opt.r || 24); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    lines.forEach(ln => {
      g.font = (ln.weight || 700) + ' ' + ln.size + 'px ' + AR;
      if (ln.stroke){ g.lineWidth = ln.strokeW || 8; g.strokeStyle = ln.stroke; g.strokeText(ln.text, w / 2 + (ln.dx || 0), ln.y); }
      g.fillStyle = ln.color || '#fff';
      g.fillText(ln.text, w / 2 + (ln.dx || 0), ln.y);
    });
  });
}

/* soft fake-AO blob, reused under desks and props */
const aoTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.46)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const AO_MAT = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });
function aoBlob(x, z, w, d, parent, y){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), AO_MAT);
  m.rotation.x = -Math.PI / 2; m.position.set(x, (y == null ? 0.006 : y), z);
  m.renderOrder = 1; (parent || scene).add(m); return m;
}

/* ---------- sky + windows (kept: the rooms use them) ---------- */
const skyTex = canvasTex(256, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#eaf4ff'); gr.addColorStop(0.55, '#b9d8f6'); gr.addColorStop(1, '#7eaede');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const s = g.createRadialGradient(190, 54, 6, 190, 54, 120);
  s.addColorStop(0, 'rgba(255,250,225,.95)'); s.addColorStop(1, 'rgba(255,250,225,0)');
  g.fillStyle = s; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(255,255,255,.30)';
  [[40, 90, 60, 18], [120, 130, 78, 20], [10, 168, 70, 16]].forEach(r => { roundRect(g, r[0], r[1], r[2], r[3], 9); g.fill(); });
});
function windowPanel(w, h, x, y, z, ry){
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: skyTex }));
  sky.position.z = 0.02; g.add(sky);
  const fm = mat(0x1d2b3c, { roughness: 0.45, metalness: 0.35 });
  box(w + 0.14, 0.10, 0.10, fm, 0, h / 2 + 0.03, 0.01, g);
  box(w + 0.14, 0.10, 0.10, fm, 0, -h / 2 - 0.03, 0.01, g);
  box(0.10, h + 0.16, 0.10, fm, -w / 2 - 0.03, 0, 0.01, g);
  box(0.10, h + 0.16, 0.10, fm,  w / 2 + 0.03, 0, 0.01, g);
  box(0.06, h, 0.08, fm, 0, 0, 0.03, g);
  box(w + 0.30, 0.09, 0.26, 0xe6e9ee, 0, -h / 2 - 0.10, 0.06, g);
  return g;
}

/* ---------- logo ---------- */
const logoSrc = document.querySelector('.mark img').getAttribute('src');
const logoImg = new Image();
let logoReady = false;
const logoTex = new THREE.Texture(logoImg);
if ('sRGBEncoding' in THREE) logoTex.encoding = THREE.sRGBEncoding;
logoImg.onload = () => {
  logoReady = true; logoTex.needsUpdate = true;
  if (typeof redrawDelivScreen === 'function') redrawDelivScreen();
};
logoImg.src = logoSrc;
function setLogo(src){
  if (!src) return;
  try { logoImg.src = src; } catch(e){}
  Array.prototype.forEach.call(document.querySelectorAll('.mark img'), im => { im.src = src; });
  if (typeof redrawDelivScreen === 'function') setTimeout(redrawDelivScreen, 260);
}
const LOGO_MAT = new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, depthWrite: false });
function logoPlate(w, h, x, y, z, ry, plate){
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
  if (plate !== false){
    const p = new THREE.Mesh(BOX, mat(0x0a1526, { roughness: 0.5, metalness: 0.25 }));
    p.scale.set(w + 0.16, h + 0.16, 0.05); p.position.z = -0.02; p.castShadow = true; g.add(p);
    const r = new THREE.Mesh(BOX, mat(0xc79a37, { roughness: 0.35, metalness: 0.55 }));
    r.scale.set(w + 0.22, h + 0.22, 0.02); r.position.z = -0.045; g.add(r);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), LOGO_MAT);
  m.position.z = 0.008; g.add(m);
  return g;
}
/* the brand plates are on the new reception wall, built by the garage block */

/* ---------- wall art ---------- */
function mountArt(tex, w, h, x, y, z, ry, framed){
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
  if (framed !== false){
    const gold = new THREE.Mesh(BOX, mat(0xb9903a, { roughness: 0.38, metalness: 0.55 }));
    gold.scale.set(w + 0.10, h + 0.10, 0.02); gold.position.z = -0.055; g.add(gold);
    const fr = new THREE.Mesh(BOX, mat(0x0e1826, { roughness: 0.5, metalness: 0.3 }));
    fr.scale.set(w + 0.05, h + 0.05, 0.05); fr.position.z = -0.03; fr.castShadow = true; g.add(fr);
    /* a finished back: the frames on the near wall are seen from behind by the default camera,
       so the back is a matte dark panel, not the gold plate */
    const back = new THREE.Mesh(BOX, mat(0x0b1420, { roughness: 0.78, metalness: 0.06 }));
    back.scale.set(w + 0.14, h + 0.14, 0.012); back.position.z = -0.078; g.add(back);
  }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  p.position.z = 0.004; g.add(p);
  /* a 2.4 m board read from a metre away fills the screen with a single headline, which reads as a
     broken page rather than a poster. The board steps aside when the lens is closer than this. */
  WALL_ART.push({ grp: g, at: new THREE.Vector3(x, y, z) });
  return g;
}
const WALL_ART = [];
function wallArtFade(){
  for (let i = 0; i < WALL_ART.length; i++){
    const a = WALL_ART[i];
    a.grp.visible = camera.position.distanceTo(a.at) > 1.9;
  }
}
/* ---------- the wall clock: Cairo time and date, hung on the back wall ---------- */
let WARD_DATE_KEY = cairoNow().dateKey;      /* the day the wardrobe is dressed for */
const CLOCK = (function(){
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  if ('sRGBEncoding' in THREE) tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  function draw(){
    const t = cairoNow();
    g.fillStyle = '#0c1e33'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(230,182,76,.85)'; g.lineWidth = 9; g.strokeRect(16, 16, 480, 480);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
    /* 12-hour on Cairo time, set as ONE line in ONE size: Arabic-Indic digits and the half of
       the day in the same font and on the same baseline, so nothing hangs off the number and no
       fallback font can make the suffix a different size from the digits */
    const ARD = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
    const dig = n => String(n).split('').map(c => ARD[+c] || c).join('');
    const h12 = ((t.hour + 11) % 12) + 1;
    const hh = dig(h12) + ':' + dig(String(t.min).padStart(2, '0')) + ' ' + (t.hour < 12 ? 'ص' : 'م');
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#e6b64c'; g.font = '900 148px ' + AR;
    g.fillText(hh, 256, 236);
    g.fillStyle = '#dbe7f6'; g.font = '700 52px ' + AR;
    g.fillText('القاهرة', 256, 300);
    g.fillStyle = 'rgba(219,231,246,.82)'; g.font = '600 38px ' + AR;
    g.fillText((t.wd ? t.wd + ' · ' : '') + t.day + '/' + t.mon + '/' + t.year, 256, 380);
    tex.needsUpdate = true;
    WARD_DATE_KEY = t.dateKey;
    return t;
  }
  draw();
  mountArt(tex, 1.10, 1.10, 0, 2.12, -10.92, 0, true);
  return { redraw: draw, tex: tex };
})();
/* the clock, the light and the wardrobe all read the same tick */
setInterval(function(){
  try { CLOCK.redraw(); applyCairoLight(); } catch (e) {}
}, 15000);

const GOLD = '#e6b64c', BLUE = '#2f6fb8', LITE = '#dbe7f6';
function artBg(g, w, h, a, b){
  const gr = g.createLinearGradient(0, 0, w * 0.3, h);
  gr.addColorStop(0, a || '#0e2138'); gr.addColorStop(1, b || '#081726');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(230,182,76,.45)'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
}
function artTitle(g, txt, w, y, size){
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
  g.font = '900 ' + (size || 54) + 'px ' + AR; g.fillStyle = GOLD;
  g.fillText(txt, w / 2, y);
}
function heart(g, x, y, s, col){
  g.save(); g.translate(x, y); g.scale(s, s); g.beginPath();
  g.moveTo(0, 4); g.bezierCurveTo(-8, -3, -8, -10, -3.5, -10); g.bezierCurveTo(-1, -10, 0, -8, 0, -7);
  g.bezierCurveTo(0, -8, 1, -10, 3.5, -10); g.bezierCurveTo(8, -10, 8, -3, 0, 4); g.closePath();
  g.fillStyle = col; g.fill(); g.restore();
}
function bubble(g, x, y, s, col){
  g.save(); g.translate(x, y); g.scale(s, s); g.beginPath();
  roundRect(g, -8, -7, 16, 12, 4); g.fillStyle = col; g.fill();
  g.beginPath(); g.moveTo(-3, 4); g.lineTo(2, 4); g.lineTo(-2, 8); g.closePath(); g.fill(); g.restore();
}
function shareGlyph(g, x, y, s, col){
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col;
  g.beginPath(); g.moveTo(-1, -9); g.lineTo(7, -2.5); g.lineTo(-1, 4); g.closePath(); g.fill();
  g.fillRect(-8, -3, 3, 6); g.restore();
}
function playGlyph(g, x, y, s, col){
  g.save(); g.translate(x, y); g.scale(s, s); g.beginPath();
  g.moveTo(-4, -6); g.lineTo(7, 0); g.lineTo(-4, 6); g.closePath(); g.fillStyle = col; g.fill(); g.restore();
}

/* 1 · REELS poster (portrait) */
const texReels = canvasTex(600, 800, (g, w, h) => {
  artBg(g, w, h);
  artTitle(g, 'REELS', w, 86, 62);
  g.font = '600 26px ' + AR; g.fillStyle = 'rgba(219,231,246,.72)'; g.textAlign = 'center';
  g.fillText('9:16 · 15–30s · hook في أول 3 ثواني', w / 2, 132);
  roundRect(g, 150, 180, 300, 430, 26); g.fillStyle = '#050c16'; g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke();
  const vg = g.createLinearGradient(150, 180, 450, 610);
  vg.addColorStop(0, '#1b4f86'); vg.addColorStop(1, '#0b2038');
  roundRect(g, 162, 192, 276, 406, 18); g.fillStyle = vg; g.fill();
  g.beginPath(); g.arc(300, 395, 62, 0, 6.3); g.fillStyle = 'rgba(230,182,76,.92)'; g.fill();
  playGlyph(g, 306, 395, 4.4, '#0b1524');
  heart(g, 300, 655, 2.4, '#e2564a'); bubble(g, 356, 655, 2.4, LITE); shareGlyph(g, 410, 655, 2.4, GOLD);
  g.fillStyle = 'rgba(230,182,76,.16)'; roundRect(g, 150, 690, 300, 54, 14); g.fill();
  g.fillStyle = GOLD; g.font = '800 24px ' + AR; g.textAlign = 'center';
  g.fillText('سب تايتل عربي دايماً', 300, 726);
});

/* 2 · ADS board (portrait) */
const texAds = canvasTex(600, 800, (g, w, h) => {
  artBg(g, w, h, '#0d1f36', '#091524');
  artTitle(g, 'ADS', w, 82, 66);
  g.font = '600 24px ' + AR; g.fillStyle = 'rgba(219,231,246,.7)'; g.textAlign = 'center';
  g.fillText('CTR · CPM · CPL', w / 2, 126);
  const bars = [0.34, 0.5, 0.44, 0.68, 0.82, 0.95];
  bars.forEach((v, i) => {
    const bw = 54, x = 96 + i * 72, bh = v * 300, y = 470 - bh;
    const gr = g.createLinearGradient(0, y, 0, 470);
    gr.addColorStop(0, i > 3 ? GOLD : '#4f8df0'); gr.addColorStop(1, i > 3 ? '#8a6520' : '#1c3f6d');
    g.fillStyle = gr; roundRect(g, x, y, bw, bh, 8); g.fill();
  });
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(80, 470); g.lineTo(530, 470); g.stroke();
  g.beginPath(); g.arc(300, 590, 74, 0, 6.3); g.strokeStyle = 'rgba(230,182,76,.35)'; g.lineWidth = 3; g.stroke();
  g.beginPath(); g.arc(300, 590, 44, 0, 6.3); g.strokeStyle = 'rgba(230,182,76,.55)'; g.stroke();
  g.beginPath(); g.arc(300, 590, 14, 0, 6.3); g.fillStyle = GOLD; g.fill();
  g.fillStyle = LITE; g.font = '800 30px ' + AR; g.textAlign = 'center';
  g.fillText('ROAS 4.2x', 300, 706);
});

/* 3 · GROWTH chart (portrait) */
const texGrowth = canvasTex(600, 760, (g, w, h) => {
  artBg(g, w, h, '#0a2030', '#08151f');
  artTitle(g, 'GROWTH', w, 80, 56);
  g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++){ const y = 190 + i * 84; g.beginPath(); g.moveTo(70, y); g.lineTo(530, y); g.stroke(); }
  const pts = [[70, 560], [150, 505], [230, 520], [310, 430], [390, 360], [470, 268], [530, 220]];
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(p => g.lineTo(p[0], p[1]));
  g.strokeStyle = GOLD; g.lineWidth = 7; g.lineJoin = 'round'; g.stroke();
  g.lineTo(530, 600); g.lineTo(70, 600); g.closePath();
  const ag = g.createLinearGradient(0, 220, 0, 600);
  ag.addColorStop(0, 'rgba(230,182,76,.35)'); ag.addColorStop(1, 'rgba(230,182,76,0)');
  g.fillStyle = ag; g.fill();
  pts.forEach(p => { g.beginPath(); g.arc(p[0], p[1], 8, 0, 6.3); g.fillStyle = '#0b1f3a'; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke(); });
  g.fillStyle = LITE; g.font = '900 42px ' + AR; g.textAlign = 'center';
  g.fillText('+312%', w / 2, 668);
  g.fillStyle = 'rgba(219,231,246,.6)'; g.font = '600 22px ' + AR;
  g.fillText('آخر 6 شهور', w / 2, 712);
});

/* 4 · CODE poster (landscape) */
const texCode = canvasTex(760, 560, (g, w, h) => {
  artBg(g, w, h, '#101a2c', '#080f1a');
  roundRect(g, 60, 60, 640, 440, 18); g.fillStyle = '#060b14'; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; g.stroke();
  ['#e2564a', '#f0a23a', '#2fbf71'].forEach((c, i) => { g.beginPath(); g.arc(92 + i * 26, 92, 7, 0, 6.3); g.fillStyle = c; g.fill(); });
  g.textAlign = 'left'; g.direction = 'ltr';
  const lines = [['const', '#c792ea', ' build = ', '#dbe7f6', 'true', '#f78c6c'],
                 ['if', '#c792ea', ' (idea) { ', '#dbe7f6', 'ship', '#82aaff'],
                 ['  design', '#dbe7f6', '()', '#ffd580'],
                 ['  edit', '#dbe7f6', '()', '#ffd580'],
                 ['  publish', '#dbe7f6', '()', '#ffd580'],
                 ['}', '#dbe7f6', '', '']];
  lines.forEach((ln, i) => {
    let x = 92; const y = 150 + i * 48;
    g.font = '600 26px ui-monospace,Menlo,Consolas,monospace';
    ln.forEach((seg, j) => { if (!seg) return; g.fillStyle = ln[j + 1] || '#dbe7f6'; g.fillText(seg, x, y); x += g.measureText(seg).width; j++; });
  });
  g.fillStyle = GOLD; g.font = '900 76px ui-monospace,Menlo,Consolas,monospace';
  g.fillText('</>', 560, 470);
});

/* 5 · SOCIAL poster (portrait) */
const texSocial = canvasTex(600, 760, (g, w, h) => {
  artBg(g, w, h, '#12203a', '#0a1524');
  artTitle(g, 'SOCIAL', w, 78, 54);
  g.textAlign = 'center'; g.fillStyle = LITE; g.font = '900 44px ' + AR;
  g.fillText('12.4K', w / 2, 140);
  g.font = '600 20px ' + AR; g.fillStyle = 'rgba(219,231,246,.6)';
  g.fillText('متابعين · 6.8% تفاعل', w / 2, 176);
  for (let i = 0; i < 9; i++){
    const cx = 92 + (i % 3) * 148, cy = 220 + Math.floor(i / 3) * 148;
    const gr = g.createLinearGradient(cx, cy, cx + 128, cy + 128);
    gr.addColorStop(0, i % 2 ? '#1e4f8c' : '#2b3f5c'); gr.addColorStop(1, i % 2 ? '#0f2b4d' : '#1a2436');
    roundRect(g, cx, cy, 128, 128, 14); g.fillStyle = gr; g.fill();
    if (i === 4){ heart(g, cx + 64, cy + 66, 2.1, '#e2564a'); }
    if (i === 1){ playGlyph(g, cx + 64, cy + 64, 2.2, GOLD); }
    if (i === 7){ bubble(g, cx + 64, cy + 64, 2.2, LITE); }
  }
  heart(g, 170, 690, 2.0, '#e2564a'); bubble(g, 280, 690, 2.0, LITE); shareGlyph(g, 390, 690, 2.0, GOLD);
});

/* 6 · whiteboard plan (landscape) */
const texPlan = canvasTex(900, 520, (g, w, h) => {
  g.fillStyle = '#f2f4f0'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c8ccc4'; g.lineWidth = 10; g.strokeRect(6, 6, w - 12, h - 12);
  g.textAlign = 'left'; g.direction = 'rtl'; g.fillStyle = '#22303f';
  g.font = '900 40px ' + AR; g.fillText('خطة الشهر', w - 44, 62);
  g.strokeStyle = '#5b6b7d'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(w - 44, 82); g.lineTo(w - 230, 82); g.stroke();
  const cols = [['أفكار', ['ريل عن المنتج', 'بوست تعليمي', 'ستوري سؤال']],
                ['تنفيذ', ['سكريبت', 'تصوير', 'مونتاج']],
                ['نشر', ['جدولة', 'متابعة', 'تقرير']]];
  cols.forEach((c, i) => {
    const cx = 640 - i * 270;
    g.fillStyle = '#22303f'; g.font = '800 26px ' + AR; g.fillText(c[0], cx, 140);
    c[1].forEach((s, j) => {
      const y = 170 + j * 104;
      const col = [['#ffe08a', '#f2c94c'], ['#a8d8ff', '#5fa8e8'], ['#b8f0c8', '#59c07a']][i];
      roundRect(g, cx - 210, y, 220, 84, 8); g.fillStyle = col[0]; g.fill();
      g.fillStyle = col[1]; g.fillRect(cx - 210, y, 220, 6);
      g.fillStyle = '#33404f'; g.font = '600 21px ' + AR; g.fillText(s, cx - 16, y + 50);
    });
  });
  g.strokeStyle = '#e2564a'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(300, 300); g.lineTo(240, 300); g.stroke();
  g.beginPath(); g.moveTo(240, 300); g.lineTo(252, 292); g.moveTo(240, 300); g.lineTo(252, 308); g.stroke();
});

/* 7 · campaign dashboard wall screen (landscape) */
function dashDraw(g, w, h, live){
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#0b1f3a'); gr.addColorStop(1, '#071322');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(230,182,76,.45)'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18);
  g.textAlign = 'right'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillStyle = GOLD; g.font = '900 38px ' + AR; g.fillText('لوحة الحملات', w - 34, 48);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '600 20px ' + AR;
  g.fillText(live ? 'بيانات المكتب — مباشر' : 'آخر تحديث اليوم', w - 34, 84);
  const kpis = live
    ? [['عملاء', String(DB.accounts.length)], ['مهام مفتوحة', String(DB.tasks.filter(t => t.status !== 'done').length)], ['تسليمات', String(DB.deliveries.length)]]
    : [['وصول', '48.2K'], ['تفاعل', '6.8%'], ['تكلفة الليد', '18 ج']];
  kpis.forEach((k, i) => {
    const x = w - 34 - (i + 1) * 210;
    roundRect(g, x, 108, 190, 84, 12); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
    g.fillStyle = GOLD; g.font = '900 34px ' + AR; g.fillText(k[1], x + 172, 142);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '600 19px ' + AR; g.fillText(k[0], x + 172, 172);
  });
  const px0 = w - 34, px1 = 40, py0 = h - 42, py1 = 240;
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++){ const y = py1 + (py0 - py1) * i / 4; g.beginPath(); g.moveTo(px1, y); g.lineTo(px0, y); g.stroke(); }
  const pts = [];
  for (let i = 0; i <= 8; i++){
    const x = px1 + (px0 - px1) * i / 8;
    const v = 0.28 + i * 0.055 + Math.sin(i * 1.4) * 0.07;
    pts.push([x, py0 - (py0 - py1) * Math.min(1, v)]);
  }
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => g.lineTo(p[0], p[1]));
  g.strokeStyle = GOLD; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
  g.lineTo(px0, py0); g.lineTo(px1, py0); g.closePath();
  const ag = g.createLinearGradient(0, py1, 0, py0);
  ag.addColorStop(0, 'rgba(230,182,76,.30)'); ag.addColorStop(1, 'rgba(230,182,76,0)');
  g.fillStyle = ag; g.fill();
}
const texDash = canvasTex(1024, 512, (g, w, h) => dashDraw(g, w, h, false));

/* 8 · BRAND poster (portrait) */
const texBrand = canvasTex(560, 740, (g, w, h) => {
  artBg(g, w, h, '#101c30', '#0a1220');
  artTitle(g, 'BRAND', w, 74, 52);
  const cols = ['#0b1f3a', '#e6b64c', '#f6f8fc', '#0e1726'];
  cols.forEach((c, i) => {
    const y = 150 + i * 84;
    roundRect(g, 90, y, 96, 64, 10); g.fillStyle = c; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = LITE; g.font = '700 20px ' + AR; g.textAlign = 'left';
    g.fillText(c.toUpperCase(), 210, y + 38);
  });
  g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '900 96px ' + AR;
  g.fillText('أ', w / 2 - 60, 610);
  g.fillStyle = LITE; g.font = '900 84px ' + AR;
  g.fillText('Aa', w / 2 + 66, 610);
  g.fillStyle = 'rgba(219,231,246,.55)'; g.font = '600 19px ' + AR;
  g.fillText('Cairo · Tajawal', w / 2, 686);
});

/* placements: rebuilt with the v6 rooms, see the room block below */

/* ===== f3.js ===== */
/* ============================================================
   FURNITURE, DELIVERY ROOM, DESKS + EMPTY SLOTS
   ============================================================ */
function plant(x, z, s){
  s = s || 1;
  const g = new THREE.Group();
  cyl(0.16 * s, 0.13 * s, 0.28 * s, 12, 0x8d5a3b, 0, 0.14 * s, 0, g);
  for (let i = 0; i < 6; i++){
    const a = (i / 6) * Math.PI * 2;
    const leaf = sphere(0.16 * s, i % 2 ? 0x2f7d4f : 0x3f9e63, Math.cos(a) * 0.12 * s, (0.38 + (i % 3) * 0.12) * s, Math.sin(a) * 0.12 * s, g);
    leaf.scale.set(1, 0.8, 1);
  }
  g.position.set(x, 0, z); scene.add(g);
  aoBlob(x, z, 0.9 * s, 0.9 * s, scene, 0.005);
  return g;
}
function chair(x, z, rot, color){
  const g = new THREE.Group();
  const c = color || 0x2a3a52;
  /* seat top 0.426 instead of 0.49: the real cast's seated clip puts the hip joint at 0.426 m,
     and the clip is right, so the furniture moves rather than the people sinking into the seat. */
  box(0.5, 0.08, 0.5, c, 0, 0.386, 0, g);
  box(0.5, 0.52, 0.09, c, 0, 0.656, 0.23, g);
  cyl(0.04, 0.04, 0.4, 8, 0x1a2534, 0, 0.24, 0, g);
  box(0.5, 0.04, 0.5, 0x1a2534, 0, 0.04, 0, g);
  g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  aoBlob(x, z, 0.95, 0.95, scene, 0.005);
  return g;
}
function rug(x, z, w, d, color){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color, { roughness: 0.98 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.008, z); m.receiveShadow = true; scene.add(m);
}

/* ============================================================
   V6 — THE OFFICE BUILT ON THE APPROVED 32 x 22 PLAN
   Plan metres, origin at the south-west corner, entrance on the south wall.
   World: the same plan centred on the origin with the entrance at +z, so
   wx = x - 16 and wz = 11 - z. Nothing here invents space: every room
   rectangle, wall and door below is the one in the approved drawing.
   ============================================================ */
const V6 = { W: 32, D: 22, H: 3.0 };
const wx = x => x - 16;
const wz = z => 11 - z;
const WT = 0.16;                       /* partition thickness */

const slotHit = [];          /* the tap targets over each workstation */
const deskObjects = {};      /* desk id -> its group, chair and ring */
const charObjects = {};      /* person id -> the built character */
window.__scene = scene; window.__chars = charObjects;   /* TEMP: cast integration probe */
const delivHit = [];         /* the delivery screen's tap target (v6: none in the scene yet) */
const GARAGE = { bays: [] }; /* the two bays the errand state drives; filled by the garage block */
/* the delivery room screen is a v6 placeholder: finished work now waits on the reception shelf */
function refreshDeliveryRoom(){ try { if (typeof redrawDelivScreen === 'function') redrawDelivScreen(); } catch(e){} }
/* plan-coordinate wrappers: the old chair()/plant() take world coordinates */
const chairP = (x, z, rot, col) => chair(wx(x), wz(z), rot, col);
const plantP = (x, z, s) => plant(wx(x), wz(z), s);

/* ---------- structure ---------- */
function segs(a, b, gaps){
  let out = [[a, b]];
  (gaps || []).forEach(g => {
    const nx = [];
    out.forEach(s => {
      if (g[1] <= s[0] || g[0] >= s[1]) { nx.push(s); return; }
      if (g[0] > s[0]) nx.push([s[0], g[0]]);
      if (g[1] < s[1]) nx.push([g[1], s[1]]);
    });
    out = nx;
  });
  return out;
}
function wallRun(x1, z1, x2, z2, opt){
  opt = opt || {};
  const h = opt.h || V6.H, col = opt.color || 0x8b98a6, horiz = Math.abs(z2 - z1) < 1e-6;
  const a = horiz ? Math.min(x1, x2) : Math.min(z1, z2);
  const b = horiz ? Math.max(x1, x2) : Math.max(z1, z2);
  segs(a, b, opt.gaps).forEach(s => {
    const L = s[1] - s[0]; if (L <= 0.02) return;
    const c = (s[0] + s[1]) / 2;
    if (horiz) box(L, h, WT, col, wx(c), h / 2, wz(z1));
    else box(WT, h, L, col, wx(x1), h / 2, wz(c));
  });
  (opt.gaps || []).forEach(g => {
    const L = g[1] - g[0], c = (g[0] + g[1]) / 2, top = opt.doorTop || 2.15;
    if (horiz) box(L, h - top, WT, col, wx(c), (h + top) / 2, wz(z1));
    else box(WT, h - top, L, col, wx(x1), (h + top) / 2, wz(c));
  });
}
function glassRun(x1, z1, x2, z2, opt){
  opt = opt || {};
  const h = opt.h || 2.6, horiz = Math.abs(z2 - z1) < 1e-6;
  const dado = opt.dado || 0, DADO_COL = opt.dadoColor || 0x6d7b89;
  const a = horiz ? Math.min(x1, x2) : Math.min(z1, z2);
  const b = horiz ? Math.max(x1, x2) : Math.max(z1, z2);
  const METAL = 0x1e2c3d;
  segs(a, b, opt.gaps).forEach(s => {
    const L = s[1] - s[0]; if (L <= 0.02) return;
    const c = (s[0] + s[1]) / 2;
    const m = horiz ? box(L, h - dado, 0.05, glassMat(), wx(c), dado + (h - dado) / 2, wz(z1))
                    : box(0.05, h - dado, L, glassMat(), wx(x1), dado + (h - dado) / 2, wz(c));
    m.castShadow = false;
    if (dado){
      if (horiz) box(L, dado, 0.14, DADO_COL, wx(c), dado / 2, wz(z1));
      else box(0.14, dado, L, DADO_COL, wx(x1), dado / 2, wz(c));
    }
    const mid = dado + (h - dado) * 0.62;
    if (horiz){ box(L, 0.08, 0.10, METAL, wx(c), h, wz(z1)); box(L, 0.05, 0.09, METAL, wx(c), mid, wz(z1)); box(L, 0.06, 0.09, METAL, wx(c), dado ? dado : 0.03, wz(z1)); }
    else { box(0.10, 0.08, L, METAL, wx(x1), h, wz(c)); box(0.09, 0.05, L, METAL, wx(x1), mid, wz(c)); box(0.09, 0.06, L, METAL, wx(x1), dado ? dado : 0.03, wz(c)); }
  });
  const posts = [a].concat(opt.gaps ? opt.gaps.reduce((o, g) => o.concat([g[0], g[1]]), []) : [], [b]);
  posts.forEach(p => {
    if (horiz) box(0.07, h, 0.09, METAL, wx(p), h / 2, wz(z1));
    else box(0.09, h, 0.07, METAL, wx(p), h / 2, wz(p));
  });
  (opt.gaps || []).forEach(g => {
    const L = g[1] - g[0], c = (g[0] + g[1]) / 2, top = opt.doorTop || 2.15;
    if (horiz) box(L, V6.H - top, WT, opt.color || 0x8b98a6, wx(c), (V6.H + top) / 2, wz(z1));
    else box(WT, V6.H - top, L, opt.color || 0x8b98a6, wx(x1), (V6.H + top) / 2, wz(c));
  });
}
function doorFrame(x, z, horiz, w){
  w = w || 1.2;
  const METAL = 0x1e2c3d;
  if (horiz){
    box(0.09, 2.15, 0.20, METAL, wx(x - w / 2), 1.07, wz(z));
    box(0.09, 2.15, 0.20, METAL, wx(x + w / 2), 1.07, wz(z));
    box(w + 0.18, 0.09, 0.20, METAL, wx(x), 2.15, wz(z));
  } else {
    box(0.20, 2.15, 0.09, METAL, wx(x), 1.07, wz(z - w / 2));
    box(0.20, 2.15, 0.09, METAL, wx(x), 1.07, wz(z + w / 2));
    box(0.20, 0.09, w + 0.18, METAL, wx(x), 2.15, wz(z));
  }
}
/* ---------- floors with a drawn surface instead of one flat colour ----------
   A 128 px canvas tile: boards for the timber rooms, grout lines for the stone, a soft grain for the
   carpet. Repeated per metre so a 6.5 m room does not stretch one image across it. */
function floorTexture(kind, base){
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const x = c.getContext('2d'), col = new THREE.Color(base);
  const shade = v => '#' + new THREE.Color(col.r * v, col.g * v, col.b * v).getHexString();
  x.fillStyle = shade(1); x.fillRect(0, 0, 128, 128);
  if (kind === 'plank'){
    for (let i = 0; i < 8; i++){
      const y = i * 16;
      x.fillStyle = shade(0.93 + ((i * 37) % 7) * 0.017);
      x.fillRect(0, y, 128, 15);
      x.fillStyle = 'rgba(0,0,0,.20)'; x.fillRect(0, y + 15, 128, 1);
      x.fillRect((i % 2) ? 40 : 88, y, 1, 15);
      x.fillStyle = 'rgba(255,255,255,.03)'; x.fillRect(0, y + 1, 128, 1);
    }
  } else if (kind === 'stone'){
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){
      x.fillStyle = shade(0.95 + ((i * 3 + j * 5) % 6) * 0.013);
      x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
    }
    x.strokeStyle = 'rgba(0,0,0,.20)'; x.lineWidth = 1;
    for (let i = 0; i <= 4; i++){
      x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, 128); x.stroke();
      x.beginPath(); x.moveTo(0, i * 32); x.lineTo(128, i * 32); x.stroke();
    }
  } else {
    for (let i = 0; i < 1400; i++){
      x.fillStyle = 'rgba(255,255,255,' + (0.012 + Math.random() * 0.03).toFixed(3) + ')';
      x.fillRect(Math.random() * 128, Math.random() * 128, 2, 1);
    }
    for (let i = 0; i < 400; i++){
      x.fillStyle = 'rgba(0,0,0,.05)';
      x.fillRect(Math.random() * 128, Math.random() * 128, 2, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if ('encoding' in t) t.encoding = THREE.sRGBEncoding;
  try { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); } catch(e){}
  return t;
}
const FLOOR_KIND = {
  0x6b4a33:'plank', 0x5c4b3b:'stone', 0x6f6a5c:'stone', 0x3a3f46:'stone',
  0x2c3b4e:'carpet', 0x2f3b4a:'carpet', 0x24272b:'carpet', 0x3b4a45:'carpet',
  0x3a2f28:'carpet', 0x2b3a33:'carpet', 0x333a42:'carpet'
};
function floorPatch(x1, z1, x2, z2, color, rough){
  const w = x2 - x1, d = z2 - z1;
  const kind = FLOOR_KIND[color] || 'carpet';
  const tex = floorTexture(kind, color);
  const per = kind === 'plank' ? 1.6 : 2.0;
  tex.repeat.set(Math.max(1, Math.round(w / per)), Math.max(1, Math.round(d / per)));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, d - 0.04),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: rough == null ? 0.93 : rough, metalness: 0.02 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(wx((x1 + x2) / 2), 0.002, wz((z1 + z2) / 2));
  m.receiveShadow = true; scene.add(m); return m;
}
function rugPatch(x1, z1, x2, z2, color){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), mat(color, { roughness: 0.98 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(wx((x1 + x2) / 2), 0.009, wz((z1 + z2) / 2));
  m.receiveShadow = true; scene.add(m); return m;
}
/* a wall sign: the room's name, so the plan reads in 3D too */
function sign(text, x, y, z, rot, w, sub){
  const lines = [{ text: text, size: 54, color: '#f3d79a', weight: 900, y: sub ? 52 : 72 }];
  if (sub) lines.push({ text: sub, size: 28, color: 'rgba(226,238,252,.78)', weight: 600, y: 104 });
  const tex = textTexture(lines, { w: 512, h: 148, bg: 'rgba(9,22,40,.86)', border: 'rgba(230,182,76,.55)', lw: 4, r: 22 });
  const g = new THREE.Group(); g.position.set(wx(x), y, wz(z)); g.rotation.y = rot; scene.add(g);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 148 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  p.position.z = 0.03; g.add(p);
  box(w + 0.06, w * 148 / 512 + 0.06, 0.05, 0x101d2c, 0, 0, 0, g);
  return g;
}
function floorName(text, x, z, w, col){
  const tex = textTexture([{ text: text, size: 62, color: col || 'rgba(255,255,255,0.30)', weight: 900, y: 60 }], { w: 512, h: 116 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 116 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(wx(x), 0.014, wz(z)); scene.add(m); return m;
}

/* ---------- furniture pieces used across rooms ---------- */
function tableTop(w, d, x, z, color, legCol, h){
  h = h || 0.74;
  box(w, 0.07, d, color, wx(x), h, wz(z));
  const lc = legCol || 0x2b374a;
  [[-w / 2 + 0.09, -d / 2 + 0.09], [w / 2 - 0.09, -d / 2 + 0.09], [-w / 2 + 0.09, d / 2 - 0.09], [w / 2 - 0.09, d / 2 - 0.09]]
    .forEach(p => box(0.07, h - 0.035, 0.07, lc, wx(x) + p[0], (h - 0.035) / 2, wz(z) + p[1]));
  aoBlob(wx(x), wz(z), w + 0.5, d + 0.5, scene, 0.005);
}
function stool(x, z, col){
  cyl(0.19, 0.17, 0.06, 14, col || 0x2a3a52, wx(x), 0.55, wz(z));
  cyl(0.035, 0.035, 0.52, 8, 0x1a2534, wx(x), 0.27, wz(z));
  cyl(0.20, 0.20, 0.03, 14, 0x1a2534, wx(x), 0.02, wz(z));
}
function sofa(x, z, rot, w){
  w = w || 2.0;
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  box(w, 0.34, 0.86, 0x3b4658, 0, 0.22, 0, g);
  box(w - 0.18, 0.16, 0.72, 0x4a566c, 0, 0.44, 0.03, g);
  box(w, 0.46, 0.18, 0x39445a, 0, 0.60, -0.34, g);
  box(0.16, 0.36, 0.86, 0x39445a, -w / 2 + 0.08, 0.42, 0, g);
  box(0.16, 0.36, 0.86, 0x39445a,  w / 2 - 0.08, 0.42, 0, g);
  box(0.42, 0.10, 0.40, 0xc79a37, -w / 4, 0.50, 0.06, g);
  box(0.42, 0.10, 0.40, 0x2f6fb8,  w / 4, 0.50, 0.06, g);
  aoBlob(0, 0, w + 0.5, 1.4, g, 0.005);
  return g;
}
function shelfRun(x, z, len, rot, opt){
  opt = opt || {};
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  const h = opt.h || 1.45, d = opt.d || 0.34;
  box(len, h, d, 0x33404f, 0, h / 2, 0, g);
  box(len - 0.04, 0.05, d - 0.03, 0x1f2833, 0, 0.06, 0, g);
  const rows = opt.rows || 3;
  for (let r = 1; r <= rows; r++) box(len - 0.04, 0.04, d - 0.02, 0x1f2833, 0, (h / (rows + 1)) * r + 0.05, 0, g);
  const BIND = opt.binders || [0x2f6fb8, 0xe6b64c, 0x2fbf71, 0xc2503f, 0x7b6cf6, 0x3c8f8f, 0xd9a53a];
  if (opt.fill !== false){
    for (let r = 0; r < rows; r++){
      for (let i = 0; i < Math.floor(len / 0.13); i++){
        if ((i + r) % 5 === 0) continue;
        box(0.09, 0.22, 0.20, BIND[(r * 3 + i) % BIND.length], -len / 2 + 0.11 + i * 0.13, (h / (rows + 1)) * r + 0.20, 0.02, g);
      }
    }
  }
  aoBlob(0, 0, len + 0.4, d + 0.5, g, 0.005);
  return g;
}
function wallScreen(x, z, rot, w, h, dark){
  const g = new THREE.Group(); g.position.set(wx(x), 1.55, wz(z)); g.rotation.y = rot; scene.add(g);
  box(w + 0.06, h + 0.06, 0.05, 0x101a26, 0, 0, 0, g);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ color: dark ? 0x16283e : 0x2f6fb8, emissive: dark ? 0x0d1a2a : 0x1d4f8c, emissiveIntensity: 0.6, roughness: 0.35 }));
  m.position.z = 0.035; g.add(m);
  return g;
}
function whiteboard(x, z, rot, w){
  const g = new THREE.Group(); g.position.set(wx(x), 1.55, wz(z)); g.rotation.y = rot; scene.add(g);
  box(w, 1.0, 0.06, 0xdfe6ee, 0, 0, 0, g);
  box(w + 0.05, 0.06, 0.08, 0x9aa7b8, 0, -0.53, 0.01, g);
  [[-0.32, 0.16, 0x2f6fb8], [-0.10, -0.05, 0xc2503f], [0.12, 0.20, 0x2fbf71], [0.30, -0.12, 0xe6b64c]].forEach(a => {
    box(0.16, 0.03, 0.01, a[2], a[0] * w, a[1], 0.035, g);
  });
  return g;
}
function corkboard(x, z, rot, w, h){
  const g = new THREE.Group(); g.position.set(wx(x), 1.5, wz(z)); g.rotation.y = rot; scene.add(g);
  box(w, h, 0.06, 0xb08a52, 0, 0, 0, g);
  const PINS = [0x2f6fb8, 0xe6b64c, 0x2fbf71, 0xc2503f, 0x7b6cf6, 0xf1f4f8];
  for (let i = 0; i < 9; i++){
    const px = -w / 2 + 0.14 + (i % 5) * (w - 0.28) / 5 + (i % 2) * 0.03;
    const py = -h / 2 + 0.16 + Math.floor(i / 5) * (h - 0.3) / 2;
    box(0.20, 0.26, 0.012, PINS[i % PINS.length], px, py, 0.04, g);
  }
  return g;
}
function printer(x, z, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  box(0.72, 0.52, 0.52, 0x3a4453, 0, 0.26, 0, g);
  box(0.66, 0.10, 0.46, 0x2a3446, 0, 0.56, 0, g);
  box(0.50, 0.04, 0.30, 0x1c2532, 0, 0.62, 0.02, g);
  box(0.34, 0.02, 0.24, 0xf3f6fa, 0, 0.65, 0.06, g);
  return g;
}
function planters(){
  [[-5.3, 3.85], [-5.3, -2.9], [5.25, 3.9], [-3.9, -2.95], [-15.4, 4.0], [2.4, 10.4], [15.2, 4.1]].forEach(p => plant(p[0], p[1], 1.0));
}
function coffeeBar(x, z, len, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  box(0.72, 0.92, len, 0x4a3c2e, 0, 0.46, 0, g);
  box(0.80, 0.06, len + 0.06, 0xc79a37, 0, 0.95, 0, g);
  box(0.66, 0.34, len - 0.1, 0x2b2119, 0, 1.12, 0, g);          /* splashback shelf */
  const MACH = 0x9aa7b8;
  box(0.40, 0.46, 0.40, MACH, 0, 1.21, -len / 4, g);            /* espresso machine */
  box(0.34, 0.06, 0.34, 0x2a3446, 0, 1.45, -len / 4, g);
  cyl(0.055, 0.055, 0.10, 10, 0x1c2532, 0.10, 1.15, -len / 4 + 0.16, g);
  for (let i = 0; i < 5; i++) cyl(0.045, 0.04, 0.09, 10, 0xf3f6fa, -0.18 + (i % 3) * 0.12, 1.02, len / 5 + i * 0.10, g);
  box(0.30, 0.28, 0.24, 0x2f3b4a, 0, 1.11, len / 3, g);          /* grinder */
  aoBlob(0, 0, 1.3, len + 0.4, g, 0.005);
  return g;
}
function studioLight(x, z, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  cyl(0.03, 0.03, 1.85, 8, 0x1a2534, 0, 0.93, 0, g);
  cyl(0.26, 0.30, 0.04, 12, 0x1a2534, 0, 0.02, 0, g);
  const sh = box(0.62, 0.62, 0.10, 0xe8edf4, 0, 1.80, 0, g);
  sh.rotation.x = 0.35;
  box(0.56, 0.56, 0.02, 0xfff4d8, 0, 1.80, 0.06, g);
  return g;
}
function cyclorama(x1, z1, x2, z2){
  /* the white sweep the video room shoots against: floor to wall with a curved join */
  const w = x2 - x1, d = z2 - z1;
  box(w, 0.04, d, 0xf2f4f7, wx((x1 + x2) / 2), 0.03, wz((z1 + z2) / 2));
  box(w, 1.55, 0.06, 0xf2f4f7, wx((x1 + x2) / 2), 0.80, wz(z2) - 0.03);
  box(0.06, 1.55, d, 0xf2f4f7, wx(x1) + 0.03, 0.80, wz((z1 + z2) / 2));
  const curve = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, w, 16, 1, false, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.9, side: THREE.DoubleSide }));
  curve.rotation.z = Math.PI / 2; curve.rotation.y = Math.PI / 2;
  curve.position.set(wx((x1 + x2) / 2), 0.32, wz(z2) - 0.32);
  scene.add(curve);
}
function testBench(x, z, len, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  box(len, 0.07, 0.72, 0x39445a, 0, 0.92, 0, g);
  [[-len / 2 + 0.1, 0], [len / 2 - 0.1, 0]].forEach(p => box(0.08, 0.9, 0.62, 0x2b374a, p[0], 0.45, p[1], g));
  /* two handsets standing up, a laptop, a cable spool */
  box(0.10, 0.20, 0.02, 0x1c2532, -len / 3, 1.05, 0.05, g);
  box(0.09, 0.18, 0.02, 0x1c2532, -len / 3 + 0.22, 1.04, 0.05, g);
  box(0.34, 0.02, 0.24, 0x2a3446, 0.10, 0.97, 0, g);
  box(0.34, 0.20, 0.02, 0x24314a, 0.10, 1.06, -0.12, g);
  cyl(0.09, 0.09, 0.06, 12, 0xe6b64c, len / 3, 0.98, 0, g);
  aoBlob(0, 0, len + 0.4, 1.1, g, 0.005);
  return g;
}
function serverRack(x, z, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  box(0.62, 1.75, 0.72, 0x1b2430, 0, 0.88, 0, g);
  box(0.56, 0.06, 0.66, 0x2f6fb8, 0, 1.70, 0, g);
  for (let i = 0; i < 7; i++){
    box(0.50, 0.10, 0.02, 0x2b374a, 0, 0.30 + i * 0.19, 0.37, g);
    sphere(0.018, i % 3 === 0 ? 0x2fbf71 : 0x4f8df0, -0.16 + (i % 4) * 0.06, 0.30 + i * 0.19, 0.39, g);
  }
  aoBlob(0, 0, 1.2, 1.2, g, 0.005);
  return g;
}
function safeBox(x, z, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  box(0.66, 1.05, 0.62, 0x333c48, 0, 0.53, 0, g);
  box(0.58, 0.06, 0.56, 0x1f2833, 0, 1.06, 0, g);
  cyl(0.11, 0.11, 0.03, 16, 0xc79a37, 0.06, 0.60, 0.32, g).rotation.x = Math.PI / 2;
  box(0.06, 0.20, 0.03, 0xc79a37, -0.20, 0.60, 0.32, g);
  return g;
}
function carProp(x, z, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  box(1.82, 0.52, 4.20, 0x2a3648, 0, 0.55, 0, g);
  box(1.72, 0.46, 2.10, 0x223042, 0, 0.92, -0.10, g);
  box(1.58, 0.34, 1.90, 0x2f4a66, 0, 0.96, -0.10, g);            /* glass house */
  box(1.84, 0.10, 1.30, 0x1c2532, 0, 0.78, 1.30, g);
  box(1.84, 0.10, 1.10, 0x1c2532, 0, 0.78, -1.35, g);
  [[-0.86, 1.34], [0.86, 1.34], [-0.86, -1.34], [0.86, -1.34]].forEach(p => {
    const w = cyl(0.33, 0.33, 0.20, 14, 0x141a22, p[0], 0.33, p[1], g); w.rotation.z = Math.PI / 2;
  });
  box(0.30, 0.12, 0.06, 0xfff2cc, -0.62, 0.62, 2.10, g);
  box(0.30, 0.12, 0.06, 0xfff2cc, 0.62, 0.62, 2.10, g);
  box(0.28, 0.10, 0.06, 0xc2503f, -0.62, 0.64, -2.10, g);
  box(0.28, 0.10, 0.06, 0xc2503f, 0.62, 0.64, -2.10, g);
  aoBlob(0, 0, 2.4, 4.6, g, 0.005);
  return g;
}
function scooterProp(x, z, rot){
  const g = new THREE.Group(); g.position.set(wx(x), 0, wz(z)); g.rotation.y = rot; scene.add(g);
  const w1 = cyl(0.24, 0.24, 0.12, 14, 0x141a22, 0, 0.24, 0.62, g); w1.rotation.z = Math.PI / 2;
  const w2 = cyl(0.24, 0.24, 0.12, 14, 0x141a22, 0, 0.24, -0.62, g); w2.rotation.z = Math.PI / 2;
  box(0.30, 0.16, 1.10, 0x3a4657, 0, 0.52, 0, g);
  box(0.34, 0.30, 0.44, 0x2c3648, 0, 0.72, -0.36, g);
  box(0.44, 0.06, 0.10, 0x1c2532, 0, 0.95, 0.52, g);
  cyl(0.03, 0.03, 0.55, 8, 0x1a2534, 0, 0.75, 0.58, g);
  box(0.24, 0.10, 0.30, 0xe6b64c, 0, 0.60, 0.30, g);
  aoBlob(0, 0, 1.0, 1.7, g, 0.005);
  return g;
}

/* ============================================================
   1 · FLOORS — one patch per room, in the approved drawing's colours
   ============================================================ */
box(V6.W + 0.5, 0.34, V6.D + 0.5, 0x0c1a2b, 0, -0.19, 0);
floorPatch(0, 0, 6.5, 6.5, 0x3a3f46, 0.97);            /* garage: concrete */
floorPatch(6.5, 0, 12, 6.5, 0x6b4a33);                  /* sales: timber */
floorPatch(12, 0, 19, 6.5, 0x5c4b3b);                   /* reception: warm stone */
floorPatch(19, 0, 32, 6.5, 0x2c3b4e);                   /* meeting */
floorPatch(0, 6.5, 10, 14.5, 0x6b4a33);                 /* production studio: timber */
floorPatch(10, 6.5, 22, 14.5, 0x6f6a5c, 0.98);          /* courtyard: stone */
floorPatch(22, 6.5, 32, 14.5, 0x2f3b4a);                /* dev lab */
floorPatch(0, 14.5, 6.5, 22, 0x24272b);                 /* photo studio: dark */
floorPatch(6.5, 14.5, 12, 22, 0x3b4a45);                /* HR */
floorPatch(12, 14.5, 20, 22, 0x3a2f28);                 /* manager */
floorPatch(20, 14.5, 25, 22, 0x2b3a33);                 /* accounts */
floorPatch(25, 14.5, 32, 22, 0x333a42);                 /* archive */
/* courtyard paving joints, so the stone reads as paving and not as carpet */
for (let i = 1; i < 6; i++) box(12, 0.004, 0.03, 0x5c584c, 0, 0.006, wz(6.5 + i * 1.33));
for (let i = 1; i < 5; i++) box(0.03, 0.004, 8, 0x5c584c, wx(10 + i * 2.4), 0.006, wz(10.5));

/* ============================================================
   2 · WALLS AND DOORS
   ============================================================ */
/* outer shell: south wall carries the entrance and the garage shutter */
wallRun(0, 0, 32, 0, { color: 0x71818f, gaps: [[1.2, 5.4], [14.9, 17.1]] });
wallRun(32, 0, 32, 22, { color: 0x71818f });
wallRun(0, 22, 32, 22, { color: 0x71818f });
wallRun(0, 0, 0, 22, { color: 0x71818f });

/* ---------- signs on the walls: the room says what it is, in the room's own hand ----------
   Frosted plates hung on the courtyard side of the partitions, at eye height, so a person who walks
   the courtyard reads the plan the way he reads it on the drawing. */
sign('الاستقبال',      15.5, 1.72,  6.56, 0,            2.40, 'أول ما تدخل');
sign('الحوش',          19.92, 1.72, 10.5, -Math.PI / 2, 2.20, 'قعدة الفريق');
sign('التطوير',        12.08, 1.72, 10.5,  Math.PI / 2, 2.40, 'مختبر التطوير');
sign('الموارد البشرية', 9.0, 1.72, 14.44, Math.PI,      2.60, 'مقابلات وتدريب');
sign('قاعة الاجتماعات', 26.0, 1.72, 14.44, Math.PI,     2.70, 'عشرة كراسي وشاشة');
/* south band */
glassRun(6.5, 0, 6.5, 6.5, { gaps: [], dado: 0.85 });
glassRun(12, 0, 12, 6.5, { gaps: [[3.9, 5.9]], dado: 0.85 });
glassRun(19, 0, 19, 6.5, { gaps: [[1.2, 2.8]], dado: 0.85 });
glassRun(0, 6.5, 6.5, 6.5, { dado: 0.85 });
glassRun(6.5, 6.5, 12, 6.5, { dado: 0.85 });
glassRun(12, 6.5, 19, 6.5, { gaps: [[15.0, 17.0]] });      /* reception sees the courtyard through glass */
glassRun(19, 6.5, 32, 6.5, { dado: 0.85 });
/* middle band */
glassRun(10, 6.5, 10, 14.5, { gaps: [[9.2, 11.4]] });
glassRun(22, 6.5, 22, 14.5, { gaps: [[9.2, 11.4]] });
/* north band: one wall line with five doors, the manager's stretch glazed */
glassRun(0, 14.5, 12, 14.5, { gaps: [[2.6, 3.8], [10.4, 11.6]], dado: 0.85 });
glassRun(12, 14.5, 20, 14.5, { gaps: [[15.4, 16.8]] });
glassRun(20, 14.5, 32, 14.5, { gaps: [[20.4, 21.6], [28.4, 29.6]], dado: 0.85 });
glassRun(6.5, 14.5, 6.5, 22, { dado: 0.85 });
glassRun(12, 14.5, 12, 22, { dado: 0.85 });
glassRun(20, 14.5, 20, 22, { gaps: [[19.2, 20.4]], dado: 0.85 });
glassRun(25, 14.5, 25, 22, { dado: 0.85 });
/* door frames on every opening */
doorFrame(15.5, 0, true, 2.2); doorFrame(1.2, 0, true, 0);   /* entrance + shutter line */
doorFrame(12, 4.9, false, 2.0);
doorFrame(19, 2.0, false, 1.6);
doorFrame(16, 6.5, true, 2.0);
doorFrame(10, 10.3, false, 2.2);
doorFrame(22, 10.3, false, 2.2);
doorFrame(3.2, 14.5, true, 1.2);
doorFrame(11.0, 14.5, true, 1.2);
doorFrame(16.1, 14.5, true, 1.4);
doorFrame(21.0, 14.5, true, 1.2);
doorFrame(29.0, 14.5, true, 1.2);
doorFrame(20, 19.8, false, 1.2);
/* skirting on the outer walls */
[[32, 0.14, 0.06, 0, 0.07, -11 + 0.05], [32, 0.14, 0.06, 0, 0.07, 11 - 0.05],
 [0.06, 0.14, 22, -16 + 0.05, 0.07, 0], [0.06, 0.14, 22, 16 - 0.05, 0.07, 0]]
  .forEach(a => box(a[0], a[1], a[2], 0x24313d, a[3], a[4], a[5]));
/* windows: the south wall of the meeting room, the east wall of the lab, the north wall of the manager */
windowPanel(2.6, 1.45, wx(27.5), 1.92, wz(0) + 0.03, Math.PI);
windowPanel(2.2, 1.45, wx(32) - 0.03, 1.92, wz(9.5), -Math.PI / 2);
windowPanel(2.4, 1.45, wx(15.6), 1.92, wz(22) - 0.03, 0);
windowPanel(1.8, 1.35, wx(0) + 0.03, 1.92, wz(17.5), Math.PI / 2);

/* ============================================================
   3 · THE ROOMS — furniture and the things that are actually on them
   ============================================================ */

/* ---------- reception: the counter, the logo on the glass, the shelf of finished work ---------- */
(function(){
  box(3.6, 0.06, 0.78, 0xe8edf4, wx(15.6), 1.05, wz(4.65));      /* counter top: stone */
  box(3.62, 0.03, 0.80, 0xc79a37, wx(15.6), 1.01, wz(4.65));     /* gold edge under it */
  box(3.5, 0.92, 0.70, 0x2f3b4a, wx(15.6), 0.50, wz(4.65));      /* counter body */
  box(3.46, 0.05, 0.02, 0xe6b64c, wx(15.6), 0.95, wz(4.65) + 0.36);
  box(0.30, 0.20, 0.26, 0x1c2532, wx(14.6), 1.20, wz(4.65));     /* till */
  box(0.22, 0.02, 0.16, 0xf3f6fa, wx(16.3), 1.12, wz(4.72));     /* papers */
  box(0.22, 0.02, 0.16, 0xeef2f8, wx(16.3), 1.15, wz(4.70));
  cyl(0.045, 0.04, 0.10, 10, 0xe6b64c, wx(17.0), 1.13, wz(4.6));
  chairP(15.6, 5.45, Math.PI, 0x2a3a52);
  logoPlate(1.05, 1.05, wx(17.3), 1.72, wz(6.5) - 0.06, 0, false);
  shelfRun(13.6, 1.05, 1.8, 0, { h: 1.15, rows: 2, binders: [0xc79a37, 0x2f6fb8, 0xe8edf4, 0x2fbf71] });
  box(0.52, 0.36, 0.40, 0xd9c9a8, wx(13.2), 1.22, wz(1.05));     /* parcels waiting to go out */
  box(0.46, 0.30, 0.36, 0xc8b48d, wx(13.9), 1.19, wz(1.05));
  sofa(18.2, 2.2, -Math.PI / 2, 1.8);
  rugPatch(14.6, 0.35, 17.6, 2.3, 0x2a3542);
  plantP(18.5, 0.85, 1.0);
  plantP(12.7, 6.1, 0.85);
  floorName('الاستقبال', 15.6, 3.3, 2.2);
})();

/* ---------- sales: the two desks, the client corner, the pipeline on the wall ---------- */
(function(){
  sofa(7.15, 1.55, Math.PI / 2, 2.1);
  tableTop(1.0, 0.6, 8.6, 1.55, 0xf0f3f8, 0x9aa7b8, 0.42);
  box(0.26, 0.03, 0.20, 0x2f6fb8, wx(8.5), 0.47, wz(1.5));        /* pitch deck on the table */
  box(0.26, 0.03, 0.20, 0xe6b64c, wx(8.5), 0.50, wz(1.52));
  wallScreen(6.58, 3.4, Math.PI / 2, 1.5, 0.9);
  glassRun(12, 0.2, 12, 3.7, { h: 1.35 });                        /* low screen to reception */
  plantP(6.9, 5.9, 0.9);
  floorName('المبيعات', 9.4, 3.4, 1.9);
})();

/* ---------- meeting room: ten seats, the screen, the credenza ---------- */
(function(){
  rugPatch(22.4, 1.3, 29.0, 5.1, 0x25313f);
  tableTop(4.4, 1.5, 25.6, 3.2, 0x3d4d66, 0x2b374a);
  box(4.46, 0.03, 1.56, 0xc79a37, wx(25.6), 0.78, wz(3.2));
  [24.0, 25.0, 26.2, 27.2].forEach(x => { chairP(x, 2.25, 0); chairP(x, 4.15, Math.PI); });
  chairP(23.15, 3.2, -Math.PI / 2); chairP(28.05, 3.2, Math.PI / 2);
  box(0.34, 0.02, 0.24, 0xf3f6fa, wx(25.0), 0.81, wz(3.1));       /* laptop + papers */
  box(0.34, 0.22, 0.02, 0x24314a, wx(25.0), 0.92, wz(2.98));
  cyl(0.05, 0.045, 0.11, 10, 0xe6b64c, wx(26.6), 0.84, wz(3.35));
  wallScreen(31.9, 3.2, -Math.PI / 2, 2.0, 1.10);
  tableTop(2.2, 0.5, 21.0, 0.62, 0x3a4657, 0x2b374a, 0.78);       /* credenza */
  box(0.34, 0.24, 0.22, 0x2f3b4a, wx(20.6), 0.95, wz(0.62));
  plantP(31.2, 5.7, 1.0);
  plantP(19.7, 5.9, 0.9);
  floorName('قاعة الاجتماعات', 25.5, 5.4, 2.4);
})();

/* ---------- HR: the desk, the interview table, the training library ---------- */
(function(){
  tableTop(1.5, 0.9, 7.85, 16.55, 0xf0f3f8, 0x9aa7b8, 0.72);
  chairP(7.85, 15.9, 0, 0x2a3a52);
  chairP(7.85, 17.2, Math.PI, 0x2a3a52);
  chairP(7.05, 16.55, -Math.PI / 2, 0x2a3a52);
  box(0.24, 0.03, 0.30, 0xf6f8fc, wx(7.9), 0.77, wz(16.5));       /* CV on the table */
  shelfRun(6.78, 18.9, 3.5, Math.PI / 2, { h: 1.7, rows: 4 });
  plantP(11.4, 21.1, 0.9);
  floorName('الموارد البشرية', 9.2, 17.4, 2.0);
})();

/* ---------- manager: the desk on the axis, two guest chairs, the small table ---------- */
(function(){
  tableTop(2.4, 1.05, 16.0, 19.7, 0x3a2f28, 0x2b2018, 0.75);
  box(2.46, 0.03, 1.11, 0xc79a37, wx(16.0), 0.795, wz(19.7));
  box(0.36, 0.24, 0.02, 0x24314a, wx(16.0), 0.92, wz(19.5));
  box(0.24, 0.02, 0.16, 0xf3f6fa, wx(15.2), 0.79, wz(19.9));
  cyl(0.05, 0.045, 0.11, 10, 0xe6b64c, wx(16.9), 0.83, wz(19.8));
  chairP(15.05, 18.72, 0, 0x2a3a52);
  chairP(16.95, 18.72, 0, 0x2a3a52);
  cyl(0.56, 0.56, 0.05, 20, 0x3a2f28, wx(13.2), 0.72, wz(20.3));
  cyl(0.07, 0.07, 0.70, 10, 0x2b2018, wx(13.2), 0.36, wz(20.3));
  chairP(13.2, 21.05, Math.PI, 0x2a3a52);
  chairP(12.45, 19.75, -Math.PI / 2, 0x2a3a52);
  chairP(13.95, 19.75, Math.PI / 2, 0x2a3a52);
  box(0.40, 0.86, 2.2, 0x2b2018, wx(12.28), 0.43, wz(16.1));      /* credenza */
  plantP(12.9, 21.4, 0.85);
  floorName('مكتب المدير', 16.0, 16.2, 2.0);
})();

/* ---------- accounts: one desk, the safe, the files ---------- */
(function(){
  tableTop(1.9, 0.95, 22.0, 19.6, 0x2b3a33, 0x1f2b25, 0.75);
  box(0.36, 0.24, 0.02, 0x24314a, wx(22.0), 0.92, wz(19.4));
  box(0.20, 0.02, 0.14, 0xf3f6fa, wx(21.3), 0.79, wz(19.8));
  safeBox(23.9, 21.4, 0);
  box(0.52, 1.25, 0.62, 0x33404f, wx(24.3), 0.62, wz(15.9));      /* filing cabinet */
  [0.30, 0.62, 0.94].forEach(y => box(0.44, 0.04, 0.02, 0x1f2833, wx(24.3), y, wz(15.9) + 0.32));
  plantP(20.4, 21.3, 0.85);
  floorName('الحسابات', 22.4, 17.3, 1.7);
})();

/* ---------- archive: shelves, boxes, the rack ---------- */
(function(){
  shelfRun(27.4, 21.2, 3.4, Math.PI, { h: 1.9, rows: 4, fill: true });
  shelfRun(27.4, 17.6, 3.4, Math.PI, { h: 1.9, rows: 4, fill: false });
  for (let i = 0; i < 6; i++){
    const bx = 26.0 + (i % 3) * 0.72, bz = 16.6 - Math.floor(i / 3) * 0.66;
    box(0.62, 0.44, 0.56, 0xc9b48d, wx(bx), 0.22, wz(bz));
    box(0.62, 0.03, 0.56, 0xb09a74, wx(bx), 0.45, wz(bz));
  }
  serverRack(30.9, 16.3, -Math.PI / 2);
})();

/* ---------- production studio: four desks round a work table, the pin-up wall ---------- */
(function(){
  tableTop(2.6, 1.15, 5.5, 7.77, 0x6b4a33, 0x4a3222, 0.75);
  stool(4.7, 8.6); stool(5.5, 8.6); stool(6.3, 8.6);
  box(0.30, 0.03, 0.22, 0xf3f6fa, wx(5.2), 0.79, wz(7.7));
  box(0.26, 0.03, 0.20, 0xf3f6fa, wx(5.9), 0.79, wz(7.8));
  corkboard(0.14, 10.5, Math.PI / 2, 2.4, 1.5);
  printer(0.95, 13.85, Math.PI / 2);
  box(0.60, 0.90, 0.40, 0x3a4657, wx(9.4), 0.45, wz(13.9));       /* plan chest */
  [0.26, 0.52, 0.78].forEach(y => box(0.54, 0.03, 0.36, 0x1f2833, wx(9.4), y, wz(13.9)));
  plantP(9.4, 7.2, 0.9);
  plantP(0.8, 7.3, 0.85);
  floorName('استوديو الإنتاج', 5.4, 11.6, 2.6);
})();

/* ---------- photo studio: the white sweep, the lights, the edit desk ---------- */
(function(){
  cyclorama(1.1, 19.4, 5.3, 21.7);
  studioLight(1.5, 18.4, Math.PI * 0.15);
  studioLight(4.9, 18.4, -Math.PI * 0.15);
  /* tripod */
  box(0.05, 1.35, 0.05, 0x1a2534, wx(3.2), 0.68, wz(18.1));
  box(0.05, 1.35, 0.05, 0x1a2534, wx(3.05), 0.68, wz(18.35));
  box(0.05, 1.35, 0.05, 0x1a2534, wx(3.35), 0.68, wz(18.35));
  box(0.26, 0.18, 0.20, 0x1c2532, wx(3.2), 1.45, wz(18.2));
  cyl(0.09, 0.09, 0.14, 12, 0x141a22, wx(3.2), 1.45, wz(18.05)).rotation.x = Math.PI / 2;
  shelfRun(0.36, 16.6, 2.6, Math.PI / 2, { h: 1.5, rows: 3, binders: [0x1c2532, 0x2f3b4a, 0x3a4657] });
  box(0.44, 0.34, 0.34, 0x2a3446, wx(5.9), 0.17, wz(15.4));       /* gear cases */
  box(0.40, 0.30, 0.30, 0x24314a, wx(5.9), 0.49, wz(15.4));
  floorName('تصوير ومونتاج', 3.2, 15.4, 2.0);
})();

/* ---------- dev lab: six desks in pairs, the test bench, the board ---------- */
(function(){
  testBench(14.7, 12.77, 2.2, 0);
  whiteboard(8.1, 14.34, 0, 3.0);
  box(0.60, 1.55, 0.72, 0x1b2430, wx(22.5), 0.78, wz(14.0));      /* network cabinet */
  for (let i = 0; i < 6; i++) box(0.50, 0.04, 0.02, 0x2f3b4a, wx(22.5), 0.35 + i * 0.20, wz(14.0) + 0.37);
  plantP(22.6, 7.1, 0.9);
  plantP(31.4, 13.8, 0.85);
  floorName('التطوير', 27.0, 7.6, 2.0);
})();

/* ---------- the courtyard: the long table, the coffee, the sky ---------- */
(function(){
  tableTop(4.4, 1.5, 16.1, 10.45, 0x8a6a44, 0x5c452b, 0.76);
  box(4.46, 0.03, 1.56, 0xc79a37, wx(16.1), 0.805, wz(10.45));
  [14.7, 15.6, 16.5, 17.4].forEach(x => { stool(x, 11.55); stool(x, 9.35); });
  cyl(0.06, 0.05, 0.13, 10, 0xe6b64c, wx(15.9), 0.84, wz(10.4));
  cyl(0.06, 0.05, 0.13, 10, 0xf3f6fa, wx(16.4), 0.84, wz(10.6));
  box(0.28, 0.02, 0.20, 0xf3f6fa, wx(16.9), 0.79, wz(10.2));
  coffeeBar(21.35, 12.5, 2.6, 0);
  stool(20.25, 11.75); stool(20.25, 12.95);
  planters();
  floorName('الحوش', 16.0, 7.6, 2.6, 'rgba(255,255,255,0.22)');
})();

/* ---------- garage: two bays, the bench, the shutter ---------- */
(function(){
  const carG = carProp(2.2, 3.4, 0);
  const scootG = scooterProp(5.0, 2.3, 0);
  /* the errand state drives these two: they leave through the shutter and come back */
  GARAGE.bays.push(
    { grp: carG,   home: { x: wx(2.2), z: wz(3.4) }, out: { x: wx(2.2), z: wz(3.4) + 7.4 }, bay: { x: wx(2.2), z: wz(3.4) }, dir: 0, rider: null },
    { grp: scootG, home: { x: wx(5.0), z: wz(2.3) }, out: { x: wx(5.0), z: wz(2.3) + 7.6 }, bay: { x: wx(5.0), z: wz(2.3) }, dir: 0, rider: null }
  );
  shelfRun(0.42, 3.2, 2.4, Math.PI / 2, { h: 1.3, rows: 2, binders: [0x3a4657, 0x2f3b4a, 0xc79a37] });
  cyl(0.32, 0.32, 0.22, 14, 0x1c2532, wx(5.6), 0.11, wz(5.5));
  cyl(0.32, 0.32, 0.22, 14, 0x1c2532, wx(5.6), 0.34, wz(5.5));
  box(5.4, 0.30, 0.26, 0x8b98a6, wx(3.3), 2.62, wz(0.10));        /* rolled shutter */
  for (let i = 0; i < 12; i++) box(0.03, 0.26, 0.28, 0x6f7d8c, wx(0.7 + i * 0.44), 2.62, wz(0.10));
  floorName('الجراج', 3.2, 1.1, 1.8);
})();

/* ============================================================
   4 · THE WALLS' OWN FURNITURE: art, the clock, the plates
   ============================================================ */
mountArt(texPlan,   2.45, 1.42, wx(13.4), 1.86, wz(22) + 0.10, 0, false);
mountArt(texDash,   2.20, 1.15, wx(18.8), 1.80, wz(22) + 0.10, 0);
mountArt(texCode,   1.40, 1.00, wx(22.4) - 0.0, 1.86, wz(22) + 0.10, 0);
mountArt(texBrand,  1.25, 1.66, wx(0) + 0.10, 1.78, wz(19.2), Math.PI / 2);
mountArt(texSocial, 1.30, 1.65, wx(12) + 0.10, 1.78, wz(16.6), Math.PI / 2);
mountArt(texReels,  1.30, 1.70, wx(32) - 0.10, 1.80, wz(4.4), -Math.PI / 2);
mountArt(texAds,    1.30, 1.70, wx(32) - 0.10, 1.80, wz(12.6), -Math.PI / 2);


function slotLabel(roleKey){
  const r = ROLES[roleKey] || { short: 'مكتب فاضي' };
  const tex = textTexture([
    { text: r.short, size: 46, color: '#e6b64c', weight: 800, y: 50 },
    { text: 'فاضي · ضيف موظف', size: 30, color: 'rgba(255,255,255,.82)', weight: 600, y: 100 }
  ], { w: 512, h: 140, bg: 'rgba(9,22,40,0.80)', border: 'rgba(230,182,76,0.55)', lw: 5, r: 26 });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true }));
  sp.scale.set(1.5, 0.41, 1); sp.renderOrder = 19;
  return sp;
}
function buildDesk(d, roleKey){
  const g = new THREE.Group();
  g.position.set(d.x, 0, d.z); g.rotation.y = d.rot; scene.add(g);
  const white = mat(0xf0f3f8, { roughness: 0.42, metalness: 0.05 });
  const top = new THREE.Mesh(BOX, white); top.scale.set(1.6, 0.06, 0.82); top.position.set(0, 0.735, 0);
  top.castShadow = true; top.receiveShadow = true; g.add(top);
  box(1.56, 0.03, 0.78, 0xc3ccd9, 0, 0.70, 0, g);
  [[-0.72, -0.34], [0.72, -0.34], [-0.72, 0.34], [0.72, 0.34]].forEach(p => box(0.055, 0.70, 0.055, 0x9aa7b8, p[0], 0.35, p[1], g));
  const dual = ['design', 'video', 'media'].indexOf(roleKey) >= 0;
  const mkMonitor = (px, w) => {
    box(0.1, 0.2, 0.1, 0x2a3446, px, 0.85, -0.28, g);
    box(w, 0.42, 0.04, 0x1b2432, px, 1.10, -0.28, g);
    const scr = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: 0x2f6fb8, emissive: 0x1d4f8c, emissiveIntensity: 0.65, roughness: 0.3 }));
    scr.scale.set(w - 0.07, 0.36, 0.02); scr.position.set(px, 1.10, -0.256); g.add(scr);
    box(w - 0.2, 0.05, 0.02, 0x9fd0ff, px, 1.17, -0.246, g);
  };
  if (dual){ mkMonitor(-0.4, 0.62); mkMonitor(0.38, 0.56); } else mkMonitor(0, 0.72);
  box(0.44, 0.025, 0.16, 0x33415a, 0, 0.775, 0.12, g);
  box(0.24, 0.02, 0.16, 0xf6f8fc, -0.58, 0.772, 0.16, g);
  cyl(0.05, 0.045, 0.11, 12, 0xe6b64c, 0.56, 0.815, 0.06, g);
  const ch = new THREE.Group();
  box(0.52, 0.09, 0.5, 0x2a3a52, 0, 0.45, 0, ch);
  box(0.52, 0.56, 0.09, 0x24314a, 0, 0.74, 0.23, ch);
  cyl(0.045, 0.045, 0.4, 8, 0x1a2534, 0, 0.24, 0, ch);
  box(0.46, 0.05, 0.46, 0x1a2534, 0, 0.04, 0, ch);
  ch.position.set(0, 0, 0.72); g.add(ch);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.032, 8, 28), new THREE.MeshBasicMaterial({ color: 0xe6b64c }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.022, 0.72); ring.visible = false; g.add(ring);
  aoBlob(0, 0, 2.3, 2.3, g, 0.004);
  /* tap target over the whole workstation */
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 2.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hit.position.set(0, 0.9, 0.3); hit.userData.slot = d.id; g.add(hit);
  slotHit.push(hit);
  deskObjects[d.id] = { group: g, chair: ch, ring: ring };
  return g;
}
function buildEmptySlot(d, roleKey){
  const o = deskObjects[d.id];
  const lb = slotLabel(roleKey);
  lb.position.set(0, 1.42, 0.72); o.group.add(lb);
  const plus = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 8, 24), new THREE.MeshBasicMaterial({ color: 0xe6b64c, transparent: true, opacity: 0.55 }));
  plus.rotation.x = -Math.PI / 2; plus.position.set(0, 0.03, 0.72); o.group.add(plus);
  o.empty = { label: lb, plus };
}
DESKS.forEach(d => {
  const slot = ORG.find(o => o.desk === d.id);
  buildDesk(d, slot ? slot.role : (d.role || 'content'));
});
/* a station is a place to stand and work, so it gets a ring and a hit target and no furniture:
   the counter and the bar are already built in the scene */
STATIONS.forEach(st => {
  const g = new THREE.Group(); g.position.set(st.x, 0, st.z); g.rotation.y = st.rot; scene.add(g);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.032, 8, 28), new THREE.MeshBasicMaterial({ color: 0xe6b64c }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.022, 0); ring.visible = false; g.add(ring);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.9, 1.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hit.position.set(0, 0.9, 0); hit.userData.slot = st.id; g.add(hit);
  slotHit.push(hit);
  deskObjects[st.id] = { group: g, chair: null, ring: ring };
});
function placeAll(){
  Object.keys(charObjects).forEach(k => {
    const c = charObjects[k];
    if (c.group.parent) c.group.parent.remove(c.group);
    delete charObjects[k];
  });
  ORG.forEach(slot => {
    const d = deskOf(slot.desk); if (!d) return;
    const o = deskObjects[d.id];
    if (o.empty){ o.empty.label.visible = false; o.empty.plus.visible = false; }
    const p = slotPerson(d.id);
    if (p) buildCharacter(p, d);
    else if (o.empty){ o.empty.label.visible = true; o.empty.plus.visible = true; }
  });
  /* ---------- everyone the app loads is in the office ----------
     The sixteen plan seats are filled above. Anyone else on his list stands at the reception counter
     or the coffee bar first, then takes an overflow seat in the studios or the dev lab. With no login
     the list is empty and the scene is exactly the sixteen, which is what it does today. */
  const taken = {};
  Object.keys(charObjects).forEach(id => { const c = charObjects[id]; if (c.deskId) taken[c.deskId] = true; });
  const spare = (DB.people || []).filter(p => p && !charObjects[p.id]);
  const freeStations = STATIONS.filter(st => !taken[st.id]);
  /* A COUNTER ROLE GOES TO ITS COUNTER. An unseated hire used to take whatever spare spot came first,
     which put the receptionist at the bar. The role names the counter; anything else still takes the
     first free spot, because a person the app cannot seat at all would vanish without a word. */
  const ROLE_STATION = { reception:'d-rcp', buffet:'d-buf' };
  const freeSeats = EXTRA_SEATS.filter(d => !taken[d.id]);
  spare.forEach(p => {
    let seat = null;
    /* somebody the list already pinned to a desk keeps that desk */
    if (p.deskId && deskOf(p.deskId) && !taken[p.deskId]) seat = deskOf(p.deskId);
    if (!seat){
      const wantSt = ROLE_STATION[String(p.role || '').trim()];
      if (wantSt && !taken[wantSt] && deskOf(wantSt)){
        seat = deskOf(wantSt);
        const si = freeStations.findIndex(st => st.id === wantSt);
        if (si >= 0) freeStations.splice(si, 1);
      }
    }
    if (!seat && freeStations.length) seat = freeStations.shift();
    if (!seat && freeSeats.length) seat = freeSeats.shift();
    if (!seat) return;
    taken[seat.id] = true;
    const o = deskObjects[seat.id];
    if (o && o.empty){ o.empty.label.visible = false; o.empty.plus.visible = false; }
    buildCharacter(p, seat);
    const c = charObjects[p.id];
    if (c && seat.station){ c.sit.visible = false; c.stand.visible = true; c.station = true; c.state = 'station'; c.working = true; }
  });
  /* a rebuild replaces every character group, so the cast is told to put its bodies on the new ones */
  if (typeof window.__castAttach === 'function'){ try { window.__castAttach(); } catch(e){} }
  if (typeof MOTION !== 'undefined') MOTION.init();
}

/* ===== f4.js ===== */
/* ============================================================
   CHARACTERS
   ============================================================ */
function hash(s){ let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
function makeLabel(name, roleLabel){
  const tex = textTexture([
    { text: name, size: 52, color: '#ffffff', weight: 800, y: 56, stroke: 'rgba(6,16,30,.9)', strokeW: 9 },
    { text: roleLabel, size: 29, color: '#e6b64c', weight: 700, y: 112 }
  ], { w: 512, h: 156, bg: 'rgba(9,22,40,0.82)', border: 'rgba(230,182,76,0.72)', lw: 5, r: 28 });
  const tex2 = textTexture([
    { text: name, size: 64, color: '#ffffff', weight: 800, y: 80, stroke: 'rgba(6,16,30,.92)', strokeW: 11 }
  ], { w: 512, h: 156, bg: 'rgba(9,22,40,0.86)', border: 'rgba(230,182,76,0.8)', lw: 5, r: 28 });
  const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex2, transparent: true, depthWrite: false, depthTest: true }));
  sp2.scale.set(2.5, 0.76, 1); sp2.renderOrder = 21; sp2.visible = false;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true }));
  sp.scale.set(1.5, 0.46, 1); sp.renderOrder = 20;
  return { main: sp, name: sp2 };
}
/* ---------- when a name tag is allowed ----------
   LABEL_NEAR is the one number to change. Further out than this the floor is named by room plates and nobody
   carries a name tag; closer in, a tag appears on a person he can actually see. Metres from the camera target. */
const LABEL_NEAR = 10.5;
/* ---------- room plates ----------
   One label per room, and it only exists from the overview. A sprite is a fixed size in the world, so at that
   distance the room names read and eleven name tags no longer paint over the walls and over each other. */
const PLATES = (function(){
  const out = [];
  ROOMS.forEach(r => {
    const tex = textTexture([{ text: r.name, size: 52, color: '#f3d79a', weight: 900, y: 74 }],
      { w: 512, h: 148, bg: 'rgba(9,22,40,.88)', border: 'rgba(230,182,76,.62)', lw: 5, r: 26 });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true }));
    sp.scale.set(2.0, 0.58, 1); sp.renderOrder = 18; sp.visible = false;
    const PRI = { manager:1, studio:2, lab:3, reception:4, meeting:5, sales:6, hr:7, accounting:8, photo:9, archive:10, garage:11, deliveries:12, open:99 };
    sp.userData.pri = PRI[r.id] || 50;
    sp.position.set(r.x + (r.px || 0), r.py || 2.45, r.z + (r.pz || 0));
    scene.add(sp); out.push(sp);
  });
  return out;
})();
/* ---------- the department's NAME is the target ----------
   Free floor is not a hit target: at overview zoom three of the seven zones have almost none, and two have
   none at all, so a tap could never enter them. The plate that already names the room is what a person aims
   at anyway, so each department gets a plate of its own with a hit area far larger than its glyphs, and the
   floor tap stays as a second way in where the floor is free. */
const ROOM_ZONE = { manager:'manager', meeting:'meeting', hr:'hr', accounting:'accounts' };
const ZONE_PLATE = [
  { zone:'operations',  x:-11.0, z: 0.5 },
  { zone:'development', x: 11.0, z: 0.5 },
  { zone:'sales',       x: -6.6, z: 7.4 }
];
const PLATE_HIT = [];
(function(){
  const make = (zone, x, z, w, h) => {
    /* No visible plate here: each of these three department zones sits on the very same spot as the
       room's own plate above, so drawing both put two labels on one room (two «المبيعات», two
       «التطوير», and «التشغيل» stacked on «استوديو الإنتاج»). The room plate is the one name the room
       gets. What the department zone still needs is the finger target, far larger than the glyphs of
       the plate it sits under, so the plate is what a person aims at. */
    const hit = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
    hit.scale.set(w * 2.1, h * 2.4, 1); hit.visible = false; hit.position.set(x, 2.6, z);
    hit.userData.zone = zone; scene.add(hit); PLATE_HIT.push(hit);
    return hit;
  };
  ZONE_PLATE.forEach(z => make(z.zone, z.x, z.z, 2.0, 0.58));
  PLATES.forEach((sp, i) => {
    const room = ROOMS[i]; const zone = room ? ROOM_ZONE[room.id] : null;
    if (!zone) return;
    const hit = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
    hit.scale.set(sp.scale.x * 2.1, sp.scale.y * 2.4, 1);
    hit.visible = false; hit.position.copy(sp.position);
    hit.userData.zone = zone; hit.userData.follows = sp;
    scene.add(hit); PLATE_HIT.push(hit);
  });
})();
const MALE_FIRST = ['أحمد','محمد','محمود','كريم','عمر','عمرو','مينا','مصطفى','زياد','علي','حسن','حسين','خالد','طارق','يوسف','أيمن','شريف','سامي','فتحي','مراد','عادل','عبدالله','حسام','إسلام','وليد','رامي','أمير','سيف','مازن','أنس','باسم','مروان','ياسر','هشام','تامر','جمال','سيد','رضا','علاء','نادر','شادي','فادي','ميلاد','بيشوي','جرجس','أندرو','جون','بيتر'];
const FEM_FIRST = ['سارة','ساره','هبة','ياسمين','دينا','مريم','فاطمة','أمنية','منى','رانيا','سلمى','ليلى','شيرين','هدى','أميرة','بسمة','غادة','مي','ندى','نهى','نورهان','شيماء','إيمان','جميلة','حنان','سوزان','مادلين','مارينا','ماريا','ساندرا','نسرين','بوسي','دنيا','حبيبة','لمار','ملك','رودينا','نرمين','أمل','إنجي','يارة','تسنيم','حنين','سمر','ريهام','دعاء','آية','إسراء','فرح','جنى','لينا','مايا','نادين','هند','وفاء','سناء','صفاء','علا','شهد','رنا','ريم','داليدا','كارمن'];
function guessGender(name){
  const n = String(name || '').trim();
  const first = n.split(/\s+/)[0] || '';
  if (MALE_FIRST.indexOf(first) >= 0) return 'm';
  if (FEM_FIRST.indexOf(first) >= 0) return 'f';
  if (first.length > 2 && /[ةه]$/.test(first)) return 'f';
  return 'm';
}
const SKINS = [0xf1c8a4, 0xe5b891, 0xd5a37b, 0xc48f61, 0xab744a, 0x93603c];
const HAIRCOL = [0x171110, 0x241a14, 0x33251a, 0x100d0c, 0x46311f, 0x5a5a5e];
const MEN_STYLE = ['short', 'side', 'fade', 'curly'];
const WOMEN_STYLE = ['long', 'wavy', 'bun', 'scarf'];
function deriveLook(p){
  const h = hash(String(p.id || p.name || 'x'));
  const gender = p.gender || guessGender(p.name);
  const role = p.role || 'sales';
  const L = {
    gender, role,
    skin: SKINS[h % SKINS.length],
    hair: HAIRCOL[(h >> 3) % HAIRCOL.length],
    hairStyle: p.hairStyle || (gender === 'f' ? WOMEN_STYLE[(h >> 6) % 4] : MEN_STYLE[(h >> 6) % 4]),
    glasses: p.glasses != null ? !!p.glasses : false,
    beard: false, headset: false, tie: 0, jacket: 0, skirt: 0, cardigan: 0,
    shirt: 0xeef2f7, trouser: 0x232d3d, shoe: 0x161b23, build: 1, scale: 1
  };
  if (gender === 'f'){
    L.build = 0.94 + ((h >> 2) % 3) * 0.02;
    L.shirt = [0xf3e6ec, 0xe8eef7, 0xf6efe4, 0xdfe9e4][(h >> 4) % 4];
    L.trouser = [0x232b3d, 0x2c3348, 0x3a3b46][(h >> 7) % 3];
    if (role === 'hr'){ L.hairStyle = p.hairStyle || 'scarf'; L.shirt = 0xe9dfe7; L.cardigan = 0x5d5178; }
    else if (role === 'design'){ L.glasses = p.glasses != null ? p.glasses : true; L.cardigan = 0x2f3d52; L.shirt = 0x22262e; L.hairStyle = p.hairStyle || 'long'; }
    else if (role === 'social'){ L.shirt = 0xf0e7ee; L.jacket = 0x8a5f9c; L.skirt = 0x2a2f3d; L.hairStyle = p.hairStyle || 'wavy'; }
    else if (role === 'content'){ L.shirt = 0xe6eef0; L.cardigan = 0x2c6d6d; }
    else if (role === 'sales'){ L.shirt = 0xece3e8; L.jacket = 0x2f4a6b; }
    else if (role === 'video'){ L.shirt = 0xe4e8ef; L.cardigan = 0x8f4a72; }
    else if (role === 'media'){ L.shirt = 0xe8edf5; L.jacket = 0x2c4a72; L.glasses = p.glasses != null ? p.glasses : true; }
    else if (role === 'accounting'){ L.shirt = 0xe9eef4; L.jacket = 0x2b3444; }
    else if (role === 'saleslead'){ L.shirt = 0xf2eae0; L.jacket = 0x9a7430; }
    else if (role === 'manager'){ L.shirt = 0xf6f1ea; L.jacket = 0x1b2f4d; }
  } else {
    L.build = 1.0 + ((h >> 2) % 3) * 0.025;
    L.shirt = [0xe7eef7, 0xf1f4f8, 0xdde7f2, 0xeef0f2][(h >> 4) % 4];
    L.trouser = [0x232d3d, 0x2a3242, 0x1e2733][(h >> 7) % 3];
    if (role === 'manager'){ L.shirt = 0xf7f9fc; L.jacket = 0x1b2f4d; L.tie = 0xe6b64c; L.trouser = 0x1b2f4d; L.hairStyle = p.hairStyle || 'side'; }
    else if (role === 'accounting'){ L.shirt = 0xdfe9f5; L.tie = 0x2f6fb8; L.glasses = p.glasses != null ? p.glasses : true; L.trouser = 0x232c3a; L.beard = (h % 3) === 0; }
    else if (role === 'saleslead'){ L.shirt = 0xf6f8fb; L.jacket = 0x2b3444; L.tie = 0x9a7430; }
    else if (role === 'sales'){ L.shirt = 0xe6eef7; L.tie = (h % 2) ? 0x2f6fb8 : 0; }
    else if (role === 'video'){ L.shirt = 0x2b3140; L.headset = true; L.beard = true; }
    else if (role === 'media'){ L.shirt = 0xe4ecf5; L.glasses = p.glasses != null ? p.glasses : true; }
    else if (role === 'design'){ L.shirt = 0x2f3a4a; L.glasses = true; }
    else if (role === 'content'){ L.shirt = 0xe9eef3; }
  }
  L.tie = L.tie || 0; L.jacket = L.jacket || 0; L.cardigan = L.cardigan || 0; L.skirt = L.skirt || 0;
  L.scale = 0.96 + (h % 6) * 0.012;
  return L;
}
/* ============================================================
   CHARACTERS v2 — merged meshes (4 draws each), a head with form,
   and a real motion system: waypoints, five states, one scheduler.
   workState(id) is the only source for "working". Nothing else.
   ============================================================ */
const CHAR_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 });
/* skin and hair get their own material: lower roughness so light rolls off a face and a hand,
   while cloth keeps the chalky matte it should have */
const SKIN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.0 });
const CHAR_Y = new THREE.Vector3(0, 1, 0);

/* ---- bake a list of {geo,color,matrix} into one geometry with vertex colours ---- */
function bakeParts(parts){
  const pos = [], nor = [], col = [], ranges = [];
  const c = new THREE.Color();
  for (let k = 0; k < parts.length; k++){
    const p = parts[k];
    const geo = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    geo.applyMatrix4(p.m);
    const pa = geo.attributes.position.array;
    const na = geo.attributes.normal ? geo.attributes.normal.array : null;
    const v0 = pos.length / 3;
    c.setHex(p.color);
    for (let i = 0; i < pa.length; i += 3){
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      if (na) nor.push(na[i], na[i + 1], na[i + 2]); else nor.push(0, 1, 0);
      col.push(c.r, c.g, c.b);
    }
    /* a tagged part can be recoloured later without touching the geometry */
    if (p.tag) ranges.push({ tag: p.tag, start: v0, count: pos.length / 3 - v0 });
    geo.dispose(); p.geo.dispose();
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  bg.userData.ranges = ranges;
  bg.computeBoundingSphere();
  return bg;
}

/* ---- wardrobe: repaint the tagged vertices of a baked mesh ---- */
function recolorTag(mesh, tag, hex){
  const g = mesh && mesh.geometry, ranges = g && g.userData.ranges;
  if (!ranges || !ranges.length) return;
  const col = g.attributes.color, c = new THREE.Color(hex);
  let hit = false;
  for (let i = 0; i < ranges.length; i++){
    const r = ranges[i];
    if (r.tag !== tag) continue;
    for (let v = r.start; v < r.start + r.count; v++) col.setXYZ(v, c.r, c.g, c.b);
    hit = true;
  }
  if (hit) col.needsUpdate = true;
}
/* shirts and jackets a person can come in on another day */
const WARDROBE = [
  { shirt: 0xf1f4f8, outer: 0x2b3a52, trouser: 0x232d3d },
  { shirt: 0xdfe7f2, outer: 0x6b4f7a, trouser: 0x2c3348 },
  { shirt: 0xf6efe4, outer: 0x2c6d6d, trouser: 0x1e2733 },
  { shirt: 0xe8eef4, outer: 0x8a5f3c, trouser: 0x2a3242 },
  { shirt: 0xeef2ec, outer: 0x3c4a63, trouser: 0x232b3d },
  { shirt: 0xf2e9ee, outer: 0x7a4a52, trouser: 0x2c3348 }
];
/* which outfit a person wears on a given Cairo day: fixed by the person and the date */
function wardIndexFor(id, key){
  let h = 0; const str = String(id) + '|' + String(key);
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) & 0x7fffffff;
  return h % WARDROBE.length;
}
/* walking: a pace that reads as a person crossing an office, not a jog */
/* how busy the floor is at this hour of the Cairo day: 1 is a normal working hour. It scales
   how often someone gets up, nothing else: the pace of a walk never changes with the hour. */
const RHYTHM = [0.12,0.10,0.10,0.10,0.10,0.12, 0.18,0.35,0.70,1.00,1.00,1.00, 0.55,0.40,0.80,1.00,1.00,0.90, 0.50,0.25,0.18,0.15,0.13,0.12];
function officeRhythm(){
  let h = (typeof window.__forcedHour === 'number') ? window.__forcedHour : cairoNow().hours;
  h = ((h % 24) + 24) % 24;
  const i = Math.floor(h), f = h - i;
  const a = RHYTHM[i], b = RHYTHM[(i + 1) % 24];
  return Math.max(0.08, a + (b - a) * f);      /* eased between hours, no step at the hour line */
}
window.__rhythm = officeRhythm;
/* a person is 1.214 body units to the crown as modelled; K makes one body unit 1450 mm, so the
   reference figure is 1761 mm, which is the head agent's figure and what the furniture is built to */
const CHAR_K = 1.45;
const HEAD_MOUNT = new THREE.Vector3(0, 0.9834, 0.005);
/* ---- the head socket ----
   The head agent's frame, converted: 1 body unit = 1450 mm at the reference height scale, so their
   mounting plane at 1426 mm is y 0.9834 here. Their head + neck is a rigid group that starts at the
   plane and goes up: chin 123 mm above it (+0.0848), crown 335 mm above it (+0.2310), head centre
   +0.1580, face front plane 103 mm forward of the axis (+0.0710). Nothing of theirs hangs below the
   plane, so the collar tops out at or under it and the body's neck stub stays inside theirs.
   The socket is a bare Object3D named headMount at this point, -Z forward, +Y up; a replacement head
   parents to it at local (0,0,0) and may rotate about it freely. The placeholder head below is built
   to their box: 180 wide, 211 tall chin to crown, ~196 deep, rescaled from the older skull. */
const SWING_RATE = 2.30;      /* step cadence matched to the ground speed, so the legs never moonwalk */
/* metres per second along a character's path. This name was USED inside tick() and declared nowhere in
   the file, so the first frame in which a character walked threw a ReferenceError, the frame loop
   stopped, and the office froze with nothing on screen to say why. */
const WALK_SPEED = 0.9;

function pm(x, y, z, sx, sy, sz, rx, ry, rz){
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  return new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), q,
    new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
}
function pmBone(a, b, r1, r2){
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = new THREE.Vector3().subVectors(B, A), len = dir.length();
  const geo = new THREE.CylinderGeometry(r2, r1, len, 10, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(CHAR_Y, dir.normalize());
  const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  return { geo: geo, m: m };
}

function buildCharacter(person, desk){
  const L = deriveLook(person);
  const fem = L.gender === 'f';
  const SKIN = L.skin, HAIR = L.hair, TROUSER = L.trouser, SHOE = L.shoe, SHIRT = L.shirt;
  const OUTER = L.jacket || L.cardigan || 0;
  const SLEEVE = OUTER || SHIRT;
  const S = (r, w, h) => new THREE.SphereGeometry(r, w || 14, h || 10);
  const BX = new THREE.BoxGeometry(1, 1, 1);
  const CY = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 12);
  const push = (list, geo, color, m) => list.push({ geo: geo, color: color, m: m });
  /* skin is baked apart from cloth so the two can carry different materials */
  const splitSkin = (list) => {
    const cloth = [], skin = [];
    for (let i = 0; i < list.length; i++) (list[i].color === SKIN ? skin : cloth).push(list[i]);
    return { cloth: cloth, skin: skin };
  };
  /* tag by exact colour so the wardrobe can repaint a shirt or a jacket later */
  const tagFit = (list) => list.forEach(p => {
    if (p.color === SHIRT) p.tag = 'shirt';
    else if (OUTER && p.color === OUTER) p.tag = 'outer';
    else if (p.color === TROUSER) p.tag = 'trouser';
  });

  /* ---------- torso + head: shared by both poses ---------- */
  const core = [];
  const hipX = fem ? 0.083 : 0.09;
  push(core, CY(fem ? 0.135 : 0.128, fem ? 0.15 : 0.138, 0.16), L.skirt ? L.skirt : TROUSER, pm(0, 0.545, 0.005, 1, 1, 0.8));
  if (L.skirt){
    push(core, CY(0.165, 0.20, 0.38, 16), L.skirt, pm(0, 0.47, -0.12, 1, 1, 0.92, Math.PI / 2 - 0.12));
    push(core, BX, L.skirt, pm(0, 0.50, -0.09, 0.31, 0.15, 0.28));
  }
  const TH = 0.40;
  const bd = L.build;
  /* ---------- torso: a lathed silhouette, not a cylinder ----------
     waist → ribcage → chest → shoulder slope → neck base, then squashed in Z so the
     chest is a section of a body instead of a tube. Radii are body units. */
  const tw = fem ? 0.90 : 1.00;      /* waist */
  const tc = fem ? 0.955 : 1.00;     /* chest */
  const prof = [
    [0.598, 0.096 * tw], [0.634, 0.091 * tw], [0.674, 0.097 * tw], [0.722, 0.104 * tw],
    [0.772, 0.114 * tc], [0.822, 0.122 * tc], [0.868, 0.129 * tc], [0.908, 0.134 * tc],
    [0.940, 0.134 * tc], [0.962, 0.125 * tc], [0.974, 0.106], [0.983, 0.086]
  ].map(q => new THREE.Vector2(q[1] * bd, q[0]));
  push(core, new THREE.LatheGeometry(prof, 22), OUTER || SHIRT, pm(0, 0, 0, 1, 1, 0.66));
  /* clavicle yoke: two low caps carrying the shoulder line out to the arm sockets */
  for (const sgn of [-1, 1]) push(core, S(0.058, 16, 12), SLEEVE, pm(sgn * 0.105 * bd, 0.946, -0.004, 1.10, 0.66, 1.00));
  if (fem) push(core, S(0.062), SHIRT, pm(0, 0.862, -0.042, 1.15, 0.52, 0.55));
  /* belt line where the trousers meet the shirt */
  push(core, CY(0.100 * tw, 0.100 * tw, 0.030, 20), new THREE.Color(TROUSER).multiplyScalar(1.25).getHex(), pm(0, 0.612, 0.004, 1, 1, 0.64));
  /* ---------- shirt / jacket detailing, all sitting just proud of the lathe ---------- */
  if (OUTER){
    /* open jacket: two lapels meeting at the sternum, shirt visible in the gap */
    push(core, BX, SHIRT, pm(0, 0.878, -0.076, 0.046 * bd, 0.235, 0.014));
    for (const sgn of [-1, 1]){
      push(core, BX, OUTER, pm(sgn * 0.046 * bd, 0.895, -0.078, 0.036, 0.270, 0.016, 0, 0, sgn * 0.20));
      /* notch: the collar corner of the lapel */
      push(core, BX, OUTER, pm(sgn * 0.070 * bd, 0.966, -0.068, 0.044, 0.052, 0.014, 0, 0, sgn * 0.55));
    }
    /* jacket front edge, below the lapels */
    for (const sgn of [-1, 1]) push(core, BX, OUTER, pm(sgn * 0.026 * bd, 0.740, -0.074, 0.018, 0.170, 0.014));
  } else {
    /* shirt placket with buttons */
    push(core, BX, SHIRT, pm(0, 0.870, -0.079, 0.016, 0.250, 0.012));
    for (let i = 0; i < 3; i++) push(core, BX, new THREE.Color(SHIRT).multiplyScalar(0.80).getHex(), pm(0, 0.775 + i * 0.070, -0.084, 0.013, 0.011, 0.008));
  }
  /* collar: a band round the back of the neck and two points at the front */
  push(core, new THREE.TorusGeometry(0.070, 0.013, 6, 16, Math.PI * 1.05), SLEEVE, pm(0, 0.972, 0.004, 0.88, 0.88, 0.80, Math.PI / 2, 0, 0.5));
  for (const sgn of [-1, 1]) push(core, BX, SHIRT, pm(sgn * 0.026, 0.958, -0.062, 0.052, 0.036, 0.014, 0, 0, sgn * 0.42));
  if (L.tie){
    push(core, BX, L.tie, pm(0, 0.858, -0.086, 0.034, 0.215, 0.014));
    push(core, BX, L.tie, pm(0, 0.966, -0.082, 0.042, 0.040, 0.018));
  }
  /* fabric creases: shallow wedges at the waist and under the arm, a shade darker */
  const crease = new THREE.Color(SLEEVE).multiplyScalar(0.90).getHex();
  for (const sgn of [-1, 1]){
    push(core, BX, crease, pm(sgn * 0.072 * bd, 0.688, -0.050, 0.044, 0.009, 0.020, 0, 0, sgn * 0.34));
    push(core, BX, crease, pm(sgn * 0.076 * bd, 0.742, -0.040, 0.040, 0.008, 0.020, 0, 0, sgn * -0.26));
    push(core, BX, crease, pm(sgn * 0.058 * bd, 0.905, -0.062, 0.028, 0.055, 0.012, 0, 0, sgn * 0.12));
  }
  /* neck: tapered, sunk into the collar so the head has something to stand on */
  /* neck stub on the body: thin, and it stops at the mounting plane, where the head's own neck takes over */
  push(core, CY(0.030, 0.038, 0.055, 14), SKIN, pm(0, 0.955, 0.005));

  /* ---------- head, built for form: cranium, cheek, jaw, chin ---------- */
  /* 0.6915 with the lift below puts the chin at +0.0848 and the crown at +0.2310 above the socket,
     which is the head agent's 1549 and 1761 mm on a 1426 mm plane */
  const HM = pm(0, HEAD_MOUNT.y + 0.15308, 0.004, 0.6915, 0.6915, 0.6915);
  const head = [];
  const hp = (geo, color, m) => push(head, geo, color, new THREE.Matrix4().multiplyMatrices(HM, m));
  /* neck column from the mounting plane up to the chin: their head carries its own neck, so the
     placeholder must too, or the head floats on nothing when the collar sits low */
  hp(CY(0.048, 0.056, 0.133, 14), SKIN, pm(0, -0.155, 0.004));
  hp(S(0.094, 18, 12), SKIN, pm(0, 0.014, 0.004, 0.98, 1.05, 1.00));            /* cranium */
  hp(S(0.086, 16, 12), SKIN, pm(0, -0.022, -0.028, 0.90, 0.88, 0.82));          /* face mass */
  hp(S(0.068, 14, 10), SKIN, pm(0, -0.062, -0.012, 0.96, 0.60, 0.90));          /* jaw */
  hp(S(0.027, 10, 8), SKIN, pm(0, -0.082, -0.046, 1.15, 0.62, 0.92));           /* chin */
  for (const sgn of [-1, 1]){
    hp(S(0.026, 10, 8), SKIN, pm(sgn * 0.046, -0.024, -0.038, 1.00, 0.68, 0.70)); /* cheekbone */
    hp(S(0.021, 10, 8), SKIN, pm(sgn * 0.091, -0.004, 0.004, 0.55, 1.00, 0.85));  /* ear */
    hp(S(0.019, 10, 8), 0xf7f3ef, pm(sgn * 0.036, 0.006, -0.082, 1, 0.8, 0.5));   /* eye white */
    hp(S(0.0095, 8, 6), 0x2a1c14, pm(sgn * 0.036, 0.006, -0.093, 1, 1, 0.7));     /* pupil */
    hp(BX, HAIR, pm(sgn * 0.036, 0.032, -0.088, 0.040, 0.009, 0.012, 0, 0, sgn * 0.13)); /* brow */
  }
  hp(BX, SKIN, pm(0, -0.014, -0.098, 0.019, 0.036, 0.030));                     /* nose */
  hp(BX, fem ? 0xb2626a : 0x9c5a55, pm(0, -0.052, -0.086, 0.032, 0.008, 0.012)); /* mouth */
  if (L.beard) hp(S(0.082, 14, 10), HAIR, pm(0, -0.062, -0.006, 0.95, 0.50, 0.94));
  if (L.glasses){
    for (const sgn of [-1, 1]){
      const t = new THREE.TorusGeometry(0.031, 0.0048, 6, 14);
      hp(t, 0x2b2f36, pm(sgn * 0.036, 0.006, -0.089));
      hp(BX, 0x2b2f36, pm(sgn * 0.084, 0.008, -0.044, 0.005, 0.005, 0.09));
    }
    hp(BX, 0x2b2f36, pm(0, 0.008, -0.091, 0.02, 0.005, 0.005));
  }
  if (L.headset){
    hp(new THREE.TorusGeometry(0.104, 0.011, 6, 20, Math.PI), 0x22262e, pm(0, 0.006, 0.004, 1, 1, 1, Math.PI / 2, 0, Math.PI));
    for (const sgn of [-1, 1]) hp(S(0.032, 10, 8), 0x22262e, pm(sgn * 0.096, -0.012, 0.008, 0.55, 1, 1));
  }
  /* hair: a cap with a bevel rim and a small overhang, never a ball over the face */
  const st = L.hairStyle;
  const capR = st === 'scarf' ? 0.092 : 0.088;
  const capCol = st === 'scarf' ? [0x8c5f6d, 0x5d6b8a, 0x7a6a52, 0x6d5f7a][hash(person.id) % 4] : HAIR;
  const capY = st === 'fade' ? 0.040 : 0.030;
  hp(new THREE.SphereGeometry(capR, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), capCol,
     pm(0, capY, 0.004, 1.02, 1.00, 1.04));
  /* bevel: a torus sitting on the cap edge so the hairline has thickness */
  hp(new THREE.TorusGeometry(capR * 0.985, 0.0068, 6, 22), capCol,
     pm(0, capY - capR * 0.052, 0.004, 1.02, 1, 1.04, Math.PI / 2));
  /* overhang over the brow */
  hp(BX, capCol, pm(0, capY + 0.020, -0.086, 0.150, 0.024, 0.030, -0.20));
  if (st === 'long' || st === 'wavy'){
    hp(S(0.104, 14, 10), HAIR, pm(0, -0.020, 0.052, 1.00, 1.15, 0.80));
    hp(S(0.104, 14, 10), HAIR, pm(0, -0.140, 0.044, 0.92, 0.95, 0.66));
    for (const sgn of [-1, 1]){
      if (st === 'wavy') hp(S(0.060, 10, 8), HAIR, pm(sgn * 0.082, -0.100, 0.018, 0.85, 1.40, 0.90));
      else { const b = pmBone([sgn * 0.086, -0.020, -0.006], [sgn * 0.090, -0.180, 0.008], 0.036, 0.030); push(head, b.geo, HAIR, new THREE.Matrix4().multiplyMatrices(HM, b.m)); }
    }
  } else if (st === 'bun'){
    hp(S(0.052, 12, 10), HAIR, pm(0, 0.040, 0.100));
    hp(S(0.104, 14, 10), HAIR, pm(0, -0.020, 0.050, 1.00, 1.10, 0.82));
  } else if (st === 'fade'){
    hp(S(0.084, 14, 10), HAIR, pm(0, 0.006, 0.048, 1.00, 0.82, 0.72));
  } else if (st === 'curly'){
    for (let i = 0; i < 7; i++){
      const a = (i / 7) * Math.PI * 2;
      hp(S(0.036, 8, 6), HAIR, pm(Math.cos(a) * 0.064, 0.062 + (i % 2) * 0.016, Math.sin(a) * 0.050 + 0.008, 1, 0.9, 1));
    }
  } else if (st === 'side'){
    hp(S(0.100, 14, 10), HAIR, pm(0, -0.024, 0.048, 1.00, 1.00, 0.80));
    hp(BX, HAIR, pm(0.086, 0.014, -0.012, 0.020, 0.058, 0.048));
  } else if (st === 'scarf'){
    hp(CY(0.10, 0.175, 0.24, 14), capCol, pm(0, -0.145, 0.030, 1, 1, 0.82));
    hp(S(0.085, 14, 10), capCol, pm(0, -0.200, 0.045, 1.5, 0.5, 0.75));
  }

  /* ---------- legs: two poses ---------- */
  const legsSit = [], legsStand = [];
  for (const sgn of [-1, 1]){
    const a = pmBone([sgn * hipX, 0.545, 0.02], [sgn * (hipX + 0.014), 0.545, -0.33], 0.086, 0.070);
    push(legsSit, a.geo, TROUSER, a.m);
    push(legsSit, S(0.070, 10, 8), TROUSER, pm(sgn * (hipX + 0.014), 0.545, -0.33));
    const b = pmBone([sgn * (hipX + 0.014), 0.545, -0.33], [sgn * (hipX + 0.008), 0.10, -0.41], 0.064, 0.050);
    push(legsSit, b.geo, TROUSER, b.m);
    push(legsSit, S(0.060, 10, 8), SHOE, pm(sgn * (hipX + 0.008), 0.070, -0.46, 0.9, 0.72, 1.6));

    const c = pmBone([sgn * hipX, 0.545, 0.005], [sgn * (hipX + 0.004), 0.300, -0.010], 0.084, 0.066);
    push(legsStand, c.geo, TROUSER, c.m);
    push(legsStand, S(0.066, 10, 8), TROUSER, pm(sgn * (hipX + 0.004), 0.300, -0.010));
    const d = pmBone([sgn * (hipX + 0.004), 0.300, -0.010], [sgn * (hipX + 0.002), 0.075, -0.020], 0.062, 0.048);
    push(legsStand, d.geo, TROUSER, d.m);
    push(legsStand, S(0.058, 10, 8), SHOE, pm(sgn * (hipX + 0.002), 0.052, -0.055, 0.9, 0.70, 1.65));
  }

  /* ---------- two contact poses for the walk: legs apart, opposite sides ---------- */
  function contactLegs(front){   /* front = -1 : left leg forward */
    const list = [];
    for (const sgn of [-1, 1]){
      const fwd = (sgn === front);
      const hip = [sgn * hipX, 0.545, 0.005];
      const knee = fwd ? [sgn * hipX, 0.300, -0.165] : [sgn * hipX, 0.310, 0.140];
      const ankle = fwd ? [sgn * hipX, 0.075, -0.105] : [sgn * hipX, 0.090, 0.255];
      const a = pmBone(hip, knee, 0.084, 0.066);
      push(list, a.geo, TROUSER, a.m);
      push(list, S(0.066, 10, 8), TROUSER, pm(knee[0], knee[1], knee[2]));
      const b = pmBone(knee, ankle, 0.062, 0.048);
      push(list, b.geo, TROUSER, b.m);
      push(list, S(0.058, 10, 8), SHOE, pm(ankle[0], ankle[1] - 0.020, ankle[2] - 0.045, 0.9, 0.70, 1.65));
    }
    tagFit(list);
    return bakeParts(list);
  }
  const walkA = contactLegs(-1), walkB = contactLegs(1);

  /* ---------- arms: sleeve and skin baked apart, hung on a pivot at the shoulder ---------- */
  const sw = (fem ? 0.145 : 0.169) * bd;
  const shY = 0.968;
  const armSides = [];
  for (const sgn of [-1, 1]){
    const px = sgn * (sw - 0.016), py = shY - 0.008, pz = -0.004;
    const parts = [];
    const ap = (geo, color, m) => push(parts, geo, color, new THREE.Matrix4().multiplyMatrices(pm(-px, -py, -pz), m));
    /* deltoid: a cap that tapers into the upper arm instead of a ball on a stick */
    ap(S(0.048 * bd, 16, 12), SLEEVE, pm(px - sgn * 0.004, py + 0.001, pz, 1.02, 0.94, 1.00));
    const up = pmBone([sgn * (sw - 0.020), shY - 0.022, -0.008], [sgn * (sw + 0.004), 0.782, -0.183], 0.045 * bd, 0.033);
    ap(up.geo, SLEEVE, up.m);
    /* elbow: an ellipsoid joint with a crease across the inside, so the arm bends rather than kinks */
    const ex = sgn * (sw + 0.004), ey = 0.780, ez = -0.185;
    ap(S(0.037, 14, 10), SLEEVE, pm(ex, ey, ez, 1.00, 0.92, 1.06));
    const crease2 = new THREE.Color(SLEEVE).multiplyScalar(0.86).getHex();
    const eb = pmBone([ex - sgn * 0.002, ey + 0.010, ez - 0.004], [ex - sgn * 0.004, ey - 0.006, ez - 0.016], 0.030, 0.030);
    ap(eb.geo, crease2, eb.m);
    const rolled = (L.role === 'content' || L.role === 'video');
    const foreCol = rolled ? SKIN : SLEEVE;
    const fo = pmBone([sgn * (sw + 0.008), 0.780, -0.190], [sgn * (sw - 0.030), 0.774, -0.470], 0.035, 0.024);
    ap(fo.geo, foreCol, fo.m);
    /* sleeve hem: a band where the sleeve ends, at the elbow if it is rolled up */
    if (rolled){
      const hem = pmBone([sgn * (sw + 0.006), 0.796, -0.198], [sgn * (sw + 0.006), 0.774, -0.214], 0.044, 0.041);
      ap(hem.geo, SLEEVE, hem.m);
    } else {
      const hem = pmBone([sgn * (sw - 0.026), 0.775, -0.440], [sgn * (sw - 0.028), 0.775, -0.458], 0.031, 0.030);
      ap(hem.geo, crease2, hem.m);
    }
    /* hand: wrist, palm, knuckles, four curled fingers and a thumb */
    const hx = sgn * (sw - 0.038), hy = 0.772, hz = -0.505;
    ap(S(0.025, 10, 8), SKIN, pm(sgn * (sw - 0.030), 0.774, -0.474, 1.00, 0.90, 1.00));
    ap(BX, SKIN, pm(hx, hy, hz, 0.056, 0.030, 0.082));
    ap(S(0.029, 12, 8), SKIN, pm(hx, hy - 0.001, hz - 0.044, 1.02, 0.74, 0.80));
    for (let i = 0; i < 4; i++){
      const fx = hx + (i - 1.5) * 0.0148;
      const len = [0.028, 0.033, 0.031, 0.026][i];
      const f = pmBone([fx, hy - 0.004, hz - 0.058], [fx + sgn * 0.002, hy - 0.014, hz - 0.058 - len], 0.0082, 0.0070);
      ap(f.geo, SKIN, f.m);
      ap(S(0.0085, 8, 6), SKIN, pm(fx + sgn * 0.002, hy - 0.014, hz - 0.058 - len));
    }
    const th = pmBone([hx - sgn * 0.026, hy + 0.003, hz - 0.002], [hx - sgn * 0.042, hy - 0.008, hz - 0.030], 0.011, 0.0085);
    ap(th.geo, SKIN, th.m);
    ap(S(0.0095, 8, 6), SKIN, pm(hx - sgn * 0.042, hy - 0.008, hz - 0.030));
    tagFit(parts);
    armSides.push({ list: parts, x: px, y: py, z: pz });
  }
  /* the two arm groups, each a sleeve mesh plus a skin mesh, pivot at the shoulder */
  const armGeos = [];
  for (let i = 0; i < armSides.length; i++){
    const side = armSides[i], grp = new THREE.Group();
    const sp = splitSkin(side.list);
    grp.add(new THREE.Mesh(bakeParts(sp.cloth), CHAR_MAT));
    if (sp.skin.length) grp.add(new THREE.Mesh(bakeParts(sp.skin), SKIN_MAT));
    grp.position.set(side.x, side.y, side.z);
    grp.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
    armGeos.push(grp);
  }


  const g = new THREE.Group();
  g.scale.setScalar(L.scale * CHAR_K);
  tagFit(core); tagFit(head); tagFit(legsSit); tagFit(legsStand);
  const coreSplit = splitSkin(core);
  const coreMesh = new THREE.Mesh(bakeParts(coreSplit.cloth), CHAR_MAT);
  const coreSkinMesh = coreSplit.skin.length ? new THREE.Mesh(bakeParts(coreSplit.skin), SKIN_MAT) : null;
  /* ---- the head is its own mesh on a socket, so a modelled head drops in without touching the body ----
     HEAD_MOUNT is the socket: origin at the base of the skull where it meets the neck, +Y up the spine,
     -Z forward the way the body faces. A replacement head is built in these units, its origin on that
     same point, and its feet-in-the-socket geometry is whatever sits below y=0 (the neck stub is on the
     body, not on the head). */
  const headGeo = bakeParts(head);
  headGeo.translate(-HEAD_MOUNT.x, -HEAD_MOUNT.y, -HEAD_MOUNT.z);
  const headMesh = new THREE.Mesh(headGeo, SKIN_MAT);
  const headMount = new THREE.Object3D();
  headMount.name = 'headMount';
  headMount.position.copy(HEAD_MOUNT);
  g.add(headMount);
  headMesh.position.set(0, 0, 0);      /* the socket already sits at HEAD_MOUNT: the head's origin is 0 */
  headMount.add(headMesh);
  const sitMesh = new THREE.Mesh(bakeParts(legsSit), CHAR_MAT);
  const standMesh = new THREE.Mesh(bakeParts(legsStand), CHAR_MAT);
  standMesh.visible = false;
  const armL = armGeos[0];
  const armR = armGeos[1];

  const walkMeshA = new THREE.Mesh(walkA, CHAR_MAT), walkMeshB = new THREE.Mesh(walkB, CHAR_MAT);
  walkMeshA.visible = false; walkMeshB.visible = false;
  const bodyMeshes = [coreMesh, sitMesh, standMesh, walkMeshA, walkMeshB, armL, armR];
  if (coreSkinMesh) bodyMeshes.push(coreSkinMesh);
  bodyMeshes.forEach(m => { m.castShadow = false; m.receiveShadow = false; g.add(m); });

  const lb = makeLabel(person.name, (roleOf(person).short || ''));
  /* THE TAG CLEARS THE HEAD, SEATED OR STANDING. 1.45 m is the top of a SEATED head, which is why it
     read correctly on the sixteen and buried the two counter people in their own hair: measured on
     نورهان, the tag sat at world y 1.392 with her head bone at 1.369, two centimetres apart. A person
     on their feet needs it above a standing crown, so a station gets 1.85 m. */
  const tagY = (desk && desk.station) ? 1.85 : 1.45;
  const label = lb.main; label.position.set(0, tagY / CHAR_K, 0); label.scale.multiplyScalar(0.86 / CHAR_K); g.add(label);
  const label2 = lb.name; label2.position.set(0, tagY / CHAR_K, 0); label2.scale.multiplyScalar(0.86 / CHAR_K); label2.visible = false; g.add(label2);

  /* world seat transform, computed from the desk, not inherited from it. A counter has no chair to
     sit behind, so the person stands on the station point itself. */
  const seat = desk.station
    ? new THREE.Vector3(desk.x, 0, desk.z)
    : new THREE.Vector3(0, 0, 0.72).applyAxisAngle(CHAR_Y, desk.rot).add(new THREE.Vector3(desk.x, 0, desk.z));
  g.position.copy(seat); g.rotation.y = desk.rot;
  g.userData.personId = person.id;
  g.traverse(o => { if (o.isMesh) o.userData.personId = person.id; });
  scene.add(g);

  charObjects[person.id] = {
    group: g, core: coreMesh, sit: sitMesh, stand: standMesh, walkA: walkMeshA, walkB: walkMeshB,
    armL: armL, armR: armR, headMount: headMount, baseYaw: desk.rot,
    label: label, label2: label2, ring: deskObjects[desk.id].ring, deskId: desk.id,
    phase: Math.random() * 6.28, state: 'desk', path: null, pi: 0, t: 0,
    working: false, heading: desk.rot, swing: 0, timer: 0, partner: null,
    wardT: 45 + Math.random() * 120, wardI: 0
  };
  return g;
}

/* ============================================================
   NAV — waypoint graph built from DESKS and the room doors.
   Nodes are joined by straight edges that never cross a divider,
   a room wall or a desk, so nothing walks through the furniture.
   ============================================================ */
const NAV = (function(){
  const nodes = [], edges = [], deskNode = {};
  const refs = { water: null, meeting: null, manager: null, hr: null, spine: null };
  const DIVX = [-2.325, 2.325];
  function add(x, z){ nodes.push(new THREE.Vector3(x, 0, z)); return nodes.length - 1; }
  function link(a, b){ if (a == null || b == null || a === b) return; edges.push([a, b]); }
  function ok(x, z){
    /* reject a node that sits inside a desk footprint */
    for (let i = 0; i < DESKS.length; i++){
      const d = DESKS[i];
      if (Math.abs(x - d.x) < 0.80 && Math.abs(z - d.z) < 0.42) return false;
    }
    return true;
  }
  function build(){
    nodes.length = 0; edges.length = 0;
    /* corridor spine down the walkway, between the two desk rows */
    const spine = [];
    for (let x = -4.0; x <= 4.01; x += 1.0) spine.push(add(x, 0));
    for (let i = 0; i < spine.length - 1; i++) link(spine[i], spine[i + 1]);
    const near = (x) => spine.reduce((best, id, i) => Math.abs(nodes[id].x - x) < Math.abs(nodes[spine[best]].x - x) ? i : best, 0);
    /* one approach node behind each chair, joined to the spine */
    DESKS.forEach(d => {
      const back = new THREE.Vector3(0, 0, 1.42).applyAxisAngle(CHAR_Y, d.rot).add(new THREE.Vector3(d.x, 0, d.z));
      let nb = null;
      if (ok(back.x, back.z)) nb = add(back.x, back.z);
      if (nb == null){
        const alt = new THREE.Vector3(0, 0, 1.15).applyAxisAngle(CHAR_Y, d.rot).add(new THREE.Vector3(d.x, 0, d.z));
        nb = add(alt.x, alt.z);
      }
      const seat = new THREE.Vector3(0, 0, 0.72).applyAxisAngle(CHAR_Y, d.rot).add(new THREE.Vector3(d.x, 0, d.z));
      const ns = add(seat.x, seat.z);
      link(nb, ns);
      link(nb, spine[near(back.x)]);
      deskNode[d.id] = { back: nb, seat: ns };
    });
    /* water station in the back corridor */
    const w = add(-1.30, -5.30);
    const wj = add(-0.60, -2.90);
    link(w, wj); link(wj, spine[near(-0.60)]);
    refs.water = w;
    /* research corner: the north edge of the open floor, between the two plants */
    const rs = add(0, 1.72);
    link(rs, spine[near(0)]);
    refs.research = rs;
    /* meeting room: round the back of the block and in through the west door */
    const m1 = add(4.25, -2.30), m2 = add(4.30, -3.60), m3 = add(4.30, -6.30),
          m4 = add(5.30, -6.35), m5 = add(6.30, -5.60), m6 = add(6.70, -4.10);
    link(spine[near(4.25)], m1); link(m1, m2); link(m2, m3); link(m3, m4); link(m4, m5); link(m5, m6);
    refs.meeting = m6;
    /* manager office: through the accounting room and the door at x -9.0..-7.9 */
    const g1 = add(-5.20, 0.60), g2 = add(-7.30, -1.30), g3 = add(-8.45, -2.20),
          g4 = add(-8.45, -3.10), g5 = add(-7.60, -4.30);
    link(spine[near(-4.0)], g1); link(g1, g2); link(g2, g3); link(g3, g4); link(g4, g5);
    refs.manager = g5;
    /* hr office: door at x -9.0..-7.9 on z 2.6 */
    const h1 = add(-6.20, 1.30), h2 = add(-8.45, 2.20), h3 = add(-8.45, 3.10), h4 = add(-7.20, 4.10);
    link(spine[near(-4.0)], h1); link(h1, h2); link(h2, h3); link(h3, h4);
    refs.hr = h4;
    /* garage: out through the delivery-room door, north past its counter, in under the
       shutter, then the lane between the bench and the car to a bay beside each vehicle */
    const k1 = add(4.15, -0.90), k2 = add(4.95, -0.90), k3 = add(5.90, 1.15),
          k4 = add(5.90, 2.95), k5 = add(6.50, 3.60), k6 = add(6.60, 4.60), k7 = add(6.45, 5.80);
    link(spine[near(3.85)], k1); link(k1, k2); link(k2, k3); link(k3, k4);
    link(k4, k5); link(k5, k6); link(k6, k7);
    refs.garage = [];
    (typeof GARAGE !== 'undefined' ? GARAGE.bays : []).forEach(b => {
      const id = add(b.bay.x, b.bay.z);
      link(k6, id); link(k7, id);
      refs.garage.push(id);
    });
    refs.spine = spine;
  }
  function path(a, b){
    if (a == null || b == null) return null;
    if (a === b) return [nodes[a].clone()];
    const prev = new Array(nodes.length).fill(-1), seen = new Array(nodes.length).fill(false);
    const q = [a]; seen[a] = true;
    while (q.length){
      const cur = q.shift();
      if (cur === b) break;
      for (let i = 0; i < edges.length; i++){
        const e = edges[i];
        let nxt = -1;
        if (e[0] === cur) nxt = e[1]; else if (e[1] === cur) nxt = e[0];
        if (nxt >= 0 && !seen[nxt]){ seen[nxt] = true; prev[nxt] = cur; q.push(nxt); }
      }
    }
    if (!seen[b]) return null;
    const out = []; let c = b;
    while (c !== -1){ out.unshift(nodes[c].clone()); c = prev[c]; }
    return out;
  }
  return { build: build, path: path, node: i => nodes[i], deskNode: () => deskNode,
    get water(){ return refs.water; }, get meeting(){ return refs.meeting; },
    get manager(){ return refs.manager; }, get hr(){ return refs.hr; },
    get garage(){ return refs.garage || []; },
    get research(){ return refs.research; } };
})();

/* debug hooks for the test harness */
setTimeout(function(){ window.__nav = NAV; window.__motion = MOTION; window.__garage = GARAGE;
  window.__chars = charObjects; window.__clock = function(){ return cairoNow(); };
  window.__navAudit = function(){
    const out = [];
    DESKS.forEach(d => {
      let best = 1e9, bi = -1;
      for (let i = 0; i < 400; i++){
        let n = null;
        try { n = NAV.node(i); } catch (e) { n = null; }
        if (!n) break;
        const dist = Math.hypot(n.x - d.x, n.z - d.z);
        if (dist < best){ best = dist; bi = i; }
      }
      out.push({ desk: d.id, x: d.x, z: d.z, nearest: +best.toFixed(3), node: bi });
    });
    return out;
  };
  window.__seatTest = function(dept, role, taken){ return pickSeatFor({ _dept: dept, role: role || 'design', id: 'test' }, taken || {}); };
  window.__wardrobe = function(){ return { day: WARD_DATE_KEY, idx: Object.keys(charObjects).map(k => charObjects[k].wardI) }; };
}, 0);

/* ============================================================
   MOTION — five states, one scheduler, at most three movers.
   working comes from workState(id) and from nothing else.
   ============================================================ */
/* one instanced contact shadow for every character: 1 draw call for the whole floor */
const CH_SHADOW = (function(){
  const geo = new THREE.PlaneGeometry(0.86, 0.86);
  const mesh = new THREE.InstancedMesh(geo, AO_MAT, 28);
  mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const one = new THREE.Vector3(1, 1, 1);
  return { update(pts){
    let i = 0;
    for (let k = 0; k < pts.length && i < 28; k++){
      mtx.compose(new THREE.Vector3(pts[k].x, 0.007, pts[k].z), q, one);
      mesh.setMatrixAt(i++, mtx);
    }
    mesh.count = i; mesh.instanceMatrix.needsUpdate = true;
  } };
})();

const MOTION = {
  movers: 0,
  away: 0,
  next: 3.0,
  seats: {},
  deskOf(id){ const d = this.seats[id]; return d; },
  init(){
    NAV.build();
    const dn = NAV.deskNode();
    Object.keys(charObjects).forEach(id => {
      const c = charObjects[id];
      const d = DESKS.find(x => x.id === c.deskId);
      if (d) this.seats[id] = d;
      c.node = dn[c.deskId] ? dn[c.deskId].seat : null;
      c.backNode = dn[c.deskId] ? dn[c.deskId].back : null;
      c.seatNode = c.node;
      c.veh = -1;
      c.state = c.station ? 'station' : 'desk';   /* the two counter staff stay at their counters */
    });
  },
  /* pose helpers */
  sitDown(c){
    c.stand.visible = false; c.sit.visible = true;
    const d = this.seats[Object.keys(charObjects).find(k => charObjects[k] === c)];
    const seat = new THREE.Vector3(0, 0, 0.72).applyAxisAngle(CHAR_Y, c.deskRot != null ? c.deskRot : 0);
    c.state = 'desk';
  },
  goTo(c, node, onArrive){
    const from = c.node;
    const p = NAV.path(from, node);
    if (!p || p.length < 2) return false;
    c.path = p; c.pi = 1; c.onArrive = onArrive || null; c.destNode = node;
    c.state = 'walk';
    c.sit.visible = false; c.stand.visible = false;
    this.movers++;
    return true;
  },
  tick(dt, now){
    const ids = Object.keys(charObjects);
    /* --- vehicles: a bay drives out or back on its own, the rider goes with it --- */
    if (typeof GARAGE !== 'undefined'){
      for (let i = 0; i < GARAGE.bays.length; i++){
        const b = GARAGE.bays[i];
        if (!b.dir) continue;
        const tz = b.dir > 0 ? b.out.z : b.home.z;
        const dz = tz - b.grp.position.z;
        const step = 2.3 * dt;
        if (Math.abs(dz) <= step){ b.grp.position.z = tz; b.dir = 0; }
        else b.grp.position.z += (dz > 0 ? step : -step);
      }
    }
    /* --- per character --- */
    for (let i = 0; i < ids.length; i++){
      const c = charObjects[ids[i]];
      const ws = (window.__app && typeof window.__app.workState === 'function') ? window.__app.workState(ids[i]) : null;
      const working = !!(ws && ws.working);
      if (working !== c.working){
        c.working = working;
        if (working){
          /* takes a task: drop any errand at once and come back to the desk */
          if (c.veh >= 0 && c.state !== 'away'){
            GARAGE.bays[c.veh].rider = null; c.veh = -1;
            if (c.path){ c.path = null; this.movers = Math.max(0, this.movers - 1); }
            c.state = 'stand'; c.timer = 0;
            c.walkA.visible = false; c.walkB.visible = false;
          }
          if (c.state !== 'desk' && c.state !== 'walk' && c.state !== 'board' && c.state !== 'away' && c.state !== 'station' && !c.path) this.goTo(c, c.backNode, 'desk');
        }
      }
      /* --- wardrobe: one outfit per Cairo day ---
         The outfit is picked from the person's id and the date, so the same person wears the same
         clothes on every reload and every device, and the whole office changes at Cairo midnight. */
      c.rest = Math.max(0, (c.rest || 0) - dt);
      if (c.wardKey !== WARD_DATE_KEY){
        c.wardKey = WARD_DATE_KEY;
        c.wardI = wardIndexFor(ids[i], WARD_DATE_KEY);
        const w = WARDROBE[c.wardI];
        recolorTag(c.core, 'shirt', w.shirt);
        recolorTag(c.core, 'outer', w.outer);
        recolorTag(c.core, 'trouser', w.trouser);
        recolorTag(c.sit, 'trouser', w.trouser);
        recolorTag(c.stand, 'trouser', w.trouser);
        recolorTag(c.walkA, 'trouser', w.trouser);
        recolorTag(c.walkB, 'trouser', w.trouser);
        [c.armL, c.armR].forEach(a => a.children.forEach(m => { recolorTag(m, 'outer', w.outer); recolorTag(m, 'shirt', w.shirt); }));
      }
      if (c.state === 'walk' && c.path){
        const target = c.path[c.pi];
        const dx = target.x - c.group.position.x, dz = target.z - c.group.position.z;
        const dist = Math.hypot(dx, dz);
        const speed = WALK_SPEED * dt;
        if (dist <= speed){
          c.group.position.x = target.x; c.group.position.z = target.z;
          c.pi++;
          if (c.pi >= c.path.length){
            c.path = null; this.movers = Math.max(0, this.movers - 1);
            if (c.destNode != null) c.node = c.destNode;
            c.state = c.onArrive || 'stand';
            c.walkA.visible = false; c.walkB.visible = false;
            if (c.state === 'desk'){
              const d = this.seats[ids[i]];
              const seat = new THREE.Vector3(0, 0, 0.72).applyAxisAngle(CHAR_Y, d.rot).add(new THREE.Vector3(d.x, 0, d.z));
              c.group.position.copy(seat); c.group.rotation.y = d.rot; c.heading = d.rot;
              c.stand.visible = false; c.sit.visible = true;
            }
          }
        } else {
          c.group.position.x += dx / dist * speed;
          c.group.position.z += dz / dist * speed;
          c.heading = Math.atan2(-dx, -dz);   /* the model faces -z, so face the way we are going */
        }
        c.swing += dt * SWING_RATE;
      }
      /* --- errand: board, drive out, and come back when the task or the clock says so --- */
      if (c.veh >= 0 && (c.state === 'board' || c.state === 'away')){
        const b = GARAGE.bays[c.veh];
        const homeNow = !b.dir && Math.abs(b.grp.position.z - b.home.z) < 0.06;
        if (c.state === 'board'){
          c.timer -= dt;
          if (c.timer <= 0){
            if (homeNow){
              c.group.visible = false; c.state = 'away';
              b.dir = 1; this.away++;
              c.timer = 18 + Math.random() * 26;
            } else if (!b.dir){
              b.rider = null; c.veh = -1; this.goTo(c, c.backNode, 'desk');
            }
          }
        } else {
          if (c.working) c.timer = 0;
          if (c.timer <= 0){
            if (homeNow){
              c.group.visible = true;
              c.group.position.set(b.bay.x, 0, b.bay.z);
              c.heading = -Math.PI / 2; c.group.rotation.y = -Math.PI / 2;
              b.rider = null; c.veh = -1;
              this.away = Math.max(0, this.away - 1);
              this.goTo(c, c.backNode, 'desk');
            } else if (!b.dir){
              b.dir = -1;
            }
          }
        }
      }
      /* pose */
      const g2 = c.group;
      if (c.state === 'walk'){
        g2.rotation.y += ((c.heading - g2.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 8);
        g2.rotation.x += (-0.085 - g2.rotation.x) * Math.min(1, dt * 5);   /* a walk leans into the step */
        const s2 = Math.sin(c.swing);
        const left = s2 > 0;                       /* left leg forward on the first half of the step */
        c.walkA.visible = left; c.walkB.visible = !left;
        c.sit.visible = false; c.stand.visible = false;
        g2.position.y = 0.004 + Math.abs(Math.cos(c.swing)) * 0.018;   /* rise and fall through the step */
        /* the arms swing with the stride, opposite to the legs, and further than a shuffle */
        /* a continuous swing rather than a snap between two angles at every step */
        c.armL.rotation.x = -1.02 - s2 * 0.42;
        c.armR.rotation.x = -1.02 + s2 * 0.42;
      } else if (c.state === 'desk'){
        g2.rotation.x += (0 - g2.rotation.x) * Math.min(1, dt * 6);
        g2.position.y = 0.545 * (1 - g2.scale.y);
        c.sit.visible = true; c.stand.visible = false; c.walkA.visible = false; c.walkB.visible = false;
        const typing = c.working ? (0.10 + Math.sin(now * 0.011 + c.phase) * 0.10) : 0;
        c.armL.rotation.x = -0.02 + typing;
        c.armR.rotation.x = -0.02 - typing;
        /* turn in the chair towards whoever came over to talk, and back again */
        const seat = this.seats[ids[i]];
        let want = seat ? seat.rot : g2.rotation.y;
        if (c.turnTo && charObjects[c.turnTo]){
          const o = charObjects[c.turnTo].group.position;
          const a = Math.atan2(g2.position.x - o.x, g2.position.z - o.z);
          const d = ((a - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          want += Math.max(-0.85, Math.min(0.85, d));
        }
        g2.rotation.y += ((((want - g2.rotation.y) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 4);
      } else {
        g2.rotation.x += (0 - g2.rotation.x) * Math.min(1, dt * 6);
        g2.position.y = 0;
        c.sit.visible = false; c.stand.visible = true; c.walkA.visible = false; c.walkB.visible = false;
        c.armL.rotation.x = -0.95 + Math.sin(now * 0.0016 + c.phase) * 0.03;
        c.armR.rotation.x = -0.95 - Math.sin(now * 0.0016 + c.phase) * 0.03;
        if (c.state === 'study'){
          /* reading: hands up in front, a slow turn of the page every few seconds */
          const read = Math.sin(now * 0.0013 + c.phase);
          c.armL.rotation.x = -0.62 + read * 0.06;
          c.armR.rotation.x = -0.62 - read * 0.06;
          if (NAV.research != null){
            const rn = NAV.node(NAV.research);
            const a = Math.atan2(g2.position.x - rn.x, g2.position.z - (rn.z + 1.1));
            g2.rotation.y += ((((a - g2.rotation.y) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 4);
          }
        }
        /* a conversation: both of them face each other, no two people staring at a wall */
        if (c.state === 'talk' && c.partner && charObjects[c.partner]){
          const o = charObjects[c.partner].group.position;
          const a = Math.atan2(g2.position.x - o.x, g2.position.z - o.z);
          g2.rotation.y += ((((a - g2.rotation.y) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5);
        }
      }
      /* a station: standing at the counter, one hand working and one resting, never arms overhead */
      if (c.state === 'station'){
        const s3 = Math.sin(now * 0.0017 + c.phase);
        c.armL.rotation.x = -0.34 + s3 * 0.05;
        c.armR.rotation.x = -0.16 - s3 * 0.04;
        g2.rotation.x = 0;
      }
    }
    /* --- a selected character turns to face the camera ---
       The heads come from a frontal photo, so the neck does not yaw at all: the head agent measured a
       pale line at the far temple by 10 degrees. The whole turn is the body and the chair, which is
       also the view worth judging. Past 120 degrees the camera is behind them and they do not turn.
       Everyone who is not selected keeps their own yaw. */
    faceCamT -= dt;
    if (faceCamT <= 0){
      faceCamT = 0.35;
      /* zoomed in on someone without tapping them: the nearest body at the middle of the screen turns */
      if (!selectedId && camState.radius < 9 && canvas && camera){
        const rr = canvas.getBoundingClientRect();
        ndc.x = 0; ndc.y = 0;
        ray.setFromCamera(ndc, camera);
        const tg = [];
        Object.keys(charObjects).forEach(k => charObjects[k].group.traverse(o => { if (o.isMesh && o.visible) tg.push(o); }));
        const hh = ray.intersectObjects(tg, false);
        faceCamId = (hh.length && hh[0].object.userData.personId) ? hh[0].object.userData.personId : null;
      } else if (camState.radius > 10.5){
        faceCamId = selectedId || null;
      }
    }
    if (faceCamId){
      const fc = charObjects[faceCamId];
      if (fc && fc.group.visible && fc.headMount){
        const gp = fc.group.position;
        const want = Math.atan2(-(camera.position.x - gp.x), -(camera.position.z - gp.z));
        const base = fc.baseYaw != null ? fc.baseYaw : fc.group.rotation.y;
        const d = (((want - base + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const bodyWant = base + clamp(d, -2.09, 2.09);   /* 120 degrees at the chair and the shoulders */
        const headWant = 0;                              /* the neck never yaws; the head sits square */
        const k = Math.min(1, dt * 7);
        fc.group.rotation.y += ((((bodyWant - fc.group.rotation.y) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;
        fc.headMount.rotation.y += (headWant - fc.headMount.rotation.y) * k;
      }
    }
    /* --- scheduler: at most three movers, one event every 4-9 s --- */
    this.next -= dt;
    if (this.next <= 0){
      this.next = (60 + Math.random() * 90) / officeRhythm();   /* one errand every one to two and a half minutes, not every few seconds */
      if (this.movers < 2){
        const idle = ids.filter(id => {
          const c = charObjects[id];
          return c.state === 'desk' && !c.working && !c.path && (c.rest || 0) <= 0 && id !== this.lastMover;
        });
        const studying = ids.filter(id => charObjects[id].state === 'study').length;
        /* if everyone has a live task the office goes silent, which reads as dead rather than busy:
           one of them now and then steps away for water or a look at the research corner, briefly */
        let pool = idle;
        if (!pool.length && Math.random() < 0.55){
          const working = ids.filter(id => { const c = charObjects[id];
            return c.state === 'desk' && c.working && !c.path && (c.rest || 0) <= 0 && id !== this.lastMover; });
          if (working.length) pool = [working[Math.floor(Math.random() * working.length)]];
        }
        if (pool.length){
          const id = pool[Math.floor(Math.random() * pool.length)];
          const c = charObjects[id];
          const onBreak = !idle.length;
          this.lastMover = id;                       /* never the same person twice running */
          c.rest = 6 + Math.random() * 8;            /* and a pause before their next errand */
          const roll = Math.random();
          const bay = (typeof GARAGE !== 'undefined')
            ? GARAGE.bays.map((b, i) => i).filter(i => !GARAGE.bays[i].rider && !GARAGE.bays[i].dir && NAV.garage[i] != null)
            : [];
          if (roll < 0.28 && this.away < 2 && bay.length){
            /* an errand: two out at most, and only for someone with no task */
            const vi = bay[0];
            if (this.goTo(c, NAV.garage[vi], 'board')){
              GARAGE.bays[vi].rider = id; c.veh = vi; c.timer = 0.7;
            }
          } else if (roll < 0.46 && idle.length > 1){
            /* go and talk to someone: a random partner, so it is never the same pair */
            const cands = idle.filter(o => {
              if (o === id) return false;
              const d = this.seats[o];
              return d && d.room === 'open';
            });
            const other = cands.length ? cands[Math.floor(Math.random() * cands.length)] : null;
            const oc = charObjects[other];
            if (other && this.goTo(c, oc.backNode, 'talk')){
              c.partner = other; c.timer = 5 + Math.random() * 5;
              charObjects[other].turnTo = id;
            }
          } else if (roll < 0.76 && studying < 2 && NAV.research != null){
            /* the research corner: reading up on our own work and on the clients we run */
            if (this.goTo(c, NAV.research, 'study')) c.timer = 9 + Math.random() * 8;
          } else if (roll < 0.89){
            if (this.goTo(c, NAV.water, 'stand')) c.timer = (onBreak ? 2.5 : 4) + Math.random() * 3;
          } else {
            if (this.goTo(c, NAV.meeting, 'stand')) c.timer = 5 + Math.random() * 5;
          }
        }
      }
    }
    CH_SHADOW.update(ids.filter(id => charObjects[id].group.visible).map(id => charObjects[id].group.position));
    /* send standers home */
    for (let i = 0; i < ids.length; i++){
      const c = charObjects[ids[i]];
      if ((c.state === 'stand' || c.state === 'talk' || c.state === 'study') && !c.path){
        c.timer -= dt;
        if (c.timer <= 0 && this.movers < 3){
          const back = this.goTo(c, c.backNode, 'desk');
          if (back){
            c.timer = 0;
            c.rest = 8 + Math.random() * 10;
            if (c.partner && charObjects[c.partner]) charObjects[c.partner].turnTo = null;
            c.partner = null;
          }
        }
      }
    }
  }
};

/* ============================================================
   CAMERA + POINTER
   ============================================================ */
/* Reading CURRENT must never throw. It is declared with let far below this point, so any timer that runs
   before that declaration is evaluated hits the temporal dead zone and throws
   «Cannot access 'CURRENT' before initialization». A try/catch is the only form that survives it:
   even typeof throws on a let in its dead zone. */
function mjCurrent(){ try { return CURRENT; } catch(e){ return null; } }
const camState = { target: new THREE.Vector3(0, 0.7, 0), radius: 24, theta: 0.34, phi: 0.95 };
window.__cam = function(){ return { r: camState.radius, th: camState.theta, ph: camState.phi, t: camState.target.toArray(), zoomTo: zoomTo, vth: camVel.th, vph: camVel.ph, px: panVel.x, py: panVel.y }; };
let camAnim = null;
let zoomTo = null;
const camVel = { th: 0, ph: 0 }; const panVel = { x: 0, y: 0 }; let zoomVel = 0, lastPinchT = 0, lastZoomT = 0;
const CAM = { rMin: 3.0, rMax: 64, phiMin: 0.12, phiMax: 1.46, xz: 15.5, yMin: 0.15, yMax: 3.2 };
function camClampTarget(){
  camState.target.x = clamp(camState.target.x, -CAM.xz, CAM.xz);
  camState.target.z = clamp(camState.target.z, -CAM.xz, CAM.xz);
  camState.target.y = clamp(camState.target.y, CAM.yMin, CAM.yMax);
}
const phiMinNow = () => (camState.radius < 10 ? 0.5 : CAM.phiMin);       /* close in, the camera cannot go over the top of someone's head */
const isPortrait = () => window.innerWidth / window.innerHeight < 0.85;
function fitCamera(){
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = isPortrait() ? 62 : 50;
  camera.updateProjectionMatrix();
}
function applyCam(){
  const r = camState.radius, ph = camState.phi, th = camState.theta;
  camera.position.set(
    camState.target.x + r * Math.sin(ph) * Math.sin(th),
    camState.target.y + r * Math.cos(ph),
    camState.target.z + r * Math.sin(ph) * Math.cos(th)
  );
  /* and it is never inside a person: if the lens would sit within a body's reach, it is pushed back along its own line of sight */
  try {
    for (const id in charObjects){
      const c = charObjects[id]; if (!c || !c.group.visible) continue;
      const g = c.group.position, hx = g.x, hy = 0.95, hz = g.z;
      const dx = camera.position.x - hx, dy = camera.position.y - hy, dz = camera.position.z - hz, d = Math.hypot(dx, dy, dz);
      if (d < 1.2 && camera.position.y < 2.6 && d > 0.001){
        const k = 1.2 / d; camera.position.set(hx + dx * k, hy + dy * k, hz + dz * k);
        /* frame-only, like the floor guard: the stored radius is what he asked for, not what we could give */
      }
    }
  } catch(e){}
  /* and it never leaves the room: no wall, no floor slab, no logo panel filling the screen.
     Clamping the lens to the building's box is enough to guarantee something is always in view. */
  /* Two separate faults were here.
     1. The clamp wrote the shortened distance back into camState.radius. The stored radius is what he asked for;
        writing the clamped value into it meant that after one touch of a limit the app believed that was the
        furthest it could ever be, and zoom-out did nothing again until a reload. It is now frame-only.
     2. The box itself was wrong: the app's own overview sits about 16 units out and 10 above the floor, i.e.
        outside the building, looking in through the open top. A clamp that keeps the lens inside the walls
        forbids the view the app is built around, which is why zooming out hit a wall at six units.
     What remains is the floor, which is the one surface he can actually get under, and the body push above. */
  if (camera.position.y < 0.45) camera.position.y = 0.45;
  camera.lookAt(camState.target);
}
function flyTo(target, radius, theta, phi, ms){
  camVel.th = 0; camVel.ph = 0; zoomTo = null;
  camAnim = {
    t0: performance.now(), ms: ms || 850,
    from: { target: camState.target.clone(), radius: camState.radius, theta: camState.theta, phi: camState.phi },
    to: { target: target.clone ? target.clone() : new THREE.Vector3(target.x, target.y, target.z), radius, theta, phi }
  };
  let d = camAnim.to.theta - camAnim.from.theta;
  while (d > Math.PI){ camAnim.to.theta -= Math.PI * 2; d = camAnim.to.theta - camAnim.from.theta; }
  while (d < -Math.PI){ camAnim.to.theta += Math.PI * 2; d = camAnim.to.theta - camAnim.from.theta; }
}
/* A gesture paints its own frame. The office normally repaints from the render loop, but a drag that
   only edits camState and waits for the loop is invisible if the loop is not running: that is exactly
   how a scene feels dead under a finger. This runs the camera step and one render, right there. */
function nudgeCam(){
  try { stepCam(performance.now()); applyCam(); renderer.render(scene, camera); } catch(e){}
}
function stepCam(now){
  const dt = Math.min(50, now - (stepCam._t || now - 16));
  stepCam._t = now;
  if (camAnim){
    let k = (now - camAnim.t0) / camAnim.ms;
    if (k >= 1) k = 1;
    const e = k < 0.5 ? 2 * k * k : -1 + (4 - 2 * k) * k;
    camState.target.lerpVectors(camAnim.from.target, camAnim.to.target, e);
    camState.radius = camAnim.from.radius + (camAnim.to.radius - camAnim.from.radius) * e;
    camState.theta = camAnim.from.theta + (camAnim.to.theta - camAnim.from.theta) * e;
    camState.phi = camAnim.from.phi + (camAnim.to.phi - camAnim.from.phi) * e;
    if (k === 1) camAnim = null;
    return;
  }
  /* inertia after an orbit drag */
  if (Math.abs(camVel.th) > 0.00004 || Math.abs(camVel.ph) > 0.00004){
    camState.theta += camVel.th * dt;
    const np = camState.phi + camVel.ph * dt;
    camState.phi = clamp(np, phiMinNow(), CAM.phiMax);
    if (np <= CAM.phiMin || np >= CAM.phiMax) camVel.ph = 0;
    const f = Math.exp(-dt / 380);
    camVel.th *= f; camVel.ph *= f;
  }
  /* the pan keeps going after the fingers lift, and slows by itself */
  if (ptrs.size < 2 && (Math.abs(panVel.x) > 0.0004 || Math.abs(panVel.y) > 0.0004)){
    camPan(panVel.x * dt, panVel.y * dt);
    const f2 = Math.exp(-dt / 320); panVel.x *= f2; panVel.y *= f2;
  }
  /* eased zoom */
  if (zoomTo != null){
    const d = zoomTo - camState.radius;
    if (Math.abs(d) < 0.01){ camState.radius = zoomTo; zoomTo = null; }
    else camState.radius += d * Math.min(1, dt / 85);
  }
}
function camPan(dx, dy){
  const k = camState.radius * 0.0015;
  const m = camera.matrix.elements;
  camState.target.x -= m[0] * dx * k;
  camState.target.z -= m[2] * dx * k;
  camState.target.x += m[4] * dy * k;
  camState.target.y += m[5] * dy * k;
  camState.target.z += m[6] * dy * k;
  camClampTarget();
}
function fitRadius(halfW){
  const t = Math.tan(camera.fov * Math.PI / 360) * (window.innerWidth / window.innerHeight);
  return clamp(halfW / t, 8, 64);
}
const PRESETS = {
  overview(){ if (isPortrait()) flyTo(new THREE.Vector3(0.2, 1.0, 0.4), 36, 1.58, 0.34); else flyTo(new THREE.Vector3(0.2, 1.0, 0.4), fitRadius(15.5), 0.72, 0.76); },
  map(){ flyTo(new THREE.Vector3(0, 0.1, 0), fitRadius(isPortrait() ? 13.5 : 15.5), isPortrait() ? Math.PI / 2 : 0, 0.1); }
};
function flyToPerson(p){
  const c = charObjects[p.id]; if (!c) return;
  const pos = new THREE.Vector3(); c.group.getWorldPosition(pos);
  const d = deskOf(c.deskId);
  flyTo(new THREE.Vector3(pos.x, isPortrait() ? 0.42 : 0.6, pos.z),
        isPortrait() ? 2.2 : 2.6,
        (d ? d.rot : 0) + Math.PI + (isPortrait() ? 0.44 : 0.38),
        isPortrait() ? 1.0 : 1.04);
}
function flyToDesk(deskId){
  const d = deskOf(deskId); if (!d) return;
  flyTo(new THREE.Vector3(d.x, isPortrait() ? 0.45 : 0.6, d.z + 0.3),
        isPortrait() ? 2.4 : 2.8, d.rot + Math.PI + 0.35, 1.0);
}
function flyToRoom(id){
  const r = ROOMS.find(x => x.id === id); if (!r) return;
  flyTo(new THREE.Vector3(r.look[0], r.look[1], r.look[2]), isPortrait() ? r.r + 4 : r.r + 2, r.th == null ? 0.42 : r.th, 0.85);
}

const ptrs = new Map();
let pinchStart = 0, pinchRadius = 0, dragMoved = 0, lastTapAt = 0;
let lastMoveT = 0, centroid = null;
function twoFingers(){
  const a = [...ptrs.values()];
  return { dist: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2 };
}
function camDown(e){
  if (e.cancelable){ try { e.preventDefault(); } catch(err){} }
  try { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); } catch(err){}
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, t0: performance.now() });
  camVel.th = 0; camVel.ph = 0;
  dragMoved = 0; lastMoveT = performance.now();
  if (ptrs.size === 2){
    const t = twoFingers();
    pinchStart = t.dist; pinchRadius = camState.radius; panVel.x = 0; panVel.y = 0; zoomVel = 0; lastPinchT = lastZoomT = performance.now();
    centroid = { x: t.cx, y: t.cy };
    camAnim = null; zoomTo = null;
  }
  nudgeCam();
}
canvas.addEventListener('pointerdown', camDown);
function camMove(e){
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size >= 2){
    const t = twoFingers();
    if (pinchStart > 10 && t.dist > 10){
      const tgt = clamp(pinchRadius * (pinchStart / t.dist), CAM.rMin, CAM.rMax);
      const nz = performance.now(), dz = Math.max(8, nz - lastZoomT); lastZoomT = nz;
      zoomVel = zoomVel * 0.4 + (Math.log(tgt / (zoomTo != null ? zoomTo : camState.radius)) / dz) * 0.6;
      /* the radius follows the fingers directly. It used to be handed to the render loop to ease, and a
         zoom that waits for the loop does nothing at all when the loop is not running: a pinch has to
         answer the fingers, not the frame clock. */
      camState.radius = tgt; zoomTo = null;
      camAnim = null;
    }
    nudgeCam();
    if (centroid){
      const np2 = performance.now(), dtp = Math.max(8, np2 - lastPinchT); lastPinchT = np2;
      const ddx = t.cx - centroid.x, ddy = t.cy - centroid.y; camPan(ddx, ddy);
      panVel.x = panVel.x * 0.4 + (ddx / dtp) * 0.6; panVel.y = panVel.y * 0.4 + (ddy / dtp) * 0.6;
      centroid = { x: t.cx, y: t.cy };
    }
    return;
  }
  if (ptrs.size === 1 && (dx || dy)){
    camAnim = null; zoomTo = null;
    const now = performance.now();
    const dms = Math.max(8, now - lastMoveT);
    lastMoveT = now;
    const dth = -dx * 0.006, dph = -dy * 0.005;
    camState.theta += dth;
    camState.phi = clamp(camState.phi + dph, phiMinNow(), CAM.phiMax);
    camVel.th = clamp(camVel.th * 0.4 + (dth / dms) * 0.6, -0.012, 0.012);
    camVel.ph = clamp(camVel.ph * 0.4 + (dph / dms) * 0.6, -0.012, 0.012);
    nudgeCam();
  }
}
canvas.addEventListener('pointermove', camMove);
function endPointer(e){
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dt = performance.now() - p.t0;
  if (ptrs.size === 2){          /* a pinch is ending: let it coast, unless the fingers had already stopped */
    if (performance.now() - Math.max(lastPinchT, lastZoomT) > 110){ panVel.x = 0; panVel.y = 0; zoomVel = 0; }
    else if (Math.abs(zoomVel) > 0.0003){ zoomTo = clamp((zoomTo != null ? zoomTo : camState.radius) * Math.exp(zoomVel * 240), CAM.rMin, CAM.rMax); zoomVel = 0; }
  }
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2){ pinchStart = 0; centroid = null; }
  if (ptrs.size === 0){
    if (dragMoved > 12){
      const idle = performance.now() - lastMoveT;
      if (idle > 120){ camVel.th = 0; camVel.ph = 0; }
    } else if (dt < 600){
      camVel.th = 0; camVel.ph = 0;
      const now = performance.now();
      if (now - lastTapAt > 250){ lastTapAt = now; handleTap(e.clientX, e.clientY); }
    }
  }
  nudgeCam();
}
canvas.addEventListener('pointerup', endPointer);
/* the same three handlers on the document, in the capture phase. If anything is laid over the canvas
   in a signed-in session, the gesture still reaches the camera instead of being swallowed, and a
   finger on a sheet, a drawer, the bottom bar or a form control is left alone. */
const CAM_UI = '#sheet,#drawer,#bottomnav,#posts,#convo,#leads,#notifs,#training,#pdfview,#lock,#loading,.modal,.cv-sheet,.cv-list,#cv-viewer,#cv-light,#cv-ws,button,input,textarea,select,a,label';
function camUI(el){ try { return !!(el && el.closest && el.closest(CAM_UI)); } catch(e){ return false; } }
document.addEventListener('pointerdown', e => {
  if (e.target === canvas || camUI(e.target) || ptrs.size) return;
  camDown(e);
}, true);
document.addEventListener('pointermove', e => { if (ptrs.has(e.pointerId) && e.target !== canvas) camMove(e); }, true);
document.addEventListener('pointerup', e => { if (ptrs.has(e.pointerId) && e.target !== canvas) endPointer(e); }, true);
document.addEventListener('pointercancel', e => { if (ptrs.has(e.pointerId) && e.target !== canvas){ ptrs.delete(e.pointerId); centroid = null; pinchStart = 0; } }, true);
/* a touch that starts on the office must not scroll, bounce or pull-to-refresh the page under it */
document.addEventListener('touchstart', e => {
  const t = e.target;
  if (e.cancelable && (t === canvas || !camUI(t))) { try { e.preventDefault(); } catch(err){} }
}, { passive: false });
document.addEventListener('touchmove', e => {
  const t = e.target;
  if (e.cancelable && (t === canvas || (ptrs.size && !camUI(t)))) { try { e.preventDefault(); } catch(err){} }
}, { passive: false });
canvas.addEventListener('click', e => {
  if (performance.now() - lastTapAt < 500) return;
  if (dragMoved > 12) return;
  lastTapAt = performance.now();
  handleTap(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); centroid = null; pinchStart = 0; });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  camAnim = null;
  const base = zoomTo == null ? camState.radius : zoomTo;
  camState.radius = clamp(base * (1 + e.deltaY * 0.0014), CAM.rMin, CAM.rMax); zoomTo = null;
  nudgeCam();
}, { passive: false });

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function handleTap(cx, cy){
  const r = canvas.getBoundingClientRect();
  ndc.x = ((cx - r.left) / r.width) * 2 - 1;
  ndc.y = -((cy - r.top) / r.height) * 2 + 1;
  ray.setFromCamera(ndc, camera);
  /* THE PLATE WINS WHERE ITS LABEL IS LEGIBLE. The person meshes were tested first and the first hit was
     returned without comparing distance, so anyone standing along the ray to a plate took the tap even
     though the plate is drawn 2.6 m above them and reads clearly. At overview zoom the plates are the
     targets; closer in they are hidden and people are. */
  if (camState.radius > 11){
    PLATE_HIT.forEach(h => { h.visible = h.userData.follows ? h.userData.follows.visible : true; });
    const ph = ray.intersectObjects(PLATE_HIT.filter(h => h.visible), false);
    if (ph.length){
      const zid = ph[0].object.userData.zone;
      if (zid && enterZone(zid)) return;
    }
  }
  const targets = [];
  Object.values(charObjects).forEach(c => c.group.traverse(o => { if (o.isMesh) targets.push(o); }));
  const hits = ray.intersectObjects(targets, false);
  if (hits.length){
    const id = hits[0].object.userData.personId;
    if (id){ selectPerson(id, true); return; }
  }
  const sh = ray.intersectObjects(slotHit, false);
  if (sh.length){
    const deskId = sh[0].object.userData.slot;
    const p = slotPerson(deskId);
    if (p) selectPerson(p.id, true); else openSlot(deskId);
    return;
  }
  const dh = ray.intersectObjects(delivHit.filter(m => m.visible), false);
  if (dh.length){ closeSheet(); setNav('deliv'); openLibrary('deliv'); return; }
  /* the plates were already read at the top of this function; what is left here is the floor */
  /* from the overview, a tap on a department's floor opens that department. Nobody and nothing was
     under the finger by this point, so the floor is the only thing left to read. */
  if (camState.radius > 11){
    const gp = new THREE.Vector3();
    if (ray.ray.intersectPlane(FLOOR_PLANE, gp)){
      const zid = Object.keys(DEPT_ZONES).find(k => {
        const z = DEPT_ZONES[k];
        return Math.abs(gp.x - z.x) <= z.w / 2 && Math.abs(gp.z - z.z) <= z.d / 2;
      });
      if (zid && enterZone(zid)) return;
    }
  }
  if ($('#sheet').classList.contains('open')) closeSheet();
}

/* ---------- entering a department ----------
   The floor of each department is already a rectangle in DEPT_ZONES, so entering one is a camera move into
   that rectangle and nothing else: no new screen, no new scene, and the same rectangles the rebuild will move.
   Arriving shows the department's name and the way back, so the tap never leaves him wondering what happened. */
const FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ZONE_LABEL = {
  operations:'التشغيل', development:'التطوير', sales:'المبيعات', accounts:'الحسابات',
  hr:'الموارد البشرية', manager:'مكتب المدير', meeting:'قاعة الاجتماعات'
};
const zoneChip = document.createElement('div');
zoneChip.id = 'zone-chip';
zoneChip.style.cssText = 'position:fixed;top:108px;left:50%;transform:translateX(-50%);z-index:44;display:none;align-items:center;gap:10px;padding:8px 10px 8px 12px;border-radius:14px;background:rgba(9,22,40,.93);border:1px solid rgba(230,182,76,.55);box-shadow:0 12px 28px rgba(0,0,0,.45);max-width:88vw';
zoneChip.innerHTML = '<b id="zone-name" style="font-size:13px;font-weight:800;color:#f3d79a;white-space:nowrap"></b>' +
  '<button id="zone-back" type="button" style="font:inherit;font-size:12px;font-weight:800;color:#0b1622;background:#e6b64c;border:0;border-radius:10px;padding:7px 10px;white-space:nowrap">رجوع للمكتب</button>';
document.body.appendChild(zoneChip);
let zoneShownAt = 0;
function enterZone(id){
  const z = DEPT_ZONES[id]; if (!z || !z.w) return false;
  flyTo(new THREE.Vector3(z.x, 0.85, z.z), 7.2, camState.theta, 0.95, 900);
  $('#zone-name').textContent = ZONE_LABEL[id] || id;
  zoneChip.style.display = 'flex';
  zoneShownAt = performance.now();
  return true;
}
function leaveZone(){ zoneChip.style.display = 'none'; PRESETS.overview(); }
$('#zone-back').addEventListener('click', leaveZone);

if ($('#cam-reset')) $('#cam-reset').addEventListener('click', () => { PRESETS.overview(); toast('رجعت للكاميرا الأصلية'); });

/* ===== f5.js ===== */
/* ============================================================
   UI — sheet, chat, method, drawer, clients, delivery, requests
   ============================================================ */
let selectedId = null;
let faceCamId = null;   /* the character currently turning to face the camera */
let faceCamT = 0;
let shTab = 'tasks'; let sheetNewTask = false;
let drTab = 'menu';
let curAcc = null;
let methodEdit = false;
let kitEdit = false;
let pubEdit = false;
let delivFilter = { acc:'', person:'' };

function setNav(name){
  $$('#bottomnav .nav').forEach(b => b.classList.toggle('on', b.dataset.nav === name && name !== 'client'));
}

/* ---------- person sheet ---------- */
function selectPerson(id, fly){
  const p = P(id); if (!p) return;
  if (selectedId && charObjects[selectedId]) charObjects[selectedId].ring.visible = false;
  selectedId = id; faceCamId = id; methodEdit = false; sheetNewTask = false;
  const c = charObjects[id];
  if (c) c.ring.visible = true;
  renderSheet(p);
  layerOpen($('#sheet'), 'sheet');
  document.body.classList.add('sheet-open');
  if (fly) flyToPerson(p);
}
function closeSheet(){
  layerClose($('#sheet'), 'sheet');
  document.body.classList.remove('sheet-open');
  if (selectedId && charObjects[selectedId]) charObjects[selectedId].ring.visible = false;
  selectedId = null; faceCamId = null; sheetNewTask = false;
  setNav('office');
}
function refreshPerson(p){
  const c = charObjects[p.id];
  if (c){ if (c.group.parent) c.group.parent.remove(c.group); delete charObjects[p.id]; }
  const d = deskOf(p.deskId);
  if (d) buildCharacter(p, d);
}
function renderSheet(p){
  const role = roleOf(p);   /* one labeller for every surface: the card, the row and the header cannot disagree */
  /* the portrait: an image when one exists for this person, an obvious placeholder until then.
     Read from the employee record (p.portrait / p.photo), so a portrait that arrives swaps in with no other change. */
  const src = portraitOf(p);
  const img = $('#sh-portrait'), empty = $('#sh-ph-empty');
  if (img && empty){
    if (src && img.getAttribute('data-src') !== src){ img.setAttribute('data-src', src); img.onerror = () => { img.hidden = true; empty.hidden = false; }; img.src = src; }
    img.hidden = !src; empty.hidden = !!src;
  }
  const nmText = $('#sh-nmtext'); if (nmText) nmText.textContent = p.name || '—';
  const nm = $('#sh-name'); if (nm && document.activeElement !== nm) nm.value = p.name;
  const dn = deskOf(p.deskId) ? deskName(deskOf(p.deskId)) : '';
  /* the subtitle: role, then the department he actually belongs to. The desk name used to repeat the role
     («مدير الشركة · مكتب مدير الشركة»); the department is the fact worth reading there. */
  const depId = p.dept || p.department_id || (DB.deptOf && DB.deptOf[p.id]) || '';
  const depName = depId ? (DEPT_AR[depId] || depId) : '';
  const bareDn = dn.replace(/^(مكتب|مساحة)\s+/, '');
  const bits2 = [role.label];
  if (depName && role.label.indexOf(depName) < 0) bits2.push(depName);
  else if (bareDn && role.label.indexOf(bareDn) < 0) bits2.push(bareDn);
  $('#sh-role').textContent = bits2.join(' · ');
  const bioEl = $('#sh-bio');
  if (bioEl){
    const bits = [];
    if (p.age) bits.push(p.age + ' سنة');
    if (p.bio) bits.push(p.bio);
    bioEl.textContent = bits.join(' · ');
  }
  /* the three numbers that matter, as compact pills on the card itself */
  const allT = personTasks(p.id), openT = allT.filter(t => t.status !== 'done'), lateT = allT.filter(isLate), doneT = allT.filter(t => t.status === 'done');
  const pills = $('#sh-pills');
  if (pills) pills.innerHTML =
    '<span class="sh-pill"><b>' + openT.length + '</b> مفتوح</span>' +
    '<span class="sh-pill' + (lateT.length ? ' bad' : '') + '"><b>' + lateT.length + '</b> متأخر</span>' +
    '<span class="sh-pill ok"><b>' + doneT.length + '</b> خلص</span>';
  $$('#sh-tabs button').forEach(b => b.classList.toggle('on', b.dataset.stab === shTab));
  const body = $('#sh-body');
  if (shTab === 'tasks') body.innerHTML = sheetTasks(p);
  else if (shTab === 'chat'){ shTab = 'tasks'; body.innerHTML = sheetTasks(p); }
  else if (shTab === 'method') body.innerHTML = sheetMethod(p);
  else if (shTab === 'perm') body.innerHTML = sheetPerms(p);
  else body.innerHTML = sheetFile(p);
  if (shTab === 'chat'){ const sc = $('#sh-body'); if (sc) sc.scrollTop = sc.scrollHeight; }
  /* the date shows day/month/year whatever the phone's browser locale is: the native picker stays,
     but the text on the field is ours */
  const dIn = $('#nt-due'), dLab = $('#nt-due-lab');
  if (dIn && dLab){ const sync = () => { dLab.textContent = fmtDayDMY(dIn.value) || 'يوم/شهر/سنة'; }; sync(); dIn.addEventListener('change', sync); dIn.addEventListener('input', sync); }
}
function fmtDayDMY(iso){
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}
function deskName(d){
  const r = ROOMS.find(x => x.id === d.room);
  return r ? r.name : 'مكتب';
}
function sheetTasks(p){
  const all = personTasks(p.id);
  const open = all.filter(t => t.status !== 'done');
  const late = all.filter(isLate);
  const done = all.filter(t => t.status === 'done');
  let h = '';
  h += '<div class="sec"><b>مهامه المفتوحة</b><span>' + open.length + '</span></div>';
  if (!open.length) h += '<div class="empty"><b>مفيش مهام مفتوحة</b>ابعتله طلب من تاب محادثة، أو ضيف تاسك من تحت.</div>';
  open.slice().sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).forEach(t => { h += taskRow(t); });
  if (done.length){
    h += '<div class="sec"><b>خلصها</b><span>' + done.length + '</span></div>';
    done.slice(-3).reverse().forEach(t => { h += taskRow(t); });
  }
  if (!sheetNewTask){
    h += '<button class="btn ghost nt-open" data-act="newtask">+ تاسك جديد لـ ' + esc(p.name.split(' ')[0]) + '</button>';
  } else {
    h += '<div class="sec"><b>تاسك جديد</b><span>لـ ' + esc(p.name.split(' ')[0]) + '</span></div>';
    h += '<div class="card">' +
      '<div class="field"><input id="nt-title" type="text" placeholder="عنوان التاسك"></div>' +
      '<div class="row"><div class="field" style="margin:0"><select id="nt-prio"><option value="1">أولوية عالية</option><option value="2" selected>متوسطة</option><option value="3">عادي</option></select></div>' +
      '<div class="field dfield" style="margin:0"><input id="nt-due" type="date" value="' + isoDay(1) + '"><span class="dlab" id="nt-due-lab">' + fmtDayDMY(isoDay(1)) + '</span></div></div>' +
      '<div class="field" style="margin-top:8px"><select id="nt-acc"><option value="">بدون عميل</option>' +
      DB.accounts.map(a => '<option value="' + a.id + '">' + esc(a.name) + '</option>').join('') + '</select></div>' +
      '<button class="btn" data-act="addtask">إضافة التاسك</button>' +
      '<button class="btn ghost" data-act="newtask-cancel" style="margin-top:7px">إلغاء</button></div>';
  }
  return h;
}
function taskRow(t){
  const st = STATUS.find(s => s.k === t.status) || STATUS[0];
  const acc = A(t.account);
  const late = isLate(t);
  let h = '<div class="task"><div class="tt"><span>' + esc(t.title) + '</span>' +
    '<em class="tag ' + (PRIO[t.prio] || PRIO[2]).c + '" style="font-style:normal">' + (PRIO[t.prio] || PRIO[2]).l + '</em></div><div class="meta">';
  h += '<span class="tag">' + st.l + '</span>';
  if (acc) h += '<span class="tag">' + esc(acc.name) + '</span>';
  h += '<span class="tag' + (late ? ' late' : '') + '">' + fmtDay(t.due) + '</span></div><div class="steps">';
  STATUS.forEach(s => { h += '<button data-act="status" data-task="' + t.id + '" data-k="' + s.k + '" class="' + (t.status === s.k ? 'cur' : '') + '">' + s.l + '</button>'; });
  h += '</div><div class="tacts"><button class="tbtn" data-act="copy" data-task="' + t.id + '">⧉ ينسخ كطلب</button>';
  const dl = delivOfTask(t.id);
  if (dl) h += '<span class="tchip" style="color:' + delivStatus(dl.status).c + '">في التسليمات · ' + delivStatus(dl.status).l + '</span>';
  h += '</div></div>';
  return h;
}

/* ---------- chat ---------- */
function sheetChat(p){
  const first = p.name.split(' ')[0];
  let h = '<div class="chat-hint"><span>ⓘ</span><div><b>' + esc(first) + ' مجسم في المكتب — اللي بينفّذ الشغل فعلاً أنا (مساعدك).</b><br>' +
    'اكتب طلبك هنا، دوس «نفّذ الطلب»، وابعتهولي. هيتحوّل تاسك على ' + esc(first) + ' وأرجّعلك التسليم في غرفة التسليمات.</div></div>';
  h += '<div class="thread" id="chat-thread">';
  if (!p.chat.length){
    h += '<div class="empty"><b>لسه مفيش كلام بينكم</b>ابدأ بطلب واضح: إيه المطلوب، لمين، وامتى.</div>';
  }
  p.chat.forEach(m => {
    if (m.who === 'sys'){
      const t = m.taskId ? T(m.taskId) : null;
      h += '<div class="reqcard"><div class="rq-h"><span>✓</span><b>' + esc(m.title || (t ? t.title : 'طلب جديد')) + '</b><i>' + fmtClock(m.ts) + '</i></div>' +
        '<div class="rq-sub">ابعت النص ده ليّا هنا في شات التطبيق، وأنا بنفّذه باسم ' + esc(first) + ' وأرجّع التسليم في غرفة التسليمات.</div>' +
        (m.text ? '<div class="rq-body" id="rq-' + m.id + '">' + esc(m.text) + '</div>' : '') +
        '<div class="rq-acts">' +
        (m.text ? '<button class="copy" data-act="rqcopy" data-msg="' + m.id + '">انسخ الطلب</button>' +
                  '<button class="pick" data-act="rqpick" data-msg="' + m.id + '">حدد النص</button>' : '') +
        '</div></div>';
    } else {
      h += '<div class="bub me">' + esc(m.text) + '<span class="when">' + fmtClock(m.ts) + '</span></div>';
    }
  });
  h += '</div>';
  h += '<div class="composer"><textarea id="chat-in" rows="1" placeholder="اكتب طلبك لـ ' + esc(first) + '…"></textarea>' +
       '<button class="go" data-act="run">نفّذ الطلب</button></div>';
  return h;
}

/* ---------- method ---------- */
function sheetMethod(p){
  const role = roleOf(p);   /* same labeller as the row and the header */
  let h = '<div class="chat-hint"><span>⚙</span><div><b>طريقة تشغيل ' + esc(p.name.split(' ')[0]) + ' — ' + esc(role.label) + '</b><br>' +
    'دي الطريقة اللي بيمشي عليها في كل شغل. بتتحفظ مع الموظف، وبتتحط تلقائي في أي طلب بيتولّد.</div></div>';
  h += '<div class="sec"><b>' + p.method.length + ' بنود</b><span>' + (methodEdit ? 'بتعدّل دلوقتي' : 'محفوظة') + '</span></div>';
  p.method.forEach((s, i) => {
    h += '<div class="mrow"><h5>' + esc(s.label) + '</h5>';
    if (methodEdit) h += '<textarea data-mi="' + i + '" rows="3">' + esc(s.value) + '</textarea>';
    else h += '<p>' + esc(s.value) + '</p>';
    h += '</div>';
  });
  h += methodEdit
    ? '<button class="btn" data-act="m-save">حفظ الطريقة</button><button class="btn ghost" data-act="m-cancel" style="margin-top:7px">إلغاء</button>'
    : '<button class="btn ghost" data-act="m-edit">تعديل الطريقة</button>';
  h += '<button class="btn ghost" data-act="m-reset" style="margin-top:7px">رجّع الافتراضي للدور</button>';
  return h;
}

/* ---------- file ---------- */
function sheetFile(p){
  const hairOpts = p.gender === 'f'
    ? [['long','شعر طويل'],['wavy','شعر مموج'],['bun','كعكة'],['scarf','حجاب']]
    : [['short','شعر قصير'],['side','مفرق'],['fade','محلوق'],['curly','كيرلي']];
  const hairNow = p.hairStyle || (p.gender === 'f' ? 'long' : 'short');
  let h = '<div class="sec"><b>الشكل</b><span>يتغير في المكتب على طول</span></div><div class="card">';
  h += '<div class="row"><div class="field" style="margin:0"><select id="pf-gender"><option value="m"' + (p.gender !== 'f' ? ' selected' : '') + '>راجل</option><option value="f"' + (p.gender === 'f' ? ' selected' : '') + '>ست</option></select></div>';
  h += '<div class="field" style="margin:0"><select id="pf-hair">' + hairOpts.map(o => '<option value="' + o[0] + '"' + (o[0] === hairNow ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div></div>';
  h += '<label class="chk" style="margin-top:9px"><input type="checkbox" id="pf-glasses"' + (p.glasses ? ' checked' : '') + '> نظارة</label>';
  h += '<button class="btn ghost" data-act="savelook" style="margin-top:9px">طبّق الشكل</button></div>';
  h += '<div class="sec"><b>الملف</b><span></span></div><div class="card">';
  h += '<div class="field"><label>الدور</label><select id="pf-role">' + ROLE_KEYS.map(k => '<option value="' + k + '"' + (k === p.role ? ' selected' : '') + '>' + ROLES[k].label + '</option>').join('') + '</select></div>';
  h += '<div class="field"><label>التليفون</label><input id="pf-phone" value="' + esc(p.phone || '') + '" placeholder="01xxxxxxxxx"></div>';
  h += '<div class="field"><label>السن</label><input id="pf-age" type="number" inputmode="numeric" value="' + esc(p.age || '') + '" placeholder="0" dir="ltr" style="text-align:left"></div>';
  h += '<div class="field"><label>نبذة عنه</label><textarea id="pf-bio" rows="2" placeholder="سطر واحد: بيعمل إيه في المكتب">' + esc(p.bio || '') + '</textarea></div>';
  h += '<button class="btn ghost" data-act="saveprofile">حفظ التعديلات</button></div>';
  h += '<button class="btn red" data-act="delperson" style="margin-top:4px">شيل الموظف من المكتب</button>';
  return h;
}

/* ---------- add person to a slot ---------- */
function openSlot(deskId){
  const slot = ORG.find(o => o.desk === deskId); if (!slot) return;
  closeSheet();
  const old = $('#addp'); if (old) old.remove();
  const m = document.createElement('div');
  m.className = 'modal open'; m.id = 'addp';
  m.innerHTML = '<div class="mcard"><div class="ob-step"><i>＋</i> ' + ROLES[slot.role].label + '</div>' +
    '<div class="mhead"><b>ضيف موظف على المكتب ده</b><button class="ibtn sm" data-x="1">✕</button></div>' +
    '<p class="mhint">الدور محدد بالمكتب. اكتب الاسم بس — وتقدر تغيّر شكله بعدين من ملفه.</p>' +
    '<div class="field"><label>الاسم</label><input id="ap-name" type="text" placeholder="مثال: ياسمين فؤاد"></div>' +
    '<div class="field"><label>شكل الموظف</label><div class="row"><select id="ap-gender"><option value="f">ست</option><option value="m">راجل</option></select>' +
    '<select id="ap-hair"><option value="">شعر عادي</option><option value="scarf">حجاب</option></select></div></div>' +
    '<button class="btn" id="ap-add">ضيف الموظف</button></div>';
  document.body.appendChild(m);
  const close = () => m.remove();
  m.addEventListener('click', e => { if (e.target === m || e.target.getAttribute('data-x')) close(); });
  m.querySelector('#ap-add').addEventListener('click', () => {
    const name = (m.querySelector('#ap-name').value || '').trim();
    if (!name){ toast('اكتب اسم الموظف'); return; }
    const p = {
      id: uid('p'), name, role: slot.role, deskId: deskId,
      gender: m.querySelector('#ap-gender').value, hairStyle: m.querySelector('#ap-hair').value || undefined,
      glasses: false, phone: '', chat: [], method: defaultMethod(slot.role)
    };
    DB.people.push(p); save();
    close();
    placeAll();
    selectPerson(p.id, true);
    toast(name + ' اتضاف على ' + ROLES[slot.role].label);
  });
  setTimeout(() => { const i = m.querySelector('#ap-name'); if (i) i.focus(); }, 120);
}

/* ---------- sheet events ---------- */
$('#sh-tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  shTab = b.dataset.stab; methodEdit = false;
  const p = P(selectedId); if (p) renderSheet(p);
});
$('#sh-close').addEventListener('click', closeSheet);
$('#sh-edit').addEventListener('click', () => {
  const nm = $('#sh-name'); nm.hidden = false; $('#sh-nmtext').hidden = true; nm.focus(); nm.select();
});
$('#sh-name').addEventListener('blur', () => { const nm = $('#sh-name'); if (!nm.hidden){ nm.hidden = true; $('#sh-nmtext').hidden = false; } });
$('#sh-name').addEventListener('change', e => {
  const p = P(selectedId); if (!p) return;
  e.target.hidden = true; $('#sh-nmtext').hidden = false;
  p.name = e.target.value.trim() || p.name; save();
  refreshPerson(p); renderSheet(p);
  const c = charObjects[p.id]; if (c) c.ring.visible = true;
  toast('الاسم اتغير');
});
$('#sh-body').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const p = P(selectedId); if (!p) return;
  const act = b.dataset.act;
  if (act === 'copy'){ copyRequest(b.dataset.task); return; }
  if (act === 'status'){
    const t = T(b.dataset.task); if (!t) return;
    t.status = b.dataset.k; t.history.push({ ts: Date.now(), status: t.status });
    if (t.status === 'done') ensureDelivery(t);
    save(); renderSheet(p); refreshDeliveryRoom();
    toast(t.status === 'done' ? 'خلصت — نزل في غرفة التسليمات' : 'اتنقل لـ ' + STATUS.find(s => s.k === t.status).l);
    if ($('#drawer').classList.contains('open')) renderDrawer();
  }
  if (act === 'newtask'){ sheetNewTask = true; renderSheet(P(selectedId)); setTimeout(() => { const t = $('#nt-title'); if (t) t.focus(); }, 30); return; }
  if (act === 'newtask-cancel'){ sheetNewTask = false; renderSheet(P(selectedId)); return; }
  if (act === 'addtask'){
    const title = ($('#nt-title') || {}).value; if (!title || !title.trim()){ toast('اكتب عنوان التاسك'); return; }
    DB.tasks.unshift({ id: uid('t'), title: title.trim(), brief:'', person: p.id, account: $('#nt-acc').value || null,
      type:'other', prio: Number($('#nt-prio').value) || 2, due: $('#nt-due').value || isoDay(1), status:'new', notes:[],
      history: [{ ts: Date.now(), status:'new' }] });
    save(); renderSheet(p);
    toast('التاسك اتضاف');
  }
  if (act === 'ptog'){
    const key = b.dataset.k, next = !PERM.of(p.id)[key];
    if (key === 'approve.as_user' && next && !confirm('تفتح «موافقة بدلًا عنك» لـ ' + p.name + '؟ كل موافقة لسه بتوصللك إنت.')) return;
    PERM.setKey(p.id, key, next).then(function(ok){ if (ok){ renderSheet(p); toast(next ? 'اتفتحت' : 'اتقفلت'); } });
    return;
  }
  if (act === 'pbind'){
    const sel = $('#pbind-sel'); if (!sel || !sel.value){ toast('مفيش رقم متاح'); return; }
    PERM.bind(sel.value, p.id).then(function(ok){ if (ok){ renderSheet(p); toast('الرقم بقى عليه'); } });
    return;
  }
  if (act === 'punbind'){ PERM.unbind(b.dataset.ch).then(function(ok){ if (ok){ renderSheet(p); toast('الرقم رجع متاح'); } }); return; }
  if (act === 'padd'){
    const kind = ($('#padd-kind') || {}).value || 'whatsapp';
    const addr = ($('#padd-addr') || {}).value || '';
    PERM.addChannel(kind, addr, '').then(function(ok){ if (ok){ renderSheet(p); toast('اتضاف ومتاح للربط'); } });
    return;
  }
  if (act === 'pgrevoke'){ PERM.revokeStanding(b.dataset.id).then(function(ok){ if (ok){ renderSheet(p); toast('الموافقة الدائمة اتلغت'); } }); return; }
  if (act === 'run') runRequest(p);
  if (act === 'rqcopy' || act === 'rqpick'){
    const m = p.chat.find(x => x.id === b.dataset.msg); if (!m) return;
    const el = $('#rq-' + m.id);
    const done = () => { if (el){ try { const r = document.createRange(); r.selectNodeContents(el); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch(e){} } };
    if (act === 'rqpick'){ done(); toast('النص اتحدد — اضغط عليه مطوّل وانسخه'); return; }
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(m.text); ok = true; } } catch(e){}
    if (!ok){ done(); toast('النسخ محتاج إذن — النص اتحدد، انسخه بإيدك'); }
    else toast('الطلب اتنسخ — ابعتهولي هنا في الشات');
    return;
  }
  if (act === 'm-edit'){ methodEdit = true; renderSheet(p); }
  if (act === 'm-cancel'){ methodEdit = false; renderSheet(p); }
  if (act === 'm-save'){
    $$('#sh-body textarea[data-mi]').forEach(ta => {
      const i = Number(ta.getAttribute('data-mi'));
      if (p.method[i]) p.method[i].value = ta.value;
    });
    save(); methodEdit = false; renderSheet(p);
    toast('طريقة التشغيل اتحفظت');
  }
  if (act === 'm-reset'){ p.method = defaultMethod(p.role); save(); methodEdit = false; renderSheet(p); toast('رجعت للافتراضي'); }
  if (act === 'savelook'){
    p.gender = $('#pf-gender').value;
    p.hairStyle = $('#pf-hair').value;
    p.glasses = !!($('#pf-glasses') && $('#pf-glasses').checked);
    save(); refreshPerson(p); renderSheet(p);
    const c = charObjects[p.id]; if (c) c.ring.visible = true;
    toast('الشكل اتغير');
  }
  if (act === 'saveprofile'){
    const role = $('#pf-role').value;
    if (role !== p.role){
      const taken = DB.people.find(x => x.role === role && x.id !== p.id);
      if (taken){ toast('الدور ده عند ' + taken.name + ' بالفعل'); return; }
      const slot = ORG.find(o => o.role === role);
      if (slot){ const from = deskObjects[p.deskId]; if (from && from.empty){ from.empty.label.visible = true; from.empty.plus.visible = true; } p.deskId = slot.desk; }
      p.method = defaultMethod(role);
      p.role = role;
      placeAll();
    }
    p.phone = ($('#pf-phone') || {}).value || '';
    p.age = (($('#pf-age') || {}).value || '').trim();
    p.bio = (($('#pf-bio') || {}).value || '').trim();
    save(); refreshPerson(p); renderSheet(p);
    const c = charObjects[p.id]; if (c) c.ring.visible = true;
    toast('الملف اتحدث');
  }
  if (act === 'delperson'){
    if (!confirm('تشيل ' + p.name + ' من المكتب؟')) return;
    DB.people = DB.people.filter(x => x.id !== p.id);
    save(); closeSheet(); placeAll();
    toast('اتشال من المكتب');
  }
});

/* ---------- requests ---------- */
function methodLines(p){
  if (!p || !p.method) return [];
  return p.method.filter(s => String(s.value || '').trim()).map(s => '• ' + s.label + ': ' + String(s.value).replace(/\n/g, ' / '));
}
function brandLines(a){
  if (!a) return [];
  const b = a.brand || {}, out = [];
  const cols = (b.colors || []).filter(c => c.hex);
  if (cols.length) out.push('• الألوان: ' + cols.map(c => (c.name ? c.name + ' ' : '') + c.hex).join(' · '));
  if (b.logo) out.push('• اللوجو: ' + b.logo);
  if (b.tone) out.push('• نبرة الصوت: ' + b.tone);
  if (b.sizes) out.push('• المقاسات والستايل: ' + b.sizes);
  if (a.fonts) out.push('• الخطوط: ' + a.fonts);
  if (a.style) out.push('• الستايل: ' + a.style);
  if (b.platforms) out.push('• المنصات: ' + b.platforms);
  const pb = a.publish || {};
  if (pb.days && pb.days.length) out.push('• جدول النشر: ' + pb.days.join(' و') + (pb.time ? ' — ' + pb.time : ''));
  if (pb.note) out.push('• ملاحظة النشر: ' + pb.note);
  const ins = a.instructions || {};
  if (ins.prompt) out.push('• برامب العميل: ' + ins.prompt);
  if (ins.recommendations) out.push('• توصيات: ' + ins.recommendations);
  if (ins.forbidden) out.push('• ممنوع: ' + ins.forbidden);
  return out;
}
function requestText(t){
  const p = P(t.person), a = A(t.account);
  const st = STATUS.find(s => s.k === t.status);
  const L = [];
  L.push('طلب شغل — مجال أجنسي');
  L.push('العنوان: ' + t.title);
  L.push('الموظف: ' + (p ? p.name + ' — ' + ((roleOf(p)).label || '') : 'مش محدد'));
  L.push('العميل: ' + (a ? a.name : 'بدون عميل'));
  L.push('النوع: ' + (TYPES[t.type] || 'أخرى'));
  L.push('الأولوية: ' + ((PRIO[t.prio] || {}).l || 'متوسط'));
  L.push('الميعاد: ' + fmtDay(t.due) + ' — ' + (t.due || 'بدون تاريخ'));
  if (st) L.push('الحالة: ' + st.l);
  L.push('البريف: ' + (t.brief || 'مفيش بريف مكتوب'));
  const ml = methodLines(p);
  if (ml.length){ L.push(''); L.push('طريقة تشغيل ' + (p ? p.name : 'الموظف') + ':'); ml.forEach(x => L.push(x)); }
  const bl = brandLines(a);
  if (bl.length){ L.push(''); L.push('براند كيت ' + (a ? a.name : 'العميل') + ':'); bl.forEach(x => L.push(x)); }
  L.push('');
  L.push('كود التاسك: ' + t.id);
  return L.join('\n');
}
function copyRequest(id){
  const t = T(id); if (!t) return;
  const txt = requestText(t);
  $('#cp-text').value = txt;
  $('#copybox').classList.add('open');
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => {}, () => {});
  } catch(e){}
  setTimeout(() => { const ta = $('#cp-text'); if (ta){ ta.focus(); ta.select(); } }, 140);
}
function doCopy(){
  const ta = $('#cp-text'); if (!ta) return;
  ta.focus(); ta.select();
  try { ta.setSelectionRange(0, ta.value.length); } catch(e){}
  let ok = false;
  try { ok = document.execCommand('copy'); } catch(e){ ok = false; }
  toast(ok ? 'اتنسخ — ابعتهولي في الشات' : 'اضغط مطوّل على النص وانسخه');
}
$('#cp-close').addEventListener('click', () => $('#copybox').classList.remove('open'));
$('#cp-copy').addEventListener('click', doCopy);
$('#copybox').addEventListener('click', e => { if (e.target.id === 'copybox') $('#copybox').classList.remove('open'); });

function runRequest(p){
  const ta = $('#chat-in');
  const typed = ta ? String(ta.value || '').trim() : '';
  const lastMe = p.chat.slice().reverse().find(m => m.who === 'me');
  const msg = typed || (lastMe ? lastMe.text : '');
  if (!msg){ toast('اكتب طلبك الأول'); return; }
  /* through the one insert path, so the row reaches the server instead of only this tab's memory */
  if (typed) insertMessage(p, { text: typed });
  const acc = DB.accounts.length ? (DB.accounts[0].id) : null;
  const title = msg.length > 46 ? msg.slice(0, 46) + '…' : msg;
  const task = {
    id: uid('t'), title, brief: msg, person: p.id, account: acc, type: 'other', prio: 2,
    due: isoDay(2), status: 'new', notes: [], history: [{ ts: Date.now(), status: 'new' }], fromChat: true
  };
  DB.tasks.unshift(task);
  insertMessage(p, { who: 'sys', taskId: task.id, data: { sysTitle: task.title }, text: requestText(task) });
  save();
  renderSheet(p);
  const sc = $('#sh-body');
  if (sc) sc.scrollTop = sc.scrollHeight;
  const txt = requestText(task);
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast('الطلب اتنسخ — ابعتهولي هنا'), () => toast('النسخ محتاج إذن — دوس «حدد النص»'));
  } catch(e){}
}

/* ---------- back button ----------
   On Android the hardware back used to leave the app from any screen. Now every layer he opens
   puts one entry on the history stack, so back closes that layer and returns him to the screen
   before; only the home screen lets the press leave the app. */
const BACK = { stack: [], stale: 0 };
/* Every layer pushes exactly one entry. Nothing in this app ever calls history.back() itself:
   that self-initiated back was racing the next pushState and eating the entry the layer above
   needed, which is why a back press from a person sheet left the app. */
function backPush(id){
  if (BACK.stack.length === 0 && BACK.stale > 0){
    /* a layer closed by its own ✕ left an entry behind; reuse it rather than stacking a new one */
    BACK.stale--;
    BACK.stack.push(id);
    try { history.replaceState({ mj: id }, ''); } catch(e){}
    return;
  }
  BACK.stack.push(id);
  try { history.pushState({ mj: id }, ''); } catch(e){}
}
function backDrop(id){
  const i = BACK.stack.lastIndexOf(id);
  if (i >= 0) BACK.stack.splice(i, 1);
}
function layerOpen(el, id){
  if (!el || el.classList.contains('open')) return;
  el.classList.add('open'); backPush(id);
}
function layerClose(el, id){
  if (!el) return;
  if (el.classList.contains('open')){ backDrop(id); BACK.stale++; }
  el.classList.remove('open');
}
function closeTopLayer(){
  const id = BACK.stack[BACK.stack.length - 1];
  if (!id) return false;
  BACK.stack.pop();
  if (id === 'leads') closeLeads();
  else if (id === 'sheet') closeSheet();
  else if (id === 'convo') closeConvo();
  else if (id === 'posts') closePosts();
  else if (id === 'notifs') closeNotifs();
  else if (id === 'drawer'){ if (!drawerUp()){ closeDrawer(); setNav('office'); } }
  return true;
}
window.addEventListener('popstate', function(){
  if (closeTopLayer()) return;
  if (BACK.stale > 0){ BACK.stale--; return; }   /* an entry already spent by a ✕ close */
  /* nothing open: he is on the floor, and the press leaves the app */
});

/* ---------- drawer ---------- */
function openDrawer(t){
  if (t != null) drTab = t;
  layerOpen($('#drawer'), 'drawer');
  renderDrawer(); paintPortraits();
  const db = $('#dr-body'); if (db) db.scrollTop = 0;
  if (!menuLeadsOnce && drTab === 'menu'){
    menuLeadsOnce = true;
    try {
      if (leadsState.rows === null) loadLeads().then(function(){ if (drTab === 'menu') renderDrawer(); }, function(){});
    } catch(e){}
  }
}
let menuLeadsOnce = false;
function closeDrawer(){ layerClose($('#drawer'), 'drawer'); }

/* ============================================================
   THE SIDE MENU — the pages he actually opens, in four groups.
   The team list is one door in it, never the thing that opens first.
   ============================================================ */
const MENU_TITLE = { team:'الموظفين', tasks:'المهام', deliv:'التسليمات', library:'مكتبة الأعمال', clients:'العملاء',
  reports:'التقارير', perms:'الصلاحيات', more:'الإعدادات', account:'كارت العميل', intake:'عميل جديد' };
const MENU_BACK = { account:'clients', intake:'clients' };
const MENU = [
  { g:'العمل والشغل', items:[
    { k:'leads',    l:'الليدز',    s:'الليدز اللي المبيعات جابتها · اتصال وواتساب', go:'page',    ic:'★', n:'leads' },
    { k:'clients',  l:'العملاء',   s:'كل عميل وكارت البراند بتاعه',                go:'section', ic:'▣', n:'clients' },
    { k:'tasks',    l:'المهام',    s:'الشغل المفتوح على الفريق',                   go:'section', ic:'✓', n:'tasks' },
    { k:'library',  l:'مكتبة الأعمال', s:'كل اللي اتعمل لكل براند — اتعتمد، اترفض، أو من غير رد', go:'section', ic:'▤', n:'library' },
    { k:'posts',    l:'البوستات',  s:'البوستات اللي مستنية قرار',                  go:'page',    ic:'✎' }
  ]},
  { g:'التقارير', items:[
    { k:'reports',  l:'تقارير العملاء', s:'بلان الشهر واللي اتسلّم منه',           go:'section', ic:'▥' }
  ]},
  { g:'الإدارة', items:[
    { k:'team',     l:'الموظفين',   s:'الفريق والمكاتب',                           go:'section', ic:'☰', n:'team' },
    { k:'perms',    l:'الصلاحيات',  s:'اللي مستني موافقتك',                        go:'section', ic:'⚑', n:'perms' },
    { k:'more',     l:'الإعدادات',  s:'بيانات الشركة والحساب والنسخة الاحتياطية',  go:'section', ic:'⚙' },
    { k:'training', l:'مكتبة التدريب', s:'المواد والتكليفات',                      go:'page',    ic:'▧' }
  ]},
  { g:'المكتب', items:[
    { k:'office',   l:'المكتب',     s:'ارجع لشاشة المكتب',                         go:'office',  ic:'◉' },
    { k:'map',      l:'الخريطة',    s:'الأماكن من فوق',                            go:'map',     ic:'▦' }
  ]}
];
let menuLast = '';
try { menuLast = localStorage.getItem('mjaal_menu_last') || ''; } catch(e){}
function menuMark(k){ menuLast = k; try { localStorage.setItem('mjaal_menu_last', k); } catch(e){} }
function menuItem(k){
  for (let i = 0; i < MENU.length; i++){
    const it = MENU[i].items.filter(function(x){ return x.k === k; })[0];
    if (it) return it;
  }
  return null;
}
function menuIsOpen(sel){ const el = $(sel); return !!(el && el.classList.contains('open')); }
/* what is on screen right now: the section the drawer is showing, else the page or tab that is up */
function menuNow(){
  let k = '';
  if (drTab && drTab !== 'menu') k = MENU_BACK[drTab] || drTab;
  else if (menuIsOpen('#leads')) k = 'leads';
  else if (menuIsOpen('#posts')) k = 'posts';
  else if (menuIsOpen('#training')) k = 'training';
  else {
    const on = $('#bottomnav .nav.on');
    k = (on && on.dataset.nav !== 'client') ? on.dataset.nav : '';
  }
  return k || menuLast || '';
}
function menuCounts(){
  const c = {};
  try { c.tasks = scopedTasks().filter(function(t){ return t && t.status !== 'done'; }).length; } catch(e){ c.tasks = 0; }
  try { c.deliv = (DB.deliveries || []).length; } catch(e){ c.deliv = 0; }
  try { c.library = lbAll().total; } catch(e){ c.library = 0; }
  try { c.clients = scopedAccounts().length; } catch(e){ c.clients = 0; }
  try { c.team = (DB.people || []).length; } catch(e){ c.team = 0; }
  try {
    const ap = (DB.perm && DB.perm.approvals) || [];
    c.perms = ap.filter(function(a){ return a && a.status === 'pending'; }).length;
  } catch(e){ c.perms = 0; }
  try { c.leads = (leadsState.rows || []).length; } catch(e){ c.leads = 0; }
  return c;
}
function viewMenu(){
  const now = menuNow(), c = menuCounts();
  let h = '<div class="dr-menu">';
  MENU.forEach(function(grp){
    h += '<div class="mg"><b>' + esc(grp.g) + '</b><i></i></div>';
    grp.items.forEach(function(it){
      const n = it.n ? (c[it.n] || 0) : 0;
      const badge = (it.n && n) ? '<span class="n' + (it.n === 'perms' ? '' : ' soft') + '">' + n + '</span>' : '';
      h += '<button class="mrow' + (it.k === now ? ' on' : '') + '" data-menu="' + it.k + '">' +
        '<span class="ic">' + it.ic + '</span>' +
        '<span class="tx"><b>' + esc(it.l) + '</b><i>' + esc(it.s) + '</i></span>' +
        badge + '<span class="ch">‹</span></button>';
    });
  });
  return h + '</div>';
}
/* one level down, never two: a section opens inside the drawer, and the head's arrow goes back up */
function openSection(tab){
  drTab = tab;
  if (tab === 'perms'){ try { loadPerms().then(function(){ renderDrawer(); }, function(){}); } catch(e){} }
  openDrawer(tab);
}
function drawerUp(){
  if (!drTab || drTab === 'menu') return false;
  drTab = MENU_BACK[drTab] || 'menu';
  renderDrawer();
  const b = $('#dr-body'); if (b) b.scrollTop = 0;
  return true;
}
function menuGo(k){
  const it = menuItem(k); if (!it) return;
  menuMark(k);
  if (it.go === 'section'){ openSection(k); return; }
  if (it.go === 'page'){
    closeDrawer(); setNav(null);
    if (k === 'leads') openLeads();
    else if (k === 'posts'){ if (typeof window.openPosts === 'function') window.openPosts(); }
    else if (k === 'training') openTraining();
    return;
  }
  if (it.go === 'office'){ closeDrawer(); closeSheet(); setNav('office'); try { PRESETS.overview(); } catch(e){} return; }
  if (it.go === 'map'){ closeDrawer(); closeSheet(); setNav('map'); try { PRESETS.map(); } catch(e){} return; }
}

function renderDrawer(){
  const b = $('#dr-body'); if (!b) return;
  const sec = !!(drTab && drTab !== 'menu');
  const back = $('#dr-back'); if (back) back.classList.toggle('on', sec);
  const head = document.querySelector('.dr-head'); if (head) head.classList.toggle('sec', sec);
  const ttl = $('#dr-title'); if (ttl) ttl.textContent = sec ? (MENU_TITLE[drTab] || 'القائمة') : 'القائمة';
  if (!sec){ b.innerHTML = viewMenu(); return; }
  if (drTab === 'team') b.innerHTML = viewTeam();
  else if (drTab === 'tasks') b.innerHTML = viewTasks();
  else if (drTab === 'deliv'){ b.innerHTML = viewDeliv(); setTimeout(hydrateDelivMedia, 0); setTimeout(hydrateDelivBundles, 30); }
  else if (drTab === 'library'){ b.innerHTML = viewLibrary();
    if (LB.tab === 'deliv'){ setTimeout(hydrateDelivMedia, 0); setTimeout(hydrateDelivBundles, 30); } }
  else if (drTab === 'clients') b.innerHTML = viewClients();
  else if (drTab === 'reports') b.innerHTML = viewReports();
  else if (drTab === 'account') b.innerHTML = viewAccount();
  else if (drTab === 'intake') b.innerHTML = viewIntake();
  else if (drTab === 'perms') b.innerHTML = viewPerms();
  else b.innerHTML = viewMore();
}
/* the month's plan, per client, against what actually landed — numbers only from the rows we hold */
function dvItemLanded(it){
  try {
    const pick = dvPick(dvPartsOfItem(it).parts);
    const OK = ['ready', 'approved', 'sent'];
    return [pick.visual, pick.content].filter(Boolean).some(function(p){ return OK.indexOf(String(p.status)) >= 0; });
  } catch(e){ return false; }
}
function viewReports(){
  const accs = scopedAccounts();
  if (!accs.length) return '<div class="empty"><b>مفيش عملاء لسه</b>لما يبقى فيه عميل وبلان محتوى، التقرير بيتبني من شغله.</div>';
  let items = 0, landed = 0, reps = 0, repsOk = 0;
  const cards = accs.map(function(a){
    const all = dvClientItems(a);
    const c = { post:0, reel:0, story:0, report:0 };
    all.forEach(function(i){ if (c[i.type] != null) c[i.type]++; });
    const done = all.filter(dvItemLanded).length;
    const gaps = planGaps(a, c);
    const rl = all.filter(function(i){ return i && i.type === 'report'; }).map(function(i){
      const ok = dvItemLanded(i);
      if (ok) repsOk++;
      return { t: i.title || 'تقرير', d: i.date || '', ok: ok };
    });
    items += all.length; landed += done; reps += rl.length;
    return { a:a, cp:a.contentPlan, c:c, done:done, n:all.length, gaps:gaps, reps:rl };
  });
  let h = '<div class="dv-top"><b>' + items + ' بند في بلانات الشهر</b><span>· ' + landed + ' اتسلّم · ' +
    reps + ' تقرير' + (reps ? ' (' + repsOk + ' جاهز)' : '') + '</span></div>';
  cards.forEach(function(r){
    h += '<div class="card" data-act="rep-open" data-id="' + esc(r.a.id) + '"><div class="hd"><b>' + esc(r.a.name) + '</b>' +
      '<i>' + (r.cp && r.cp.month ? esc(arMonth(r.cp.month)) : 'مفيش بلان') + '</i></div>' +
      '<p>' + r.n + ' بند · ' + r.done + ' اتسلّم' + (r.n && !r.done ? ' · الباقي لسه' : '') + '</p>' +
      '<div class="rp-line">' +
        '<span>بوستات ' + r.c.post + '</span><span>ريلز ' + r.c.reel + '</span>' +
        '<span>ستوريز ' + r.c.story + '</span><span>تقارير ' + r.c.report + '</span>' +
      '</div>' +
      (r.gaps.length ? '<div class="rp-line">' + r.gaps.map(function(g){ return '<span class="gap">' + esc(g) + '</span>'; }).join('') + '</div>' : '') +
      r.reps.map(function(x){
        return '<div class="rp-rep"><span>' + esc(x.t) + '</span>' +
          '<span class="st' + (x.ok ? ' ok' : '') + '">' + (x.ok ? 'جاهز' : 'لسه') + '</span></div>';
      }).join('') +
      '</div>';
  });
  return h;
}
/* ============================================================
   مكتبة الأعمال — كل اللي اتعمل لكل براند، في مكان واحد.
   المكتبة هي البيت، والتسليمات بقت تاب جواها.

   الحالة مش حاجة هو بيظبطها. كلامه هو الحكم:
     1. data.verdict على صف التسليم — جاي من المحادثة، من اللي قاله فيها
     2. قرار متسجل على الصف نفسه (review_decision / data.review / السجل)
     3. مفيش: اتعمد افتراضي. الحاجة اللي ما اعترضش عليها معتمدة، مش مستنية منه دوسة.
   اللي بيخرج من «اتعمد» هو اعتراض فعلي: طلب تعديل → «مطلوب تعديل»، وقال إنها وحشة → «مرفوض».

   مفيش حاجة جديدة بتتخزن هنا. العنصر واحد من أربعة، كلهم من مفاتيح موجودة في التطبيق:
     1. بند في بلان المحتوى وله صف تسليم واحد على الأقل (جزء)
        deliveries.task_id → tasks.data.planId → clients.data.contentPlan.items[].id
     2. بلان PDF: صف تسليم نوعه plan (أو ملفه PDF) → deliveries.client_id
     3. تسليم مش بلان ومش جزء من بند: بناء، تقرير، تصميم اتبعت في محادثة → deliveries.client_id
     4. ملف اتبعت في محادثة ومبقاش له صف تسليم → messages.data.workspace → صف clients
   المرفوض ما بيتشالش، والنسخ القديمة بتبان جواه.
   ============================================================ */
const LB_STATE = [
  { k:'changes',  l:'مطلوب تعديل', c:'#e6b64c' },
  { k:'waiting',  l:'مستني رأيك',  c:'#7b6cf6' },
  { k:'rejected', l:'مرفوض',       c:'#ff6b6b' },
  { k:'approved', l:'اتعمد',       c:'#2fbf71' },
  { k:'wip',      l:'لسه بيتعمل',  c:'#4f8df0' }
];
const LB_SENDABLE = ['ready', 'approved', 'sent'];
/* tab: 'all' = كل الأعمال, 'deliv' = التسليمات. acc = براند, state = فلتر الحالة, q = البحث */
const LB = { tab:'all', q:'', f:{ acc:'', states:{}, kinds:{}, people:{}, months:{} } };
const LB_CACHE = { sig:'', all:null };

function lbStateMeta(k){
  const hit = LB_STATE.filter(function(s){ return s.k === k; })[0];
  return hit || { k:k, l:(String(k || '').trim() || 'بدون حالة'), c:'#8fa3bc' };
}
/* قرار متسجل على الصف نفسه، من نفس التلات أماكن اللي شريط الموافقة وكارت البوست بيقروا منها:
   عمود الصف، data.review، وسجل الصف. */
function lbDecision(p){
  const d = p || {};
  if (d.review_decision) return String(d.review_decision);
  if (d.review && d.review.decision) return String(d.review.decision);
  const h = Array.isArray(d.history) ? d.history : [];
  for (let i = h.length - 1; i >= 0; i--){
    const x = h[i] || {};
    const v = x.decision || x.d || x.action;
    if (v) return String(v);
  }
  return '';
}
function lbDecisionAt(p){
  const d = p || {};
  if (d.review && d.review.at){ const t = Date.parse(d.review.at); if (!isNaN(t)) return t; }
  if (d.reviewed_at){ const t = Date.parse(d.reviewed_at); if (!isNaN(t)) return t; }
  const h = Array.isArray(d.history) ? d.history : [];
  for (let i = h.length - 1; i >= 0; i--){
    const x = h[i] || {};
    if (x.decision || x.d || x.action) return Number(x.ts) || 0;
  }
  return 0;
}
/* حكمه على الجزء الواحد: كلامه في المحادثة الأول، وبعده أي قرار متسجل، وبعده مفيش حكم. */
/* الحالة ممكن تيجي بالكود الإنجليزي أو بالعربي زي ما المحادثة بتسميها.
   وأي حكم موجود بكلمة مش معروفة بيتقرا «مطلوب تعديل» — اعتراض مش واضح يبقى اعتراض،
   ومش بيتحسب افتراضي عشان ما يطلعش معتمد وهو مرفوض. */
const LB_V_WORD = {
  approved:'approved', 'تمام':'approved', 'معتمد':'approved', 'اتعمد':'approved', 'ok':'approved',
  changes:'changes', 'مطلوب تعديل':'changes', 'تعديل':'changes', 'تغيير':'changes', 'edit':'changes',
  rejected:'rejected', 'مرفوض':'rejected', 'رفض':'rejected', 'reject':'rejected'
};
function lbVerdictState(v){
  const raw = String((v && v.state) || '').trim();
  if (!raw) return '';
  const k = raw.toLowerCase();
  return LB_V_WORD[k] || LB_V_WORD[raw] || 'changes';
}
function lbVerdictOf(p){
  const d = p || {};
  const v = d.verdict;
  const st = lbVerdictState(v);
  if (st){
    const t = Date.parse(v.at);
    return { state:st, src:'chat', note:String(v.note || ''), at:(isNaN(t) ? 0 : t), raw:String(v.state || '') };
  }
  const dec = lbDecision(d);
  if (dec === 'approved' || dec === 'changes' || dec === 'rejected'){
    const note = String(d.review_note || (d.review && d.review.note) || '');
    return { state:dec, src:'button', note:note, at:lbDecisionAt(d) };
  }
  return { state:'', src:'', note:'', at:0 };
}
/* جاهز = التصميم والكابشن الاتنين على حالة تتبعت. التقرير استثناء: مفيش له تصميم،
   فالكابشن لوحده هو الشغل. ده اختبار الحالة بس؛ بورد التسليمات بيزيد عليه
   قراءة ملف الكابشن نفسه، وده محتاج الملف. */
function lbReady(parts, it){
  const pick = dvPick(parts || []);
  const ok = function(p){ return !!(p && LB_SENDABLE.indexOf(String(p.status)) >= 0); };
  const v = ok(pick.visual), c = ok(pick.content);
  const onlyContent = String((it && it.type) || '') === 'report';
  return { visual:v, caption:c, onlyContent:onlyContent, done:(onlyContent ? c : (v && c)), pick:pick };
}
/* حكم البند: الأحدث من أحكام أجزائه. مفيش حكم خالص:
   - فيه جزء وصل له (حالة تتبعت) → اتعمد افتراضي، لأنه شافه وما اعترضش
   - لسه كل حاجة مسودة → لسه بيتعمل، مفيش حاجة تتقيّم */
/* «مستني رأيك»: طلب تعديل، وبعدين اتبعت له نسخة أحدث، ولسه ما قالش عليها حاجة.
   المقارنة بين وقت آخر تسليم ووقت حكمه — مش تخمين. لو الحكم مش تعديل، أو مفيش تسليم بعده، الحالة زي ما هي.
   ولو الحاجة اتبعتت في نفس يوم الحكم من غير وقت، بنسيبها «مطلوب تعديل»: اعتراض مش واضح يبقى اعتراض. */
function lbDayMs(d){
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
  if (!m) return 0;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], 23, 59, 59);
}
/* When did this file actually arrive? created_at is the real instant; the date column is only a day,
   and reading it as 23:59:59 is what made a tap at 10:09 look older than a delivery at 09:30. */
function lbDelivMs(row){
  const t = Date.parse(String((row && row._createdAt) || ''));
  if (!isNaN(t) && t) return t;
  return lbDayMs(row && row.date);
}
function lbWaiting(st, latestMs){
  if (!st || st.state !== 'changes' || !st.at || !latestMs) return st;
  if (latestMs > st.at){ st.wasChanges = true; st.state = 'waiting'; }
  return st;
}
function lbNewestOfKind(parts, kind){
  return (parts || []).filter(function(p){ return dvKindOfPart(p) === kind; })
    .sort(function(x, y){ return String(y.date || '').localeCompare(String(x.date || '')) || String(y.id).localeCompare(String(x.id)); })[0] || null;
}
/* حكم القطعة: أحدث حكم على أي نسخة منها، وآخر تسليم فيها.
   لو آخر تسليم بعد الحكم، يبقى طلب حاجة واتعملت ولسه ما شافهاش — «مستني رأيك».
   ولو مفيش حكم خالص، الافتراضي معتمد. */
function lbPieceState(items, latestMs, fallback){
  const vs = (items || []).map(lbVerdictOf).filter(function(v){ return !!v.state; });
  if (!vs.length) return fallback();
  vs.sort(function(x, y){ return (y.at || 0) - (x.at || 0); });
  return lbWaiting({ state:vs[0].state, src:vs[0].src, note:vs[0].note, at:vs[0].at || 0 }, latestMs);
}
function lbItemState(parts, ready){
  const list = parts || [];
  const latest = list.reduce(function(m, p){ return Math.max(m, lbDayMs(p.date)); }, 0);
  return lbPieceState(list, latest, function(){
    const sent = list.some(function(p){ return LB_SENDABLE.indexOf(String(p.status)) >= 0; });
    if (sent || (ready && ready.done)) return { state:'approved', src:'default', note:'' };
    return { state:'wip', src:'', note:'' };
  });
}
/* مفتاح القطعة: النسخة اللي بعدها بتحل محل اللي قبلها. لو المحادثة كتبت verdict.piece بنستخدمه،
   وإلا الاسم والعنوان من غير أرقام النسخ. */
function lbPieceKey(row){
  if (row && row.piece) return String(row.piece);
  const v = row && row.verdict;
  if (v && v.piece) return String(v.piece);
  return String((row && (row.title || row.note)) || '').replace(/\s+/g, ' ').trim().toLowerCase()
    .replace(/[\u060C,]/g, '').replace(/\b(v|نسخة)\s*\d+/gi, '').trim();
}
/* البلان: حكمه عليه لو اتسجل، وإلا اتعمد افتراضي — بلان اتعمل وما اعترضش عليه */
function lbPlanState(a, row){
  const v = lbVerdictOf(row);
  if (v.state) return { state:v.state, src:v.src, note:v.note, at:v.at || 0 };
  if (String((row && row.status) || '') === 'rejected') return { state:'rejected', src:'button', note:'' };
  return { state:'approved', src:'default', note:'' };
}
/* ملفات اتبعت في المحادثة ومبقى لها صف تسليم. البراند هو workspace الرسالة،
   وده المفتاح اللي التطبيق بيفلتر بيه المحادثة نفسها. */
/* ملفات المحادثة بتتلم بالقطعة: نفس verdict.piece = نسخ من حاجة واحدة، واللي بيتعرض آخر نسخة. */
function lbChatEntries(a){
  const groups = {}, order = [];
  /* أي قطعة ليها صف تسليم بتتحسب مرة واحدة، من الصف مش من الرسالة */
  const dvPieceSeen = {};
  (DB.deliveries || []).forEach(function(d){
    const dp = d && d.accountId === a.id && (d.piece || (d.verdict && d.verdict.piece));
    if (dp) dvPieceSeen[String(dp)] = 1;
  });
  (DB.people || []).forEach(function(p){
    (p.chat || []).forEach(function(m){
      if (!m || !m.filePath) return;
      if (wsOf(m) !== a.id) return;
      if (dvFor(m)) return;                       /* ليه صف تسليم — بيظهر كعنصر التسليم */
      /* a piece is a piece whether or not he has judged it: data.piece counts too, so two files of
         one unjudged piece group as one entry instead of two */
      const vp = m.piece || (m.verdict && m.verdict.piece);
      if (vp && dvPieceSeen[vp]) return;          /* نفس القطعة ليها صف تسليم — ما تتعدش مرتين */
      const piece = vp ? ('p:' + vp) : ('f:' + m.filePath);
      if (!groups[piece]){ groups[piece] = []; order.push(piece); }
      groups[piece].push({ m:m, p:p });
    });
  });
  const out = [];
  order.forEach(function(k){
    const list = groups[k].slice().sort(function(x, y){ return (y.m.ts || 0) - (x.m.ts || 0); });
    const cur = list[0].m, who = list[0].p;
    const latest = list.reduce(function(mx, x){ return Math.max(mx, x.m.ts || 0); }, 0);
    const st = lbPieceState(list.map(function(x){ return x.m; }), latest, function(){ return { state:'approved', src:'default', note:'' }; });
    out.push({ kind:'chat', a:a, id:cur.id, msg:cur, person:who, versions:list.map(function(x){ return x.m; }),
      date:(cur.ts ? new Date(cur.ts).toISOString().slice(0, 10) : ''),
      label:(cur.fileName || 'ملف'), title:(cur.title || cur.text || ''),
      state:st.state, src:st.src, note:st.note });
  });
  return out;
}
function lbEntries(a){
  const out = [];
  const rows = (DB.deliveries || []).filter(function(d){ return d && d.accountId === a.id; });
  const used = {};
  rows.filter(function(d){ return dvIsPlan(d); }).forEach(function(p){
    const st = lbWaiting(lbPlanState(a, p), lbDelivMs(p));
    out.push({ kind:'plan', a:a, id:p.id, row:p, date:(p.date || ''),
      label:'بلان المحتوى', title:(p.title || ''),
      old:(String(p.stage || '') === 'superseded' || !!p.superseded_by),
      state:st.state, src:st.src, note:st.note, wasChanges:!!st.wasChanges });
  });
  dvClientItems(a).forEach(function(it){
    const bag = dvPartsOfItem(it);
    if (!bag.parts.length) return;                 /* مفيش حاجة اتعملت: البند مكانه البلان والتقارير */
    bag.parts.forEach(function(p){ used[p.id] = 1; });
    const ready = lbReady(bag.parts, it);
    const st = lbItemState(bag.parts, ready);
    out.push({ kind:'item', a:a, id:it.id, it:it, parts:bag.parts, ready:ready,
      date:(it.date || ''), label:dvItemLabel(it), title:(it.title || ''),
      state:st.state, src:st.src, note:st.note, wasChanges:!!st.wasChanges });
  });
  /* تسليم مش بلان ومش جزء من بند في البلان: بناء، تقرير، تصميم اتبعت في محادثة.
     ده اللي بيخلي «كل الشغل اللي عملناه» يبقى في المكتبة، مش اللي له بند بس.
     النسخ بتتلم في قطعة واحدة: اللي بيتعرض هو آخر نسخة، وحكمها هو حكم آخر كلامه عليها. */
  const pieces = {};
  const order = [];
  rows.forEach(function(d){
    if (!d || used[d.id] || dvIsPlan(d)) return;
    const k = lbPieceKey(d) || d.id;
    if (!pieces[k]){ pieces[k] = []; order.push(k); }
    pieces[k].push(d);
  });
  order.forEach(function(k){
    const list = pieces[k].slice().sort(function(x, y){
      return String(y.date || '').localeCompare(String(x.date || '')) || String(y.id).localeCompare(String(x.id));
    });
    const cur = list[0];
    const latest = list.reduce(function(m, p){ return Math.max(m, lbDelivMs(p)); }, 0);
    const st = lbPieceState(list, latest, function(){
      return (LB_SENDABLE.indexOf(String(cur.status)) >= 0 || String(cur.status) === 'draft')
        ? { state:'approved', src:'default', note:'' }
        : { state:'wip', src:'', note:'' };
    });
    out.push({ kind:'delivery', a:a, id:cur.id, row:cur, versions:list, date:(cur.date || ''),
      label:(cur.title || delivTypeLabel(cur)), title:(cur.title || ''),
      state:st.state, src:st.src, note:st.note, wasChanges:!!st.wasChanges });
  });
  return out.concat(lbChatEntries(a));
}
/* كل البراندات، وكل عدد على الشاشة بيتحسب من نفس الليسته دي */
function lbAll(){
  const accs = scopedAccounts();
  const per = accs.map(function(a){
    const items = dvClientItems(a);
    const entries = lbEntries(a);
    const madeItems = entries.filter(function(e){ return e.kind === 'item'; }).length;
    return { a:a, entries:entries, planCount:items.length, notMade:Math.max(0, items.length - madeItems) };
  });
  let total = 0, deliv = 0, def = 0;
  per.forEach(function(x){
    total += x.entries.length;
    deliv += x.entries.filter(function(e){ return e.kind !== 'chat'; }).length;
    def += x.entries.filter(function(e){ return e.src === 'default'; }).length;
  });
  /* total = كل حاجة في المكتبة (بما فيها ملفات المحادثة)
     deliv = اللي ليه صف تسليم، وهو نفس اللي تاب التسليمات بيعرضه
     def   = العناصر اللي واقفة على «اتعمد افتراضي» لأن مفيش كلام منه عليها */
  return { accs:accs, per:per, total:total, deliv:deliv, def:def };
}
/* بصمة رخيصة للداتا: لو ما اتغيرتش، لستة المكتبة بتتبني مرة واحدة وبتتفلتر كل مرة من غير ما تتحسب تاني.
   ده اللي بيخلي الكتابة في البحث فورية مهما كبرت الداتا. */
function lbSig(){
  let n = 0, h = 0;
  /* Fold the CHARACTERS in, not their lengths. The old key summed String(x).length, so a verdict moving
     between two states of the same length — approved and rejected are both 8, changes and waiting are
     both 7 — hashed identically and the library kept showing the old state after the decision landed.
     A verdict arriving on a message row was invisible for the same reason: it changes no delivery row
     and no message count. Both are folded in now. */
  const add = function(v){
    const t = String(v == null ? '' : v);
    for (let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) | 0;
    h = (h * 31 + t.length) | 0;
  };
  const ac = (DB.accounts || []).length, dv = (DB.deliveries || []).length;
  (DB.deliveries || []).forEach(function(d){
    n++;
    add(d && d.status); add(d && d.date);
    add(d && d.verdict && d.verdict.state); add(d && d.piece);
  });
  (DB.people || []).forEach(function(p){
    (p && p.chat || []).forEach(function(m){
      n++;
      add(m && m.verdict && m.verdict.state); add(m && m.piece);
    });
  });
  return ac + ':' + dv + ':' + n + ':' + h;
}
function lbAllCached(){
  const sig = lbSig();
  if (LB_CACHE.all && LB_CACHE.sig === sig) return LB_CACHE.all;
  const all = lbAll();
  LB_CACHE.sig = sig; LB_CACHE.all = all;
  return all;
}
/* نوع العنصر اللي الفلتر بيعرضه */
const LB_KIND_L = { post:'بوست', story:'ستوري', reel:'ريل', report:'تقرير', plan:'بلان',
  image:'تصميم', video:'فيديو', text:'كابشن', pdf:'PDF', other:'ملف' };
function lbTypeKey(e){
  if (e.kind === 'item') return String((e.it && e.it.type) || 'other');
  if (e.kind === 'plan') return 'plan';
  if (e.kind === 'chat') return delivFileKind((e.msg && e.msg.filePath) || '') || 'other';
  const k = delivFileKind((e.row && e.row.link) || '') || 'other';
  return String((e.row && e.row.type) === 'video') ? 'video' : k;
}
function lbPersonId(e){
  return String((e.it && e.it.personId) || (e.row && e.row.personId) || (e.msg && e.msg.personId) || '');
}
function lbMonthOf(e){ return e.date ? String(e.date).slice(0, 7) : ''; }
function lbDate(e){ return e.date ? String(e.date).split('-').reverse().join('/') : ''; }
function lbHay(e){
  const bits = [e.a && e.a.name, e.label, e.title, e.state, lbStateMeta(e.state).l];
  /* اسم اللي عملها كمان: هو بيدوّر بـ«حاجة مصطفى» زي ما بيدوّر باسم البراند */
  const pid = lbPersonId(e);
  if (pid){ const pn = (P(pid) || {}); bits.push(pn.name, pn.short, pn.role); }
  if (e.kind === 'item'){
    (e.parts || []).forEach(function(p){ bits.push(p.title, p.note, (p._file || {}).name); });
  } else if (e.kind === 'chat'){
    bits.push((e.msg && e.msg.fileName), (e.person && e.person.name));
  } else if (e.kind === 'plan'){
    bits.push((e.row && e.row.title), 'PDF', 'بلان');
  } else if (e.kind === 'delivery'){
    bits.push((e.row && e.row.title), (e.row && e.row.note), (e.row && e.row._file && e.row._file.name));
  }
  return bits.filter(Boolean).join(' ').toLowerCase();
}
function lbKindWord(e){
  if (e.kind === 'item') return dvItemKind(e.it);
  if (e.kind === 'plan') return 'PDF';
  if (e.kind === 'delivery') return delivTypeLabel(e.row);
  const k = delivFileKind((e.msg && e.msg.filePath) || '');
  return DV_KIND_LABEL[k] || 'ملف';
}
/* الكابشن له تلات حالات مش اتنين: مش موجود خالص، موجود ولسه ما اتبعتش، ومتبعت.
   الكارت كان بيقول «مفيش كابشن» على كابشن موجود بس لسه ما اتبعتش، ودي كانت كدبة على الشاشة. */
function lbCapsOf(e){
  const pick = (e && e.ready && e.ready.pick) || {};
  const ids = {}; const out = [];
  const add = function(p){ if (p && p.id && !ids[p.id]){ ids[p.id] = 1; out.push(p); } };
  add(pick.content);
  ((pick.history) || []).forEach(function(p){ if (String(dvPartKind(p) || '') === 'text') add(p); });
  return out;
}
function lbCapWord(e){
  const caps = lbCapsOf(e);
  if (!caps.length) return 'مفيش كابشن';
  if (caps.length > 1) return caps.length + ' كابشنات';
  return e.ready.caption ? 'كابشن' : 'كابشن لسه ما اتبعتش';
}
function lbPartsWord(e){
  if (e.kind !== 'item') return '';
  if (e.ready.onlyContent) return '';
  const bits = [];
  bits.push(e.ready.visual ? 'تصميم' : 'مفيش تصميم');
  bits.push(lbCapWord(e));
  return bits.join(' + ');
}
function lbSrcWord(src){
  return src === 'chat' ? 'من كلامه في المحادثة' : src === 'default' ? 'اتعمد افتراضي — مفيش كلام منه عليها' : src === 'button' ? 'قرار متسجل على التسليم' : '';
}
function lbPartLine(p){
  const st = delivStatus(p.status);
  const v = lbVerdictOf(p);
  const vL = v.state === 'approved' ? 'حكمه: تمام' : v.state === 'changes' ? 'حكمه: مطلوب تعديل' : v.state === 'rejected' ? 'حكمه: مرفوض' : '';
  return '<div class="lb-p">' +
    '<b>' + esc(dvPartLabel(p)) + '</b>' +
    '<em style="color:' + st.c + '">' + esc(st.l) + '</em>' +
    (p.date ? '<span>' + esc(String(p.date).split('-').reverse().join('/')) + '</span>' : '') +
    (vL ? '<i class="' + (v.state === 'approved' ? 'ok' : 'bad') + '">' + esc(vL) + '</i>' : '') +
    ((p._file && p._file.name) ? '<span class="lb-fn">' + esc(p._file.name) + '</span>' : '') +
    '<button class="lb-open sm" data-act="lb-open" data-dl="' + esc(p.id) + '">افتح</button>' +
  '</div>';
}
function lbDetailsHTML(e){
  let h = '<div class="lb-d hide" id="lbd-' + esc(e.id) + '">';
  if (e.kind === 'item'){
    const chosen = e.ready.pick;
    h += '<div class="lb-sec">' + esc(lbSrcWord(e.src) || 'مفيش حكم') + (e.note ? ' — «' + esc(e.note) + '»' : '') + '</div>';
    if (chosen.visual) h += lbPartLine(chosen.visual);
    if (chosen.content) h += lbPartLine(chosen.content);
    (chosen.history || []).forEach(function(p){ h += lbPartLine(p); });
    if (!chosen.visual && !chosen.content) h += '<div class="lb-note">مفيش ملفات على البند ده.</div>';
    h += '<div class="lb-note"><button data-act="lb-deliv" data-acc="' + esc(e.a.id) + '">شوفها في التسليمات</button></div>';
  } else if (e.kind === 'plan'){
    const st = delivStatus(e.row.status);
    h += '<div class="lb-sec">حالة الملف: ' + esc(st.l) + (e.old ? ' · نسخة قديمة، اتحل مكانها نسخة أحدث' : '') + '</div>';
    const bytes = (e.row._file && e.row._file.size) || 0;
    const pages = (e.row.data && e.row.data.pages) || e.row.pages || 0;
    const bits = [];
    if (pages) bits.push(pages + ' صفحة');
    if (bytes) bits.push(bytes >= 1000000 ? (bytes / 1000000).toFixed(1) + ' م.ب' : Math.round(bytes / 1000) + ' ك.ب');
    bits.push(lbSrcWord(e.src) || 'مفيش حكم');
    h += '<div class="lb-note">' + bits.map(esc).join(' · ') + '</div>';
  } else if (e.kind === 'delivery'){
    const st = delivStatus(e.row.status);
    h += '<div class="lb-sec">' + esc(lbSrcWord(e.src) || 'مفيش حكم') + '</div>';
    h += '<div class="lb-note">تسليم مش مربوط ببند في البلان · حالته: ' + esc(st.l) +
      ((e.row._file && e.row._file.name) ? ' · ' + esc(e.row._file.name) : '') + '</div>';
    const older = (e.versions || []).slice(1);
    if (older.length) h += '<div class="lb-sec">نسخ أقدم (' + older.length + ')</div>' + older.map(lbPartLine).join('');
    h += '<div class="lb-note"><button data-act="lb-open" data-dl="' + esc(e.row.id) + '">افتح الملف</button></div>';
  } else {
    const who = (e.person && e.person.name) ? e.person.name : '';
    h += '<div class="lb-sec">اتبعت في المحادثة' + (who ? ' — ' + esc(who) : '') + '</div>';
    h += '<div class="lb-note">' + esc(lbSrcWord(e.src) || 'مفيش حكم') + '</div>';
    h += '<div class="lb-note">الملف ده مش متسجل كتسليم على بند في البلان، فمكانه هنا عشان ما يضيعش.</div>';
    h += '<div class="lb-note"><button data-act="lb-openchat" data-msg="' + esc(e.id) + '">افتح الملف</button></div>';
  }
  h += '</div>';
  return h;
}
function lbCardHTML(e, showBrand){
  const st = lbStateMeta(e.state);
  const meta = [];
  const when = lbDate(e);
  if (when) meta.push('<span>' + esc(when) + '</span>');
  if (showBrand) meta.push('<span>' + esc(e.a.name || '') + '</span>');
  meta.push('<span>' + esc(lbKindWord(e)) + '</span>');
  if (e.kind === 'item' && Array.isArray(e.it.platforms) && e.it.platforms.length){
    meta.push('<span>' + esc(e.it.platforms.filter(Boolean).join(' · ')) + '</span>');
  }
  if (e.kind === 'chat') meta.push('<span>من المحادثة</span>');
  if (e.old) meta.push('<span>نسخة قديمة</span>');
  const word = lbPartsWord(e);
  if (word) meta.push('<span>' + esc(word) + '</span>');
  let h = '<div class="lb-card">';
  h += '<div class="lb-h"><b>' + esc(e.label) + '</b>' +
    '<em class="lb-st" style="color:' + st.c + ';border-color:' + st.c + '55;background:' + st.c + '1f">' + esc(st.l) + '</em></div>';
  h += '<div class="lb-m">' + meta.join('') + '</div>';
  if (e.title) h += '<div class="lb-t">' + esc(e.title) + '</div>';
  h += '<div class="lb-acts">';
  if (e.kind === 'chat') h += '<button class="lb-open" data-act="lb-openchat" data-msg="' + esc(e.id) + '">افتح الملف</button>';
  else if (e.kind === 'plan') h += '<button class="lb-open" data-act="lb-open" data-dl="' + esc(e.row.id) + '">افتح البلان</button>';
  else if (e.kind === 'delivery') h += '<button class="lb-open" data-act="lb-open" data-dl="' + esc(e.row.id) + '">افتح الملف</button>';
  else {
    /* The button reads the SAME gate the chips read. It used to take the raw pick, which falls back
       to a draft, so a card could say «مفيش كابشن» and offer «افتح كابشن» on the next line. Nothing
       is offered that the card does not say it has. */
    /* A caption that exists opens whether or not it has been sent yet; only a card with no caption
       at all offers nothing. The chip above says which of the two it is, so the two agree. */
    const p = (e.ready.visual && e.ready.pick.visual) || (e.ready.pick.content && lbCapsOf(e)[0]) || null;
    if (p) h += '<button class="lb-open" data-act="lb-open" data-dl="' + esc(p.id) + '">افتح ' + esc(dvPartLabel(p)) + '</button>';
  }
  h += '<button class="lb-more" data-act="lb-more" data-id="' + esc(e.id) + '">التفاصيل</button>';
  h += '</div>';
  h += lbDetailsHTML(e);
  h += '</div>';
  return h;
}
function viewLibrary(){
  const all = lbAllCached();
  /* العدد في الهيدر بيمشي مع التاب */
  const headN = LB.tab === 'deliv' ? all.deliv : all.total;
  const headL = LB.tab === 'deliv' ? 'تسليم في المكتبة' : 'حاجة في المكتبة';
  let h = '<div class="lb-top"><b>' + headN + ' ' + headL + '</b><span>· ' + all.accs.length + ' براند</span></div>';
  h += '<div class="lb-tabs">' +
    '<button class="lb-tab' + (LB.tab === 'deliv' ? '' : ' on') + '" data-act="lb-tab" data-id="all">كل الأعمال</button>' +
    '<button class="lb-tab' + (LB.tab === 'deliv' ? ' on' : '') + '" data-act="lb-tab" data-id="deliv">التسليمات</button>' +
  '</div>';
  if (LB.tab === 'deliv') return h + viewDeliv();

  const f = LB.f;
  const q = String(LB.q || '').trim().toLowerCase();
  const scoped = all.per.filter(function(x){ return !f.acc || x.a.id === f.acc; });
  const inScope = [];
  scoped.forEach(function(x){ x.entries.forEach(function(e){ inScope.push(e); }); });

  /* العدادات بتتحسب من نفس الليسته، مرة واحدة، وبعدين الفلترة بتشتغل عليها كلها مع بعض */
  const cnt = { states:{}, kinds:{}, people:{}, months:{} };
  inScope.forEach(function(e){
    cnt.states[e.state] = (cnt.states[e.state] || 0) + 1;
    const k = lbTypeKey(e); cnt.kinds[k] = (cnt.kinds[k] || 0) + 1;
    const p = lbPersonId(e); if (p) cnt.people[p] = (cnt.people[p] || 0) + 1;
    const m = lbMonthOf(e); if (m) cnt.months[m] = (cnt.months[m] || 0) + 1;
  });
  const on = function(map, k){ return !!(map && map[k]); };
  const anyState = Object.keys(f.states).length, anyKind = Object.keys(f.kinds).length,
        anyPerson = Object.keys(f.people).length, anyMonth = Object.keys(f.months).length;
  const shown = inScope.filter(function(e){
    if (f.acc && e.a.id !== f.acc) return false;
    if (anyState && !on(f.states, e.state)) return false;
    if (anyKind && !on(f.kinds, lbTypeKey(e))) return false;
    if (anyPerson && !on(f.people, lbPersonId(e))) return false;
    if (anyMonth && !on(f.months, lbMonthOf(e))) return false;
    if (q && !lbHit(lbHay(e), q)) return false;
    return true;
  });

  h += '<div class="lb-search"><input id="lb-q" value="' + esc(LB.q) + '" placeholder="دوّر: براند، موظف، «بوست 3»، اسم ملف، كلمة في البوست…" autocomplete="off"></div>';
  const chip = function(act, id, label, n, isOn){
    return '<button class="dv-chip' + (isOn ? ' on' : '') + '" data-act="' + act + '" data-id="' + esc(id) + '">' +
      esc(label) + (n != null ? '<i>' + n + '</i>' : '') + '</button>';
  };
  h += '<div class="dv-chips">' + chip('lb-acc', '', 'كل البراندات', inScope.length, !f.acc) +
    all.per.map(function(x){ return chip('lb-acc', x.a.id, x.a.name || 'بدون اسم', x.entries.length, f.acc === x.a.id); }).join('') + '</div>';
  h += '<div class="dv-chips">' +
    '<button class="dv-chip' + (anyState ? '' : ' on') + '" data-act="lb-clear-state" data-id="">كل الحالات<i>' + inScope.length + '</i></button>' +
    LB_STATE.map(function(s){ return chip('lb-state', s.k, s.l, cnt.states[s.k] || 0, on(f.states, s.k)); }).join('') + '</div>';
  const kinds = Object.keys(cnt.kinds).sort(function(a, b){ return (cnt.kinds[b] || 0) - (cnt.kinds[a] || 0); });
  if (kinds.length > 1){
    h += '<div class="dv-chips">' +
      '<button class="dv-chip' + (anyKind ? '' : ' on') + '" data-act="lb-clear-kind" data-id="">كل الأنواع</button>' +
      kinds.map(function(k){ return chip('lb-kind', k, LB_KIND_L[k] || k, cnt.kinds[k], on(f.kinds, k)); }).join('') + '</div>';
  }
  const months = Object.keys(cnt.months).sort().reverse();
  if (months.length > 1){
    h += '<div class="dv-chips">' +
      '<button class="dv-chip' + (anyMonth ? '' : ' on') + '" data-act="lb-clear-month" data-id="">كل الشهور</button>' +
      months.map(function(m){ return chip('lb-month', m, arMonth(m) + ' ', cnt.months[m], on(f.months, m)); }).join('') + '</div>';
  }
  const ppl = Object.keys(cnt.people);
  if (ppl.length > 1 && ppl.length <= 10){
    h += '<div class="dv-chips">' +
      '<button class="dv-chip' + (anyPerson ? '' : ' on') + '" data-act="lb-clear-person" data-id="">كل الفريق</button>' +
      ppl.map(function(pid){ const nm = (P(pid) || {}).name || pid; return chip('lb-person', pid, nm, cnt.people[pid], on(f.people, pid)); }).join('') + '</div>';
  }
  h += '<div class="lb-legend">الحالة جاية من كلامه: اللي قال عليه تمام أو ما اعترضش عليه معتمد، واللي طلب فيه تعديل «مطلوب تعديل»، واللي قال عليه وحش «مرفوض». ' +
    'الفلاتر بتشتغل مع بعض — براند + حالة + نوع + شهر + موظف، وكل واحدة بتضيّق على اللي قبلها.</div>';
  if (all.def) h += '<div class="lb-defnote">' + all.def + ' حاجة معتمدة افتراضي — مفيش كلام منه عليها في المحادثة.</div>';

  /* نفس حارس بورد التسليمات: الأعداد على الشاشة لازم تضيف لمجموع العناصر */
  try {
    const sum = LB_STATE.reduce(function(n, s){ return n + (cnt.states[s.k] || 0); }, 0);
    if (sum !== inScope.length){
      console.error('[lb] count mismatch', sum, inScope.length);
      h += '<div class="dv-bad">عدّادات مش متطابقة — ' + sum + ' ≠ ' + inScope.length + '</div>';
    }
  } catch(e){}

  if (!all.accs.length) return h + '<div class="empty"><b>مفيش براندات لسه</b>لما يبقى فيه عميل، كل اللي اتعمل له بيتجمع هنا — ويفضل موجود حتى لو اترفض.</div>';
  if (!all.total) return h + '<div class="empty"><b>المكتبة فاضية</b>مفيش حاجة اتعملت لسه. أول تصميم أو كابشن أو بلان بيتسجل هنا أوتوماتيك، وبيان معاه حالته.</div>';
  if (!shown.length){
    /* النتيجة الفاضية بتقول هو ضيّق إيه ويسيب له مخرج بكلمة */
    const bits = [];
    if (q) bits.push('بحث «' + esc(LB.q) + '»');
    if (f.acc){ const A2 = all.per.filter(function(x){ return x.a.id === f.acc; })[0]; bits.push('براند ' + esc((A2 && A2.a.name) || '')); }
    if (anyState) bits.push(Object.keys(f.states).map(function(k){ return lbStateMeta(k).l; }).join(' أو '));
    if (anyKind) bits.push(Object.keys(f.kinds).map(function(k){ return LB_KIND_L[k] || k; }).join(' أو '));
    if (anyMonth) bits.push(Object.keys(f.months).map(arMonth).join(' أو '));
    if (anyPerson) bits.push(Object.keys(f.people).map(function(p){ return (P(p) || {}).name || p; }).join(' أو '));
    return h + '<div class="empty"><b>مفيش حاجة بالفلتر ده</b>' +
      (bits.length ? 'ضايق على: ' + bits.join(' · ') + '. شيل واحدة منهم وهتلاقي حاجة.' : 'شيل الفلتر أو جرّب كلمة تانية.') +
      '<div style="margin-top:10px"><button class="lb-open" data-act="lb-clear-all">شيل كل الفلاتر</button></div></div>';
  }

  const showBrand = !f.acc;
  const order = ['changes', 'rejected', 'approved', 'wip'];
  scoped.forEach(function(x){
    const list = shown.filter(function(e){ return e.a.id === x.a.id; });
    if (!list.length) return;
    list.sort(function(A, B){
      if (String(B.date) !== String(A.date)) return String(B.date).localeCompare(String(A.date));
      const ka = order.indexOf(A.state), kb = order.indexOf(B.state);
      return (ka < 0 ? 9 : ka) - (kb < 0 ? 9 : kb);
    });
    h += '<div class="lb-grp"><b>' + esc(x.a.name || 'بدون اسم') + '</b><i></i><span>' + list.length + '</span></div>';
    list.forEach(function(e){ h += lbCardHTML(e, showBrand); });
    if (x.notMade && !anyState && !anyKind && !anyMonth && !anyPerson && !q)
      h += '<div class="lb-note">' + x.notMade + ' بند في بلان الشهر لسه ما اتعملش — مكانهم في التقارير، مش هنا.</div>';
  });
  return h;
}
/* بحث واحد، نفس اللي بورد التسليمات بيستخدمه */
function lbHit(hay, q){ return String(hay || '').toLowerCase().indexOf(q) >= 0; }
async function lbOpenChat(msgId){
  const hit = msgById(msgId);
  if (!hit || !hit.m || !hit.m.filePath){ toast('الملف مش موجود'); return; }
  try {
    const url = await delivSignedUrl(hit.m.filePath, 600);
    window.open(url, '_blank', 'noopener');
  } catch(e){ toast('مش قادر أفتح الملف'); }
}
/* الدخول للمكتبة من أي مكان: التاب بيتحدد قبل ما الدرج يفتح */
function openLibrary(tab){
  LB.tab = tab || 'all';
  openDrawer('library');
}

const DEPT_AR = { ops:'التشغيل', dev:'التطوير', sales:'المبيعات', accounts:'الحسابات', hr:'الموارد البشرية' };
function deptName(id){
  if (!id) return '';
  if (Array.isArray(DB.depts)){ const d = DB.depts.find(x => x && x.id === id); if (d && (d.name_ar || d.nameAr || d.name)) return d.name_ar || d.nameAr || d.name; }
  return DEPT_AR[id] || id;
}
/* exactly one person runs the company. Every other department manager is titled for their
   department, because two rows reading «مدير الشركة» makes him distrust the whole roster. */
function isCompanyManager(p){
  if (!p) return false;
  const ops = Array.isArray(DB.depts) ? DB.depts.find(d => d && d.id === 'ops') : null;
  if (ops && ops.manager_employee_id) return ops.manager_employee_id === p.id;
  return p.id === 'p-mj-mgr';
}
function personRoleLabel(p){
  const r = roleOf(p);
  const dept = deptName(p._dept);
  if (p.role === 'manager' && dept && !isCompanyManager(p)) return 'مدير ' + dept;
  return r.short || r.label || '';
}

/* THE ROW IS THE PERSON, NOT THE DESK.
   A person with no desk_id still exists, and saying «فاضي» next to their role told him the app
   had lost three of his team. Every employee appears; a missing desk is stated as a missing
   desk, in his language, and nobody is invited to name a role that someone already holds. */
function viewTeam(){
  const mine = isSuper() ? null : myPersonId();
  /* nothing read yet: say we are working on it, never «مفيش موظفين» */
  if (!DB.people.length && ROSTER.state === 'loading'){
    return '<div class="sec"><b>الفريق</b><span>بيتحمّل</span></div>' +
      '<div class="empty"><b>بنجهّب الفريق…</b>بنقرا أسماء الموظفين من السيرفر.</div>';
  }
  /* the live read has not landed but a previous one is saved: paint it, and say it is the saved copy */
  if (!DB.people.length && ROSTER.state !== 'loading'){
    const c = rosterLoad();
    if (c){
      const mins = Math.max(0, Math.round((Date.now() - c.at) / 60000));
      let h = '<div class="sec"><b>' + c.rows.length + ' موظف</b><span>آخر قائمة محفوظة' + (mins ? ' · من ' + mins + ' دقيقة' : '') + '</span></div>';
      c.rows.forEach(p => {
        const r = roleOf(p);
        const dept = DEPT_AR[p.dept] || p.dept || '';
        h += '<div class="card" data-act="person" data-id="' + esc(p.id) + '"><div class="hd">' +
          '<div class="av" data-pid="' + esc(p.id) + '" style="width:32px;height:32px;border-radius:50%;font-size:13px;background:linear-gradient(150deg,' + hexCss(r.color) + ',' + hexCss(r.color) + '99)">' + esc(String(p.name || '').charAt(0)) + '</div>' +
          '<b>' + esc(p.name) + '</b><i>' + esc(r.short || r.label) + '</i></div>' +
          '<p>' + (dept ? 'قسم ' + esc(dept) : '') + '</p></div>';
      });
      return h;
    }
  }
  const people = DB.people.slice().sort((a, b) => {
    const da = deptName(a._dept), db2 = deptName(b._dept);
    return da.localeCompare(db2) || String(a.name).localeCompare(String(b.name));
  }).filter(p => !mine || p.id === mine);
  let h = '';
  h += '<div class="sec"><b>' + people.length + ' موظف</b><span>' + (mine ? 'حسابك' : 'كل الفريق') + '</span></div>';
  if (!people.length){
    h += '<div class="empty"><b>مفيش موظفين لسه</b>لما الفريق يتسجل، كل واحد بيظهر هنا بمكتبه وقسمه.</div>';
    return h;
  }
  people.forEach(p => {
    const r = roleOf(p);
    const op = openTasks(p.id).length, lt = personTasks(p.id).filter(isLate).length;
    const dept = deptName(p._dept);
    /* the seat is the one the approved plan pins, because that is where the room puts him. His rows
       carry d-1..d-7 and d-s2, which are not seats, and reading those as «مكتبه لسه ما اتحددش» told him
       his own people had no desk while they were sitting at one. */
    const pin = DESKS.find(d => d.person === p.id);
    const seatId = pin ? pin.id : ((ORG.some(o => o.desk === p.deskId) || STATIONS.some(st => st.id === p.deskId)) ? p.deskId : '');
    const where = seatId ? (dept ? 'قسم ' + dept : '') : (dept ? 'قسم ' + dept + ' · مكتبه لسه ما اتحددش' : 'مكتبه لسه ما اتحددش');
    h += '<div class="card" data-act="person" data-id="' + p.id + '"><div class="hd">' +
      '<div class="av" data-pid="' + esc(p.id) + '" style="width:32px;height:32px;border-radius:50%;font-size:13px;background:linear-gradient(150deg,' + hexCss(r.color) + ',' + hexCss(r.color) + '99)">' + esc(String(p.name || '').charAt(0)) + '</div>' +
      '<b>' + esc(p.name) + '</b><i>' + esc(personRoleLabel(p)) + '</i></div>' +
      '<p>' + (where ? esc(where) + ' · ' : '') + op + ' مفتوح' + (lt ? ' · <span style="color:#ff9b91">' + lt + ' متأخر</span>' : '') + ' · ' + (p.chat.length ? 'فيه محادثة' : 'مفيش محادثة') + '</p></div>';
  });
  /* desks nobody sits at: these are genuinely free, and naming one is the right action there */
  /* A SLOT IS A ROLE, NOT A DESK ID. Matching on desk_id listed eight of his own people as
     «مكتب من غير حد» — مصطفى, دينا, ياسمين, عمر, كريم, زياد, هالة, سارة — and invited him to hire
     every one of those roles a second time. The role decides who holds a slot; a stored desk id
     only counts when it actually names that seat. A role with no holder is a real vacancy and
     stays one, which is what reception and the buffet are for. */
  const unseated = DB.people.slice();
  const occupant = (slot) => {
    let i = unseated.findIndex(p => p.deskId && p.deskId === slot.desk);
    if (i < 0) i = unseated.findIndex(p => String(p.role || '').trim() === slot.role);
    if (i < 0) return null;
    return unseated.splice(i, 1)[0];
  };
  const free = ORG.filter(slot => !occupant(slot));
  if (free.length && !mine){
    h += '<div class="sec" style="margin-top:12px"><b>' + free.length + ' مكتب من غير حد</b><span>تقدر تسمّي واحد فيهم</span></div>';
    free.forEach(slot => {
      const r = roleOf({ role: slot.role });
      h += '<div class="card" data-act="fillslot" data-desk="' + slot.desk + '" style="border-style:dashed;opacity:.92">' +
        '<div class="hd"><b style="color:#c9d8ea">مكتب · ' + esc(r.label || '') + '</b><i>من غير حد</i></div>' +
        '<p>مكتب فاضي فعلاً — اضغط لتسمية الموظف اللي هيقعد فيه.</p></div>';
    });
  }
  return h;
}
function viewTasks(){
  const all = scopedTasks().slice().sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || String(a.due || '').localeCompare(String(b.due || '')));
  let h = '<div class="sec"><b>' + all.length + ' تاسك</b><span>' + all.filter(t => t.status !== 'done').length + ' مفتوح</span></div>';
  if (!all.length) return h + '<div class="empty"><b>مفيش مهام لسه</b>أول تاسك بيتولد من محادثة مع موظف، أو من تاب المهام في ملفه.</div>';
  all.forEach(t => {
    const p = P(t.person), a = A(t.account), st = STATUS.find(s => s.k === t.status) || STATUS[0];
    h += '<div class="card" data-act="task" data-id="' + (p ? p.id : '') + '"><div class="hd"><b>' + esc(t.title) + '</b>' +
      '<i style="color:' + st.c + '">' + st.l + '</i></div><p>' + (p ? esc(p.name) : 'بدون موظف') + (a ? ' · ' + esc(a.name) : '') +
      ' · <span style="color:' + (isLate(t) ? '#ff9b91' : '#93a8c4') + '">' + fmtDay(t.due) + '</span></p></div>';
  });
  return h;
}
function viewClients(){
  let h = '';
  const accs = scopedAccounts();
  if (!accs.length) return '<div class="empty" style="margin-top:6px"><b>مفيش عملاء لسه</b>ضيف أول عميل، وبعده كل شغل المكتب بيتنسب له.</div>' +
    '<button class="btn" data-act="addclient" style="margin-top:8px">＋ ضيف أول عميل</button>';
  h += '<div class="sec"><b>' + accs.length + ' عميل</b><span>اضغط على العميل تفتح كارت البراند</span></div>';
  accs.forEach(a => {
    const tasks = DB.tasks.filter(t => t.account === a.id);
    const cols = (a.brand && a.brand.colors || []).filter(c => c.hex);
    h += '<div class="card" data-act="openacc" data-id="' + a.id + '"><div class="hd"><b>' + esc(a.name) + '</b><i>' + esc(a.status || '') + '</i></div>' +
      '<p>' + (a.platforms || []).join(' · ') + '</p>' +
      (baseLine(a) ? '<p style="margin-top:3px">' + esc(baseLine(a)) + '</p>' : '') +
      '<div class="kit">' + cols.map(c => '<span class="sw"><i style="background:' + c.hex + '"></i>' + esc(c.name || c.hex) + '</span>').join('') + '</div>' +
      '<p style="margin-top:7px">' + tasks.length + ' تاسك · بلان ' + planOf(a).length + ' بنود · ' +
      (linksCount(a) ? linksCount(a) + ' روابط · ' : '') +
      ((a.publish && a.publish.days && a.publish.days.length) ? 'نشر ' + a.publish.days.join(' و') : 'مفيش جدول نشر') + '</p>' + lastChg(a) + '</div>';
  });
  if (isSuper()) h += '<button class="btn ghost" data-act="addclient" style="margin-top:4px">＋ ضيف عميل جديد</button>';
  return h;
}
function viewAccount(){
  const a = A(curAcc);
  if (!a) return viewClients();
  const cols = (a.brand.colors || []);
  let h = '<div class="card"><div class="hd"><b style="font-size:15px">' + esc(a.name) + '</b><i>' + esc(a.status || '') + '</i></div>' +
    '<p>' + (a.platforms || []).join(' · ') + (a.fee ? ' · ' + a.fee + ' ج/شهر' : '') + '</p></div>';
  /* brand kit */
  h += '<div class="sec"><b>براند كيت</b><span>يتحط في كل طلب</span></div><div class="card">';
  h += '<div class="kit">' + cols.map(c => '<span class="sw"><i style="background:' + c.hex + '"></i>' + esc(c.name || '') + ' ' + esc(c.hex) + '</span>').join('') + '</div>';
  if (!kitEdit){
    h += '<div class="kv"><b>اللوجو</b><span>' + esc(a.brand.logo || '—') + '</span></div>';
    h += '<div class="kv"><b>نبرة الصوت</b><span>' + esc(a.brand.tone || '—') + '</span></div>';
    h += '<div class="kv"><b>المقاسات</b><span>' + esc(a.brand.sizes || '—') + '</span></div>';
    h += '<div class="kv"><b>المنصات</b><span>' + esc(a.brand.platforms || '—') + '</span></div>';
    h += '<button class="btn ghost sm" data-act="kit-edit" style="margin-top:9px">تعديل البراند كيت</button>';
  } else {
    cols.forEach((c, i) => {
      h += '<div class="row" style="margin-top:6px"><input data-cn="' + i + '" value="' + esc(c.name || '') + '" placeholder="اسم اللون" style="background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:8px;color:#fff;font-size:11px;padding:7px">' +
        '<input data-ch="' + i + '" value="' + esc(c.hex || '') + '" placeholder="#000000" style="max-width:96px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:8px;color:#fff;font-size:11px;padding:7px"></div>';
    });
    h += '<div class="field" style="margin-top:8px"><label>اللوجو</label><input id="bk-logo" value="' + esc(a.brand.logo || '') + '"></div>';
    h += '<div class="field"><label>نبرة الصوت</label><textarea id="bk-tone" rows="2">' + esc(a.brand.tone || '') + '</textarea></div>';
    h += '<div class="field"><label>المقاسات</label><textarea id="bk-sizes" rows="2">' + esc(a.brand.sizes || '') + '</textarea></div>';
    h += '<div class="field"><label>المنصات</label><input id="bk-plat" value="' + esc(a.brand.platforms || '') + '"></div>';
    h += '<button class="btn" data-act="kit-save">حفظ البراند كيت</button><button class="btn ghost" data-act="kit-cancel" style="margin-top:7px">إلغاء</button>';
  }
  h += '</div>';
  h += linksCardHTML(a);
  /* publishing schedule */
  h += '<div class="sec"><b>جدول النشر</b><span>أيام وساعة النشر</span></div><div class="card">';
  if (!pubEdit){
    h += '<div class="kv"><b>الأيام</b><span>' + ((a.publish.days || []).length ? a.publish.days.join(' · ') : 'مش محدد') + '</span></div>';
    h += '<div class="kv"><b>الساعة</b><span>' + esc(a.publish.time || '—') + '</span></div>';
    if (a.publish.note) h += '<div class="kv"><b>ملاحظة</b><span>' + esc(a.publish.note) + '</span></div>';
    h += '<button class="btn ghost sm" data-act="pub-edit" style="margin-top:9px">تعديل جدول النشر</button>';
  } else {
    h += '<div class="chips" id="pub-days">' + DAYS.map(d => '<button class="chip' + ((a.publish.days || []).indexOf(d) >= 0 ? ' on' : '') + '" data-day="' + d + '">' + d + '</button>').join('') + '</div>';
    h += '<div class="field" style="margin-top:8px"><label>الساعة</label><input id="pub-time" value="' + esc(a.publish.time || '') + '" placeholder="مثال: 8 مساءً"></div>';
    h += '<div class="field"><label>ملاحظة</label><input id="pub-note" value="' + esc(a.publish.note || '') + '"></div>';
    h += '<button class="btn" data-act="pub-save">حفظ جدول النشر</button>';
  }
  h += '</div>';
  /* targets · editable by manager / super admin, readable by everyone in scope */
  const items = planOf(a), canEdit = canEditPlan();
  h += '<div class="sec"><b>أهداف الشهر</b><span>' + (canEdit ? 'الهدف / اللي اتعمل' : 'للقراءة فقط') + '</span></div><div class="card">';
  h += '<div class="plan-row" style="opacity:.62;font-size:10px;margin-bottom:3px"><span>البند</span>' +
       '<b style="width:52px;text-align:center;font-weight:700">الهدف</b>' +
       '<b style="width:52px;text-align:center;font-weight:700">اتعمل</b>' +
       '<span style="width:43px"></span></div>';
  items.forEach((i, idx) => {
    const unit = i.k === 'ads' ? ' <small style="opacity:.7;font-size:9px">ج.م</small>' : '';
    if (canEdit){
      h += '<div class="plan-row"><span>' + esc(i.l) + unit + '</span>' +
        '<input data-pt="' + idx + '" type="number" value="' + i.t + '" style="width:52px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:7px;color:#fff;font-size:11px;padding:5px;text-align:center">' +
        '<input data-pd="' + idx + '" type="number" value="' + i.d + '" style="width:52px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:7px;color:#fff;font-size:11px;padding:5px;text-align:center">' +
        '<button data-act="plan-save" data-i="' + idx + '" style="width:auto;padding:0 9px;font-size:10px">حفظ</button></div>';
    } else {
      h += '<div class="plan-row"><span>' + esc(i.l) + unit + '</span>' +
        '<b style="width:52px;text-align:center;font-weight:700">' + i.t + '</b>' +
        '<b style="width:52px;text-align:center;font-weight:700;color:#2fbf71">' + i.d + '</b>' +
        '<span style="width:43px"></span></div>';
    }
  });
  const cnt = items.filter(i => i.k !== 'ads');
  const totT = cnt.reduce((s2, i) => s2 + (i.t || 0), 0);
  const totD = cnt.reduce((s2, i) => s2 + (i.d || 0), 0);
  const pct = totT ? Math.min(100, Math.round(totD / totT * 100)) : 0;
  const ads = items.find(i => i.k === 'ads');
  h += '<div class="bar"><i style="width:' + pct + '%"></i></div><p>' + pct + '% · ' + totD + ' من ' + totT +
       (ads ? ' · إعلانات ' + (ads.d || 0) + ' من ' + (ads.t || 0) + ' ج.م' : '') + '</p></div>';
  h += '<button class="btn ghost" data-act="back-clients">رجوع للعملاء</button>';
  return h;
}
/* ===== deliveries v2 — the work is the card =====
   Rules this block keeps:
   - nothing is drawn that a row does not say. No status is invented: an unknown status shows
     its own word, never a label borrowed from another state.
   - the file is shown from a short-lived signed URL minted on read, parsed out of the row's
     stored link. The stored link stays the fallback and is what a message to the client uses.
   - a text deliverable never looks like a design. It gets a paper card with its own copy visible
     and a tag that says so.
   - the app never claims a send. The share button opens the phone's share sheet or copies the
     message; he taps send himself. */
TYPES.content = 'محتوى';

const DV_URL_CACHE = new Map();   /* path -> {url, exp} */
const DV_TXT_CACHE = new Map();   /* path -> text */

function delivStoragePath(link){
  const m = String(link || '').match(/\/storage\/v1\/object\/(?:sign|public|authenticated)\/office-files\/([^?]+)/);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch(e){ return m[1]; }
}
/* The design's path can live in two places: inside the delivery's data.current.file_path (which the app turns
   into a link) or on the row's own file_path column, which is a bare object path like
   «<uid>/majaal-collage-v2-53ed430c.png». Both are valid; the card must not give up on one because the other is empty. */
function delivPathOf(link, ownPath){
  const fromLink = delivStoragePath(link);
  if (fromLink) return fromLink;
  let raw = String(ownPath || '').trim();
  if (!raw) return '';
  const m = raw.match(/\/office-files\/([^?]+)/);
  if (m) raw = m[1];
  try { raw = decodeURIComponent(raw); } catch(e){}
  raw = raw.replace(/^\/+/, '');
  return /^[A-Za-z0-9._\/-]+$/.test(raw) ? raw : '';
}
function delivFileName(link){
  const p = delivStoragePath(link);
  return p ? (p.split('/').pop() || '') : '';
}
function delivFileKind(link){
  const n = delivFileName(link).toLowerCase();
  if (/\.(png|jpe?g|webp|gif|avif|bmp)$/.test(n)) return 'image';
  if (/\.(mp4|webm|mov|m4v|ogv)$/.test(n)) return 'video';
  if (/\.(txt|md|csv|json)$/.test(n)) return 'text';
  if (/\.pdf$/.test(n)) return 'pdf';
  if (!n) return String(link || '') ? 'other' : 'none';
  return 'other';
}
function delivTypeLabel(d){
  const k = String(d.type || '');
  return TYPES[k] || k || 'بدون نوع';
}

/* a gate line is only read out of a note that is actually a gate report */
function delivGate(note){
  const n = String(note || '');
  if (!n) return null;
  if (!/بواب|عدّت|عدت|gate|رجع|مرفوض/i.test(n)) return null;
  const back = n.match(/(?:^|\n)\s*(?:رجع|مرتجع|مرفوض)\s*[:：]?\s*([^\n.]{0,70})/);
  if (back) return { ok:false, text:'رجع: ' + back[1].trim() };
  const m = n.match(/(\d+)\s*من\s*(\d+)/) || n.match(/(\d+)\s*\/\s*(\d+)/);
  if (m) return { ok:true, text:'عدّى ' + m[1] + '/' + m[2] };
  return null;
}

async function delivSignedUrl(path, secs){
  const life = secs || 600, now = Date.now();
  const hit = DV_URL_CACHE.get(path);
  if (hit && hit.exp - 30000 > now) return hit.url;
  const r = await SB.storage.from(CHAT_BUCKET).createSignedUrl(path, life);
  if (r && r.error) throw new Error(r.error.message || 'signed url failed');
  const url = (r && r.data && r.data.signedUrl) || (r && r.signedUrl) || '';
  if (!url) throw new Error('signed url failed');
  DV_URL_CACHE.set(path, { url:url, exp: now + life * 1000 });
  return url;
}
async function delivTextOf(path){
  if (DV_TXT_CACHE.has(path)) return DV_TXT_CACHE.get(path);
  const url = await delivSignedUrl(path, 600);
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const t = await res.text();
  DV_TXT_CACHE.set(path, t);
  return t;
}

/* ---- media, minted per card after the list is in the DOM ---- */
function delivMediaHTML(d){
  const kind = delivFileKind(d.link || (d._file && d._file.path) || ''), path = delivPathOf(d.link, d._file && d._file.path);
  const hit = path ? DV_URL_CACHE.get(path) : null;
  if (kind === 'image' && path && hit && hit.exp - 60000 > Date.now()){
    /* already minted once this session: draw it now, synchronously. A drawer re-render used to
       replace the <img> with a fresh placeholder and the picture vanished until the next mint. */
    return '<button class="dv-media" data-act="dv-open" data-dl="' + esc(d.id) + '">' +
      '<img src="' + esc(hit.url) + '" alt=""></button>';
  }
  if (!String(d.link || '').trim()) return '<div class="dv-none">مفيش ملف لسه</div>';
  if (kind === 'image' && path)
    return '<button class="dv-media" data-act="dv-open" data-dl="' + esc(d.id) + '">' +
      '<span class="dv-loading">بيحمّل الصورة…</span>' +
      '<img data-dvimg="' + esc(path) + '" alt="" style="display:none"></button>';
  if (kind === 'video' && path)
    return '<div class="dv-media"><span class="dv-loading">بيحمّل الفيديو…</span>' +
      '<video data-dvvid="' + esc(path) + '" controls playsinline preload="metadata" style="display:none"></video></div>';
  if (kind === 'text' && path)
    return '<div class="dv-paper"><span class="dv-tag">نص — مش تصميم</span>' +
      '<pre data-dvtext="' + esc(path) + '">…</pre>' +
      '<button class="dv-open" data-act="dv-open" data-dl="' + esc(d.id) + '">افتح النص كامل</button></div>';
  if (kind === 'pdf')
    return '<button class="dv-media" data-act="dv-open" data-dl="' + esc(d.id) + '">' +
      '<span class="dv-loading">PDF · اضغط تفتحه</span></button>';
  return '<button class="dv-media" data-act="dv-open" data-dl="' + esc(d.id) + '">' +
    '<span class="dv-loading">ملف · اضغط تفتحه</span></button>';
}

function delivPrimaryHTML(d){
  const k = String(d.status || '');
  /* three states, as decided: draft failed the gate, ready is his to send, sent is gone.
     A draft gets no primary button at all, because there is no honest next step for him to
     press here — the card says it did not pass the gate and stops. */
  if (k === 'draft')
    return '<div class="dv-sent" style="color:#8fa3bc;border-color:rgba(255,255,255,.18)">مسودة — لسه ما عدّتش البوابة</div>';
  if (k === 'review')
    return '<div class="dv-sent" style="color:#a99cf8;border-color:rgba(123,108,246,.45)">مراجعة — مستنية قراره</div>';
  if (k === 'approved' || k === 'ready')
    return '<button class="dv-main share" data-act="dv-share" data-dl="' + esc(d.id) + '">ابعت للعميل</button>';
  if (k === 'rejected')
    return '<div class="dv-sent" style="color:#ff9b91;border-color:rgba(255,107,107,.45)">مرفوض — مش هينبعث</div>';
  if (k === 'sent') return '<div class="dv-sent">اتبعت للعميل</div>';
  return '';
}

function delivCard(d){
  const st = delivStatus(d.status), a = A(d.accountId), p = P(d.personId);
  const gate = delivGate(d.note);
  const when = d.date ? String(d.date).split('-').reverse().join('/') : '';
  let h = '<div class="dv-card" data-dv="' + esc(d.id) + '">';
  h += '<span class="dv-state" style="color:' + st.c + '">' + esc(st.l) + '</span>';
  h += delivMediaHTML(d);
  h += '<div class="dv-h"><b>' + esc(d.title || 'تسليم بدون عنوان') + '</b></div>';
  h += '<div class="dv-meta">' +
    '<span>' + esc(a ? a.name : 'بدون عميل') + '</span>' +
    '<span>' + esc(p ? p.name : '—') + '</span>' +
    (when ? '<span>' + esc(when) + '</span>' : '') +
    '<span>' + esc(delivTypeLabel(d)) + '</span></div>';
  if (gate) h += '<div class="dv-gate ' + (gate.ok ? 'ok' : 'bad') + '">' + (gate.ok ? '✓ ' : '✕ ') + esc(gate.text) + '</div>';
  h += '<div class="dv-acts">' + delivPrimaryHTML(d) +
    '<button class="dv-more-btn" data-act="dv-more" data-dl="' + esc(d.id) + '">⋯</button></div>';
  h += '<div class="dv-detail hide" id="dvm-' + esc(d.id) + '">' +
    '<label class="dl">ملاحظة التسليم (بتتحفظ)</label>' +
    '<textarea data-dlnote="' + esc(d.id) + '" rows="3">' + esc(d.note || '') + '</textarea>' +
    (d.note && d.note.length > 60 ? '<p>' + esc(d.note) + '</p>' : '') +
    (d.link ? '<button class="dv-open" data-act="dv-open" data-dl="' + esc(d.id) + '">افتح الملف من التخزين</button>' : '') +
    '<div class="dv-ladder">' + DELIV.map(s =>
      '<button data-act="dstat" data-dl="' + esc(d.id) + '" data-k="' + esc(s.k) + '"' +
      (String(d.status) === s.k ? ' class="cur" style="color:' + s.c + '"' : '') + '>' + esc(s.l) + '</button>').join('') +
    '</div></div>';
  h += '</div>';
  return h;
}

/* ===== deliveries v3 — the item is the post, the rows are its parts =====
   Shape read from the live table, not assumed:
     deliveries.task_id  →  tasks.data.planId  →  clients.data.contentPlan.items[].id
   The item holds the identity: type (post|story|reel|report), no, date, platforms.
   The rows hold the parts: design, video, content — each one file and one link.
   Nothing here is stored: completeness and post status are derived on every render,
   the newest READY part of each kind wins, and a rejected draft is history underneath. */

const DV_ITEM_KIND = { post:'بوست', story:'ستوري', reel:'ريل', report:'تقرير' };
const DV_KIND_ORDER = ['post', 'story', 'reel', 'report'];

let dvQ = '', dvKind = '';
/* The board opens on «الكل» and shows everything: nothing is hidden until he narrows it.
   «جاهز» and «ناقص» are separate chips and neither is selected on open. dvDone remembers what
   the caption check found. */
let dvState = 'all';                 /* 'all' | 'ready' | 'incomplete' */
const dvDone = new Map();
const DV_RERENDERED = new Set();   /* an item may cause at most one re-render, ever */

/* the part's kind is read from the file's own mime when there is one, because type is the
   part kind and 'plan' is its own kind, not a design and not a caption */
function dvPartKind(p){
  const mime = String((p && p._file && p._file.mime) || '');
  if (/pdf/i.test(mime)) return 'pdf';
  if (/^image\//i.test(mime)) return 'image';
  if (/^video\//i.test(mime)) return 'video';
  if (/^text\//i.test(mime)) return 'text';
  const t = String((p && p.type) || '').toLowerCase();
  if (t === 'design') return 'image';
  if (t === 'video') return 'video';
  if (t === 'content') return 'text';
  if (t === 'plan') return 'pdf';
  const f = delivFileKind(p && p.link);
  if (f === 'image') return 'image';
  if (f === 'video') return 'video';
  if (f === 'text') return 'text';
  if (f === 'pdf') return 'pdf';
  return 'other';
}
const DV_KIND_LABEL = { image:'تصميم', video:'فيديو', text:'كابشن', pdf:'PDF', other:'ملف' };
function dvPartLabel(p){ return DV_KIND_LABEL[dvPartKind(p)] || 'ملف'; }
function dvIsPlan(p){ return String(p && p.type) === 'plan' || dvPartKind(p) === 'pdf'; }
function dvHit(hay, q){ return String(hay || '').toLowerCase().indexOf(q) >= 0; }

function dvItemKind(it){
  const k = String((it && it.type) || '').toLowerCase();
  return DV_ITEM_KIND[k] || 'عنصر';
}
function dvItemLabel(it){
  const no = (it && it.no !== null && it.no !== undefined && String(it.no) !== '') ? String(it.no) : null;
  return dvItemKind(it) + ' ' + (no === null ? '—' : no);
}
function dvClientItems(a){
  const cp = a && a.contentPlan;
  if (!cp) return [];
  const arr = Array.isArray(cp.items) ? cp.items : (cp.items && typeof cp.items === 'object' ? Object.values(cp.items) : []);
  return (arr || []).filter(Boolean);
}
function dvPartsOfItem(it){
  const tasks = (DB.tasks || []).filter(t => t && t.planId === it.id);
  const ids = tasks.map(t => t.id);
  const parts = (DB.deliveries || []).filter(d => d && ids.indexOf(d.taskId) >= 0);
  return { tasks: tasks, parts: parts };
}
function dvKindOfPart(p){
  const t = String((p && p.type) || '').toLowerCase();
  if (t === 'design' || t === 'video') return 'visual';
  if (t === 'content') return 'content';
  const f = delivFileKind(p && p.link);
  if (f === 'image' || f === 'video') return 'visual';
  if (f === 'text') return 'content';
  return 'other';
}
/* newest ready part of each kind; drafts never count as a part, they are history */
function dvPick(parts){
  const OK = ['ready', 'approved', 'sent'];
  const ready = parts.filter(p => OK.indexOf(String(p.status)) >= 0);
  /* a rejected part is never the part: it is history, with the reason, so he can see what was
     turned down without the bundle pretending the post is half built */
  const byKind = k => ready
    .filter(p => dvKindOfPart(p) === k)
    .sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')) || String(y.id).localeCompare(String(x.id)))[0] || null;
  let visual = byKind('visual'), content = byKind('content');
  /* if nothing is ready, show the newest part of that kind anyway, flagged by its own status:
     a rejected design is exactly what he needs to look at to decide what happens next, and
     «مفيش تصميم» on a post that has a design is a lie. */
  if (!visual){
    const anyVisual = parts.filter(p => dvKindOfPart(p) === 'visual')
      .sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')))[0];
    if (anyVisual) visual = anyVisual;
  }
  if (!content){
    const anyContent = parts.filter(p => dvKindOfPart(p) === 'content')
      .sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')))[0];
    if (anyContent) content = anyContent;
  }
  const used = [visual, content].filter(Boolean).map(p => p.id);
  return {
    visual: visual, content: content,
    history: parts.filter(p => used.indexOf(p.id) < 0)
  };
}

/* ---- completeness, computed every render ---- */
function dvCaptionChecks(text){
  const t = String(text || '');
  return {
    hasText: !!t.trim(),
    hashtags: /(^|\s)#[^\s#]+/.test(t),
    emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t)
  };
}
async function dvComplete(it, pick){
  const SENDABLE = ['ready', 'approved', 'sent'];
  const visualOk = !!(pick.visual && SENDABLE.indexOf(String(pick.visual.status)) >= 0);
  const captionOk = !!(pick.content && SENDABLE.indexOf(String(pick.content.status)) >= 0);
  const out = { visual: visualOk, caption: captionOk, hashtags: false, emoji: false, text: '' };
  if (pick.content && delivStoragePath(pick.content.link)){
    try {
      const t = await delivTextOf(delivStoragePath(pick.content.link));
      out.text = t;
      const c = dvCaptionChecks(t);
      out.hashtags = c.hashtags; out.emoji = c.emoji;
    } catch(e){ out.textErr = (e && e.message) || 'مش قادر أقرا الكابشن'; }
  }
  out.missing = [];
  /* a design he rejected is not a design that counts: the post is not complete because a
     rejected file happens to exist */
  if (!out.visual) out.missing.push(pick.visual ? ('تصميم معتمد (المعروض ' + delivStatus(pick.visual.status).l + ')') : 'التصميم');
  if (!out.caption) out.missing.push(pick.content ? 'كابشن معتمد' : 'الكابشن');
  if (out.caption && !out.textErr && !out.hashtags) out.missing.push('الهاشتاجات');
  out.done = out.missing.length === 0;
  return out;
}

/* ---- one bundle ---- */
function dvBundleHTML(a, it){
  const pick = dvPartsOfItem(it);
  const chosen = dvPick(pick.parts);
  const label = dvItemLabel(it);
  const when = it.date ? String(it.date).split('-').reverse().join('/') : '';
  const plats = Array.isArray(it.platforms) ? it.platforms.filter(Boolean) : [];
  let h = '<div class="dv-bundle" data-item="' + esc(it.id) + '">';
  h += '<div class="dv-bh"><b>' + esc(label) + '</b><span>' + esc(when) + '</span></div>';
  if (plats.length) h += '<div class="dv-meta">' + plats.map(p => '<span>' + esc(p) + '</span>').join('') + '</div>';

  if (!pick.parts.length){
    h += '<div class="dv-none">مفيش حاجة اتعملت على العنصر ده لسه</div>';
    h += '</div>';
    return h;
  }

  /* the visual, or an honest hole */
  if (chosen.visual){
    const vst = delivStatus(chosen.visual.status);
    h += delivMediaHTML(chosen.visual);
    if (String(chosen.visual.status) !== 'ready' && String(chosen.visual.status) !== 'approved'){
      h += '<div class="dv-gate bad" style="margin-top:-4px">النسخة المعروضة: ' + esc(vst.l) + '</div>';
    }
  }
  else h += '<div class="dv-none">مفيش تصميم أو فيديو لسه</div>';

  /* the caption, readable, marked as copy */
  if (chosen.content){
    const path = delivStoragePath(chosen.content.link);
    h += '<div class="dv-paper"><span class="dv-tag">الكابشن</span>' +
      '<pre data-dvtext="' + esc(path) + '">…</pre>' +
      '<button class="dv-open" data-act="dv-open" data-dl="' + esc(chosen.content.id) + '">افتح نص الكابشن</button></div>';
  } else {
    h += '<div class="dv-none">مفيش كابشن لسه</div>';
  }

  /* completeness, filled in after the caption is read */
  h += '<div class="dv-done" data-dvdone="' + esc(it.id) + '">بيتأكد إن العنصر كامل…</div>';

  /* the two buttons, each honest about what it can do */
  h += '<div class="dv-acts">' +
    '<button class="dv-main share" data-act="dv-share-item" data-item="' + esc(it.id) + '">ابعت للعميل</button>' +
    '<button class="dv-more-btn" data-act="dv-how" data-item="' + esc(it.id) + '">؟</button>' +
    '</div>';
  h += '<div class="dv-sched">الجدولة محتاجة خانة وقت على العنصر، ولسه مش موجودة في الداتا — مش هزقّها بنفسي</div>';

  /* history: everything that is not the chosen part, clearly marked */
  if (chosen.history.length){
    h += '<div class="dv-detail" style="display:block">';
    h += '<div class="dv-hist-h">أجزاء تانية على العنصر ده (' + chosen.history.length + ')</div>';
    chosen.history.forEach(p => {
      const st = delivStatus(p.status), g = delivGate(p.note);
      h += '<div class="dv-hist"><b>' + esc(delivTypeLabel(p)) + '</b>' +
        '<em style="color:' + st.c + '">' + esc(st.l) + '</em>' +
        (g ? '<span class="dv-gate ' + (g.ok ? 'ok' : 'bad') + '" style="margin-top:4px">' + (g.ok ? '✓ ' : '✕ ') + esc(g.text) + '</span>' : '') +
        '<button class="dv-open" data-act="dv-open" data-dl="' + esc(p.id) + '">افتح الملف</button></div>';
    });
    h += '</div>';
  }
  h += '</div>';
  return h;
}

function dvPartCard(a, p){
  const st = delivStatus(p.status), k = dvPartKind(p);
  const when = p.date ? String(p.date).split('-').reverse().join('/') : '';
  let h = '<div class="dv-part">';
  h += '<div class="dv-ph"><b>' + esc(p.title || dvPartLabel(p)) + '</b><em style="color:' + st.c + '">' + esc(st.l) + '</em></div>';
  h += '<div class="dv-meta"><span>' + esc(a ? a.name : 'بدون عميل') + '</span><span>' + esc(dvPartLabel(p)) + '</span>' +
    (when ? '<span>' + esc(when) + '</span>' : '') + (p._file && p._file.name ? '<span>' + esc(p._file.name) + '</span>' : '') + '</div>';
  if (k === 'image' && delivPathOf(p.link, p._file && p._file.path)) h += '<button class="dv-media" data-act="dv-open" data-dl="' + esc(p.id) + '"><span class="dv-loading">اضغط تشوف التصميم</span></button>';
  if (k === 'text' && delivPathOf(p.link, p._file && p._file.path)) h += '<div class="dv-paper"><span class="dv-tag">نص — مش تصميم</span><pre data-dvtext="' + esc(delivPathOf(p.link, p._file && p._file.path)) + '">…</pre></div>';
  h += '<button class="dv-open" data-act="dv-open" data-dl="' + esc(p.id) + '">افتح الملف</button>';
  h += '</div>';
  return h;
}
function dvPlanCard(a, p){
  const st = delivStatus(p.status);
  /* the current file is the row's top-level file_* columns plus data.pages. versions is
     history, oldest first, and is never read here. */
  const pages = (p.data && p.data.pages) || p.pages || null;
  const when = p.date ? String(p.date).split('-').reverse().join('/') : '';
  const bytes = (p._file && p._file.size) || 0;
  /* decimal, the way a phone's file browser reports it: 1,285,225 bytes reads 1.3 م.ب */
  const size = bytes ? (bytes >= 1000000 ? (bytes / 1000000).toFixed(1) + ' م.ب' : Math.round(bytes / 1000) + ' ك.ب') : '';
  let h = '<div class="dv-bundle dv-plan">';
  h += '<div class="dv-bh"><b>' + esc(p.title || 'البلان') + '</b><span>' + esc(when) + '</span></div>';
  h += '<div class="dv-meta"><span>' + esc(a ? a.name : '') + '</span><span>PDF</span>' +
    (pages ? '<span>' + pages + ' صفحات</span>' : '') + (size ? '<span>' + esc(size) + '</span>' : '') +
    '<span style="color:' + st.c + '">' + esc(st.l) + '</span></div>';
  h += '<div class="dv-pdf">ملف PDF — بيتفتح على الموبايل من اللينك الموقّع</div>';
  h += '<div class="dv-acts"><button class="dv-main share" data-act="dv-open" data-dl="' + esc(p.id) + '">افتح البلان</button></div>';
  h += '</div>';
  return h;
}

function viewDeliv(){
  const acc = delivFilter.acc || '';
  const q = String(dvQ || '').trim().toLowerCase();
  const accts = scopedAccounts();
  const all = DB.deliveries || [];
  const shownAccs = acc ? accts.filter(a => a.id === acc) : accts;

  const plansOf = a => all.filter(d => d && d.accountId === a.id && dvIsPlan(d));
  const itemsOf = a => dvClientItems(a).map(it => ({ it: it, pick: dvPartsOfItem(it) })).filter(x => x.pick.parts.length);

  const hasKind = (x, k) => {
    if (!k) return true;
    if (k === 'pdf') return false;                       /* a plan is its own card, never a post */
    if (k === 'image' || k === 'video'){
      const v = dvPick(x.pick.parts).visual; if (!v) return false;
      const isVid = dvPartKind(v) === 'video';
      return k === 'video' ? isVid : !isVid;
    }
    if (k === 'text') return !!dvPick(x.pick.parts).content;
    return true;
  };
  const isFinished = x => {
    const SEND = ['ready', 'approved', 'sent'];
    const picked = dvPick(x.pick.parts);          /* x.pick is the parts bag, not the chosen parts */
    const v = picked.visual, c = picked.content;
    const vOk = !!(v && SEND.indexOf(String(v.status)) >= 0);
    const cOk = !!(c && SEND.indexOf(String(c.status)) >= 0);
    if (!vOk || !cOk) return false;
    return dvDone.has(x.it.id) ? dvDone.get(x.it.id) : true;
  };
  /* the state chips narrow the board; a plan card is a finished deliverable, so it belongs to
     الكل and to جاهز, never to ناقص */
  const dvItemVisible = x => dvState === 'all' ? true : dvState === 'ready' ? isFinished(x) : !isFinished(x);
  const plansShown = () => dvState !== 'incomplete';
  const hayItem = (a, x) => [a && a.name, dvItemLabel(x.it), x.it.title,
    x.pick.parts.map(p => p.title).join(' '), x.pick.parts.map(p => p.note).join(' '),
    x.pick.parts.map(p => (p._file || {}).name).join(' ')].join(' ');
  const hayPlan = (a, p) => [a && a.name, p.title, p.note, (p._file || {}).name, 'PDF', 'بلان'].join(' ');

  /* ONE grouped array, and every number on the screen is counted from it. The old chips counted
     delivery rows for kinds and plan items for totals, which is how «الكل 3» sat beside «تصميم 4». */
  /* ONE pass, ONE array. Everything the screen says about numbers is a length of what this
     produced: the cards are drawn from build.groups, الكل is build.total, each kind chip is
     build.kinds[k], the client chips are build.byAcc, and جاهز / ناقص are build.ready and
     build.incomplete. Nothing below computes a number of its own. */
  const build = (function(){
    const kinds = { image:0, video:0, text:0, pdf:0 };
    let ready = 0, incomplete = 0, inScope = 0, total = 0;
    const byAcc = {};
    const groups = shownAccs.map(a => {
      const allPlans = plansOf(a).filter(p => !q || dvHit(hayPlan(a, p), q));
      const allItems = itemsOf(a).filter(x => !q || dvHit(hayItem(a, x), q));
      inScope += allItems.length + allPlans.length;
      allItems.forEach(x => { if (isFinished(x)) ready++; else incomplete++; });
      ready += allPlans.length;                     /* a plan is a finished deliverable */
      const visItems = allItems.filter(dvItemVisible);
      visItems.forEach(x => { ['image','video','text'].forEach(k => { if (hasKind(x, k)) kinds[k]++; }); });
      const plans = plansShown() ? allPlans : [];
      kinds.pdf += plans.length;
      const items = visItems.filter(x => hasKind(x, dvKind));
      total += plans.length + items.length;
      byAcc[a.id] = plans.length + items.length;
      return { a: a, plans: plans, items: items };
    });
    return { kinds: kinds, ready: ready, incomplete: incomplete, inScope: inScope, total: total, byAcc: byAcc, groups: groups };
  })();

  const visibleTotal = build.total;
  const finishedCount = build.ready;
  const unfinishedCount = build.incomplete;
  const onScreen = build.total;
  let h = '<div class="dv-top"><b>' + onScreen + ' في الشاشة</b>' +
    '<span>· ' + finishedCount + ' جاهز · ' + unfinishedCount + ' لسه مش جاهزين</span></div>';
  h += '<div class="dv-search"><input id="dv-q" value="' + esc(dvQ) + '" placeholder="دوّر: اسم عميل، «بوست 3»، PDF…" autocomplete="off"></div>';
  h += '<div class="dv-search-note">البحث بيدوّر في اسم العميل، ورقم العنصر وعنوانه، وعنوان الجزء وملاحظته واسم الملف. مش بيدوّر جوه نص الكابشن — الكابشن ملف في التخزين ومش مفهرس.</div>';
  h += '<div class="dv-chips">' + ['', 'image', 'video', 'text', 'pdf'].map(k =>
    '<button class="dv-chip' + (dvKind === k ? ' on' : '') + '" data-act="dv-kind" data-id="' + k + '">' +
    (k ? DV_KIND_LABEL[k] : 'الكل') + '<i>' + (k === '' ? build.total : build.kinds[k]) + '</i></button>').join('') +
    '<button class="dv-chip' + (dvState === 'ready' ? ' on' : '') + '" data-act="dv-state" data-id="ready">جاهز<i>' + finishedCount + '</i></button>' +
    '<button class="dv-chip' + (dvState === 'incomplete' ? ' on' : '') + '" data-act="dv-state" data-id="incomplete">ناقص<i>' + unfinishedCount + '</i></button></div>';
  h += '<div class="dv-chips">' +
    '<button class="dv-chip' + (acc ? '' : ' on') + '" data-act="dv-acc" data-id="">كل العملاء<i>' + build.total + '</i></button>' +
    accts.map(a => '<button class="dv-chip' + (acc === a.id ? ' on' : '') + '" data-act="dv-acc" data-id="' + esc(a.id) + '">' +
      esc(a.name) + '<i>' + (build.byAcc[a.id] || 0) + '</i></button>').join('') + '</div>';

  /* guard, three parts, all read off the same build: الكل equals the cards drawn, no kind chip
     promises more than الكل while no kind is selected, and جاهز + ناقص add up to everything in
     scope. A failure is loud on the screen and readable from the DOM. */
  try {
    const kindMax = dvKind ? 0 : Math.max(build.kinds.image, build.kinds.video, build.kinds.text, build.kinds.pdf);
    const bad = [];
    if (kindMax > build.total) bad.push('نوع ' + kindMax + ' > الكل ' + build.total);
    if (build.ready + build.incomplete !== build.inScope) bad.push('جاهز ' + build.ready + ' + ناقص ' + build.incomplete + ' ≠ ' + build.inScope);
    if (bad.length){
      console.error('[dv] count mismatch', bad);
      h = '<div class="dv-bad">عدّادات مش متطابقة — ' + esc(bad.join(' · ')) + '</div>' + h;
      document.body.setAttribute('data-dv-count-bad', '1');
    } else {
      document.body.removeAttribute('data-dv-count-bad');
    }
  } catch(e){}

  if (!accts.length) return h + '<div class="empty"><b>مفيش عملاء لسه</b>لما يبقى فيه عميل وخطة، العناصر بتبان هنا.</div>';
  if (!visibleTotal) return h + '<div class="empty"><b>مفيش حاجة بالبحث ده</b>جرّب كلمة تانية، أو شيل الفلتر.</div>';

  build.groups.forEach(g => {
    if (!g.plans.length && !g.items.length) return;
    h += '<div class="dv-grp"><b>' + esc(g.a.name) + '</b><i></i><span style="font-size:10px;color:#8ea3bd">' + (g.plans.length + g.items.length) + '</span></div>';
    g.plans.forEach(p => { h += dvPlanCard(g.a, p); });
    g.items.sort((x, y) => {
      const kx = DV_KIND_ORDER.indexOf(String(x.it.type)), ky = DV_KIND_ORDER.indexOf(String(y.it.type));
      return (kx < 0 ? 9 : kx) - (ky < 0 ? 9 : ky) || (Number(x.it.no) || 0) - (Number(y.it.no) || 0);
    }).forEach(x => { h += dvBundleHTML(g.a, x.it); });
  });
  h += '<button class="btn ghost" data-act="goroom" style="margin-top:4px">شوف الغرفة في المكتب</button>';
  return h;
}

/* completeness runs after the bundle is in the DOM, because it reads the caption file */
async function hydrateDelivBundles(){
  const root = $('#dr-body'); if (!root) return;
  /* independent check, from the DOM: the cards that actually landed against what الكل says.
     Every other guard counts arrays; this one counts the screen. */
  try {
    const chip = root.querySelector('[data-act="dv-kind"][data-id=""] i');
    const drawn = root.querySelectorAll('.dv-bundle').length;
    const said = chip ? Number(chip.textContent) : NaN;
    if (!isNaN(said) && said !== drawn){
      console.error('[dv] الكل says ' + said + ' but ' + drawn + ' cards are drawn');
      if (!root.querySelector('.dv-bad-dom')){
        const bar = document.createElement('div'); bar.className = 'dv-bad dv-bad-dom';
        bar.textContent = 'عدّادات مش متطابقة — الكل ' + said + ' والكروت ' + drawn;
        root.insertBefore(bar, root.firstChild);
      }
      document.body.setAttribute('data-dv-count-bad', '1');
    } else {
      const old = root.querySelector('.dv-bad-dom'); if (old) old.remove();
    }
  } catch(e){}
  const boxes = Array.from(root.querySelectorAll('[data-dvdone]'));
  await Promise.all(boxes.map(async box => {
    const id = box.getAttribute('data-dvdone');
    const a = scopedAccounts().find(x => dvClientItems(x).some(it => it.id === id));
    const it = a ? dvClientItems(a).find(x => x.id === id) : null;
    if (!it){ box.textContent = ''; return; }
    try {
      const pick = dvPick(dvPartsOfItem(it).parts);
      const st = await dvComplete(it, pick);
      box.className = 'dv-done ' + (st.done ? 'ok' : 'bad');
      const was = dvDone.has(id) ? dvDone.get(id) : null;
      dvDone.set(id, st.done);
      box.textContent = st.done
        ? '✓ العنصر كامل — تصميم وكابشن وهاشتاجات'
        : '✕ ناقص: ' + st.missing.join(' · ');
      if (was === null && !st.done && dvState !== 'incomplete' && !DV_RERENDERED.has(id) && !window.__dvRefilter){
        DV_RERENDERED.add(id);
        window.__dvRefilter = true;
        setTimeout(function(){ window.__dvRefilter = false; renderDrawer(); }, 120);
      }
      /* an incomplete item must not wear a live send button: he would press it and nothing
         would happen, which is exactly how a page loses his trust */
      const wrap = box.closest('.dv-bundle');
      const send = wrap && wrap.querySelector('[data-act="dv-share-item"]');
      if (send && !st.done){
        send.classList.add('off');
        send.textContent = 'مش هينبعث — ' + st.missing.join(' · ');
        send.setAttribute('aria-disabled', 'true');
      }
    } catch(e){
      box.className = 'dv-done bad';
      box.textContent = 'مش قادر أتأكد من الكمال — ' + ((e && e.message) || '');
    }
  }));
  const top = root.querySelector('.dv-top span');
  if (top && top.textContent) top.textContent = top.textContent.replace(/\s*·\s*كامل:.*$/, '');
}

/* he sends it: share sheet or clipboard. The app never claims it posted. */
async function dvShareItem(itemId){
  const a = scopedAccounts().find(x => dvClientItems(x).some(it => it.id === itemId));
  const it = a ? dvClientItems(a).find(x => x.id === itemId) : null;
  if (!it){ toast('العنصر مش موجود'); return; }
  const pick = dvPick(dvPartsOfItem(it).parts);
  const st = await dvComplete(it, pick);
  if (!st.done){
    toast('العنصر ناقص: ' + st.missing.join(' · ') + ' — مش هيتبعت ناقص');
    return;
  }
  const cap = st.text || '';
  const vis = pick.visual ? String(pick.visual.link || '') : '';
  const msg = dvItemLabel(it) + '\n\n' + cap + (vis ? '\n\nالتصميم: ' + vis : '');
  try {
    if (navigator.share){ await navigator.share({ title: dvItemLabel(it), text: msg }); toast('اتفتحت قايمة المشاركة — ابعت من عندك'); return; }
  } catch(e){ if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(msg); toast('الكابشن واللينك اتنسخوا — الصقهم في محادثة العميل'); }
  catch(e){ toast('مش قادر أنسخ'); }
}

/* how to put it up — said plainly, with no button that pretends to post */
function dvHow(itemId){
  toast('الرفع من المتصفح مباشرة على انستجرام أو فيسبوك مش متاح. بنسخ الكابشن والتصميم، وتلصقهم في التطبيق.');
}

/* mint and attach the media after the cards are in the DOM */
async function hydrateDelivMedia(){
  const root = $('#dr-body'); if (!root) return;
  root.querySelectorAll('[data-dvimg]').forEach(async el => {
    const path = el.getAttribute('data-dvimg'); if (!path) return;
    try {
      const url = await delivSignedUrl(path, 600);
      el.src = url; el.style.display = 'block';
      const l = el.parentNode.querySelector('.dv-loading'); if (l) l.remove();
    } catch(e){
      el.parentNode.innerHTML = '<div class="dv-none">مش قادر أعرض الصورة — ' + esc((e && e.message) || '') + '</div>';
    }
  });
  root.querySelectorAll('[data-dvvid]').forEach(async el => {
    const path = el.getAttribute('data-dvvid'); if (!path) return;
    try {
      const url = await delivSignedUrl(path, 600);
      el.src = url; el.style.display = 'block';
      const l = el.parentNode.querySelector('.dv-loading'); if (l) l.remove();
    } catch(e){
      el.parentNode.innerHTML = '<div class="dv-none">مش قادر أعرض الفيديو — ' + esc((e && e.message) || '') + '</div>';
    }
  });
  root.querySelectorAll('[data-dvtext]').forEach(async el => {
    const path = el.getAttribute('data-dvtext'); if (!path) return;
    try {
      const t = await delivTextOf(path);
      el.textContent = t.slice(0, 900) + (t.length > 900 ? '\n…' : '');
    } catch(e){
      el.textContent = 'مش قادر أقرا النص — ' + ((e && e.message) || '');
    }
  });
}

async function dvOpen(id){
  /* The id can be a delivery row OR a plan part: the library offers both through this one button.
     It used to search DB.deliveries only and return silently for anything else, which is why
     «افتح كابشن» and «افتح فيديو» did nothing while «افتح تصميم» worked. */
  let src = DB.deliveries.find(x => x.id === id) || null;
  if (!src){ (DB.accounts || []).forEach(a => (a.plan || []).forEach(p => { if (p && p.id === id) src = p; })); }
  if (!src){ toast('مش لاقي الحاجة دي'); return; }
  let url = String(src.link || '');
  const path = delivStoragePath(url) || String((src._file && src._file.path) || '');
  if (!url && path){ try { url = await delivSignedUrl(path, 600); } catch(e){ toast('مش قادر أفتح الملف'); return; } }
  if (url){ try { window.open(url, '_blank', 'noopener'); return; } catch(e){ toast('مش قادر أفتح الملف'); return; } }
  /* a caption has no file: it is text, so show the text instead of doing nothing */
  const text = String(src.caption || src.text || src.body || '');
  if (text.trim()){ showTextSheet(src.title || dvPartLabel(src), text); return; }
  toast('مفيش ملف على الجزء ده لسه');
}
function showTextSheet(title, text){
  try {
    const old = document.getElementById('lb-text'); if (old) old.remove();
    const w = document.createElement('div');
    w.id = 'lb-text';
    w.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(3,7,12,.86);display:flex;align-items:flex-end';
    w.innerHTML = '<div style="width:100%;max-height:82vh;overflow:auto;background:#0c2240;border-radius:18px 18px 0 0;padding:16px 14px calc(env(safe-area-inset-bottom,0px) + 18px);direction:rtl">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><b style="flex:1;font-size:15px;color:#f3d79a">' + esc(title || '') + '</b>' +
      '<button id="lb-text-x" style="width:40px;height:40px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#fff;font-size:18px">×</button></div>' +
      '<div style="white-space:pre-wrap;font-size:15px;line-height:1.9;color:#eaf1fa">' + esc(text) + '</div></div>';
    w.addEventListener('click', ev => { if (ev.target === w || (ev.target && ev.target.id === 'lb-text-x')) w.remove(); });
    document.body.appendChild(w);
  } catch(e){}
}

/* he sends it himself: this opens the share sheet or copies the message. It never sends. */
async function dvShare(id){
  const d = DB.deliveries.find(x => x.id === id); if (!d) return;
  const link = String(d.link || '');
  if (!link){ toast('مفيش ملف على التسليم ده لسه'); return; }
  const path = delivStoragePath(link), kind = delivFileKind(link);
  let body = '';
  if (kind === 'text' && path){ try { body = (await delivTextOf(path)).slice(0, 900); } catch(e){} }
  const msg = (body ? body + '\n\n' : '') + (d.title || '') + '\n' + link;
  try {
    if (navigator.share){
      await navigator.share({ title: d.title || '', text: msg, url: link });
      toast('اتفتحت قايمة المشاركة — ابعت من عندك');
      return;
    }
  } catch(e){ if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(msg); toast('الرسالة اتنسخت — الصقها في محادثة العميل'); }
  catch(e){ toast('مش قادر أنسخ — افتح الملف وابعت اللينك'); }
}

function viewMore(){
  let h = '<div class="sec"><b>بيانات الشركة</b><span>مجال — تصنع النجاح</span></div><div class="card">' +
    '<div class="field"><label>اسم الشركة</label><input id="ag-name" value="' + esc(DB.agency.name) + '"></div>' +
    '<div class="field"><label>الوصف</label><input id="ag-tag" value="' + esc(DB.agency.tagline) + '"></div>' +
    '<div class="field"><label>التليفون</label><input id="ag-phone" value="' + esc(DB.agency.phone) + '"></div>' +
    '<button class="btn ghost" data-act="saveagency">حفظ</button></div>';
  const u0 = ME();
  h += '<div class="sec"><b>الحساب</b><span>' + (u0 ? esc(u0.name) : '') + '</span></div><div class="card">' +
    '<div class="kv"><b>اسم المستخدم</b><span>' + (u0 ? esc(u0.username) : '') + '</span></div>' +
    '<div class="kv"><b>الصلاحية</b><span>' + (u0 ? (ROLE_LBL[u0.role] || u0.role) : '') + '</span></div>' +
    (u0 && u0.personId && P(u0.personId) ? '<div class="kv"><b>الموظف</b><span>' + esc(P(u0.personId).name) + '</span></div>' : '') +
    '</div>';
  if (isSuper()){
    h += '<div class="sec"><b>المستخدمين</b><span>' + PROFILES.length + ' حساب</span></div>';
    PROFILES.forEach(u => {
      const p = u.personId ? P(u.personId) : null;
      h += '<div class="card" data-act="edituser" data-id="' + u.id + '"><div class="hd"><b>' + esc(u.name) + '</b><i>' + (ROLE_LBL[u.role] || u.role) + (u.active === false ? ' · موقوف' : '') + '</i></div>' +
        '<p>' + esc(u.username) + (p ? ' · ' + esc(p.name) : ' · مش مربوط بموظف') + '</p></div>';
    });
    h += '<button class="btn ghost" data-act="adduser" style="margin-bottom:4px">＋ ضيف مستخدم</button>';
  }
  h += '<div class="sec"><b>خروج</b><span>يقفل المكتب على الجهاز ده</span></div><div class="card">' +
    '<p>بيخرج من الحساب، ويمسح الجلسة من الجهاز، ويرجّعك لشاشة الدخول.</p>' +
    '<button class="btn red" data-act="signout" style="margin-top:8px">' +
    (signOutArmed ? 'متأكد؟ اضغط خروج تاني' : 'خروج') + '</button></div>';
  h += '<div class="sec"><b>لوجو الشركة</b><span>PNG أو SVG</span></div><div class="card">' +
    '<p>اللوجو الحالي بيظهر في الهيدر، على الحيطة ورا الاستقبال، على كاونتر الاستقبال، وعلى شاشة غرفة التسليمات.</p>' +
    '<button class="btn ghost" data-act="uplogo" style="margin-top:8px">غيّر اللوجو من جهازك</button>' +
    '<input id="logo-file" type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" class="hide">' +
    (DB.ui.logo ? '<button class="btn red" data-act="resetlogo" style="margin-top:7px">رجّع اللوجو الأصلي</button>' : '') +
    '</div>';
  h += '<div class="sec"><b>الأماكن</b><span>كاميرا</span></div>';
  ROOMS.forEach(r => { h += '<div class="card" data-act="room" data-id="' + r.id + '"><div class="hd"><b>' + r.name + '</b><i>◈</i></div></div>'; });
  h += '<div class="sec"><b>نسخة احتياطية</b><span>JSON</span></div><div class="card">' +
    '<p>' + DB.people.length + ' موظف · ' + DB.accounts.length + ' عميل · ' + DB.tasks.length + ' تاسك · ' + DB.deliveries.length + ' تسليم</p>' +
    '<button class="btn" data-act="export" style="margin-top:9px">تصدير البيانات</button>' +
    '<button class="btn ghost" data-act="import" style="margin-top:7px">استيراد من ملف</button>' +
    '<input id="imp-file" type="file" accept="application/json,.json" class="hide">' +
    (isSuper() ? '<button class="btn red" data-act="reset" style="margin-top:7px">مسح كل البيانات والبدء من جديد</button>' : '') + '</div>';
  h += '<div class="sec"><b>عن المكتب</b><span></span></div><div class="card"><p>اسحب بإيدك تلف وتدور، زوّم بإصبعين، واضغط على أي مكتب أو موظف. كل البيانات محفوظة في المتصفح على الجهاز ده.</p></div>';
  return h;
}

/* ===== f7.js ===== */
/* ============================================================
   CLIENT INTAKE — one screen per client
   ============================================================ */
let intakeDraft = null;

function blankAccount(){
  return {
    id: uid('a'), name:'', activity:'', pageUrl:'', phone:'', contactPhone:'',
    packageName:'', amount:'', status:'نشط', notes:'',
    social: { instagram:'', facebook:'', tiktok:'', linkedin:'' },
    links: { site:'', facebook:'', instagram:'', tiktok:'', linkedin:'', whatsapp:'', x:'' },
    platforms: [],
    brand: { colors: [{ name:'', hex:'' }, { name:'', hex:'' }, { name:'', hex:'' }], logo:'', logoImg:null, tone:'', sizes:'', platforms:'' },
    baseline: { followers:'', posts:'', engagement:'', reach:'', note:'' },
    fonts: '', style: '',
    refs: [],
    instructions: { prompt:'', recommendations:'', forbidden:'' },
    plan: freshPlan(),
    publish: { days: [], time: '', note: '' },
    team: [], createdAt: Date.now(), updatedAt: Date.now(), _new: true
  };
}
function openIntake(id){
  if (id){
    const a = A(id);
    intakeDraft = a ? JSON.parse(JSON.stringify(a)) : null;
    if (intakeDraft) intakeDraft._new = false;
  } else intakeDraft = blankAccount();
  if (!intakeDraft){ toast('العميل مش موجود'); return; }
  if (!intakeDraft.social) intakeDraft.social = { instagram:'', facebook:'', tiktok:'', linkedin:'' };
  if (!intakeDraft.instructions) intakeDraft.instructions = { prompt:'', recommendations:'', forbidden:'' };
  if (!Array.isArray(intakeDraft.refs)) intakeDraft.refs = [];
  if (!intakeDraft.brand) intakeDraft.brand = { colors:[], logo:'', tone:'', sizes:'', platforms:'' };
  if (!Array.isArray(intakeDraft.brand.colors) || !intakeDraft.brand.colors.length)
    intakeDraft.brand.colors = [{ name:'', hex:'' }, { name:'', hex:'' }, { name:'', hex:'' }];
  if (!intakeDraft.publish) intakeDraft.publish = { days:[], time:'', note:'' };
  if (!intakeDraft.baseline) intakeDraft.baseline = { followers:'', posts:'', engagement:'', reach:'', note:'' };
  if (intakeDraft.brand && intakeDraft.brand.logoImg === undefined) intakeDraft.brand.logoImg = null;
  if (!planOf(intakeDraft).length) intakeDraft.plan = { v:2, items: freshPlan(), log: planLogOf(intakeDraft) };
  curAcc = intakeDraft.id;
  drTab = 'intake';
  openDrawer('intake');
}
function fld(id, val, opt){
  opt = opt || {};
  const ph = opt.ph == null ? '' : opt.ph;
  const empty = (val === 0 || val === '0') ? '' : (val == null ? '' : String(val));
  const im = opt.num ? ' inputmode="' + (opt.dec ? 'decimal' : 'numeric') + '" type="number" step="' + (opt.dec ? '0.1' : '1') + '"' : ' type="text"';
  return '<input id="' + id + '"' + im + ' value="' + esc(empty) + '" placeholder="' + esc(ph) + '"' +
    (opt.ltr ? ' dir="ltr" style="text-align:left"' : '') + '>';
}
function viewIntake(){
  const a = intakeDraft;
  if (!a) return '<div class="empty">مفيش عميل مفتوح</div>';
  const isNew = !!a._new;
  let h = '';
  h += '<div class="sec" style="margin-top:2px"><b>' + (isNew ? 'عميل جديد' : esc(a.name || 'عميل')) + '</b><span>' + (isNew ? 'املا البيانات واحفظ' : 'تعديل') + '</span></div>';

  /* 1 · أساسية */
  h += '<div class="sec"><b>١ · بيانات أساسية</b><span></span></div><div class="card">';
  h += '<div class="field"><label>الاسم</label>' + fld('in-name', a.name, { ph:'اسم العميل أو البراند' }) + '</div>';
  h += '<div class="field"><label>النشاط</label>' + fld('in-act', a.activity, { ph:'مطعم · عيادة · متجر · أكاديمية' }) + '</div>';
  h += '<div class="field"><label>لينك الصفحة</label>' + fld('in-url', a.pageUrl, { ph:'https://instagram.com/…', ltr:true }) + '</div>';
  h += '<div class="row"><div class="field"><label>رقم التليفون</label>' + fld('in-phone', a.phone, { ph:'01xxxxxxxxx', num:true, ltr:true }) + '</div>';
  h += '<div class="field"><label>رقم التواصل</label>' + fld('in-contact', a.contactPhone, { ph:'01xxxxxxxxx', num:true, ltr:true }) + '</div></div>';
  h += '<div class="row"><div class="field"><label>الباقة</label>' + fld('in-pack', a.packageName, { ph:'أساسي · بريميوم · مخصص' }) + '</div>';
  h += '<div class="field"><label>المبلغ (ج.م)</label>' + fld('in-amount', a.amount, { ph:'0', num:true, ltr:true }) + '</div></div>';
  h += '</div>';

  /* 2 · سوشيال */
  h += '<div class="sec"><b>٢ · سوشيال</b><span>لينك كل منصة</span></div><div class="card">';
  h += '<div class="field"><label>المنصات الشغالة</label><div class="chips" id="in-plats">' +
    ['انستجرام','فيسبوك','تيك توك','لينكدإن','يوتيوب'].map(nm =>
      '<button class="chip' + ((a.platforms || []).indexOf(nm) >= 0 ? ' on' : '') + '" data-plat="' + nm + '">' + nm + '</button>').join('') +
    '</div></div>';
  [['instagram', 'انستجرام'], ['facebook', 'فيسبوك'], ['tiktok', 'تيك توك'], ['linkedin', 'لينكدإن']].forEach(p => {
    h += '<div class="field"><label>' + p[1] + '</label>' + fld('in-' + p[0], a.social[p[0]], { ph:'@اسم الصفحة أو اللينك', ltr:true }) + '</div>';
  });
  h += '</div>';

  /* 2b · روابط */
  h += '<div class="sec"><b>روابط</b><span>' + (linksCount(a) ? linksCount(a) + ' رابط' : 'تفتح في تاب جديد') + '</span></div><div class="card">';
  LINKS.forEach(l => {
    h += '<div class="field"><label>' + l[1] + '</label>' + fld('in-lk-' + l[0], (a.links || {})[l[0]], { ph: l[2], ltr:true }) + '</div>';
  });
  const lrows = LINKS.filter(l => String((a.links || {})[l[0]] || '').trim());
  if (lrows.length){
    h += '<div style="margin-top:6px">';
    lrows.forEach(l => {
      const v = String((a.links || {})[l[0]] || '').trim();
      const href = linkHref(v, l[0]);
      h += '<div class="kv"><b>' + l[1] + '</b><span>' + (href
        ? '<a href="' + esc(href) + '" target="_blank" rel="noopener" style="color:#e6b64c;text-decoration:none;word-break:break-all">' + esc(v) + '</a>'
        : esc(v)) + '</span></div>';
    });
    h += '</div>';
  }
  h += '</div>';

  /* 3 · الهوية */
  h += '<div class="sec"><b>٣ · الهوية</b><span>اللوجو والألوان والخطوط</span></div><div class="card">';
  const lg = a.brand.logoImg;
  h += '<div class="field"><label>لوجو العميل</label><div class="logo-row">' +
    '<div class="logo-thumb">' + (lg && lg.dataUrl ? '<img src="' + lg.dataUrl + '" alt="">' : 'مفيش لوجو') + '</div>' +
    '<div class="refmeta"><b>' + (lg ? esc(lg.name || 'لوجو') : 'لوجو من جهازك') + '</b><i>' +
      (lg ? (lg.size ? Math.round(lg.size / 1024) + ' ك.ب · ' : '') + 'اضغط استبدل لتغييره' : 'PNG أو JPG — بيتصغّر ويتحفظ جوه التطبيق') +
    '</i></div>' +
    '<div class="logo-btns"><button class="btn ghost sm" data-act="logoup">' + (lg ? 'استبدل' : '＋ ارفع') + '</button>' +
    (lg ? '<button class="btn red sm" data-act="logodel">شيل</button>' : '') + '</div></div></div>';
  h += '<div class="field"><label>وصف اللوجو (اختياري)</label>' + fld('in-logo', a.brand.logo, { ph:'لو تحب توصفه بالكلام: دايرة ذهبية بحرف M' }) + '</div>';
  (a.brand.colors || []).forEach((c, i) => {
    const hexOk = /^#[0-9a-fA-F]{6}$/.test(String(c.hex || '').trim());
    h += '<div class="row" style="margin-bottom:7px"><input class="tin" id="in-cn-' + i + '" value="' + esc(c.name || '') + '" placeholder="اسم اللون">' +
      '<input class="tin hex" id="in-ch-' + i + '" value="' + esc(c.hex || '') + '" placeholder="#000000" dir="ltr">' +
      '<button class="btn ghost sm cpick" data-act="cpick" data-i="' + i + '" aria-label="اختار اللون" style="background:' + (hexOk ? esc(c.hex) : 'rgba(255,255,255,.08)') + '"></button></div>';
  });
  h += '<div class="field"><label>الخطوط</label>' + fld('in-fonts', a.fonts, { ph:'Cairo للعناوين · Tajawal للنصوص' }) + '</div>';
  h += '<div class="field"><label>الستايل</label>' + fld('in-style', a.style, { ph:'نضيف · جريء · لوكس · ودود' }) + '</div>';
  h += '</div>';

  /* 3ب · baseline insights */
  const bl = a.baseline || {};
  h += '<div class="sec"><b>الصفحة لما استلمناها</b><span>نقطة البداية</span></div><div class="card">';
  h += '<div class="base-grid">' +
    '<div class="field"><label>متابعين</label>' + fld('in-bf', bl.followers, { ph:'0', num:true, ltr:true }) + '</div>' +
    '<div class="field"><label>عدد البوستات</label>' + fld('in-bp', bl.posts, { ph:'0', num:true, ltr:true }) + '</div>' +
    '<div class="field"><label>متوسط التفاعل %</label>' + fld('in-be', bl.engagement, { ph:'0', num:true, dec:true, ltr:true }) + '</div>' +
    '<div class="field"><label>الوصول الشهري</label>' + fld('in-br', bl.reach, { ph:'0', num:true, ltr:true }) + '</div></div>';
  h += '<div class="field" style="margin-top:8px"><label>ملاحظة</label><textarea id="in-bnote" rows="2" placeholder="حالة الصفحة وقت الاستلام — مثلاً: الصفحة كانت واقفة من ٣ شهور">' + esc(bl.note || '') + '</textarea></div>';
  h += '<p style="margin:2px 0 0">دي أرقام أول يوم استلمنا فيه الحساب — كل حاجة بعد كده بتتقاس عليها.</p>';
  h += '</div>';

  /* 4 · المراجع */
  h += '<div class="sec"><b>٤ · المراجع</b><span>' + (a.refs.length) + ' ملف</span></div><div class="card">';
  if (!a.refs.length) h += '<div class="empty" style="margin-bottom:9px"><b>مفيش مراجع</b>ارفع صور أو فيديوهات من شغل قديم أو هوية البراند.</div>';
  a.refs.forEach((r, i) => {
    h += '<div class="refrow"><div class="refthumb">' +
      (r.kind === 'image' && r.dataUrl ? '<img src="' + r.dataUrl + '" alt="">' : '<span>' + (r.kind === 'video' ? '▶' : '▢') + '</span>') +
      '</div><div class="refmeta"><b>' + esc(r.name || 'ملف') + '</b><i>' + (r.kind === 'video' ? 'فيديو' : 'صورة') + (r.size ? ' · ' + Math.round(r.size / 1024) + ' ك.ب' : '') + '</i>' +
      '<input data-refnote="' + i + '" value="' + esc(r.note || '') + '" placeholder="وصف قصير للملف"></div>' +
      '<button class="ibtn sm" data-act="refdel" data-i="' + i + '">✕</button></div>';
  });
  h += '<button class="btn ghost" data-act="refimg" style="margin-top:8px">＋ صورة من الجهاز</button>';
  h += '<button class="btn ghost" data-act="refvid" style="margin-top:7px">＋ فيديو</button>';
  h += '<p style="margin:8px 0 0">الصور بتتصغّر تلقائي وتتحفظ جوه التطبيق. الفيديو بيتسجل باسمه ووصفه ولينكه — الملف نفسه محتاج سيرفر.</p>';
  h += '</div>';

  /* 5 · التعليمات */
  h += '<div class="sec"><b>٥ · التعليمات</b><span>قواعد ما نخرجش عنها</span></div><div class="card">';
  h += '<div class="field"><label>برامب العميل</label><textarea id="in-prompt" rows="3" placeholder="إحنا مين بنكلمه، وبنقوله إيه">' + esc(a.instructions.prompt || '') + '</textarea></div>';
  h += '<div class="field"><label>توصيات</label><textarea id="in-reco" rows="3" placeholder="حاجات بنعملها دايماً">' + esc(a.instructions.recommendations || '') + '</textarea></div>';
  h += '<div class="field"><label>ممنوع</label><textarea id="in-forbid" rows="3" placeholder="حاجات ممنوعة تماماً">' + esc(a.instructions.forbidden || '') + '</textarea></div>';
  h += '</div>';

  /* 6 · البلان */
  h += '<div class="sec"><b>٦ · البلان الشهري</b><span>' + (canEditPlan() ? 'الهدف / اتعمل' : 'للقراءة فقط') + '</span></div><div class="card">';
  h += '<div class="plan-row" style="opacity:.62;font-size:10px;margin-bottom:3px"><span>البند</span>' +
       '<b style="width:52px;text-align:center">الهدف</b><b style="width:52px;text-align:center">اتعمل</b><span style="width:8px"></span></div>';
  planOf(a).forEach((i, idx) => {
    const unit = i.k === 'ads' ? ' <small style="opacity:.7;font-size:9px">ج.م</small>' : '';
    const INP = 'width:52px;text-align:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:7px;color:#fff;font-size:11px;padding:6px';
    if (canEditPlan()){
      h += '<div class="plan-row"><span>' + esc(i.l) + unit + '</span>' +
        '<input id="pl-t-' + idx + '" type="number" inputmode="numeric" value="' + (i.t ? i.t : '') + '" placeholder="0" dir="ltr" style="' + INP + '">' +
        '<input id="pl-d-' + idx + '" type="number" inputmode="numeric" value="' + (i.d ? i.d : '') + '" placeholder="0" dir="ltr" style="' + INP + '">' +
        '<span></span></div>';
    } else {
      h += '<div class="plan-row"><span>' + esc(i.l) + unit + '</span>' +
        '<b style="width:52px;text-align:center;font-weight:700">' + (i.t || 0) + '</b>' +
        '<b style="width:52px;text-align:center;font-weight:700;color:#2fbf71">' + (i.d || 0) + '</b>' +
        '<span></span></div>';
    }
  });
  h += '</div>';

  /* نشر */
  h += '<div class="sec"><b>جدول النشر</b><span>أيام وساعة</span></div><div class="card">';
  h += '<div class="chips" id="in-days">' + DAYS.map(d => '<button class="chip' + ((a.publish.days || []).indexOf(d) >= 0 ? ' on' : '') + '" data-day="' + d + '">' + d + '</button>').join('') + '</div>';
  h += '<div class="field" style="margin-top:8px"><label>الساعة</label>' + fld('in-ptime', a.publish.time, { ph:'8 مساءً' }) + '</div>';
  h += '<div class="field"><label>ملاحظة</label>' + fld('in-pnote', a.publish.note, { ph:'تسليم الريلز يوم الأحد' }) + '</div>';
  h += '</div>';

  h += planSection(a);
  h += '<input id="in-logoimg" type="file" accept="image/*" class="hide">' +
       '<input id="in-refimg" type="file" accept="image/*" class="hide" multiple>' +
       '<input id="in-refvid" type="file" accept="video/*" class="hide" multiple>';
  h += '<div class="intake-save"><button class="btn" data-act="isave">' + (isNew ? 'حفظ العميل' : 'حفظ التعديلات') + '</button>' +
       (isNew ? '' : '<button class="btn red" data-act="idel" style="margin-top:7px">امسح العميل</button>') + '</div>';
  return h;
}
function intakeCollect(){
  const a = intakeDraft; if (!a) return;
  const g = id => { const e = $('#' + id); return e ? e.value.trim() : ''; };
  a.name = g('in-name'); a.activity = g('in-act'); a.pageUrl = g('in-url');
  a.phone = g('in-phone'); a.contactPhone = g('in-contact');
  a.packageName = g('in-pack'); a.amount = g('in-amount');
  a.social = { instagram:g('in-instagram'), facebook:g('in-facebook'), tiktok:g('in-tiktok'), linkedin:g('in-linkedin') };
  if (!a.links || typeof a.links !== 'object') a.links = freshLinks();
  LINKS.forEach(l => { const e = $('#in-lk-' + l[0]); if (e) a.links[l[0]] = e.value.trim(); });
  const chips = $$('#in-plats .chip.on').map(c => c.dataset.plat);
  if ($('#in-plats')) a.platforms = chips;
  a.brand.logo = g('in-logo');
  (a.brand.colors || []).forEach((c, i) => {
    const n = $('#in-cn-' + i), hx = $('#in-ch-' + i);
    if (n) c.name = n.value.trim();
    if (hx) c.hex = hx.value.trim();
  });
  a.brand.platforms = a.platforms.join(' · ');
  a.fonts = g('in-fonts'); a.style = g('in-style');
  const bl0 = a.baseline || (a.baseline = { followers:'', posts:'', engagement:'', reach:'', note:'' });
  const bfv = id => { const e = $('#' + id); return e && String(e.value).trim() !== '' ? String(e.value).trim() : ''; };
  bl0.followers = bfv('in-bf'); bl0.posts = bfv('in-bp'); bl0.engagement = bfv('in-be'); bl0.reach = bfv('in-br');
  bl0.note = ($('#in-bnote') || {}).value || '';
  a.baseline = bl0;
  a.instructions = { prompt: ($('#in-prompt') || {}).value || '', recommendations: ($('#in-reco') || {}).value || '', forbidden: ($('#in-forbid') || {}).value || '' };
  planOf(a).forEach((i, idx) => {
    const t = $('#pl-t-' + idx), d = $('#pl-d-' + idx);
    if (t) i.t = Math.max(0, Number(t.value) || 0);
    if (d) i.d = Math.max(0, Number(d.value) || 0);
  });
  a.publish = {
    days: Array.prototype.slice.call($$('#in-days .chip.on')).map(c => c.dataset.day),
    time: g('in-ptime'), note: g('in-pnote')
  };
  a.brand.tone = a.instructions.prompt || a.brand.tone || '';
  a.brand.sizes = [a.fonts, a.style].filter(Boolean).join(' · ') || a.brand.sizes || '';
  a.updatedAt = Date.now();
}
function intakeSave(){
  const a = intakeDraft; if (!a) return;
  intakeCollect();
  const oldAcc = A(a.id);
  if (oldAcc && canEditPlan()){
    const before = planOf(oldAcc), now = planOf(a);
    now.forEach((it, idx) => {
      const b = before[idx]; if (!b) return;
      const fromT = Number(b.t) || 0, fromD = Number(b.d) || 0;
      const toT = Number(it.t) || 0, toD = Number(it.d) || 0;
      if (toT !== fromT) planLogAdd(a, { ts: Date.now(), by: (ME() || {}).name || '', text: planChangeText(it, fromT, toT), clock: clockNow() });
      if (toD !== fromD) planLogAdd(a, { ts: Date.now(), by: (ME() || {}).name || '', text: whoLabel() + ' سجّل ' + it.l + ' ' + toD + ' من ' + toT, clock: clockNow() });
    });
  }
  if (!a.name){ toast('اكتب اسم العميل الأول'); const e = $('#in-name'); if (e) e.focus(); return; }
  const i = DB.accounts.findIndex(x => x.id === a.id);
  const clean = JSON.parse(JSON.stringify(a));
  delete clean._new;
  if (i >= 0) DB.accounts[i] = clean; else DB.accounts.push(clean);
  intakeDraft = JSON.parse(JSON.stringify(clean)); intakeDraft._new = false;
  save();
  refreshDeliveryRoom();
  curAcc = clean.id;
  drTab = 'clients'; openDrawer('clients');
  toast(clean.name + ' اتحفظ');
}
/* refs */
function shrinkImage(file, cb, opt){
  opt = opt || {};
  const box = opt.max || 900;
  const mime = opt.mime || 'image/jpeg';
  const qual = opt.qual == null ? 0.72 : opt.qual;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const s = Math.min(1, box / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * s)), hh = Math.max(1, Math.round(img.height * s));
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    c.getContext('2d').drawImage(img, 0, 0, w, hh);
    URL.revokeObjectURL(url);
    cb(c.toDataURL(mime, qual));
  };
  img.onerror = () => { URL.revokeObjectURL(url); cb(null); };
  img.src = url;
}
function addLogoFile(file){
  const a = intakeDraft; if (!a || !file) return;
  if (!/^image\//.test(file.type)){ toast('اختار صورة'); return; }
  if (file.size > 6 * 1024 * 1024){ toast('الصورة كبيرة — اختار صورة أصغر من 6 ميجا'); return; }
  shrinkImage(file, (dataUrl) => {
    if (!dataUrl){ toast('مش قادر أقرا الصورة'); return; }
    a.brand.logoImg = { dataUrl, name:file.name, size:file.size, mime:file.type };
    try { save(); } catch(e){}
    renderDrawer();
    toast('لوجو العميل اتحفظ');
  }, { max: 360, mime: 'image/png' });
}
function addRefFile(file){
  const a = intakeDraft; if (!a || !file) return;
  const isVid = /^video\//.test(file.type);
  if (isVid){
    a.refs.push({ id: uid('r'), kind:'video', name: file.name, size: file.size, mime: file.type, note:'', dataUrl:null, url:'' });
    save(); renderDrawer();
    toast('الفيديو اتسجل باسمه — الملف نفسه محتاج سيرفر');
    return;
  }
  if (file.size > 6 * 1024 * 1024){ toast('الصورة كبيرة — اختار صورة أصغر من 6 ميجا'); return; }
  shrinkImage(file, (dataUrl) => {
    if (!dataUrl){ toast('مش قادر أقرا الصورة'); return; }
    a.refs.push({ id: uid('r'), kind:'image', name: file.name, size: file.size, mime:'image/jpeg', note:'', dataUrl, url:'' });
    try { save(); } catch(e){}
    renderDrawer();
    const bytes = dataUrl.length;
    toast(bytes > 400000 ? 'الصورة اتحفظت (كبيرة شوية)' : 'الصورة اتضافت');
  });
}
document.addEventListener('focusin', e => {
  const t = e.target;
  if (!t || !t.tagName) return;
  if (t.tagName === 'INPUT' && t.type !== 'file'){
    setTimeout(() => { try { t.select(); } catch(err){} }, 0);
  } else if (t.tagName === 'TEXTAREA' && String(t.value || '').length <= 90){
    setTimeout(() => { try { t.select(); } catch(err){} }, 0);
  }
  setTimeout(() => { try { t.scrollIntoView({ block:'center', behavior:'smooth' }); } catch(err){} }, 240);
});

function baseLine(a){
  const bl = (a && a.baseline) || {};
  const parts = [];
  if (bl.followers) parts.push('متابعين ' + bl.followers);
  if (bl.engagement) parts.push('تفاعل ' + bl.engagement + '%');
  if (bl.reach) parts.push('وصول ' + bl.reach + '/شهر');
  if (bl.posts) parts.push(bl.posts + ' بوست');
  return parts.join(' · ');
}

/* ===== f8.js ===== */
/* ============================================================
   CONTENT PLAN — generator, distribution, PDF
   ============================================================ */
const PLAN_TYPES = { post:{ l:'بوست', role:'design' }, reel:{ l:'ريل', role:'video' }, story:{ l:'ستوري', role:'content' }, report:{ l:'تقرير', role:'media' } };
const PLAN_ST = { planned:'مخطط', doing:'شغال', done:'خلص' };
const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const DAY_BY_JS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
let planOpen = { acc:null, id:null };

function monthKeyNow(off){
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + (off || 0));
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
}
function arMonth(mk){
  if (!mk) return '';
  const p = String(mk).split('-');
  return (AR_MONTHS[Number(p[1]) - 1] || '') + ' ' + p[0];
}
function dayNameOf(iso){ const d = new Date(iso + 'T00:00:00'); return DAY_BY_JS[d.getDay()]; }
function monthDates(mk, names){
  const p = String(mk).split('-'), y = Number(p[0]), m = Number(p[1]);
  const last = new Date(y, m, 0).getDate(), today = isoDay(0), out = [];
  for (let d = 1; d <= last; d++){
    const iso = y + '-' + pad2(m) + '-' + pad2(d);
    if (iso < today) continue;
    if (names.indexOf(dayNameOf(iso)) < 0) continue;
    out.push(iso);
  }
  return out;
}
function planAngles(a){
  const act = String(a.activity || '').trim() || 'المجال';
  const nm = String(a.name || '').trim() || 'البراند';
  return [
    { t:'تعريف: ' + nm + ' — بنعمل إيه بالظبط', n:'سطر واحد واضح وصورة من الشغل' },
    { t:'قصة عميل حقيقي مع ' + nm, n:'قبل وبعد وكلام العميل نفسه' },
    { t:'قبل وبعد — شغل حقيقي من عندنا', n:'صورتين جانب بعض' },
    { t:'كواليس يوم في ' + nm, n:'فيديو قصير من غير مونتاج كتير' },
    { t:'سؤال للجمهور', n:'سؤال واحد في الستوري وإجابة في البوست' },
    { t:'عرض الشهر — التفاصيل والسعر', n:'السعر واضح في الكابشن' },
    { t:'3 أسباب تخلي الناس تختار ' + nm, n:'نقط مرقمة' },
    { t:'أشهر غلطة في ' + act, n:'نصيحة عملية واحدة' },
    { t:'ترند الشهر — نسخة ' + nm, n:'صوت ترند وفكرة تخصنا' },
    { t:'شهادة عميل', n:'سكرين شوت رسالة عميل بعد إذنه' },
    { t:'جولة سريعة جوه ' + nm, n:'ريل 15 ثانية' },
    { t:'سؤال بيتكرر — الجواب', n:'سؤال من الرسايل' }
  ];
}
function planPersonFor(type){
  const role = (PLAN_TYPES[type] || PLAN_TYPES.post).role;
  const p = DB.people.find(x => x.role === role);
  return p ? p.id : null;
}
function genContentPlan(a, mk){
  const names = (a.publish && a.publish.days && a.publish.days.length) ? a.publish.days : ['السبت','الثلاثاء','الخميس'];
  const dates = monthDates(mk, names);
  if (!dates.length) return null;
  const tg = {};
  planOf(a).forEach(p => { tg[p.k] = Math.max(0, p.t || 0); });
  let posts = tg.posts || 0, reels = tg.reels || 0, stories = tg.stories || 0, usedDefault = false;
  if (!posts && !reels && !stories){
    posts = dates.length; reels = Math.max(1, Math.ceil(dates.length / 2)); stories = dates.length * 2;
    usedDefault = true;
  }
  const angles = planAngles(a), items = [];
  let ai = 0;
  const at = (i, n) => Math.min(dates.length - 1, Math.floor(i * dates.length / n));
  const add = (date, type) => {
    const ang = angles[ai++ % angles.length];
    items.push({ id: uid('pi'), date, type, title: ang.t, note: ang.n, personId: planPersonFor(type), status:'planned', taskId:null });
  };
  for (let i = 0; i < posts; i++) add(dates[at(i, posts)], 'post');
  for (let i = 0; i < reels; i++) add(dates[reels > dates.length ? (i % dates.length) : at(i + 0.5, reels)], 'reel');
  /* stories: spread over every publish day, round robin, so the plan hits the target exactly */
  for (let i = 0; i < stories; i++) add(dates[i % dates.length], 'story');
  /* a monthly report is real work, not a budget: give it the last publish day and an owner */
  const reports = Math.max(0, tg.reports || 0);
  const idFor = role => ((DB.people.find(pp => pp.role === role) || {}).id) || null;
  const repOwner = idFor('media') || idFor('content') || idFor('manager') || ((DB.people[0] || {}).id) || null;
  for (let i = 0; i < reports; i++){
    add(dates[dates.length - 1], 'report');
    const it = items[items.length - 1];
    it.title = 'تقرير أداء ' + arMonth(mk);
    it.note = 'أرقام الشهر: الوصول، التفاعل، أفضل وأضعف بوست، والميزانية المصروفة';
    it.personId = repOwner;   /* the media buyer writes the monthly report */
  }
  const ord = { post:0, reel:1, story:2, report:3 };
  items.sort((x, y) => String(x.date).localeCompare(String(y.date)) || (ord[x.type] - ord[y.type]));
  return { month: mk, at: Date.now(), approved: false, usedDefault, items };
}
function planCounts(cp){
  const c = { post:0, reel:0, story:0, report:0 };
  (cp && cp.items || []).forEach(i => { if (c[i.type] != null) c[i.type]++; });
  return c;
}

/* targets the plan does not reach, in words, so a gap is never hidden */
function planGaps(a, c){
  const tg = {};
  planOf(a).forEach(p => { tg[p.k] = Math.max(0, Number(p.t) || 0); });
  const out = [];
  if ((tg.posts || 0) > c.post) out.push('بوستات ' + c.post + ' من ' + tg.posts);
  if ((tg.reels || 0) > c.reel) out.push('ريلز ' + c.reel + ' من ' + tg.reels);
  if ((tg.stories || 0) > c.story) out.push('ستوريز ' + c.story + ' من ' + tg.stories);
  if ((tg.reports || 0) > c.report) out.push('تقارير ' + c.report + ' من ' + tg.reports);
  return out;
}

/* ---------- view ---------- */
function planSection(a){
  const cp = a.contentPlan;
  let h = planChangeLineHTML(a);
  h += '<div class="sec"><b>بلان المحتوى</b><span>' +
    (cp && cp.items && cp.items.length ? arMonth(cp.month) + ' · ' + cp.items.length + ' بند' : 'مش متولد') + '</span></div>';
  if (!cp || !cp.items || !cp.items.length){
    h += '<div class="card"><div class="empty" style="padding:8px 4px"><b>مفيش بلان لسه</b>التطبيق بيوزّع بوستات وريلز وستوريز الشهر على أيام النشر اللي فوق، وكل بند بيتحوّل تاسك لصاحبه.</div>' +
      (canEditPlan() ? '<button class="btn" data-act="plgen">ولّد بلان الشهر</button>'
        : '<p style="margin:0;opacity:.7;font-size:11px">البلان بيتولّد من المدير أو السوبر أدمن.</p>') + '</div>';
    return h;
  }
  const c = planCounts(cp);
  h += '<div class="card">';
  h += '<div class="pl-sum">' + c.post + ' بوست · ' + c.reel + ' ريل · ' + c.story + ' ستوري' +
    (c.report ? ' · ' + c.report + ' تقرير' : '') +
    (cp.approved ? ' · <b style="color:#2fbf71">معتمد</b>' : ' · <b style="color:#e6b64c">مش معتمد</b>') + '</div>';
  const gaps = planGaps(a, c);
  if (gaps.length) h += '<p style="margin:0 0 8px;color:#f0a23a;font-size:11px">البلان أقل من التارجت: ' + gaps.join(' · ') + '</p>';
  if (cp.usedDefault) h += '<p style="margin:0 0 8px">الأهداف كانت فاضية، فاتعمل البلان على توزيع افتراضي. حدّد الهدف فوق وولّد تاني.</p>';
  let last = '';
  cp.items.forEach(it => {
    if (it.date !== last){ last = it.date; h += '<div class="pl-day">' + fmtDay(it.date) + ' · ' + dayNameOf(it.date) + '</div>'; }
    const ty = PLAN_TYPES[it.type] || PLAN_TYPES.post;
    const p = it.personId ? P(it.personId) : null;
    h += '<div class="pl-item" data-act="plopen" data-id="' + it.id + '"><span class="pl-tag ' + it.type + '">' + ty.l + '</span>' +
      '<div class="pl-t"><b>' + esc(it.title) + '</b><i>' + (p ? esc(p.name) : 'مش متوزع') + (it.taskId ? ' · اتحوّل تاسك' : '') + '</i></div>' +
      '<span class="pl-st ' + it.status + '">' + (PLAN_ST[it.status] || '') + '</span></div>';
  });
  h += '<div class="pl-acts">';
  if (canEditPlan()){
    if (!cp.approved) h += '<button class="btn" data-act="plapprove">اعتمد البلان</button>';
    else h += '<button class="btn" data-act="pldist">وزّع على الفريق</button>';
  }
  h += '<button class="btn ghost" data-act="plprint" style="margin-top:7px">معاينة وطبع PDF</button>';
  if (canEditPlan()) h += '<button class="btn ghost" data-act="plgen" style="margin-top:7px">ولّد تاني</button>';
  h += '</div></div>';
  return h;
}

/* ---------- item editor ---------- */
function openPlanItem(id){
  const a = intakeDraft || A(curAcc);
  if (!a || !a.contentPlan) return;
  const it = a.contentPlan.items.find(x => x.id === id);
  if (!it) return;
  planOpen = { acc: a.id, id: id };
  $('#pb-date').value = it.date || '';
  $('#pb-type').value = it.type || 'post';
  $('#pb-title').value = it.title || '';
  $('#pb-note').value = it.note || '';
  const sel = $('#pb-person');
  sel.innerHTML = '<option value="">مش متوزع</option>' + DB.people.map(p =>
    '<option value="' + p.id + '"' + (p.id === it.personId ? ' selected' : '') + '>' + esc(p.name) + ' — ' + ((roleOf(p)).short || '') + '</option>').join('');
  $$('#pb-status .chip').forEach(b => b.classList.toggle('on', b.dataset.st === it.status));
  $('#planbox').classList.add('open');
}
function planItemSave(){
  const a = intakeDraft || A(planOpen.acc);
  if (!a || !a.contentPlan) return;
  const it = a.contentPlan.items.find(x => x.id === planOpen.id);
  if (!it) return;
  const was = { title: it.title, date: it.date, type: it.type, personId: it.personId };
  it.date = ($('#pb-date') || {}).value || it.date;
  it.type = ($('#pb-type') || {}).value || it.type;
  it.title = (($('#pb-title') || {}).value || '').trim();
  it.note = ($('#pb-note') || {}).value || '';
  it.personId = ($('#pb-person') || {}).value || null;
  const on = $('#pb-status .chip.on');
  if (on) it.status = on.dataset.st;
  if (!it.title){ toast('اكتب عنوان البند'); return; }
  const ord = { post:0, reel:1, story:2 };
  a.contentPlan.items.sort((x, y) => String(x.date).localeCompare(String(y.date)) || (ord[x.type] - ord[y.type]));
  const bits = [];
  if (was.title !== it.title) bits.push('العنوان لـ «' + it.title + '»');
  if (was.date !== it.date) bits.push('اليوم لـ ' + it.date);
  if (was.type !== it.type) bits.push('النوع لـ ' + ((PLAN_TYPES[it.type] || {}).l || it.type));
  if (was.personId !== it.personId) bits.push('المسؤول ' + (it.personId ? ((P(it.personId) || {}).name || 'اتغير') : 'اتشال'));
  if (bits.length) cpLogAdd(a, whoLabel() + ' عدّل بند: ' + bits.join(' · '));
  save(); $('#planbox').classList.remove('open'); renderDrawer();
  toast('البند اتحفظ');
}
function planItemDelete(){
  const a = intakeDraft || A(planOpen.acc);
  if (!a || !a.contentPlan) return;
  const gone = a.contentPlan.items.find(x => x.id === planOpen.id);
  a.contentPlan.items = a.contentPlan.items.filter(x => x.id !== planOpen.id);
  cpLogAdd(a, whoLabel() + ' مسح بند' + (gone && gone.title ? ' «' + gone.title + '»' : ''));
  save(); $('#planbox').classList.remove('open'); renderDrawer();
  toast('البند اتمسح');
}
function planItemToTask(){
  const a = intakeDraft || A(planOpen.acc);
  if (!a || !a.contentPlan) return;
  const it = a.contentPlan.items.find(x => x.id === planOpen.id);
  if (!it) return;
  if (it.taskId){ toast('البند اتحوّل تاسك قبل كده'); return; }
  if (!it.personId){ toast('اختار مين ينفذه الأول'); return; }
  const t = {
    id: uid('t'), title: it.title, brief: planItemBrief(a, it), person: it.personId, account: a.id,
    type: it.type === 'post' ? 'design' : (it.type === 'reel' ? 'video' : 'copy'), prio: 2,
    due: it.date, status:'new', notes: [], history: [{ ts: Date.now(), status:'new' }], planId: it.id
  };
  DB.tasks.unshift(t);
  it.taskId = t.id; it.status = 'doing';
  save(); $('#planbox').classList.remove('open'); renderDrawer();
  toast('اتحوّل تاسك لـ' + (P(it.personId) ? P(it.personId).name : 'الفريق'));
}
function planItemBrief(a, it){
  const L = [];
  L.push('بند من بلان ' + arMonth(a.contentPlan.month) + ' — ' + (PLAN_TYPES[it.type] || {}).l);
  L.push('التاريخ: ' + it.date + ' (' + dayNameOf(it.date) + ')');
  L.push('الفكرة: ' + (it.note || '—'));
  const pb = a.publish || {};
  if (pb.days && pb.days.length) L.push('النشر: ' + pb.days.join(' و') + (pb.time ? ' — ' + pb.time : ''));
  const bl = brandLines(a);
  if (bl.length){ L.push(''); L.push('براند كيت ' + a.name + ':'); bl.forEach(x => L.push(x)); }
  return L.join('\n');
}

/* ---------- approve + distribute ---------- */
function planApprove(a){
  if (!a.contentPlan) return;
  a.contentPlan.approved = true; a.contentPlan.approvedAt = Date.now();
  save(); renderDrawer();
  toast('البلان اتعتمد — تقدر توزّعه على الفريق');
}
function planDistribute(a){
  if (!a.contentPlan) return;
  let made = 0, skipped = 0;
  a.contentPlan.items.forEach(it => {
    if (it.taskId){ skipped++; return; }
    if (!it.personId) it.personId = planPersonFor(it.type);
    if (!it.personId){ skipped++; return; }
    const t = {
      id: uid('t'), title: it.title, brief: planItemBrief(a, it), person: it.personId, account: a.id,
      type: it.type === 'post' ? 'design' : (it.type === 'reel' ? 'video' : 'copy'), prio: 2,
      due: it.date, status:'new', notes: [], history: [{ ts: Date.now(), status:'new' }], planId: it.id
    };
    DB.tasks.unshift(t);
    it.taskId = t.id; it.status = 'doing'; made++;
  });
  save(); renderDrawer();
  toast(made ? 'اتوزّع ' + made + ' تاسك على الفريق' + (skipped ? ' · ' + skipped + ' محتاجين موظف' : '') : 'مفيش حاجة جديدة تتوزّع');
}

/* ---------- PDF document ---------- */
function pdfSafe(s){ return esc(s == null ? '' : String(s)); }
function planPdfHtml(a){
  const cp = a.contentPlan || { items: [], month: monthKeyNow(0) };
  const c = planCounts(cp);
  const bl = a.baseline || {};
  const cols = ((a.brand || {}).colors || []).filter(x => x.hex);
  const pb = a.publish || {};
  const logo = (a.brand && a.brand.logoImg && a.brand.logoImg.dataUrl) ? a.brand.logoImg.dataUrl : null;
  const H = [];
  H.push('<div class="pf-page">');
  H.push('<div class="pf-head"><div class="pf-brand"><img src="data:image/png;base64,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" alt=""><div><b>مجال أجنسي</b><i>سوشيال ميديا · محتوى · إعلانات</i></div></div>' +
    '<div class="pf-title"><h1>خطة محتوى</h1><p>' + pdfSafe(a.name || 'عميل') + ' · ' + pdfSafe(arMonth(cp.month)) + '</p></div></div>');
  const meta = [];
  if (a.activity) meta.push(['النشاط', a.activity]);
  if ((a.platforms || []).length) meta.push(['المنصات', a.platforms.join(' · ')]);
  if (a.packageName) meta.push(['الباقة', a.packageName]);
  if (a.amount) meta.push(['القيمة الشهرية', a.amount + ' ج.م']);
  if (logo) meta.push(['لوجو العميل', '<img class="pf-clogo" src="' + logo + '" alt="">']);
  H.push('<div class="pf-meta">' + meta.map(m => '<div class="pf-m"><b>' + pdfSafe(m[0]) + '</b><span>' + (m[0] === 'لوجو العميل' ? m[1] : pdfSafe(m[1])) + '</span></div>').join('') + '</div>');

  if (bl.followers || bl.posts || bl.engagement || bl.reach || bl.note){
    H.push('<div class="pf-sec">الصفحة لما استلمناها</div>');
    H.push('<div class="pf-base">' +
      '<div><b>' + pdfSafe(bl.followers || '—') + '</b><i>متابعين</i></div>' +
      '<div><b>' + pdfSafe(bl.posts || '—') + '</b><i>عدد البوستات</i></div>' +
      '<div><b>' + pdfSafe(bl.engagement ? bl.engagement + '%' : '—') + '</b><i>متوسط التفاعل</i></div>' +
      '<div><b>' + pdfSafe(bl.reach || '—') + '</b><i>الوصول الشهري</i></div></div>');
    if (bl.note) H.push('<p class="pf-note">' + pdfSafe(bl.note) + '</p>');
  }

  H.push('<div class="pf-sec">أهداف الشهر</div>');
  H.push('<table class="pf-tab"><thead><tr><th>البند</th><th>الهدف</th><th>اتعمل</th></tr></thead><tbody>' +
    planOf(a).map(i => '<tr><td>' + pdfSafe(i.l) + (i.k === 'ads' ? ' (ج.م)' : '') + '</td><td>' + (i.t || 0) + '</td><td>' + (i.d || 0) + '</td></tr>').join('') +
    '</tbody></table>');

  H.push('<div class="pf-sec">البلان — ' + c.post + ' بوست · ' + c.reel + ' ريل · ' + c.story + ' ستوري' +
    (c.report ? ' · ' + c.report + ' تقرير' : '') + '</div>');
  const pgaps = planGaps(a, c);
  if (pgaps.length) H.push('<p class="pf-note" style="color:#8a5a00">البلان أقل من التارجت: ' + pdfSafe(pgaps.join(' · ')) + '</p>');
  if (!cp.items.length) H.push('<p class="pf-note">مفيش بنود في البلان.</p>');
  else {
    H.push('<table class="pf-tab pf-plan"><thead><tr><th style="width:15%">التاريخ</th><th style="width:12%">النوع</th><th>البند</th><th style="width:20%">المسؤول</th></tr></thead><tbody>');
    const seenStory = {};
    cp.items.forEach(it => {
      const p = it.personId ? P(it.personId) : null;
      const day = pdfSafe(dayNameOf(it.date)) + ' ' + pdfSafe(it.date.slice(8) + '/' + it.date.slice(5, 7));
      if (it.type === 'story'){
        if (seenStory[it.date]) return;
        seenStory[it.date] = true;
        const st = cp.items.filter(x => x.type === 'story' && x.date === it.date);
        H.push('<tr><td>' + day + '</td><td>ستوري ×' + st.length + '</td>' +
          '<td>' + pdfSafe(st.map(x => x.title).join(' · ')) + '</td>' +
          '<td>' + pdfSafe(p ? p.name : '—') + '</td></tr>');
        return;
      }
      H.push('<tr><td>' + day + '</td>' +
        '<td>' + pdfSafe((PLAN_TYPES[it.type] || {}).l || '') + '</td>' +
        '<td>' + pdfSafe(it.title) + (it.note ? '<i class="pf-sub">' + pdfSafe(it.note) + '</i>' : '') + '</td>' +
        '<td>' + pdfSafe(p ? p.name : '—') + '</td></tr>');
    });
    H.push('</tbody></table>');
  }

  const idl = [];
  if (cols.length) idl.push(['الألوان', cols.map(x => '<span class="pf-sw"><i style="background:' + pdfSafe(x.hex) + '"></i>' + pdfSafe(x.name || x.hex) + ' ' + pdfSafe(x.hex) + '</span>').join(' ')]);
  if (a.fonts) idl.push(['الخطوط', a.fonts]);
  if (a.style) idl.push(['الستايل', a.style]);
  if (a.brand && a.brand.logo) idl.push(['اللوجو', a.brand.logo]);
  if (pb.days && pb.days.length) idl.push(['النشر', pb.days.join(' و') + (pb.time ? ' — ' + pb.time : '')]);
  const ins = a.instructions || {};
  if (ins.prompt) idl.push(['نبرة الصوت', ins.prompt]);
  if (ins.recommendations) idl.push(['توصيات', ins.recommendations]);
  if (ins.forbidden) idl.push(['ممنوع', ins.forbidden]);
  H.push('<div class="pf-end">');
  if (idl.length){
    H.push('<div class="pf-sec">الهوية والنشر</div><table class="pf-kv"><tbody>' +
      idl.map(x => '<tr><th>' + pdfSafe(x[0]) + '</th><td>' + x[1] + '</td></tr>').join('') + '</tbody></table>');
  }
  H.push('<div class="pf-approve"><b>اعتماد العميل</b><span>الاسم والتوقيع: ______________________________</span><span>التاريخ: ____________</span></div>');
  H.push('</div>');
  H.push('<div class="pf-foot"><span>' + pdfSafe(DB.agency.name || 'مجال أجنسي') + (DB.agency.phone ? ' · ' + pdfSafe(DB.agency.phone) : '') + '</span>' +
    '<span>اتعمل في ' + pdfSafe(isoDay(0)) + '</span></div>');
  H.push('</div>');
  return H.join('');
}
function buildPdfDoc(a){
  const box = $('#pdfdoc');
  if (!box) return;
  box.innerHTML = planPdfHtml(a);
}
function planPreview(){
  const a = intakeDraft || A(curAcc);
  if (!a){ toast('افتح عميل الأول'); return; }
  if (intakeDraft) intakeCollect();
  if (!a.contentPlan || !a.contentPlan.items.length){ toast('ولّد البلان الأول'); return; }
  buildPdfDoc(a);
  $('#pdfview').classList.add('open');
  const pv = $('#pv-doc');
  if (pv) pv.innerHTML = $('#pdfdoc').innerHTML;
}
function planPrintNow(){
  const a = intakeDraft || A(curAcc);
  if (!a) return;
  if (intakeDraft) intakeCollect();
  buildPdfDoc(a);
  const old = document.title;
  document.title = 'خطة محتوى - ' + (a.name || 'عميل') + ' - ' + arMonth((a.contentPlan || {}).month);
  $('#pdfview').classList.remove('open');
  setTimeout(() => {
    try { window.print(); } catch(e){ toast('المتصفح مش سامح بالطبع'); }
    setTimeout(() => { document.title = old; }, 1200);
  }, 120);
}

/* wiring */
if ($('#pb-close')) $('#pb-close').addEventListener('click', () => $('#planbox').classList.remove('open'));
if ($('#pb-save')) $('#pb-save').addEventListener('click', planItemSave);
if ($('#pb-task')) $('#pb-task').addEventListener('click', planItemToTask);
if ($('#pb-del')) $('#pb-del').addEventListener('click', planItemDelete);
if ($('#pb-status')) $('#pb-status').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  $$('#pb-status .chip').forEach(x => x.classList.remove('on'));
  b.classList.add('on');
});
if ($('#pv-close')) $('#pv-close').addEventListener('click', () => $('#pdfview').classList.remove('open'));
if ($('#pv-print')) $('#pv-print').addEventListener('click', planPrintNow);

/* ===== f6.js ===== */


/* ---------- users: add / edit ---------- */
function userForm(userId){
  const old = $('#userf'); if (old) old.remove();
  const u = userId ? PROFILES.find(x => x.id === userId) : null;
  const m = document.createElement('div');
  m.className = 'modal open'; m.id = 'userf';
  if (!u){
    m.innerHTML = '<div class="mcard"><div class="ob-step"><i>＋</i> مستخدم جديد</div>' +
      '<div class="mhead"><b>ضيف حساب</b><button class="ibtn sm" data-x="1">✕</button></div>' +
      '<p class="mhint">الحساب نفسه بيتعمل من لوحة Supabase: Authentication ← Users ← Add user، بالإيميل ' +
      'اسم المستخدم + @majaal.office، وباسورد من الفولت. أول ما يتعمل بيظهر هنا، وتحدد له الصلاحية والموظف اللي هو عليه.</p>' +
      '</div>';
    document.body.appendChild(m);
    m.addEventListener('click', e => { if (e.target === m || e.target.getAttribute('data-x')) m.remove(); });
    return;
  }
  const peopleOpts = ['<option value="">مش مربوط بموظف</option>'].concat(
    DB.people.map(p => '<option value="' + p.id + '"' + (u.personId === p.id ? ' selected' : '') + '>' +
      esc(p.name) + ' — ' + (roleOf(p)).label + '</option>')
  ).join('');
  const supers = PROFILES.filter(x => x.role === 'super' && x.active !== false).length;
  m.innerHTML = '<div class="mcard"><div class="ob-step"><i>✎</i> تعديل مستخدم</div>' +
    '<div class="mhead"><b>' + esc(u.name) + '</b><button class="ibtn sm" data-x="1">✕</button></div>' +
    '<p class="mhint">اسم المستخدم هو الإيميل: ' + esc(u.username) + '@majaal.office. الباسورد بيتغير من لوحة Supabase.</p>' +
    '<div class="field"><label>الاسم</label><input id="uf-name" value="' + esc(u.name) + '"></div>' +
    '<div class="field"><label>الصلاحية</label><select id="uf-role">' +
      Object.keys(ROLE_LBL).map(k => '<option value="' + k + '"' + (u.role === k ? ' selected' : '') + '>' + ROLE_LBL[k] + '</option>').join('') +
    '</select></div>' +
    '<div class="field"><label>الموظف في المكتب</label><select id="uf-person">' + peopleOpts + '</select></div>' +
    '<button class="btn" id="uf-save">احفظ التعديل</button>' +
    (u.role !== 'super' ? '<button class="btn red" id="uf-del" style="margin-top:7px">' + (u.active === false ? 'رجّع الحساب' : 'وقف الحساب') + '</button>' : '') +
    '</div>';
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m || e.target.getAttribute('data-x')) m.remove(); });
  m.querySelector('#uf-save').addEventListener('click', async () => {
    const name = (m.querySelector('#uf-name').value || '').trim();
    const role = m.querySelector('#uf-role').value;
    const personId = m.querySelector('#uf-person').value;
    if (u.role === 'super' && role !== 'super' && supers <= 1){ toast('ده آخر سوبر أدمن — مينفعش يتشال'); return; }
    const { error } = await SB.from('profiles')
      .update({ display_name: name || u.username, role, employee_id: personId || null }).eq('id', u.id);
    if (error){ toast('مش قادر أحفظ — ' + error.message); return; }
    await refreshProfiles(); m.remove(); renderDrawer(); toast('الحساب اتعدّل');
  });
  const del = m.querySelector('#uf-del');
  if (del) del.addEventListener('click', async () => {
    const { error } = await SB.from('profiles').update({ active: u.active === false }).eq('id', u.id);
    if (error){ toast('مش قادر أعدّل — ' + error.message); return; }
    await refreshProfiles(); m.remove(); renderDrawer();
    toast(u.active === false ? 'الحساب رجع' : 'الحساب اتوقف');
  });
}

/* ============================================================
   LOCK SCREEN
   ============================================================ */
let CURRENT = null;                     // { id, name, role, personId } — filled from the profiles row
let PROFILES = [];                      // every login this account is allowed to see
const ME = () => CURRENT;
function isSuper(){ return !!CURRENT && CURRENT.role === 'super'; }
async function refreshProfiles(){
  const { data } = await SB.from('profiles')
    .select('id,username,display_name,role,employee_id,active,created_at').order('created_at');
  PROFILES = (data || []).map(r => ({ id:r.id, username:r.username, name:r.display_name || r.username,
    role:r.role, personId:r.employee_id || '', active:r.active !== false }));
}

const ROLE_LBL = { super:'سوبر أدمن', manager:'مدير', staff:'موظف' };
function myPersonId(){ const u = ME(); return u ? (u.personId || '') : ''; }
function scopedPeople(){ return isSuper() ? DB.people : DB.people.filter(p => p.id === myPersonId()); }
function scopedTasks(){ return isSuper() ? DB.tasks : DB.tasks.filter(t => t.person === myPersonId()); }
function scopedDeliv(){ if (isSuper()) return delivList(); const me = myPersonId(); return delivList().filter(d => d.personId === me); }
function scopedAccounts(){
  if (isSuper()) return DB.accounts;
  const me = myPersonId();
  return DB.accounts.filter(a => (a.team || []).indexOf(me) >= 0 || DB.tasks.some(t => t.account === a.id && t.person === me));
}
function hexBytes(h){ const a = new Uint8Array(h.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
function bytesHex(buf){ return Array.prototype.map.call(new Uint8Array(buf), b => ('0' + b.toString(16)).slice(-2)).join(''); }
async function hashPass(p, saltHex, iter){
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt: hexBytes(saltHex || AUTH.salt), iterations: iter || AUTH.iter, hash:'SHA-256' }, key, 256);
  return bytesHex(bits);
}
function newSalt(){
  const a = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
  else for (let i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256);
  return bytesHex(a);
}
function lkHide(){ const l = $('#lock'); if (l) l.classList.remove('open'); }
function lkShow(){ const l = $('#lock'); if (l){ l.classList.add('open'); } const p = $('#lk-pass'); if (p) p.value = ''; const e = $('#lk-err'); if (e) e.textContent = ''; }
function lkRemember(){ try { localStorage.setItem(LOCKKEY, '1'); } catch(e){} }
function lkForget(){ try { localStorage.removeItem(LOCKKEY); } catch(e){} }
function lkErr(msg){ const e = $('#lk-err'); if (e) e.textContent = msg; const l = $('#lock'); if (l){ l.classList.remove('shake'); void l.offsetWidth; l.classList.add('shake'); } }
function setSession(u){ CURRENT = u; }
function emailFor(un){
  const s = String(un || '').trim();
  return s.indexOf('@') >= 0 ? s : s + '@majaal.office';
}
async function lkTry(){
  const un = ($('#lk-user').value || '').trim();
  const pw = ($('#lk-pass').value || '');
  if (!un){ lkErr('اكتب اسم المستخدم'); return; }
  if (!pw){ lkErr('اكتب كلمة السر'); return; }
  const btn = $('#lk-go'); if (btn){ btn.textContent = 'بيفتح…'; btn.disabled = true; }
  let result = false;
  try {
    const { error } = await SB.auth.signInWithPassword({ email: emailFor(un), password: pw });
    if (!error) result = await afterAuth();
  } catch (e) { result = false; }
  if (btn){ btn.textContent = 'افتح المكتب'; btn.disabled = false; }
  if (result === true) return;
  lkErr(typeof result === 'string' ? result : 'اسم المستخدم أو كلمة السر مش مظبوطين');
}
async function afterAuth(){
  /* The open has to be as short as the network allows. The session already holds the user, so
     the server round trip to getUser is only a fallback, and the three independent reads after
     the profile - the team list, the office data and the permissions - go out together instead
     of one after another. Three waves instead of five, and nothing is drawn before its data. */
  let user = null;
  try {
    const s0 = await SB.auth.getSession();
    user = (s0 && s0.data && s0.data.session) ? s0.data.session.user : null;
  } catch (e) {}
  if (!user){
    try { const r = await SB.auth.getUser(); user = r && r.data ? r.data.user : null; } catch (e) {}
  }
  if (!user) return false;
  const { data: prof, error } = await SB.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) return 'مش قادر أقرا الحساب — جرّب تاني';
  if (!prof) return 'الحساب مش متفعّل — كلّم مدير المكتب';
  if (prof.active === false) return 'الحساب موقوف — كلّم مدير المكتب';
  CURRENT = { id: prof.id, name: prof.display_name || prof.username, role: prof.role, personId: prof.employee_id || '' };
  const [, ok] = await Promise.all([
    refreshProfiles().catch(function(){ return false; }),
    loadAll().catch(function(){ return false; }),
    loadPerms().catch(function(){ return false; })
  ]);
  if (!ok){ CURRENT = null; return 'مش قادر أجيب بيانات المكتب — جرّب تاني'; }
  lkHide();
  afterLogin();
  try { if (window.__ensurePush) window.__ensurePush(); } catch(e){}
  if (!DB.accounts.length && !DB.ui.onboarded) showOnboard();
  try { document.body.setAttribute('data-boot', 'ready'); } catch(e){}
  return true;
}
function afterLogin(){
  try { liveStart(); } catch(e){}
  const u = ME();
  toast(u ? ('أهلاً ' + String(u.name || '').split(' ')[0]) : 'أهلاً');
  placeAll(); refreshDeliveryRoom(); renderDrawer();
  if ($('#sheet').classList.contains('open') && selectedId) renderSheet(P(selectedId));
}

if ($('#lk-go')) $('#lk-go').addEventListener('click', lkTry);
['lk-user', 'lk-pass'].forEach(id => {
  const i = $('#' + id);
  if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') lkTry(); });
});
async function boot(){
  lkShow();                              // nothing is visible until a session is proven
  try {
    const { data } = await SB.auth.getSession();
    if (data && data.session){
      let r = await afterAuth();
      if (r !== true){
        /* one retry: a slow or dropped first load must not read as "it logged me out" */
        await new Promise(res => setTimeout(res, 900));
        r = await afterAuth();
      }
      if (r === true) return;
      await SB.auth.signOut();
      lkErr(typeof r === 'string' ? r : 'ادخل تاني');
    }
  } catch (e) {}
}
try { var __b = document.getElementById('lk-build'); if (__b) __b.textContent = BUILD; } catch(e){}

/* a deploy has to reach him without him knowing what a hard reload is.
   Ask the server for its build id; if it is not this page's, reload once with a
   cache-busting query. One reload, recorded, so it can never loop. */
async function checkBuild(){
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    const srv = String((j && j.build) || '');
    if (!srv || srv === BUILD) return;
    /* One reload per build, but the record EXPIRES. It used to last forever, so a reload that did not
       land, or an app closed while it was happening, stranded the phone on the old build with no way
       back except clearing site data. That is how his device sat on an old bar for hours. */
    let done = '', at = 0;
    try { done = sessionStorage.getItem('zz-build-reload') || ''; at = Number(sessionStorage.getItem('zz-build-at') || 0) || 0; } catch(e){}
    const retry = (done !== srv) || (Date.now() - at > 45000);
    try { sessionStorage.setItem('zz-build-reload', srv); sessionStorage.setItem('zz-build-at', String(Date.now())); } catch(e){}
    if (!retry){ showBuildChip(srv); return; }
    try { const reg = await navigator.serviceWorker.getRegistration(); if (reg && reg.update) reg.update(); } catch(e){}
    const u = location.pathname + '?v=' + encodeURIComponent(srv) + (location.hash || '');
    location.replace(u);
  } catch(e){}
}
/* If the page has tried to move to the new build and is still on the old one, it says so with a
   button instead of staying quietly stale. This chip is the WHOLE recovery: no site-data clearing,
   no uninstall, no second hard reload from him. */
function showBuildChip(srv){
  try {
    if (document.getElementById('build-chip')) return;
    const b = document.createElement('button');
    b.id = 'build-chip'; b.type = 'button'; b.textContent = 'تحديث';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 96px);z-index:99;font:inherit;font-size:13.5px;font-weight:800;color:#0b1622;background:#e6b64c;border:0;border-radius:999px;padding:11px 18px;box-shadow:0 10px 24px rgba(0,0,0,.45)';
    b.addEventListener('click', async () => {
      try { const reg = await navigator.serviceWorker.getRegistration(); if (reg && reg.update) reg.update(); } catch(e){}
      try { sessionStorage.removeItem('zz-build-reload'); sessionStorage.removeItem('zz-build-at'); } catch(e){}
      /* a URL that has never been requested cannot come out of a cache */
      location.replace(location.pathname + '?v=' + encodeURIComponent(srv) + '&r=' + Date.now());
    });
    document.body.appendChild(b);
  } catch(e){}
}
setTimeout(checkBuild, 1200);
setTimeout(() => { try { checkBuild(); } catch(e){} }, 12000);

boot();
SB.auth.onAuthStateChange(evt => {
  if (evt === 'SIGNED_OUT'){ CURRENT = null; PROFILES = []; DB = seed(); lkShow(); }
});
/* the office never stands without a session: if anything clears it - an expired token, a failed
   refresh, a dropped realtime channel - the lock comes back instead of an empty room */
setInterval(() => {
  try {
    if (!CURRENT && !window.__v6 && !$('#lock').classList.contains('open')){
      lkShow();
      document.body.setAttribute('data-boot', 'lock');
    }
  } catch(e){}
}, 1200);

/* ============================================================
   DRAWER EVENTS · ACCOUNT FORM · ONBOARDING · INIT
   ============================================================ */
$('#dr-body').addEventListener('click', e => {
  const row = e.target.closest('[data-menu]');
  if (row){ kitEdit = false; pubEdit = false; menuGo(row.dataset.menu); return; }
  const rep = e.target.closest('[data-act="rep-open"]');
  if (rep){ delivFilter.acc = rep.dataset.id || ''; LB.tab = 'deliv'; openSection('library'); return; }
});
$('#dr-back').addEventListener('click', () => { drawerUp(); });
$('#dr-close').addEventListener('click', closeDrawer);
try {
  SB.auth.onAuthStateChange(evt => { if (evt === 'SIGNED_OUT') liveStop(); });
} catch(e){}

$('#dr-body').addEventListener('click', e => {
  const dayBtn = e.target.closest('#in-days .chip');
  if (dayBtn){ dayBtn.classList.toggle('on'); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'apyes' || act === 'apno'){
    PERM.decide(b.dataset.id, act === 'apyes').then(function(ok){
      if (ok){ renderDrawer(); toast(act === 'apyes' ? 'وافقت — الشغل هيكمّل' : 'رفضت'); } });
    return;
  }
  if (act === 'apstand'){
    const a0 = ((DB.perm && DB.perm.approvals) || []).find(function(x){ return x.id === b.dataset.id; });
    if (!a0) return;
    if (!confirm('موافقة دائمة لـ ' + (((P(a0.employee_id) || {}).name) || '') + ' على ' + (ACT_AR[a0.action] || a0.action) + '؟')) return;
    PERM.decide(a0.id, true).then(function(){ return PERM.grantStanding(a0.employee_id, a0.permission, a0.channel_id); })
      .then(function(ok){ if (ok){ renderDrawer(); toast('بقى دائم — وتقدر تلغيها من هنا'); } });
    return;
  }
  if (act === 'pgrevoke'){ PERM.revokeStanding(b.dataset.id).then(function(ok){ if (ok){ renderDrawer(); toast('الموافقة الدائمة اتلغت'); } }); return; }
  if (act === 'fillslot'){ openSlot(b.dataset.desk); return; }
  if (act === 'person'){ selectPerson(b.dataset.id, true); return; }   /* the drawer stays underneath: back closes the sheet, then the drawer */
  if (act === 'task'){ if (b.dataset.id){ selectPerson(b.dataset.id, true); } return; }
  if (act === 'openacc'){ openIntake(b.dataset.id); return; }
  if (act === 'back-clients'){ drTab = 'clients'; openDrawer('clients'); return; }
  if (act === 'addclient'){ openIntake(null); return; }
  if (act === 'isave'){ intakeSave(); return; }
  if (act === 'idel'){
    const a = intakeDraft; if (!a) return;
    if (!confirm('تمسح ' + (a.name || 'العميل') + ' وكل حاجة متسجلة عليه؟')) return;
    DB.accounts = DB.accounts.filter(x => x.id !== a.id);
    save(); intakeDraft = null; drTab = 'clients'; openDrawer('clients'); refreshDeliveryRoom();
    toast('العميل اتمسح'); return;
  }
  if (act === 'logoup'){ const f = $('#in-logoimg'); if (f) f.click(); return; }
  if (act === 'logodel'){ const a = intakeDraft; if (a && a.brand){ a.brand.logoImg = null; save(); renderDrawer(); toast('لوجو العميل اتشال'); } return; }
  if (act === 'refimg'){ const f = $('#in-refimg'); if (f) f.click(); return; }
  if (act === 'refvid'){ const f = $('#in-refvid'); if (f) f.click(); return; }
  if (act === 'refdel'){ const a = intakeDraft; if (a){ a.refs.splice(Number(b.dataset.i), 1); save(); renderDrawer(); } return; }
  if (act === 'cpick'){
    const i = b.dataset.i;
    const inp = document.createElement('input'); inp.type = 'color';
    const cur = $('#in-ch-' + i);
    inp.value = (cur && /^#[0-9a-fA-F]{6}$/.test(cur.value)) ? cur.value : '#e6b64c';
    inp.style.position = 'fixed'; inp.style.opacity = '0'; document.body.appendChild(inp);
    inp.addEventListener('change', () => {
      if (cur) cur.value = inp.value;
      try { b.style.background = inp.value; } catch(err){}
      inp.remove();
    });
    inp.click(); return;
  }
  if (act === 'goroom'){ closeDrawer(); setNav('deliv'); flyToRoom('deliveries'); return; }
  if (act === 'room'){ closeDrawer(); setNav(null); flyToRoom(b.dataset.id); return; }
  if (act === 'dstat'){
    const d = DB.deliveries.find(x => x.id === b.dataset.dl); if (!d) return;
    d.status = b.dataset.k; d.history.push({ ts: Date.now(), status: d.status });
    save(); renderDrawer(); refreshDeliveryRoom();
    toast('التسليم بقى ' + delivStatus(d.status).l);
    return;
  }
  if (act === 'dv-share-item'){ dvShareItem(b.dataset.item); return; }
  if (act === 'dv-how'){ dvHow(b.dataset.item); return; }
  if (act === 'dv-share'){ dvShare(b.dataset.dl); return; }
  if (act === 'dv-open'){ dvOpen(b.dataset.dl); return; }
  if (act === 'dv-more'){ const box = $('#dvm-' + b.dataset.dl); if (box) box.classList.toggle('hide'); return; }
  if (act === 'dv-acc'){ delivFilter.acc = b.dataset.id || ''; renderDrawer(); return; }
  if (act === 'lb-tab'){ LB.tab = b.dataset.id === 'deliv' ? 'deliv' : 'all'; renderDrawer(); const lbd0 = $('#dr-body'); if (lbd0) lbd0.scrollTop = 0; return; }
  if (act === 'lb-acc'){ const lv = b.dataset.id || ''; LB.f.acc = (LB.f.acc === lv ? '' : lv); renderDrawer(); return; }
  if (act === 'lb-state' || act === 'lb-kind' || act === 'lb-month' || act === 'lb-person'){
    const map = act === 'lb-state' ? LB.f.states : act === 'lb-kind' ? LB.f.kinds : act === 'lb-month' ? LB.f.months : LB.f.people;
    const lk = b.dataset.id || '';
    if (lk){ if (map[lk]) delete map[lk]; else map[lk] = true; }
    renderDrawer(); return;
  }
  if (act === 'lb-clear-state'){ LB.f.states = {}; renderDrawer(); return; }
  if (act === 'lb-clear-kind'){ LB.f.kinds = {}; renderDrawer(); return; }
  if (act === 'lb-clear-month'){ LB.f.months = {}; renderDrawer(); return; }
  if (act === 'lb-clear-person'){ LB.f.people = {}; renderDrawer(); return; }
  if (act === 'lb-clear-all'){ LB.q = ''; LB.f = { acc:'', states:{}, kinds:{}, people:{}, months:{} }; renderDrawer(); return; }
  if (act === 'lb-more'){ const lbcard = b.closest('.lb-card'); const lbe = lbcard ? lbcard.querySelector('.lb-d') : null;
    if (lbe){ lbe.classList.toggle('hide'); b.textContent = lbe.classList.contains('hide') ? 'التفاصيل' : 'اقفل'; } return; }
  if (act === 'lb-open'){ dvOpen(b.dataset.dl); return; }
  if (act === 'lb-openchat'){ lbOpenChat(b.dataset.msg); return; }
  if (act === 'lb-deliv'){ LB.tab = 'deliv'; delivFilter.acc = b.dataset.acc || ''; dvKind = ''; dvState = 'all'; dvQ = ''; renderDrawer(); return; }
  if (act === 'dv-kind'){ dvKind = b.dataset.id || ''; renderDrawer(); return; }
  if (act === 'dv-state'){ const sid = b.dataset.id || ''; dvState = (dvState === sid ? 'all' : sid); renderDrawer(); return; }
  if (act === 'kit-edit'){ kitEdit = true; renderDrawer(); return; }
  if (act === 'kit-cancel'){ kitEdit = false; renderDrawer(); return; }
  if (act === 'kit-save'){
    const a = A(curAcc); if (!a) return;
    $$('#dr-body [data-cn]').forEach(inp => {
      const i = Number(inp.getAttribute('data-cn'));
      if (!a.brand.colors[i]) a.brand.colors[i] = { name:'', hex:'' };
      a.brand.colors[i].name = inp.value;
    });
    $$('#dr-body [data-ch]').forEach(inp => {
      const i = Number(inp.getAttribute('data-ch'));
      if (!a.brand.colors[i]) a.brand.colors[i] = { name:'', hex:'' };
      a.brand.colors[i].hex = inp.value.trim();
    });
    a.brand.logo = $('#bk-logo').value;
    a.brand.tone = $('#bk-tone').value;
    a.brand.sizes = $('#bk-sizes').value;
    a.brand.platforms = $('#bk-plat').value;
    save(); kitEdit = false; renderDrawer();
    toast('البراند كيت اتحفظ');
    return;
  }
  if (act === 'pub-edit'){ pubEdit = true; renderDrawer(); return; }
  if (act === 'pub-save'){
    const a = A(curAcc); if (!a) return;
    a.publish = {
      days: Array.prototype.slice.call($$('#pub-days .chip.on')).map(c => c.dataset.day),
      time: $('#pub-time').value.trim(), note: $('#pub-note').value.trim()
    };
    save(); pubEdit = false; renderDrawer();
    toast('جدول النشر اتحفظ');
    return;
  }
  if (act === 'plan-save'){
    if (!canEditPlan()){ toast('الأهداف بتتعدل من المدير أو السوبر أدمن'); return; }
    const a = A(curAcc); const i = Number(b.dataset.i);
    const t = $('#dr-body [data-pt="' + i + '"]'), d = $('#dr-body [data-pd="' + i + '"]');
    if (!a) return;
    if (applyPlanEdit(a, i, t && t.value, d && d.value)){ renderDrawer(); toast('البلان اتحدث'); }
    return;
  }
  if (act === 'saveagency'){
    DB.agency.name = $('#ag-name').value; DB.agency.tagline = $('#ag-tag').value; DB.agency.phone = $('#ag-phone').value;
    save(); toast('اتحفظ'); return;
  }
  if (act === 'adduser'){ userForm(null); return; }
  if (act === 'edituser'){ userForm(b.dataset.id); return; }
  if (act === 'lock'){ try { SB.auth.signOut(); } catch(e){} CURRENT = null; PROFILES = []; DB = seed(); lkShow(); closeDrawer(); closeSheet(); return; }
  if (act === 'signout'){
    if (!signOutArmed){
      signOutArmed = Date.now();
      renderDrawer();
      toast('اضغط خروج تاني للتأكيد');
      setTimeout(() => { signOutArmed = 0; try { renderDrawer(); } catch(e){} }, 6000);
      return;
    }
    doSignOut();
    return;
  }
  if (act === 'uplogo'){ const f = $('#logo-file'); if (f) f.click(); return; }
  if (act === 'resetlogo'){ DB.ui.logo = ''; save(); location.reload(); return; }
  if (act === 'export') exportJSON();
  if (act === 'import'){ const f = $('#imp-file'); if (f) f.click(); }
  if (act === 'reset'){
    if (confirm('هتمسح كل البيانات (عملاء، موظفين، مهام، تسليمات) وتبدأ من الصفر. متأكد؟')){
      DB = seed(); DIRTY = true; flush().then(() => location.reload()); return;
    }
  }
  if (act === 'leads'){ openLeads(); return; }
  if (act === 'plgen'){
    if (!canEditPlan()){ toast('البلان بيتولّد من المدير أو السوبر أدمن'); return; }
    const a2 = intakeDraft || A(curAcc); if (!a2) return;
    if (a2.contentPlan && a2.contentPlan.items && a2.contentPlan.items.length){
      const tsk = (a2.contentPlan.items || []).filter(i => i.taskId).length;
      if (!confirm('فيه بلان متولد بالفعل (' + a2.contentPlan.items.length + ' بند' + (tsk ? ' و' + tsk + ' تاسك' : '') +
        '). نولّد واحد جديد ونمسح القديم؟ التاسكات اللي محدش بدأها هتتشال.')) return;
    }
    if (intakeDraft) intakeCollect();
    const cp = genContentPlan(a2, monthKeyNow(0));
    if (!cp){ toast('مفيش أيام نشر في الشهر ده'); return; }
    const retired = retirePlanTasks(a2);
    a2.contentPlan = cp;
    cpLogAdd(a2, whoLabel() + ' ولّد بلان ' + arMonth(cp.month) + ' — ' + cp.items.length + ' بند' +
      (retired.removed ? ' · شال ' + retired.removed + ' تاسك قديم' : '') +
      (retired.kept ? ' · ساب ' + retired.kept + ' تاسك بدأها الفريق' : ''));
    commitDraft(a2); renderDrawer();
    if (retired.kept) toast('فيه ' + retired.kept + ' تاسك من البلان القديم بدأها الفريق — سيبتها زي ما هي');
    toast('اتولد ' + cp.items.length + ' بند للشهر');
    return;
  }
  if (act === 'plopen'){
    if (!canEditPlan()){ toast('تعديل بنود البلان من المدير أو السوبر أدمن'); return; }
    openPlanItem(b.dataset.id); return;
  }
  if (act === 'plapprove'){
    if (!canEditPlan()){ toast('اعتماد البلان من المدير أو السوبر أدمن'); return; }
    const a3 = intakeDraft || A(curAcc); if (!a3) return;
    if (intakeDraft) intakeCollect();
    planApprove(a3);
    if (a3.contentPlan) cpLogAdd(a3, whoLabel() + ' اعتمد بلان ' + arMonth(a3.contentPlan.month));
    commitDraft(a3); renderDrawer();
    return;
  }
  if (act === 'pldist'){
    if (!canEditPlan()){ toast('التوزيع من المدير أو السوبر أدمن'); return; }
    const a4 = intakeDraft || A(curAcc); if (!a4) return;
    if (intakeDraft) intakeCollect();
    const before = DB.tasks.length;
    planDistribute(a4);
    if (a4.contentPlan) cpLogAdd(a4, whoLabel() + ' وزّع بلان ' + arMonth(a4.contentPlan.month) + ' على الفريق — ' + (DB.tasks.length - before) + ' تاسك');
    commitDraft(a4); renderDrawer();
    return;
  }
  if (act === 'plprint'){ planPreview(); return; }
});
$('#dr-body').addEventListener('click', e => {
  const c = e.target.closest('.chip'); if (!c) return;
  if (c.dataset.plat || c.dataset.day) c.classList.toggle('on');
});
$('#btn-menu').addEventListener('click', () => { setNav(null); openDrawer('menu'); });

function newAccount(name, platforms, fee, publish){
  const a = {
    id: uid('a'), name, platforms: platforms || [], status: 'نشط', fee: Number(fee) || 0,
    notes: '', brand: freshBrand(), plan: freshPlan(),
    social: { instagram:'', facebook:'', tiktok:'', linkedin:'' },
    links: { site:'', facebook:'', instagram:'', tiktok:'', linkedin:'', whatsapp:'', x:'' },
    publish: publish || { days: [], time: '', note: '' }, team: []
  };
  DB.accounts.push(a); save();
  return a;
}
function serializeDB(){
  const out = JSON.parse(JSON.stringify(DB));
  out.v = 4;
  out.exportedAt = new Date().toISOString();
  out.app = 'majaal-office-v4';
  return JSON.stringify(out, null, 2);
}
function mergeDB(obj){
  if (!obj || typeof obj !== 'object') return { ok:false, msg:'الملف مش صالح — البيانات الحالية زي ما هي' };
  if (obj.v !== 4) return { ok:false, msg:'نسخة الملف مختلفة (v' + (obj.v == null ? '?' : obj.v) + ') — محتاج ملف من نفس النسخة. البيانات الحالية زي ما هي' };
  if (!Array.isArray(obj.people) || !Array.isArray(obj.accounts) || !Array.isArray(obj.tasks) || !Array.isArray(obj.deliveries))
    return { ok:false, msg:'الملف ناقص جداول — البيانات الحالية زي ما هي' };
  let added = 0, updated = 0;
  const put = (arr, item) => {
    if (!item || !item.id) return;
    const i = arr.findIndex(x => x.id === item.id);
    if (i >= 0){ arr[i] = item; updated++; } else { arr.push(item); added++; }
  };
  obj.accounts.forEach(a => put(DB.accounts, a));
  obj.people.forEach(p => put(DB.people, p));
  obj.tasks.forEach(t => put(DB.tasks, t));
  obj.deliveries.forEach(d => put(DB.deliveries, d));
  if (obj.agency && typeof obj.agency === 'object'){
    if (!DB.agency) DB.agency = { name:'', tagline:'', phone:'' };
    ['name', 'tagline', 'phone'].forEach(k => {
      const v = obj.agency[k];
      if (v != null && String(v).trim() && !String(DB.agency[k] == null ? '' : DB.agency[k]).trim()) DB.agency[k] = v;
    });
  }
  normalize();
  return { ok:true, added, updated };
}
function exportJSON(){
  const blob = new Blob([serializeDB()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'majaal-office-' + isoDay(0) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('النسخة نزلت');
}

/* ---------- onboarding ---------- */
function showOnboard(){
  $('#onboard').classList.add('open');
  setTimeout(() => { const i = $('#ob-name'); if (i) i.focus(); }, 200);
}
function hideOnboard(){ $('#onboard').classList.remove('open'); DB.ui.onboarded = true; save(); }
$('#ob-chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  b.classList.toggle('on');
});
$('#ob-add').addEventListener('click', () => {
  const name = ($('#ob-name').value || '').trim();
  if (!name){ toast('اكتب اسم العميل الأول'); return; }
  const plats = $$('#ob-chips .chip.on').map(c => c.dataset.p);
  const a = newAccount(name, plats, $('#ob-fee').value, { days: [], time: '', note: '' });
  hideOnboard();
  refreshDeliveryRoom();
  openIntake(a.id);
  toast('كمّل بيانات ' + name + ' واحفظ');
});
$('#ob-skip').addEventListener('click', () => { hideOnboard(); toast('ماشي — تقدر تضيف عميل من تحت في أي وقت'); });
$('#ob-close').addEventListener('click', hideOnboard);


/* ================= one conversation: him and the ops manager ================= */
function opsManager(){
  /* the operations manager sits in the manager's office; other department managers share the role key,
     so bind on the desk until the departments table is read (department shell) */
  return DB.people.find(p => p.role === 'manager' && p.deskId === 'd-mgr')
      || DB.people.find(p => p.role === 'manager')
      || DB.people.find(p => p.role === 'saleslead')
      || DB.people[0] || null;
}
function convoMsgList(p){ return (p && Array.isArray(p.chat)) ? p.chat : []; }
function convoIsMine(m){
  const u = ME();
  if (m.author) return !!(u && m.author === u.username);
  return m.who === 'me';
}
/* a typing line that is tied to real state: it shows only while the last thing said in this
   thread is his, and no answer from the other side has landed after it. */
/* what the other side is doing, only as far as the data can prove it.
   Nothing here is on a timer: if the app cannot tell, it shows the last true stage. */
function threadStatus(list, name){
  if (!list || !list.length) return '';
  const last = list[list.length - 1];
  if (!convoIsMine(last)) return '';
  /* what we can actually prove: the row went into the database. We do not track the other side opening the
     thread, so we never claim it was read — that was the line he objected to this morning. */
  return 'اتبعتت';
}

/* ---------- taking a message out of the chat ----------
   The gesture is a press-and-hold on the bubble, and the three ways it could go wrong are handled here
   rather than hoped away: a hold that moves is a scroll and is cancelled, a hold that ends before the timer
   is a tap and does nothing, and the menu opens under the finger so nothing jumps. Copy takes the row's own
   text, not its HTML, so line breaks and emojis come out exactly as they went in. */
let __pressTimer = null, __pressAt = null, __pressEl = null;
const PRESS_MS = 450, PRESS_SLOP = 10;
function msgMenuClose(){
  const m = $('#cv-msgmenu'); if (m){ m.remove(); }
  __pressEl = null;
}
function msgMenuOpen(el, id, x, y){
  msgMenuClose();
  const hit = msgById(id); if (!hit) return;
  const m = hit.m;
  const box = document.createElement('div');
  box.id = 'cv-msgmenu';
  box.className = 'cv-msgmenu';
  box.innerHTML = '<div class="cv-rxrow">' + RX.map(x => '<button data-rx="' + x.k + '" aria-label="' + x.k + '">' + x.g + '</button>').join('') + '</div>' +
    '<button data-mm="copy">نسخ النص</button>' +
    (typeof navigator !== 'undefined' && navigator.share ? '<button data-mm="share">شير</button>' : '') +
    '<button data-mm="close">إلغاء</button>';
  document.body.appendChild(box);
  const r = box.getBoundingClientRect();
  const left = Math.min(Math.max(8, x - r.width / 2), window.innerWidth - r.width - 8);
  const top = Math.min(Math.max(8, y - r.height - 12), window.innerHeight - r.height - 8);
  box.style.left = left + 'px'; box.style.top = top + 'px';
  __pressEl = el;
  box.addEventListener('click', async ev => {
    const rb = ev.target.closest('[data-rx]');
    if (rb){ const k = rb.getAttribute('data-rx'); msgMenuClose(); rxToggle(id, k); return; }
    const b = ev.target.closest('[data-mm]'); if (!b) return;
    const act = b.getAttribute('data-mm');
    if (act === 'close'){ msgMenuClose(); return; }
    const text = String(m.text || '');
    if (act === 'copy'){
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
        else { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
        toast('اتنسخ — الصقه زي ما هو');
      } catch(e){ toast('مش قادر أنسخ'); }
      msgMenuClose(); return;
    }
    if (act === 'share'){
      try { await navigator.share({ text: text }); } catch(e){}
      msgMenuClose(); return;
    }
  });
}
/* THE DECISION IS HIS MESSAGE. Tapping an action writes nothing by itself: it puts the sentence in his own
   composer and he sends it like anything else. The employee receives a normal message, the thread shows it as
   his, and no second hidden channel records decisions the app made on his behalf. */
const DACT_TEXT = {
  changes:  'محتاج تعديل على التسليم ده: '
};

/* ===== the approval bar =====
   Order is fixed and it is the same on every deliverable: موافق / تعديل / ارفض.
   ابعت للعميل does not exist until موافق has been recorded on the delivery row itself, which is the
   same record the post card reads — one decision, one place, and two screens that cannot disagree.
   Nothing here claims a decision that did not come back from the database. */
const APPR = {};        /* message id -> this session's decision / open reason panel */
const DMETA = {};       /* delivery id -> { decision, note } read from the row */
function dvFor(m){ try { return delivForMsg(m); } catch(e){ return null; } }
/* ONE ITEM, ONE RECORD, CHOSEN BY WHETHER A DELIVERY ROW EXISTS. A message that resolves to a delivery
   reads and writes the delivery (review_delivery_v2, the same call the post card makes). A message with no
   delivery row reads and writes messages.data.review. For any given item exactly one of the two exists,
   so the two can never disagree about the same thing. */
/* ONE HOME FOR A DECISION. data.verdict on the row that represents the piece, joined by piece id:
   the message row for a piece delivered in chat, the delivery row for a piece that has one.
   {state, note, msg_id, at, by, piece} with by 'chat' for his words and 'button' for a tap.
   Everything else is legacy and is only read when this is absent, so nothing written before
   tonight disappears. When a message and a delivery both carry one, the newer `at` wins. */
function verdictOfRow(r){
  if (!r) return null;
  const v = (r.data && r.data.verdict) || r.verdict;
  if (!v) return null;
  const map = {approved:'approved','تمام':'approved','معتمد':'approved',
    changes:'changes','مطلوب تعديل':'changes','تعديل':'changes',
    rejected:'rejected','مرفوض':'rejected','رفض':'rejected'};
  return { decision: map[String(v.state || '').trim()] || 'changes', note: v.note || '', at: v.at || '' };
}
function apprOf(m, dv){
  if (APPR[m.id]) return APPR[m.id];
  const vr = verdictOfRow(dv) || verdictOfRow(m);
  if (vr && (vr.decision === 'approved' || vr.decision === 'changes' || vr.decision === 'rejected')) return vr;
  if (dv){
    const meta = DMETA[dv.id];
    if (meta && meta.decision) return { decision: meta.decision, note: meta.note || '', at: '' };
    return { decision: '' };
  }
  const rv = m.review;
  if (rv && rv.decision) return { decision: rv.decision, note: rv.note || '', at: rv.at || '' };
  return { decision: '' };
}
/* a message from the employee that carries a finished thing: a picture, a video, a file */
function isDeliverable(m){
  if (!m) return false;
  if (convoIsMine(m)) return false;
  if (m.filePath) return true;
  return !!(m.fileMime && /^(image|video)\//i.test(m.fileMime));
}
/* the write for the no-delivery case: one column, one row, and the returned row is what decides whether
   the bar may show a decision. A refused update is not a recorded decision. */
async function messageReview(msgId, decision, note){
  const cur = await SB.from('messages').select('id,data').eq('id', msgId).maybeSingle();
  if (cur && cur.error) throw new Error(cur.error.message || 'read failed');
  if (!cur || !cur.data) throw new Error('الصف مش موجود');
  const data = JSON.parse(JSON.stringify(cur.data.data || {}));
  data.review = { decision: decision, note: note || '', at: new Date().toISOString(), by: 'owner' };
  /* the same decision, in the field the library reads, so a word in the chat and a tap on a card
     land in one place instead of two */
  data.verdict = { state: decision, note: note || '', msg_id: msgId, at: data.review.at,
    by: 'chat', piece: (cur.data.data && cur.data.data.piece) || null };
  const up = await SB.from('messages').update({ data: data }).eq('id', msgId).select();
  if (up && up.error) throw new Error(up.error.message || 'update failed');
  const row = up && up.data && up.data[0];
  const got = row && row.data && row.data.review ? row.data.review.decision : '';
  if (got !== decision) throw new Error('القرار ماتحفظش على الرسالة');
  const hit = msgById(msgId);
  if (hit && hit.m) hit.m.review = data.review;
  return data.review;
}
function apprHTML(m, dv){
  if (m && m.bar === 'off') return '';   /* marked not-an-approval: the file stays, the bar does not */
  if (!dv && !isDeliverable(m)) return '';
  const st = apprOf(m, dv);
  if (st.decision === 'approved'){
    return '<div class="cv-state"><span class="pill ok">✓ معتمد</span>' +
      '<button class="lnk" data-act="dact" data-msg="' + esc(m.id) + '" data-do="reset">تغيير القرار</button></div>' +
      '<button class="cv-send-client" data-act="dsend" data-msg="' + esc(m.id) + '">ابعت للعميل</button>';
  }
  if (st.decision === 'rejected'){
    return '<div class="cv-state"><span class="pill no">مرفوض</span>' +
      (st.note ? '<span class="why">' + esc(st.note) + '</span>' : '') +
      '<button class="lnk" data-act="dact" data-msg="' + esc(m.id) + '" data-do="reset">تغيير القرار</button></div>' +
      '<div class="cv-appr one"><button data-act="dact" data-msg="' + esc(m.id) + '" data-do="changes">تعديل</button></div>';
  }
  if (st.panel === 'reason'){
    return '<div class="cv-reason"><textarea data-reason="' + esc(m.id) + '" placeholder="اكتب سبب الرفض — الموظف هيشوفه">' + esc(st.draft || '') + '</textarea>' +
      '<div class="row"><button class="no" data-act="drej" data-msg="' + esc(m.id) + '"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'بيتسجل…' : 'ابعت الرفض') + '</button>' +
      '<button data-act="dact" data-msg="' + esc(m.id) + '" data-do="cancel">إلغاء</button></div></div>';
  }
  const dis = st.busy ? ' disabled' : '';
  return '<div class="cv-appr">' +
    '<button class="ok" data-act="dact" data-msg="' + esc(m.id) + '" data-do="approved"' + dis + '>' + (st.busy ? 'بيتسجل…' : 'موافق') + '</button>' +
    '<button data-act="dact" data-msg="' + esc(m.id) + '" data-do="changes"' + dis + '>تعديل</button>' +
    '<button class="no" data-act="dact" data-msg="' + esc(m.id) + '" data-do="rejected"' + dis + '>ارفض</button></div>';
}
/* the same call the post card makes, with the same fallback: v2 records who decided, v1 is the older
   function that only recorded the decision. A missing v2 must not make the button dead. */
async function chatReview(deliveryId, decision, note, target){
  const args = { p_delivery_id: deliveryId, p_decision: decision, p_note_target: target || 'design' };
  if (note) args.p_note = note;
  let r = null;
  try { r = await SB.rpc('review_delivery_v2', args); } catch(e){ r = { error: e }; }
  const missing = r && r.error && /does not exist|not find|404|PGRST202|42883/i.test(String((r.error && (r.error.message || r.error.code)) || ''));
  if (!r || r.error){
    if (!missing) throw new Error((r && r.error && (r.error.message || r.error.code)) || 'review failed');
    r = await SB.rpc('review_delivery', args);
    if (r && r.error) throw new Error(r.error.message || 'review failed');
  }
  /* a tap on the bar and a word in the chat now write the same field on the same piece */
  try {
    const dr = await SB.from('deliveries').select('id,data').eq('id', deliveryId).maybeSingle();
    if (dr && dr.data){
      const dd = JSON.parse(JSON.stringify(dr.data.data || {}));
      const piece = (dd.verdict && dd.verdict.piece) || dd.piece || null;
      dd.verdict = { state: decision, note: note || '', msg_id: null,
        at: new Date().toISOString(), by: 'button', piece: piece };
      await SB.from('deliveries').update({ data: dd }).eq('id', deliveryId);
    }
  } catch(e){}
  return (r && r.data) || {};
}
function focusReason(id){
  try { const t = $('#cv-thread').querySelector('[data-reason="' + id + '"]'); if (t) t.focus(); } catch(e){}
}
async function delivAction(id, what){
  const hit = msgById(id); if (!hit) return;
  const m = hit.m, dv = dvFor(m), inp = $('#cv-in');
  if (what === 'changes'){
    if (!inp){ toast('المحادثة مش مفتوحة'); return; }
    const base = DACT_TEXT.changes;
    if (inp.value.indexOf(base) !== 0) inp.value = base + inp.value;
    inp.focus();
    try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch(e){}
    toast('زوّد كلامك لو عايز، وابعت — الطلب بيروح للموظف زي أي رسالة');
    return;
  }
  if (what === 'rejected'){
    APPR[m.id] = { decision: '', panel: 'reason', draft: (APPR[m.id] && APPR[m.id].draft) || '' };
    convoRender(); focusReason(m.id); return;
  }
  if (what === 'cancel'){ delete APPR[m.id]; convoRender(); return; }
  if (what === 'reset'){ APPR[m.id] = { decision: '' }; convoRender(); return; }
  if (what === 'approved'){
    if (m && m.bar === 'off'){ toast('الصف ده مش قابل للاعتماد'); return; }
    if (!dv && !isDeliverable(m)){ toast('مفيش حاجة على الرسالة دي تتاعتمد'); return; }
    if (APPR[m.id] && APPR[m.id].busy) return;
    APPR[m.id] = { decision: '', busy: true };
    convoRender();
    try {
      if (dv) await chatReview(dv.id, 'approved', '', 'design');
      else await messageReview(m.id, 'approved', '');
      APPR[m.id] = { decision: 'approved', note: '', at: new Date().toISOString() };
      convoRender();
      toast('معتمد — دلوقتي تقدر تبعته للعميل');
    } catch(e){
      delete APPR[m.id]; convoRender();
      toast('الاعتماد ماتسجلش — ' + ((e && e.message) || 'جرّب تاني'));
    }
    return;
  }
}
async function delivReject(id){
  const hit = msgById(id); if (!hit) return;
  const m = hit.m, dv = dvFor(m);
  if (m && m.bar === 'off'){ toast('الصف ده مش قابل للرفض'); return; }
  const st = APPR[m.id] || {};
  let ta = null; try { ta = $('#cv-thread').querySelector('[data-reason="' + id + '"]'); } catch(e){}
  const note = String((ta && ta.value) || st.draft || '').trim();
  if (!note){
    toast('اكتب سبب الرفض الأول — مفيش رفض من غير سبب');
    if (ta) ta.focus();
    return;
  }
  if (!dv && !isDeliverable(m)){ toast('مفيش حاجة على الرسالة دي تترفض'); return; }
  if (st.busy) return;
  APPR[m.id] = { decision: '', panel: 'reason', draft: note, busy: true };
  convoRender();
  try {
    if (dv) await chatReview(dv.id, 'rejected', note, 'design');
    else await messageReview(m.id, 'rejected', note);
    APPR[m.id] = { decision: 'rejected', note: note, at: new Date().toISOString() };
    convoRender();
    toast('الرفض اتسجل والسبب اتحفظ مع التسليم');
  } catch(e){
    APPR[m.id] = { decision: '', panel: 'reason', draft: note };
    convoRender();
    toast('الرفض ماتسجلش — ' + ((e && e.message) || 'جرّب تاني'));
  }
}
/* retry only what failed, into the same row. The files live in this page's memory, so after a reload the
   app says so instead of pretending it can resend what the browser no longer holds. */
async function retryFailed(id){
  const hit = msgById(id); if (!hit) return;
  const m = hit.m;
  const files = (m._retry || []).slice();
  if (!files.length){ toast('الملفات اللي فشلت مش موجودة في الصفحة دي — اختارها تاني'); return; }
  const uid0 = await myUid();
  if (!uid0){ toast('مش عارف أتأكد من الحساب'); return; }
  m.uploading = true; m.failed = [];
  try { convoRender(); } catch(e){}
  const still = [];
  for (const f of files){
    try {
      const path = uid0 + '/' + Date.now() + '-' + safeName(f.name || 'file');
      const up = await SB.storage.from(CHAT_BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream' });
      if (up && up.error) throw new Error(up.error.message || 'upload failed');
      m.files = (m.files || []).concat([{ path: path, name: f.name || '', mime: f.type || '', size: f.size || 0, state: 'ok' }]);
      m.filesDone = m.files.length;
    } catch(e){ still.push(f.name || 'ملف'); }
  }
  m._retry = files.filter(f => still.indexOf(f.name) > -1);
  m.uploading = false;
  m.failed = still;
  try {
    await SB.from('messages').update({ data: { files: m.files, count: m.count, filesDone: m.filesDone,
      uploading: false, failed: still, light: !!m.light } }).eq('id', m.id);
  } catch(e){}
  try { convoRender(); } catch(e){}
  toast(still.length ? ('لسه فشل ' + still.length) : 'كله وصل');
}
async function delivSendClient(id){
  const hit = msgById(id); if (!hit) return;
  const m = hit.m, dv = dvFor(m);
  if (apprOf(m, dv).decision !== 'approved'){ toast('مش هيتبعت قبل ما توافق عليه'); return; }
  if (dv){ await dvShare(dv.id); return; }
  /* no delivery row: this is a share of the file from the chat, and it says so rather than pretending a
     delivery was recorded */
  const path = chatMediaPath(m, null);
  if (!path){ toast('مفيش ملف على الرسالة دي'); return; }
  let url = '';
  try { url = await chatMediaUrl(path); } catch(e){ toast('مش قادر أجهز الملف — اللينك ماتعملش'); return; }
  const name = m.fileName || ('deliverable' + (/^video\//i.test(m.fileMime || '') ? '.mp4' : '.png'));
  try {
    if (navigator.share && navigator.canShare){
      const res = await fetch(url);
      const blob = await res.blob();
      const f = new File([blob], name, { type: blob.type || m.fileMime || 'application/octet-stream' });
      if (navigator.canShare({ files: [f] })){ await navigator.share({ files: [f], title: name }); toast('اتفتحت قايمة الشير — ده شير من الشات، مش تسليم متسجل'); return; }
    }
  } catch(e){ if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('اتنسخ لينك مؤقت — ده شير من الشات، مش تسليم متسجل'); }
  catch(e){ toast('مش قادر أجهز الشير'); }
}

/* ===== the deliverable as itself ===== */
const MEDIA_CACHE = {};    /* storage path -> { url, at }: a signed URL is minted once, not per repaint */
function chatMediaPath(m, dv){
  const own = String((m && m.filePath) || '');
  if (own) return own;
  if (!dv) return '';
  if (dv._file && dv._file.path) return dv._file.path;
  try { return delivPathOf(dv.link, '') || ''; } catch(e){ return ''; }
}
function chatMediaKind(m, dv){
  const mime = String((m && m.fileMime) || (dv && dv._file && dv._file.mime) || '').toLowerCase();
  if (/^image\//.test(mime)) return 'image';
  if (/^video\//.test(mime)) return 'video';
  const p = String((m && m.filePath) || (dv && dv._file && dv._file.path) || '');
  if (/\.(png|jpe?g|webp|gif|avif|heic)$/i.test(p)) return 'image';
  if (/\.(mp4|webm|mov|m4v)$/i.test(p)) return 'video';
  return '';
}
function mediaHTML(m, path, kind){
  const p = esc(path);
  const hit = MEDIA_CACHE[path];
  const fresh = hit && (Date.now() - hit.at) < 480000;
  if (kind === 'video'){
    return '<div class="cv-media" data-media-kind="video" data-media-path="' + p + '">' +
      (fresh ? '<video controls playsinline preload="metadata" src="' + esc(hit.url) + '"></video>'
             : '<span class="ph">الفيديو بيتحمّل…</span>') + '</div>';
  }
  return '<div class="cv-media" data-media-kind="image" data-media-path="' + p + '" data-act="media" data-msg="' + esc(m.id) + '">' +
    (fresh ? '<img alt="' + esc(m.fileName || 'التصميم') + '" src="' + esc(hit.url) + '">'
           : '<span class="ph">بتفتح…</span>') + '</div>';
}
function filesStripHTML(m){
  const fs = (m.files || []).filter(f => f && f.path);
  if (!fs.length) return '';
  if (fs.length === 1) return mediaHTML(m, fs[0].path, kindOfMime(fs[0].mime, fs[0].name));
  return '<div class="cv-strip-files" data-strip="' + esc(m.id) + '">' +
    fs.map((f, i) => '<div class="cv-slide" data-slide="' + i + '" data-media-path="' + esc(f.path) +
      '" data-media-kind="' + esc(kindOfMime(f.mime, f.name)) + '"><span class="ph">' + (i + 1) + '</span></div>').join('') +
    '</div><div class="cv-count" data-count-for="' + esc(m.id) + '">1 من ' + fs.length + '</div>';
}
/* the batch says how far it has got, in files, and names what failed */
function uploadHTML(m){
  if (!m) return '';
  const n = Number(m.count) || 0;
  const done = Number(m.filesDone) || 0;
  const failed = Array.isArray(m.failed) ? m.failed : [];
  if (!m.uploading && !failed.length) return '';
  const pct = n ? Math.round(done / n * 100) : 0;
  let h = '<div class="cv-up">';
  if (m.uploading) h += 'بيترفع <b>' + done + '</b> من <b>' + n + '</b><div class="bar"><i style="width:' + pct + '%"></i></div>';
  else h += 'وصل <b>' + done + '</b> من <b>' + n + '</b>';
  if (failed.length){
    h += '<div class="bad">مفشلش: ' + esc(failed.slice(0, 4).join('، ')) + (failed.length > 4 ? ' و' + (failed.length - 4) + ' كمان' : '') + '</div>' +
      '<button data-act="retry" data-msg="' + esc(m.id) + '">جرّب الفاشل</button>';
  }
  return h + '</div>';
}
async function chatMediaUrl(path){
  const hit = MEDIA_CACHE[path];
  if (hit && (Date.now() - hit.at) < 480000) return hit.url;
  let url = '';
  try { url = await delivSignedUrl(path, 600); } catch(e){ url = ''; }
  if (!url) throw new Error('مفيش لينك موقّع للملف');
  MEDIA_CACHE[path] = { url: url, at: Date.now() };
  return url;
}
/* the three ways this can fail say three different things: no path, no signed URL, the file itself */
async function hydrateChat(){
  const th = $('#cv-thread'); if (!th) return;
  th.querySelectorAll('[data-media-path]:not([data-mdone])').forEach(async el => {
    /* a slide is minted only when it is near the one he is looking at; a hundred at once would be a hundred
       signed URLs and a hundred image requests */
    if (el.classList.contains('cv-slide')){
      const strip = el.closest('.cv-strip-files');
      if (strip){
        const sr = strip.getBoundingClientRect(), er = el.getBoundingClientRect();
        if (er.left > sr.right + sr.width * 1.5 || er.right < sr.left - sr.width * 1.5) return;
      }
    }
    el.setAttribute('data-mdone', '1');
    const path = el.getAttribute('data-media-path') || '';
    const kind = el.getAttribute('data-media-kind') || 'image';
    const ph = el.querySelector('.ph');
    if (!path){ if (ph){ ph.className = 'ph bad'; ph.textContent = 'مفيش مسار للملف ده'; } return; }
    let url = '';
    try { url = await chatMediaUrl(path); }
    catch(e){ if (ph){ ph.className = 'ph bad'; ph.textContent = 'الملف موجود بس اللينك ماتعملش — جرّب تاني'; } return; }
    if (kind === 'video'){
      if (el.querySelector('video')) return;
      const v = document.createElement('video');
      v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.setAttribute('playsinline', '');
      v.onloadedmetadata = () => { if (ph) ph.remove(); };
      v.onerror = () => { if (ph){ ph.className = 'ph bad'; ph.textContent = 'الفيديو مابيتشغلش — الملف وصل بس المتصفح رفضه'; } };
      v.src = url;
      el.appendChild(v);
      return;
    }
    if (el.querySelector('img')) return;
    const img = document.createElement('img');
    img.alt = '';
    img.onload = () => { if (ph) ph.remove(); };
    img.onerror = () => { if (ph){ ph.className = 'ph bad'; ph.textContent = 'الصورة مابتفتحش — الملف وصل بس مش صورة مقروءة'; } };
    img.src = url;
    el.appendChild(img);
  });
  /* a delivery card carries a decision that lives on the delivery row, not on the message */
  const want = [];
  th.querySelectorAll('.cv-deliv[data-msg]').forEach(el => {
    const hit = msgById(el.getAttribute('data-msg'));
    const dv = hit ? dvFor(hit.m) : null;
    if (dv && !DMETA[dv.id] && want.indexOf(dv.id) < 0) want.push(dv.id);
  });
  if (want.length){
    want.forEach(id => { DMETA[id] = { decision: '' }; });   /* one query, not one per repaint */
    try {
      const r = await SB.from('deliveries').select('*').in('id', want);
      const rows = (r && !r.error && r.data) ? r.data : [];
      rows.forEach(row => {
        const h = Array.isArray(row.history) ? row.history : [];
        const last = h.length ? h[h.length - 1] : null;
        const dec = String(row.review_decision || (last && (last.decision || last.d || last.action)) || '');
        DMETA[row.id] = { decision: dec, note: String(row.review_note || row.note || '') };
      });
      convoRender();
    } catch(e){}
  }
  workTicker();
}
function elLabel(ms){
  const s2 = Math.max(0, Math.round(ms / 1000));
  if (s2 < 60) return s2 + ' ثانية';
  const m2 = Math.floor(s2 / 60);
  if (m2 === 1) return 'دقيقة';
  if (m2 === 2) return 'دقيقتين';
  if (m2 < 60) return m2 + ' دقايق';
  return Math.floor(m2 / 60) + ' ساعة';
}
/* what an employee is doing, taken from what the worker actually wrote on its message: data.steps is a
   list of {t, at}. A step with an `at` is finished; while data.working is true the first step without one
   is the one running. No steps and no working flag means nothing is drawn: this card never invents work. */
const WK_OPEN = {};      /* message id -> he asked to see the steps of a finished one */
function workHTML(m){
  const steps = Array.isArray(m.steps) ? m.steps.filter(x => x && (x.t || x.title || x.text)) : [];
  const working = !!m.working;
  if (!steps.length && !working) return '';
  /* A FINISHED MESSAGE KEEPS ITS STEPS BUT NOT THEIR HEIGHT. The bridge now attaches the steps to the
     finished message, and a long list between the picture and the bar would push both out of the phone's
     view. So while the work is running the steps are open; when it is done they fold to one line he can
     open. The picture and the bar stay next to each other. */
  if (!working && steps.length && !WK_OPEN[m.id]){
    return '<div class="cv-work"><button class="wk-toggle" data-act="wkopen" data-msg="' + esc(m.id) + '">اتعمل في ' + steps.length + ' خطوات</button></div>';
  }
  let h = '<div class="cv-work">';
  if (steps.length){
    h += '<div class="wk-h">' + (working ? 'الشغل جاري' : 'الشغل اللي اتعمل') + '</div>';
    let tookNow = false;
    steps.forEach(st => {
      const done = st.done === true || !!st.at;
      /* exactly one step is the running one: the first that is not finished. The ones after it are the
         plan, drawn dim, so the list reads as an order and not as three things happening at once. */
      let cls = 'wait';
      if (done) cls = 'done';
      else if (working && !tookNow){ cls = 'now'; tookNow = true; }
      else if (!working) cls = 'now';
      h += '<div class="st ' + cls + '"><i></i><span>' + esc(String(st.t || st.title || st.text)) + '</span></div>';
    });
  } else {
    h += '<div class="st now"><i></i><span>شغال على طلبك…</span></div>';
  }
  if (working){
    const since = Number(m.workSince || m.ts) || Date.now();
    h += '<div class="el" data-since="' + since + '">من ' + elLabel(Date.now() - since) + '</div>';
  } else if (steps.length){
    h += '<button class="wk-toggle" data-act="wkclose" data-msg="' + esc(m.id) + '">اقفل الخطوات</button>';
  }
  return h + '</div>';
}
/* swiping a set updates «n من N» and mints the next pictures as they come near */
(function(){
  let t = 0;
  const th = $('#cv-thread');
  if (!th) return;
  th.addEventListener('scroll', e => {
    const strip = e.target.closest && e.target.closest('.cv-strip-files');
    if (!strip) return;
    clearTimeout(t);
    t = setTimeout(() => {
      const slides = Array.from(strip.querySelectorAll('.cv-slide'));
      if (!slides.length) return;
      const w = slides[0].getBoundingClientRect().width || 1;
      const idx = Math.min(slides.length - 1, Math.max(0, Math.round(strip.scrollLeft / w)));
      const cnt = document.querySelector('[data-count-for="' + strip.getAttribute('data-strip') + '"]');
      if (cnt) cnt.textContent = (idx + 1) + ' من ' + slides.length;
      try { hydrateChat(); } catch(err){}
    }, 140);
  }, true);
})();
let WORK_TICK = 0;
function workTicker(){
  let live = null;
  try { live = $('#cv-thread') && $('#cv-thread').querySelector('.cv-work .el[data-since]'); } catch(e){}
  if (!live){ if (WORK_TICK){ clearInterval(WORK_TICK); WORK_TICK = 0; } return; }
  if (WORK_TICK) return;
  WORK_TICK = setInterval(() => {
    const th = $('#cv-thread'); if (!th){ clearInterval(WORK_TICK); WORK_TICK = 0; return; }
    const els = th.querySelectorAll('.cv-work .el[data-since]');
    if (!els.length){ clearInterval(WORK_TICK); WORK_TICK = 0; return; }
    els.forEach(el => { el.textContent = 'من ' + elLabel(Date.now() - (Number(el.getAttribute('data-since')) || Date.now())); });
  }, 1000);
}

/* ===== a picture at full size: pinch, drag, double tap ===== */
function viewerOpen(src){
  let v = $('#cv-viewer');
  if (!v){
    v = document.createElement('div');
    v.id = 'cv-viewer';
    v.innerHTML = '<button class="x" aria-label="اقفل">✕</button><img alt=""><div class="hint">اقرص بصبعين للتكبير · دوس مرتين للتكبير السريع</div>';
    document.body.appendChild(v);
    viewerWire(v);
  }
  const img = v.querySelector('img');
  v.__sc = 1; v.__tx = 0; v.__ty = 0;
  img.style.transform = 'none';
  img.onload = () => viewerFit(v);
  img.src = src;
  v.classList.add('open');
  if (img.complete) viewerFit(v);
}
function viewerFit(v){
  const img = v.querySelector('img');
  const r = v.getBoundingClientRect();
  const nw = img.naturalWidth || r.width, nh = img.naturalHeight || r.height;
  const k = Math.min((r.width - 12) / nw, (r.height - 12) / nh);
  img.style.width = Math.round(nw * k) + 'px';
  img.style.height = Math.round(nh * k) + 'px';
  img.style.left = Math.round((r.width - nw * k) / 2) + 'px';
  img.style.top = Math.round((r.height - nh * k) / 2) + 'px';
  v.__sc = 1; v.__tx = 0; v.__ty = 0; viewerApply(v);
}
function viewerApply(v){
  const img = v.querySelector('img');
  const sc = Math.max(1, Math.min(6, v.__sc));
  v.__sc = sc;
  if (sc === 1){ v.__tx = 0; v.__ty = 0; }
  img.style.transform = 'translate(' + v.__tx + 'px,' + v.__ty + 'px) scale(' + sc + ')';
}
function viewerWire(v){
  const img = v.querySelector('img');
  const pts = new Map();
  let start = null, moved = false, lastTap = 0, pinch = null;
  v.addEventListener('click', e => { if (e.target === v || e.target.classList.contains('hint')) viewerClose(); });
  v.querySelector('.x').addEventListener('click', viewerClose);
  v.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    if (pts.size === 1) start = { x: e.clientX, y: e.clientY, tx: v.__tx, ty: v.__ty };
    if (pts.size === 2){
      const a = [...pts.values()];
      pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), sc: v.__sc };
    }
    try { v.setPointerCapture(e.pointerId); } catch(err){}
  });
  v.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch){
      const a = [...pts.values()];
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      if (pinch.d > 0){ v.__sc = pinch.sc * (d / pinch.d); viewerApply(v); moved = true; }
      return;
    }
    if (pts.size === 1 && start && v.__sc > 1){
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      v.__tx = start.tx + dx; v.__ty = start.ty + dy; viewerApply(v);
    }
  });
  const up = e => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 0){
      if (!moved){
        const now = Date.now();
        if (now - lastTap < 320){
          v.__sc = v.__sc > 1.2 ? 1 : 2.6; viewerApply(v); lastTap = 0;
        } else lastTap = now;
      }
      start = null;
    }
  };
  v.addEventListener('pointerup', up);
  v.addEventListener('pointercancel', up);
  v.addEventListener('wheel', e => { e.preventDefault(); v.__sc = v.__sc * (e.deltaY < 0 ? 1.15 : 0.87); viewerApply(v); }, { passive: false });
}
function viewerClose(){
  const v = $('#cv-viewer');
  if (!v) return;
  v.classList.remove('open');
  const img = v.querySelector('img'); if (img) img.removeAttribute('src');
}
function msgMenuPressStart(ev){
  const el = ev.target.closest && ev.target.closest('.cv-msg[data-msg]');
  if (!el) return;
  msgMenuClose();
  __pressAt = { x: ev.clientX, y: ev.clientY, id: el.getAttribute('data-msg'), el: el };
  clearTimeout(__pressTimer);
  __pressTimer = setTimeout(() => {
    if (!__pressAt) return;
    msgMenuOpen(__pressAt.el, __pressAt.id, __pressAt.x, __pressAt.y);
    __pressAt = null;
  }, PRESS_MS);
}
function msgMenuPressMove(ev){
  if (!__pressAt) return;
  if (Math.abs(ev.clientX - __pressAt.x) > PRESS_SLOP || Math.abs(ev.clientY - __pressAt.y) > PRESS_SLOP){
    clearTimeout(__pressTimer); __pressAt = null;      /* that was a scroll, not a hold */
  }
}
function msgMenuPressEnd(){ clearTimeout(__pressTimer); __pressAt = null; }
['pointerdown','pointermove','pointerup','pointercancel','pointerleave'].forEach(() => {});

/* a thread opens on the newest message, and follows new ones only while he is at the bottom.
   If he has scrolled up to read, the view stays put and a pill offers the jump. */
function nearBottom(el){ return el ? (el.scrollHeight - el.scrollTop - el.clientHeight) < 90 : true; }
function threadBottom(el){ if (el) el.scrollTop = el.scrollHeight; }
function showNewPill(on){ const b = $('#cv-newmsg'); if (!b) return; b.classList.toggle('hide', !on); }
function hintLongPress(){
  try {
    if (localStorage.getItem('majaal_press_hint') === '1') return '';
    localStorage.setItem('majaal_press_hint', '1');
    return '<div class="cv-hint">اضغط مطوّل على أي رسالة تنسخها أو تبعتها.</div>';
  } catch(e){ return ''; }
}
function setStatus(txt){
  const el = $('#cv-status');
  if (!el) return;
  el.textContent = txt || '';
  el.className = txt ? 'on' : '';
}
function typingHTML(name){
  return '<div class="cv-msg them cv-typing" data-typing="1"><span class="who">' + esc(name || '') + '</span>' +
    '<span class="dots"><i></i><i></i><i></i></span> بيكتب…</div>';
}
/* the delivery a message carries, if any. Path first, then name: both are columns that already exist. */
function delivForMsg(m){
  try {
    if (!m) return null;
    const list = DB.deliveries || [];
    if (m.taskId){ const byTask = list.find(x => x.taskId === m.taskId || x.task_id === m.taskId); if (byTask) return byTask; }
    const path = m.filePath || (m._file && m._file.path) || '';
    const name = m.fileName || (m._file && m._file.name) || '';
    let d = path ? list.find(x => (x._file && x._file.path) === path) : null;
    if (!d && name) d = list.find(x => (x._file && x._file.name) === name);
    return d || null;
  } catch(e){ return null; }
}
/* ===== workspaces: the level above everything =====
   A workspace is a `clients` row. A message carries it in data.workspace; a task and a delivery already carry
   it in client_id, so nothing new is written for them. A message with no workspace resolves to the home one at
   read time, so nothing disappears before any backfill runs. */
/* THE SEAM, on purpose: a workspace is a clients row, and the agency's own workspace مجال is therefore a
   client of itself. That is a small lie that buys every work item, delivery and post card already hanging off
   client_id with no second key. It will bite the day he adds a real client called مجال — at that point a
   workspaces table is the honest fix and this comment is the marker for it. */
let cvWS = '';                     /* '' = the workspace list is showing, not a chat */
let listLevel = 1;                 /* the panel always opens on the workspaces, which is the level he named first */
function wsList(){ return (DB.accounts || []).filter(a => a && a.id); }
/* The home workspace is ONE row that says so: clients.data.workspace.home === true (the bridge writes
   {"home": true, "key": "majaal"}). There is no name matching and no first-row fallback on purpose: filing a
   message under a client because it happened to be row one is the silent wrong this whole afternoon was about.
   If no row says it, the app says so and lets him pick. */
function homeWS(){
  const list = wsList();
  /* mapClient spreads the row's data onto the object, so data.workspace arrives as a.workspace. Both shapes are
     read, because the row is the truth either way. */
  const h = list.find(a => a && ((a.workspace && a.workspace.home) || (a.data && a.data.workspace && a.data.workspace.home)));
  return h ? h.id : '';
}
function wsSet(){ return !!homeWS(); }
function setHomeWS(id){
  const a = wsList().find(x => x && x.id === id);
  if (!a) return;
  /* written where mapClient reads it, and the sync writer puts it back into the row's data.workspace */
  a.workspace = { home: true, key: (a.workspace && a.workspace.key) || 'home' };
  try { save(); } catch(e){}
  cvWS = id;
  convoRender();
  toast('المكتب اتحدد: ' + (a.name || ''));
}
function wsName(id){
  const a = wsList().find(x => x && x.id === id);
  if (a) return a.name || 'مشروع';
  return id === '__home' ? 'مجال' : 'مشروع';
}
function wsOf(m){ return (m && m.workspace) || homeWS() || ''; }
function wsTasks(){ return (DB.tasks || []).filter(t => t && t.account === cvWS); }
function wsUnread(id){
  let n = 0;
  (DB.people || []).forEach(p => (p.chat || []).forEach(m => { if (wsOf(m) === id && m.who !== 'me' && !m.readAt) n++; }));
  return n;
}

/* a request that plainly names another workspace is not sent silently into this one: he is asked, in the
   app's own words, before anything is written */
function otherWSIn(text){
  const t = String(text || '');
  const cur = cvWS || homeWS();
  let hit = null;
  wsList().forEach(a => {
    if (hit || !a || !a.name) return;
    const nm = String(a.name).trim();
    if (a.id === cur || nm.length < 2) return;
    if (t.indexOf(nm) > -1) hit = a;
  });
  return hit;
}
function askWrongWS(name, here){
  return new Promise(resolve => {
    const el = $('#cv-ws'); if (!el){ resolve('here'); return; }
    const t = $('#cv-ws-t');
    if (t) t.textContent = 'الكلام ده بيذكر «' + name + '» وإنت في «' + here + '». العمل مش هنا — أفتح «' + name + '»؟';
    el.classList.remove('hide');
    const once = ev => {
      const b = ev.target.closest('[data-ws]'); if (!b) return;
      el.classList.add('hide');
      el.removeEventListener('click', once);
      resolve(b.getAttribute('data-ws') || 'cancel');
    };
    el.addEventListener('click', once);
  });
}

/* ===== projects inside one person's chat =====
   A project is a task row. The key is messages.task_id, which has always existed and was always written
   as null; nothing is backfilled and no old row is rewritten. Grouping happens at read time:
     1. the message's own task_id,
     2. otherwise the task of the delivery row it resolves to (the same match the delivery card uses),
     3. otherwise it is «عام».
   A message that is about a project but carries neither stays in عام: it is never filed into the wrong one. */
let cvProj = '';            /* '' = الكل, '__general' = عام, anything else = a task id */
let cvNewProj = false;
function projOf(m){
  if (!m) return '';
  if (m.taskId) return String(m.taskId);
  const dv = dvFor(m);
  if (dv && dv.taskId) return String(dv.taskId);
  return '';
}
function convoList(p){
  const ws = cvWS || homeWS();
  /* no workspace set: the messages are shown unscoped and the screen says the office workspace is not set,
     rather than guessing which one they belong to */
  let all = ws ? convoMsgList(p).filter(m => wsOf(m) === ws) : convoMsgList(p);
  /* A MESSAGE WITH NO WORKSPACE IS NOT INVISIBLE: it belongs to the home workspace. When no row is
     flagged home, unscoped rows are kept in the workspace he is standing in instead of dropping out of
     every list. Showing his own words one place too many is a smaller wrong than losing them. */
  if (ws && !homeWS()) all = convoMsgList(p);
  all = chatSort(all);
  if (!cvProj) return all;
  if (cvProj === '__general') return all.filter(m => !projOf(m));
  return all.filter(m => projOf(m) === cvProj);
}
function activeTask(){
  if (!cvProj || cvProj === '__general') return null;
  return (DB.tasks || []).find(t => t && t.id === cvProj) || null;
}
function todayIso(){
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function taskStatusLabel(t){
  const hit = (typeof STATUS !== 'undefined' ? STATUS : []).find(x => x.k === t.status);
  return hit ? hit.l : (t.status || '');
}
function projRailHTML(p){
  if (!p) return '';
  const all = convoMsgList(p);
  const counts = {};
  let general = 0;
  all.forEach(m => { const k = projOf(m); if (k) counts[k] = (counts[k] || 0) + 1; else general++; });
  const mine = wsTasks().filter(t => t && t.person === p.id);
  const open = mine.filter(t => t.status !== 'done');
  const done = mine.filter(t => t.status === 'done');
  const ordered = open.concat(done);
  const today = todayIso();
  const chip = (key, label, n, extra) => {
    const on = String(cvProj || '') === String(key);
    return '<button class="cv-chip' + (on ? ' on' : '') + (extra || '') + '" data-proj="' + esc(key) + '">' +
      (extra === ' late' ? '<span class="dot"></span>' : '') +
      '<span class="nm">' + esc(label) + '</span>' + (n ? '<b>' + n + '</b>' : '') + '</button>';
  };
  let h = '<div class="cv-rail">' + chip('', 'الكل', all.length, '');
  ordered.forEach(t => {
    const late = t.status !== 'done' && t.due && t.due < today;
    h += chip(t.id, t.title || 'تاسك', counts[t.id] || 0, (t.status === 'done' ? ' done' : '') + (late ? ' late' : ''));
  });
  if (general) h += chip('__general', 'عام', general, '');
  h += '<button class="cv-chip add" data-proj-add="1">＋ تاسك</button>';
  h += '</div>';
  const t = activeTask();
  if (t){
    const acc = (DB.accounts || []).find(a => a && a.id === t.account);
    const dl = (DB.deliveries || []).filter(d => d && (d.taskId === t.id || d.task_id === t.id)).length;
    const late = t.status !== 'done' && t.due && t.due < today;
    h += '<div class="cv-strip">' +
      (acc ? '<span>العميل <b>' + esc(acc.name || '') + '</b></span>' : '<span>مفيش عميل مربوط</span>') +
      '<span>الحالة <b>' + esc(taskStatusLabel(t)) + '</b></span>' +
      (t.due ? '<span class="' + (late ? 'late' : '') + '">ميعاده <b>' + esc(t.due) + '</b></span>' : '') +
      '<span>التسليمات <b>' + dl + '</b></span>' +
      '</div>';
  }
  if (cvNewProj){
    let opts = '<option value="">عميل؟</option>';
    (DB.accounts || []).forEach(a => { if (a && a.name) opts += '<option value="' + esc(a.id) + '">' + esc(a.name) + '</option>'; });
    h += '<div class="cv-newproj">' +
      '<input id="np-title" placeholder="اسم التاسك — مثال: بوست الترند">' +
      '<select id="np-acc">' + opts + '</select>' +
      '<div class="row"><button class="ok" data-proj-create="1">افتح التاسك</button>' +
      '<button data-proj-cancel="1">إلغاء</button></div></div>';
  }
  return h;
}
/* ===== the kind of work, picked before sending =====
   The five values written to messages.data.kind are exactly these strings, and a plain message carries NO
   kind key at all: design | video | research | report | plan. They are not translated for storage, so the
   bridge reads one vocabulary. The label is Arabic and lives only here. */
const KINDS = [
  { k: '',         l: 'عادي' },
  { k: 'design',   l: 'تصميم',  ph: 'اكتب طلب تصميم…' },
  { k: 'video',    l: 'فيديو',  ph: 'اكتب طلب فيديو…' },
  { k: 'research', l: 'بحث',    ph: 'اكتب اللي عايز تبحث عنه…' },
  { k: 'report',   l: 'تقرير',  ph: 'اكتب التقرير المطلوب…' },
  { k: 'plan',     l: 'خطة',    ph: 'اكتب الخطة المطلوبة…' }
];
let cvKind = '';
function kindLabel(k){ const h = KINDS.find(x => x.k === k); return h ? h.l : ''; }
function kindHTML(p){
  if (!p) return '';
  return KINDS.map(x => '<button data-kind="' + x.k + '"' + (cvKind === x.k ? ' class="on' + (x.k ? '' : ' plain') + '"' : (x.k ? '' : ' class="plain"')) + '>' + x.l + '</button>').join('');
}
/* ===== reactions =====
   One array on the message row: messages.data.reactions = [{by, k, at}]. He writes his own employee id, the
   employee writes its own through the bridge, and both read the same shape. The vocabulary is fixed and the
   token is what is stored; the glyph exists only here, so an unknown token renders nothing instead of a
   broken character. A reaction is never a read: read_at stays the only read fact. */
const RX = [ {k:'heart', g:'♥'}, {k:'like', g:'👍'}, {k:'laugh', g:'😂'}, {k:'fire', g:'🔥'}, {k:'check', g:'✓'}, {k:'question', g:'؟'} ];
function rxGlyph(k){ const h = RX.find(x => x.k === k); return h ? h.g : ''; }
function rxOf(m){ return Array.isArray(m && m.reactions) ? m.reactions.filter(x => x && x.by && rxGlyph(x.k)) : []; }
function rxMine(m){ const me = meEmployeeId(); return !!(me && rxOf(m).some(x => x.by === me)); }
function rxHTML(m){
  const rows = rxOf(m); if (!rows.length) return '';
  const count = {}; rows.forEach(x => { count[x.k] = (count[x.k] || 0) + 1; });
  const me = meEmployeeId();
  const mineK = {}; rows.forEach(x => { if (me && x.by === me) mineK[x.k] = 1; });
  return '<div class="cv-rxs">' + RX.filter(x => count[x.k]).map(x =>
    '<span class="cv-rx' + (mineK[x.k] ? ' me' : '') + '">' + x.g + (count[x.k] > 1 ? ' ' + count[x.k] : '') + '</span>').join('') + '</div>';
}
/* the row of six, opened by the small button on the bubble's edge and by the long press menu, one builder */
function rxMenuOpen(anchor, id, x, y){
  msgMenuClose();
  const hit = msgById(id); if (!hit) return;
  const box = document.createElement('div');
  box.id = 'cv-rxmenu'; box.className = 'cv-rxmenu';
  box.innerHTML = RX.map(x => '<button data-rx="' + x.k + '" aria-label="' + x.k + '">' + x.g + '</button>').join('');
  document.body.appendChild(box);
  const r = box.getBoundingClientRect();
  box.style.left = Math.min(Math.max(8, x - r.width / 2), window.innerWidth - r.width - 8) + 'px';
  box.style.top  = Math.min(Math.max(8, y - r.height - 10), window.innerHeight - r.height - 8) + 'px';
  box.addEventListener('click', ev => {
    const b = ev.target.closest('[data-rx]'); if (!b) return;
    const k = b.getAttribute('data-rx');
    box.remove();
    rxToggle(id, k);
  });
}
async function rxToggle(id, k){
  const hit = msgById(id); if (!hit || !hit.m) return;
  const me = meEmployeeId();
  if (!me){ toast('مش عارف حسابك — التفاعل محتاج حساب موظف'); return; }
  const m = hit.m;
  const before = rxOf(m).slice();
  const mine = before.filter(x => x.by === me);
  let after;
  if (mine.length === 1 && mine[0].k === k) after = before.filter(x => x.by !== me);   /* same glyph again takes it off */
  else after = before.filter(x => x.by !== me).concat([{ by: me, k: k, at: new Date().toISOString() }]);
  m.reactions = after;
  try { convoRender(); } catch(e){}
  try {
    const nd = Object.assign({}, m.__raw || {}, { reactions: after });
    const r = await SB.from('messages').update({ data: nd }).eq('id', id).select('id');
    if (r && r.error) throw new Error(r.error.message || '');
    m.__raw = nd;
  } catch(e){
    m.reactions = before;                 /* refused: the screen goes back to what the row really says */
    try { convoRender(); } catch(e2){}
    toast('التفاعل مابعتش — مش متسجل');
  }
}

/* ===== the side panel: projects and chats, one tap each =====
   It slides OVER the chat and does not re-render it, so opening it never moves the conversation he was
   reading. The current row is marked, and a row with something new carries a count. */
function unreadOf(list){ return (list || []).filter(m => m && m.who !== 'me' && !m.readAt && !rxMine(m)).length; }
function listBodyHTML(){
  const peer = convoPeer();
  const pid = peer ? peer.id : '';
  /* LEVEL ONE: the workspaces. He calls them مشاريع, so that is what the panel says. */
  if (listLevel === 1 || !cvWS){
    let h = '<div class="cv-list-g">المشاريع</div>';
    const list = wsList();
    if (!list.length) h += '<div class="cv-list-e">مفيش مشاريع لسه</div>';
    list.forEach(a => {
      const n = wsUnread(a.id);
      const tcount = (DB.tasks || []).filter(t => t && t.account === a.id).length;
      const isHome = !!(a.workspace && a.workspace.home) || !!(a.data && a.data.workspace && a.data.workspace.home);
      h += '<button class="cv-list-r' + (isHome ? ' on' : '') + '" data-goto-ws="' + esc(a.id) + '">' +
        '<span class="nm"><b>' + esc(a.name || 'مشروع') + '</b><i>' + tcount + ' تاسك' + (isHome ? ' · مكتبك' : '') + '</i></span>' +
        (n ? '<span class="bd">' + n + '</span>' : '') + '</button>';
      if (!wsSet()) h += '<button class="cv-list-r sethome" data-set-home="' + esc(a.id) + '">خليها مكتبي</button>';
    });
    return h;
  }
  /* LEVEL TWO: inside one workspace — the people, and the work items he calls تاسك */
  let h = '<button class="cv-list-r back" data-goto-ws="">‹ المشاريع</button>';
  h += '<div class="cv-list-g">' + esc(wsName(cvWS)) + '</div>';
  h += '<div class="cv-list-g" style="padding-top:2px">المحادثات</div>';
  if (!(DB.people || []).length) h += '<div class="cv-list-e">مفيش فريق لسه</div>';
  (DB.people || []).forEach(p => {
    const n = unreadOf((p.chat || []).filter(m => wsOf(m) === cvWS));
    const on = pid === p.id && !cvProj;
    h += '<button class="cv-list-r' + (on ? ' on' : '') + '" data-goto-person="' + esc(p.id) + '">' +
      '<span class="nm"><b>' + esc(p.name) + '</b><i>' + esc((roleOf(p) || {}).label || '') + '</i></span>' +
      (n ? '<span class="bd">' + n + '</span>' : '') + '</button>';
  });
  h += '<div class="cv-list-g">التاسكات</div>';
  const ts = (DB.tasks || []).filter(t => t && t.account === cvWS);
  if (!ts.length) h += '<div class="cv-list-e">مفيش تاسكات في المشروع ده</div>';
  ts.forEach(t => {
    const p = P(t.person);
    const n = unreadOf((p ? p.chat : []).filter(m => projOf(m) === String(t.id)));
    const on = String(cvProj) === String(t.id) && pid === t.person;
    h += '<button class="cv-list-r' + (on ? ' on' : '') + '" data-goto-proj="' + esc(t.id) + '" data-goto-who="' + esc(t.person || '') + '">' +
      '<span class="nm"><b>' + esc(t.title || 'تاسك') + '</b><i>' + esc(p ? p.name : 'مفيش موظف') +
      (t.due ? ' · ' + esc(t.due) : '') + (t.status === 'done' ? ' · خلص' : '') + '</i></span>' +
      (n ? '<span class="bd">' + n + '</span>' : '') + '</button>';
  });
  /* the leads screen used to open from the department board; that branch is gone, so it needs a door
     in the panel or it becomes a page nobody can reach */
  h += '<div class="cv-list-g">أدوات</div>';
  h += '<button class="cv-list-r" data-open-leads="1"><span class="nm"><b>الليدز</b><i>كروت · اتصال بضغطة</i></span></button>';
  h += '<button class="cv-list-r" data-open-training="1"><span class="nm"><b>مكتبة التدريب</b><i>مواد · تكليفات</i></span></button>';
  return h;
}
function listOpen(){
  listLevel = 1;
  const b = $('#cv-list-body'); if (b) b.innerHTML = listBodyHTML();
  const t = $('#cv-list .cv-list-h b');
  if (t) t.textContent = 'المشاريع';
  const el = $('#cv-list'); if (el) el.classList.remove('hide');
}
function listClose(){ const el = $('#cv-list'); if (el) el.classList.add('hide'); }
/* what he has looked at is a server fact, not a browser one: read_at on the message rows. One update for
   the whole visible list, and if it is refused the marks stay — nothing is claimed as read. */
let __markBusy = false;
async function markRead(list){
  if (__markBusy) return;
  const ids = (list || []).filter(m => m && m.who !== 'me' && !m.readAt).map(m => m.id);
  if (!ids.length) return;
  __markBusy = true;
  const at = new Date().toISOString();
  const touched = [];
  ids.forEach(id => { const h = msgById(id); if (h && h.m){ h.m.readAt = at; touched.push(h.m); } });
  try {
    const r = await SB.from('messages').update({ read_at: at }).in('id', ids).select('id,read_at');
    if (r && r.error) throw new Error(r.error.message || '');
  } catch(e){
    touched.forEach(m => { m.readAt = null; });
  }
  __markBusy = false;
}
/* the composer says where the next message lands, before he types a word */
function filingLine(p){
  const el = $('#cv-fileto'); if (!el) return;
  if (!p){ el.classList.add('hide'); el.textContent = ''; return; }
  const t = activeTask();
  el.classList.remove('hide');
  if (!cvWS && !wsSet()){
    el.className = 'cv-fileto warn';
    el.textContent = 'مكتبك مش متحدد — اختار المشروع من القائمة (☰)';
    return;
  }
  if (t){ el.className = 'cv-fileto'; el.textContent = 'هتتحفظ في «' + (t.title || 'التاسك') + '» عند ' + ((p && p.name) || '') + '، في محادثته'; return; }
  /* inside «الكل» nothing is filed for him: it goes to عام, and he is told so before he sends */
  const all = convoMsgList(p), seen = convoList(p);
  const lastSeen = seen.length ? seen[seen.length - 1].ts : 0;
  const outside = cvProj === '__general' ? null : all.filter(m => !projOf(m) && m.ts > lastSeen).pop();
  if (cvProj !== '__general' && outside){
    el.className = 'cv-fileto warn';
    el.innerHTML = '<button data-proj-goto="__general">فيه رسالة برّه المشروع — افتح «عام»</button>';
    return;
  }
  /* THE LINE HE READ AS «عام» WAS TRUE AND MISLEADING. Every message is keyed to the person whose
     thread it is (messages.person_id); «عام» is only the project bucket inside that thread. The screen
     said the bucket and never the thread, so it read as a general pile. Name the thread first. */
  const pname = (p && p.name) || '';
  el.className = 'cv-fileto' + (cvProj ? '' : ' warn');
  el.textContent = cvProj
    ? ('هتتحفظ في محادثة ' + pname + '، قسم «عام»')
    : ('هتتحفظ في محادثة ' + pname + '، من غير مشروع (بتتحسب «عام»)');
}
function projSwitch(key){
  cvProj = String(key || '');
  cvNewProj = false;
  convoRender();
}
function projCreate(){
  const p = convoPeer(); if (!p){ toast('افتح محادثة الأول'); return; }
  const inp = $('#np-title'), acc = $('#np-acc');
  const title = ((inp && inp.value) || '').trim();
  if (!title){ toast('اكتب اسم التاسك'); if (inp) inp.focus(); return; }
  const id = uid('t');
  /* a real task row, through the same shape the app already uses: it shows on النهاردة and in the
     deliveries because it IS a task, not a label that only exists in this chat */
  DB.tasks.unshift({ id: id, title: title, brief: '', person: p.id, account: (acc && acc.value) || null,
    type: 'other', prio: 2, due: isoDay(1), status: 'new', notes: [],
    history: [{ ts: Date.now(), status: 'new' }] });
  cvNewProj = false; cvProj = id;
  try { save(); } catch(e){}
  convoRender();
  toast('التاسك اتفتح — وهو على النهاردة كمان');
}

function convoThreadHTML(p){
  const list = convoList(p);
  if (!list.length) return convoEmptyHTML(p);
  let h = '', day = '';
  list.forEach(m => {
    const d = dayLabel(m.ts);
    if (d !== day){ day = d; h += '<div class="cv-day">' + esc(d) + '</div>'; }
    if (m.who === 'sys'){
      h += '<div class="cv-msg them"><span class="who">طلب</span>' + esc(m.title || '') + '<span class="when">' + fmtClock(m.ts) + '</span></div>';
      return;
    }
    const mine = convoIsMine(m);
    const nm = mine ? (ME() ? ME().name : 'أنا') : (m.authorName || (p ? p.name : ''));
    let inner = esc(m.text || '');
    const mpath = chatMediaPath(m, dvFor(m));
    const mkind = chatMediaKind(m, dvFor(m));
    if (m.filePath && /^audio\//i.test(m.fileMime || '')){
      inner = '<div class="cv-voice"><button data-act="playv" data-msg="' + m.id + '">▶</button>' +
        '<div class="bar"><i></i></div><span class="dur">' + durLabel(m.dur) + '</span></div>' +
        (m.transcript ? '<span class="cv-tr">' + esc(m.transcript) + '</span>' : '<span class="cv-tr missing">مفيش نص للرسالة دي — الصوت محفوظ</span>');
    } else if (Array.isArray(m.files) && m.files.length){
      inner = inner + filesStripHTML(m);
    } else if (mpath && (mkind === 'image' || mkind === 'video')){
      /* a design shows as the design and a reel as a reel: the deliverable is the thing itself, in the message */
      inner = inner + mediaHTML(m, mpath, mkind);
    } else if (m.filePath){
      inner = '<div class="att"><b>' + esc(m.fileName || 'ملف') + ' · ' + fileSizeLabel(m.fileSize) + '</b>' +
        '<div class="row"><button data-act="fopen" data-msg="' + m.id + '">افتح</button>' +
        '<button data-act="fdown" data-msg="' + m.id + '">تنزيل</button>' +
        '<button data-act="fshare" data-msg="' + m.id + '">شير</button></div></div>';
    }
    /* A delivery is resolved from the rows that exist, not from a column nobody writes: the message's
       attachment_path is matched against deliveries.file_path, then its attachment_name against
       deliveries.file_name. The fifteen attachments with no delivery row stay plain attachments. */
    const dv = delivForMsg(m);
    const isDeliv = !!dv;
    const work = workHTML(m);
    h += '<div class="cv-msg ' + (mine ? 'me' : 'them') + (isDeliv ? ' cv-deliv' : '') + '" data-msg="' + esc(m.id) + '">' +
      (mine ? '' : '<span class="who">' + esc(nm || '') + '</span>') +
      (isDeliv ? '<div class="cv-deliv-h">تسليم</div>' : '') + inner + uploadHTML(m) + work +
      rxHTML(m) +
      '<button class="cv-rxb" data-act="rx" data-msg="' + esc(m.id) + '" aria-label="تفاعل">♥</button>' +
      '<span class="when">' + fmtClock(m.ts) + '</span>' +
      apprHTML(m, dv) +
      '</div>';
  });
  return h;
}
function dayLabel(ts){
  const d = new Date(ts), now = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, now)) return 'النهاردة';
  const y = new Date(now.getTime() - 86400000); if (same(d, y)) return 'امبارح';
  return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
}
function durLabel(s){ s = Math.round(Number(s) || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
/* a person he has never messaged must still be able to start: three things he can tap, drawn from that
   employee's own role and open work, never a generic greeting. */
function convoEmptyHTML(p){
  const pt = activeTask();
  if (pt) return '<div class="cv-empty"><h4>لسه مفيش كلام في «' + esc(pt.title || 'المشروع') + '»</h4>' +
    '<p>أي حاجة تكتبها هنا بتتحفظ مع المشروع ده لوحده.</p>' +
    '<button class="cv-ask" data-act="cvask" data-text="' + esc('ابدأ في «' + (pt.title || '') + '» — إيه أول خطوة؟') + '">ابدأ في «' + esc(pt.title || '') + '» — إيه أول خطوة؟</button>' +
    (pt.due ? '<button class="cv-ask" data-act="cvask" data-text="' + esc('الميعاد ' + pt.due + ' — تقدر تخلّص قبله؟') + '">الميعاد ' + esc(pt.due) + ' — تقدر تخلّص قبله؟</button>' : '') +
    '</div>';
  const t = p ? personTasks(p.id).filter(x => x.status !== 'done') : [];
  const role = p ? ((roleOf(p)).label || '') : '';
  const asks = [];
  if (t[0]) asks.push('فين وصلت في «' + t[0].title + '»؟');
  if (t[1]) asks.push('ابدأ في «' + t[1].title + '» النهاردة');
  else if (t[0]) asks.push('إيه اللي ناقصك عشان تخلّص «' + t[0].title + '»؟');
  asks.push(p ? ('محتاج تحديث منك كـ' + (role || 'موظف') + ' قبل آخر اليوم') : 'محتاج تحديث قبل آخر اليوم');
  if (asks.length < 3) asks.push('إيه آخر حاجة خلصتها؟');
  if (asks.length < 3) asks.push('عايز أعرف رأيك في حاجة — رد عليّ لما تفضى');
  return '<div class="cv-empty"><h4>لسه مفيش كلام بينك وبين ' + esc(p ? p.name.split(' ')[0] : 'المدير') + '</h4>' +
    '<p>ابدأ من واحدة من دول، أو اكتب اللي انت عايزه تحت.</p>' +
    asks.slice(0, 3).map(a => '<button class="cv-ask" data-act="cvask" data-text="' + esc(a) + '">' + esc(a) + '</button>').join('') +
    '</div>';
}

function assignmentsBoardHTML(){
  const rows = DB.people.map(p => {
    const all = personTasks(p.id);
    const open = all.filter(t => t.status !== 'done');
    const done = all.filter(t => t.status === 'done');
    const last = open[0] || all[0] || null;
    return { p, open: open.length, done: done.length, last };
  }).sort((a, b) => b.open - a.open);
  const totalOpen = rows.reduce((s2, r) => s2 + r.open, 0);
  let h = '<div class="bd-h"><b>التوزيع على الفريق</b><span>' + totalOpen + ' شغال · ' + rows.length + ' موظف</span></div>';
  if (!DB.people.length) h += '<div class="empty"><b>مفيش فريق</b>سمّي الناس على المكاتب الأول.</div>';
  rows.forEach(r => {
    const role = (roleOf(r.p).short || '');
    h += '<div class="bd-row" data-act="person" data-id="' + r.p.id + '">' +
      '<div class="nm"><b>' + esc(r.p.name) + '</b><i>' + esc(role) + (r.last ? ' · ' + esc(r.last.title) : ' · مفيش مهام') + '</i></div>' +
      '<span class="bd-o">' + r.open + '</span><span class="bd-n">' + r.done + '</span></div>';
  });
  return h;
}

/* ---------- sales leads: cards, tap-to-call, real state only ---------- */
let leadsState = { rows: null, pri: '', city: '', contact: '', q: '', busy: false };
async function loadLeads(){
  try {
    const r = await SB.from('leads').select('*');
    if (r.error){ toast('مش قادر أجيب الليدز — ' + r.error.message); leadsState.rows = []; return false; }
    leadsState.rows = r.data || [];
    return true;
  } catch(e){ leadsState.rows = []; return false; }
}
function leadContacted(l){ return !!(l && (l.contacted_at || l.contact_outcome)); }
function leadConf(l){
  const c = (l && l.phone_confidence) || '';
  return { text: c || 'مش متأكد', warn: c === 'يحتاج تأكيد' || !c };
}
function leadsCities(){
  const set = [];
  (leadsState.rows || []).forEach(l => { const c = (l.city || '').trim(); if (c && set.indexOf(c) < 0) set.push(c); });
  return set.sort();
}
function leadHay(l){
  return [l.name, l.phone, l.city, l.business_type, l.facebook_url, l.instagram_url, l.page_url, l.opportunity_note]
    .map(function(v){ return String(v == null ? '' : v).toLowerCase(); }).join(' ');
}
function leadsFiltered(){
  const q = String(leadsState.q || '').trim().toLowerCase();
  return (leadsState.rows || []).filter(l => {
    if (q && leadHay(l).indexOf(q) < 0) return false;
    if (leadsState.pri && String(l.priority || '').toUpperCase() !== leadsState.pri) return false;
    if (leadsState.city && (l.city || '').trim() !== leadsState.city) return false;
    if (leadsState.contact === 'yes' && !leadContacted(l)) return false;
    if (leadsState.contact === 'no' && leadContacted(l)) return false;
    return true;
  });
}
/* the page link, shown as itself so he can read it and not only tap a platform name */
function leadPageURL(l){
  const u = String(l.facebook_url || l.instagram_url || l.page_url || '').trim();
  return u;
}
function leadPageLabel(u){
  return String(u).replace(/^https?:\/\//i, '').replace(/\/+$/, '').replace(/^www\./i, '');
}
function leadsFiltersHTML(){
  const chip = (k, v, label) => '<button class="lf' + (leadsState[k] === v ? ' on' : '') + '" data-lf="' + k + '" data-v="' + esc(v) + '">' + esc(label) + '</button>';
  const row = (label, inner) => '<div class="lf-row"><span class="lf-lab">' + label + '</span>' + inner + '</div>';
  let h = '';
  h += row('الأولوية', chip('pri', '', 'الكل') + ['A','B','C'].map(p => chip('pri', p, p)).join(''));
  h += row('المنطقة', chip('city', '', 'كل المناطق') + leadsCities().map(c => chip('city', c, c)).join(''));
  h += row('التواصل', chip('contact', '', 'الكل') + chip('contact', 'no', 'لسه متصلناش') + chip('contact', 'yes', 'اتصلنا'));
  return h;
}

/* the WhatsApp button: it opens WhatsApp with the message already written and HE taps send.
   The text comes from the lead row itself; the app writes no copy of its own. */
function leadWaText(l){
  /* one field only: the bridge writes the prepared message into leads.wa_message.
     No guessing at other columns, because a wrong column would put words he never
     approved into a chat with a stranger. */
  const v = l && l.wa_message;
  return (v && String(v).trim()) ? String(v).trim() : '';
}
/* His phones are stored the way he writes them: 01127207524, 01112745777, 01043562257.
   wa.me needs the country code with no plus and no leading zero, so a local 0… becomes 20…
   The country is not hard-coded into the shape test: a number that does not match one of the
   forms below returns ok:false and the button is disabled with the reason, because a chat
   opened on a wrong number is a message to a stranger that cannot be taken back. */
function leadWaNumber(raw){
  const shown = String(raw == null ? '' : raw).trim();
  if (!shown) return { ok:false, why:'مفيش رقم' };
  const digits = shown.replace(/[^0-9]/g, '');
  if (!digits) return { ok:false, why:'مفيش رقم' };
  let intl = '';
  if (/^0[0-9]{10}$/.test(digits)) intl = '20' + digits.slice(1);        /* 01127207524  -> 201127207524 */
  else if (/^20[0-9]{10}$/.test(digits)) intl = digits;                  /* 201127207524 -> unchanged */
  else if (/^0020[0-9]{10}$/.test(digits)) intl = digits.slice(2);       /* 0020…        -> 20… */
  if (!intl) return { ok:false, why:'الرقم «' + shown + '» مش في صيغة أعرف أفتحها' };
  if (!/^20(10|11|12|15)[0-9]{8}$/.test(intl)) return { ok:false, why:'الرقم «' + shown + '» مش موبايل مصري' };
  return { ok:true, intl:intl };
}
function leadWhatsAppHTML(l){
  const num = leadWaNumber(l && l.phone);
  const text = leadWaText(l);
  if (!num.ok) return '<div class="ld-wa off">واتساب: ' + esc(num.why) + '</div>';
  if (!text) return '<div class="ld-wa off">واتساب: مفيش رسالة جاهزة على الليد ده لسه</div>';
  const href = 'https://wa.me/' + num.intl + '?text=' + encodeURIComponent(text);
  return '<a class="ld-wa" href="' + esc(href) + '" target="_blank" rel="noopener" data-wa="' + esc(l.id) + '">' +
    'ابعت على واتساب</a><div class="ld-wa-note">' + esc(text.slice(0, 120)) + (text.length > 120 ? '…' : '') + '</div>';
}
function leadCardHTML(l){
  const conf = leadConf(l);
  const pri = String(l.priority || '').toUpperCase();
  const tel = String(l.phone || '').replace(/[^0-9+]/g, '');
  const pg = leadPageURL(l);
  const st = leadContacted(l)
    ? '<span class="st">اتصلنا' + (l.contact_outcome ? ' · ' + esc(l.contact_outcome) : '') + '</span>'
    : '<span class="st">لسه متصلناش</span>';
  return '<div class="ld-card" data-lead="' + esc(l.id) + '">' +
    '<div class="ld-h"><div class="nm"><b>' + esc(l.name || '') + '</b><i>' + esc([l.business_type, l.city].filter(Boolean).join(' · ')) + '</i></div>' +
    (pri ? '<span class="ld-pri ' + esc(pri) + '">' + esc(pri) + '</span>' : '') + '</div>' +
    (tel ? '<a class="ld-call" href="tel:' + esc(tel) + '">اتصل · ' + esc(l.phone || '') + '</a>' : '<div class="ld-call" style="background:transparent;border:1px solid var(--line);color:var(--tx)">مفيش رقم</div>') +
    '<div class="ld-acts">' +
      (tel ? '<button class="cp" data-cp="' + esc(l.id) + '">انسخ الرقم</button>' : '') +
      (pg ? '<a class="ld-page" href="' + esc(pg) + '" target="_blank" rel="noopener">' + esc(leadPageLabel(pg)) + '</a>'
          : '<span class="ld-page">مفيش لينك صفحة</span>') +
    '</div>' +
    leadWhatsAppHTML(l) +
    '<div class="ld-conf' + (conf.warn ? ' warn' : '') + '">' + esc(conf.text) + '</div>' +
    '<div class="ld-meta">' +
      (l.followers ? '<span>' + esc(l.followers) + ' متابع</span>' : '') +
      (l.page_strength ? '<span>' + esc(l.page_strength) + '</span>' : '') +
      (l.facebook_url ? '<a href="' + esc(l.facebook_url) + '" target="_blank" rel="noopener">فيسبوك</a>' : '') +
      (l.instagram_url ? '<a href="' + esc(l.instagram_url) + '" target="_blank" rel="noopener">انستجرام</a>' : '') +
    '</div>' +
    (l.opportunity_note ? '<p class="ld-note">' + esc(l.opportunity_note) + '</p>' : '') +
    '<div class="ld-state">' + st +
      '<button data-lm="mine" data-id="' + esc(l.id) + '">خده ليّا</button>' +
      '<button data-lm="called" data-id="' + esc(l.id) + '">كلّمت العميل</button>' +
    '</div></div>';
}
function leadsRender(){
  const list = $('#ld-list'); if (!list) return;
  const rows = leadsFiltered();
  const all = leadsState.rows || [];
  const c = $('#ld-count');
  if (c) c.textContent = rows.length + ' من ' + all.length;
  const f = $('#ld-filters'); if (f) f.innerHTML = leadsFiltersHTML();
  if (!leadsState.rows) { list.innerHTML = '<div class="empty"><b>بجيب الليدز…</b></div>'; return; }
  if (!all.length) { list.innerHTML = '<div class="empty"><b>مفيش ليدز في الجدول</b>لما يترفعوا هتظهر كروت هنا.</div>'; return; }
  if (!rows.length) { list.innerHTML = '<div class="empty"><b>مفيش حد بالبحث أو الفلاتر دي</b>جرّب كلمة تانية، أو شيل فلتر.</div>'; return; }
  list.innerHTML = rows.map(leadCardHTML).join('');
}
/* THE TRAINING LIBRARY. It used to be a section of the department board, drawn inline from training_items and
   training_assignments. The board is gone, so it gets a door of its own and the same two lists, same wording,
   same rows. Nothing is invented: an empty table says it is empty. */
function trainingRender(){
  const t = DB.training || { items: [], assignments: [] };
  const items = Array.isArray(t.items) ? t.items : [];
  const asg = Array.isArray(t.assignments) ? t.assignments : [];
  const c = $('#tr-count'); if (c) c.textContent = items.length ? (items.length + ' مادة · ' + asg.length + ' تكليف') : '';
  const body = $('#tr-body'); if (!body) return;
  let h = '<div class="tr-g">المواد</div>';
  h += items.length
    ? items.map(x => '<div class="tr-row"><div class="nm"><b>' + esc(x.title || 'مادة') + '</b>' +
        (x.kind ? '<i>' + esc(x.kind) + '</i>' : '') + '</div></div>').join('')
    : '<div class="empty"><b>مفيش مواد تدريب متسجلة</b>لما تتحط مواد في المكتبة هتظهر هنا.</div>';
  h += '<div class="tr-g">التكليفات</div>';
  h += asg.length
    ? asg.map(a => {
        const p = a.person ? P(a.person) : null;
        const item = a.item ? items.find(x => x && x.id === a.item) : null;
        return '<div class="tr-row"><div class="nm"><b>' + esc(p ? p.name : 'مش معروف') + '</b><i>' +
          esc(item ? (item.title || '') : '') + (a.due ? ' · ' + esc(a.due) : '') + '</i></div>' +
          (a.status ? '<span class="st">' + esc(a.status) + '</span>' : '') + '</div>';
      }).join('')
    : '<div class="empty"><b>مفيش تكليفات لسه</b>مفيش حد متكلف بتدريب لحد دلوقتي.</div>';
  body.innerHTML = h;
}
function openTraining(){
  layerOpen($('#training'), 'training');
  trainingRender();
  if (!DB.training) loadShell().then(() => trainingRender());
}
function closeTraining(){ layerClose($('#training'), 'training'); }
async function openLeads(){
  layerOpen($('#leads'), 'leads');
  leadsRender();
  if (!leadsState.rows){ await loadLeads(); leadsRender(); }
}
function closeLeads(){
  layerClose($('#leads'), 'leads');
  if (!menuIsOpen('#convo') && !menuIsOpen('#sheet')) setNav('office');
}
async function leadPatch(id, patch){
  if (leadsState.busy) return;
  leadsState.busy = true;
  try {
    const r = await SB.from('leads').update(patch).eq('id', id);
    if (r.error){ toast('مش قادر أحفظ — ' + r.error.message); return; }
    const l = (leadsState.rows || []).find(x => x.id === id);
    if (l) Object.assign(l, patch);
    leadsRender();
    toast('اتحفظ');
  } finally { leadsState.busy = false; }
}
function meEmployeeId(){
  const u = ME();
  if (!u) return null;
  if (u.employeeId) return u.employeeId;
  const p = (DB.people || []).find(x => x.name && u.name && x.name === u.name);
  return p ? p.id : null;
}
/* what a person is doing, only from rows that exist: their open task, a message of his they
   have not answered, and the last time they actually did something. No spinners, no guesses. */
function personStateLine(p){
  if (!p) return '';
  const w = workState(p.id);
  const fem = p.gender === 'f' || p.gender === 'female';
  const chat = (p.chat || []).slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const last = chat[chat.length - 1];
  const waiting = !!(last && convoIsMine(last));
  let line = '';
  if (w.open > 0 && w.current) line = (fem ? 'شغالة على: ' : 'شغال على: ') + w.current;
  else if (waiting) line = fem ? 'وصلتها رسالتك — مستنية تفتحها' : 'وصلته رسالتك — مستني يفتحها';
  else line = 'مفيش مهام';
  if (last && last.ts) line += ' · آخر شغل: ' + fmtClock(last.ts);
  return line;
}
function convoRender(){
  /* navigation is the side panel alone: there is no department strip and no department thread */
  const nm = $('#cv-name'), rl = $('#cv-role'), av = $('#cv-av');
  const cp = $('#cv-composer');
  const p = convoPeer();
  /* a project that is not this person's task any more is not a place to stand */
  if (cvProj && cvProj !== '__general' && !(DB.tasks || []).some(t => t && t.id === cvProj && t.person === (p && p.id))) cvProj = '';
  const pr = $('#cv-proj');
  if (pr){ const html = projRailHTML(p); pr.innerHTML = html; pr.classList.toggle('hide', !html); }
  if (nm) nm.textContent = p ? p.name : 'المدير';
  if (rl) rl.textContent = (p ? ((roleOf(p)).label || '') : '') + (cvWS ? ' · ' + wsName(cvWS) : '');
  if (av){ av.textContent = p ? (p.name || '؟').trim().charAt(0) : 'م'; const s1 = portraitOf(p); if (s1){ av.style.backgroundImage = 'url("' + s1 + '")'; av.style.backgroundSize = 'cover'; av.style.backgroundPosition = 'center 28%'; av.textContent = ''; } else av.style.backgroundImage = ''; }
  const th = $('#cv-thread');
  if (th){
    const wasBottom = nearBottom(th), grew = th.scrollHeight;
    th.innerHTML = hintLongPress() + convoThreadHTML(p) + awaitHTML();
    try { hydrateChat(); } catch(e){}
    if (wasBottom){ threadBottom(th); showNewPill(false); }
    else if (th.scrollHeight > grew) showNewPill(true);
  }
  setStatus(threadStatus(convoList(p), p ? p.name : ''));
  try { markRead(convoList(p)); } catch(e){}
  const bd = $('#cv-board');
  if (bd) bd.innerHTML = assignmentsBoardHTML();
  if (cp) cp.style.display = '';
  const inp = $('#cv-in');
  const at = activeTask();
  const kd = KINDS.find(x => x.k === cvKind);
  if (inp) inp.placeholder = (kd && kd.ph) ? kd.ph : (at ? ('اكتب في «' + (at.title || 'المشروع') + '»…') : 'اكتب للمدير…');
  const kr = $('#cv-kind');
  if (kr){ const kh = kindHTML(p); kr.innerHTML = kh; kr.classList.toggle('hide', !kh); }
  try { filingLine(p); } catch(e){}
  const sendBtn = $('#cv-send'); if (sendBtn) sendBtn.disabled = false;
}
function openConvo(personId){
  cvPerson = personId || null;
  cvProj = ''; cvNewProj = false;
  if (!cvWS) cvWS = homeWS();   /* '' when the office workspace is not set: the screen says so */
  layerOpen($('#convo'), 'convo');
  convoRender();
  if (!DB.depts || !DB.depts.length) loadShell().then(() => convoRender());
  paintPortraits();
}
function closeConvo(){ cvPerson = null; layerClose($('#convo'), 'convo'); setNav('office'); }
/* the single source of truth for whether someone is working: DB.tasks and nothing else */
function workState(id){
  const t = (DB.tasks || []).filter(x => x.person === id);
  const open = t.filter(x => x.status !== 'done');
  return { working: open.length > 0, open: open.length, done: t.length - open.length, current: open[0] ? open[0].title : '' };
}
async function convoSend(){
  const inp = $('#cv-in');
  const text = ((inp && inp.value) || '').trim();
  if (!text) return;
  const p = convoPeer();
  if (!p) { toast('مفيش محادثة مفتوحة'); return; }
  /* before anything is written: does this belong to another workspace? */
  const other = otherWSIn(text);
  if (other){
    const ans = await askWrongWS(other.name, wsName(cvWS || homeWS()));
    if (ans === 'cancel') return;
    if (ans === 'open'){ cvWS = other.id; cvProj = ''; convoRender(); return; }
  }
  if (inp) inp.value = '';
  awaitMark();                                  /* the screen says something before the network answers */
  /* where this message is filed is decided here, once, from the project he is standing in */
  const fileTask = (!cvProj || cvProj === '__general') ? null : cvProj;
  const kindNow = cvKind;
  const wsNow = cvWS || homeWS();
  const dataNow = {};
  if (wsNow) dataNow.workspace = wsNow;      /* never a guessed workspace, and never an empty one written */
  if (kindNow) dataNow.kind = kindNow;
  const sent = await insertMessage(p, { text: text, threadId: '', taskId: fileTask, data: dataNow });
  if (!sent) { awaitClear(); if (inp) inp.value = text; toast('الرسالة مابعتتش — النص لسه عندك، جرّب تاني'); return; }
  /* the choice belongs to the message he just sent, not to the next one */
  if (cvKind){ cvKind = ''; convoRender(); }
}
function shareLink(url, title, text){
  const payload = { title: title || '', text: (text ? text + '\n' : '') + (url || '') };
  try {
    if (navigator.share) return navigator.share(payload).catch(function(){});
    if (navigator.clipboard && url) return navigator.clipboard.writeText(payload.text).then(function(){ toast('اتنسخ — الصقه في واتساب'); });
  } catch(e){}
  return null;
}


/* ---------- chat files ---------- */
const CHAT_BUCKET = 'office-files';
const CHAT_MAX = 50 * 1024 * 1024;
function fileSizeLabel(n){
  n = Number(n) || 0;
  if (!n) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' ك.ب';
  return (Math.round(n / 1024 / 1024 * 10) / 10) + ' م.ب';
}
function msgById(id){
  let found = null;
  DB.people.forEach(p => { (p.chat || []).forEach(m => { if (m.id === id) found = { p: p, m: m }; }); });
  return found;
}
async function myUid(){
  try { const r = await SB.auth.getUser(); return (r && r.data && r.data.user) ? r.data.user.id : ''; } catch(e){ return ''; }
}
function safeName(name){
  return String(name || 'file').replace(/[^\w.\-\u0600-\u06FF]+/g, '_').slice(-80);
}
async function uploadChatFile(file){
  if (!file) return null;
  if (file.size > CHAT_MAX){ toast('الملف أكبر من 50 ميجا — جرّب فيديو أقصر'); return null; }
  const uid = await myUid();
  if (!uid){ toast('مش عارف أتأكد من الحساب — جرّب تاني'); return null; }
  const path = uid + '/' + Date.now() + '-' + safeName(file.name);
  const up = await SB.storage.from(CHAT_BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream' });
  if (up && up.error){ toast('الرفع فشل — ' + (up.error.message || '')); return null; }
  return { path: path, name: file.name, mime: file.type || '', size: file.size };
}
/* ===== a batch of pictures, one message row =====
   He asked for a hundred at once. The limits are refused BEFORE a byte moves, and the row is written before
   the first upload, so a dropped connection leaves a row that shows what actually arrived. */
const BATCH_MAX_FILES = 100;
const FILE_MAX_BYTES = 50 * 1024 * 1024;
const BATCH_MAX_BYTES = 300 * 1024 * 1024;
const WARN_BYTES = 700 * 1024 * 1024;
const OFFER_BYTES = 900 * 1024 * 1024;
function mb(n){ return (Math.round((Number(n) || 0) / 1024 / 1024 * 10) / 10) + ' م.ب'; }
/* what the office has stored is the sum of the byte sizes the rows already carry: a server fact, not a
   browser counter, and it heals itself if a row is ever removed */
function storageUsedBytes(){
  let n = 0;
  (DB.people || []).forEach(p => (p.chat || []).forEach(m => {
    if (m.fileSize) n += Number(m.fileSize) || 0;
    if (Array.isArray(m.files)) m.files.forEach(f => { n += Number(f && f.size) || 0; });
  }));
  return n;
}
function kindOfMime(mime, name){
  const t = String(mime || '').toLowerCase();
  if (/^image\//.test(t)) return 'image';
  if (/^video\//.test(t)) return 'video';
  if (/^audio\//.test(t)) return 'audio';
  const p = String(name || '');
  if (/\.(png|jpe?g|webp|gif|avif|heic)$/i.test(p)) return 'image';
  if (/\.(mp4|webm|mov|m4v)$/i.test(p)) return 'video';
  return '';
}
/* the lighter copy: 1600px on the long edge, only when he chooses it, never behind his back */
function shrinkImage(file){
  return new Promise(resolve => {
    try {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        try {
          const k = Math.min(1, 1600 / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
          if (k >= 1){ URL.revokeObjectURL(url); resolve(file); return; }
          const c = document.createElement('canvas');
          c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          /* THE FORMAT IS KEPT. A PNG is re-encoded as a PNG, so a logo or a cut-out keeps its alpha; only a
             photo (jpeg) becomes a smaller jpeg. Turning a PNG into a JPEG is what replaces transparency with
             black, and this app does not do that to his design work. */
          const src = String(file.type || '').toLowerCase();
          const outType = /png/.test(src) ? 'image/png' : (/webp/.test(src) ? 'image/webp' : 'image/jpeg');
          const ext = outType === 'image/png' ? '.png' : (outType === 'image/webp' ? '.webp' : '.jpg');
          c.toBlob(blob => {
            URL.revokeObjectURL(url);
            if (!blob){ resolve(file); return; }
            const nm = String(file.name || 'image').replace(/\.[^.]+$/, '') + ext;
            resolve(new File([blob], nm, { type: outType }));
          }, outType, outType === 'image/jpeg' ? 0.82 : undefined);
        } catch(e){ URL.revokeObjectURL(url); resolve(file); }
      };
      im.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      im.src = url;
    } catch(e){ resolve(file); }
  });
}
function askLight(total, cb){
  const el = $('#cv-light'); if (!el){ cb(false); return; }
  const t = $('#cv-light-t');
  if (t) t.textContent = 'المكتب قرب يمتلي. الـ' + total + ' صورة (' + mb(total) + ') ممكن تتبعت أخف — نفس الصور بأطول ضلع 1600، وبنفس الصيغة (الـPNG يفضل PNG بشفافيته).';
  el.classList.remove('hide');
  const once = ev => {
    const b = ev.target.closest('[data-light]'); if (!b) return;
    el.classList.add('hide');
    el.removeEventListener('click', once);
    cb(b.getAttribute('data-light') || 'cancel');
  };
  el.addEventListener('click', once);
}
async function uploadBatch(files, p, taskId){
  const list = Array.from(files || []).filter(Boolean);
  if (!list.length || !p) return;
  if (list.length > BATCH_MAX_FILES){ toast('أقصى عدد في المرة ' + BATCH_MAX_FILES + ' — اخترت ' + list.length); return; }
  const big = list.filter(f => f.size > FILE_MAX_BYTES);
  if (big.length){ toast('«' + big[0].name + '» أكبر من 50 ميجا'); return; }
  let total = list.reduce((n, f) => n + (Number(f.size) || 0), 0);
  if (total > BATCH_MAX_BYTES){ toast('المجموع ' + mb(total) + ' أكبر من الحد ' + mb(BATCH_MAX_BYTES) + ' — اقسمهم على مرتين'); return; }
  let payload = list;
  if (storageUsedBytes() + total > OFFER_BYTES){
    const choice = await new Promise(res => askLight(list.length, res));
    if (choice === 'cancel') return;
    if (choice === 'light'){
      payload = [];
      for (const f of list) payload.push(kindOfMime(f.type, f.name) === 'image' ? await shrinkImage(f) : f);
      total = payload.reduce((n, f) => n + (Number(f.size) || 0), 0);
    }
  }
  const uid0 = await myUid();
  if (!uid0){ toast('مش عارف أتأكد من الحساب — جرّب تاني'); return; }
  /* the row exists before the first byte, so nothing he sent can vanish with a dropped connection */
  const local = await insertMessage(p, { text: '', taskId: taskId || null,
    data: { files: [], count: payload.length, filesDone: 0, uploading: true, light: payload !== list } });
  if (!local) return;
  const got = [];
  const failed = [];
  const failedFiles = [];
  const save = async (final) => {
    const data = { files: got.slice(), count: payload.length, filesDone: got.length,
      uploading: !final, failed: failed.slice(), light: payload !== list };
    local.files = got.slice(); local.count = payload.length; local.filesDone = got.length;
    local.uploading = !final; local.failed = failed.slice();
    try { await SB.from('messages').update({ data: data }).eq('id', local.id); } catch(e){}
    try { convoRender(); } catch(e){}
  };
  let idx = 0;
  const worker = async () => {
    while (idx < payload.length){
      const i = idx++;
      const f = payload[i];
      try {
        const path = uid0 + '/' + Date.now() + '-' + safeName(f.name || ('file-' + i));
        const up = await SB.storage.from(CHAT_BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream' });
        if (up && up.error) throw new Error(up.error.message || 'upload failed');
        got.push({ path: path, name: f.name || '', mime: f.type || '', size: f.size || 0, state: 'ok' });
        if (got.length % 5 === 0 || got.length + failed.length === payload.length) await save(false);
      } catch(e){ failed.push(f.name || ('ملف ' + (i + 1))); failedFiles.push(f); }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  /* the first file's own columns keep every older reader working */
  if (got.length){
    local.filePath = got[0].path; local.fileName = got[0].name; local.fileMime = got[0].mime; local.fileSize = got[0].size;
    try { await SB.from('messages').update({ attachment_path: got[0].path, attachment_name: got[0].name,
      attachment_mime: got[0].mime, attachment_size: got[0].size, data: { files: got.slice(), count: payload.length,
      filesDone: got.length, uploading: false, failed: failed.slice(), light: payload !== list } }).eq('id', local.id); } catch(e){}
  }
  local._retry = failedFiles.slice();
  await save(true);
  if (failed.length) toast('وصل ' + got.length + ' من ' + payload.length + ' — الفاشل: ' + failed.slice(0, 3).join('، ') + (failed.length > 3 ? '…' : ''));
}

/* one row per attachment, written straight to the messages table so the new columns land */
async function insertMessage(p, opts){
  opts = opts || {};
  const uid = await myUid();
  const row = {
    id: uid_(), person_id: p.id, who: opts.who || 'me', ts: new Date().toISOString(),
    body: opts.text || '', task_id: opts.taskId || null, title: null, data: opts.data || {},
    sender_id: uid || null
  };
  /* THE SPLIT CONVERSATION: thread_id was only set when the caller passed one, so the person screen
     wrote rows with a NULL thread id while the department screen wrote rows with one, and the department
     view (which reads by thread_id) could not see the person screen's half. The thread is a property of
     the person, not of the caller: resolve it here, always. */
  const ownThread = (DB.threads || []).find(x => x && x.owner === p.id);
  row.thread_id = opts.threadId || (ownThread ? ownThread.id : null);
  if (opts.file){
    row.attachment_path = opts.file.path;
    row.attachment_name = opts.file.name;
    row.attachment_mime = opts.file.mime;
    row.attachment_size = opts.file.size;
  }
  const ins = await SB.from('messages').insert(row);
  if (ins && ins.error){ toast('مش قادر أبعت — ' + (ins.error.message || '')); return null; }
  const local = mapMsg(row);
  p.chat.push(local);
  p.chat = chatSort(p.chat);   /* his message takes its place by its time, not by being the last appended */
  livePatchSnap('messages', row, false);
  convoRender();
  return local;
}
function uid_(){ return 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
async function openChatFile(id, download){
  const hit = msgById(id);
  if (!hit || !hit.m.filePath) return;
  try {
    const r = await SB.storage.from(CHAT_BUCKET).createSignedUrl(hit.m.filePath, 3600, download ? { download: hit.m.fileName || true } : undefined);
    const url = r && r.data && r.data.signedUrl;
    if (!url){ toast('مش قادر أفتح الملف'); return; }
    if (download){ const a = document.createElement('a'); a.href = url; a.download = hit.m.fileName || ''; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove(); }
    else window.open(url, '_blank', 'noopener');
  } catch(e){ toast('مش قادر أفتح الملف'); }
}
async function shareChatFile(id){
  const hit = msgById(id);
  if (!hit || !hit.m.filePath) return;
  try {
    const r = await SB.storage.from(CHAT_BUCKET).createSignedUrl(hit.m.filePath, 3600);
    const url = r && r.data && r.data.signedUrl;
    if (!url){ toast('مش قادر أجهز الملف'); return; }
    const bl = await SB.storage.from(CHAT_BUCKET).download(hit.m.filePath);
    const blob = bl && bl.data;
    if (blob && navigator.canShare && navigator.share){
      const f = new File([blob], hit.m.fileName || 'file', { type: hit.m.fileMime || blob.type || 'application/octet-stream' });
      if (navigator.canShare({ files: [f] })){
        await navigator.share({ files: [f], title: hit.m.fileName || '', text: hit.m.title || '' });
        return;
      }
    }
    shareLink(url, hit.m.fileName || '', hit.m.title || '');
  } catch(e){ toast('الشير مش متاح هنا'); }
}

/* ---------- voice ---------- */
/* ===== voice in the chat: the phone's own engines, nothing sent anywhere ===== */
(function(){
  'use strict';
  const SS = window.speechSynthesis, SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const E = s => esc(s);
  let rec = null, recOn = false, heard = { final: '', interim: '', conf: [], err: '' };
  const hash = id => { let h = 0; const s = String(id || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0x7fffffff; return h; };
  const allVoices = () => { try { return SS && SS.getVoices ? SS.getVoices() : []; } catch(e){ return []; } };
  /* Egyptian first, then any other Arabic. Never a non-Arabic voice: Arabic read in an English voice sounds broken. */
  function arVoices(){
    const a = allVoices().filter(v => /^ar([-_]|$)/i.test(v.lang || ''));
    const eg = a.filter(v => /^ar[-_]EG/i.test(v.lang));
    return { eg: eg, other: a.filter(v => eg.indexOf(v) < 0), all: eg.concat(a.filter(v => eg.indexOf(v) < 0)) };
  }
  function curPerson(){
    try { return convoPeer() || opsManager(); } catch(e){ return null; }
  }
  /* a person's settings: what is stored on the employee record, or a fixed derived default so two people never sound alike */
  function settings(p){
    const v = (p && p.voice) || {}, h = hash(p && p.id);
    return { voice: v.voice || '', rate: v.rate != null ? Number(v.rate) : [0.9, 0.95, 1.0, 1.05, 1.1][h % 5],
             pitch: v.pitch != null ? Number(v.pitch) : [0.8, 0.95, 1.05, 1.2, 1.35][(h >> 4) % 5], read: !!v.read, stored: !!(p && p.voice && p.voice.voice) };
  }
  function pickVoice(p){
    const set = settings(p), av = arVoices(); if (!av.all.length) return null;
    const named = av.all.find(v => v.name === set.voice);
    if (named) return named;
    const pool = av.eg.length ? av.eg : av.all;
    return pool[hash(p.id) % pool.length];
  }
  function store(p, patch){
    p.voice = Object.assign({ voice: '', rate: settings(p).rate, pitch: settings(p).pitch, read: false, source: 'device' }, p.voice || {}, patch);
    try { save(); } catch(e){}
  }
  const isAndroid = () => /Android/i.test(navigator.userAgent || '');
  const isiOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  /* the path to install a voice is different on every platform, and the wrong one wastes his time */
  function noArabic(){
    const head = 'الجهاز ده مفيهوش صوت عربي، ومش هقرا عربي بصوت إنجليزي. ';
    if (isAndroid()) return head + 'نزّل صوت عربي: الإعدادات ← «تحويل النص إلى كلام» أو Text-to-speech (غالباً تحت اللغة والإدخال، وساعات تحت إمكانية الوصول) ← اختار المحرك Google ← «تثبيت بيانات الصوت» ← عربي ← تنزيل. لو الإعداد ده مش موجود خالص، نزّل تطبيق «Speech Services by Google» من المتجر.';
    if (isiOS()) return head + 'نزّل صوت عربي: الإعدادات ← إمكانية الوصول ← المحتوى المنطوق ← الأصوات ← العربية ← نزّل صوت مصري.';
    return head + 'نزّل صوت عربي من إعدادات الجهاز: على أندرويد الإعدادات ← تحويل النص إلى كلام ← بيانات الصوت ← عربي؛ وعلى الآيفون الإعدادات ← إمكانية الوصول ← المحتوى المنطوق ← الأصوات ← العربية.';
  }

  function speak(p, text, force){
    if (!SS){ toast('الجهاز ده مفيهوش قراءة صوتية'); return false; }
    const v = pickVoice(p);
    if (!v){ window.__voiceLast = { refused: 'no-arabic' }; toast(noArabic()); return false; }
    const set = settings(p), clean = String(text || '').replace(/[*_#`>]/g, '').replace(/https?:\/\/\S+/g, 'لينك').trim();
    if (!clean) return false;
    const u = new SpeechSynthesisUtterance(clean);
    u.voice = v; u.lang = v.lang; u.rate = set.rate; u.pitch = set.pitch;
    window.__voiceLast = { who: p.id, voice: v.name, lang: v.lang, rate: u.rate, pitch: u.pitch, text: clean };
    try { SS.cancel(); SS.speak(u); } catch(e){ return false; }
    return true;
  }
  /* an employee's reply arrives: read it only if he turned reading on for that person */
  window.__voiceEvent = function(t, ev, row){
    if (t !== 'messages' || ev !== 'INSERT' || !row || row.who === 'me') return;
    const p = P(row.person_id); if (!p || !p.voice || !p.voice.read) return;
    speak(p, row.body || row.text || '');
  };

  /* ---------- speech to text: hold to talk; a dropped sentence is reported, never sent ---------- */
  function micDown(e){
    e.preventDefault();
    if (!SR){ toast('الميكروفون مش متاح في المتصفح ده'); return; }
    if (recOn) return;
    heard = { final: '', interim: '', conf: [], err: '' };
    try {
      rec = new SR(); rec.lang = 'ar-EG'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      rec.onresult = ev => {
        let fin = '', inter = '';
        for (let i = 0; i < ev.results.length; i++){
          const r = ev.results[i];
          if (r.isFinal){ fin += r[0].transcript + ' '; heard.conf.push(r[0].confidence); } else inter += r[0].transcript + ' ';
        }
        heard.final = fin.trim(); heard.interim = inter.trim();
      };
      rec.onerror = ev => { heard.err = (ev && ev.error) || 'error'; };
      rec.onend = () => { recOn = false; $('#cv-dictate').classList.remove('rec'); finish(); };
      rec.start(); recOn = true; $('#cv-dictate').classList.add('rec');
      const inp = $('#cv-in'); if (inp) inp.setAttribute('data-ph', inp.placeholder), inp.placeholder = 'بسمعك… سيب الزرار لما تخلّص';
    } catch(e){ recOn = false; toast('الميكروفون مفتحش — ' + ((e && e.message) || '')); }
  }
  function micUp(){ if (rec && recOn){ try { rec.stop(); } catch(e){} } }
  const LOST = 'مسحتش آخر حاجة، جرّب تاني';
  function finish(){
    const inp = $('#cv-in'); if (inp && inp.getAttribute('data-ph')){ inp.placeholder = inp.getAttribute('data-ph'); inp.removeAttribute('data-ph'); }
    const h = heard, hasConf = h.conf.some(c => c > 0), low = hasConf && Math.min.apply(null, h.conf.filter(c => c > 0)) < 0.5;
    let why = '';
    if (h.err === 'not-allowed' || h.err === 'service-not-allowed') why = 'الميكروفون ممنوع للتطبيق — اسمح بيه من إعدادات الجهاز';
    else if (h.err && h.err !== 'aborted') why = LOST;
    else if (!h.final) why = LOST;
    else if (h.interim && h.interim.length > 3) why = LOST;            /* something was heard and never settled: a half sentence */
    else if (low) why = LOST;
    window.__voiceHeard = { final: h.final, interim: h.interim, conf: h.conf, err: h.err, accepted: !why };
    if (why){ toast(why); return; }                                     /* nothing is put in the box and nothing is sent */
    if (inp){ inp.value = (inp.value ? inp.value + ' ' : '') + h.final; inp.focus(); inp.dispatchEvent(new Event('input', { bubbles: true })); }
    toast('اتسمعت — راجعها واضغط إرسال');
  }

  /* ---------- the panel, per person ---------- */
  let vpPoll = 0;
  function panel(){
    const p = curPerson(), box = $('#cv-voice');
    try { if (SS && SS.getVoices) SS.getVoices(); } catch(e){}   /* ask again: a voice installed since last time must show up */ if (!p){ toast('مفيش حد تتكلم معاه هنا'); return; }
    const set = settings(p), av = arVoices(), cur = pickVoice(p);
    let h = '<div class="vp-h"><b>صوت ' + E(p.name) + '</b><button class="vp-x" data-vp="close" aria-label="close">&#10005;</button></div>';
    if (!SS || !av.all.length){
      h += '<p class="vp-bad">' + E(noArabic()) + '</p>';
    } else {
      h += '<label class="vp-row"><span>اقرا ردوده بصوت عالي</span><input type="checkbox" data-vp="read"' + (set.read ? ' checked' : '') + '></label>';
      h += '<label class="vp-lab">الصوت</label><select data-vp="voice">' + av.all.map(v => '<option value="' + E(v.name) + '"' + (cur && v.name === cur.name ? ' selected' : '') + '>' + E(v.name) + ' · ' + E(v.lang) + '</option>').join('') + '</select>';
      if (!av.eg.length) h += '<p class="vp-note">مفيش صوت مصري على الجهاز ده، فده أقرب صوت عربي متاح.</p>';
      h += '<label class="vp-lab">السرعة <i id="vp-rv">' + set.rate.toFixed(2) + '</i></label><input type="range" min="0.6" max="1.4" step="0.05" value="' + set.rate + '" data-vp="rate">';
      h += '<label class="vp-lab">النبرة <i id="vp-pv">' + set.pitch.toFixed(2) + '</i></label><input type="range" min="0.6" max="1.6" step="0.05" value="' + set.pitch + '" data-vp="pitch">';
      h += '<button class="vp-test" data-vp="test">جرّب الصوت</button>';
    }
    h += '<p class="vp-foot">لو نزّلت صوت عربي دلوقتي، البانل بيدوّر عليه لوحده كل شوية. لو لسه مش ظاهر بعد التنزيل، اقفل التطبيق وافتحه تاني. والتعرف على الكلام على الآيفون ممكن يفوّت جملة، وجودة الصوت من التليفون نفسه مش من التطبيق.</p>';
    box.innerHTML = h; box.className = 'open';
    /* he may go and install a voice and come back: keep asking the engine, and say when it turns up */
    clearInterval(vpPoll);
    let seen = av.all.length;
    vpPoll = setInterval(() => {
      if (!$('#cv-voice').classList.contains('open')){ clearInterval(vpPoll); return; }
      const n = arVoices().all.length;
      if (n !== seen){ seen = n; panel(); if (n) toast('لقيت صوت عربي على الجهاز — جاهز'); }
    }, 2500);
  }
  function onPanel(e){
    const el = e.target.closest('[data-vp]'); if (!el) return;
    const p = curPerson(); if (!p) return; const a = el.getAttribute('data-vp');
    if (a === 'close'){ $('#cv-voice').className = ''; clearInterval(vpPoll); return; }
    if (a === 'test'){ speak(p, 'أهلاً يا محمد، أنا ' + p.name + '. ده صوتي.'); return; }
    if (e.type === 'change' && a === 'read'){ store(p, { read: el.checked }); if (el.checked) speak(p, 'تمام، هقرا ردودي بصوت عالي.'); return; }
    if (e.type === 'change' && a === 'voice'){ store(p, { voice: el.value }); return; }
    if ((e.type === 'input' || e.type === 'change') && (a === 'rate' || a === 'pitch')){
      $('#vp-' + (a === 'rate' ? 'rv' : 'pv')).textContent = Number(el.value).toFixed(2);
      if (e.type === 'change'){ const o = {}; o[a] = Number(el.value); store(p, o); }
    }
  }
  window.__voice = function(){ const p = curPerson(); return { person: p && p.id, set: p ? settings(p) : null, ar: arVoices().all.map(v => v.name + '|' + v.lang), canRecognize: !!SR, last: window.__voiceLast || null, heard: window.__voiceHeard || null }; };
  window.__voiceFor = function(id){ const p = P(id); return p ? { v: (pickVoice(p) || {}).name || null, set: settings(p) } : null; };

  function init(){
    const mic = $('#cv-dictate'); if (!mic) return;
    if (!SR){ mic.classList.add('off'); mic.title = 'التعرف على الكلام مش متاح في المتصفح ده'; mic.addEventListener('click', () => toast('التعرف على الكلام مش متاح في المتصفح ده')); }
    else {
      mic.addEventListener('pointerdown', micDown);
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => mic.addEventListener(ev, micUp));
      mic.addEventListener('contextmenu', e => e.preventDefault());
    }
    $('#cv-voicebtn').addEventListener('click', panel);
    const box = $('#cv-voice'); ['click', 'input', 'change'].forEach(ev => box.addEventListener(ev, onPanel));
    if (SS && SS.addEventListener) SS.addEventListener('voiceschanged', () => { if ($('#cv-voice').className === 'open') panel(); });
  }
  init();
})();

/* ---------- notifications ---------- */
/* ===== notifications: in-app banner and tone, bell and unread list, phone push status ===== */
(function(){
  'use strict';
  const KEY = 'mj_notifs', MUTE = 'mj_notif_mute';
  /* push sending is OFF until the server half exists. These two stay empty until then, and the screen says so. */
  /* No key is carried in the app any more. The sender generates its own pair and publishes the public half in
     push_public_key, which an authenticated user can read, so nobody handles a secret and a rotation needs no
     release. Until that row exists the app simply does not subscribe, and it tries again on the next load. */
  let PUSH_PUBLIC_KEY = '';
  /* THE KEY A SUBSCRIPTION WAS MADE WITH IS NOT READABLE FROM THE SUBSCRIPTION ITSELF. options.
     applicationServerKey is not dependable across Chrome versions, so the key that created this browser's
     subscription is remembered here, in this browser, and a change in the key we read from the server is what
     triggers a fresh subscribe. A subscription bound to an older key is accepted by FCM and cannot be decrypted
     by the phone, which is a silent failure: the push service says 201 and nothing ever appears. */
  const KEYMARK = 'mj_push_key';
  let PUSH_KEY_STATE = 'unknown';   /* unknown | ok | missing | error */
  async function loadPublicKey(){
    if (PUSH_PUBLIC_KEY) return PUSH_PUBLIC_KEY;
    try {
      /* select * rather than naming a column: the column name is the server's to choose, and a wrong name
         would look exactly like "no key published yet", which is the failure that hides itself. */
      const q = await SB.from('push_public_key').select('*').limit(1);
      if (q && q.error){ PUSH_KEY_STATE = 'missing:' + (q.error.message || ''); return ''; }
      const row = (q && q.data && q.data[0]) || null;
      if (!row){ PUSH_KEY_STATE = 'empty'; return ''; }
      const k = row.public_key || row.key || row.value || row.vapid_public_key || row.publicKey || '';
      const clean = String(k).replace(/\s+/g, '').trim();
      if (clean && /^[A-Za-z0-9_\-]{80,120}$/.test(clean)){ PUSH_PUBLIC_KEY = clean; PUSH_KEY_STATE = 'ok'; return PUSH_PUBLIC_KEY; }
      PUSH_KEY_STATE = 'badkey:' + (clean ? clean.length + ' chars' : 'empty value');
      return '';
    } catch(e){ PUSH_KEY_STATE = 'error:' + ((e && e.message) || ''); return ''; }
  }
  const PUSH_WRITE = true;
  let list = [];
  try { list = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch(e){ list = []; }
  let swReg = null, ctx = null, bannerT = 0;
  const E = s => esc(s);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 60))); } catch(e){} };
  const unread = () => list.filter(n => !n.read).length;
  const muted = () => { try { return localStorage.getItem(MUTE) === '1'; } catch(e){ return false; } };
  const KIND = { finished: { icon: '✔', tag: 'خلّص' }, delivery: { icon: '▣', tag: 'تسليم' },
                 alert: { icon: '⚠', tag: 'تنبيه' }, message: { icon: '💬', tag: 'رسالة' } };

  /* ---------- tones: one pattern per kind, nudged in pitch per employee so two people do not ring alike ---------- */
  function unlock(){
    try {
      if (!ctx){ const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); }
      if (ctx.state === 'suspended') ctx.resume();
    } catch(e){}
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { passive: true }));
  function semis(id){ let h = 0; const s = String(id || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0x7fffffff; return [0, 2, 4, 5, 7, 9][h % 6]; }
  const PATTERN = {
    finished: [[659.25, 0, 0.16], [880, 0.15, 0.16], [1108.7, 0.30, 0.34]],      /* rising: something got done */
    delivery: [[784, 0, 0.20], [587.33, 0.22, 0.20], [784, 0.44, 0.34]]          /* a two-note doorbell: something arrived */
  };
  function tone(kind, personId, force){
    window.__ntSoundLog = window.__ntSoundLog || [];
    window.__ntSoundLog.push({ kind: kind, who: personId || '', ctx: ctx ? ctx.state : 'none', at: Date.now() });
    if (muted() && !force) return false;
    unlock(); if (!ctx || ctx.state !== 'running') return false;       /* the phone has not allowed sound yet: say so, do not pretend */
    const k = Math.pow(2, semis(personId) / 12), t0 = ctx.currentTime + 0.02;
    (PATTERN[kind] || PATTERN.finished).forEach(n => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = n[0] * k;
      g.gain.setValueAtTime(0.0001, t0 + n[1]); g.gain.exponentialRampToValueAtTime(0.28, t0 + n[1] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
      o.connect(g); g.connect(ctx.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + 0.05);
    });
    try { if (navigator.vibrate) navigator.vibrate(kind === 'finished' ? [90, 50, 90] : [160]); } catch(e){}
    return true;
  }

  /* ---------- the list ---------- */
  function add(kind, personId, title, sub, ref, refKind){
    const n = { id: 'n-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ts: Date.now(), kind: kind, who: personId || '', title: title, sub: sub || '', ref: ref || '', refKind: refKind || (kind === 'alert' ? 'alert' : (kind === 'delivery' ? 'delivery' : 'task')), read: false };
    list.unshift(n); list = list.slice(0, 60); save(); badge();
    const played = tone(kind, personId);
    banner(n, played);
    /* the app is alive but hidden (an Android tab in the background): a real phone notification through the service worker */
    try {
      if (document.hidden && swReg && window.Notification && Notification.permission === 'granted')
        swReg.showNotification(n.title, { body: n.sub, tag: n.id, lang: 'ar', dir: 'rtl', icon: 'icon192.png', data: { url: './', ref: n.ref, refKind: n.refKind } });
    } catch(e){}
    if ($('#notifs').classList.contains('open')) renderList();
    return n;
  }
  function badge(){
    const n = unread(), b = $('#bell-n'); if (!b) return;
    b.textContent = n > 99 ? '99+' : String(n); b.style.display = n ? 'grid' : 'none';
    try { if (navigator.setAppBadge){ n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } } catch(e){}
  }
  function banner(n, played){
    const el = $('#nt-banner'); if (!el) return;
    el.innerHTML = '<div class="nt-ic ' + n.kind + '">' + (KIND[n.kind] || KIND.finished).icon + '</div><div class="nt-tx"><b>' + E(n.title) + '</b><span>' + E(n.sub) + '</span></div>' +
      (played ? '' : '<i class="nt-mute">بدون صوت</i>');
    el.className = 'show'; el.setAttribute('data-id', n.id);
    clearTimeout(bannerT); bannerT = setTimeout(() => { el.className = ''; }, 6000);
  }
  const whenLabel = ts => { try { return new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ts)); } catch(e){ return ''; } };

  /* ---------- the phone-push status: what is on, what is off, and why ---------- */
  /* ---------- the phone subscription ----------
     Without a row in push_subscriptions nothing can reach the phone while the app is closed, which is exactly
     what his phone was showing him. This runs on load, and again after sign-in, and re-subscribes whenever the
     endpoint is missing or has changed: no enable button to forget. */
  function urlB64ToUint8Array(base64){
    const pad = '='.repeat((4 - base64.length % 4) % 4);
    const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  window.__pushState = 'off';
  window.__pushError = '';
  async function ensurePush(){
    let step = 'start';
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)){ window.__pushState = 'unsupported'; return 'unsupported'; }
      if (!/^https?:$/.test(location.protocol)){ window.__pushState = 'nohttps'; return 'nohttps'; }
      step = 'public key';
      const key = await loadPublicKey();
      if (!key){ window.__pushState = 'nokey-yet'; window.__pushError = PUSH_KEY_STATE; return 'nokey-yet'; }
      if (!('Notification' in window)){ window.__pushState = 'unsupported'; return 'unsupported'; }
      if (Notification.permission === 'default'){
        try { await Notification.requestPermission(); } catch(e){}
      }
      if (Notification.permission !== 'granted'){ window.__pushState = 'perm-' + Notification.permission; return window.__pushState; }
      step = 'service worker';
      const reg = await ensureSW();
      if (!reg){ window.__pushState = 'nosw'; return 'nosw'; }
      /* reuse what the browser already holds before creating anything: a second subscribe for the same
         registration is what produced two rows in the first place */
      let sub = null;
      try { sub = await reg.pushManager.getSubscription(); } catch(e){}
      if (sub && !sub.endpoint) sub = null;
      if (!sub){
        step = 'subscribe';
        /* the key must reach subscribe as bytes, not as the base64url string. Bytes first, and the underlying
           buffer as the second attempt, because a browser that wants a BufferSource rejects a typed array. */
        const bytes = urlB64ToUint8Array(key);
        try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }); }
        catch(e1){
          try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes.buffer }); }
          catch(e2){
            window.__pushState = 'subfail';
            window.__pushError = 'subscribe: ' + ((e1 && e1.name) || '') + ' ' + ((e1 && e1.message) || '') +
              ' | buffer: ' + ((e2 && e2.name) || '') + ' ' + ((e2 && e2.message) || '') + ' | keylen=' + key.length;
            return window.__pushState;
          }
        }
      }
      /* THE KEY MISMATCH WINDOW. A device that subscribed under an older key cannot be reached by a sender
         signing with the new one, and because its endpoint does not change it would never re-subscribe on its
         own. So the key the browser reports is compared with the key just read, and a mismatch re-subscribes. */
      let keyChanged = true;
      try { keyChanged = localStorage.getItem(KEYMARK) !== key; } catch(e){ keyChanged = true; }
      let mismatch = false;
      try {
        const cur = sub && sub.options && sub.options.applicationServerKey;
        if (cur){
          const a = new Uint8Array(cur), b = urlB64ToUint8Array(key);
          if (a.length !== b.length) mismatch = true;
          else for (let i = 0; i < a.length; i++){ if (a[i] !== b[i]){ mismatch = true; break; } }
        }
      } catch(e){}
      if (sub && (keyChanged || mismatch)){
        try { await sub.unsubscribe(); } catch(e){}
        try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(key) }); }
        catch(e){ window.__pushState = 'resubfail:' + ((e && e.name) || ''); return window.__pushState; }
      }
      const j = sub && sub.toJSON ? sub.toJSON() : {};
      const keys = j.keys || {};
      step = 'session';
      const uid = await myUid();
      if (!uid){ window.__pushState = 'nouid'; window.__pushError = 'مفيش جلسة مسجّلة وقت التسجيل'; return 'nouid'; }
      const row = { user_id: uid, endpoint: sub.endpoint, p256dh: keys.p256dh || '', auth: keys.auth || '', platform: 'web' };
      let rows = [];
      try { const q = await SB.from('push_subscriptions').select('id,endpoint').eq('user_id', uid); rows = (q && q.data) || []; } catch(e){}
      const same = rows.find(r => r.endpoint === sub.endpoint);
      if (!same){
        /* ONE ROW PER ENDPOINT, AND NOTHING ELSE TOUCHED. An upsert on endpoint makes a repeat write the same
           row instead of a second one; where the table has no unique constraint on endpoint the upsert is
           rejected, and the select-then-insert below is the fallback. No row is ever deleted here. */
        let up = null;
        try { up = await SB.from('push_subscriptions').upsert(Object.assign({}, row, { vapid_key: key }), { onConflict: 'endpoint' }); } catch(e){ up = { error: e }; }
        if (up && up.error && /column|schema|PGRST204/i.test(String(up.error.message || up.error.code || ''))){
          try { up = await SB.from('push_subscriptions').upsert(row, { onConflict: 'endpoint' }); } catch(e){ up = { error: e }; }
        }
        if (up && up.error){
          let ins = await SB.from('push_subscriptions').insert(row);
          if (ins && ins.error){ window.__pushState = 'db'; window.__pushError = 'insert: ' + (ins.error.message || ins.error.code || ''); return window.__pushState; }
        }
      } else if (mismatch){
        try { await SB.from('push_subscriptions').update({ p256dh: row.p256dh, auth: row.auth }).eq('id', same.id); } catch(e){}
      }
      window.__pushState = 'ok';
      window.__pushSubscribed = true;      /* only a completed subscribe-and-write may claim this */
      try { localStorage.setItem(KEYMARK, key); } catch(e){}   /* remembered only after the row is written */
      try { if ($('#notifs').classList.contains('open')) renderList(); } catch(e){}
      return 'ok';
    } catch(e){ window.__pushState = 'err'; window.__pushError = step + ': ' + ((e && e.name) || '') + ' ' + ((e && e.message) || ''); return window.__pushState; }
  }
  /* ONE SUBSCRIBE AT A TIME. The init path, the sign-in path and the auth-state event can all fire inside the
     same few milliseconds, and two concurrent runs each found no subscription and each made one: that is the
     pair of rows four milliseconds apart, one page, one device. */
  let pushRun = null;
  function ensurePushOnce(){
    if (pushRun) return pushRun;
    pushRun = Promise.resolve().then(ensurePush).catch(function(){ return window.__pushState; })
      .then(function(v){ pushRun = null; return v; });
    return pushRun;
  }
  window.__ensurePush = ensurePushOnce;
  try {
    if (SB && SB.auth && SB.auth.onAuthStateChange){
      SB.auth.onAuthStateChange(function(evt, sess){
        if (sess && (evt === 'SIGNED_IN' || evt === 'TOKEN_REFRESHED' || evt === 'INITIAL_SESSION')){
          if (window.__pushState !== 'ok') ensurePushOnce();
        }
      });
    }
  } catch(e){}
  /* Chrome wants a gesture before it will show the permission prompt, so a default state is retried once on
     the first tap. Nothing is asked twice and a denial is never overridden. */
  document.addEventListener('pointerdown', function once(){
    document.removeEventListener('pointerdown', once);
    if (window.Notification && Notification.permission === 'default') ensurePushOnce();
  }, { passive: true });

  function pushState(){
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
    if (!/^https?:$/.test(location.protocol)) return { k: 'nohttps', msg: 'التنبيهات محتاجة رابط https — مش شغالة وانت فاتح الملف من الجهاز.', btn: '' };
    if (ios && !standalone) return { k: 'ios-install', msg: 'على الآيفون لازم تضيف التطبيق على الشاشة الرئيسية الأول: زرار المشاركة ← «إضافة إلى الشاشة الرئيسية»، وتفتحه من الأيقونة. بعدها ارجع هنا.', btn: '' };
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return { k: 'unsupported', msg: 'المتصفح ده مش بيدعم تنبيهات التليفون.', btn: '' };
    if (Notification.permission === 'denied' && !window.__askedPerm)
      return { k: 'denied', msg: 'المتصفح رافض الإشعارات من غير ما نسأل: ده بيحصل في متصفح آلي أو لو الجهاز قافل التنبيهات للتطبيق كله. على الموبايل افتح إعدادات الجهاز ← التطبيق ← الإشعارات.', btn: 'جرّب تاني', retry: true };
    if (Notification.permission === 'denied') return { k: 'denied', msg: 'التنبيهات متمنوعة للتطبيق. افتح إعدادات الجهاز ← الإشعارات ← مجال أجنسي وسمح بيها.', btn: '' };
    if (Notification.permission === 'default') return { k: 'ask', msg: 'ضغطة واحدة وإجابة على سؤال الجهاز.', btn: 'فعّل التنبيهات' };
    if (window.__pushState === 'nokey-yet')
      return { k: 'granted-off', msg: 'الجهاز مسموح له. مفتاح الإرسال لسه مش منشور على السيرفر، فالتسجيل هيبدأ لوحده أول ما ينشر.', btn: 'جرّب تاني', retry: true };
    if (window.__pushState && window.__pushState.indexOf('ok') !== 0 && window.__pushState !== 'off')
      return { k: 'granted-off', msg: 'الجهاز مسموح له، بس التسجيل عنده مشية: ' + window.__pushState, btn: 'جرّب تاني', retry: true };
    if (!PUSH_WRITE) return { k: 'granted-off', msg: 'الجهاز مسموح له. بس الإرسال وانت مقفل التطبيق لسه مقفول من ناحية السيرفر — مفيش تنبيه هيوصلك وانت خارجه لحد ما يتجهز. وانت فاتح التطبيق، التنبيه شغال.', btn: 'الإرسال مقفول' };
    if (!PUSH_PUBLIC_KEY && PUSH_KEY_STATE !== 'ok')
      return { k: 'granted-off', msg: 'الجهاز مسموح له. مفتاح الإرسال لسه مش منشور على السيرفر، والتسجيل هيبدأ لوحده أول ما ينشر.', btn: 'جرّب تاني', retry: true };
    /* «شغّال» means a subscription exists AND its row was written. A granted permission alone is not working
       push, and calling it that is how a phone that never rings still reads as fine. */
    if (!window.__pushSubscribed)
      return { k: 'granted-off', msg: 'الجهاز مسموح له، بس التسجيل في السيرفر لسه ما تمّش. اضغط جرّب تاني وشوف السبب تحت.', btn: 'جرّب تاني', retry: true };
    return { k: 'on', msg: 'شغّال.', btn: 'شغّال' };
  }
  async function ensureSW(){
    if (swReg || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return swReg;
    /* the version string is part of the URL, so a new sw.js is fetched and activated instead of a cached
       worker being run forever: a stale worker with no push listener is invisible from the page */
    const SW_V = 'v5-20261215-1912';
    try { swReg = await navigator.serviceWorker.register('sw.js?v=' + SW_V); } catch(e){
      try { swReg = await navigator.serviceWorker.register('sw.js'); } catch(e2){ swReg = null; }
    }
    try { if (swReg && swReg.update) swReg.update(); } catch(e){}
    return swReg;
  }
  async function enable(){
    const st = pushState(); if (st.k !== 'ask') return;
    let perm = 'default';
    window.__askedPerm = true;                       /* from here on a denial is his answer, not a browser's default */
    try { perm = await Notification.requestPermission(); } catch(e){}
    if (perm === 'granted') await ensureSW();
    renderList();
    toast(perm === 'granted' ? 'الجهاز اتسمح له' : 'التنبيهات ماتفعّلتش');
  }

  /* «جرّب الإشعار»: the honest version of a test. It makes sure the phone is subscribed, then asks the server
     half to send a real push if that sender exists; if it does not exist yet it says so instead of showing a
     local banner and calling that proof. */
  let PUSH_ASK = false;
  async function testPush(){
    toast('بجرّب الجهاز…');
    const st = await ensurePushOnce();
    /* This proves the PHONE and nothing else: permission, the service worker, the sound and the banner on his
       device. There is no server sender in the project yet (every /functions/v1/ path returns 404), so nothing
       here is allowed to claim that a push would arrive with the app closed. */
    if (st !== 'ok' && st !== 'perm-granted'){ toast('الجهاز مش مسمح بالإشعارات: ' + st); renderList(); return st; }
    try {
      const reg = swReg || await ensureSW();
      if (reg && window.Notification && Notification.permission === 'granted'){
        await reg.showNotification('مجال أجنسي', {
          body: 'تجربة من التطبيق — لو شفتها قول آه.',
          tag: 'mj-test', lang: 'ar', dir: 'rtl', icon: 'icon192.png', vibrate: [120, 60, 120]
        });
        /* showNotification resolving means the notification was CREATED, not that the phone displayed it.
           So the app asks him instead of telling him: nothing in this flow claims success until he says he
           saw it. */
        PUSH_ASK = true; window.__pushAsk = true;
        renderList();
        return 'asked';
      }
      toast('مش قادر أعرض إشعار على الجهاز: ' + st);
    } catch(e){ toast('مش قادر أعرض إشعار: ' + ((e && e.message) || '')); }
    renderList();
    return 'device-fail';
  }
  window.__ntTestPush = testPush;

  function renderList(){
    const st = pushState();
    let localOk = ''; try { localOk = localStorage.getItem('mj-local-ok') || ''; } catch(e){}
    let h = '<div class="nt-push ' + st.k + '"><p>' + E(st.msg) + '</p>' +
      (localOk === '0' ? '<p class="nt-why">الجهاز نفسه مبيظهرش الإشعارات: الإعدادات على الأندرويد هي المشكلة، مش السيرفر.</p>' : '') +
      (localOk === '1' ? '<p class="nt-why">الجهاز بيعرض الإشعارات (اتأكدت إنت).</p>' : '') +
      (window.__pushState && window.__pushState !== 'ok' && window.__pushError ? '<p class="nt-why">' + E(window.__pushState + ' · ' + window.__pushError) + '</p>' : '') +
      (st.btn ? '<button class="nt-btn' + (st.k === 'ask' || st.retry ? '' : ' off') + '" data-ntact="' +
        (st.k === 'ask' ? 'enable' : (st.retry ? 'retrypush' : 'enable')) + '"' +
        (st.k === 'ask' || st.retry ? '' : ' disabled') + '>' + E(st.btn) + '</button>' : '') + '</div>';
    if (PUSH_ASK){
      h += '<div class="nt-ask"><p>بعتّ إشعار للتليفون دلوقتي — شوفته؟</p>' +
        '<div><button class="nt-chip" data-ntact="pushyes">آه شوفته</button>' +
        '<button class="nt-chip" data-ntact="pushno">لأ مفيش حاجة</button></div></div>';
    }
    h += '<div class="nt-tools"><button class="nt-chip" data-ntact="trypush">جرّب الإشعار</button><button class="nt-chip" data-ntact="try" data-k="finished">جرّب صوت «خلّص»</button><button class="nt-chip" data-ntact="try" data-k="delivery">جرّب صوت «تسليم»</button>' +
         '<button class="nt-chip' + (muted() ? ' on' : '') + '" data-ntact="mute">' + (muted() ? 'الصوت مقفول' : 'الصوت شغّال') + '</button>' +
         '<button class="nt-chip" data-ntact="readall">علّم الكل مقروء</button></div>';
    h += list.length ? list.map(n => '<div class="nt-row' + (n.read ? '' : ' unread') + '" data-ntid="' + E(n.id) + '"><div class="nt-ic ' + n.kind + '">' + (KIND[n.kind] || KIND.finished).icon + '</div>' +
      '<div class="nt-tx"><b>' + E(n.title) + '</b><span>' + E(n.sub) + '</span><small>' + E(whenLabel(n.ts)) + '</small></div></div>').join('')
      : '<div class="nt-empty">مفيش تنبيهات لسه. هيظهر هنا لما موظف يخلّص شغل أو يوصل تسليم جديد وانت فاتح التطبيق. التنبيهات اللي فاتت وانت مقفل التطبيق مش بتظهر هنا لسه.</div>';
    $('#nt-body').innerHTML = h;
  }
  /* one door for every tap: the banner, a row in the list, and a notification tapped while the app was closed.
     It goes to the thing the notification is about; if that thing is not there, it says so with the list behind it. */
  async function goTo(n){
    if (!n) return;
    n.read = true; save(); badge();
    if (n.refKind === 'person' && n.ref){
      try { if (typeof openConvo === 'function'){ if ($('#notifs').classList.contains('open')) closeNotifs(); openConvo(n.ref); return; } } catch(e){}
    }
    $('#nt-banner').className = '';
    if (n.refKind === 'alert'){
      let cnt = 0; try { cnt = await window.__pcShowOnly(n.ref); } catch(e){}
      window.__ntGoto = { ref: n.ref, ok: !!cnt, count: cnt || 0 };
      if (cnt){ if ($('#notifs').classList.contains('open')) closeNotifs(); return; }
      if (!$('#notifs').classList.contains('open')) openList(); else renderList();
      toast('ده اتحل — مفيش حاجة تتعمل فيه دلوقتي'); return;
    }
    let ok = false;
    try { ok = !!(window.__pcGoto && await window.__pcGoto(n.ref, n.refKind || (n.kind === 'delivery' ? 'delivery' : 'task'))); } catch(e){ ok = false; }
    window.__ntGoto = { ref: n.ref, ok: ok };
    if (ok){ if ($('#notifs').classList.contains('open')) closeNotifs(); return; }
    if (!$('#notifs').classList.contains('open')) openList(); else renderList();
    toast('مش لاقي البند ده');
  }
  window.__ntOpenRef = function(ref, refKind){
    const n = list.find(x => x.ref === ref) || { id: '', ref: ref, refKind: refKind, kind: refKind === 'delivery' ? 'delivery' : 'finished' };
    return goTo(n);
  };
  function openList(){ layerOpen($('#notifs'), 'notifs'); renderList(); }
  window.closeNotifs = function(){ layerClose($('#notifs'), 'notifs'); };

  /* ---------- the triggers: real changes only, nothing generic ---------- */
  /* A MESSAGE FROM AN EMPLOYEE IS A NOTIFICATION. Until now only a finished task or a new delivery reached
     add(), so a reply in a thread made no sound and no badge — which is what he was hearing, or not hearing.
     Old rows are ignored: only messages that arrive after the app started can ring. */
  const SEEN = {};
  window.__ntStart = Date.now();
  function notifyMessage(row){
    try {
      if (!row || !row.id || SEEN[row.id]) return;
      SEEN[row.id] = 1;
      if (!mjCurrent()) return;
      if (row.who === 'me') return;                                     /* never his own message */
      const me = ME();
      if (row.sender_id && me && row.sender_id === me.id) return;
      const created = Date.parse(row.created_at || row.ts || '') || 0;
      if (created && created < (window.__ntStart || 0) - 2000) return;  /* history, not news */
      const p = P(row.person_id); const who = p ? p.name : '';
      /* the workspace belongs in the title: a name alone does not tell him which of his projects is talking */
      const wsId = (row.data && row.data.workspace) || '';
      const ws = wsId ? ((DB.accounts || []).find(a => a && a.id === wsId) || {}).name || '' : '';
      const title = who ? (who + (ws ? ' · ' + ws : '  رد عليك')) : ((ws || 'موظف') + ' رد عليك');
      add('message', row.person_id, title, String(row.body || '').slice(0, 90), row.person_id, 'person');
    } catch(e){}
  }
  window.__ntMessage = notifyMessage;
  window.__ntEvent = function(t, ev, before, row){
    if (!row) return;
    const who = (P(row.person_id) || {}).name || '';
    if (t === 'tasks' && ev === 'UPDATE' && row.status === 'done' && before && before.status !== 'done'){
      add('finished', row.person_id, (who || 'موظف') + ' خلّص الشغل', row.title || '', row.id);
    } else if (t === 'messages' && row){
      notifyMessage(row);
    } else if (t === 'deliveries' && ((ev === 'INSERT') || (ev === 'UPDATE' && before && before.status !== 'ready' && row.status === 'ready')) && row.status !== 'rejected' && row.status !== 'superseded'){
      add('delivery', row.person_id, 'وصل تسليم جديد' + (who ? ' من ' + who : ''), row.title || '', row.id);
    }
  };
  /* ---------- delivery alerts: the watcher ----------
     Every ten minutes while the app is open (and right after sign-in, and when he comes back to it) it re-reads the
     post view and raises ONE notification per kind of trouble, not one per post. The same set is not raised twice;
     a late set is repeated after six hours if it is still there. */
  const AL = { late: ['فات ميعاد الاعتماد', 'بوست'], risk: ['في خطر يتأخر', 'لسه ناقص'], due: ['ميعاد الاعتماد قرب', 'مستني اعتمادك'], unsent: ['اتعتمد ولسه ماراح للعميل', ''], unseen: ['جاهز ومحدش شافه', ''] };
  let alertMem = {}; try { alertMem = JSON.parse(localStorage.getItem('mj_alert_mem') || '{}') || {}; } catch(e){ alertMem = {}; }
  async function watch(){
    try {
      if (!mjCurrent()) return;
      /* inside the posts layer the whole row is already on screen, so keep the full refresh there. Outside it,
         fetch only the six fields the rules read: the design and video fields never leave the server for this. */
      const sheet = document.getElementById('posts');
      let a;
      if (sheet && sheet.classList.contains('open')){
        if (!window.__pcRefresh || !(await window.__pcRefresh())) return;
        a = window.__pcAlerts();
      } else {
        if (!window.__pcSlimAlerts) return;
        const rows = await window.__pcSlimAlerts(); if (!rows) return;
        a = window.__pcAlerts(rows);
        try { window.__ntNavBadge && window.__ntNavBadge(Object.values(a).reduce((n, x) => n + x.length, 0)); } catch(e){}
      }
      const now = Date.now(); let n = 0;
      Object.keys(AL).forEach(k => {
        const ids = a[k]; if (!ids.length){ delete alertMem[k]; return; }
        const sig = ids.slice().sort().join(','), m = alertMem[k];
        const again = m && m.sig === sig && (k === 'late' || k === 'due') && now - m.at > 6 * 3600000;
        if (m && m.sig === sig && !again) return;
        alertMem[k] = { sig: sig, at: now };
        add('alert', '', ids.length + ' ' + (ids.length === 1 ? 'بوست' : 'بوستات') + ': ' + AL[k][0], 'اضغط تشوفهم في البوستات', k);
        n++;
      });
      try { localStorage.setItem('mj_alert_mem', JSON.stringify(alertMem)); } catch(e){}
      return n;
    } catch(e){}
  }
  window.__ntWatch = watch;
  window.__ntNavBadge = function(n){
    ['posts'].forEach(k => { const b = document.querySelector('#bottomnav [data-nav="' + k + '"]'); if (!b) return; let i = b.querySelector('.nav-n'); if (!i){ i = document.createElement('u'); i.className = 'nav-n'; b.appendChild(i); } i.textContent = n > 99 ? '99+' : String(n); i.style.display = n ? 'grid' : 'none'; });
  };
  const ntFast = /[?&]__ntfast=1/.test(location.search);
  const startW = setInterval(() => { if (mjCurrent()){ clearInterval(startW); setTimeout(watch, ntFast ? 1500 : 4000); setInterval(watch, ntFast ? 8000 : 30 * 60 * 1000); } }, 500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) watch(); });
  window.__nt = function(){ return { count: list.length, unread: unread(), muted: muted(), push: pushState().k, first: list[0] || null, sounds: window.__ntSoundLog || [] }; };

  function init(){
    const bell = $('#btn-bell'); if (bell) bell.addEventListener('click', openList);
    $('#nt-close').addEventListener('click', window.closeNotifs);
    $('#nt-banner').addEventListener('click', () => { const n = list.find(x => x.id === $('#nt-banner').getAttribute('data-id')); n ? goTo(n) : openList(); });
    $('#notifs').addEventListener('click', e => {
      const b = e.target.closest('[data-ntact]'); if (b){
        const a = b.getAttribute('data-ntact');
        if (a === 'enable') return enable();
        if (a === 'retrypush'){ toast('بجرّب التسجيل…'); return ensurePushOnce().then(st => { renderList(); toast(st === 'ok' ? 'اتسجل' : ('لسه: ' + st)); }); }
        if (a === 'trypush'){ return testPush(); }
        if (a === 'pushyes'){ PUSH_ASK = false; window.__pushAsk = false; try { localStorage.setItem('mj-local-ok', '1'); } catch(e){}
          toast('تمام، الجهاز بيعرض الإشعارات'); return renderList(); }
        if (a === 'pushno'){ PUSH_ASK = false; window.__pushAsk = false; try { localStorage.setItem('mj-local-ok', '0'); } catch(e){}
          toast('يبقى إشعارات التطبيق مقفولة من إعدادات الأندرويد'); return renderList(); }
        if (a === 'try'){ const ok = tone(b.getAttribute('data-k'), 'p-mj-cnt', true); if (!ok) toast('الجهاز لسه مسمحش بالصوت — اضغط تاني'); return; }
        if (a === 'mute'){ try { localStorage.setItem(MUTE, muted() ? '0' : '1'); } catch(e){} return renderList(); }
        if (a === 'readall'){ list.forEach(n => n.read = true); save(); badge(); return renderList(); }
      }
      const r = e.target.closest('[data-ntid]'); if (r){ const n = list.find(x => x.id === r.getAttribute('data-ntid')); if (n) goTo(n); }
    });
    badge();
    if ('Notification' in window && Notification.permission === 'granted'){ ensureSW().then(() => ensurePushOnce()); }
    /* a tap on a phone notification: the service worker sends the target to the open app, or opens the app with it in the address */
    try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.addEventListener('message', ev => { const d = ev.data || {}; if (d.type === 'mj-open') window.__ntOpenRef(d.ref, d.refKind); }); } catch(e){}
    try {
      const q = new URLSearchParams(location.search).get('open');
      if (q){ const k = q.indexOf(':'); const kind = q.slice(0, k), ref = q.slice(k + 1); history.replaceState({}, '', location.pathname);
        const wait = setInterval(() => { if (mjCurrent()){ clearInterval(wait); setTimeout(() => window.__ntOpenRef(ref, kind), 800); } }, 300); }
    } catch(e){}
  }
  init();
})();

/* ---------- post cards (v_post_cards) ---------- */
/* ===== post cards: one card per row of v_post_cards. The view is the only source: no joins here. ===== */
(function(){
  'use strict';
  const TYPE_L = { post:'بوست', story:'ستوري', reel:'ريل', report:'تقرير' };
  const DEC_L = { approved:'اتعتمد', changes:'مطلوب تعديل', rejected:'مرفوض' };
  const S = { rows: null, err: '', loading: false, type: '', state: '', confirm: '', panel: {}, busy: {}, last: {}, only: null, notes: {}, moreTypes: false };
  let seenSet = {}; try { seenSet = JSON.parse(localStorage.getItem('mj_seen_posts') || '{}') || {}; } catch(e){ seenSet = {}; }
  const root = () => document.getElementById('posts');
  const $p = sel => root().querySelector(sel);
  const nameOf = id => { try { const p = P(id); return p && p.name ? p.name : ''; } catch(e){ return ''; } };
  const E = s => esc(s);

  async function load(){
    S.loading = true; S.err = ''; render();
    try {
      const r = await SB.from('v_post_cards').select('*').order('publish_date');
      if (r.error) throw new Error(r.error.message || 'view unavailable');
      S.rows = Array.isArray(r.data) ? r.data : [];
    } catch(e){ S.err = (e && e.message) || 'مش قادر أقرا الكروت'; S.rows = null; }
    S.loading = false; render();
  }

  /* the one function that filters; the cards and every number on the screen read its output */
  function groups(){
    const all = S.rows || [];
    const byState = all.filter(r => !S.state || (S.state === 'complete' ? r.is_complete : S.state === 'late' ? isLate(r) : !r.is_complete));
    const byType = byState.filter(r => (!S.type || r.item_type === S.type) && (!S.only || S.only.indexOf(r.item_id) >= 0));
    const typeCount = {}; byState.forEach(r => { typeCount[r.item_type] = (typeCount[r.item_type] || 0) + 1; });
    const stateBase = all.filter(r => !S.type || r.item_type === S.type);
    return { all: all, shown: byType, typeCount: typeCount, typeTotal: byState.length,
             complete: stateBase.filter(r => r.is_complete).length, missing: stateBase.filter(r => !r.is_complete).length, late: stateBase.filter(isLate).length };
  }

  /* approval deadline: publish date minus 48 hours. The view carries a date and no time of day, so the
     post is taken to publish at the start of that Cairo day, which is the strict reading. No date, no deadline. */
  function cairoWallMs(){
    const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  }
  function deadlineOf(r){
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(r.publish_date || ''));
    if (!m) return null;
    const due = Date.UTC(+m[1], +m[2] - 1, +m[3], 0, 0) - 48 * 3600 * 1000;
    return { due: due, left: due - cairoWallMs() };
  }
  function spanLabel(ms){
    const h = Math.floor(Math.abs(ms) / 3600000), d = Math.floor(h / 24), hh = h % 24;
    return d ? (d + ' يوم' + (hh ? ' و ' + hh + ' ساعة' : '')) : (hh + ' ساعة');
  }
  /* the five things he named, each a plain rule on the view's own fields. A post is in at most one of late / risk / due. */
  function alertKinds(r){
    const out = [], dl = deadlineOf(r), appr = r.review_decision === 'approved';
    if (dl && !appr){
      if (dl.left <= 0) out.push('late');
      else if (!r.is_complete && dl.left <= 72 * 3600000) out.push('risk');
      else if (r.is_complete && dl.left <= 24 * 3600000) out.push('due');
    }
    const sent = r.design_status === 'sent' && r.content_status === 'sent';
    if (appr && !sent && dl && (dl.due + 48 * 3600000) - cairoWallMs() <= 72 * 3600000) out.push('unsent');
    if (r.is_complete && !seenSet[r.item_id]) out.push('unseen');
    return out;
  }
  function alerts(rows){
    const a = { late: [], risk: [], due: [], unsent: [], unseen: [] };
    (rows || S.rows || []).forEach(r => alertKinds(r).forEach(k => a[k].push(r.item_id)));
    return a;
  }
  const isLate = r => { const d = deadlineOf(r); return !!d && d.left <= 0 && r.review_decision !== 'approved'; };
  function dateLabel(d){ return d ? String(d).split('-').reverse().join('/') : ''; }
  function missingLine(r){
    const m = [];
    if (!r.current_file_name) m.push('لسه مفيش تصميم' + (r.design_status ? ' (' + r.design_status + ')' : ''));
    if (!r.caption) m.push('لسه مفيش كابشن');
    return m;
  }

  function cardHTML(r){
    const id = r.item_id, miss = missingLine(r), busy = !!S.busy[id];
    const pan = S.panel[id] || null;
    const dsgName = nameOf(r.owner_person_id), cntName = nameOf(r.copy_owner_person_id);
    let h = '<article class="pc-card' + (r.is_complete ? '' : ' pc-incomplete') + (isLate(r) ? ' pc-late' : '') + '" data-item="' + E(id) + '">';
    h += '<div class="pc-h"><b>' + E(r.title || id) + '</b></div>';
    h += '<div class="pc-meta"><span>' + E(TYPE_L[r.item_type] || r.item_type || '') + '</span>' +
         (r.size_label ? '<span>' + E(r.size_label) + '</span>' : '') +
         (r.publish_date ? '<span>' + E(dateLabel(r.publish_date)) + '</span>' : '') +
         (r.version_count ? '<span>' + E(r.version_count) + ' نسخ</span>' : '') + '</div>';
    /* the design, from the outside */
    if (r.current_file_name){
      h += '<div class="pc-img"><span class="pc-load">بيحمّل التصميم…</span>' +
           '<img data-pcimg="' + E(r.design_id) + '" alt="" style="display:none"></div>';
    } else {
      h += '<div class="pc-img empty"><span>لسه مفيش تصميم</span></div>';
    }
    /* the caption: his to edit */
    h += '<label class="pc-lab">الكابشن</label>';
    h += '<textarea class="pc-cap" rows="4" data-cap="' + E(id) + '" data-orig="' + E(r.caption || '') + '" ' +
         'placeholder="' + (r.caption ? '' : 'لسه مفيش كابشن') + '"' + (r.content_id ? '' : ' disabled') + '>' + E(r.caption || '') + '</textarea>';
    h += '<div class="pc-capbar hide" data-capbar="' + E(id) + '"><button class="pc-btn ghost" data-act="pc-capsave" data-id="' + E(id) + '"' + (busy ? ' disabled' : '') + '>احفظ كابشني</button>' +
         '<small>نسختك هي اللي بتتخزن</small></div>';
    h += '<div class="pc-tags">' + (r.emojis && r.emojis.length ? '<div class="pc-em">' + r.emojis.map(E).join(' ') + '</div>' : '') +
         (r.hashtags && r.hashtags.length ? '<div class="pc-ht">' + r.hashtags.map(E).join(' ') + '</div>' : '') + '</div>';
    if (r.burned_headline || (r.burned_checklist && r.burned_checklist.length)){
      h += '<details class="pc-burn"><summary>النص المكتوب على التصميم</summary>' +
           (r.burned_headline ? '<p><b>' + E(r.burned_headline) + '</b></p>' : '') +
           (r.burned_sub ? '<p>' + E(r.burned_sub) + '</p>' : '') +
           ((r.burned_checklist || []).length ? '<ul>' + r.burned_checklist.map(x => '<li>' + E(x) + '</li>').join('') + '</ul>' : '') + '</details>';
    }
    const dl = deadlineOf(r);
    if (dl){
      if (r.review_decision === 'approved') h += '<div class="pc-due ok">اتعتمد — ميعاد الاعتماد كان ' + E(dateLabel(new Date(dl.due).toISOString().slice(0, 10))) + '</div>';
      else if (dl.left <= 0) h += '<div class="pc-due late">فات ميعاد الاعتماد من ' + E(spanLabel(dl.left)) + ' — لازم يتعتمد قبل النشر بـ 48 ساعة (' + E(dateLabel(new Date(dl.due).toISOString().slice(0, 10))) + ')</div>';
      else h += '<div class="pc-due' + (dl.left < 24 * 3600000 ? ' soon' : '') + '">فاضل ' + E(spanLabel(dl.left)) + ' على ميعاد الاعتماد (' + E(dateLabel(new Date(dl.due).toISOString().slice(0, 10))) + ')</div>';
    }
    if (miss.length) h += '<div class="pc-miss">' + miss.map(E).join(' · ') + ' — الاعتماد مقفول لحد ما الاتنين يكتملوا</div>';
    /* the last decision, and the one before it if he changed his mind */
    const lastDec = r.review_decision;
    const lp = S.last[id];
    if (lastDec || lp){
      h += '<div class="pc-dec">' + (lastDec ? 'آخر قرار: <b>' + E(DEC_L[lastDec] || lastDec) + '</b>' : '') +
           (r.reviewed_at ? ' · ' + E(String(r.reviewed_at).slice(0, 16).replace('T', ' ')) : '') +
           (lp && lp.prev ? ' · كان: ' + E(DEC_L[lp.prev] || lp.prev) : '') + '</div>';
    }
    /* three actions, thumb sized */
    const canApprove = !!r.is_complete && !busy;
    const conf = S.confirm === id;
    h += '<div class="pc-act">' +
      '<button class="pc-btn ok' + (conf ? ' conf' : '') + '" data-act="pc-approve" data-id="' + E(id) + '"' + (canApprove ? '' : ' disabled') + '>' + (conf ? 'اضغط تاني للتأكيد' : 'اعتماد') + '</button>' +
      '<button class="pc-btn edit' + (pan && pan.mode === 'changes' ? ' on' : '') + '" data-act="pc-edit" data-id="' + E(id) + '"' + (busy ? ' disabled' : '') + '>تعديل</button>' +
      '<button class="pc-btn bad' + (pan && pan.mode === 'rejected' ? ' on' : '') + '" data-act="pc-reject" data-id="' + E(id) + '"' + (busy ? ' disabled' : '') + '>رفض</button></div>';
    h += notesHTML(id);
    if (S.notes[id] === undefined) { S.notes[id] = { state: 'loading', rows: [] }; setTimeout(() => { loadNotes(id); }, 0); }
    if (pan){
      const who = (key, label, nm, has) => '<button class="pc-chip' + (pan[key] ? ' on' : '') + '" data-act="pc-part" data-id="' + E(id) + '" data-part="' + key + '"' + (has ? '' : ' disabled') + '>' + label + (nm ? ' · ' + E(nm) : '') + '</button>';
      h += '<div class="pc-panel"><div class="pc-to">الملاحظة رايحة لـ:</div><div class="pc-chips">' +
           who('design', 'الصورة', dsgName, !!r.design_id) + who('caption', 'الكلام', cntName, !!r.content_id) + '</div>' +
           '<textarea class="pc-note" rows="3" data-note="' + E(id) + '" placeholder="' + (pan.mode === 'changes' ? 'اكتب التعديل المطلوب…' : 'السبب (اختياري)…') + '">' + E(pan.note || '') + '</textarea>' +
           refControl(id, pan) +
           '<button class="pc-btn send" data-act="pc-send" data-id="' + E(id) + '"' + (busy ? ' disabled' : '') + '>' + (pan.mode === 'changes' ? 'ابعت التعديل' : 'ابعت الرفض') + '</button></div>';
    }
    return h + '</article>';
  }

  /* ---------- the reference on an edit note ----------
     The picture travels with the note as a trailing marker line, because public.notes has no
     reference column yet. The reader strips it before display and turns it into a thumbnail.
     Marker: [[ref:office-files/<uid>/<name>]] as the last line of the note body.
     When the column lands, the paths move out of the bodies and the markers go. */
  const REF_RE = /\n?\[\[ref:(office-files\/[^\]]+)\]\]\s*$/;
  function noteRef(text){
    const m = REF_RE.exec(String(text || ''));
    if (!m) return { body: String(text || ''), path: '' };
    return { body: String(text || '').replace(REF_RE, ''), path: m[1].replace(/^office-files\//, '') };
  }
  function refMarker(path){ return path ? '\n[[ref:office-files/' + path + ']]' : ''; }
  function refControl(id, pan){
    const path = pan && pan.refPath ? pan.refPath : '';
    const busy = pan && pan.refBusy;
    let h = '<div class="pc-ref">';
    h += '<input type="file" accept="image/*" class="pc-ref-file" data-ref-file="' + E(id) + '" hidden>';
    h += '<button class="pc-btn ref' + (path ? ' on' : '') + '" data-act="pc-ref" data-id="' + E(id) + '"' + (busy ? ' disabled' : '') + '>' +
         (busy ? 'بيرفع الصورة…' : (path ? 'صورة مرجعية ✓' : '＋ صورة مرجعية')) + '</button>';
    if (path){
      const url = refThumbUrl(path);
      h += '<div class="pc-ref-thumb">' +
           (url ? '<img src="' + E(url) + '" alt="المرجع" data-act="pc-ref-open" data-path="' + E(path) + '">'
                : '<span class="pc-ref-wait">بتجهز…</span>') +
           '<button class="pc-ref-x" data-act="pc-ref-remove" data-id="' + E(id) + '" aria-label="شيل الصورة">✕</button></div>';
    } else {
      h += '<div class="pc-ref-hint">مفيش صورة مرجعية — الملاحظة هتروح بالكلام بس</div>';
    }
    return h + '</div>';
  }
  const _refUrls = {};
  function refThumbUrl(path){
    if (!path) return '';
    if (_refUrls[path]) return _refUrls[path];
    try {
      SB.storage.from('office-files').createSignedUrl(path, 3600).then(function(r){
        if (r && !r.error && r.data && r.data.signedUrl){ _refUrls[path] = r.data.signedUrl; render(); }
      }, function(){});
    } catch(e){}
    return '';
  }
  function refFull(path){
    if (!path) return;
    try {
      SB.storage.from('office-files').createSignedUrl(path, 3600).then(function(r){
        if (r && !r.error && r.data && r.data.signedUrl){ window.open(r.data.signedUrl, '_blank'); }
        else toast('مش قادر أفتح الصورة');
      }, function(){ toast('مش قادر أفتح الصورة'); });
    } catch(e){ toast('مش قادر أفتح الصورة'); }
  }

  /* ---------- the notes on a card ----------
     A note hangs off a delivery: target_id is the design delivery or the content delivery.
     The body may end with the reference marker; the reader strips it and shows the picture. */
  function noteParent(n){
    const keys = ['reply_to', 'reply_to_id', 'parent_id', 'in_reply_to', 'answers'];
    for (let i = 0; i < keys.length; i++){ const v = n[keys[i]]; if (v) return String(v); }
    return '';
  }
  function noteWho(n){
    if (n.author_name) return String(n.author_name);
    if (n.author_kind === 'user' || n.author_kind === 'client' || n.author_kind === 'owner') return 'إنت';
    if (n.author_kind) return String(n.author_kind);
    return 'مش معروف';
  }
  function noteWhen(n){
    const t = n.created_at || n.ts || n.at || '';
    if (!t) return '';
    const s = String(t), d = s.slice(0, 10).split('-'), hm = s.slice(11, 16);
    /* day first, the way he reads a date: 15/12 · 12:09 */
    if (d.length === 3 && d[0].length === 4 && hm) return d[2] + '/' + d[1] + ' · ' + hm;
    return s.slice(0, 16);
  }
  function noteIsMine(n){
    const k = String(n.author_kind || '');
    return k === 'user' || k === 'owner' || k === 'client' || n.author_name === 'إنت';
  }
  function noteHTML(n){
    const nr = noteRef(n.body || '');
    let h = '<div class="pc-note-row' + (noteIsMine(n) ? ' mine' : '') + '">' +
      '<div class="pc-note-meta">' + (noteIsMine(n) ? '<span class="pc-who-mine">إنت</span>' : '<b>' + E(noteWho(n)) + '</b>') +
      (noteWhen(n) ? ' · ' + E(noteWhen(n)) : '') + '</div>' +
      '<div class="pc-note-body">' + E(nr.body).replace(/\n/g, '<br>') + '</div>';
    if (nr.path){
      const u = refThumbUrl(nr.path);
      h += '<div class="pc-note-ref">' + (u
        ? '<img src="' + E(u) + '" alt="المرجع" data-act="pc-ref-open" data-path="' + E(nr.path) + '">'
        : '<span class="pc-ref-wait">بتجهز الصورة…</span>') + '</div>';
    }
    return h + '</div>';
  }
  function notesHTML(id){
    const st = S.notes[id];
    let h = '<div class="pc-notes"><div class="pc-notes-h">الملاحظات<span class="ln"></span></div>';
    if (!st || st.state === 'loading') return h + '<div class="pc-note-empty">بيحمّل الملاحظات…</div></div>';
    if (st.state === 'err') return h + '<div class="pc-note-empty bad">الملاحظات مش مقروءة دلوقتي — ' + E(st.msg || 'الصلاحية مش مفتوحة') + '</div></div>';
    /* an empty section on a card is worse than no section */
    if (!st.rows.length) return '';
    const byParent = {};
    st.rows.forEach(n => { const p = noteParent(n); if (p) (byParent[p] = byParent[p] || []).push(n); });
    const tops = st.rows.filter(n => !noteParent(n) || !st.rows.some(x => String(x.id) === noteParent(n)));
    h += tops.map(n => {
      const kids = byParent[String(n.id)] || [];
      return '<div class="pc-note-thread">' + noteHTML(n) +
        (kids.length ? '<div class="pc-note-kids">' + kids.map(noteHTML).join('') + '</div>' : '') + '</div>';
    }).join('');
    return h + '</div>';
  }
  async function loadNotes(id){
    const r = rowOf(id);
    if (!r || S.notes[id] && S.notes[id].state === 'ok') return;
    const ids = [r.design_id, r.content_id].filter(Boolean);
    if (!ids.length){ S.notes[id] = { state: 'ok', rows: [] }; render(); return; }
    S.notes[id] = { state: 'loading', rows: [] };
    let res = null;
    /* public.notes is readable by anyone signed in (policy USING true), so the scope has to come
       from this query: his client, and only the deliveries on this card. */
    try {
      let q = SB.from('notes').select('*').in('target_id', ids);
      if (r.client_id) q = q.eq('client_id', r.client_id);
      res = await q;
    } catch(e){ res = { error: { message: (e && e.message) || '' } }; }
    if (!res || res.error){ S.notes[id] = { state: 'err', msg: (res && res.error && res.error.message) || '' }; render(); return; }
    const rows = (res.data || []).slice().sort((a, b) => String(noteWhen(a)).localeCompare(String(noteWhen(b))));
    S.notes[id] = { state: 'ok', rows: rows };
    render();
  }

  function keepNoteText(id){
    const ta = root().querySelector('[data-note="' + id + '"]');
    const pn = S.panel[id];
    if (ta && pn) pn.note = ta.value;
  }

  function render(){
    const el = root(); if (!el) return;
    const body = $p('#pc-body'); if (!body) return;
    if (S.loading && !S.rows){ body.innerHTML = '<div class="pc-state">بيحمّل الكروت…</div>'; return; }
    if (S.err){ body.innerHTML = '<div class="pc-state bad">مش قادر أقرا الكروت — ' + E(S.err) + '<br><button class="pc-btn" data-act="pc-reload">جرّب تاني</button></div>'; $p('#pc-count').textContent = ''; return; }
    const g = groups();
    const typeChips = ['', 'post', 'story', 'reel', 'report'].map(k =>
      '<button class="pc-chip' + (S.type === k ? ' on' : '') + '" data-act="pc-type" data-v="' + k + '">' + (k ? TYPE_L[k] : 'الكل') + '<i>' + (k ? (g.typeCount[k] || 0) : g.typeTotal) + '</i></button>').join('');
    const stateChips = '<button class="pc-chip' + (S.state === 'complete' ? ' on' : '') + '" data-act="pc-state" data-v="complete">كامل<i>' + g.complete + '</i></button>' +
      '<button class="pc-chip' + (S.state === 'missing' ? ' on' : '') + '" data-act="pc-state" data-v="missing">ناقص<i>' + g.missing + '</i></button>' +
      '<button class="pc-chip late' + (S.state === 'late' ? ' on' : '') + '" data-act="pc-state" data-v="late">فات ميعاده<i>' + g.late + '</i></button>';
    $p('#pc-count').textContent = g.shown.length + ' كارت من ' + g.all.length;
    /* one filter row above the content: the states, plus the type filter on demand.
       Three stacked rows of chips pushed the first post off the screen. */
    $p('#pc-chips').innerHTML = stateChips +
      '<button class="pc-chip more' + (S.moreTypes ? ' on' : '') + '" data-act="pc-more">' +
      (S.moreTypes ? '✕ النوع' : 'النوع') + '</button>' +
      (S.moreTypes ? '<div class="pc-chips-sub">' + typeChips + '</div>' : '');
    /* guard: الكل must equal the cards drawn */
    const drawn = g.shown.length;
    document.body.setAttribute('data-pc-count-bad', (!S.type && g.typeTotal !== drawn) ? '1' : '');
    /* the strip: what needs him, by kind. Tapping one shows only those posts. */
    /* «فات ميعاده» is the state chip's number. It used to appear here a second time with a
       different number, because the strip counted a different set. One figure, one place. */
    const al = alerts(), ALB = { risk: 'في خطر تتأخر', due: 'ميعاد اعتمادها قرب', unsent: 'اتعتمدت ولسه ماراحتش للعميل', unseen: 'جاهزة ومشفتهاش' };
    const act = Object.keys(ALB).filter(k => al[k].length);
    const strip = $p('#pc-alerts');
    if (strip) strip.innerHTML = (act.length ? '<div class="pc-al-h">محتاجة منك حاجة</div>' + act.map(k => '<button class="pc-al ' + k + '" data-act="pc-only" data-kind="' + k + '">' + ALB[k] + '<i>' + al[k].length + '</i></button>').join('') : '') +
      (S.only ? '<button class="pc-al on" data-act="pc-only" data-kind="">عارض ' + S.only.length + ' بس — ارجع للكل &#10005;</button>' : '');
    try { window.__ntNavBadge && window.__ntNavBadge(act.reduce((n, k) => n + al[k].length, 0)); } catch(e){}
    const keepScroll = body.scrollTop;
    const caps = {}; body.querySelectorAll('.pc-cap').forEach(t => { caps[t.getAttribute('data-cap')] = t.value; });
    body.innerHTML = g.shown.length ? g.shown.map(cardHTML).join('') : '<div class="pc-state">مفيش كروت بالفلتر ده</div>';
    body.querySelectorAll('.pc-cap').forEach(t => { const k = t.getAttribute('data-cap'); if (caps[k] != null && caps[k] !== t.value){ t.value = caps[k]; capDirty(t); } });
    body.scrollTop = keepScroll;
    hydrate();
    /* a card counts as seen once more than half of it has been on screen for a moment */
    try {
      if (window.IntersectionObserver && root().classList.contains('open')){
        if (!render._io) render._io = new IntersectionObserver(es => es.forEach(en => { const id = en.target.getAttribute('data-item');
          if (en.isIntersecting && en.intersectionRatio >= 0.5){ en.target._t = setTimeout(() => window.__pcMarkSeen(id), 700); } else clearTimeout(en.target._t); }), { root: $p('#pc-body'), threshold: [0.5] });
        render._io.disconnect(); body.querySelectorAll('.pc-card').forEach(c => render._io.observe(c));
      }
    } catch(e){}
  }

  async function hydrate(){
    const imgs = root().querySelectorAll('img[data-pcimg]');
    for (const img of imgs){
      const did = img.getAttribute('data-pcimg');
      try {
        /* the same mechanism the deliveries screen uses: the delivery's link gives the storage path,
           and a fresh signed URL is minted from it. */
        let d = (DB.deliveries || []).find(x => x && x.id === did);
        let link = d ? d.link : '';
        let own = d && d._file ? d._file.path : '';
        if (!delivPathOf(link, own)){
          const r = await SB.from('deliveries').select('id,link,file_path').eq('id', did).maybeSingle();
          if (r && r.data){ link = r.data.link || link; own = r.data.file_path || own; }
        }
        const path = delivPathOf(link, own);
        if (!path) throw new Error('no file path');
        const url = await delivSignedUrl(path, 600);
        img.onload = function(){ img.setAttribute('data-nw', String(img.naturalWidth)); const l = img.parentNode.querySelector('.pc-load'); if (l) l.remove(); img.style.display = 'block'; };
        img.onerror = function(){ img.parentNode.innerHTML = '<span class="pc-load bad">الصورة مش بتفتح</span>'; };
        img.src = url;
      } catch(e){ const box = img.parentNode; if (box) box.innerHTML = '<span class="pc-load bad">مش قادر أعرض التصميم — ' + E((e && e.message) || '') + '</span>'; }
    }
  }

  function capDirty(t){
    const id = t.getAttribute('data-cap'), bar = root().querySelector('[data-capbar="' + id + '"]');
    if (bar) bar.classList.toggle('hide', t.value === t.getAttribute('data-orig'));
  }
  const rowOf = id => (S.rows || []).find(r => r.item_id === id);

  async function review(deliveryId, decision, note, target){
    const args = { p_delivery_id: deliveryId, p_decision: decision, p_note_target: target };
    if (note) args.p_note = note;
    /* review_delivery_v2 records WHO decided and keeps the history entry; the old function recorded the
       decision and the time only, so the archive could not answer «who approved this». v2 takes the same
       four arguments and returns the same previous-decision field, so nothing else on the card changes.
       Until the paste that creates v2 is run it does not exist, so a missing function falls back to the old
       one: a card must never become unusable in the window between this build and that paste. */
    let r = null;
    try { r = await SB.rpc('review_delivery_v2', args); } catch(e){ r = { error: e }; }
    const missing = r && r.error && /does not exist|not find|404|PGRST202|42883/i.test(String(r.error.message || r.error.code || ''));
    if (!r || r.error){
      if (!missing) throw new Error((r && r.error && r.error.message) || 'review failed');
      r = await SB.rpc('review_delivery', args);
      if (r && r.error) throw new Error(r.error.message || 'review failed');
    }
    return (r && r.data) || {};
  }
  const prevOf = r => r ? (r.previous_decision != null ? r.previous_decision : (r.prev_decision != null ? r.prev_decision : (r.previous != null ? r.previous : null))) : null;

  async function doDecision(id, decision, parts, note){
    const r = rowOf(id); if (!r || S.busy[id]) return;
    S.busy[id] = true; render();
    const done = [], failed = [];
    for (const p of parts){
      const did = p === 'design' ? r.design_id : r.content_id;
      if (!did){ failed.push(p + ': مفيش صف'); continue; }
      try {
        const res = await review(did, decision, note, p === 'design' ? 'design' : 'caption');
        done.push(p); if (!S.last[id] || S.last[id].decision !== decision || !done.length || done.length === 1) S.last[id] = { decision: decision, prev: prevOf(res) };   /* the first part's previous decision is the one worth showing */
      } catch(e){ failed.push((p === 'design' ? 'الصورة' : 'الكلام') + ': ' + ((e && e.message) || '')); }
    }
    delete S.busy[id];
    if (!failed.length){ delete S.panel[id]; S.confirm = ''; }
    toast(failed.length ? ('اتبعت جزء بس — ' + failed.join(' | ')) : (decision === 'approved' ? 'اتعتمد' : decision === 'changes' ? 'التعديل اتبعت' : 'الرفض اتسجل'));
    try { await load(); } catch(e){}
  }

  /* his caption: written to the content delivery's own copy (data.copy.caption and its flat twin), then
     read back through the view. If the read-back differs, he is told, not shown a green tick. */
  async function saveCaption(id){
    const r = rowOf(id); const t = root().querySelector('[data-cap="' + id + '"]');
    if (!r || !r.content_id || !t || S.busy[id]) return;
    const text = t.value.replace(/\r/g, '').trim();
    if (!text){ toast('الكابشن فاضي — مش هتخزنه'); return; }
    S.busy[id] = true;
    try {
      const cur = await SB.from('deliveries').select('id,data').eq('id', r.content_id).maybeSingle();
      if (cur.error) throw new Error(cur.error.message || 'read failed');
      if (!cur.data) throw new Error('الصف مش موجود');
      const data = JSON.parse(JSON.stringify(cur.data.data || {}));
      data.copy = Object.assign({}, data.copy || {}, { caption: text, caption_flat: text.replace(/\s*\n\s*/g, ' ') });
      const up = await SB.from('deliveries').update({ data: data }).eq('id', r.content_id);
      if (up.error) throw new Error(up.error.message || 'write failed');
      const back = await SB.from('v_post_cards').select('item_id,caption').eq('item_id', id).maybeSingle();
      if (back.error) throw new Error(back.error.message || 'read-back failed');
      if (!back.data || String(back.data.caption || '').trim() !== text) throw new Error('اتكتب بس الـ view لسه بيرجّع نسخة تانية');
      toast('الكابشن اتخزن');
    } catch(e){ toast('الكابشن متخزنش — ' + ((e && e.message) || '')); }
    delete S.busy[id];
    await load();
  }

  function onClick(e){
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (act === 'pc-type'){ S.type = b.getAttribute('data-v'); return render(); }
    if (act === 'pc-state'){ const v = b.getAttribute('data-v'); S.state = S.state === v ? '' : v; return render(); }
    if (act === 'pc-reload') return load();
    if (act === 'pc-only'){ const k = b.getAttribute('data-kind'); S.only = k ? alerts()[k] : null; if (k){ S.type = ''; S.state = ''; } render(); const bd = $p('#pc-body'); if (bd) bd.scrollTop = 0; return; }
    if (act === 'pc-approve'){
      const r = rowOf(id); if (!r || !r.is_complete) return;
      const t = root().querySelector('[data-cap="' + id + '"]');
      if (t && t.value !== t.getAttribute('data-orig')){ toast('الكابشن اتعدّل على الشاشة ومتخزنش — ارجع له الأول'); return; }
      if (S.confirm !== id){ S.confirm = id; render(); setTimeout(() => { if (S.confirm === id){ S.confirm = ''; render(); } }, 4000); return; }
      S.confirm = ''; return doDecision(id, 'approved', ['design', 'caption'], '');
    }
    if (act === 'pc-edit' || act === 'pc-reject'){
      const mode = act === 'pc-edit' ? 'changes' : 'rejected', r = rowOf(id); if (!r) return;
      const cur = S.panel[id];
      if (cur && cur.mode === mode){ delete S.panel[id]; return render(); }
      S.panel[id] = { mode: mode, design: !!r.design_id, caption: false, note: cur ? cur.note : '' };
      return render();
    }
    if (act === 'pc-part'){
      const p = S.panel[id]; if (!p) return;
      const k = b.getAttribute('data-part'); p[k] = !p[k];
      const t = root().querySelector('[data-note="' + id + '"]'); if (t) p.note = t.value;
      return render();
    }
    if (act === 'pc-ref'){
      const inp = root().querySelector('[data-ref-file="' + id + '"]');
      if (inp) inp.click();
      return;
    }
    if (act === 'pc-ref-remove'){
      const pn = S.panel[id];
      if (pn){ keepNoteText(id); pn.refPath = ''; render(); }
      return;
    }
    if (act === 'pc-ref-open'){ refFull(ev.target.getAttribute('data-path') || ''); return; }
    if (act === 'pc-send'){
      const p = S.panel[id]; if (!p) return;
      const t = root().querySelector('[data-note="' + id + '"]'); const note = ((t && t.value) || '').trim(); p.note = note;
      const parts = ['design', 'caption'].filter(k => p[k]);
      if (!parts.length){ toast('اختار الملاحظة رايحة للصورة ولا للكلام'); return; }
      if (p.mode === 'changes' && !note){ toast('اكتب التعديل المطلوب الأول'); return; }
      if (p.refBusy){ toast('استنى الصورة تخلص رفع'); return; }
      /* his words stay his words: the marker is one trailing line the reader strips */
      return doDecision(id, p.mode, parts, note + refMarker(p.refPath || ''));
    }
    if (act === 'pc-more'){ S.moreTypes = !S.moreTypes; render(); return; }
    if (act === 'pc-capsave') return saveCaption(id);
  }

  function open(){ layerOpen(root(), 'posts'); setNav('posts'); if (!S.rows && !S.loading) load(); else render(); }
  /* a notification names a task or a delivery; this finds the post that owns it and brings its card into view */
  async function gotoRef(ref, refKind){
    if (!ref) return false;
    if (!S.rows){ try { await load(); } catch(e){} }
    const rows = S.rows || []; let item = '';
    const byDel = rows.find(r => r.design_id === ref || r.content_id === ref);
    if (byDel) item = byDel.item_id;
    if (!item){
      let taskId = ref;
      if (refKind === 'delivery'){ const d = (DB.deliveries || []).find(x => x && x.id === ref); taskId = d ? d.taskId : ''; }
      const t = (DB.tasks || []).find(x => x && x.id === taskId);
      if (t && t.planId && rows.some(r => r.item_id === t.planId)) item = t.planId;
    }
    if (!item) return false;
    /* one card in the app: the deep link goes to the v5 card, not the retired list */
    if (window.__V5 && typeof window.__V5.go === 'function'){
      try { window.__V5.go('post:' + item); return item; } catch(e){}
    }
    S.type = ''; S.state = '';
    if (!root().classList.contains('open')) open(); else render();
    await new Promise(r => setTimeout(r, 60));
    const card = root().querySelector('.pc-card[data-item="' + item + '"]'); if (!card) return false;
    const body = $p('#pc-body'); body.scrollTop += card.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    card.classList.add('pc-flash'); setTimeout(() => card.classList.remove('pc-flash'), 2600);
    return item;
  }
  window.__pcGoto = gotoRef;
  window.openPosts = function(){
    if (window.__V5 && typeof window.__V5.go === 'function'){ window.__V5.go('report:posts'); return; }
    open();
  };
  window.closePosts = function(){ layerClose(root(), 'posts'); setNav('office'); };

  function init(){
    const el = root(); if (!el) return;
    el.addEventListener('click', onClick);
    el.addEventListener('input', e => { const t = e.target; if (t.classList && t.classList.contains('pc-cap')) capDirty(t); });
    el.addEventListener('change', async e => {
      const t = e.target;
      if (!t || !t.classList || !t.classList.contains('pc-ref-file')) return;
      const id = t.getAttribute('data-ref-file');
      const f = t.files && t.files[0];
      t.value = '';
      if (!id || !f) return;
      const pn = S.panel[id]; if (!pn) return;
      keepNoteText(id);
      if (!/^image\//i.test(f.type || '')){ toast('المرجع لازم يكون صورة'); return; }
      pn.refBusy = true; render();
      let info = null;
      try { info = await uploadChatFile(f); } catch(err){ info = null; }
      pn.refBusy = false;
      if (!info){
        /* the note must not go out quietly without the picture he chose */
        toast('الصورة مـترفعتش — النص عندك زي ما هو، جرّب تاني أو ابعت من غير صورة');
        render(); return;
      }
      pn.refPath = info.path;
      render();
    });
    document.getElementById('pc-close').addEventListener('click', window.closePosts);
    const nb = document.querySelector('#bottomnav [data-nav="posts"]');
    /* the old posts list is retired: this tab now opens the v5 deliveries screen, so there is one card in the app */
    if (nb) nb.addEventListener('click', function(ev){
      if (window.__V5 && typeof window.__V5.go === 'function'){ ev.preventDefault(); window.__V5.go('report:posts'); }
      else open();
    });
    /* test and measurement hooks: they read, they never write */
    window.__pc = function(){ const g = groups(); return { total: (S.rows || []).length, shown: g.shown.length, typeTotal: g.typeTotal, typeCount: g.typeCount,
      complete: g.complete, missing: g.missing, drawn: root().querySelectorAll('.pc-card').length, bad: document.body.getAttribute('data-pc-count-bad') || '', err: S.err }; };
    window.__pcAlerts = alerts;
    window.__pcRows = () => S.rows;
    /* the alert watcher needs only what its rules read; it must never overwrite S.rows with a partial row */
    window.__pcSlimAlerts = async function(){
      try { const r = await SB.from('v_post_cards').select('item_id,publish_date,review_decision,is_complete,design_status,content_status').order('publish_date');
        if (!r.error && Array.isArray(r.data)) return r.data; } catch(e){}
      return null;
    };
    window.__pcRefresh = async function(){ try { const r = await SB.from('v_post_cards').select('*').order('publish_date'); if (!r.error && Array.isArray(r.data)){ S.rows = r.data; if (root().classList.contains('open')) render(); else { try { window.__ntNavBadge && window.__ntNavBadge(Object.values(alerts()).reduce((n, x) => n + x.length, 0)); } catch(e){} } return true; } } catch(e){} return false; };
    window.__pcMarkSeen = function(id){ if (!seenSet[id]){ seenSet[id] = Date.now(); try { localStorage.setItem('mj_seen_posts', JSON.stringify(seenSet)); } catch(e){} } };
    window.__pcShowOnly = async function(kind){
      if (!S.rows){ await window.__pcRefresh(); }
      const ids = alerts()[kind] || []; if (!ids.length) return false;
      S.only = ids; S.type = ''; S.state = ''; if (!root().classList.contains('open')) open(); else render();
      const bd = $p('#pc-body'); if (bd) bd.scrollTop = 0; return ids.length;
    };
    window.__pcImg = function(){ return [].map.call(root().querySelectorAll('img[data-pcimg]'), i => ({ nw: i.naturalWidth, shown: i.style.display, w: Math.round(i.getBoundingClientRect().width) })); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---------- bottom nav ---------- */
$$('#bottomnav .nav').forEach(b => {
  b.addEventListener('click', () => {
    const n = b.dataset.nav;
    closeSheet(); closeDrawer();
    if (n === 'office'){ setNav('office'); PRESETS.overview(); }
    if (n === 'map'){ setNav('map'); PRESETS.map(); }
    if (n === 'library'){ setNav('library'); openLibrary('all'); }
    if (n === 'client'){ setNav(null); closeSheet(); openIntake(null); }
    if (n === 'convo'){ setNav('convo'); openConvo(); }
  });
});
($('#cv-board') || { addEventListener(){} }).addEventListener('click', e => {
  const b = e.target.closest('[data-act="leads"]');
  if (b){ openLeads(); }
});
$('#leads').addEventListener('click', e => {
  const cp = e.target.closest('[data-cp]');
  if (cp){
    const l = (leadsState.rows || []).filter(function(x){ return x && x.id === cp.dataset.cp; })[0];
    const num = String((l && l.phone) || '').trim();
    if (!num){ toast('مفيش رقم على الليد ده'); return; }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(num).then(function(){ toast('الرقم اتنسخ: ' + num); },
          function(){ toast('مش قادر أنسخ — الرقم ' + num); });
        return;
      }
    } catch(err){}
    toast('الرقم: ' + num);
    return;
  }
  const f = e.target.closest('[data-lf]');
  if (f){ leadsState[f.dataset.lf] = f.dataset.v || ''; leadsRender(); return; }
  const m = e.target.closest('[data-lm]');
  if (m){
    const id = m.dataset.id;
    if (m.dataset.lm === 'mine'){ const me = meEmployeeId(); if (!me){ toast('مش عارف حسابك'); return; } leadPatch(id, { assigned_to: me }); }
    else if (m.dataset.lm === 'called'){ leadPatch(id, { contacted_at: new Date().toISOString(), contact_outcome: 'تم الاتصال' }); }
    return;
  }
  if (e.target.id === 'ld-close') closeLeads();
});
$('#ld-q').addEventListener('input', e => {
  leadsState.q = e.target.value || '';
  leadsRender();
  const q = $('#ld-q'); if (q && document.activeElement === q) q.focus();
});
$('#cv-newmsg').addEventListener('click', () => { threadBottom($('#cv-thread')); showNewPill(false); });
$('#tr-close').addEventListener('click', () => closeTraining());
$('#cv-send').addEventListener('click', convoSend);
/* the long press lives on the thread, one set of listeners, and it never cancels the click that opens
   things: a completed hold swallows the click that follows it, and nothing else does. */
(function(){
  const th = $('#cv-thread');
  if (!th) return;
  th.addEventListener('pointerdown', msgMenuPressStart);
  th.addEventListener('pointermove', msgMenuPressMove);
  th.addEventListener('pointerup', msgMenuPressEnd);
  th.addEventListener('pointercancel', msgMenuPressEnd);
  th.addEventListener('scroll', msgMenuPressEnd, { passive: true });
  th.addEventListener('contextmenu', e => {
    const el = e.target.closest && e.target.closest('.cv-msg[data-msg]');
    if (!el) return;
    e.preventDefault();                                  /* a phone's own long-press menu would cover ours */
    const r = el.getBoundingClientRect();
    msgMenuOpen(el, el.getAttribute('data-msg'), r.left + r.width / 2, r.top);
  });
  document.addEventListener('pointerdown', e => {
    const m = $('#cv-msgmenu');
    if (m && !m.contains(e.target)) msgMenuClose();
  }, true);
})();
$('#cv-open-list').addEventListener('click', () => listOpen());
$('#cv-list-x').addEventListener('click', () => listClose());
$('#cv-list').addEventListener('click', e => {
  if (e.target.id === 'cv-list'){ listClose(); return; }
  const sh = e.target.closest('[data-set-home]');
  if (sh){ setHomeWS(sh.getAttribute('data-set-home')); listLevel = 1; listOpen(); return; }
  if (e.target.closest('[data-open-leads]')){ listClose(); openLeads(); return; }
  if (e.target.closest('[data-open-training]')){ listClose(); openTraining(); return; }
  const w = e.target.closest('[data-goto-ws]');
  if (w){
    const id = w.getAttribute('data-goto-ws') || '';
    if (!id){ listLevel = 1; listOpen(); return; }
    /* entering a workspace happens INSIDE the panel: it does not close, it shows that workspace's people and
       تاسكات, so one tap gets him from «all my projects» to «who is in this one» without a detour */
    cvWS = id; cvProj = ''; cvNewProj = false;
    listLevel = 2;
    const b2 = $('#cv-list-body'); if (b2) b2.innerHTML = listBodyHTML();
    const h2 = $('#cv-list .cv-list-h b'); if (h2) h2.textContent = wsName(cvWS);
    convoRender();
    return;
  }
  const b = e.target.closest('[data-goto-person],[data-goto-proj]');
  if (!b) return;
  listClose();
  if (b.hasAttribute('data-goto-person')){
    cvProj = ''; cvNewProj = false;
    cvPerson = b.getAttribute('data-goto-person');
    convoRender();
    return;
  }
  const who = b.getAttribute('data-goto-who');
  if (who){ cvPerson = who; }
  cvProj = b.getAttribute('data-goto-proj') || '';
  cvNewProj = false;
  convoRender();
});
$('#cv-kind').addEventListener('click', e => {
  const b = e.target.closest('[data-kind]'); if (!b) return;
  cvKind = b.getAttribute('data-kind') || '';
  convoRender();
});
$('#cv-attach').addEventListener('click', () => { const sh = $('#cv-sheet'); if (sh) sh.classList.remove('hide'); });
/* THE SHEET. Four rows, and every one of them ends in the same place: the file input, then uploadChatFile,
   then one message row with the attachment columns filled. There is no second upload path.
   - الكاميرا: capture=environment, so the phone opens the camera instead of a picker. A camera can hand back
     a photo or a video, so the accept covers both.
   - معرض الصور والفيديو: no capture, so it opens the gallery. Video comes from here or from the camera.
   - ملفات: no accept at all, so anything the phone can hand over.
   - رسالة صوتية: the page's own recorder, with the permission prompt and the recording bar he can stop. */
$('#cv-sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const k = b.getAttribute('data-pick');
  $('#cv-sheet').classList.add('hide');
  if (k === 'close') return;
  if (k === 'voice'){ if (REC) recStop(false); else recStart(); return; }
  const f = $('#cv-file'); if (!f) return;
  /* MULTIPLE IS THE POINT OF THIS BUILD, and it was missing: the input was single-select in every build,
     which is exactly what he hit. It is on the element now and set per row:
       - الكاميرا: one shot, so no multiple (a camera hands back one picture at a time)
       - معرض الصور والفيديو: multiple, up to the browser's own limit
       - ملفات: multiple, so a folder's worth of files can be picked in one go */
  if (k === 'cam'){ f.setAttribute('accept', 'image/*,video/*'); f.setAttribute('capture', 'environment'); f.removeAttribute('multiple'); }
  else if (k === 'lib'){ f.setAttribute('accept', 'image/*,video/*'); f.removeAttribute('capture'); f.setAttribute('multiple', ''); }
  else { f.removeAttribute('accept'); f.removeAttribute('capture'); f.setAttribute('multiple', ''); }
  f.value = '';
  f.click();
});
$('#cv-file').addEventListener('change', async e => {
  const fs = Array.from(e.target.files || []);
  const p = convoPeer();
  e.target.value = '';
  if (!fs.length || !p) return;
  const ft = (cvProj && cvProj !== '__general') ? cvProj : null;
  /* one file keeps the old single-attachment shape; two or more become one row with the set */
  if (fs.length === 1){
    const info = await uploadChatFile(fs[0]);
    if (info) await insertMessage(p, { file: info, text: '', taskId: ft });
    return;
  }
  await uploadBatch(fs, p, ft);
});
$('#cv-newmsg').addEventListener('click', () => { threadBottom($('#cv-thread')); showNewPill(false); });
$('#cv-thread').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.dataset.msg;
  if (b.dataset.act === 'rx'){ const r0 = b.getBoundingClientRect(); rxMenuOpen(b, id, r0.left + r0.width / 2, r0.top); return; }
  if (b.dataset.act === 'fopen') openChatFile(id, false);
  if (b.dataset.act === 'fdown') openChatFile(id, true);
  if (b.dataset.act === 'fshare') shareChatFile(id);
  if (b.dataset.act === 'dact') delivAction(id, b.dataset.do);
  if (b.dataset.act === 'drej') delivReject(id);
  if (b.dataset.act === 'dsend') delivSendClient(id);
  if (b.dataset.act === 'retry'){ retryFailed(id); return; }
  if (b.dataset.act === 'wkopen'){ WK_OPEN[id] = true; convoRender(); return; }
  if (b.dataset.act === 'wkclose'){ delete WK_OPEN[id]; convoRender(); return; }
  if (b.dataset.act === 'media'){
    const box = b.closest('.cv-media') || b;
    const im = box.querySelector('img');
    if (!im || !im.src){ toast('الصورة لسه بتفتح'); return; }
    viewerOpen(im.src);
  }
});
$('#cv-thread').addEventListener('input', e => {
  const t = e.target.closest && e.target.closest('[data-reason]');
  if (!t) return;
  const rid = t.getAttribute('data-reason');
  APPR[rid] = Object.assign({ decision: '', panel: 'reason' }, APPR[rid] || {}, { draft: t.value });
});

/* ---------- the composer: one place for typing, dictating and a voice note ---------- */
function cvSyncSend(){ const i = $('#cv-in'), b = $('#cv-send'); if (!i || !b) return; const has = !!i.value.trim(); b.classList.toggle('ready', has); i.style.height = 'auto'; i.style.height = Math.min(96, i.scrollHeight) + 'px'; }
$('#cv-in').addEventListener('input', cvSyncSend);
let REC = null, REC_CH = [], REC_T0 = 0, REC_TIMER = 0, REC_SR = null, REC_TX = '', REC_BUSY = false;
function recShow(on){ const bar = $('#cv-rec'), cp = $('#cv-composer'); if (bar) bar.classList.toggle('hide', !on); if (cp) cp.style.display = on ? 'none' : ''; }
function recTick(){ const t = Math.floor((Date.now() - REC_T0) / 1000); const el = $('#rec-t'); if (el) el.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
async function recStart(){
  if (REC_BUSY) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder){ toast('التسجيل مش متاح في المتصفح ده'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) ? 'audio/webm;codecs=opus' : '';
    REC = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    REC_CH = []; REC_TX = '';
    REC.ondataavailable = e => { if (e.data && e.data.size) REC_CH.push(e.data); };
    REC.start(); REC_T0 = Date.now(); recShow(true); recTick(); REC_TIMER = setInterval(recTick, 500);
    /* five minutes is the ceiling: past it the recorder stops itself and sends what it has */
    setTimeout(() => { if (REC && (Date.now() - REC_T0) > 300000){ toast('التسجيل وقف عند 5 دقايق'); recStop(false); } }, 301000);
    /* the transcript runs alongside the recording; if it fails the audio still goes */
    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR){ REC_SR = new SR(); REC_SR.lang = 'ar-EG'; REC_SR.interimResults = true; REC_SR.continuous = true;
        REC_SR.onresult = ev => { let t = ''; for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript + ' '; REC_TX = t.trim(); };
        REC_SR.onerror = () => {}; REC_SR.start(); }
    } catch(e){}
  } catch(e){ toast(e && e.name === 'NotAllowedError' ? 'الميكروفون ممنوع للتطبيق — اسمح بيه من إعدادات الجهاز' : 'مش قادر أفتح الميكروفون'); }
}
function recStop(cancel){
  if (!REC) return;
  clearInterval(REC_TIMER);
  const rec = REC; REC = null;
  try { rec.stop(); } catch(e){}
  try { rec.stream.getTracks().forEach(t => t.stop()); } catch(e){}
  try { if (REC_SR){ REC_SR.stop(); REC_SR = null; } } catch(e){}
  recShow(false);
  if (cancel) return;
  rec.onstop = async () => {
    const dur = Math.round((Date.now() - REC_T0) / 1000);
    if (dur < 1){ toast('التسجيل قصير أوي — جرّب تاني'); return; }
    REC_BUSY = true;
    try {
      const type = (REC_CH[0] && REC_CH[0].type) || 'audio/webm';
      const blob = new Blob(REC_CH, { type: type });
      const ext = /mp4|m4a/.test(type) ? 'm4a' : 'webm';
      const file = new File([blob], 'voice-' + Date.now() + '.' + ext, { type: type });
      const info = await uploadChatFile(file);
      if (!info){ toast('مش قادر أرفع التسجيل'); return; }
      const p = convoPeer() || opsManager();
      const ftv = (cvProj && cvProj !== '__general') ? cvProj : null;
      if (p) await insertMessage(p, { file: info, text: '', taskId: ftv, data: { dur: dur, transcript: REC_TX || '', kind: 'voice' } });
    } catch(e){ toast('التسجيل مابعتش — ' + ((e && e.message) || '')); }
    finally { REC_BUSY = false; REC_CH = []; }
  };
}
$('#cv-mic').addEventListener('click', () => { if (REC) recStop(false); else recStart(); });
$('#rec-x').addEventListener('click', () => recStop(true));
$('#rec-ok').addEventListener('click', () => recStop(false));
$('#cv-thread').addEventListener('click', e => {
  const a = e.target.closest('[data-act="cvask"]');
  if (a){ const inp = $('#cv-in'); if (inp){ inp.value = a.getAttribute('data-text') || ''; inp.focus(); cvSyncSend(); } return; }
  const pv = e.target.closest('[data-act="playv"]');
  if (pv) playVoice(pv.getAttribute('data-msg'), pv);
});
async function playVoice(id, btn){
  const hit = msgById(id); if (!hit || !hit.m.filePath) return;
  try {
    const r = await SB.storage.from(CHAT_BUCKET).createSignedUrl(hit.m.filePath, 3600);
    const url = r && r.data && r.data.signedUrl; if (!url){ toast('مش قادر أفتح التسجيل'); return; }
    const au = new Audio(url); btn.textContent = '❚❚';
    au.onended = () => { btn.textContent = '▶'; };
    au.onerror = () => { btn.textContent = '▶'; toast('التسجيل مش راضي يتشغل'); };
    au.play().catch(() => { btn.textContent = '▶'; toast('دوس تاني عشان يشغل'); });
  } catch(e){ toast('مش قادر أفتح التسجيل'); }
}
$('#cv-close').addEventListener('click', closeConvo);
/* the project rail: a chip opens a project, «＋» opens the create row, and nothing is filed silently */
(function(){
  const pr = $('#cv-proj');
  if (pr) pr.addEventListener('click', e => {
    const b = e.target.closest('[data-proj],[data-proj-add],[data-proj-create],[data-proj-cancel]');
    if (!b) return;
    if (b.hasAttribute('data-proj')){ projSwitch(b.getAttribute('data-proj')); return; }
    if (b.hasAttribute('data-proj-add')){ cvNewProj = true; convoRender(); setTimeout(() => { const i = $('#np-title'); if (i) i.focus(); }, 30); return; }
    if (b.hasAttribute('data-proj-create')){ projCreate(); return; }
    if (b.hasAttribute('data-proj-cancel')){ cvNewProj = false; convoRender(); return; }
  });
  const fl = $('#cv-fileto');
  if (fl) fl.addEventListener('click', e => {
    const b = e.target.closest('[data-proj-goto]');
    if (b) projSwitch(b.getAttribute('data-proj-goto'));
  });
})();
$('#cv-in').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); convoSend(); } });
($('#cv-board') || { addEventListener(){} }).addEventListener('click', e => {
  const b = e.target.closest('[data-act="person"]'); if (!b) return;
  closeConvo(); selectPerson(b.dataset.id, true);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape'){ closeSheet(); closeDrawer(); } });
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  fitCamera(); applyCam();
});

/* ============================================================
   INIT + LOOP
   ============================================================ */
if (DB.ui && DB.ui.logo) setLogo(DB.ui.logo);
placeAll();
refreshDeliveryRoom();
window.delivRefreshUI = () => renderDrawer();
fitCamera();
camState.radius = fitRadius(isPortrait() ? 7.0 : 8.8);
camState.target.set(0.6, 0.35, 0.6);
camState.theta = 0.40; camState.phi = 0.82;
applyCam();
/* the first-run wizard is opened from afterAuth(), once the server has answered —
   never on a timer, which used to fire before the client list arrived. */

const clock = new THREE.Clock();
const tmpV = new THREE.Vector3();
let __lastTickMs = 0;
function tick(){
  const t = clock.getElapsedTime();
  const nowMs = performance.now();
  const dt = __lastTickMs ? Math.min(50, nowMs - __lastTickMs) : 16;
  __lastTickMs = nowMs;
  stepCam(nowMs);
  applyCam();
  wallArtFade();
  /* the merged character is animated by MOTION.tick above; the old torso/head breathing
     loop belonged to the replaced buildCharacter and has no parts to drive */
  if (typeof MOTION !== 'undefined') MOTION.tick(dt, nowMs);
  /* the chip goes away only if HE zooms back out after arriving, never during the flight in */
  if (zoneChip.style.display !== 'none' && camState.radius > 13 && performance.now() - zoneShownAt > 1600) zoneChip.style.display = 'none';
  const mapMode = camState.phi < 0.42;
  /* far out, a name tag is a sticker on a table: the rooms are named and the people are not. */
  const tagMode = camState.radius <= LABEL_NEAR;
  /* No two room plates may touch. They are placed in priority order - the five departments first,
     the shared spaces after, the courtyard last - and a plate that would land on one already
     placed is dropped for that frame, so the rule holds at every zoom and from every angle. */
  const __kept = [];
  const __order = PLATES.map((pl, i) => i).sort((a, b) => (PLATES[a].userData.pri || 50) - (PLATES[b].userData.pri || 50));
  for (let oi = 0; oi < __order.length; oi++){
    const pl = PLATES[__order[oi]];
    if (tagMode){ pl.visible = false; continue; }
    const pr = pl.position.clone().project(camera);
    if (!(pr.z < 1 && pr.x > -0.86 && pr.x < 0.86 && pr.y > -0.90 && pr.y < 0.90)){ pl.visible = false; continue; }
    const A = new THREE.Vector3(pl.position.x - 1.05, pl.position.y + 0.30, pl.position.z).project(camera);
    const B = new THREE.Vector3(pl.position.x + 1.05, pl.position.y - 0.30, pl.position.z).project(camera);
    const W2 = window.innerWidth, H2 = window.innerHeight;
    const box = { x0: Math.min(A.x, B.x) * W2 / 2 + W2 / 2, x1: Math.max(A.x, B.x) * W2 / 2 + W2 / 2,
                  y0: H2 / 2 - Math.max(A.y, B.y) * H2 / 2, y1: H2 / 2 - Math.min(A.y, B.y) * H2 / 2 };
    let clash = false;
    for (let k = 0; k < __kept.length; k++){
      const q = __kept[k];
      if (box.x0 < q.x1 + 4 && box.x1 > q.x0 - 4 && box.y0 < q.y1 + 4 && box.y1 > q.y0 - 4){ clash = true; break; }
    }
    pl.visible = !clash;
    if (!clash) __kept.push(box);
  }
  const cand = [];
  /* the sheet's state is asked once a frame, not once per character: 11 querySelector calls a frame is
     pure main-thread cost on a phone for a value that cannot change inside the loop */
  const sheetOpenNow = $('#sheet').classList.contains('open');
  for (const id2 in charObjects){
    const c2 = charObjects[id2];
    const hideMe = selectedId === id2 && sheetOpenNow;
    c2.label.visible = false; c2.label2.visible = false;
    if (hideMe || !tagMode) continue;
    const lbl = mapMode ? c2.label2 : c2.label;
    const w = lbl.getWorldPosition(tmpV);
    const d2 = camera.position.distanceTo(w);
    /* a name tag is a fixed size ON THE SCREEN (26 px, 22 px close in), not a size in the world: it never grows
       with the zoom and it is never transparent. A tag that would be cut by the edge of the phone is not drawn. */
    const pxH = mapMode ? 30 : (d2 < 8 ? 22 : 26), aspect = mapMode ? 2.5 / 0.76 : 1.5 / 0.46;   /* close in a tag shrinks slightly so it fits the frame; it never grows */
    const lh = 2 * d2 * Math.tan(camera.fov * Math.PI / 360) * (pxH / window.innerHeight), lw = lh * aspect;
    /* names are never transparent: constant screen size already stops them growing, and he does not want
       to see a colleague's name half-lit. */
    try { lbl.material.transparent = true; lbl.material.opacity = 1; } catch(e){}
    { const ps = (lbl.parent && lbl.parent.scale.x) || 1; lbl.scale.set(lw / ps, lh / ps, 1); }   /* the figure is scaled; the tag is not */
    const pr = w.clone().project(camera);
    cand.push({ lbl, d: d2, z: pr.z, x: (pr.x * 0.5 + 0.5) * window.innerWidth, y: (-pr.y * 0.5 + 0.5) * window.innerHeight, w: lw, h: lh });
  }
  if (cand.length){
    const f = (window.innerHeight / 2) / Math.tan(camera.fov * Math.PI / 360);
    const kept = [];
    cand.sort((a, b) => a.d - b.d);
    cand.forEach(o => {
      if (o.z > 1) return;
      const px = f / Math.max(0.6, o.d);
      const hw = (o.w * px) / 2 + 4, hh = (o.h * px) / 2 + 3;
      /* a tag cut by the edge of the phone is not drawn at all: half a name is noise */
      if (o.x - hw < 6 || o.x + hw > window.innerWidth - 6 || o.y - hh < 6 || o.y + hh > window.innerHeight - 6) return;
      const r = [o.x - hw, o.y - hh, o.x + hw, o.y + hh];
      const clash = kept.some(k => !(r[2] < k[0] || r[0] > k[2] || r[3] < k[1] || r[1] > k[3]));
      if (!clash){ kept.push(r); o.lbl.visible = true; }
    });
  }
  if (selectedId && charObjects[selectedId]){
    const r = charObjects[selectedId].ring;
    r.scale.setScalar(1 + Math.sin(t * 4) * 0.05);
  }
  renderer.render(scene, camera);
}
/* Panels that cover the whole screen with a solid background. Only these stop the scene: anything translucent,
   or anything we are not sure about, keeps rendering, because a frozen office behind a see-through sheet
   would look broken. Add a selector here only after checking its background is opaque. */
const OPAQUE_COVERS = ['#convo.open', '#leads.open'];
function sceneHidden(){
  try {
    if (document.hidden) return true;
    for (let i = 0; i < OPAQUE_COVERS.length; i++){ if (document.querySelector(OPAQUE_COVERS[i])) return true; }
  } catch(e){}
  return false;
}
let frames = 0;
let __tickErrs = 0, __tickErrMsg = '';
function __tickGuard(e){
  /* one bad frame is a bug; an office that stops moving with no error he can read is the end of his
     evening. Count it, keep the first message, and let the next frame run. */
  __tickErrs++;
  const msg = String((e && (e.message || e)) || '');
  if (__tickErrs === 1){ __tickErrMsg = msg; try { console.error('tick failed:', msg); } catch(x){} }
  try { window.__tickErrors = { n: __tickErrs, first: __tickErrMsg }; } catch(x){}
}
function loop(){
  /* while an opaque panel is up the office is not on screen: skip the frame rather than drawing a scene
     nobody can see. The loop keeps its slot, so it resumes the moment the panel closes. */
  if (!sceneHidden()){ try { tick(); } catch(e){ __tickGuard(e); } }
  frames++;
  if (FRAMES && frames >= FRAMES) return;
  requestAnimationFrame(loop);
}
loop();
/* ---------- coming back to the app must never show a black room ----------
   Three ways the canvas goes blank, and only a pinch used to fix it: the tab is backgrounded and the
   frame loop stops, the page is restored from the back/forward cache, and the WebGL context is lost.
   All three now end in a redraw, so he never has to touch the screen to see the office again. */
function __kick(){
  try {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (typeof tick === 'function') tick();
    renderer.render(scene, camera);
  } catch (e) {}
}
document.addEventListener('visibilitychange', function(){ if (!document.hidden){ __kick(); setTimeout(__kick, 300); } });
window.addEventListener('pageshow', function(){ __kick(); setTimeout(__kick, 300); });
window.addEventListener('focus', function(){ __kick(); });
(function(){
  const cv = renderer.domElement;
  cv.addEventListener('webglcontextlost', function(e){ e.preventDefault(); }, false);
  cv.addEventListener('webglcontextrestored', function(){
    try { renderer.setSize(window.innerWidth, window.innerHeight, false); } catch (e) {}
    __kick();
  }, false);
})();
/* watchdog: if a visible page has not advanced a frame in two seconds the loop has stalled, restart it */
if (!FRAMES){
  let __f0 = -1;
  setInterval(function(){
    if (document.hidden) return;
    if (frames === __f0) __kick();
    __f0 = frames;
  }, 2000);
}
if (TEST){ const l0 = $('#loading'); if (l0) l0.classList.add('hide'); }
setTimeout(() => {
  const l = $('#loading');
  if (!l) return;
  l.style.opacity = '0';
  setTimeout(() => l.classList.add('hide'), 380);
}, 200);

/* ============================================================
   TEST HARNESS (query-param driven, used for screenshots)
   ============================================================ */
function jump(x, y, z, radius, theta, phi){
  camAnim = null;
  camState.target.set(x, y, z);
  camState.radius = radius; camState.theta = theta; camState.phi = phi;
  applyCam();
}
/* v6 harness: the sixteen real seats, so a screenshot shows the built office with its people */
if (TEST && Q.get('v6')){
  try {
    const P16 = [
      ['p-mj-mgr','أحمد فتحي','manager','m'], ['p-mj-hr','منى عبد الرحمن','hr','f'],
      ['p-mj-acc','نادر لطفي','accounting','m'], ['p-mj-dsg','مصطفى حسن','design','m'],
      ['p-mj-cnt','دينا رمضان','content','f'], ['p-mj-soc','ياسمين فؤاد','social','f'],
      ['p-mj-med','عمر شريف','media','m'], ['p-mj-vid','كريم عبد الله','video','m'],
      ['p-mj-dev','طارق عبد العزيز','manager','m'], ['p-mj-prog','محمود صابر','developer','m'],
      ['p-mj-uiux','يوسف عادل','uiux','m'], ['p-mj-qa','سلمى مراد','qa','f'],
      ['p-mj-data','هاجر إبراهيم','dataentry','f'], ['p-mj-sec','زياد منصور','security','m'],
      ['p-mj-sales','هالة سمير','saleslead','f'], ['p-mj-sls','سارة منصور','sales','f']
    ];
    DB.people = P16.map(a => ({ id:a[0], name:a[1], role:a[2], gender:a[3], phone:'', chat:[], deskId:'' }));
    /* &extra=N: a longer list, to prove the overflow seats and the two counters fill. Test only. */
    const EXTRA_N = Number(Q.get('extra') || 0);
    for (let i = 0; i < EXTRA_N; i++) DB.people.push({ id:'p-test-' + i, name:'موظف ' + (i + 1), role:['content','design','developer','qa'][i % 4], gender:(i % 2 ? 'f' : 'm'), phone:'', chat:[], deskId:'' });
    DB.tasks = DB.tasks || []; DB.deliveries = DB.deliveries || [];
    window.__v6 = 1;
    placeAll();
    lkHide();
    if (Q.get('cam')){ const c = Q.get('cam').split(',').map(Number); jump(c[0], c[1], c[2], c[3], c[4], c[5]); }
    else PRESETS.overview();
    document.body.setAttribute('data-boot', 'ok');
    /* screenshot hook: ?__t=1&v6=1&drawer=menu opens the sections list, &drawer=leads the leads page */
    if (Q.get('drawer')) setTimeout(function(){ try { openDrawer('menu'); if (Q.get('drawer') !== 'menu') menuGo(Q.get('drawer')); } catch(e){ document.title = 'DR ERR: ' + e.message; } }, 700);
  } catch(e){ document.title = 'SEED ERR: ' + e.message; }
}
function testSeed(){
  const a = newAccount('مطعم بحر', ['انستجرام', 'تيك توك'], 12000, { days: ['الأحد', 'الثلاثاء', 'الخميس'], time: '8 مساءً', note: 'تسليم الريلز يوم الأحد' });
  a.brand.colors = [{ name:'الأزرق', hex:'#0b1f3a' }, { name:'الذهبي', hex:'#e6b64c' }, { name:'الأحمر', hex:'#c0392b' }, { name:'الأبيض', hex:'#f6f8fc' }];
  a.brand.tone = 'مصري عامي، جمل قصيرة، حس فكاهي خفيف. بنكلّم الناس كأننا أصحاب.';
  a.brand.sizes = 'بوست 1080×1080 · ريلز 1080×1920 · ستوري 1080×1920';
  a.brand.platforms = 'انستجرام · تيك توك';
  a.plan = [{ k:'posts', l:'بوستات صور', t:12, d:5 }, { k:'reels', l:'ريلز', t:8, d:3 }, { k:'stories', l:'ستوريز', t:30, d:18 }, { k:'reports', l:'تقارير', t:1, d:0 }, { k:'ads', l:'ميزانية إعلانات', t:5000, d:2000 }];
  const mk = (name, role, deskId, gender) => {
    const p = { id: uid('p'), name, role, deskId, gender, phone:'', chat:[], method: defaultMethod(role) };
    DB.people.push(p); return p;
  };
  mk('أحمد فتحي', 'manager', 'd-mgr', 'm');
  mk('سارة منصور', 'hr', 'd-hr', 'f');
  mk('كريم عبد الله', 'accounting', 'd-acc', 'm');
  mk('عمر شريف', 'saleslead', 'd-4', 'm');
  mk('ياسمين فؤاد', 'design', 'd-5', 'f');
  mk('مصطفى حسن', 'video', 'd-6', 'm');
  const soc = mk('دينا رمضان', 'social', 'd-7', 'f');
  DB.tasks.push({ id:'t-demo', title:'كاروسيل عرض المنيو الجديد', brief:'5 سلايدات بألوان البراند', person:'p-x', account:a.id, type:'design', prio:1, due: isoDay(-1), status:'doing', notes:[], history:[{ts:Date.now(), status:'doing'}] });
  DB.tasks[0].person = DB.people[4].id;
  save();
  placeAll(); refreshDeliveryRoom();
  return { a, soc };
}
if (TEST){
  const s = Q.get('noseed') ? { a:null, soc:null } : testSeed();
function demoAccount(){
  const d = blankAccount();
  Object.assign(d, { name:'مطعم بحر', activity:'مطعم مأكولات بحرية', pageUrl:'https://instagram.com/bahr', phone:'01001234567', contactPhone:'01007654321', packageName:'بريميوم', amount:'12000' });
  d.social = { instagram:'@bahr', facebook:'bahr.rest', tiktok:'@bahr', linkedin:'' };
  d.platforms = ['انستجرام','فيسبوك','تيك توك'];
  d.brand.logo = 'دائرة ذهبية بحرف B على أزرق غامق';
  d.brand.colors = [{ name:'الأزرق', hex:'#0b1f3a' }, { name:'الذهبي', hex:'#e6b64c' }, { name:'الأحمر', hex:'#c0392b' }];
  d.fonts = 'Cairo للعناوين · Tajawal للنصوص';
  d.style = 'جريء · صور أكل قريبة · ألوان دافية';
  d.refs = [{ id:'r1', kind:'image', name:'menu-shot.jpg', size:240000, mime:'image/jpeg', note:'صورة المنيو الجديد', dataUrl:null },
            { id:'r2', kind:'video', name:'reel-opening.mp4', size:4102000, mime:'video/mp4', note:'الافتتاحية الأول', dataUrl:null }];
  d.instructions = { prompt:'بنكلم عيل مصري بيحب الأكل، جمل قصيرة ونكتة خفيفة', recommendations:'نصور الأكل قريب جداً، ونكتب السعر في الكابشن', forbidden:'مفيش صور ستوك، ومفيش وعد بتوصيل مجاني' };
  d.plan = [{ k:'posts', l:'بوستات صور', t:12, d:5 }, { k:'reels', l:'ريلز', t:8, d:3 }, { k:'stories', l:'ستوريز', t:30, d:18 }, { k:'reports', l:'تقارير', t:1, d:0 }, { k:'ads', l:'ميزانية إعلانات', t:5000, d:2000 }];
  d.publish = { days:['الأحد','الثلاثاء','الخميس'], time:'8 مساءً', note:'تسليم الريلز يوم الأحد' };
  d.brand.logoImg = { dataUrl: (document.querySelector('.mark img') || {}).src || null, name:'bahr-logo.png', size:184320, mime:'image/png' };
  d.baseline = { followers:'18400', posts:'312', engagement:'2.4', reach:'96000', note:'الصفحة كانت واقفة من 3 شهور ومفيش رد على الرسايل' };
  return d;
}
  if (TEST === 'seedmethod'){ const r2 = mergeDB(window.__SEED); document.body.setAttribute('data-merge', JSON.stringify(r2)); selectPerson('p-mj-mgr', false); shTab = 'method'; renderSheet(P('p-mj-mgr')); }
  if (TEST === 'seedempty' || TEST === 'seedexist' || TEST === 'seedclient' || TEST === 'seedperson'){
    if (TEST === 'seedexist'){
      DB.accounts.push({ id:'a-old', name:'عميل قديم', platforms:['فيسبوك'], status:'نشط', brand:freshBrand(), plan:freshPlan(),
        publish:{ days:[], time:'', note:'' }, team:[], baseline:{ followers:'500', posts:'', engagement:'', reach:'', note:'' } });
      DB.people.push({ id:'p-old', name:'موظف قديم', role:'content', deskId:'d-2', chat:[], method:defaultMethod('content') });
      DB.tasks.push({ id:'t-old', title:'تاسك قديم', brief:'', person:'p-old', account:'a-old', type:'other', prio:2,
        due: isoDay(3), status:'new', notes:[], history:[{ ts: Date.now(), status:'new' }] });
    }
    const res = mergeDB(window.__SEED);
    window.__mergeResult = res;
    document.body.setAttribute('data-merge', JSON.stringify(res));
    document.body.setAttribute('data-counts', JSON.stringify({ accounts: DB.accounts.length, people: DB.people.length, tasks: DB.tasks.length, agency: DB.agency }));
    if (TEST === 'seedclient'){ drTab = 'clients'; openDrawer('clients'); setTimeout(() => openIntake('a-majaal'), 40); }
    else if (TEST === 'seedperson'){ drTab = 'team'; openDrawer('team'); setTimeout(() => { closeDrawer(); selectPerson('p-mj-mgr', false); shTab = 'method'; renderSheet(P('p-mj-mgr')); }, 40); }
    else { drTab = 'clients'; openDrawer('clients'); }
  }
  if (TEST === 'drive'){
    const out = { step: 'start' };
    const q = sel => document.querySelector(sel);
    const click = el => { if (el) el.dispatchEvent(new MouseEvent('click', { bubbles:true })); };
    setTimeout(() => { try {
      out.step = 'clients';
      drTab = 'clients'; openDrawer('clients');
      const card = q('#dr-body [data-act="openacc"]');
      out.cardFound = !!card;
      click(card);
      out.intakeOpened = !!q('#in-name');
      const nm = q('#in-name'); if (nm) nm.value = 'عميل اختبار';
      click(q('#dr-body [data-act="isave"]'));
      out.saved = DB.accounts.some(a => a.name === 'عميل اختبار');
      drTab = 'clients'; openDrawer('clients');
      const card2 = q('#dr-body [data-act="openacc"]');
      click(card2);
      click(q('#dr-body [data-act="plgen"]'));
      const acc = intakeDraft || A(curAcc);
      out.planGenerated = !!(acc && acc.contentPlan && acc.contentPlan.items.length);
      out.planItems = acc && acc.contentPlan ? acc.contentPlan.items.length : 0;
      out.planRows = document.querySelectorAll('#dr-body .pl-item').length;
      const firstItem = q('#dr-body .pl-item');
      click(firstItem);
      out.itemModal = q('#planbox') && q('#planbox').classList.contains('open');
      click(q('#pb-close'));
      click(q('#dr-body [data-act="plapprove"]'));
      out.approved = !!(acc && acc.contentPlan && acc.contentPlan.approved);
      click(q('#dr-body [data-act="pldist"]'));
      out.tasksAfterDist = DB.tasks.length;
      const before = document.createElement('a').click;
      let exported = false;
      HTMLAnchorElement.prototype.click = function(){ exported = true; };
      drTab = 'more'; openDrawer('more');
      click(q('#dr-body [data-act="export"]'));
      out.exportReached = exported;
      HTMLAnchorElement.prototype.click = before;
      let imported = false;
      const fi = q('#imp-file');
      if (fi) fi.click = () => { imported = true; };
      click(q('#dr-body [data-act="import"]'));
      out.importReached = imported;
      click(q('#dr-body [data-act="adduser"]'));
      out.userForm = !!q('#uf-save') || !!document.querySelector('.modal.open');
      out.usersList = document.querySelectorAll('#dr-body [data-act="edituser"]').length;
      out.step = 'done';
    } catch(err){ out.step = 'ERR: ' + (err && err.message); }
    document.body.setAttribute('data-drive', JSON.stringify(out));
    }, 120);
  }
  if (TEST === 'camtest'){
    const cv = $('#scene');
    const pe = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId:id, clientX:x, clientY:y, bubbles:true, cancelable:true, pointerType:'touch', isPrimary: id===1 }));
    const snap = () => ({ th: +camState.theta.toFixed(4), ph: +camState.phi.toFixed(4), r: +camState.radius.toFixed(3), tx: +camState.target.x.toFixed(3), tz: +camState.target.z.toFixed(3) });
    const out = {};
    setTimeout(() => {
      out.before = snap();
      pe('pointerdown', 1, 200, 400);
      for (let i = 1; i <= 6; i++) pe('pointermove', 1, 200 + i * 12, 400 + i * 4);
      out.drag = snap();
      pe('pointerup', 1, 272, 424);
      setTimeout(() => {
        out.afterInertia = snap();
        const t0 = { x: camState.target.x, z: camState.target.z };
        pe('pointerdown', 1, 150, 400); pe('pointerdown', 2, 250, 400);
        for (let i = 1; i <= 5; i++){ pe('pointermove', 1, 150 - i * 8, 400); pe('pointermove', 2, 250 - i * 8, 400); }
        pe('pointerup', 1, 110, 400); pe('pointerup', 2, 210, 400);
        out.panMoved = +(Math.abs(camState.target.x - t0.x) + Math.abs(camState.target.z - t0.z)).toFixed(3);
        const r0 = camState.radius;
        cv.dispatchEvent(new WheelEvent('wheel', { deltaY: -300, bubbles:true, cancelable:true }));
        out.zoomTargetSet = camState.radius === r0;
        setTimeout(() => {
          out.zoomMoved = +(r0 - camState.radius).toFixed(3);
          out.pinch = null;
          document.body.setAttribute('data-cam', JSON.stringify(out));
        }, 260);
      }, 260);
    }, 120);
  }
  /* a character at floor distance, framed the same way for every before/after comparison */
  if (TEST === 'model'){
    const idx = Number(Q.get('i') || 3);
    const pp = DB.people[idx] || DB.people[0];
    const c = charObjects[pp.id];
    const rr = Number(Q.get('r') || 2.30), ph = Number(Q.get('ph') || 1.22);
    if (c) setTimeout(() => {
      c.state = 'stand'; c.path = null; c.timer = 99999; c.partner = null;
      c.group.position.set(0, 0, 0);
      c.group.rotation.y = Math.PI;
      c.heading = Math.PI;
      c.sit.visible = false; c.stand.visible = true; c.walkA.visible = false; c.walkB.visible = false;
      [c.label, c.label2].forEach(l => { if (l){ l.visible = false; l.position.set(0, -80, 0); } });
      if (c.ring) c.ring.visible = false;
      /* nothing else in the frame, so the figure is judged on its own shape and the same view is
         reproducible in any build */
      scene.children.forEach(o => { if (o !== c.group && (o.isMesh || o.isGroup)) o.visible = false; });
      jump(0, 0.86, 0, rr, 0, ph);
      document.body.setAttribute('data-model-shot', String(idx) + ':' + (pp.name || ''));
    }, 2200);
  }
  if (TEST === 'person'){
    const idx = Number(Q.get('i') || 3);
    const pp = DB.people[idx] || DB.people[0];
    const c = charObjects[pp.id];
    if (c){
      const pos = new THREE.Vector3(); c.group.getWorldPosition(pos);
      const th = Number(Q.get('th') || 0);
      const rr = Number(Q.get('r') || 2.60);
      const ph = Number(Q.get('ph') || 0.86);
      setTimeout(() => {
        jump(pos.x + Math.sin(th) * rr, 0.95, pos.z + Math.cos(th) * rr, rr, th, ph);
        document.body.setAttribute('data-person-shot', String(idx) + ':' + (pp.name || ''));
      }, 900);
    }
  }
  if (TEST === 'face' || TEST === 'face2'){
    let pp = DB.people[5];
    if (TEST === 'face2'){
      pp = DB.people[1];
      pp.gender = 'f'; pp.hairStyle = 'scarf'; pp.glasses = false;
      refreshPerson(pp);
    }
    const dd = deskOf(pp.deskId);
    const c = charObjects[pp.id];
    const pos = new THREE.Vector3(); c.group.getWorldPosition(pos);
    setTimeout(() => {
      const th = dd.rot + Math.PI + 0.12;
      jump(pos.x + Math.sin(th) * 0.78, 1.18, pos.z + Math.cos(th) * 0.78, 0.80, th, 1.46);
      c.glance = 1; c.glanceT = 9;
    }, 60);
  }
  if (TEST === 'profile'){ const pp = DB.people[5]; selectPerson(pp.id, false); shTab = 'file'; renderSheet(pp); }
  if (TEST === 'navadd'){ setTimeout(() => { const b = Array.prototype.slice.call(document.querySelectorAll('#bottomnav .nav')).find(x => x.dataset.nav === 'client'); if (b) b.click(); }, 60); }
  if (TEST === 'empty'){
    DB.people = []; DB.accounts = []; DB.tasks = []; DB.deliveries = [];
    save(); placeAll(); refreshDeliveryRoom();
    setTimeout(showOnboard, 60);
  }
  if (TEST === 'office'){ jump(0.6, 0.35, 0.6, fitRadius(isPortrait() ? 6.5 : 8.6), 0.42, 0.80); }
  if (TEST === 'wall'){ jump(0, 1.7, -6.4, 4.6, 0.02, 1.22); }
  if (TEST === 'wall2'){ jump(-6.0, 1.8, 6.4, 4.2, Math.PI, 1.22); }
  if (TEST === 'person'){ const pp = DB.people[5]; const dd = deskOf(pp.deskId); const c = charObjects[pp.id]; const pos = new THREE.Vector3(); c.group.getWorldPosition(pos); jump(pos.x, 0.62, pos.z, 2.3, dd.rot + Math.PI + 0.34, 1.02); }
  if (TEST === 'chat'){
    const p = DB.people[6];
    selectPerson(p.id, false);
    jump(1.2, 0.5, 1.6, 2.3, Math.PI + 0.4, 1.0);
    shTab = 'chat'; renderSheet(p);
    setTimeout(() => {
      const ta = $('#chat-in'); if (ta) ta.value = 'محتاج 3 ريلز عن عرض المنيو الجديد، تسليم يوم الخميس';
      const go = $('#sh-body [data-act="run"]'); if (go) go.click();
    }, 40);
  }
  if (TEST === 'method'){
    const p = DB.people[4];
    selectPerson(p.id, false);
    shTab = 'method'; renderSheet(p);
  }
  if (TEST === 'brand'){
    curAcc = s.a.id; drTab = 'account';
    openDrawer('account');
  }
  if (TEST === 'deliv'){
    const p = DB.people[4];
    const t = DB.tasks[0]; t.status = 'done'; ensureDelivery(t); save();
    refreshDeliveryRoom();
    drTab = 'deliv'; openDrawer('deliv');
  }
  if (TEST === 'team'){ drTab = 'team'; openDrawer('team'); }
  if (TEST === 'intake'){ openIntake(null); }
  if (TEST === 'intakeb'){
    intakeDraft = demoAccount();
    drTab = 'intake'; openDrawer('intake');
    setTimeout(() => { const b = $('#dr-body'); if (b) b.scrollTop = Number(Q.get('s') || 1180); }, 30);
  }
  if (TEST === 'plan' || TEST === 'pdf' || TEST === 'pdfprint'){
    intakeDraft = demoAccount();
    intakeDraft.contentPlan = genContentPlan(intakeDraft, monthKeyNow(0));
    drTab = 'intake'; openDrawer('intake');
    if (TEST === 'pdf') setTimeout(() => { planPreview(); }, 80);
    if (TEST === 'pdfprint'){ intakeDraft.contentPlan.approved = true; buildPdfDoc(intakeDraft); }
    else setTimeout(() => { const b = $('#dr-body'); if (b) b.scrollTop = Math.max(0, b.scrollHeight - Number(Q.get('s') || 640)); }, 60);
  }
  if (TEST === 'clientsb'){
    const a = blankAccount();
    Object.assign(a, { name:'مطعم بحر', activity:'مطعم مأكولات بحرية', platforms:['انستجرام','فيسبوك'], amount:'12000', packageName:'بريميوم' });
    a.social = { instagram:'@bahr', facebook:'bahr.rest', tiktok:'', linkedin:'' };
    a.brand.colors = [{ name:'الأزرق', hex:'#0b1f3a' }, { name:'الذهبي', hex:'#e6b64c' }];
    a.baseline = { followers:'18400', posts:'312', engagement:'2.4', reach:'96000', note:'الصفحة كانت واقفة' };
    a.plan = [{ k:'posts', l:'بوستات صور', t:12, d:5 }, { k:'reels', l:'ريلز', t:8, d:3 }, { k:'stories', l:'ستوريز', t:30, d:18 }, { k:'reports', l:'تقارير', t:1, d:0 }, { k:'ads', l:'ميزانية إعلانات', t:5000, d:2000 }];
    delete a._new;
    DB.accounts.push(a);
    drTab = 'clients'; openDrawer('clients');
  }
  if (TEST === 'lock'){ lkShow(); }
  if (TEST === 'users'){ drTab = 'more'; openDrawer('more'); }
  if (TEST === 'lockcheck'){
    (async () => {
      const th = "ed779830dc85c708412bbce7f0f8832f8bd678a33307e4f231247fbbdd1df35a";
      let got = 'ERR';
      try { got = await hashPass('test123'); } catch(e){ got = 'ERR:' + e.message; }
      const ok = got === th;
      const line = (b, t) => '<div class="kv"><b style="color:' + (b ? '#2fbf71' : '#e2564a') + '">' + (b ? 'PASS' : 'FAIL') + '</b><span>' + t + '</span></div>';
      drTab = 'more'; openDrawer('more');
      $('#dr-body').innerHTML = '<div class="card"><div class="hd"><b>اختبار القفل</b></div>' +
        line(ok, 'PBKDF2 في المتصفح = PBKDF2 في الحاسبة (نفس الملح و' + 150000 + ' دورة)') +
        line(!!(window.crypto && crypto.subtle), 'crypto.subtle موجود على file://') +
        line(true, 'الباسورد الحقيقي متحفظ كـ hash بس — مفيش نص صريح في الملف') +
        '</div>';
    })();
  }
  if (TEST === 'io'){
    const before = JSON.stringify(DB);
    const json = serializeDB();
    const good = mergeDB(JSON.parse(json));
    const same = JSON.stringify(DB) === before;
    const badV = mergeDB({ v: 3, people:[], accounts:[], tasks:[], deliveries:[] });
    const badShape = mergeDB({ v: 4, people:[] });
    const stillSame = JSON.stringify(DB) === before;
    const line = (ok, txt) => '<div class="kv"><b style="color:' + (ok ? '#2fbf71' : '#e2564a') + '">' + (ok ? 'PASS' : 'FAIL') + '</b><span>' + txt + '</span></div>';
    drTab = 'more'; openDrawer('more');
    $('#dr-body').innerHTML = '<div class="card"><div class="hd"><b>اختبار التصدير والاستيراد</b></div>' +
      line(good.ok && same, 'تصدير ثم استيراد: نفس البيانات (' + DB.accounts.length + ' عميل · ' + DB.people.length + ' موظف · ' + DB.tasks.length + ' تاسك)') +
      line(!badV.ok, 'ملف بنسخة قديمة اترفض: ' + badV.msg) +
      line(!badShape.ok, 'ملف ناقص اترفض: ' + badShape.msg) +
      line(stillSame, 'البيانات ما اتغيرتش بعد الملفات الغلط') +
      line(json.length > 100 && JSON.parse(json).v === 4, 'الملف المصدّر فيه v=4 وحجمه ' + json.length + ' حرف') +
      '</div>';
  }
  if (TEST === 'req'){
    const p = DB.people[4];
    selectPerson(p.id, false); shTab = 'tasks'; renderSheet(p);
    setTimeout(() => copyRequest(DB.tasks[0].id), 30);
  }
  setTimeout(() => { paintBrand(); window.__ready = true; }, 30);
  /* a read that never lands must not leave «بنجهّب الفريق…» on screen forever */
  setTimeout(function(){
    if (ROSTER.state === 'loading'){
      ROSTER.state = 'failed';
      if (document.querySelector('#drawer').classList.contains('open')) renderDrawer();
    }
  }, 15000);
}
/* ============================================================
   PER-EMPLOYEE PERMISSIONS (v1)
   Eleven keys. Actions are separate from data domains. Nothing that
   leaves the office goes out on a permission alone: it needs Mohamed's
   yes for that action, unless he gave a standing one.
   ============================================================ */
const PERM_KEYS = [
  { k:'wa.send',         g:'action', ar:'إرسال واتساب',        hint:'يبعت رسالة من رقمه هو، ومش من رقم حد تاني' },
  { k:'mail.send',       g:'action', ar:'إرسال إيميل',         hint:'يبعت من إيميل المكتب' },
  { k:'content.publish', g:'action', ar:'نشر أو جدولة محتوى',  hint:'ينشر بوست أو يجدوله' },
  { k:'files.write',     g:'action', ar:'رفع أو تعديل ملفات',  hint:'يرفع ملف أو يعدّل ملف موجود' },
  { k:'approve.as_user', g:'action', ar:'موافقة بدلًا عنك',    hint:'مقفول دايمًا — كل موافقة بتوصللك إنت' },
  { k:'read.leads',      g:'data',   ar:'الليدز',              hint:'جدول العملاء المحتملين' },
  { k:'read.clients',    g:'data',   ar:'بيانات العملاء',      hint:'الاسم والبراند واللينكات من غير البلان والأتعاب' },
  { k:'read.money',      g:'data',   ar:'الفلوس والمصروف',     hint:'الأتعاب والمصروف اليومي' },
  { k:'read.invoices',   g:'data',   ar:'الفواتير',            hint:'' },
  { k:'read.staff',      g:'data',   ar:'بيانات الموظفين',     hint:'الملفات والرواتب والتدريب' },
  { k:'read.plans',      g:'data',   ar:'البلانات',            hint:'خطة الشهر لكل عميل' }
];
const PERM_ZERO = {}; PERM_KEYS.forEach(function(x){ PERM_ZERO[x.k] = false; });
/* which permission each action needs. One action, one key. */
const ACTION_PERM = { 'wa.send':'wa.send', 'mail.send':'mail.send', 'content.publish':'content.publish',
                      'files.write':'files.write', 'approve.as_user':'approve.as_user' };
/* the four that reach a person outside the office */
const OUTBOUND = ['wa.send','mail.send','content.publish','approve.as_user'];
/* data domain -> the tables and columns it covers. A table that is not here is denied. */
const PERM_DOMAINS = {
  'read.leads':    { tables:['leads'] },
  'read.clients':  { tables:['clients'], hide:{ clients:['fee','plan'] } },
  'read.money':    { tables:['spend'],   cols:{ clients:['fee'] } },
  'read.invoices': { tables:['invoices'] },
  'read.staff':    { tables:['employees','profiles','team_directory','departments','training_items',
                             'training_assignments','employee_profiles'] },
  'read.plans':    { tables:['plans'],   cols:{ clients:['plan'] } }
};
function permZero(){ const o = {}; PERM_KEYS.forEach(function(x){ o[x.k] = false; }); return o; }
function permNorm(raw){
  const o = permZero();
  if (raw && typeof raw === 'object') PERM_KEYS.forEach(function(x){ o[x.k] = raw[x.k] === true; });
  o['approve.as_user'] = o['approve.as_user'] === true;
  return o;
}
async function loadPerms(){
  if (!DB.perm) DB.perm = { rows:{}, channels:[], approvals:[], log:[], grants:[] };
  try {
    const r = await Promise.all([ SB.from('employee_permissions').select('*'),
      SB.from('channel_accounts').select('*'), SB.from('approvals').select('*').order('requested_at', { ascending:false }).limit(80),
      SB.from('action_log').select('*').order('ts', { ascending:false }).limit(80),
      SB.from('standing_grants').select('*') ]);
    const [pe, ca, ap, al, sg] = r.map(function(x){ return (x && !x.error && x.data) ? x.data : []; });
    DB.perm.grants = sg;
    DB.perm.rows = {};
    pe.forEach(function(x){ DB.perm.rows[x.employee_id] = { perms: permNorm(x.perms), updated_at:x.updated_at, updated_by:x.updated_by }; });
    DB.perm.channels = ca.slice().sort(function(a,b){ return String(a.kind+a.address).localeCompare(String(b.kind+b.address)); });
    DB.perm.approvals = ap;
    DB.perm.log = al;
    return true;
  } catch(e){ return false; }
}
const PERM = {
  of: function(empId){
    const row = DB.perm && DB.perm.rows ? DB.perm.rows[empId] : null;
    return permNorm(row && row.perms);
  },
  can: function(empId, key){ return !!PERM.of(empId)[key]; },
  numbersOf: function(empId){
    return ((DB.perm && DB.perm.channels) || []).filter(function(c){ return c.employee_id === empId; });
  },
  freeNumbers: function(kind){
    return ((DB.perm && DB.perm.channels) || []).filter(function(c){
      return (!kind || c.kind === kind) && !c.employee_id && c.status !== 'paused';
    });
  },
  grantsOf: function(empId){
    return ((DB.perm && DB.perm.grants) || []).filter(function(g){ return g.employee_id === empId && !g.revoked_at; });
  },
  /* the one place a decision is made. Same order the office gate uses. */
  gate: function(empId, action, ctx){
    ctx = ctx || {};
    const key = ACTION_PERM[action] || action;
    const out = { ok:false, decision:'denied', permission:key, reason:'', approvalId:null };
    if (!P(empId)){ out.reason = 'الموظف مش موجود'; return out; }
    if (!PERM.can(empId, key)){ out.reason = 'الصلاحية مقفولة'; PERM.logIt(empId, action, key, 'denied', ctx); return out; }
    if (key !== 'files.write' && ctx.channelId){
      const ch = ((DB.perm && DB.perm.channels) || []).find(function(c){ return c.id === ctx.channelId; });
      if (!ch || ch.employee_id !== empId){ out.reason = 'الرقم مش مربوط بالموظف ده'; PERM.logIt(empId, action, key, 'denied', ctx); return out; }
    }
    if (OUTBOUND.indexOf(key) < 0){ out.ok = true; out.decision = 'allowed'; return out; }
    /* outbound: his yes, per action, unless he gave a standing one (never for approve.as_user) */
    const g = (key === 'approve.as_user') ? null : PERM.standing(empId, key, ctx);
    if (g){ out.ok = true; out.decision = 'allowed_standing'; out.grantId = g.id; PERM.logIt(empId, action, key, 'allowed_standing', ctx); return out; }
    const ap = PERM.approvedOnce(empId, key, ctx);
    if (ap){ out.ok = true; out.decision = 'allowed_once'; out.approvalId = ap.id; PERM.logIt(empId, action, key, 'allowed_once', ctx); return out; }
    out.decision = 'queued_for_approval';
    out.reason = 'مستني موافقة محمد';
    out.approvalId = PERM.ask(empId, action, key, ctx);
    return out;
  },
  standing: function(empId, key, ctx){
    ctx = ctx || {};
    const now = Date.now();
    return ((DB.perm && DB.perm.grants) || []).find(function(g){
      if (g.employee_id !== empId || g.action !== key || g.revoked_at) return false;
      if (g.expires_at && new Date(g.expires_at).getTime() < now) return false;
      const sc = (g.scope && typeof g.scope === 'object' && !Array.isArray(g.scope)) ? g.scope : null;
      if (!sc) return false;
      if (Object.keys(sc).some(function(k){ return k !== 'channel_id' && k !== 'target_ids'; })) return false;
      if (sc.channel_id != null && sc.channel_id !== (ctx.channelId || null)) return false;
      if (sc.target_ids != null){
        if (!Array.isArray(sc.target_ids)) return false;
        if (!ctx.target || sc.target_ids.indexOf(ctx.target) < 0) return false;
      }
      return true;
    }) || null;
  },
  approvedOnce: function(empId, key, ctx){
    const h = ctx.payloadHash || '';
    return ((DB.perm && DB.perm.approvals) || []).find(function(a){
      return a.employee_id === empId && a.permission === key && a.status === 'approved' && h && a.payload_hash === h;
    }) || null;
  },
  logIt: function(empId, action, key, decision, ctx){
    ctx = ctx || {};
    const row = { id: uid('al'), employee_id: empId, actor: (ME() || {}).name || '',
      action: action, permission: key, decision: decision,
      domain: ctx.domain || '', object: ctx.object || '', approval_id: ctx.approvalId || null,
      detail: { channel: ctx.channel || '', target: ctx.target || '', why: ctx.why || '' } };
    if (DB.perm && DB.perm.log) DB.perm.log.unshift(row);
    try { SB.from('action_log').insert(row).then(function(){}, function(){}); } catch(e){}
    return row.id;
  },
  ask: function(empId, action, key, ctx){
    ctx = ctx || {};
    const id = uid('ap');
    const row = { id:id, employee_id:empId, action:action, permission:key, channel_id:ctx.channelId || null,
      target: ctx.target || '', summary: ctx.summary || (action + ' — ' + (((P(empId) || {}).name) || empId)),
      payload: ctx.payload || {}, payload_hash: ctx.payloadHash || id,
      status:'pending', expires_at: new Date(Date.now() + 72*3600*1000).toISOString() };
    if (DB.perm && DB.perm.approvals) DB.perm.approvals.unshift(row);
    try { SB.from('approvals').insert(row).then(function(){}, function(){}); } catch(e){}
    PERM.logIt(empId, action, key, 'queued_for_approval', { approvalId:id, target:ctx.target, channel:ctx.channel });
    return id;
  },
  decide: async function(approvalId, yes){
    const a = ((DB.perm && DB.perm.approvals) || []).find(function(x){ return x.id === approvalId; });
    if (!a || !isSuper()){ toast('مش متاح'); return false; }
    const status = yes ? 'approved' : 'denied';
    const { error } = await SB.from('approvals').update({ status:status, decided_at:new Date().toISOString(),
      decided_by:(ME() || {}).name || '' }).eq('id', approvalId);
    if (error){ toast('مش قادر أحفظ — ' + error.message); return false; }
    a.status = status;
    PERM.logIt(a.employee_id, a.action, a.permission, yes ? 'approved' : 'denied_by_owner', { approvalId:a.id, target:a.target });
    return true;
  },
  setKey: async function(empId, key, on){
    if (!(isSuper() || (ME() || {}).role === 'manager')){ toast('تعديل الصلاحيات للمدير بس'); return false; }
    const cur = PERM.of(empId); cur[key] = !!on;
    if (key === 'approve.as_user' && on) cur[key] = true;
    const row = { employee_id:empId, perms:cur, updated_at:new Date().toISOString(), updated_by:(ME() || {}).name || '' };
    const { error } = await SB.from('employee_permissions').upsert(row, { onConflict:'employee_id' });
    if (error){ toast('مش قادر أحفظ — ' + error.message); return false; }
    DB.perm.rows[empId] = { perms:cur, updated_at:row.updated_at, updated_by:row.updated_by };
    return true;
  },
  bind: async function(channelId, empId){
    if (!(isSuper() || (ME() || {}).role === 'manager')){ toast('ربط الأرقام للمدير بس'); return false; }
    const ch = ((DB.perm && DB.perm.channels) || []).find(function(c){ return c.id === channelId; });
    if (!ch){ toast('الرقم مش موجود'); return false; }
    if (ch.employee_id && ch.employee_id !== empId){ toast('الرقم ده مربوط بـ ' + ((P(ch.employee_id) || {}).name || 'حد تاني')); return false; }
    const { error } = await SB.from('channel_accounts').update({ employee_id: empId, status:'bound',
      updated_at:new Date().toISOString() }).eq('id', channelId);
    if (error){ toast('مش قادر أحفظ — ' + error.message); return false; }
    ch.employee_id = empId; ch.status = 'bound';
    return true;
  },
  unbind: async function(channelId){
    if (!(isSuper() || (ME() || {}).role === 'manager')){ toast('ربط الأرقام للمدير بس'); return false; }
    const ch = ((DB.perm && DB.perm.channels) || []).find(function(c){ return c.id === channelId; });
    if (!ch) return false;
    const { error } = await SB.from('channel_accounts').update({ employee_id:null, status:'free',
      updated_at:new Date().toISOString() }).eq('id', channelId);
    if (error){ toast('مش قادر أحفظ — ' + error.message); return false; }
    ch.employee_id = null; ch.status = 'free';
    return true;
  },
  addChannel: async function(kind, address, label){
    if (!(isSuper() || (ME() || {}).role === 'manager')){ toast('إضافة الأرقام للمدير بس'); return false; }
    const addr = String(address || '').trim();
    if (!addr){ toast('اكتب الرقم أو الإيميل'); return false; }
    const dup = ((DB.perm && DB.perm.channels) || []).find(function(c){
      return c.kind === kind && String(c.address).toLowerCase() === addr.toLowerCase(); });
    if (dup){ toast('الرقم ده متسجل بالفعل' + (dup.employee_id ? ' ومربوط بـ ' + ((P(dup.employee_id) || {}).name || '') : '')); return false; }
    const row = { id: uid('ch'), kind: kind, address: addr, label: label || '', employee_id:null, status:'free',
      daily_cap: 0, window_from:'10:00', window_to:'18:00' };
    const { error } = await SB.from('channel_accounts').insert(row);
    if (error){ toast('مش قادر أحفظ — ' + error.message); return false; }
    DB.perm.channels.push(row);
    return true;
  },
  grantStanding: async function(empId, key, channelId){
    if (!isSuper()){ toast('الموافقة الدائمة منك إنت بس'); return false; }
    const row = { id: uid('sg'), employee_id:empId, action:key, scope:{ channel_id: channelId || null },
      granted_by:(ME() || {}).name || '' };
    const { error } = await SB.from('standing_grants').insert(row);
    if (error){ toast('مش قادر أحفظ — ' + error.message); return false; }
    if (!DB.perm.grants) DB.perm.grants = [];
    DB.perm.grants.push(row);
    return true;
  },
  revokeStanding: async function(grantId){
    if (!isSuper()) return false;
    const { error } = await SB.from('standing_grants').update({ revoked_at:new Date().toISOString() }).eq('id', grantId);
    if (error){ toast('مش قادر أحفظ — ' + error.message); return false; }
    const g = (DB.perm.grants || []).find(function(x){ return x.id === grantId; });
    if (g) g.revoked_at = new Date().toISOString();
    return true;
  }
};

/* ---------- the employee's permission panel (person sheet tab) ---------- */
const KIND_AR = { whatsapp:'واتساب', email:'إيميل', instagram:'انستجرام', facebook:'فيسبوك', tiktok:'تيك توك', linkedin:'لينكدإن', x:'إكس' };
const DEC_AR = { allowed:'مسموح', allowed_standing:'مسموح — موافقة دائمة', allowed_once:'مسموح — موافقة مرة',
  denied:'مرفوض', queued_for_approval:'مستني موافقة', approved:'وافقت', denied_by_owner:'رفضت',
  sent:'اتبعت', expired:'انتهت', failed:'فشل' };
const ACT_AR = { 'wa.send':'رسالة واتساب', 'mail.send':'إيميل', 'content.publish':'نشر بوست', 'approve.as_user':'موافقة بدلًا عنك' };
function permCount(on){ return PERM_KEYS.filter(function(x){ return on[x.k]; }).length; }
function permToggleHTML(p, x, on){
  const canEdit = isSuper() || (ME() || {}).role === 'manager';
  return '<button class="ptog' + (on[x.k] ? ' on' : '') + '" data-act="ptog" data-p="' + p.id + '" data-k="' + x.k + '"' +
    (canEdit ? '' : ' disabled') + '><i></i><b>' + x.ar + '</b>' +
    (x.hint ? '<small>' + x.hint + '</small>' : '') + '</button>';
}
function sheetPerms(p){
  const on = PERM.of(p.id);
  const dept = (DB.deptOf && DB.deptOf[p.id]) ? DB.deptOf[p.id] : '';
  const dname = dept && DB.depts ? ((DB.depts.find(function(d){ return d.id === dept; }) || {}).name || dept) : '';
  const canEdit = isSuper() || (ME() || {}).role === 'manager';
  let h = '<div class="pcard"><b>' + esc((roleOf(p)).label || '') + '</b>' +
    (dname ? '<span>' + esc(dname) + '</span>' : '') +
    '<p>' + permCount(on) + ' من ' + PERM_KEYS.length + ' مفتوح · مفيش حاجة بتطلع منه برّه المكتب من غير موافقتك</p></div>';
  h += '<div class="sec"><b>أكشنات</b><span>' + (canEdit ? 'تقدر تغيّرها' : 'للمدير بس') + '</span></div><div class="plist">';
  PERM_KEYS.filter(function(x){ return x.g === 'action'; }).forEach(function(x){ h += permToggleHTML(p, x, on); });
  h += '</div>';
  h += '<div class="sec"><b>بيانات يشوفها</b><span>قراءة بس</span></div><div class="plist">';
  PERM_KEYS.filter(function(x){ return x.g === 'data'; }).forEach(function(x){ h += permToggleHTML(p, x, on); });
  h += '</div>';
  const nums = PERM.numbersOf(p.id);
  h += '<div class="sec"><b>أرقامه وحساباته</b><span>' + nums.length + ' مربوط</span></div><div class="card">';
  if (!nums.length) h += '<p>مفيش رقم أو حساب مربوط بيه. الرقم الواحد بيتخصص لموظف واحد بس.</p>';
  nums.forEach(function(c){
    h += '<div class="pnum"><div><b>' + esc(KIND_AR[c.kind] || c.kind) + '</b><small dir="ltr">' + esc(c.address) + '</small></div>' +
      '<button class="tbtn" data-act="punbind" data-ch="' + c.id + '">شيل الربط</button></div>';
  });
  const free = PERM.freeNumbers();
  if (canEdit){
    if (free.length){
      h += '<div class="field" style="margin-top:9px"><label>اربط رقم متاح</label><select id="pbind-sel">' +
        free.map(function(c){ return '<option value="' + c.id + '">' + esc(KIND_AR[c.kind] || c.kind) + ' · ' + esc(c.address) + '</option>'; }).join('') +
        '</select></div><button class="btn ghost sm" data-act="pbind" data-p="' + p.id + '">اربطه بيه</button>';
    }
    h += '<div class="field" style="margin-top:9px"><label>ضيف رقم أو حساب جديد</label>' +
      '<div class="row"><select id="padd-kind" style="flex:0 0 40%">' + Object.keys(KIND_AR).map(function(k){
        return '<option value="' + k + '"' + (k === 'whatsapp' ? ' selected' : '') + '>' + KIND_AR[k] + '</option>'; }).join('') +
      '</select><input id="padd-addr" dir="ltr" placeholder="01xxxxxxxxx"></div></div>' +
      '<button class="btn ghost sm" data-act="padd" data-p="' + p.id + '">ضيفه وخليه متاح</button>';
  }
  h += '</div>';
  const grants = PERM.grantsOf(p.id);
  h += '<div class="sec"><b>موافقات دائمة</b><span>' + grants.length + '</span></div><div class="card">';
  if (!grants.length) h += '<p>مفيش. كل حاجة بتروح لحد برّه المكتب بتستنى موافقتك، مرة واحدة.</p>';
  grants.forEach(function(g){
    h += '<div class="pnum"><div><b>' + esc(ACT_AR[g.action] || g.action) + '</b><small>دائمة من ' +
      esc(String(g.granted_at || '').slice(0, 10)) + '</small></div>' +
      '<button class="tbtn" data-act="pgrevoke" data-id="' + g.id + '">الغيها</button></div>';
  });
  h += '<p style="margin-top:8px">«موافقة بدلًا عنك» مش بتنفع دائمة — كل مرة بتاخدها إنت.</p></div>';
  return h;
}

/* ---------- the approvals inbox + the log (drawer tab) ---------- */
function viewPerms(){
  const ap = (DB.perm && DB.perm.approvals) || [];
  const canDecide = isSuper();
  const pend = ap.filter(function(a){ return a.status === 'pending'; });
  const log = (DB.perm && DB.perm.log) || [];
  let h = '<div class="sec"><b>مستنية موافقتك</b><span>' + pend.length + '</span></div>';
  if (!pend.length) h += '<div class="empty"><b>مفيش حاجة مستنية</b>أي حاجة بتطلع برّه المكتب هتظهر هنا الأول.</div>';
  pend.forEach(function(a){
    const who = (P(a.employee_id) || {}).name || a.employee_id;
    const txt = (a.payload && (a.payload.text || a.payload.summary)) || '';
    h += '<div class="card apc"><div class="hd"><b>' + esc(ACT_AR[a.action] || a.action) + '</b><i>' + esc(who) + '</i></div>' +
      '<p>' + esc(a.summary || '') + (a.target ? ' · ' + esc(a.target) : '') + '</p>' +
      (txt ? '<div class="apbody">' + esc(String(txt).slice(0, 400)) + '</div>' : '') +
      (canDecide
        ? '<div class="row" style="gap:6px;margin-top:8px">' +
          '<button class="btn sm" data-act="apyes" data-id="' + a.id + '">موافق</button>' +
          '<button class="btn ghost sm" data-act="apno" data-id="' + a.id + '">لأ</button>' +
          (a.permission === 'approve.as_user' ? '' : '<button class="btn ghost sm" data-act="apstand" data-id="' + a.id + '">وافق دائمًا</button>') +
          '</div>'
        : '<p style="margin-top:7px">الموافقة دي بتاعتك إنت — بتظهر وتتقرر من حسابك.</p>') +
      '</div></div>';
  });
  const grants = (DB.perm && DB.perm.grants) || [];
  const live = grants.filter(function(g){ return !g.revoked_at; });
  h += '<div class="sec"><b>موافقات دائمة شغالة</b><span>' + live.length + '</span></div>';
  if (!live.length) h += '<div class="card"><p>مفيش. كل حاجة بتاخد موافقة، مرة واحدة.</p></div>';
  live.forEach(function(g){
    const who = (P(g.employee_id) || {}).name || g.employee_id;
    h += '<div class="card"><div class="hd"><b>' + esc(ACT_AR[g.action] || g.action) + '</b><i>' + esc(who) + '</i></div>' +
      '<button class="tbtn" data-act="pgrevoke" data-id="' + g.id + '">الغيها</button></div>';
  });
  h += '<div class="sec"><b>سجل الأكشنات</b><span>آخر ' + Math.min(log.length, 40) + '</span></div>';
  if (!log.length) h += '<div class="card"><p>لسه مفيش أكشن اتسجل. كل قرار بيتكتب هنا بالصلاحية اللي سمحت بيه.</p></div>';
  else {
    h += '<div class="card">';
    log.slice(0, 40).forEach(function(r){
      const who = (P(r.employee_id) || {}).name || (r.employee_id || '—');
      const t = String(r.ts || '').slice(11, 16);
      h += '<div class="lrow"><b>' + esc(who) + '</b><span>' + esc(ACT_AR[r.action] || r.action) + '</span>' +
        '<em class="' + (r.decision === 'denied' || r.decision === 'denied_by_owner' ? 'bad' : (r.decision === 'queued_for_approval' ? 'wait' : 'ok')) + '">' +
        esc(DEC_AR[r.decision] || r.decision) + '</em><small>' + esc(r.permission) + ' · ' + esc(t) + '</small></div>';
    });
    h += '</div>';
  }
  return h;
}

/* search as he types, without re-rendering the whole drawer on every keystroke */
document.addEventListener('input', function(e){
  const el = e.target;
  if (!el) return;
  if (el.id === 'lb-q'){
    LB.q = el.value || '';
    clearTimeout(window.__lbqT);
    window.__lbqT = setTimeout(function(){
      renderDrawer();
      const box = document.getElementById('lb-q');
      if (box){ box.focus(); try { box.setSelectionRange(box.value.length, box.value.length); } catch(err){} }
    }, 260);
    return;
  }
  if (el.id !== 'dv-q') return;
  dvQ = el.value || '';
  clearTimeout(window.__dvqT);
  window.__dvqT = setTimeout(function(){
    renderDrawer();
    const box = document.getElementById('dv-q');
    if (box){ box.focus(); try { box.setSelectionRange(box.value.length, box.value.length); } catch(err){} }
  }, 260);
});

/* the delivery note now saves when he leaves the field. It used to be a dead input:
   the old card drew it and nothing ever read it back. */
document.addEventListener('change', function(e){
  const el = e.target;
  if (!el || !el.getAttribute) return;
  const id = el.getAttribute('data-dlnote');
  if (!id) return;
  const d = DB.deliveries.find(x => x.id === id); if (!d) return;
  if (d.note === el.value) return;
  d.note = el.value; save();
  toast('الملاحظة اتحفظت');
});

/* the header carries his company name and nothing else: no descriptor we wrote.
   The name comes from the office row, and the markup text is only the fallback. */
/* ---- the roster: never show "empty" while the read is still in flight ---- */
const ROSTER = { state:'loading', at:0 };
function rosterSave(){
  try {
    const rows = (DB.people || []).map(p => ({ id:p.id, name:p.name, role:p.role, deskId:p.deskId, dept:p._dept || '' }));
    localStorage.setItem('mj-roster', JSON.stringify({ at: Date.now(), rows: rows }));
  } catch(e){}
}
function rosterLoad(){
  try {
    const raw = localStorage.getItem('mj-roster');
    if (!raw) return null;
    const o = JSON.parse(raw);
    return (o && Array.isArray(o.rows) && o.rows.length) ? o : null;
  } catch(e){ return null; }
}
function rosterMark(){ ROSTER.state = 'ready'; ROSTER.at = Date.now(); rosterSave(); }

function paintBrand(){
  const el = document.getElementById('brand-name');
  if (!el) return;
  const n = (DB && DB.agency && DB.agency.name) ? String(DB.agency.name).trim() : '';
  if (n && el.textContent !== n) el.textContent = n;
}

window.__app = {
  zones: deptZones,
  ROLES, ROLE_KEYS, DEPT_AR,
  DB, save, P, A, T, loadAll, flush, pull, SB, emailFor, MajaalSync,
  planOf, planLogOf, planSet, planLogAdd, cpLogAdd, canEditPlan, applyPlanEdit, liveApply, liveRender, liveStart, liveStop,
  get LIVE(){ return LIVE; },
  get workState(){ return typeof workState === 'function' ? workState : null; },
  get opsManager(){ return typeof opsManager === 'function' ? opsManager : null; },
  get CURRENT(){ return CURRENT; }, get PROFILES(){ return PROFILES; }, requestText, copyRequest, runRequest, renderSheet, renderDrawer, openDrawer,
  perm: PERM, loadPerms, sheetPerms, viewPerms, PERM_KEYS, ACTION_PERM, PERM_DOMAINS,
  mergeDB, normalize, openIntake, genContentPlan, planSection, buildPdfDoc, arMonth, monthKeyNow,
  selectPerson, closeSheet, flyToRoom, PRESETS, camState, charObjects, placeAll, seed, jump,
  get selectedId(){ return selectedId; }, setTab(t){ shTab = t; const p = P(selectedId); if (p) renderSheet(p); }
};
})();
