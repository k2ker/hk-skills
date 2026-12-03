// RoleFit 가상 마이크 — Claude in Chrome javascript_tool로 연습 페이지에 주입한다.
// 페이지의 getUserMedia를 가로채 AudioContext 스트림을 마이크로 돌려주고, 업로드한 wav를 그 스트림에 재생한다.
// 재주입 안전: 이미 있으면 오디오 그래프·클립을 유지하고 헬퍼만 갱신한다. 새로고침하면 사라진다(세션 시작 전 재주입).
// 주의: 반환 문자열에 "키=값" 꼴을 넣지 말 것 — 확장이 출력 전체를 [BLOCKED: Cookie/query string data]로 가린다.
(() => {
  const old = window.__fm;
  const ctx = (old && old.ctx) || new AudioContext({ sampleRate: 48000 });
  const dest = (old && old.dest) || ctx.createMediaStreamDestination();
  const fm = (window.__fm = old || {});
  Object.assign(fm, { v: 2, ctx, dest, buffers: fm.buffers || {}, calls: fm.calls || [] });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  fm.events = fm.events || [];
  fm.mark = (e) => { fm.events.push([Date.now(), e]); };

  // 1) 마이크 가로채기 — 한 번만
  if (!fm.hooked && !(old && old.play)) {
    const keep = ctx.createConstantSource(); // 무음 유지 소스: 클립 사이에도 트랙이 살아 있게
    keep.offset.value = 0; keep.connect(dest); keep.start();
    const md = navigator.mediaDevices;
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => {
      fm.calls.push({ t: Date.now(), c: JSON.stringify(c) });
      if (!c || !c.audio) return orig(c);
      await ctx.resume().catch(() => {});
      const s = new MediaStream([dest.stream.getAudioTracks()[0].clone()]);
      if (c.video) (await orig({ video: c.video })).getVideoTracks().forEach((t) => s.addTrack(t));
      return s;
    };
  }
  fm.hooked = true;

  // 2) 클립 로더 — file_upload 도구가 여기에 wav를 넣는다 (base64를 도구 호출에 싣지 않기 위해)
  let inp = document.getElementById('__fm_input');
  if (!inp) {
    inp = document.createElement('input');
    Object.assign(inp, { type: 'file', multiple: true, accept: 'audio/*', id: '__fm_input' });
    inp.setAttribute('aria-label', 'fake mic clip loader');
    inp.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0.01;z-index:2147483647';
    document.body.appendChild(inp);
  }
  if (!inp.__fmBound) {
    inp.addEventListener('change', async () => {
      for (const f of inp.files) fm.buffers[f.name.replace(/\.\w+$/, '')] = await ctx.decodeAudioData(await f.arrayBuffer());
      fm.loaded = Object.keys(fm.buffers);
    });
    inp.__fmBound = true;
  }

  // 3) 재생 — 끝날 때까지 기다렸다가 반환
  fm.play = async (id) => {
    for (let i = 0; i < 20 && !fm.buffers[id]; i++) await sleep(250); // 업로드 직후 디코딩 대기
    const b = fm.buffers[id];
    if (!b) return 'no clip ' + id + ' (loaded: ' + Object.keys(fm.buffers).join(',') + ')';
    await ctx.resume();
    if (fm.playing) try { fm.playing.stop(); } catch (e) {}
    const src = ctx.createBufferSource();
    src.buffer = b; src.connect(dest); src.start();
    fm.playing = src;
    fm.mark('clip start ' + id + ' ' + b.duration.toFixed(1) + 's');
    await new Promise((r) => (src.onended = r));
    fm.mark('clip end ' + id);
    fm.playing = null;
    return 'played ' + id + ' ' + b.duration.toFixed(1) + 's';
  };

  // 4) 화면 읽기 — 우측 미리보기 패널(대화 기록·상태·채점)
  fm.panel = () => {
    const c = [...document.querySelectorAll('aside, [class*=preview], [class*=Preview]')]
      .map((e) => e.innerText || '').filter((t) => t.includes('대화 길이'));
    return c.sort((a, b) => b.length - a.length)[0] || document.body.innerText;
  };
  const visible = (e) => e.offsetParent !== null;
  fm.btn = (re, not) => [...document.querySelectorAll('button')]
    .find((b) => visible(b) && re.test(b.innerText.trim()) && !(not && not.test(b.innerText.trim())));
  const MODE_RE = /^(눌러서|자동) 전송$/;
  fm.pttBtn = () => fm.btn(/말하기|전송|보내기/, MODE_RE);

  fm.state = () => {
    const t = fm.panel();
    if (t.includes('채점하는 중')) return 'SCORING';
    if (t.includes('평가가 준비')) return 'SCORED';
    if (t.includes('바로 채점해 보기')) return 'ENDED';
    if (t.includes('말하고 있어요')) return 'AVATAR';
    if (t.includes('말씀해 주세요')) return 'MYTURN';
    const b = fm.pttBtn();
    if (b && !b.disabled && b.getAttribute('aria-disabled') !== 'true') return 'MYTURN';
    return 'WAIT';
  };
  // 아바타 문장 사이 짧은 공백에 속지 않도록 MYTURN이 ~1.2초 유지돼야 내 차례로 본다
  fm.waitTurn = async (ms = 45000) => {
    const s = Date.now(); let ok = 0;
    while (Date.now() - s < ms) {
      const st = fm.state();
      if (st === 'ENDED' || st === 'SCORING' || st === 'SCORED') return st;
      ok = st === 'MYTURN' ? ok + 1 : 0;
      if (ok >= 3) return 'MYTURN';
      await sleep(400);
    }
    return 'TIMEOUT ' + fm.state();
  };
  fm.transcript = () => {
    const t = fm.panel();
    const body = (t.split('대화 길이')[1] || t).replace(/^\s*\d+분\s*/, '');
    return body.split(/마이크 모드|바로 채점해 보기/)[0].trim();
  };
  fm.tail = (n = 700) => {
    const m = fm.panel().match(/\b\d\d:\d\d\b/);
    return fm.state() + ' ' + (m ? m[0] : '') + '\n' + fm.transcript().slice(-n);
  };

  // 5) 말하기 — 모드별
  fm.mode = async (m) => { // 'ptt' = 눌러서 전송, 'auto' = 자동 전송
    await fm.waitTurn(); // 아바타가 말하는 동안엔 모드 버튼이 disabled라 클릭이 먹지 않는다
    const b = fm.btn(m === 'ptt' ? /^눌러서 전송$/ : /^자동 전송$/);
    if (!b) return 'mode button not found';
    if (b.disabled) return 'mode button disabled — retry on my turn';
    b.click(); await sleep(500);
    if (m !== 'ptt') return 'mode auto clicked';
    const p = fm.btn(/^눌러서 말하기$/);
    return p ? 'mode ptt ok · button ' + p.innerText.trim() : 'mode ptt clicked but no 눌러서 말하기 button yet — check again';
  };
  fm.say = async (id) => { // 자동 전송 모드
    const st = await fm.waitTurn();
    if (st !== 'MYTURN') return 'not my turn: ' + st;
    await sleep(300);
    return fm.play(id);
  };
  fm.ptt = async (id) => { // 눌러서 전송 모드: 버튼 → 재생 → 같은 버튼(전송)
    const st = await fm.waitTurn();
    if (st !== 'MYTURN') return 'not my turn: ' + st;
    const b = fm.pttBtn();
    if (!b) return 'no push-to-talk button (auto mode?) — fm.mode(ptt) or fm.say';
    const l1 = b.innerText.trim();
    b.click(); fm.mark('ptt press ' + l1); await sleep(350);
    const r = await fm.play(id); await sleep(300);
    const b2 = document.contains(b) ? b : fm.pttBtn();
    if (!b2) return r + ' / send button not found after ' + l1;
    const l2 = b2.innerText.trim(); b2.click(); fm.mark('ptt send ' + l2);
    return r + ' / ' + l1 + ' -> ' + l2;
  };

  // 6) 채점
  fm.result = async (ms = 90000) => {
    const s = Date.now();
    while (Date.now() - s < ms && !fm.panel().includes('평가가 준비')) await sleep(1000);
    const t = fm.panel(); const i = t.indexOf('평가가 준비');
    if (i < 0) return 'no result yet: ' + fm.state();
    return t.slice(i).split('이 테스트 결과 보기')[0].trim();
  };
  fm.score = async () => {
    const b = fm.btn(/^바로 채점해 보기$/);
    if (!b) return 'score button not found: ' + fm.state();
    b.click(); await sleep(1500);
    return fm.result();
  };
  // 마무리 턴에 상대가 다음 단계를 확정했으면 5:00을 기다리지 말고 끝낸다
  fm.end = async () => {
    const b = fm.btn(/^종료$/);
    if (!b) return 'end button not found: ' + fm.state();
    b.click(); fm.mark('end click');
    for (let i = 0; i < 20 && fm.state() !== 'ENDED'; i++) await sleep(250);
    return 'state ' + fm.state();
  };

  // 6-1) 편집 화면 설정 읽기 — get_page_text는 입력란 값을 주지 않는다. steps: 좌측 단계 번호들
  fm.config = async (steps = ['1', '4']) => {
    const label = (e) => {
      const l = e.id && document.querySelector('label[for="' + CSS.escape(e.id) + '"]');
      return ((l && l.innerText) || e.getAttribute('aria-label') || e.placeholder || e.name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    };
    const out = [];
    for (const n of steps) {
      const b = [...document.querySelectorAll('button')].find((x) => visible(x) && new RegExp('^' + n + '\\s').test(x.innerText.trim()));
      if (!b) { out.push('## step ' + n + ' not found'); continue; }
      b.click(); await sleep(700);
      out.push('## ' + b.innerText.trim().replace(/\s+/g, ' '));
      for (const e of document.querySelectorAll('main input, main textarea')) {
        if (!visible(e) || /file|radio|checkbox|hidden/.test(e.type) || !(e.value || '').trim()) continue;
        out.push(label(e) + ': ' + e.value.trim().replace(/\s+/g, ' '));
      }
      for (const r of document.querySelectorAll('main [role=radio][aria-checked="true"], main input[type=radio]:checked')) {
        out.push('선택: ' + ((r.innerText || r.getAttribute('aria-label') || r.value || '').trim()));
      }
    }
    return out.join('\n');
  };

  // 6-2) 긴 결과 나눠 읽기 — javascript_tool 출력은 약 1,000~1,500자에서 [TRUNCATED]로 잘린다
  fm.page = (s, i = 0, size = 1200) => {
    const str = String(s); const n = Math.max(1, Math.ceil(str.length / size));
    if (i >= n) return '[end] ' + n + ' page(s) total';
    return '[' + (i + 1) + '/' + n + ']\n' + str.slice(i * size, (i + 1) * size);
  };

  // 7) 계측 — 상태·대화 기록 줄 수가 바뀔 때와 클립·ptt 시각을 기록. traceOn() → 세션 → timeline()
  fm.traceOn = () => {
    if (fm._tr) return 'trace already on';
    let last = '';
    fm._tr = setInterval(() => {
      const t = fm.transcript();
      const k = fm.state() + ' L' + (t ? t.split(/\n\s*\n/).length : 0);
      if (k !== last) { last = k; const m = fm.panel().match(/\b\d\d:\d\d\b/); fm.mark(k + (m ? ' @' + m[0] : '')); }
    }, 200);
    return 'trace on';
  };
  fm.traceOff = () => { clearInterval(fm._tr); fm._tr = null; return 'trace off'; };
  fm.timeline = (from = 0) => {
    const ev = fm.events.slice(from); const t0 = ev.length ? ev[0][0] : 0;
    return ev.map(([t, e]) => ((t - t0) / 1000).toFixed(1) + 's ' + e).join('\n');
  };

  // 8) 네트워크 계측 — /api/public/live/*(opening·ready·turn·heartbeat·end)의 상태·소요 시간과
  //    turn 요청에 실려 가는 클라이언트 계측값(timing·delivery). sessionToken·발화 원문은 저장하지 않는다.
  fm.netOn = () => {
    if (fm._netOn) return 'net already on';
    fm.net = fm.net || [];
    const of = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      if (!/\/api\/public\/live\//.test(url)) return of(input, init);
      const name = url.split('/live/')[1].split('?')[0], t0 = Date.now();
      let detail = null;
      try { const j = JSON.parse(init.body); if (name === 'turn') detail = { textLen: (j.text || '').length, timing: j.timing, delivery: j.delivery }; } catch (e) {}
      const r = await of(input, init);
      fm.net.push({ t: t0, name, status: r.status, ms: Date.now() - t0, detail });
      fm.mark('net ' + name + ' ' + r.status + ' ' + (Date.now() - t0) + 'ms');
      return r;
    };
    fm._netOn = true;
    return 'net on';
  };
  fm.netSummary = () => {
    const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
    const by = {};
    for (const n of fm.net || []) (by[n.name] = by[n.name] || []).push(n);
    const head = Object.entries(by).map(([k, v]) => k + ' ×' + v.length + ' median ' + med(v.map((n) => n.ms)) + 'ms' +
      (v.some((n) => n.status >= 400) ? ' FAIL ' + v.filter((n) => n.status >= 400).length : '')).join(' | ');
    // 1턴 timing은 직전이 인사말이라 reply_ms·tts_start_ms 대신 greet_tts_start_ms 등이 온다
    const v = (x) => (x === undefined || x === null ? '-' : x);
    const turns = (by.turn || []).filter((n) => n.detail && n.detail.timing).map((n, i) => {
      const t = n.detail.timing, d = n.detail.delivery || {};
      return 'T' + (i + 1) + ' len ' + n.detail.textLen + ' reply ' + v(t.reply_ms) + ' sttLag ' + v(t.stt_lag_ms) +
        ' endWait ' + v(t.end_wait_ms) + ' listenText ' + v(t.listen_text_ms) +
        ' ttsStart ' + v(t.tts_start_ms !== undefined ? t.tts_start_ms : t.greet_tts_start_ms) +
        ' net ' + v(t.net_ms) + ' gap ' + v(d.gap_ms) + ' speech ' + v(d.speech_ms);
    });
    return head + '\n' + turns.join('\n');
  };
  fm.netRaw = (i = 0) => { // i번째 turn 요청의 timing·delivery 원본(키 확인용)
    const t = (fm.net || []).filter((n) => n.name === 'turn')[i];
    return t ? JSON.stringify(t.detail) : 'no turn ' + i;
  };

  return 'fake mic ready · ctx ' + ctx.state + ' · clips ' + Object.keys(fm.buffers).length + ' · gUM calls ' + fm.calls.length;
})()
