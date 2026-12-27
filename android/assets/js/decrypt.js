/* =========================================================================
   decrypt.js — 主流音乐平台加密文件的本地解锁（纯 JS，无依赖，离线）
   支持：
     · 网易云 NCM（.ncm：AES-128-ECB 解 key/meta + 盒式流 XOR）
     · QQ 音乐 QMC v1 静态流（.qmc0 .qmc2 .qmc3 .qmcflac .qmcogg .tkm .tm0 .tm2 .tm6）
   只做“把本地文件还原成标准 mp3/flac/ogg”，不联网、不上传、不绕过账号/授权。
   其它加密格式（mflac/mgg 的 QMCv2、kgm/kgma、kwm、xm、m4p/FairPlay 等）会明确报错。
   ========================================================================= */
(function (global) {
  'use strict';

  /* ================= AES-128-ECB 解密（纯 JS） ================= */
  const alog = new Uint8Array(256), log = new Uint8Array(256), SBOX = new Uint8Array(256), INV = new Uint8Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      alog[i] = x; log[x] = i;
      x ^= (x << 1) ^ ((x & 0x80) ? 0x11b : 0); x &= 0xff;
    }
    for (let i = 0; i < 256; i++) {
      const inv = i ? alog[(255 - log[i]) % 255] : 0;
      const s = inv ^ ((inv << 1) | (inv >> 7)) ^ ((inv << 2) | (inv >> 6)) ^ ((inv << 3) | (inv >> 5)) ^ ((inv << 4) | (inv >> 4)) ^ 0x63;
      SBOX[i] = s & 0xff; INV[SBOX[i]] = i;
    }
  })();
  const xt = a => ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff;
  const mul = (a, b) => (a && b ? alog[(log[a] + log[b]) % 255] : 0);

  function expandKey(key) {           // 16B → 11 组轮密钥
    const rk = new Uint8Array(176);
    rk.set(key);
    let rcon = 1;
    for (let i = 16; i < 176; i += 4) {
      let t = [rk[i - 4], rk[i - 3], rk[i - 2], rk[i - 1]];
      if (i % 16 === 0) {
        t = [SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
        rcon = xt(rcon);
      }
      for (let j = 0; j < 4; j++) rk[i + j] = rk[i - 16 + j] ^ t[j];
    }
    return rk;
  }

  function decBlock(block, rk) {
    const s = block.slice();
    for (let i = 0; i < 16; i++) s[i] ^= rk[160 + i];
    for (let round = 9; round >= 0; round--) {
      // InvShiftRows（列主序：状态[r + 4c]）
      const t = s.slice();
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) s[r + 4 * c] = t[r + 4 * ((c - r + 4) % 4)];
      // InvSubBytes
      for (let i = 0; i < 16; i++) s[i] = INV[s[i]];
      // AddRoundKey
      for (let i = 0; i < 16; i++) s[i] ^= rk[round * 16 + i];
      if (round > 0) {
        // InvMixColumns
        for (let c = 0; c < 4; c++) {
          const a0 = s[4 * c], a1 = s[4 * c + 1], a2 = s[4 * c + 2], a3 = s[4 * c + 3];
          s[4 * c] = mul(a0, 14) ^ mul(a1, 11) ^ mul(a2, 13) ^ mul(a3, 9);
          s[4 * c + 1] = mul(a0, 9) ^ mul(a1, 14) ^ mul(a2, 11) ^ mul(a3, 13);
          s[4 * c + 2] = mul(a0, 13) ^ mul(a1, 9) ^ mul(a2, 14) ^ mul(a3, 11);
          s[4 * c + 3] = mul(a0, 11) ^ mul(a1, 13) ^ mul(a2, 9) ^ mul(a3, 14);
        }
      }
    }
    return s;
  }

  function aesEcbDecrypt(ct, keyBytes) {
    const rk = expandKey(keyBytes), out = new Uint8Array(ct.length);
    for (let off = 0; off + 16 <= ct.length; off += 16) {
      out.set(decBlock(ct.subarray(off, off + 16), rk), off);
    }
    // 去 PKCS7 填充
    if (out.length) {
      const pad = out[out.length - 1];
      if (pad >= 1 && pad <= 16 && pad <= out.length) {
        let ok = true;
        for (let i = out.length - pad; i < out.length; i++) if (out[i] !== pad) { ok = false; break; }
        if (ok) return out.subarray(0, out.length - pad);
      }
    }
    return out;
  }

  /* ================= 通用 ================= */
  const hex = s => Uint8Array.from(s.match(/../g).map(h => parseInt(h, 16)));
  const NCM_CORE = hex('687a4852416d736f356b496e62617857');   // "hzHRAmso5kInbaxW"
  const NCM_META = hex('2331346C6A6B5F215C5D2630553C2728');
  const NCM_MAGIC = [0x43, 0x54, 0x45, 0x4e, 0x46, 0x44, 0x41, 0x4d]; // "CTENFDAM"

  const startsWith = (u8, arr) => arr.every((v, i) => u8[i] === v);

  function isAudio(u8) {
    if (startsWith(u8, [0x66, 0x4c, 0x61, 0x43])) return 'flac';       // fLaC
    if (startsWith(u8, [0x49, 0x44, 0x33])) return 'mp3';             // ID3
    if (startsWith(u8, [0x4f, 0x67, 0x67, 0x53])) return 'ogg';       // OggS
    if (startsWith(u8, [0x52, 0x49, 0x46, 0x46])) return 'wav';       // RIFF
    if ((u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0)) return 'mp3';    // MPEG frame sync
    return '';
  }

  /* ================= NCM（网易云） ================= */
  function ncmUnlock(buf) {
    const u8 = new Uint8Array(buf), view = new DataView(buf);
    if (!startsWith(u8, NCM_MAGIC)) throw new Error('不是 NCM 文件');
    let off = 10;                                   // 8 字节 magic + 2 字节间隔

    const keyLen = view.getUint32(off, true); off += 4;
    const keyCipher = u8.subarray(off, off + keyLen).map(b => b ^ 100); off += keyLen;
    const keyData = aesEcbDecrypt(keyCipher, NCM_CORE).subarray(17); // 去掉 "neteasecloudmusic"

    const box = new Uint8Array(256);
    for (let i = 0; i < 256; i++) box[i] = i;
    for (let i = 0, j = 0; i < 256; i++) {
      j = (box[i] + j + keyData[i % keyData.length]) & 255;
      const t = box[i]; box[i] = box[j]; box[j] = t;
    }
    const keyBox = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const ii = (i + 1) & 255, si = box[ii], sj = box[(ii + si) & 255];
      keyBox[i] = box[(si + sj) & 255];
    }

    // 元数据（标题/歌手），失败不影响解码
    let meta = {};
    try {
      const metaLen = view.getUint32(off, true); off += 4;
      if (metaLen) {
        const mc = u8.subarray(off, off + metaLen).map(b => b ^ 99); off += metaLen;
        const b64 = atob(String.fromCharCode.apply(null, mc.subarray(22)));
        const raw = Uint8Array.from(b64, c => c.charCodeAt(0));
        const txt = new TextDecoder('utf-8').decode(aesEcbDecrypt(raw, NCM_META));
        const body = txt.slice(txt.indexOf(':') + 1);
        const j = JSON.parse(body);
        meta = j.mainMusic || j;
      }
    } catch (e) { /* meta 解析失败就跳过 */ }

    // 音频区：跳过 crc32(4) + gap(1) + 图片长度(4 或按官方布局取 +5 处) + 12
    if (!meta.album || true) {
      // 若上面 meta 解析失败，off 还停在 meta 前；重新对齐：找 image size
    }
    // 官方布局：meta 之后 = crc32(4) + gap(5) + imageSize(4) + image
    // off 已在 meta 之后（meta 解析成功时）
    off += 4;                                        // crc32
    const imgLen = view.getUint32(off + 5, true);    // 官方：off+5 处是图片长度
    off += 5 + 4 + imgLen;

    const audio = u8.slice(off);
    for (let i = 0; i < audio.length; i++) audio[i] ^= keyBox[i & 255];
    return { audio, meta };
  }

  /* ================= QMC v1 静态流（QQ 音乐旧格式） ================= */
  function qmcUnlock(buf) {
    const src = new Uint8Array(buf), out = new Uint8Array(src.length);
    const map = [
      [0x4a, 0xd6, 0xca, 0x90, 0x67, 0xf7, 0x52],
      [0x5e, 0x95, 0x23, 0x9f, 0x13, 0x11, 0x7e],
      [0x47, 0x74, 0x3d, 0x90, 0xaa, 0x3f, 0x51],
      [0xc6, 0x09, 0xd5, 0x9f, 0xfa, 0x66, 0xf9],
      [0xf3, 0xd6, 0xa1, 0x90, 0xa0, 0xf7, 0xf0],
      [0x1d, 0x95, 0xde, 0x9f, 0x84, 0x11, 0xf4],
      [0x0e, 0x74, 0xbb, 0x90, 0xbc, 0x3f, 0x92],
      [0x00, 0x09, 0x5b, 0x9f, 0x62, 0x66, 0xa1]
    ];
    let x = -1, y = 8, dx = 1, index = -1;
    function next() {
      index++;
      let ret;
      if (x < 0) { dx = 1; y = (8 - y) % 8; ret = 0xc3; }
      else if (x > 6) { dx = -1; y = 7 - y; ret = 0xd8; }
      else ret = map[y] && map[y][x];
      x += dx;
      if (index === 0x8000 || (index > 0x8000 && (index + 1) % 0x8000 === 0)) return next();
      return ret;
    }
    for (let i = 0; i < src.length; i++) out[i] = src[i] ^ next();
    return { audio: out, meta: {} };
  }

  /* ================= 对外 ================= */
  const QMC_EXT = ['qmc0', 'qmc2', 'qmc3', 'qmcflac', 'qmcogg', 'tkm', 'tm0', 'tm2', 'tm6'];
  const KNOWN_UNSUPPORTED = {
    mflac: 'QQ 音乐 QMCv2（mflac/mgg）', mgg: 'QQ 音乐 QMCv2（mflac/mgg）',
    kgm: '酷狗 KGM', kgma: '酷狗 KGMA', kwm: '酷我 KWM', xm: '虾米 XM',
    m4p: 'Apple DRM（FairPlay）', ncmcache: '网易云缓存分片'
  };

  function kindOf(name, u8) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (startsWith(u8, NCM_MAGIC) || ext === 'ncm') return 'ncm';
    if (QMC_EXT.indexOf(ext) >= 0) return 'qmc';
    if (KNOWN_UNSUPPORTED[ext]) return 'unsupported:' + ext;
    return isAudio(u8) ? 'plain' : 'unknown';
  }

  function extOfAudio(kind, magic) {
    if (magic === 'flac') return 'flac';
    if (magic === 'ogg') return 'ogg';
    if (magic === 'wav') return 'wav';
    return kind === 'qmc' ? 'mp3' : 'mp3';
  }

  /**
   * 把一个加密文件解成标准音频。
   * @returns {{blob: Blob, name: string, kind: string, note: string}|null}
   *          不是加密文件 → 返回 null（调用方按原文件处理）
   */
  async function unlock(file) {
    const buf = await file.arrayBuffer();
    const u8 = new Uint8Array(buf);
    const kind = kindOf(file.name || '', u8);

    if (kind === 'plain' || kind === 'unknown') return null;
    if (kind.startsWith('unsupported:')) {
      const ext = kind.split(':')[1];
      throw new Error(KNOWN_UNSUPPORTED[ext] + ' 暂不支持（先在网页版工具里转成 mp3/flac，或换未加密音源）');
    }

    let res;
    if (kind === 'ncm') res = ncmUnlock(buf);
    else if (kind === 'qmc') res = qmcUnlock(buf);
    else return null;

    const magic = isAudio(res.audio);
    if (!magic) throw new Error('解锁后不是可识别的音频（文件损坏或版本不支持）');

    const base = (file.name || 'audio').replace(/\.[^.]+$/, '');
    const name = base + '.' + extOfAudio(kind, magic);
    const mime = magic === 'flac' ? 'audio/flac' : magic === 'ogg' ? 'audio/ogg' : magic === 'wav' ? 'audio/wav' : 'audio/mpeg';
    return {
      blob: new Blob([res.audio], { type: mime }),
      name, kind, note: res.meta && res.meta.musicName ? ('《' + res.meta.musicName + '》') : ''
    };
  }

  global.Unlock = { unlock, kindOf, isAudio, _aes: aesEcbDecrypt, _ncm: ncmUnlock, _qmc: qmcUnlock };
})(typeof window !== 'undefined' ? window : globalThis);
