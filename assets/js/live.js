/* The living home page (only with <html class="live">, never for people who
   prefer less motion):
   1. a neon cube with a real 3D Cube puzzle that turns towards the mouse,
   2. lines that follow the mouse over a grid, like drawing in the game,
   3. a wire of light that runs down the page while you scroll.
   No libraries. Everything stops when it is out of sight. */
(function () {
  'use strict';
  var root = document.documentElement, hero = document.querySelector('.hero'), stage = document.getElementById('cx-stage');
  if (!root.classList.contains('live') || !hero || !stage) return;
  var small = Math.min(innerWidth, screen.width) < 700, DPR = Math.min(window.devicePixelRatio || 1, 2);
  var TAU = Math.PI * 2, rnd = Math.random;
  var COL = ['#FF4747', '#4D8CFF', '#59F259', '#FFE640', '#FF8C26', '#D959FF', '#59F2E6', '#FF8CBF', '#C07A45', '#BFF266', '#F2F2F2', '#9C9CC8'];
  var NEON = ['#59F2E6', '#D959FF', '#4D8CFF', '#FF6FC8', '#59F259', '#FFD640'];
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mk(parent, cls) { var c = document.createElement('canvas'); c.className = cls; c.setAttribute('aria-hidden', 'true'); parent.appendChild(c); return c; }

  // ------------------------------------------------------------------ mouse
  var m = { x: innerWidth * .5, y: innerHeight * .4, on: false, t: -99 }, now = 0;
  function see(e) { m.x = e.clientX; m.y = e.clientY; m.on = true; m.t = now; }
  addEventListener('pointermove', see, { passive: true });
  addEventListener('pointerdown', see, { passive: true });
  document.addEventListener('pointerleave', function () { m.on = false; });

  // ------------------------------------------------------------------ the cube
  var LEVELS = [[4,[[16,80,81,57,33,34,35,59,1,0,24,48,72,91,90,14,38],[58,82,83,19,43,67],[8,9,10,11,3,2,26,25,49,73,39,15],[20,21,22,46,70,69,68],[66,65,41,40,31,7,6],[53,77,78,79,12,13,37,61],[89,88,64,55,54,30,29,5,32,56],[45,44,27,51,50,74,63,87],[23,4,28,52,76,84,60,36],[17,18,42],[85,86,62],[47,71,95,94,93,92,75]]],[3,[[43,42,5,23,41,40,39,45,46,52,34],[13,31,49,10,11],[53,35,21,22,4,24,25,26,1,0],[44,14,32,50,36,37,29,47,51,33,15,16,17,3],[12,30,48,9,27,28],[18,19,20,38],[2,8,7,6]]],[4,[[46,47,71,95,84,85,61,37],[23,4,28,52,53,54,55,31,7],[19,18,82,58,57,33,32,5,29],[72,73,74,50,26,2],[76,77,60,36,12,13,89,65],[20,44,68,69,70,94],[11,3,27,51,75,92,93,86,62,38,14,90,66,42,43,24,0,83],[16,40,64,88,79,78],[22,21,45],[30,6,56,80,81,17,41],[87,63,39,15,91,67,48,49,25,1,59,35,34,10,9,8]]]];
  // normal, u axis, v axis of every side: same as cube_topology.gd in the game
  var FACE = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
              [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]];
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  var S = small ? 256 : 512, cube = null;
  var glc = mk(stage, 'cx-gl'), fxc = mk(stage, 'cx-fx'), fx = fxc.getContext('2d');
  var gl = glc.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });

  var VS = 'attribute vec3 p,n;attribute vec2 t;uniform mat3 R;uniform float Z;varying vec3 vp,vn,vm;varying vec2 vt;' +
    'void main(){vp=R*p;vn=R*n;vm=p;vt=t;float f=Z;gl_Position=vec4(vp.xy*f/4.6*.406,-vp.z*.2,(f-vp.z)/4.6);}';
  var FS = 'precision highp float;varying vec3 vp,vn,vm;varying vec2 vt;uniform sampler2D C,H;uniform vec3 T,B,L;uniform float Z,W,G;' +
    'void main(){vec3 c=texture2D(C,vt).rgb;vec4 h=texture2D(H,vt);float k=smoothstep(.15,.85,h.b);vec2 d=(h.rg*255.-128.)/127.;' +
    'vec3 n=normalize(vn);float z=sqrt(max(.04,1.-dot(d,d)));vec3 N=normalize(mix(n,n*z+T*d.x+B*d.y,k));' +
    'vec3 V=normalize(vec3(0.,0.,Z)-vp),l=normalize(L-vp),H2=normalize(l+V),r=reflect(-V,N);' +
    'float df=max(dot(N,l),0.),sp=pow(max(dot(N,H2),0.),mix(38.,70.,k)),fr=pow(1.-max(dot(n,V),0.),2.6);' +
    'float sky=smoothstep(.45,.95,r.y)*.55+smoothstep(.62,.8,r.x)*(1.-smoothstep(.8,.98,r.x))*.35;' +
    'vec3 body=c*(.75+.5*df)+vec3(.35,.45,1.)*sky*.16+vec3(.55,.35,1.)*fr*.75+vec3(.6,.8,1.)*sp*.35;' +
    'vec3 tube=c*(.42+.75*df)+vec3(1.)*(sp*.9+sky*.14)+c*fr*.4;vec3 o=mix(body,tube,k);' +
    'float w=dot(vm,vec3(.45,.8,.35))-W;float b=exp(-w*w*22.);o+=(c*1.6+vec3(.25,.6,.9)*.35)*b*G;' +
    'gl_FragColor=vec4(min(o,vec3(1.)),1.);}';

  function Cube() {
    var pr = gl.createProgram(), self = this;
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (a) {
      var s = gl.createShader(a[0]); gl.shaderSource(s, a[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
    this.u = {}; ['R', 'Z', 'C', 'H', 'T', 'B', 'L', 'W', 'G'].forEach(function (k) { self.u[k] = gl.getUniformLocation(pr, k); });
    // rounded box: six bent sides
    var q = [], i, j, r = .17, M = 30, v = [], ix = [];
    for (i = 0; i <= M; i++) { var x = i / M * 2 - 1; q.push((Math.sin(x * Math.PI / 2) * .55 + x * .45) / 2 + .5); }
    FACE.forEach(function (f) {
      var base = v.length / 8;
      for (i = 0; i <= M; i++) for (j = 0; j <= M; j++) {
        var c = [0, 1, 2].map(function (k) { return f[0][k] + f[1][k] * (2 * q[i] - 1) + f[2][k] * (2 * q[j] - 1); });
        var inn = c.map(function (a) { return cl(a, r - 1, 1 - r); }), d = c.map(function (a, k) { return a - inn[k]; }), len = Math.hypot(d[0], d[1], d[2]);
        d = d.map(function (a) { return a / len; });
        v.push(inn[0] + d[0] * r, inn[1] + d[1] * r, inn[2] + d[2] * r, d[0], d[1], d[2], q[i], q[j]);
      }
      for (i = 0; i < M; i++) for (j = 0; j < M; j++) { var a = base + i * (M + 1) + j; ix.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
    });
    this.n = M * M * 6;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    [['p', 3, 0], ['n', 3, 12], ['t', 2, 24]].forEach(function (a) { var l = gl.getAttribLocation(pr, a[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, 32, a[2]); });
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.uniform1i(this.u.C, 0); gl.uniform1i(this.u.H, 1); gl.uniform1f(this.u.Z, 5.6);
    var ani = gl.getExtension('EXT_texture_filter_anisotropic');
    this.f = FACE.map(function () {
      return { t: [0, 1].map(function () {
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        return t;
      }), seg: [], dots: [], dirty: true };
    });
    this.c = document.createElement('canvas'); this.h = document.createElement('canvas'); this.c.width = this.c.height = this.h.width = this.h.height = S;
    this.cg = this.c.getContext('2d'); this.hg = this.h.getContext('2d');
    // a ball as a picture of its own shape (red/green = which way the surface looks, blue = here)
    var D = 128, bc = document.createElement('canvas'), bg = bc.getContext('2d'), im; bc.width = bc.height = D; im = bg.createImageData(D, D);
    for (j = 0; j < D; j++) for (i = 0; i < D; i++) {
      var bx = (i + .5) / D * 2 - 1, by = (j + .5) / D * 2 - 1, rr = Math.hypot(bx, by), o = (j * D + i) * 4;
      im.data[o] = 128 + bx * 127; im.data[o + 1] = 128 + by * 127; im.data[o + 2] = 255; im.data[o + 3] = cl((1 - rr) * D / 2, 0, 1) * 255;
    }
    bg.putImageData(im, 0, 0); this.ball = bc;
  }
  Cube.prototype.load = function (k) {
    var L = LEVELS[k % LEVELS.length], n = L[0], self = this; this.nn = n; this.lines = [];
    this.f.forEach(function (f) { f.seg = []; f.dots = []; f.dirty = true; });
    L[1].forEach(function (w, c) {
      var cells = w.map(function (i) { var x = i % (6 * n); return { f: Math.floor(x / n), u: x % n, v: Math.floor(i / (6 * n)) }; }), segs = [];
      [cells[0], cells[cells.length - 1]].forEach(function (q) { self.f[q.f].dots.push([q.u + .5, q.v + .5, c]); });
      for (var i = 0; i < cells.length - 1; i++) {
        var a = cells[i], b = cells[i + 1], A = [a.u + .5, a.v + .5], E = [b.u + .5, b.v + .5];
        if (a.f === b.f) segs.push({ f: a.f, a: A, b: E, bead: 1 });
        else {   // over the edge: two halves
          var fa = FACE[a.f], fb = FACE[b.f], d = [dot(fb[0], fa[1]), dot(fb[0], fa[2])], e = [dot(fa[0], fb[1]), dot(fa[0], fb[2])];
          segs.push({ f: a.f, a: A, b: [A[0] + d[0] * .5, A[1] + d[1] * .5], half: 1 });
          segs.push({ f: b.f, a: [E[0] + e[0] * .5, E[1] + e[1] * .5], b: E, half: 1, bead: 1 });
        }
      }
      var s = 0; segs.forEach(function (g) { g.s = s; g.d = g.half ? .5 : 1; s += g.d; g.c = c; g.q = 0; self.f[g.f].seg.push(g); });
      self.lines.push({ segs: segs, len: s, pos: 0 });
    });
    this.order = this.lines.map(function (_, i) { return i; }).sort(function () { return rnd() - .5; }); this.next = 0; this.busy = []; this.wait = .5; this.done = -1;
  };
  Cube.prototype.paint = function (i) {
    var f = this.f[i], g = this.cg, h = this.hg, n = this.nn, s = S / n, u, v, self = this; f.dirty = false;
    g.setTransform(1, 0, 0, 1, 0, 0); h.setTransform(1, 0, 0, 1, 0, 0); g.shadowBlur = 0;
    var bg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * .75); bg.addColorStop(0, '#131d4d'); bg.addColorStop(1, '#070b22');
    g.fillStyle = bg; g.fillRect(0, 0, S, S); h.fillStyle = 'rgb(128,128,0)'; h.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(110,160,255,.30)'; g.lineWidth = S / 170; g.beginPath();
    for (u = 0; u <= n; u++) { g.moveTo(u * s, 0); g.lineTo(u * s, S); g.moveTo(0, u * s); g.lineTo(S, u * s); } g.stroke();
    g.strokeStyle = 'rgba(150,185,255,.28)'; for (u = 0; u < n; u++) for (v = 0; v < n; v++) { g.beginPath(); g.arc((u + .5) * s, (v + .5) * s, s * .05, 0, TAU); g.stroke(); }
    var R = s * .165, bR = s * .215;
    f.seg.forEach(function (e) {   // light first, so that it lies under every line
      if (!e.q) return; g.strokeStyle = COL[e.c]; g.globalAlpha = .16; g.lineCap = 'round';
      [3.2, 2.2].forEach(function (w) { g.lineWidth = R * 2 * w; g.beginPath(); g.moveTo(e.a[0] * s, e.a[1] * s); g.lineTo(lerp(e.a[0], e.b[0], e.q) * s, lerp(e.a[1], e.b[1], e.q) * s); g.stroke(); });
    });
    f.dots.forEach(function (d) { g.globalAlpha = 1; var x = d[0] * s, y = d[1] * s, q = g.createRadialGradient(x, y, 0, x, y, s * .52); q.addColorStop(0, COL[d[2]] + '88'); q.addColorStop(1, COL[d[2]] + '00'); g.fillStyle = q; g.fillRect(x - s * .5, y - s * .5, s, s); });
    g.globalAlpha = 1; g.lineCap = 'butt';
    function ball(x, y, r, c) {
      g.fillStyle = '#050818'; g.beginPath(); g.arc(x, y, r * 1.13, 0, TAU); g.fill(); g.fillStyle = COL[c]; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      h.drawImage(self.ball, x - r, y - r, r * 2, r * 2);
    }
    f.seg.forEach(function (e) {
      if (!e.q) return; var x0 = e.a[0] * s, y0 = e.a[1] * s, x1 = lerp(e.a[0], e.b[0], e.q) * s, y1 = lerp(e.a[1], e.b[1], e.q) * s, flat = Math.abs(y1 - y0) < .5;
      var x = Math.min(x0, x1) - (flat ? 0 : R), y = Math.min(y0, y1) - (flat ? R : 0), w = flat ? Math.abs(x1 - x0) : 2 * R, t = flat ? 2 * R : Math.abs(y1 - y0);
      g.fillStyle = COL[e.c]; g.fillRect(x, y, w, t);
      var q = flat ? h.createLinearGradient(0, y, 0, y + t) : h.createLinearGradient(x, 0, x + w, 0);
      q.addColorStop(0, flat ? 'rgb(128,1,255)' : 'rgb(1,128,255)'); q.addColorStop(1, flat ? 'rgb(128,255,255)' : 'rgb(255,128,255)'); h.fillStyle = q; h.fillRect(x, y, w, t);
      if (e.q < 1) ball(x1, y1, bR, e.c);
    });
    f.seg.forEach(function (e) { if (e.q === 1 && e.bead) ball(e.b[0] * s, e.b[1] * s, bR, e.c); });
    f.dots.forEach(function (d) { ball(d[0] * s, d[1] * s, s * .3, d[2]); });
    [this.c, this.h].forEach(function (c, k) { gl.bindTexture(gl.TEXTURE_2D, f.t[k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); });
  };
  Cube.prototype.step = function (dt) {
    var self = this;
    if (this.done >= 0) { this.done += dt; if (this.done > 6.5) this.fresh(); }
    else if ((this.wait -= dt) <= 0) {
      if (this.busy.length < 2 && this.next < this.order.length) this.busy.push(this.lines[this.order[this.next++]]);
      this.busy = this.busy.filter(function (l) {
        l.pos = Math.min(l.len, l.pos + dt * 9);
        l.segs.forEach(function (g) { var q = cl((l.pos - g.s) / g.d, 0, 1); if (q !== g.q) { g.q = q; self.f[g.f].dirty = true; } });
        return l.pos < l.len;
      });
      if (!this.busy.length && this.next >= this.order.length) { this.done = 0; party(); }
    }
    for (var i = 0; i < 6; i++) if (this.f[i].dirty) this.paint(i);
  };
  Cube.prototype.fresh = function () { this.k = (this.k || 0) + 1; this.load(this.k); kick = 1; };

  // turning: Q = how it has been turned so far, plus a look towards the mouse
  function mul(a, b) { var o = [], i, j; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; }
  function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function norm(a) {   // keep it a clean rotation
    var x = a.slice(0, 3), y = a.slice(3, 6), l = Math.hypot.apply(0, x), d; x = x.map(function (v) { return v / l; }); d = dot(x, y); y = y.map(function (v, i) { return v - d * x[i]; });
    l = Math.hypot.apply(0, y); y = y.map(function (v) { return v / l; }); return x.concat(y, [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]);
  }
  var Q = mul(rx(.5), ry(-.7)), R = Q, look = { x: 0, y: 0 }, spin = { x: 0, y: 0 }, drag = null, kick = 0, kicked = 0, dance = 0, pop = 0;
  function turn(dt) {
    var r = box, mx = 0, my = 0, k = 1 - Math.pow(.001, dt * 1.15);
    if (m.on && now - m.t < 6) { mx = cl((m.x - (r.left + r.width / 2)) / (innerWidth * .5), -1.2, 1.2); my = cl((m.y - (r.top + r.height / 2)) / (innerHeight * .6), -1.1, 1.1); }
    else { mx = Math.sin(now * .55) * .45; my = Math.sin(now * .8 + 1) * .3; }
    look.x += (mx - look.x) * k; look.y += (my - look.y) * k;
    if (!drag) { spin.x *= Math.pow(.12, dt); spin.y *= Math.pow(.12, dt); Q = mul(mul(rx(spin.y * dt), ry(spin.x * dt)), mul(Q, ry(.13 * dt))); }
    if (kick) { dance = 1; kick = 0; kicked = now; }
    var e = cl((now - kicked) / 1.1, 0, 1), sp = dance ? (1 - Math.pow(1 - e, 3)) * TAU : 0; if (e >= 1) dance = 0;
    Q = norm(Q); R = mul(mul(rx(look.y * .62), ry(look.x * .85 + sp)), Q);
  }

  // ------------------------------------------------------------------ energy balls, lightning and confetti around the cube
  var orbs = [0, 1, 2, 3, 4].map(function (i) { return { c: NEON[i], a: i / 5 * TAU, s: .34 + (i % 3) * .07, r: 1.0 + (i % 2) * .13, tilt: -.45 + i * .27, z: 0, x: 0, y: 0, px: 0, py: 0 }; }), bits = [], box = { left: 0, top: 0, width: 1, height: 1 };
  function party() {
    pop = now; var n = small ? 40 : 80;
    for (var i = 0; i < n; i++) { var a = rnd() * TAU, v = (.25 + rnd() * .75) * box.width * .95; bits.push({ x: box.width / 2, y: box.height / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - box.width * .25, c: COL[i % 8], s: 3 + rnd() * 5, r: rnd() * 6, w: rnd() * 12 - 6, l: 1 + rnd() * .9, t: 0 }); }
  }
  function bolt(g, x0, y0, x1, y1, c, al) {
    var d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(d / 18)), p = [[x0, y0]], i, nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    for (i = 1; i < n; i++) { var o = (rnd() - .5) * 20 * Math.sin(i / n * Math.PI); p.push([lerp(x0, x1, i / n) + nx * o, lerp(y0, y1, i / n) + ny * o]); }
    p.push([x1, y1]); g.lineJoin = 'round'; g.lineCap = 'round';
    [[9, .16, c], [4, .5, c], [1.6, 1, '#fff']].forEach(function (w) { g.globalAlpha = al * w[1]; g.lineWidth = w[0]; g.strokeStyle = w[2]; g.beginPath(); p.forEach(function (q, k) { k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); });
    g.globalAlpha = 1;
  }
  function glow(g, x, y, r, c) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c + 'aa'); q.addColorStop(.35, c + '44'); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  function sphere(g, x, y, r, c) {
    glow(g, x, y, r * 3.4, c); var q = g.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r);
    q.addColorStop(0, '#fff'); q.addColorStop(.28, c); q.addColorStop(1, shade(c, .55)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = c; g.globalAlpha = .7; g.lineWidth = Math.max(1, r * .13); g.beginPath(); g.arc(x, y, r * 1.42, 0, TAU); g.stroke(); g.globalAlpha = 1;
  }
  function shade(c, k) { var v = parseInt(c.slice(1), 16); return 'rgb(' + [v >> 16, v >> 8 & 255, v & 255].map(function (a) { return Math.round(a * k); }).join() + ')'; }
  var zap = 0;
  function around(dt) {
    var W = box.width, H = box.height, g = fx, b = back.g, hb = heroBox; g.setTransform(DPR, 0, 0, DPR, W * PAD * DPR, H * PAD * DPR); g.clearRect(-W * PAD, -H * PAD, W * (1 + 2 * PAD), H * (1 + 2 * PAD));
    var ox = box.left - hb.left, oy = box.top - hb.top, cx = m.x - box.left, cy = m.y - box.top, live = m.on && now - m.t < 4 && m.y > hb.top && m.y < hb.bottom, near = null, best = W * .42;
    orbs.forEach(function (o) {
      o.a += o.s * dt; var x = Math.cos(o.a) * o.r, z = Math.sin(o.a) * o.r, y = z * Math.sin(o.tilt) * .55 + Math.sin(now * .9 + o.r * 9) * .04 + x * o.tilt * .5; o.z = z;
      var tx = W / 2 + x * W * .43, ty = H / 2 + y * H * .5;
      if (live) { var dx = cx - tx, dy = cy - ty, d = Math.hypot(dx, dy) || 1, pull = Math.max(0, 1 - d / (W * .5)) * .35; o.px = lerp(o.px, dx * pull, .1); o.py = lerp(o.py, dy * pull, .1); } else { o.px *= .94; o.py *= .94; }
      o.x = tx + o.px; o.y = ty + o.py; var r = W * .021 * (1 + z * .28);
      if (z > 0) sphere(g, o.x, o.y, r, o.c); else sphere(b, o.x + ox, o.y + oy, r, o.c);
      if (live) { var q = Math.hypot(cx - o.x, cy - o.y); if (q < best && q > 8) { best = q; near = o; } }
    });
    if (near && (zap += dt) % .16 < .11) bolt(b, near.x + ox, near.y + oy, cx + ox, cy + oy, near.c, cl(1.3 - best / (W * .42), 0, 1));
    var pq = (now - pop) / 1.1; if (pop && pq < 1) { g.globalAlpha = (1 - pq) * .7; g.strokeStyle = '#8fe9ff'; g.lineWidth = 5 * (1 - pq) + 1; g.beginPath(); g.arc(W / 2, H / 2, W * (.2 + pq * .5), 0, TAU); g.stroke(); g.globalAlpha = 1; }
    bits = bits.filter(function (p) {
      p.t += dt; if (p.t > p.l) return false; p.vy += W * 1.1 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt;
      g.save(); g.globalAlpha = 1 - Math.pow(p.t / p.l, 3); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.beginPath(); g.arc(0, 0, p.s * .6, 0, TAU); g.fill(); g.restore(); return true;
    });
  }

  // ------------------------------------------------------------------ the grid behind the text: your mouse draws on it
  var heroBox = { left: 0, top: 0, right: 0, bottom: 0 }, back = { c: document.createElement('canvas') }, CELL = small ? 44 : 58, trail = [], cur = null, colour = 0, steps = 0, auto = 0;
  back.c.className = 'cx-grid'; back.c.setAttribute('aria-hidden', 'true'); hero.insertBefore(back.c, hero.firstChild); back.g = back.c.getContext('2d');
  function to(cx, cy, soft) {
    if (!cur || Math.abs(cx - cur[0]) + Math.abs(cy - cur[1]) > 14) { cur = [cx, cy]; colour++; steps = 0; return; }
    var guard = 20;
    while ((cur[0] !== cx || cur[1] !== cy) && guard--) {
      var dx = cx - cur[0], dy = cy - cur[1], n = Math.abs(dx) >= Math.abs(dy) ? [cur[0] + Math.sign(dx), cur[1]] : [cur[0], cur[1] + Math.sign(dy)];
      trail.push({ a: cur, b: n, t: now + (trail.length && trail[trail.length - 1].t > now - .02 ? .012 : 0), c: NEON[colour % NEON.length], soft: soft, first: steps === 0 }); cur = n;
      if (++steps > 15) { colour++; steps = 0; }
    }
  }
  function grid() {
    var g = back.g, W = heroBox.width, H = heroBox.height, ox = (W % CELL) / 2, oy = CELL * .4, x, y, mx = m.x - heroBox.left, my = m.y - heroBox.top, hot = m.on && now - m.t < 5;
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
    if (hot) { var q = g.createRadialGradient(mx, my, 0, mx, my, 260); q.addColorStop(0, 'rgba(90,150,255,.20)'); q.addColorStop(1, 'rgba(90,150,255,0)'); g.fillStyle = q; g.fillRect(mx - 260, my - 260, 520, 520); }
    for (x = ox; x < W; x += CELL) for (y = oy; y < H; y += CELL) {
      var d = hot ? Math.max(0, 1 - Math.hypot(x - mx, y - my) / 210) : 0; g.fillStyle = 'rgba(' + (d > .02 ? '150,215,255,' : '130,160,255,') + (.17 + d * .75) + ')'; g.beginPath(); g.arc(x, y, 1.5 + d * 2.6, 0, TAU); g.fill();
    }
    if (hot && my > 0 && my < H) to(Math.round((mx - ox) / CELL), Math.round((my - oy) / CELL), false);
    else if (now > auto) {   // nobody at the mouse: now and then a line draws itself
      auto = now + .13; if (!cur || rnd() < .04) { cur = [Math.floor(rnd() * W / CELL), Math.floor(rnd() * H / CELL)]; colour++; steps = 0; auto = now + 1; }
      var v = grid.d && rnd() < .72 ? grid.d : [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)], nx = cl(cur[0] + v[0], 0, Math.floor(W / CELL)), ny = cl(cur[1] + v[1], 0, Math.floor(H / CELL)); grid.d = v; to(nx, ny, true);
    }
    var LIFE = 1.9; trail = trail.filter(function (s) { return now - s.t < LIFE; });
    trail.forEach(function (s) {
      var age = (now - s.t) / LIFE, q = cl((now - s.t) / .1, 0, 1), al = Math.pow(1 - Math.max(0, age), 1.4) * (s.soft ? .4 : .8); if (q <= 0) return;
      var x0 = ox + s.a[0] * CELL, y0 = oy + s.a[1] * CELL, x1 = lerp(x0, ox + s.b[0] * CELL, q), y1 = lerp(y0, oy + s.b[1] * CELL, q); g.lineCap = 'round'; g.strokeStyle = s.c;
      if (words && Math.max(x0, x1) > words[0] - 8 && Math.min(x0, x1) < words[1] && y0 > words[2] - 8 && y0 < words[3]) al *= .42;
      [[22, .10], [13, .20], [6.5, 1]].forEach(function (w) { g.globalAlpha = al * w[1]; g.lineWidth = w[0]; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); });
      g.globalAlpha = al; g.fillStyle = s.c; g.beginPath(); g.arc(x1, y1, s.first ? 8 : 5.5, 0, TAU); g.fill(); if (s.first) { g.beginPath(); g.arc(x0, y0, 9, 0, TAU); g.fill(); }
      g.fillStyle = '#fff'; g.globalAlpha = al * .75; g.beginPath(); g.arc(x1 - 1.4, y1 - 1.4, 1.7, 0, TAU); g.fill(); g.globalAlpha = 1;
    });
  }

  var PAD = .2, copy = hero.querySelector('h1'), words = null; copy = copy && copy.parentNode;   // the drawings stick out 20% around the stage; lines are softer behind the words
  // ------------------------------------------------------------------ sizes, dragging, clicking
  function size() {
    box = stage.getBoundingClientRect(); heroBox = hero.getBoundingClientRect();
    var wide = { width: box.width * (1 + 2 * PAD), height: box.height * (1 + 2 * PAD) }, cb = copy ? copy.getBoundingClientRect() : null; words = cb ? [cb.left - heroBox.left, cb.right - heroBox.left, cb.top - heroBox.top, cb.bottom - heroBox.top] : null;
    [[glc, wide], [fxc, wide], [back.c, heroBox]].forEach(function (a) { var w = Math.round(a[1].width * DPR), h = Math.round(a[1].height * DPR); if (a[0].width !== w || a[0].height !== h) { a[0].width = w; a[0].height = h; } });
  }
  var hint = stage.querySelector('.cx-hint');
  stage.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, far: 0, t: performance.now() }; spin.x = spin.y = 0; try { stage.setPointerCapture(e.pointerId); } catch (x) {} stage.classList.add('grab'); });
  stage.addEventListener('pointermove', function (e) {
    if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y, t = performance.now(), dt = Math.max(8, t - drag.t) / 1000; drag.x = e.clientX; drag.y = e.clientY; drag.t = t; drag.far += Math.abs(dx) + Math.abs(dy);
    var k = 5.2 / box.width; Q = mul(mul(rx(dy * k), ry(dx * k)), Q); spin.x = lerp(spin.x, cl(dx * k / dt, -9, 9), .5); spin.y = lerp(spin.y, cl(dy * k / dt, -9, 9), .5);
    if (drag.far > 20 && hint) hint.classList.add('gone');
  });
  function drop(e) { if (!drag) return; if (e.type === 'pointerup' && drag.far < 6 && cube) cube.fresh(); drag = null; stage.classList.remove('grab'); }
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);

  // ------------------------------------------------------------------ the wire down the page
  var NS = 'http://www.w3.org/2000/svg', wire = null;
  function Wire() {
    var self = this; this.el = document.createElement('div'); this.el.className = 'wire'; this.el.setAttribute('aria-hidden', 'true');
    this.svg = document.createElementNS(NS, 'svg'); this.el.appendChild(this.svg); this.nodes = [];
    this.head = document.createElement('i'); this.head.className = 'wire-head'; this.el.appendChild(this.head); document.body.appendChild(this.el); this.pos = 0; this.end = false; this.build();
    var t; new ResizeObserver(function () { clearTimeout(t); t = setTimeout(function () { self.build(); wake(); }, 120); }).observe(document.body);
  }
  Wire.prototype.build = function () {
    var W = root.clientWidth, off = scrollY, cta = document.querySelector('.cta-section'), last = cta.closest('section'), top = hero.getBoundingClientRect().bottom + off;
    var side = W > 1300 ? (W - 1200) / 4 : W > 700 ? 14 : 9, LX = side, RX = W - side, r = W > 700 ? 22 : 12, ys = [], s = hero.nextElementSibling;
    for (; s && s !== last; s = s.nextElementSibling) if (s.tagName === 'SECTION' && s.offsetHeight > 200) ys.push(s.getBoundingClientRect().bottom + off);
    var bx = box.left + box.width / 2, pts = [[bx, top - 6]], x = bx > W / 2 ? RX : LX, D = innerHeight * .28, ct = cta.getBoundingClientRect(), endY = ct.top + off; this.keys = [top + 40];
    var y = top + 24; pts.push([bx, y]); this.keys.push(top + 60); pts.push([x, y]); this.keys.push(top + 60 + D);
    ys.forEach(function (b, i) { if (i % 2) return; x = x === RX ? LX : RX; pts.push([pts[pts.length - 1][0], b]); this.keys.push(b - D * .5); pts.push([x, b]); this.keys.push(b + D * .5); }, this);
    y = endY - Math.min(40, (endY - (last.getBoundingClientRect().top + off)) * .5); pts.push([x, y], [W / 2, y], [W / 2, endY]); this.keys.push(y - D * .4, y + D * .4, y + D * .55);
    var max = root.scrollHeight - innerHeight + innerHeight * .62 - 30, i, d = '', self = this; for (i = 1; i < this.keys.length; i++) this.keys[i] = Math.max(this.keys[i], this.keys[i - 1] + 1);
    for (i = this.keys.length - 1; i >= 0; i--) this.keys[i] = Math.min(this.keys[i], max - (this.keys.length - 1 - i) * 4);
    pts.forEach(function (p, i) {
      var a = pts[i - 1], b = pts[i + 1]; if (!a) { d = 'M' + p; return; } if (!b) { d += 'L' + p; return; }
      var l1 = Math.hypot(p[0] - a[0], p[1] - a[1]), l2 = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(r, l1 / 2, l2 / 2) || 0;
      d += 'L' + (p[0] + (a[0] - p[0]) / (l1 || 1) * q) + ',' + (p[1] + (a[1] - p[1]) / (l1 || 1) * q) + 'Q' + p + ' ' + (p[0] + (b[0] - p[0]) / (l2 || 1) * q) + ',' + (p[1] + (b[1] - p[1]) / (l2 || 1) * q);
    });
    var H = endY; this.svg.setAttribute('width', W); this.svg.setAttribute('height', H); this.y0 = top; this.y1 = endY;
    var stops = ''; for (i = 0; i <= 10; i++) stops += '<stop offset="' + i / 10 + '" stop-color="' + this.tint(i / 10) + '"/>';
    var w = W > 700 ? 6 : 4; this.svg.innerHTML = '<defs><linearGradient id="wg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + top + '" y2="' + endY + '">' + stops + '</linearGradient></defs>' +
      '<path class="wb" d="' + d + '" stroke-width="' + w + '"/><path class="wl" d="' + d + '" stroke-width="' + w * 3 + '" opacity=".2"/><path class="wl" d="' + d + '" stroke-width="' + w + '"/><path class="wl" d="' + d + '" stroke-width="' + w * .3 + '" style="stroke:#fff" opacity=".75"/>';
    this.lit = [].slice.call(this.svg.querySelectorAll('.wl')); this.path = this.lit[1]; this.len = this.path.getTotalLength(); this.lit.forEach(function (e) { e.style.strokeDasharray = self.len + ' ' + (self.len + 50); });
    // length along the wire at every corner
    this.at = []; var from = 0; pts.forEach(function (p, i) { if (!i) { self.at.push(0); return; } if (i === pts.length - 1) { self.at.push(self.len); return; } var bd = 1e9, bl = from, s; var span = Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); for (s = Math.max(0, from + span - 60); s < from + span + 30; s += 4) { var q = self.path.getPointAtLength(s), z = Math.hypot(q.x - p[0], q.y - p[1]); if (z < bd) { bd = z; bl = s; } } self.at.push(bl); from = bl; });
    this.nodes.forEach(function (n) { n.el.remove(); }); this.nodes = [];
    pts.forEach(function (p, i) { if (i < 2 || i === pts.length - 1) return; if (i % 2 || i === pts.length - 2) return; var e = document.createElement('i'); e.className = 'wire-node'; e.style.cssText = 'left:' + p[0] + 'px;top:' + p[1] + 'px;--c:' + self.tint((p[1] - top) / (endY - top)); self.el.insertBefore(e, self.head); self.nodes.push({ el: e, at: self.at[i], on: false }); });
    this.shown = -1; this.draw(); };
  Wire.prototype.tint = function (t) {
    var a = cl(t, 0, .9999) * (NEON.length - 1), i = Math.floor(a), f = a - i, p = parseInt(NEON[i].slice(1), 16), q = parseInt(NEON[i + 1].slice(1), 16);
    return '#' + [16, 8, 0].map(function (s) { return ('0' + Math.round(lerp(p >> s & 255, q >> s & 255, f)).toString(16)).slice(-2); }).join('');
  };
  Wire.prototype.goal = function () { var y = scrollY + innerHeight * .62, k = this.keys, i; if (scrollY < 20 || y <= k[0]) return 0; for (i = 1; i < k.length; i++) if (y < k[i]) return lerp(this.at[i - 1], this.at[i], (y - k[i - 1]) / (k[i] - k[i - 1])); return this.len; };
  Wire.prototype.step = function (dt) {
    var g = this.goal(), d = g - this.pos; if (Math.abs(d) < .5) this.pos = g; else this.pos += d * (1 - Math.pow(.0009, dt)); this.draw(); return this.pos !== g;
  };
  Wire.prototype.draw = function () {
    if (Math.abs(this.pos - this.shown) < .01) return; this.shown = this.pos; var o = this.len - this.pos, self = this, q = this.path.getPointAtLength(this.pos);
    this.lit.forEach(function (e) { e.style.strokeDashoffset = o; }); this.head.style.transform = 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px)'; this.head.style.setProperty('--c', this.tint((q.y - this.y0) / (this.y1 - this.y0))); this.head.style.opacity = this.pos > 4 && this.pos < this.len - 2 ? 1 : 0;
    this.nodes.forEach(function (n) { var on = self.pos >= n.at - 4; if (on !== n.on) { n.on = on; n.el.classList.toggle('on', on); } });
    var end = this.pos >= this.len - 3; if (end !== this.end) { this.end = end; document.querySelector('.cta-section').classList.toggle('powered', end); }
  };

  // ------------------------------------------------------------------ the clock
  var going = false, before = 0, heroSeen = true;
  function wake() { if (!going && !document.hidden) { going = true; before = performance.now(); requestAnimationFrame(tick); } }
  function tick(t) {
    var dt = cl((t - before) / 1000, 0, .05), more = false; before = t; now += dt;
    if (wire) more = wire.step(dt);
    if (heroSeen) {
      more = true; box = stage.getBoundingClientRect(); heroBox = hero.getBoundingClientRect(); turn(dt); cube.step(dt); grid(); around(dt);
      var u = cube.u, i, px = look.x, py = look.y, wave = cube.done >= 0 ? cube.done : 99; gl.viewport(0, 0, glc.width, glc.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(u.R, false, [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]); gl.uniform3f(u.L, px * 3.4 - .5, -py * 3 + 1.3, 3.6); gl.uniform1f(u.W, -2 + (wave % 2.2) * 2.4); gl.uniform1f(u.G, wave < 6.5 ? 1 : 0);
      for (i = 0; i < 6; i++) { [1, 2].forEach(function (a) { var v = FACE[i][a], o = [dot(R.slice(0, 3), v), dot(R.slice(3, 6), v), dot(R.slice(6, 9), v)]; gl.uniform3fv(a === 1 ? u.T : u.B, o); }); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cube.f[i].t[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cube.f[i].t[0]); gl.drawElements(gl.TRIANGLES, cube.n, gl.UNSIGNED_SHORT, i * cube.n * 2); }
      var cards = hero.querySelectorAll('.hx-float'); for (i = 0; i < cards.length; i++) cards[i].style.translate = (look.x * (i ? 16 : -20)).toFixed(1) + 'px ' + (look.y * (i ? 12 : -14)).toFixed(1) + 'px';
    }
    if (more) requestAnimationFrame(tick); else going = false;
  }
  function plain() { root.classList.remove('live'); if (back.c.parentNode) back.c.remove(); }
  if (!gl) { plain(); return; }
  try { cube = new Cube(); cube.k = 0; cube.load(0); } catch (e) { plain(); return; }
  glc.addEventListener('webglcontextlost', function (e) { e.preventDefault(); heroSeen = false; going = true; plain(); if (wire) wire.el.remove(); });
  size(); addEventListener('resize', function () { size(); wake(); }); new ResizeObserver(function () { size(); wake(); }).observe(hero);
  new IntersectionObserver(function (e) { heroSeen = e[e.length - 1].isIntersecting; if (heroSeen) wake(); }).observe(hero);
  addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake);
  function late() { wire = new Wire(); wake(); }
  if (document.readyState === 'complete') late(); else addEventListener('load', late);
  stage.classList.add('ready'); wake();
})();
