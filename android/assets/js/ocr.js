/* =========================================================================
   ocr.js — 六线谱图片识别（纯前端，无模型）
   思路：灰度 → Otsu 二值化 → 行投影找 6 条弦线 → 列投影找小节线 →
         每条弦带内连通域 → 数字模板匹配 → 量化到拍
   适用：屏幕截图 / 扫描件（干净、正面、对比度高）。手写与歪斜照片会掉字。
   ========================================================================= */
(function (global) {
  'use strict';
  const M = global.Model;

  function toGray(img) {
    const maxW = 1800;
    const scale = Math.min(1, maxW / img.width);
    const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h).data;
    const gray = new Uint8ClampedArray(w * h);
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
      gray[i] = (data[p] * 0.3 + data[p + 1] * 0.59 + data[p + 2] * 0.11) | 0;
    }
    return { w, h, gray, scale };
  }

  function otsu(gray) {
    const hist = new Array(256).fill(0);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, thr = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (!wB) continue;
      const wF = total - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; thr = t; }
    }
    return thr;
  }

  function cluster(idx, gap) {
    const out = [];
    let cur = [idx[0]];
    for (let i = 1; i < idx.length; i++) {
      if (idx[i] - idx[i - 1] <= gap) cur.push(idx[i]);
      else { out.push(cur); cur = [idx[i]]; }
    }
    out.push(cur);
    return out;
  }

  /* 数字模板：用 canvas 画 0-9，缩到 14x18 的 0/1 向量 */
  const TW = 16, TH = 20;
  function buildTemplates() {
    const tpl = [];
    for (let d = 0; d <= 9; d++) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 84;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 84);
      g.fillStyle = '#000';
      g.font = 'bold 60px system-ui, "DejaVu Sans", Arial, sans-serif';
      g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillText(String(d), 32, 44);
      const img = g.getImageData(0, 0, 64, 84).data;
      const bin = new Float32Array(64 * 84);
      let minX = 64, maxX = -1, minY = 84, maxY = -1;
      for (let y = 0; y < 84; y++) for (let x = 0; x < 64; x++) {
        const v = 1 - img[(y * 64 + x) * 4] / 255;
        bin[y * 64 + x] = v;
        if (v > 0.5) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
      tpl.push(normalize(bin, 64, 64, minX, minY, maxX, maxY));
    }
    return tpl;
  }

  function normalize(bin, w, h, x0, y0, x1, y1) {
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const v = new Float32Array(TW * TH);
    for (let ty = 0; ty < TH; ty++) {
      for (let tx = 0; tx < TW; tx++) {
        const sx = x0 + Math.floor((tx / TW) * bw);
        const sy = y0 + Math.floor((ty / TH) * bh);
        let s = 0, c = 0;
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          const px = Math.min(w - 1, sx + dx), py = Math.min(h - 1, sy + dy);
          s += bin[py * w + px]; c++;
        }
        v[ty * TW + tx] = s / c;
      }
    }
    return v;
  }

  function classify(vec, tpl) {
    let best = -1, bestD = 0;
    for (let d = 0; d < tpl.length; d++) {
      let dot = 0, na = 0, nb = 0;
      for (let i = 0; i < vec.length; i++) { dot += vec[i] * tpl[d][i]; na += vec[i] * vec[i]; nb += tpl[d][i] * tpl[d][i]; }
      const score = dot / (Math.sqrt(na * nb) + 1e-6);
      if (score > bestD) { bestD = score; best = d; }
    }
    return { digit: best, score: bestD };
  }

  /* 入口 */
  const DBG = [];
  function ocrTabImage(img) {
    DBG.length = 0;
    const { w, h, gray } = toGray(img);
    // 背景值 = 直方图众数；比背景暗很多的才算“墨”
    const hist = new Uint32Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    let bg = 255, best = 0;
    for (let v = 0; v < 256; v++) if (hist[v] > best) { best = hist[v]; bg = v; }
    const bin = new Uint8Array(w * h);
    for (let i = 0; i < bin.length; i++) bin[i] = gray[i] < bg - 45 ? 1 : 0;

    // 1) 行投影 → 弦线（用“比本行背景暗 15”这档，容忍浅色细线）
    const rowSum = new Int32Array(h);
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = 0; x < w; x++) {
        const g = gray[y * w + x];
        if (g < bg - 15 && g > bg - 90) s++;   // 只数线（不数更黑的数字）
      }
      rowSum[y] = s;
    }
    const maxRow = Math.max(...rowSum);
    const lineRows = [];
    for (let y = 0; y < h; y++) if (rowSum[y] > maxRow * 0.45) lineRows.push(y);
    if (lineRows.length < 6) throw new Error('没找到 6 条弦线（图片太糊或不是六线谱）');
    const rowClusters = cluster(lineRows, 3).map(c => c[Math.floor(c.length / 2)]);
    // 取 6 条：若多于 6，取行和最大的 6 组
    const withScore = rowClusters.map(y => ({ y, s: rowSum[y] })).sort((a, b) => b.s - a.s).slice(0, 6).sort((a, b) => a.y - b.y);
    const lines = withScore.map(o => o.y);
    const spacings = [];
    for (let i = 1; i < lines.length; i++) spacings.push(lines[i] - lines[i - 1]);
    spacings.sort((a, b) => a - b);
    const bandGap = spacings[Math.floor(spacings.length / 2)] || 30;

    // 2) 列投影 → 小节线（贯穿 6 条弦的竖线）
    const colSum = new Int32Array(w);
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = lines[0]; y <= lines[5]; y++) s += bin[y * w + x];
      colSum[x] = s;
    }
    const span = lines[5] - lines[0] + 1;
    const sepCols = [];
    for (let x = 0; x < w; x++) if (colSum[x] > span * 0.85) sepCols.push(x);
    const seps = cluster(sepCols, 5).map(c => c[Math.floor(c.length / 2)]);

    // 3) 每条弦带里的连通域
    const tpl = buildTemplates();
    const top = lines[0] - Math.floor(bandGap * 0.35);
    const bot = lines[5] + Math.floor(bandGap * 0.35);
    const visited = new Uint8Array(w * h);
    const blobs = [];

    for (let y0 = top; y0 <= bot; y0++) {
      for (let x0 = 0; x0 < w; x0++) {
        const idx0 = y0 * w + x0;
        if (!bin[idx0] || visited[idx0]) continue;
        // BFS
        let stack = [idx0], minX = x0, maxX = x0, minY = y0, maxY = y0, count = 0;
        visited[idx0] = 1;
        while (stack.length) {
          const p = stack.pop();
          const px = p % w, py = (p / w) | 0;
          count++;
          if (px < minX) minX = px; if (px > maxX) maxX = px;
          if (py < minY) minY = py; if (py > maxY) maxY = py;
          const nb = [p - 1, p + 1, p - w, p + w];
          for (const q of nb) {
            if (q < 0 || q >= w * h) continue;
            if (visited[q] || !bin[q]) continue;
            const qx = q % w, qy = (q / w) | 0;
            if (Math.abs(qx - px) + Math.abs(qy - py) !== 1) continue;
            visited[q] = 1; stack.push(q);
          }
        }
        const bw = maxX - minX + 1, bh = maxY - minY + 1;
        // 数字：大约一个弦间距高，宽度不太宽
        if (bh > bandGap * 0.35 && bh < bandGap * 1.6 && bw > bandGap * 0.08 && bw < bandGap * 0.9 && count > 12) {
          const vec = normalize(bin, w, h, minX, minY, maxX, maxY);
          const { digit, score } = classify(vec, tpl);
          DBG.push({ x: (minX + maxX) / 2, y: (minY + maxY) / 2, w: bw, h: bh, digit, score: +score.toFixed(2) });
          if (score > 0.45) {
            const cy = (minY + maxY) / 2;
            const stringIdx = Math.min(5, Math.max(0, Math.round(lines.reduce((best, ly, i) => {
              const d = Math.abs(cy - ly);
              return d < best.d ? { d, i } : best;
            }, { d: 1e9, i: 0 }).i)));
            blobs.push({ x: (minX + maxX) / 2, string: stringIdx + 1, fret: digit, score });
          }
        }
      }
    }

    if (!blobs.length) throw new Error('没识别出数字（图太糊/数字太小）');

    // 4) 按小节线切小节
    const boundaries = [0, ...seps.filter(x => x > 5 && x < w - 5), w];
    const bars = [];
    for (let i = 0; i < boundaries.length - 1; i++) {
      const x0 = boundaries[i], x1 = boundaries[i + 1];
      if (x1 - x0 < w * 0.06) continue;
      const beats = M.emptyBeats();
      blobs.filter(b => b.x >= x0 && b.x < x1).forEach(b => {
        const frac = (b.x - x0) / (x1 - x0);
        const beat = Math.max(0, Math.min(3, Math.floor(frac * 4)));
        beats[beat].notes.push({ string: b.string, fret: b.fret, midi: M.OPEN_MIDI[b.string - 1] + b.fret });
      });
      bars.push({ no: bars.length + 1, beats });
    }
    if (!bars.length) bars.push({ no: 1, beats: M.emptyBeats() });

    return {
      title: '未命名', sub: '图片识别', style: 'TAB', bpm: 100, timeSig: '4/4',
      tuning: M.OPEN_MIDI.slice(), bars,
      _ocr: { blobs: blobs.length, low: blobs.filter(b => b.score < 0.6).length, debug: DBG.slice(0, 20), lines: lines.slice(), spacing: bandGap },
    };
  }

  global.OCR = { ocrTabImage };
})(window);
