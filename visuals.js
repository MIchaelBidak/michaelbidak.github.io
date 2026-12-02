/* The Bidak Group: visuals.js
   Draws the animated pictures on the site. No dependencies.

   Any <canvas data-visual="NAME"> on a page gets the drawing with that name:
     field   home hero: a drifting field of points, brackets lock onto one of them
     grid    engineering: a matrix where one cell at a time lights up
     sphere  leadership: a slowly turning globe of points
     burst   go-to-market: dashes flying out from a center
     cloud   candidates: a loose cloud of points
     wave    call-to-action cards: a rolling surface of points
     stream  page heroes: a streak of points
     signs, arcs   small pictures for article cards

   Drawings pause when they scroll off screen, and show one still frame for
   visitors who have asked their device to reduce motion. */
(function () {
  'use strict';

  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var TAU = Math.PI * 2;
  var BONE = [245, 243, 238];
  var EMBER = [231, 98, 15];
  var AMBER = [255, 170, 90];
  var MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

  /* ---------- small helpers ---------- */

  /* Repeatable random numbers, so each drawing looks the same on every visit. */
  function rng(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* Roughly bell-shaped number between -1 and 1. */
  function gauss(r) { return (r() + r() + r() + r() - 2) / 2; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mix(a, b, k) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * k),
      Math.round(a[1] + (b[1] - a[1]) * k),
      Math.round(a[2] + (b[2] - a[2]) * k)
    ];
  }
  function ease(k) { return k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); }
  /* Where the drawing is centered: left of middle on wide screens (the words sit on
     the right), dead center on phones. */
  function focusX(el, w) {
    if (w < 760) return 0.5;
    var f = parseFloat(el.getAttribute('data-focus'));
    return isNaN(f) ? 0.5 : f;
  }

  var V = {};

  /* ---------- field: the home hero ---------- */
  V.field = {
    init: function (s, w, h, el) {
      var r = rng(7);
      var n = Math.round(Math.max(480, Math.min(3000, (w * h) / 380)));
      s.p = [];
      for (var i = 0; i < n; i++) {
        var g = gauss(r);
        s.p.push({
          x: r() * 1.1,
          off: g,
          v: 0.003 + r() * 0.009,
          size: r() < 0.12 ? 2.2 : r() < 0.5 ? 1.5 : 1,
          tw: r() * TAU,
          a: (0.3 + 0.7 * r()) * (1 - Math.min(1, Math.abs(g) * 1.2) * 0.7)
        });
      }
      s.labels = (el.getAttribute('data-labels') || 'The hire').split('|');
      s.r = rng(99);
      s.li = -1;
      s.target = -1;
      s.phase = 'idle';
      s.pt = 0;
      s.rx = w * 0.5;
      s.ry = h * 0.7;
      s.fromX = s.rx;
      s.fromY = s.ry;
    },
    draw: function (ctx, w, h, t, s, still) {
      /* the band sits in the lower part of the hero so it never runs into the headline */
      var bh = h * 0.13;
      function bandY(xn) {
        return h * (0.71 + 0.05 * Math.sin(xn * 5.2 + t * 0.12) + 0.02 * Math.sin(xn * 11.7 + 1.7 - t * 0.08));
      }
      function pos(p) {
        var xn = ((p.x + t * p.v) % 1.1) - 0.05;
        return { xn: xn, x: xn * w, y: bandY(xn) + p.off * bh * 2 + Math.sin(t * 0.5 + p.tw) * 3 };
      }
      function pick() {
        for (var k = 0; k < 80; k++) {
          var idx = Math.floor(s.r() * s.p.length);
          var c = s.p[idx];
          var q = pos(c);
          if (q.xn > 0.22 && q.xn < 0.78 && Math.abs(c.off) < 0.45 && c.v < 0.009) {
            s.target = idx;
            s.li = (s.li + 1) % s.labels.length;
            s.fromX = s.rx;
            s.fromY = s.ry;
            return;
          }
        }
      }

      /* soft dune under the band */
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (var x = 0; x <= w + 24; x += 24) ctx.lineTo(x, bandY(x / w) - bh * 1.05);
      ctx.lineTo(w, h);
      ctx.closePath();
      var dune = ctx.createLinearGradient(0, h * 0.45, 0, h);
      dune.addColorStop(0, 'rgba(255,255,255,0.06)');
      dune.addColorStop(0.6, 'rgba(255,255,255,0.014)');
      dune.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = dune;
      ctx.fill();

      /* the search: seek a point, lock on, hold, let go, repeat */
      var SEEK = 1.5, HOLD = 3.8, RELEASE = 0.8;
      if (s.target < 0 || s.phase === 'idle') { pick(); s.phase = 'seek'; s.pt = t; }
      if (still) { s.phase = 'lock'; s.pt = t - 1; }
      var tq = pos(s.p[s.target]);
      var dt = t - s.pt;
      var gap = 30, lock = 0, la = 0;
      if (s.phase === 'seek') {
        var k1 = ease(dt / SEEK);
        s.rx = s.fromX + (tq.x - s.fromX) * k1;
        s.ry = s.fromY + (tq.y - s.fromY) * k1;
        gap = 30 - 16 * k1;
        lock = k1;
        if (dt >= SEEK) { s.phase = 'lock'; s.pt = t; }
      } else if (s.phase === 'lock') {
        s.rx = tq.x; s.ry = tq.y;
        gap = 14; lock = 1; la = ease(dt / 0.5);
        if (!still && (dt > HOLD || tq.xn > 0.93)) { s.phase = 'release'; s.pt = t; }
      } else {
        var k2 = ease(dt / RELEASE);
        s.rx = tq.x; s.ry = tq.y;
        gap = 14 + 16 * k2; lock = 1 - k2; la = 1 - k2;
        if (dt >= RELEASE) s.phase = 'idle';
      }

      /* the field */
      ctx.fillStyle = 'rgb(245,243,238)';
      for (var i = 0; i < s.p.length; i++) {
        if (i === s.target) continue;
        var p = s.p[i];
        var q = pos(p);
        ctx.globalAlpha = p.a * (0.72 + 0.28 * Math.sin(t * 1.1 + p.tw));
        ctx.fillRect(q.x, q.y, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      /* the one point */
      var glow = ctx.createRadialGradient(tq.x, tq.y, 0, tq.x, tq.y, 28);
      glow.addColorStop(0, rgba(EMBER, 0.6 * lock));
      glow.addColorStop(1, rgba(EMBER, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(tq.x - 28, tq.y - 28, 56, 56);
      ctx.fillStyle = rgba(mix(BONE, [255, 134, 48], lock), 1);
      ctx.beginPath();
      ctx.arc(tq.x, tq.y, 1 + 2.2 * lock, 0, TAU);
      ctx.fill();

      /* the brackets */
      var a = 6;
      ctx.strokeStyle = rgba(BONE, 0.92);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(s.rx - gap + a, s.ry - gap); ctx.lineTo(s.rx - gap, s.ry - gap);
      ctx.lineTo(s.rx - gap, s.ry + gap); ctx.lineTo(s.rx - gap + a, s.ry + gap);
      ctx.moveTo(s.rx + gap - a, s.ry - gap); ctx.lineTo(s.rx + gap, s.ry - gap);
      ctx.lineTo(s.rx + gap, s.ry + gap); ctx.lineTo(s.rx + gap - a, s.ry + gap);
      ctx.stroke();

      /* the role being filled */
      if (la > 0.01) {
        var dir = s.rx > w * 0.6 ? -1 : 1;
        var x1 = s.rx + dir * (gap + 8), y1 = s.ry - gap - 6;
        var x2 = x1 + dir * 24, y2 = y1 - 24;
        var x3 = x2 + dir * (w < 600 ? 84 : 128);
        ctx.strokeStyle = rgba(BONE, 0.34 * la);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y2);
        ctx.stroke();
        ctx.fillStyle = rgba(BONE, 0.8 * la);
        ctx.font = '500 ' + (w < 600 ? 10 : 11) + 'px ' + MONO;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
        ctx.textBaseline = 'bottom';
        ctx.textAlign = dir > 0 ? 'left' : 'right';
        ctx.fillText(s.labels[s.li].toUpperCase(), x2 + dir * 3, y2 - 7);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      }
    }
  };

  /* ---------- grid: engineering ---------- */
  V.grid = {
    init: function (s, w, h) {
      var r = rng(11);
      var pitch = w < 760 ? 58 : Math.max(84, Math.min(118, w / 12.3));
      var tints = [[126, 150, 150], [132, 110, 122], [124, 122, 100], [108, 116, 138], [150, 146, 138]];
      s.pitch = pitch;
      s.cols = Math.ceil(w / pitch) + 1;
      s.rows = Math.ceil(h / pitch) + 1;
      s.cells = [];
      for (var row = 0; row < s.rows; row++) {
        for (var col = 0; col < s.cols; col++) {
          var grp = Math.floor(col / 4) * 3 + Math.floor(row / 3) * 5;
          var lit = r() < 0.17;
          s.cells.push({
            c: col, r: row, tint: tints[grp % 5],
            base: lit ? 0.4 + r() * 0.5 : 0.07 + r() * 0.16,
            ph: r() * TAU, sp: 0.12 + r() * 0.45
          });
        }
      }
      s.pulses = [];
      for (var i = 0; i < 12; i++) {
        var vert = r() < 0.5;
        s.pulses.push({
          vert: vert,
          line: Math.floor(r() * (vert ? s.cols : s.rows)),
          pos: r(),
          v: (0.02 + r() * 0.05) * (r() < 0.5 ? -1 : 1)
        });
      }
      s.nodes = [];
      for (var j = 0; j < 44; j++) s.nodes.push({ c: Math.floor(r() * s.cols), r: Math.floor(r() * s.rows) });
      s.r = rng(5);
      s.flash = Math.floor(s.r() * s.cells.length);
      s.flashT = 0;
    },
    draw: function (ctx, w, h, t, s) {
      var p = s.pitch, sq = p * 0.52, o = (p - sq) / 2, ox = -p * 0.32, oy = -p * 0.2;
      if (t - s.flashT > 2.8) { s.flash = Math.floor(s.r() * s.cells.length); s.flashT = t; }
      var i, c, a;
      for (i = 0; i < s.cells.length; i++) {
        c = s.cells[i];
        a = c.base * (0.72 + 0.28 * Math.sin(t * c.sp + c.ph));
        var col = c.tint;
        if (i === s.flash) {
          var k = Math.max(0, 1 - (t - s.flashT) / 2.4);
          k = k * k;
          a = a + (0.92 - a) * k;
          col = mix(c.tint, EMBER, k);
        }
        ctx.fillStyle = rgba(col, a);
        ctx.fillRect(ox + c.c * p + o, oy + c.r * p + o, sq, sq);
      }
      /* lines: faint everywhere, doubled and brighter between groups */
      for (i = 0; i <= s.cols; i++) {
        var x = Math.round(ox + i * p);
        if (i % 4 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(x - 3, 0, 1, h); ctx.fillRect(x + 3, 0, 1, h);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.055)';
          ctx.fillRect(x, 0, 1, h);
        }
      }
      for (i = 0; i <= s.rows; i++) {
        var y = Math.round(oy + i * p);
        if (i % 3 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(0, y - 3, w, 1); ctx.fillRect(0, y + 3, w, 1);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.055)';
          ctx.fillRect(0, y, w, 1);
        }
      }
      ctx.fillStyle = 'rgba(245,243,238,0.55)';
      for (i = 0; i < s.nodes.length; i++) {
        ctx.fillRect(Math.round(ox + s.nodes[i].c * p) - 1, Math.round(oy + s.nodes[i].r * p) - 1, 3, 3);
      }
      /* small signals travelling along the lines */
      for (i = 0; i < s.pulses.length; i++) {
        var pu = s.pulses[i];
        var d = (((pu.pos + t * pu.v) % 1) + 1) % 1;
        for (var tail = 0; tail < 6; tail++) {
          var dd = d - tail * 0.006 * (pu.v > 0 ? 1 : -1);
          ctx.fillStyle = rgba(BONE, 0.9 - tail * 0.15);
          if (pu.vert) ctx.fillRect(Math.round(ox + pu.line * p) - 1, dd * h, 3, 3);
          else ctx.fillRect(dd * w, Math.round(oy + pu.line * p) - 1, 3, 3);
        }
      }
    }
  };

  /* ---------- sphere: leadership ---------- */
  V.sphere = {
    init: function (s, w, h, el) {
      var r = rng(17);
      var n = w < 760 ? 1500 : 3600;
      s.fx = focusX(el, w);
      s.p = [];
      for (var i = 0; i < n; i++) {
        /* scattered evenly over the globe, but not in a neat pattern */
        var y = 2 * r() - 1;
        var rad = Math.sqrt(1 - y * y);
        var th = r() * TAU;
        s.p.push({ x: Math.cos(th) * rad, y: y, z: Math.sin(th) * rad, heat: r(), size: r() < 0.2 ? 2.4 : 1.5, ph: r() * TAU, a: 0.45 + r() * 0.55 });
      }
    },
    draw: function (ctx, w, h, t, s) {
      var cx = w * s.fx, cy = h * 0.5;
      var R = w < 760 ? Math.min(w * 0.36, h * 0.4) : Math.min(w * 0.19, h * 0.36);
      var halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.1);
      halo.addColorStop(0, rgba(EMBER, 0.34));
      halo.addColorStop(0.32, rgba(EMBER, 0.13));
      halo.addColorStop(1, rgba(EMBER, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(cx - R * 2.2, cy - R * 2.2, R * 4.4, R * 4.4);

      var body = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
      body.addColorStop(0, 'rgb(34,19,10)');
      body.addColorStop(1, 'rgb(12,8,6)');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();

      var ang = t * 0.11, ca = Math.cos(ang), sa = Math.sin(ang);
      var tilt = 0.38, ct = Math.cos(tilt), st = Math.sin(tilt);
      for (var i = 0; i < s.p.length; i++) {
        var p = s.p[i];
        var x1 = p.x * ca + p.z * sa;
        var z1 = -p.x * sa + p.z * ca;
        var y2 = p.y * ct - z1 * st;
        var z2 = p.y * st + z1 * ct;
        if (z2 < -0.05) continue;
        var a = p.a * (0.45 + 0.55 * Math.max(0, z2)) * (0.78 + 0.22 * Math.sin(t * 1.4 + p.ph));
        var col = p.heat < 0.6 ? mix(EMBER, AMBER, p.heat / 0.6) : mix(AMBER, [255, 236, 170], (p.heat - 0.6) / 0.4);
        ctx.fillStyle = rgba(col, a);
        ctx.fillRect(cx + x1 * R, cy + y2 * R, p.size, p.size);
      }
      ctx.strokeStyle = 'rgba(255,150,80,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.stroke();
    }
  };

  /* ---------- burst: go-to-market ---------- */
  V.burst = {
    init: function (s, w, h, el) {
      var r = rng(23);
      s.fx = focusX(el, w);
      s.dust = [];
      var n = w < 760 ? 600 : 1200;
      for (var i = 0; i < n; i++) {
        s.dust.push({ ang: r() * TAU, rad: Math.abs(gauss(r)) * 1.5, a: 0.25 + r() * 0.75, ph: r() * TAU, warm: r() });
      }
      s.dash = [];
      var m = w < 760 ? 64 : 140;
      for (var j = 0; j < m; j++) {
        s.dash.push({ ang: r() * TAU, sp: 0.035 + r() * 0.07, off: r(), len: 5 + r() * 16, warm: r() });
      }
    },
    draw: function (ctx, w, h, t, s) {
      var cx = w * s.fx, cy = h * 0.5;
      var maxR = Math.sqrt(w * w + h * h) * 0.52;
      var R = Math.min(w, h) * 0.26;
      var bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.85);
      bg.addColorStop(0, rgba(EMBER, 0.09));
      bg.addColorStop(1, rgba(EMBER, 0));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      /* a faint cross with a few markers, like survey lines */
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(0, Math.round(cy), w, 1);
      ctx.fillRect(Math.round(cx), 0, 1, h);
      ctx.fillStyle = 'rgba(245,243,238,0.22)';
      var marks = [[-0.38, 0], [0, 0], [0.07, 0], [0, -0.3], [-0.38, 0.48]];
      for (var k = 0; k < marks.length; k++) {
        ctx.fillRect(Math.round(cx + marks[k][0] * w) - 6, Math.round(cy + marks[k][1] * h) - 6, 12, 12);
      }

      var i, d;
      for (i = 0; i < s.dust.length; i++) {
        d = s.dust[i];
        var da = d.ang + t * 0.025;
        ctx.fillStyle = rgba(d.warm < 0.5 ? BONE : AMBER, d.a * (0.6 + 0.4 * Math.sin(t * 1.6 + d.ph)) * 0.8);
        ctx.fillRect(cx + Math.cos(da) * d.rad * R, cy + Math.sin(da) * d.rad * R * 0.82, 1.1, 1.1);
      }
      ctx.lineWidth = 1.5;
      for (i = 0; i < s.dash.length; i++) {
        d = s.dash[i];
        var u = (d.off + t * d.sp) % 1;
        var rad = R * 0.9 + u * maxR;
        var len = d.len * (0.5 + u * 2.2);
        var co = Math.cos(d.ang), si = Math.sin(d.ang);
        ctx.strokeStyle = rgba(d.warm < 0.7 ? [226, 142, 84] : [240, 190, 150], Math.sin(u * Math.PI) * 0.85);
        ctx.beginPath();
        ctx.moveTo(cx + co * rad, cy + si * rad);
        ctx.lineTo(cx + co * (rad + len), cy + si * (rad + len));
        ctx.stroke();
      }
    }
  };

  /* ---------- cloud: candidates ---------- */
  V.cloud = {
    init: function (s, w, h, el) {
      var r = rng(31);
      var fx = focusX(el, w);
      var n = Math.round(Math.max(1100, Math.min(4200, (w * h) / 230)));
      var cx = w * fx, cy = h * 0.48;
      var rx = w < 760 ? w * 0.46 : Math.min(w * 0.3, 470);
      var ry = w < 760 ? h * 0.42 : Math.min(h * 0.38, 290);
      s.p = [];
      var tries = 0;
      while (s.p.length < n && tries < n * 14) {
        tries++;
        var a = r() * TAU, d = Math.sqrt(r());
        var ux = Math.cos(a) * d, uy = Math.sin(a) * d;
        var edge = 0.74 + 0.18 * Math.sin(a * 3 + 0.6) + 0.1 * Math.sin(a * 5 + 2.1);
        if (d > edge) continue;
        var nz = Math.sin(ux * 5.3 + 1.3) * Math.cos(uy * 4.7 + 0.4) + 0.6 * Math.sin(ux * 9.1 + uy * 7.7) + 0.3 * Math.cos(ux * 17.3 - uy * 13.9);
        if (nz < -0.6 + r() * 0.55) continue;
        s.p.push({
          x: cx + ux * rx * 1.3, y: cy + uy * ry * 1.3,
          o: 1.5 + r() * 5, sp: 0.15 + r() * 0.5, ph: r() * TAU,
          a: 0.3 + r() * 0.7, size: r() < 0.2 ? 1.7 : 1.1
        });
      }
    },
    draw: function (ctx, w, h, t, s) {
      ctx.fillStyle = 'rgb(245,243,238)';
      for (var i = 0; i < s.p.length; i++) {
        var p = s.p[i];
        ctx.globalAlpha = p.a * (0.7 + 0.3 * Math.sin(t * 0.9 + p.ph * 2));
        ctx.fillRect(
          p.x + Math.cos(t * p.sp + p.ph) * p.o + Math.sin(t * 0.13 + p.y * 0.01) * 6,
          p.y + Math.sin(t * p.sp * 0.8 + p.ph) * p.o,
          p.size, p.size
        );
      }
      ctx.globalAlpha = 1;
    }
  };

  /* ---------- wave: call-to-action cards ---------- */
  V.wave = {
    init: function (s, w, h, el) {
      var r = rng(41);
      var cols = w < 760 ? 64 : 130, rows = 44;
      s.fx = el.hasAttribute('data-focus') ? focusX(el, w) : (w < 760 ? 0.5 : 0.68);
      s.p = [];
      for (var j = 0; j < rows; j++) {
        for (var i = 0; i < cols; i++) {
          s.p.push({
            xn: i / (cols - 1) - 0.5 + (r() - 0.5) * 0.012,
            z: Math.min(1, Math.max(0, j / (rows - 1) + (r() - 0.5) * 0.02)),
            a: 0.45 + r() * 0.55, ph: r() * TAU
          });
        }
      }
    },
    draw: function (ctx, w, h, t, s) {
      var cx = w * s.fx, y0 = h * 0.3;
      var bg = ctx.createRadialGradient(cx, h * 0.62, 0, cx, h * 0.62, Math.max(w, h) * 0.6);
      bg.addColorStop(0, rgba(EMBER, 0.16));
      bg.addColorStop(1, rgba(EMBER, 0));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < s.p.length; i++) {
        var p = s.p[i];
        var persp = 0.3 + p.z * 1.05;
        var mound = Math.exp(-((p.xn * 2.4) * (p.xn * 2.4) + ((p.z - 0.5) * 2.7) * ((p.z - 0.5) * 2.7)) * 3) * (0.9 + 0.1 * Math.sin(t * 0.55));
        var ripple = Math.sin(p.xn * 15 + t * 0.6 + p.z * 6) * 3.5 + Math.sin(p.z * 19 - t * 0.8 + p.xn * 5) * 2.5;
        var x = cx + p.xn * w * 1.7 * persp;
        var y = y0 + p.z * p.z * h * 0.74 - mound * h * 0.42 * persp - ripple * persp;
        var col = mix(mix(EMBER, AMBER, Math.min(1, mound * 1.3)), [255, 232, 190], Math.max(0, mound - 0.55) * 1.6);
        ctx.fillStyle = rgba(col, p.a * (0.12 + 0.88 * p.z) * (0.75 + 0.25 * Math.sin(t * 1.2 + p.ph)));
        var sz = 0.9 + p.z * 1.1;
        ctx.fillRect(x, y, sz, sz);
      }
    }
  };

  /* ---------- stream: inner page heroes ---------- */
  V.stream = {
    init: function (s, w, h) {
      var r = rng(53);
      var n = w < 760 ? 520 : 1000;
      s.p = [];
      for (var i = 0; i < n; i++) {
        s.p.push({ u: r(), g: gauss(r), sp: 0.008 + r() * 0.02, a: 0.3 + r() * 0.7, warm: r() < 0.06, ph: r() * TAU, size: r() < 0.15 ? 1.8 : 1.1 });
      }
    },
    draw: function (ctx, w, h, t, s) {
      var x0 = w * 0.16, y0 = h * 0.2, x1 = w * 0.96, y1 = h * 0.82;
      var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy);
      var nx = -dy / len, ny = dx / len;
      for (var i = 0; i < s.p.length; i++) {
        var p = s.p[i];
        var u = (p.u + t * p.sp) % 1;
        var spread = (5 + u * u * 96) * p.g * 2;
        var bend = Math.sin(u * 3.4 + 0.4) * 26;
        var x = x0 + dx * u + nx * (spread + bend);
        var y = y0 + dy * u + ny * (spread + bend);
        var a = p.a * Math.sin(u * Math.PI) * (0.7 + 0.3 * Math.sin(t * 1.3 + p.ph));
        ctx.fillStyle = rgba(p.warm ? [255, 134, 48] : BONE, a);
        ctx.fillRect(x, y, p.size + u * 0.6, p.size + u * 0.6);
      }
    }
  };

  /* ---------- signs: card picture, eight markers lighting up in turn ---------- */
  V.signs = {
    init: function (s, w, h) {
      var r = rng(61);
      s.hgt = [];
      for (var i = 0; i < 8; i++) s.hgt.push(0.22 + r() * 0.34);
    },
    draw: function (ctx, w, h, t, s) {
      var base = h * 0.72, left = w * 0.1, span = w * 0.8;
      var i, x;
      ctx.fillStyle = 'rgba(245,243,238,0.22)';
      for (i = 0; i <= 64; i++) ctx.fillRect(Math.round(left + (span * i) / 64), base, 1, i % 8 === 4 ? 7 : 4);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(left, Math.round(base) - 1, span, 1);
      var lit = Math.floor((t * 0.8) % 11);
      for (i = 0; i < 8; i++) {
        x = Math.round(left + (span * (i + 0.5)) / 8);
        var on = i < lit;
        var top = base - s.hgt[i] * h;
        ctx.fillStyle = on ? rgba(EMBER, 0.85) : 'rgba(245,243,238,0.2)';
        ctx.fillRect(x, top, 1, base - top);
        if (on) {
          var g = ctx.createRadialGradient(x, top, 0, x, top, 14);
          g.addColorStop(0, rgba(EMBER, 0.55));
          g.addColorStop(1, rgba(EMBER, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x - 14, top - 14, 28, 28);
        }
        ctx.fillStyle = on ? 'rgb(255,150,70)' : 'rgba(245,243,238,0.45)';
        ctx.fillRect(x - 2, top - 2, 5, 5);
      }
    }
  };

  /* ---------- arcs: card picture, links between points on a line ---------- */
  V.arcs = {
    init: function (s, w, h) {
      var r = rng(71);
      s.arcs = [];
      var xs = [0.08, 0.2, 0.31, 0.45, 0.52, 0.66, 0.74, 0.86, 0.94];
      var pairs = [[0, 8], [0, 5], [1, 4], [3, 7], [5, 8], [2, 3], [6, 7]];
      for (var i = 0; i < pairs.length; i++) {
        s.arcs.push({ a: xs[pairs[i][0]], b: xs[pairs[i][1]], warm: r() < 0.6, ph: r() });
      }
      s.xs = xs;
    },
    draw: function (ctx, w, h, t, s) {
      var base = h * 0.76, left = w * 0.06, span = w * 0.88;
      var i;
      ctx.fillStyle = 'rgba(245,243,238,0.2)';
      for (i = 0; i <= 72; i++) ctx.fillRect(Math.round(left + (span * i) / 72), base, 1, 4);
      ctx.lineWidth = 1;
      for (i = 0; i < s.arcs.length; i++) {
        var a = s.arcs[i];
        var xa = left + a.a * span, xb = left + a.b * span;
        var cx = (xa + xb) / 2, rx = (xb - xa) / 2, ry = Math.min(rx * 0.8, h * 0.58);
        ctx.strokeStyle = a.warm ? rgba(EMBER, 0.42) : 'rgba(245,243,238,0.2)';
        ctx.beginPath();
        ctx.ellipse(cx, base, rx, ry, 0, Math.PI, TAU);
        ctx.stroke();
        /* one signal riding each link */
        var u = (a.ph + t * (0.05 + i * 0.008)) % 1;
        var th = Math.PI + u * Math.PI;
        ctx.fillStyle = a.warm ? 'rgb(255,150,70)' : 'rgba(245,243,238,0.8)';
        ctx.fillRect(cx + Math.cos(th) * rx - 1.5, base + Math.sin(th) * ry - 1.5, 3, 3);
      }
      ctx.fillStyle = 'rgba(245,243,238,0.7)';
      for (i = 0; i < s.xs.length; i++) ctx.fillRect(Math.round(left + s.xs[i] * span) - 2, Math.round(base) - 2, 4, 4);
    }
  };

  /* ---------- engine ---------- */
  var items = [];
  var running = false;
  var t0 = performance.now();
  var STILL = 7.3; /* the moment shown when motion is reduced */

  function size(item) {
    var c = item.canvas;
    var w = Math.round(c.clientWidth), h = Math.round(c.clientHeight);
    if (!w || !h) return false;
    if (w === item.w && h === item.h) return false;
    item.w = w;
    item.h = h;
    c.width = Math.round(w * DPR);
    c.height = Math.round(h * DPR);
    item.s = {};
    item.v.init(item.s, w, h, c);
    return true;
  }
  function paint(item, t, still) {
    var ctx = item.ctx;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, item.w, item.h);
    item.v.draw(ctx, item.w, item.h, t, item.s, still);
  }
  function loop() {
    var t = (performance.now() - t0) / 1000;
    var any = false;
    for (var i = 0; i < items.length; i++) {
      if (items[i].visible && items[i].w) { paint(items[i], t + items[i].offset, false); any = true; }
    }
    if (any && !document.hidden) requestAnimationFrame(loop);
    else running = false;
  }
  function kick() {
    if (running || reduce || document.hidden) return;
    running = true;
    requestAnimationFrame(loop);
  }

  function start() {
    var canvases = document.querySelectorAll('canvas[data-visual]');
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var item = e.target._viz;
        if (!item) return;
        item.visible = e.isIntersecting;
        if (item.visible) kick();
      });
    }, { rootMargin: '80px' }) : null;
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function (entries) {
      entries.forEach(function (e) {
        var item = e.target._viz;
        if (item && size(item)) paint(item, STILL + item.offset, reduce);
      });
    }) : null;

    Array.prototype.forEach.call(canvases, function (c, idx) {
      var v = V[c.getAttribute('data-visual')];
      if (!v || !c.getContext) return;
      var item = { canvas: c, ctx: c.getContext('2d'), v: v, s: {}, w: 0, h: 0, visible: !io, offset: idx * 3.7 };
      c._viz = item;
      items.push(item);
      if (size(item)) paint(item, STILL + item.offset, reduce);
      if (io) io.observe(c);
      if (ro) ro.observe(c);
    });
    if (!io) kick();

    document.addEventListener('visibilitychange', kick);
    /* Redraw still frames once the label typeface has loaded. */
    if (reduce && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        items.forEach(function (item) { if (item.w) paint(item, STILL + item.offset, true); });
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
