'use strict';
// ============================================================================
//  claude.js —— 公用绘图工具（字体、圆角、换行、乱码、星芒）
//  《搜索建议》没有 AI 助手面板；本文件只提供 screen.js 需要的绘制工具。
// ============================================================================
(() => {
  const UI = '"Segoe UI Variable Text", "Segoe UI", "Microsoft YaHei UI", sans-serif';
  const UID = '"Segoe UI Variable Display", "Segoe UI", "Microsoft YaHei UI", sans-serif';
  const SERIF = 'Cambria, "Opus Serif", serif';
  const MONO = '"Cascadia Mono", Consolas, "Microsoft YaHei UI", monospace';
  O.FONT = { UI, UID, SERIF, MONO };

  const rr = O.rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

  const GBK = (() => { try { return new TextDecoder('gbk'); } catch (e) { return null; } })();
  const mojiCache = new Map();
  O.moji = s => {
    let r = mojiCache.get(s); if (r) return r;
    if (!GBK) r = s.replace(/[^\x00-\x7f]/g, '锟');
    else { let k = 0; r = GBK.decode(new TextEncoder().encode(s)).replace(/\uFFFD/g, () => '锟斤拷'[k++ % 3]); }
    mojiCache.set(s, r); return r;
  };

  O.spark = (c, x, y, r, rot = 0, col = '#e08a5a') => {
    c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col;
    const L = [1, .78, .95, .7, 1, .82, .9, .74, 1, .8, .92, .76];
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, l = r * L[i]; c.beginPath(); c.moveTo(Math.cos(a - .16) * r * .14, Math.sin(a - .16) * r * .14); c.lineTo(Math.cos(a - .045) * l, Math.sin(a - .045) * l); c.lineTo(Math.cos(a + .045) * l, Math.sin(a + .045) * l); c.lineTo(Math.cos(a + .16) * r * .14, Math.sin(a + .16) * r * .14); c.fill(); }
    c.beginPath(); c.arc(0, 0, r * .2, 0, 7); c.fill(); c.restore();
  };

  const NOSTART = '，。、：；！？）」』》〉,.;:!?)]%…';
  const wrapCache = new Map();
  O.wrap = (c, text, font, maxW) => {
    const key = font + '|' + maxW + '|' + text; let r = wrapCache.get(key); if (r) return r;
    c.font = font; const units = []; const chars = Array.from(text); let i = 0;
    while (i < chars.length) {
      const ch = chars[i];
      if (/[A-Za-z0-9_.,'"\-+=/()\[\]#@$×→←·|:\s]/.test(ch)) { let w = ''; while (i < chars.length && /[A-Za-z0-9_.,'"\-+=/()\[\]#@$×→←·|:\s]/.test(chars[i])) w += chars[i++]; units.push(w); }
      else { let w = ch; i++; while (i < chars.length && NOSTART.includes(chars[i])) w += chars[i++]; units.push(w); }
    }
    const lines = []; let cur = '', cw = 0;
    for (const u of units) { const w = c.measureText(u).width; if (cw + w > maxW && cur) { lines.push(cur); cur = u.replace(/^ +/, ''); cw = c.measureText(cur).width; } else { cur += u; cw += w; } }
    if (cur) lines.push(cur); r = lines; wrapCache.set(key, r); return r;
  };
})();
