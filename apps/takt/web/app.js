// Takt – UI og spilmotor
'use strict';
const $ = s => document.querySelector(s);
const NATIVE = window.TaktAndroid || null;
const VERSION = '1.35.0';

// ---------------- Tilstand ----------------
const KEY = 'takt.v1';
const DEF = { instr:'guitar', onboarded:false, goal:10, useH:false, latency:100, sens:1, voiceLow:false, metro:true, speed:1, wait:false,
              best:{}, xp:0, days:{}, last:{}, latencyMeasured:false, inputId:null, inputLabel:'', hum:null, egIntro:false, tuning:{},
              daily:null, dailyN:0, fav:{}, ver:'', accent:true };
let S;
try { S = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = Object.assign({}, DEF); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} pushWidgets(); }
if (!S.bStd) { S.useH = false; S.bStd = true; } // 1.3.0: alle får E A D G B E én gang
M.setH(S.useH);

const pad = n => (n < 10 ? '0' : '') + n;
const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const realDay = k => (S.days[k] || 0) >= 60, frozenDay = k => !!(S.frozen || {})[k];
function streak() {
  let d = new Date(), n = 0;
  if (!realDay(dayKey(d))) d = addDays(d, -1);
  while (realDay(dayKey(d)) || frozenDay(dayKey(d))) { if (realDay(dayKey(d))) n++; d = addDays(d, -1); }
  return n;
}
// Streak-skjold: ét for hver 7 dage i træk (højst 2). Glemmer du en dag, bruges et automatisk, så stimen holder.
const SHIELD_MAX = 2;
function streakSheet() {
  const st = streak(), sh = S.shields || 0, best = maxStreak(), left = 7 - (st % 7);
  const dots = Array.from({ length: 7 }, (_, i) => { const d = addDays(new Date(), i - 6), k = dayKey(d), r = realDay(k), f = frozenDay(k) && !r;
    return `<div style="flex:1;text-align:center"><div style="height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:${r ? 'var(--amber)' : f ? '#3a4150' : 'var(--paper2)'};color:${r ? '#2a1a05' : '#c9ccd1'}">${r ? I.flame.replace('<svg', '<svg width="16" height="16"') : f ? I.shield.replace('<svg', '<svg width="15" height="15"') : ''}</div><div class="mut small" style="margin-top:4px">${'smtotfl'[d.getDay()].toUpperCase()}</div></div>`; }).join('');
  openSheet(`<div class="kick">Din stime</div><div class="row" style="align-items:baseline;gap:10px"><div class="disp" style="font-size:54px;line-height:1;color:var(--amber)">${st}</div><div style="font-size:18px;font-weight:600">${st === 1 ? 'dag' : 'dage'} i træk</div><span class="sp"></span><div class="mut small">Bedste: ${best}</div></div>
    <div style="display:flex;gap:6px;margin:16px 0 14px">${dots}</div>
    <div class="card" style="padding:14px;display:flex;gap:12px;align-items:center"><div style="color:#c9ccd1">${I.shield.replace('<svg', '<svg width="30" height="30"')}</div><div style="flex:1"><div style="font-weight:600">Streak-skjold: ${sh} af ${SHIELD_MAX}</div>
      <div class="mut small">Du får et skjold for hver 7 dage i træk${sh < SHIELD_MAX && st > 0 ? ` – ${left} ${left === 1 ? 'dag' : 'dage'} til det næste` : ''}. Glemmer du at øve en dag, bruges det automatisk, så stimen holder.</div></div></div>
    <p class="mut small" style="margin:12px 0 14px">En dag tæller, når du har øvet mindst et minut.</p>
    <button class="btn" style="width:100%" id="stOk">Fint</button>`);
  $('#stOk').onclick = closeSheet;
}
function useShields() {
  const gap = []; let d = addDays(new Date(), -1);
  while (!realDay(dayKey(d)) && !frozenDay(dayKey(d)) && gap.length <= SHIELD_MAX) { gap.push(dayKey(d)); d = addDays(d, -1); }
  if (!gap.length || gap.length > (S.shields || 0) || !(realDay(dayKey(d)) || frozenDay(dayKey(d)))) return 0;
  S.frozen = S.frozen || {}; for (const k of gap) S.frozen[k] = 1;
  S.shields -= gap.length; save(); return gap.length;
}
const todaySec = () => S.days[dayKey()] || 0;
const totalSec = () => Object.values(S.days).reduce((a, b) => a + b, 0);
const level = () => { const xp = S.xp; let l = 1, need = 300, acc = 0; while (xp >= acc + need) { acc += need; l++; need = Math.round(need * 1.25); } return { l, cur: xp - acc, need }; };
const bestOf = (instr, id) => S.best[instr + ':' + id];
function nextExercise(instr = S.instr) {
  const all = M.allExercises(instr);
  const lastId = S.last[instr];
  if (lastId) {
    const i = all.findIndex(e => e.id === lastId);
    const b = bestOf(instr, lastId);
    if (i >= 0 && (!b || b.stars < 1)) return all[i];
    if (i >= 0) { for (let j = i + 1; j < all.length; j++) if (!bestOf(instr, all[j].id) || bestOf(instr, all[j].id).stars < 3) return all[j]; }
  }
  return all.find(e => !bestOf(instr, e.id)) || all.find(e => bestOf(instr, e.id).stars < 3) || all[0];
}
function pushWidgets() {
  if (!NATIVE || !NATIVE.widgets) return;
  const n = nextLesson();
  const days = {}; for (let i = 0; i < 60; i++) { const k = dayKey(addDays(new Date(), -i)); if (S.days[k]) days[k] = S.days[k]; if (frozenDay(k) && !realDay(k)) days[k] = 60; }
  try { NATIVE.widgets(JSON.stringify({ days, goalMin: S.goal, instr: S.instr, instrName: M.INSTR[S.instr].name,
    nextId: n.id, nextTitle: n.title, nextSub: n.sub, xp: S.xp, level: level().l })); } catch (e) {}
}

// ---------------- Dagens øvelse ----------------
const DAILY_XP = 50;
function dailyState() {
  const k = dayKey();
  if (!S.daily || S.daily.day !== k) S.daily = { day: k, ids: {}, done: {} };
  return S.daily;
}
// Dagens træning: opvarmning + næste lektion + en sang (fast for dagen)
const WO_XP = 100;
// Koncert: tre sange i træk fra din stil – stigende sværhed, samlet resultat til sidst
let CONCERT = null; const CONCERT_XP = 150;
function concertPick(instr, style = S.concStyle || 'din') {
  const all = M.songs(instr), din = new Set((M.COURSES[instr].find(c => c.title === 'Din musik') || { items: [] }).items.map(e => e.id));
  const n3 = all.filter(e => ((bestOf(instr, e.id) || {}).stars || 0) >= 3).length, maxLvl = n3 >= 8 ? 3 : 2;
  const inSt = e => style === 'din' ? din.has(e.id) : e.g === style;
  let pool = all.filter(e => inSt(e) && (e.lvl || 1) <= maxLvl); if (pool.length < 3) pool = all.filter(inSt); if (pool.length < 3) pool = all.filter(e => (e.lvl || 1) <= maxLvl); if (pool.length < 3) pool = all;
  const sh = pool.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  return sh.sort((a, b) => (a.lvl || 1) - (b.lvl || 1)).map(e => e.id);
}
function concertSheet(ids) {
  const instr = S.instr; ids = ids || concertPick(instr); const ex = ids.map(id => M.findEx(instr, id)).filter(Boolean);
  const secs = ex.reduce((a, e) => { try { const b = M.build(e, instr); return a + b.beats * 60 / e.bpm; } catch (err) { return a; } }, 0);
  const sts = [['din', 'Din musik']].concat(M.GENRES.filter(([k]) => k !== 'alle' && M.songs(instr).filter(e => e.g === k).length >= 3)), cur = S.concStyle || 'din';
  openSheet(`<div class="kick">Koncert</div><div class="disp" style="font-size:32px;line-height:1">Tre sange i træk</div>
    <div class="chips" id="cSt" style="margin:10px 0 2px">${sts.map(([k, l]) => `<button class="chip ${k === cur ? 'on' : ''}" data-st="${k}">${esc(l)}</button>`).join('')}</div>
    <p class="mut small" style="margin:6px 0 12px">Takt har sat et lille sæt sammen – fra let til svær. Over 80 % i snit giver +${CONCERT_XP} XP. Ca. ${Math.max(1, Math.round(secs / 60))} min.</p>
    <div class="card list">${ex.map((e, k) => `<div class="item"><div class="mut" style="width:22px;font-weight:700">${k + 1}</div><div style="flex:1"><div class="tt">${esc(e.title)}</div><div class="st">${esc(/^Takt/.test(e.sub) ? 'Takt-original' : e.sub)} · ${e.bpm} BPM</div></div>${lvlBars(e.lvl || 1)}</div>`).join('')}</div>
    <div class="row sheetbar"><button class="btn" style="flex:1" id="cRe">${I.restart}Bland igen</button><button class="btn pri" style="flex:1.4" id="cGo">${I.play}Start koncert</button></div>`);
  $('#cRe').onclick = () => concertSheet();
  document.querySelectorAll('#cSt [data-st]').forEach(b => b.onclick = () => { S.concStyle = b.dataset.st; save(); concertSheet(); });
  $('#cGo').onclick = () => { CONCERT = { ids: ex.map(e => e.id), i: 0, accs: [], stars: [] }; closeSheet(); Game.start(ex[0], { concert: true }); };
}
// Ugens udfordring: én sang pr. uge (mandag–søndag), der passer til dit niveau – 2 stjerner giver bonus
const WEEK_XP = 250;
function weekKey(d = new Date()) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-U' + Math.ceil(((t - y0) / 864e5 + 1) / 7); }
function weekly(instr = S.instr) {
  if (!S.week) S.week = {}; const k = weekKey(), cur = S.week[instr];
  if (cur && cur.k === k && M.findEx(instr, cur.id)) return cur;
  const songs = M.songs(instr); if (!songs.length) return null;
  const n3 = songs.filter(e => ((bestOf(instr, e.id) || {}).stars || 0) >= 3).length, maxLvl = n3 >= 8 ? 3 : 2;
  const din = new Set((M.COURSES[instr].find(c => c.title === 'Din musik') || { items: [] }).items.map(e => e.id)); // helst et nummer i din stil
  let pool = songs.filter(e => din.has(e.id) && (e.lvl || 1) <= maxLvl && ((bestOf(instr, e.id) || {}).stars || 0) < 2);
  if (!pool.length) pool = songs.filter(e => (e.lvl || 1) <= maxLvl && ((bestOf(instr, e.id) || {}).stars || 0) < 2);
  if (!pool.length) pool = songs.filter(e => ((bestOf(instr, e.id) || {}).stars || 0) < 3); if (!pool.length) pool = songs;
  let h = 0; for (const ch of k + instr) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  S.week[instr] = { k, id: pool[h % pool.length].id, done: false }; save(); return S.week[instr];
}
// Dagens minut-spil: skifter mellem akkordskift og Find tonen fra dag til dag
function dailyGame(instr) {
  const gs = instr === 'bass' ? [['hunt', 'low'], ['pulse', '90'], ['hunt', 'all']] : instr === 'eguitar' ? [['chg', 'E5-A5'], ['hunt', 'low'], ['chg', 'Em-G'], ['pulse', '90'], ['hunt', 'all'], ['chg', 'G-C'], ['chg', 'A5-D5'], ['pulse', '110'], ['chg', 'C-D'], ['hunt', 'low'], ['chg', 'Am-C']]
    : instr === 'guitar' ? [['chg', 'Em-G'], ['hunt', 'low'], ['pulse', '90'], ['chg', 'G-C'], ['hunt', 'all'], ['chg', 'C-D'], ['pulse', '70'], ['chg', 'Am-C'], ['chg', 'D-A']] : null;
  if (!gs) return null; const names = M.chordNames(instr);
  const ok = gs.filter(g => g[0] !== 'chg' || g[1].split('-').every(c => names.includes(c)));
  return ok.length ? ok[Math.floor(Date.now() / 864e5) % ok.length] : null;
}
function workout(instr = S.instr) {
  const D = dailyState(); if (!D.wo) D.wo = {}; if (!D.wdone) D.wdone = {};
  const all = M.allExercises(instr), have = id => all.some(e => e.id === id);
  if (D.wo[instr] && D.wo[instr].every(have)) return { ids: D.wo[instr], done: D.wdone[instr] || (D.wdone[instr] = {}) };
  const cs = M.COURSES[instr], dn = Math.floor(Date.now() / 864e5);
  const started = cs[0] && cs[0].items.filter(e => (bestOf(instr, e.id) || {}).stars >= 1).length >= 3; // teknik-opvarmning først, når de første øvelser sidder
  const warmPool = cs.slice(0, 3).flatMap(c => c.items).filter(e => !e.song && e.kind === 'notes').concat(started ? cs.filter(c => c.title === 'Teknik').flatMap(c => c.items).filter(e => (e.lvl || 1) <= 2) : []);
  const warm = warmPool.length ? warmPool[dn % warmPool.length] : all[0];
  const les = nextLesson(instr);
  const dx = dailyEx(instr), mine = cs.filter(c => c.title === 'Din musik').flatMap(c => c.items);
  // sværhed efter, hvor langt du er: start på niveau 2 (lidt øvet), og gå op, efterhånden som sangene sidder
  const n3 = M.songs(instr).filter(e => ((bestOf(instr, e.id) || {}).stars || 0) >= 3).length, maxLvl = n3 >= 8 ? 3 : 2;
  const songPool0 = M.songs(instr).filter(e => !((bestOf(instr, e.id) || {}).stars >= 3)), songPool = songPool0.filter(e => (e.lvl || 1) <= maxLvl).length ? songPool0.filter(e => (e.lvl || 1) <= maxLvl) : songPool0;
  const pref = songPool.filter(e => mine.some(m => m.id === e.id));
  const song = dx.song ? dx : (pref.length ? pref[dn % pref.length] : songPool.length ? songPool[dn % songPool.length] : dx);
  const ids = []; for (const e of [warm, les, song]) if (e && !ids.includes(e.id)) ids.push(e.id);
  D.wo[instr] = ids; D.wdone[instr] = {}; save();
  return { ids, done: D.wdone[instr] };
}
function dailyEx(instr = S.instr) {
  const D = dailyState(), all = M.allExercises(instr);
  if (D.ids[instr] && all.some(e => e.id === D.ids[instr])) return all.find(e => e.id === D.ids[instr]);
  // pulje: alt du har prøvet – plus den næste nye, så der altid er noget
  const firstNew = all.findIndex(e => !bestOf(instr, e.id));
  let pool = all.filter((e, i) => bestOf(instr, e.id) || i === firstNew);
  const weak = pool.filter(e => !bestOf(instr, e.id) || bestOf(instr, e.id).stars < 3);
  if (weak.length) pool = weak;
  if (!pool.length) pool = all;
  let h = 0; for (const ch of D.day + instr) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  const e = pool[h % pool.length];
  D.ids[instr] = e.id;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (err) {}
  return e;
}
const dailyDone = (instr = S.instr) => !!dailyState().done[instr];

// ---------------- Favoritakkorder ----------------
const favs = instr => (S.fav && S.fav[instr]) || [];
function toggleFav(instr, c) {
  if (!S.fav) S.fav = {};
  const l = favs(instr).slice(), i = l.indexOf(c);
  if (i >= 0) l.splice(i, 1); else l.push(c);
  S.fav[instr] = l; save();
  return i < 0;
}
const chordKind = c => /5$/.test(c) ? 'power' : /7/.test(c) ? 'syv' : /sus/.test(c) ? 'sus' : /m/.test(c) ? 'mol' : 'dur';
let chordFilter = 'alle';

// ---------------- Nyt + sikkerhedskopi ----------------
const NEWS = ['1.35.0: Hold takten har fået et sværere niveau: ottendedele – til hurtige riffs og down-picking',
  'Hold takten virker nu også på langs, og Takt opdager det, hvis tempoet løber helt væk',
  '1.34.1: To nye numre i Din musik: Tåge (drømmepop med maj7-akkorder) og Kystlys (singer-songwriter med sus-akkorder)',
  '1.34.0: Nyt rytme-spil: Hold takten (Værktøj → Metronom). Takt tæller fire slag for, og så holder du selv tempoet i otte slag uden klik – fire runder',
  'Takt fortæller, om du skynder dig eller sakker bagud, og forkert indstillet forsinkelse trækker ikke ned',
  'Hold takten er også med i Dagens minut-spil og har sit eget mærke: Indre metronom',
  '1.33.0: Tre nye blues-numre: 12-takters blues i A, Mol-blues og Sumpen (et tungt swing-riff på de dybe strenge)',
  'Koncert: vælg selv stilen – Din musik, rock, blues, pop, klassisk eller folkemelodier',
  '1.32.0: Streak-skjold: for hver 7 dage i træk får du et skjold, der redder din stime, hvis du glemmer en dag – tryk på flammen for at se det',
  'Find tonen har en ny bane: Løse strenge – lær navnene E A D G B e',
  'To nye numre i Din musik: Rust (hård rock med hammer-ons) og Asfalt (powerakkorder)',
  'Mig viser nu dine ugens udfordringer og koncerter',
  '1.31.0: Koncert: tre sange i træk fra din stil, fra let til svær – over 80 % i snit giver +150 XP (under Sange)',
  'To nye numre i Din musik: Torden (metal med palm mute og legato) og Natbus (pop-funk med dæmpede slag)',
  'Galop viser nu palm mute',
  'Nyt mærke: På scenen',
  '1.30.0: Ugens udfordring: én sang i din stil hver uge – 2 stjerner giver +250 XP',
  'Dæmpede slag (✕) i slagmønstre – ny øvelse i Slagmønstre, og Lyt først spiller dem',
  'Nyt mærke: Ugens helt',
  '1.29.5: Den første tone i en sang må komme en anelse sent, mens du finder ind i det',
  '1.29.4: Dagens opvarmning tager teknik-øvelser med, først når de første skridt sidder',
  '1.29.3: Liggende: feedback-teksten dækker ikke længere den dybe E-streng',
  '1.29.2: Akkorder tæller igen lige så hurtigt som før – også på langsommere telefoner',
  '1.29.1: Overrask mig: terningen i Sange vælger en tilfældig sang, du ikke har styr på endnu',
  'Søgefeltet i Sange har fået sin egen linje',
  '1.29.0: Ny indstilling på Mig: Tonernes afstand – mere plads mellem tonerne på scenen',
  '1.28.2: Lektionerne har en Lyt-knap ved figurerne',
  'Løs lys streng vises som e på gribebrættet',
  'Nulstil fremskridt rydder også statistik og rekorder',
  '1.28.1: Klarer du et trin på Din rejse, fejrer resultatet det og viser det næste',
  '1.28.0: To nye licks i Teknik: Rock-lick med bend og Slide-lick i E-mol',
  '1.27.1: Hører Takt kun svag lyd, foreslår resultatet at skrue op for følsomheden med ét tryk',
  '1.27.0: Ny jam: Metal i E – tunge powerakkorder i 126 BPM med E frygisk skala på halsen',
  '1.26.2: Minut-spillene passer på skærmen, også når telefonen ligger ned',
  '1.26.1: Sange kan sorteres efter sværhed, senest spillet eller navn',
  '1.26.0: Skarpere powerakkorder: Takt lytter også efter den dybeste tone, så D5 ikke forveksles med A5',
  'Akkorder kræver lidt længere klang, før de tæller – færre tilfældige træffere',
  'Gentagne toner genkendes sikrere, når trommerne høres i mikrofonen',
  'Dagens minut-spil viser, når det er klaret',
  'Flere svar under Hjælp: elguitar uden forstærker, teknikker, stemning og timing',
  '1.25.1: Gentagne akkorder genkendes sikrere, også når metronomen høres i mikrofonen',
  'Rytme-scoren tæller også nedslagene, når du bruger høretelefoner',
  '1.25.0: Sangens side viser dit sidste forsøg takt for takt – tryk på en svær takt for at øve netop den',
  '1.24.1: Minut-spillene tæller med i dagens øvetid',
  'To nye mærker: Skift-mester og Halskender',
  '1.24.0: Timing-tjek: kommer alle dine toner lige meget for sent, tilbyder Takt at justere telefonens forsinkelse med ét tryk',
  '1.23.0: Favoritsange: tryk på stjernen på en sang – find dine favoritter under ★ i Sange',
  '1.22.2: Stemmeapparatet viser strengene som E A D G B e på én linje',
  '1.22.1: Missede akkorder: Takt siger, hvilken streng der ikke klinger i grebet – fx Am: B-strengen klinger ikke',
  'Rytme-scoren vises kun i øvelser og sange med et rigtigt slagmønster',
  '1.22.0: Lyt først spiller nu slagmønstret i akkordsange – ned- og opslag, så du kan høre rytmen',
  'Stopper du Lyt først, stopper lyden med det samme',
  '1.21.1: Stemnings-tjekket tager ikke længere fejl af et forkert bånd og en forstemt guitar',
  'Små rettelser i minut-spillene, når du starter forfra',
  '1.21.0: Akkordark på sangens side – hele sangen som takter med akkorder',
  'To nye akkordsange i Din musik: Neonnat og Sidste tog',
  'Efter en opdatering viser Nyt i Takt de største nyheder siden sidst',
  '1.20.0: Nyt trin: Slagmønstre – otte øvelser for anslagshånden fra Fire ned til Synkoper og Tre-tre-to',
  'Rytme-scoren tæller nu også ekstra slag, der falder i mønstrets pauser',
  '1.19.0: Stemnings-tjek: Takt hører, hvis guitaren eller en enkelt streng er ude af stemning, og siger det efter sangen',
  'Akkordgrebet vises ved siden af næste akkord, mens du spiller',
  'Dagens minut-spil på forsiden',
  '1.18.0: Rytme-score i akkordsange: hvor mange af slagene i mønstret kom i takt',
  'Nye øvelser: Slagmønstret og Ottendedele',
  'Find tonen: et minut-spil, hvor du finder toner på halsen – under Gribebræt',
  '1-minuts skift og Find tonen gemmer rekorder, som vises på Mig',
  '120 % tempo, når du har 3 stjerner i en sang',
  '1.17.0: Ren elguitar-lyd til pop, viser, klassisk og åbne akkorder – forvrænget til rock, blues og powerakkorder',
  'Hører Takt ingenting, siger den det: hold telefonen tæt på strengene eller forstærkeren',
  'Blues-trinnet har en ny lektion om bends og vibrato',
  '1.16.0: 1-minuts skift: Takt tæller, hvor mange rene akkordskift du når på et minut – med rekorder',
  'Akkordsange har en knap til at øve det første skift',
  'Sange åbner på Din stil og viser, hvilke numre der har teknikker',
  '1.15.0: Større gribebræt og større toner på telefonen – og feedback-teksten dækker ikke længere E-strengen',
  'Dine teknikker på Mig-skærmen: hammer-on, pull-off, slide og bend med forslag til øvelse',
  'Tre nye mærker: Første bend, Teknikker og Fra let til fuld',
  'Dagens træning vælger sange, der passer til dit niveau',
  '1.14.0: Let version af hurtige sange og riffs: kun tonerne på slagene – vælg den på sangens side',
  'Går det for stærkt, foreslår resultatet den lette version',
  'Teknik-toner tæller ikke med i streng-statistikken',
  '1.13.0: Nyt kursus: Teknik – hammer-on, pull-off, slide, bend, palm mute og vibrato, med tegn på scenen',
  'Takt hører legato-toner, du ikke slår an, og bends helt op til måltonen',
  'Resultatet viser, hvordan dine teknikker gik, med et tip til den svageste',
  'Tre nye numre i Din musik: Spejlbillede, Glasskår og Sølvregn',
  'Palm mute vist som PM-klamme i metal-riffs, og tætte sekstendedele overlapper ikke længere',
  '1.12.0: Dine strenge – Mig-skærmen viser, hvor godt du rammer hver streng, og foreslår en øvelse til den svageste',
  'Ny fingeropvarmning: 1-2-3-4 i 1.–4. bånd på alle seks strenge',
  '1.11.1: Akkord-ekko i Gehør – Takt slår en akkord an, du slår den samme an bagefter',
  'Pause har nu tempo og "Vent på mig", og efter "Lyt først" kommer du direkte tilbage til Start. Jam har sit eget kort i Sange',
  '1.11.0: Jam (under Værktøj → Gribebræt): Takt spiller trommer, bas og akkorder – blues, rock, pop eller ballade – og viser skalaen, du kan improvisere i',
  'Start-knappen sidder nu altid nederst i arket, så du ikke skal rulle efter den',
  '1.10.0: Nyt trin – Gehør: Takt spiller en lille figur, og du spiller den bagefter',
  'Lektioner i hvert trin på rejsen – korte forklaringer med greb og gribebræt (fx powerakkorder, palm mute, pentatonik)',
  'Hjælp på Mig-skærmen: hvad du gør, hvis Takt ikke hører dig eller tager den forkerte streng',
  '"Din stil" i Sange viser numrene lavet ud fra din Spotify, og stjernerne popper ind, når du klarer en sang',
  '1.9.1: Trommebeat i metronomen – jam dine riffs til et rockbeat. Akkorddiagrammer og metronom i de nye farver',
  '1.9.0: Trommer og bas – spil med et lille band (slå til før du starter, brug høretelefoner)',
  'Lyt først og gribebrættet lyder nu som en elguitar med let forvrængning, når du spiller elguitar',
  'Kortere "Nyt i Takt" – ældre nyheder ligger foldet sammen',
  '1.8.1: Søg i sangene og find dem, du ikke har spillet. Se dine sidste forsøg før hver øvelse, og få at vide, hvilken streng du fejler mest på',
  '1.8.0: Dagens træning på forsiden – opvarmning, lektion og en sang, ca. 10 minutter, +100 XP',
  '6 nye numre i Din musik (nu 15): Brudt signal, Gråvejr, Motorvej, Jernnat, Ballade og Regnbyen',
  'Mærker på Mig-skærmen – fx 3 dage i træk, 10 sange og Din musik',
  'Øv et stykke: vælg takterne, og spil dem tre gange i træk i roligt tempo. Og Takt minder dig om at stemme guitaren',
  '1.7.2: Spilskærmen kører mere glat – den tegnes cirka dobbelt så hurtigt, så der er mere kraft tilbage til at lytte',
  '1.7.1: Melodierne ligger nu dybere – på de tykke strenge (E, A, D) i stedet for den tynde e-streng. Alt er i standardstemning E A D G B e',
  '1.7.0: Nyt trin på din rejse – Din musik: 9 egne numre i stilen fra din Spotify (hård rock, alternativ metal, metal og stille, drømmende sange)',
  'Slagmønstre til akkordsangene: pilene viser, om du skal slå ned ↓ eller op ↑, og den næste lyser ravgult',
  '1.6.0: Nyt værktøj – Gribebræt: spil en tone, og se hvad den hedder og hvor den ligger på halsen. Tryk på halsen for at høre tonerne',
  'Akkordsange viser nu akkordnavnet tydeligt og mere af det, der kommer',
  'Stemmeapparatet lyser grønt, når strengen er stemt, og Takt opdager bedre, når du slår den samme streng an igen',
  'Kort vejledning første gang du spiller',
  'Nyt design i Palisander-stil – sort lak, krom, perlemor og palisander, inspireret af Yamaha Revstar. Også nyt ikon og nye widgets',
  'Ny spilskærm: strenge og bånd som på en rigtig guitar, gnister når du rammer, og serier giver op til ×4 point. Drej telefonen for at spille på langs',
  'Takt siger nu, hvilken streng du ramte, hvis du ramte forkert – fx "Du ramte A-strengen – spil e-strengen"',
  'Din rejse: 11 trin fra de første toner til rock, blues og klassisk – med tips og næste lektion klar på forsiden',
  'Sange: 61 sange og riffs – rock, pop og viser, blues, klassisk og folkemelodier – med sværhedsgrad',
  'Gribebræt før hver øvelse, der viser præcis hvilke strenge og bånd du skal bruge',
  'Tempotræner, resultat takt for takt og "Øv det svære stykke" i 70 % tempo',
  'Skarpere genkendelse: en tone på den forkerte streng en oktav forkert tæller ikke længere. Akkorderne ligger under Værktøj'];
// Nyheder: efter en opdatering vises alt nyt siden den version, du havde før (ikke kun de seneste)
const verNum = v => (v || '0').split('.').map(Number).reduce((a, x) => a * 1000 + (x || 0), 0);
// De største nyheder – vises øverst, når der er kommet mange opdateringer siden sidst
const NEWS_HL = [
  ['1.34.0', 'Hold takten', 'Nyt rytme-spil under Værktøj → Metronom: Takt tæller for, og du holder tempoet selv'],
  ['1.32.0', 'Streak-skjold', 'Tryk på flammen – for hver 7 dage i træk får du et skjold, der redder stimen, hvis du glemmer en dag'],
  ['1.31.0', 'Koncert', 'Tre sange i træk fra din stil – med samlet resultat og bonus (under Sange)'],
  ['1.30.0', 'Ugens udfordring', 'En ny sang i din stil hver uge – 2 stjerner giver +250 XP'],
  ['1.13.0', 'Teknik', 'Hammer-on, pull-off, slide, bend, palm mute og vibrato – Takt hører også de toner, du ikke slår an'],
  ['1.20.0', 'Slagmønstre', 'Nyt trin for anslagshånden, og en rytme-score efter hver akkordsang'],
  ['1.16.0', 'Minut-spil', '1-minuts skift og Find tonen – med rekorder og et nyt spil hver dag på forsiden'],
  ['1.19.0', 'Smartere feedback', 'Takt siger, hvilken streng der ikke klinger i en akkord, og om guitaren er ustemt eller telefonen forsinket'],
  ['1.25.0', 'Øv den svære takt', 'Sangens side viser dit sidste forsøg takt for takt – tryk på en takt og øv netop den'],
  ['1.14.0', 'Let version', 'Alle hurtige sange og riffs har en let udgave med kun tonerne på slagene'],
  ['1.15.0', 'Større scene', 'Større gribebræt og toner – og statistik for dine strenge og teknikker på Mig'],
  ['1.13.0', 'Nye numre', 'Spejlbillede, Glasskår, Sølvregn, Neonnat og Sidste tog i Din musik'],
  ['1.17.0', 'Ren elguitar-lyd', 'Pop og klassisk lyder rent, rock og blues forvrænget'],
];
function showNews(since) {
  let n = 6;
  if (since) { let cur = VERSION; n = 0; for (const t of NEWS) { const m = /^(\d+\.\d+\.\d+): /.exec(t); if (m) cur = m[1]; if (verNum(cur) <= verNum(since)) break; n++; } n = Math.max(3, Math.min(n, 40)); }
  const hl = since && n > 8 ? NEWS_HL.filter(h => verNum(h[0]) > verNum(since)) : [];
  const top = NEWS.slice(0, n), rest = NEWS.slice(n), li = t => `<li style="margin:8px 0">${esc(t.replace(/^\d+\.\d+\.\d+: /, ''))}</li>`;
  openSheet(`<div class="kick">Version ${VERSION}</div><div class="disp" style="font-size:34px;line-height:1;margin-top:4px">Nyt i Takt</div>
    ${hl.length ? `<div style="margin:14px 0 6px">${hl.map(h => `<div style="display:flex;gap:12px;margin:10px 0;align-items:flex-start"><span style="flex:none;width:8px;height:8px;border-radius:50%;background:var(--amber);margin-top:8px;box-shadow:0 0 8px var(--amber)"></span><div><b>${esc(h[1])}</b><div class="mut small">${esc(h[2])}</div></div></div>`).join('')}</div>
      <details style="margin:4px 0 16px"><summary class="mut small" style="cursor:pointer">Alle ændringer (${top.length})</summary><ul class="mut small" style="padding-left:20px;line-height:1.45">${top.map(li).join('')}</ul></details>`
    : `<ul style="margin:12px 0 10px;padding-left:20px;line-height:1.45">${top.map(li).join('')}</ul>
    ${rest.length ? `<details style="margin:0 0 16px"><summary class="mut small" style="cursor:pointer">Tidligere nyheder (${rest.length})</summary><ul class="mut small" style="padding-left:20px;line-height:1.45">${rest.map(li).join('')}</ul></details>` : ''}`}
    <button class="btn pri" style="width:100%" id="nOk">Fint</button>`);
  $('#nOk').onclick = closeSheet;
}
function copyText(t, el) {
  const done = () => toast('Kopieret');
  const old = () => { try { el.focus(); el.select(); document.execCommand('copy') ? done() : toast('Markér teksten og kopiér selv'); } catch (e) { toast('Markér teksten og kopiér selv'); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, old); else old();
}
function backupSheet() {
  const data = JSON.stringify({ _app: 'takt', _at: new Date().toISOString(), data: S });
  openSheet(`<div class="serif" style="font-size:22px;font-weight:600">Sikkerhedskopi</div>
    <p class="mut small" style="margin:6px 0 10px">Kopiér teksten og gem den et sikkert sted – fx i en note eller en mail til dig selv. På en ny telefon sætter du den ind her og trykker Indlæs.</p>
    <textarea id="bkT" rows="5" spellcheck="false" style="width:100%;box-sizing:border-box;background:var(--paper2);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px;font:12px/1.4 ui-monospace,Menlo,monospace;resize:none">${esc(data)}</textarea>
    <div class="row" style="margin-top:12px"><button class="btn" style="flex:1" id="bkIn">Indlæs</button><button class="btn pri" style="flex:1.3" id="bkCp">Kopiér</button></div>`);
  $('#bkCp').onclick = () => copyText(data, $('#bkT'));
  $('#bkIn').onclick = () => {
    let o; try { o = JSON.parse($('#bkT').value.trim()); } catch (e) { toast('Det ligner ikke en sikkerhedskopi'); return; }
    if (!o || o._app !== 'takt' || !o.data || typeof o.data.best !== 'object' || typeof o.data.days !== 'object') { toast('Det ligner ikke en kopi fra Takt'); return; }
    if ($('#bkT').value.trim() === data) { toast('Sæt din gemte kopi ind i feltet først'); return; }
    S = Object.assign({}, DEF, o.data, { onboarded: true }); M.setH(S.useH); save(); closeSheet(); render(); toast('Kopien er indlæst');
  };
}

// ---------------- Ikoner ----------------
const I = {
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  ear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l5 4V6L7 10H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  star:c=>`<svg viewBox="0 0 24 24"><path fill="${c}" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>`,
  shield:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 4 5v6.1c0 5 3.4 9.4 8 10.9 4.6-1.5 8-5.9 8-10.9V5l-8-3z"/></svg>',
  flame:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 3.5 5.5 6 5.5 11.2A5.5 5.5 0 0 1 12 19a5.5 5.5 0 0 1-5.5-5.8c0-2.4 1.3-4 2.6-5.3.2 1.8.9 3 2.2 3.6C11 9 10.9 5.4 12 2z"/></svg>',
  mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  tabOv:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  tabTool:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3v8a3 3 0 0 0 6 0V3M12 14v7"/></svg>',
  tabChord:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M9.3 3v18M14.7 3v18"/><circle cx="12" cy="11" r="1.4" fill="currentColor"/><circle cx="6.7" cy="14" r="1.4" fill="currentColor"/></svg>',
  tabRoad:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/></svg>',
  tabMe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  restart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>',
  instr: {
    guitar:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M30 18l9-9M36 6l6 6"/><path d="M27.5 20.5c-2-2-6-2.5-8.5 0-1.5 1.5-1.4 3.3-3 4.2-2.6 1.4-6 .4-8.2 2.6-3.3 3.3-2.3 8.6 1 11.9s8.6 4.3 11.9 1c2.2-2.2 1.2-5.6 2.6-8.2.9-1.6 2.7-1.5 4.2-3 2.5-2.5 2-6.5 0-8.5z"/><circle cx="19.5" cy="28.5" r="2.6"/><path d="M15 33l3-3"/></svg>',
    eguitar:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M27 21L40 8M37 5l6 6"/><path d="M29 19c2 2 1.5 5-1 6.500-1.800 1-2 2.500-2.500 4.500-1 4.500-3 8.500-8 10-3.500 1-7.500-.500-9.500-3.500-2.500-3.800-.500-7 2.500-8.500 1.800-.900 2.500-2 2-4-.600-2.400 1-4.500 3.500-4.500 1.800 0 2.800 1 4.500.500 2-.600 2.500-2.500 4.500-3 1.500-.400 3 .500 4 2z"/><path d="M16 30l3 3M21 27.500l2.500 2.500"/><path d="M12.500 38.500l-2 3" /></svg>',
    bass:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M28 20l13-13M38 4l6 6"/><path d="M25.5 22.5c-1.8-1.8-5-1.6-7 .4-1.2 1.2-1 3-2.3 3.9-2.2 1.4-5.6.2-8 2.6-3 3-2 8 1 11s8 4 11 1c2.4-2.4 1.2-5.8 2.6-8 .9-1.3 2.7-1.1 3.9-2.3 2-2 2.2-5.2.4-7z"/><path d="M14 34l4-4"/></svg>',
    ukulele:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M28 20l8-8M33 6l9 9"/><path d="M25.5 22.5c-2.5-2.5-6.5-2.5-9 0-1 1-1 2.5-2.5 3-3 1-6 1-8 3-3 3-2 7.5 1 10.5s7.5 4 10.5 1c2-2 2-5 3-8 .5-1.5 2-1.5 3-2.5 2.5-2.5 2.5-6.5 0-9z"/><circle cx="18" cy="30" r="3"/></svg>',
    piano:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><rect x="5" y="10" width="38" height="28" rx="3"/><path d="M14.5 38V26M24 38V26M33.5 38V26"/><path d="M12 10v16h5V10M21.5 10v16h5V10M31 10v16h5V10" fill="currentColor"/></svg>',
    voice:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="17" y="5" width="14" height="24" rx="7"/><path d="M10 23a14 14 0 0 0 28 0M24 37v7M17 44h14"/></svg>',
  },
};
const starsHtml = (n, size) => `<span class="stars">${[0,1,2].map(i => I.star(i < n ? '#ffb23e' : '#2a2d32')).join('')}</span>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
function toast(msg, ms = 2400) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
function haptic(ms = 12) { try { NATIVE && NATIVE.haptic ? NATIVE.haptic(ms) : navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

// ---------------- Navigation ----------------
let tab = 'ov', toolSeg = 'tuner';
const TABS = [['ov','Rejse',I.tabRoad],['songs','Sange',I.tabOv],['tool','Værktøj',I.tabTool],['me','Mig',I.tabMe]];
function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([id, l, ic]) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${ic}<span>${l}</span></button>`).join('');
  $('#tabs').querySelectorAll('button').forEach(b => b.onclick = () => { if (tab !== b.dataset.tab) { tab = b.dataset.tab; haptic(6); render(); } });
}
let leaveView = null;
function render() {
  if (leaveView) { const f = leaveView; leaveView = null; f(); }
  renderTabs();
  const v = $('#view'); v.scrollTop = 0;
  if (tab === 'chords') { tab = 'tool'; toolSeg = 'chords'; renderTabs(); }
  ({ ov: viewOv, songs: viewSongs, tool: viewTool, me: viewMe })[tab](v);
}

