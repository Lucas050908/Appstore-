// Testværktøj: syntetisk instrumentlyd føres ind ad samme vej som mikrofonen (A.useTestBuffer)
window.simRun = async function (o) {
  // fast frø: Karplus-Strong-strengene bruger tilfældig støj – med samme frø lyder de ens hver gang, så testene er gentagelige (o.seed skifter lyden)
  { let sx = (o.seed || 4242) % 2147483647; Math.random = () => ((sx = (sx * 16807) % 2147483647) - 1) / 2147483646; }
  Object.assign(S, { instr: o.instr, latency: 0, speed: o.speed || 1, wait: false, metro: false, sens: o.sens || 1, onboarded: true }, o.set || {});
  const def = M.findEx(o.instr, o.ex); if (!def) throw new Error('ukendt øvelse ' + o.ex);
  A.startMic = async () => true;
  let res = null; const fin = Game.finish.bind(Game); const fbs = new Set(); const fb0 = Game.feedback.bind(Game); Game.feedback = function (t, c) { fbs.add(t); return fb0(t, c); };
  Game.finish = function () { const st = this.st; res = { states: st.ev.map(e => e.state === 'hit' ? (e.rating || '?')[0] : '-').join(''), hits: st.hits, total: st.ev.length, perfect: st.perfect, good: st.good, ok: st.ok, miss: st.miss, score: st.score }; fin(); res.rhy = (S.rhy || {})[o.instr + ':' + st.def.id]; res.fb = [...fbs].join(' | '); res.lat = !!document.querySelector('#rLat'); res.sensCard = !!document.querySelector('#rSens'); res.late = Math.round(lateBy * 1000); const tc = document.querySelector('#rTune'); res.tune = tc ? tc.parentElement.textContent.trim().slice(0, 90) : ''; };
  await Game.start(def, o.concert ? { concert: true } : {});
  const st = Game.st, ctx = A.ctx, sr = ctx.sampleRate, spb = st.spb;
  const dur = st.built.beats * spb + 3, N = Math.ceil(dur * sr);
  const buf = ctx.createBuffer(1, N, sr), d = buf.getChannelData(0);
  const kind = A.synthKind(o.instr), jit = (o.jitter || 0) / 1000;
  let seed = o.seed || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const evs = st.ev.map(e => ({ e, t: Math.max(0, e.b * spb + (rnd() - 0.5) * 2 * jit + (o.lag || 0) / 1000) })); // o.lag: alt kommer for sent (telefonens forsinkelse)
  const lvl = o.level == null ? 1 : o.level;
  // elguitar-agtig tone med lang sustain og overtoner (svag grundtone hvis o.thin – som en telefonmikrofon)
  const lcache = {}; const longTone = m => { if (lcache[m]) return lcache[m]; const f = M.freq(m), L = Math.floor(4 * sr), x = new Float32Array(L);
    for (let h = 1; h <= 10 && f * h < sr / 2.2; h++) { const amp = (o.thin && h === 1 ? 0.3 : 1) / h, ph = rnd() * 6.28, w = 2 * Math.PI * f * h / sr, dc = (0.5 + 0.25 * h) / sr;
      for (let n = 0; n < L; n++) x[n] += amp * Math.sin(w * n + ph) * Math.exp(-n * dc) * Math.min(1, n / 48); }
    for (let n = 0; n < L; n++) x[n] *= 0.3; return (lcache[m] = x); };
  // o.strum: slå akkorden an efter slagmønstret (ned- og opslag) i stedet for kun én gang pr. akkord
  if (o.strum && st.built.kind === 'chords') {
    const pat = o.strumPat || M.strumOf(st.def) || 'D.D.D.D.', ts = st.ts, extra = [];
    for (const x of evs) { const e = x.e; for (let t = e.b + 0.5; t < e.b + e.d - 1e-6; t += 0.5) { const ch = pat[Math.round(((t % ts) + ts) % ts * 2) % pat.length]; if (ch === 'D' || ch === 'U' || ch === 'X') extra.push({ e: Object.assign({}, e, { b: t, d: 0.5, up: ch === 'U', mute: ch === 'X' }), t: t * spb + (o.strumJit ? (rnd() - 0.5) * 2 * o.strumJit / 1000 : 0) }); } }
    evs.push(...extra); evs.sort((a, b) => a.t - b.t);
  }
  evs.forEach((x, i) => {
    const e = x.e, prev = i ? evs[i - 1].e : null;
    if (o.silentBars && o.silentBars.includes(Math.floor(e.b / 4))) return;
    if (o.wrong === 'silent') return;
    if (o.wrong === 'norepeat' && prev && (e.c ? prev.c === e.c : prev.m === e.m)) return;   // lad den forrige klinge videre
    const nxt = evs[i + 1] ? evs[i + 1].t : x.t + 2.5;
    let end = o.ring ? x.t + (o.long ? 4 : 2.5) : nxt; // ring: strengen klinger videre (svagere) når den næste slås an
    if (e.mute) { end = Math.min(end, x.t + 0.05); const a0 = Math.floor(x.t * sr); for (let n = 0; n < 0.03 * sr && a0 + n < N; n++) d[a0 + n] += (rnd() - 0.5) * 0.3 * Math.exp(-n / (0.006 * sr)); } // dæmpet slag: kort "tjak"
    if (o.wrong === 'norepeat') { let j = i + 1; while (evs[j] && (e.c ? evs[j].e.c === e.c : evs[j].e.m === e.m)) j++; end = evs[j] ? evs[j].t : x.t + 2.5; }
    const notes = e.c && o.muteStr ? M.CH[e.c][M.shapeKey(o.instr)].map((f, si) => f < 0 || o.muteStr.includes(si) ? null : M.INSTR[o.instr].strings[si] + f).filter(x => x != null) : e.c ? M.shapeNotes((o.swap && o.swap[e.c]) || e.c, o.instr) : [e.m + (o.wrong === 'shift' ? 2 : 0) + (o.wrong === 'fret1' && e.f > 0 ? 1 : 0) + (o.octave || 0)];
    // teknikker: legato (h/p/s) uden nyt anslag – tonen fortsætter svagere; bend glider op fra grebet
    const leg = !e.c && e.pv && (e.t === 'h' || e.t === 'p' || e.t === 's') && !o.picklegato;
    const bend = !e.c && e.bend ? e.bend : 0, bendTo = bend * (o.underbend ? 0.35 : 1);
    if (o.skipleg && leg) return; // spilleren glemmer hammer-on/pull-off – tonen kommer aldrig
    notes.forEach((m, k) => {
      const src = (o.long ? longTone(Math.round(m - bend)) : A.ksBuffer(Math.round(m - bend), kind).getChannelData(0)), t0 = x.t + k * 0.016;
      const a = Math.floor(t0 * sr), len = Math.min(src.length - 2, Math.floor((end - t0) * sr)), g = lvl * (e.c ? 0.6 : 1) * (leg ? (o.legLevel || 0.55) : 1);
      let pos = leg ? Math.floor(0.03 * sr) : 0; const R2 = Math.pow(2, bendTo / 12), R0 = Math.pow(2, ((o.detune || 0) + (o.detuneStr && e.s === o.detuneStr[0] ? o.detuneStr[1] : 0)) / 1200); // o.detune: hele guitaren ude af stemning (cent)
      for (let n = 0; n < len && a + n < N; n++) {
        const fade = Math.min(1, (len - n) / (0.012 * sr)), i0 = Math.floor(pos); if (i0 + 1 >= src.length) break;
        const v = src[i0] + (src[i0 + 1] - src[i0]) * (pos - i0);
        d[a + n] += v * g * fade * (o.ring && a + n >= nxt * sr ? o.ring : 1);
        pos += R0 * (bend ? 1 + (R2 - 1) * Math.min(1, Math.max(0, (n / sr - 0.05) / (o.bendTime || 0.14))) : 1);
      }
    });
  });
  if (o.dist) for (let n = 0; n < N; n++) d[n] = Math.tanh(d[n] * o.dist) * 0.35;                 // forvrængning + kompression
  if (o.hp) for (let p = 0; p < 2; p++) { const RC = 1 / (2 * Math.PI * o.hp), al = RC / (RC + 1 / sr); let y = 0, px = 0; for (let n = 0; n < N; n++) { const v = d[n]; y = al * (y + v - px); px = v; d[n] = y; } } // telefonmikrofon: dybe frekvenser skæres væk
  if (o.reverb) { // rumklang: fire parallelle kamfiltre + to allpass (Schroeder) – o.reverb = våd andel
    const dry = Float32Array.from(d), wet = new Float32Array(N), cs = [1557, 1617, 1491, 1422].map(x => Math.round(x * sr / 44100)), fb = 0.8;
    for (const L of cs) { const buf = new Float32Array(L); let k = 0; for (let n = 0; n < N; n++) { const y = buf[k]; buf[k] = dry[n] + y * fb; wet[n] += y * 0.25; k = (k + 1) % L; } }
    for (const L of [225, 556].map(x => Math.round(x * sr / 44100))) { const buf = new Float32Array(L); let k = 0; for (let n = 0; n < N; n++) { const b = buf[k], y = -wet[n] * 0.5 + b; buf[k] = wet[n] + b * 0.5; wet[n] = y; k = (k + 1) % L; } }
    for (let n = 0; n < N; n++) d[n] = dry[n] + wet[n] * o.reverb;
  }
  if (o.hum) for (let n = 0; n < N; n++) { const t = n / sr; d[n] += o.hum * (Math.sin(2 * Math.PI * 50 * t) + 0.5 * Math.sin(2 * Math.PI * 100 * t) + 0.3 * Math.sin(2 * Math.PI * 150 * t)); }
  if (o.noise) for (let n = 0; n < N; n++) d[n] += o.noise * (rnd() * 2 - 1);
  if (o.drums) { // bandets trommer høres i mikrofonen (hi-hat på ottendedele, stortromme 1+3, lilletromme 2+4)
    let sd = 99; const nz = () => (sd = (sd * 16807) % 2147483647) / 2147483647 * 2 - 1;
    for (let k8 = 0; k8 * 0.5 * spb < dur - 1; k8++) { const t = k8 * 0.5 * spb, a = Math.floor(t * sr), inBar = (k8 / 2) % st.ts;
      for (let n = 0; n < 0.04 * sr && a + n < N; n++) d[a + n] += nz() * 0.06 * o.drums * Math.exp(-n / (0.008 * sr)); // hat
      if (k8 % 2 === 0 && (inBar === 0 || inBar === 2)) for (let n = 0; n < 0.25 * sr && a + n < N; n++) d[a + n] += Math.sin(2 * Math.PI * (55 + 60 * Math.exp(-n / (0.02 * sr))) * n / sr) * 0.5 * o.drums * Math.exp(-n / (0.08 * sr)); // kick
      if (k8 % 2 === 0 && (inBar === 1 || inBar === 3)) for (let n = 0; n < 0.2 * sr && a + n < N; n++) d[a + n] += (nz() * 0.25 + Math.sin(2 * Math.PI * 190 * n / sr) * 0.2) * o.drums * Math.exp(-n / (0.05 * sr)); } // snare
  }
  if (o.clicks) { // metronomen høres i mikrofonen: klik på hvert slag – også under indtællingen (bufferen starter 3 slag før)
    const pre = 3 * spb, N2 = N + Math.ceil(pre * sr), b2 = ctx.createBuffer(1, N2, sr), d2 = b2.getChannelData(0), off = Math.ceil(pre * sr);
    for (let n = 0; n < N; n++) d2[n + off] = d[n];
    for (let k = -3; k * spb < dur; k++) { const a = off + Math.floor(k * spb * sr); for (let n = 0; n < 0.015 * sr && a + n < N2; n++) d2[a + n] += (Math.sin(2 * Math.PI * 1500 * n / sr) > 0 ? 0.25 : -0.25) * (1 - n / (0.015 * sr)); }
    applyInput(); A.useTestBuffer(b2, st.origin - off / sr);
  } else { applyInput(); A.useTestBuffer(buf, st.origin); }
  const lateBy = ctx.currentTime - st.origin; // >0: bufferen kom for sent i gang (testmaskinen var for travl) – resultatet er ikke retvisende
  const t0 = performance.now();
  while (!res && performance.now() - t0 < (dur + 15) * 1000) await new Promise(r => setTimeout(r, 200));
  return res || { timeout: true };
};
