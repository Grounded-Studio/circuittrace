/* Winter mode: 1 December - 6 January (visitor's local date), then it
   switches itself off. Falling snow only. Snow can be turned off with the
   small snowflake button (remembered). Respects prefers-reduced-motion.
   Test outside the season with ?xmas=1.
   Options on the script tag: data-flake="#hex" (snow colour). */
(function () {
  var q = /[?&]xmas=([01])/.exec(location.search);
  var d = new Date(), m = d.getMonth(), day = d.getDate();
  var on = q ? q[1] === '1' : (m === 11 || (m === 0 && day <= 6));
  if (!on) return;
  var me = document.currentScript;
  var FLAKE = (me && me.getAttribute('data-flake')) || '#ffffff';
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nl = /^nl/i.test(document.documentElement.lang || '');
  var de = /^de/i.test(document.documentElement.lang || '');

  var css = document.createElement('style');
  css.textContent =
    '#xm-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9990}' +
    '#xm-tog{position:fixed;left:14px;bottom:14px;z-index:9991;width:40px;height:40px;border-radius:50%;' +
    'border:2px solid rgba(255,255,255,.35);background:rgba(10,30,22,.78);color:#fff;font-size:19px;line-height:1;' +
    'cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;padding:0}' +
    '#xm-tog[aria-pressed="false"]{opacity:.55}';
  document.head.appendChild(css);

  function snow() {
    if (still) return;
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    cv.id = 'xm-snow'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var W, H, dpr, flakes = [], run = true, raf;
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var want = Math.round(Math.min(80, Math.max(24, W / 18)));
      while (flakes.length < want) flakes.push(mk(true));
      flakes.length = want;
    }
    function mk(any) {
      var r = Math.random() * 2.4 + 1;
      return { x: Math.random() * W, y: any ? Math.random() * H : -6, r: r, s: r * .35 + .25,
               w: Math.random() * Math.PI * 2, a: Math.random() * .45 + .45 };
    }
    function tick() {
      if (!run) return;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = FLAKE;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.s; f.w += .012; f.x += Math.sin(f.w) * .35;
        if (f.y > H + 6) { flakes[i] = mk(false); continue; }
        ctx.globalAlpha = f.a;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    }
    function start() { if (!run) { run = true; cv.style.display = ''; tick(); } }
    function stop() { run = false; cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); cv.style.display = 'none'; }
    size(); window.addEventListener('resize', size);
    var pref = true;
    try { pref = localStorage.getItem('xmSnow') !== '0'; } catch (e) {}
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { run = false; cancelAnimationFrame(raf); } else if (pref) { run = false; start(); }
    });
    var b = document.createElement('button');
    b.id = 'xm-tog'; b.type = 'button'; b.textContent = '❄';
    var lbl = nl ? 'Sneeuw aan/uit' : de ? 'Schnee an/aus' : 'Snow on/off';
    b.setAttribute('aria-label', lbl); b.title = lbl;
    b.setAttribute('aria-pressed', pref ? 'true' : 'false');
    b.addEventListener('click', function () {
      pref = !pref;
      try { localStorage.setItem('xmSnow', pref ? '1' : '0'); } catch (e) {}
      b.setAttribute('aria-pressed', pref ? 'true' : 'false');
      pref ? start() : stop();
    });
    document.body.appendChild(b);
    if (pref) { run = false; start(); } else stop();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', snow); else snow();
})();
