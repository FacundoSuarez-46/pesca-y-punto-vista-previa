/* Ficha de pack: si el pack tiene varias combinaciones, actualiza el precio al elegir una. */
(function () {
  'use strict';
  document.addEventListener('change', function (e) {
    var r = e.target.closest('.pyp-variante input[type="radio"]');
    if (!r) return;
    var txt = r.getAttribute('data-precio');
    if (!txt) return;
    [].forEach.call(document.querySelectorAll('[data-pyp-precio], [data-pyp-precio-sticky]'), function (el) { el.textContent = txt; });
  });
})();
