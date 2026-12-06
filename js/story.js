'use strict';
// ============================================================================
//  story.js —— 《候选词》全片时间轴（75 秒，单层桌面）
//
//  机制（一句话）：深夜 23:47，一台 2008 年的 XP 电脑，输入法候选词
//  开始写出「屏幕前的你」正在做的事。
//
//  设计约束（来自同类爆款拆解，见 references/competitive-analysis.md）：
//    · 前 3 秒直接给异常，不铺垫
//    · 一个机制反复升级，不换场景、不加支线
//    · 每一屏都把「发生了什么」直接写在画面上，观众一眼看懂、不用猜
//    · 全片无人物、无人声、无素材文件
//
//  画面、声音、机位全部读这一份表。单位：秒。
//  打字走完整输入法流程：拼音 → 候选窗 → 选字上屏；含两次「打错→退格→改正」。
//
//  注：GitHub 仓库只是本片源码的开源地址，放在视频简介里，不进剧情。
// ============================================================================
(() => {
  const T = O.T = {
    wake: .4, desk: .8,

    // 冷开场：桌面上已经开着记事本，候选窗里已经有一句不该存在的话
    cold: 0, coldEnd: 3.0,

    // 幕一：正常打字对照（让观众先认出「这是输入法」），含打错改正
    type1: 3.0, type1End: 12.0,

    // 幕二：候选词开始描述观众的动作
    odd1: 12.0, odd1End: 22.0,

    // 幕三：可截图取证 —— 时间戳与任务栏时钟逐秒吻合 + 观看者计数
    proof: 22.0, proofEnd: 32.0,

    // 幕四：词库同步面板 —— 剧内直接把答案写清楚（不指向任何外部地址）
    sync: 32.0, syncEnd: 46.0,

    // 幕五：光标不动，它自己打字；含第二次打错改正
    auto: 46.0, autoEnd: 60.0,

    silence1: 60.0, silence1End: 62.5,
    last: 63.0, lastEnd: 68.0,

    sleep: 68.0, cut: 71.5,
    title0: 68.5, end: O.DUR,
    white: 9000, black: 9001, back: 9002,
  };

  O.isOn = t => t >= T.wake && t < T.sleep;
  O.era = () => 2;
  O.silenceAt = t => t >= T.silence1 && t < T.silence1End;

  // ---------------- 系统时钟：深夜 23:47:00 起，逐秒前进 ----------------
  const BASE = 23 * 3600 + 47 * 60;
  O.clockSec = t => BASE + Math.floor(Math.max(0, t));
  O.clockStr = t => {
    const s = O.clockSec(t) % 86400, h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  };
  O.dateStr = () => '2008/06/13';

  // ---------------- 界面几何（逻辑像素 2560×1440） ----------------
  const G = O.G = {
    win: { x: 260, y: 130, w: 2040, h: 1150 },
    bar: 42, menu: 34,
    get pageTop() { return this.win.y + this.bar + this.menu; },
    // 记事本正文区
    doc: { x: 300, y: 240, w: 1960, h: 900 },
    lineY: 380, lineH: 76,
    // 输入法候选窗（浮动，XP 微软拼音样式）
    cand: { x: 620, y: 560, w: 1320, row: 64 },
    // 输入法状态条（屏幕右下，浮在任务栏之上）
    imeBar: { x: 1560, y: 1330, w: 470, h: 52 },
    // 词库同步面板
    sync: { x: 760, y: 400, w: 1040, h: 620 },
    dialog: { x: 900, y: 620, w: 760, h: 260 },
  };
  G.cand.center = k => [G.cand.x + 460, G.cand.y + G.cand.row * (k + .5)];
  G.sync.center = [G.sync.x + G.sync.w / 2, G.sync.y + G.sync.h / 2];
  G.dialog.center = [G.dialog.x + G.dialog.w / 2, G.dialog.y + G.dialog.h / 2];
  G.doc.line = i => [G.doc.x + 60, G.lineY + i * G.lineH];

  // ---------------- 输入法事件流 ----------------
  // 事件类型：py(敲一个拼音字母) / cand(候选窗弹出) / commit(选字上屏) /
  //           bs(退格) / enter(换行)
  // O.inputAt(t) 把事件累积成 { text, comp, cand, sel } 供画面实时绘制。
  const EV = [];
  const ascii = (t0, t1, str, auto) => {
    const cs = Array.from(str), st = (t1 - t0) / Math.max(1, cs.length);
    cs.forEach((ch, i) => EV.push({ t: t0 + st * (i + 1), k: 'commit', word: ch, ascii: 1, auto: !!auto }));
  };
  const ime = (t0, t1, pinyin, word, cands, auto) => {
    // 拼音占 50% 时长、候选窗停留 50%，保证候选词被看清
    const cs = Array.from(pinyin), span = t1 - t0, pyEnd = t0 + span * .5, st = (pyEnd - t0) / Math.max(1, cs.length);
    cs.forEach((ch, i) => EV.push({ t: t0 + st * (i + 1), k: 'py', ch, auto: !!auto }));
    EV.push({ t: pyEnd + .06, k: 'cand', list: cands, sel: 0, auto: !!auto });
    EV.push({ t: t1, k: 'commit', word, auto: !!auto });
  };
  const bs = (t, n, auto) => { for (let i = 0; i < n; i++) EV.push({ t: t + i * .16, k: 'bs', auto: !!auto }); };

  // 幕一：正常打字「今天天气」，中途把「天气」误选成「天汽」→ 退格 → 改正
  ime(3.4, 6.2, 'jintian', '今天', ['今天', '金天', '斤天'], false);
  ascii(6.3, 6.6, ' ', false);
  ime(6.8, 9.2, 'tianqi', '天汽', ['天气', '天汽', '田七'], false);   // ← 打错
  bs(9.5, 1, false);                                                  // ← 退格删掉
  ime(9.8, 11.8, 'tianqi', '天气', ['天气', '天汽', '田七'], false);  // ← 改正

  // 幕五：光标不动，拼音/候选/选字自己出现；先打「你在看我」，删掉，改「我在看你」
  ime(46.5, 50.0, 'ni', '你', ['你', '尼', '泥'], true);
  ime(50.0, 53.0, 'zai', '在', ['在', '再', '载'], true);
  ime(53.0, 55.5, 'kan', '看', ['看', '刊', '堪'], true);
  ime(55.5, 57.5, 'women', '我闷', ['我们', '我闷', '我门'], true);   // ← 它也打错
  bs(57.8, 2, true);                                                  // ← 自己退格删掉
  ime(58.2, 60.0, 'wo', '我', ['我', '窝', '握'], true);             // ← 改成「我」

  O.typing = EV.sort((a, b) => a.t - b.t);
  O.inputAt = t => {
    let text = '', comp = '', cand = null, sel = 0, auto = false;
    for (const e of O.typing) {
      if (e.t > t) break;
      if (e.k === 'py') { comp += e.ch; auto = !!e.auto; }
      else if (e.k === 'cand') { cand = e.list; sel = e.sel || 0; auto = !!e.auto; }
      else if (e.k === 'commit') { text += e.word; comp = ''; cand = null; sel = 0; auto = !!e.auto; }
      else if (e.k === 'bs') { text = Array.from(text).slice(0, -1).join(''); comp = ''; cand = null; sel = 0; }
    }
    return { text, comp, cand, sel, auto };
  };

  // ---------------- 候选词内容：全片唯一机制，逐级升级 ----------------
  // 每一条都把「它知道你在干什么」直接写在屏幕上，观众不用猜。
  const odd = (t, key) => {
    const rows = {
      // 冷开场：第一屏就把异常拍在脸上
      cold: ['今天', '你正在看这个视频', '今天 天气'],
      odd1: ['天气', '你把进度条往回拖了一点', '天气 预报'],
      odd2: ['天气', '你刚才把声音调小了', '天气 预报'],
      odd3: ['天气', '你在放大看这一行字', '天气 预报'],
      // 取证幕：候选词里带精确到秒的时间，与任务栏时钟吻合
      proof1: ['天气', `现在是 ${O.clockStr(23)} 你还没睡`, '天气 预报'],
      proof2: ['天气', `观看者：1　正在看第 ${Math.max(1, Math.floor((t - 24) / 3) + 1)} 遍`, '天气 预报'],
      // 结尾：把「看第二遍」说出来
      last: ['我', '你正在看第 2 遍', '我 在'],
    };
    return rows[key] || rows.odd1;
  };
  O.candAt = t => {
    if (t < T.coldEnd) return { list: odd(t, 'cold'), sel: 0, odd: true, note: '← 这句不是你打的' };
    if (t >= T.type1 && t < T.type1End) { const st = O.inputAt(t); return { list: st.cand || [], sel: st.sel, odd: false, note: '' }; }
    if (t >= T.odd1 && t < T.odd1End) {
      const k = Math.min(3, Math.floor((t - T.odd1) / 3.2));
      return { list: odd(t, ['odd1', 'odd2', 'odd3', 'odd3'][k]), sel: 0, odd: true, note: '← 它在说你正在做的事' };
    }
    if (t >= T.proof && t < T.proofEnd) {
      const k = t < T.proof + 5 ? 'proof1' : 'proof2';
      return { list: odd(t, k), sel: 0, odd: true, note: '← 时间跟右下角时钟一样' };
    }
    if (t >= T.auto && t < T.autoEnd) { const st = O.inputAt(t); return { list: st.cand || [], sel: st.sel, odd: st.auto, note: st.auto ? '← 光标没有动' : '' }; }
    if (t >= T.last && t < T.lastEnd) return { list: odd(t, 'last'), sel: 0, odd: true, note: '← 它还在同步' };
    return { list: [], sel: 0, odd: false, note: '' };
  };

  // ---------------- 词库同步面板：剧内直白结论，一眼看懂 ----------------
  // 不出现任何外部地址。观众在片子里就能看到「发生了什么」。
  O.syncAt = t => ({
    time: O.clockStr(t),
    status: '同步中',
    source: '不是这台电脑',
    target: '正在看这段视频的人',
    viewers: 1,
    actions: [
      '你打开了这帧画面',
      '你往下看了这一行',
      '你在确认这句话是不是真的',
      '你正在看第 1 遍',
    ],
    reveal: t >= T.sync + 6,
    lastLine: '它一直在写你',
  });

  // ---------------- 光标轨迹 ----------------
  const C = G.cand, S = G.sync, D = G.doc;
  const ck = [
    [0, [1280, 720]], [T.wake, [980, 520], 'io'],
    [T.coldEnd - .5, [C.x + 460, C.y + 40], 'io'],
    [T.type1 - .5, [D.x + 300, G.lineY], 'io'], [T.type1, [D.x + 300, G.lineY]],
    [9.5, [D.x + 340, G.lineY]], [T.type1End, [D.x + 380, G.lineY]],
    [T.odd1 - .5, [C.x + 460, C.y + 90], 'io'], [T.odd1, [C.x + 460, C.y + 90]],
    [T.proof - .5, [C.x + 460, C.y + 90], 'io'], [T.proof, [C.x + 460, C.y + 90]],
    [T.sync - .5, [S.center[0], S.center[1]], 'io'], [T.sync, [S.center[0], S.center[1]]],
    [T.syncEnd - .5, [S.x + S.w - 160, S.y + S.h - 60], 'io'],
    // 幕五：光标停在正文区右下，一动不动，字却继续出现
    [T.auto, [D.x + 560, G.lineY + 40]], [T.autoEnd, [D.x + 560, G.lineY + 40]],
    [T.silence1, [1280, 700], 'io'],
    [T.last - .5, [C.x + 460, C.y + 90], 'io'],
    [T.sleep - 1, [1280, 700], 'io'],
  ];
  O.cursorAt = t => O.track(ck, t);
  O.clicks = [T.cold, T.type1, T.odd1, T.proof, T.sync, T.syncEnd - .4, T.auto, T.last];
  O.pressed = t => O.clicks.some(c => t >= c && t < c + .1);

  // ---------------- 机位 ----------------
  // 原则（用户明确要求）：镜头必须在「正确的地方」缩放 —— 候选窗、正文行、同步面板
  // d 保持在 .44–.62，fov 56–66，保证完整上下文可见、文字锐利。
  O.camKeys = [
    [0, { at: [1280, 720], d: .82, yaw: -3, pitch: 5, roll: -.5, fov: 70, ap: 1, sh: 1 }],
    [T.coldEnd - 1.2, { at: [C.x + 560, C.y + 90], d: .46, yaw: 2, pitch: 3, fov: 58 }, 'io'],
    [T.type1 - .6, { at: [D.x + 420, G.lineY + 20], d: .48, yaw: 2, pitch: 3, fov: 58 }, 'io'],
    [9.5, { at: [D.x + 420, G.lineY + 20], d: .44, yaw: 2, pitch: 3, fov: 56 }],       // 打错改正
    [T.type1End, { at: [C.x + 560, C.y + 90], d: .46, yaw: 2, pitch: 3, fov: 58 }, 'io'],
    [T.odd1, { at: [C.x + 560, C.y + 90], d: .44, yaw: 2, pitch: 3, fov: 56 }, 'io'],
    [18.5, { at: [C.x + 560, C.y + 110], d: .42, yaw: 2, pitch: 3, fov: 56 }, 'sine'],
    [T.proof, { at: [C.x + 560, C.y + 110], d: .44, yaw: 2, pitch: 3, fov: 56 }, 'io'],
    [27, { at: [1280, 760], d: .52, yaw: 1, pitch: 3, fov: 60 }, 'io'],                 // 时钟与候选同框
    [T.sync, { at: S.center, d: .58, yaw: -2, pitch: 4, fov: 62 }, 'io'],
    [37, { at: [S.x + 520, S.y + 300], d: .46, yaw: 1, pitch: 3, fov: 56 }, 'io'],      // 结论那一行
    [T.syncEnd - 1, { at: S.center, d: .58, yaw: -2, pitch: 4, fov: 62 }],
    [T.auto, { at: [D.x + 480, G.lineY + 30], d: .48, yaw: 2, pitch: 3, fov: 58 }, 'io'],
    [57.8, { at: [D.x + 480, G.lineY + 30], d: .44, yaw: 2, pitch: 3, fov: 56 }, 'io'], // 它退格删掉
    [T.autoEnd, { at: [C.x + 560, C.y + 90], d: .46, yaw: 2, pitch: 3, fov: 58 }, 'sine'],
    [T.silence1, { at: [1280, 700], d: .56, yaw: 0, pitch: 3, fov: 62, sh: 1.2 }, 'io'],
    [T.last, { at: [C.x + 560, C.y + 90], d: .44, yaw: 2, pitch: 3, fov: 56 }, 'io'],
    [T.sleep - 1.5, { at: [1280, 700], d: .64, yaw: -2, pitch: 4, fov: 66, sh: 1.3 }, 'io'],
    [T.sleep, { at: [1280, 720], d: .76, yaw: -3, pitch: 5, fov: 70, sh: 1.8 }, 'io'],
    [O.DUR, { at: [1280, 720], d: .76 }],
  ];
  O.anchor = () => [1280, 720];
  O.afEvents = [
    [T.cold + .4, .9, .3], [T.type1, .7, .08], [9.5, .8, .12],
    [T.odd1, .8, .12], [T.proof, .7, .1], [T.sync, .8, .12],
    [37, .9, .14], [T.auto, .7, .1], [57.8, .9, .15],
    [T.last, .8, .13], [T.sleep, .9, .2],
  ];
  O.afBias = t => {
    if (t < T.wake + .3) return .55;
    if (O.silenceAt(t)) return .2;
    if (t >= T.sleep) return .25 * sstep(T.sleep + .5, T.sleep + 2, t);
    return 0;
  };
  O.meterKeys = [
    [0, .00025], [T.wake, .00025], [T.wake + .05, .28], [T.desk, .40],
    [T.coldEnd, .46], [T.type1, .50], [T.type1End, .50],
    [T.odd1, .49], [T.proof, .48], [T.sync, .50], [T.syncEnd, .50],
    [T.auto, .48], [T.silence1, .46], [T.silence1End, .46],
    [T.last, .48], [T.sleep - 1, .46], [T.sleep, .0002], [O.DUR, .0002],
  ];
  O.meter = t => { let v = O.track(O.meterKeys.map(k => [k[0], Math.log(k[1]), 'lin']), t); return Math.exp(v); };
  O.moire = () => ({ fw: 2.6, sub: .38 });

  O.glitchAmt = t => {
    if (t < T.odd1 || t >= T.sleep) return 0;
    const w = Math.floor(t * 2), r = O.hash(w, 77);
    return r < .10 ? .24 : .02;
  };
  O.glitchAt = t => {
    const a = O.glitchAmt(t); if (a < .15) return null;
    const f = Math.floor(t * 30);
    return { t, f, type: O.hash(f, 101) < .5 ? 0 : 2, s: .3 + .4 * O.hash(f, 102) };
  };
})();