// ---------------- Sheet ----------------
let sheetClose = null;
function openSheet(html, onClose) {
  if (sheetClose) { const f = sheetClose; sheetClose = null; f(); }
  $('#sheet').innerHTML = '<div class="grab"></div>' + html; $('#sheetWrap').classList.add('show'); sheetClose = onClose || null;
}
function closeSheet() { $('#sheetWrap').classList.remove('show'); if (sheetClose) { const f = sheetClose; sheetClose = null; f(); } }
$('#sheetWrap').addEventListener('click', e => { if (e.target.id === 'sheetWrap') closeSheet(); });

// ---------------- Rejse (forside) ----------------
const courseProg = (instr, c) => { const n = c.items.filter(e => (bestOf(instr, e.id) || {}).stars >= 1).length; return { n, tot: c.items.length, need: Math.min(6, Math.ceil(c.items.length * 0.7)), done: n >= Math.min(6, Math.ceil(c.items.length * 0.7)) }; };
function journey(instr = S.instr) {
  const cs = M.COURSES[instr]; let cur = cs.findIndex(c => !courseProg(instr, c).done); if (cur < 0) cur = cs.length - 1;
  return { cs, cur };
}
function nextLesson(instr = S.instr) {
  const { cs, cur } = journey(instr), c = cs[cur];
  const lastId = S.last[instr], last = lastId && M.findEx(instr, lastId);
  if (last && last.course === c.id && !((bestOf(instr, last.id) || {}).stars >= 1)) return last;
  return c.items.find(e => !((bestOf(instr, e.id) || {}).stars >= 1)) || nextExercise(instr);
}
const exMin = e => { try { const b = M.build(e, S.instr); return Math.max(2, Math.round(b.beats * 60 / e.bpm / 60 * 4)); } catch (err) { return 3; } };
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'God nat' : h < 10 ? 'Godmorgen' : h < 17 ? 'God dag' : 'Godaften'; };
function viewOv(v) {
  const ins = M.INSTR[S.instr], st = streak(), today = Math.floor(todaySec() / 60), lv = level();
  const { cs, cur } = journey(), n = nextLesson(), nc = cs.find(c => c.items.some(x => x.id === n.id)) || cs[cur];
  const totStars = M.allExercises(S.instr).reduce((a, e) => a + ((bestOf(S.instr, e.id) || {}).stars || 0), 0);
  const sl = M.songs(S.instr), songsDone = sl.filter(e => (bestOf(S.instr, e.id) || {}).stars >= 1).length;
  let h = `<div class="row" style="align-items:flex-end;margin-bottom:14px">
      <div><div class="mut small">${greet()}</div><h1 class="title" style="font-size:40px">Takt</h1></div><span class="sp"></span>
      <span class="chip" id="stChip" style="color:var(--amber)">${I.flame.replace('<svg', '<svg width="15" height="15"')}${st}${S.shields ? `<span style="display:inline-flex;align-items:center;gap:2px;margin-left:6px;color:#c9ccd1">${I.shield.replace('<svg', '<svg width="13" height="13"')}${S.shields}</span>` : ''}</span><span class="chip">Niv. ${lv.l}</span></div>
    <button class="chip" id="instrBtn" style="margin-bottom:14px"><span style="width:18px;height:18px;display:inline-block">${I.instr[S.instr].replace('<svg', '<svg width="18" height="18"')}</span>${ins.name} ▾</button>
    <div class="hero"><div class="str" style="top:30%"></div><div class="str" style="top:45%"></div><div class="str" style="top:60%;height:2px"></div><div class="str" style="top:75%;height:2px"></div>
      <button class="in" id="contBtn"><div style="flex:1;min-width:0"><div class="kick">Næste lektion · ca. ${exMin(n)} min</div>
        <div class="disp" style="font-size:30px;line-height:1.02;margin:5px 0 4px">${esc(n.title)}</div><div class="small" style="color:#c9ccd1">${esc(nc.title)} · ${esc(n.sub)}</div></div>
        <span class="go">${I.play}</span></button></div>
    <div class="stat3" style="margin:12px 0 4px"><div><b>${today}/${S.goal}</b><span class="lbl">min i dag</span></div><div><b>${totStars}</b><span class="lbl">stjerner</span></div><div><b>${songsDone}/${sl.length}</b><span class="lbl">sange</span></div></div>
`;
  const W = workout(), wl = ['Opvarmning', 'Lektion', 'Sang'], wEx = W.ids.map(id => M.findEx(S.instr, id)), wN = W.ids.filter(id => W.done[id]).length;
  const wMin = wEx.reduce((a, e) => a + exMin(e), 0);
  h += `<div class="section-t">Dagens træning <span class="lbl" style="margin-left:auto">${wN === W.ids.length ? 'Klaret i dag ✓' : 'ca. ' + wMin + ' min · +' + WO_XP + ' XP'}</span></div><div class="card list">`;
  wEx.forEach((e, i) => { const ok = !!W.done[e.id]; h += `<div class="item" data-wo="${e.id}"><div class="num ${ok ? 'done' : ''}">${ok ? I.check.replace('<svg', '<svg width="16" height="16"') : i + 1}</div>
      <div style="flex:1;min-width:0"><div class="lbl" style="color:${ok ? 'var(--mut2)' : 'var(--amber)'}">${wl[i] || 'Øvelse'}</div><div class="tt">${esc(e.title)}</div><div class="st">${esc(e.sub)}</div></div>${ok ? '' : `<span style="width:22px;height:22px;color:var(--mut)">${I.play.replace('<svg', '<svg width="20" height="20"')}</span>`}</div>`; });
  h += `</div>${wN < W.ids.length ? `<button class="btn block" id="woGo" style="margin-top:10px">${I.play}${wN ? 'Fortsæt dagens træning' : 'Start dagens træning'}</button>` : ''}`;
  { const g = dailyGame(S.instr), dg = ((dailyState().game || {})[S.instr]); if (g) { const rec = (({ chg: S.chg, pulse: S.pulse, hunt: S.hunt })[g[0]] || {})[S.instr + ':' + g[1]], u = g[0] === 'pulse' ? ' %' : '', tt = g[0] === 'chg' ? 'Skift ' + g[1].split('-').map(M.chordLabel).join(' ↔ ') : g[0] === 'pulse' ? 'Hold takten · ' + g[1] + ' BPM' : 'Find tonen · ' + HUNT.find(x => x[0] === g[1])[1];
    h += `<button class="card" id="dGame" style="display:flex;width:100%;align-items:center;gap:12px;margin-top:10px;padding:12px 14px;text-align:left;color:var(--ink)"><span class="kick" style="flex:none">1 min</span><span style="flex:1;min-width:0"><span class="tt" style="display:block;font-weight:600">${esc(tt)}</span><span class="small mut">Dagens minut-spil${dg != null ? ' · i dag ' + dg + u : ''}${rec ? ' · rekord ' + rec.best + u : ''}</span></span><span style="width:22px;height:22px;color:${dg != null ? 'var(--ok)' : 'var(--mut)'}">${dg != null ? I.check.replace('<svg', '<svg width="20" height="20"') : I.play.replace('<svg', '<svg width="20" height="20"')}</span></button>`; } }
  { const wk = weekly(S.instr), we = wk && M.findEx(S.instr, wk.id); if (we) { const left = 7 - ((new Date().getDay() + 6) % 7);
    h += `<button class="card" id="wkGo" style="display:flex;width:100%;align-items:center;gap:12px;margin-top:10px;padding:12px 14px;text-align:left;color:var(--ink)"><span class="kick" style="flex:none">Ugen</span><span style="flex:1;min-width:0"><span class="tt" style="display:block;font-weight:600">${esc(we.title)}</span><span class="small mut">${wk.done ? 'Ugens udfordring er klaret – ny på mandag' : `Ugens udfordring · 2 stjerner · +${WEEK_XP} XP · ${left === 1 ? 'sidste dag' : left + ' dage'}`}</span></span><span style="width:22px;height:22px;color:${wk.done ? 'var(--ok)' : 'var(--mut)'}">${(wk.done ? I.check : I.play).replace('<svg', '<svg width="20" height="20"')}</span></button>`; } }
  h += `<div class="section-t">Din rejse</div><div class="jour"><div class="rail"><i style="height:${cs.length > 1 ? Math.round(cur / (cs.length - 1) * 100) : 0}%"></i></div>`;
  cs.forEach((c, i) => {
    const p = courseProg(S.instr, c), cls = p.done ? 'done' : i === cur ? 'cur' : i > cur + 1 ? 'lock' : '';
    const stars = c.items.reduce((a, e) => a + ((bestOf(S.instr, e.id) || {}).stars || 0), 0);
    h += `<button class="jstep ${cls}" data-c="${c.id}"><span class="jn">${p.done ? I.check.replace('<svg', '<svg width="22" height="22"') : i + 1}</span><span style="flex:1;min-width:0"><div class="jt">${esc(c.title)}</div>
      <div class="js">${i === cur && !p.done ? 'I gang · ' : ''}${p.n}/${p.tot} klaret${stars ? ' · ' + stars + ' ★' : ''}</div></span></button>`;
  });
  h += '</div>';
  h += `
    <p class="mut small" style="text-align:center;margin:26px 0 6px">${ins.electric ? 'Takt lytter via mikrofonen eller et kabel – også med forvrængning.' : 'Takt lytter via mikrofonen – spil på dit rigtige instrument.'}</p>`;
  v.innerHTML = h;
  $('#instrBtn').onclick = pickInstrument;
  $('#stChip').onclick = streakSheet;
  $('#contBtn').onclick = () => openPre(n);
  v.querySelectorAll('[data-wo]').forEach(el => el.onclick = () => openPre(M.findEx(S.instr, el.dataset.wo)));
  if ($('#woGo')) $('#woGo').onclick = () => openPre(M.findEx(S.instr, W.ids.find(id => !W.done[id])));
  if ($('#wkGo')) $('#wkGo').onclick = () => { const wk = weekly(S.instr); if (wk) openPre(M.findEx(S.instr, wk.id)); };
  if ($('#dGame')) $('#dGame').onclick = () => { const g = dailyGame(S.instr); if (g[0] === 'chg') changeTrainer(g[1].split('-'), S.instr); else if (g[0] === 'pulse') { S.pulseBpm = +g[1]; S.pulseSub = 1; pulseGame(S.instr); } else noteHunt(S.instr, g[1]); };
  v.querySelectorAll('.jstep').forEach(el => el.onclick = () => openCourse(cs.find(c => c.id === el.dataset.c)));
}
function openCourse(c) {
  const p = courseProg(S.instr, c), first = c.items.find(e => !((bestOf(S.instr, e.id) || {}).stars >= 1)) || c.items[0];
  let h = `<div class="disp" style="font-size:30px;line-height:1">${esc(c.title)}</div><div class="mut small" style="margin:4px 0 12px">${p.n}/${p.tot} klaret · trinnet er klaret ved ${p.need}</div>`;
  if (c.lesson && c.lesson.length) {
    h += `<details class="card" style="padding:14px;margin-bottom:14px" ${p.n ? '' : 'open'}><summary style="cursor:pointer;list-style:none;display:flex;align-items:center;gap:10px"><span class="kick">Lektion</span><span style="font-weight:600">${c.lesson.length} korte trin</span><span class="mut small" style="margin-left:auto">${p.n ? 'vis' : ''}</span></summary>`;
    c.lesson.forEach((L, i) => {
      let fig = '';
      try {
        if (L.chord) fig = `<div style="margin-top:8px">${chordSvg(L.chord, S.instr, 110)}</div>`;
        else if (L.notes && M.INSTR[S.instr].view === 'tab') fig = fretMap(M.build({ id: 'lesson', kind: 'notes', src: L.notes, bpm: 60, ts: 4, pos: L.pos }, S.instr), S.instr).replace('Tonerne på gribebrættet', 'På gribebrættet');
      } catch (err) { fig = ''; }
      h += `<div style="margin-top:14px;display:flex;gap:12px"><span class="num done" style="width:28px;height:28px;font-size:12px">${i + 1}</span><div style="flex:1;min-width:0"><div style="font-weight:600">${esc(L.t)}</div><div class="small" style="line-height:1.5;color:#c9ccd1">${esc(L.d)}</div>${fig}${(L.notes || L.chord) && fig ? `<button class="chip" data-lplay="${i}" style="margin-top:8px">▶ Lyt</button>` : ''}</div></div>`;
    });
    h += '</details>';
  } else if (c.tip) h += `<div class="card" style="padding:14px;margin-bottom:14px;display:flex;gap:12px"><span class="kick" style="flex:none">Tip</span><div class="small" style="line-height:1.5">${esc(c.tip)}</div></div>`;
  h += '<div class="card list">';
  c.items.forEach((e, i) => {
    const b = bestOf(S.instr, e.id);
    h += `<div class="item" data-ex="${e.id}"><div class="num ${b && b.stars >= 1 ? 'done' : ''}">${b && b.stars >= 1 ? I.check.replace('<svg', '<svg width="16" height="16"') : i + 1}</div>
      <div style="flex:1;min-width:0"><div class="tt">${esc(e.title)}</div><div class="st">${esc(e.sub)} · ${e.kind === 'chords' ? 'Akkorder' : 'Toner'}</div></div>${b ? starsHtml(b.stars) : ''}</div>`;
  });
  h += `</div><div class="sheetbar"><button class="btn pri block" id="cGo">${I.play}${p.n ? 'Fortsæt' : 'Start'}: ${esc(first.title)}</button></div>`;
  openSheet(h);
  // lektionens figur kan høres: tonerne én ad gangen, eller akkorden slået an
  $('#sheet').querySelectorAll('[data-lplay]').forEach(el => el.onclick = () => { const L = c.lesson[+el.dataset.lplay]; A.ensureCtx(); const k = A.synthKind(S.instr) === 'egtr' ? 'eclean' : A.synthKind(S.instr), t = A.ctx.currentTime + 0.05;
    if (L.chord) A.strum(M.shapeNotes(L.chord, S.instr), t, 2, k); else { try { M.build({ id: 'lesson', kind: 'notes', src: L.notes, bpm: 60, ts: 4, pos: L.pos }, S.instr).events.forEach((e, j) => A.play(e.m, t + j * 0.45, 0.6, k, 0.9)); } catch (err) {} } });
  $('#sheet').querySelectorAll('[data-ex]').forEach(el => el.onclick = () => { closeSheet(); openPre(M.findEx(S.instr, el.dataset.ex)); });
  $('#cGo').onclick = () => { closeSheet(); openPre(M.findEx(S.instr, first.id)); };
}

// ---------------- Sange ----------------
let songGenre = 'din', songQ = '', songNew = false, songSort = 0; // 0 = sværhed, 1 = senest spillet, 2 = navn
const lvlBars = n => `<span class="lvl" title="Sværhed ${n} af 5">${'▮'.repeat(n)}<span style="opacity:.25">${'▮'.repeat(5 - n)}</span></span>`;
function viewSongs(v) {
  const lp = id => (S.played || {})[S.instr + ':' + id] || 0;
  const all = M.songs(S.instr).sort(songSort === 1 ? (a, b) => lp(b.id) - lp(a.id) || (a.lvl || 1) - (b.lvl || 1) : songSort === 2 ? (a, b) => a.title.localeCompare(b.title, 'da') : (a, b) => (a.lvl || 1) - (b.lvl || 1));
  const mineIds = new Set(M.COURSES[S.instr].filter(c => c.title === 'Din musik').flatMap(c => c.items.map(x => x.id)));
  const gs = M.GENRES.filter(([k]) => k === 'alle' || all.some(e => e.g === k)); if (mineIds.size) gs.splice(1, 0, ['din', 'Din stil']);
  const sf = (S.sfav || {})[S.instr] || []; if (sf.length) gs.splice(1, 0, ['fav', '★ ' + sf.length]);
  if (!gs.some(g => g[0] === songGenre)) songGenre = 'alle';
  const q = songQ.trim().toLowerCase();
  const shown = (songGenre === 'alle' ? all : songGenre === 'fav' ? all.filter(e => sf.includes(e.id)) : songGenre === 'din' ? all.filter(e => mineIds.has(e.id)) : all.filter(e => e.g === songGenre)).filter(e => (!q || (e.title + ' ' + e.sub).toLowerCase().includes(q)) && (!songNew || !bestOf(S.instr, e.id)));
  const gl = k => (M.GENRES.find(g => g[0] === k) || [0, ''])[1];
  let h = `<div class="row" style="margin-bottom:6px"><h1 class="title">Sange</h1><span class="sp"></span><button class="chip" id="instrBtn">${M.INSTR[S.instr].name} ▾</button></div>
    <p class="mut small" style="margin:0 0 14px">${all.length} sange og riffs · frie melodier og Takts egne numre</p>
    ${M.songs(S.instr).length >= 3 ? `<button class="card" id="concCard" style="display:flex;width:100%;align-items:center;gap:12px;margin:0 0 12px;padding:12px 14px;text-align:left;color:var(--ink)"><span class="kick" style="flex:none">Koncert</span><span style="flex:1;min-width:0"><span class="tt" style="display:block;font-weight:600">Tre sange i træk</span><span class="small mut">Takt sætter et sæt sammen – ${esc((S.concStyle && S.concStyle !== 'din' ? (M.GENRES.find(g => g[0] === S.concStyle) || [0, 'din stil'])[1] : 'din stil').toLowerCase())}${S.concerts ? ' · ' + S.concerts + (S.concerts === 1 ? ' stærk koncert' : ' stærke koncerter') : ''}</span></span><span style="width:22px;height:22px;color:var(--mut)">${I.play.replace('<svg', '<svg width="20" height="20"')}</span></button>` : ''}
    ${M.INSTR[S.instr].view === 'tab' ? `<button class="hero" id="jamCard" style="display:block;width:100%;text-align:left;margin:0 0 14px;border-radius:16px"><div class="str" style="top:35%"></div><div class="str" style="top:55%"></div><div class="str" style="top:75%;height:2px"></div><div class="in" style="padding:14px 16px"><div style="flex:1"><div class="kick">Jam</div><div class="disp" style="font-size:24px;line-height:1.05;margin-top:2px">Improvisér til et band</div><div class="small" style="color:#c9ccd1">Blues, rock, metal, pop eller ballade – skalaen vises på halsen</div></div><span class="go" style="width:46px;height:46px">${I.play}</span></div></button>` : ''}
    <div class="row" style="margin-bottom:10px;flex-wrap:wrap;gap:8px"><input id="sQ" type="search" placeholder="Søg i sange" value="${esc(songQ)}" style="flex:1 1 100%;min-width:0;padding:11px 14px;border-radius:12px;border:1px solid var(--line);background:var(--paper);color:var(--ink);font:inherit;user-select:text;-webkit-user-select:text"><button class="chip ${songNew ? 'on' : ''}" id="sNew">Ikke spillet</button><button class="chip" id="sSort" title="Sortér" style="flex:none">${['Let → svær', 'Senest', 'A–Å'][songSort]}</button><button class="chip" id="sRnd" title="Overrask mig" aria-label="Overrask mig" style="flex:none">🎲</button></div>
    <div class="filt" id="gFil">${gs.map(([k, l]) => `<button class="chip ${songGenre === k ? 'on' : ''}" data-g="${k}">${l}</button>`).join('')}</div>
    <div class="card list" style="margin-top:14px">`;
  for (const e of shown) {
    const b = bestOf(S.instr, e.id);
    h += `<div class="item" data-ex="${e.id}"><div style="width:44px;height:44px;flex:none;border-radius:50%;background:${b && b.stars >= 1 ? 'var(--pearl)' : '#0e0f11'};border:1.5px solid var(--line);display:grid;place-items:center;color:${b && b.stars >= 1 ? '#2b1a12' : 'var(--mut)'}">${(e.kind === 'chords' ? I.tabChord : I.tabOv).replace('<svg', '<svg width="20" height="20"')}</div>
      <div style="flex:1;min-width:0"><div class="tt">${esc(e.title)}</div><div class="st">${esc(/^Takt/.test(e.sub) ? 'Takt-original' : e.sub)} · ${gl(e.g)}${/:(h|p|s|b1?)(\s|$)/.test(e.src || '') ? ' · <span style="color:var(--amber)">teknik</span>' : ''}</div></div>
      <div style="text-align:right">${lvlBars(e.lvl || 1)}<div style="margin-top:4px">${b ? starsHtml(b.stars) : ''}</div></div></div>`;
  }
  if (!shown.length) h += '<div class="item"><div class="mut">Ingen sange passer til søgningen</div></div>';
  h += '</div><div style="height:8px"></div>';
  v.innerHTML = h;
  $('#instrBtn').onclick = pickInstrument;
  v.querySelectorAll('#gFil button').forEach(b => b.onclick = () => { songGenre = b.dataset.g; render(); });
  $('#sNew').onclick = () => { songNew = !songNew; render(); };
  $('#sSort').onclick = () => { songSort = (songSort + 1) % 3; render(); };
  // overrask mig: en tilfældig sang blandt de viste, helst en der ikke sidder endnu
  $('#sRnd').onclick = () => { const pool = shown.filter(e => !((bestOf(S.instr, e.id) || {}).stars >= 3)), p = pool.length ? pool : shown; if (p.length) { haptic(10); openPre(M.findEx(S.instr, p[Math.floor(Math.random() * p.length)].id)); } };
  if ($('#concCard')) $('#concCard').onclick = () => concertSheet();
  if ($('#jamCard')) $('#jamCard').onclick = () => { tab = 'tool'; toolSeg = 'fret'; renderTabs(); render(); setTimeout(() => { const j = $('#jSel'); if (j) j.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 150); };
  $('#sQ').oninput = ev => { songQ = ev.target.value; const pos = ev.target.selectionStart; render(); const el = $('#sQ'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (err) {} } };
  v.querySelectorAll('[data-ex]').forEach(el => el.onclick = () => openPre(M.findEx(S.instr, el.dataset.ex)));
}

function pickInstrument(cb) {
  const html = `<div class="serif" style="font-size:22px;font-weight:600;margin-bottom:14px">Vælg instrument</div><div class="grid2">` +
    Object.values(M.INSTR).map((x, i) => `<button class="postit ${i % 2 ? 'tilt-r' : 'tilt-l'}" data-i="${x.id}" style="background:var(--${['yellow','orange','pink','green','blue','lilac'][i]});text-align:left;${S.instr === x.id ? 'outline:3px solid var(--ink);outline-offset:3px' : ''}">
      <div style="width:44px;height:44px">${I.instr[x.id]}</div><div class="pt" style="margin-top:6px">${x.name}</div></button>`).join('') + '</div><div style="height:8px"></div>';
  openSheet(html);
  $('#sheet').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { S.instr = b.dataset.i; save(); closeSheet(); haptic(); if (typeof cb === 'function') cb(); else render(); if (M.INSTR[S.instr].electric && !S.egIntro) electricIntro(); });
}

// ---------------- Elguitar: tilslutning og lydindgang ----------------
const isCable = l => /usb|irig|interface|scarlett|focusrite|line|audiobox|behringer|wired|headset|kabel/i.test(l || '');
function electricIntro() {
  S.egIntro = true; save();
  openSheet(`<div class="serif" style="font-size:24px;font-weight:600;line-height:1.15">Sådan hører Takt din elguitar</div>
    <div class="postit tilt-l" style="background:var(--orange);margin:16px 2px 0"><div class="pt">1 · Kabel</div><div style="font-size:14px;margin-top:4px">Den mest præcise måde. Sæt et USB-lydkort eller en iRig i telefonen, og sæt guitaren i. Android skifter normalt selv til kablet.</div></div>
    <div class="postit tilt-r" style="background:var(--yellow);margin:12px 2px 0"><div class="pt">2 · Forstærker</div><div style="font-size:14px;margin-top:4px">Læg telefonen cirka en meter fra forstærkeren. Takt kan også følge med, når du spiller med forvrængning.</div></div>
    <div class="postit tilt-l" style="background:var(--green);margin:12px 2px 0"><div class="pt">3 · Uden strøm</div><div style="font-size:14px;margin-top:4px">Læg telefonen tæt på strengene, og skru op for følsomheden under Mig, hvis Takt ikke hører dig.</div></div>
    <p class="mut small" style="margin:14px 0 0">Brumfilteret mod 50 Hz-brum er slået til for elguitar. Du finder det hele under Mig → Lyd.</p>
    <div class="row" style="margin-top:16px"><button class="btn" style="flex:1" id="eiIn">Vælg indgang</button><button class="btn pri" style="flex:1.3" id="eiOk">Forstået</button></div>`);
  $('#eiOk').onclick = closeSheet; $('#eiIn').onclick = () => { closeSheet(); pickInput(); };
}
const humOn = (instr = S.instr) => S.hum == null ? !!M.INSTR[instr].electric : !!S.hum;
function applyInput(lowF) {
  const ins = M.INSTR[S.instr], lo = Math.min(lowF || 1e9, ins.minF * 1.17); // dybeste tone vi venter
  A.setInput({ deviceId: S.inputId || null, hum: humOn(), lowCut: lo >= 62 ? Math.round(lo * 0.78) : 0, lost: false });
}
async function pickInput() {
  const was = A.micOn();
  if (!was && !(await needMic())) return;
  const list = (await A.listInputs()).filter(x => x.id !== 'default');
  const cur = A.input.label;
  if (!was) A.stopMic();
  openSheet(`<div class="serif" style="font-size:22px;font-weight:600">Lydindgang</div>
    <p class="mut small" style="margin:4px 0 12px">Sæt kablet i, før du åbner listen. Bruger lige nu: ${esc(cur || 'telefonens mikrofon')}</p>
    <div class="card list"><div class="item" data-d=""><div style="flex:1"><div class="tt">Automatisk</div><div class="st">Telefonen vælger – kablet, hvis det sidder i</div></div>${!S.inputId ? I.check.replace('<svg', '<svg width="20" height="20"') : ''}</div>
    ${list.map(x => `<div class="item" data-d="${esc(x.id)}" data-l="${esc(x.label)}"><div style="flex:1;min-width:0"><div class="tt">${esc(x.label)}</div><div class="st">${isCable(x.label) ? 'Kabel / lydkort' : 'Mikrofon'}</div></div>${S.inputId === x.id ? I.check.replace('<svg', '<svg width="20" height="20"') : ''}</div>`).join('')}</div>
    ${list.length ? '' : '<p class="mut small" style="margin-top:10px">Telefonen viser ingen andre indgange lige nu.</p>'}`);
  $('#sheet').querySelectorAll('[data-d]').forEach(el => el.onclick = () => { S.inputId = el.dataset.d || null; S.inputLabel = el.dataset.l || ''; save(); closeSheet(); haptic(); toast(S.inputId ? 'Indgang: ' + S.inputLabel : 'Indgang: automatisk'); render(); });
}

