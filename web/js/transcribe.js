/* =========================================================================
   transcribe.js — 端上音频扒谱（单音旋律），纯 JS 零依赖，离线可用。
   流程：PCM(单声道 8k) → YIN 基频 & 置信度 & RMS → 中值平滑 → 分段成音符
        → 拍点估计 → 量化到 4/4 拍点 → score.json（含 assignFrets 定弦品）
   浏览器用 Transcribe.fromFile(file)，Node/测试用 Transcribe.fromPCM(pcm, sr)。
   ========================================================================= */
(function (global) {
  'use strict';

  const DEFAULTS = {
    workRate: 8000,      // 跟踪用采样率（吉他基频 82–1000Hz，8k 足够，省一半算力）
    frameLen: 512,       // 分析窗（64ms @8k，能装下 70Hz 的 1.4 个周期）
    hop: 256,            // 步长（32ms）
    fmin: 70, fmax: 1100,
    yinThresh: 0.2,
    rmsGate: 0.006,
    minNoteSec: 0.085,
    beatRange: [0.22, 1.4],
    defaultBeat: 0.5     // 即 120 BPM
  };

  /* ---------------- 基础工具 ---------------- */
  function toMono(buf) {
    const n = buf.length, out = new Float32Array(n);
    const ch = buf.numberOfChannels;
    for (let c = 0; c < ch; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) out[i] += d[i] / ch;
    }
    return out;
  }

  function decimate(x, sr, target) {
    const k = Math.max(1, Math.round(sr / target));
    if (k === 1) return { x, sr };
    const n = Math.floor(x.length / k), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < k; j++) s += x[i * k + j];
      out[i] = s / k;
    }
    return { x: out, sr: sr / k };
  }

  function midiOf(f0) { return Math.round(69 + 12 * Math.log2(f0 / 440)); }
  function hzOf(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------------- YIN 单帧 ---------------- */
  function yinFrame(buf, off, len, sr, fmin, fmax) {
    const tauMin = Math.max(2, Math.floor(sr / fmax));
    const tauMax = Math.min(len - 2, Math.ceil(sr / fmin));
    const W = len - tauMax;
    if (W < 64) return { f0: 0, conf: 0, rms: 0 };

    // 能量
    let rms = 0;
    for (let i = 0; i < len; i++) { const v = buf[off + i]; rms += v * v; }
    rms = Math.sqrt(rms / len);

    // 差分函数 d(tau)
    const d = new Float32Array(tauMax + 1);
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const diff = buf[off + i] - buf[off + i + tau]; s += diff * diff; }
      d[tau] = s;
    }
    // 累积均值归一化 CMND
    const cm = new Float32Array(tauMax + 1);
    let run = 0;
    for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run ? (d[tau] * tau) / run : 1; }

    // 第一个低于阈值的极小值
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (cm[t] < 0.2) {
        while (t + 1 <= tauMax && cm[t + 1] < cm[t]) t++;
        tau = t; break;
      }
    }
    if (tau < 0) { // 没跌到阈值以下 → 用全局最小，且必须足够“像周期”
      let best = tauMin;
      for (let t = tauMin; t <= tauMax; t++) if (cm[t] < cm[best]) best = t;
      if (cm[best] > 0.42) return { f0: 0, conf: 0, rms };
      tau = best;
    }
    // 抛物线插值
    const y0 = cm[Math.max(1, tau - 1)], y1 = cm[tau], y2 = cm[Math.min(tauMax, tau + 1)];
    const den = y0 - 2 * y1 + y2;
    const shift = den ? 0.5 * (y0 - y2) / den : 0;
    const f0 = sr / (tau + shift);
    if (!isFinite(f0) || f0 < fmin || f0 > fmax) return { f0: 0, conf: 0, rms };
    return { f0, conf: Math.max(0, 1 - cm[tau]), rms };
  }

  /* ---------------- 逐帧跟踪 ---------------- */
  function track(pcm, sr, opt) {
    const o = Object.assign({}, DEFAULTS, opt || {});
    const dec = decimate(pcm, sr, o.workRate);
    const x = dec.x, srw = dec.sr, len = o.frameLen, hop = o.hop;
    const frames = [];
    for (let off = 0; off + len <= x.length; off += hop) {
      const r = yinFrame(x, off, len, srw, o.fmin, o.fmax);
      frames.push({ t: off / srw, ...r });
    }
    return { frames, srw, o };
  }

  /* ---------------- 帧 → 音符 ---------------- */
  function detectNotes(pcm, sr, opt) {
    const { frames, o } = track(pcm, sr, opt);
    // 中值平滑 3 帧（去单帧跳音）
    const midis = frames.map(f =>
      (f.f0 > 0 && f.conf > 0.35 && f.rms > o.rmsGate) ? midiOf(f.f0) : 0);
    const sm = midis.slice();
    for (let i = 1; i < midis.length - 1; i++) {
      const a = midis[i - 1], b = midis[i], c = midis[i + 1];
      if (a && a === c && b !== a) sm[i] = a;
    }
    // 分段：同一 midi 连续（允许 1 帧空档）
    const notes = [];
    let cur = null;
    for (let i = 0; i < sm.length; i++) {
      const m = sm[i], t = frames[i].t;
      if (!m) { if (cur) cur.gap++; continue; }
      if (cur && cur.midi === m && cur.gap <= 1) { cur.end = t; cur.gap = 0; }
      else {
        if (cur) notes.push(cur);
        cur = { midi: m, start: t, end: t + o.hop / 8000, gap: 0, vel: frames[i].rms };
      }
    }
    if (cur) notes.push(cur);
    // 过滤：太短、音域外（吉他 E2–E6）
    const out = notes
      .filter(n => (n.end - n.start) >= o.minNoteSec && n.midi >= 40 && n.midi <= 88)
      .map(n => ({ midi: n.midi, t: n.start, dur: n.end - n.start, vel: n.vel }));
    out.sort((a, b) => a.t - b.t);
    return out;
  }

  /* ---------------- 拍点估计（音符起音的 IOI 中位数） ---------------- */
  function estimateBeat(notes, opt) {
    const o = Object.assign({}, DEFAULTS, opt || {});
    if (!notes.length) return o.defaultBeat;
    const iois = [];
    for (let i = 1; i < notes.length; i++) {
      const d = notes[i].t - notes[i - 1].t;
      if (d >= o.beatRange[0] && d <= o.beatRange[1]) iois.push(d);
    }
    if (iois.length < 3) return o.defaultBeat;
    iois.sort((a, b) => a - b);
    let beat = iois[Math.floor(iois.length / 2)];
    // 贴到 0.05s 网格，再限制在合理区间
    beat = Math.max(o.beatRange[0], Math.min(o.beatRange[1], Math.round(beat / 0.05) * 0.05));
    return beat;
  }

  /* ---------------- 量化 + 定弦品 → score ---------------- */
  function toScore(notes, beatSec, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const title = o.title || '音频扒谱';
    const tuning = (global.Model && global.Model.OPEN_MIDI) || [64, 59, 55, 50, 45, 40];
    const totalBeats = notes.length ? Math.max(1, Math.ceil(notes[notes.length - 1].t / beatSec) + 1) : 4;

    // 量化到整数拍；同一拍只留一个（时长最长者当“旋律音”）
    const slots = new Map();
    notes.forEach(n => {
      const k = Math.round(n.t / beatSec);
      const prev = slots.get(k);
      if (!prev || n.dur > prev.dur) slots.set(k, n);
    });

    // 定弦品
    const keys = [...slots.keys()].sort((a, b) => a - b);
    const frets = (global.Model && global.Model.assignFrets)
      ? global.Model.assignFrets(keys.map(k => slots.get(k).midi), tuning)
      : keys.map(k => ({ string: 1, fret: Math.max(0, slots.get(k).midi - 64), midi: slots.get(k).midi }));

    // 指法：按品号从小到大排 1..4
    const uniq = [...new Set(frets.map(f => f.fret).filter(f => f > 0))].sort((a, b) => a - b);
    const fingerOf = f => (f.fret > 0 ? Math.min(4, uniq.indexOf(f.fret) + 1) : 0);
    const rhOf = s => (s >= 5 ? 'p' : s === 1 ? 'a' : s === 2 ? 'i' : 'm');

    const bars = [];
    for (let b = 0; b * 4 < totalBeats; b++) {
      const beats = [0, 1, 2, 3].map(() => ({ notes: [] }));
      keys.forEach((k, i) => {
        if (Math.floor(k / 4) !== b) return;
        const f = frets[i];
        beats[k % 4].notes.push({
          string: f.string, fret: f.fret, finger: fingerOf(f),
          midi: f.midi, rh: rhOf(f.string)
        });
      });
      bars.push({ no: b + 1, beats });
    }
    return {
      title, sub: '难度：中级', style: '音频扒谱 · 内置', bpm: Math.round(60 / beatSec),
      timeSig: '4/4', tuning: tuning.slice(), bars
    };
  }

  /* ---------------- 对外：PCM 直喂（测试 / 录音）/ 文件 ---------------- */
  function fromPCM(pcm, sr, opt) {
    const o = Object.assign({}, DEFAULTS, opt || {});
    const notes = detectNotes(pcm, sr, o);
    const beat = (opt && opt.beatSec) || estimateBeat(notes, o);
    const score = toScore(notes, beat, o);
    score._audio = { notes: notes.length, beatSec: beat, dur: pcm.length / sr };
    return score;
  }

  async function fromFile(file, opt) {
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) throw new Error('当前环境没有 AudioContext，不能解码音频');
    const ab = await file.arrayBuffer();
    const ac = new AC();
    let buf;
    try { buf = await ac.decodeAudioData(ab); }
    finally { try { ac.close(); } catch (e) {} }
    const pcm = toMono(buf);
    return fromPCM(pcm, buf.sampleRate, Object.assign({ title: (file.name || '音频').replace(/\.[^.]+$/, '') }, opt || {}));
  }

  global.Transcribe = { fromPCM, fromFile, detectNotes, estimateBeat, toScore, _midiOf: midiOf, _hzOf: hzOf };
})(typeof window !== 'undefined' ? window : globalThis);
