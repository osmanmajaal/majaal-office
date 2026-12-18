#!/usr/bin/env node
/* ===== wa-audit: the gate that keeps the WhatsApp button alive =====
   WHY THIS EXISTS. On 17 Dec the button was fixed on the live build, and the next build, cut from an older copy
   of the bundle, put it back to dead. He said: «حتى لو اتعملت أي تعديلات بعد كده يفضل ثابت». A rule that lives in
   one function can still be deleted by a later edit, so this script reads the bundle that is about to ship and
   fails if the rule is missing, if a second copy of it appeared, or if any real number is judged wrongly.

   RUN IT BEFORE EVERY BUILD AND EVERY DEPLOY:
     node tools/wa-audit.mjs --bundle app-409b1df8.js
     node tools/wa-audit.mjs --bundle app-409b1df8.js --snapshot phones.json
     SUPABASE_URL=… SUPABASE_KEY=… SUPABASE_TOKEN=… node tools/wa-audit.mjs --bundle app-409b1df8.js --db

   EXIT 0 = the bundle may ship. EXIT 1 = do not ship.
   The snapshot is {"rows":[{"id":"…","phone":"…"}]} and must never be committed: it holds real phone numbers. */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const arg = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? (args[i + 1] || '') : def; };
const has = (name) => args.indexOf('--' + name) >= 0;

const bundlePath = arg('bundle', 'app-409b1df8.js');
if (!fs.existsSync(bundlePath)) { console.error('FAIL: bundle not found: ' + bundlePath); process.exit(1); }
const src = fs.readFileSync(bundlePath, 'utf8');

/* ---- 1. the rule must exist, once, and be reachable ---- */
const start = src.indexOf('function waStateFor(');
const end = src.indexOf('function leadWaText(');
if (start < 0 || end < 0 || end <= start) {
  console.error('FAIL: waStateFor / waLinkFor are not in the bundle. The WhatsApp rule is missing — the button would be dead.');
  process.exit(1);
}
const ruleSrc = src.slice(start, end);
if (ruleSrc.indexOf('function waStateFor(') !== ruleSrc.lastIndexOf('function waStateFor(')) {
  console.error('FAIL: waStateFor is defined more than once.');
  process.exit(1);
}
let rule;
try {
  rule = new Function(ruleSrc + '\nreturn { waStateFor, waLinkFor, leadWaCompose };')();
} catch (e) {
  console.error('FAIL: the rule does not compile: ' + e.message);
  process.exit(1);
}
const { waStateFor, waLinkFor, leadWaCompose } = rule;