// ---------------- Før spil ----------------
function openPre(e) {
  if (!e) return;
  const b = bestOf(S.instr, e.id), ins = M.INSTR[S.instr];
  if (S.speed > 1 && !(b && b.stars >= 3)) S.speed = 1; // 120 % kun på sange, du allerede har 3 stjerner i
  let built; try { built = M.build(e, S.instr, S.voiceLow ? -12 : 0); } catch (err) { toast(err.message); return; }
  const n = built.events.length, secs = Math.round(built.beats * 60 / e.bpm);
  const chordList = e.kind === 'chords' ? [...new Set(built.events.map(x => x.c))] : [];
  const sid = e.base || e.id, isFav = e.song && ((S.sfav || {})[S.instr] || []).includes(sid);
  const html = `<div class="row"><div style="flex:1"><div class="disp" style="font-size:30px;line-height:1">${esc(e.title)}</div>
      <div class="mut small">${esc(e.sub)} · ${ins.name} · ${e.bpm} BPM · ${n} ${e.kind === 'chords' ? 'anslag' : 'toner'} · ca. ${secs} sek</div></div>${b ? starsHtml(b.stars) : ''}${e.song ? `<button id="sFav" aria-label="Favorit" class="favb ${isFav ? 'on' : ''}" style="position:static;flex:none;width:42px;height:42px;font-size:22px;margin-left:10px">★</button>` : ''}</div>
    ${b ? `<div class="mut small" style="margin-top:6px">Bedste: ${b.score} point · ${Math.round(b.acc * 100)} % ramt</div>` : ''}
    ${(() => { const hs = (S.hist || {})[S.instr + ':' + e.id]; if (!hs || hs.length < 2) return ''; return `<div style="margin-top:10px"><div class="lbl" style="margin-bottom:4px">Dine sidste ${hs.length} forsøg</div><div style="display:flex;gap:3px;align-items:flex-end;height:38px">${hs.map(v => `<div title="${v} %" style="flex:1;max-width:22px;border-radius:3px;height:${Math.max(10, v)}%;background:${v >= 90 ? 'var(--ok)' : v >= 60 ? 'var(--amber)' : 'var(--bad)'}"></div>`).join('')}</div></div>`; })()}
    ${(() => { const wk = (S.week || {})[S.instr]; return wk && wk.k === weekKey() && wk.id === e.id ? `<div class="small" style="margin-top:12px;padding:8px 12px;border-radius:10px;background:rgba(255,178,62,.1);border:1px solid rgba(255,178,62,.35)">${wk.done ? '✓ Ugens udfordring er klaret' : `<b style="color:var(--amber)">Ugens udfordring</b> – få 2 stjerner og tjen +${WEEK_XP} XP`}</div>` : ''; })()}
    ${M.canEasy(e) || e.easy ? `<div style="margin-top:14px"><div class="chips" id="ver"><button class="chip ${!e.easy ? 'on' : ''}" data-v="0">Fuld version</button><button class="chip ${e.easy ? 'on' : ''}" data-v="1">Let version</button></div><div class="mut small" style="margin-top:6px">${e.easy ? 'Kun tonerne på slagene – samme greb og samme tempo. Når den sidder, så tag den fulde version.' : 'For hurtig? Den lette version har kun tonerne på slagene.'}</div></div>` : ''}
    ${(() => { const lb = (S.lastBars || {})[S.instr + ':' + e.id]; if (!lb || !lb.some(x => x[1] < 80)) return ''; return `<div style="margin-top:12px"><div class="lbl" style="margin-bottom:4px">Sidste forsøg takt for takt – tryk på en takt for at øve den</div><div style="display:flex;gap:3px" id="lbars">${lb.map(([bn, v]) => `<button data-bar="${bn}" title="Takt ${bn + 1}: ${v} %" style="flex:1;height:26px;border-radius:4px;border:0;padding:0;background:${v >= 90 ? 'var(--ok)' : v >= 60 ? 'var(--amber)' : 'var(--bad)'};opacity:${v >= 80 ? 0.45 : 1}"></button>`).join('')}</div></div>`; })()}
    ${ins.view === 'tab' && (!S.lastTune || Date.now() - S.lastTune > 12 * 3600e3) ? `<div class="card" style="margin-top:12px;padding:10px 12px;display:flex;gap:10px;align-items:center"><div style="flex:1" class="small"><b>Stem guitaren først</b><div class="mut">En stemt guitar giver meget bedre genkendelse</div></div><button class="chip" id="bTune">Stem</button></div>` : ''}
    ${e.kind !== 'chords' && ins.view === 'tab' ? fretMap(built, S.instr) + techLegend(built) : ''}
    ${M.strumOf(e) && ins.view === 'tab' ? (() => { const pt = M.strumOf(e); return `<div style="margin:14px 0 2px"><div class="lbl" style="margin-bottom:6px">Slagmønster</div><div style="display:flex;gap:4px">${[...pt].map((ch, i) => `<div style="flex:1;text-align:center;padding:6px 0;border-radius:8px;background:${ch === '.' ? 'transparent' : 'var(--paper2)'};border:1px solid var(--line)"><div style="font-size:20px;font-weight:800;color:${ch === 'D' ? 'var(--ink)' : ch === 'X' ? 'var(--mut)' : 'var(--amber)'}">${ch === 'D' ? '↓' : ch === 'U' ? '↑' : ch === 'X' ? '✕' : '·'}</div><div class="mut" style="font-size:11px">${i % 2 ? 'og' : i / 2 + 1}</div></div>`).join('')}</div><div class="mut small" style="margin-top:6px">↓ slå ned · ↑ slå op${pt.includes('X') ? ' · ✕ dæmpet slag: læg håndfladen let på strengene og slå ned, så det siger "tjak"' : ''} · hold hånden i gang i takt, også når du ikke rammer</div></div>`; })() : ''}
    ${chordList.length && (M.INSTR[S.instr].view === 'tab' ? S.instr !== 'bass' : S.instr === 'piano') ? `<div style="display:flex;gap:12px;overflow-x:auto;margin:14px -4px 0;padding:4px">${chordList.map(c => `<div style="flex:none;text-align:center">${chordSvg(c, S.instr, 92)}</div>`).join('')}</div>` : ''}
    ${e.kind === 'chords' ? chordChart(built) : ''}
    ${chordList.length >= 2 && ['guitar', 'eguitar', 'ukulele'].includes(S.instr) && chordList.slice(0, 2).every(c => M.chordNames(S.instr).includes(c)) ? `<button class="btn block" id="bChg" style="margin-top:12px;background:transparent">${I.restart}Øv skiftet ${chordList.slice(0, 2).map(M.chordLabel).join(' ↔ ')} i 1 minut</button>` : ''}
    <div style="margin:18px 0 8px;font-weight:600">Tempo</div>
    <div class="chips" id="spd">${[[0.5,'50 %'],[0.75,'75 %'],[1,'100 %']].concat(b && b.stars >= 3 ? [[1.2,'120 %']] : []).map(([v, l]) => `<button class="chip ${!S.trainer && S.speed === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}<button class="chip ${S.trainer ? 'on' : ''}" data-v="tr">Træner ${Math.round(((S.trSp || {})[e.id] || 0.7) * 100)} %</button></div>
    <div class="mut small" style="margin-top:6px">Træneren starter i 70 % og går 10 % op, hver gang du rammer 90 %.${b && b.stars >= 3 ? ' Med 3 stjerner kan du prøve kræfter med 120 %.' : ''}</div>
    <div class="row" style="margin-top:16px"><div style="flex:1"><div style="font-weight:600">Vent på mig</div><div class="mut small">Pauser ved hver tone til du rammer den</div></div><button class="toggle ${S.wait ? 'on' : ''}" id="tWait"></button></div>
    <div class="row" style="margin-top:14px"><div style="flex:1"><div style="font-weight:600">Metronom</div><div class="mut small">Klik på hvert slag (bedst med høretelefoner)</div></div><button class="toggle ${S.metro ? 'on' : ''}" id="tMet"></button></div>
    <div class="row" style="margin-top:14px"><div style="flex:1"><div style="font-weight:600">Trommer og bas</div><div class="mut small">Spil med et lille band – kun med høretelefoner, ellers forvirrer det lytningen</div></div><button class="toggle ${S.band ? 'on' : ''}" id="tBand"></button></div>
    <p class="mut small" style="margin:14px 0 0">Fulde 3 stjerner kræver 100 % tempo uden "Vent på mig".</p>
    ${Math.ceil(built.beats / built.ts) >= 3 ? `<button class="btn block" id="bPart" style="margin-top:14px;background:transparent">${I.restart}Øv et stykke (vælg takter)</button>` : ''}
    <div class="row sheetbar"><button class="btn" id="bListen">${I.ear}Lyt først</button><button class="btn pri" style="flex:1" id="bStart">${I.play}Start</button></div>`;
  openSheet(html);
  $('#spd').querySelectorAll('button').forEach(x => x.onclick = () => { if (x.dataset.v === 'tr') S.trainer = true; else { S.trainer = false; S.speed = parseFloat(x.dataset.v); } save(); $('#spd').querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); });
  $('#tWait').onclick = ev => { S.wait = !S.wait; ev.currentTarget.classList.toggle('on', S.wait); save(); };
  $('#tMet').onclick = ev => { S.metro = !S.metro; ev.currentTarget.classList.toggle('on', S.metro); save(); };
  $('#tBand').onclick = ev => { S.band = !S.band; ev.currentTarget.classList.toggle('on', S.band); save(); if (S.band) toast('Husk høretelefoner – Takt lytter med mikrofonen'); };
  if ($('#lbars')) $('#lbars').querySelectorAll('[data-bar]').forEach(x => x.onclick = () => { const bn = +x.dataset.bar; closeSheet(); Game.start(e, { practice: { from: bn, to: bn, speed: Math.min(0.75, S.speed), loops: 3 } }); });
  if ($('#sFav')) $('#sFav').onclick = ev => { if (!S.sfav) S.sfav = {}; const l = S.sfav[S.instr] || (S.sfav[S.instr] = []), i = l.indexOf(sid); if (i >= 0) l.splice(i, 1); else l.push(sid); save(); ev.currentTarget.classList.toggle('on', i < 0); haptic(10); toast(i < 0 ? e.title.replace(/ · let$/, '') + ' er nu en favorit' : 'Fjernet fra favoritter', 1400); if (tab === 'songs') render(); };
  if ($('#ver')) $('#ver').querySelectorAll('button').forEach(x => x.onclick = () => { const want = x.dataset.v === '1'; if (want === !!e.easy) return; const base = e.easy ? M.findEx(S.instr, e.base) : e; if (base) openPre(want ? M.easyOf(base) : base); });
  $('#bListen').onclick = () => { closeSheet(); Game.start(e, { listen: true }); };
  if ($('#bTune')) $('#bTune').onclick = () => { closeSheet(); tab = 'tool'; toolSeg = 'tuner'; renderTabs(); render(); };
  if ($('#bChg')) $('#bChg').onclick = () => changeTrainer(chordList.slice(0, 2), S.instr);
  if ($('#bPart')) $('#bPart').onclick = () => { closeSheet(); setTimeout(() => pickPart(e, built), 220); };
  $('#bStart').onclick = () => { closeSheet(); if (!S.howto && ins.view === 'tab') howTo(() => Game.start(e, {})); else Game.start(e, {}); };
}

// Gribebræt med de toner en øvelse bruger (lys streng øverst, som i spillet)
// Akkordark: hele sangen som takter med akkorder – til at spille med uden for spillet
function chordChart(built) {
  const ts = built.ts, nb = Math.ceil(built.beats / ts); if (nb < 2) return '';
  const cells = []; let last = null;
  for (let b = 0; b < nb; b++) {
    const inBar = built.events.filter(x => x.c && x.b >= b * ts - 1e-6 && x.b < (b + 1) * ts - 1e-6);
    const parts = inBar.map(x => M.chordLabel(x.c)); const cont = !inBar.length || inBar[0].b > b * ts + 1e-6;
    if (inBar.length) last = inBar[inBar.length - 1].c;
    cells.push(`<div style="border-left:2px solid var(--line);padding:6px 8px;min-height:40px"><div class="mut" style="font-size:10px">${b + 1}</div><div class="disp" style="font-size:20px;line-height:1.05;text-transform:none">${cont && last && !inBar.length ? '<span class="mut">%</span>' : parts.join(' <span class="mut">·</span> ')}</div></div>`);
  }
  return `<div style="margin:14px 0 2px"><div class="lbl" style="margin-bottom:6px">Akkordark · ${nb} takter</div><div style="display:grid;grid-template-columns:repeat(4,1fr);border-right:2px solid var(--line);background:var(--paper2);border-radius:10px;overflow:hidden">${cells.join('')}</div><div class="mut small" style="margin-top:6px">% = samme akkord som takten før</div></div>`;
}
function techLegend(built) {
  const used = new Set(built.events.map(x => x.t).filter(Boolean)); if (!used.size) return '';
  const L = { h:['h', 'Hammer-on – slå fingeren ned, uden nyt anslag'], p:['p', 'Pull-off – træk fingeren af, så strengen plukkes'], s:['⟋', 'Slide – hold trykket og glid til næste bånd'], b:['↑', 'Bend – bøj strengen op til tonen over pilen'], pm:['PM', 'Palm mute – dæmp med håndkanten ved stolen'], v:['∿', 'Vibrato – vug strengen let op og ned'] };
  return `<div class="card" style="margin-top:12px;padding:10px 12px"><div class="lbl" style="margin-bottom:6px">Teknikker i øvelsen</div>${[...used].filter(k => L[k]).map(k => `<div class="small" style="display:flex;gap:10px;align-items:baseline;margin:3px 0"><b class="disp" style="color:var(--amber);min-width:24px;text-align:center;text-transform:none">${L[k][0]}</b><span>${L[k][1]}</span></div>`).join('')}</div>`;
}
function fretMap(built, instr) {
  const ins = M.INSTR[instr], ns = ins.strings.length;
  const pos = new Map(); for (const e of built.events) if (!e.c && e.s != null) { const k = e.s + ':' + e.f; pos.set(k, (pos.get(k) || 0) + 1); }
  if (!pos.size) return '';
  const fs = [...pos.keys()].map(k => +k.split(':')[1]), fx = fs.filter(f => f > 0);
  const f0 = fx.length && Math.min(...fx) > 4 ? Math.min(...fx) - 1 : 0, f1 = Math.max(f0 + 4, ...fs);
  const W = 340, L = 26, R = 8, T = 12, B = 22, H = T + B + (ns - 1) * 22, fw = (W - L - R) / (f1 - f0 + (f0 ? 1 : 0.6));
  const X = f => f === 0 ? L - 12 : L + (f - f0 - (f0 ? 0.5 : 0) + (f0 ? 0 : 0.4)) * fw - fw * 0.5 + (f0 ? fw * 0.5 : 0);
  const fretX = n => L + (n - f0 + (f0 ? 0 : -0.6) + (f0 ? 0 : 0.6)) * fw; // båndtråd efter bånd n
  const Y = si => T + (ns - 1 - si) * 22;
  let g = `<rect x="${L}" y="${T - 8}" width="${W - L - R}" height="${(ns - 1) * 22 + 16}" rx="6" fill="#2b1a12"/>`;
  for (const m of [3, 5, 7, 9, 15, 17, 19, 21]) if (m > f0 && m <= f1) g += `<circle cx="${fretX(m) - fw / 2}" cy="${T + (ns - 1) * 11}" r="4" fill="#d9d4cb" opacity=".8"/>`;
  if (12 > f0 && 12 <= f1) { g += `<circle cx="${fretX(12) - fw / 2}" cy="${T + (ns - 1) * 5.5}" r="4" fill="#d9d4cb" opacity=".8"/><circle cx="${fretX(12) - fw / 2}" cy="${T + (ns - 1) * 16.5}" r="4" fill="#d9d4cb" opacity=".8"/>`; }
  g += `<rect x="${L - 3}" y="${T - 8}" width="${f0 ? 2 : 5}" height="${(ns - 1) * 22 + 16}" fill="#eef0f3"/>`;
  for (let n = f0 + 1; n <= f1; n++) g += `<rect x="${fretX(n) - 1}" y="${T - 8}" width="2" height="${(ns - 1) * 22 + 16}" fill="#a9adb4"/><text x="${fretX(n) - fw / 2}" y="${H - 4}" text-anchor="middle" font-size="10" fill="#5f646c">${n}</text>`;
  for (let si = 0; si < ns; si++) g += `<rect x="${L}" y="${Y(si) - 0.5 - (ns - 1 - si) * 0.15}" width="${W - L - R}" height="${1 + (si < 3 ? (3 - si) * 0.5 : 0)}" fill="#dfe2e6"/><text x="6" y="${Y(si) + 4}" font-size="12" font-weight="700" fill="#c9ccd1" font-family="Barlow, sans-serif">${ns === 6 && si === 5 ? 'e' : esc(M.name(ins.strings[si]).replace(/-?\d+$/, ''))}</text>`;
  for (const k of pos.keys()) {
    const [si, f] = k.split(':').map(Number), m = ins.strings[si] + f, x = f === 0 ? L - 11 : fretX(f) - fw / 2, nm = f === 0 && ns === 6 && si === 5 ? 'e' : esc(M.name(m).replace(/-?\d+$/, '')); // løs lys streng hedder e
    g += f === 0 ? `<circle cx="${x}" cy="${Y(si)}" r="8" fill="#070707" stroke="#ffb23e" stroke-width="2"/><text x="${x}" y="${Y(si) + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#ffb23e">${nm}</text>`
                 : `<circle cx="${x}" cy="${Y(si)}" r="9.5" fill="#ffb23e"/><text x="${x}" y="${Y(si) + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0a0a0b">${nm}</text>`;
  }
  return `<div style="margin:14px 0 2px"><div class="lbl" style="margin-bottom:6px">Tonerne på gribebrættet</div><svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;max-width:420px" font-family="Inter, sans-serif">${g}</svg></div>`;
}

