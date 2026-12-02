/* The Bidak Group: site.js
   Menu bar behavior only. No dependencies.
   - the bar turns solid once the page scrolls
   - the phone menu opens and closes
   - the two dropdowns open on click and close on Escape or an outside click */
(function () {
  'use strict';

  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.main-nav');
  var drops = Array.prototype.slice.call(document.querySelectorAll('.nav-drop'));

  /* ---- Solid bar after scrolling ---- */
  function setHeaderState() {
    if (!header) return;
    header.classList.toggle('is-solid', window.scrollY > 24);
  }
  window.addEventListener('scroll', setHeaderState, { passive: true });
  setHeaderState();

  /* ---- Phone menu ---- */
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    if (toggle) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
  }
  if (toggle) {
    toggle.addEventListener('click', function () {
      setMenu(!document.body.classList.contains('menu-open'));
    });
  }
  if (nav) {
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
  }
  /* If the window grows past phone width with the menu open, reset it. */
  window.addEventListener('resize', function () {
    if (window.innerWidth > 1020) setMenu(false);
  });

  /* ---- Dropdowns ---- */
  function closeDrops(except) {
    drops.forEach(function (d) {
      if (d === except) return;
      d.classList.remove('is-open');
      var b = d.querySelector('button');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  drops.forEach(function (d) {
    var btn = d.querySelector('button');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var open = !d.classList.contains('is-open');
      closeDrops(d);
      d.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      /* a focused button keeps its panel open, so let go of focus when closing */
      if (!open) btn.blur();
    });
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav-drop')) closeDrops(null);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeDrops(null);
    if (document.activeElement && document.activeElement.closest('.nav-drop')) {
      document.activeElement.blur();
    }
    setMenu(false);
  });
})();
