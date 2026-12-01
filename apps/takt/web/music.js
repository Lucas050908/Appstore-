// Takt – musikteori, instrumenter og indhold
'use strict';
const M = (() => {
  const SHARP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const FLAT_OK = { Db:'C#', Eb:'D#', Gb:'F#', Ab:'G#', Bb:'A#', Hb:'A#' };
  let useH = false; // B som standard (E A D G B E) – H kan vælges i indstillinger

  function parse(n) {
    const m = /^([A-H])([#b]?)(-?\d)$/.exec(n);
    if (!m) throw new Error('Ugyldig tone: ' + n);
    let name = m[1] + m[2];
    if (name === 'H') name = 'B';
    if (FLAT_OK[name]) name = FLAT_OK[name];
    if (name === 'Cb') return parse('B' + (parseInt(m[3]) - 1));
    if (name === 'Fb') return parse('E' + m[3]);
    if (name === 'E#') return parse('F' + m[3]);
    if (name === 'B#') return parse('C' + (parseInt(m[3]) + 1));
    const pc = SHARP.indexOf(name);
    return (parseInt(m[3]) + 1) * 12 + pc;
  }
  const pcName = pc => { const n = SHARP[((pc % 12) + 12) % 12]; return useH && n === 'B' ? 'H' : n; };
  const name = midi => pcName(Math.round(midi)) + (Math.floor(Math.round(midi) / 12) - 1);
  const chordLabel = c => useH ? c.replace(/^B(?!b)/, 'H').replace(/^Bb/, 'B') : c;
  const freq = midi => 440 * Math.pow(2, (midi - 69) / 12);
  const midiOf = f => 69 + 12 * Math.log2(f / 440);

  // Instrumenter. strings: fra dybeste til lyseste
  const INSTR = {
    guitar: { id:'guitar', name:'Guitar', view:'tab', strings:[40,45,50,55,59,64], frets:12, minF:70, maxF:1400, transpose:0, octaveOk:false },
    eguitar:{ id:'eguitar', name:'Elguitar', view:'tab', strings:[40,45,50,55,59,64], frets:22, minF:70, maxF:1400, transpose:0, octaveOk:false, shape:'guitar', electric:true },
    bass:   { id:'bass', name:'Bas', view:'tab', strings:[28,33,38,43], frets:12, minF:38, maxF:500, transpose:-24, octaveOk:true },
    ukulele:{ id:'ukulele', name:'Ukulele', view:'tab', strings:[67,60,64,69], frets:12, minF:200, maxF:1600, transpose:0, octaveOk:true, reentrant:true },
    piano:  { id:'piano', name:'Klaver', view:'roll', minF:60, maxF:2100, transpose:0, octaveOk:true },
    voice:  { id:'voice', name:'Sang', view:'roll', minF:70, maxF:1100, transpose:0, pcOnly:true },
  };
  const TUNINGS = {
    guitar: [['Standard',[40,45,50,55,59,64]], ['Drop D',[38,45,50,55,59,64]], ['Halv tone ned (Eb)',[39,44,49,54,58,63]], ['Hel tone ned (D)',[38,43,48,53,57,62]], ['Drop C',[36,43,48,53,57,62]], ['DADGAD',[38,45,50,55,57,62]], ['Open G',[38,43,50,55,59,62]], ['Open D',[38,45,50,54,57,62]]],
    bass: [['Standard',[28,33,38,43]], ['Drop D',[26,33,38,43]], ['Halv tone ned',[27,32,37,42]], ['5-strenget',[23,28,33,38,43]]],
  };
  const tunings = instr => TUNINGS[shapeKey(instr)] || null;
  const STRING_COLORS = ['#f3c08c','#cbbaf0','#b7e0a6','#accbef','#f3d867','#f1b3c4']; // dyb → lys (guitar)

  // Akkorder: toner (pitch classes), greb (dyb→lys streng, -1 = dæmpes)
  const CH = {
    'C':   { pcs:[0,4,7],    guitar:[-1,3,2,0,1,0], ukulele:[0,0,0,3], fingers:{guitar:[0,3,2,0,1,0], ukulele:[0,0,0,3]} },
    'D':   { pcs:[2,6,9],    guitar:[-1,-1,0,2,3,2], ukulele:[2,2,2,0], fingers:{guitar:[0,0,0,1,3,2], ukulele:[1,2,3,0]} },
    'E':   { pcs:[4,8,11],   guitar:[0,2,2,1,0,0], ukulele:[1,4,0,2], fingers:{guitar:[0,2,3,1,0,0], ukulele:[1,4,0,2]} },
    'F':   { pcs:[5,9,0],    guitar:[-1,-1,3,2,1,1], ukulele:[2,0,1,0], fingers:{guitar:[0,0,3,2,1,1], ukulele:[2,0,1,0]} },
    'G':   { pcs:[7,11,2],   guitar:[3,2,0,0,0,3], ukulele:[0,2,3,2], fingers:{guitar:[2,1,0,0,0,3], ukulele:[0,1,3,2]} },
    'A':   { pcs:[9,1,4],    guitar:[-1,0,2,2,2,0], ukulele:[2,1,0,0], fingers:{guitar:[0,0,1,2,3,0], ukulele:[2,1,0,0]} },
    'Am':  { pcs:[9,0,4],    guitar:[-1,0,2,2,1,0], ukulele:[2,0,0,0], fingers:{guitar:[0,0,2,3,1,0], ukulele:[2,0,0,0]} },
    'Em':  { pcs:[4,7,11],   guitar:[0,2,2,0,0,0], ukulele:[0,4,3,2], fingers:{guitar:[0,2,3,0,0,0], ukulele:[0,3,2,1]} },
    'Dm':  { pcs:[2,5,9],    guitar:[-1,-1,0,2,3,1], ukulele:[2,2,1,0], fingers:{guitar:[0,0,0,2,3,1], ukulele:[2,3,1,0]} },
    'Bm':  { pcs:[11,2,6],   guitar:[-1,2,4,4,3,2], ukulele:[4,2,2,2], fingers:{guitar:[0,1,3,4,2,1], ukulele:[3,1,1,1]} },
    'A7':  { pcs:[9,1,4,7],  guitar:[-1,0,2,0,2,0], ukulele:[0,1,0,0], fingers:{guitar:[0,0,2,0,3,0], ukulele:[0,1,0,0]} },
    'D7':  { pcs:[2,6,9,0],  guitar:[-1,-1,0,2,1,2], ukulele:[2,2,2,3], fingers:{guitar:[0,0,0,2,1,3], ukulele:[1,1,1,2]} },
    'E7':  { pcs:[4,8,11,2], guitar:[0,2,0,1,0,0], ukulele:[1,2,0,2], fingers:{guitar:[0,2,0,1,0,0], ukulele:[1,2,0,3]} },
    'B7':  { pcs:[11,3,6,9], guitar:[-1,2,1,2,0,2], ukulele:[2,3,2,2], fingers:{guitar:[0,2,1,3,0,4], ukulele:[2,3,1,1]} },
    'G7':  { pcs:[7,11,2,5], guitar:[3,2,0,0,0,1], ukulele:[0,2,1,2], fingers:{guitar:[3,2,0,0,0,1], ukulele:[0,2,1,3]} },
    'C7':  { pcs:[0,4,7,10], guitar:[-1,3,2,3,1,0], ukulele:[0,0,0,1], fingers:{guitar:[0,3,2,4,1,0], ukulele:[0,0,0,1]} },
    'Cmaj7':{ pcs:[0,4,7,11],guitar:[-1,3,2,0,0,0], ukulele:[0,0,0,2], fingers:{guitar:[0,3,2,0,0,0], ukulele:[0,0,0,2]} },
    'Fmaj7':{ pcs:[5,9,0,4], guitar:[-1,-1,3,2,1,0], ukulele:[2,4,1,3], fingers:{guitar:[0,0,3,2,1,0], ukulele:[2,4,1,3]} },
    'Asus2':{ pcs:[9,11,4],  guitar:[-1,0,2,2,0,0], ukulele:[2,4,5,2], fingers:{guitar:[0,0,1,2,0,0], ukulele:[1,3,4,1]} },
    'Dsus4':{ pcs:[2,7,9],   guitar:[-1,-1,0,2,3,3], ukulele:[0,2,3,0], fingers:{guitar:[0,0,0,1,2,3], ukulele:[0,1,2,0]} },
  };
  // Powerakkorder (grundtone + kvint) – de klassiske elguitar-greb
  const PW = { E5:[0,2,2,-1,-1,-1], A5:[-1,0,2,2,-1,-1], D5:[-1,-1,0,2,3,-1], F5:[1,3,3,-1,-1,-1], G5:[3,5,5,-1,-1,-1], C5:[-1,3,5,5,-1,-1], B5:[-1,2,4,4,-1,-1] };
  for (const c in PW) {
    const sh = PW[c], open = sh.includes(0), r = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 }[c[0]];
    let seen = 0;
    CH[c] = { pcs:[r, (r + 7) % 12], power:true, guitar:sh, fingers:{ guitar: sh.map(f => f <= 0 ? 0 : open ? (++seen === 1 ? 1 : seen === 2 && c !== 'D5' ? 2 : 3) : (++seen === 1 ? 1 : seen === 2 ? 3 : 4)) } };
  }
  const ROOT = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
  const shapeKey = instr => (INSTR[instr] && INSTR[instr].shape) || instr;
  // Akkorder der kan vises/spilles på instrumentet
  const chordNames = instr => Object.keys(CH).filter(c => { const k = shapeKey(instr); return (k !== 'guitar' && k !== 'ukulele') || !!CH[c][k]; });
  const chordRoot = c => ROOT[c[0]] + (c[1] === '#' ? 1 : c[1] === 'b' ? -1 : 0);

  // Klavertoner til en akkord (rodposition omkring C4)
  function pianoChordNotes(c) {
    const r = chordRoot(c); const base = 60 + (r >= 7 ? r - 12 : r);
    return CH[c].pcs.map(pc => { let m = base + ((pc - r + 12) % 12); return m; });
  }
  // Toner der klinger i et guitar-/ukulele-greb (til lyd og visning)
  function shapeNotes(c, instr) {
    const I = INSTR[instr];
    if (instr === 'piano' || instr === 'voice') return pianoChordNotes(c);
    if (instr === 'bass') { const r = chordRoot(c); let m = 28 + ((r - 4 + 12) % 12); return [m, m + 7]; }
    const s = CH[c][shapeKey(instr)];
    return s.map((f, i) => f < 0 ? null : I.strings[i] + f).filter(x => x != null);
  }

  // "C4 D4:2 r:1 E4:.5" → noder i taktslag
  // teknikker: h = hammer-on, p = pull-off, s = slide (alle uden nyt anslag), b/b1 = bend en hel/halv tone (tonen er målet), pm = palm mute, v = vibrato
  const TECH = { h:['h'], p:['p'], s:['s'], b:['b', 2], b1:['b', 1], pm:['pm'], v:['v'] };
  const legato = e => e.t === 'h' || e.t === 'p' || e.t === 's';
  function mel(str, tr = 0) {
    let beat = 0; const out = [];
    for (const tok of str.trim().split(/\s+/)) {
      if (!tok || tok === '|') continue;
      const [n, d0, t] = tok.split(':'); const d = d0 ? parseFloat(d0) : 1;
      if (n !== 'r') { const ev = { m: parse(n) + tr, b: beat, d };
        if (t) { const k = TECH[t]; if (!k) throw new Error('Ukendt teknik ' + t); ev.t = k[0]; if (k[1]) ev.bend = k[1]; }
        out.push(ev); }
      beat += d;
    }
    return { events: out, beats: beat };
  }
  function chords(str) {
    let beat = 0; const out = [];
    for (const tok of str.trim().split(/\s+/)) {
      if (!tok || tok === '|') continue;
      const [c, d0] = tok.split(':'); const d = d0 ? parseFloat(d0) : 4;
      if (c !== 'r') { if (!CH[c]) throw new Error('Ukendt akkord ' + c); out.push({ c, b: beat, d }); }
      beat += d;
    }
    return { events: out, beats: beat };
  }

  // Placér toner på strenge: lavest mulige bånd, tæt på forrige hånd-position
  function fretify(events, instr, pos) {
    const I = INSTR[instr]; let prev = 0, last = null;
    const fits = (x, s) => { const f = x.m - (x.bend || 0) - I.strings[s]; return f >= (x.t === 's' ? 1 : 0) && f <= I.frets; }; // man kan ikke slide til en løs streng
    for (let i = 0; i < events.length; i++) {
      const e = events[i]; if (e.c) continue;
      const fm = e.m - (e.bend || 0); // bend: grebet ligger under måltonen
      // hammer-on, pull-off og slide bliver på samme streng som tonen før
      if (legato(e) && last && fits(e, last.s)) { e.s = last.s; e.f = fm - I.strings[last.s]; if (e.f > 0) prev = e.f; last = e; continue; }
      const nx = events[i + 1] && legato(events[i + 1]) ? events[i + 1] : null;
      let best = null;
      for (let s = 0; s < I.strings.length; s++) {
        const f = fm - I.strings[s];
        if (f < 0 || f > I.frets) continue;
        let cost = pos ? (f >= pos && f <= pos + 3 ? f - pos : 20 + Math.abs(f - pos)) + (I.strings.length - s) * 0.01
                       : f + (f > 0 && prev > 0 ? 0.35 * Math.abs(f - prev) : 0) + (f > 5 ? 4 : 0);
        if (nx && !fits(nx, s)) cost += 50; // næste tone skal kunne nås uden nyt anslag
        if (!best || cost < best.cost) best = { s, f, cost };
      }
      if (!best) throw new Error('Tonen ' + name(e.m) + ' findes ikke på ' + I.name);
      e.s = best.s; e.f = best.f; if (best.f > 0) prev = best.f; last = e;
    }
    return events;
  }

  // ---------- Melodier (traditionelle / public domain) ----------
  const SONGS = {
    ode:     { t:'Ode til glæden', by:'Beethoven', bpm:96, s:'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2' },
    twinkle: { t:'Blinke lille stjerne', by:'Traditionel', bpm:92, s:'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
    jakob:   { t:'Mester Jakob', by:'Traditionel', bpm:100, s:'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2' },
    saints:  { t:'When the Saints', by:'Traditionel', bpm:110, s:'r:1 C4 E4 F4 G4:4 r:1 C4 E4 F4 G4:4 r:1 C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4 r:1 E4 E4 D4 C4:3 C4 E4:2 G4:2 G4 F4:3 r:1 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4' },
    jingle:  { t:'Jingle Bells', by:'J. Pierpont', bpm:112, s:'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 E4 D4 D4 E4 D4:2 G4:2' },
    green:   { t:'Greensleeves', by:'Traditionel', bpm:120, ts:3, s:'A3 C4:2 D4 E4:1.5 F4:.5 E4 D4:2 B3 G3:1.5 A3:.5 B3 C4:2 A3 A3:1.5 G#3:.5 A3 B3:2 G#3 E3:2 A3 C4:2 D4 E4:1.5 F4:.5 E4 D4:2 B3 G3:1.5 A3:.5 B3 C4:1.5 B3:.5 A3 G#3:1.5 F#3:.5 G#3 A3:3' },
    grace:   { t:'Amazing Grace', by:'Traditionel', bpm:84, ts:3, s:'G3 C4:2 E4:.5 C4:.5 E4:2 D4 C4:2 A3 G3:2 G3 C4:2 E4:.5 C4:.5 E4:2 D4 G4:3 r:2 E4 G4:1.5 E4:.5 G4:.5 E4:.5 C4:2 G3 A3:1.5 C4:.5 C4:.5 A3:.5 G3:2 G3 C4:2 E4:.5 C4:.5 E4:2 D4 C4:3' },
    susanna: { t:'Oh! Susanna', by:'S. Foster', bpm:104, s:'C4:.5 D4:.5 E4 G4 G4:1.5 A4:.5 G4 E4 C4:1.5 D4:.5 E4 E4 D4 C4 D4:3 C4:.5 D4:.5 E4 G4 G4:1.5 A4:.5 G4 E4 C4:1.5 D4:.5 E4 E4 D4 D4 C4:4' },
  };

  // Flere frie melodier (klassisk/traditionel) – g: genre, lvl: sværhed 1–5
  Object.assign(SONGS, {
    birthday:{ t:'Fødselsdagssang', by:'Traditionel', bpm:96, ts:3, g:'folk', lvl:1, s:'C4:.75 C4:.25 D4 C4 F4 E4:2 C4:.75 C4:.25 D4 C4 G4 F4:2 C4:.75 C4:.25 C5 A4 F4 E4 D4:2 A#4:.75 A#4:.25 A4 F4 G4 F4:2' },
    oldmac:  { t:'Old MacDonald', by:'Traditionel', bpm:108, g:'folk', lvl:1, s:'G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:3 D4 G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:4' },
    yankee:  { t:'Yankee Doodle', by:'Traditionel', bpm:112, g:'folk', lvl:2, s:'C4 C4 D4 E4 C4 E4 D4 G3 C4 C4 D4 E4 C4:2 B3:2 C4 C4 D4 E4 F4 E4 D4 C4 B3 G3 A3 B3 C4:2 C4:2' },
    auld:    { t:'Auld Lang Syne', by:'Traditionel', bpm:80, g:'folk', lvl:2, s:'C4 F4:1.5 F4:.5 F4 A4 G4:1.5 F4:.5 G4 A4 F4:1.5 F4:.5 A4 C5 D5:3 D5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 A4 F4:1.5 D4:.5 D4 C4 F4:3' },
    minuet:  { t:'Menuet i G', by:'J. S. Bach', bpm:100, ts:3, g:'klassisk', lvl:3, s:'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 F#4 G4:.5 A4:.5 B4:.5 G4:.5 A4:3' },
    elise:   { t:'Für Elise', by:'L. v. Beethoven', bpm:66, ts:3, g:'klassisk', lvl:3, s:'E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 r:.5 C4:.5 E4:.5 A4:.5 B4:1.5 r:.5 E4:.5 G#4:.5 B4:.5 C5:1.5 r:.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 r:.5 C4:.5 E4:.5 A4:.5 B4:1.5 r:.5 E4:.5 C5:.5 B4:.5 A4:3' },
    canon:   { t:'Kanon i D', by:'J. Pachelbel', bpm:72, g:'klassisk', lvl:2, s:'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2' },
    mountain:{ t:'I Bjergkongens hal', by:'E. Grieg', bpm:96, g:'klassisk', lvl:3, s:'A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4 D#4:.5 B3:.5 D#4 D4:.5 A#3:.5 D4 A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4:.5 A4:.5 G4:.5 E4:.5 C4:.5 E4:.5 G4:2' },
  });
  Object.assign(SONGS, {
    mary:    { t:'Mary Had a Little Lamb', by:'Traditionel', bpm:100, g:'folk', lvl:1, s:'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4' },
    wheels:  { t:'Hjulene på bussen', by:'Traditionel', bpm:104, g:'folk', lvl:1, s:'C4 F4 F4:.5 F4:.5 F4 A4 C5 A4 F4:2 G4 E4 C4:2 C5 A4 F4:2 C4 F4 F4:.5 F4:.5 F4 A4 C5 A4 F4:2 G4:2 C4 C4 F4:3' },
    spider:  { t:'Lille Peter Edderkop', by:'Traditionel', bpm:100, g:'folk', lvl:2, s:'G3 C4 C4 C4 D4 E4 E4:2 E4 D4 C4 D4 E4 C4:3 E4 E4 F4 G4:2 G4 F4 E4 F4 G4 E4:3 C4 C4 D4 E4:2 E4 D4 C4 D4 E4 C4:4' },
    cucaracha:{ t:'La Cucaracha', by:'Traditionel', bpm:120, g:'folk', lvl:2, s:'C4:.5 C4:.5 C4:.5 F4:1.5 A4 C4:.5 C4:.5 C4:.5 F4:1.5 A4 F4 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4:2.5' },
    sailor:  { t:'Drunken Sailor', by:'Traditionel', bpm:112, g:'folk', lvl:2, s:'A4 A4:.5 A4:.5 A4 A4:.5 A4:.5 A4 D4 F4 A4 G4 G4:.5 G4:.5 G4 G4:.5 G4:.5 G4 C4 E4 G4 A4 A4:.5 A4:.5 A4 A4:.5 A4:.5 A4 B4 C5 D5 C5 A4 G4 E4 D4:2 D4:2' },
    korob:   { t:'Korobeiniki', by:'Russisk folkemelodi', bpm:120, g:'klassisk', lvl:3, s:'E5 B4:.5 C5:.5 D5 C5:.5 B4:.5 A4 A4:.5 C5:.5 E5 D5:.5 C5:.5 B4:1.5 C5:.5 D5 E5 C5 A4 A4:2 r:.5 D5 F5:.5 A5 G5:.5 F5:.5 E5:1.5 C5:.5 E5 D5:.5 C5:.5 B4 B4:.5 C5:.5 D5 E5 C5 A4 A4:2' },
    entert:  { t:'The Entertainer', by:'S. Joplin', bpm:84, g:'klassisk', lvl:4, s:'D4:.5 D#4:.5 E4:.5 C5 E4:.5 C5 E4:.5 C5:2.5 C5:.5 D5:.5 D#5:.5 E5:.5 C5:.5 D5:.5 E5 B4:.5 D5 C5:3' },
  });
  for (const k of ['ode','twinkle','jakob','jingle','saints','susanna','green','grace']) Object.assign(SONGS[k], { g: k === 'ode' || k === 'green' ? 'klassisk' : 'folk', lvl: ['twinkle','jakob','ode'].includes(k) ? 1 : 2 });

  // Egne riffs og sange til guitar (skrevet til Takt)
  const RIFFS = {
    garage:  { t:'Garage', by:'Takt · rock', g:'rock', lvl:1, bpm:92, s:'E2 E2 G2 E2 A2:2 G2 E2 E2 E2 G2 E2 B2:2 A2 G2 E2:4' },
    racer:   { t:'Café Racer', by:'Takt · rock', g:'rock', lvl:2, bpm:100, s:'A2:.5 A2:.5 C3 A2:.5 D3:.5 r:.5 D#3:.5 E3:1:h D3 C3:.5 A2:.5 r:1 A2:.5 A2:.5 C3 A2:.5 D3:.5 r:.5 C3:.5 A2:4' },
    natkorsel:{ t:'Natkørsel', by:'Takt · rock', g:'rock', lvl:2, bpm:104, s:'E2:.5 E2:.5 E2:.5 E2:.5 G2:.5 E2:.5 A2:.5 E2:.5 E2:.5 E2:.5 E2:.5 E2:.5 A#2:.5 A2:.5 G2 E2:.5 E2:.5 E2:.5 E2:.5 G2:.5 E2:.5 A2:.5 E2:.5 D3:.5 C3:.5 B2:.5 A2:.5 G2:2' },
    galop:   { t:'Galop', by:'Takt · metal', g:'rock', lvl:3, bpm:120, pm:true, s:'E2:.5 E2:.25 E2:.25 E2:.5 E2:.25 E2:.25 G2:.5 E2:.5 F2:1 E2:.5 E2:.25 E2:.25 E2:.5 E2:.25 E2:.25 A2:.5 G2:.5 F2:1 E2:.5 E2:.25 E2:.25 E2:.5 E2:.25 E2:.25 G2:.5 E2:.5 A#2:.5 A2:.5 G2:.5 F2:.5 E2:3' },
    sortlak: { t:'Sort lak', by:'Takt · rock', g:'rock', lvl:3, bpm:96, pos:5, s:'A3:.5 C4:.5 D4 A3:.5 C4:.5 D#4:.5 D4:1:p r:.5 A3:.5 C4:.5 D4 C4:.5 A3:.5 G3 A3:2 r:1 E4:.5 D4:.5 C4 D4:.5 C4:.5 A3 G3:.5 A3:.5 C4 A3:2:v' },
    shuffle: { t:'Shuffle i A', by:'Takt · blues', g:'blues', lvl:2, bpm:88, s:'A2:.67 E3:.33 A2:.67 E3:.33 A2:.67 F#3:.33 A2:.67 F#3:.33 A2:.67 E3:.33 A2:.67 E3:.33 A2:.67 F#3:.33 A2:.67 F#3:.33 D3:.67 A3:.33 D3:.67 A3:.33 D3:.67 B3:.33 D3:.67 B3:.33 A2:.67 E3:.33 A2:.67 E3:.33 A2:.67 F#3:.33 A2:.67 F#3:.33 E3:.67 B3:.33 E3:.67 B3:.33 D3:.67 A3:.33 D3:.67 A3:.33 A2:.67 E3:.33 A2:.67 F#3:.33 E3:.67 B3:.33 E3:2' },
    bluelick:{ t:'Blå tone', by:'Takt · blues', g:'blues', lvl:2, bpm:80, pos:5, s:'C4:.5 A3:.5 C4 D4:.5 D#4:.5:h E4 C4:.5 A3:.5 G3 A3:2:v r:1 E4:.5 G4:.5 E4 D4:.5 C4:.5:p D4 C4:.5 A3:.5 C4 A3:3:v' },
    turn:    { t:'Turnaround', by:'Takt · blues', g:'blues', lvl:3, bpm:76, pos:5, s:'A4:.5 G4:.5 E4:.5 D#4:.5 D4:.5 C4:.5 A3:.5 C4:.5 A3:.5 G#3:.5 G3:.5 F#3:.5 E3:2:v r:2 A4:.5 G4:.5 E4:.5 D#4:.5 D4:.5 C4:.5 A3:.5 G3:.5 A3:4:v' },
    arp:     { t:'Am-arpeggio', by:'Takt · fingerspil', g:'klassisk', lvl:2, bpm:70, s:'A2:.5 E3:.5 A3:.5 C4:.5 E4:.5 C4:.5 A3:.5 E3:.5 C3:.5 G3:.5 C4:.5 E4:.5 G4:.5 E4:.5 C4:.5 G3:.5 D3:.5 A3:.5 D4:.5 F4:.5 A4:.5 F4:.5 D4:.5 A3:.5 E2:.5 B2:.5 E3:.5 G#3:.5 B3:.5 G#3:.5 E3:.5 B2:.5 A2:4' },
    vugge:   { t:'Vuggevise', by:'Takt · fingerspil', g:'klassisk', lvl:1, bpm:66, ts:3, s:'G2 D3 G3 B3:3 C3 G3 C4 E4:3 D3 A3 D4 F#4:3 G2 D3 G3 B3:3' },
  };
  Object.assign(RIFFS, {
    stempel: { t:'Stempelslag', by:'Takt · rock', g:'rock', lvl:2, bpm:108, s:'E2:.5 E2:.5 B2:.5 E2:.5 D3:.5 E2:.5 C#3:.5 B2:.5 E2:.5 E2:.5 B2:.5 E2:.5 G2:.5 A2:.5 B2 E2:.5 E2:.5 B2:.5 E2:.5 D3:.5 E2:.5 C#3:.5 B2:.5 A2 G2 F#2 E2' },
    sumpen:  { t:'Sumpen', by:'Takt · blues', g:'blues', lvl:2, bpm:76, s:'E2:.67 E2:.33 G2:.67 E2:.33 A2:.67 A#2:.33 B2 D3:.67 B2:.33 A2:.67 G2:.33 E2:2 E2:.67 E2:.33 G2:.67 E2:.33 A2:.67 A#2:.33 B2 D3:.67 B2:.33 A2:.67 G2:.33 E2:2 A2:.67 A2:.33 C3:.67 A2:.33 D3:.67 D#3:.33 E3 D3:.67 B2:.33 A2:.67 G2:.33 E2:2 B2:.67 A2:.33 G2:.67 A2:.33 B2 D3 E2:4' },
    morgen:  { t:'Morgenblues i E', by:'Takt · blues', g:'blues', lvl:2, bpm:84, s:'E2:.67 G#2:.33 B2:.67 C#3:.33 D3:.67 C#3:.33 B2:.67 G#2:.33 E2:.67 G#2:.33 B2:.67 C#3:.33 D3:.67 C#3:.33 B2:.67 G#2:.33 A2:.67 C#3:.33 E3:.67 F#3:.33 G3:.67 F#3:.33 E3:.67 C#3:.33 E2:.67 G#2:.33 B2:.67 C#3:.33 D3:.67 C#3:.33 B2:.67 G#2:.33 B2:.67 D#3:.33 F#3:.67 D#3:.33 A2:.67 C#3:.33 E3:.67 C#3:.33 E2:4' },
  });
  // "Din musik": egne numre i stilarterne fra brugerens Spotify (hård rock, alternativ metal, metal, drømmepop, singer-songwriter)
  Object.assign(RIFFS, {
    knust:   { t:'Knust glas', by:'Takt · alternativ rock', pm:true, g:'rock', lvl:2, bpm:96, s:'E2:.5 E2:.5 E2:.5 E2:.5 G2 E2:.5 E2:.5 E2:.5 E2:.5 A2 G2:.5 F#2:.5 E2:.5 E2:.5 E2:.5 E2:.5 G2 E2:.5 E2:.5 B2:.5 A2:.5 G2 E2:2 r:1' },
    hoejsp:  { t:'Højspænding', by:'Takt · hård rock', g:'rock', lvl:2, bpm:120, s:'A2:.5 r:.5 A2:.5 C3:.5 D3:.5 r:.5 A2:.5 G2:.5 A2:.5 r:.5 A2:.5 C3:.5 D3:.5 E3:.5 D3:.5 C3:.5 A2:2 G2 E2 A2:4' },
    staal:   { t:'Stål', by:'Takt · metal', pm:true, g:'rock', lvl:3, bpm:132, s:'E2:.25 E2:.25 E2:.25 E2:.25 F2:.5 E2:.5 E2:.25 E2:.25 E2:.25 E2:.25 G2:.5 F#2:.5 E2:.25 E2:.25 E2:.25 E2:.25 A#2:.5 A2:.5 G2:.5 F#2:.5 F2:.5 E2:.5 E2:2 r:2' },
    droem:   { t:'Drømmelys', by:'Takt · drømmepop', g:'klassisk', lvl:2, bpm:72, s:'C3:.5 G3:.5 C4:.5 E4:.5 G4:.5 E4:.5 C4:.5 G3:.5 A2:.5 E3:.5 A3:.5 C4:.5 E4:.5 C4:.5 A3:.5 E3:.5 F2:.5 C3:.5 F3:.5 A3:.5 C4:.5 A3:.5 F3:.5 C3:.5 G2:.5 D3:.5 G3:.5 B3:.5 D4:.5 B3:.5 G3:.5 D3:.5 C3:4' },
    brudt:   { t:'Brudt signal', by:'Takt · alternativ metal', pm:true, g:'rock', lvl:3, bpm:100, s:'E2:.5 E2:.25 E2:.25 r:.25 E2:.25 G2:.5 E2:.5 A#2:.5 A2:1 E2:.5 E2:.25 E2:.25 r:.25 E2:.25 G2:.5 D3:.5 C3:.5 B2:.5 G2:.5 E2:.5 E2:.25 E2:.25 r:.25 E2:.25 G2:.5 E2:.5 A#2:.5 A2:1 E2:.5 E2:.25 E2:.25 r:.25 E2:.25 G2:.5 E2:2' },
    graa:    { t:'Gråvejr', by:'Takt · post-grunge', g:'rock', lvl:2, bpm:80, s:'E2:.5 B2:.5 E3:.5 G3:.5 B3:.5 G3:.5 E3:.5 B2:.5 C3:.5 G3:.5 B3:.5 E4:.5 B3:.5 G3:.5 C3:.5 G3:.5 G2:.5 D3:.5 G3:.5 B3:.5 D4:.5 B3:.5 G3:.5 D3:.5 D3:.5 A3:.5 D4:.5 F#4:.5 D4:.5 A3:.5 F#3:.5 D3:.5 E2:4' },
    motorvej:{ t:'Motorvej', by:'Takt · hård rock', g:'rock', lvl:2, bpm:132, s:'A2:.5 C#3:.5 A2:.5 D3:.5 A2:.5 C#3:.5 A2:.5 D3:.5 D3:.5 F#3:.5 D3:.5 G3:.5 D3:.5 F#3:.5 D3:.5 G3:.5 E3:.5 G#3:.5 E3:.5 A3:.5 D3:.5 F#3:.5 D3:.5 G3:.5 A2:4' },
    spejl:   { t:'Spejlbillede', by:'Takt · alternativ metal', g:'rock', lvl:3, bpm:104, pm:true, s:'E2:.5 E2:.5 E3:.5 E2:.5 r:.5 E2:.5 D3:.5 E2:.5 E2:.5 E2:.5 C3:.5 E2:.5 r:.5 E2:.5 B2:.5 A#2:.5 E2:.5 E2:.5 E3:.5 E2:.5 r:.5 E2:.5 D3:.5 E2:.5 G2:.5 G2:.5 A2:.5 A#2:.5 A2:.5 G2:.5 E2:1' },
    glas:    { t:'Glasskår', by:'Takt · grunge', g:'rock', lvl:3, bpm:88, s:'E2:.5 G2:.5:h A2:.5 C3:.5:h D3:.5 E3:.5:h D3 A2:.5 C3:.5:h A2:.5:p G2:.5 E2:2 E2:.5 G2:.5:h A2:.5 C3:.5:h D3:.5 E3:.5:h D3 A2:.5 C3:.5:h D3:.5 E3:.5:h G3:.5 E3:.5 D3:1:p E2:4' },
    soelvregn:{ t:'Sølvregn', by:'Takt · drømmepop', g:'klassisk', lvl:2, bpm:70, s:'A2:.5 E3:.5 G3:.5 E3:.5 C3:.5 D3:.5:s E3 F2:.5 C3:.5 G3:.5 C3:.5 A2:.5 G2:.5 E2 A2:.5 E3:.5 G3:.5 E3:.5 C3:.5 D3:.5:s E3:.5 G3:.5 F2:.5 C3:.5 F3:.5 A3:.5 G2:.5 D3:.5 G3:.5 B3:.5 A2:4' },
    torden:  { t:'Torden', by:'Takt · metal', g:'rock', lvl:3, bpm:104, pm:true, s:'E2:.5 E2:.5 G2:.5 E2:.5 A#2:.5 E2:.5 A2:.5 G2:.5 E2:.5 E2:.5 G2:.5 E2:.5 C3 B2:.5 A#2:.5 E2:.5 E2:.5 G2:.5 E2:.5 A#2:.5 E2:.5 A2:.5 G2:.5 E2:.5 E2:.5 G2:.5 A2:.5:h A#2:.5:h B2:.5:h E2:1' },
    jernnat: { t:'Jernnat', by:'Takt · metal', pm:true, g:'rock', lvl:3, bpm:140, s:'E2:.25 E2:.25 E2:.25 E2:.25 F2:.25 E2:.25 E2:.25 E2:.25 G2:.5 F2:.5 E2:.25 E2:.25 E2:.25 E2:.25 A#2:.5 A2:.5 G2:.25 F#2:.25 F2:.25 E2:.25 E2:2 E2:.25 E2:.25 E2:.25 E2:.25 F2:.25 E2:.25 E2:.25 E2:.25 G2:.5 F2:.5 E2:.25 E2:.25 E2:.25 E2:.25 A#2:.5 A2:.5 G2:.25 F#2:.25 F2:.25 E2:.25 E2:2' },
    rust:    { t:'Rust', by:'Takt · hård rock', g:'rock', lvl:2, bpm:100, s:'E2:.5 E2:.5 G2:.5 A2:.5:h B2:.5 A2:.5 G2:.5 E2:.5 D3:.5 E2:.5 D3:.5 E2:.5 C#3:.5 D3:.5:h E2 E2:.5 E2:.5 G2:.5 A2:.5:h B2:.5 A2:.5 G2:.5 E2:.5 B2:.5 A2:.5 G2:.5 A2:.5:h E2:2 E2:.5 E2:.5 G2:.5 A2:.5:h B2:.5 A2:.5 G2:.5 E2:.5 D3:.5 E2:.5 D3:.5 E2:.5 C#3:.5 D3:.5:h E2 G2:.5 A2:.5:h B2:.5 D3:.5 E3:.5 D3:.5 B2:.5 A2:.5 E2:4' },
    gadelys: { t:'Gadelys', by:'Takt · singer-songwriter', g:'pop', lvl:2, bpm:84, s:'G2:.5 D3:.5 B3:.5 D3:.5 G2:.5 D3:.5 B3:.5 D3:.5 E2:.5 B2:.5 G3:.5 B2:.5 E2:.5 B2:.5 G3:.5 B2:.5 C3:.5 G3:.5 E4:.5 G3:.5 D3:.5 A3:.5 F#4:.5 A3:.5 G2:4' },
  });
  // Akkordsange (egne progressioner) – pop/viser
  const CSONGS = {
    lejrbaal: { t:'Lejrbål', by:'Takt · vise', g:'pop', lvl:1, bpm:76, src:'G:4 D:4 Em:4 C:4 G:4 D:4 C:4 G:4', strum:'D.D.D.D.' },
    sommer:   { t:'Sommervise', by:'Takt · pop', g:'pop', lvl:2, bpm:80, src:'C:4 Am:4 F:4 G:4 C:4 Am:4 F:2 G:2 C:4', strum:'D.DU.UDU' },
    regn:     { t:'Regnvejr', by:'Takt · pop', g:'pop', lvl:2, bpm:84, src:'Am:4 F:4 C:4 G:4 Am:4 F:4 C:2 G:2 Am:4', strum:'D.DU.UDU' },
    vejhjem:  { t:'Vejen hjem', by:'Takt · pop', g:'pop', lvl:3, bpm:88, src:'D:2 D:2 A:2 A:2 Bm:2 Bm:2 G:2 G:2 D:2 A:2 G:4 D:4', strum:'D.DU.UDU' },
    rising:   { t:'Mol-vals i Am', by:'Traditionel progression', g:'folk', lvl:3, bpm:100, ts:3, src:'Am:3 C:3 D:3 F:3 Am:3 C:3 E:6 Am:3 C:3 D:3 F:3 Am:3 E:3 Am:6', strum:'D.DUDU' },
    kystvej:  { t:'Kystvej', by:'Takt · pop', g:'pop', lvl:1, bpm:84, src:'G:4 C:4 Em:4 D:4 G:4 C:4 D:4 G:4', strum:'D.D.D.D.' },
    stjerne:  { t:'Stjernenat', by:'Takt · vise', g:'pop', lvl:2, bpm:76, src:'Am:4 G:4 F:4 E:4 Am:4 G:4 F:2 E:2 Am:4', strum:'D.D.DUDU' },
    byenslys: { t:'Byens lys', by:'Takt · pop', g:'pop', lvl:2, bpm:92, src:'Em:2 Em:2 C:2 C:2 G:2 G:2 D:2 D:2 Em:2 C:2 G:2 D:2 Em:4', strum:'D.DUDUDU' },
    tank:     { t:'Tankstation', by:'Takt · rock', g:'rock', lvl:2, bpm:104, src:'A5:2 A5:2 C5:2 D5:2 A5:2 A5:2 G5:2 D5:2 A5:2 C5:2 D5:2 G5:2 A5:4', strum:'DDDDDDDD' },
    moerkt:   { t:'Mørkt vejr', by:'Takt · alternativ rock', g:'rock', lvl:2, bpm:92, src:'E5:2 E5:2 C5:2 D5:2 E5:2 E5:2 G5:2 D5:2 C5:4 D5:4 E5:8', strum:'DDDDDDDD' },
    natlys:   { t:'Natlys', by:'Takt · drømmepop', g:'pop', lvl:1, bpm:66, src:'C:4 Am:4 F:4 G:4 C:4 Am:4 F:4 G:4', strum:'D.D.D.D.' },
    hvisken:  { t:'Hvisken', by:'Takt · mørk pop', g:'pop', lvl:2, bpm:74, src:'Am:4 F:4 C:4 E:4 Am:4 F:4 E:8', strum:'D.DU.UDU' },
    ballade:  { t:'Ballade', by:'Takt · rockballade', g:'pop', lvl:1, bpm:72, src:'G:4 D:4 Em:4 C:4 G:4 D:4 C:4 C:4', strum:'D.DU.UDU' },
    regnbyen: { t:'Regnbyen', by:'Takt · folk-pop', g:'pop', lvl:1, bpm:96, src:'C:4 G:4 Am:4 F:4 C:4 G:4 F:4 C:4', strum:'D.DU.UDU' },
    stadion:  { t:'Stadion', by:'Takt · arenarock', g:'pop', lvl:2, bpm:110, src:'D:4 A:4 Bm:4 G:4 D:4 A:4 G:4 G:4', strum:'D.DUDUDU' },
    neon:     { t:'Neonnat', by:'Takt · alternativ rock', g:'rock', lvl:2, bpm:100, src:'Em:4 C:4 G:4 D:4 Em:4 C:4 G:2 D:2 Em:4 C:4 G:4 D:4 C:4 D:4 Em:8', strum:'D.DU.U.U' },
    tog:      { t:'Sidste tog', by:'Takt · rockballade', g:'pop', lvl:2, bpm:84, ts:3, src:'Am:3 Am:3 F:3 F:3 C:3 C:3 G:3 G:3 Am:3 Am:3 F:3 G:3 Am:6', strum:'D.DUDU' },
    natbus:   { t:'Natbus', by:'Takt · pop-funk', g:'pop', lvl:2, bpm:88, src:'Am:4 F:4 C:4 G:4 Am:4 F:4 C:4 G:4 F:4 G:4 Am:4 Am:4', strum:'D.DUXUDU' },
    asfalt:   { t:'Asfalt', by:'Takt · hård rock', g:'rock', lvl:2, bpm:108, src:'E5:2 G5:2 A5:4 E5:2 G5:2 D5:2 C5:2 E5:2 G5:2 A5:4 C5:2 D5:2 E5:4 A5:4 C5:2 D5:2 E5:8', strum:'DDDDDDDD' },
    taage:    { t:'Tåge', by:'Takt · drømmepop', g:'pop', lvl:2, bpm:68, src:'Cmaj7:4 Fmaj7:4 Cmaj7:4 Fmaj7:4 Am:4 Fmaj7:4 C:4 G:4 Cmaj7:4 Fmaj7:4 Am:4 G:4 Fmaj7:8 Cmaj7:8', strum:'D.D.DUDU' },
    kystlys:  { t:'Kystlys', by:'Takt · singer-songwriter', g:'pop', lvl:2, bpm:80, src:'D:2 Dsus4:2 D:4 G:4 D:4 A:2 Asus2:2 A:4 G:4 D:4 D:2 Dsus4:2 D:4 G:4 D:4 A:4 G:4 D:8', strum:'D.DU.UDU' },
    rock12:   { t:'12-takters rock', by:'Takt · rock', g:'rock', lvl:2, bpm:96, src:'A5:4 A5:4 A5:4 A5:4 D5:4 D5:4 A5:4 A5:4 E5:4 D5:4 A5:4 E5:4', strum:'DDDDDDDD' },
    bluesA:   { t:'12-takters blues i A', by:'Takt · blues', g:'blues', lvl:2, bpm:80, src:'A7:4 D7:4 A7:4 A7:4 D7:4 D7:4 A7:4 A7:4 E7:4 D7:4 A7:4 E7:4', strum:'D.DUD.DU' },
    molblues: { t:'Mol-blues', by:'Takt · blues', g:'blues', lvl:2, bpm:72, src:'Am:4 Am:4 Am:4 Am:4 Dm:4 Dm:4 Am:4 Am:4 E7:4 Dm:4 Am:4 E7:4', strum:'D.DU.UDU' },
    blues12:  { t:'12-takters blues i E', by:'Takt · blues', g:'blues', lvl:3, bpm:84, src:'E7:4 E7:4 E7:4 E7:4 A7:4 A7:4 E7:4 E7:4 B7:4 A7:4 E7:4 B7:4', strum:'D.D.D.D.' },
  };

  // ---------- Kurser ----------
  const txt = s => useH ? String(s).replace(/\bB(?=[\s,\-]|$)/g, 'H') : s; // øvelsestekster følger H/B-indstillingen
  function ex(id, title, sub, o) {
    const e = Object.assign({ id, ts:4, bpm:80 }, o);
    Object.defineProperty(e, 'title', { get: () => txt(title), enumerable: true });
    Object.defineProperty(e, 'sub', { get: () => txt(sub), enumerable: true });
    return e;
  }
  const songEx = (key, tr = 0, bpmF = 1) => { const S = SONGS[key]; return ex('song-' + key, S.t, S.by, { kind:'notes', bpm:Math.round(S.bpm * bpmF), ts:S.ts || 4, src:S.s, tr, song:true, g:S.g, lvl:S.lvl }); };
  // pm:true – korte toner på den dybe E-streng spilles med palm mute (vises som PM over scenen)
  const riffEx = key => { const R = RIFFS[key]; return ex('riff-' + key, R.t, R.by, { kind:'notes', bpm:R.bpm, ts:R.ts || 4, src:R.pm ? R.s.split(/\s+/).map(t => /^E2:\.(25|5)$/.test(t) ? t + ':pm' : t).join(' ') : R.s, pos:R.pos, song:true, g:R.g, lvl:R.lvl }); };
  const csEx = key => { const R = CSONGS[key]; return ex('cs-' + key, R.t, R.by, { kind:'chords', bpm:R.bpm, ts:R.ts || 4, src:R.src, song:true, g:R.g, lvl:R.lvl, strum:R.strum }); };
  const strumOf = e => e.kind !== 'chords' ? null : e.strum || ((e.ts || 4) === 4 ? 'D.D.D.D.' : (e.ts || 4) === 3 ? 'D.D.D.' : null);

  const COURSES = {
    guitar: [
      { id:'g1', title:'Første skridt', color:'#f3d867', items:[
        ex('g-open-hi','De to tynde strenge','Løse e- og B-strenge', { kind:'notes', bpm:60, src:'E4:2 E4:2 B3:2 B3:2 E4 E4 B3 B3 E4:2 B3:2 E4:4' }),
        ex('g-open-all','Alle seks strenge','Løse strenge, ned og op', { kind:'notes', bpm:60, src:'E2:2 A2:2 D3:2 G3:2 B3:2 E4:2 B3:2 G3:2 D3:2 A2:2 E2:4' }),
        ex('g-bstr','Toner på B-strengen','B, C og D', { kind:'notes', bpm:66, src:'B3:2 C4:2 D4:2 C4:2 B3 C4 D4 C4 B3:4' }),
        ex('g-estr','Toner på e-strengen','E, F og G', { kind:'notes', bpm:66, src:'E4:2 F4:2 G4:2 F4:2 E4 F4 G4 F4 E4:4' }),
        ex('g-mix','Hop mellem strengene','B, C, D, E, F, G', { kind:'notes', bpm:70, src:'B3 C4 D4 E4 F4 G4:2 r:1 G4 F4 E4 D4 C4 B3:3' }),
        ex('g-scale','C-dur-skalaen','Første position', { kind:'notes', bpm:72, src:'C3 D3 E3 F3 G3 A3 B3 C4:2 r:2 C4 B3 A3 G3 F3 E3 D3 C3:2' }),
      ]},
      { id:'g2', title:'Melodier', color:'#f1b3c4', items:[
        songEx('ode'), songEx('twinkle'), songEx('jakob'), songEx('jingle'), songEx('saints'), songEx('susanna'), songEx('green'), songEx('grace'),
      ]},
      { id:'g3', title:'Akkorder', color:'#b7e0a6', items:[
        ex('g-c-em','Em','Den letteste akkord', { kind:'chords', bpm:60, src:'Em:4 Em:4 Em:2 Em:2 Em:4' }),
        ex('g-c-am','Am','To fingre flyttes ned', { kind:'chords', bpm:60, src:'Am:4 Am:4 Am:2 Am:2 Am:4' }),
        ex('g-c-emam','Skift: Em – Am','Dit første akkordskift', { kind:'chords', bpm:60, src:'Em:4 Am:4 Em:4 Am:4 Em:4 Am:4' }),
        ex('g-c-ead','E, A og D','Tre durakkorder', { kind:'chords', bpm:60, src:'E:4 A:4 D:4 A:4 E:4 D:4 A:4 E:4' }),
        ex('g-c-gc','G og C','Store greb', { kind:'chords', bpm:60, src:'G:4 G:4 C:4 C:4 G:4 C:4 G:4' }),
        ex('g-c-folk','G – C – D','Tusindvis af sange', { kind:'chords', bpm:70, src:'G:4 C:4 D:4 G:4 G:4 C:4 D:4 G:4' }),
        ex('g-c-50s','G – Em – C – D','50\'er-progressionen', { kind:'chords', bpm:72, src:'G:4 Em:4 C:4 D:4 G:4 Em:4 C:4 D:4' }),
        ex('g-c-pop','C – G – Am – F','Pop-progressionen (F er svær!)', { kind:'chords', bpm:70, src:'C:4 G:4 Am:4 F:4 C:4 G:4 Am:4 F:4' }),
        ex('g-c-strum','Rytme: Am – C – D – E','Slå to gange pr. akkord', { kind:'chords', bpm:84, src:'Am:2 Am:2 C:2 C:2 D:2 D:2 E:2 E:2 Am:2 Am:2 C:2 C:2 D:2 D:2 E:4' }),
        ex('g-c-blues','Blues i A','A7, D7 og E7', { kind:'chords', bpm:80, src:'A7:4 A7:4 A7:4 A7:4 D7:4 D7:4 A7:4 A7:4 E7:4 D7:4 A7:4 E7:4' }),
      ]},
    ],
    bass: [
      { id:'b1', title:'Første skridt', color:'#f3d867', items:[
        ex('b-open','De fire strenge','E, A, D og G', { kind:'notes', bpm:60, src:'E1:2 A1:2 D2:2 G2:2 D2:2 A1:2 E1:4' }),
        ex('b-estr','Toner på E-strengen','E, F og G', { kind:'notes', bpm:66, src:'E1:2 F1:2 G1:2 F1:2 E1 F1 G1 F1 E1:4' }),
        ex('b-astr','Toner på A-strengen','A, B og C', { kind:'notes', bpm:66, src:'A1:2 B1:2 C2:2 B1:2 A1 B1 C2 B1 A1:4' }),
        ex('b-roots','Grundtoner: C – G – Am – F','Spil bunden i pop-progressionen', { kind:'notes', bpm:72, src:'C2 C2 C2 C2 G1 G1 G1 G1 A1 A1 A1 A1 F1 F1 F1 F1 C2:4' }),
        ex('b-walk','Gå-bas i G','Fire toner pr. takt', { kind:'notes', bpm:80, src:'G1 A1 B1 D2 C2 B1 A1 G1 G1 A1 B1 D2 C2 A1 D2:2 G1:4' }),
        ex('b-scale','C-dur-skalaen','Første position', { kind:'notes', bpm:72, src:'C2 D2 E2 F2 G2 A2 B2 C3:2 r:2 C3 B2 A2 G2 F2 E2 D2 C2:2' }),
      ]},
      { id:'b2', title:'Melodier', color:'#f1b3c4', items:[
        songEx('ode', -24), songEx('jakob', -24), songEx('twinkle', -24), songEx('saints', -24), songEx('jingle', -24),
      ]},
    ],
    ukulele: [
      { id:'u1', title:'Første skridt', color:'#f3d867', items:[
        ex('u-open','De fire strenge','G, C, E og A', { kind:'notes', bpm:60, src:'G4:2 C4:2 E4:2 A4:2 E4:2 C4:2 G4:4' }),
        ex('u-astr','Toner på A-strengen','A, B og C', { kind:'notes', bpm:66, src:'A4:2 B4:2 C5:2 B4:2 A4 B4 C5 B4 A4:4' }),
        ex('u-scale','C-dur-skalaen','C, D, E, F, G, A, B, C', { kind:'notes', bpm:70, src:'C4 D4 E4 F4 G4 A4 B4 C5:2 r:2 C5 B4 A4 G4 F4 E4 D4 C4:2' }),
      ]},
      { id:'u2', title:'Akkorder', color:'#b7e0a6', items:[
        ex('u-c','C','Én finger', { kind:'chords', bpm:60, src:'C:4 C:4 C:2 C:2 C:4' }),
        ex('u-am','Am','Én finger igen', { kind:'chords', bpm:60, src:'Am:4 Am:4 Am:2 Am:2 Am:4' }),
        ex('u-cam','Skift: C – Am','Det letteste skift', { kind:'chords', bpm:60, src:'C:4 Am:4 C:4 Am:4 C:4 Am:4' }),
        ex('u-f','F','To fingre', { kind:'chords', bpm:60, src:'F:4 F:4 C:4 F:4 C:4' }),
        ex('u-pop','C – G – Am – F','Den store pop-progression', { kind:'chords', bpm:70, src:'C:4 G:4 Am:4 F:4 C:4 G:4 Am:4 F:4' }),
        ex('u-g7','C – F – G7','Klassisk ukulele', { kind:'chords', bpm:72, src:'C:4 F:4 G7:4 C:4 C:4 F:4 G7:4 C:4' }),
      ]},
      { id:'u3', title:'Melodier', color:'#f1b3c4', items:[
        songEx('ode'), songEx('twinkle'), songEx('jakob', 7), songEx('jingle'), songEx('susanna'),
      ]},
    ],
    piano: [
      { id:'p1', title:'Første skridt', color:'#f3d867', items:[
        ex('p-cde','C, D og E','Højre hånd, finger 1–3', { kind:'notes', bpm:66, src:'C4:2 D4:2 E4:2 D4:2 C4 D4 E4 D4 C4:4' }),
        ex('p-five','Fem-finger-position','C til G', { kind:'notes', bpm:72, src:'C4 D4 E4 F4 G4:2 r:2 G4 F4 E4 D4 C4:2 r:2 C4 E4 G4 E4 C4:4' }),
        ex('p-scale','C-dur-skalaen','Husk tommelfinger-overgangen', { kind:'notes', bpm:72, src:'C4 D4 E4 F4 G4 A4 B4 C5:2 r:2 C5 B4 A4 G4 F4 E4 D4 C4:2' }),
      ]},
      { id:'p2', title:'Melodier', color:'#f1b3c4', items:[
        songEx('ode'), songEx('twinkle'), songEx('jakob'), songEx('jingle'), songEx('saints'), songEx('susanna'), songEx('green'), songEx('grace'),
      ]},
      { id:'p3', title:'Akkorder', color:'#b7e0a6', items:[
        ex('p-c','C-dur','C, E og G samtidig', { kind:'chords', bpm:60, src:'C:4 C:4 C:2 C:2 C:4' }),
        ex('p-cfg','C – F – G','Hovedakkorderne i C', { kind:'chords', bpm:64, src:'C:4 F:4 G:4 C:4 C:4 F:4 G:4 C:4' }),
        ex('p-pop','C – G – Am – F','Pop-progressionen', { kind:'chords', bpm:70, src:'C:4 G:4 Am:4 F:4 C:4 G:4 Am:4 F:4' }),
      ]},
    ],
    voice: [
      { id:'v1', title:'Ram tonen', color:'#f3d867', items:[
        ex('v-one','Hold én tone','Syng og hold tonen', { kind:'notes', bpm:60, src:'C4:4 r:2 C4:4 r:2 E4:4 r:2 C4:4' }),
        ex('v-three','Tre toner','Do – mi – sol', { kind:'notes', bpm:60, src:'C4:2 E4:2 G4:2 r:2 G4:2 E4:2 C4:4' }),
        ex('v-scale','Do-re-mi','Hele skalaen op og ned', { kind:'notes', bpm:66, src:'C4:2 D4:2 E4:2 F4:2 G4:2 A4:2 B4:2 C5:4 r:2 C5:2 B4:2 A4:2 G4:2 F4:2 E4:2 D4:2 C4:4' }),
        ex('v-int','Spring','Kvinter og terser', { kind:'notes', bpm:66, src:'C4:2 G4:2 C4:2 r:2 D4:2 A4:2 D4:2 r:2 E4:2 C4:2 G4:2 E4:2 C4:4' }),
      ]},
      { id:'v2', title:'Sange', color:'#f1b3c4', items:[
        songEx('jakob', 0, .85), songEx('twinkle', 0, .85), songEx('ode', 0, .85), songEx('grace', 0, .9), songEx('susanna', 0, .85),
      ]},
    ],
  };

  // ---------- Elguitar ----------
  const gById = id => COURSES.guitar.flatMap(c => c.items).find(e => e.id === id);
  COURSES.eguitar = [
    { id:'e1', title:'Første skridt', color:'#f3d867', items:[
      ex('e-low3','De tre dybe strenge','E, A og D – her bor rocken', { kind:'notes', bpm:60, src:'E2:2 A2:2 D3:2 A2:2 E2 E2 A2 A2 D3 D3 A2 A2 E2:4' }),
      gById('g-open-all'),
      ex('e-estr','Toner på den dybe E-streng','E, F og G', { kind:'notes', bpm:66, src:'E2:2 F2:2 G2:2 F2:2 E2 F2 G2 F2 E2:4' }),
      ex('e-astr','Toner på A-strengen','A, B og C', { kind:'notes', bpm:66, src:'A2:2 B2:2 C3:2 B2:2 A2 B2 C3 B2 A2:4' }),
      ex('e-alt','Skiftevis anslag','Ned–op i ottendedele', { kind:'notes', bpm:66, src:'E2:.5 E2:.5 E2:.5 E2:.5 G2:.5 G2:.5 G2:.5 G2:.5 A2:.5 A2:.5 A2:.5 A2:.5 G2:.5 G2:.5 G2:.5 G2:.5 E2:4' }),
      gById('g-scale'),
    ]},
    { id:'e2', title:'Riffs og licks', color:'#f3c08c', items:[
      ex('e-riff1','Rock-riff i E','Dybe strenge med fast puls', { kind:'notes', bpm:84, src:'E2 E2 G2 E2 A2 G2 E2:2 E2 E2 G2 E2 B2 A2 G2:2 E2 E2 G2 E2 A2 G2 E2:2 G2 A2 B2 A2 G2 E2:3' }),
      ex('e-oct','Oktav-hop','Samme tone på to strenge', { kind:'notes', bpm:80, src:'E2 E3 E2 E3 G2 G3 G2 G3 A2 A3 A2 A3 G2 G3 E2:2' }),
      ex('e-pent','A-mol pentatonisk','Boks 1 i 5. position', { kind:'notes', bpm:72, pos:5, src:'A2 C3 D3 E3 G3 A3 C4 D4 E4 G4 A4:2 r:2 A4 G4 E4 D4 C4 A3 G3 E3 D3 C3 A2:2' }),
      ex('e-blues','Blues-skalaen','Pentatonisk plus den blå tone', { kind:'notes', bpm:72, pos:5, src:'A2 C3 D3 D#3 E3 G3 A3:2 r:1 A3 G3 E3 D#3 D3 C3 A2:2' }),
      ex('e-boogie','Boogie i A','Rock\'n\'roll-figuren', { kind:'notes', bpm:92, src:'A2 C#3 E3 F#3 G3 F#3 E3 C#3 A2 C#3 E3 F#3 G3 F#3 E3 C#3 D3 F#3 A3 B3 C4 B3 A3 F#3 A2 C#3 E3 F#3 G3 F#3 E3 C#3 E3 G#3 B3 G#3 D3 F#3 A3 F#3 A2 C#3 E3 C#3 A2:4' }),
      ex('e-lick','Dit første solo-lick','Pentatonisk i 5. position', { kind:'notes', bpm:80, pos:5, src:'E4:.5 G4:.5 A4 G4:.5 E4:.5 D4 C4:.5 D4:.5 E4 C4:.5 A3:.5 G3 A3:2 r:1 C4:.5 D4:.5 E4 G4:.5 E4:.5 D4 C4:.5 A3:.5 C4 A3:3:v' }),
    ]},
    { id:'e3', title:'Powerakkorder', color:'#cbbaf0', items:[
      ex('e-p-e5','E5','Din første powerakkord – kun tre strenge', { kind:'chords', bpm:60, src:'E5:4 E5:4 E5:2 E5:2 E5:4' }),
      ex('e-p-ea','Skift: E5 – A5','Samme form, én streng op', { kind:'chords', bpm:60, src:'E5:4 A5:4 E5:4 A5:4 E5:2 A5:2 E5:4' }),
      ex('e-p-ead','E5 – A5 – D5','Tre åbne powerakkorder', { kind:'chords', bpm:66, src:'E5:4 A5:4 D5:4 A5:4 E5:4 D5:4 A5:4 E5:4' }),
      ex('e-p-gc','G5 og C5','Flytbare greb – formen er den samme overalt', { kind:'chords', bpm:66, src:'G5:4 G5:4 C5:4 C5:4 G5:4 C5:4 G5:4' }),
      ex('e-p-pulse','Hold pulsen','Fire anslag pr. takt', { kind:'chords', bpm:76, src:'E5:1 E5:1 E5:1 E5:1 A5:1 A5:1 A5:1 A5:1 E5:1 E5:1 E5:1 E5:1 G5:1 G5:1 A5:2' }),
      ex('e-p-rock','Rock: E5 – G5 – A5','Tre akkorder er nok', { kind:'chords', bpm:88, src:'E5:2 E5:2 G5:2 A5:2 E5:2 E5:2 G5:2 A5:2 E5:2 G5:2 A5:2 G5:2 E5:4' }),
      ex('e-p-punk','Punk: A5 – D5 – E5','Hurtige skift', { kind:'chords', bpm:96, src:'A5:2 A5:2 D5:2 D5:2 E5:2 E5:2 D5:2 D5:2 A5:2 A5:2 D5:2 E5:2 A5:4' }),
    ]},
    { id:'e4', title:'Melodier', color:'#f1b3c4', items:[ songEx('ode'), songEx('twinkle'), songEx('jakob'), songEx('jingle'), songEx('saints'), songEx('susanna'), songEx('green'), songEx('grace') ]},
    { id:'e5', title:'Åbne akkorder', color:'#b7e0a6', items: COURSES.guitar[2].items },
  ];

  // ---------- Din rejse: guitar og elguitar ----------
  const gItems = id => COURSES.guitar.find(c => c.id === id).items;
  // Melodier til guitar ligger så dybt som standardstemningen tillader (laveste tone ≥ dyb E), så de spilles på de tykke strenge
  const lowTr = key => { const ms = mel(SONGS[key].s).events.map(e => e.m), mn = Math.min(...ms); let k = 0; while (mn + k - 12 >= 40) k -= 12; while (mn + k < 40) k += 12; return k; };
  const lowSong = key => songEx(key, lowTr(key));
  const folkSongs = () => ['ode','mary','twinkle','jakob','birthday','wheels','oldmac','jingle','spider','saints','cucaracha','susanna','yankee','sailor','auld','grace'].map(lowSong);
  const classics = () => [riffEx('vugge'), riffEx('arp'), lowSong('canon'), lowSong('minuet'), lowSong('mountain'), lowSong('elise'), lowSong('green'), lowSong('korob'), lowSong('entert')];
  const strumPop = () => ex('st-pop', 'Slagmønstret', 'Ned, ned-op, op-ned-op – Takt måler din rytme', { kind:'chords', bpm:72, lvl:1, src:'Em:4 Em:4 Em:4 Em:4 G:4 G:4 Em:4 Em:4', strum:'D.DU.UDU' });
  const strumRock = () => ex('st-rock', 'Ottendedele', 'Nedslag på alle ottendedele – stram rockrytme', { kind:'chords', bpm:84, lvl:1, src:'E5:4 E5:4 A5:4 A5:4 E5:4 G5:4 A5:4 E5:4', strum:'DDDDDDDD' });
  const popCourse = id => ({ id, title:'Pop og viser', color:'#9cc0ea', tip:'Slå akkorden an på det første slag i hver takt. Skift i god tid – det er helt i orden at løfte fingrene lidt før.', items:[strumPop(), csEx('lejrbaal'), csEx('kystvej'), csEx('sommer'), csEx('stjerne'), csEx('regn'), csEx('byenslys'), csEx('vejhjem'), csEx('rising')] });
  const bluesCourse = (id, eg) => ({ id, title:'Blues', color:'#9cc0ea', tip:'Blues swinger: den første ottendedel er lang, den anden kort – "dum-da dum-da". Hold 1. finger i 5. bånd til licksene.', items:[riffEx('shuffle'), csEx('bluesA'), riffEx('morgen'), riffEx('sumpen'), csEx('molblues'), csEx('blues12'), riffEx('bluelick'), riffEx('turn')].concat(eg ? [gById('g-c-blues')].filter(x => !COURSES.eguitar.some(c => c.id === 'e5')) : []) });
  const classCourse = id => ({ id, title:'Fingerspil og klassisk', color:'#c1b3ec', tip:'Brug tommelfingeren på de tre dybe strenge og pege-, lang- og ringfinger på de tre lyse. Spil langsomt – det er klangen, der tæller.', items: classics() });
  const rockCourse = id => ({ id, title:'Rocksange', color:'#f0a868', tip:'Dæmp strengene let med håndkanten ved stolen (palm mute) for den stramme rocklyd. Hold anslagshånden i gang hele tiden.', items:[riffEx('garage'), riffEx('racer'), csEx('rock12'), riffEx('stempel'), csEx('tank'), riffEx('natkorsel'), riffEx('sortlak'), riffEx('galop')] });
  const TIPS = {
    g1:'Hold guitaren tæt på kroppen og slå an med et plektrum. Tryk strengen ned lige bag båndet – ikke oven på det – så klinger tonen rent.',
    g2:'Kig på næste tone i god tid. Tallet i cirklen er båndet, og linjen er strengen – den nederste er den tykke E-streng.',
    g3:'Placér alle fingre før du slår an, og tjek at hver streng klinger. Øv skiftene langsomt med "Vent på mig".',
    e1:'Elguitaren er følsom: et let anslag er nok. Hold de strenge, du ikke spiller, stille med håndfladen.',
    e4:'Melodierne ligger mest på de lyse strenge. Brug én finger pr. bånd: 1. finger i 1. bånd, 2. finger i 2. bånd osv.',
    e2:'Riffs er korte figurer, der gentages. Lær dem i 75 % tempo, og skru op, når de sidder.',
    e3:'En powerakkord er kun grundtone og kvint. Læg 1. finger på grundtonen og 3. finger to bånd højere på strengen ovenover.',
    e5:'Placér alle fingre før du slår an, og tjek at hver streng klinger. Øv skiftene langsomt med "Vent på mig".',
  };
  for (const c of COURSES.guitar.concat(COURSES.eguitar)) if (TIPS[c.id]) c.tip = TIPS[c.id];
  // Lektioner: 2–3 korte trin med en figur (notes = toner på gribebrættet, chord = akkordgreb)
  const LESSONS = {
    g1: [{ t:'Strengenes navne', d:'Fra den tykkeste til den tyndeste: E, A, D, G, B og e. Den tykke E-streng ligger nærmest dig, når du holder guitaren.', notes:'E2 A2 D3 G3 B3 E4' },
         { t:'Plektret', d:'Hold plektret mellem tommelfingeren og siden af pegefingeren, så kun en lille spids stikker ud. Slå an med en lille bevægelse fra håndleddet.' },
         { t:'Tryk rigtigt', d:'Tryk strengen ned med fingerspidsen lige bag båndet – ikke oven på det. Så klinger tonen rent og uden at summe.' }],
    g2: [{ t:'Én finger pr. bånd', d:'1. finger tager 1. bånd, 2. finger 2. bånd og så videre. Så slipper hånden for at flytte sig hele tiden.', notes:'C3 D3 E3 F3 G3' },
         { t:'Kig frem', d:'Se på den næste tone, mens du spiller den nuværende. Den ravgule linje er "nu" – det, der kommer, ligger til højre.' }],
    g3: [{ t:'E-mol', d:'Den letteste akkord: to fingre på A- og D-strengen i 2. bånd. Slå alle seks strenge an.', chord:'Em' },
         { t:'G-dur', d:'Tre fingre – placér dem samtidig, ikke én ad gangen. Øv skiftet Em → G langsomt.', chord:'G' },
         { t:'Skift i tide', d:'Begynd at flytte fingrene lidt før slaget. Det er helt i orden, at den sidste ottendedel klinger lidt åbent.' }],
    e1: [{ t:'Strengenes navne', d:'Fra den tykkeste til den tyndeste: E, A, D, G, B og e. I spillet ligger den tykke E-streng nederst.', notes:'E2 A2 D3 G3 B3 E4' },
         { t:'Let anslag', d:'Elguitaren forstærker meget, så et let anslag er nok. Dæmp de strenge, du ikke spiller, med håndfladen.' },
         { t:'Tryk rigtigt', d:'Tryk lige bag båndet med fingerspidsen. Tryk ikke hårdere end nødvendigt – så bliver tonen ren og du bliver ikke træt.' }],
    e4: [{ t:'Én finger pr. bånd', d:'1. finger tager 1. bånd, 2. finger 2. bånd osv. Melodierne ligger mest på A- og D-strengen.', notes:'C3 D3 E3 F3 G3' },
         { t:'Kig frem', d:'Se på den næste tone, mens du spiller den nuværende. Den ravgule linje er "nu".' }],
    e2: [{ t:'Palm mute', d:'Hvil kanten af anslagshånden let på strengene lige ved stolen. Så bliver tonerne korte og "chuggy" – lyden fra rock og metal.', notes:'E2 G2 A2' },
         { t:'Ned og op', d:'Ved hurtige ottendedele: slå ned på slaget og op imellem. Hånden bevæger sig hele tiden i takt.' }],
    e3: [{ t:'E5', d:'Grundtone, kvint og oktav: løs E-streng og 2. bånd på A- og D-strengen. Kun de tre dybe strenge slås an.', chord:'E5' },
         { t:'A5', d:'Samme form flyttet én streng op: løs A-streng og 2. bånd på D- og G-strengen.', chord:'A5' },
         { t:'Flyt formen', d:'Med 1. og 3. finger kan du lave en powerakkord på alle bånd. Formen er den samme – kun stedet ændrer sig.' }],
    e6: [{ t:'Tæl med', d:'Tæl "1-og-2-og-3-og-4-og" inde i hovedet. Rock handler om at holde rytmen stram, mere end om at spille hurtigt.' },
         { t:'Stilhed er også musik', d:'Løft fingrene en anelse mellem akkorderne, så strengene stopper. Så lyder riffet tight.' }],
    e10: [{ t:'Tunge riffs', d:'Palm mute på den dybe E-streng og stram rytme. Spil hellere langsomt og præcist end hurtigt og sjusket – brug træneren.', notes:'E2 F2 G2 A#2' },
          { t:'Stille numre', d:'Ved brydninger: hold akkorden og lad tonerne klinge ind i hinanden. Slå let an.' }],
    e5: [{ t:'E-mol', d:'To fingre i 2. bånd på A- og D-strengen. Slå alle seks strenge an.', chord:'Em' },
         { t:'G-dur', d:'Tre fingre. Placér dem samtidig, og øv skiftet Em → G langsomt.', chord:'G' },
         { t:'Skift i tide', d:'Begynd at flytte fingrene lidt før slaget. Brug "Vent på mig", til skiftene sidder.' }],
    e7: [{ t:'Slagmønstret', d:'Det mest brugte pop-mønster: ned, ned-op, op-ned-op. Pilene over scenen viser det, og den næste lyser ravgult.' },
         { t:'Hånden i gang', d:'Hold anslagshånden i bevægelse hele tiden – også når du ikke rammer strengene. Så bliver rytmen jævn.' }],
    e8: [{ t:'12 takter', d:'Blues følger næsten altid samme form: 4 takter på I, 2 på IV, 2 på I, så V, IV, I og V. I A: A, D og E.' },
         { t:'Shuffle', d:'Den første ottendedel er lang og den anden kort – "dum-da dum-da". Det giver blues sit swing.' },
         { t:'Pentatonisk skala', d:'Fem toner, der altid lyder rigtigt i blues. Her i 5. position i A – hold 1. finger i 5. bånd.', notes:'A3 C4 D4 E4 G4 A4', pos:5 },
         { t:'Bøj og syng', d:'Blues lever af bends og vibrato – især på G-strengen i 7. bånd. Licksene her bruger dem, og trinnet Teknik lærer dig dem fra bunden.' }],
    e9: [{ t:'Tommel og fingre', d:'Tommelfingeren tager de tre dybe strenge. Pege-, lang- og ringfinger tager G-, B- og e-strengen.' },
         { t:'Lad det klinge', d:'Hold akkorden med venstre hånd, mens du bryder den. Tonerne skal klinge ind i hinanden.', notes:'A2 E3 A3 C4 E4' }],
  };
  LESSONS.g4 = LESSONS.e7; LESSONS.g5 = LESSONS.e9; LESSONS.g6 = LESSONS.e8; LESSONS.g7 = LESSONS.e6; LESSONS.g8 = LESSONS.e10;
  for (const c of COURSES.guitar.concat(COURSES.eguitar)) if (LESSONS[c.id]) c.lesson = LESSONS[c.id];
  const spider = () => ex('warm-1234', 'Fingeropvarmning', '1-2-3-4 i 1.–4. bånd på alle strenge', { kind:'notes', bpm:72, ts:4, pos:1, src:'F2 F#2 G2 G#2 A#2 B2 C3 C#3 D#3 E3 F3 F#3 G#3 A3 A#3 B3 C4 C#4 D4 D#4 F4 F#4 G4 G#4' });
  COURSES.guitar.find(c => c.id === 'g1').items.push(spider());
  COURSES.eguitar.find(c => c.id === 'e1').items.push(spider());
  COURSES.guitar.find(c => c.id === 'g2').items = folkSongs();
  COURSES.guitar.push(popCourse('g4'), classCourse('g5'), bluesCourse('g6'), rockCourse('g7'));
  COURSES.eguitar.find(c => c.id === 'e4').items = folkSongs();
  {
    const E = id => COURSES.eguitar.find(c => c.id === id);
    COURSES.eguitar = [E('e1'), E('e4'), E('e2'), E('e3'), rockCourse('e6'), E('e5'), popCourse('e7'), bluesCourse('e8', true), classCourse('e9')];
    COURSES.eguitar.find(c => c.id === 'e5').title = 'Åbne akkorder';
  }
  // Teknik: legato, slides, bends, palm mute og vibrato – mest på de dybe strenge
  const techCourse = (id, eg) => ({ id, title:'Teknik', color:'#e88f6a', tip:'Hammer-on, pull-off, slide og bend giver liv i riffs og soloer. Takt hører tonerne – også dem, du ikke slår an. Buen med h/p og den skrå streg betyder: slå ikke an igen.',
    lesson:[{ t:'Hammer-on (h)', d:'Slå den første tone an, og slå så en anden finger hårdt ned på det næste bånd – uden at slå an igen. Tonen skal klinge videre.', notes:'A2 B2 C3' },
            { t:'Pull-off (p)', d:'Hav begge fingre nede. Træk fingeren på det højeste bånd lidt nedad og af strengen, så den "plukker" strengen, og tonen under klinger.' },
            { t:'Slide og bend', d:eg ? 'Slide: hold trykket og glid til det nye bånd. Bend: skub strengen opad med 3. finger og hjælp med 2. og 1. finger bagved – bøj, til tonen rammer målet over pilen.' : 'Slide: hold trykket og glid til det nye bånd. Bend: skub strengen lidt opad med 3. finger og hjælp med fingrene bagved. På western-guitar er en halv tone nok.' }],
    items:[
      ex('tk-h', 'Hammer-on', 'Løs streng, og hamr 2. eller 3. bånd ned', { kind:'notes', bpm:66, lvl:1, src:'A2 B2:1:h r:2 A2 B2:1:h r:2 D3 E3:1:h r:2 E2 G2:1:h r:2 A2 C3:1:h D3 E3:1:h E2 G2:1:h A2 B2:1:h D3 E3:1:h A2 B2:1:h E2:4' }),
      ex('tk-p', 'Pull-off', 'Fra båndet ned til den løse streng', { kind:'notes', bpm:66, lvl:1, src:'B2 A2:1:p r:2 B2 A2:1:p r:2 E3 D3:1:p r:2 G2 E2:1:p r:2 C3 A2:1:p E3 D3:1:p G2 E2:1:p B2 A2:1:p E3 D3:1:p C3 A2:1:p E2:4' }),
      ex('tk-hp', 'Hammer-on og pull-off', 'Op og ned uden nyt anslag', { kind:'notes', bpm:72, lvl:2, src:'A2 C3:.5:h A2:.5:p D3 E3:.5:h D3:.5:p A2 C3:.5:h A2:.5:p G2:2 E2 G2:.5:h E2:.5:p A2 C3:.5:h A2:.5:p D3 E3:.5:h D3:.5:p E2:2' }),
      ex('tk-s', 'Slides', 'Glid mellem båndene på E- og A-strengen', { kind:'notes', bpm:70, lvl:2, pos:3, src:'C3 D3:1:s r:2 D3 C3:1:s r:2 G2 A2:1:s r:2 A2 G2:1:s r:2 C3 D3:1:s E3:2:s G2 A2:1:s C3:1 A2:1 D3 C3:1:s A2:2 E2:4' }),
      ex('tk-pm', 'Palm mute', 'Korte, dæmpede toner på den dybe E-streng', { kind:'notes', bpm:88, lvl:2, src:'E2:.5:pm E2:.5:pm E2:.5:pm E2:.5:pm G2 E2 E2:.5:pm E2:.5:pm E2:.5:pm E2:.5:pm A2 G2 E2:.5:pm E2:.5:pm E2:.5:pm E2:.5:pm G2 A2 B2:.5 A2:.5 G2:.5 E2:.5 E2:2:pm' }),
      eg ? ex('tk-b', 'Bends', 'Bøj G-strengen en hel tone i 7. bånd', { kind:'notes', bpm:66, lvl:3, pos:5, src:'D4:2 E4:2:b r:4 D4:2 E4:2:b r:4 A3 C4 D4:2 E4:4:b C4 A3 C4 D4 E4:4:b' })
         : ex('tk-b', 'Halve bends', 'Bøj G-strengen en halv tone – den blå tone', { kind:'notes', bpm:66, lvl:3, pos:5, src:'D4:2 D#4:2:b1 r:4 D4:2 D#4:2:b1 r:4 A3 C4 D4:2 D#4:4:b1 C4 A3 C4 D4 D#4:4:b1' }),
      ex('tk-lick', 'Legato-lick i E-mol', 'Hammer-on, pull-off, slide og vibrato', { kind:'notes', bpm:76, lvl:3, src:'E2:.5 G2:.5:h A2:.5 B2:.5:h D3:.5 E3:.5:h D3:.5:p B2:.5 A2:.5 B2:.5:h A2:.5:p G2:.5 E2:2:v E2:.5 G2:.5:h A2:.5 B2:.5:h D3:.5 E3:.5:h D3:.5:p B2:.5 A2:.5 B2:.5:h A2:.5:p G2:.5 A2:.5:s G2:.5:s E2:1:p' }),
      ex('tk-lick2', 'Rock-lick med bend', 'A-mol i 5. position – bøj og lad den synge', { kind:'notes', bpm:80, lvl:3, pos:5, src:'A3:.5 C4:.5 D4 ' + (eg ? 'E4:2:b' : 'D#4:2:b1') + ' D4:.5 C4:.5:p A3 A3:2:v A3:.5 C4:.5 D4 ' + (eg ? 'E4:2:b' : 'D#4:2:b1') + ' D4:.5 C4:.5:p A3:.5 G3:.5 A3:2:v' }),
      ex('tk-slide2', 'Slide-lick i E-mol', 'Op ad halsen med slides og legato', { kind:'notes', bpm:76, lvl:3, pos:3, src:'E2:.5 G2:.5 A2:.5 B2:.5:s D3:.5 E3:.5:h G3 E3:.5 D3:.5:p B2:.5 A2:.5:p G2:.5 E2:1.5 E2:.5 G2:.5 A2:.5 B2:.5:s D3:.5 E3:.5:h G3 E3:.5 D3:.5:p B2:.5 A2:.5:p G2:.5 A2:.5:s E2:1' }),
      ex('tk-blues', 'Blues-lick med bend', 'Pentatonisk i 5. position', { kind:'notes', bpm:72, lvl:3, pos:5, src:'A3:.5 C4:.5 D4:1 ' + (eg ? 'E4:2:b' : 'D#4:2:b1') + ' D4:.5 C4:.5:p A3:1 C4:1 A3:1:v C4:.5 D4:.5:h C4:.5:p A3:.5 C4:1 D4:1 A3:4:v' }),
    ] });
  COURSES.eguitar.splice(COURSES.eguitar.findIndex(c => c.id === 'e3') + 1, 0, techCourse('e12', true));
  COURSES.guitar.push(techCourse('g10', false));
  COURSES.eguitar.find(c => c.id === 'e3').items.push(strumRock());
  // Slagmønstre: anslagshånden – Takt viser pilene og måler, hvor mange slag der kommer i takt
  const strumCourse = id => ({ id, title:'Slagmønstre', color:'#b7e0a6', tip:'Hold anslagshånden i gang hele tiden: ned på slaget, op imellem. Når der står en prik, svinger hånden forbi uden at ramme. Efter sangen viser Takt din rytme-score.',
    lesson:[{ t:'Hånden er et pendul', d:'Armen svinger ned på hvert slag og op imellem – hele tiden, i takt. Mønstret bestemmer kun, hvornår du rammer strengene.' },
            { t:'Pilene', d:'↓ betyder slå ned, ↑ slå op. Den ravgule pil er "nu". Tæl højt: "1-og-2-og-3-og-4-og".' },
            { t:'Rytme-score', d:'Efter sangen kan du se, hvor stor en del af slagene der kom i takt. Over 80 % er stramt. Brug gerne træneren og 75 % tempo først.' }],
    items:[
      ex('sp-four', 'Fire ned', 'Ét nedslag på hvert slag', { kind:'chords', bpm:72, lvl:1, src:'G:4 G:4 C:4 C:4 G:4 C:4 G:4 G:4', strum:'D.D.D.D.' }),
      strumRock(),
      ex('sp-du', 'Ned og op', 'Ottendedele: ned-op hele vejen', { kind:'chords', bpm:72, lvl:2, src:'Em:4 Em:4 C:4 C:4 G:4 D:4 Em:4 Em:4', strum:'DUDUDUDU' }),
      strumPop(),
      ex('sp-rock', 'Rock-mønstret', 'Ned, ned, ned-op-ned-op', { kind:'chords', bpm:88, lvl:2, src:'A:4 A:4 D:4 D:4 A:4 E:4 D:4 A:4', strum:'D.D.DUDU' }),
      ex('sp-vals', 'Vals', '3/4: ned, ned-op, ned-op', { kind:'chords', bpm:96, ts:3, lvl:2, src:'G:3 G:3 D:3 D:3 Em:3 Em:3 C:3 D:3 G:6', strum:'D.DUDU' }),
      ex('sp-sync', 'Synkoper', 'Ned, ned-op, op-op – til pop og rock', { kind:'chords', bpm:84, lvl:3, src:'C:4 C:4 Am:4 Am:4 F:4 G:4 C:4 C:4', strum:'D.DU.U.U' }),
      ex('sp-chuck', 'Dæmpede slag', 'Ned, ned-op, tjak-op-ned-op – pop og funk', { kind:'chords', bpm:80, lvl:3, src:'Am:4 Am:4 F:4 F:4 C:4 C:4 G:4 G:4 Am:4 F:4 C:4 G:4 Am:4', strum:'D.DUXUDU' }),
      ex('sp-332', 'Tre-tre-to', 'Ned-ned-op, ned-ned-op, ned-op – det skæve groove', { kind:'chords', bpm:76, lvl:3, src:'D:4 D:4 G:4 G:4 A:4 G:4 D:4 D:4', strum:'DDUDDUDU' }),
    ] });
  COURSES.eguitar.splice(COURSES.eguitar.findIndex(c => c.id === 'e5') + 1, 0, strumCourse('e13'));
  COURSES.guitar.splice(COURSES.guitar.findIndex(c => c.id === 'g3') + 1, 0, strumCourse('g11'));
  const yourMusic = id => ({ id, title:'Din musik', color:'#ffb23e', tip:'Lavet ud fra det, du hører på Spotify: hård rock, alternativ metal, metal og stille, drømmende sange – 26 numre fra let til svært. Det er Takts egne numre i samme stil – ikke kopier. Til de tunge riffs: dæmp strengene let med håndkanten og hold anslaget stramt.',
    items:[csEx('natlys'), riffEx('knust'), csEx('ballade'), riffEx('graa'), csEx('moerkt'), riffEx('hoejsp'), riffEx('rust'), csEx('asfalt'), riffEx('motorvej'), riffEx('gadelys'), csEx('kystlys'), csEx('regnbyen'), csEx('hvisken'), riffEx('droem'), csEx('taage'), riffEx('soelvregn'), csEx('stadion'), riffEx('glas'), csEx('neon'), csEx('natbus'), csEx('tog'), riffEx('spejl'), riffEx('torden'), riffEx('brudt'), riffEx('staal'), riffEx('jernnat')] });
  COURSES.eguitar.splice(COURSES.eguitar.findIndex(c => c.id === 'e6') + 1, 0, yourMusic('e10'));
  COURSES.guitar.push(yourMusic('g8'));
  for (const c of COURSES.guitar.concat(COURSES.eguitar)) if (LESSONS[c.id]) c.lesson = LESSONS[c.id];

  // Gehør: Takt spiller en figur (demo), du spiller den bagefter. src = dine toner (med pauser mens Takt spiller), demo = Takts toner
  const echoEx = (id, title, sub, phrases, bpm, lvl) => {
    let src = [], demo = [];
    for (const ph of phrases) {
      const toks = ph.split(/\s+/), len = toks.reduce((a, t) => a + (parseFloat(t.split(':')[1]) || 1), 0), pad = Math.ceil(len / 4) * 4;
      demo.push(ph, 'r:' + (pad - len + pad)); src.push('r:' + pad, ph, 'r:' + (pad - len));
    }
    return ex(id, title, sub, { kind:'notes', bpm, ts:4, src: src.join(' '), demo: demo.join(' '), echo:true, lvl });
  };
  const echoChordEx = (id, title, sub, phrases, bpm, lvl) => {
    let src = [], demo = [];
    for (const ph of phrases) { const len = ph.split(/\s+/).reduce((a, t) => a + (parseFloat(t.split(':')[1]) || 4), 0); demo.push(ph, 'r:' + len); src.push('r:' + len, ph); }
    return ex(id, title, sub, { kind:'chords', bpm, ts:4, src: src.join(' '), demo: demo.join(' '), echo:true, lvl });
  };
  const earCourse = id => ({ id, title:'Gehør', color:'#9cc0ea', tip:'Takt spiller en lille figur – lyt, og spil den bagefter. Det træner øret og lærer dig at finde tonerne selv.',
    lesson:[{ t:'Lyt først', d:'Når Takt spiller, vises tonerne som hule ringe. Lyt til, om tonerne går op eller ned, og hvor store springene er.' }, { t:'Spil bagefter', d:'Så kommer de samme toner som fyldte perler – nu er det din tur. Start altid fra den første tone, som Takt viser.' }],
    items:[
      echoEx('ear-1', 'To toner', 'Løs E og A – lyt og spil efter', ['E2 A2', 'A2 E2', 'E2 E2 A2', 'A2 A2 E2'], 80, 1),
      echoEx('ear-2', 'Tre strenge', 'E, A og D', ['E2 A2 D3', 'D3 A2 E2', 'A2 D3 A2', 'E2 D3 E2'], 80, 1),
      echoEx('ear-3', 'Op og ned', 'Små skridt på A-strengen', ['A2 B2 C3', 'C3 B2 A2', 'A2 C3 B2', 'B2 A2 B2 C3'], 84, 2),
      echoEx('ear-4', 'Riff-stumper', 'Korte rockfigurer', ['E2:.5 E2:.5 G2', 'E2:.5 E2:.5 A2', 'G2 A2 E2', 'E2:.5 G2:.5 A2:.5 G2:.5 E2'], 92, 2),
      echoEx('ear-5', 'Blå toner', 'Pentatonisk i E', ['E2 G2 A2', 'A2 G2 E2', 'D3 B2 A2 G2', 'E2 G2 A2 A#2 B2'], 88, 3),
      echoChordEx('ear-c1', 'Akkord-ekko', 'Em og G – slå det samme an', ['Em:4', 'G:4', 'Em:4', 'G:4'], 80, 1),
      echoChordEx('ear-c2', 'Dur eller mol', 'C og Am', ['C:4', 'Am:4', 'Am:4', 'C:4'], 80, 2),
      echoChordEx('ear-c3', 'Fire akkorder', 'G, D, Em og C', ['G:2 D:2', 'Em:2 C:2', 'G:2 Em:2', 'D:2 C:2'], 84, 3),
    ] });
  COURSES.eguitar.splice(COURSES.eguitar.findIndex(c => c.id === 'e2'), 0, earCourse('e11'));
  COURSES.guitar.splice(COURSES.guitar.findIndex(c => c.id === 'g3'), 0, earCourse('g9'));

  // Sangbibliotek: alle sange/riffs på tværs af instrumentets kurser
  function songs(instr) {
    const seen = new Set(), out = [];
    for (const c of COURSES[instr]) for (const e of c.items) if (e.song && !seen.has(e.id)) { seen.add(e.id); out.push(Object.assign({ course: c.id }, e)); }
    return out;
  }
  const GENRES = [['alle','Alle'],['rock','Rock'],['pop','Pop og viser'],['blues','Blues'],['klassisk','Klassisk'],['folk','Folkemelodier']];

  // Byg en spilbar øvelse til et instrument
  function build(exDef, instr, voiceShift = 0) {
    const I = INSTR[instr];
    let p;
    if (exDef.kind === 'chords') p = chords(exDef.src);
    else {
      let tr = exDef.tr || 0;
      if (instr === 'voice') tr += voiceShift;
      p = mel(exDef.src, tr);
      if (exDef.easy) p = easyNotes(p);
      if (I.view === 'tab') fretify(p.events, instr, exDef.pos);
    }
    return { def: exDef, instr, kind: exDef.kind, bpm: exDef.bpm, ts: exDef.ts || 4, events: p.events, beats: p.beats };
  }

  // Let version: kun tonerne på slagene (ingen ottende- og sekstendedele) – et trin på vejen til den fulde version
  function easyNotes(p) {
    const ev = p.events.filter(e => Math.abs(e.b - Math.round(e.b)) < 0.01);
    ev.forEach((e, i) => { const nb = ev[i + 1] ? ev[i + 1].b : p.beats; e.d = Math.max(e.d, Math.min(nb - e.b, 4)); if (e.t === 'h' || e.t === 'p' || e.t === 's') delete e.t; });
    return { events: ev, beats: p.beats };
  }
  const canEasy = e => !!e && e.song && e.kind === 'notes' && !e.echo && !e.easy && (() => { try { const ev = mel(e.src).events; return ev.filter(x => Math.abs(x.b - Math.round(x.b)) > 0.01).length >= Math.max(3, ev.length * 0.25); } catch (err) { return false; } })();
  const easyOf = e => Object.assign({}, e, { id: e.id + '~let', base: e.id, easy: true, title: e.title + ' · let', sub: e.sub });
  function allExercises(instr) { const out = []; for (const c of COURSES[instr]) for (const e of c.items) out.push(Object.assign({ course: c.id }, e)); return out; }
  function findEx(instr, id) { if (/~let$/.test(id || '')) { const b = findEx(instr, id.slice(0, -4)); return b && easyOf(b); } return allExercises(instr).find(e => e.id === id); }

  return { parse, name, pcName, chordLabel, freq, midiOf, INSTR, STRING_COLORS, CH, chordRoot, shapeNotes, pianoChordNotes, shapeKey, chordNames, tunings,
           mel, chords, fretify, SONGS, COURSES, build, allExercises, findEx, songs, GENRES, strumOf, canEasy, easyOf,
           setH(v) { useH = !!v; }, get useH() { return useH; } };
})();
if (typeof module !== 'undefined') module.exports = M;