// Øv et stykke: vælg første og sidste takt, spil dem tre gange i træk i roligt tempo
function pickPart(e, built) {
  const n = Math.ceil(built.beats / built.ts); let a = null, b = null, sp = 0.75;
  const draw = () => {
    const lo = a == null ? null : Math.min(a, b == null ? a : b), hi = a == null ? null : Math.max(a, b == null ? a : b);
    $('#ppBars').innerHTML = Array.from({ length: n }, (_, i) => `<button class="chip ${lo != null && i >= lo && i <= hi ? 'on' : ''}" data-i="${i}" style="min-width:44px;justify-content:center">${i + 1}</button>`).join('');
    $('#ppInfo').textContent = lo == null ? 'Tryk på den første og den sidste takt' : `Takt ${lo + 1}${hi > lo ? '–' + (hi + 1) : ''} · tre gange i træk`;
    $('#ppGo').disabled = lo == null; $('#ppGo').style.opacity = lo == null ? 0.5 : 1;
    $('#ppBars').querySelectorAll('button').forEach(x => x.onclick = () => { const i = +x.dataset.i; if (a == null || b != null) { a = i; b = null; } else b = i; draw(); });
  };
  openSheet(`<div class="disp" style="font-size:28px;line-height:1">Øv et stykke</div><div class="mut small" style="margin:4px 0 12px">${esc(e.title)} · ${n} takter</div>
    <div class="chips" id="ppBars"></div><div class="mut small" id="ppInfo" style="margin:10px 0"></div>
    <div style="font-weight:600;margin:6px 0 8px">Tempo</div><div class="chips" id="ppSp">${[[0.5,'50 %'],[0.6,'60 %'],[0.75,'75 %'],[0.9,'90 %'],[1,'100 %']].map(([v, l]) => `<button class="chip ${v === sp ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
    <button class="btn pri block" id="ppGo" style="margin-top:16px">${I.play}Start øvning</button>`);
  $('#ppSp').querySelectorAll('button').forEach(x => x.onclick = () => { sp = +x.dataset.v; $('#ppSp').querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); });
  $('#ppGo').onclick = () => { if (a == null) return; const lo = Math.min(a, b == null ? a : b), hi = Math.max(a, b == null ? a : b); closeSheet(); Game.start(e, { practice: { from: lo, to: hi, speed: sp, loops: 3 } }); };
  draw();
}

// Første gang: sådan læser du scenen
function howTo(go) {
  const row = (ic, t, d, x = '') => `<div class="row" style="align-items:flex-start;gap:14px;margin:12px 0"><span style="width:40px;height:40px;flex:none;border-radius:50%;display:grid;place-items:center;${ic}">${x}</span><div><div style="font-weight:600">${t}</div><div class="mut small">${d}</div></div></div>`;
  openSheet(`<div class="disp" style="font-size:30px;line-height:1">Sådan læser du scenen</div>
    <div class="hero" style="height:110px;margin:14px 0 6px">${[16,32,48,64,80].map((t, i) => `<div class="str" style="top:${t}%;height:${1 + (i > 2 ? 1 : 0)}px"></div>`).join('')}
      <div style="position:absolute;left:18%;top:0;bottom:0;width:4px;background:var(--amber);box-shadow:0 0 14px rgba(255,178,62,.8)"></div>
      <div style="position:absolute;left:calc(18% - 14px);top:calc(80% - 14px);width:28px;height:28px;border-radius:50%;background:var(--amber);color:#0a0a0b;font-weight:800;display:grid;place-items:center">0</div>
      <div style="position:absolute;left:calc(55% - 14px);top:calc(64% - 14px);width:28px;height:28px;border-radius:50%;background:var(--pearl);color:#0a0a0b;font-weight:800;display:grid;place-items:center">3</div></div>
    ${row('border:2px solid var(--line);background:linear-gradient(#dfe2e6,#dfe2e6) center/70% 2px no-repeat', 'Linjerne er strengene', 'Den tykke E-streng er nederst, den tynde e-streng øverst – som når du kigger ned på guitaren.')}
    ${row('background:var(--pearl);color:#0a0a0b;font-weight:800;font-size:15px', 'Tallet er båndet', '0 betyder løs streng. 3 betyder 3. bånd på den streng, cirklen ligger på.', '3')}
    ${row('background:var(--amber);box-shadow:0 0 14px rgba(255,178,62,.6)', 'Spil, når tonen når den ravgule linje', 'Den næste tone lyser ravgult. Takt lytter og siger, hvis du rammer en forkert streng.')}
    <button class="btn pri block" id="htGo" style="margin-top:10px">${I.play}Forstået – start</button>`);
  $('#htGo').onclick = () => { S.howto = true; save(); closeSheet(); go(); };
}

// ---------------- Akkorddiagrammer ----------------
function chordSvg(c, instr, w = 120) {
  const ch = M.CH[c]; const lab = M.chordLabel(c);
  if (instr === 'piano' || instr === 'voice' || instr === 'bass') {
    const notes = instr === 'bass' ? M.shapeNotes(c, 'bass') : M.pianoChordNotes(c);
    const lo = 48, wh = []; for (let m = lo; m < lo + 36; m++) if (![1,3,6,8,10].includes(m % 12)) wh.push(m);
    if (instr === 'bass') {
      return `<svg class="cdiag" width="${w}" height="${w * 0.75}" viewBox="0 0 120 90"><text x="60" y="16" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="20" fill="currentColor">${lab}</text>
        <text x="60" y="48" text-anchor="middle" font-size="13" fill="currentColor">Grundtone: ${M.pcName(M.chordRoot(c))}</text>
        <text x="60" y="68" text-anchor="middle" font-size="12" fill="#a39d8f">${notes.map(m => M.name(m)).join(' · ')}</text></svg>`;
    }
    const pcsSet = new Set(notes.map(m => m)); const kw = 120 / 21;
    let keys = '', blacks = '', k = 0;
    for (let m = 48; m < 84; m++) {
      const blk = [1,3,6,8,10].includes(m % 12);
      if (!blk) { if (k < 21) keys += `<rect x="${k * kw}" y="24" width="${kw - 0.6}" height="54" rx="1.2" fill="${pcsSet.has(m) ? '#ffb23e' : '#e6e0d3'}"/>`; k++; }
      else if (k < 21) blacks += `<rect x="${k * kw - kw * 0.32}" y="24" width="${kw * 0.64}" height="33" rx="1" fill="${pcsSet.has(m) ? '#c97d10' : '#1d1b17'}"/>`;
    }
    return `<svg class="cdiag" width="${w}" height="${w * 0.7}" viewBox="0 0 120 84"><text x="60" y="18" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="20" fill="currentColor">${lab}</text>${keys}${blacks}</svg>`;
  }
  const sk = M.shapeKey(instr), shape = ch[sk], fing = ch.fingers[sk], ns = shape.length;
  const maxF = Math.max(...shape), base = maxF > 4 ? Math.min(...shape.filter(f => f > 0)) : 1;
  const W = 100, H = 134, x0 = 16, x1 = 84, y0 = 40, fh = 18, frets = 5;
  const sx = i => x0 + (x1 - x0) * i / (ns - 1);
  let g = `<text x="50" y="18" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="currentColor">${lab}</text>`;
  g += base === 1 ? `<rect x="${x0 - 1}" y="${y0 - 3}" width="${x1 - x0 + 2}" height="4" rx="1" fill="currentColor"/>` : `<text x="${x0 - (shape[0] >= base ? 10 : 6)}" y="${y0 + 13}" text-anchor="end" font-size="10" fill="currentColor">${base}</text>`;
  for (let f = 0; f <= frets; f++) g += `<line x1="${x0}" x2="${x1}" y1="${y0 + f * fh}" y2="${y0 + f * fh}" stroke="currentColor" stroke-opacity=".45" stroke-width="1.2"/>`;
  for (let i = 0; i < ns; i++) g += `<line x1="${sx(i)}" x2="${sx(i)}" y1="${y0}" y2="${y0 + frets * fh}" stroke="currentColor" stroke-opacity=".7" stroke-width="${1 + (ns - 1 - i) * 0.25}"/>`;
  for (let i = 0; i < ns; i++) {
    const f = shape[i];
    if (f < 0) g += `<text x="${sx(i)}" y="${y0 - 8}" text-anchor="middle" font-size="11" fill="currentColor">×</text>`;
    else if (f === 0) g += `<circle cx="${sx(i)}" cy="${y0 - 11}" r="3.6" fill="none" stroke="currentColor" stroke-width="1.3"/>`;
    else { const y = y0 + (f - base + 0.5) * fh; g += `<circle cx="${sx(i)}" cy="${y}" r="7" fill="#ffb23e" stroke="#1d1b17" stroke-width="1"/><text x="${sx(i)}" y="${y + 3.6}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d1b17">${fing[i] || ''}</text>`; }
  }
  return `<svg class="cdiag" width="${w}" height="${w * H / W}" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}

// ---------------- Mikrofon-hjælp ----------------
async function needMic(lowF) {
  try {
    if (!A.micOn()) applyInput(lowF);
    await A.startMic();
    if (A.input.lost) { A.input.lost = false; S.inputId = null; S.inputLabel = ''; save(); toast('Den valgte indgang blev ikke fundet – bruger telefonens egen'); }
    return true;
  }
  catch (e) {
    const html = `<div style="text-align:center;padding:8px 0 4px"><div style="width:56px;height:56px;margin:0 auto 10px;color:var(--yellow)">${I.mic}</div>
      <div class="serif" style="font-size:22px;font-weight:600">Takt skal bruge mikrofonen</div>
      <p class="mut">Appen lytter til dit instrument – gennem mikrofonen eller et kabel – for at kunne give feedback. Lyden gemmes eller sendes ingen steder.</p></div>
      <div class="row"><button class="btn" style="flex:1" id="mClose">Senere</button>${NATIVE && NATIVE.openSettings ? '<button class="btn pri" style="flex:1" id="mSet">Åbn indstillinger</button>' : '<button class="btn pri" style="flex:1" id="mRetry">Prøv igen</button>'}</div>`;
    openSheet(html);
    $('#mClose').onclick = closeSheet;
    if ($('#mSet')) $('#mSet').onclick = () => { closeSheet(); NATIVE.openSettings(); };
    if ($('#mRetry')) $('#mRetry').onclick = () => { closeSheet(); needMic(); };
    return false;
  }
}
const analyzeOpts = (instr, chroma) => { const x = M.INSTR[instr]; return { minF: x.minF, maxF: x.maxF, chroma, sens: S.sens, electric: !!x.electric, pluck: x.view === 'tab' }; };

// ---------------- Værktøj: stemmeapparat + metronom ----------------
function viewTool(v) {
  v.innerHTML = `<div class="row" style="margin-bottom:14px"><h1 class="title">Værktøj</h1></div>
    <div class="seg" id="tseg"><button data-s="tuner" class="${toolSeg === 'tuner' ? 'on' : ''}">Stemning</button><button data-s="metro" class="${toolSeg === 'metro' ? 'on' : ''}">Metronom</button><button data-s="chords" class="${toolSeg === 'chords' ? 'on' : ''}">Akkorder</button><button data-s="fret" class="${toolSeg === 'fret' ? 'on' : ''}">Gribebræt</button></div><div id="tbody" style="margin-top:18px"></div>`;
  v.querySelectorAll('#tseg button').forEach(b => b.onclick = () => { if (toolSeg !== b.dataset.s) { toolSeg = b.dataset.s; render(); } });
  if (toolSeg === 'chords') viewChords($('#tbody'), true); else if (toolSeg === 'fret') fretTool($('#tbody')); else (toolSeg === 'tuner' ? tuner : metronome)($('#tbody'));
}

// Jam: et lille band (trommer, bas og akkorder) i en løkke + skalaen på gribebrættet
const JAMS = [
  { id: 'bluesA', t: 'Blues i A', bpm: 88, ch: ['A7','A7','A7','A7','D7','D7','A7','A7','E7','D7','A7','E7'], sc: [9, 0, 2, 3, 4, 7], sn: 'A-mol pentatonisk + blå tone' },
  { id: 'rockE', t: 'Rock i E', bpm: 112, ch: ['E5','E5','G5','A5','E5','E5','D5','A5'], sc: [4, 7, 9, 11, 2], sn: 'E-mol pentatonisk' },
  { id: 'metalE', t: 'Metal i E', bpm: 126, ch: ['E5','E5','F5','E5','E5','E5','G5','F5'], sc: [4, 5, 7, 9, 11, 0, 2], sn: 'E frygisk (E F G A B C D) – mørkt og tungt' },
  { id: 'popG', t: 'Pop i G', bpm: 96, ch: ['G','D','Em','C'], sc: [7, 9, 11, 2, 4], sn: 'G-dur pentatonisk' },
  { id: 'balladeAm', t: 'Ballade i Am', bpm: 70, ch: ['Am','F','C','G'], sc: [9, 0, 2, 4, 7], sn: 'A-mol pentatonisk' },
];
document.addEventListener('visibilitychange', () => { if (document.hidden && typeof Jam !== 'undefined') Jam.stop(); });
const Jam = {
  on: false, timer: null, next: 0, k: 0, jam: null,
  start(j, instr) {
    A.ensureCtx(); this.stop(); this.jam = j; this.on = true; this.k = 0; this.next = A.ctx.currentTime + 0.15;
    const spb = 60 / j.bpm, kind = A.synthKind(instr) === 'egtr' && (j.id === 'popG' || j.id === 'balladeAm') ? 'eclean' : A.synthKind(instr);
    const tick = () => {
      while (this.on && this.next < A.ctx.currentTime + 0.2) {
        const k8 = this.k, t = this.next, beatIn = (k8 >> 1) % 4, bar = Math.floor(k8 / 8) % j.ch.length, c = j.ch[bar];
        A.drum('hat', t, k8 % 2 ? 0.55 : 0.9);
        if (k8 % 2 === 0) {
          if (beatIn === 0 || beatIn === 2) A.drum('kick', t); else A.drum('snare', t);
          const r = c.match(/^[A-G][#b]?/); let m = M.parse(r[0] + '2'); while (m < 40) m += 12; while (m > 51) m -= 12;
          A.play(beatIn === 2 ? m + 7 : m, t, spb * 0.9, 'bass', 0.5);
          if (beatIn === 0 || beatIn === 2) { try { A.strum(M.shapeNotes(c, 'guitar'), t, spb * 1.6, kind, 0.32); } catch (err) {} }
        }
        this.k++; this.next += spb / 2;
      }
    };
    tick(); this.timer = setInterval(tick, 25);
  },
  chordNow() { if (!this.on) return null; const j = this.jam, k8 = Math.max(0, this.k - Math.round((this.next - A.ctx.currentTime) / (30 / j.bpm))); return j.ch[Math.floor(k8 / 8) % j.ch.length]; },
  stop() { this.on = false; if (this.timer) clearInterval(this.timer); this.timer = null; },
};

// Gribebræt: spil en tone – se navnet og alle steder den ligger. Tryk på halsen for at høre en tone.
function fretTool(el) {
  const instr = S.instr, ins = M.INSTR[instr];
  if (ins.view !== 'tab') { el.innerHTML = '<p class="mut" style="text-align:center;margin-top:30px">Gribebrættet findes til guitar, elguitar, bas og ukulele.</p>'; return; }
  const ns = ins.strings.length, F = Math.min(ins.frets, 15), L = 46, FW = 46, T = 16, G = 28, W = L + F * FW + 12, H = T + (ns - 1) * G + 30;
  const Y = si => T + (ns - 1 - si) * G, CX = f => f === 0 ? L - 14 : L + (f - 0.5) * FW, pc = m => M.name(m).replace(/-?\d+$/, '');
  let g = `<rect x="${L}" y="${T - 10}" width="${F * FW}" height="${(ns - 1) * G + 20}" rx="6" fill="#2b1a12"/>`;
  for (const m of [3, 5, 7, 9, 15]) if (m <= F) g += `<circle cx="${CX(m)}" cy="${T + (ns - 1) * G / 2}" r="4" fill="#d9d4cb" opacity=".3"/>`;
  if (12 <= F) g += `<circle cx="${CX(12)}" cy="${T + (ns - 1) * G * 0.25}" r="4" fill="#d9d4cb" opacity=".3"/><circle cx="${CX(12)}" cy="${T + (ns - 1) * G * 0.75}" r="4" fill="#d9d4cb" opacity=".3"/>`;
  g += `<rect x="${L - 3}" y="${T - 10}" width="5" height="${(ns - 1) * G + 20}" fill="#eef0f3"/>`;
  for (let f = 1; f <= F; f++) g += `<rect x="${L + f * FW - 1}" y="${T - 10}" width="2" height="${(ns - 1) * G + 20}" fill="#a9adb4"/><text x="${CX(f)}" y="${H - 4}" text-anchor="middle" font-size="11" fill="#5f646c">${f}</text>`;
  for (let si = 0; si < ns; si++) g += `<rect x="${L}" y="${Y(si) - 0.5}" width="${F * FW}" height="${1 + (si < 3 ? (3 - si) * 0.6 : 0)}" fill="#dfe2e6"/><text x="4" y="${Y(si) + 4}" font-size="13" font-weight="700" fill="#c9ccd1" font-family="Barlow, sans-serif">${ns === 6 && si === 5 ? 'e' : esc(pc(ins.strings[si]))}</text>`;
  let hits = ''; for (let si = 0; si < ns; si++) for (let f = 0; f <= F; f++) hits += `<rect data-m="${ins.strings[si] + f}" x="${f === 0 ? 0 : L + (f - 1) * FW}" y="${Y(si) - G / 2}" width="${f === 0 ? L : FW}" height="${G}" fill="transparent"/>`;
  el.innerHTML = `<div class="card" style="padding:14px 16px;display:flex;align-items:center;gap:16px"><div class="tuner-note" id="fNote" style="font-size:84px;min-width:84px">–</div>
      <div><div style="font-weight:600" id="fInfo">Spil en tone</div><div class="mut small" id="fSub">Takt viser, hvad den hedder, og hvor den ligger på halsen</div></div></div>
    <div style="overflow-x:auto;margin:16px -18px 0;padding:0 18px"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block" font-family="Inter, sans-serif">${g}<g id="fDots"></g><g id="fHit">${hits}</g></svg></div>
    <div class="mut small" style="margin-top:10px"><span style="color:var(--amber);font-weight:700">●</span> præcis den tone &nbsp; <span style="color:#e6e1d8;font-weight:700">○</span> samme tone i en anden oktav · tryk på halsen for at høre en tone</div>
    ${['guitar', 'eguitar', 'bass'].includes(instr) ? `<div class="section-t">Find tonen</div><button class="hero" id="huntCard" style="display:block;width:100%;text-align:left;margin:0 0 4px;border-radius:16px"><div class="str" style="top:35%"></div><div class="str" style="top:55%"></div><div class="str" style="top:75%;height:2px"></div><div class="in" style="padding:14px 16px"><div style="flex:1"><div class="kick">Gribebræt-spil</div><div class="disp" style="font-size:24px;line-height:1.05;margin-top:2px">Find C på A-strengen</div><div class="small" style="color:#c9ccd1">Find så mange toner som muligt på et minut</div></div><span class="go" style="width:46px;height:46px">${I.play}</span></div></button>` : ''}
    <div class="section-t">Jam</div>
    <div class="card" style="padding:14px"><div class="small" style="color:#c9ccd1;line-height:1.5;margin-bottom:10px">Takt spiller trommer, bas og akkorder. Improvisér med tonerne fra skalaen – de vises som ringe på halsen. Brug høretelefoner, så Takt kan høre dig.</div>
      <div class="chips" id="jSel">${JAMS.map(j => `<button class="chip" data-j="${j.id}">${esc(j.t)}</button>`).join('')}</div>
      <div class="row" style="margin-top:12px"><div style="flex:1"><div style="font-weight:600" id="jName">Vælg et band</div><div class="mut small" id="jInfo">&nbsp;</div></div><button class="btn" id="jGo" style="padding:10px 16px">${I.play}Start</button></div></div>
    <p class="mut small" id="fMic" style="margin-top:14px"></p>`;
  let jamSel = null, scaleG = '';
  const drawScale = () => {
    scaleG = '';
    if (jamSel) for (let si = 0; si < ns; si++) for (let f = 0; f <= F; f++) { const mm = ins.strings[si] + f; if (jamSel.sc.includes(((mm % 12) + 12) % 12)) scaleG += `<circle cx="${CX(f)}" cy="${Y(si)}" r="9" fill="none" stroke="${((mm % 12) + 12) % 12 === jamSel.sc[0] ? '#ffb23e' : 'rgba(230,225,216,.55)'}" stroke-width="2"/>`; }
    $('#fDots').innerHTML = scaleG;
  };
  const show = (m, src) => {
    $('#fNote').textContent = pc(m); $('#fInfo').textContent = M.name(m) + (src ? ' · ' + src : '');
    const pos = []; let d = '';
    for (let si = 0; si < ns; si++) for (let f = 0; f <= F; f++) {
      const mm = ins.strings[si] + f, x = CX(f), y = Y(si);
      if (mm === m) { pos.push((ns === 6 && si === 5 ? 'e' : pc(ins.strings[si])) + (f ? ' ' + f : ' løs')); d += `<circle cx="${x}" cy="${y}" r="11" fill="#ffb23e"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0a0a0b">${esc(pc(m))}</text>`; }
      else if ((mm - m) % 12 === 0) d += `<circle cx="${x}" cy="${y}" r="8" fill="#070707" stroke="#e6e1d8" stroke-width="2"/>`;
    }
    $('#fDots').innerHTML = scaleG + d; $('#fSub').textContent = jamSel ? (jamSel.sc.includes(((m % 12) + 12) % 12) ? 'I skalaen ✓' : 'Uden for skalaen – prøv en ring') + (Jam.on && Jam.chordNow() ? ' · akkord: ' + M.chordLabel(Jam.chordNow()) : '') : pos.length ? 'Ligger på: ' + pos.join(' · ') : 'Uden for halsen her';
  };
  el.querySelectorAll('#jSel button').forEach(b => b.onclick = () => { jamSel = JAMS.find(j => j.id === b.dataset.j); el.querySelectorAll('#jSel button').forEach(x => x.classList.toggle('on', x === b)); $('#jName').textContent = jamSel.t + ' · ' + jamSel.bpm + ' BPM'; $('#jInfo').textContent = 'Skala: ' + jamSel.sn + ' · akkorder: ' + [...new Set(jamSel.ch)].map(M.chordLabel).join(' ') + ' · ringene på halsen er skalaen, den ravgule er grundtonen'; drawScale(); if (Jam.on) Jam.start(jamSel, instr); });
  $('#jGo').onclick = () => { if (Jam.on) { Jam.stop(); $('#jGo').innerHTML = I.play + 'Start'; return; } if (!jamSel) { toast('Vælg et band først'); return; } Jam.start(jamSel, instr); $('#jGo').innerHTML = I.pause + 'Stop'; };
  el.querySelectorAll('#fHit rect').forEach(r => r.onclick = () => { const m = +r.dataset.m; A.play(m, 0, 1.4, A.synthKind(instr)); show(m, 'trykket'); hold = performance.now() + 1500; });
  let raf = 0, alive = true, last = null, same = 0, hold = 0;
  leaveView = () => { alive = false; cancelAnimationFrame(raf); A.stopMic(); keepAwake(false); Jam.stop(); };
  if ($('#huntCard')) $('#huntCard').onclick = () => { Jam.stop(); huntPick(instr); };
  (async () => {
    if (!(await needMic(ins.minF)) || !alive) { $('#fMic').textContent = 'Mikrofonen er ikke tilgængelig – tryk på halsen for at høre tonerne.'; return; }
    keepAwake(true);
    $('#fMic').textContent = (isCable(A.input.label) ? 'Kabel: ' : 'Lytter via ') + (A.input.label || 'mikrofonen');
    const o = analyzeOpts(instr, false);
    const loop = () => {
      if (!alive) return; raf = requestAnimationFrame(loop);
      if (huntOn) return; // spillet "Find tonen" lytter selv
      const r = A.analyze(o); if (!r) return;
      const p = r.npitch != null ? r.npitch : r.pitch; if (p == null) return;
      const m = Math.round(p); same = m === last ? same + 1 : 0; last = m;
      if (same === 3 && performance.now() > hold && m >= ins.strings[0] - 1 && m <= ins.strings[ns - 1] + F + 1) show(m, 'hørt');
    };
    loop();
  })();
}

// Hold takten: Takt tæller fire slag for – så holder du selv tempoet i to takter uden klik. Fire runder.
const PULSE_BPM = [70, 90, 110], PULSE_ROUNDS = 4, PULSE_BEATS = 8;
let pulseOn = false, pulseDbg = null;
function pulseScore(errs) { return Math.round(errs.reduce((a, e) => a + (e == null ? 0 : Math.abs(e) <= 0.035 ? 100 : Math.abs(e) <= 0.07 ? 75 : Math.abs(e) <= 0.11 ? 40 : 0), 0) / errs.length); }
function pulseGame(instr) {
  const ins = M.INSTR[instr]; let bpm = PULSE_BPM.includes(S.pulseBpm) ? S.pulseBpm : 90, sub = S.pulseSub === 2 ? 2 : 1;
  let alive = true, raf = 0, phase = 'idle', snap = null, ons = [], base = 0, spb = 0.5, cur = -1, clicked = -1, res = [], t0 = 0;
  pulseOn = true;
  const key = () => instr + ':' + bpm + (sub === 2 ? 'e' : ''), rec = () => (S.pulse || {})[key()], N = () => PULSE_BEATS * sub, step = () => spb / sub;
  const dots = errs => errs.map(e => `<span style="width:${sub === 2 ? 11 : 16}px;height:${sub === 2 ? 11 : 16}px;border-radius:50%;background:${e == null ? 'rgba(255,255,255,.12)' : Math.abs(e) <= 0.035 ? 'var(--ok)' : Math.abs(e) <= 0.07 ? 'var(--amber)' : 'var(--bad)'}"></span>`).join('');
  const rLen = () => (4 + PULSE_BEATS + 3) * spb, rStart = r => base + r * rLen(), bT = (r, b) => rStart(r) + 4 * spb + b * step();
  openSheet(`<div class="row"><div style="flex:1"><div class="kick">Hold takten</div></div><div style="text-align:right"><div class="mut small">Rekord</div><div class="disp" style="font-size:26px" id="pRec">${rec() ? rec().best + ' %' : '–'}</div></div></div>
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 28px">
    <div style="flex:1 1 240px"><p class="mut small" style="margin:4px 0 10px">Takt tæller fire slag for. Spil så dæmpede slag (eller toner) i to takter – på hvert slag eller hver ottendedel – uden klik. Fire runder. Hvor præcist holder du takten?</p>
    <div class="chips" id="pB">${PULSE_BPM.map(b => `<button class="chip ${b === bpm ? 'on' : ''}" data-b="${b}">${b} BPM</button>`).join('')}</div>
    <div class="chips" id="pSub" style="margin-top:8px"><button class="chip ${sub === 1 ? 'on' : ''}" data-s="1">♩ Fjerdedele</button><button class="chip ${sub === 2 ? 'on' : ''}" data-s="2">♪ Ottendedele</button></div></div>
    <div style="flex:1 1 240px;text-align:center;margin:12px 0 4px"><div class="disp" style="font-size:clamp(56px,20vh,96px);line-height:.95;color:var(--amber);text-transform:none" id="pN">♩</div><div style="font-size:20px;font-weight:600" id="pS">Klar?</div>
      <div class="row" id="pDots" style="justify-content:center;gap:8px;margin-top:12px;min-height:16px">${dots(Array(N()).fill(null))}</div>
      <div class="mut small" style="text-align:center;min-height:20px;margin-top:8px" id="pR"></div>
      <div style="text-align:center;font-weight:600;min-height:24px;margin-top:2px" id="pMsg"></div></div></div>
    <div class="row sheetbar"><button class="btn pri" style="flex:1" id="pGo">${I.play}Start</button></div>`, () => { alive = false; pulseOn = false; pulseDbg = null; cancelAnimationFrame(raf); A.stopMic(); keepAwake(false); if (phase === 'done' && (tab === 'tool' || tab === 'me')) render(); });
  $('#sheet').querySelectorAll('#pB [data-b]').forEach(b => b.onclick = () => { if (phase === 'run') return; bpm = +b.dataset.b; S.pulseBpm = bpm; save(); $('#sheet').querySelectorAll('#pB [data-b]').forEach(x => x.classList.toggle('on', x === b)); $('#pRec').textContent = rec() ? rec().best + ' %' : '–'; });
  $('#sheet').querySelectorAll('#pSub [data-s]').forEach(b => b.onclick = () => { if (phase === 'run') return; sub = +b.dataset.s; S.pulseSub = sub; save(); $('#sheet').querySelectorAll('#pSub [data-s]').forEach(x => x.classList.toggle('on', x === b)); $('#pRec').textContent = rec() ? rec().best + ' %' : '–'; $('#pDots').innerHTML = dots(Array(N()).fill(null)); });
  const judge = r => {
    const errs = [], fit = [];
    for (let b = 0; b < N(); b++) { const exp = bT(r, b); let best = null; for (const o of ons) if (Math.abs(o - exp) <= 0.45 * step() && (best == null || Math.abs(o - exp) < Math.abs(best))) best = o - exp; errs.push(best); if (best != null) fit.push([b, exp + best]); }
    // tempo: spillede du præcis ét slag pr. slag, regnes perioden ud fra rækkefølgen – så fanges også et tempo, der løber helt væk
    const win = ons.filter(o => o >= bT(r, 0) - 0.45 * step() && o <= bT(r, N() - 1) + 0.9 * step()).sort((x, y) => x - y);
    if (win.length === N()) { fit.length = 0; win.forEach((o, i) => fit.push([i, o])); }
    let per = null; if (fit.length >= 4) { const n = fit.length, mx = fit.reduce((a, p) => a + p[0], 0) / n, my = fit.reduce((a, p) => a + p[1], 0) / n; let sxy = 0, sxx = 0; for (const [x, y] of fit) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; } per = sxx ? sxy / sxx : null; }
    return { errs, per };
  };
  // fast forskydning (typisk forkert indstillet forsinkelse) trækkes fra – det er stabiliteten, der tæller
  const offOf = () => { const a = res.flatMap(r => r.errs).filter(e => e != null).sort((x, y) => x - y); return a.length ? Math.max(-0.15, Math.min(0.15, a[a.length >> 1])) : 0; };
  const sc = (r, off) => pulseScore(r.errs.map(e => e == null ? null : e - off));
  const finish = () => {
    phase = 'done'; cancelAnimationFrame(raf); A.stopMic(); keepAwake(false);
    Game.addTime({ activeSec: Math.round((performance.now() - t0) / 1000) });
    const off = offOf(); for (const r of res) r.score = sc(r, off);
    const tot = Math.round(res.reduce((a, r) => a + r.score, 0) / res.length);
    { const g = dailyGame(instr); if (g && g[0] === 'pulse' && +g[1] === bpm && sub === 1) { const D = dailyState(); if (!D.game) D.game = {}; D.game[instr] = Math.max(D.game[instr] || 0, tot); } }
    if (!S.pulse) S.pulse = {}; const o = S.pulse[key()] || (S.pulse[key()] = { best: 0, hist: [] }), nb = tot > o.best;
    o.hist = (o.hist || []).concat(tot).slice(-10); if (nb) o.best = tot; save(); haptic(nb ? 60 : 20); newBadges(snap);
    const pers = res.map(r => r.per).filter(x => x != null), played = pers.length ? 60 / (sub * pers.reduce((a, b) => a + b, 0) / pers.length) : null;
    const all = res.flatMap(r => r.errs).filter(e => e != null);
    const miss = res.reduce((a, r) => a + r.errs.filter(e => e == null).length, 0);
    const tips = [];
    if (miss > PULSE_ROUNDS * N() / 2) tips.push('Takt hørte kun ' + (PULSE_ROUNDS * N() - miss) + ' af ' + PULSE_ROUNDS * N() + ' slag – slå lidt hårdere');
    else if (played && played > bpm * 1.03) tips.push('Du skynder dig lidt – ca. ' + Math.round(played) + ' BPM i stedet for ' + bpm);
    else if (played && played < bpm * 0.97) tips.push('Du sakker lidt bagud – ca. ' + Math.round(played) + ' BPM i stedet for ' + bpm);
    else if (all.length) tips.push(tot >= 85 ? 'Stabilt tempo – flot' : 'Tempoet holder – nu skal hvert slag sidde mere præcist');
    $('#pRec').textContent = o.best + ' %'; $('#pN').textContent = tot + ' %'; $('#pS').textContent = tot >= 85 ? 'Som et metronom!' : tot >= 65 ? 'Fin fornemmelse for takten' : 'Tæl med i hovedet: 1-2-3-4';
    $('#pR').textContent = res.map((r, i) => 'Runde ' + (i + 1) + ': ' + r.score + ' %').join(' · ');
    $('#pMsg').textContent = (nb && tot ? 'Ny rekord! ' : '') + tips.join(' · ');
    $('#pGo').innerHTML = I.restart + 'Igen'; $('#pGo').disabled = false;
  };
  const loop = () => {
    if (!alive || phase !== 'run') return; raf = requestAnimationFrame(loop);
    const r = A.analyze(analyzeOpts(instr, false)); if (r) for (const o of r.onsets) ons.push(o - S.latency / 1000);
    const now = A.ctx.currentTime;
    const ri = Math.floor((now - base) / rLen());
    if (ri !== cur && ri >= 0 && ri < PULSE_ROUNDS) { cur = ri; $('#pR').textContent = 'Runde ' + (ri + 1) + ' af ' + PULSE_ROUNDS; }
    for (let r = Math.max(0, clicked + 1); r < PULSE_ROUNDS && rStart(r) - now < 0.25; r++) { for (let k = 0; k < 4; k++) A.click(rStart(r) + k * spb, k === 0, 0.55); clicked = r; }
    if (cur >= 0 && cur < PULSE_ROUNDS) {
      const rel = (now - rStart(cur)) / spb;
      if (rel < 4) { $('#pN').textContent = Math.max(1, Math.floor(rel) + 1); $('#pS').textContent = 'Lyt og tæl med'; }
      else if (rel < 4 + PULSE_BEATS) { $('#pN').textContent = '♩'; $('#pS').textContent = 'Hold takten'; }
      else if (cur < PULSE_ROUNDS - 1) { $('#pN').textContent = '…'; $('#pS').textContent = 'Næste runde'; }
    }
    if (res.length < PULSE_ROUNDS && now > bT(res.length, N() - 1) + 0.5 * step()) {
      const j = judge(res.length); res.push(j); const off = offOf(); $('#pDots').innerHTML = dots(j.errs.map(e => e == null ? null : e - off)); $('#pMsg').textContent = 'Runde ' + res.length + ': ' + sc(j, off) + ' %';
      if (res.length === PULSE_ROUNDS) { finish(); return; }
    }
  };
  $('#pGo').onclick = async () => {
    if (phase === 'run') return;
    if (!(await needMic(ins.minF)) || !alive) return;
    keepAwake(true); A.ensureCtx(); snap = badgeSnap(); ons = []; res = []; cur = -1; clicked = -1; spb = 60 / bpm; t0 = performance.now();
    base = A.ctx.currentTime + 0.6; pulseDbg = { base, spb, rounds: PULSE_ROUNDS, beats: N(), step: step(), rLen: rLen() };
    $('#pGo').disabled = true; $('#pMsg').textContent = ''; $('#pR').textContent = ''; $('#pDots').innerHTML = dots(Array(N()).fill(null)); phase = 'run'; loop();
  };
}

// Find tonen: Takt beder om en tone på en bestemt streng – spil den så hurtigt du kan. Et minut, så mange som muligt.
let huntOn = false;
const HUNT = [['open', 'Løse strenge', 'Lær strengenes navne: E A D G B e'], ['low', 'E- og A-strengen', 'Stamtonerne – grundtonerne til powerakkorder'], ['all', 'Alle strenge', 'Stamtonerne på hele halsen op til 12. bånd'], ['sharp', 'Alle toner', 'Også # – for den, der vil kunne det hele']];
function huntPick(instr) {
  const rec = S.hunt || {};
  openSheet(`<div class="disp" style="font-size:30px;line-height:1">Find tonen</div>
    <p class="mut small" style="margin:6px 0 14px">Takt skriver en tone og en streng. Find den, og spil den – så kommer den næste. Hvor mange når du på et minut?</p>
    <div class="card list">${HUNT.map(([k, t, d]) => { const r = rec[instr + ':' + k]; return `<div class="item" data-h="${k}"><div style="flex:1"><div class="tt">${t}</div><div class="st">${d}${r ? ' · rekord ' + r.best : ''}</div></div><span class="mut">›</span></div>`; }).join('')}</div>`);
  $('#sheet').querySelectorAll('[data-h]').forEach(el => el.onclick = () => noteHunt(instr, el.dataset.h));
}
function noteHunt(instr, mode) {
  const ins = M.INSTR[instr], ns = ins.strings.length, key = instr + ':' + mode, rec = (S.hunt || {})[key];
  const strs = mode === 'low' ? [0, 1] : [...Array(ns).keys()], sn = si => (ns === 6 && si === ns - 1) ? 'e' : M.name(ins.strings[si]).replace(/-?\d+$/, '');
  let alive = true, raf = 0, phase = 'idle', t0 = 0, count = 0, tgt = null, run = 0, tgtT = 0, snap = null;
  huntOn = true;
  const pick = () => { let n; do { const si = strs[Math.floor(Math.random() * strs.length)], f = mode === 'open' ? 0 : Math.floor(Math.random() * 12), m = ins.strings[si] + f; n = { si, f, m }; }
    while ((mode !== 'sharp' && mode !== 'open' && M.pcName(n.m).includes('#')) || (tgt && (mode === 'open' ? tgt.si === n.si : tgt.m % 12 === n.m % 12))); tgt = n; tgtT = performance.now();
    if (mode === 'open') { $('#hN').textContent = sn(tgt.si); $('#hS').textContent = 'løs streng'; } else { $('#hN').textContent = M.pcName(tgt.m); $('#hS').textContent = 'på ' + sn(tgt.si) + '-strengen'; } $('#hHint').textContent = ''; };
  const ok = m => { if (mode === 'open') return Math.abs(m - tgt.m) < 0.45 || Math.abs(m - tgt.m - 12) < 0.45; const pc = ((tgt.m % 12) + 12) % 12; for (let f = 0; f <= 12; f++) { const x = ins.strings[tgt.si] + f; if (x % 12 === pc && Math.abs(m - x) < 0.45) return true; } return false; };
  openSheet(`<div class="row"><div style="flex:1"><div class="kick">Find tonen · ${HUNT.find(h => h[0] === mode)[1]}</div></div><div style="text-align:right"><div class="mut small">Rekord</div><div class="disp" style="font-size:26px" id="hRec">${rec ? rec.best : '–'}</div></div></div>
    <div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 28px">
    <div style="text-align:center;margin:18px 0 6px;flex:1 1 200px;max-width:340px"><div class="disp" style="font-size:110px;line-height:.95;color:var(--amber);text-transform:none" id="hN">?</div><div style="font-size:20px;font-weight:600" id="hS">Klar?</div><div class="mut small" style="min-height:20px;margin-top:6px" id="hHint"></div></div>
    <div style="display:flex;justify-content:space-around;align-items:flex-end;margin:10px 0 6px;flex:1 1 190px;max-width:340px"><div style="text-align:center"><div class="disp" style="font-size:54px;line-height:1" id="hC">0</div><div class="mut small">fundet</div></div><div style="text-align:center"><div class="disp" style="font-size:54px;line-height:1" id="hT">60</div><div class="mut small">sekunder</div></div></div></div>
    <div style="text-align:center;font-weight:600;min-height:24px" id="hMsg"></div>
    <div class="row sheetbar"><button class="btn pri" style="flex:1" id="hGo">${I.play}Start</button></div>`, () => { alive = false; huntOn = false; cancelAnimationFrame(raf); if (!(tab === 'tool' && toolSeg === 'fret')) { A.stopMic(); keepAwake(false); } if (phase === 'done' && (tab === 'ov' || tab === 'me')) render(); });
  const finish = () => {
    phase = 'done'; cancelAnimationFrame(raf);
    Game.addTime({ activeSec: 60 });
    { const g = dailyGame(instr); if (g && g[0] === 'hunt' && g[1] === mode) { const D = dailyState(); if (!D.game) D.game = {}; D.game[instr] = Math.max(D.game[instr] || 0, count); } }
    if (!S.hunt) S.hunt = {}; const o = S.hunt[key] || (S.hunt[key] = { best: 0, hist: [] }), nb = count > o.best;
    o.hist = (o.hist || []).concat(count).slice(-10); if (nb) o.best = count; save(); haptic(nb ? 60 : 20); newBadges(snap);
    $('#hRec').textContent = o.best; $('#hN').textContent = count; $('#hS').textContent = count === 1 ? 'tone fundet' : 'toner fundet';
    $('#hHint').textContent = ''; $('#hMsg').textContent = (nb && count ? 'Ny rekord! ' : '') + (count >= 25 ? 'Du kender halsen!' : count >= 12 ? 'Godt – det sidder mere og mere' : 'Bliv ved – hver dag gør en forskel');
    $('#hGo').innerHTML = I.restart + 'Igen'; $('#hGo').disabled = false;
  };
  const loop = () => {
    if (!alive || phase !== 'run') return; raf = requestAnimationFrame(loop);
    const now = performance.now(), left = Math.max(0, 60 - (now - t0) / 1000); $('#hT').textContent = Math.ceil(left);
    if (left <= 0) { finish(); return; }
    if (now - tgtT > 7000 && !$('#hHint').textContent) $('#hHint').textContent = 'Tip: ' + (mode === 'open' ? (ns - tgt.si) + '. streng' + (tgt.si === 0 ? ' – den tykkeste' : tgt.si === ns - 1 ? ' – den tyndeste' : ' (1. er den tyndeste)') : tgt.f === 0 ? 'løs streng' : tgt.f + '. bånd');
    const r = A.analyze(analyzeOpts(instr, false)); if (!r) return;
    const p = r.npitch != null ? r.npitch : r.pitch;
    if (p != null && ok(p)) { if (++run >= 3) { count++; run = 0; $('#hC').textContent = count; $('#hMsg').textContent = '✓ ' + M.pcName(tgt.m); haptic(12); pick(); } } else run = 0;
  };
  $('#hGo').onclick = async () => {
    if (phase === 'count' || phase === 'run') return;
    if (!(await needMic(ins.minF)) || !alive) return;
    keepAwake(true); count = 0; tgt = null; run = 0; snap = badgeSnap(); $('#hC').textContent = '0'; $('#hT').textContent = '60'; $('#hMsg').textContent = ''; $('#hGo').disabled = true; phase = 'count';
    for (const n of [3, 2, 1]) { if (!alive) return; $('#hN').textContent = n; $('#hS').textContent = 'Gør dig klar'; A.ensureCtx(); A.click(A.ctx.currentTime + 0.02, n === 1, 0.5); await new Promise(r => setTimeout(r, 700)); }
    if (!alive) return; phase = 'run'; t0 = performance.now(); pick(); loop();
  };
}

function tuner(el) {
  const instr = S.instr; const ins = M.INSTR[instr];
  const tun = M.tunings(instr), tk = M.shapeKey(instr), ti = tun ? Math.min(tun.length - 1, S.tuning[tk] || 0) : 0;
  const strings = tun ? tun[ti][1].slice() : ins.strings ? ins.strings.slice() : null;
  const lowF = strings ? M.freq(Math.min(...strings)) * 0.88 : ins.minF;
  const tOpts = Object.assign(analyzeOpts(instr, false), { minF: Math.min(ins.minF, lowF) });
  let target = 'auto', raf = 0, sm = null, inTuneSince = 0, alive = true, lastSeen = 0;
  el.innerHTML = `${tun ? `<div class="row" style="justify-content:center;margin-bottom:12px"><button class="chip" id="tTun">Stemning: ${esc(tun[ti][0])} ▾</button></div>` : ''}
    <div class="chips" id="tStr" style="justify-content:center;gap:6px">${strings ? `<button class="chip on" data-t="auto">Auto</button>` + strings.map((m, i) => `<button class="chip" data-t="${m}" style="min-width:40px;padding-left:0;padding-right:0;text-align:center;justify-content:center;font-family:Barlow,sans-serif;font-weight:700;font-size:17px">${strings.length === 6 && i === 5 && M.name(m).startsWith('E') ? 'e' : M.name(m).replace(/-?\d+$/, '')}</button>`).join('') : `<span class="mut small">Kromatisk stemmeapparat</span>`}</div>
    <div class="postit tape" id="tCard" style="background:var(--white);margin:26px 6px 0;padding-top:22px;transition:background .25s">
      <svg viewBox="0 0 300 150" width="100%" style="display:block">
        <path d="M30 140 A120 120 0 0 1 270 140" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="14" stroke-linecap="round"/>
        <path d="M137.5 21 A120 120 0 0 1 162.5 21" fill="none" stroke="#8fd694" stroke-width="14"/>
        ${[-50,-25,0,25,50].map(c => { const a = (c / 50) * 75 * Math.PI / 180; return `<text x="${150 + 100 * Math.sin(a)}" y="${146 - 100 * Math.cos(a)}" text-anchor="middle" font-size="11" fill="#9aa0a8">${c > 0 ? '+' + c : c}</text>`; }).join('')}
        <g id="tNeedle" style="transition: transform .08s linear; transform-origin:150px 140px"><line x1="150" y1="140" x2="150" y2="32" stroke="#ffb23e" stroke-width="3.5" stroke-linecap="round"/></g>
        <circle cx="150" cy="140" r="8" fill="#ffb23e"/>
      </svg>
      <div class="tuner-note" id="tNote" style="margin-top:-6px">–</div>
      <div style="text-align:center;font-weight:600" id="tHint">Spil en streng</div>
      <div style="text-align:center;color:var(--mut);font-size:13px;margin-top:2px" id="tHz">&nbsp;</div>
    </div>
    <div class="row" style="margin-top:22px;justify-content:center"><button class="btn" id="tRef">${I.ear}Referencetone</button></div>
    <p class="mut small" style="text-align:center;margin-top:16px" id="tMicInfo"></p>`;
  const setNeedle = c => { $('#tNeedle').style.transform = `rotate(${Math.max(-50, Math.min(50, c)) / 50 * 75}deg)`; };
  setNeedle(0);
  if (tun) $('#tTun').onclick = () => {
    openSheet(`<div class="serif" style="font-size:22px;font-weight:600;margin-bottom:10px">Stemning</div><div class="card list">${tun.map((t, i) => `<div class="item" data-t="${i}"><div style="flex:1"><div class="tt">${esc(t[0])}</div><div class="st">${t[1].map(m => M.name(m).replace(/-?\d+$/, '')).join(' ')}</div></div>${i === ti ? I.check.replace('<svg', '<svg width="20" height="20"') : ''}</div>`).join('')}</div>
      <p class="mut small" style="margin:12px 0 0">Øvelserne i Takt bruger standardstemning.</p>`);
    $('#sheet').querySelectorAll('[data-t]').forEach(x => x.onclick = () => { S.tuning[tk] = +x.dataset.t; save(); closeSheet(); render(); });
  };
  if (strings) el.querySelectorAll('#tStr button').forEach(b => b.onclick = () => { target = b.dataset.t; el.querySelectorAll('#tStr button').forEach(x => x.classList.toggle('on', x === b)); if (target !== 'auto') A.play(+target, 0, 1.6, A.synthKind(instr)); });
  $('#tRef').onclick = () => { const m = target !== 'auto' ? +target : (sm != null ? Math.round(sm) : (strings ? strings[0] : 69)); A.tone(m, 2.2, 'triangle'); };
  leaveView = () => { alive = false; cancelAnimationFrame(raf); A.stopMic(); keepAwake(false); save(); };
  (async () => {
    if (!(await needMic(lowF)) || !alive) { $('#tMicInfo').textContent = 'Mikrofonen er ikke tilgængelig.'; return; }
    keepAwake(true);
    $('#tMicInfo').textContent = (isCable(A.input.label) ? 'Kabel: ' : 'Lytter via ') + (A.input.label || 'mikrofonen') + (humOn() ? ' · brumfilter' : '');
    const loop = () => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const r = A.analyze(tOpts); if (!r) return;
      const now = performance.now();
      if (r.pitch == null) {
        if (now - lastSeen > 900) { $('#tHint').textContent = strings ? 'Spil en streng' : 'Spil eller syng en tone'; $('#tCard').classList.remove('ok'); sm = null; }
        return;
      }
      lastSeen = now;
      if (sm == null || Math.abs(r.pitch - sm) > 0.7) sm = r.pitch; else sm = sm * 0.8 + r.pitch * 0.2;
      let ref;
      if (target !== 'auto') { ref = +target; while (sm - ref > 6) ref += 12; while (ref - sm > 6) ref -= 12; }
      else if (strings) { ref = strings.reduce((a, b) => Math.abs(b - sm) < Math.abs(a - sm) ? b : a); if (Math.abs(ref - sm) > 2.5) ref = Math.round(sm); }
      else ref = Math.round(sm);
      const cents = (sm - ref) * 100;
      setNeedle(cents);
      $('#tNote').textContent = M.name(ref).replace(/-?\d+$/, '');
      $('#tHz').textContent = M.freq(sm).toFixed(1) + ' Hz · ' + (cents >= 0 ? '+' : '') + cents.toFixed(0) + ' cent · ' + M.name(ref);
      if (Math.abs(cents) <= 5) { if (!inTuneSince) inTuneSince = now; if (now - inTuneSince > 500) { $('#tHint').textContent = 'Stemt ✓'; $('#tCard').classList.add('ok'); S.lastTune = Date.now(); if (now - inTuneSince < 540) haptic(20); } else $('#tHint').textContent = 'Næsten…'; }
      else { inTuneSince = 0; $('#tCard').classList.remove('ok'); $('#tHint').textContent = cents < 0 ? (strings ? 'For dyb – stram strengen' : 'For dyb') : (strings ? 'For høj – løsn strengen' : 'For høj'); }
    };
    loop();
  })();
}

function metronome(el) {
  let bpm = A.metro.bpm || 90, beats = A.metro.beats || 4, taps = [], trainer = false, trainTop = 0, bars = 0;
  A.metro.accent = S.accent !== false; A.metro.drums = !!S.mDrums;
  const draw = () => {
    el.innerHTML = `<div class="postit tape" style="background:var(--blue);margin:8px 6px 0;text-align:center;padding-top:24px">
      <div class="ps">Slag pr. minut</div>
      <div class="row" style="justify-content:center;gap:18px"><button class="btn dark" id="mM" style="width:52px;height:52px;padding:0;font-size:26px">−</button>
      <div class="hand" style="font-size:96px;line-height:.9;min-width:150px" id="mB">${bpm}</div>
      <button class="btn dark" id="mP" style="width:52px;height:52px;padding:0;font-size:26px">+</button></div>
      <input type="range" min="30" max="240" value="${bpm}" id="mR" style="margin-top:10px">
      <div class="row" id="mDots" style="justify-content:center;gap:10px;margin-top:14px">${Array.from({ length: beats }, (_, i) => `<span style="width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.08)"></span>`).join('')}</div>
    </div>
    <div style="margin:22px 0 8px;font-weight:600">Taktart</div>
    <div class="chips" id="mBeats">${[2,3,4,6].map(b => `<button class="chip ${b === beats ? 'on' : ''}" data-b="${b}">${b}/4</button>`).join('')}</div>
    <div class="row" style="margin-top:18px"><div style="flex:1"><div style="font-weight:600">Fremhæv 1-slaget</div><div class="mut small">Højere klik på første slag i takten</div></div><button class="toggle ${S.accent !== false ? 'on' : ''}" id="mAcc"></button></div>
    <div class="row" style="margin-top:14px"><div style="flex:1"><div style="font-weight:600">Trommebeat</div><div class="mut small">Et rockbeat i stedet for klik – jam dine riffs til det</div></div><button class="toggle ${S.mDrums ? 'on' : ''}" id="mDrm"></button></div>
    <div class="row" style="margin-top:14px"><div style="flex:1"><div style="font-weight:600">Tempotræner</div><div class="mut small" id="mTrS">${trainer ? '+5 BPM for hver 4. takt – op til ' + trainTop : 'Skruer langsomt tempoet op, mens du øver'}</div></div><button class="toggle ${trainer ? 'on' : ''}" id="mTr"></button></div>
    <div class="row" style="margin-top:22px"><button class="btn" style="flex:1" id="mTap">Tap tempo</button><button class="btn pri" style="flex:1.4" id="mGo">${A.metro.on ? I.pause + 'Stop' : I.play + 'Start'}</button></div>
    ${S.instr !== 'voice' ? `<div class="section-t" style="margin-top:22px">Minut-spil</div><button class="hero" id="pulseCard" style="display:block;width:100%;text-align:left;margin:0 0 4px;border-radius:16px"><div class="str" style="top:35%"></div><div class="str" style="top:55%"></div><div class="str" style="top:75%;height:2px"></div><div class="in" style="padding:14px 16px"><div style="flex:1"><div class="kick">Rytme-spil</div><div class="disp" style="font-size:24px;line-height:1.05;margin-top:2px">Hold takten</div><div class="small" style="color:#c9ccd1">Takt tæller for – så holder du tempoet selv${(() => { const r = (S.pulse || {})[S.instr + ':' + (S.pulseBpm || 90) + (S.pulseSub === 2 ? 'e' : '')]; return r ? ' · rekord ' + r.best + ' %' : ''; })()}</div></div><span class="go" style="width:46px;height:46px">${I.play}</span></div></button>` : ''}`;
    const setB = b => { bpm = Math.max(30, Math.min(240, Math.round(b))); $('#mB').textContent = bpm; $('#mR').value = bpm; A.metroSet(bpm); };
    $('#mM').onclick = () => setB(bpm - 1); $('#mP').onclick = () => setB(bpm + 1);
    $('#mR').oninput = e => setB(+e.target.value);
    el.querySelectorAll('#mBeats button').forEach(b => b.onclick = () => { beats = +b.dataset.b; A.metroSet(bpm, beats); draw(); });
    $('#mTap').onclick = () => { const t = performance.now(); taps = taps.filter(x => t - x < 2500); taps.push(t); if (taps.length >= 2) { const d = (taps[taps.length - 1] - taps[0]) / (taps.length - 1); setB(60000 / d); } };
    $('#mGo').onclick = () => { if (A.metro.on) { A.metroStop(); keepAwake(false); } else { bars = 0; A.metroStart(bpm, beats, onBeat); keepAwake(true); } draw(); };
    if ($('#pulseCard')) $('#pulseCard').onclick = () => { if (A.metro.on) { A.metroStop(); keepAwake(false); } pulseGame(S.instr); };
    $('#mAcc').onclick = ev => { S.accent = S.accent === false; ev.currentTarget.classList.toggle('on', S.accent); A.metro.accent = S.accent; save(); };
    $('#mDrm').onclick = ev => { S.mDrums = !S.mDrums; ev.currentTarget.classList.toggle('on', S.mDrums); A.metro.drums = S.mDrums; save(); };
    $('#mTr').onclick = () => { trainer = !trainer; trainTop = Math.min(240, bpm + 40); bars = 0; draw(); };
    trainStep = () => { if (!trainer || !A.metro.on) return; if (bars++ && bars % 4 === 1) { if (bpm + 5 <= trainTop) setB(bpm + 5); else { trainer = false; draw(); toast('Toptempo nået – ' + bpm + ' BPM'); } } };
  };
  let trainStep = () => {};
  const onBeat = b => { if (b === 0) trainStep(); const d = el.querySelectorAll('#mDots span'); d.forEach((s, i) => { s.style.background = i === b ? (b === 0 ? '#ffb23e' : '#e6e1d8') : 'rgba(255,255,255,.08)'; s.style.boxShadow = i === b && b === 0 ? '0 0 12px rgba(255,178,62,.7)' : 'none'; }); };
  if (A.metro.on) A.metro.onBeat = onBeat;
  draw();
  leaveView = () => { A.metroStop(); keepAwake(false); };
}

// ---------------- Akkorder ----------------
function viewChords(v, inTool) {
  const instr = S.instr === 'voice' ? 'piano' : S.instr;
  const all = M.chordNames(instr), fv = favs(instr);
  const FIL = [['alle', 'Alle'], ['fav', '★ Favoritter' + (fv.length ? ' ' + fv.length : '')], ['dur', 'Dur'], ['mol', 'Mol'], ['syv', '7\'ere'], ['sus', 'Sus'], ['power', 'Power']].filter(f => f[0] === 'alle' || f[0] === 'fav' || all.some(c => chordKind(c) === f[0]));
  if (!FIL.some(f => f[0] === chordFilter)) chordFilter = 'alle';
  const shown = chordFilter === 'alle' ? all : chordFilter === 'fav' ? all.filter(c => fv.includes(c)) : all.filter(c => chordKind(c) === chordFilter);
  const cols = ['yellow','pink','green','blue','orange','lilac','white'];
  v.innerHTML = `<div class="row" style="margin-bottom:6px">${inTool ? '' : '<h1 class="title">Akkorder</h1>'}<span class="sp"></span><button class="chip" id="instrBtn2">${M.INSTR[S.instr].name} ▾</button></div>
    <p class="mut small" style="margin:0 0 18px">${S.instr === 'voice' ? 'Vist på klaver. ' : ''}Tryk på en akkord for at høre den og tjekke dit greb.</p>
    ${inTool && (instr === 'guitar' || instr === 'eguitar' || instr === 'ukulele') ? `<button class="hero" id="chgCard" style="display:block;width:100%;text-align:left;margin:0 0 16px;border-radius:16px"><div class="str" style="top:35%"></div><div class="str" style="top:55%"></div><div class="str" style="top:75%;height:2px"></div><div class="in" style="padding:14px 16px"><div style="flex:1"><div class="kick">Skift-træner</div><div class="disp" style="font-size:24px;line-height:1.05;margin-top:2px">1-minuts skift</div><div class="small" style="color:#c9ccd1">Hvor mange rene skift kan du nå på et minut? Takt tæller.</div></div><span class="go" style="width:46px;height:46px">${I.play}</span></div></button>` : ''}
    <div class="chips" id="cFil" style="margin-bottom:18px;flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px">${FIL.map(([k, l]) => `<button class="chip ${chordFilter === k ? 'on' : ''}" data-f="${k}" style="flex:none">${l}</button>`).join('')}</div>
    ${shown.length ? `<div class="grid2">${shown.map((c, i) => `<button class="postit ${i % 2 ? 'tilt-r' : 'tilt-l'}" data-c="${c}" style="background:var(--${cols[all.indexOf(c) % cols.length]});padding:12px 8px 10px">${fv.includes(c) ? '<span class="favm">★</span>' : ''}${chordSvg(c, instr, 118)}</button>`).join('')}</div>`
      : `<p class="mut" style="text-align:center;margin:40px 20px">${chordFilter === 'fav' ? 'Ingen favoritter endnu. Åbn en akkord og tryk på stjernen.' : 'Ingen akkorder af den slags til dette instrument.'}</p>`}<div style="height:12px"></div>`;
  v.querySelectorAll('#cFil button').forEach(b => b.onclick = () => { chordFilter = b.dataset.f; const y = $('#view').scrollTop; viewChords(v, inTool); $('#view').scrollTop = y; });
  $('#instrBtn2').onclick = pickInstrument;
  v.querySelectorAll('[data-c]').forEach(b => b.onclick = () => chordDetail(b.dataset.c, instr));
  if ($('#chgCard')) $('#chgCard').onclick = () => changePick(instr);
}
const badgeSnap = () => { try { return badges().filter(b => b.ok).map(b => b.t); } catch (err) { return null; } };
function newBadges(snap) { if (!snap) return; const now = badgeSnap() || [], nw = now.filter(t => !snap.includes(t)); if (nw.length) setTimeout(() => toast('Nyt mærke: ' + nw.join(', '), 3000), 600); }
// 1-minuts skift: skift mellem to akkorder så mange gange som muligt på et minut – Takt tæller hvert rent skift
const CHG_PAIRS = [['Em', 'G'], ['G', 'C'], ['C', 'D'], ['D', 'A'], ['A', 'E'], ['Am', 'C'], ['Em', 'Am'], ['G', 'D'], ['D', 'Em'], ['Am', 'E'], ['C', 'Am'], ['E5', 'A5'], ['A5', 'D5'], ['G5', 'C5'], ['Am', 'F'], ['E7', 'A7']];
function changePick(instr) {
  const names = M.chordNames(instr), pairs = CHG_PAIRS.filter(p => p.every(c => names.includes(c))), best = S.chg || {};
  openSheet(`<div class="disp" style="font-size:30px;line-height:1">1-minuts skift</div>
    <p class="mut small" style="margin:6px 0 14px">Vælg to akkorder. Skift frem og tilbage i et minut – slå an hver gang. Øv det et par minutter om dagen, så sidder skiftene i sangene.</p>
    <div class="card list">${pairs.map(p => { const k = instr + ':' + p.join('-'), b = best[k]; return `<div class="item" data-p="${p.join('-')}"><div style="flex:1"><div class="tt">${p.map(M.chordLabel).join(' ↔ ')}</div><div class="st">${b ? 'Rekord: ' + b.best + ' skift' : 'Ikke prøvet endnu'}</div></div><span class="mut">›</span></div>`; }).join('')}</div>`);
  $('#sheet').querySelectorAll('[data-p]').forEach(el => el.onclick = () => changeTrainer(el.dataset.p.split('-'), instr));
}
function changeTrainer(pair, instr) {
  const key = instr + ':' + pair.join('-'), rec = (S.chg || {})[key];
  let alive = true, raf = 0, phase = 'idle', t0 = 0, count = 0, tgt = 0, okSince = 0, lastFlip = 0, snap = null;
  openSheet(`<div class="row"><div style="flex:1"><div class="kick">1-minuts skift</div><div class="disp" style="font-size:30px;line-height:1;text-transform:none">${pair.map(M.chordLabel).join(' ↔ ')}</div></div><div style="text-align:right"><div class="mut small">Rekord</div><div class="disp" style="font-size:26px" id="chRec">${rec ? rec.best : '–'}</div></div></div>
    <div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 28px">
    <div style="display:flex;gap:10px;justify-content:center;margin:12px 0 4px;flex:1 1 230px;max-width:340px">${pair.map((c, i) => `<div id="chD${i}" style="flex:1;max-width:160px;text-align:center;border-radius:14px;padding:6px;border:2px solid var(--line);transition:.15s">${chordSvg(c, instr, 104)}</div>`).join('')}</div>
    <div style="display:flex;justify-content:space-around;align-items:flex-end;margin:12px 0 6px;flex:1 1 190px;max-width:340px"><div style="text-align:center"><div class="disp" style="font-size:64px;line-height:1;color:var(--amber)" id="chN">0</div><div class="mut small">skift</div></div><div style="text-align:center"><div class="disp" style="font-size:64px;line-height:1" id="chT">60</div><div class="mut small">sekunder</div></div></div></div>
    <div style="text-align:center;font-family:Barlow,sans-serif;font-weight:700;font-size:22px;min-height:30px;margin-top:6px" id="chMsg">Klar? Læg fingrene på ${M.chordLabel(pair[0])}</div>
    <div class="row sheetbar"><button class="btn pri" style="flex:1" id="chGo">${I.play}Start</button></div>`, () => { alive = false; cancelAnimationFrame(raf); A.stopMic(); keepAwake(false); if (phase === 'done' && (tab === 'ov' || tab === 'me')) render(); });
  const mark = () => pair.forEach((c, i) => { const d = $('#chD' + i); if (d) { d.style.borderColor = phase === 'run' && i === tgt ? 'var(--amber)' : 'var(--line)'; d.style.background = phase === 'run' && i === tgt ? 'rgba(255,178,62,.08)' : 'transparent'; } });
  const finish = () => {
    phase = 'done'; cancelAnimationFrame(raf); A.stopMic(); keepAwake(false); mark();
    Game.addTime({ activeSec: 60 }); // et minuts øvetid tæller med i dagens mål
    { const g = dailyGame(instr); if (g && g[0] === 'chg' && g[1] === pair.join('-')) { const D = dailyState(); if (!D.game) D.game = {}; D.game[instr] = Math.max(D.game[instr] || 0, count); } }
    if (!S.chg) S.chg = {}; const o = S.chg[key] || (S.chg[key] = { best: 0, hist: [] }), nb = count > o.best;
    o.hist = (o.hist || []).concat(count).slice(-10); if (nb) o.best = count; save();
    $('#chRec').textContent = o.best; haptic(nb ? 60 : 20); newBadges(snap);
    $('#chMsg').innerHTML = (nb && count ? 'Ny rekord! ' : '') + count + ' skift' + (count >= 30 ? ' – flot, det rækker til de fleste sange' : count >= 15 ? ' – godt, nu sidder de langsomme sange' : ' – bliv ved, det går hurtigt fremad');
    $('#chGo').innerHTML = I.restart + 'Igen'; $('#chGo').disabled = false;
  };
  const loop = () => {
    if (!alive || phase !== 'run') return; raf = requestAnimationFrame(loop);
    const now = performance.now(), left = Math.max(0, 60 - (now - t0) / 1000); $('#chT').textContent = Math.ceil(left);
    if (left <= 0) { finish(); return; }
    const r = A.analyze(analyzeOpts(instr, true)); if (!r || !r.chroma) { okSince = 0; return; }
    const cm = A.chordMatch(r.chroma, pair[tgt], instr);
    if (cm.ok && now - lastFlip > 250) { if (!okSince) okSince = now; if (now - okSince > 120) { count++; tgt = 1 - tgt; okSince = 0; lastFlip = now; $('#chN').textContent = count; $('#chMsg').textContent = 'Nu ' + M.chordLabel(pair[tgt]); haptic(12); mark(); } }
    else okSince = 0;
  };
  $('#chGo').onclick = async () => {
    if (phase === 'count' || phase === 'run') return;
    if (!(await needMic()) || !alive) return;
    keepAwake(true); count = 0; tgt = 0; okSince = 0; snap = badgeSnap(); $('#chN').textContent = '0'; $('#chT').textContent = '60'; $('#chGo').disabled = true; phase = 'count';
    for (const n of [3, 2, 1]) { if (!alive) return; $('#chMsg').textContent = n + ' …'; A.ensureCtx(); A.click(A.ctx.currentTime + 0.02, n === 1, 0.5); await new Promise(r => setTimeout(r, 700)); }
    if (!alive) return; phase = 'run'; t0 = performance.now(); lastFlip = 0; $('#chMsg').textContent = 'Slå ' + M.chordLabel(pair[0]) + ' an!'; mark(); loop();
  };
}
function chordDetail(c, instr) {
  let alive = true, raf = 0, okSince = 0, done = false;
  const notes = M.shapeNotes(c, instr);
  const pcs = [...new Set(notes.map(m => ((m % 12) + 12) % 12))];
  openSheet(`<div style="color:var(--ink);position:relative">${chordSvg(c, instr, 170)}<button id="cFav" aria-label="Favorit" class="favb ${favs(instr).includes(c) ? 'on' : ''}">★</button></div>
    <div class="mut small" style="text-align:center;margin:6px 0 14px">Toner: ${[...new Set(notes.map(m => M.pcName(m)))].join(' · ')}</div>
    <div class="row"><button class="btn" style="flex:1" id="cL">${I.ear}Lyt</button><button class="btn pri" style="flex:1.3" id="cT">${I.mic}Tjek mit greb</button></div>
    <div id="cLive" style="display:none;margin-top:18px">
      <div style="display:flex;gap:4px;align-items:flex-end;height:70px" id="cBars">${Array.from({ length: 12 }, (_, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end"><b style="width:100%;border-radius:3px;background:${pcs.includes(i) ? 'var(--yellow)' : 'var(--line)'};height:2px"></b><span style="font-size:10px;color:var(--mut)">${M.pcName(i)}</span></div>`).join('')}</div>
      <div style="text-align:center;font-family:Barlow,sans-serif;font-weight:700;font-size:28px;text-transform:uppercase;margin-top:8px" id="cMsg">Slå akkorden an…</div>
    </div>`, () => { alive = false; cancelAnimationFrame(raf); A.stopMic(); keepAwake(false); });
  $('#cL').onclick = () => A.strum(notes, 0, 2, A.synthKind(instr) === 'egtr' && !M.CH[c].power ? 'eclean' : A.synthKind(instr));
  $('#cFav').onclick = ev => { const on = toggleFav(instr, c); ev.currentTarget.classList.toggle('on', on); haptic(10); toast(on ? M.chordLabel(c) + ' er nu en favorit' : 'Fjernet fra favoritter', 1400); if (tab === 'tool' && toolSeg === 'chords' && $('#tbody')) { const y = $('#view').scrollTop; viewChords($('#tbody'), true); $('#view').scrollTop = y; } };
  $('#cT').onclick = async () => {
    if (!(await needMic()) || !alive) return;
    $('#cLive').style.display = 'block'; $('#cT').style.display = 'none'; keepAwake(true);
    const bars = [...document.querySelectorAll('#cBars b')];
    const loop = () => {
      if (!alive) return; raf = requestAnimationFrame(loop);
      const r = A.analyze(analyzeOpts(instr, true)); if (!r) return;
      if (!r.chroma) { bars.forEach(b => b.style.height = '2px'); if (!done) okSince = 0; return; }
      r.chroma.forEach((x, i) => bars[i].style.height = Math.max(2, x * 56) + 'px');
      const cm = A.chordMatch(r.chroma, c, instr);
      if (cm.ok) { if (!okSince) okSince = performance.now(); if (performance.now() - okSince > 350 && !done) { done = true; $('#cMsg').textContent = 'Rigtigt! ' + M.chordLabel(c) + ' ✓'; $('#cMsg').style.color = 'var(--ok)'; haptic(30); } }
      else { okSince = 0; if (!done) { const missing = cm.missing.map(p => M.pcName(p)); $('#cMsg').textContent = missing.length ? 'Jeg mangler: ' + missing.join(', ') : cm.best && cm.best !== c && cm.cos < 0.8 ? 'Lyder som ' + M.chordLabel(cm.best) : 'Næsten – slå alle strenge an'; } }
    };
    loop();
  };
}

// ---------------- Mig ----------------
function chgHtml() {
  const instr = S.instr, all = Object.entries(S.chg || {}).filter(([k]) => k.startsWith(instr + ':')), hu = Object.entries(S.hunt || {}).filter(([k]) => k.startsWith(instr + ':')), pu = Object.entries(S.pulse || {}).filter(([k]) => k.startsWith(instr + ':'));
  const extra = (S.concerts || S.weekDone) ? `<div class="item"><div style="flex:1"><div class="tt">Udfordringer</div><div class="st">${S.weekDone ? (S.weekDone + ' ' + (S.weekDone === 1 ? 'ugens udfordring' : 'ugens udfordringer')) : 'Ingen ugens udfordringer endnu'} · ${S.concerts ? S.concerts + (S.concerts === 1 ? ' stærk koncert' : ' stærke koncerter') : 'ingen stærke koncerter endnu'}</div></div></div>` : '';
  if (!all.length && !hu.length && !pu.length && !extra) return '';
  return `<div class="section-t">${extra ? 'Rekorder og udfordringer' : 'Minut-rekorder'}</div><div class="card list">${extra}${pu.map(([k, o]) => `<div class="item" data-pulse="1"><div style="flex:1"><div class="tt">Hold takten · ${parseInt(k.split(':')[1])} BPM${k.endsWith('e') ? ' · ottendedele' : ''}</div><div class="st">Sidst ${(o.hist || []).slice(-1)[0] ?? '–'} % · ${(o.hist || []).length} ${(o.hist || []).length === 1 ? 'gang' : 'gange'}</div></div><div style="text-align:right"><div class="disp" style="font-size:24px;line-height:1">${o.best} %</div><div class="mut small">rekord</div></div></div>`).join('')}${hu.map(([k, o]) => { const h = HUNT.find(x => x[0] === k.split(':')[1]); return h ? `<div class="item" data-hunt="${h[0]}"><div style="flex:1"><div class="tt">Find tonen · ${h[1]}</div><div class="st">Sidst ${(o.hist || []).slice(-1)[0] ?? '–'} · ${(o.hist || []).length} ${(o.hist || []).length === 1 ? 'gang' : 'gange'}</div></div><div style="text-align:right"><div class="disp" style="font-size:24px;line-height:1">${o.best}</div><div class="mut small">rekord</div></div></div>` : ''; }).join('')}${all.sort((a, b) => b[1].best - a[1].best).slice(0, 6).map(([k, o]) => { const p = k.split(':')[1].split('-'), h = o.hist || [];
    return `<div class="item" data-chg="${esc(k.split(':')[1])}"><div style="flex:1"><div class="tt">Skift · ${p.map(M.chordLabel).join(' ↔ ')}</div><div class="st">Sidst ${h[h.length - 1] ?? '–'} · ${h.length} ${h.length === 1 ? 'gang' : 'gange'}</div></div><div style="text-align:right"><div class="disp" style="font-size:24px;line-height:1">${o.best}</div><div class="mut small">rekord</div></div></div>`; }).join('')}</div>`;
}
function techStatsHtml() {
  const ts = (S.techStats || {})[S.instr]; if (!ts) return '';
  const TN = [['h', 'Hammer-on', 'tk-h'], ['p', 'Pull-off', 'tk-p'], ['s', 'Slide', 'tk-s'], ['b', 'Bend', 'tk-b']].filter(([k]) => ts[k] && ts[k][1] >= 4);
  if (!TN.length) return '';
  const weak = TN.filter(([k]) => ts[k][0] / ts[k][1] < 0.85).sort((a, b) => ts[a[0]][0] / ts[a[0]][1] - ts[b[0]][0] / ts[b[0]][1])[0];
  window._techRec = weak ? M.findEx(S.instr, weak[2]) : null;
  return `<div class="section-t">Dine teknikker</div><div class="card" style="padding:14px">${TN.map(([k, n]) => { const a = ts[k][0] / ts[k][1]; return `<div class="row" style="gap:10px;margin:5px 0"><span class="small" style="width:84px;font-weight:600;color:${weak && weak[0] === k ? 'var(--amber)' : 'var(--ink)'}">${n}</span>
      <div style="flex:1;height:10px;border-radius:9px;background:var(--paper2);overflow:hidden"><div style="height:100%;width:${Math.round(a * 100)}%;background:${a >= 0.9 ? 'var(--ok)' : a >= 0.7 ? 'var(--amber)' : 'var(--bad)'}"></div></div>
      <span class="small mut" style="width:48px;text-align:right">${Math.round(a * 100)} %</span></div>`; }).join('')}
    ${weak && window._techRec ? `<div class="row" style="margin-top:10px;gap:10px"><div class="small mut" style="flex:1">${weak[1]} halter lidt – øv den for sig selv.</div><button class="chip" id="techRec">Øv ${weak[1].toLowerCase()}</button></div>` : ''}</div>`;
}
function strStatsHtml() {
  const ins = M.INSTR[S.instr], ss = (S.strStats || {})[S.instr];
  if (ins.view !== 'tab' || !ss) return '';
  const ns = ins.strings.length, tot = Object.values(ss).reduce((a, v) => a + v[1], 0); if (tot < 20) return '';
  const sn = si => (ns === 6 && si === ns - 1) ? 'e' : M.name(ins.strings[si]).replace(/-?\d+$/, '');
  const rows = []; for (let si = ns - 1; si >= 0; si--) { const v = ss[si]; rows.push({ si, n: v ? v[1] : 0, a: v && v[1] ? v[0] / v[1] : null }); }
  const cand = rows.filter(r => r.n >= 8).sort((x, y) => x.a - y.a), weak = cand[0];
  let rec = null;
  if (weak && weak.a < 0.9) {
    let best = 0; for (const e of M.allExercises(S.instr)) { if (e.kind !== 'notes' || e.echo) continue; try { const b = M.build(e, S.instr); const sh = b.events.filter(x => x.s === weak.si).length / b.events.length; if (sh > best) { best = sh; rec = e; } } catch (err) {} }
  }
  window._strRec = rec;
  return `<div class="section-t">Dine strenge</div><div class="card" style="padding:14px">${rows.map(r => `<div class="row" style="gap:10px;margin:5px 0"><span class="disp" style="width:16px;font-size:16px;text-transform:none;color:${weak && r.si === weak.si ? 'var(--amber)' : '#c9ccd1'}">${sn(r.si)}</span>
      <div style="flex:1;height:10px;border-radius:9px;background:var(--paper2);overflow:hidden"><div style="height:100%;width:${r.a == null ? 0 : Math.round(r.a * 100)}%;background:${r.a == null ? 'transparent' : r.a >= 0.9 ? 'var(--ok)' : r.a >= 0.7 ? 'var(--amber)' : 'var(--bad)'}"></div></div>
      <span class="small mut" style="width:62px;text-align:right">${r.a == null ? '–' : Math.round(r.a * 100) + ' %'}</span></div>`).join('')}
    ${weak && weak.a < 0.9 ? `<div class="small" style="margin-top:10px;color:#c9ccd1">Svageste: <b>${sn(weak.si)}-strengen</b> (${Math.round(weak.a * 100)} % ramt).${rec ? ` Øv den med <b>${esc(rec.title)}</b>.` : ''}</div>${rec ? '<button class="chip" id="strRec" style="margin-top:10px">Øv nu</button>' : ''}` : '<div class="small mut" style="margin-top:8px">Du rammer alle strenge flot.</div>'}</div>`;
}
function maxStreak() {
  const ks = [...new Set(Object.keys(S.days).filter(realDay).concat(Object.keys(S.frozen || {})))].sort(); let best = 0, run = 0, prev = null;
  for (const k of ks) { const d = new Date(k + 'T12:00:00'), r = realDay(k) ? 1 : 0; run = prev && Math.round((d - prev) / 864e5) === 1 ? run + r : r; best = Math.max(best, run); prev = d; }
  return best;
}
function badges() {
  const bs = Object.entries(S.best).filter(([k]) => k.startsWith(S.instr + ':')).map(([, b]) => b);
  const n1 = bs.filter(b => b.stars >= 1).length, n3 = bs.filter(b => b.stars >= 3).length, ms = maxStreak(), tot = totalSec() / 60;
  const sd = M.songs(S.instr).filter(e => (bestOf(S.instr, e.id) || {}).stars >= 1).length;
  const cd = t => { const c = M.COURSES[S.instr].find(c => c.title === t); return !!c && courseProg(S.instr, c).done; };
  return [
    { t: 'Første stjerne', d: 'Få mindst 1 stjerne', ok: n1 >= 1 },
    { t: 'Tre stjerner', d: '3 stjerner på en øvelse', ok: n3 >= 1 },
    { t: '3 dage i træk', d: 'Øv 3 dage i træk', ok: ms >= 3 },
    { t: 'En hel uge', d: 'Øv 7 dage i træk', ok: ms >= 7 },
    { t: 'Første time', d: 'Øv 60 minutter i alt', ok: tot >= 60 },
    { t: '10 sange', d: 'Klar 10 sange eller riffs', ok: sd >= 10 },
    { t: 'Perfektionist', d: '3 stjerner på 10 øvelser', ok: n3 >= 10 },
    { t: 'Din musik', d: 'Klar trinnet Din musik', ok: cd('Din musik') },
    { t: 'Rocker', d: 'Klar trinnet Rocksange', ok: cd('Rocksange') },
    { t: 'Første bend', d: '2 stjerner på Bends', ok: ((bestOf(S.instr, 'tk-b') || {}).stars || 0) >= 2 },
    { t: 'Ugens helt', d: 'Klar en ugens udfordring', ok: (S.weekDone || 0) >= 1 },
    { t: 'På scenen', d: 'Spil en koncert med over 80 % i snit', ok: (S.concerts || 0) >= 1 },
    { t: 'Skift-mester', d: '30 akkordskift på et minut', ok: Object.entries(S.chg || {}).some(([k, o]) => k.startsWith(S.instr + ':') && o.best >= 30) },
    { t: 'Indre metronom', d: '85 % i Hold takten', ok: Object.entries(S.pulse || {}).some(([k, o]) => k.startsWith(S.instr + ':') && o.best >= 85) },
    { t: 'Halskender', d: '20 toner i Find tonen', ok: Object.entries(S.hunt || {}).some(([k, o]) => k.startsWith(S.instr + ':') && !k.endsWith(':open') && o.best >= 20) },
    { t: 'Teknikker', d: 'Klar trinnet Teknik', ok: cd('Teknik') },
    { t: 'Fra let til fuld', d: '3 stjerner på den lette version – og 1 på den fulde', ok: Object.keys(S.best).some(k => k.startsWith(S.instr + ':') && k.endsWith('~let') && S.best[k].stars >= 3 && ((S.best[k.slice(0, -4)] || {}).stars || 0) >= 1) },
    { t: 'Blåt blod', d: 'Klar trinnet Blues', ok: cd('Blues') },
    { t: 'Klassiker', d: 'Klar Fingerspil og klassisk', ok: cd('Fingerspil og klassisk') },
    { t: 'Hele rejsen', d: 'Klar alle trin', ok: M.COURSES[S.instr].every(c => courseProg(S.instr, c).done) },
  ];
}
function viewMe(v) {
  const lv = level(), st = streak(), tot = Math.round(totalSec() / 60);
  const doneN = Object.values(S.best).filter(b => b.stars >= 1).length, starsN = Object.values(S.best).reduce((a, b) => a + b.stars, 0);
  const week = Array.from({ length: 7 }, (_, i) => { const d = addDays(new Date(), i - 6); return { l: 'smtotfl'[d.getDay()].toUpperCase(), m: (S.days[dayKey(d)] || 0) / 60 }; });
  const mx = Math.max(S.goal, ...week.map(w => w.m));
  v.innerHTML = `<div class="row" style="margin-bottom:16px"><h1 class="title">Mig</h1></div>
    <div class="grid2">
      <div class="postit tape tilt-l" style="background:var(--lilac)"><div class="ps">Niveau</div><div class="pt" style="font-size:40px">${lv.l}</div>
        <div style="height:6px;background:var(--paper2);border-radius:9px;margin-top:6px"><div style="height:100%;width:${(lv.cur / lv.need * 100).toFixed(0)}%;background:var(--chrome);border-radius:9px"></div></div><div class="ps" style="margin-top:4px">${lv.cur}/${lv.need} XP</div></div>
      <div class="postit tilt-r" style="background:var(--green)"><div class="ps">Øvet i alt</div><div class="pt" style="font-size:40px">${tot}</div><div class="ps">minutter · ${st} ${st === 1 ? 'dag' : 'dage'} i træk${S.shields ? ` · ${S.shields} ${S.shields === 1 ? 'skjold' : 'skjolde'}` : ''}</div></div>
    </div>
    <div class="postit" style="background:var(--yellow);margin-top:18px"><div class="row"><div class="pt">Denne uge</div><span class="sp"></span><span class="ps">${doneN} øvelser · ${starsN} ★${S.dailyN ? ' · ' + S.dailyN + ' dagens' : ''}</span></div>
      <div class="weekbars" style="margin-top:10px">${week.map(w => `<div><b style="height:${Math.max(3, w.m / mx * 70)}px;${w.m >= S.goal ? '' : 'opacity:.45'}"></b>${w.l}</div>`).join('')}</div></div>
    ${strStatsHtml()}${techStatsHtml()}${chgHtml()}
    <div class="section-t">Mærker <span class="lbl" style="margin-left:auto">${badges().filter(b => b.ok).length}/${badges().length}</span></div>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${badges().map(b => `<div class="card" style="padding:12px 8px;text-align:center;${b.ok ? '' : 'opacity:.45'}">
      <div style="width:44px;height:44px;margin:0 auto 6px;border-radius:50%;display:grid;place-items:center;${b.ok ? 'background:var(--pearl);box-shadow:0 0 16px rgba(255,178,62,.25)' : 'border:1.5px solid var(--line)'}"><span style="width:24px;height:24px;display:inline-block">${I.star(b.ok ? '#c97d10' : '#3a3d42')}</span></div>
      <div style="font-weight:600;font-size:13px;line-height:1.2">${esc(b.t)}</div><div class="mut" style="font-size:11px;line-height:1.25;margin-top:2px">${esc(b.d)}</div></div>`).join('')}</div>
    <div class="section-t">Indstillinger</div>
    <div class="card">
      <div class="setrow"><div class="l"><div>Instrument</div><div>${M.INSTR[S.instr].name}</div></div><button class="chip" id="sIn">Skift</button></div>
      <div class="setrow"><div class="l"><div>Tonernes afstand</div><div>Mere plads mellem tonerne på scenen</div></div><div class="chips" id="sZoom">${[[1, 'Normal'], [1.25, 'Større'], [1.5, 'Størst']].map(([z, l]) => `<button class="chip ${(S.zoom || 1) === z ? 'on' : ''}" data-z="${z}" style="padding:6px 10px">${l}</button>`).join('')}</div></div>
      <div class="setrow"><div class="l"><div>Dagligt mål</div><div>Minutter pr. dag</div></div><div class="chips" id="sGoal">${[5,10,15,20,30].map(g => `<button class="chip ${S.goal === g ? 'on' : ''}" data-g="${g}" style="padding:6px 10px">${g}</button>`).join('')}</div></div>
      <div class="setrow"><div class="l"><div>Tonenavne</div><div>Dansk H eller international B</div></div><div class="seg" style="padding:2px"><button id="sH" class="${S.useH ? 'on' : ''}" style="padding:6px 14px">H</button><button id="sB" class="${S.useH ? '' : 'on'}" style="padding:6px 14px">B</button></div></div>
      <div class="setrow"><div class="l"><div>Stemmeleje (sang)</div><div>Dyb stemme synger en oktav lavere</div></div><div class="seg" style="padding:2px"><button id="sVh" class="${S.voiceLow ? '' : 'on'}" style="padding:6px 12px">Lys</button><button id="sVl" class="${S.voiceLow ? 'on' : ''}" style="padding:6px 12px">Dyb</button></div></div>
    </div>
    <div class="section-t">Lyd</div>
    <div class="card">
      <div class="setrow"><div class="l"><div>Lydindgang</div><div>${S.inputId ? esc(S.inputLabel || 'Valgt enhed') : 'Automatisk – mikrofon eller kabel'}</div></div><button class="chip" id="sInp">Vælg</button></div>
      <div class="setrow"><div class="l"><div>Brumfilter</div><div>Fjerner 50 Hz-brum fra pickupper og kabler</div></div><button class="toggle ${humOn() ? 'on' : ''}" id="sHum"></button></div>
      <div class="setrow" style="flex-wrap:wrap"><div class="l"><div>Følsomhed</div><div>Højere hvis appen ikke hører dig – fx elguitar uden forstærker</div></div><div style="width:100%"><input type="range" min="0.5" max="6" step="0.1" value="${S.sens}" id="sSens"></div></div>
      <div class="setrow"><div class="l"><div>Forsinkelse</div><div id="sLatV">${S.latency} ms${S.latencyMeasured ? ' (målt)' : ''}</div></div><div class="row" style="gap:6px"><button class="chip" id="sLm" style="padding:6px 11px">−</button><button class="chip" id="sLp" style="padding:6px 11px">+</button><button class="chip" id="sLat">Mål</button></div></div>
      <div class="setrow"><div class="l"><div>Test lyden</div><div>Se hvad appen hører</div></div><button class="chip" id="sMic">Test</button></div>
    </div>
    <div class="section-t">Data</div>
    <div class="card">
      <div class="setrow"><div class="l"><div>Sikkerhedskopi</div><div>Gem eller hent stjerner, XP og streak</div></div><button class="chip" id="sBk">Åbn</button></div>
      <div class="setrow"><div class="l"><div>Nyt i version ${VERSION}</div><div>Se hvad der er kommet til</div></div><button class="chip" id="sNews">Vis</button></div>
      <div class="setrow"><div class="l"><div>Nulstil fremskridt</div><div>Sletter stjerner, XP og streak</div></div><button class="chip" id="sReset" style="color:var(--bad)">Nulstil</button></div>
    </div>
    <div class="section-t">Hjælp</div>
    <div class="card" style="padding:4px 14px">${[
      ['Takt hører mig ikke', 'Tjek at Takt må bruge mikrofonen, og hold telefonen 30–60 cm fra guitaren eller forstærkeren. Under Lyd kan du skrue op for følsomheden. Tryk "Test lyden" og se, om tonen dukker op.', 'hMic', 'Test lyden'],
      ['Den tager den forkerte tone eller streng', 'Stem guitaren først – selv lidt ustemt kan give forkert tone. Dæmp de strenge, du ikke spiller, og slå tonen tydeligt an. Takt kan ikke se forskel på den samme tone på to strenge, men den siger det, hvis du rammer en anden tone.', 'hTune', 'Stem nu'],
      ['Elguitar gennem telefonen', 'Spil gennem en forstærker og lad telefonen lytte, eller brug et kabel/interface. Forvrængning er fint – Takt er bygget til det. Uden forstærker er en elguitar meget svag: læg telefonen tæt ved strengene (10–20 cm), så kan Takt godt høre den.', null, null],
      ['Hammer-on, pull-off og bends bliver ikke talt', 'Slå hammer-on hårdt ned lige bag båndet, og træk ved pull-off fingeren lidt nedad, så strengen klinger. Ved bends skal tonen helt op til målet – spil måltonen to bånd højere først, så du kan høre, hvor du skal hen.', null, null],
      ['Efter sangen står der noget om stemning eller timing', 'Takt lytter efter, om alle toner ligger lige meget for højt eller lavt (stemning), eller om alle kommer lige meget for sent (telefonens forsinkelse). Tryk på knappen på kortet for at rette det.', null, null],
      ['Noderne og lyden er ikke i takt', 'Mål forsinkelsen under Lyd → "Mål forsinkelse". Med kabel eller Bluetooth: justér den med − og + til "Perfekt" passer.', 'hCal', 'Mål nu'],
      ['Trommerne forvirrer Takt', 'Trommer og bas skal bruges med høretelefoner. Ellers hører mikrofonen dem også.', null, null],
    ].map(([q, a2, id, bl]) => `<details style="border-bottom:1px solid var(--line);padding:12px 0"><summary style="cursor:pointer;font-weight:600">${esc(q)}</summary><div class="small" style="line-height:1.5;color:#c9ccd1;margin-top:8px">${esc(a2)}</div>${id ? `<button class="chip" id="${id}" style="margin-top:10px">${bl}</button>` : ''}</details>`).join('')}</div>
    <p class="mut small" style="text-align:center;margin:22px 0 6px">Takt ${VERSION} · Melodierne er traditionelle, klassiske eller skrevet til Takt</p>`;
  $('#sIn').onclick = pickInstrument;
  v.querySelectorAll('#sGoal button').forEach(b => b.onclick = () => { S.goal = +b.dataset.g; save(); render(); });
  v.querySelectorAll('#sZoom button').forEach(b => b.onclick = () => { S.zoom = +b.dataset.z; save(); v.querySelectorAll('#sZoom button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#sH').onclick = () => { S.useH = true; M.setH(true); save(); render(); };
  $('#sB').onclick = () => { S.useH = false; M.setH(false); save(); render(); };
  $('#sVh').onclick = () => { S.voiceLow = false; save(); render(); };
  $('#sVl').onclick = () => { S.voiceLow = true; save(); render(); };
  $('#sSens').onchange = e => { S.sens = +e.target.value; save(); };
  $('#sInp').onclick = pickInput;
  $('#sHum').onclick = ev => { S.hum = !humOn(); ev.currentTarget.classList.toggle('on', S.hum); save(); };
  const lat = d => { S.latency = Math.max(0, Math.min(400, S.latency + d)); S.latencyMeasured = false; save(); $('#sLatV').textContent = S.latency + ' ms'; };
  $('#sLm').onclick = () => lat(-10); $('#sLp').onclick = () => lat(10);
  $('#sLat').onclick = calibrate;
  $('#sMic').onclick = micTest;
  if ($('#strRec')) $('#strRec').onclick = () => window._strRec && openPre(window._strRec);
  if ($('#techRec')) $('#techRec').onclick = () => window._techRec && openPre(window._techRec);
  v.querySelectorAll('[data-hunt]').forEach(el => el.onclick = () => noteHunt(S.instr, el.dataset.hunt));
  v.querySelectorAll('[data-pulse]').forEach(el => el.onclick = () => pulseGame(S.instr));
  v.querySelectorAll('[data-chg]').forEach(el => el.onclick = () => changeTrainer(el.dataset.chg.split('-'), S.instr === 'voice' ? 'piano' : S.instr));
  $('#hMic').onclick = micTest; $('#hCal').onclick = calibrate; $('#hTune').onclick = () => { tab = 'tool'; toolSeg = 'tuner'; renderTabs(); render(); };
  $('#sBk').onclick = backupSheet; $('#sNews').onclick = () => showNews();
  $('#sReset').onclick = () => {
    openSheet(`<div class="serif" style="font-size:22px;font-weight:600">Nulstil alt fremskridt?</div><p class="mut">Stjerner, XP, øvetid og streak slettes. Indstillinger bevares.</p>
      <div class="row"><button class="btn" style="flex:1" id="rN">Annullér</button><button class="btn" style="flex:1;background:var(--bad);color:#2a0d08;border:0" id="rY">Nulstil</button></div>`);
    $('#rN').onclick = closeSheet; $('#rY').onclick = () => { S.best = {}; S.xp = 0; S.days = {}; S.last = {}; S.daily = null; S.dailyN = 0; for (const k of ['hist', 'strStats', 'techStats', 'chg', 'hunt', 'lastBars', 'played', 'rhy', 'trSp', 'week', 'weekDone', 'concerts', 'shields', 'frozen', 'pulse']) delete S[k]; save(); closeSheet(); render(); toast('Fremskridt nulstillet'); };
  };
}

function micTest() {
  let alive = true, raf = 0;
  openSheet(`<div class="serif" style="font-size:22px;font-weight:600;margin-bottom:4px">Lydtest</div>
    <div class="mut small" id="mtSrc" style="margin-bottom:12px">&nbsp;</div>
    <div class="levelbar"><i id="lvl"></i></div>
    <div class="tuner-note" id="mtN" style="font-size:80px;margin-top:16px">–</div>
    <p class="mut small" style="text-align:center" id="mtI">Spil eller syng en tone</p>`, () => { alive = false; cancelAnimationFrame(raf); A.stopMic(); });
  (async () => {
    if (!(await needMic()) || !alive) return;
    $('#mtSrc').textContent = (isCable(A.input.label) ? 'Kabel: ' : 'Indgang: ') + (A.input.label || 'telefonens mikrofon') + (humOn() ? ' · brumfilter til' : '');
    const loop = () => { if (!alive) return; raf = requestAnimationFrame(loop);
      const r = A.analyze(analyzeOpts(S.instr, false)); if (!r) return;
      $('#lvl').style.width = Math.min(100, Math.sqrt(r.rms) * 260) + '%';
      $('#lvl').style.background = r.rms > r.gate ? 'var(--ok)' : 'var(--mut2)';
      if (r.pitch != null) { $('#mtN').textContent = M.name(Math.round(r.pitch)); $('#mtI').textContent = M.freq(r.pitch).toFixed(1) + ' Hz'; }
    }; loop();
  })();
}

// Mål rundturs-forsinkelse: højttaler → mikrofon
function calibrate() {
  let alive = true, raf = 0;
  openSheet(`<div class="serif" style="font-size:22px;font-weight:600">Mål forsinkelse</div>
    <p class="mut">Tag høretelefoner af, skru op for lyden og vær stille. Appen afspiller 8 klik og måler, hvor længe lyden er om at komme tilbage til mikrofonen. Spiller du via kabel, kan målingen ikke bruges – prøv 40–60 ms med − og + i stedet.</p>
    <div class="hand" style="font-size:44px;text-align:center" id="cbS">Klar</div>
    <div class="row" style="margin-top:10px"><button class="btn" style="flex:1" id="cbX">Luk</button><button class="btn pri" style="flex:1.4" id="cbGo">Start måling</button></div>`, () => { alive = false; cancelAnimationFrame(raf); A.stopMic(); });
  $('#cbX').onclick = closeSheet;
  $('#cbGo').onclick = async () => {
    if (!(await needMic()) || !alive) return;
    $('#cbGo').disabled = true; $('#cbS').textContent = 'Lytter…';
    const ctx = A.ensureCtx(); const t0 = ctx.currentTime + 0.6; const clicks = [];
    for (let i = 0; i < 8; i++) { const t = t0 + i * 0.6; clicks.push(t); A.click(t, true, 1); }
    const onsets = [];
    const loop = () => {
      if (!alive) return;
      const r = A.analyze({ minF: 70, maxF: 1500, sens: 1 }); if (r) onsets.push(...r.onsets);
      if (ctx.currentTime < t0 + 8 * 0.6 + 0.3) { raf = requestAnimationFrame(loop); return; }
      const lat = clicks.map(c => { const o = onsets.find(t => t > c + 0.005 && t < c + 0.5); return o != null ? o - c : null; }).filter(x => x != null).sort((a, b) => a - b);
      if (lat.length < 5) { $('#cbS').textContent = 'Hørte ikke klikkene'; $('#cbGo').disabled = false; return; }
      const med = lat[Math.floor(lat.length / 2)];
      const spread = lat[lat.length - 2] - lat[1];
      if (spread > 0.06) { $('#cbS').textContent = 'For meget støj – prøv igen'; $('#cbGo').disabled = false; return; }
      S.latency = Math.round(Math.max(0, Math.min(400, med * 1000))); S.latencyMeasured = true; save();
      $('#cbS').textContent = S.latency + ' ms ✓'; haptic(30);
      const lv = $('#sLatV'); if (lv) lv.textContent = S.latency + ' ms (målt)';
    };
    loop();
  };
}

// ---------------- Spilmotor ----------------
const cv = $('#cv'), g2 = cv.getContext('2d');
const EARLY = 0.22, LATE = 0.30;
const Game = {
  st: null,
  async start(def, opts) {
    const instr = S.instr; opts = opts || {};
    if (!opts.concert && !opts.listen) CONCERT = null; // en almindelig sang afbryder en koncert
    let built; try { built = M.build(def, instr, S.voiceLow ? -12 : 0); } catch (e) { toast(e.message); return; }
    const listen = !!opts.listen, practice = opts.practice || null;
    if (practice) {
      const ts = built.ts, b0 = practice.from * ts, b1 = (practice.to + 1) * ts, len = b1 - b0, evs = [];
      for (let k = 0; k < (practice.loops || 3); k++) for (const e of built.events) if (e.b >= b0 && e.b < b1) evs.push(Object.assign({}, e, { b: e.b - b0 + k * len }));
      built = Object.assign({}, built, { events: evs, beats: len * (practice.loops || 3) });
    }
    A.ensureCtx();
    if (!listen && !(await needMic())) return;
    const trainer = !practice && !listen && !!S.trainer, speed = practice ? practice.speed : trainer ? ((S.trSp || {})[def.id] || 0.7) : S.speed, spb = 60 / (built.bpm * speed);
    const st = this.st = {
      def, instr, built, listen, practice, trainer, speed, spb, concert: !!opts.concert && !listen && !practice, wait: !listen && S.wait, metro: S.metro && !listen, ts: built.ts, band: !!S.band && !(S.wait && !listen), drumNext: 0,
      demoEv: def.demo && !practice ? M.build(Object.assign({}, def, { src: def.demo, demo: undefined }), instr).events : null, demoNext: 0,
      ev: built.events.map(e => Object.assign({ state: 'pending', mf: 0, tot: 0, good: 0, heard: null, run: 0 }, e)),
      origin: 0, beat: -built.ts, paused: false, done: false, score: 0, mult: 1, hits: 0, perfect: 0, good: 0, ok: 0, miss: 0, combo: 0, bestCombo: 0,
      onsets: [], allOns: [], trail: [], clickNext: 0, firstBeat: 0, lastRealT: 0, activeSec: 0, fbText: '', fbColor: '', fbT: 0, heard: null, rms: 0, gate: 0.01,
      chordPcs: {}, barHit: {}, barTot: {}, sparks: [], banner: null,
    };
    for (const e of st.ev) { e.bar = Math.floor(e.b / st.ts); st.barTot[e.bar] = (st.barTot[e.bar] || 0) + 1; }
    for (let i = 1; i < st.ev.length; i++) { const e = st.ev[i], p = st.ev[i - 1]; if (e.t && !e.c && !p.c && Math.abs(p.b + p.d - e.b) < 0.01) e.pv = p; } // legato/slide fra tonen før
    st.hasTech = st.ev.some(e => e.t);
    st.minGap = 1; for (let i = 1; i < st.ev.length; i++) { const g = st.ev[i].b - st.ev[i - 1].b; if (g > 0.01 && g < st.minGap) st.minGap = g; }
    // palm mute vises som én klamme over en hel stribe dæmpede toner
    st.pmRuns = []; { let r = null; for (const e of st.ev) { if (e.t === 'pm') { if (r && e.b - r.end <= 0.55) { r.b1 = e.b; r.end = e.b + e.d; } else st.pmRuns.push(r = { b0: e.b, b1: e.b, end: e.b + e.d, s: e.s }); } else if (!e.c) r = null; } }
    for (const e of st.ev) if (e.c) st.chordPcs[e.c] = [...new Set(M.shapeNotes(e.c, instr).map(m => ((m % 12) + 12) % 12))];
    const ctx = A.ctx;
    st.origin = ctx.currentTime + 0.5 + st.ts * spb; st.clickNext = -st.ts; st.firstBeat = 0;
    if (listen) this.scheduleListen(0);
    this.nextKey = null; this.starsShown = -1; $('#nextBox').innerHTML = ''; try { this.badgeSnap = badges().filter(b => b.ok).map(b => b.t); } catch (err) { this.badgeSnap = null; }
    $('#pTitle').textContent = def.title + (practice ? ' · øv' : ''); $('#pSub').textContent = Math.round(built.bpm * speed) + ' BPM · ' + M.INSTR[instr].name + (listen ? ' · lyt' : '');
    $('#pTempo').textContent = (trainer ? 'Træner ' : '') + Math.round(speed * 100) + ' %' + (st.wait ? ' · vent' : ''); $('#pStars').innerHTML = '';
    $('#play').classList.add('show'); $('#pauseL').classList.remove('show');
    $('#pBtn').innerHTML = listen ? I.close : I.pause;
    $('#pBtn').onclick = () => listen ? this.stop() : this.pause();
    $('#fb').textContent = listen ? 'Lyt og se med' : ''; $('#heard').textContent = listen ? 'Lyt med – Takt spiller sangen' : 'Lytter …'; $('#meter').style.visibility = listen ? 'hidden' : 'visible';
    keepAwake(true);
    this.resize(); st.lastRealT = ctx.currentTime;
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(() => this.frame());
  },
  // elguitar: forvrænget til rock, blues og powerakkorder – ren til pop, viser, klassisk og åbne akkorder
  kind() {
    const st = this.st, k = A.synthKind(st.instr); if (k !== 'egtr') return k;
    const d = st.def, g = d.g;
    if (st.built.kind === 'chords') return st.ev.every(e => !e.c || (M.CH[e.c] && M.CH[e.c].power)) ? 'egtr' : g === 'rock' ? 'egtr' : 'eclean';
    return !g || g === 'rock' || g === 'blues' ? 'egtr' : 'eclean';
  },
  scheduleListen(fromBeat) {
    const st = this.st, k = this.kind();
    st.listenSrc = [];
    const pat = st.built.kind === 'chords' ? M.strumOf(st.def) : null, ts = st.ts;
    for (const e of st.ev) {
      if (e.b < fromBeat) continue;
      const t = st.origin + e.b * st.spb, d = e.d * st.spb * 0.95;
      if (e.c && pat && st.instr !== 'piano') {
        // lyt først: spil slagmønstret – nedslag fra dyb til lys, opslag fra lys til dyb og lidt svagere
        const notes = M.shapeNotes(e.c, st.instr), strokes = [];
        for (let b = e.b; b < e.b + e.d - 1e-6; b += 0.5) { const ch = pat[Math.round(((b % ts) + ts) % ts * 2) % pat.length]; if (ch === 'D' || ch === 'U' || ch === 'X') strokes.push({ b, up: ch === 'U', mute: ch === 'X' }); }
        if (!strokes.length) strokes.push({ b: e.b, up: false });
        strokes.forEach((x, i) => { const nb = i + 1 < strokes.length ? strokes[i + 1].b : e.b + e.d, dur = x.mute ? 0.05 : Math.min(2.5, (nb - x.b) * st.spb * 0.98);
          if (x.mute) { st.listenSrc.push(...A.strum(notes, st.origin + x.b * st.spb, dur, k, 0.45)); A.drum && A.drum('hat', st.origin + x.b * st.spb, 0.5); return; }
          st.listenSrc.push(...A.strum(x.up ? notes.slice().reverse().slice(0, Math.max(3, notes.length - 2)) : notes, st.origin + x.b * st.spb, dur, k, x.up ? 0.55 : 0.8)); });
      } else if (e.c) st.listenSrc.push(...A.strum(M.shapeNotes(e.c, st.instr), t, Math.min(d, 2.5), k));
      else st.listenSrc.push(this.playNote(e, t, Math.min(d, 2), k, 0.9));
    }
  },
  resize() { const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); /* højst 2× – skarpt nok og meget lettere for telefonen */ cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); this.dpr = d; },
  pause() {
    const st = this.st; if (!st || st.done || st.paused || st.listen) return;
    st.paused = true; st.pausedBeat = st.beat;
    $('#pauseL').innerHTML = `<div class="disp" style="font-size:48px">Pause</div>
      <button class="btn pri block" style="max-width:320px" id="pz1">${I.play}Fortsæt</button>
      <button class="btn block" style="max-width:320px" id="pz2">${I.restart}Start forfra</button>
      ${st.practice ? '' : `<div class="chips" id="pzSp" style="justify-content:center;max-width:320px">${[[0.5,'50 %'],[0.75,'75 %'],[1,'100 %']].map(([v, l]) => `<button class="chip ${!st.trainer && Math.abs(st.speed - v) < 0.01 ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}<button class="chip ${S.wait ? 'on' : ''}" id="pzW">Vent på mig</button></div><div class="mut small" style="text-align:center;max-width:320px">Tempo og "Vent på mig" gælder, når du starter forfra</div>`}
      <button class="btn block" style="max-width:320px" id="pz3">${I.close}Afslut</button>`;
    $('#pauseL').classList.add('show');
    if ($('#pzSp')) { $('#pzSp').querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.trainer = false; S.speed = +b.dataset.v; save(); $('#pzSp').querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); }); $('#pzW').onclick = ev => { S.wait = !S.wait; save(); ev.currentTarget.classList.toggle('on', S.wait); }; }
    $('#pz1').onclick = () => this.resume(); $('#pz2').onclick = () => { const d = st.def, pr = st.practice; this.stop(true); this.start(d, pr ? { practice: pr } : {}); }; $('#pz3').onclick = () => this.stop();
  },
  async resume() {
    const st = this.st; if (!st || !st.paused) return;
    if (!A.micOn() && !(await needMic())) return;
    if (this.st !== st) return;
    $('#pauseL').classList.remove('show');
    // genoptag én takt før med indtælling
    const rb = Math.max(-st.ts, Math.floor(st.pausedBeat) - st.ts);
    const fb = Math.ceil(st.pausedBeat);
    for (const e of st.ev) if (e.state === 'pending' && e.b < fb) { /* allerede passeret – bevares som pending og bedømmes normalt */ }
    st.origin = A.ctx.currentTime + 0.4 - rb * st.spb; st.clickNext = rb; st.firstBeat = rb + st.ts; st.beat = rb;
    st.paused = false; st.lastRealT = A.ctx.currentTime;
  },
  stop(silent) {
    const st = this.st; cancelAnimationFrame(this.raf);
    if (st && st.listenSrc) st.listenSrc.forEach(s => { try { s.stop(); } catch (e) {} });
    if (st && !st.listen) this.addTime(st);
    this.st = null; A.stopMic(); keepAwake(false);
    $('#play').classList.remove('show'); $('#pauseL').classList.remove('show');
    if (!silent) render();
  },
  addTime(st) { if (st.activeSec > 0) { const k = dayKey(), was = S.days[k] || 0; S.days[k] = was + Math.round(st.activeSec); st.activeSec = 0;
    if (was < 60 && S.days[k] >= 60) { const n = streak(); if (n > 0 && n % 7 === 0 && (S.shields || 0) < SHIELD_MAX) { S.shields = (S.shields || 0) + 1; setTimeout(() => toast(n + ' dage i træk – du har fået et streak-skjold', 3200), 1600); } }
    save(); } },
  feedback(t, c) { const st = this.st; st.fbText = t; st.fbColor = c; st.fbT = performance.now(); },
  judge(e, rating, offset) {
    const st = this.st;
    e.state = 'hit'; e.rating = rating; e.hitT = performance.now(); e.off = offset;
    const pts = rating === 'perfekt' ? 100 : rating === 'god' ? 70 : 40;
    st.combo++; st.bestCombo = Math.max(st.bestCombo, st.combo);
    const m0 = st.mult; st.mult = Math.min(4, 1 + Math.floor(st.combo / 8));
    st.score += pts * st.mult; st.hits++; st[rating === 'perfekt' ? 'perfect' : rating === 'god' ? 'good' : 'ok']++;
    if (st.mult > m0) { haptic(25); st.banner = { text: 'Point ×' + st.mult, t: performance.now() }; }
    else if (st.combo % 25 === 0) st.banner = { text: st.combo + ' i træk!', t: performance.now() };
    st.sparks.push({ s: e.s, chord: !!e.c, t: performance.now(), col: rating === 'perfekt' ? '#ffd27a' : '#eef0f3', n: rating === 'perfekt' ? 14 : 8 });
    (e.bar != null) && (st.barHit[e.bar] = (st.barHit[e.bar] || 0) + 1);
    const late = offset != null && Math.abs(offset) > 0.08 && rating !== 'perfekt' ? (offset > 0 ? ' · lidt sent' : ' · lidt tidligt') : '';
    this.feedback((rating === 'perfekt' ? 'Perfekt' : rating === 'god' ? 'Godt' : 'OK') + late, rating === 'perfekt' ? '#8fd694' : rating === 'god' ? '#c9e58f' : '#ffd27a');
  },
  missed(e) {
    const st = this.st; e.state = 'miss'; e.hitT = performance.now(); st.miss++; st.combo = 0; st.mult = 1;
    const pcn = m => M.name(m).replace(/-?\d+$/, '');
    if (e.c) {
      // sig hvilken streng der ikke klinger i grebet (fx en finger, der dæmper B-strengen)
      const ins = M.INSTR[st.instr], sh = ins.view === 'tab' && M.CH[e.c] ? M.CH[e.c][M.shapeKey(st.instr)] : null;
      const sn = si => (ins.strings.length === 6 && si === ins.strings.length - 1) ? 'e' : M.name(ins.strings[si]).replace(/-?\d+$/, '');
      const miss = e.cmMiss && sh ? sh.map((f, si) => f >= 0 && e.cmMiss.includes(((ins.strings[si] + f) % 12 + 12) % 12) ? si : -1).filter(si => si >= 0) : [];
      const nm = miss.map(sn), lst = nm.length === 1 ? nm[0] : nm.slice(0, -1).join('-, ') + '- og ' + nm[nm.length - 1];
      this.feedback(miss.length >= 1 && miss.length <= 3 ? M.chordLabel(e.c) + ': ' + lst + '-strengen klinger ikke' : 'Missede ' + M.chordLabel(e.c), '#ff8a7a');
    }
    else if (e.t === 'b' && e.heard != null && e.heard < e.m - 0.5 && e.heard > e.m - e.bend - 0.8) this.feedback('Bøj længere – helt op til ' + pcn(e.m), '#ff8a7a');
    else if (e.pv && (e.t === 'h' || e.t === 'p') && (e.heard == null || Math.round(e.heard) === e.pv.m)) this.feedback(e.t === 'h' ? 'Hammer-on: slå fingeren hårdt og hurtigt ned' : 'Pull-off: træk fingeren lidt nedad, så strengen plukkes', '#ff8a7a');
    else if (e.pv && e.t === 's' && (e.heard == null || Math.round(e.heard) === e.pv.m)) this.feedback('Slide: hold trykket hele vejen til ' + e.f + '. bånd', '#ff8a7a');
    else if (e.heard != null && Math.round(e.heard) !== e.m) {
      const ins = M.INSTR[st.instr], h = Math.round(e.heard), pc = m => M.name(m).replace(/-?\d+$/, '');
      const sn = si => (ins.strings.length === 6 && si === ins.strings.length - 1) ? 'e' : pc(ins.strings[si]);
      const open = ins.view === 'tab' ? ins.strings.indexOf(h) : -1;
      const want = ins.view === 'tab' && e.s != null ? sn(e.s) + '-strengen' + (e.f ? ' ' + e.f + '. bånd' : ' løs') : pc(e.m);
      if (open >= 0 && open !== e.s) this.feedback('Du ramte ' + sn(open) + '-strengen – spil ' + want, '#ff8a7a');
      else if (h % 12 === e.m % 12) this.feedback('Rigtig tone, forkert oktav – spil ' + want, '#ff8a7a');
      else this.feedback('Du spillede ' + pc(h) + ' – spil ' + want, '#ff8a7a');
    }
    else this.feedback('Missede ' + M.name(e.m), '#ff8a7a');
  },
  // afspil en tone med dens teknik (bend, slide, legato, palm mute, vibrato)
  playNote(e, t, dur, k, vol) {
    if (e.bend) return A.play(e.m - e.bend, t, dur, k, vol, { to: e.bend, at: Math.min(0.08, dur * 0.2), glide: Math.min(0.16, dur * 0.4), vib: e.d >= 2 && dur > 0.9 });
    if (e.pv && e.t === 's') return A.play(e.m, t, dur, k, vol * 0.85, { from: e.pv.m - e.m, glide: 0.07, skip: 0.01 });
    if (e.pv && (e.t === 'h' || e.t === 'p')) return A.play(e.m, t, dur, k, vol * (e.t === 'h' ? 0.7 : 0.8), { skip: 0.012 });
    if (e.t === 'pm') return A.play(e.m, t, Math.min(dur, 0.2), k, vol * 0.8);
    if (e.t === 'v') return A.play(e.m, t, dur, k, vol, { vib: true });
    return A.play(e.m, t, dur, k, vol);
  },
  pitchOk(p, m) {
    const ins = M.INSTR[this.st.instr];
    if (ins.pcOnly) { let d = ((p - m) % 12 + 12) % 12; if (d > 6) d -= 12; return Math.abs(d) < 0.5; }
    const d = p - m; return Math.abs(d) < 0.6 || (ins.octaveOk && (Math.abs(d - 12) < 0.6 || Math.abs(d + 12) < 0.6));
  },
  frame() {
    const st = this.st; if (!st) return;
    this.raf = requestAnimationFrame(() => this.frame());
    const ctx = A.ctx, now = ctx.currentTime, spb = st.spb;
    if (st.paused) { this.draw(); return; }
    const realDt = Math.min(0.1, now - st.lastRealT); st.lastRealT = now;
    // taktslag
    let beat = (now - st.origin) / spb;
    if (st.wait && beat > st.firstBeat) {
      const blk = st.ev.find(e => e.state === 'pending');
      if (blk && beat > blk.b) { st.origin = now - blk.b * spb; beat = blk.b; st.waiting = true; } else st.waiting = false;
    }
    st.beat = beat;
    if (beat > 0) st.activeSec += realDt;
    // metronom / indtælling
    while (st.clickNext < beat + 0.35 / spb + 1 && (st.clickNext < st.firstBeat || (st.metro && !st.wait && st.clickNext <= st.built.beats))) {
      const k = st.clickNext, t = st.origin + k * spb;
      if (t > now - 0.02) A.click(t, ((k % st.ts) + st.ts) % st.ts === 0, k < st.firstBeat ? 0.6 : 0.35);
      st.clickNext++;
    }
    // gehør: Takt spiller figuren, før det er din tur
    if (st.demoEv) {
      while (st.demoNext < st.demoEv.length && st.demoEv[st.demoNext].b < beat + 0.35 / spb + 0.5) {
        const e = st.demoEv[st.demoNext], t = st.origin + e.b * spb;
        if (t > now - 0.02) { if (e.c) { try { A.strum(M.shapeNotes(e.c, st.instr === 'eguitar' ? 'guitar' : st.instr), t, e.d * spb * 0.9, this.kind(), 0.8); } catch (err) {} } else this.playNote(e, t, e.d * spb * 0.9, this.kind(), 0.9); }
        st.demoNext++;
      }
    }
    // trommer og bas (valgfrit, kun med høretelefoner)
    if (st.band) {
      while (st.drumNext < (beat + 0.35 / spb + 1) * 2 && st.drumNext < st.built.beats * 2) {
        const k8 = st.drumNext, t = st.origin + k8 * 0.5 * spb, inBar = (k8 / 2) % st.ts;
        if (t > now - 0.02 && k8 >= 0) {
          A.drum('hat', t, k8 % 2 ? 0.6 : 1);
          if (k8 % 2 === 0) {
            if (inBar === 0 || (st.ts === 4 && inBar === 2)) A.drum('kick', t);
            else if (st.ts !== 3 || inBar >= 1) A.drum('snare', t, st.ts === 3 ? 0.6 : 1);
            const ch = st.built.kind === 'chords' && st.ev.find(e => e.c && e.b <= k8 / 2 + 1e-6 && e.b + e.d > k8 / 2 + 1e-6);
            if (ch) { const r = ch.c.match(/^[A-G][#b]?/); if (r) { let m = M.parse(r[0] + '2'); while (m < 40) m += 12; while (m > 51) m -= 12; A.play(m, t, spb * 0.9, 'bass', 0.55); } }
          }
        }
        st.drumNext++;
      }
    }
    // analyse
    if (!st.listen) {
      const r = A.analyze(analyzeOpts(st.instr, st.built.kind === 'chords'));
      if (r) {
        st.rms = r.rms; st.gate = r.gate; if (r.rms > (st.rmsMax || 0)) st.rmsMax = r.rms;
        const lat = S.latency / 1000;
        const tb = t => st.wait ? beat : (t - lat - st.origin) / spb;
        for (const o of r.onsets) { st.onsets.push(tb(o)); st.allOns.push(tb(o)); } if (st.onsets.length > 40) st.onsets.splice(0, st.onsets.length - 40);
        const db = tb(r.t); r.nOnB = r.nOn != null ? tb(r.nOn) : null;
        st.heard = r.npitch != null ? r.npitch : r.pitch;
        if (st.heard != null && st.built.kind === 'notes') { st.trail.push({ b: beat, p: st.heard }); }
        if (st.trail.length > 400) st.trail.shift();
        this.evaluate(r, db, beat);
      }
    } else {
      for (const e of st.ev) if (e.state === 'pending' && beat >= e.b) { e.state = 'hit'; e.rating = 'listen'; e.hitT = performance.now(); }
    }
    // slut?
    if (beat > st.built.beats + 0.5 && st.ev.every(e => e.state !== 'pending')) { this.finish(); return; }
    this.draw();
  },
  evaluate(r, db, beat) {
    const st = this.st, spb = st.spb, eB = EARLY / spb, lB = LATE / spb, voice = M.INSTR[st.instr].pcOnly;
    for (let i = 0; i < st.ev.length; i++) {
      const e = st.ev[i]; if (e.state !== 'pending') continue;
      if (e.b - eB > db && !(st.wait && beat >= e.b)) break; // kommende toner
      const prev = st.ev[i - 1];
      if (voice) {
        const end = e.b + Math.max(0.5, e.d * 0.9);
        if (db >= e.b - 0.1 && db <= end) {
          e.tot++;
          const ok = r.pitch != null && this.pitchOk(r.pitch, e.m);
          if (ok) { e.good++; e.run++; } else e.run = 0;
          if (r.pitch != null) e.heard = r.pitch;
          if (st.wait && e.run * (1 / 60) > 0.35) { this.judge(e, 'god', null); continue; }
        }
        if (!st.wait && db > end) {
          const ratio = e.tot ? e.good / e.tot : 0;
          if (ratio >= 0.35) this.judge(e, ratio >= 0.7 ? 'perfekt' : ratio >= 0.5 ? 'god' : 'ok', null); else this.missed(e);
        }
        continue;
      }
      const lBe = (e.t === 'b' ? lB + 0.22 / spb : lB) + (i === 0 ? 0.15 / spb : 0); // en bend tager tid at nå op; den første tone må komme lidt sent, mens man finder ind i det
      const leg = !!e.pv && (e.t === 'h' || e.t === 'p' || e.t === 's'); // ingen nyt anslag – tiden måles på tonen selv
      const inWin = (db >= e.b - eB && db <= e.b + lBe) || (st.wait && beat >= e.b - eB);
      if (inWin) {
        let match;
        if (e.c) { const cm = A.chordMatch(r.chroma, e.c, st.instr); match = cm.ok; if (!cm.ok && r.chroma && cm.missing && cm.missing.length) e.cmMiss = cm.missing; else if (cm.ok) e.cmMiss = null;
          // powerakkorder deler toner med naboerne (D5 = D+A, A5 = A+E): den dybeste tone skal høre til akkorden
          if (match && M.CH[e.c] && M.CH[e.c].power) { const hp = r.npitch != null ? r.npitch : r.pitch; if (hp != null && !(st.chordPcs[e.c] || []).includes(((Math.round(hp) % 12) + 12) % 12)) match = false; } }
        else {
          // tonen i det nye anslag (npitch) går forud – strenge der stadig klinger, må ikke snyde
          // den nye tone tæller kun, hvis dens anslag ligger i denne tones vindue
          const nOk = r.npitch != null && (st.wait || (r.nOnB != null && r.nOnB >= e.b - eB - 0.05 / spb));
          match = (nOk && this.pitchOk(r.npitch, e.m)) || (r.pitch != null && this.pitchOk(r.pitch, e.m));
          if (leg && !st.wait && db < e.b + 0.035 / spb) match = false; // legato på samme streng: den gamle tone stopper, når den nye kommer – så den kan ikke tælle
          if (match && !leg && e.t !== 'b' && r.pitch != null && Math.abs(r.pitch - e.m) < 0.6 && (e.devs || (e.devs = [])).length < 10) e.devs.push(r.pitch - e.m); // til stemnings-tjekket
          const hp = r.npitch != null ? r.npitch : r.pitch; if (hp != null) e.heard = hp;
        }
        const same = prev && (e.c ? prev.c === e.c : prev.m === e.m) && (e.b - (prev.b + prev.d)) < 1.01;
        const ons = st.onsets.filter(o => o >= e.b - eB - 0.05 / spb && o <= db + 0.02);
        // ved gentaget tone tæller kun frames efter et nyt anslag, og de rigtige skal være i overtal
        // (en "anden" tone under strengenes område – fx en stortromme fra højttaleren – tæller ikke imod)
        const lowS = M.INSTR[st.instr].strings ? M.INSTR[st.instr].strings[0] - 0.6 : 0, hpv = r.npitch != null ? r.npitch : r.pitch;
        if (same && ons.length && (e.c ? r.chroma : (hpv != null && hpv >= lowS))) { if (match) e.after = (e.after || 0) + 1; else e.other = (e.other || 0) + 1; }
        if (match) {
          e.mf++; if (e.first == null) e.first = db;
          // klangen efter anslaget kan være broget (klik, trommer, strenge der stadig klinger) – kræv et klart flertal, ikke et absolut
          const ok = e.mf >= 2 && (!same || (ons.length > 0 && (e.after || 0) >= 2 && (e.after || 0) * 1.5 > (e.other || 0)));
          if (ok) {
            const ob = leg ? e.first - 0.05 / spb : ons.length ? ons.reduce((a, b) => Math.abs(b - e.b) < Math.abs(a - e.b) ? b : a) : e.first;
            const off = st.wait ? 0 : (ob - e.b) * spb, wide = leg || e.t === 'b' ? 1.4 : 1;
            const rating = st.wait ? 'god' : Math.abs(off) < 0.09 * wide ? 'perfekt' : Math.abs(off) < 0.17 * wide ? 'god' : 'ok';
            this.judge(e, rating, off);
          }
        }
      }
      if (!st.wait && db > e.b + lBe && e.state === 'pending') this.missed(e);
      if (st.wait) break; // kun den første ventende i vent-tilstand
    }
  },
  finish() {
    const st = this.st; cancelAnimationFrame(this.raf);
    if (st.listen) { const d = st.def; this.stop(); setTimeout(() => openPre(d), 250); return; }
    st.done = true;
    const total = st.ev.length, acc = total ? st.hits / total : 0;
    const def = st.def, instr = st.instr, practice = st.practice;
    // takter: træfprocent pr. takt
    const bars = Object.keys(st.barTot).map(Number).sort((a, b) => a - b).map(b => ({ b, acc: (st.barHit[b] || 0) / st.barTot[b] }));
    let hard = null;
    { let wi = -1; bars.forEach((x, i) => { if (x.acc < 0.8 && (wi < 0 || x.acc < bars[wi].acc)) wi = i; });
      if (wi >= 0) { let f = wi, t = wi; if (bars[wi + 1] && bars[wi + 1].acc < 0.8) t = wi + 1; else if (bars[wi - 1] && bars[wi - 1].acc < 0.8) f = wi - 1; hard = { from: bars[f].b, to: bars[t].b, m: bars[wi].acc }; } }
    if (practice) {
      this.addTime(st); this.stop(true);
      openSheet(`<div style="text-align:center"><div class="disp" style="font-size:40px;line-height:1">${acc >= 0.9 ? 'Det sidder!' : acc >= 0.6 ? 'Tæt på' : 'Bliv ved'}</div>
        <div class="mut" style="margin:8px 0 16px">${Math.round(acc * 100)} % ramt i takt ${practice.from + 1}${practice.to !== practice.from ? '–' + (practice.to + 1) : ''} ved ${Math.round(practice.speed * 100)} % tempo</div></div>
        <div class="row"><button class="btn" style="flex:1" id="rA">${I.restart}Øv igen</button><button class="btn pri" style="flex:1.4" id="rS">Spil hele sangen ${I.play}</button></div>`, () => render());
      $('#rA').onclick = () => { sheetClose = null; closeSheet(); Game.start(def, { practice }); };
      $('#rS').onclick = () => { sheetClose = null; closeSheet(); Game.start(def, {}); };
      return;
    }
    let trMsg = '';
    if (st.trainer) {
      if (!S.trSp) S.trSp = {};
      const sp = st.speed, up = acc >= 0.9 && sp < 1;
      if (up) S.trSp[def.id] = Math.min(1, Math.round((sp + 0.1) * 10) / 10);
      trMsg = up ? `Tempotræner: flot! Næste runde i ${Math.round(S.trSp[def.id] * 100)} %` : sp >= 1 && acc >= 0.9 ? 'Tempotræner: du spiller i fuldt tempo!' : `Tempotræner: ram 90 % for at gå op fra ${Math.round(sp * 100)} %`;
    }
    let stars = acc >= 0.95 ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 ? 1 : 0;
    const capped = (st.speed < 1 || st.wait) && stars > 2; if (capped) stars = 2;
    const key = instr + ':' + def.id, prev = S.best[key];
    const isBest = !prev || st.score > prev.score || stars > prev.stars;
    if (M.INSTR[instr].view === 'tab' && st.built.kind !== 'chords') { if (!S.strStats) S.strStats = {}; const ss = S.strStats[instr] || (S.strStats[instr] = {});
      for (const e of st.ev) if (e.s != null && !(e.t && e.t !== 'pm' && e.t !== 'v')) { const v = ss[e.s] || (ss[e.s] = [0, 0]); v[1]++; if (e.state === 'hit') v[0]++; } }
      if (st.hasTech && !practice) { if (!S.techStats) S.techStats = {}; const ts = S.techStats[instr] || (S.techStats[instr] = {});
        for (const e of st.ev) if (e.t === 'h' || e.t === 'p' || e.t === 's' || e.t === 'b') { const v = ts[e.t] || (ts[e.t] = [0, 0]); v[1]++; if (e.state === 'hit') v[0]++; } }
    if (!S.hist) S.hist = {}; (S.hist[key] = (S.hist[key] || []).concat([Math.round(acc * 100)])).splice(0, Math.max(0, S.hist[key].length - 12));
    if (!S.played) S.played = {}; S.played[instr + ':' + (def.base || def.id)] = Date.now();
    if (!S.lastBars) S.lastBars = {}; if (bars.length > 1) S.lastBars[key] = bars.map(x => [x.b, Math.round(x.acc * 100)]); // takt for takt – vises på sangens side
    const inCourses = M.COURSES[instr].filter(c => c.items.some(x => x.id === def.id)), doneBefore = inCourses.filter(c => courseProg(instr, c).done).map(c => c.id);
    if (isBest) S.best[key] = { stars: Math.max(stars, prev ? prev.stars : 0), score: Math.max(st.score, prev ? prev.score : 0), acc: Math.max(acc, prev ? prev.acc : 0) };
    let xp = Math.round(st.score / 10) + stars * 10;
    const dBonus = stars >= 1 && dailyEx(instr).id === def.id && !dailyDone(instr);
    if (dBonus) { dailyState().done[instr] = 1; S.dailyN = (S.dailyN || 0) + 1; xp += DAILY_XP; }
    const WO = workout(instr); let woBonus = false;
    if (stars >= 1 && WO.ids.includes(def.id) && !WO.done[def.id]) { WO.done[def.id] = 1; if (WO.ids.every(id => WO.done[id])) { woBonus = true; xp += WO_XP; } }
    let concNext = null, concHtml = '', concPill = '';
    if (st.concert && CONCERT && CONCERT.ids[CONCERT.i] === def.id) {
      CONCERT.accs.push(acc); CONCERT.stars.push(stars); CONCERT.i++;
      if (CONCERT.i < CONCERT.ids.length) { concNext = M.findEx(instr, CONCERT.ids[CONCERT.i]); concPill = `Koncert · sang ${CONCERT.i} af ${CONCERT.ids.length} klaret`; }
      else { const avg = CONCERT.accs.reduce((a, b) => a + b, 0) / CONCERT.accs.length, tot = CONCERT.stars.reduce((a, b) => a + b, 0), ok = avg >= 0.8;
        if (ok) { xp += CONCERT_XP; S.concerts = (S.concerts || 0) + 1; }
        concHtml = `<div class="card" style="padding:14px;margin-top:10px;text-align:center;background:linear-gradient(180deg,rgba(255,178,62,.14),transparent)"><div class="kick">Koncerten er slut</div><div class="disp" style="font-size:34px;line-height:1.05;margin-top:4px">${Math.round(avg * 100)} % i snit · ${tot} ★</div><div class="mut small" style="margin-top:4px">${CONCERT.ids.map((id, k) => esc((M.findEx(instr, id) || {}).title || id) + ' ' + Math.round(CONCERT.accs[k] * 100) + ' %').join(' · ')}</div>${ok ? `<div style="display:inline-block;margin-top:8px;padding:5px 12px;border-radius:999px;background:var(--amber);color:#0a0a0b;font-weight:700;font-size:13px">Stærk koncert · +${CONCERT_XP} XP</div>` : '<div class="mut small" style="margin-top:6px">Over 80 % i snit giver bonus – prøv igen!</div>'}</div>`;
        CONCERT = null; }
    }
    const WK = weekly(instr); let wkBonus = false; if (WK && !WK.done && WK.id === def.id && stars >= 2) { WK.done = true; wkBonus = true; xp += WEEK_XP; S.weekDone = (S.weekDone || 0) + 1; }
    const woNext = WO.ids.find(id => !WO.done[id] && id !== def.id);
    const lv0 = level().l; S.xp += xp; S.last[instr] = def.id; const lv = level();
    const bBefore = new Set(this.badgeSnap || []);
    this.addTime(st);
    this.stop(true);
    if (stars >= 1) haptic(40);
    const newB = badges().filter(b => b.ok && !bBefore.has(b.t));
    if (newB.length && this.badgeSnap) setTimeout(() => toast('Nyt mærke: ' + newB.map(b => b.t).join(', ')), 900);
    const nxt = woNext && WO.ids.includes(def.id) ? M.findEx(instr, woNext) : stars >= 1 ? nextLesson(instr) : null;
    const msg = stars === 3 ? 'Fantastisk!' : stars === 2 ? 'Rigtig godt!' : stars === 1 ? 'Godt gået!' : 'Øvelse gør mester';
    const barsHtml = bars.length > 1 ? `<div class="card" style="padding:14px;margin-top:12px"><div style="font-weight:600;font-size:15px;margin-bottom:10px">Sådan gik det, takt for takt</div>
        <div style="display:flex;gap:3px;align-items:flex-end;height:56px">${bars.map(x => `<div style="flex:1;border-radius:3px;height:${Math.max(12, Math.round(x.acc * 100))}%;background:${x.acc >= 0.9 ? 'var(--ok)' : x.acc >= 0.6 ? 'var(--amber)' : 'var(--bad)'}"></div>`).join('')}</div>
        <div class="mut small" style="margin-top:8px">${hard ? `Takt ${hard.from + 1}${hard.to !== hard.from ? '–' + (hard.to + 1) + ' var svære' : ' var svær'}` : 'Jævnt hele vejen – flot!'}</div></div>` : '';
    let strHtml = '';
    { const ins = M.INSTR[instr]; if (ins.view === 'tab' && st.built.kind !== 'chords') {
      const tot = {}, miss = {}; for (const e of st.ev) if (e.s != null && !(e.t && e.t !== 'pm' && e.t !== 'v')) { /* teknik-toner har deres eget kort */ tot[e.s] = (tot[e.s] || 0) + 1; if (e.state === 'miss') miss[e.s] = (miss[e.s] || 0) + 1; }
      const worst = Object.keys(miss).map(Number).sort((a, b) => miss[b] / tot[b] - miss[a] / tot[a])[0];
      if (worst != null && miss[worst] >= 2) { const sn = (ins.strings.length === 6 && worst === 5) ? 'e' : M.name(ins.strings[worst]).replace(/-?\d+$/, '');
        strHtml = `<div class="card" style="padding:12px 14px;margin-top:10px;display:flex;gap:12px;align-items:center"><span class="kick" style="flex:none">Streng</span><div class="small">Flest fejl på <b>${sn}-strengen</b> (${miss[worst]} af ${tot[worst]}). Kig på strengenavnet til venstre på scenen, før du slår an.</div></div>`; }
    } }
    // rytme: hvor mange af slagmønstrets anslag kom i takt (kun information – påvirker ikke point)
    let rhyHtml = '';
    { const pat = st.built.kind === 'chords' && def.strum && !practice && !st.wait && !st.band ? M.strumOf(def) : null; // kun når øvelsen har et rigtigt slagmønster // med band kan højttaleren lave falske anslag
      if (pat && st.allOns.length) { const ts = st.ts, tol = 0.13 / st.spb; let exp = 0, got = 0;
        // hører mikrofonen metronomens klik? (anslag på slagene under indtællingen) – så kan slagene ikke bruges
        const clickHeard = st.metro && st.allOns.filter(o => o < -0.3 && Math.abs(o - Math.round(o)) < tol).length >= 2;
        for (let k = 0; k < st.built.beats * 2; k++) { const t = k / 2, ch = pat[Math.round(((t % ts) + ts) % ts * 2) % pat.length]; if (ch !== 'D' && ch !== 'U' && ch !== 'X') continue;
          if (clickHeard && k % 2 === 0) continue; // metronomens klik ligger på slagene – tæl kun opslagene imellem
          if (!st.ev.some(e => e.c && e.b <= t + 1e-6 && t < e.b + e.d - 1e-6)) continue; exp++; if (st.allOns.some(o => Math.abs(o - t) <= tol)) got++; }
        // ekstra anslag uden for mønstret trækker ned (ellers kunne man bare slå hele tiden)
        // kun anslag, der ligger på en ottendedel med pause i mønstret, tæller som ekstra – tilfældige knas imellem ignoreres
        let extra = 0; const onRest = o => { const k = Math.round(o * 2), t = k / 2; if (Math.abs(o - t) > tol * 0.7) return false; const ch = pat[Math.round(((t % ts) + ts) % ts * 2) % pat.length]; return ch !== 'D' && ch !== 'U' && ch !== 'X' && !(clickHeard && k % 2 === 0); };
        for (let i = 0; i < st.allOns.length; i++) { const o = st.allOns[i]; if (o < 0 || o > st.built.beats || (i && o - st.allOns[i - 1] < 0.18 / st.spb)) continue; if (onRest(o) && st.ev.some(e => e.c && e.b <= o && o < e.b + e.d)) extra++; }
        if (exp >= 8) { const ra = got / (exp + extra); if (!S.rhy) S.rhy = {}; S.rhy[instr + ':' + def.id] = Math.round(ra * 100);
          rhyHtml = `<div class="card" style="padding:12px 14px;margin-top:10px;display:flex;gap:12px;align-items:center"><span class="kick" style="flex:none">Rytme</span><div class="small"><b style="color:${ra >= 0.8 ? 'var(--ok)' : ra >= 0.55 ? 'var(--amber)' : 'var(--bad)'}">${Math.round(ra * 100)} %</b> af slagene i mønstret kom i takt.${ra < 0.8 ? ' Hold anslagshånden i gang hele tiden – ned på slaget, op imellem – også når du ikke rammer strengene.' : ' Flot, stram rytme!'}</div></div>`; } } }
    // stemnings-tjek: ligger tonerne konsekvent for højt eller lavt, er guitaren nok ikke stemt
    let tuneHtml = '';
    if (M.INSTR[instr].view === 'tab' && st.built.kind !== 'chords') {
      const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
      const all = [], byS = {}; for (const e of st.ev) if (e.devs && e.devs.length >= 2) { const dv = med(e.devs); all.push(dv); (byS[e.s] || (byS[e.s] = [])).push(dv); }
      // en halv tone ved siden af på løse strenge kan ikke være et forkert bånd – så er det stemningen
      const sm = st.ev.filter(e => e.state === 'miss' && e.heard != null && !e.t), hasOpen = st.ev.some(e => e.f === 0);
      const side = sgn => { const xs = sm.filter(e => Math.abs(e.heard - e.m - sgn) < 0.35); return xs.length >= 5 && (!hasOpen || xs.filter(e => e.f === 0).length >= 2) ? xs.length : 0; };
      const dn = side(-1), up = side(1);
      const ins = M.INSTR[instr], sn = si => (ins.strings.length === 6 && si === ins.strings.length - 1) ? 'e' : M.name(ins.strings[si]).replace(/-?\d+$/, '');
      let msg = '';
      if (Math.max(dn, up) >= 5 && Math.max(dn, up) >= st.miss * 0.5) msg = `Mange toner lød en halv tone for ${dn > up ? 'dybt' : 'højt'} – er guitaren stemt ${dn > up ? 'ned' : 'op'}? Stem den til standard (E A D G B e).`;
      else if (all.length >= 8 && Math.abs(med(all)) > 0.2) msg = `Guitaren ligger ca. ${med(all) > 0 ? '+' : '−'}${Math.round(Math.abs(med(all)) * 100)} cent for ${med(all) > 0 ? 'højt' : 'lavt'}. Stem den, så bliver genkendelsen skarpere.`;
      else { const bad = Object.keys(byS).map(Number).filter(k => byS[k].length >= 4 && Math.abs(med(byS[k])) > 0.28).sort((a, b) => Math.abs(med(byS[b])) - Math.abs(med(byS[a])))[0];
        if (bad != null) msg = `${sn(bad)}-strengen ligger ca. ${med(byS[bad]) > 0 ? '+' : '−'}${Math.round(Math.abs(med(byS[bad])) * 100)} cent ved siden af. Stem den.`; }
      if (msg) tuneHtml = `<div class="card" style="padding:12px 14px;margin-top:10px;display:flex;gap:12px;align-items:center"><span class="kick" style="flex:none">Stemning</span><div class="small" style="flex:1">${msg}</div><button class="chip" id="rTune">Stem</button></div>`;
    }
    // timing: kommer alle anslag lige meget for sent (eller tidligt), er det nok telefonens forsinkelse – tilbyd at justere
    let latHtml = '', latAdj = 0;
    if (!practice && !st.wait) {
      const offs = st.ev.filter(e => e.state === 'hit' && e.off != null && !e.c && !(e.pv && (e.t === 'h' || e.t === 'p' || e.t === 's'))).map(e => e.off).sort((a, b) => a - b);
      if (offs.length >= 12) { const med = offs[offs.length >> 1], iqr = offs[Math.floor(offs.length * 0.75)] - offs[Math.floor(offs.length * 0.25)];
        if (Math.abs(med) > 0.07 && iqr < 0.09) { latAdj = Math.round(med * 1000); const nl = Math.max(0, Math.min(400, S.latency + latAdj));
          if (nl !== S.latency) latHtml = `<div class="card" style="padding:12px 14px;margin-top:10px;display:flex;gap:12px;align-items:center"><span class="kick" style="flex:none">Timing</span><div class="small" style="flex:1">Dine toner kom i snit ${Math.abs(latAdj)} ms for ${latAdj > 0 ? 'sent' : 'tidligt'} – og meget ens. Det er nok telefonens forsinkelse.</div><button class="chip" id="rLat">Justér</button></div>`; } }
    }
    // svag lyd: mange toner uden at Takt hørte noget, og selv det kraftigste var svagt → foreslå højere følsomhed
    let sensHtml = '';
    { const silent = st.ev.filter(e => e.state === 'miss' && e.heard == null).length;
      if (!st.wait && silent >= Math.max(4, st.ev.length * 0.3) && (st.rmsMax || 0) < 0.03 && S.sens < 6)
        sensHtml = `<div class="card" style="padding:12px 14px;margin-top:10px;display:flex;gap:12px;align-items:center"><span class="kick" style="flex:none">Lyd</span><div class="small" style="flex:1">Takt hørte kun svag lyd. Læg telefonen tættere på strengene eller forstærkeren – eller skru op for følsomheden.</div><button class="chip" id="rSens">Følsomhed +</button></div>`; }
    let techHtml = '';
    if (st.hasTech) {
      const TN = { h:'Hammer-on', p:'Pull-off', s:'Slide', b:'Bend' }, TT = { h:'Slå fingeren hårdt og hurtigt ned lige bag båndet – så klinger tonen uden nyt anslag.', p:'Træk fingeren lidt nedad mod gulvet, når du slipper – så plukker den strengen.', s:'Hold trykket hele vejen, og slip først, når du er fremme ved båndet.', b:'Spil måltonen to bånd højere først, så du ved, hvor du skal hen – og bøj med tre fingre.' };
      const tt = {}; for (const e of st.ev) if (TN[e.t]) { const v = tt[e.t] || (tt[e.t] = [0, 0]); v[1]++; if (e.state === 'hit') v[0]++; }
      const ks = Object.keys(tt); if (ks.length) { const weak = ks.filter(k => tt[k][0] / tt[k][1] < 0.75).sort((a, b) => tt[a][0] / tt[a][1] - tt[b][0] / tt[b][1])[0];
        techHtml = `<div class="card" style="padding:12px 14px;margin-top:10px"><div style="display:flex;gap:12px;align-items:center"><span class="kick" style="flex:none">Teknik</span><div class="small" style="display:flex;flex-wrap:wrap;gap:4px 12px">${ks.map(k => `<span><b>${TN[k]}</b> <span style="color:${tt[k][0] / tt[k][1] >= 0.75 ? 'var(--ok)' : 'var(--bad)'}">${tt[k][0]}/${tt[k][1]}</span></span>`).join('')}</div></div>${weak ? `<div class="mut small" style="margin-top:6px">${TN[weak]}: ${TT[weak]}</div>` : ''}</div>`; }
    }
    const prHtml = hard ? `<div class="card" style="padding:14px;margin-top:10px;display:flex;gap:12px;align-items:center;background:var(--paper2)"><div style="flex:1"><div style="font-weight:600;font-size:15px">Øv det svære stykke</div>
        <div class="mut small">Takt ${hard.from + 1}${hard.to !== hard.from ? '–' + (hard.to + 1) : ''} i 70 % tempo, tre gange i træk</div></div><button class="btn" id="rP" style="padding:10px 16px">Øv</button></div>` : '';
    openSheet(`<div style="text-align:center"><div class="disp" style="font-size:44px;line-height:1">${msg}</div>
      <div style="display:flex;justify-content:center;gap:8px;margin:12px 0 4px">${[0,1,2].map(i => `<span style="width:54px;height:54px;display:inline-block;${i === 1 ? 'margin-top:-12px' : ''}"><span class="${i < stars ? 'starpop' : ''}" style="display:block;width:100%;height:100%;animation-delay:${0.15 + i * 0.22}s">${I.star(i < stars ? '#ffb23e' : '#2a2d32')}</span></span>`).join('')}</div>
      ${capped ? '<div class="mut small">Spil i 100 % tempo uden "Vent på mig" for 3 stjerner</div>' : ''}
      ${dBonus ? `<div style="display:inline-block;margin-top:8px;padding:5px 12px;border-radius:999px;border:1px solid var(--amber);color:var(--amber);font-weight:700;font-size:13px">Dagens øvelse klaret · +${DAILY_XP} XP</div>` : ''}
      ${trMsg ? `<div style="margin-top:8px;color:var(--amber);font-weight:600;font-size:14px">${trMsg}</div>` : ''}
      ${(() => { const nd = inCourses.filter(c => !doneBefore.includes(c.id) && courseProg(instr, c).done); if (!nd.length) return ''; const cs = M.COURSES[instr], nx = cs.find(c => !courseProg(instr, c).done);
        return `<div class="lvlglow" style="margin-top:10px;font-weight:700;color:var(--amber)">Trinnet «${esc(nd[0].title)}» er klaret!${nx ? ` <span class="mut" style="font-weight:500">Næste: ${esc(nx.title)}</span>` : ''}</div>`; })()}
      ${concPill ? `<div style="display:inline-block;margin-top:8px;padding:5px 12px;border-radius:999px;border:1px solid var(--amber);color:var(--amber);font-weight:700;font-size:13px">${concPill}</div><br>` : ''}
      ${wkBonus ? `<div style="display:inline-block;margin-top:8px;padding:5px 12px;border-radius:999px;background:var(--amber);color:#0a0a0b;font-weight:700;font-size:13px">Ugens udfordring klaret · +${WEEK_XP} XP</div><br>` : ''}
      ${woBonus ? `<div style="display:inline-block;margin-top:8px;padding:5px 12px;border-radius:999px;background:var(--amber);color:#0a0a0b;font-weight:700;font-size:13px">Dagens træning klaret · +${WO_XP} XP</div>` : ''}</div>
      <div class="stat3" style="margin-top:14px"><div><b>${Math.round(acc * 100)} %</b><span class="lbl">ramt</span></div><div><b>${st.score.toLocaleString('da-DK')}</b><span class="lbl">${isBest && prev ? 'ny rekord' : 'point'}</span></div><div><b>×${st.bestCombo}</b><span class="lbl">bedste serie</span></div></div>
      ${concHtml}${barsHtml}${sensHtml}${tuneHtml}${latHtml}${strHtml}${rhyHtml}${techHtml}${prHtml}${!practice && acc < 0.6 && M.canEasy(def) ? `<div class="card" style="padding:14px;margin-top:10px;display:flex;gap:12px;align-items:center"><div style="flex:1"><div style="font-weight:600;font-size:15px">For hurtigt lige nu?</div><div class="mut small">Den lette version har kun tonerne på slagene</div></div><button class="btn" id="rE" style="padding:10px 16px">Let</button></div>` : ''}
      <div class="mut small" style="text-align:center;margin:12px 0 14px">+${xp} XP · ${lv.l > lv0 ? '<b class="lvlglow" style="color:var(--amber)">Nyt niveau: ' + lv.l + '!</b>' : (lv.need - lv.cur) + ' XP til niveau ' + (lv.l + 1)} · Perfekt ${st.perfect} · Godt ${st.good} · OK ${st.ok} · Misset ${st.miss}</div>
      <div class="row"><button class="btn" style="flex:1" id="rA">${I.restart}${st.trainer ? 'Næste runde' : 'Igen'}</button>${concNext ? `<button class="btn pri" style="flex:1.4" id="rC">Næste sang ${I.play}</button>` : nxt && nxt.id !== def.id ? `<button class="btn pri" style="flex:1.4" id="rN">${woNext && WO.ids.includes(def.id) ? 'Fortsæt træning' : 'Næste'} ${I.play}</button>` : `<button class="btn pri" style="flex:1.4" id="rD">Færdig</button>`}</div>`, () => render());
    $('#rA').onclick = () => { sheetClose = null; closeSheet(); const inC = !!(concNext && CONCERT); if (inC) { CONCERT.i--; CONCERT.accs.pop(); CONCERT.stars.pop(); } Game.start(def, inC ? { concert: true } : {}); }; // midt i en koncert: prøv sangen igen uden at afbryde
    if ($('#rN')) $('#rN').onclick = () => { sheetClose = null; closeSheet(); render(); openPre(nxt); };
    if ($('#rC')) $('#rC').onclick = () => { sheetClose = null; closeSheet(); Game.start(concNext, { concert: true }); };
    if ($('#rD')) $('#rD').onclick = closeSheet;
    if ($('#rSens')) $('#rSens').onclick = ev => { S.sens = Math.min(6, Math.round((S.sens || 1) * 1.5 * 10) / 10); save(); ev.currentTarget.textContent = 'Følsomhed ' + S.sens + ' ✓'; ev.currentTarget.disabled = true; haptic(20); };
    if ($('#rLat')) $('#rLat').onclick = ev => { S.latency = Math.max(0, Math.min(400, S.latency + latAdj)); S.latencyMeasured = false; save(); ev.currentTarget.textContent = S.latency + ' ms ✓'; ev.currentTarget.disabled = true; haptic(20); toast('Forsinkelsen er nu ' + S.latency + ' ms'); };
    if ($('#rTune')) $('#rTune').onclick = () => { sheetClose = null; closeSheet(); tab = 'tool'; toolSeg = 'tuner'; renderTabs(); render(); };
    if ($('#rE')) $('#rE').onclick = () => { sheetClose = null; closeSheet(); setTimeout(() => openPre(M.easyOf(def)), 220); };
    if ($('#rP')) $('#rP').onclick = () => { sheetClose = null; closeSheet(); Game.start(def, { practice: { from: hard.from, to: hard.to, speed: Math.min(0.7, S.speed), loops: 3 } }); };
  },

  // ---------- Tegning ----------
  draw() {
    const st = this.st; if (!st) return;
    const d = this.dpr, W = cv.width, H = cv.height, c = g2;
    c.clearRect(0, 0, W, H);
    const ins = M.INSTR[st.instr];
    const nowX = Math.max(W * 0.2, 70 * d), beat = st.beat;
    const pxB0 = 92 * d * Math.max(0.8, Math.min(1.4, st.spb / 0.6)) * (st.minGap <= 0.26 ? 1.3 : 1) * (S.zoom || 1); // sekstendedele får lidt mere plads; S.zoom = brugerens valg
    const pxB = st.built.kind === 'chords' ? Math.min(pxB0, (W - nowX) / 8.5) : pxB0; // pixels pr. taktslag – akkorder: mindst ~8 slag frem
    const X = b => nowX + (b - beat) * pxB;
    // takt-linjer
    c.lineWidth = 1 * d;
    for (let b = Math.floor(beat - nowX / pxB); ins.view !== 'tab' && b < beat + (W - nowX) / pxB + 1; b++) {
      if (b < 0 || b > st.built.beats) continue;
      const x = X(b); c.strokeStyle = b % st.ts === 0 ? 'rgba(220,224,230,.16)' : 'rgba(220,224,230,.05)';
      c.beginPath(); c.moveTo(x, 10 * d); c.lineTo(x, H - 10 * d); c.stroke();
    }
    if (ins.view === 'tab') this.drawTab(c, W, H, d, X, nowX, pxB);
    else this.drawRoll(c, W, H, d, X, nowX, pxB);
    this.updateNext();
    // nu-linje
    if (ins.view !== 'tab') { c.save(); c.shadowColor = 'rgba(255,178,62,.8)'; c.shadowBlur = 16 * d; c.fillStyle = '#ffb23e'; c.fillRect(nowX - 2 * d, 6 * d, 4 * d, H - 12 * d); c.restore(); }
    // indtælling
    if (beat < st.firstBeat) {
      const n = Math.ceil(st.firstBeat - beat);
      if (n >= 1 && n <= st.ts) { c.fillStyle = 'rgba(238,240,243,.95)'; c.font = `700 ${120 * d}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), W * 0.62, H / 2); }
    }
    if (st.waiting) { c.fillStyle = 'rgba(255,178,62,.95)'; c.font = `700 ${20 * d}px Barlow, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('VENTER PÅ DIG …', nowX + 12 * d, 6 * d); }
    // HUD
    $('#pProg').style.width = Math.max(0, Math.min(100, beat / st.built.beats * 100)) + '%';
    $('#pScore').textContent = st.score.toLocaleString('da-DK');
    if (!st.listen) {
      const tot = st.ev.length, acc = tot ? st.hits / tot : 0, ns = acc >= 0.95 ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 ? 1 : 0;
      if (ns !== this.starsShown) { this.starsShown = ns; $('#pStars').innerHTML = [0,1,2].map(i => I.star(i < ns ? '#ffb23e' : '#2a2d32')).join(''); }
      const hn = st.built.kind === 'chords' ? (st.rms > st.gate ? 'hører lyd' : '–') : (st.heard != null ? M.name(Math.round(st.heard)).replace(/-?\d+$/, '') : '–');
      // hører Takt slet ingenting, mens tonerne ryger forbi, så sig det – en elguitar uden forstærker er meget svag
      const pnow = performance.now(); if (st.rms > st.gate || !st.lastSound) st.lastSound = pnow;
      const deaf = !st.wait && st.miss >= 3 && st.combo === 0 && pnow - st.lastSound > 5000;
      $('#heard').innerHTML = deaf ? `<span style="color:var(--amber)">Hører intet – hold telefonen tæt på strengene eller forstærkeren</span>` : st.rms > st.gate ? `<b>Hører dig: ${esc(hn)}</b>` : `<span class="mut">Lytter …${A.input && A.input.label ? '' : ' · mikrofon'}</span>`;
      $('#mDot').classList.toggle('on', st.rms > st.gate);
      $('#meter i').style.width = Math.min(100, Math.sqrt(st.rms) * 260) + '%';
      const age = performance.now() - st.fbT;
      $('#fb').textContent = age < 1100 ? st.fbText : ''; $('#fb').style.color = st.fbColor; $('#fb').style.opacity = age < 1100 ? Math.min(1, (1100 - age) / 300) : 0;
    }
  },
  updateNext() {
    const st = this.st, box = $('#nextBox'); if (!st) return;
    const i = st.ev.findIndex(e => e.state === 'pending' && e.b + e.d > st.beat - 0.01);
    const key = i + ':' + st.combo + ':' + st.mult;
    if (key === this.nextKey) return; this.nextKey = key;
    const cmb = `<div class="cmb"><div id="pCombo">${st.combo >= 2 ? '×' + st.combo : ''}</div><div class="lbl" style="${st.mult > 1 ? 'color:var(--amber)' : ''}">${st.combo >= 2 ? (st.mult > 1 ? 'point ×' + st.mult : 'i træk') : ''}</div></div>`;
    if (i < 0) { box.innerHTML = cmb; return; }
    const e = st.ev[i], ins = M.INSTR[st.instr];
    const pc = m => M.name(m).replace(/-?\d+$/, '');
    if (st.demoEv) {
      const dm = st.demoEv.find(x => x.b + x.d > st.beat - 0.01);
      if (dm && dm.b < e.b) {
        if (this.nextKey === 'demo:' + dm.b) return; this.nextKey = 'demo:' + dm.b;
        box.innerHTML = `<div class="pearlN" style="background:transparent;border:3px solid #e6e1d8;color:#e6e1d8">♪</div><div style="min-width:0"><div class="w1">Lyt til Takt</div><div class="w2">spil det samme bagefter</div></div>` + cmb; return;
      }
    }
    if (e.c) {
      const up = []; for (let j = i + 1; j < st.ev.length && up.length < 3; j++) if (st.ev[j].c && st.ev[j].c !== e.c && !up.includes(st.ev[j].c)) up.push(st.ev[j].c);
      box.innerHTML = `<div class="chordN">${esc(M.chordLabel(e.c))}</div><div style="min-width:0"><div class="w1">${st.beat < e.b ? 'Næste akkord' : 'Slå an nu'}</div><div class="w2">${up.length ? 'derefter ' + up.map(c => esc(M.chordLabel(c))).join(' · ') : '&nbsp;'}</div></div>` + (ins.view === 'tab' && st.instr !== 'bass' ? `<div style="margin-left:auto;display:flex;align-items:center;gap:12px"><div style="flex:none;color:var(--ink);opacity:.95">${chordSvg(e.c, st.instr === 'eguitar' ? 'guitar' : st.instr, 64)}</div>${cmb}</div>` : cmb);
      return;
    }
    const nxt = st.ev.slice(i + 1, i + 4).filter(x => !x.c);
    const sName = si => (ins.strings.length === 6 && si === 5) ? 'e' : pc(ins.strings[si]);
    const where = st.demoEv ? 'Din tur' + (ins.view === 'tab' ? ` · ${sName(e.s)}-strengen ${e.f === 0 ? 'løs' : e.f + '. bånd'}` : '') : ins.view === 'tab' ? `${sName(e.s)}-strengen · ${e.f === 0 ? 'løs' : e.f + '. bånd'}` : (st.beat < e.b ? 'Næste tone' : 'Spil nu');
    const TW = { h:'hammer-on', p:'pull-off', s:'slide', pm:'palm mute', v:'vibrato' }, tw = e.t === 'b' ? 'bøj ' + (e.bend === 2 ? 'en hel tone' : 'en halv tone') : TW[e.t];
    box.innerHTML = `<div class="pearlN">${pc(e.m)}</div><div style="min-width:0"><div class="w1">${esc(where)}${tw ? ` · <span style="color:var(--amber)">${tw}</span>` : ''}</div><div class="w2">${nxt.length ? 'derefter ' + nxt.map(x => pc(x.m)).join(' · ') : '&nbsp;'}</div></div>` + cmb;
  },
  tabCache(W, H, d, ns, wt, wb, laneY, gap) {
    const mk = (w, h) => { const cc = document.createElement('canvas'); cc.width = Math.max(1, Math.ceil(w)); cc.height = Math.max(1, Math.ceil(h)); return cc; };
    const wood = mk(W, wb - wt), w2 = wood.getContext('2d');
    const wg = w2.createLinearGradient(0, 0, 0, wood.height); wg.addColorStop(0, '#3a2216'); wg.addColorStop(0.3, '#2b1a12'); wg.addColorStop(0.7, '#24150f'); wg.addColorStop(1, '#33201a');
    w2.fillStyle = wg; w2.fillRect(0, 0, W, wood.height); w2.fillStyle = 'rgba(0,0,0,.35)'; w2.fillRect(0, 0, W, 6 * d); w2.fillRect(0, wood.height - 6 * d, W, 6 * d);
    const strings = mk(W, H), s2 = strings.getContext('2d');
    for (let s = 0; s < ns; s++) {
      const y = laneY(s), th = (1 + (ns - 1 - s) * 0.45) * d;
      const sg = s2.createLinearGradient(0, y - th, 0, y + th); sg.addColorStop(0, '#8d9198'); sg.addColorStop(0.5, '#f4f5f7'); sg.addColorStop(1, '#6d7178');
      s2.fillStyle = sg; s2.fillRect(0, y - th / 2 - 0.5 * d, W, th + 1 * d);
    }
    const pad = 22 * d, nowH = wb - wt + 16 * d, now = mk(4 * d + pad * 2, nowH + pad * 2), n2 = now.getContext('2d');
    n2.shadowColor = 'rgba(255,178,62,.85)'; n2.shadowBlur = 18 * d; n2.fillStyle = '#ffb23e'; n2.fillRect(pad, pad, 4 * d, nowH);
    const R = Math.min(20 * d, gap * 0.4), ball = (glow) => {
      const m = glow ? 24 * d : 2, cc = mk(R * 2 + m * 2, R * 2 + m * 2), x2 = cc.getContext('2d'), cx = cc.width / 2;
      if (glow) { x2.shadowColor = 'rgba(255,178,62,.9)'; x2.shadowBlur = 20 * d; x2.fillStyle = '#ffb23e'; }
      else { const g = x2.createRadialGradient(cx - R * 0.3, cx - R * 0.35, 1, cx, cx, R); g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#e6e1d8'); g.addColorStop(1, '#a8a196'); x2.fillStyle = g; }
      x2.beginPath(); x2.arc(cx, cx, R, 0, Math.PI * 2); x2.fill(); return cc;
    };
    const inlay = mk(16 * d, 16 * d), i2 = inlay.getContext('2d'), pg = i2.createRadialGradient(6 * d, 6 * d, 1, 8 * d, 8 * d, 8 * d);
    pg.addColorStop(0, '#fff'); pg.addColorStop(0.5, '#d9d4cb'); pg.addColorStop(1, '#a8a196'); i2.fillStyle = pg; i2.beginPath(); i2.arc(8 * d, 8 * d, 7 * d, 0, Math.PI * 2); i2.fill();
    return { k: [W, H, ns, d, gap].join('x'), R, wood, strings, now, pad, pearl: ball(false), amber: ball(true), inlay };
  },
  noteColor(e, base) {
    if (e.state === 'hit' && e.rating !== 'listen') return e.rating === 'perfekt' ? '#8fd694' : e.rating === 'god' ? '#c9e58f' : '#ffd27a';
    if (e.state === 'miss') return '#4a4d52';
    return base;
  },
  // teknik-tegn: bue med h/p, skrå streg for slide, pil for bend, PM og vibrato-bølge
  drawTech(c, X, laneY, R, d, W) {
    const st = this.st; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of st.pmRuns) {
      const x0 = X(r.b0), x1 = X(r.b1) + R * 0.6; if (x1 < -20 * d || x0 > W + 40 * d) continue;
      const y = laneY(r.s) - R * 1.5, past = X(r.end) < X(st.beat);
      c.strokeStyle = c.fillStyle = past ? 'rgba(230,232,236,.35)' : 'rgba(255,214,160,.9)';
      c.font = `800 ${Math.max(R * 0.7, 12 * d)}px Barlow, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("PM", x0, y);
      if (x1 > x0 + R * 1.6) { c.lineWidth = 1.6 * d; c.setLineDash([4 * d, 4 * d]); c.beginPath(); c.moveTo(x0 + R * 0.75, y); c.lineTo(x1, y); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(x1, y - R * 0.25); c.lineTo(x1, y + R * 0.25); c.stroke(); }
    }
    for (const e of st.ev) {
      if (!e.t || e.c || e.s == null) continue;
      const x = X(e.b); if (x < -80 * d || x > W + 80 * d) continue;
      const y = laneY(e.s), col = e.state !== 'pending' ? 'rgba(230,232,236,.35)' : 'rgba(255,214,160,.95)';
      c.strokeStyle = c.fillStyle = col; c.lineWidth = 2.2 * d;
      if ((e.t === 'h' || e.t === 'p') && e.pv) {
        const xp = X(e.pv.b), yp = laneY(e.pv.s), mx = (xp + x) / 2, ty = Math.min(y, yp) - R * 2;
        c.beginPath(); c.moveTo(xp + R * 0.35, yp - R * 1.05); c.quadraticCurveTo(mx, ty, x - R * 0.35, y - R * 1.05); c.stroke();
        c.font = `800 ${R * 0.85}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(e.t, mx, ty + R * 0.4);
      } else if (e.t === 's' && e.pv) {
        const xp = X(e.pv.b), up = e.m > e.pv.m ? 1 : -1;
        c.beginPath(); c.moveTo(xp + R * 1.15, y + up * R * 0.5); c.lineTo(x - R * 1.15, y - up * R * 0.5); c.stroke();
      } else if (e.t === 'b') {
        const ax = x + R * 1.6, ay = y - R * 2.1;
        c.beginPath(); c.moveTo(x + R * 0.95, y - R * 0.15); c.quadraticCurveTo(ax, y - R * 0.3, ax, ay + R * 0.45); c.stroke();
        c.beginPath(); c.moveTo(ax - R * 0.38, ay + R * 0.5); c.lineTo(ax + R * 0.38, ay + R * 0.5); c.lineTo(ax, ay); c.closePath(); c.fill();
        c.font = `800 ${R * 0.75}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(e.bend === 2 ? 'HEL' : '½', ax, ay - 2 * d);
      } else if (e.t === 'v') {
        const x0 = x + R * 1.25, len = Math.max(R * 1.4, Math.min(X(e.b + e.d) - x - R * 2.2, R * 4.5)), amp = R * 0.24, wl = R * 0.7;
        c.lineWidth = 2 * d; c.beginPath(); for (let k = 0; k <= len; k += 2 * d) { const yy = y - R * 1.25 + Math.sin(k / wl * Math.PI * 2) * amp; k ? c.lineTo(x0 + k, yy) : c.moveTo(x0 + k, yy); } c.stroke();
      }
    }
  },
  drawTab(c, W, H, d, X, nowX, pxB) {
    const st = this.st, ins = M.INSTR[st.instr], ns = ins.strings.length;
    const padT = 26 * d, padB = 62 * d; // forneden er der plads til feedback-teksten
    const gap = Math.min((st.built.kind === 'chords' ? 84 : 96) * d, (H - padT - padB) / (ns - 1)), mid = (padT + H - padB) / 2 + 6 * d, top = mid - gap * (ns - 1) / 2, bot = mid + gap * (ns - 1) / 2;
    const laneY = s => bot - s * gap; // dybeste streng nederst
    // palisander
    const wt = top - 22 * d, wb = bot + 22 * d;
    // faste lag (træ, strenge, glød, perlemor) tegnes én gang og genbruges – skyggeeffekter er dyre på telefoner
    const ck = [W, H, ns, d, gap].join('x'); if (!this.tc || this.tc.k !== ck) this.tc = this.tabCache(W, H, d, ns, wt, wb, laneY, gap);
    const TC = this.tc;
    c.drawImage(TC.wood, 0, wt);
    // bånd (krom) på hvert taktslag og perlemorsprikker på hver anden takt
    const beat = st.beat;
    for (let b = Math.floor(beat - nowX / pxB); b < beat + (W - nowX) / pxB + 1; b++) {
      if (b < 0 || b > st.built.beats) continue;
      const x = X(b), bar = b % st.ts === 0;
      c.fillStyle = bar ? 'rgba(230,232,236,.85)' : 'rgba(169,173,180,.3)'; c.fillRect(x - (bar ? 1.5 : 1) * d, wt, (bar ? 3 : 2) * d, wb - wt);
      if (bar && (b / st.ts) % 2 === 1) c.drawImage(TC.inlay, X(b - st.ts / 2) - TC.inlay.width / 2, mid - TC.inlay.height / 2);
    }
    // aktiv streng (den næste tone) lyser svagt ravgult
    const cur = st.ev.find(e => e.state === 'pending' && !e.c);
    if (cur && cur.s != null) { const y = laneY(cur.s); const lg = c.createLinearGradient(0, y - gap / 2, 0, y + gap / 2); lg.addColorStop(0, 'rgba(255,178,62,0)'); lg.addColorStop(0.5, 'rgba(255,178,62,.14)'); lg.addColorStop(1, 'rgba(255,178,62,0)'); c.fillStyle = lg; c.fillRect(0, y - gap / 2, W, gap); }
    // strenge i krom
    c.drawImage(TC.strings, 0, 0);
    // nu-linje (ravgult rørlys)
    c.drawImage(TC.now, nowX - TC.now.width / 2, wt - 8 * d - TC.pad);
    const R = Math.min(20 * d, gap * 0.4, Math.max(10 * d, pxB * st.minGap * 0.47)); // tætte toner må ikke overlappe
    if (st.hasTech) this.drawTech(c, X, laneY, R, d, W);
    for (const e of st.ev) {
      const x = X(e.b), x2 = X(e.b + e.d); if (x2 < -40 * d || x > W + 40 * d) continue;
      const pop = e.hitT ? Math.max(0, 1 - (performance.now() - e.hitT) / 300) : 0;
      if (e.c) {
        const isC = st.ev.find(q => q.state === 'pending') === e, base = isC ? '#ffb23e' : '#e6e1d8', col = this.noteColor(e, base);
        c.fillStyle = col; c.globalAlpha = 0.14; c.fillRect(x, top - 12 * d, Math.max(0, x2 - x - 6 * d), bot - top + 24 * d); c.globalAlpha = 1;
        if (isC) { c.save(); c.shadowColor = 'rgba(255,178,62,.8)'; c.shadowBlur = 18 * d; }
        c.fillStyle = col; this.rr(c, x - 6 * d, top - 14 * d, 12 * d, bot - top + 28 * d, 6 * d); c.fill(); if (isC) c.restore();
        const lab = M.chordLabel(e.c); c.font = `700 ${22 * d * (1 + pop * 0.25)}px Barlow, sans-serif`; const tw = c.measureText(lab).width;
        const py = top + gap * 0.5; c.fillStyle = col; this.rr(c, x + 10 * d, py - 15 * d, tw + 20 * d, 30 * d, 15 * d); c.fill();
        c.fillStyle = e.state === 'miss' ? '#eef0f3' : '#0a0a0b'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(lab, x + 20 * d, py + 1 * d);
        continue;
      }
      const y = laneY(e.s), isCur = e === cur;
      if (e.d > 1.05) { c.fillStyle = this.noteColor(e, '#eef0f3'); c.globalAlpha = 0.22; this.rr(c, x, y - R * 0.5, Math.max(0, x2 - x - 8 * d), R, R * 0.5); c.fill(); c.globalAlpha = 1; }
      const rr = R * (1 + pop * 0.35);
      if (e.state === 'pending') {
        const sp = isCur ? TC.amber : TC.pearl, k = rr / TC.R; c.drawImage(sp, x - sp.width * k / 2, y - sp.height * k / 2, sp.width * k, sp.height * k);
      } else { c.fillStyle = this.noteColor(e, '#eef0f3'); c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = e.state === 'miss' ? '#9aa0a8' : '#0a0a0b'; c.font = `800 ${R * 1.0}px Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(e.f), x, y + 1 * d);
    }
    // slag-mønster (akkorder): ↓ ned, ↑ op, på ottendedele
    const pat = st.built.kind === 'chords' && !st.practice ? M.strumOf(st.def) : null;
    if (pat) {
      const ys = wt > 34 * d ? wt - 17 * d : H - wb > 34 * d ? wb + 17 * d : top + gap * 1.5, ts = st.ts, A2 = 7 * d;
      for (let b = Math.floor(beat - nowX / pxB); b < beat + (W - nowX) / pxB + 1; b++) for (let k = 0; k < 2; k++) {
        const t = b + k * 0.5; if (t < 0 || t >= st.built.beats) continue;
        const ch = pat[Math.round((((t % ts) + ts) % ts) * 2) % pat.length]; if (ch !== 'D' && ch !== 'U' && ch !== 'X') continue;
        const x = X(t); if (x < 34 * d) continue;
        const near = Math.abs(t - beat) < 0.25, dn = ch !== 'U', sz = (k ? 0.8 : 1) * A2;
        c.strokeStyle = c.fillStyle = near ? '#ffb23e' : t < beat ? 'rgba(201,204,209,.35)' : '#c9ccd1'; c.lineWidth = 2.2 * d;
        if (ch === 'X') { const q = sz * 0.75; c.beginPath(); c.moveTo(x - q, ys - q); c.lineTo(x + q, ys + q); c.moveTo(x + q, ys - q); c.lineTo(x - q, ys + q); c.stroke(); continue; } // dæmpet slag
        c.beginPath(); c.moveTo(x, ys - sz * (dn ? 1 : -1)); c.lineTo(x, ys + sz * (dn ? 1 : -1) * 0.4); c.stroke();
        c.beginPath(); const ty = ys + sz * (dn ? 1 : -1); c.moveTo(x - sz * 0.7, ty - sz * 0.75 * (dn ? 1 : -1)); c.lineTo(x + sz * 0.7, ty - sz * 0.75 * (dn ? 1 : -1)); c.lineTo(x, ty); c.closePath(); c.fill();
      }
    }
    // gehør: Takts toner som hule ringe
    if (st.demoEv) for (const e of st.demoEv) {
      const x = X(e.b); if (x < 30 * d || x > W + 40 * d) continue;
      if (e.c) { const pl = e.b < beat; c.strokeStyle = pl ? 'rgba(230,225,216,.35)' : 'rgba(230,225,216,.9)'; c.lineWidth = 2.5 * d; this.rr(c, x - 6 * d, top - 14 * d, 12 * d, bot - top + 28 * d, 6 * d); c.stroke();
        c.fillStyle = pl ? 'rgba(230,225,216,.4)' : '#e6e1d8'; c.font = `700 ${22 * d}px Barlow, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(M.chordLabel(e.c), x + 12 * d, top + gap * 0.5); continue; }
      if (e.s == null) continue;
      const y = laneY(e.s), played = e.b < beat;
      c.strokeStyle = played ? 'rgba(230,225,216,.35)' : 'rgba(230,225,216,.9)'; c.lineWidth = 2.5 * d; c.beginPath(); c.arc(x, y, R * 0.92, 0, Math.PI * 2); c.stroke();
      c.fillStyle = played ? 'rgba(230,225,216,.4)' : '#e6e1d8'; c.font = `700 ${R * 0.95}px Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(e.f), x, y + 1 * d);
    }
    // gnister ved nu-linjen
    const tnow = performance.now();
    st.sparks = st.sparks.filter(k => tnow - k.t < 480);
    for (const k of st.sparks) {
      const age = (tnow - k.t) / 480, a = 1 - age;
      if (k.chord) { c.fillStyle = `rgba(255,210,122,${0.35 * a})`; c.fillRect(nowX - 18 * d * (1 + age), wt, 36 * d * (1 + age), wb - wt); continue; }
      const y = laneY(k.s), rad = R * (1 + age * 1.6);
      c.strokeStyle = k.col; c.globalAlpha = a; c.lineWidth = 2.5 * d; c.beginPath(); c.arc(nowX, y, rad, 0, Math.PI * 2); c.stroke();
      for (let j = 0; j < k.n; j++) { const an = j / k.n * Math.PI * 2 + k.t, r1 = R * (1.1 + age * 2.4), r2 = r1 + 7 * d * a; c.beginPath(); c.moveTo(nowX + Math.cos(an) * r1, y + Math.sin(an) * r1); c.lineTo(nowX + Math.cos(an) * r2, y + Math.sin(an) * r2); c.stroke(); }
      c.globalAlpha = 1;
    }
    if (st.banner && tnow - st.banner.t < 1200) {
      const age = (tnow - st.banner.t) / 1200; c.save(); c.globalAlpha = Math.min(1, (1 - age) * 3); c.fillStyle = '#ffb23e'; c.shadowColor = 'rgba(255,178,62,.8)'; c.shadowBlur = 16 * d;
      c.font = `700 ${(34 + 10 * (1 - Math.min(1, age * 4))) * d}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(st.banner.text.toUpperCase(), W * 0.6, wt - 34 * d > 20 * d ? wt - 34 * d : mid); c.restore();
    }
    // venstre kant med strengenavne (noderne glider ind under den)
    const lw = 30 * d, eg = c.createLinearGradient(lw, 0, lw + 14 * d, 0); eg.addColorStop(0, 'rgba(12,12,13,.9)'); eg.addColorStop(1, 'rgba(12,12,13,0)');
    c.fillStyle = '#0c0c0d'; c.fillRect(0, wt, lw, wb - wt); c.fillStyle = eg; c.fillRect(lw, wt, 14 * d, wb - wt);
    for (let s = 0; s < ns; s++) {
      c.fillStyle = cur && cur.s === s ? '#ffb23e' : '#c9ccd1'; c.font = `700 ${15 * d}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(ns === 6 && s === ns - 1 ? 'e' : M.name(ins.strings[s]).replace(/-?\d+$/, ''), lw / 2, laneY(s));
    }
  },
  drawRoll(c, W, H, d, X, nowX, pxB) {
    const st = this.st, ins = M.INSTR[st.instr];
    const ns = st.ev.filter(e => !e.c).map(e => e.m);
    const chordNotes = st.ev.filter(e => e.c).flatMap(e => M.pianoChordNotes(e.c));
    const all = ns.concat(chordNotes); const lo = Math.min(...all) - 2, hi = Math.max(...all) + 2;
    const rowH = Math.min(30 * d, (H - 40 * d) / (hi - lo + 1)), bot = H - 18 * d, top = bot - rowH * (hi - lo + 1);
    this.areaTop = top - 34 * d;
    const Y = m => bot - (m - lo + 0.5) * rowH;
    for (let m = lo; m <= hi; m++) {
      const blk = [1,3,6,8,10].includes(((m % 12) + 12) % 12);
      c.fillStyle = blk ? 'rgba(0,0,0,.45)' : 'rgba(220,224,230,.035)'; c.fillRect(0, Y(m) - rowH / 2, W, rowH);
      if (!blk && rowH > 9 * d) { c.fillStyle = 'rgba(201,204,209,.6)'; c.font = `700 ${Math.min(13 * d, rowH * 0.7)}px Barlow, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(M.name(m), 6 * d, Y(m)); }
    }
    const cur = st.ev.find(e => e.state === 'pending'); const colOf = () => '#e6e1d8';
    for (const e of st.ev) {
      const x = X(e.b), x2 = X(e.b + e.d); if (x2 < 0 || x > W) continue;
      const notes = e.c ? M.pianoChordNotes(e.c) : [e.m];
      for (const m of notes) {
        const col = this.noteColor(e, e === cur ? '#ffb23e' : colOf(m));
        c.fillStyle = col; this.rr(c, x, Y(m) - rowH * 0.42, Math.max(6 * d, x2 - x - 4 * d), rowH * 0.84, Math.min(8 * d, rowH * 0.4)); c.fill();
        if (rowH > 13 * d && !e.c) { c.fillStyle = '#0a0a0b'; c.font = `800 ${Math.min(13 * d, rowH * 0.6)}px Inter, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(M.name(m).replace(/-?\d+$/, ''), x + 5 * d, Y(m)); }
      }
      if (e.c) { c.fillStyle = '#eef0f3'; c.font = `700 ${24 * d}px Barlow, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(M.chordLabel(e.c), x + 2 * d, Y(Math.max(...notes)) - rowH * 0.5); }
    }
    // spor af det man synger/spiller
    if (!st.listen && st.trail.length) {
      c.strokeStyle = '#ffb23e'; c.lineWidth = 3 * d; c.lineJoin = 'round'; c.beginPath();
      let prev = null;
      for (const p of st.trail) {
        if (p.b < st.beat - (nowX / pxB)) continue;
        let m = p.p;
        if (ins.pcOnly || ins.octaveOk) { const tgt = (st.ev.find(e => !e.c && e.b + e.d >= p.b) || st.ev[st.ev.length - 1]); if (tgt && !tgt.c) { while (m - tgt.m > 6) m -= 12; while (tgt.m - m > 6) m += 12; } }
        const x = X(p.b), y = Y(m);
        if (prev && (p.b - prev.b > 0.25 || Math.abs(m - prev.m) > 3)) { c.stroke(); c.beginPath(); c.moveTo(x, y); } else if (!prev) c.moveTo(x, y); else c.lineTo(x, y);
        prev = { b: p.b, m };
      }
      c.stroke();
      if (st.heard != null && prev) { c.fillStyle = '#ffb23e'; c.beginPath(); c.arc(nowX, Y(prev.m), 6 * d, 0, Math.PI * 2); c.fill(); }
    }
  },
  rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); },
};
window.addEventListener('resize', () => { if (Game.st) Game.resize(); });
// I baggrunden: pause spil og slip mikrofonen; genopret når appen kommer frem igen
let micWasOn = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (Game.st && !Game.st.listen) Game.pause(); else if (Game.st) Game.stop();
    if (A.micOn()) { micWasOn = true; A.stopMic(); }
    if (A.metro.on) { A.metroStop(); keepAwake(false); if (tab === 'tool') render(); }
  } else if (micWasOn) {
    micWasOn = false;
    if (Game.st) return; // genoptages via Fortsæt
    if ($('#sheetWrap').classList.contains('show')) closeSheet();
    render();
  }
});

