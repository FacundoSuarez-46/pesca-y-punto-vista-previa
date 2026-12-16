/* Portada: parallax suave del señuelo y partículas. Pausa fuera de pantalla y respeta prefers-reduced-motion. */
(function () {
  'use strict';
  var hero = document.querySelector('[data-pyp-hero]');
  if (!hero) return;
  function listo() { hero.classList.add('is-listo'); }
  if (document.readyState === 'complete') listo(); else window.addEventListener('load', listo, { once: true });
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducido) return;

  var lure = hero.querySelector('[data-pyp-hero-lure]');
  var canvas = hero.querySelector('[data-pyp-hero-canvas]');
  var visible = false, raf = 0, ticking = false;
  var memoria = navigator.deviceMemory || 4;
  var cantidad = memoria <= 2 ? 14 : (window.innerWidth < 720 ? 26 : 46);

  /* --- parallax: baja hasta 80 px y gira de -8° a +2° (10° en total) mientras el hero sale de pantalla --- */
  function parallax() {
    ticking = false;
    var alto = hero.offsetHeight || 1;
    var p = Math.min(Math.max(window.scrollY / alto, 0), 1);
    var y = p * Math.min(90, window.innerHeight * 0.14);
    var r = -8 + p * 10;
    if (lure) {
      lure.style.setProperty('--pyp-lure-y', y.toFixed(1) + 'px');
      lure.style.setProperty('--pyp-lure-r', r.toFixed(2) + 'deg');
    }
  }
  function alScroll() { if (!ticking && visible) { ticking = true; requestAnimationFrame(parallax); } }

  /* --- partículas y burbujas --- */
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var W = 0, H = 0, dpr = 1, ps = [];
  function nueva(init) {
    var burbuja = Math.random() < 0.28;
    return { x: Math.random(), y: init ? Math.random() : 1.05, r: burbuja ? 2 + Math.random() * 4 : 0.7 + Math.random() * 1.8, v: 0.012 + Math.random() * 0.03, f: Math.random() * 6.28, b: burbuja, a: 0.25 + Math.random() * 0.45 };
  }
  function medir() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = canvas.width = Math.round(hero.clientWidth * dpr);
    H = canvas.height = Math.round(hero.clientHeight * dpr);
  }
  var ultimo = 0;
  function dibujar(t) {
    raf = 0;
    if (!visible || document.hidden) return;
    var dt = Math.min((t - ultimo) / 1000 || 0.016, 0.1); ultimo = t;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      p.y -= p.v * dt * (p.b ? 1.5 : 0.5);
      p.x += Math.sin(t / 1700 + p.f) * 0.00035;
      if (p.y < -0.05) ps[i] = p = nueva(false);
      var px = p.x * W, py = p.y * H, rr = p.r * dpr;
      ctx.beginPath(); ctx.arc(px, py, rr, 0, 6.2832);
      if (p.b) { ctx.strokeStyle = 'rgba(226,246,238,' + (p.a * 0.75).toFixed(2) + ')'; ctx.lineWidth = dpr; ctx.stroke(); ctx.fillStyle = 'rgba(226,246,238,' + (p.a * 0.08).toFixed(2) + ')'; ctx.fill(); }
      else { ctx.fillStyle = 'rgba(232,246,230,' + (p.a * 0.55).toFixed(2) + ')'; ctx.fill(); }
    }
    raf = requestAnimationFrame(dibujar);
  }
  function arrancar() {
    hero.classList.add('is-activo');
    if (ctx && !raf) { ultimo = performance.now(); raf = requestAnimationFrame(dibujar); }
    parallax();
  }
  function frenar() {
    hero.classList.remove('is-activo');
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  if (ctx) { medir(); for (var i = 0; i < cantidad; i++) ps.push(nueva(true)); window.addEventListener('resize', medir, { passive: true }); }
  window.addEventListener('scroll', alScroll, { passive: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && visible) arrancar(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) arrancar(); else frenar();
    }, { threshold: 0 }).observe(hero);
  } else { visible = true; arrancar(); }
})();
