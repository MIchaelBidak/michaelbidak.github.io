/* The Bidak Group: journey.js
   The home page's pinned scene. One field of points reshapes itself as the visitor
   scrolls, chapter by chapter, while the words for each chapter take turns beside it.

   In one sentence: scrolling gathers a drifting field of people into the [ • ] mark,
   then turns that same field into each kind of hire: a board of chips for engineering,
   a turning globe for leadership, a burst for go-to-market and a loose cloud, with one
   point picked out, for candidates.

   Runs on the loop in scroll.js. Visitors who ask for reduced motion still move through
   the chapters with the scrollbar, but nothing drifts on its own. */
(function () {
  'use strict';

  var stage = document.querySelector('.journey');
  var S = window.BidakScroll;
  if (!stage || !S) return;

  try {
    start();
  } catch (err) {
    /* if anything here breaks, fall back to the plain stacked chapters */
    document.documentElement.classList.remove('js');
    if (window.console) console.error(err);
  }

  function start() {
    var canvas = stage.querySelector('.journey-canvas');
    var ctx = canvas.getContext('2d');
    var chapters = Array.prototype.slice.call(stage.querySelectorAll('.chapter'));
    var inners = chapters.map(function (c) { return c.querySelector('.chapter-inner'); });
    var shade = stage.querySelector('.journey-shade');
    var hud = stage.querySelector('.journey-hud');
    var hudNum = hud.querySelector('b');
    var hudName = hud.querySelector('.journey-name');
    var hudBar = hud.querySelector('.journey-bar i');
    var cue = stage.querySelector('.journey-cue');
    var labels = (canvas.getAttribute('data-labels') || 'The hire').split('|');

    var clamp = S.clamp, range = S.range, lerp = S.lerp, easeOut = S.easeOut, smooth = S.smooth;
    var reduce = S.reduce;
    var DPR = Math.min(window.devicePixelRatio || 1, 2);
    var TAU = Math.PI * 2;
    var MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
    var STILL = 7.3; /* the moment shown when motion is reduced */

    /* ---------- the beats ----------
       Where each picture is fully formed (ARRIVE) and where it starts to leave (LEAVE),
       as fractions of the scroll through the stage. Between one LEAVE and the next ARRIVE
       the points travel from one picture to the next.
         0 field   the market: points drifting in a band; small brackets hop between them
         1 mark    the field gathers into [ • ]: first call, signed offer, the hire
         2 board   engineering: a board of chips that tilts up to face you
         3 globe   leadership: a turning globe of warm points
         4 burst   go-to-market: the globe breaks and everything flies outward
         5 cloud   candidates: a loose cloud, with one point picked out */
    var ARRIVE = [0, 0.15, 0.345, 0.535, 0.725, 0.915];
    var LEAVE = [0.04, 0.245, 0.435, 0.625, 0.815, 1.01];
    var HUD = [['01', 'The search'], ['01', 'The search'], ['02', 'Engineering'], ['03', 'Leadership'], ['04', 'Go-to-market'], ['05', 'Candidates']];

    /* ---------- colors: warmth 0 is bone, 1 the orange, 2 pale gold ---------- */
    var RAMP = [[0, [245, 243, 238]], [1, [231, 98, 15]], [1.5, [255, 170, 90]], [2, [255, 236, 170]]];
    var COLORS = [];
    for (var ci = 0; ci <= 20; ci++) COLORS.push(warmth(ci / 10));
    function warmth(wv) {
      for (var j = 1; j < RAMP.length; j++) {
        if (wv <= RAMP[j][0]) {
          var a = RAMP[j - 1], b = RAMP[j], k = (wv - a[0]) / (b[0] - a[0]);
          return 'rgb(' + Math.round(lerp(a[1][0], b[1][0], k)) + ',' + Math.round(lerp(a[1][1], b[1][1], k)) + ',' + Math.round(lerp(a[1][2], b[1][2], k)) + ')';
        }
      }
      return 'rgb(255,236,170)';
    }
    function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
    var BONE = [245, 243, 238], EMBER = [231, 98, 15];

    /* ---------- the points ----------
       Every point keeps the same few random numbers for life. Each picture turns those
       numbers into a place, so the same point always lands in the same spot. */
    function rng(seed) {
      return function () {
        seed |= 0;
        seed = (seed + 0x6D2B79F5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function gauss(r) { return (r() + r() + r() + r() - 2) / 2; }
    var r = rng(19);
    var N = window.innerWidth < 760 ? 1800 : 4600;
    var P = [];
    for (var i = 0; i < N; i++) {
      var g = gauss(r);
      var p = {
        u: r(), v: r(), q: r(), z: r(), g: g, ph: r() * TAU, heat: r(),
        sp: 0.003 + r() * 0.009,
        size: r() < 0.12 ? 2.2 : r() < 0.5 ? 1.5 : 1,
        fa: (0.3 + 0.7 * r()) * (1 - Math.min(1, Math.abs(g) * 1.2) * 0.7)
      };
      /* the change sweeps loosely from left to right */
      p.d = 0.6 * p.u + 0.4 * r();
      P.push(p);
    }

    /* ---------- layout, measured on every resize ---------- */
    var L = {};
    function layout() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return false;
      canvas.width = Math.round(w * DPR);
      canvas.height = Math.round(h * DPR);
      var m = w < 760;
      L.w = w; L.h = h; L.m = m;
      /* the pictures sit left of the words on wide screens, above them on phones */
      L.fx = m ? w * 0.5 : w * 0.36;
      L.fy = m ? h * 0.34 : h * 0.5;
      L.R = m ? Math.min(w * 0.34, h * 0.2) : Math.min(w * 0.19, h * 0.34);
      L.bh = h * 0.13;
      L.maxR = Math.sqrt(w * w + h * h) * 0.55;
      L.crx = m ? w * 0.4 : Math.min(w * 0.26, 420);
      L.cry = m ? h * 0.19 : Math.min(h * 0.34, 280);
      /* the mark fills the space under the words of chapter 1 */
      var top = 0;
      var inner = inners[1];
      /* offsetTop ignores the transform the words carry while they fade, so this stays put */
      if (inner) top = inner.offsetTop + inner.offsetHeight + chapters[1].offsetTop;
      if (!top || top > h * 0.75) top = h * 0.42;
      var lo = top + (m ? 40 : 72), hi = h - (m ? 84 : 150);
      var mh = Math.max(110, Math.min(hi - lo, m ? w * 0.5 : w * 0.3, h * 0.4));
      L.ms = mh / 22;
      L.mx = w * 0.5;
      L.my = (lo + hi) / 2;
      L.board = L.R * (m ? 2.3 : 2.6);
      pickCloudPoint();
      return true;
    }

    /* ---------- the six pictures ----------
       Each one writes where point p sits at time t into o:
       x, y, a (opacity), s (size), w (warmth), len and ang (for streaks). */
    var o1 = {}, o2 = {};

    /* 0 field: the market, a band of points drifting left to right */
    function bandY(xn, t) {
      return L.h * (0.71 + 0.05 * Math.sin(xn * 5.2 + t * 0.12) + 0.02 * Math.sin(xn * 11.7 + 1.7 - t * 0.08));
    }
    function fieldXn(p, t) { return ((p.u * 1.1 + t * p.sp) % 1.1) - 0.05; }
    function field(p, t, hold, o) {
      var xn = fieldXn(p, t);
      o.x = xn * L.w;
      o.y = bandY(xn, t) + p.g * L.bh * 2 + Math.sin(t * 0.5 + p.ph) * 3 - hold * L.h * 0.02;
      o.a = p.fa * (0.72 + 0.28 * Math.sin(t * 1.1 + p.ph));
      o.s = p.size; o.w = 0; o.len = 0;
    }

    /* 1 mark: [ • ] drawn in points. Units follow the logo's 48 by 32 drawing. */
    function bracket(s, right, out) {
      var d = s * 38, x, y;
      if (d < 8) { x = 15 - d; y = 5; out.nx = 0; out.ny = 1; }
      else if (d < 30) { x = 7; y = 5 + (d - 8); out.nx = 1; out.ny = 0; }
      else { x = 7 + (d - 30); y = 27; out.nx = 0; out.ny = 1; }
      out.x = right ? 24 - x : x - 24;
      out.y = y - 16;
    }
    var bk = {};
    function mark(p, t, hold, o) {
      var k = L.ms;
      var breathe = 1 + hold * 0.04;
      o.len = 0;
      if (p.q < 0.1) {
        /* a little dust left around it */
        var a = p.u * TAU + t * 0.02, rr = 13 + p.v * 18;
        o.x = L.mx + Math.cos(a) * rr * k * 1.25;
        o.y = L.my + Math.sin(a) * rr * k * 0.75;
        o.a = 0.08 + 0.22 * p.z; o.s = 1; o.w = 0;
      } else if (p.u > 0.47 && p.u < 0.53) {
        /* the one point */
        var a2 = p.v * TAU, rr2 = Math.sqrt(p.z) * 3.4 * (0.9 + 0.1 * Math.sin(t * 2 + p.ph));
        o.x = L.mx + Math.cos(a2) * rr2 * k;
        o.y = L.my + Math.sin(a2) * rr2 * k;
        o.a = 0.95; o.s = 1.7; o.w = 1 + p.heat * 0.7;
      } else {
        bracket(p.v, p.u >= 0.5, bk);
        var off = (p.z - 0.5) * 2 + Math.sin(t * 0.9 + p.ph) * 0.05;
        o.x = L.mx + (bk.x + bk.nx * off) * k * breathe;
        o.y = L.my + (bk.y + bk.ny * off) * k * breathe;
        o.a = 0.45 + 0.55 * p.fa * (0.8 + 0.2 * Math.sin(t * 1.3 + p.ph)) + 0.25;
        o.s = p.size < 2 ? 1.4 : 1.9; o.w = 0;
      }
    }

    /* 2 board: a board of chips, seen from a low angle, tilting up to face you */
    var GC = 10, GR = 7;
    var cellA = [];
    (function () {
      var rc = rng(11);
      for (var c = 0; c < GC * GR; c++) cellA.push(rc() < 0.2 ? 0.75 + rc() * 0.25 : 0.22 + rc() * 0.3);
    })();
    var CAM = {};
    function boardCam(hold, t) {
      var e = easeOut(hold);
      var tilt = lerp(1.08, 0.22, e) + (reduce ? 0 : Math.sin(t * 0.25) * 0.02);
      var spin = lerp(0.62, 0.06, e);
      CAM.ct = Math.cos(tilt); CAM.st = Math.sin(tilt);
      CAM.cs = Math.cos(spin); CAM.ss = Math.sin(spin);
      CAM.f = L.board * 1.7;
      CAM.pitch = L.board / GC;
      CAM.cx = L.fx;
      CAM.cy = L.fy + lerp(L.h * 0.04, 0, e);
      var cyc = t / 2.6;
      CAM.flash = Math.floor(rng(Math.floor(cyc) + 3)() * GC * GR);
      var f = 1 - (cyc - Math.floor(cyc)) / 0.85;
      CAM.flashK = f > 0 ? f * f : 0;
    }
    function project(X, Y, o) {
      var x1 = X * CAM.cs - Y * CAM.ss, y1 = X * CAM.ss + Y * CAM.cs;
      var z = y1 * CAM.st;
      var k = CAM.f / (CAM.f + z);
      o.x = CAM.cx + x1 * k;
      o.y = CAM.cy + y1 * CAM.ct * k;
      return k;
    }
    function board(p, t, hold, o) {
      var c = Math.min(GC - 1, Math.floor(p.u * GC)), row = Math.min(GR - 1, Math.floor(p.v * GR));
      var pitch = CAM.pitch, sq = pitch * 0.58, lx, ly;
      if (p.q < 0.5) {
        /* on the edge of the chip */
        var e4 = p.z * 4, side = Math.floor(e4), f = e4 - side - 0.5;
        lx = side === 0 ? f : side === 1 ? 0.5 : side === 2 ? -f : -0.5;
        ly = side === 0 ? -0.5 : side === 1 ? f : side === 2 ? 0.5 : -f;
      } else {
        lx = p.z - 0.5;
        ly = (p.q - 0.5) / 0.5 - 0.5;
      }
      var X = (c - (GC - 1) / 2) * pitch + lx * sq;
      var Y = (row - (GR - 1) / 2) * pitch + ly * sq;
      var k = project(X, Y, o);
      var idx = c * GR + row;
      var lit = idx === CAM.flash ? CAM.flashK : 0;
      o.a = Math.min(1, (cellA[idx] * (p.q < 0.5 ? 1 : 0.55) + lit * 0.6) * Math.min(1.15, k));
      o.s = p.q < 0.5 ? 1.4 : 1.1;
      o.w = lit;
      o.len = 0;
    }

    /* 3 globe: a turning globe of warm points */
    var GL = {};
    function globeCam(hold, t) {
      var ang = (reduce ? STILL : t) * 0.11 + hold * 1.6;
      GL.ca = Math.cos(ang); GL.sa = Math.sin(ang);
      GL.ct = Math.cos(0.38); GL.st = Math.sin(0.38);
      GL.R = L.R * lerp(0.92, 1.04, smooth(hold));
    }
    function globe(p, t, hold, o) {
      var y = 2 * p.v - 1, rad = Math.sqrt(1 - y * y), th = p.u * TAU;
      var x = Math.cos(th) * rad, z = Math.sin(th) * rad;
      var x1 = x * GL.ca + z * GL.sa, z1 = -x * GL.sa + z * GL.ca;
      var y2 = y * GL.ct - z1 * GL.st, z2 = y * GL.st + z1 * GL.ct;
      o.x = L.fx + x1 * GL.R;
      o.y = L.fy + y2 * GL.R;
      o.a = z2 < -0.05 ? 0 : (0.55 + 0.45 * p.z) * (0.5 + 0.5 * Math.max(0, z2)) * (0.8 + 0.2 * Math.sin(t * 1.4 + p.ph));
      o.s = p.size > 2 ? 2.2 : 1.6;
      o.w = 1 + p.heat;
      o.len = 0;
    }

    /* 4 burst: everything flies outward from the middle */
    function burst(p, t, hold, o) {
      if (p.q < 0.2) {
        var ang = p.u * TAU;
        var uu = (p.v + t * (0.035 + p.z * 0.07) + hold * 0.9) % 1;
        var rad = L.R * 0.9 + uu * L.maxR;
        o.x = L.fx + Math.cos(ang) * rad;
        o.y = L.fy + Math.sin(ang) * rad;
        o.len = (5 + p.z * 16) * (0.5 + uu * 2.2) * (1 + hold * 1.3) * (L.m ? 0.6 : 1);
        o.ang = ang;
        o.a = Math.sin(uu * Math.PI) * 0.85;
        o.s = 1.4;
        o.w = p.heat < 0.7 ? 1.25 : 1.7;
      } else {
        var da = p.u * TAU + t * 0.025 + hold * 0.5;
        var dr = Math.abs(p.g) * 1.5 * L.R * (1 + hold * 0.15);
        o.x = L.fx + Math.cos(da) * dr;
        o.y = L.fy + Math.sin(da) * dr * 0.82;
        o.a = (0.25 + 0.75 * p.z) * (0.6 + 0.4 * Math.sin(t * 1.6 + p.ph)) * 0.8;
        o.s = 1.1;
        o.w = p.heat < 0.5 ? 0 : 1.6;
        o.len = 0;
      }
    }

    /* 5 cloud: a loose cloud of people, most of them not looking */
    function cloudShape(p, out) {
      var a = p.u * TAU, d = Math.sqrt(p.v);
      d *= 0.74 + 0.18 * Math.sin(a * 3 + 0.6) + 0.1 * Math.sin(a * 5 + 2.1);
      var ux = Math.cos(a) * d, uy = Math.sin(a) * d;
      var nz = Math.sin(ux * 5.3 + 1.3) * Math.cos(uy * 4.7 + 0.4) + 0.6 * Math.sin(ux * 9.1 + uy * 7.7) + 0.3 * Math.cos(ux * 17.3 - uy * 13.9);
      out.ux = ux; out.uy = uy; out.hole = nz < -0.6 + p.q * 0.55;
    }
    var cs = {};
    function cloud(p, t, hold, o) {
      cloudShape(p, cs);
      var sc = 0.94 + 0.08 * smooth(hold);
      var orb = 1.5 + p.z * 5, sp = 0.15 + p.q * 0.5;
      o.x = L.fx + cs.ux * L.crx * 1.3 * sc + Math.cos(t * sp + p.ph) * orb + Math.sin(t * 0.13 + cs.uy * 3) * 6;
      o.y = L.fy + cs.uy * L.cry * 1.3 * sc + Math.sin(t * sp * 0.8 + p.ph) * orb;
      o.a = (cs.hole ? 0.05 : 1) * (0.3 + 0.7 * p.fa / 1) * (0.7 + 0.3 * Math.sin(t * 0.9 + p.ph * 2)) + (cs.hole ? 0 : 0.12);
      o.s = p.size; o.w = 0; o.len = 0;
    }
    /* the one point the brackets find in the cloud: right of centre, never in a hole */
    var cloudPick = 0;
    function pickCloudPoint() {
      var best = Infinity;
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        if (p.u > 0.47 && p.u < 0.53) continue;
        cloudShape(p, cs);
        if (cs.hole) continue;
        var d = Math.pow(cs.ux - 0.3, 2) + Math.pow(cs.uy + 0.12, 2);
        if (d < best) { best = d; cloudPick = i; }
      }
    }

    var FORMS = [field, mark, board, globe, burst, cloud];

    /* Which two pictures are on screen at progress pr, and how far between them. */
    var ST = { a: 0, b: 0, T: 0, ha: 0, hb: 0 };
    function state(pr) {
      for (var k = 0; k < FORMS.length; k++) {
        if (pr < LEAVE[k] || k === FORMS.length - 1) {
          if (k > 0 && pr < ARRIVE[k]) {
            ST.a = k - 1; ST.b = k;
            ST.T = range(pr, LEAVE[k - 1], ARRIVE[k]);
            ST.ha = 1; ST.hb = 0;
          } else {
            ST.a = k; ST.b = k; ST.T = 0;
            ST.ha = range(pr, ARRIVE[k], Math.min(1, LEAVE[k]));
            ST.hb = ST.ha;
          }
          return ST;
        }
      }
      return ST;
    }
    function weight(k) {
      if (ST.T === 0) return ST.a === k ? 1 : 0;
      var e = smooth(ST.T);
      return k === ST.a ? 1 - e : k === ST.b ? e : 0;
    }

    /* ---------- the seeker: small brackets hopping across the field (chapter 0) ---------- */
    var seek = { target: -1, li: -1, phase: 'idle', pt: 0, rx: 0, ry: 0, fromX: 0, fromY: 0, r: rng(99) };
    var drawnX = new Float32Array(N), drawnY = new Float32Array(N);
    function seekPick(t) {
      for (var k = 0; k < 80; k++) {
        var idx = Math.floor(seek.r() * P.length);
        var c = P[idx];
        var xn = fieldXn(c, t);
        if (xn > 0.22 && xn < 0.78 && Math.abs(c.g) < 0.45 && c.sp < 0.009) {
          seek.target = idx;
          seek.li = (seek.li + 1) % labels.length;
          seek.fromX = seek.rx;
          seek.fromY = seek.ry;
          return;
        }
      }
    }
    function drawSeeker(t, alpha, still) {
      var SEEK = 1.5, HOLD = 3.8, RELEASE = 0.8;
      if (seek.target < 0 || seek.phase === 'idle') {
        if (seek.target < 0) { seek.rx = L.w * 0.5; seek.ry = L.h * 0.7; }
        seekPick(t); seek.phase = 'seek'; seek.pt = t;
      }
      if (still) { seek.phase = 'lock'; seek.pt = t - 1; }
      var tx = drawnX[seek.target], ty = drawnY[seek.target];
      var dt = t - seek.pt, gap = 30, lock = 0, la = 0;
      if (seek.phase === 'seek') {
        var k1 = smooth(clamp(dt / SEEK, 0, 1));
        seek.rx = seek.fromX + (tx - seek.fromX) * k1;
        seek.ry = seek.fromY + (ty - seek.fromY) * k1;
        gap = 30 - 16 * k1; lock = k1;
        if (dt >= SEEK) { seek.phase = 'lock'; seek.pt = t; }
      } else if (seek.phase === 'lock') {
        seek.rx = tx; seek.ry = ty;
        gap = 14; lock = 1; la = smooth(clamp(dt / 0.5, 0, 1));
        if (!still && (dt > HOLD || fieldXn(P[seek.target], t) > 0.93)) { seek.phase = 'release'; seek.pt = t; }
      } else {
        var k2 = smooth(clamp(dt / RELEASE, 0, 1));
        seek.rx = tx; seek.ry = ty;
        gap = 14 + 16 * k2; lock = 1 - k2; la = 1 - k2;
        if (dt >= RELEASE) seek.phase = 'idle';
      }
      if (alpha < 0.01) return;
      ctx.globalAlpha = alpha;
      glowDot(tx, ty, lock, 28);
      brackets(seek.rx, seek.ry, gap, 0.92);
      if (la > 0.01) {
        var dir = seek.rx > L.w * 0.6 ? -1 : 1;
        var x1 = seek.rx + dir * (gap + 8), y1 = seek.ry - gap - 6;
        var x2 = x1 + dir * 24, y2 = y1 - 24;
        var x3 = x2 + dir * (L.w < 600 ? 84 : 128);
        ctx.strokeStyle = rgba(BONE, 0.34 * la);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y2);
        ctx.stroke();
        text(labels[seek.li].toUpperCase(), x2 + dir * 3, y2 - 7, dir > 0 ? 'left' : 'right', 0.8 * la);
      }
      ctx.globalAlpha = 1;
    }

    /* ---------- drawing helpers ---------- */
    function brackets(x, y, gap, a) {
      var arm = 6;
      ctx.strokeStyle = rgba(BONE, a);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x - gap + arm, y - gap); ctx.lineTo(x - gap, y - gap);
      ctx.lineTo(x - gap, y + gap); ctx.lineTo(x - gap + arm, y + gap);
      ctx.moveTo(x + gap - arm, y - gap); ctx.lineTo(x + gap, y - gap);
      ctx.lineTo(x + gap, y + gap); ctx.lineTo(x + gap - arm, y + gap);
      ctx.stroke();
    }
    function glowDot(x, y, lock, rad) {
      var glow = ctx.createRadialGradient(x, y, 0, x, y, rad);
      glow.addColorStop(0, rgba(EMBER, 0.6 * lock));
      glow.addColorStop(1, rgba(EMBER, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      ctx.fillStyle = lock > 0.5 ? 'rgb(255,134,48)' : 'rgb(245,243,238)';
      ctx.beginPath();
      ctx.arc(x, y, 1 + 2.2 * lock, 0, TAU);
      ctx.fill();
    }
    function text(str, x, y, align, a) {
      ctx.fillStyle = rgba(BONE, a);
      ctx.font = '500 ' + (L.w < 600 ? 10 : 11) + 'px ' + MONO;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
      ctx.textBaseline = 'bottom';
      ctx.textAlign = align;
      ctx.fillText(str, x, y);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
    /* a leader line that draws itself: from (x0,y0) through (x1,y1) to (x2,y2), k of the way */
    function leader(x0, y0, x1, y1, x2, y2, k, label, align, a) {
      if (k <= 0 || a <= 0.01) return;
      var l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
      var d = k * (l1 + l2);
      ctx.strokeStyle = rgba(BONE, 0.38 * a);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      if (d <= l1) ctx.lineTo(x0 + (x1 - x0) * d / l1, y0 + (y1 - y0) * d / l1);
      else { ctx.lineTo(x1, y1); ctx.lineTo(x1 + (x2 - x1) * (d - l1) / l2, y1 + (y2 - y1) * (d - l1) / l2); }
      ctx.stroke();
      ctx.fillStyle = rgba(BONE, 0.7 * a);
      ctx.fillRect(x0 - 1.5, y0 - 1.5, 3, 3);
      var ta = range(k, 0.75, 1) * a;
      if (ta > 0.01) text(label, x2, align === 'center' ? y2 + 20 : y2 - 8, align, 0.85 * ta);
    }

    /* under the points */
    function drawUnder(t) {
      var w0 = weight(0), w1 = weight(1), w2 = weight(2), w3 = weight(3), w4 = weight(4);
      var x, g;
      if (w0 > 0.01) {
        /* a soft dune under the band */
        ctx.globalAlpha = w0;
        ctx.beginPath();
        ctx.moveTo(0, L.h);
        for (x = 0; x <= L.w + 24; x += 24) ctx.lineTo(x, bandY(x / L.w, t) - L.bh * 1.05);
        ctx.lineTo(L.w, L.h);
        ctx.closePath();
        g = ctx.createLinearGradient(0, L.h * 0.45, 0, L.h);
        g.addColorStop(0, 'rgba(255,255,255,0.06)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.014)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fill();
      }
      if (w1 > 0.01) {
        /* warmth behind the one point */
        var rr = L.ms * 9;
        ctx.globalAlpha = w1;
        g = ctx.createRadialGradient(L.mx, L.my, 0, L.mx, L.my, rr);
        g.addColorStop(0, rgba(EMBER, 0.32));
        g.addColorStop(0.35, rgba(EMBER, 0.08));
        g.addColorStop(1, rgba(EMBER, 0));
        ctx.fillStyle = g;
        ctx.fillRect(L.mx - rr, L.my - rr, rr * 2, rr * 2);
      }
      if (w2 > 0.01) {
        /* the board's lines, in the same perspective as its chips */
        var pitch = CAM.pitch, hx = GC / 2 * pitch, hy = GR / 2 * pitch, a = {}, b = {}, i;
        ctx.lineWidth = 1;
        for (i = 0; i <= GC; i++) {
          var X = (i - GC / 2) * pitch;
          project(X, -hy - pitch * 0.5, a); project(X, hy + pitch * 0.5, b);
          ctx.strokeStyle = 'rgba(255,255,255,' + ((i === 0 || i === GC ? 0.22 : 0.07) * w2) + ')';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        for (i = 0; i <= GR; i++) {
          var Y = (i - GR / 2) * pitch;
          project(-hx - pitch * 0.5, Y, a); project(hx + pitch * 0.5, Y, b);
          ctx.strokeStyle = 'rgba(255,255,255,' + ((i === 0 || i === GR ? 0.22 : 0.07) * w2) + ')';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        /* small nodes where some lines cross */
        ctx.fillStyle = 'rgba(245,243,238,' + (0.5 * w2) + ')';
        for (i = 0; i <= GC; i += 2) {
          for (var j = (i % 4 === 0 ? 0 : 1); j <= GR; j += 2) {
            project((i - GC / 2) * pitch, (j - GR / 2) * pitch, a);
            ctx.fillRect(a.x - 1.5, a.y - 1.5, 3, 3);
          }
        }
      }
      if (w3 > 0.01) {
        var R = GL.R, cx = L.fx, cy = L.fy;
        ctx.globalAlpha = w3;
        g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.1);
        g.addColorStop(0, rgba(EMBER, 0.34));
        g.addColorStop(0.32, rgba(EMBER, 0.13));
        g.addColorStop(1, rgba(EMBER, 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - R * 2.2, cy - R * 2.2, R * 4.4, R * 4.4);
        g = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
        g.addColorStop(0, 'rgb(34,19,10)');
        g.addColorStop(1, 'rgb(12,8,6)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.fill();
      }
      if (w4 > 0.01) {
        ctx.globalAlpha = w4;
        g = ctx.createRadialGradient(L.fx, L.fy, 0, L.fx, L.fy, L.maxR * 0.85);
        g.addColorStop(0, rgba(EMBER, 0.11));
        g.addColorStop(1, rgba(EMBER, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, L.w, L.h);
        /* faint survey lines through the middle */
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(0, Math.round(L.fy), L.w, 1);
        ctx.fillRect(Math.round(L.fx), 0, 1, L.h);
      }
      ctx.globalAlpha = 1;
    }

    /* over the points */
    function drawOver(t, still) {
      var w0 = weight(0), w1 = weight(1), w3 = weight(3), w5 = weight(5);
      /* labels and brackets leave faster than the points do */
      if (w0 > 0.01 || seek.target < 0) drawSeeker(t, w0 * w0 * w0, still);
      if (w1 > 0.01 && !L.m) {
        /* what the mark stands for */
        w1 = w1 * w1 * w1;
        var k = L.ms, hold = ST.a === 1 && ST.T === 0 ? ST.ha : ST.a === 1 ? 1 : 0;
        var lx = L.mx - 18 * k, rx = L.mx + 18 * k, by = L.my + 11 * k, cy = L.my - 2 * k;
        leader(lx, cy, lx - 30, cy - 30, lx - 30 - 120, cy - 30, easeOut(range(hold, 0.02, 0.4)), 'FIRST CALL', 'left', w1);
        leader(rx, cy + 4 * k, rx + 30, cy + 4 * k + 30, rx + 30 + 120, cy + 4 * k + 30, easeOut(range(hold, 0.12, 0.5)), 'SIGNED OFFER', 'right', w1);
        leader(L.mx, L.my + 4.6 * k, L.mx, by + 14, L.mx, by + 34, easeOut(range(hold, 0.22, 0.6)), 'THE HIRE', 'center', w1);
      }
      if (w3 > 0.01) {
        ctx.strokeStyle = 'rgba(255,150,80,' + (0.22 * w3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(L.fx, L.fy, GL.R, 0, TAU);
        ctx.stroke();
      }
      if (w5 > 0.01) {
        /* the brackets find one person in the cloud */
        var hold5 = ST.a === 5 ? ST.ha : 0;
        var lock = smooth(range(hold5, 0.05, 0.45)) * w5;
        if (lock > 0.01) {
          var px = drawnX[cloudPick], py = drawnY[cloudPick];
          ctx.globalAlpha = lock;
          glowDot(px, py, lock, 30);
          brackets(px, py, 14 + (1 - lock) * 22, 0.92);
          ctx.globalAlpha = 1;
        }
      }
    }

    /* ---------- one frame ---------- */
    var sx = new Float32Array(N), sy = new Float32Array(N), ex = new Float32Array(N), ey = new Float32Array(N);
    var skey = new Uint8Array(N);
    function paint(pr, t, still) {
      state(pr);
      var holdBoard = ST.a === 2 ? ST.ha : ST.b === 2 ? ST.hb : 0;
      if (ST.a === 2 || ST.b === 2) boardCam(holdBoard, t);
      if (ST.a === 3 || ST.b === 3) globeCam(ST.a === 3 ? ST.ha : 0, t);

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, L.w, L.h);
      drawUnder(t);

      var fa = FORMS[ST.a], fb = FORMS[ST.b], T = ST.T, mixing = T > 0;
      var swirlR = L.R * (L.m ? 0.5 : 0.7);
      var lastColor = -1, ns = 0, i, p, x, y, a, s, wv, len, ang;
      for (i = 0; i < N; i++) {
        p = P[i];
        fa(p, t, ST.ha, o1);
        if (mixing) {
          fb(p, t, ST.hb, o2);
          var k = smooth(clamp((T - p.d * 0.42) / 0.58, 0, 1));
          var sw = Math.sin(k * Math.PI) * swirlR * (0.25 + 0.5 * p.q);
          x = o1.x + (o2.x - o1.x) * k + Math.cos(p.ph + T * 3) * sw;
          y = o1.y + (o2.y - o1.y) * k + Math.sin(p.ph * 1.7 + T * 3) * sw;
          a = o1.a + (o2.a - o1.a) * k;
          s = o1.s + (o2.s - o1.s) * k;
          wv = o1.w + (o2.w - o1.w) * k;
          len = o1.len + (o2.len - o1.len) * k;
          ang = o2.len > o1.len ? o2.ang : o1.ang;
        } else {
          x = o1.x; y = o1.y; a = o1.a; s = o1.s; wv = o1.w; len = o1.len; ang = o1.ang;
        }
        drawnX[i] = x; drawnY[i] = y;
        if (a <= 0.01) continue;
        var cidx = Math.max(0, Math.min(20, Math.round(wv * 10)));
        if (len > 0.8) {
          /* streaks are drawn together below, grouped by color and opacity */
          sx[ns] = x; sy[ns] = y; ex[ns] = x + Math.cos(ang) * len; ey[ns] = y + Math.sin(ang) * len;
          skey[ns] = cidx * 4 + Math.min(3, Math.floor(a * 4));
          ns++;
          continue;
        }
        if (cidx !== lastColor) { ctx.fillStyle = COLORS[cidx]; lastColor = cidx; }
        ctx.globalAlpha = a > 1 ? 1 : a;
        ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s);
      }
      if (ns) {
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        var done = {};
        for (var n = 0; n < ns; n++) {
          var key = skey[n];
          if (done[key]) continue;
          done[key] = true;
          ctx.strokeStyle = COLORS[key >> 2];
          ctx.globalAlpha = ((key & 3) + 0.6) / 4;
          ctx.beginPath();
          for (var m = n; m < ns; m++) {
            if (skey[m] !== key) continue;
            ctx.moveTo(sx[m], sy[m]);
            ctx.lineTo(ex[m], ey[m]);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      drawOver(t, still);
    }

    /* ---------- the words, the readout and the cue ---------- */
    var active = 0, lastCopyP = -1;
    function copy(pr) {
      if (Math.abs(pr - lastCopyP) < 0.00005) return;
      lastCopyP = pr;
      var best = 0, bestK = active;
      for (var k = 0; k < inners.length; k++) {
        var tin = k === 0 ? 1 : easeOut(range(pr, ARRIVE[k] - 0.05, ARRIVE[k] - 0.004));
        var tout = k === inners.length - 1 ? 0 : range(pr, LEAVE[k], LEAVE[k] + 0.035);
        var op = tin * (1 - tout);
        var el = inners[k];
        el.style.opacity = op.toFixed(3);
        var dy = (1 - tin) * 36 - tout * 36;
        el.style.transform = dy ? 'translate3d(0,' + dy.toFixed(1) + 'px,0)' : '';
        chapters[k].classList.toggle('is-active', op > 0.5);
        if (op > best) { best = op; bestK = k; }
      }
      if (best > 0.05 && bestK !== active) {
        active = bestK;
        hudNum.textContent = HUD[active][0];
        hudName.textContent = HUD[active][1];
      }
      shade.style.opacity = Math.max(weight(2), weight(3), weight(4), weight(5)).toFixed(3);
      hudBar.style.transform = 'scaleX(' + pr.toFixed(4) + ')';
      hud.style.opacity = (range(pr, 0.015, 0.06) * (1 - range(pr, 0.975, 1))).toFixed(3);
      if (cue) cue.style.opacity = (1 - range(pr, 0.004, 0.03)).toFixed(3);
    }

    /* ---------- keyboard: tabbing into a chapter brings it on screen ---------- */
    stage.addEventListener('focusin', function (e) {
      var ch = e.target.closest && e.target.closest('.chapter');
      if (!ch) return;
      var k = +ch.getAttribute('data-chapter');
      var mid = (ARRIVE[k] + Math.min(0.99, LEAVE[k])) / 2;
      var top = stage.getBoundingClientRect().top + window.scrollY;
      S.to(top + mid * (stage.offsetHeight - window.innerHeight), true);
    });

    /* ---------- run ---------- */
    layout();
    var dirty = true;
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { if (layout()) dirty = true; }).observe(canvas);
    } else {
      window.addEventListener('resize', function () { if (layout()) dirty = true; });
    }
    var t0 = performance.now(), lastP = -1;
    S.drive(stage, function (pr) {
      if (!L.w && !layout()) return;
      /* with reduced motion nothing moves on its own, so only redraw when the scroll moves */
      if (reduce && pr === lastP && !dirty) return;
      dirty = false;
      lastP = pr;
      var t = reduce ? STILL : (performance.now() - t0) / 1000;
      paint(pr, t, reduce);
      copy(pr);
    }, true);
  }
})();