document.addEventListener('visibilitychange', () => { if (document.hidden || !S.onboarded) return; const n = useShields(); if (n) { shieldToast(n); if (!Game.st && tab === 'ov') render(); } });
function shieldToast(n) { toast(n === 1 ? 'Du missede en dag – et streak-skjold holdt din stime i live' : 'Du missede ' + n + ' dage – dine streak-skjolde holdt din stime i live', 4200); }

function keepAwake(on) { try { NATIVE && NATIVE.keepAwake && NATIVE.keepAwake(!!on); } catch (e) {} }

// ---------------- Onboarding ----------------
function onboarding() {
  const ov = document.createElement('div'); ov.className = 'ob'; document.body.appendChild(ov);
  let step = 0, alive = true, raf = 0;
  const finish = () => { alive = false; cancelAnimationFrame(raf); A.stopMic(); S.onboarded = true; save(); ov.remove(); render(); };
  const show = () => {
    cancelAnimationFrame(raf);
    if (step === 0) {
      ov.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;justify-content:center">
        <div class="hero" style="height:200px;margin-bottom:28px">${[18,34,50,66,82].map((t, i) => `<div class="str" style="top:${t}%;height:${1 + (i > 2 ? 1 : 0)}px"></div>`).join('')}
          <div style="position:absolute;top:0;bottom:0;left:62%;width:3px;background:var(--chrome)"></div><div style="position:absolute;top:0;bottom:0;left:84%;width:3px;background:var(--chrome)"></div>
          <div style="position:absolute;left:calc(73% - 9px);top:calc(50% - 9px);width:18px;height:18px;border-radius:50%;background:var(--pearl)"></div>
          <div style="position:absolute;left:22%;top:0;bottom:0;width:4px;background:var(--amber);box-shadow:0 0 18px rgba(255,178,62,.8)"></div>
          <div class="disp" style="position:absolute;left:20px;bottom:14px;font-size:76px;line-height:.85;letter-spacing:.06em;text-shadow:0 4px 16px rgba(0,0,0,.6)">Takt</div></div>
        <div class="disp" style="font-size:34px;line-height:1.02">Lær at spille – appen lytter med</div>
        <p class="mut" style="font-size:16px">Spil på din rigtige guitar, elguitar, bas, ukulele, klaver eller stemme. Takt hører hver tone og akkord og giver dig feedback med det samme.</p></div>
        <button class="btn pri block" id="o1">Kom i gang</button>`;
      $('#o1').onclick = () => { step = 1; show(); };
    } else if (step === 1) {
      ov.innerHTML = `<div class="disp" style="font-size:32px;margin-bottom:6px">Hvad vil du spille?</div><p class="mut" style="margin-top:0">Du kan altid skifte senere.</p>
        <div class="grid2" style="margin-top:8px">${Object.values(M.INSTR).map((x, i) => `<button class="postit ${i % 2 ? 'tilt-r' : 'tilt-l'}" data-i="${x.id}" style="background:var(--${['yellow','orange','pink','green','blue','lilac'][i]});text-align:left"><div style="width:44px;height:44px">${I.instr[x.id]}</div><div class="pt" style="margin-top:6px">${x.name}</div></button>`).join('')}</div>`;
      ov.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { S.instr = b.dataset.i; save(); step = 2; show(); });
    } else if (step === 2) {
      ov.innerHTML = `<div class="disp" style="font-size:32px;margin-bottom:6px">Dagligt mål</div><p class="mut" style="margin-top:0">Lidt hver dag slår meget en gang imellem.</p>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">${[[5,'Afslappet'],[10,'Fast vane'],[15,'Seriøs'],[20,'Ambitiøs'],[30,'Fuld fart']].map(([m, l]) => `<button class="card" data-g="${m}" style="padding:16px;text-align:left;display:flex;align-items:center"><span class="serif" style="font-size:18px;font-weight:600;flex:1">${l}</span><span class="mut">${m} min/dag</span></button>`).join('')}</div>`;
      ov.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { S.goal = +b.dataset.g; save(); step = 3; show(); });
    } else {
      ov.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;justify-content:center;text-align:center">
        <div style="width:64px;height:64px;margin:0 auto 12px;color:var(--yellow)">${I.mic}</div>
        <div class="serif" style="font-size:26px;font-weight:600">Lad Takt høre dig</div>
        <p class="mut">Giv adgang til mikrofonen og ${S.instr === 'voice' ? 'syng' : 'spil'} en tone. Lyden bliver på telefonen.${M.INSTR[S.instr].electric ? ' Har du et USB-lydkort eller en iRig, så sæt guitaren i nu – ellers læg telefonen ved forstærkeren.' : ''}</p>
        <div class="levelbar" style="margin:14px 0"><i id="oL"></i></div>
        <div class="hand" style="font-size:56px;min-height:64px" id="oN"></div></div>
        <button class="btn pri block" id="o3">Giv adgang til mikrofonen</button>
        <button class="btn block" id="o4" style="margin-top:10px;background:none;border:0;color:var(--mut)">Spring over</button>`;
      $('#o4').onclick = finish;
      $('#o3').onclick = async () => {
        if (!(await needMic())) return;
        $('#o3').textContent = 'Fortsæt'; $('#o3').onclick = finish;
        let heardOk = false;
        const loop = () => { if (!alive) return; raf = requestAnimationFrame(loop);
          const r = A.analyze(analyzeOpts(S.instr, false)); if (!r) return;
          $('#oL').style.width = Math.min(100, Math.sqrt(r.rms) * 260) + '%';
          if (r.pitch != null) { $('#oN').textContent = M.name(Math.round(r.pitch)) + ' ✓'; if (!heardOk) { heardOk = true; haptic(30); } }
        }; loop();
      };
    }
  };
  show();
}

// ---------------- Native bro ----------------
window.taktBack = () => {
  if ($('#pauseL').classList.contains('show')) { Game.resume(); return true; }
  if (Game.st) { Game.st.listen ? Game.stop() : Game.pause(); return true; }
  if ($('#sheetWrap').classList.contains('show')) { closeSheet(); return true; }
  if (document.querySelector('.ob')) return false;
  if (tab !== 'ov') { tab = 'ov'; render(); return true; }
  return false;
};
window.taktOpen = (action, arg) => {
  if (!S.onboarded) return;
  if (Game.st) Game.stop(true);
  closeSheet();
  if (action === 'tuner') { tab = 'tool'; toolSeg = 'tuner'; render(); }
  else if (action === 'daily') { tab = 'ov'; render(); openPre(dailyEx()); }
  else if (action === 'next') { tab = 'ov'; render(); const e = (arg && M.findEx(S.instr, arg)) || nextLesson(); openPre(e); }
  else { tab = 'ov'; render(); }
};

// ---------------- Start ----------------
(function boot() {
  // ny dag → widgets skal vide det
  const upgraded = S.onboarded && S.ver !== VERSION, prevVer = S.ver;
  const saved = S.onboarded ? useShields() : 0;
  if (saved) setTimeout(() => shieldToast(saved), 1200);
  if (!S.onboarded) { render(); onboarding(); }
  else render();
  if (S.ver !== VERSION) { S.ver = VERSION; save(); }
  if (upgraded) showNews(prevVer);
  pushWidgets();
  try { const a = NATIVE && NATIVE.consumeLaunch ? NATIVE.consumeLaunch() : ''; if (a) { const [act, arg] = a.split(':'); setTimeout(() => window.taktOpen(act, arg), 50); } } catch (e) {}
})();
