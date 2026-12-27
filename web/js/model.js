/* =========================================================================
   model.js — 通用谱面模型 + 编配档位（arrange）+ 音高/指板工具
   所有导入器都把结果归一到这个结构：

   score = {
     title, sub, style, bpm, timeSig: '4/4',
     tuning: [64,59,55,50,45,40],        // 1弦..6弦空弦 MIDI
     bars: [ { no, beats: [ { chord?, notes: [{ string, fret, finger?, midi? }] } ] } ]
   }
   string: 1..6（1 = 高音弦）；fret: 0..24
   ========================================================================= */
(function (global) {
  'use strict';

  const OPEN_MIDI = [64, 59, 55, 50, 45, 40]; // 1..6 弦标准调弦

  const SHAPES = {
    'Em7':   [7, 8, 7, 9, 7, 7],
    'Dm7':   [5, 6, 5, 7, 5, -1],
    'Cmaj7': [7, 8, 9, 9, 10, 8],
    'B7':    [2, 0, 2, 1, 2, -1],
  };

  const LEVELS = [
    { id: 1, name: '骨架', desc: '每小节两个节点，只弹旋律' },
    { id: 2, name: '根音', desc: '每拍旋律 + 每小节第一拍低音' },
    { id: 3, name: '分解', desc: '分解和弦走满四拍' },
    { id: 4, name: '完整', desc: '旋律 + 低音 + 内声部' },
  ];

  function fingerMap(frets) {
    const uniq = [...new Set(frets.filter(f => f > 0))].sort((a, b) => a - b);
    return frets.map(f => (f > 0 ? Math.min(uniq.indexOf(f) + 1, 4) : 0));
  }
  const FINGERS = Object.fromEntries(Object.entries(SHAPES).map(([k, v]) => [k, fingerMap(v)]));

  /* ---------------- 示例谱（演示用） ---------------- */
  function demoScore() {
    const bars = [
      { no: 5, chords: ['Em7', 'Em7', 'Dm7', 'Dm7'] },
      { no: 6, chords: ['Cmaj7', 'Cmaj7', 'B7', 'B7'] },
      { no: 7, chords: ['Em7', 'Em7', 'Dm7', 'Dm7'] },
      { no: 8, chords: ['Cmaj7', 'Cmaj7', 'B7', 'B7'] },
      { no: 9, chords: ['Em7', 'Em7', 'Em7', 'Em7'] },
    ].map(b => ({
      no: b.no,
      beats: b.chords.map((ch, i) => {
        const frets = SHAPES[ch], fingers = FINGERS[ch];
        let bass = 5;
        for (let k = 5; k >= 0; k--) if (frets[k] >= 0) { bass = k; break; }
        const pat = [[bass], [2, 3], [bass, 4], [2, 3, 1]][i % 4];
        const rhMap = [[['p'], ['p']], [['i'], ['m']], [['p'], ['a']], [['i'], ['m'], ['a']]][i % 4];
        return {
          chord: ch,
          notes: pat.filter(s => frets[s] >= 0).map((s, k) => ({
            string: s + 1, fret: frets[s], finger: fingers[s],
            midi: OPEN_MIDI[s] + frets[s],
            dur: i === 0 ? 2 : 1,
            rh: (rhMap[k] || ['p'])[0],
          })),
        };
      }),
    }));
    return {
      title: '不说', sub: '吉他指弹', style: 'FINGERSTYLE',
      bpm: 120, timeSig: '4/4', tuning: OPEN_MIDI.slice(),
      bars,
    };
  }

  /* ---------------- 指板定位：音高 → 弦/品 ---------------- */
  function candidates(midi, tuning) {
    const out = [];
    for (let s = 0; s < 6; s++) {
      const f = midi - tuning[s];
      if (f >= 0 && f <= 20) out.push({ string: s + 1, fret: f });
    }
    return out;
  }

  /** 给一串 {midi, beat} 音高分配弦品：贪心，尽量待在低把位、少换把 */
  function assignFrets(midis, tuning) {
    let lastFret = 5;
    return midis.map(m => {
      const cs = candidates(m, tuning);
      if (!cs.length) return { string: 1, fret: 0, midi: m };
      cs.sort((a, b) => (Math.abs(a.fret - lastFret) + a.fret * 0.15) - (Math.abs(b.fret - lastFret) + b.fret * 0.15));
      const pick = cs[0];
      lastFret = pick.fret;
      return { string: pick.string, fret: pick.fret, midi: m };
    });
  }

  /* ---------------- 编配档位 arrange ---------------- */
  function arrangeNotes(notes, beatIdx, level) {
    const all = notes || [];
    if (level >= 4) return all;
    if (!all.length) return [];
    const byPitch = all.slice().sort((a, b) => (b.midi || 0) - (a.midi || 0));
    const melody = byPitch[0];
    const bass = byPitch[byPitch.length - 1];

    if (level === 3) return all.length > 2 ? all.slice(0, 2) : all;

    if (level === 2) {
      const out = [melody];
      if (beatIdx === 0 && bass !== melody) out.push(bass);
      return out;
    }
    return beatIdx % 2 === 0 ? [melody] : [];
  }

  /** 按档位生成一整份谱（不改原谱） */
  function arrange(score, level) {
    return Object.assign({}, score, {
      bars: score.bars.map(bar => ({
        no: bar.no,
        beats: bar.beats.map((b, i) => ({ chord: b.chord, notes: arrangeNotes(b.notes, i, level) })),
      })),
    });
  }

  /* ---------------- 小工具 ---------------- */
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function pitchToMidi(step, alter, octave) {
    return 12 * (Number(octave) + 1) + STEP[step] + (alter ? Number(alter) : 0);
  }
  function midiToName(m) {
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    return names[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  }
  function emptyBeats() {
    return [0, 1, 2, 3].map(() => ({ notes: [] }));
  }
  /** 把 [{beat, notes}] 按 4 拍一小节装成 bars */
  function barsFromBeats(beatMap, totalBeats) {
    const n = Math.max(1, Math.ceil(totalBeats / 4));
    const bars = [];
    for (let b = 0; b < n; b++) {
      const beats = emptyBeats();
      for (let k = 0; k < 4; k++) {
        const key = b * 4 + k;
        if (beatMap[key]) beats[k].notes = beatMap[key];
      }
      bars.push({ no: b + 1, beats });
    }
    return bars;
  }

  global.Model = {
    OPEN_MIDI, SHAPES, FINGERS, LEVELS,
    demoScore, assignFrets, arrange, arrangeNotes,
    pitchToMidi, midiToName, emptyBeats, barsFromBeats,
  };
})(window);
