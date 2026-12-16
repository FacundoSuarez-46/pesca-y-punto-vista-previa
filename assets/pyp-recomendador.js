/* Recomendador: 3 preguntas, un pack, explicación honesta. Opcional: no bloquea la compra. Sin formularios. */
(function () {
  'use strict';
  var raiz = document.querySelector('[data-pyp-reco]');
  if (!raiz) return;
  var datosEl = raiz.querySelector('[data-pyp-reco-datos]');
  var pasosEl = raiz.querySelector('[data-pyp-reco-pasos]');
  if (!datosEl || !pasosEl) return;
  var datos;
  try { datos = JSON.parse(datosEl.textContent); } catch (e) { return; }
  var packs = datos.packs || [];
  var T = datos.textos || {};
  if (!packs.length) return;

  var pasos = [].slice.call(raiz.querySelectorAll('[data-pyp-reco-paso]'));
  var progreso = raiz.querySelector('[data-pyp-reco-progreso]');
  var atras = raiz.querySelector('[data-pyp-reco-atras]');
  var resultado = raiz.querySelector('[data-pyp-reco-resultado]');
  var respuestas = [];
  var actual = 0;
  var empezo = false;
  var regaloEl = null, regaloPack = null, regaloEtiqueta = '';

  pasosEl.hidden = false;

  function publicar(nombre, datosEvento) {
    if (window.PYP && window.PYP.evento) window.PYP.evento(nombre, datosEvento);
  }

  function mostrar(i) {
    actual = i;
    if (regaloEl) regaloEl.hidden = true;
    pasos.forEach(function (p, k) { p.hidden = k !== i; });
    if (progreso) progreso.textContent = 'Pregunta ' + (i + 1) + ' de ' + pasos.length;
    atras.hidden = i === 0;
    resultado.hidden = true;
    pasosEl.hidden = false;
  }

  function presupuestoTexto() {
    if (!regaloPack) return '';
    var ultimo = packs[packs.length - 1] === regaloPack;
    if (ultimo) return 'un presupuesto grande';
    return (T.regaloHasta || 'Hasta').toLowerCase() + ' ' + montoRedondo(regaloPack.precio);
  }
  function simbolo() { return (packs[0].precioTxt || '$').replace(/[\d.,\s\u00a0]+$/, '').trim() || '$'; }
  function montoRedondo(cents) { var n = Math.ceil(cents / 100 / 1000) * 1000; return simbolo() + ' ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  /* Regalo: una sola pregunta de presupuesto. Los topes salen de los precios reales: cada pack lleva a sí mismo. */
  function mostrarRegalo() {
    pasos.forEach(function (p) { p.hidden = true; });
    if (!regaloEl) {
      regaloEl = document.createElement('fieldset');
      regaloEl.className = 'pyp-reco__paso';
      var html = '<legend class="pyp-reco__pregunta">' + esc(T.regaloPregunta || '¿Cuánto querés gastar?') + '</legend><div class="pyp-reco__opciones">';
      packs.forEach(function (p, i) {
        var etq = i === packs.length - 1 ? (T.regaloGrande || 'Algo grande') : ((T.regaloHasta || 'Hasta') + ' ' + montoRedondo(p.precio));
        html += '<button type="button" class="pyp-reco__op" data-regalo="' + i + '" data-etiqueta="' + esc(etq) + '">' + esc(etq) + '</button>';
      });
      regaloEl.innerHTML = html + '</div>';
      pasosEl.insertBefore(regaloEl, atras);
    }
    regaloEl.hidden = false;
    if (progreso) progreso.textContent = 'Regalo · una pregunta';
    atras.hidden = false;
    resultado.hidden = true;
    pasosEl.hidden = false;
  }

  function elegir(modo) {
    // por posición: el más chico, el recomendado (destacado) y el más grande
    var ordenados = packs.slice();
    var dest = ordenados.filter(function (p) { return p.destacado; })[0] || ordenados[Math.floor(ordenados.length / 2)];
    var puntos = (respuestas[1] || 0) + (respuestas[2] || 0); // frecuencia + alternativas
    if (modo === 'regalo') return { pack: regaloPack || dest, rol: 'regalo' };
    if (ordenados.length === 1) return { pack: ordenados[0], rol: 'medio' };
    if (puntos <= 0) return { pack: ordenados[0], rol: 'chico' };
    if (puntos >= 3 && ordenados.length > 2) return { pack: ordenados[ordenados.length - 1], rol: 'grande' };
    return { pack: dest, rol: 'medio' };
  }

  function rellenar(texto, p) {
    return (texto || '').replace(/\{presupuesto\}/g, presupuestoTexto()).replace(/\{contenido\}/g, p.contenido || '').replace(/\{unidades\}/g, p.unidades).replace(/\{precio_unidad\}/g, p.porUnidadTxt).replace(/\{nombre\}/g, p.titulo);
  }

  function rutaAgregar() { return (window.PYP && window.PYP.rutas && window.PYP.rutas.agregarForm) || '/cart/add'; }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function resumenWA() {
    var etiquetas = respuestas.map(function (v, i) {
      var b = pasos[i] && pasos[i].querySelector('[data-valor="' + v + '"]');
      return b ? b.getAttribute('data-etiqueta') : '';
    });
    if (clave(0) === 'regalo') return 'Hola, quiero regalar un pack de Pesca y Punto' + (regaloEtiqueta ? ' (presupuesto: ' + regaloEtiqueta + ')' : '') + ' y no sé cuál elegir. ¿Me ayudan?';
    return 'Hola, no sé qué pack elegir. Pesco en: ' + (etiquetas[0] || '—') + '. Salgo: ' + (etiquetas[1] || '—') + '. Busco: ' + (etiquetas[2] || '—') + '. ¿Qué me recomiendan?';
  }

  function clave(i) {
    var b = pasos[i] && pasos[i].querySelector('[data-valor="' + respuestas[i] + '"]');
    return b ? b.getAttribute('data-clave') : null;
  }
  function fin(modo) {
    var r = elegir(modo);
    var p = r.pack;
    var texto = rellenar(T[r.rol], p);
    if (r.rol === 'medio' && p.envioGratis && T.envioGratis) texto += ' ' + T.envioGratis;
    var lugarRio = clave(0) === 'rio';
    var wa = raiz.getAttribute('data-wa-url');
    if (wa) { try { var u = new URL(wa); u.searchParams.set('text', resumenWA()); wa = u.toString(); } catch (e) {} }
    var acciones = '';
    if (!p.disponible) {
      acciones += '<button type="button" class="pyp-btn pyp-btn--primario pyp-btn--bloque" disabled>' + esc(T.sinStock) + '</button>';
    } else if (p.variantes > 1) {
      acciones += '<a class="pyp-btn pyp-btn--primario pyp-btn--bloque" href="' + esc(p.url) + '">' + esc(T.verPack) + '</a>';
    } else {
      acciones += '<form method="post" action="' + esc(rutaAgregar()) + '" data-pyp-add-form data-pack="' + esc(p.handle) + '" data-pack-nombre="' + esc(p.titulo) + '" data-origen="recomendador"><input type="hidden" name="id" value="' + p.variante + '"><input type="hidden" name="quantity" value="1"><button type="submit" class="pyp-btn pyp-btn--primario pyp-btn--bloque" data-pyp-add-btn><span>' + esc(T.agregar) + ' · ' + esc(p.precioTxt) + '</span></button></form>';
    }
    acciones += '<a class="pyp-btn pyp-btn--secundario pyp-btn--bloque" href="' + esc(p.url) + '#contenido">' + esc(T.verPack) + '</a>';
    resultado.innerHTML =
      '<p class="pyp-reco__kicker">' + esc(r.rol === 'regalo' && T.regaloKicker ? T.regaloKicker : T.recomendado) + '</p>' +
      '<h3 class="pyp-reco__pack">' + esc(p.titulo) + '</h3>' +
      '<p class="pyp-reco__datos"><strong>' + esc(p.precioTxt) + '</strong> · ' + p.unidades + ' señuelos · ' + esc(p.porUnidadTxt) + ' c/u</p>' +
      '<p class="pyp-reco__porque">' + esc(texto) + '</p>' +
      (r.rol === 'regalo' && p.paraQuien ? '<p class="pyp-reco__paraquien">' + esc(p.paraQuien) + '</p>' : '') +
      (lugarRio && T.notaRio ? '<p class="pyp-reco__nota">' + esc(T.notaRio) + '</p>' : '') +
      '<div class="pyp-reco__acciones">' + acciones +
      (wa ? '<a class="pyp-btn pyp-btn--claro pyp-btn--bloque" href="' + esc(wa) + '" target="_blank" rel="noopener" data-pyp-wa data-wa-origen="recomendador">' + esc(T.whatsapp) + '</a>' : '') +
      '</div><button type="button" class="pyp-link pyp-reco__reiniciar" data-pyp-reco-reiniciar>' + esc(T.reiniciar) + '</button>';
    pasosEl.hidden = true;
    resultado.hidden = false;
    resultado.focus({ preventScroll: true });
    publicar('recomendador_fin', { pack: p.handle, respuestas: respuestas.join('-') });
  }

  raiz.addEventListener('click', function (e) {
    var rg = e.target.closest('[data-regalo]');
    if (rg) {
      regaloPack = packs[parseInt(rg.getAttribute('data-regalo'), 10)];
      regaloEtiqueta = rg.getAttribute('data-etiqueta') || '';
      [].forEach.call(rg.parentNode.children, function (b) { b.classList.toggle('is-elegida', b === rg); });
      fin('regalo');
      return;
    }
    var op = e.target.closest('.pyp-reco__op');
    if (op) {
      if (!empezo) { empezo = true; publicar('recomendador_inicio', {}); }
      respuestas[actual] = parseInt(op.getAttribute('data-valor'), 10);
      [].forEach.call(op.parentNode.children, function (b) { b.classList.toggle('is-elegida', b === op); });
      if (op.getAttribute('data-clave') === 'regalo') { mostrarRegalo(); return; }
      if (actual < pasos.length - 1) mostrar(actual + 1); else fin();
      return;
    }
    if (e.target.closest('[data-pyp-reco-atras]')) { mostrar(regaloEl && !regaloEl.hidden ? 0 : Math.max(actual - 1, 0)); return; }
    if (e.target.closest('[data-pyp-reco-reiniciar]')) { respuestas = []; empezo = false; regaloPack = null; regaloEtiqueta = ''; [].forEach.call(raiz.querySelectorAll('.is-elegida'), function (b) { b.classList.remove('is-elegida'); }); mostrar(0); }
  });

  mostrar(0);
})();
