'use strict';
// ============================================================================
//  screen.js —— 《候选词》显示器上的全部像素
//
//  XP 桌面 + 记事本 + 微软拼音候选窗 + 用户词库同步面板。
//  单层、无递归、无人物、无图片素材：夜色壁纸也是代码逐像素画的。
// ============================================================================
(() => {
  const T = O.T, G = O.G, { UI, UID, MONO } = O.FONT;
  let master, wall;

  function mkCanvas() { const cv = document.createElement('canvas'); cv.width = O.SW; cv.height = O.SH; return cv; }

  // ---------------- 夜色壁纸：纯代码绘制，没有任何外部图片 ----------------
  function paintWall() {
    const x = wall.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, O.SW, O.SH); x.save(); x.scale(O.LS, O.LS);
    const W = O.LW, H = O.LH;
    // 夜空
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050b1c'); sky.addColorStop(.45, '#0a1730'); sky.addColorStop(1, '#13243c');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    // 星点（确定性哈希，不随机）
    for (let i = 0; i < 160; i++) {
      const px = O.hash(i, 31) * W, py = O.hash(i, 32) * H * .52, a = .10 + O.hash(i, 33) * .35;
      x.fillStyle = `rgba(190,215,255,${a})`; x.fillRect(px, py, 1.6, 1.6);
    }
    // 冷月光晕
    const mg = x.createRadialGradient(W * .76, H * .16, 0, W * .76, H * .16, H * .55);
    mg.addColorStop(0, 'rgba(150,185,235,0.20)'); mg.addColorStop(1, 'rgba(150,185,235,0)');
    x.fillStyle = mg; x.fillRect(0, 0, W, H);
    // 远山
    x.fillStyle = '#0d1c2c'; x.beginPath(); x.moveTo(0, H * .56);
    for (let i = 0; i <= 20; i++) { const px = W * i / 20; x.lineTo(px, H * (.50 + .05 * Math.sin(i * .7) + .03 * O.noise(i * .6, 5))); }
    x.lineTo(W, H); x.lineTo(0, H); x.fill();
    // 草坡（Bliss 的轮廓，但压成夜色）
    const gr = x.createLinearGradient(0, H * .55, 0, H);
    gr.addColorStop(0, '#122a22'); gr.addColorStop(1, '#08150f');
    x.fillStyle = gr; x.beginPath(); x.moveTo(0, H * .62);
    x.quadraticCurveTo(W * .38, H * .48, W * .72, H * .60);
    x.quadraticCurveTo(W * .9, H * .66, W, H * .60); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    // 整体压暗 + 冷调，只留屏幕这一块光
    x.fillStyle = 'rgba(4,9,22,0.55)'; x.fillRect(0, 0, W, H);
    x.restore();
  }

  // ---------------- 任务栏 ----------------
  function taskbar(c, t) {
    c.fillStyle = '#1b4fc0'; c.fillRect(0, 1392, 2560, 48);
    c.fillStyle = '#4b83e0'; c.fillRect(0, 1392, 2560, 3);
    c.fillStyle = '#2f8f38'; O.rr(c, 8, 1396, 150, 40, 6); c.fill();
    c.fillStyle = '#fff'; O.rr(c, 22, 1404, 20, 20, 4); c.fill();
    c.fillStyle = '#2f8f38'; c.fillRect(25, 1407, 7, 7); c.fillRect(32, 1407, 7, 7); c.fillRect(25, 1414, 7, 7); c.fillRect(32, 1414, 7, 7);
    c.fillStyle = '#fff'; c.font = `600 20px ${UI}`; c.fillText('开始', 52, 1424);
    // 任务按钮：记事本
    c.fillStyle = 'rgba(255,255,255,.18)'; O.rr(c, 170, 1398, 210, 36, 5); c.fill();
    c.fillStyle = '#eaf2ff'; c.font = `17px ${UI}`; c.fillText('无标题 - 记事本', 182, 1423);
    // 托盘
    c.fillStyle = '#dce8fb'; c.fillRect(2340, 1399, 1, 34);
    c.fillStyle = '#9ec1f2'; for (let i = 0; i < 4; i++) c.fillRect(2362 + i * 12, 1405, 8, 24 - i * 3);
    c.textAlign = 'right'; c.font = `18px ${UI}`; c.fillStyle = '#fff';
    c.fillText(O.clockStr(t), 2536, 1412); c.fillText(O.dateStr(t), 2536, 1432); c.textAlign = 'left';
  }

  // ---------------- 桌面图标 ----------------
  function desktopIcons(c) {
    const items = [['我的电脑', 'pc'], ['Internet Explorer', 'ie'], ['回收站', 'bin'], ['网上邻居', 'net']];
    items.forEach(([name, kind], i) => {
      const x = 70, y = 60 + i * 132;
      if (kind === 'pc') {
        c.fillStyle = '#c8d4e0'; O.rr(c, x - 26, y, 52, 40, 5); c.fill(); c.fillStyle = '#8fa6bd'; O.rr(c, x - 26, y, 52, 9, 3); c.fill();
        c.fillStyle = '#4a90d9'; c.fillRect(x - 18, y + 14, 30, 5);
      } else if (kind === 'ie') {
        c.fillStyle = '#3a92cf'; c.beginPath(); c.arc(x, y + 18, 24, 0, 7); c.fill();
        c.strokeStyle = '#eaf6ff'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + 18, 24, 11, -.4, 0, 7); c.stroke();
        c.fillStyle = '#d8f0ff'; c.font = `600 18px ${UID}`; c.textAlign = 'center'; c.fillText('e', x + 8, y + 25); c.textAlign = 'left';
      } else if (kind === 'bin') {
        c.fillStyle = '#bcd0e0'; c.strokeStyle = '#8aa2b8'; c.lineWidth = 2;
        c.fillRect(x - 20, y + 8, 40, 34); c.strokeRect(x - 20, y + 8, 40, 34);
        c.fillRect(x - 26, y + 4, 52, 7); c.strokeRect(x - 26, y + 4, 52, 7);
      } else {
        c.fillStyle = '#e0c060'; O.rr(c, x - 24, y + 6, 48, 36, 5); c.fill();
        c.fillStyle = '#fff2c0'; c.beginPath(); c.arc(x - 8, y + 20, 10, 0, 7); c.fill(); c.beginPath(); c.arc(x + 10, y + 24, 8, 0, 7); c.fill();
      }
      c.font = `16px ${UI}`; c.fillStyle = '#dfe9f7'; c.textAlign = 'center';
      c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 4; c.fillText(name, x, y + 68); c.shadowBlur = 0; c.textAlign = 'left';
    });
  }

  // ---------------- 记事本窗口 ----------------
  function noteWindow(c, t) {
    const w = G.win, bx = w.x, by = w.y;
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 30; c.shadowOffsetY = 10;
    c.fillStyle = '#d4d0c8'; O.rr(c, bx, by, w.w, w.h, 6); c.fill(); c.restore();
    // 标题栏
    const tg = c.createLinearGradient(0, by, 0, by + G.bar);
    tg.addColorStop(0, '#3a8ded'); tg.addColorStop(1, '#1753ad');
    c.fillStyle = tg; c.fillRect(bx + 2, by + 2, w.w - 4, G.bar - 2);
    c.fillStyle = '#fff'; c.font = `600 19px ${UI}`; c.fillText('无标题 - 记事本', bx + 16, by + 28);
    const cx = bx + w.w; c.strokeStyle = '#eaf2ff'; c.lineWidth = 1.6;
    c.fillStyle = '#2f6fc0'; O.rr(c, cx - 116, by + 8, 26, 24, 3); c.fill(); c.beginPath(); c.moveTo(cx - 108, by + 20); c.lineTo(cx - 96, by + 20); c.stroke();
    c.fillStyle = '#2f6fc0'; O.rr(c, cx - 82, by + 8, 26, 24, 3); c.fill(); c.strokeRect(cx - 74, by + 14, 10, 10);
    c.fillStyle = '#c0392b'; O.rr(c, cx - 48, by + 8, 34, 24, 3); c.fill(); c.beginPath(); c.moveTo(cx - 40, by + 14); c.lineTo(cx - 22, by + 26); c.moveTo(cx - 22, by + 14); c.lineTo(cx - 40, by + 26); c.stroke();
    // 菜单栏
    const my = by + G.bar; c.fillStyle = '#d4d0c8'; c.fillRect(bx + 2, my, w.w - 4, G.menu);
    c.font = `17px ${UI}`; c.fillStyle = '#222';
    ['文件(F)', '编辑(E)', '格式(O)', '查看(V)', '帮助(H)'].forEach((s, i) => c.fillText(s, bx + 16 + i * 92, my + 23));
    // 正文白区
    const py = G.pageTop;
    c.fillStyle = '#fff'; c.fillRect(bx + 2, py, w.w - 4, w.h - (py - by) - 2);
  }

  // ---------------- 正文：已上屏文字 + 蓝色下划线拼音串 + 光标 ----------------
  function drawDoc(c, t) {
    const st = t < T.coldEnd
      ? { text: '今天 ', comp: 'tianqi', cand: null, sel: 0 }   // 冷开场：正在打字
      : O.inputAt(t);
    const [dx, dy] = G.doc.line(0);
    c.font = `40px ${UI}`;
    let tx = dx;
    if (st.text) { c.fillStyle = '#1a1a1a'; c.fillText(st.text, tx, dy); tx += c.measureText(st.text).width; }
    if (st.comp) {
      c.fillStyle = '#1a5fb4'; c.fillText(st.comp, tx, dy);
      const pw = c.measureText(st.comp).width;
      c.fillRect(tx, dy + 7, pw, 3); tx += pw;
    }
    // 光标：幕五（它自己打字）固定不动，其余随文字前进
    const cx = (t >= T.auto && t < T.autoEnd) ? dx + 400 : tx + 4;
    if (Math.floor(t * 2) % 2 === 0) { c.fillStyle = '#222'; c.fillRect(cx, dy - 34, 3, 44); }
    // 第二行留白提示（让画面有纵深，不空洞）
    c.font = `22px ${UI}`; c.fillStyle = '#d8d8d8';
    c.fillText('', dx, dy + G.lineH);
  }

  // ---------------- 输入法候选窗：全片的主角 ----------------
  function drawCand(c, t) {
    const info = O.candAt(t);
    if (!info.list || !info.list.length) return;
    const sg = G.cand, n = Math.min(info.list.length, 5), hh = sg.row * n + 14;
    const bx = sg.x - 6, by = sg.y - 30;
    c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 12; c.shadowOffsetY = 5;
    c.fillStyle = '#f0efe9'; c.fillRect(bx, by, sg.w + 12, hh + 34); c.restore();
    c.strokeStyle = '#7a7a7a'; c.lineWidth = 1; c.strokeRect(bx + .5, by + .5, sg.w + 11, hh + 33);
    // 标题栏：候选词越界时变成深蓝并写明来源
    c.fillStyle = info.odd ? '#2a5a92' : '#3a6ea5';
    c.fillRect(bx, by, sg.w + 12, 27);
    c.fillStyle = '#fff'; c.font = `16px ${UI}`;
    c.fillText(t >= T.sync && t < T.syncEnd ? '微软拼音 · 用户词库同步中'
      : info.auto ? '微软拼音 · 自动输入' : '微软拼音', bx + 12, by + 19);
    c.textAlign = 'right'; c.font = `15px ${MONO}`; c.fillStyle = 'rgba(255,255,255,.8)';
    c.fillText(info.odd ? '来源：不是本机' : '本机词库', bx + sg.w, by + 19); c.textAlign = 'left';

    info.list.forEach((w2, i) => {
      const yy = sg.y + i * sg.row;
      if (i === info.sel) { c.fillStyle = '#cfe0ff'; c.fillRect(sg.x - 2, yy + 2, sg.w + 4, sg.row - 4); }
      const isOdd = info.odd && i === 1;
      c.font = `18px ${UI}`; c.fillStyle = '#888'; c.fillText(`${i + 1}.`, sg.x + 14, yy + 43);
      c.font = `${isOdd ? '600 ' : ''}27px ${UI}`; c.fillStyle = isOdd ? '#c0392b' : '#1f1f1f';
      c.fillText(w2, sg.x + 58, yy + 43);
      if (isOdd && info.note) {
        c.font = `17px ${UI}`; c.fillStyle = '#c0392b'; c.textAlign = 'right';
        c.fillText(info.note, sg.x + sg.w + 4, yy + 43); c.textAlign = 'left';
      }
    });
  }

  // ---------------- 输入法状态条 ----------------
  function drawImeBar(c, t) {
    const b = G.imeBar;
    const syncing = t >= T.sync && t < T.syncEnd;
    c.fillStyle = '#d4d0c8'; O.rr(c, b.x, b.y, b.w, b.h, 4); c.fill();
    c.strokeStyle = '#8a8a8a'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#fff'; c.font = `600 20px ${UI}`; c.fillText('微软拼音', b.x + 14, b.y + 34);
    c.fillStyle = '#666'; c.font = `18px ${UI}`; c.fillText('中', b.x + 128, b.y + 34);
    c.fillStyle = syncing ? '#c0392b' : '#2f6fc0'; c.font = `17px ${UI}`;
    c.fillText(syncing ? '● 词库同步中' : '○ 词库已加载', b.x + 170, b.y + 34);
  }

  // ---------------- 单层合成 ----------------
  function drawLayer(c, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(wall, 0, 0);
    c.setTransform(O.LS, 0, 0, O.LS, 0, 0);
    desktopIcons(c, t);
    noteWindow(c, t);
    c.save();
    c.beginPath(); c.rect(G.win.x + 2, G.pageTop, G.win.w - 4, G.win.h - (G.pageTop - G.win.y) - 2); c.clip();
    drawDoc(c, t);
    // 同步面板盖住正文（其余时间画候选窗）
    if (t >= T.sync && t < T.syncEnd) {
      c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(G.win.x, G.pageTop, G.win.w, G.win.h - (G.pageTop - G.win.y));
      O.Pages.drawSync(c, t, G.sync);
    } else drawCand(c, t);
    c.restore();
    drawImeBar(c, t);
    taskbar(c, t);
    drawCursor(c, t, O.cursorAt(t));
    if (t < T.desk + .16) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(0,0,0,${1 - clamp((t - T.desk) / .16)})`; c.fillRect(0, 0, O.SW, O.SH); }
  }

  function drawCursor(c, t, p) {
    const inCand = t >= T.cold && t < T.sync && !(t >= T.type1 && t < T.type1End) && !(t >= T.auto && t < T.autoEnd);
    c.save(); c.translate(Math.round(p[0] * 1.5) / 1.5, Math.round(p[1] * 1.5) / 1.5);
    c.lineJoin = 'round'; c.lineWidth = 1.3; c.strokeStyle = '#000'; c.fillStyle = '#fff';
    if (inCand || (t >= T.type1 && t < T.type1End)) {
      c.beginPath(); c.moveTo(-4, -9); c.lineTo(-1, -9); c.lineTo(0, -8); c.lineTo(1, -9); c.lineTo(4, -9);
      c.moveTo(0, -8); c.lineTo(0, 8); c.moveTo(-4, 9); c.lineTo(-1, 9); c.lineTo(0, 8); c.lineTo(1, 9); c.lineTo(4, 9);
      c.lineWidth = 3.4; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 1.4; c.strokeStyle = '#000'; c.stroke();
    } else {
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 19); c.lineTo(4.4, 14.9); c.lineTo(7.6, 21.6); c.lineTo(10.4, 20.4); c.lineTo(7.3, 13.9); c.lineTo(13.2, 13.4); c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
  }

  O.Screen = {
    init() {
      wall = mkCanvas(); master = mkCanvas(); paintWall(); this.cv = master; return master;
    },
    draw(t0) {
      const c = master.getContext('2d', { alpha: false });
      if (t0 < T.wake || t0 >= T.sleep) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, O.SW, O.SH); return; }
      drawLayer(c, t0);
      const ga = O.glitchAmt(t0);
      if (ga > 0) {
        const ge = O.glitchAt(t0);
        c.setTransform(1, 0, 0, 1, 0, 0);
        if (ge && ge.type === 0) { for (let k = 0; k < 2; k++) { const h = 30 + O.hash(ge.f + k, 9) * 120, y = Math.floor(O.hash(ge.f + k, 10) * O.SH * .8); c.drawImage(master, 0, y, O.SW, h, (O.hash(ge.f + k, 11) - .5) * 30, y, O.SW, h); } }
      }
    },
  };
})();
