/* ALTI, site interactions and the scroll journey. Plain JS, no dependencies.
   The 3D robot lives in robot.js. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var desktopMQ = window.matchMedia('(min-width: 960px)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Year ---------- */
  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Mobile nav ---------- */
  var header = $('.site-header');
  var toggle = $('.nav-toggle');
  var nav = $('#site-nav');
  function setNav(open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }
  toggle.addEventListener('click', function () { setNav(toggle.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setNav(false); toggle.focus(); }
  });
  desktopMQ.addEventListener('change', function () { setNav(false); });

  /* ---------- Chapters: rail, chip, progress, active nav ---------- */
  var chapters = $$('main section[data-chapter]');
  var railList = $('#rail-list');
  var railLinks = [];
  chapters.forEach(function (sec, i) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = '#' + sec.id;
    a.innerHTML = '<span class="dot" aria-hidden="true"></span><span class="lbl"></span>';
    a.querySelector('.lbl').textContent = (i === 0 ? '' : i + '. ') + sec.getAttribute('data-chapter');
    a.setAttribute('aria-label', sec.getAttribute('data-chapter'));
    li.appendChild(a);
    railList.appendChild(li);
    railLinks.push(a);
  });
  var navLinks = $$('a[href^="#"]', nav);
  var chipNum = $('#chip-num'), chipName = $('#chip-name');
  var progressBar = $('#progress-bar');
  var current = -1;

  function setChapter(i) {
    if (i === current) return;
    current = i;
    railLinks.forEach(function (a, j) {
      a.classList.toggle('is-current', j === i);
      a.classList.toggle('is-past', j < i);
      if (j === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
    var id = chapters[i].id;
    navLinks.forEach(function (a) {
      var on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    chipNum.textContent = i === 0 ? 'Start' : (i === chapters.length - 1 ? 'Next stop' : 'Ch ' + i);
    chipName.textContent = i === 0 ? '' : chapters[i].getAttribute('data-chapter');
  }

  /* ---------- Scroll-lit statement ---------- */
  var lit = $('#lit');
  var words = [];
  if (lit) {
    var highlight = { "late.": 1, "dementias.": 1, "right": 1, "answer": 1 };
    var text = lit.textContent.trim().split(/\s+/);
    var plain = lit.textContent.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;');
    lit.innerHTML = '<span class="visually-hidden">' + plain + '</span>' + text.map(function (w) {
      return '<span class="w' + (highlight[w] ? ' hl' : '') + '" aria-hidden="true">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
    }).join(' ');
    words = $$('.w', lit);
  }

  /* ---------- How it works: scroll-driven pipeline ---------- */
  var steps = $$('#pipeline .step');
  var track = $('#how-track');
  var signal = $('.signal');
  var scrolly = !reduceMotion;
  if (scrolly) document.documentElement.classList.add('js-scrolly');
  var manualUntil = 0;

  function openStep(idx) {
    steps.forEach(function (s, j) {
      var on = j === idx;
      s.classList.toggle('is-open', on);
      s.classList.toggle('is-past', j < idx);
      s.querySelector('.step-head').setAttribute('aria-expanded', String(on));
    });
  }

  steps.forEach(function (step, idx) {
    var head = step.querySelector('.step-head');
    head.addEventListener('click', function () {
      if (scrolly && track) {
        // jump the journey to this step
        var r = track.getBoundingClientRect();
        var span = track.offsetHeight - window.innerHeight;
        var y = window.scrollY + r.top + span * ((idx + 0.5) / steps.length);
        window.scrollTo({ top: y, behavior: 'smooth' });
        openStep(idx);
        manualUntil = performance.now() + 900;
      } else {
        var isOpen = step.classList.contains('is-open');
        if (isOpen && !desktopMQ.matches) { step.classList.remove('is-open'); head.setAttribute('aria-expanded', 'false'); }
        else openStep(idx);
      }
    });
    step.addEventListener('mouseenter', function () {
      if (!scrolly && finePointer.matches && desktopMQ.matches) openStep(idx);
    });
  });

  /* ---------- One scroll handler for the whole journey ---------- */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var vh = window.innerHeight;
      var doc = document.documentElement;
      var max = doc.scrollHeight - vh;
      var p = max > 0 ? window.scrollY / max : 0;
      progressBar.style.setProperty('--p', p.toFixed(4));
      header.classList.toggle('is-scrolled', window.scrollY > 8);

      // current chapter: last section whose top has passed 40% of the viewport
      var idx = 0;
      chapters.forEach(function (sec, i) { if (sec.getBoundingClientRect().top < vh * 0.4) idx = i; });
      if (window.scrollY + vh >= doc.scrollHeight - 4) idx = chapters.length - 1;
      setChapter(idx);

      // lit statement
      if (words.length) {
        var r = lit.getBoundingClientRect();
        var start = vh * 0.88, end = vh * 0.3;
        var lp = reduceMotion ? 1 : Math.max(0, Math.min(1, (start - r.top) / (start - end + r.height * 0.6)));
        var n = Math.round(lp * words.length);
        words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
      }

      // pipeline
      if (scrolly && track) {
        var tr = track.getBoundingClientRect();
        var span = track.offsetHeight - vh;
        var sp = span > 0 ? Math.max(0, Math.min(1, -tr.top / span)) : 0;
        if (signal) signal.style.setProperty('--sp', sp.toFixed(4));
        if (performance.now() > manualUntil) openStep(Math.min(steps.length - 1, Math.floor(sp * steps.length)));
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Scroll reveal ---------- */
  var reveals = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealer.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el, i) {
      el.style.transitionDelay = (el.parentElement.children.length > 1 ? (i % 4) * 80 : 0) + 'ms';
      revealer.observe(el);
    });
  }

  /* ---------- Tilt toward the cursor ---------- */
  if (!reduceMotion) {
    $$('.tilt').forEach(function (el) {
      var max = el.classList.contains('tilt-soft') ? 4 : 9;
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', ((x - 0.5) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - y) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
        el.style.transitionDelay = '0ms';
        el.classList.add('is-tilting');
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('is-tilting');
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---------- Patent number: digits settle into place ---------- */
  var pn = $('#patent-number .pn');
  if (pn && !reduceMotion && 'IntersectionObserver' in window) {
    var finalText = pn.textContent;
    var pnObs = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      pnObs.disconnect();
      var t0 = performance.now(), dur = 1300;
      (function step(now) {
        var k = Math.min(1, (now - t0) / dur);
        var settled = Math.floor(k * finalText.length);
        pn.textContent = finalText.split('').map(function (ch, i) {
          if (i < settled || !/\d/.test(ch)) return ch;
          return String(Math.floor(Math.random() * 10));
        }).join('');
        if (k < 1) requestAnimationFrame(step); else pn.textContent = finalText;
      })(t0);
    }, { threshold: 0.5 });
    pnObs.observe(pn);
  }

  /* ---------- Neural background (2D canvas, follows the cursor) ---------- */
  var bg = $('#neural-bg');
  if (bg && bg.getContext) {
    var ctx = bg.getContext('2d');
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pts = [], mouse = { x: -9999, y: -9999 };
    function size() {
      W = window.innerWidth; H = window.innerHeight;
      bg.width = W * dpr; bg.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(90, (W * H) / 16000));
      pts = [];
      for (var i = 0; i < n; i++) {
        pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, r: 1 + Math.random() * 1.6 });
      }
      if (reduceMotion) draw();
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      var i, j, a, b, dx, dy, d;
      for (i = 0; i < pts.length; i++) {
        a = pts[i];
        if (!reduceMotion) {
          a.x += a.vx; a.y += a.vy;
          if (a.x < -20) a.x = W + 20; if (a.x > W + 20) a.x = -20;
          if (a.y < -20) a.y = H + 20; if (a.y > H + 20) a.y = -20;
          // gentle pull toward the cursor
          dx = mouse.x - a.x; dy = mouse.y - a.y; d = Math.sqrt(dx * dx + dy * dy);
          if (d < 220 && d > 1) { a.x += dx / d * 0.35; a.y += dy / d * 0.35; }
        }
        for (j = i + 1; j < pts.length; j++) {
          b = pts[j]; dx = a.x - b.x; dy = a.y - b.y; d = dx * dx + dy * dy;
          if (d < 140 * 140) {
            ctx.strokeStyle = 'rgba(103, 52, 196,' + (0.16 * (1 - Math.sqrt(d) / 140)).toFixed(3) + ')';
            ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        dx = mouse.x - a.x; dy = mouse.y - a.y; d = Math.sqrt(dx * dx + dy * dy);
        if (d < 200) {
          ctx.strokeStyle = 'rgba(67, 0, 138,' + (0.35 * (1 - d / 200)).toFixed(3) + ')';
          ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
        ctx.fillStyle = d < 200 ? 'rgba(67, 0, 138, .55)' : 'rgba(103, 52, 196, .28)';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    window.addEventListener('resize', size);
    window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    document.addEventListener('pointerleave', function () { mouse.x = mouse.y = -9999; });
    size();
    if (!reduceMotion) {
      (function loop() {
        if (!document.hidden) draw();
        requestAnimationFrame(loop);
      })();
    }
  }


  /* ---------- Little robot buddy that follows the cursor ---------- */
  (function buddy() {
    if (reduceMotion || !finePointer.matches) return;   // mouse users only; off for reduced motion
    var el = document.createElement('div');
    el.className = 'buddy';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<svg viewBox="0 0 64 64" width="46" height="46">' +
        '<g class="bd-ant bd-ant-l"><path d="M24 18 20 8" class="bd-stem-o"/><path d="M24 18 20 8" class="bd-stem"/><circle cx="19.5" cy="7" r="3.6" class="bd-tip"/></g>' +
        '<g class="bd-ant bd-ant-r"><path d="M40 18 44 8" class="bd-stem-o"/><path d="M40 18 44 8" class="bd-stem"/><circle cx="44.5" cy="7" r="3.6" class="bd-tip"/></g>' +
        '<rect x="8" y="17" width="48" height="34" rx="11" class="bd-head"/>' +
        '<rect x="15" y="24" width="34" height="18" rx="5" class="bd-screen"/>' +
        '<g class="bd-eyes"><g class="bd-eye"><circle cx="24" cy="33" r="4.2" class="bd-white"/><circle cx="24" cy="33" r="2" class="bd-pupil"/></g>' +
        '<g class="bd-eye"><circle cx="40" cy="33" r="4.2" class="bd-white"/><circle cx="40" cy="33" r="2" class="bd-pupil"/></g></g>' +
        '<path d="M20 31.5q4-4 8 0M36 31.5q4-4 8 0" class="bd-happy"/>' +
        '<path d="M25 51h14l-2 5H27z" class="bd-neck"/>' +
      '</svg>';
    document.body.appendChild(el);

    var pupils = $$('.bd-pupil', el);
    var ants = $$('.bd-ant', el);
    var eyes = $('.bd-eyes', el);
    var mouse = { x: -100, y: -100 }, pos = { x: -100, y: -100 }, vel = { x: 0, y: 0 };
    var tilt = 0, antV = 0, antA = 0, hop = 0, seen = false, lastMove = 0, nextBlink = 0;
    var OFFSET_X = 26, OFFSET_Y = 22;   // sits just below-right of the pointer

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mouse.x = e.clientX; mouse.y = e.clientY; lastMove = performance.now();
      if (!seen) { pos.x = mouse.x + OFFSET_X; pos.y = mouse.y + OFFSET_Y; seen = true; el.classList.add('is-on'); }
      var hot = e.target.closest && e.target.closest('a, button, [role="tab"], .robot-stage');
      el.classList.toggle('is-happy', !!hot);
    }, { passive: true });
    document.addEventListener('pointerleave', function () { el.classList.remove('is-on'); seen = false; });
    window.addEventListener('blur', function () { el.classList.remove('is-on'); seen = false; });
    window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') { hop = 1; antV += 9; } });

    var last = performance.now();
    (function loop(now) {
      var dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (seen && !document.hidden) {
        var tx = mouse.x + OFFSET_X, ty = mouse.y + OFFSET_Y;
        // spring toward the target, a little floaty
        var ax = (tx - pos.x) * 90 - vel.x * 14, ay = (ty - pos.y) * 90 - vel.y * 14;
        vel.x += ax * dt; vel.y += ay * dt;
        pos.x += vel.x * dt; pos.y += vel.y * dt;

        // lean into the motion, antennae swing behind
        var targetTilt = Math.max(-28, Math.min(28, vel.x * 0.035));
        tilt += (targetTilt - tilt) * Math.min(1, dt * 10);
        antV += (-(antA) * 120 - antV * 8 - vel.x * 0.4) * dt;
        antA += antV * dt;
        var swing = Math.max(-35, Math.min(35, antA));
        ants[0].style.transform = 'rotate(' + swing.toFixed(1) + 'deg)';
        ants[1].style.transform = 'rotate(' + swing.toFixed(1) + 'deg)';

        // eyes look at the pointer
        var dx = mouse.x - pos.x, dy = mouse.y - pos.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var px = (dx / d) * 1.8, py = (dy / d) * 1.6;
        pupils.forEach(function (p) { p.setAttribute('transform', 'translate(' + px.toFixed(2) + ' ' + py.toFixed(2) + ')'); });

        // idle bob, blink, hop
        var idle = now - lastMove > 1200;
        var bob = idle ? Math.sin(now / 380) * 3 : 0;
        if (hop > 0) hop = Math.max(0, hop - dt * 3.2);
        var hopY = -Math.sin(hop * Math.PI) * 14;
        if (now > nextBlink) {
          eyes.classList.add('is-blink');
          setTimeout(function () { eyes.classList.remove('is-blink'); }, 130);
          nextBlink = now + 2200 + Math.random() * 3800;
        }
        el.style.transform = 'translate3d(' + (pos.x - 23).toFixed(1) + 'px,' + (pos.y - 23 + bob + hopY).toFixed(1) + 'px,0) rotate(' + tilt.toFixed(1) + 'deg)';
      }
      requestAnimationFrame(loop);
    })(last);
  })();

  /* ---------- Photo lightbox ---------- */
  var lb = $('#lightbox'), lbImg = $('#lightbox-img');
  if (lb && typeof lb.showModal === 'function') {
    var opener = null;
    $$('.zoom').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var img = btn.querySelector('img');
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt;
        opener = btn;
        lb.showModal();
      });
    });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.closest('.lb-close')) lb.close(); });
    lb.addEventListener('close', function () { lbImg.removeAttribute('src'); if (opener) opener.focus(); });
  } else {
    // very old browsers: open the image itself
    $$('.zoom').forEach(function (btn) {
      btn.addEventListener('click', function () { window.location.href = btn.querySelector('img').src; });
    });
  }

  /* ---------- Milestone timeline (tabs pattern) ---------- */
  var tabs = $$('.tl-tab');
  function selectTab(tab, setFocus) {
    tabs.forEach(function (t) {
      var selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !selected;
    });
    if (setFocus) tab.focus();
    var trackEl = tab.parentElement;
    if (trackEl.scrollWidth > trackEl.clientWidth) {
      trackEl.scrollTo({ left: tab.offsetLeft - (trackEl.clientWidth - tab.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab, false); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });

  /* ---------- TEDx: load YouTube only on click ---------- */
  var video = $('#video');
  if (video) {
    var playBtn = video.querySelector('.video-card');
    playBtn.addEventListener('click', function () {
      var id = video.getAttribute('data-video-id');
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
      iframe.title = "TEDx talk: AI and Alzheimer's from a Young Person's Eyes";
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      video.replaceChild(iframe, playBtn);
      iframe.focus();
    });
  }

  /* ---------- Copy email ---------- */
  var copyBtn = $('.copy-btn');
  var status = $('.copy-status');
  if (copyBtn) {
    var label = copyBtn.querySelector('.copy-label');
    var timer;
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    function done(ok) {
      clearTimeout(timer);
      if (ok) {
        label.textContent = 'Copied';
        copyBtn.classList.add('is-copied');
        status.textContent = 'Email address copied to clipboard.';
      } else {
        status.textContent = 'Could not copy automatically. The address is shivani36n@gmail.com';
      }
      timer = setTimeout(function () {
        label.textContent = 'Copy email';
        copyBtn.classList.remove('is-copied');
        status.textContent = '';
      }, 2600);
    }
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-copy');
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
      } else {
        done(fallbackCopy(text));
      }
    });
  }
})();
