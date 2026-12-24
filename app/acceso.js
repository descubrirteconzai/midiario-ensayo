/* acceso.js — Mi Diario: se entra con el mail de la compra.
   Lo único para completar es URL_ACCESO (la dirección que da Google).
   Mientras esté vacía, la app abre como siempre. */
(function () {
  var URL_ACCESO = 'https://script.google.com/macros/s/AKfycbzhxTmREcSee-hI85ROJf8nZgrDB52DRuIj7yTVGKn1FtYUrVKVGnkO14coWRGDlh7X/exec';
  var CLAVE = 'dt21_acceso_v1';
  var REVISAR_CADA = 15 * 24 * 60 * 60 * 1000; // 15 días

  if (!URL_ACCESO) return;

  function leer() {
    try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { return null; }
  }
  function guardar(v) {
    try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch (e) {}
  }
  function consultar(mail) {
    var corte = new AbortController();
    var reloj = setTimeout(function () { corte.abort(); }, 20000);
    return fetch(URL_ACCESO, {
      method: 'POST',
      body: new URLSearchParams({ accion: 'entrar', mail: mail }),
      signal: corte.signal,
    }).then(function (r) {
      if (!r.ok) throw new Error('respuesta ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(reloj); });
  }

  var guardado = leer();
  if (guardado && guardado.mail) {
    // Ya entró antes: abre directo, también sin internet.
    // Solo se cierra si la lista dice expresamente que hubo una baja.
    if (Date.now() - (guardado.revisado || 0) > REVISAR_CADA) {
      consultar(guardado.mail).then(function (r) {
        if (r.ok) guardar({ mail: guardado.mail, revisado: Date.now() });
        else if (r.motivo === 'baja') {
          try { localStorage.removeItem(CLAVE); } catch (e) {}
          mostrar();
        }
      }).catch(function () {});
    }
    return;
  }
  mostrar();

  function mostrar() {
    var root = document.getElementById('root');
    if (root) root.style.display = 'none';

    var caja = document.createElement('div');
    caja.id = 'dt-acceso';
    caja.innerHTML =
      '<style>' +
      '#dt-acceso{position:fixed;inset:0;z-index:9999;overflow:auto;background:#FDFBF8;color:#3F332B;' +
      'font-family:Jost,system-ui,sans-serif;display:flex;padding:24px}' +
      '#dt-acceso form{margin:auto;width:100%;max-width:380px;text-align:center}' +
      '#dt-acceso h1{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:38px;line-height:1.1;margin:0 0 12px}' +
      '#dt-acceso p{font-size:16px;line-height:1.5;margin:0 0 22px}' +
      '#dt-acceso label{display:block;text-align:left;font-size:14px;font-weight:600;margin:0 0 8px}' +
      '#dt-acceso input{width:100%;font-size:17px;padding:15px 16px;border:1px solid #D4AF92;border-radius:14px;background:#fff;color:#3F332B}' +
      '#dt-acceso input:focus{outline:2px solid #8A6346;outline-offset:1px}' +
      '#dt-acceso button{width:100%;margin-top:14px;padding:16px;border:0;border-radius:999px;background:#3F332B;color:#FDFBF8;font-size:16px;font-weight:600;cursor:pointer}' +
      '#dt-acceso button:disabled{opacity:.6;cursor:default}' +
      '#dt-acceso .aviso{min-height:48px;margin:16px 0 0;font-size:15px}' +
      '#dt-acceso .pie{margin:10px 0 0;font-size:13px;color:#6B5A4E}' +
      '#dt-acceso a{color:#8A6346}' +
      '</style>' +
      '<form novalidate>' +
      '<h1>Mi Diario</h1>' +
      '<p>Escribí el mail que usaste en la compra. Te lo pido una sola vez en este dispositivo.</p>' +
      '<label for="dt-mail">Tu mail</label>' +
      '<input id="dt-mail" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" />' +
      '<button type="submit">Entrar a mi diario</button>' +
      '<p class="aviso" role="status" aria-live="polite"></p>' +
      '<p class="pie">Lo que escribís queda solo en tu dispositivo. Yo no lo puedo leer.<br>' +
      '¿Necesitás ayuda? <a href="https://ig.me/m/descubrirteconzai" target="_blank" rel="noopener">Escribime por Instagram</a></p>' +
      '</form>';
    document.body.appendChild(caja);

    var form = caja.querySelector('form');
    var campo = caja.querySelector('input');
    var boton = caja.querySelector('button');
    var aviso = caja.querySelector('.aviso');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var mail = campo.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
        aviso.textContent = 'Fijate si el mail está completo.';
        campo.focus();
        return;
      }
      boton.disabled = true;
      boton.textContent = 'Un segundito…';
      aviso.textContent = '';
      consultar(mail).then(function (r) {
        if (r.ok) {
          guardar({ mail: mail, revisado: Date.now() });
          caja.remove();
          if (root) root.style.display = '';
          window.dispatchEvent(new Event('resize'));
          return;
        }
        aviso.textContent = r.motivo === 'baja'
          ? 'Este acceso está dado de baja. Si es un error, escribime.'
          : r.motivo === 'no'
            ? 'No encuentro ese mail. Probá con el que usaste para pagar. Si recién compraste, esperá unos minutos.'
            : 'No pude revisar tu acceso. Probá de nuevo en un ratito.';
      }).catch(function () {
        aviso.textContent = 'No pude conectarme. Revisá tu internet y probá de nuevo.';
      }).finally(function () {
        boton.disabled = false;
        boton.textContent = 'Entrar a mi diario';
      });
    });
  }
})();
