'use strict';
// ============================================================================
//  browser.js —— 词库同步面板（剧内直白结论）
//
//  用户要求：剧中就很明显，观众一眼看懂发生了什么，不用猜、不用去别处核对。
//  所以这一屏直接把事实逐条写出来：候选词不是本机生成的、同步对象是谁、
//  它正在写哪些动作。不出现任何外部地址。
// ============================================================================
(() => {
  const { UI, MONO } = O.FONT;
  const INK = '#1b1b1b', MUTED = '#6b7280', RED = '#b32020', BLUE = '#1a4f9c';

  function drawSync(c, t, r) {
    const s = O.syncAt(t);
    const { x, y, w, h } = r;

    // XP 风格窗口
    c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 26; c.shadowOffsetY = 10;
    c.fillStyle = '#ece9e1'; O.rr(c, x, y, w, h, 6); c.fill(); c.restore();
    c.strokeStyle = '#8a8a8a'; c.lineWidth = 1; c.strokeRect(x + .5, y + .5, w - 1, h - 1);

    // 标题栏
    const tg = c.createLinearGradient(0, y, 0, y + 40);
    tg.addColorStop(0, '#3a8ded'); tg.addColorStop(1, '#1753ad');
    c.fillStyle = tg; c.fillRect(x + 2, y + 2, w - 4, 38);
    c.fillStyle = '#fff'; c.font = `600 20px ${UI}`;
    c.fillText('微软拼音输入法  ·  用户词库', x + 18, y + 28);
    c.textAlign = 'right'; c.font = `16px ${UI}`;
    c.fillText('● 同步中', x + w - 18, y + 28); c.textAlign = 'left';

    // 一句话结论（最大字号，第一眼就看到）
    c.font = `600 34px ${UI}`; c.fillStyle = RED;
    c.fillText('这些候选词，不是这台电脑生成的', x + 40, y + 92);
    c.font = `19px ${UI}`; c.fillStyle = MUTED;
    c.fillText('本机词库里没有下面任何一条', x + 40, y + 124);
    c.fillStyle = '#d8d5cc'; c.fillRect(x + 40, y + 140, w - 80, 1);

    // 事实表格：来源 / 对象 / 人数 / 时间
    const rows = [
      ['词库来源', s.source],
      ['同步对象', s.target],
      ['观看者', String(s.viewers) + ' 人'],
      ['本次同步', s.time],
    ];
    const ry = y + 168, rh = 46;
    rows.forEach((row, i) => {
      const yy = ry + i * rh;
      if (i % 2 === 0) { c.fillStyle = '#f6f4ef'; c.fillRect(x + 40, yy - 30, w - 80, rh - 4); }
      c.font = `19px ${UI}`; c.fillStyle = MUTED; c.fillText(row[0], x + 58, yy);
      c.font = `600 21px ${UI}`; c.fillStyle = i === 0 ? RED : INK; c.fillText(row[1], x + 250, yy);
    });

    // 它正在写的动作，逐条出现（观众能直接对上自己刚才做的事）
    c.font = `18px ${UI}`; c.fillStyle = MUTED;
    c.fillText('正在同步的动作', x + 58, y + 386);
    c.fillStyle = '#d8d5cc'; c.fillRect(x + 40, y + 398, w - 80, 1);
    s.actions.forEach((a, i) => {
      if (t < O.T.sync + 2 + i * 2.1) return;
      const yy = y + 434 + i * 38;
      c.font = `16px ${MONO}`; c.fillStyle = BLUE;
      c.fillText(String(i + 1).padStart(2, '0'), x + 58, yy);
      c.font = `21px ${UI}`; c.fillStyle = INK; c.fillText(a, x + 100, yy);
    });

    // 底部结论：只在后段揭示
    if (s.reveal) {
      c.fillStyle = '#fdecec'; c.fillRect(x + 40, y + h - 74, w - 80, 54);
      c.fillStyle = RED; c.fillRect(x + 40, y + h - 74, 5, 54);
      c.font = `600 25px ${UI}`; c.fillStyle = RED;
      c.fillText(s.lastLine, x + 62, y + h - 39);
      c.textAlign = 'right'; c.font = `17px ${UI}`; c.fillStyle = MUTED;
      c.fillText('光标没有动', x + w - 58, y + h - 39); c.textAlign = 'left';
    }
  }

  O.Pages = { drawSync };
})();
