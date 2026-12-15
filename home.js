// Dylan Zhang — homepage interactions.
// Everything here is an enhancement: the page is complete without it.
(function () {
  'use strict';

  var doc = document.documentElement;
  var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener: function () {} }; };
  var reduceMotion = mq('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // ---------------------------------------------------------------- reveal on scroll
  var revealEls = $$('.reveal');
  function revealAll() { revealEls.forEach(function (el) { el.classList.add('in'); }); }
  // home.css shows every .reveal after 3 s unless html.js-ready is set (failsafe for a
  // script that never runs). If this script arrives that late, keep everything visible.
  var late = window.performance && performance.now && performance.now() > 2500;
  try {
    if (late) {
      revealAll();
    } else if (hasIO && !reduceMotion) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      revealEls.forEach(function (el) { io.observe(el); });
    } else {
      revealAll();
    }
  } catch (err) {
    revealAll();
  }
  doc.classList.add('js-ready');
  // Keyboard focus never lands on hidden content: reveal the whole section at once.
  document.addEventListener('focusin', function (e) {
    var t = e.target, sec = t && t.closest && t.closest('.section, .hero, .footer');
    if (!sec) return;
    $$('.reveal:not(.in)', sec).forEach(function (el) {
      el.classList.add('in-now', 'in');
      void el.offsetWidth;            // apply the end state with no transition...
      el.classList.toggle('in-now', false);  // ...then hand hover transitions back
    });
  });

  // ---------------------------------------------------------------- nav: scrolled state + progress fallback
  var nav = document.getElementById('nav');
  var progressFallback = !(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()'));
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var y = window.scrollY || window.pageYOffset;
      if (nav) nav.classList.toggle('is-scrolled', y > 12);
      if (progressFallback && nav) {
        var max = doc.scrollHeight - window.innerHeight;
        nav.style.setProperty('--progress', max > 0 ? Math.min(1, y / max).toFixed(4) : '0');
      }
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------------------------------------------------------------- nav: active section
  var navLinks = $$('.nav-links a[href^="#"], .menu-links a[href^="#"]');
  var sections = [];
  navLinks.forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    var sec = id && document.getElementById(id);
    if (sec && sections.indexOf(sec) === -1) sections.push(sec);
  });
  // Sections with no nav link (hero, research demos) clear the highlight instead of leaving a stale one.
  $$('#top, main > section[id]').forEach(function (sec) {
    if (sections.indexOf(sec) === -1) sections.push(sec);
  });
  function setActive(id) {
    navLinks.forEach(function (a) {
      var on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }
  if (hasIO && sections.length) {
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { navObs.observe(s); });
  }

  // ---------------------------------------------------------------- theme toggle
  var themeBtn = document.querySelector('.theme-toggle');
  var darkMQ = mq('(prefers-color-scheme: dark)');
  function currentTheme() {
    var t = doc.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return darkMQ.matches ? 'dark' : 'light';
  }
  function syncThemeButton() {
    if (!themeBtn) return;
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    themeBtn.setAttribute('aria-label', 'Switch to ' + next + ' theme');
    themeBtn.setAttribute('title', 'Switch to ' + next + ' theme');
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      doc.setAttribute('data-theme', next);
      try { localStorage.setItem('dz-theme', next); } catch (e) { /* storage unavailable: theme still applies for this visit */ }
      syncThemeButton();
    });
    if (darkMQ.addEventListener) darkMQ.addEventListener('change', syncThemeButton);
    syncThemeButton();
  }

  // ---------------------------------------------------------------- mobile menu
  var menuBtn = document.querySelector('.menu-btn');
  var menu = document.getElementById('site-menu');
  var menuLabel = menuBtn && menuBtn.querySelector('.menu-btn-label');
  function menuOpen() { return menu && menu.classList.contains('is-open'); }
  // While the sheet is open, everything it covers (and the skip link) is inert: out of the
  // tab order and hidden from screen-reader swipe navigation. The bar above it stays live.
  var brand = document.querySelector('.nav .brand');
  var covered = $$('.skip-link, .nav-links, #top, #main, #contact');
  function setMenu(open, restoreFocus, focusFirst) {
    if (!menu || !menuBtn) return;
    menu.classList.toggle('is-open', open);
    doc.classList.toggle('menu-open', open);
    covered.forEach(function (el) {
      el.inert = open;
      if (open) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden');
    });
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (menuLabel) menuLabel.textContent = open ? 'Close' : 'Menu';
    if (open && focusFirst) {
      var first = menu.querySelector('a');
      if (first) window.setTimeout(function () { first.focus({ preventScroll: true }); }, 60);
    } else if (!open && restoreFocus) {
      menuBtn.focus({ preventScroll: true });
    }
  }
  if (menuBtn && menu) {
    // Move focus into the sheet only for keyboard activation (click detail 0),
    // so touch users don't get a focus ring on the first link.
    menuBtn.addEventListener('click', function (e) { setMenu(!menuOpen(), true, e.detail === 0); });
    $$('a', menu).concat(brand ? [brand] : []).forEach(function (a) {
      a.addEventListener('click', function () { if (menuOpen()) setMenu(false, false); });
    });
    document.addEventListener('keydown', function (e) {
      if (!menuOpen()) return;
      if (e.key === 'Escape') { e.preventDefault(); setMenu(false, true); return; }
      if (e.key === 'Tab') {
        // Keep focus inside the open sheet plus the bar above it (brand, theme toggle, menu button):
        // the page behind is covered and scroll-locked, so tabbing into it would be invisible.
        var focusables = [brand, themeBtn, menuBtn].filter(Boolean).concat($$('a', menu));
        var i = focusables.indexOf(document.activeElement);
        // Opened by mouse/touch in a browser that doesn't focus clicked buttons (Safari):
        // focus is on <body>, so enter the cycle at its start (or end with Shift).
        if (i === -1) { e.preventDefault(); focusables[e.shiftKey ? focusables.length - 1 : 0].focus(); return; }
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); focusables[focusables.length - 1].focus(); }
        else if (!e.shiftKey && i === focusables.length - 1) { e.preventDefault(); focusables[0].focus(); }
      }
    });
    var wide = mq('(min-width: 921px)');
    var closeIfWide = function () { if (wide.matches && menuOpen()) setMenu(false, false); };
    if (wide.addEventListener) wide.addEventListener('change', closeIfWide);
  }

  // ---------------------------------------------------------------- portrait fallback
  // The inline onerror handles a missing photo; this covers an error that fired before
  // the attribute could run (e.g. cached 404s).
  var portrait = document.querySelector('.portrait');
  var photo = portrait && portrait.querySelector('img');
  if (photo) {
    var markMissing = function () { portrait.classList.add('no-photo'); };
    if (photo.complete && photo.naturalWidth === 0) markMissing();
    photo.addEventListener('error', markMissing);
    photo.addEventListener('load', function () { if (photo.naturalWidth > 0) portrait.classList.remove('no-photo'); });
  }

  // ---------------------------------------------------------------- click-to-spin / fly / return portrait
  // Interaction inspired by Haojin Wang's portrait:
  // https://github.com/haojinw0027/haojinw0027.github.io/commit/fa6955933505d4e24890f78d29eba70421ef0159
  (function () {
    var button = portrait && portrait.querySelector('button.portrait-frame');
    var slot = portrait && portrait.querySelector('.portrait-slot');
    if (!button || !slot || !photo) return;
    var motion = mq('(prefers-reduced-motion: reduce)');
    var state = 'idle', frame = null, previousTime = null;
    var x = 0, y = 0, width = 0, height = 0, angle = 0;
    var vx = 0, vy = 0, home = null;
    var spinSpeed = 150, travelSpeed = 95, returnTime = 900;

    function setState(next) {
      state = next;
      button.dataset.motion = next;
      portrait.dataset.motion = next;   // drives the hand-written hint next to the portrait
      var action = next === 'idle' ? 'Spin Dylan’s portrait' : next === 'spin'
        ? 'Let Dylan’s portrait fly' : 'Return Dylan’s portrait home';
      button.setAttribute('aria-label', action);
      button.setAttribute('title', next === 'idle' ? 'Click to spin' : next === 'spin'
        ? 'Click to fly · Esc to stop' : 'Click to return · Esc to stop');
      button.setAttribute('aria-pressed', next === 'idle' ? 'false' : 'true');
    }
    function stopFrame() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      previousTime = null;
    }
    function land() {
      var focused = document.activeElement === button;
      stopFrame();
      slot.appendChild(button);
      button.classList.remove('is-floating');
      ['width', 'height', 'transform'].forEach(function (key) { button.style.removeProperty(key); });
      angle = 0;
      home = null;
      setState('idle');
      if (focused) button.focus({ preventScroll: true });
    }
    function syncAvailable() {
      if (motion.matches || photo.naturalWidth === 0) land();
      button.disabled = motion.matches || photo.naturalWidth === 0;
      portrait.classList.toggle('can-play', !button.disabled);
      if (motion.matches) button.title = 'Portrait animation is off with reduced motion';
      else setState(state);
    }
    function render() {
      button.style.transform = 'translate3d(' + (x - width / 2) + 'px,' +
        (y - height / 2) + 'px,0) rotate(' + angle + 'deg)';
    }
    function radius() { return Math.hypot(width, height) / 2 + 6; }
    function confine() {
      var edge = radius();
      x = Math.max(edge, Math.min(innerWidth - edge, x));
      y = Math.max(edge, Math.min(innerHeight - edge, y));
    }
    function lift() {
      var rect = slot.getBoundingClientRect();
      // Leave space for the corners of the rotating arch, even in a short viewport.
      var scale = Math.min(1, (Math.min(innerWidth, innerHeight) - 16) / Math.hypot(rect.width, rect.height));
      width = rect.width * scale;
      height = rect.height * scale;
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
      var focused = document.activeElement === button;
      document.body.appendChild(button);
      button.classList.add('is-floating');
      button.style.width = width + 'px';
      button.style.height = height + 'px';
      confine();
      render();
      if (focused) button.focus({ preventScroll: true });
    }
    function startFrame() {
      if (frame === null && state !== 'idle' && !document.hidden) {
        previousTime = null;
        frame = requestAnimationFrame(tick);
      }
    }
    function tick(now) {
      frame = null;
      var elapsed = previousTime === null ? 0 : Math.min(now - previousTime, 50);
      previousTime = now;
      if (state === 'return') {
        home.elapsed += elapsed;
        var progress = Math.min(home.elapsed / returnTime, 1);
        var ease = 1 - Math.pow(1 - progress, 3);
        var rect = slot.getBoundingClientRect();
        x = home.x + (rect.left + rect.width / 2 - home.x) * ease;
        y = home.y + (rect.top + rect.height / 2 - home.y) * ease;
        angle = home.angle + (home.endAngle - home.angle) * ease;
        if (progress === 1) { land(); return; }
      } else {
        angle += spinSpeed * elapsed / 1000;
        if (state === 'fly') {
          x += vx * elapsed / 1000;
          y += vy * elapsed / 1000;
          var edge = radius();
          var bounceX = (x <= edge && vx < 0) || (x >= innerWidth - edge && vx > 0);
          var bounceY = (y <= edge && vy < 0) || (y >= innerHeight - edge && vy > 0);
          if (bounceX) vx = -vx;
          if (bounceY) vy = -vy;
          if (bounceX || bounceY) {
            // Vary each rebound without ever pointing back through the wall.
            var direction = Math.atan2(vy, vx) + (Math.random() - .5) * .4;
            var nextX = Math.cos(direction) * travelSpeed;
            var nextY = Math.sin(direction) * travelSpeed;
            if (nextX * vx > 0 && nextY * vy > 0) { vx = nextX; vy = nextY; }
          }
          confine();
        }
      }
      render();
      if (state !== 'idle') frame = requestAnimationFrame(tick);
    }
    button.addEventListener('click', function () {
      if (motion.matches || button.disabled) return;
      if (state === 'idle') {
        lift();
        setState('spin');
      } else if (state === 'spin') {
        var direction = [.6, 2.5, 3.8, 5.7][Math.floor(Math.random() * 4)];
        vx = Math.cos(direction) * travelSpeed;
        vy = Math.sin(direction) * travelSpeed;
        setState('fly');
      } else if (state === 'fly') {
        home = { x: x, y: y, angle: angle, endAngle: Math.ceil(angle / 360) * 360, elapsed: 0 };
        setState('return');
      } else {
        land();
      }
      startFrame();
    });
    button.addEventListener('dragstart', function (event) { event.preventDefault(); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state !== 'idle') { event.preventDefault(); land(); }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopFrame(); else startFrame();
    });
    window.addEventListener('resize', function () { if (state !== 'idle') land(); });
    window.addEventListener('beforeprint', land);
    window.addEventListener('pagehide', land);
    if (menuBtn) menuBtn.addEventListener('click', function () { if (menuOpen()) land(); });
    if (motion.addEventListener) motion.addEventListener('change', syncAvailable);
    photo.addEventListener('load', syncAvailable);
    photo.addEventListener('error', syncAvailable);
    setState('idle');
    syncAvailable();
  })();

  // ---------------------------------------------------------------- loops run only while visible
  // Every looping animation (seal, status blips, causal graph, hero glow) pauses when it is
  // off-screen or the tab is hidden, so reading the page costs (almost) nothing.
  var loopers = [];
  function syncLoop(l) { l.el.classList.toggle(l.cls, !l.visible || document.hidden); }
  function watchLoop(el, cls) {
    if (!el) return;
    var l = { el: el, cls: cls, visible: true };
    loopers.push(l);
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        l.visible = entries[entries.length - 1].isIntersecting; syncLoop(l);
      }).observe(el);
    }
  }
  watchLoop(document.querySelector('.seal'), 'is-paused');
  watchLoop(document.querySelector('.cg'), 'is-paused');
  watchLoop(document.querySelector('.hero'), 'is-offscreen');
  $$('.blip').forEach(function (b) { watchLoop(b, 'is-paused'); });
  document.addEventListener('visibilitychange', function () { loopers.forEach(syncLoop); });

  // ---------------------------------------------------------------- pointer light on cards
  if (!reduceMotion && mq('(hover: hover)').matches) {
    $$('.story, .feature, .stat').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  // ---------------------------------------------------------------- news filter (JS only)
  var filter = document.querySelector('.news-filter');
  var newsItems = $$('.news-item[data-cat]');
  var nfStatus = document.querySelector('.nf-status');
  if (filter && newsItems.length) {
    var nfBtns = $$('.nf-btn', filter);
    var countFor = function (f) {
      return newsItems.filter(function (it) { return f === 'all' || it.getAttribute('data-cat') === f; }).length;
    };
    nfBtns.forEach(function (b) {
      var slot = b.querySelector('.nf-n');
      if (slot) slot.textContent = countFor(b.getAttribute('data-filter'));
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter');
        nfBtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var shown = 0;
        newsItems.forEach(function (it) {
          var show = f === 'all' || it.getAttribute('data-cat') === f;
          it.hidden = !show;
          if (show) { shown++; it.classList.add('in'); }
        });
        if (nfStatus) {
          nfStatus.textContent = f === 'all'
            ? 'Showing all ' + shown + ' news items'
            : 'Showing ' + shown + ' of ' + newsItems.length + ' news items: ' + b.firstChild.textContent.trim();
        }
      });
    });
    filter.hidden = false;
  }

  // ---------------------------------------------------------------- copy email (only where the clipboard API is allowed)
  var copyBtn = document.querySelector('.copy-btn');
  if (copyBtn && navigator.clipboard && window.isSecureContext) {
    var copyLabel = copyBtn.querySelector('.copy-label');
    var copyStatus = document.querySelector('.copy-status');
    var copyTimer = null;
    copyBtn.hidden = false;
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-copy') || '';
      navigator.clipboard.writeText(text).then(function () {
        copyBtn.classList.add('is-copied');
        if (copyLabel) copyLabel.textContent = 'Copied';
        if (copyStatus) copyStatus.textContent = 'Email address copied to clipboard';
        window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(function () {
          copyBtn.classList.remove('is-copied');
          if (copyLabel) copyLabel.textContent = 'Copy';
          if (copyStatus) copyStatus.textContent = '';
        }, 2200);
      }, function () {
        if (copyStatus) copyStatus.textContent = 'Could not copy. The address is ' + text;
      });
    });
  }

  // ---------------------------------------------------------------- research lottery
  // A floating tab deals one flashcard at random; no card repeats until all six have been seen.
  (function () {
    var tab = document.getElementById('lotto-tab'), box = document.getElementById('lotto');
    if (!tab || !box || typeof box.showModal !== 'function') { if (tab) tab.style.display = 'none'; return; }
    var V = '#7c3aed', G = '#0b8f66', R = '#d1495b', M = '#8a8296';
    var t = function (x, y, s, fill, w, anchor) { return '<text x="' + x + '" y="' + y + '" font-size="13" font-weight="' + (w || 600) + '" fill="' + (fill || 'currentColor') + '" text-anchor="' + (anchor || 'middle') + '">' + s + '</text>'; };
    var svg = function (inner) { return '<svg viewBox="0 0 480 150" role="presentation">' + inner + '</svg>'; };
    var dots = function (x0, n, fill) { var o = ''; for (var i = 0; i < n; i++) o += '<circle cx="' + (x0 + i * 26) + '" cy="70" r="9" fill="' + fill + '"/>'; return o; };
    var cards = [
      { name: 'OLIVE', emoji: '🫒', venue: 'Preprint, 2026 · project lead', url: '/olive/',
        line: 'No KL needed. An on-policy student prefix plus a teacher intervention beats on-policy distillation.',
        more: 'Let the student try, hand over to a stronger teacher mid-way, and train on what the teacher does next.',
        fig: svg(dots(40, 6, V) + '<line x1="196" y1="30" x2="196" y2="112" stroke="' + M + '" stroke-width="2" stroke-dasharray="5 5"/>' + dots(222, 9, G) +
          t(105, 36, 'student tries', V) + t(326, 36, 'teacher continues', G) + t(196, 132, 'hand over here', M, 500) +
          '<path d="M222 96 H430" stroke="' + G + '" stroke-width="3"/>' + t(326, 118, 'train on this part', G, 700)) },
      { name: 'GRAPE', emoji: '🍇', venue: 'NeurIPS 2025 · Spotlight', url: 'https://dylanzsz.github.io/GRAPE',
        line: 'A scalable data selection principle: choose the responses that disagree least with the model’s prior.',
        more: 'For each instruction, gather candidate responses and keep the one the model already finds most likely.',
        fig: svg(t(70, 30, 'one instruction', M, 500) + '<rect x="20" y="50" width="100" height="44" rx="10" fill="none" stroke="' + M + '" stroke-width="2"/>' + t(70, 77, 'question') +
          [[150, 40, 0], [150, 150, 1], [150, 75, 0]].map(function (b, i) { var y = 30 + i * 36; return '<path d="M120 72 L190 ' + (y + 10) + '" stroke="' + M + '" stroke-width="1.5" fill="none"/><rect x="190" y="' + y + '" width="' + b[1] + '" height="20" rx="6" fill="' + (b[2] ? V : '#cfc5da') + '"/>' + t(200 + b[1], y + 15, b[2] ? 'fits the model best ✓' : 'response ' + 'ABC'[i], b[2] ? V : M, b[2] ? 700 : 500, 'start'); }).join('') +
          t(265, 140, 'bar = how likely the model finds it', M, 500)) },
      { name: 'PEAR', emoji: '🍐', venue: 'ICML 2026', url: 'https://arxiv.org/pdf/2602.01058',
        line: 'Good SFT optimizes for SFT. Better SFT prepares for RL.',
        more: 'Reweight the fine-tuning loss toward the tokens that matter once the model starts acting under its own policy in RL.',
        fig: svg([18, 34, 12, 46, 24, 40, 14, 30].map(function (h, i) { return '<rect x="' + (40 + i * 34) + '" y="' + (96 - h) + '" width="22" height="' + h + '" rx="5" fill="' + (h > 28 ? G : '#cfc5da') + '"/>'; }).join('') +
          '<line x1="30" y1="97" x2="312" y2="97" stroke="' + M + '" stroke-width="2"/>' + t(171, 122, 'loss weight per token', M, 500) +
          '<path d="M326 70 H372" stroke="' + V + '" stroke-width="3"/><path d="M364 62 L374 70 L364 78" fill="none" stroke="' + V + '" stroke-width="3"/>' +
          '<rect x="384" y="46" width="76" height="48" rx="12" fill="' + V + '"/>' + t(422, 75, 'RL', '#fff', 800) + t(422, 122, 'a better start', V, 700)) },
      { name: 'Faulty Memory', emoji: '🧠', venue: 'NeurIPS 2026', url: '/faulty-memory/',
        line: 'Useful memories become faulty when an LLM keeps rewriting them.',
        more: 'Each rewrite of the agent’s lessons leaks a little usefulness. After many updates it can do worse than with no memory at all.',
        fig: svg('<line x1="50" y1="20" x2="50" y2="112" stroke="' + M + '" stroke-width="2"/><line x1="50" y1="112" x2="450" y2="112" stroke="' + M + '" stroke-width="2"/>' +
          '<line x1="50" y1="78" x2="450" y2="78" stroke="' + M + '" stroke-width="2" stroke-dasharray="6 6"/>' + t(446, 70, 'no memory', M, 500, 'end') +
          '<path d="M50 70 C110 20, 170 26, 230 56 S 370 104, 450 102" fill="none" stroke="' + R + '" stroke-width="4"/>' +
          t(150, 22, 'helps at first', G, 700) + t(390, 96, 'then hurts', R, 700, 'middle') + t(250, 136, 'memory updates →', M, 500)) },
      { name: 'Diverse-SFT', emoji: '🌈', venue: 'Preprint, 2026 · Google internship', url: 'https://arxiv.org/pdf/2609.33780',
        line: 'Same pool, same budget: pick fine-tuning traces whose reasoning routes differ.',
        more: 'Diverse routes before RL give +16.9 points of pass@8 after RL on held-out environments. The selector is rule-based and runs on CPU.',
        fig: svg('<circle cx="40" cy="72" r="10" fill="currentColor"/><circle cx="440" cy="72" r="10" fill="' + G + '"/>' + t(40, 106, 'problem') + t(440, 106, 'answer', G) +
          '<path d="M50 72 C150 -10, 330 -10, 430 72" fill="none" stroke="' + V + '" stroke-width="4"/>' +
          '<path d="M50 72 H430" fill="none" stroke="#c026d3" stroke-width="4"/>' +
          '<path d="M50 72 C150 154, 330 154, 430 72" fill="none" stroke="#2350a8" stroke-width="4"/>' +
          t(240, 28, 'route A ✓', V, 700) + t(240, 64, 'route B ✓', '#c026d3', 700) + t(240, 128, 'route C ✓', '#2350a8', 700)) },
      { name: 'CausaLab', emoji: '🧪', venue: 'NeurIPS 2026 workshops', url: '/causal-lab-benchmark/',
        line: 'Agents can predict without understanding, and they stop experimenting too soon.',
        more: 'A synthetic lab where an agent must discover a hidden causal law the way a scientist would: intervene, observe, revise.',
        fig: svg([['intervene', 90, V], ['observe', 240, '#2350a8'], ['revise', 390, G]].map(function (n) { return '<rect x="' + (n[1] - 58) + '" y="38" width="116" height="46" rx="23" fill="' + n[2] + '"/>' + t(n[1], 66, n[0], '#fff', 700); }).join('') +
          '<path d="M150 61 H178" stroke="' + M + '" stroke-width="3"/><path d="M300 61 H328" stroke="' + M + '" stroke-width="3"/>' +
          '<path d="M390 86 C390 132, 90 132, 90 90" fill="none" stroke="' + M + '" stroke-width="3" stroke-dasharray="6 6"/><path d="M82 100 L90 88 L98 100" fill="none" stroke="' + M + '" stroke-width="3"/>' +
          t(240, 142, 'repeat until the law transfers', M, 500)) }
    ];
    var el = function (id) { return document.getElementById(id); };
    var bag = [], seen = 0, timer = null;
    var show = function (c) {
      el('lotto-name').innerHTML = '<span class="lotto-emoji" aria-hidden="true">' + c.emoji + '</span>' + c.name;
      el('lotto-venue').textContent = c.venue;
      el('lotto-fig').innerHTML = c.fig;
      el('lotto-line').textContent = c.line;
      el('lotto-more').textContent = c.more;
      el('lotto-read').href = c.url;
    };
    var draw = function () {
      if (!bag.length) { bag = cards.slice(); for (var i = bag.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), x = bag[i]; bag[i] = bag[k]; bag[k] = x; } seen = 0; }
      var pick = bag.pop(); seen++;
      var card = el('lotto-card');
      var land = function () {
        show(pick);
        el('lotto-count').textContent = seen + ' of ' + cards.length + ' seen';
        card.classList.remove('is-dealt'); void card.offsetWidth; card.classList.add('is-dealt');
      };
      window.clearInterval(timer);
      if (reduceMotion) { land(); return; }
      var spins = 0;   // a short shuffle before the card lands
      timer = window.setInterval(function () {
        if (++spins > 7) { window.clearInterval(timer); land(); return; }
        show(cards[Math.floor(Math.random() * cards.length)]);
      }, 70);
    };
    tab.addEventListener('click', function () { if (!box.open) { box.showModal(); draw(); } });
    el('lotto-again').addEventListener('click', draw);
    el('lotto-close').addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    box.addEventListener('close', function () { window.clearInterval(timer); });
  })();

  // ---------------------------------------------------------------- floating sticky notes
  // Each note can be folded into a bubble and reopened; the choice is kept for the visit.
  // Default: open on wide screens (1100 px and up), folded on phones and tablets. A note marked data-after-hero stays folded
  // while the hero (and the portrait it would cover) is on screen, unless the window is very wide.
  $$('.hire-note').forEach(function (note, index) {
    var bubble = note.querySelector('.hire-bubble');
    var close = note.querySelector('.hire-close');
    var key = 'dz-note-' + (note.getAttribute('data-note') || index);
    var saved = null;
    try { saved = sessionStorage.getItem(key); } catch (e) { /* storage unavailable: use the default */ }
    var chosen = !!saved;
    var setNote = function (min, byUser) {
      note.classList.toggle('is-min', min);
      if (bubble) bubble.setAttribute('aria-expanded', String(!min));
      if (byUser) {
        chosen = true;
        try { sessionStorage.setItem(key, min ? 'min' : 'open'); } catch (e) { /* not remembered, still works */ }
        var target = min ? bubble : close;
        if (target) target.focus();
      }
    };
    if (bubble) { bubble.hidden = false; bubble.addEventListener('click', function () { setNote(false, true); }); }
    if (close) { close.hidden = false; close.addEventListener('click', function () { setNote(true, true); }); }
    note.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !note.classList.contains('is-min')) setNote(true, true);
    });
    var phone = mq('(max-width: 1099px)').matches;   // phones and tablets: start folded so the note never hides the text
    if (saved) {
      setNote(saved === 'min', false);
    } else if (note.hasAttribute('data-after-hero') && !mq('(min-width: 1700px)').matches) {
      setNote(true, false);
      var hero = document.getElementById('top');
      if (!phone && hasIO && hero) {
        new IntersectionObserver(function (entries) {
          if (!chosen) setNote(entries[0].isIntersecting, false);
        }, { threshold: 0 }).observe(hero);
      }
    } else {
      setNote(phone, false);
    }
    // let the first screen read cleanly, then slide the notes in one after the other
    window.setTimeout(function () { note.classList.add('is-ready'); }, reduceMotion ? 0 : 2200 + index * 900);
  });
})();

