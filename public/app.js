(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  const svg = $('#tree');
  const ornLayer = $('#ornaments');
  const lightsLayer = $('#lights');
  const starG = $('#star');
  const presentsG = $('#presents');

  // ---------- 定義 ----------
  const TYPES = [
    { id: 'red', label: '赤いボール', ball: 'gRed' },
    { id: 'gold', label: '金のボール', ball: 'gGold' },
    { id: 'blue', label: '青いボール', ball: 'gBlue' },
    { id: 'silver', label: '銀のボール', ball: 'gSilver' },
    { id: 'bell', label: 'ベル', ch: '🔔' },
    { id: 'candy', label: 'キャンディ', ch: '🍬' },
    { id: 'sock', label: 'くつした', ch: '🧦' },
    { id: 'ribbon', label: 'リボン', ch: '🎀' },
    { id: 'cookie', label: 'クッキー', ch: '🍪' },
    { id: 'snowman', label: 'ゆきだるま', ch: '⛄' },
    { id: 'flake', label: 'ゆきのけっしょう', ch: '❄️' },
    { id: 'deer', label: 'トナカイ', ch: '🦌' },
  ];
  // ツリーの三角形 [頂点x,y, 左下x,y, 右下x,y]（下段から）
  const TRIS = [
    [150, 180, 30, 340, 270, 340],
    [150, 100, 60, 240, 240, 240],
    [150, 40, 90, 150, 210, 150],
  ];
  const MAX_ORN = 150;
  const STORE = 'xmas-tree-v1';

  const FORTUNES = [
    ['🎁', '大吉', '今年いちばん欲しかったものが届く予感。枕元をよーくチェック！'],
    ['🍓', 'ケーキ吉', 'ケーキのいちごは、今年はあなたのもの。遠慮なくどうぞ。'],
    ['☕', 'ぬくぬく吉', '温かい飲み物を片手にのんびりすると、運気がぐんと上がります。'],
    ['🧦', 'くつした吉', '靴下は大きめを用意しておこう。何かが入るかも…？'],
    ['❄️', '雪吉', '外を少し歩くと、ちょっと素敵な発見がありそう。'],
    ['🦌', 'トナカイ吉', '今夜はぐっすり眠れそう。早寝がいちばんの幸運のカギ。'],
    ['🔔', 'ベル吉', 'しばらく会っていない人から、うれしい連絡が来るかも。'],
    ['🍗', 'ごちそう吉', 'おいしいものを誰かと分けると、幸せが2倍になります。'],
    ['🌟', '星吉', '願いごとをひとつ、声に出して言ってみて。叶う準備はできています。'],
    ['🎶', 'うた吉', '鼻歌まじりで過ごすと、まわりの人まで笑顔になる一日。'],
    ['🧣', 'マフラー吉', 'あったかくしてね。体を大事にすると、良いことが続きます。'],
    ['⛄', '小吉', 'ちいさな「ありがとう」を言うと、運気がじわじわアップ。'],
  ];

  const state = { orns: [], star: false, lights: false, santa: 0, perfect: false };
  let tool = 'red';
  let muted = localStorage.getItem('xmas-muted') === '1';

  // ---------- サウンド（Web Audio でベルを合成） ----------
  let actx = null;
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }

  // スマホでは「指を離したとき」がはじめての操作として扱われるので、そこで音を使えるようにする（iOS Safari / Android Chrome）
  {
    const evs = ['pointerup', 'touchend', 'click', 'keydown'];
    const unlockAudio = () => {
      audio();
      if (!actx) return;
      try {
        // 古い iOS は無音を一度鳴らすと音が出せるようになる
        const s = actx.createBufferSource();
        s.buffer = actx.createBuffer(1, 1, 22050);
        s.connect(actx.destination);
        s.start(0);
      } catch { /* 鳴らせなくても続ける */ }
      if (actx.state === 'running') evs.forEach((t) => removeEventListener(t, unlockAudio, true));
    };
    evs.forEach((t) => addEventListener(t, unlockAudio, { capture: true, passive: true }));
  }
  function bell(freq, when = 0, vol = 0.12) {
    if (muted) return;
    const c = audio();
    if (!c) return;
    const t = c.currentTime + when;
    const master = c.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    master.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    master.connect(c.destination);
    [[1, 1], [2.76, 0.4], [5.4, 0.18], [8.93, 0.08]].forEach(([m, a]) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq * m;
      g.gain.value = a;
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 1.7);
    });
  }
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
  const chime = (vol) => bell(pick(SCALE), 0, vol);
  const buzz = (ms = 8) => { if (!muted && navigator.vibrate) navigator.vibrate(ms); };
  const fanfare = () => [0, 2, 4, 6].forEach((i, k) => bell(SCALE[i], k * 0.11, 0.1));

  // ---------- 描画：ツリー ----------
  const foliage = $('#foliage');
  TRIS.forEach(([ax, ay, lx, ly, rx]) => {
    const n = 7;
    const step = (rx - lx) / n;
    let d = `M${ax},${ay} L${lx},${ly}`;
    for (let i = 0; i < n; i++) {
      const x1 = lx + step * i;
      d += ` Q${x1 + step / 2},${ly + 12} ${x1 + step},${ly}`;
    }
    mk('path', { d: d + ' Z' }, foliage);
  });

  // ライト（ガーランド）
  const GARLANDS = [
    [62, 300, 150, 336, 238, 312],
    [88, 200, 150, 232, 212, 212],
    [112, 115, 150, 140, 188, 128],
  ];
  const BULB_COLORS = ['#ff4d6d', '#ffd166', '#4cc9f0', '#80ed99', '#f7a1ff'];
  let bulbIdx = 0;
  GARLANDS.forEach(([x1, y1, cx, cy, x2, y2]) => {
    mk('path', { d: `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`, class: 'wire' }, lightsLayer);
    const n = Math.round((x2 - x1) / 16);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2;
      const y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2;
      const c = BULB_COLORS[bulbIdx % BULB_COLORS.length];
      mk('circle', {
        cx: x.toFixed(1), cy: (y + 2).toFixed(1), r: 3.2, class: 'bulb',
        style: `--c:${c};animation-delay:${((bulbIdx * 0.37) % 1.4).toFixed(2)}s`,
      }, lightsLayer);
      bulbIdx++;
    }
  });

  // 星
  {
    const rays = mk('g', { class: 'rays' }, starG);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      mk('line', {
        x1: 150 + 28 * Math.cos(a), y1: 34 + 28 * Math.sin(a),
        x2: 150 + 37 * Math.cos(a), y2: 34 + 37 * Math.sin(a),
      }, rays);
    }
    mk('circle', { cx: 150, cy: 34, r: 28, fill: 'transparent' }, starG);
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 9.5 : 22;
      pts.push(`${(150 + r * Math.cos(a)).toFixed(1)},${(34 + r * Math.sin(a)).toFixed(1)}`);
    }
    mk('polygon', { points: pts.join(' '), class: 'shape' }, starG);
  }

  // プレゼント
  const PRESENTS = [
    { x: 50, y: 366, w: 58, h: 46, c: '#d62839', r: '#ffd166' },
    { x: 190, y: 372, w: 52, h: 40, c: '#2a6fdb', r: '#f1f1f1' },
    { x: 110, y: 388, w: 40, h: 30, c: '#7b2cbf', r: '#80ed99' },
  ];
  PRESENTS.forEach((p) => {
    const g = mk('g', { class: 'present', tabindex: 0, role: 'button', 'aria-label': 'プレゼントを開ける' }, presentsG);
    mk('rect', { x: p.x, y: p.y + 9, width: p.w, height: p.h - 9, rx: 3, fill: p.c }, g);
    mk('rect', { x: p.x + p.w / 2 - 4, y: p.y + 9, width: 8, height: p.h - 9, fill: p.r }, g);
    const lid = mk('g', { class: 'lid' }, g);
    mk('rect', { x: p.x - 3, y: p.y, width: p.w + 6, height: 11, rx: 2, fill: p.c, stroke: 'rgba(0,0,0,.25)' }, lid);
    mk('rect', { x: p.x + p.w / 2 - 4, y: p.y, width: 8, height: 11, fill: p.r }, lid);
    mk('ellipse', { cx: p.x + p.w / 2 - 7, cy: p.y - 4, rx: 8, ry: 5, fill: 'none', stroke: p.r, 'stroke-width': 3 }, lid);
    mk('ellipse', { cx: p.x + p.w / 2 + 7, cy: p.y - 4, rx: 8, ry: 5, fill: 'none', stroke: p.r, 'stroke-width': 3 }, lid);
  });

  // ---------- パレット ----------
  const palette = $('#palette');
  [...TYPES, { id: 'erase', label: 'はずす', ch: '✂️' }].forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool';
    b.dataset.tool = t.id;
    b.title = t.label;
    b.setAttribute('aria-label', t.label);
    b.setAttribute('aria-pressed', String(t.id === tool));
    if (t.ball) {
      const s = document.createElement('span');
      s.className = `swatch ${t.id}`;
      b.appendChild(s);
    } else {
      b.textContent = t.ch;
    }
    b.addEventListener('click', () => {
      tool = t.id;
      palette.querySelectorAll('.tool').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      chime(0.06);
    });
    palette.appendChild(b);
  });

  // ---------- 飾り ----------
  function pointInTri(px, py, ax, ay, bx, by, cx, cy) {
    const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
    const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
    const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
    const neg = d1 < 0 || d2 < 0 || d3 < 0;
    const pos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(neg && pos);
  }
  const inTree = (x, y) => TRIS.some((t) => pointInTri(x, y, ...t));

  function toSvg(e) {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  function drawOrn(o, pop, delay = 0) {
    const type = TYPES.find((t) => t.id === o.t) || TYPES[0];
    const g = mk('g', { class: 'orn' + (pop ? ' pop' : ''), transform: `translate(${o.x} ${o.y})` });
    mk('circle', { r: 15, fill: 'transparent' }, g); // 指で掴みやすいように判定を広げる
    const inner = mk('g', { class: 'orn-inner' }, g);
    if (delay) inner.style.animationDelay = `${delay}ms`;
    if (type.ball) {
      mk('rect', { x: -2.5, y: -12, width: 5, height: 4, rx: 1, fill: '#d4d4d4' }, inner);
      mk('circle', { r: 9, fill: `url(#${type.ball})` }, inner);
      mk('circle', { cx: -3, cy: -3, r: 2.4, fill: '#fff', opacity: 0.55 }, inner);
    } else {
      const t = mk('text', { 'font-size': 19, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, inner);
      t.textContent = type.ch;
    }
    if (pop) inner.addEventListener('animationend', () => g.classList.remove('pop'), { once: true });
    ornLayer.appendChild(g);
    o.el = g;
    return o;
  }

  function addOrn(t, x, y) {
    if (state.orns.length >= MAX_ORN) {
      toast('これ以上は枝が重くて折れちゃう…🌲');
      return;
    }
    state.orns.push(drawOrn({ t, x, y }, true));
    chime();
    buzz();
    afterChange();
  }

  function removeOrn(o) {
    state.orns = state.orns.filter((x) => x !== o);
    o.el.classList.remove('pop');
    o.el.classList.add('fall');
    setTimeout(() => o.el.remove(), 650);
    bell(392, 0, 0.06);
    afterChange();
  }

  function afterChange() {
    $('#count').textContent = state.orns.length;
    save();
    checkPerfect();
  }

  // ---------- ポインタ操作 ----------
  let drag = null;
  svg.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    if (e.target.closest('#star')) return toggleStar();
    const present = e.target.closest('.present');
    if (present) return openPresent(present);

    const p = toSvg(e);
    const ornEl = e.target.closest('.orn');
    if (ornEl) {
      const o = state.orns.find((x) => x.el === ornEl);
      if (!o) return;
      if (tool === 'erase') return removeOrn(o);
      drag = { o, dx: o.x - p.x, dy: o.y - p.y, moved: false };
      svg.setPointerCapture(e.pointerId);
      ornEl.classList.add('dragging');
      ornLayer.appendChild(ornEl); // 最前面へ
      return;
    }
    if (tool === 'erase') return;
    if (inTree(p.x, p.y)) addOrn(tool, p.x, p.y);
    else toast('ツリーの緑のところをタップして飾ってね 🎄');
  });

  svg.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = toSvg(e);
    const x = clamp(p.x + drag.dx, -20, 320);
    const y = clamp(p.y + drag.dy, -20, 450);
    if (Math.hypot(x - drag.o.x, y - drag.o.y) > 0.5) drag.moved = true;
    drag.o.x = x;
    drag.o.y = y;
    drag.o.el.setAttribute('transform', `translate(${x} ${y})`);
  });

  function endDrag() {
    if (!drag) return;
    const { o, moved } = drag;
    drag = null;
    o.el.classList.remove('dragging');
    if (!inTree(o.x, o.y)) {
      removeOrn(o);
      toast('飾りをはずしました');
      return;
    }
    chime(moved ? 0.08 : 0.12);
    if (!moved) {
      o.el.classList.remove('wiggle');
      void o.el.getBBox();
      o.el.classList.add('wiggle');
      setTimeout(() => o.el.classList.remove('wiggle'), 700);
    }
    afterChange();
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  // キーボード操作（星・プレゼント）
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target === starG) { e.preventDefault(); toggleStar(); }
    else if (e.target.classList.contains('present')) { e.preventDefault(); openPresent(e.target); }
  });

  // ---------- 星・ライト ----------
  function setStar(on) {
    state.star = on;
    starG.classList.toggle('lit', on);
    if (on) $('#starHint').classList.add('hide');
  }
  function toggleStar() {
    setStar(!state.star);
    if (state.star) {
      fanfare();
      buzz([15, 40, 15]);
      const r = starG.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2, 40, ['#ffd84d', '#fff3b0', '#ffffff']);
    } else {
      bell(330, 0, 0.06);
    }
    save();
    checkPerfect();
  }

  function setLights(on) {
    state.lights = on;
    svg.classList.toggle('lights-on', on);
    $('#btnLights').classList.toggle('on', on);
    $('#btnLights').setAttribute('aria-pressed', String(on));
  }
  $('#btnLights').addEventListener('click', () => {
    setLights(!state.lights);
    if (state.lights) [0, 1, 2, 3, 4].forEach((i) => bell(SCALE[(i * 2) % SCALE.length] * 2, i * 0.07, 0.05));
    save();
    checkPerfect();
  });

  // ---------- プレゼント & モーダル ----------
  function openPresent(g) {
    if (g.classList.contains('open')) return;
    g.classList.add('open');
    fanfare();
    const r = g.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top, 50);
    const [emoji, luck, text] = pick(FORTUNES);
    setTimeout(() => showModal(emoji, `クリスマスおみくじ：${luck}`, text, () => g.classList.remove('open')), 500);
  }

  const modal = $('#modal');
  let onModalClose = null;
  function showModal(emoji, title, text, onClose) {
    $('#mEmoji').textContent = emoji;
    $('#mTitle').textContent = title;
    $('#mText').textContent = text;
    onModalClose = onClose;
    modal.hidden = false;
    $('#mClose').focus();
  }
  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    if (onModalClose) onModalClose();
    onModalClose = null;
  }
  $('#mClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  function checkPerfect() {
    if (state.perfect || state.orns.length < 15 || !state.star || !state.lights) return;
    state.perfect = true;
    save();
    setTimeout(() => {
      fanfare();
      confetti(innerWidth / 2, innerHeight / 3, 120);
      showModal('🌟', 'パーフェクトツリー完成！', '星もライトも飾りもばっちり。最高のツリーができました！「🔗 シェア」で友だちに見せよう。');
    }, 600);
  }

  // ---------- トースト / 紙吹雪 ----------
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  const CONF_COLORS = ['#e63946', '#ffd166', '#2a9d8f', '#4cc9f0', '#ffffff', '#80ed99'];
  function confetti(x, y, n = 40, colors = CONF_COLORS) {
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      const a = rand(0, Math.PI * 2);
      const d = rand(40, 160);
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      s.style.background = pick(colors);
      s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * d + 80}px`);
      s.style.setProperty('--rot', `${rand(-720, 720)}deg`);
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
  }

  // ---------- 保存・シェア ----------
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        orns: state.orns.map((o) => [o.t, Math.round(o.x), Math.round(o.y)]),
        star: state.star, lights: state.lights, santa: state.santa, perfect: state.perfect,
      }));
    } catch { /* プライベートモードなど */ }
  }
  function loadLocal() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!d) return null;
      return {
        orns: (d.orns || []).filter((a) => TYPES.some((t) => t.id === a[0])).map(([t, x, y]) => ({ t, x, y })),
        star: !!d.star, lights: !!d.lights, santa: d.santa | 0, perfect: !!d.perfect,
      };
    } catch { return null; }
  }
  function encode() {
    const d = state.orns.map((o) => `${TYPES.findIndex((t) => t.id === o.t)}.${Math.round(o.x)}.${Math.round(o.y)}`).join('_');
    return `d=${d}&s=${+state.star}&l=${+state.lights}`;
  }
  function decode(hash) {
    const p = new URLSearchParams(hash.replace(/^#/, ''));
    const d = p.get('d');
    if (d === null) return null;
    const orns = d
      ? d.split('_').map((s) => {
          const [i, x, y] = s.split('.').map(Number);
          const t = TYPES[i];
          return t && Number.isFinite(x) && Number.isFinite(y) && inTree(x, y) ? { t: t.id, x, y } : null;
        }).filter(Boolean).slice(0, MAX_ORN)
      : [];
    return { orns, star: p.get('s') === '1', lights: p.get('l') === '1' };
  }

  $('#btnShare').addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#${encode()}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'わたしのクリスマスツリー', text: 'ツリーを飾ったよ🎄', url });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('リンクをコピーしました 🎁 友だちに送ってね');
    } catch {
      window.prompt('このリンクをコピーしてね', url);
    }
  });

  $('#btnReset').addEventListener('click', () => {
    if (!state.orns.length && !state.star && !state.lights) return toast('もうまっさらです ✨');
    if (!confirm('ツリーの飾りを全部はずしますか？')) return;
    [...state.orns].forEach((o, i) => setTimeout(() => removeOrn(o), i * 15));
    setStar(false);
    setLights(false);
    state.perfect = false;
    $('#starHint').classList.remove('hide');
    save();
  });

  function updateSoundBtn() {
    $('#btnSound').textContent = muted ? '🔇' : '🔊';
    $('#btnSound').setAttribute('aria-pressed', String(!muted));
  }
  $('#btnSound').addEventListener('click', () => {
    muted = !muted;
    localStorage.setItem('xmas-muted', muted ? '1' : '0');
    updateSoundBtn();
    chime();
  });

  // ---------- 空飛ぶソリ ----------
  const sleigh = $('#sleigh');
  function launchSleigh() {
    sleigh.classList.remove('flying', 'caught');
    sleigh.style.top = `${rand(6, 24)}vh`;
    sleigh.hidden = false;
    void sleigh.offsetWidth;
    sleigh.classList.add('flying');
  }
  sleigh.addEventListener('animationend', (e) => {
    if (e.target !== sleigh) return;
    sleigh.hidden = true;
    sleigh.classList.remove('flying');
    setTimeout(launchSleigh, rand(18000, 40000));
  });
  sleigh.addEventListener('pointerdown', (e) => {
    if (sleigh.classList.contains('caught')) return;
    sleigh.classList.add('caught');
    state.santa++;
    buzz([20, 50, 20, 50, 40]);
    $('#santaCount').textContent = state.santa;
    save();
    fanfare();
    confetti(e.clientX, e.clientY, 60);
    toast(state.santa === 1 ? 'サンタさんを見つけた！🎅 また飛んでくるかも…' : `サンタさんをキャッチ！🎅 ${state.santa}回目`);
  });
  setTimeout(launchSleigh, 12000);

  // ---------- カウントダウン ----------
  function tick() {
    const now = new Date();
    const m = now.getMonth();
    const d = now.getDate();
    const el = $('#countdown');
    if (m === 11 && d === 25) {
      el.textContent = '🎅 メリークリスマス！すてきな一日を 🎄';
      return;
    }
    let target = new Date(now.getFullYear(), 11, 25);
    if (now > target) target = new Date(now.getFullYear() + 1, 11, 25);
    const diff = target - now;
    const days = Math.floor(diff / 864e5);
    const h = Math.floor(diff / 36e5) % 24;
    const mi = Math.floor(diff / 6e4) % 60;
    const s = Math.floor(diff / 1e3) % 60;
    const hms = `${h}時間${String(mi).padStart(2, '0')}分${String(s).padStart(2, '0')}秒`;
    el.textContent = m === 11 && d === 24
      ? `🌙 今夜はクリスマスイブ！ あと ${hms}`
      : `クリスマスまで あと ${days}日 ${hms}`;
  }
  tick();
  setInterval(tick, 1000);

  // ---------- 雪 ----------
  const cv = $('#snow');
  const cx = cv.getContext('2d');
  const COL = 6;
  let W = 0, H = 0, ground = new Float32Array(0), flakes = [];
  let wind = 0, targetWind = 0, lastX = null;

  function newFlake(x, y, burst = false) {
    const r = rand(1, 3.4);
    return {
      x, y, r,
      vy: rand(0.4, 1) * (r / 2 + 0.5),
      vx: burst ? rand(-3, 3) : 0,
      ph: rand(0, Math.PI * 2),
      burst,
    };
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const old = ground;
    ground = new Float32Array(Math.ceil(W / COL) + 2);
    ground.set(old.subarray(0, Math.min(old.length, ground.length)));
    const target = Math.round(Math.min(260, (W * H) / 5500));
    const normal = flakes.filter((f) => !f.burst);
    while (normal.length < target) normal.push(newFlake(rand(0, W), rand(-H, H)));
    flakes = normal.slice(0, target).concat(flakes.filter((f) => f.burst));
  }

  function frame() {
    wind += (targetWind - wind) * 0.03;
    targetWind *= 0.96;
    const maxG = Math.min(70, H * 0.08);

    cx.clearRect(0, 0, W, H);
    cx.fillStyle = 'rgba(255,255,255,.88)';
    cx.beginPath();
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.ph += 0.02;
      f.x += f.vx + wind * (f.r / 2) + Math.sin(f.ph) * 0.35;
      f.vx *= 0.97;
      f.y += f.vy;
      if (f.x < -10) f.x += W + 20;
      else if (f.x > W + 10) f.x -= W + 20;
      const ci = clamp((f.x / COL) | 0, 0, ground.length - 1);
      if (f.y > H - ground[ci]) {
        if (ground[ci] < maxG) ground[ci] += f.r * 1.5;
        if (f.burst) { flakes.splice(i, 1); continue; }
        f.x = rand(0, W);
        f.y = rand(-40, -5);
        continue;
      }
      cx.moveTo(f.x + f.r, f.y);
      cx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    }
    cx.fill();

    // 積もった雪（なめらかにしつつ、少しずつ溶ける）
    for (let i = 1; i < ground.length - 1; i++) {
      ground[i] += (ground[i - 1] + ground[i + 1] - 2 * ground[i]) * 0.08;
      ground[i] = Math.max(0, ground[i] - 0.0015);
    }
    cx.fillStyle = 'rgba(240,246,255,.92)';
    cx.beginPath();
    cx.moveTo(0, H);
    for (let i = 0; i < ground.length; i++) cx.lineTo(i * COL, H - ground[i]);
    cx.lineTo(W, H);
    cx.closePath();
    cx.fill();

    requestAnimationFrame(frame);
  }

  // 「星をタップ」の吹き出しを、実際の星の右横に合わせる
  function placeStarHint() {
    const hint = $('#starHint');
    const stage = hint.parentElement.getBoundingClientRect();
    const star = starG.getBoundingClientRect();
    hint.style.left = `${star.right - stage.left - 4}px`;
    hint.style.top = `${star.top - stage.top + star.height / 2 - 12}px`;
  }
  addEventListener('resize', () => { resize(); placeStarHint(); });
  addEventListener('pointermove', (e) => {
    if (lastX !== null) targetWind = clamp(targetWind + (e.clientX - lastX) * 0.05, -5, 5);
    lastX = e.clientX;
  });
  // 夜空をタップすると雪がはじける
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, svg, .modal, .sleigh, .panel')) return;
    for (let i = 0; i < 36; i++) {
      const f = newFlake(e.clientX, e.clientY, true);
      f.vy = rand(-1.5, 1.5);
      flakes.push(f);
    }
    if (flakes.length > 900) flakes.splice(0, flakes.length - 900);
    bell(pick(SCALE) * 2, 0, 0.04);
  });

  // ---------- 起動 ----------
  function apply(d, animate) {
    ornLayer.textContent = '';
    state.orns = d.orns.map((o, i) => drawOrn({ ...o }, animate, animate ? i * 25 : 0));
    setStar(!!d.star);
    setLights(!!d.lights);
    if (d.santa !== undefined) state.santa = d.santa;
    if (d.perfect !== undefined) state.perfect = d.perfect;
    $('#count').textContent = state.orns.length;
    $('#santaCount').textContent = state.santa;
  }

  const local = loadLocal();
  const shared = location.hash ? decode(location.hash) : null;
  if (shared) {
    apply({ ...shared, santa: local ? local.santa : 0, perfect: false }, true);
    history.replaceState(null, '', location.pathname + location.search);
    save();
    setTimeout(() => toast('シェアされたツリーです！自由にアレンジしてね 🎄'), 600);
  } else if (local) {
    apply(local, true);
  }
  if (!shared && !local && matchMedia('(max-width: 700px)').matches) {
    setTimeout(() => toast('下から飾りを選んで、ツリーをタップ！🎄'), 800);
  }
  updateSoundBtn();
  resize();
  placeStarHint();
  requestAnimationFrame(frame);
})();
