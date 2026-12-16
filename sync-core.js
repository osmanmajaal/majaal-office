/* Majaal office — storage-swap core.
   Keeps the app's existing DB object exactly as it is; adds one mapper and one diff.
   The page keeps calling save(); save() now schedules flush(), which sends only the
   rows and columns that actually changed. */
(function (root) {
  const DAY = v => (!v ? null : v);
  const KEYS = {
    employees:  ['id','name','role','deskId','gender','phone','hairStyle','glasses','method','chat'],
    clients:    ['id','name','platforms','status','fee','notes','brand','plan','publish','team'],
    tasks:      ['id','title','brief','person','account','type','prio','due','status','notes','history','fromChat'],
    deliveries: ['id','taskId','title','accountId','personId','type','date','note','link','status','history'],
    messages:   ['id','who','ts','text','taskId','title']
  };
  /* everything the app keeps that has no column of its own, so a newer build
     can add a field and nothing is lost on the way to the database */
  function extras(obj, known){
    const o = {};
    Object.keys(obj || {}).forEach(k => { if (known.indexOf(k) < 0) o[k] = obj[k]; });
    try { return JSON.parse(JSON.stringify(o)); } catch (e) { return {}; }
  }
  const iso = ms => (ms ? new Date(ms).toISOString() : new Date().toISOString());

  function toRows(db) {
    const out = { employees: [], clients: [], tasks: [], deliveries: [], messages: [], office: [] };
    (db.people || []).forEach(p => {
      out.employees.push({
        id: p.id, name: p.name, role_key: p.role || 'social', desk_id: p.deskId || null,
        gender: p.gender || null, phone: p.phone || '', hair_style: p.hairStyle || null,
        glasses: !!p.glasses, method: p.method || [], data: extras(p, KEYS.employees)
      });
      (p.chat || []).forEach(m => out.messages.push({
        id: m.id, person_id: p.id, who: m.who || 'me', ts: iso(m.ts),
        body: m.text || '', task_id: m.taskId || null, title: m.title || null,
        data: extras(m, KEYS.messages)
      }));
    });
    (db.accounts || []).forEach(a => out.clients.push({
      id: a.id, name: a.name, platforms: a.platforms || [], status: a.status || 'نشط',
      fee: Number(a.fee) || 0, notes: a.notes || '', brand: a.brand || {},
      plan: a.plan || [], publish: a.publish || {}, team: a.team || [],
      data: extras(a, KEYS.clients)
    }));
    (db.tasks || []).forEach(t => out.tasks.push({
      id: t.id, title: t.title, brief: t.brief || '', person_id: t.person || null,
      client_id: t.account || null, type: t.type || 'other', prio: Number(t.prio) || 2,
      due: DAY(t.due), status: t.status || 'new', notes: t.notes || [],
      history: t.history || [], from_chat: !!t.fromChat, data: extras(t, KEYS.tasks)
    }));
    (db.deliveries || []).forEach(d => out.deliveries.push({
      id: d.id, task_id: d.taskId || null, title: d.title || '', client_id: d.accountId || null,
      person_id: d.personId || null, type: d.type || 'other', date: DAY(d.date),
      note: d.note || '', link: d.link || '', status: d.status || 'draft', history: d.history || [],
      data: extras(d, KEYS.deliveries)
    }));
    if (db.agency) out.office.push({ id: 1, name: db.agency.name || 'مجال أجنسي', tagline: db.agency.tagline || '',
      phone: db.agency.phone || '', logo: (db.ui && db.ui.logo) || '' });
    return out;
  }

  const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);

  /* prev/next are toRows() outputs. Returns {insert, update, remove} per table.
     update carries only the columns that changed, so two people editing different
     fields of the same task do not overwrite each other. */
  function diff(prev, next) {
    const out = { insert: {}, update: {}, remove: {} };
    Object.keys(next).forEach(t => {
      out.insert[t] = []; out.update[t] = []; out.remove[t] = [];
      /* MESSAGES ARE NOT SYNCED FROM MEMORY. Every message is written by one function (insertMessage) and
         changed by one function (messageReview); this diff used to rewrite message rows from whatever the
         page happened to hold, which could insert a message a second time and could overwrite a worker's
         steps with a stale copy the moment the app saved anything else. */
      if (t === 'messages') return;
      const before = new Map((prev[t] || []).map(r => [r.id, r]));
      const seen = new Set();
      (next[t] || []).forEach(row => {
        seen.add(row.id);
        const old = before.get(row.id);
        if (!old) { out.insert[t].push(row); return; }
        const patch = {};
        let dirty = false;
        Object.keys(row).forEach(k => {
          if (k === 'id') return;
          if (!same(old[k], row[k])) { patch[k] = row[k]; dirty = true; }
        });
        if (dirty) { patch.id = row.id; out.update[t].push(patch); }
      });
      /* NO DELETES COME OUT OF HERE, EVER.
         This used to push every id that was in the snapshot but missing from memory, and flush()
         ran those as deletes. That made save() a delete channel for any caller: the moment a
         filter hides rows from the local model, or a load returns fewer rows than the snapshot,
         the next save wipes the difference on the server for everyone. A row may only go when a
         person pressed a button that names it, which is deleteRow() in index.html.
         The `remove` key stays so callers and isEmpty() keep their shape. */
      void before; void seen;
    });
    return out;
  }

  const isEmpty = d => Object.keys(d.insert).every(t => !d.insert[t].length)
    && Object.keys(d.update).every(t => !d.update[t].length)
    && Object.keys(d.remove).every(t => !d.remove[t].length);

  root.MajaalSync = { toRows, diff, isEmpty };
})(typeof window !== 'undefined' ? window : globalThis);

if (typeof module !== "undefined") module.exports = { MajaalSync: globalThis.MajaalSync };
