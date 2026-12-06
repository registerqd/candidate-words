'use strict';
// ============================================================================
//  main.js —— 《第零帧》启动 / 预览 / 截帧检查 / 逐帧离线渲染
//    index.html                     实时预览（降分辨率）
//    index.html?shots=10,20.5       保存 out/shots/<t>.jpg（可加 &scale=.5 &crop=x,y,w,h）
//    index.html?screen=10           保存屏幕画布本身 out/shots/screen-10.jpg
//    index.html?render=1&from=&to=  渲染 MP4（tools/render.ps1 调用）
//    index.html?audio=1             合成配乐 → out/audio.wav
// ============================================================================
(async () => {
  const q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
  const log = m => { console.log(m); if (location.protocol.startsWith('http')) return fetch('/__log?m=' + encodeURIComponent(m)).catch(() => { }); };
  const save = (path, body) => fetch('/__save?path=' + encodeURIComponent(path), { method: 'POST', body });
  try {
    if (q.has('audio')) { const t0 = performance.now(); const wav = await O.Audio.render(); await save('out/audio.wav', new Blob([wav])); await log(`AUDIO DONE ${(wav.byteLength / 1e6).toFixed(1)}MB ${((performance.now() - t0) / 1000).toFixed(1)}s ${O.Audio.report || ''}`); return; }
    const W = +(q.get('w') || 3840), H = Math.round(W * 9 / 16);
    const cv = $('cv'); cv.width = W; cv.height = H;
    for (const f of ['16px "Segoe UI Variable Text"', '16px "Opus Serif"', '16px Georgia', '16px "Cascadia Mono"', '16px "Cambria Math"', '600 16px "Segoe UI Variable Text"', '600 16px "Opus Serif"', '900 16px "Opus Serif"', '16px "Segoe UI Emoji"']) { try { await document.fonts.load(f, 'Aa熵帧'); } catch (e) { } }
    O.Screen.init(); O.Cam.init(cv);
    const card = document.createElement('canvas'); card.width = W; card.height = H; const cc = card.getContext('2d');
    const drawCard = t => {
      cc.fillStyle = '#000'; cc.fillRect(0, 0, W, H);
      const a = sstep(O.T.title0, O.T.title0 + 1.2, t) * (1 - sstep(O.DUR - 1.0, O.DUR - .15, t));
      if (a > 0) {
        cc.save(); cc.globalAlpha = a;
        cc.fillStyle = '#8f8f8f'; cc.textAlign = 'center'; cc.textBaseline = 'middle'; if ('letterSpacing' in cc) cc.letterSpacing = `${Math.round(W / 240)}px`;
        cc.font = `300 ${Math.round(W / 26)}px "Segoe UI Variable Display", "Segoe UI"`; cc.fillText('SEARCH SUGGEST', W / 2, H / 2 - H * .06);
        if ('letterSpacing' in cc) cc.letterSpacing = `${Math.round(W / 120)}px`;
        cc.font = `300 ${Math.round(W / 62)}px "Opus Serif", "Microsoft YaHei", serif`; cc.fillText('搜 索 建 议', W / 2, H / 2 + H * .10);
        cc.restore();
      }
    };
    let info = null;
    const frame = t => {
      if (t >= O.T.cut) { drawCard(t); return card; }
      O.Screen.draw(t); O.Cam.upload(O.Screen.cv); info = O.Cam.render(t); return cv;
    };
    O.frame = frame;
    const toJpg = async (src, scale, crop) => {
      let c = src;
      if (scale !== 1 || crop) { const [x, y, w, h] = crop || [0, 0, src.width, src.height]; c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale); c.getContext('2d').drawImage(src, x, y, w, h, 0, 0, c.width, c.height); }
      return await new Promise(r => c.toBlob(r, 'image/jpeg', .9));
    };
    if (q.has('shots')) {
      const scale = +(q.get('scale') || .5), crop = q.get('crop') ? q.get('crop').split(',').map(Number) : null, tag = q.get('tag') || '';
      for (const s of q.get('shots').split(',')) {
        const t = +s, t0 = performance.now(); const src = frame(t); const ms = performance.now() - t0;
        await save(`out/shots/${tag}${s}.jpg`, await toJpg(src, scale, crop));
        await log(`SHOT ${s} ${ms.toFixed(0)}ms expo=${info ? info.expo.toFixed(2) : '-'} focus=${info ? info.focus.toFixed(3) : '-'}`);
      }
      await log('SHOTS DONE'); return;
    }
    if (q.has('sheet')) {
      const ts = q.get('sheet').split(',').map(Number), cols = +(q.get('cols') || 4), rows = Math.ceil(ts.length / cols), tw = 960, th = 540;
      const sh = document.createElement('canvas'); sh.width = tw * cols; sh.height = th * rows; const sc = sh.getContext('2d');
      for (let i = 0; i < ts.length; i++) {
        const src = frame(ts[i]); sc.drawImage(src, (i % cols) * tw, Math.floor(i / cols) * th, tw, th);
        sc.font = 'bold 22px Consolas'; sc.fillStyle = '#ff0'; sc.fillText(ts[i].toFixed(2), (i % cols) * tw + 8, Math.floor(i / cols) * th + 26);
      }
      await save(`out/shots/sheet-${q.get('name') || 'x'}.jpg`, await new Promise(r => sh.toBlob(r, 'image/jpeg', .85)));
      await log('SHEET DONE'); return;
    }
    if (q.has('screen')) {
      for (const s of q.get('screen').split(',')) { O.Screen.draw(+s); await save(`out/shots/screen-${s}.jpg`, await toJpg(O.Screen.cv, +(q.get('scale') || .5), q.get('crop') ? q.get('crop').split(',').map(Number) : null)); }
      await log('SCREEN DONE'); return;
    }
    if (q.has('render')) {
      const fps = +(q.get('fps') || 30), t0 = +(q.get('from') || 0), t1 = +(q.get('to') || O.DUR), n0 = Math.round(t0 * fps), n1 = Math.round(t1 * fps);
      await log(`RENDER start ${W}x${H}@${fps} frames ${n0}..${n1}`);
      let audio = null;
      if (!q.has('noaudio')) { try { const r = await fetch('out/audio.aac'); if (r.ok) { const a = O.parseADTS(await r.arrayBuffer()); const a0 = Math.round(t0 * a.cfg.rate / 1024), a1 = Math.min(a.frames.length, Math.ceil(t1 * a.cfg.rate / 1024)); audio = { cfg: a.cfg, frames: a.frames.slice(a0, a1) }; } } catch (e) { await log('no audio: ' + e.message); } }
      const mux = new O.Mp4Stream({ width: W, height: H, fps, audio, body: 'out/body.bin', head: 'out/head.bin' });
      let err = null; const enc = new VideoEncoder({ output: (ch, m) => mux.addVideo(ch, m), error: e => { err = e; } });
      const cfg = { codec: W > 2560 ? 'avc1.640033' : 'avc1.640028', width: W, height: H, bitrate: +(q.get('br') || 56e6), framerate: fps, avc: { format: 'avc' }, bitrateMode: 'variable', latencyMode: 'quality', hardwareAcceleration: 'prefer-hardware' };
      if (!(await VideoEncoder.isConfigSupported(cfg)).supported) cfg.hardwareAcceleration = 'no-preference';
      enc.configure(cfg);
      const tick = () => new Promise(r => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
      const us = 1e6 / fps, started = performance.now();
      for (let i = n0; i < n1; i++) {
        const src = frame(i / fps);
        const vf = new VideoFrame(src, { timestamp: Math.round((i - n0) * us), duration: Math.round(us) }); enc.encode(vf, { keyFrame: (i - n0) % (fps * 2) === 0 }); vf.close();
        while (enc.encodeQueueSize > 4) await tick(); if (err) throw err;
        if (window.gc && (i - n0) % 15 === 14) window.gc();
        if ((i - n0) % 150 === 0) { await mux.chain; const el = (performance.now() - started) / 1000; const mem = performance.memory ? ` heap=${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)}MB` : ''; await log(`RENDER ${i - n0}/${n1 - n0}  t=${(i / fps).toFixed(1)}  ${el.toFixed(0)}s  ${((i - n0) / Math.max(el, .01)).toFixed(2)} fps${mem}`); }
      }
      await enc.flush(); if (err) throw err;
      const res = await mux.finish();
      await log(`RENDER DONE ${res.bytes} bytes, ${res.frames} video frames, ${res.audioFrames} audio frames, ${((performance.now() - started) / 1000).toFixed(0)}s`);
      return;
    }
    // ---------- 实时预览 ----------
    const au = $('au'); au.src = 'out/audio.wav';
    let t = +(q.get('t') || 0); au.currentTime = t; const msg = $('msg');
    const loop = () => { if (!au.paused) t = au.currentTime; frame(t); msg.textContent = t.toFixed(2); requestAnimationFrame(loop); };
    addEventListener('keydown', e => { if (e.code === 'Space') { au.paused ? au.play() : au.pause(); e.preventDefault(); } if (e.code === 'ArrowRight') { t += 5; au.currentTime = t; } if (e.code === 'ArrowLeft') { t = Math.max(0, t - 5); au.currentTime = t; } });
    requestAnimationFrame(loop);
  } catch (e) { await log('INIT ERR ' + (e && e.stack || e)); }
})();
