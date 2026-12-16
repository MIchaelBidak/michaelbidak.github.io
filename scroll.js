/* The Bidak Group: scroll.js
   The one animation loop the site's scroll effects run on, and the quiet effects every
   page shares. No dependencies besides vendor/lenis.min.js (smooth scrolling).

   - Smooth scrolling. Switched off for visitors who ask for reduced motion.
   - Blocks below the first screen rise in the first time they come into view.
     Anything already on screen when the page opens is never hidden, so nothing flashes,
     and if this file fails to load every block simply stays visible.
   - Page headers drift and fade as they scroll away.
   - Numbered steps fill their rule with orange as you read down the list.

   journey.js (home page) hooks into the same loop through window.BidakScroll. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- small math, shared with journey.js ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function range(v, a, b) { return clamp((v - a) / (b - a), 0, 1); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function easeOut(k) { return 1 - Math.pow(1 - k, 3); }
  function smooth(k) { return k * k * (3 - 2 * k); }

  /* ---------- smooth scrolling ---------- */
  var lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      /* let menus that scroll on their own keep their wheel */
      prevent: function (node) { return !!(node.closest && node.closest('.main-nav, .nav-menu')); }
    });
    /* the phone menu locks the page behind it */
    new MutationObserver(function () {
      if (document.body.classList.contains('menu-open')) lenis.stop();
      else lenis.start();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- the loop ---------- */
  var subs = [];
  function onFrame(fn) { subs.push(fn); }
  function loop(time) {
    if (lenis) lenis.raf(time);
    for (var i = 0; i < subs.length; i++) subs[i](time);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* Run render(p, rect, vh) for a tall section whose child is position: sticky.
     p is 0 when the section's top meets the top of the window and 1 when the pinned
     child is about to let go. Runs only while the section is on screen and only when
     p actually moved, which keeps a long page cheap. */
  function drive(section, render, always) {
    var last = -1;
    onFrame(function (time) {
      var rect = section.getBoundingClientRect();
      var vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) return;
      var p = clamp(-rect.top / Math.max(1, rect.height - vh), 0, 1);
      if (!always && Math.abs(p - last) < 0.00005) return;
      last = p;
      render(p, rect, vh, time);
    });
  }

  /* Move the page, gliding when smooth scrolling is on. */
  function to(y, immediate) {
    if (lenis) lenis.scrollTo(y, { immediate: !!immediate, duration: 1.4 });
    else window.scrollTo(0, y);
  }

  window.BidakScroll = {
    reduce: reduce, onFrame: onFrame, drive: drive, to: to,
    clamp: clamp, range: range, lerp: lerp, easeOut: easeOut, smooth: smooth
  };

  /* ---------- reveals ---------- */
  var REVEAL = [
    'main .section-head', 'main .two-up > *', 'main .card', 'main .steps > li',
    'main .quote-feature', 'main .name-row > li', 'main .rows > li', 'main .tenets > *',
    'main .featured', 'main .cta-card', 'main .photo', 'main .pullquote', 'main .form-card',
    'main .contact-layout > *', 'main .article-body > *', 'main .section > .container > h2',
    'main .section > .container > p', 'main .section > .container > .lede', 'main .notice'
  ].join(',');

  function setupReveals() {
    if (reduce || !('IntersectionObserver' in window)) return;
    var vh = window.innerHeight;
    var targets = Array.prototype.slice.call(document.querySelectorAll(REVEAL));
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        el.classList.add('is-in');
        io.unobserve(el); /* once; never replays on the way back up */
        /* once it has arrived, hand the element back to its own styles (hover effects) */
        setTimeout(function () {
          el.removeAttribute('data-reveal');
          el.classList.remove('is-in');
          el.style.removeProperty('--i');
        }, 1400);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    targets.forEach(function (el) {
      if (el.closest('.journey, .hero')) return;
      if (el.parentElement && el.parentElement.closest('[data-reveal]')) return; /* one level only */
      /* only blocks the visitor has not seen yet get hidden */
      if (el.getBoundingClientRect().top < vh * 0.96) return;
      var sibs = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.matches(REVEAL); });
      el.style.setProperty('--i', String(Math.min(4, Math.max(0, sibs.indexOf(el)))));
      el.setAttribute('data-reveal', '');
      io.observe(el);
    });
  }

  /* ---------- page headers drift and fade as they leave ---------- */
  function setupHeroes() {
    if (reduce) return;
    Array.prototype.forEach.call(document.querySelectorAll('.hero--page, .hero--plain'), function (hero) {
      var copy = hero.querySelector('.hero-copy');
      var art = hero.querySelector('.hero-canvas');
      var last = -1;
      onFrame(function () {
        var r = hero.getBoundingClientRect();
        if (r.bottom < -40 || r.top > window.innerHeight) return;
        var p = clamp(-r.top / Math.max(1, r.height), 0, 1);
        if (Math.abs(p - last) < 0.0005) return;
        last = p;
        if (copy) {
          copy.style.transform = p ? 'translate3d(0,' + (p * r.height * 0.24).toFixed(1) + 'px,0)' : '';
          copy.style.opacity = p ? String(1 - easeOut(range(p, 0.1, 0.85)) * 0.92) : '';
        }
        if (art) {
          art.style.transform = p ? 'translate3d(0,' + (p * r.height * 0.12).toFixed(1) + 'px,0) scale(' + (1 + p * 0.06).toFixed(4) + ')' : '';
          art.style.opacity = p ? String(1 - range(p, 0.2, 1) * 0.7) : '';
        }
      });
    });
  }

  /* ---------- numbered steps fill their rule as you read ---------- */
  function setupSteps() {
    Array.prototype.forEach.call(document.querySelectorAll('.steps'), function (list) {
      var items = Array.prototype.slice.call(list.children);
      var last = [];
      list.classList.add('steps--drawn');
      onFrame(function () {
        var vh = window.innerHeight;
        var lr = list.getBoundingClientRect();
        if (lr.bottom < -vh || lr.top > vh * 1.2) return;
        var rects = items.map(function (li) { return li.getBoundingClientRect(); }); /* read, then write */
        rects.forEach(function (r, i) {
          /* the rule fills while the step's bottom edge travels from 92% to 58% of the window */
          var k = range(vh * 0.92 - r.bottom, 0, vh * 0.34);
          k = Math.round(k * 1000) / 1000;
          if (k === last[i]) return;
          last[i] = k;
          items[i].style.setProperty('--k', String(k));
          items[i].classList.toggle('is-lit', k > 0.04);
        });
      });
    });
  }

  setupReveals();
  setupHeroes();
  setupSteps();
})();
