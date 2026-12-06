'use strict';
// ============================================================================
//  audio.js —— 《候选词》全片声音（纯代码合成，逐采样对齐 75 秒时间轴）
//    主动机：上行三音（正常）→ 异常点变调下行；风扇底噪；幽灵键盘；
//    一段真空（全静音 + 耳鸣）；结尾电流被一刀切断。
//    全片没有呼吸、没有人声、没有心跳。
// ============================================================================
(() => {
  const SR = 48000, TAU = Math.PI * 2;
  const T = O.T;
  let seed = 0x9e3779b9;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const nz = () => rnd() * 2 - 1;
  const S = t => Math.max(0, Math.round(t * SR));
  const db = d => Math.pow(10, d / 20);
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  class Env {
    constructor(k) { this.k = k; this.i = 0; }
    at(t) {
      const k = this.k; if (t <= k[0][0]) return k[0][1];
      while (this.i < k.length - 2 && t > k[this.i + 1][0]) this.i++;
      if (this.i > 0 && t < k[this.i][0]) this.i = 0;
      const a = k[this.i], b = k[this.i + 1]; if (!b) return a[1];
      if (t >= b[0]) return b[1];
      return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
    }
  }
  const bq = (type, f, Q, g = 0) => {
    const w = TAU * Math.min(f, SR * .45) / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * Q), A = Math.pow(10, g / 40); let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = 2 * cs; a2 = 1 - al / A; }
    return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  };
  const run = (f, x) => { const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; return y; };
  const retune = (f, type, fr, Q, g) => { const n = bq(type, fr, Q, g); f.b0 = n.b0; f.b1 = n.b1; f.b2 = n.b2; f.a1 = n.a1; f.a2 = n.a2; };
  const SAW = (() => { const n = 4096, t = new Float32Array(n + 1); for (let h = 1; h <= 40; h++) for (let i = 0; i <= n; i++) t[i] += Math.sin(TAU * h * i / n) / h * (h > 30 ? (40 - h) / 10 : 1); for (let i = 0; i <= n; i++) t[i] *= .55; return t; })();
  const sawAt = ph => { const x = ph * 4096, i = x | 0, f = x - i; return SAW[i] + (SAW[i + 1] - SAW[i]) * f; };
  const pan2 = p => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);

  // 一段真空（与画面共用 O.silenceAt）
  const SIL = [[T.silence1, T.silence1End]];

  O.Audio = {
    SR,
    async render() {
      const N = Math.ceil(O.DUR * SR);
      const mk = () => [new Float32Array(N), new Float32Array(N)];
      const mDry = mk(), mWet = mk(), sDry = mk(), sWet = mk();
      const put = (bus, i, l, r) => { if (i >= 0 && i < N) { bus[0][i] += l; bus[1][i] += r; } };

      // ---------------- 钢琴/八音盒（主动机） ----------------
      function piano(out, t0, f, vel, o = {}) {
        const dur = o.dur || Math.min(9, 2.6 + 700 / f), i0 = S(t0), n = S(dur), tmp = new Float32Array(n), B = .00032;
        for (let p = 1; p <= 14; p++) {
          const fp = f * p * Math.sqrt(1 + B * p * p); if (fp > 11000) break;
          const amp = vel * Math.pow(p, -1.2) * (p === 2 ? 1.2 : 1) * (p > 6 ? .65 : 1);
          const d1 = (2.0 + .9 * p) * Math.pow(f / 260, .35), d2 = (.26 + .09 * p) * Math.pow(f / 260, .45);
          for (const det of [-.4, .45]) {
            const ff = fp * Math.pow(2, det * (1 + p * .07) / 1200), w = TAU * ff / SR, k = 2 * Math.cos(w), ph = rnd() * TAU;
            let y0 = Math.sin(ph), y1 = Math.sin(ph - w), e1 = .62, e2 = .38; const m1 = Math.exp(-d1 / SR), m2 = Math.exp(-d2 / SR);
            for (let j = 0; j < n; j++) { tmp[j] += amp * .5 * y0 * (e1 + e2); const y = k * y0 - y1; y1 = y0; y0 = y; e1 *= m1; e2 *= m2; }
          }
        }
        const at = S(.003); for (let j = 0; j < at; j++) tmp[j] *= j / at;
        const rel = S(.22); for (let j = n - rel; j < n; j++) tmp[j] *= (n - j) / rel;
        const [gl, gr] = pan2(clamp01(Math.log2(f / 262) * .22 + (o.pan || 0)) * 1.4 - .7), wet = o.wet == null ? .5 : o.wet;
        for (let j = 0; j < n; j++) { const v = tmp[j]; put(out, i0 + j, v * gl, v * gr); put(mWet, i0 + j, v * gl * wet, v * gr * wet); }
      }

      // ---------------- 次声 drone ----------------
      {
        const amp = new Env([
          [0, 0], [T.wake, .025], [T.desk, .045], [T.coldEnd, .06], [T.type1, .07],
          [T.odd1, .085], [T.proof, .095], [T.sync, .11],
          [T.syncEnd, .10], [T.auto, .12], [T.silence1, .13], [T.silence1, 0],
          [T.silence1End, 0], [T.silence1End + .8, .06], [T.last, .11],
          [T.sleep - 1, .08], [T.sleep, .0002], [T.cut, 0], [O.DUR, 0],
        ]);
        const bright = new Env([[0, 120], [T.odd1, 200], [T.sync, 420], [T.last, 700], [O.DUR, 120]]);
        const lpL = bq('lp', 150, .8), lpR = bq('lp', 150, .8); const ph = [0, 0, 0, 0, 0, 0];
        const fr = [36.71, 36.93, 55.0, 73.42, 73.86, 110.0];
        for (let i = 0; i < N; i++) {
          const t = i / SR, a = amp.at(t); if (a <= 0 && i % 4800 !== 0) { lpL.y1 *= .99; lpR.y1 *= .99; continue; }
          if (i % 64 === 0) { const cc = bright.at(t); retune(lpL, 'lp', cc, .9); retune(lpR, 'lp', cc * 1.04, .9); }
          for (let k = 0; k < 6; k++) { ph[k] += fr[k] / SR; if (ph[k] > 1) ph[k] -= 1; }
          const sub = Math.sin(TAU * ph[0]) * .36 + Math.sin(TAU * ph[1]) * .26 + Math.sin(TAU * ph[2]) * .26 + Math.sin(TAU * ph[5]) * .08 * (1 + Math.sin(t * .37));
          const sl = run(lpL, sawAt(ph[3])), sr = run(lpR, sawAt(ph[4]));
          put(mDry, i, (sub + sl * .9) * a, (sub + sr * .9) * a); put(mWet, i, sl * a * .4, sr * a * .4);
        }
      }

      // ---------------- 主动机：正常上行三音 / 异常点变调下行 ----------------
      const PLAY = (t, notes, vel) => notes.forEach((m, i) => { piano(mDry, t + i * .38, midi(m), vel, { wet: .7 }); piano(mDry, t + i * .38 + .004, midi(m - 12), vel * .55, { wet: .75 }); });
      PLAY(T.cold + .6, [79, 76, 72], .22);       // 冷开场第一屏就不对劲
      PLAY(T.type1 + .6, [72, 76, 79], .18);      // 正常打字对照
      PLAY(T.odd1 + .4, [79, 75, 71], .30);       // 候选词开始写你
      PLAY(T.proof + .4, [80, 76, 71], .34);      // 时间戳
      PLAY(T.sync + .5, [79, 74, 70], .38);       // 同步面板
      PLAY(T.auto + .5, [80, 76, 72], .32);       // 它自己打字
      PLAY(57.8, [79, 76, 72], .34);              // 它自己退格删掉
      PLAY(T.last + .3, [79, 76, 72], .42);       // 最后揭示

      // ---------------- 泛音垫（异常 hovering） ----------------
      const pad = (t0, t1, fs, a, attack, rel, vib = 5) => {
        const i0 = S(t0), i1 = Math.min(N, S(t1 + rel));
        for (let i = i0; i < i1; i++) {
          const t = i / SR, e = a * Math.min(1, (t - t0) / attack) * (t > t1 ? Math.max(0, 1 - (t - t1) / rel) : 1);
          let l = 0, r = 0;
          fs.forEach((f, k) => { const v = Math.sin(TAU * f * t + .004 * f * Math.sin(TAU * vib * t + k)) * e / fs.length; l += v * (k % 2 ? .6 : 1); r += v * (k % 2 ? 1 : .6); });
          put(mDry, i, l, r); put(mWet, i, l * .8, r * .8);
        }
      };
      pad(T.odd1, T.odd1End, [midi(80), midi(81) + 1.5, midi(87)], .035, 1.2, 1.4);
      pad(T.proof, T.proofEnd, [midi(75), midi(76) + .8], .028, 1.6, .4, 4.2);
      pad(T.sync, T.syncEnd, [midi(74), midi(79), midi(86) + .5], .032, 1.8, .4, 3.6);
      pad(T.auto, T.autoEnd, [midi(79), midi(84), midi(86) + .5], .03, 2.0, .3, 3.4);
      pad(T.last, T.sleep - 1, [midi(92), midi(92) * 1.5 + .6], .03, 1.2, .2, 3.1);

      // ---------------- 机箱风扇（两台，随紧张度升速） ----------------
      {
        const mkFan = (from, baseRpm, gainDb, pan) => {
          const rpm = new Env([
            [0, 0], [from - .5, 0], [from, baseRpm], [T.odd1, baseRpm * 1.2],
            [T.sync, baseRpm * 1.4], [T.auto, baseRpm * 1.55],
            [T.silence1, baseRpm * 1.7], [T.silence1, 0],
            [T.silence1End + .1, baseRpm], [T.last, baseRpm * 1.5],
            [T.sleep, baseRpm], [T.sleep + .6, 0], [O.DUR, 0],
          ]);
          const lp = [bq('lp', 400, .7), bq('lp', 400, .7)], hp = [bq('hp', 60, .7), bq('hp', 60, .7)]; let ph = 0, ph2 = 0;
          const [gl, gr] = pan2(pan), a0 = db(gainDb);
          for (let i = 0; i < N; i++) {
            const t = i / SR; let r = rpm.at(t);
            for (const [sa, sb] of SIL) if (sa <= t && t < sb) r = 0;
            if (r < 5) continue;
            if (i % 128 === 0) { retune(lp[0], 'lp', 180 + r * .35, .7); retune(lp[1], 'lp', 175 + r * .34, .7); }
            const bpf = r / 60 * 7; ph += bpf * (1 + .004 * Math.sin(t * 3.1)) / SR; ph2 += bpf * 1.003 / SR;
            const a = a0 * Math.pow(r / 900, 1.6), tone = (Math.sin(TAU * ph) * .5 + Math.sin(TAU * ph * 2) * .25 + Math.sin(TAU * ph2 * 3) * .1) * .35;
            const l = (run(hp[0], run(lp[0], nz())) + tone) * a, rr = (run(hp[1], run(lp[1], nz())) + tone * .9) * a;
            put(sDry, i, l * gl, rr * gr); put(sWet, i, l * gl * .3, rr * gr * .3);
          }
        };
        mkFan(T.wake, 900, -46, 0);
        mkFan(T.sync, 1200, -51, .5);
      }
      // 房间底噪
      { let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < S(T.cut); i++) { const w = nz(); b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; const p = (b0 + b1 + b2 + w * .1848) * db(-62); put(sDry, i, p, p * .95); } }

      // ---------------- 键盘 / 鼠标点击 ----------------
      const click = (t, a, f1, f2, dec, body, bus) => {
        const i0 = S(t), n = S(.06), b1 = bq('bp', f1, 2.5), b2 = bq('bp', f2, 1.6), [gl, gr] = pan2(nz() * .25);
        for (let j = 0; j < n; j++) { const tt = j / SR, x = nz(); const v = (run(b1, x) * Math.exp(-tt * dec) + run(b2, x) * body * Math.exp(-tt * dec * .45)) * a; put(bus || sDry, i0 + j, v * gl, v * gr); if (!bus) put(sWet, i0 + j, v * gl * .4, v * gr * .4); }
      };
      for (const e of O.typing) {
        const ghost = !!e.auto, isBs = e.k === 'bs', isCand = e.k === 'cand', big = e.k === 'enter';
        const a = db(ghost ? -17 : big ? -15 : isBs ? -17 : -21) * (.8 + rnd() * .4);
        if (isCand) click(e.t, db(ghost ? -24 : -26), 3200, 900, 800, .35);
        else {
          click(e.t, a, isBs ? 1500 : big ? 1700 : 2600 + rnd() * 900, isBs ? 180 : big ? 260 : 420 + rnd() * 160, big ? 300 : 420, big ? 1.4 : (isBs ? .6 : .9));
          click(e.t + .07 + rnd() * .03, a * .35, 3000, 500, 600, .5);
        }
      }
      for (const t of O.clicks) { click(t, db(-19), 4800, 1200, 900, .3); click(t + .085, db(-25), 5200, 1300, 1000, .2); }
      click(T.wake, db(-34), 6000, 120, 300, 2.5);
      click(T.sleep, db(-36), 5500, 110, 400, 2.0);

      // ---------------- 结尾电流 swell，被一刀切断 ----------------
      {
        const t0 = T.sleep + .8, lp = bq('lp', 2600, .7), hp = bq('hp', 90, .7);
        for (let i = S(t0); i < S(T.cut); i++) {
          const t = i / SR, k = clamp01((t - t0) / (T.cut - t0)), a = db(-30) * (.15 + k * .85);
          const x = Math.sin(TAU * 50 * t) * .5 + Math.sin(TAU * 100 * t + .4) * .3 + run(lp, nz()) * .5 + run(hp, nz()) * .2;
          const v = Math.tanh(x * 2.5) * a; put(sDry, i, v, v * .93);
        }
      }

      // ---------------- 混响与混音 ----------------
      const renderBus = async (pairs) => {
        const ctx = new OfflineAudioContext(2, N, SR);
        for (const [bus, gain, irArgs] of pairs) {
          const b = ctx.createBuffer(2, N, SR); b.copyToChannel(bus[0], 0); b.copyToChannel(bus[1], 1); const s = ctx.createBufferSource(); s.buffer = b; const g = ctx.createGain(); g.gain.value = gain; s.connect(g);
          if (irArgs) { const cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = this.ir(ctx, ...irArgs); g.connect(cv).connect(ctx.destination); } else g.connect(ctx.destination);
          s.start();
        }
        const r = await ctx.startRendering(); return [r.getChannelData(0), r.getChannelData(1)];
      };
      const M = await renderBus([[mDry, 1], [mWet, .55, [5.5, 5.0, 6000, 900, 3]]]);
      const X = await renderBus([[sDry, 1], [sWet, 1, [.9, .55, 7000, 3000, 5]]]);
      const gate = (t0, t1) => { for (let i = S(t0); i < S(t1) && i < N; i++) { const k = Math.min(1, (i - S(t0)) / 120); M[0][i] *= 1 - k; M[1][i] *= 1 - k; X[0][i] *= 1 - k; X[1][i] *= 1 - k; } };
      for (const [a, b] of SIL) gate(a, b);
      gate(T.cut, O.DUR);
      // 真空中的耳鸣（不经过门）
      for (const [a, b] of SIL) {
        for (let i = S(a + .05); i < S(b - .2); i++) {
          const t = i / SR, env = .008 * clamp01((t - a) / .5) * clamp01((b - t) / .6);
          const v = Math.sin(TAU * 6150 * t) * env; M[0][i] += v; M[1][i] += v * .9;
        }
      }
      const L = new Float32Array(N), R = new Float32Array(N);
      for (let i = 0; i < N; i++) { L[i] = M[0][i] + X[0][i]; R[i] = M[1][i] + X[1][i]; }
      for (let i = S(T.cut); i < N; i++) { L[i] = 0; R[i] = 0; }
      let pk = 0; for (let i = 0; i < N; i++) { pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
      const g = db(-1.2) / pk;
      const sat = x => { const y = x * g; return Math.abs(y) < .85 ? y : Math.sign(y) * (.85 + .15 * Math.tanh((Math.abs(y) - .85) / .15)); };
      for (let i = 0; i < N; i++) { L[i] = sat(L[i]); R[i] = sat(R[i]); }
      const seg = [[0, 3], [3, 12], [12, 22], [22, 32], [32, 46], [46, 60], [60, 62.5], [62.5, 68], [68, 71.5], [71.5, 75]];
      this.report = 'peak_gain=' + g.toFixed(2) + ' ' + seg.map(([a, b]) => { let s = 0, c = 0; for (let i = S(a); i < S(b); i += 7) { s += L[i] * L[i]; c++; } return `${a}-${b}:${(10 * Math.log10(s / c + 1e-12)).toFixed(1)}dB`; }).join(' ');
      return this.wav(L, R);
    },
    ir(ctx, len, t60, lp0, lp1, sd) {
      const n = Math.round(len * SR), b = ctx.createBuffer(2, n, SR); let s = sd * 7919;
      const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296) * 2 - 1; };
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch); let y = 0;
        for (let i = 0; i < n; i++) { const t = i / SR, cc = lp0 * Math.pow(lp1 / lp0, t / len), a = 1 - Math.exp(-TAU * cc / SR); y += (r() - y) * a; d[i] = y * Math.pow(10, -3 * t / t60) * Math.min(1, t / .012) * .12; }
      }
      return b;
    },
    wav(L, R) {
      const n = L.length, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf); let o = 0;
      const w4 = s => { for (const ch of s) v.setUint8(o++, ch.charCodeAt(0)); };
      w4('RIFF'); v.setUint32(o, 36 + n * 4, true); o += 4; w4('WAVE'); w4('fmt '); v.setUint32(o, 16, true); o += 4; v.setUint16(o, 1, true); o += 2; v.setUint16(o, 2, true); o += 2;
      v.setUint32(o, SR, true); o += 4; v.setUint32(o, SR * 4, true); o += 4; v.setUint16(o, 4, true); o += 2; v.setUint16(o, 16, true); o += 2; w4('data'); v.setUint32(o, n * 4, true); o += 4;
      let d = 0, ds = 0x2545F491; const dr = () => { ds ^= ds << 13; ds ^= ds >>> 17; ds ^= ds << 5; return ((ds >>> 0) / 4294967296); };
      for (let i = 0; i < n; i++) { d = (dr() - dr()) * .5; v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767 + d))), true); o += 2; v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767 + d))), true); o += 2; }
      return buf;
    },
  };
})();