/* ---- 2. the four lead surfaces must go through it ---- */
const surfaces = [
  ['detail card', /function leadWhatsAppHTML\(l\)\{[\s\S]{0,400}waStateFor\(/],
  ['list card', /const wnum = waStateFor\(l && l\.phone\);/],
  ['detail actions', /const wnum = waStateFor\(l\.phone\);/],
  ['approval queue', /const num = waStateFor\(l\.phone\)/]
];
let structural = 0;
for (const [name, re] of surfaces) {
  if (!re.test(src)) { console.error('FAIL: ' + name + ' does not call waStateFor — a second rule may have crept back in.'); structural++; }
}
/* every lead wa.me link must be built by waLinkFor or from waStateFor's own intl, never from a stored field.
   ONE NAMED EXCEPTION: linkHref() turns the free-text «واتساب» field on a client's brand card into a link. That is a
   different feature with a different input (a link or a number the office typed), it is not the leads button, and
   changing it would silently drop a client's non-Egyptian number. It is named here so it can never hide a second
   copy of the LEADS rule. */
const lhStart = src.indexOf('function linkHref(');
const lhEnd = lhStart >= 0 ? src.indexOf('\nfunction ', lhStart + 10) : -1;
const inLinkHref = (idx) => lhStart >= 0 && idx > lhStart && (lhEnd < 0 || idx < lhEnd);
const linkLines = src.split('\n').map((t, i) => [i + 1, t]).filter(([, t]) => t.indexOf("'https://wa.me/'") >= 0);
for (const [n, t] of linkLines) {
  if (inLinkHref(src.indexOf(t))) { console.log('NOTE: line ' + n + ' is linkHref (the client brand-link field) — separate feature, left as it was'); continue; }
  const ok = t.indexOf('waLinkFor') >= 0 || t.indexOf('st.intl') >= 0 || t.indexOf('num.intl') >= 0;
  if (!ok) { console.error('FAIL: line ' + n + ' builds a wa.me link outside the rule: ' + t.trim().slice(0, 90)); structural++; }
}
if (structural) { console.error('FAIL: ' + structural + ' structural problem(s).'); process.exit(1); }
console.log('PASS structure: one rule, four surfaces, every link built from it');

/* ---- 3. the rule itself, on the numbers people actually write ---- */
const cases = [
  ['01009641433', 'ok', '201009641433'],
  ['01127207524', 'ok', '201127207524'],
  ['01277785829', 'ok', '201277785829'],
  ['01555123456', 'ok', '201555123456'],
  ['201009641433', 'ok', '201009641433'],
  ['+201009641433', 'ok', '201009641433'],
  ['00201009641433', 'ok', '201009641433'],
  ['0100 964 1433', 'ok', '201009641433'],
  ['010-0964-1433', 'ok', '201009641433'],
  ['(010) 09641433', 'ok', '201009641433'],
  [' 01009641433 ', 'ok', '201009641433'],
  ['0223456789', 'landline', ''],
  ['0200205366', 'landline', ''],
  ['033456789', 'landline', ''],
  ['002033456789', 'landline', ''],
  ['+20223456789', 'landline', ''],
  ['17623', 'invalid', ''],
  ['', 'empty', ''],
  ['abc', 'empty', ''],
  ['0100964143', 'invalid', ''],
  ['010096414331', 'invalid', ''],
  ['16123', 'invalid', ''],
  ['01309641433', 'invalid', '']
];
let bad = 0;
for (const [input, want, wantIntl] of cases) {
  const got = waStateFor(input);
  const okCode = (want === 'ok') ? got.ok === true : (got.ok === false && got.code === want);
  const okIntl = !wantIntl || got.intl === wantIntl;
  if (!okCode || !okIntl) { console.error('FAIL case ' + JSON.stringify(input) + ': expected ' + want + '/' + wantIntl + ', got ' + JSON.stringify(got)); bad++; }
  if (got.ok && !/^20(10|11|12|15)[0-9]{8}$/.test(got.intl)) { console.error('FAIL case ' + JSON.stringify(input) + ': bad intl ' + got.intl); bad++; }
  if (!got.ok && !got.why) { console.error('FAIL case ' + JSON.stringify(input) + ': refused with no reason for the user'); bad++; }
}
/* the message is written in the browser, from the row, and always asks exactly one question */
const msgLead = { id: 'lead-01009641433', phone: '01009641433', name: 'جيم النصر', business_type: 'جيم وكروس فيت (Gym)', city: 'مدينة نصر' };
const msg = leadWaCompose(msgLead, 'محمد', 'مجال أجنسي');   /* the composer takes the sender and the agency as arguments; the gate supplies its own */
if (!msg || msg.indexOf('جيم النصر') < 0) { console.error('FAIL: the composed message does not carry the lead name'); bad++; }
if ((msg.match(/[?\u061F]/g) || []).length !== 1) { console.error('FAIL: the composed message must ask exactly one question'); bad++; }
if (/https?:\/\//.test(msg)) { console.error('FAIL: the composed message must carry no link'); bad++; }
const link = waLinkFor(msgLead.phone, msg);
if (!/^https:\/\/wa\.me\/201009641433\?text=.+/.test(link)) { console.error('FAIL: link shape ' + link.slice(0, 60)); bad++; }
if (waLinkFor('0223456789', msg) !== '') { console.error('FAIL: a landline produced a link'); bad++; }
if (bad) { console.error('FAIL: ' + bad + ' rule case(s) failed.'); process.exit(1); }
console.log('PASS rule: ' + cases.length + ' numbers, one question in the message, no link on a landline');

/* ---- 4. every lead in the data, when we can reach it ---- */
let rows = null;
if (has('snapshot')) {
  const snap = JSON.parse(fs.readFileSync(arg('snapshot'), 'utf8'));
  rows = Array.isArray(snap) ? snap : (snap.rows || []);
} else if (has('db')) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_KEY, tok = process.env.SUPABASE_TOKEN;
  if (!url || !key || !tok) { console.error('FAIL: --db needs SUPABASE_URL, SUPABASE_KEY and SUPABASE_TOKEN'); process.exit(1); }
  rows = [];
  for (let off = 0; ; off += 1000) {
    const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/leads?select=id,phone&order=seq.asc&limit=1000&offset=' + off,
      { headers: { apikey: key, Authorization: 'Bearer ' + tok } });
    if (!r.ok) { console.error('FAIL: supabase ' + r.status + ' ' + (await r.text()).slice(0, 120)); process.exit(1); }
    const page = await r.json();
    rows = rows.concat(page);
    if (page.length < 1000) break;
  }
}
if (rows) {
  const c = { total: rows.length, mobile: 0, landline: 0, invalid: 0, empty: 0 };
  let wrong = 0;
  for (const r of rows) {
    const st = waStateFor(r.phone);
    c[st.ok ? 'mobile' : st.code] = (c[st.ok ? 'mobile' : st.code] || 0) + 1;
    if (st.ok && !waLinkFor(r.phone, 'x')) { console.error('FAIL: ' + r.id + ' is a mobile but produced no link'); wrong++; }
    if (!st.ok && waLinkFor(r.phone, 'x')) { console.error('FAIL: ' + r.id + ' was refused but produced a link'); wrong++; }
  }
  const pct = c.total ? Math.round((c.mobile / c.total) * 100) : 0;
  console.log('DATA total=' + c.total + ' mobile=' + c.mobile + ' (' + pct + '%) landline=' + c.landline + ' invalid=' + c.invalid + ' empty=' + c.empty + ' → buttons ON for ' + c.mobile);
  if (wrong) { console.error('FAIL: ' + wrong + ' row(s) disagree with the rule'); process.exit(1); }
} else {
  console.log('DATA skipped (no --snapshot and no --db): the rule was tested, the table was not walked');
}
console.log('PASS — this bundle may ship');
