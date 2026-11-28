/* Projectile Motion — standalone module. Vanilla JS, no dependencies.
   Physics (pure integrate()) is separate from rendering. */
(function () {
  'use strict';

  /* ---------------- utils ---------------- */
  function num(v, fb) { v = parseFloat(v); return isFinite(v) ? v : fb; }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function $(id) { return document.getElementById(id); }
  function setText(id, s) { var el = $(id); if (el) el.textContent = s; }
  function niceCeil(v) {
    if (!(v > 0) || !isFinite(v)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  /* ---------------- pure physics ---------------- */
  var DT = 0.004, TARGET = 75, HIT_R = 3.5;
  function integrate(v0, angDeg, g, drag) {
    var r = angDeg * Math.PI / 180;
    var x = 0, y = 0, vx = v0 * Math.cos(r), vy = v0 * Math.sin(r), t = 0, H = 0;
    var pts = [{ x: 0, y: 0, vx: vx, vy: vy, t: 0 }];
    var n = 0;
    while (t < 60) {
      var v = Math.sqrt(vx * vx + vy * vy);
      var f = 0.5 * drag * v * v;
      var ax = -(f * (vx / Math.max(v, 1e-9)));
      var ay = -g - (f * (vy / Math.max(v, 1e-9)));
      vx += ax * DT; vy += ay * DT;
      x += vx * DT; y += vy * DT; t += DT;
      if (y > H) H = y;
      n++;
      if (n % 5 === 0) pts.push({ x: x, y: Math.max(0, y), vx: vx, vy: vy, t: t });
      if (y <= 0 && t > 0.05) break;
      if (x > 600) break;
    }
    pts.push({ x: x, y: 0, vx: vx, vy: vy, t: t });
    return { pts: pts, R: x, H: H, T: t, stepT: DT * 5 };
  }
  function vacuum(v0, angDeg, g) {
    var r = angDeg * Math.PI / 180;
    return {
      R: v0 * v0 * Math.sin(2 * r) / g,
      H: v0 * v0 * Math.sin(r) * Math.sin(r) / (2 * g),
      T: 2 * v0 * Math.sin(r) / g
    };
  }

  /* ---------------- state ---------------- */
  var S = {
    v0: 32, ang: 45, g: 9.81, drag: 0.005,
    flying: false, progT: 0, playing: true, speed: 1,
    flight: null, s: 5, ox: 60, gy: 360
  };

  /* ---------------- scale + static scene ---------------- */
  function rescale() {
    var F = S.flight;
    var spanX = Math.max(F.R * 1.06, 95);
    var spanY = Math.max(F.H * 1.3, 25);
    S.s = Math.min(560 / spanX, 290 / spanY);
  }
  function X(m) { return S.ox + m * S.s; }
  function Y(m) { return S.gy - m * S.s; }
  function renderScene() {
    var F = S.flight;
    // ticks every 10 m
    var ticks = $('hs-ticks');
    while (ticks.firstChild) ticks.removeChild(ticks.firstChild);
    var NS = 'http://www.w3.org/2000/svg';
    var spanX = Math.max(F.R * 1.06, 95);
    for (var m = 0; m <= spanX + 0.01; m += 10) {
      var m2 = Math.round(m);
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', X(m2)); l.setAttribute('y1', 360);
      l.setAttribute('x2', X(m2)); l.setAttribute('y2', 366);
      l.setAttribute('stroke', '#64748b'); l.setAttribute('stroke-width', 1.5);
      ticks.appendChild(l);
      var t = document.createElementNS(NS, 'text');
      t.setAttribute('x', X(m2)); t.setAttribute('y', 380);
      t.setAttribute('text-anchor', 'middle');
      t.textContent = m2;
      ticks.appendChild(t);
    }
    // ghost predicted path
    var dec = Math.max(1, Math.floor(F.pts.length / 300)), pts = [];
    for (var i = 0; i < F.pts.length; i += dec) pts.push(X(F.pts[i].x).toFixed(1) + ',' + Y(F.pts[i].y).toFixed(1));
    pts.push(X(F.R).toFixed(1) + ',' + Y(0).toFixed(1));
    $('hs-ghost').setAttribute('points', pts.join(' '));
    // cannon + target + ball home
    var r = S.ang * Math.PI / 180;
    $('hs-cannon').setAttribute('transform', 'translate(' + S.ox + ',' + S.gy + ') rotate(' + (-S.ang) + ')');
    $('hs-base').setAttribute('d', 'M' + (S.ox - 26) + ',' + S.gy + ' L' + (S.ox - 15) + ',' + (S.gy - 30) +
      ' L' + (S.ox + 15) + ',' + (S.gy - 30) + ' L' + (S.ox + 26) + ',' + S.gy + ' Z');
    $('hs-target').setAttribute('transform', 'translate(' + X(TARGET) + ',0)');
    if (!S.flying) {
      var mx = S.ox + 48 * Math.cos(r), my = S.gy - 48 * Math.sin(r);
      var b = $('hs-ball');
      b.setAttribute('cx', mx); b.setAttribute('cy', my);
      $('hs-trail').setAttribute('points', '');
    }
    setText('hs-wind-label', S.drag === 0 ? 'vacuum (k = 0)' : 'drag k = ' + S.drag);
  }

  /* ---------------- readouts / status ---------------- */
  function setStatus(cls, msg) {
    var st = $('hs-proj-status');
    st.className = 'hs-status ' + cls;
    st.textContent = msg;
  }
  function showPredicted() {
    var F = S.flight, V = vacuum(S.v0, S.ang, S.g);
    setText('hs-r-t', '—'); setText('hs-r-x', '—'); setText('hs-r-y', '—'); setText('hs-r-v', S.v0 + ' m/s');
    setText('hs-r-r', F.R.toFixed(1) + ' m (vac ' + V.R.toFixed(1) + ')');
    setText('hs-r-h', F.H.toFixed(1) + ' m');
    setText('hs-r-tt', F.T.toFixed(2) + ' s');
    var miss = Math.abs(F.R - TARGET);
    setText('hs-r-hit', miss < HIT_R ? 'predicted HIT' : 'miss by ' + miss.toFixed(1) + ' m');
    setStatus('idle', 'Predicted R = ' + F.R.toFixed(1) + ' m vs vacuum ' + V.R.toFixed(1) + ' m. Press Launch.');
  }
  function refreshAll() {
    S.flight = integrate(S.v0, S.ang, S.g, S.drag);
    rescale();
    renderScene();
    showPredicted();
    renderChart();
    renderObsCalc();
  }

  /* ---------------- flight loop ---------------- */
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.flying && S.playing) {
      S.progT += dt * S.speed;
      var F = S.flight;
      if (S.progT >= F.T) {
        S.flying = false;
        placeBall(F.R, 0);
        drawTrail(F.pts.length - 1);
        var miss = Math.abs(F.R - TARGET);
        setText('hs-r-t', F.T.toFixed(2) + ' s'); setText('hs-r-x', F.R.toFixed(1) + ' m');
        setText('hs-r-y', '0 m');
        var e = F.pts[F.pts.length - 1];
        setText('hs-r-v', Math.sqrt(e.vx * e.vx + e.vy * e.vy).toFixed(1) + ' m/s');
        setText('hs-r-hit', miss < HIT_R ? 'BULLSEYE!' : 'miss by ' + miss.toFixed(1) + ' m');
        setStatus(miss < HIT_R ? 'ok' : 'idle', miss < HIT_R ?
          'Bullseye! Target hit at ' + F.R.toFixed(1) + ' m.' :
          'Landed at ' + F.R.toFixed(1) + ' m — ' + miss.toFixed(1) + ' m from the flag. Adjust and relaunch.');
      } else {
        var pos = posAt(S.progT);
        placeBall(pos.x, pos.y);
        drawTrail(pos.idx);
        setText('hs-r-t', S.progT.toFixed(2) + ' s');
        setText('hs-r-x', pos.x.toFixed(1) + ' m');
        setText('hs-r-y', pos.y.toFixed(1) + ' m');
        setText('hs-r-v', Math.sqrt(pos.vx * pos.vx + pos.vy * pos.vy).toFixed(1) + ' m/s');
      }
    }
    requestAnimationFrame(frame);
  }
  function posAt(t) {
    var P = S.flight.pts, st = S.flight.stepT;
    var f = clamp(t / st, 0, P.length - 1.001);
    var i = Math.floor(f), k = f - i;
    var a = P[i], b = P[Math.min(i + 1, P.length - 1)];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k,
             vx: a.vx + (b.vx - a.vx) * k, vy: a.vy + (b.vy - a.vy) * k, idx: i };
  }
  function placeBall(x, y) {
    var b = $('hs-ball');
    b.setAttribute('cx', X(x)); b.setAttribute('cy', Y(y));
  }
  function drawTrail(upto) {
    var P = S.flight.pts, dec = Math.max(1, Math.floor(P.length / 300)), pts = [];
    for (var i = 0; i <= Math.min(upto, P.length - 1); i += dec)
      pts.push(X(P[i].x).toFixed(1) + ',' + Y(P[i].y).toFixed(1));
    $('hs-trail').setAttribute('points', pts.join(' '));
  }

  /* ---------------- chart + observe + calc ---------------- */
  function chartFrame(svg, xmax, ymax) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var NS = 'http://www.w3.org/2000/svg';
    function el(t, a, p) {
      var e = document.createElementNS(NS, t);
      for (var k in a) e.setAttribute(k, a[k]);
      (p || svg).appendChild(e); return e;
    }
    var L = 40, T = 12, W = 340 - L - 12, H = 190 - T - 32;
    var Xc = function (v) { return L + (v / xmax) * W; };
    var Yc = function (v) { return T + H - (v / ymax) * H; };
    el('line', { x1: L, y1: T, x2: L, y2: T + H, stroke: '#94a3b8', 'stroke-width': 1.5 });
    el('line', { x1: L, y1: T + H, x2: L + W, y2: T + H, stroke: '#94a3b8', 'stroke-width': 1.5 });
    for (var i = 0; i <= 4; i++) {
      var xv = xmax * i / 4, yv = ymax * i / 4;
      el('line', { x1: Xc(xv), y1: T + H, x2: Xc(xv), y2: T + H + 4, stroke: '#94a3b8' });
      var tx = el('text', { x: Xc(xv), y: T + H + 15, 'text-anchor': 'middle', 'font-size': 9, fill: '#5b6b7d' });
      tx.textContent = Math.round(xv) + '°';
      el('line', { x1: L - 4, y1: Yc(yv), x2: L, y2: Yc(yv), stroke: '#94a3b8' });
      var ty = el('text', { x: L - 6, y: Yc(yv) + 3, 'text-anchor': 'end', 'font-size': 9, fill: '#5b6b7d' });
      ty.textContent = Math.round(yv) + 'm';
    }
    return { X: Xc, Y: Yc, el: el };
  }
  function renderChart() {
    var svg = $('hs-chart-range');
    var data = [];
    for (var a = 5; a <= 85; a += 2) data.push([a, integrate(S.v0, a, S.g, S.drag).R]);
    var ymax = niceCeil(Math.max.apply(null, data.map(function (d) { return d[1]; }).concat([10])));
    var c = chartFrame(svg, 85, ymax);
    var pts = data.map(function (d) { return c.X(d[0]).toFixed(1) + ',' + c.Y(d[1]).toFixed(1); }).join(' ');
    c.el('polyline', { points: pts, fill: 'none', stroke: '#0b6bcb', 'stroke-width': 2.5 });
    var best = data.reduce(function (m, d) { return d[1] > m[1] ? d : m; }, [0, -1]);
    c.el('circle', { cx: c.X(best[0]), cy: c.Y(best[1]), r: 5, fill: '#b45309', stroke: '#fff', 'stroke-width': 1.5 });
    var t = c.el('text', { x: Math.min(c.X(best[0]) + 8, 240), y: Math.max(c.Y(best[1]) - 8, 20), 'font-size': 10, fill: '#92400e' });
    t.textContent = 'best ' + best[0] + '° → ' + best[1].toFixed(1) + 'm';
    var now = c.el('circle', { cx: c.X(S.ang), cy: c.Y(integrate(S.v0, S.ang, S.g, S.drag).R), r: 4, fill: '#15803d', stroke: '#fff', 'stroke-width': 1.5 });
    void now;
    S.bestAng = best[0];
  }
  function renderObsCalc() {
    var F = S.flight, V = vacuum(S.v0, S.ang, S.g);
    $('hs-obs-proj').textContent =
      S.v0 + ' m/s at ' + S.ang + '° → R = ' + F.R.toFixed(1) + ' m (vacuum would give ' + V.R.toFixed(1) +
      ' m — drag costs ' + (V.R - F.R).toFixed(1) + ' m). Chart peak at ' + (S.bestAng || '—') +
      '°; target flag at ' + TARGET + ' m.';
    if ($('hs-show-calc-proj').checked) {
      var r = S.ang * Math.PI / 180;
      $('hs-calc-proj').textContent =
        'Vacuum check: R = v0²·sin2θ/g = ' + S.v0 + '²×sin' + (2 * S.ang) + '°/' + S.g + ' = ' + V.R.toFixed(2) + ' m\n' +
        'H = v0²·sin²θ/2g = ' + V.H.toFixed(2) + ' m   T = 2·v0·sinθ/g = ' + V.T.toFixed(2) + ' s\n' +
        'With k = ' + S.drag + ' the integrator (Euler–Cromer, dt 0.004 s) gives R = ' + F.R.toFixed(2) +
        ' m, H = ' + F.H.toFixed(2) + ' m, T = ' + F.T.toFixed(2) + ' s.';
      $('hs-calc-proj').hidden = false;
    } else { $('hs-calc-proj').hidden = true; }
  }

  /* ---------------- inputs ---------------- */
  function stopFlight() {
    S.flying = false; S.progT = 0;
    $('hs-trail').setAttribute('points', '');
  }
  function bindSlider(id, fn) {
    $(id).addEventListener('input', function () {
      var el = $(id);
      var v = num(el.value, null);
      if (v === null) return;
      fn(clamp(v, num(el.min, -1e9), num(el.max, 1e9)));
      stopFlight(); refreshAll();
    });
  }
  function syncOutputs() {
    setText('hs-out-v0', S.v0 + ' m/s');
    setText('hs-out-ang', S.ang + '°');
    setText('hs-out-g', S.g + ' m/s²');
    setText('hs-out-drag', S.drag);
  }

  function init() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      S.speed = 0.5; $('hs-speed').value = '0.5';
    }
    $('hs-play').addEventListener('click', function () {
      S.playing = !S.playing;
      this.textContent = S.playing ? 'Pause' : 'Play';
      this.setAttribute('aria-pressed', S.playing);
    });
    $('hs-speed').addEventListener('change', function () { S.speed = num(this.value, 1); });
    bindSlider('hs-in-v0', function (v) { S.v0 = v; setText('hs-out-v0', v + ' m/s'); });
    bindSlider('hs-in-ang', function (v) { S.ang = v; setText('hs-out-ang', v + '°'); });
    bindSlider('hs-in-g', function (v) { S.g = v; setText('hs-out-g', v + ' m/s²'); });
    bindSlider('hs-in-drag', function (v) { S.drag = v; setText('hs-out-drag', v); });
    $('hs-proj-launch').addEventListener('click', function () {
      stopFlight();
      S.flying = true; S.progT = 0;
      setStatus('idle', 'Flying…');
    });
    $('hs-proj-reset').addEventListener('click', function () {
      stopFlight(); refreshAll();
    });
    $('hs-q-proj-btn').addEventListener('click', function () {
      var ans = $('hs-q-proj'), open = ans.hidden;
      ans.hidden = !open;
      this.textContent = open ? 'Hide answer' : 'Show answer';
      this.setAttribute('aria-expanded', open);
    });
    $('hs-show-calc-proj').addEventListener('change', renderObsCalc);
    document.querySelectorAll('[data-exp]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-exp');
        if (k === 'earth') { S.v0 = 32; S.ang = 45; S.g = 9.81; S.drag = 0.005; }
        if (k === 'moon') { S.v0 = 25; S.ang = 45; S.g = 1.62; S.drag = 0; }
        if (k === 'windy') { S.v0 = 35; S.ang = 55; S.g = 3.72; S.drag = 0.02; }
        $('hs-in-v0').value = S.v0; $('hs-in-ang').value = S.ang;
        $('hs-in-g').value = S.g; $('hs-in-drag').value = S.drag;
        syncOutputs(); stopFlight(); refreshAll();
      });
    });
    syncOutputs();
    refreshAll();
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
