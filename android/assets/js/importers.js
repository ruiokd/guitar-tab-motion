/* =========================================================================
   importers.js — 文件谱导入：MusicXML / MIDI / ASCII 六线谱 / score.json
   出口统一：Model 结构的 score 对象
   ========================================================================= */
(function (global) {
  'use strict';
  const M = global.Model;

  class ImportError extends Error {}

  /* ---------------- score.json ---------------- */
  function parseScoreJSON(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.bars)) throw new ImportError('不是合法 score.json');
    const tuning = Array.isArray(data.tuning) && data.tuning.length === 6
      ? data.tuning.map(x => typeof x === 'number' ? x : (M.OPEN_MIDI[M.OPEN_MIDI.indexOf(x)] || 64))
      : M.OPEN_MIDI.slice();

    const bars = data.bars.map((b, i) => {
      const beats = M.emptyBeats();
      const src = Array.isArray(b.beats) ? b.beats : [];
      src.forEach((bt, k) => {
        if (k > 3) return;
        const notes = (bt && bt.notes ? bt.notes : []).map(n => {
          const string = n.string >= 1 && n.string <= 6 ? n.string : 1;
          const fret = n.fret || 0;
          return {
            string, fret,
            finger: n.finger || 0,
            midi: n.midi || (tuning[string - 1] + fret),
          };
        });
        beats[k] = { chord: (b.chords && b.chords[k]) || (b.chords && b.chords[0]) || bt.chord, notes };
      });
      return { no: b.no || i + 1, beats };
    });
    return {
      title: data.title || '未命名', sub: data.sub || '', style: data.style || '',
      bpm: data.bpm || 100, timeSig: data.timeSig || '4/4', tuning, bars,
    };
  }

  /* ---------------- 通用：拍点聚合 ---------------- */
  function buildFromPitchedNotes(notes, opts) {
    // notes: [{midi, string?, fret?, quarter}]  quarter = 全曲累计拍（四分音符）
    const tuning = (opts && opts.tuning) || M.OPEN_MIDI.slice();
    const bpm = (opts && opts.bpm) || 100;
    const perBar = (opts && opts.perBar) || 4;
    let maxQ = 0;
    notes.forEach(n => { maxQ = Math.max(maxQ, n.quarter); });

    // 先按拍分组，再给没弦品的音分配弦品
    const groups = new Map();
    notes.forEach(n => {
      const bar = Math.floor(n.quarter / perBar);
      const frac = (n.quarter - bar * perBar) / perBar;
      const beatIdx = Math.min(3, Math.max(0, Math.floor(frac * 4)));
      const key = bar * 4 + beatIdx;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n);
    });

    const beatMap = {};
    const keys = [...groups.keys()].sort((a, b) => a - b);
    keys.forEach(k => {
      const list = groups.get(k).sort((a, b) => a.midi - b.midi);
      const needFret = list.filter(n => !(n.string >= 1 && n.fret >= 0));
      let assigned = [];
      if (needFret.length) {
        assigned = M.assignFrets(needFret.map(n => n.midi), tuning);
      }
      let ai = 0;
      beatMap[k] = list.map(n => {
        if (n.string >= 1 && typeof n.fret === 'number' && n.fret >= 0) {
          return { string: n.string, fret: n.fret, midi: n.midi || (tuning[n.string - 1] + n.fret) };
        }
        const a = assigned[ai++] || { string: 1, fret: 0 };
        return { string: a.string, fret: a.fret, midi: n.midi };
      });
    });

    const totalBeats = Math.max(4, (Math.floor(maxQ / perBar) + 1) * 4);
    const bars = M.barsFromBeats(beatMap, totalBeats);
    // 小节号连续
    bars.forEach((b, i) => { b.no = i + 1; });
    return {
      title: (opts && opts.title) || '未命名', sub: (opts && opts.sub) || '',
      style: (opts && opts.style) || '', bpm, timeSig: (opts && opts.timeSig) || '4/4',
      tuning, bars,
    };
  }

  /* ---------------- MusicXML ---------------- */
  function parseMusicXML(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw new ImportError('MusicXML 解析失败');
    const part = doc.querySelector('part');
    if (!part) throw new ImportError('MusicXML 没有 part');

    let divisions = 1, bpm = 100, beatsPerBar = 4, beatType = 4;
    const raw = [];
    const measures = [...part.querySelectorAll('measure')];
    measures.forEach((measure, mi) => {
      const d = measure.querySelector('attributes > divisions');
      if (d) divisions = +d.textContent || 1;
      const t = measure.querySelector('attributes > time');
      if (t) {
        const bEl = t.querySelector('beats'), btEl = t.querySelector('beat-type');
        if (bEl) beatsPerBar = +bEl.textContent || 4;
        if (btEl) beatType = +btEl.textContent || 4;
      }
      const snd = measure.querySelector('sound[tempo]');
      if (snd) bpm = Math.round(+snd.getAttribute('tempo')) || bpm;

      let cursor = 0;
      [...measure.children].forEach(el => {
        if (el.tagName === 'backup') { cursor -= +(el.querySelector('duration') || { textContent: 0 }).textContent; return; }
        if (el.tagName === 'forward') { cursor += +(el.querySelector('duration') || { textContent: 0 }).textContent; return; }
        if (el.tagName !== 'note') return;

        const dur = +(el.querySelector('duration') ? el.querySelector('duration').textContent : divisions);
        const isChord = !!el.querySelector('chord');
        const isRest = !!el.querySelector('rest');
        const startDiv = isChord ? cursor - dur : cursor;

        if (!isRest) {
          const pitch = el.querySelector('pitch');
          const tech = el.querySelector('technical');
          let midi = null, stringNo = null, fret = null;
          if (pitch) {
            midi = M.pitchToMidi(
              pitch.querySelector('step').textContent,
              pitch.querySelector('alter') ? pitch.querySelector('alter').textContent : 0,
              pitch.querySelector('octave').textContent
            );
          }
          if (tech) {
            const sEl = tech.querySelector('string'), fEl = tech.querySelector('fret');
            if (sEl) stringNo = +sEl.textContent;
            if (fEl) fret = +fEl.textContent;
          }
          raw.push({ midi, string: stringNo, fret, quarter: (startDiv / divisions) });
        }
        if (!isChord) cursor += dur;
      });
    });

    if (!raw.length) throw new ImportError('MusicXML 里没有音符');
    const titleEl = doc.querySelector('work > work-title') || doc.querySelector('movement-title');
    return buildFromPitchedNotes(raw, {
      title: titleEl ? titleEl.textContent.trim() : '未命名',
      bpm, timeSig: beatsPerBar + '/' + beatType,
    });
  }

  /* ---------------- MIDI ---------------- */
  function parseMidi(buffer) {
    const dv = new DataView(buffer);
    const u8 = new Uint8Array(buffer);
    const rd = (o, n) => String.fromCharCode.apply(null, u8.subarray(o, o + n));
    if (rd(0, 4) !== 'MThd') throw new ImportError('不是 MIDI 文件');
    const hdrLen = dv.getUint32(4);
    const ntrks = dv.getUint16(10);
    const division = dv.getInt16(12);
    let p = 8 + hdrLen;

    let bpm = 120, beatsPerBar = 4;
    const noteOn = new Map(); // key: track|channel|note
    const notes = [];         // {midi, quarter}

    for (let t = 0; t < ntrks && p + 8 <= buffer.byteLength; t++) {
      if (rd(p, 4) !== 'MTrk') { p += 1; t--; continue; }
      const len = dv.getUint32(p + 4);
      const end = p + 8 + len;
      let q = p + 8;
      let tick = 0, running = 0;

      const vlq = () => {
        let v = 0, b;
        do { b = u8[q++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80);
        return v;
      };

      while (q < end) {
        tick += vlq();
        let status = u8[q];
        if (status & 0x80) { q++; running = status; } else { status = running; }
        const type = status & 0xf0;

        if (status === 0xff) {
          const meta = u8[q++];
          const mlen = vlq();
          if (meta === 0x51 && mlen === 3) {
            const us = (u8[q] << 16) | (u8[q + 1] << 8) | u8[q + 2];
            bpm = Math.round(60000000 / us);
          } else if (meta === 0x58 && mlen >= 2) {
            beatsPerBar = u8[q] || 4;
          }
          q += mlen;
        } else if (status === 0xf0 || status === 0xf7) {
          const l = vlq(); q += l;
        } else {
          const ch = status & 0x0f;
          const d1 = u8[q], d2 = u8[q + 1];
          if (type === 0x90 && d2 > 0) {
            noteOn.set(t + ':' + ch + ':' + d1, tick);
            q += 2;
          } else if (type === 0x80 || (type === 0x90 && d2 === 0)) {
            const key = t + ':' + ch + ':' + d1;
            if (noteOn.has(key)) {
              notes.push({ midi: d1, quarter: noteOn.get(key) / division });
              noteOn.delete(key);
            }
            q += 2;
          } else if (type === 0xa0 || type === 0xb0 || type === 0xe0) {
            q += 2;
          } else {
            q += 1; // 0xc0 / 0xd0
          }
        }
      }
      p = end;
    }

    if (!notes.length) throw new ImportError('MIDI 里没有音符');
    notes.sort((a, b) => a.quarter - b.quarter);
    return buildFromPitchedNotes(notes, { title: '未命名', bpm, timeSig: beatsPerBar + '/4' });
  }

  /* ---------------- ASCII 六线谱 ---------------- */

const TABCH = " \t|-/\\~xX()+*.#:=0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function isTabLine(l) {
    if (!/-{3,}/.test(l)) return false;
    for (const ch of l) if (!TABCH.includes(ch)) return false;
    return true;
  }

  function looksLikeTab(lines) {
    const tabish = lines.filter(l => /[-]{3,}/.test(l) && /[0-9]/.test(l));
    return tabish.length >= 4;
  }

  function parseAsciiTab(text) {
    const lines = text.replace(/\r/g, '').split('\n');
    const blocks = [];
    let cur = [];
    for (const line of lines) {
      if (isTabLine(line)) {
        cur.push(line);
      } else {
        if (cur.length >= 6) blocks.push(cur.slice(0, 6));
        cur = [];
      }
    }
    if (cur.length >= 6) blocks.push(cur.slice(0, 6));
    if (!blocks.length) throw new ImportError('没找到 ASCII 六线谱（需要连续 6 行、含 - 和数字）');

    const bars = [];
    blocks.forEach(block => {
      let segs = block.map(l => l.split(/[|:]/));
      // 行首常带 "e|" 这样的弦名 → 第一段是标签，丢掉
      if (segs.every(sg => sg[0] && !/-/.test(sg[0]))) segs = segs.map(sg => sg.slice(1));
      const nSeg = Math.min(...segs.map(s => s.length));
      for (let b = 0; b < nSeg; b++) {
        const beats = M.emptyBeats();
        const segLen = Math.max(...segs.map(s => (s[b] || '').length), 1);
        for (let s = 0; s < 6; s++) {
          const seg = segs[s][b] || '';
          const re = /\d{1,2}/g;
          let m;
          while ((m = re.exec(seg))) {
            const fret = parseInt(m[0], 10);
            const frac = m.index / segLen;
            const beat = Math.max(0, Math.min(3, Math.floor(frac * 4)));
            const string = s + 1;
            beats[beat].notes.push({ string, fret, midi: M.OPEN_MIDI[s] + fret });
          }
        }
        bars.push({ no: bars.length + 1, beats });
      }
    });

    return {
      title: '未命名', sub: '', style: 'TAB', bpm: 100, timeSig: '4/4',
      tuning: M.OPEN_MIDI.slice(), bars,
    };
  }

  /* ---------------- 入口 ---------------- */
  async function importFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.json')) return parseScoreJSON(await file.text());
    if (name.endsWith('.musicxml') || name.endsWith('.xml') || name.endsWith('.mxl')) {
      // .mxl 是 zip，这里只处理明文 xml；zip 由调用方提示
      const text = await file.text();
      return parseMusicXML(text);
    }
    if (name.endsWith('.mid') || name.endsWith('.midi')) return parseMidi(await file.arrayBuffer());
    if (name.endsWith('.txt') || name.endsWith('.tab') || name.endsWith('.gp-txt')) return parseAsciiTab(await file.text());
    throw new ImportError('该格式暂未接入（.gp3–.gpx 需要在线 alphaTab，见 P2 说明）');
  }

  global.Importers = { importFile, parseScoreJSON, parseMusicXML, parseMidi, parseAsciiTab, ImportError };
})(window);
