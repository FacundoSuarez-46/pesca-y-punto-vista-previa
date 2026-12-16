/* PESCA Y PUNTO: carrito lateral, agregar con un toque, mejoras de pack, eventos y detalles de interfaz.
   Todo es mejora progresiva: sin JavaScript las compras funcionan con los formularios nativos de Shopify. */
(function () {
  'use strict';
  var cfgEl = document.getElementById('pyp-config');
  var cfg = {};
  try { cfg = JSON.parse(cfgEl.textContent); } catch (e) { cfg = { rutas: { carrito: '/cart', agregar: '/cart/add.js', cambiar: '/cart/change.js', actualizar: '/cart/update.js', raiz: '/' }, mensajes: {} }; }
  var R = cfg.rutas;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- eventos propios (Shopify.analytics + dataLayer) ---------- */
  function evento(nombre, datos) {
    if (cfg.eventos === false) return;
    datos = datos || {};
    try {
      if (window.Shopify && Shopify.analytics && typeof Shopify.analytics.publish === 'function') Shopify.analytics.publish(nombre, datos);
    } catch (e) { /* la medición nunca rompe la compra */ }
    try { if (window.dataLayer && typeof window.dataLayer.push === 'function') window.dataLayer.push({ event: nombre, pyp: datos }); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('pyp:evento', { detail: { nombre: nombre, datos: datos } })); } catch (e) {}
  }
  window.PYP = window.PYP || {};
  window.PYP.evento = evento;
  window.PYP.rutas = { agregarForm: R.agregar.replace(/[.]js$/, ''), carrito: R.carrito };

  /* ---------- carrito lateral ---------- */
  var drawer = $('[data-pyp-drawer]');
  var ultimoFoco = null;
  /* mientras el carrito esta abierto, el resto de la pagina no recibe foco ni toques (inert) */
  function fondoInerte(si) {
    [].forEach.call(document.body.children, function (el) {
      if (el.tagName === 'SCRIPT' || el.contains(drawer)) return;
      if (si) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }
  function abrir(desde) {
    if (!drawer) return false;
    ultimoFoco = desde || document.activeElement;
    drawer.classList.add('is-abierto');
    drawer.setAttribute('aria-hidden', 'false');
    fondoInerte(true);
    document.body.classList.add('pyp-drawer-abierto');
    var panel = $('[data-pyp-panel]', drawer);
    setTimeout(function () { panel.focus({ preventScroll: true }); }, 50);
    return true;
  }
  function cerrar() {
    if (!drawer) return;
    drawer.classList.remove('is-abierto');
    drawer.setAttribute('aria-hidden', 'true');
    fondoInerte(false);
    document.body.classList.remove('pyp-drawer-abierto');
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus({ preventScroll: true });
  }
  function atraparFoco(e) {
    if (!drawer || !drawer.classList.contains('is-abierto') || e.key !== 'Tab') return;
    var f = $$('a[href], button:not([disabled]), input, textarea, summary, [tabindex="0"]', $('[data-pyp-panel]', drawer)).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { cerrar(); var m = $('[data-pyp-menu][open]'); if (m) m.removeAttribute('open'); }
    atraparFoco(e);
  });

  function contenedores() { return $$('[data-pyp-cart-contenido]'); }
  function marcarCargando(si) { contenedores().forEach(function (c) { c.classList.toggle('is-cargando', si); }); }
  function pintarCuenta(n) {
    $$('[data-pyp-cart-count]').forEach(function (el) {
      el.textContent = n; el.hidden = n === 0;
      el.classList.remove('is-rebote'); void el.offsetWidth; if (n > 0) el.classList.add('is-rebote');
    });
    var b = $('#pyp-cart-bubble'); if (b && cfg.mensajes) b.setAttribute('aria-label', 'Abrir carrito, ' + n + ' productos');
  }
  /* Las secciones se piden con su id real: la fija del carrito lateral tiene el nombre del archivo y la de la página
     /cart tiene un id de plantilla (template--...__main). Cada una lo trae en data-section-id. */
  function refrescar() {
    var destinos = $$('[data-pyp-cart-contenido]').map(function (c) {
      var raiz = c.closest('[data-section-id]');
      return raiz ? { id: raiz.getAttribute('data-section-id'), el: c } : null;
    }).filter(Boolean);
    var ids = destinos.map(function (d) { return d.id; });
    if (!ids.length) return fetch(R.carrito + '.js').then(function (r) { return r.json(); }).then(function (c) { pintarCuenta(c.item_count); return c; });
    var url = location.pathname + '?sections=' + ids.join(',');
    return fetch(url, { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); }).then(function (secciones) {
      destinos.forEach(function (d) {
        var html = secciones[d.id]; if (!html) return;
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var nuevo = doc.querySelector('[data-pyp-cart-contenido]');
        if (nuevo) { d.el.innerHTML = nuevo.innerHTML; d.el.setAttribute('data-count', nuevo.getAttribute('data-count')); }
      });
      return fetch(R.carrito + '.js').then(function (r) { return r.json(); });
    }).then(function (c) { pintarCuenta(c.item_count); return c; });
  }
  function post(url, cuerpo) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(cuerpo) }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok || j.status) throw new Error(j.description || j.message || 'error'); return j; });
    });
  }
  function anunciar(txt) { var a = $('[data-pyp-anuncio]'); if (a) a.textContent = txt; }

  function agregar(variante, cantidad, meta, boton) {
    if (boton) { boton.classList.add('is-cargando'); boton.setAttribute('aria-disabled', 'true'); }
    return post(R.agregar, { items: [{ id: Number(variante), quantity: cantidad || 1 }] }).then(function () {
      return refrescar();
    }).then(function () {
      if (boton) { boton.classList.remove('is-cargando'); boton.classList.add('is-ok'); setTimeout(function () { boton.classList.remove('is-ok'); }, 600); }
      anunciar((cfg.mensajes && cfg.mensajes.agregado) || 'Agregado');
      abrir(boton);
      if (meta && meta.pack) evento('seleccion_pack', { pack: meta.pack, origen: meta.origen || 'agregar' });
    }).catch(function (err) {
      var msg = (err && err.message && err.message !== 'error' ? err.message : (cfg.mensajes && cfg.mensajes.error)) || 'No pudimos agregar.';
      mostrarError(boton, msg);
    }).then(function () { if (boton) { boton.classList.remove('is-cargando'); boton.removeAttribute('aria-disabled'); } });
  }
  function mostrarError(ancla, msg) {
    var p = document.createElement('p'); p.className = 'pyp-error'; p.setAttribute('role', 'alert'); p.textContent = msg;
    if (ancla && ancla.parentNode) { var viejo = ancla.parentNode.querySelector('.pyp-error'); if (viejo) viejo.remove(); ancla.parentNode.appendChild(p); setTimeout(function () { p.remove(); }, 6000); }
    anunciar(msg);
  }

  function cambiar(linea, cantidad) {
    marcarCargando(true);
    return post(R.cambiar, { line: Number(linea), quantity: cantidad }).then(refrescar).catch(function () {
      anunciar((cfg.mensajes && cfg.mensajes.error) || 'Error');
      return refrescar();
    }).then(function () { marcarCargando(false); });
  }

  /* Cambio de pack. Camino 1: un solo update.js (quita el actual y pone el nuevo).
     Respaldo (si Shopify no lo acepta para variantes de bundles o el carrito no quedo como se esperaba):
     change.js a 0 y despues add.js. Si el add falla, se restaura la linea original. */
  function cambiarPack(btn) {
    var quita = btn.getAttribute('data-quita'), agrega = btn.getAttribute('data-agrega'), cant = parseInt(btn.getAttribute('data-cantidad'), 10) || 1;
    var meta = { desde: btn.getAttribute('data-desde'), hacia: btn.getAttribute('data-hacia') };
    marcarCargando(true);
    var upd = {}; upd[quita] = 0; upd[agrega] = 1;
    function quedoBien(c) {
      var items = c.items || [];
      return items.some(function (i) { return String(i.variant_id) === String(agrega); }) && !items.some(function (i) { return String(i.variant_id) === String(quita); });
    }
    function respaldo() {
      return post(R.cambiar, { id: quita, quantity: 0 }).then(function () {
        return post(R.agregar, { items: [{ id: Number(agrega), quantity: 1 }] }).catch(function (err) {
          return post(R.agregar, { items: [{ id: Number(quita), quantity: cant }] }).then(function () { throw err; });
        });
      });
    }
    var fallo = null;
    post(R.actualizar, { updates: upd }).then(function (c) { return quedoBien(c) ? c : respaldo(); }, respaldo)
      .then(function () { evento('mejora_pack', meta); anunciar('Cambiamos tu pack.'); })
      .catch(function () { fallo = 'No pudimos cambiar el pack. Tu carrito sigue como estaba.'; })
      .then(refrescar)
      .then(function () {
        marcarCargando(false);
        if (!fallo) return;
        anunciar(fallo);
        $$('[data-pyp-cart-contenido]').forEach(function (c) {
          var p = document.createElement('p'); p.className = 'pyp-error'; p.setAttribute('role', 'alert'); p.textContent = fallo; c.insertBefore(p, c.firstChild);
        });
      });
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var ab = t.closest('[data-pyp-cart-open]');
    if (ab && drawer) { e.preventDefault(); refrescar().then(function () { abrir(ab); }); return; }
    if (t.closest('[data-pyp-cerrar-carrito]')) { if (t.closest('a')) { cerrar(); return; } e.preventDefault(); cerrar(); return; }

    var menos = t.closest('[data-pyp-menos]'), mas = t.closest('[data-pyp-mas]');
    if (menos || mas) {
      var li = t.closest('[data-pyp-linea]'), inp = $('[data-pyp-cant-input]', li);
      var nuevo = Math.max(0, (parseInt(inp.value, 10) || 0) + (mas ? 1 : -1));
      e.preventDefault(); cambiar(li.getAttribute('data-linea'), nuevo); return;
    }
    var q = t.closest('[data-pyp-quitar]');
    if (q) { e.preventDefault(); cambiar(t.closest('[data-pyp-linea]').getAttribute('data-linea'), 0); return; }

    var mej = t.closest('[data-pyp-mejora]');
    if (mej) {
      e.preventDefault();
      cambiarPack(mej);
      return;
    }

    var ev = t.closest('[data-pyp-evento]');
    if (ev) evento(ev.getAttribute('data-pyp-evento'), { pack: ev.getAttribute('data-pack') || undefined, origen: ev.getAttribute('data-origen') || undefined });
    var wa = t.closest('[data-pyp-wa]');
    if (wa) evento('click_whatsapp', { origen: wa.getAttribute('data-wa-origen') || 'general', pack: wa.getAttribute('data-pack') || undefined });
    var m = $('[data-pyp-menu][open]');
    if (m && (t.closest('.pyp-menu__panel a') || !t.closest('[data-pyp-menu]'))) m.removeAttribute('open');
  });

  document.addEventListener('change', function (e) {
    var inp = e.target.closest('[data-pyp-cant-input]');
    if (inp && drawer) { var li = inp.closest('[data-pyp-linea]'); cambiar(li.getAttribute('data-linea'), Math.max(0, parseInt(inp.value, 10) || 0)); }
  });

  /* agregar: cualquier formulario de producto marcado; sin JS se envía normal a /cart/add */
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-pyp-add-form]');
    if (!f || !drawer) return;
    var sub = e.submitter;
    if (sub && sub.name === 'checkout') return; // "Comprar ahora" va directo al pago
    e.preventDefault();
    var id = f.querySelector('[name="id"]'); var q = f.querySelector('[name="quantity"]');
    var btn = sub || f.querySelector('[data-pyp-add-btn]');
    if (btn && btn.getAttribute('aria-disabled') === 'true') return;
    agregar(id.value, q ? parseInt(q.value, 10) || 1 : 1, { pack: f.getAttribute('data-pack'), origen: f.getAttribute('data-origen') }, btn);
  });

  /* ---------- tarjetas de señuelos: abiertas en pantallas grandes, cerradas en celular ---------- */
  if (window.matchMedia('(min-width: 750px)').matches) {
    $$('details[data-pyp-abierto-escritorio]').forEach(function (d) { d.open = true; });
  }

  /* ---------- cantidad en la ficha ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pyp-q]');
    if (!b) return;
    var cont = b.closest('[data-pyp-q-cont]'), inp = $('input[name="quantity"]', cont);
    var v = Math.max(1, (parseInt(inp.value, 10) || 1) + parseInt(b.getAttribute('data-pyp-q'), 10));
    inp.value = v;
  });

  /* ---------- galería de la ficha ---------- */
  document.addEventListener('click', function (e) {
    var th = e.target.closest('[data-pyp-miniatura]');
    if (!th) return;
    e.preventDefault();
    var gal = th.closest('[data-pyp-galeria]'), grande = $('[data-pyp-grande] img', gal);
    if (!grande) return;
    grande.src = th.getAttribute('data-src'); grande.srcset = th.getAttribute('data-srcset') || ''; grande.alt = th.getAttribute('data-alt') || '';
    $$('[data-pyp-miniatura]', gal).forEach(function (x) { x.setAttribute('aria-current', x === th ? 'true' : 'false'); });
  });

  /* ---------- aparición progresiva y barra fija ---------- */
  if ('IntersectionObserver' in window && !reducido) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('[data-pyp-reveal]').forEach(function (el) { io.observe(el); });
  } else { $$('[data-pyp-reveal]').forEach(function (el) { el.classList.add('is-visible'); }); }

  var sticky = $('[data-pyp-sticky]'), caja = $('[data-pyp-compra]');
  if (sticky && caja && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var fuera = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
      sticky.classList.toggle('is-visible', fuera);
      document.documentElement.style.setProperty('--pyp-sticky-alto', fuera ? sticky.offsetHeight + 'px' : '0px');
    }, { threshold: 0 }).observe(caja);
  }

  /* ---------- comparar_packs: una vez, cuando la comparación entra en pantalla ---------- */
  var cmp = $('[data-pyp-comparar]');
  if (cmp && 'IntersectionObserver' in window) {
    var visto = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { evento('comparar_packs', { origen: 'portada' }); visto.disconnect(); } }, { threshold: 0.4 });
    visto.observe(cmp);
  }
})();
