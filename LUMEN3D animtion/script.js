(function () {
  'use strict';

  /* ---------- Light themes: off, gold, emerald, copper, pearl ---------- */
  var themes = [null, [212,164,55], [26,188,134], [214,134,98], [226,226,214]];
  var idx = 0;
  var root = document.documentElement;
  var body = document.body;

  var svg  = document.getElementById('lamp');
  var knob = document.getElementById('knob');
  var cord = document.getElementById('cord');
  var knobParts = ['hit', 'halo', 'bead', 'dot'].map(function (id) { return document.getElementById(id); });
  var card = document.getElementById('card');

  var color = themes[1];      // used by the dust particles
  var level = 0;              // 0 = lamp off, 1 = lamp on (eased)

  function setTheme() {
    var t = themes[idx];
    body.classList.toggle('on', !!t);
    if (t) { root.style.setProperty('--rgb', t.join(',')); color = t; }
  }

  /* ---------- Click sound (Web Audio) ---------- */
  var ac;
  function clickSound() {
    try {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      ac = ac || new A();
      var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
      o.type = 'square';
      o.frequency.setValueAtTime(140, n);
      o.frequency.exponentialRampToValueAtTime(60, n + 0.05);
      g.gain.setValueAtTime(0.06, n);
      g.gain.exponentialRampToValueAtTime(0.001, n + 0.07);
      o.connect(g); g.connect(ac.destination);
      o.start(n); o.stop(n + 0.08);
    } catch (e) {}
  }

  /* ---------- Cord: drag, release, spring back ---------- */
  var d = 0, v = 0, raf = 0, dragging = false, startY = 0, moved = 0;

  function draw() {
    var y = 246 + d;
    cord.setAttribute('d', 'M176 138 L176 ' + (y - 8));
    knobParts.forEach(function (c) { c.setAttribute('cy', y); });
  }

  function spring() {
    cancelAnimationFrame(raf);
    (function step() {
      v += -0.22 * d - 0.14 * v;
      d += v;
      draw();
      if (Math.abs(d) > 0.2 || Math.abs(v) > 0.2) raf = requestAnimationFrame(step);
      else { d = 0; v = 0; draw(); }
    })();
  }

  function trigger() {
    idx = (idx + 1) % themes.length;
    setTheme();
    clickSound();
    // on phones the card sits below the lamp, so bring it into view
    if (idx === 1 && window.innerWidth < 900) {
      setTimeout(function () { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 500);
    }
  }

  function start(y, id) {
    dragging = true; startY = y; moved = 0;
    cancelAnimationFrame(raf);
    if (id !== undefined) { try { knob.setPointerCapture(id); } catch (e) {} }
  }
  function move(y) {
    if (!dragging) return;
    var s = svg.getBoundingClientRect().width / 300;
    var raw = (y - startY) / s;
    moved = Math.max(moved, Math.abs(raw));
    d = Math.max(0, Math.min(70, raw > 40 ? 40 + (raw - 40) * 0.4 : raw));
    draw();
  }
  function release() {
    if (!dragging) return;
    dragging = false;
    if (d > 22 || moved < 4) trigger();     // a pull or a simple tap both work
    if (moved < 4) d = 16;                  // small bounce for a tap
    v = 0; spring();
  }

  knob.addEventListener('pointerdown',  function (e) { start(e.clientY, e.pointerId); });
  knob.addEventListener('pointermove',  function (e) { move(e.clientY); });
  knob.addEventListener('pointerup',    release);
  knob.addEventListener('pointercancel', release);

  // Phones: stop the page from scrolling while the cord is being pulled
  ['touchstart', 'touchmove'].forEach(function (n) {
    knob.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false });
  });

  knob.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); trigger(); d = 40; v = 0; spring();
    }
  });

  /* ---------- Login / Sign Up tabs ---------- */
  var mode = 'in';
  var tabsBox = document.getElementById('tabs');
  var tabs = tabsBox.querySelectorAll('.tab');
  var copy = {
    in: ['Welcome', 'Log in to continue to your account', 'Log In'],
    up: ['Sign Up', 'Create an account to get started', 'Create Account']
  };
  var toast = document.getElementById('toast');

  function moveIndicator() {
    var sel = tabsBox.querySelector('[aria-selected="true"]');
    tabsBox.style.setProperty('--l', sel.offsetLeft + 'px');
    tabsBox.style.setProperty('--w', sel.offsetWidth + 'px');
  }
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      mode = b.dataset.m;
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      document.getElementById('title').textContent = copy[mode][0];
      document.getElementById('sub').textContent   = copy[mode][1];
      document.getElementById('go').textContent    = copy[mode][2];
      document.getElementById('ng').hidden = (mode === 'in');
      document.getElementById('fg').style.visibility = (mode === 'in') ? 'visible' : 'hidden';
      toast.textContent = '';
      moveIndicator();
    });
  });

  /* ---------- Form ---------- */
  var pass = document.getElementById('p');
  document.getElementById('eye').addEventListener('click', function () {
    var show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    this.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
  document.getElementById('fg').addEventListener('click', function (e) { e.preventDefault(); });

  document.getElementById('go').addEventListener('click', function () {
    var name  = document.getElementById('n').value.trim();
    var email = document.getElementById('u').value.trim();
    if (!email || !pass.value || (mode === 'up' && !name)) {
      toast.textContent = mode === 'up' ? 'Enter your name, email and password.' : 'Enter your email and password.';
      return;
    }
    toast.textContent = mode === 'in' ? 'Logged in' : 'Account created';
    // TODO: send name / email / password to your backend here
  });

  /* ---------- Floating dust ---------- */
  var cv = document.getElementById('dust'), cx = cv.getContext('2d');
  var W = 0, H = 0, dots = [];
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    var r = window.devicePixelRatio || 1;
    W = innerWidth; H = innerHeight;
    cv.width = W * r; cv.height = H * r;
    cx.setTransform(r, 0, 0, r, 0, 0);
  }
  function seed() {
    dots = [];
    for (var i = 0; i < 46; i++) {
      dots.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + 0.4,
                  vx: (Math.random() - 0.5) * 0.12, vy: -Math.random() * 0.18 - 0.03, a: Math.random() * 0.5 + 0.15 });
    }
  }
  function tick() {
    level += ((themes[idx] ? 1 : 0) - level) * 0.04;
    cx.clearRect(0, 0, W, H);
    dots.forEach(function (p) {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; }
      if (p.x < -4) p.x = W + 4; else if (p.x > W + 4) p.x = -4;
      cx.fillStyle = 'rgba(' + color.join(',') + ',' + (p.a * (0.25 + 0.75 * level)).toFixed(3) + ')';
      cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.2832); cx.fill();
    });
    if (!still) requestAnimationFrame(tick);
  }
  window.addEventListener('resize', function () { resize(); moveIndicator(); });

  /* ---------- Init ---------- */
  resize(); seed(); tick();
  setTheme(); draw(); moveIndicator();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
})();