/* ==================================================================
   INTENSITY · CALENDARIO DE VENTAS — MÓDULO
   ------------------------------------------------------------------
   Componente independiente extraído de admin/panel.html.

   Contrato público:

     IntensitySalesCalendar.mount({
       root:          '#sales-calendar',   // selector o elemento
       getSales:      () => data.sales,    // array de ventas
       getStockTotal: () => 0,             // piezas totales en stock
       money:         money,               // formateador opcional
       onSaleClick:   sale => {}           // callback opcional
     });

     IntensitySalesCalendar.refresh();     // repinta con datos frescos
     IntensitySalesCalendar.openDay(15);   // abre un día concreto
     IntensitySalesCalendar.close();       // cierra el panel

   No toca variables globales del panel: todo entra por `mount`.
   ================================================================== */

(function (window, document) {
  'use strict';

  /* ----------------------------------------------------------------
     CONSTANTES
     ---------------------------------------------------------------- */

  var DIAS_LARGOS = [
    'Domingo', 'Lunes', 'Martes', 'Miércoles',
    'Jueves', 'Viernes', 'Sábado'
  ];

  var MESES_LARGOS = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];

  var ALTURA_SPARK = 58;
  var DURACION_TAP = 700;      // ms que dura la clase .is-tapped
  var DEBOUNCE_RESIZE = 180;   // ms

  /* ----------------------------------------------------------------
     ESTADO PRIVADO
     ---------------------------------------------------------------- */

  var config = null;
  var nodos = {};
  var diaSeleccionado = null;
  var origenDetalle = null; // Restore focus to the control that opened the receipt.
  var cacheMes = {};           // { numeroDeDia: [ventas] }
  var diasDelMes = 30;
  var hoy = 1;
  var primerDiaSemana = 0; // Monday-first grid, local calendar dates.
  var temporizadorResize = null;
  var montado = false;

  /* ==================================================================
     UTILIDADES
     ================================================================== */

  function escapaTexto(valor) {
    if (valor == null) {
      return '';
    }

    return String(valor).replace(/[&<>"']/g, function (caracter) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[caracter];
    });
  }

  function formateaDinero(valor) {
    if (config && typeof config.money === 'function') {
      return config.money(valor);
    }

    return '$' + (Math.round(Number(valor)) || 0).toLocaleString('es-MX');
  }

  /* Quincena mexicana: día 15 y último día natural del mes. */
  function esQuincena(dia, total) {
    return dia === 15 || dia === total;
  }

  function sumaCampo(ventas, campo) {
    return ventas.reduce(function (acumulado, venta) {
      return acumulado + (Number(venta[campo]) || 0);
    }, 0);
  }

  function sumaPiezas(ventas) {
    return ventas.reduce(function (acumulado, venta) {
      return acumulado + (Number(venta.qty) || 1);
    }, 0);
  }

  function leeVentas() {
    if (!config || typeof config.getSales !== 'function') {
      return [];
    }

    return config.getSales() || [];
  }

  /* ==================================================================
     CACHÉ DEL MES EN CURSO
     ================================================================== */

  function reconstruyeCache() {
    var ahora = new date_();
    var anio = ahora.getFullYear();
    var mes = ahora.getMonth();

    hoy = ahora.getDate();
    diasDelMes = new Date(anio, mes + 1, 0).getDate();
    primerDiaSemana = (new Date(anio, mes, 1).getDay() + 6) % 7;
    cacheMes = {};

    leeVentas().forEach(function (venta) {
      var fecha = new Date(venta.date);

      if (isNaN(fecha.getTime())) {
        return;
      }

      if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes) {
        return;
      }

      var dia = fecha.getDate();

      if (!cacheMes[dia]) {
        cacheMes[dia] = [];
      }

      cacheMes[dia].push(venta);
    });

    return ahora;
  }

  /* Envoltura para poder testear con fecha fija si algún día hace falta. */
  function date_() {
    return new Date();
  }

  function ventasDe(dia) {
    return cacheMes[dia] || [];
  }

  function totalDe(dia) {
    return sumaCampo(ventasDe(dia), 'total');
  }

  /* ==================================================================
     HERO · DÍA ACTUAL
     ================================================================== */

  function pintaHero(ahora) {
    var dia = ahora.getDate();
    var esDiaDePago = esQuincena(dia, diasDelMes);

    nodos.numero.textContent = String(dia).padStart(2, '0');
    nodos.numeroFantasma.textContent = String(dia).padStart(2, '0');

    nodos.etiquetaDia.firstElementChild.textContent =
      DIAS_LARGOS[ahora.getDay()];

    nodos.metaHero.innerHTML =
      '<span class="sc-meta-weekday">' + escapaTexto(dia) + '</span>' +
      '<span class="sc-meta-sep">/</span>' +
      '<span class="sc-meta-month">' +
      escapaTexto(MESES_LARGOS[ahora.getMonth()]) + ' ' +
      escapaTexto(ahora.getFullYear()) +
      '</span>';

    nodos.raiz.classList.toggle('is-payday', esDiaDePago);
    var mesNombre = MESES_LARGOS[ahora.getMonth()];
    var mesCompleto = mesNombre + ' / ' + ahora.getFullYear();
    nodos.raiz.querySelector('#sc-edition-month').textContent = mesCompleto;
    nodos.raiz.querySelector('#sc-calendar-month').textContent = mesNombre;
    nodos.raiz.querySelector('#sc-last-day').textContent = diasDelMes;
    nodos.raiz.querySelector('#sc-progress-label').textContent = 'Día ' + dia + ' de ' + diasDelMes + ' / mes en curso';
    nodos.raiz.querySelector('#sc-progress-fill').style.width = (dia / diasDelMes * 100) + '%';
    nodos.raiz.querySelector('#sc-today-total').textContent = formateaDinero(totalDe(dia));
    var registros = ventasDe(dia);
    var piezasHoy = sumaPiezas(registros);
    nodos.raiz.querySelector('#sc-today-count').textContent = piezasHoy + (piezasHoy === 1 ? ' pieza' : ' piezas') + ' · ' + registros.length + (registros.length === 1 ? ' registro' : ' registros');
    nodos.hero.setAttribute('aria-label', 'Ver ventas de hoy: ' + DIAS_LARGOS[ahora.getDay()] + ' ' + dia + ' de ' + mesNombre);
  }

  /* ==================================================================
     SPARKLINE
     ================================================================== */

  var ultimoAnchoSpark = 0;

  function dibujaSparkline(soloCambioAncho) {
    var svg = nodos.spark;
    var ancho = svg.clientWidth || svg.parentElement.clientWidth;
    // A hidden tab has no real width. Do not replace its chart with a 600px guess.
    if (!ancho || (soloCambioAncho && ancho === ultimoAnchoSpark)) return;
    ultimoAnchoSpark = ancho;
    var alto = ALTURA_SPARK;
    var maximo = 0;
    var separacion = 2;
    var anchoBarra = (ancho - separacion * (diasDelMes - 1)) / diasDelMes;
    var piezas = [];
    var dia;

    svg.setAttribute('viewBox', '0 0 ' + ancho + ' ' + alto);

    for (dia = 1; dia <= diasDelMes; dia++) {
      maximo = Math.max(maximo, totalDe(dia));
    }

    nodos.raiz.querySelector('#sc-chart-range').textContent = maximo > 0 ? 'Máx. diario ' + formateaDinero(maximo) : 'Aún no hay importes positivos';
    svg.setAttribute('aria-label', 'Importe vendido por día. Máximo: ' + formateaDinero(maximo) + '. Usa los días del calendario para consultar el detalle.');
    if (maximo === 0) {
      maximo = 1;
    }

    for (dia = 1; dia <= diasDelMes; dia++) {
      var total = totalDe(dia);
      var tieneVentas = total > 0;
      var altura = tieneVentas
        ? Math.max(3, (total / maximo) * (alto - 5))
        : 3;
      var x = (dia - 1) * (anchoBarra + separacion);
      var y = alto - altura;
      var clase = 'sc-spark-empty';

      if (dia === hoy) {
        clase = 'sc-spark-today';
      } else if (tieneVentas) {
        clase = 'sc-spark-has';
      }

      piezas.push(
        '<rect class="sc-spark-bar ' + clase + '"' +
        ' data-day="' + dia + '"' +
        ' x="' + x.toFixed(2) + '"' +
        ' y="' + y.toFixed(2) + '"' +
        ' width="' + Math.max(1, anchoBarra).toFixed(2) + '"' +
        ' height="' + altura.toFixed(2) + '"' +
        ' rx="' + Math.min(2.5, anchoBarra / 2).toFixed(2) + '">' +
        '<title>Día ' + dia + ' · ' + formateaDinero(total) + '</title>' +
        '</rect>'
      );
    }

    svg.innerHTML = piezas.join('');
  }

  /* ==================================================================
     TIRA DE DÍAS
     ================================================================== */

  function pintaTira() {
    var piezas = [];
    var maximo = 1;
    for (var d = 1; d <= diasDelMes; d++) maximo = Math.max(maximo, totalDe(d));
    for (var hueco = 0; hueco < primerDiaSemana; hueco++) {
      piezas.push('<span class="sc-day-blank" aria-hidden="true"></span>');
    }

    for (var dia = 1; dia <= diasDelMes; dia++) {
      var ventas = ventasDe(dia);
      var total = sumaCampo(ventas, 'total');
      var clases = ['sc-day'];
      var pista;

      if (dia === hoy) {
        clases.push('is-today');
      }

      if (dia > hoy) {
        clases.push('is-future');
      }

      if (esQuincena(dia, diasDelMes)) {
        clases.push('is-payday');
      }

      if (ventas.length) {
        clases.push('has-sales');
      }

      if (dia === diaSeleccionado) {
        clases.push('is-selected');
      }

      if (ventas.length) {
        pista = dia + ' · ' + formateaDinero(total) +
          ' · ' + sumaPiezas(ventas) + ' pzs';
      } else if (dia > hoy) {
        pista = dia + ' · por venir';
      } else {
        pista = dia + ' · sin ventas';
      }

      piezas.push(
        '<button type="button" class="' + clases.join(' ') + '"' +
        ' data-day="' + dia + '"' +
        ' title="' + escapaTexto(pista) + '"' +
        ' style="--sc-volume:' + Math.max(0, total / maximo * 100).toFixed(2) + '%"' +
        ' aria-controls="sc-panel" aria-expanded="' + (dia === diaSeleccionado) + '"' +
        (dia === hoy ? ' aria-current="date"' : '') +
        ' aria-label="' + escapaTexto(pista) + (esQuincena(dia, diasDelMes) ? '. Quincena' : '') + '">' +
        '<span class="sc-day-number">' + String(dia).padStart(2, '0') + '</span>' +
        '<span class="sc-day-value" aria-hidden="true">' + (ventas.length ? escapaTexto(dineroCorto(total)) : '—') + '</span>' +
        '</button>'
      );
    }

    var sobrantes = (7 - (primerDiaSemana + diasDelMes) % 7) % 7;
    for (var fin = 0; fin < sobrantes; fin++) piezas.push('<span class="sc-day-blank" aria-hidden="true"></span>');
    nodos.tira.innerHTML = piezas.join('');
  }

  /* Compact cells only; accessible names, titles and daily detail keep exact sums. */
  function dineroCorto(valor) {
    if (Math.abs(valor) < 1000) return formateaDinero(valor);
    var absoluto = Math.abs(valor);
    var divisor = absoluto >= 1000000 ? 1000000 : 1000;
    return (valor < 0 ? '−' : '') + '$' + (absoluto / divisor).toLocaleString('es-MX', {maximumFractionDigits: 1}) + (divisor === 1000000 ? 'M' : 'k');
  }

  /* ==================================================================
     PIE DE MÉTRICAS
     ================================================================== */

  function pintaMetricas() {
    var delMes = [];

    Object.keys(cacheMes).forEach(function (clave) {
      delMes = delMes.concat(cacheMes[clave]);
    });

    var ganancia = sumaCampo(delMes, 'profit');
    var piezas = sumaPiezas(delMes);
    var stock = 0;

    if (config && typeof config.getStockTotal === 'function') {
      stock = Number(config.getStockTotal()) || 0;
    }

    var ticket = piezas > 0
      ? sumaCampo(delMes, 'total') / piezas
      : 0;

    nodos.total.firstElementChild.textContent =
      formateaDinero(sumaCampo(delMes, 'total'));

    nodos.pie.innerHTML = [
      metricaHtml('', piezas, 'Piezas vendidas · mes', piezas + ' piezas salidas este mes'),
      metricaHtml('is-money' + (ganancia < 0 ? ' is-negative' : ''), formateaDinero(ganancia), 'Ganancia del mes', 'Utilidad acumulada del mes'),
      metricaHtml('is-stock', stock, 'Stock disponible · ahora', 'Inventario disponible ahora mismo'),
      metricaHtml('', formateaDinero(ticket), 'Ingreso medio / pieza', 'Importe vendido del mes dividido entre las piezas vendidas; no es el ticket por pedido')
    ].join('');

    var mejorDia = null;
    Object.keys(cacheMes).forEach(function (clave) {
      if (mejorDia === null || totalDe(Number(clave)) > totalDe(mejorDia)) mejorDia = Number(clave);
    });
    var mejor = nodos.raiz.querySelector('#sc-best');
    mejor.querySelector('strong').textContent = mejorDia === null ? '—' : 'DÍA ' + String(mejorDia).padStart(2, '0');
    mejor.querySelector('small').textContent = mejorDia === null ? 'Sin ventas aún' : formateaDinero(totalDe(mejorDia));
  }

  function metricaHtml(variante, valor, etiqueta, pista) {
    return '<div class="sc-metric ' + variante + '" title="' +
      escapaTexto(pista) + '">' +
      '<span class="sc-metric-value">' + escapaTexto(valor) + '</span>' +
      '<span class="sc-metric-label">' + etiqueta + '</span>' +
      '</div>';
  }

  /* ==================================================================
     PANEL DESPLEGABLE DEL DÍA
     ================================================================== */

  function abreDia(dia, origen) {
    if (!montado || !Number.isInteger(dia) || dia < 1 || dia > diasDelMes) return;
    var ventas = ventasDe(dia);

    /* Segundo clic sobre el mismo día: se cierra. */
    if (diaSeleccionado === dia && nodos.panel.classList.contains('is-open')) {
      cierraPanel();
      return;
    }

    diaSeleccionado = dia;
    origenDetalle = origen || nodos.tira.querySelector('[data-day="' + dia + '"]');

    Array.prototype.forEach.call(
      nodos.tira.querySelectorAll('.sc-day'),
      function (nodo) {
        nodo.classList.toggle(
          'is-selected',
          Number(nodo.dataset.day) === dia
        );
        nodo.setAttribute('aria-expanded', String(Number(nodo.dataset.day) === dia));
      }
    );

    pintaPanelDia(dia, ventas);

    nodos.panel.inert = false;
    nodos.panel.setAttribute('aria-hidden', 'false');
    nodos.panel.classList.add('is-open');
    nodos.hero.setAttribute('aria-expanded', String(dia === hoy));

    /* The hero is far above the receipt, especially on phones. Reveal it
       below the real sticky bars instead of opening it outside the viewport. */
    if (origen === nodos.hero) {
      nodos.panel.focus({preventScroll: true});
      window.requestAnimationFrame(function () {
        if (diaSeleccionado !== dia || !nodos.panel.classList.contains('is-open')) return;
        var margen = 16;
        document.querySelectorAll('#crm-header, #crm-navigation').forEach(function (barra) {
          margen = Math.max(margen, barra.getBoundingClientRect().bottom + 16);
        });
        nodos.panel.style.scrollMarginTop = margen + 'px';
        nodos.panel.scrollIntoView({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        });
      });
    }
  }

  function cierraPanel() {
    if (!montado) return;
    var devolverFoco = nodos.panel.contains(document.activeElement);
    var origen = origenDetalle || nodos.tira.querySelector('[data-day="' + diaSeleccionado + '"]');
    diaSeleccionado = null;
    origenDetalle = null;
    if (devolverFoco && origen) origen.focus({preventScroll: true});
    nodos.panel.inert = true;
    nodos.panel.setAttribute('aria-hidden', 'true');

    nodos.panel.classList.remove('is-open');
    nodos.hero.setAttribute('aria-expanded', 'false');

    Array.prototype.forEach.call(
      nodos.tira.querySelectorAll('.sc-day.is-selected'),
      function (nodo) {
        nodo.classList.remove('is-selected');
        nodo.setAttribute('aria-expanded', 'false');
      }
    );
  }

  function pintaPanelDia(dia, ventas) {
    var ahora = date_();
    var etiquetaFecha = new Date(
      ahora.getFullYear(),
      ahora.getMonth(),
      dia
    );

    var total = sumaCampo(ventas, 'total');
    var ganancia = sumaCampo(ventas, 'profit');

    var encabezado =
      '<header class="sc-panel-head">' +
        '<h3 class="sc-pill sc-pill-cream sc-panel-title">' +
          '<span>' + escapaTexto(DIAS_LARGOS[etiquetaFecha.getDay()]) +
          ' ' + dia +
          '<small>' + escapaTexto(MESES_LARGOS[ahora.getMonth()]) + '</small>' +
          '</span>' +
        '</h3>' +
        (ventas.length
          ? '<p class="sc-pill sc-pill-green sc-panel-total">' +
              '<span><small>total</small>' + formateaDinero(total) + '</span>' +
            '</p>'
          : '') +
        '<button class="sc-close" type="button" aria-label="Cerrar detalle del día">×</button>' +
      '</header>';

    if (!ventas.length) {
      nodos.panelInterior.innerHTML = encabezado +
        '<div class="sc-empty">' +
          '<p class="sc-empty-badge"><span>' + (dia > hoy ? 'Por escribir' : 'Sin movimiento') + '</span></p>' +
          '<p class="sc-empty-text">' + (dia > hoy ? 'Este día todavía está por llegar.' : dia === hoy ? 'Hoy todavía no hay ventas registradas.' : 'Este día no registró ventas.') +
            '<small>El siguiente movimiento es tuyo.</small>' +
          '</p>' +
        '</div>';

      return;
    }

    var ordenadas = ventas.slice().sort(function (a, b) {
      return (Number(b.total) || 0) - (Number(a.total) || 0);
    });

    var lista = ordenadas.map(function (venta, indice) {
      return ventaHtml(venta, indice);
    }).join('');

    nodos.panelInterior.innerHTML = encabezado +
      '<div class="sc-sales">' + lista + '</div>' +
      '<p class="sc-panel-net">' +
        '<span>Ganancia del día</span>' +
        '<strong class="' + (ganancia < 0 ? 'is-negative' : '') + '">' +
        formateaDinero(ganancia) + '</strong>' +
      '</p>';

    /* Product names remain real text: wrapping and assistive reading stay intact. */
  }

  function ventaHtml(venta, indice) {
    var ganancia = Number(venta.profit) || 0;
    var piezas = Number(venta.qty) || 1;
    var miniatura = venta.itemPhoto
      ? '<img src="' + escapaTexto(venta.itemPhoto) + '" alt="" loading="lazy" decoding="async">'
      : '<span aria-hidden="true">' + String(indice + 1).padStart(2, '0') + '</span>';

    var meta = [];

    if (venta.size) {
      meta.push('<span class="sc-sale-size">Talla ' +
        escapaTexto(venta.size) + '</span>');
    }

    meta.push('<span>' + piezas + (piezas === 1 ? ' pieza' : ' piezas') + '</span>');

    if (venta.itemCat) {
      meta.push('<span>' + escapaTexto(venta.itemCat) + '</span>');
    }

    if (venta.channel) {
      meta.push('<span>' + escapaTexto(venta.channel) + '</span>');
    }

    if (venta.hour != null && !isNaN(Number(venta.hour))) {
      meta.push('<span>' + String(venta.hour).padStart(2, '0') + ':00 h</span>');
    }

    return '<article class="sc-sale" tabindex="0" role="button"' +
        ' data-sale-id="' + escapaTexto(venta.id || '') + '"' +
        ' style="animation-delay:' + (indice * 45) + 'ms">' +
        '<figure class="sc-sale-thumb">' + miniatura + '</figure>' +
        '<div class="sc-sale-body">' +
          '<p class="sc-sale-name">' +
            escapaTexto(venta.itemName || 'Producto') + '</p>' +
          '<p class="sc-sale-meta">' + meta.join('') + '</p>' +
        '</div>' +
        '<div class="sc-sale-nums">' +
          '<span class="sc-sale-price">' +
            formateaDinero(venta.total) + '</span>' +
          '<span class="sc-sale-profit' +
            (ganancia < 0 ? ' is-negative' : '') + '">' +
            (ganancia < 0 ? '−' : '+') +
            formateaDinero(Math.abs(ganancia)) + ' utilidad</span>' +
        '</div>' +
      '</article>';
  }

  /* Brief activation feedback; product names are not split into animated glyphs. */

  function animaVenta(tarjeta) {
    tarjeta.classList.remove('is-tapped');
    void tarjeta.offsetWidth;
    tarjeta.classList.add('is-tapped');

    window.setTimeout(function () {
      tarjeta.classList.remove('is-tapped');
    }, DURACION_TAP);
  }

  /* ==================================================================
     EVENTOS
     ================================================================== */

  function instalaEventos() {
    /* Hero: abre / cierra el día de hoy. */
    nodos.hero.addEventListener('click', function () {
      abreDia(hoy, nodos.hero);
    });

    /* Tira de días (delegación). */
    nodos.tira.addEventListener('click', function (evento) {
      var nodo = evento.target.closest('.sc-day');

      if (!nodo) {
        return;
      }

      abreDia(Number(nodo.dataset.day));
    });

    /* Keyboard traversal follows the actual Monday-first calendar grid. */
    nodos.tira.addEventListener('keydown', function (evento) {
      var nodo = evento.target.closest('.sc-day');
      if (!nodo) return;
      var dia = Number(nodo.dataset.day);
      var destinos = {ArrowLeft: dia - 1, ArrowRight: dia + 1, ArrowUp: dia - 7, ArrowDown: dia + 7, Home: 1, End: diasDelMes};
      if (!(evento.key in destinos)) return;
      evento.preventDefault();
      var destino = Math.max(1, Math.min(diasDelMes, destinos[evento.key]));
      nodos.tira.querySelector('[data-day="' + destino + '"]').focus();
    });
    nodos.tira.addEventListener('mouseover', function (evento) {
      var nodo = evento.target.closest('.sc-day');
      if (nodo) marcaEnlazado(Number(nodo.dataset.day));
    });
    nodos.tira.addEventListener('mouseout', function () { marcaEnlazado(null); });
    nodos.tira.addEventListener('focusin', function (evento) {
      var nodo = evento.target.closest('.sc-day');
      if (nodo) marcaEnlazado(Number(nodo.dataset.day));
    });
    nodos.tira.addEventListener('focusout', function () { marcaEnlazado(null); });

    /* Sparkline: cada barra apunta al mismo día que la píldora. */
    nodos.spark.addEventListener('click', function (evento) {
      var barra = evento.target.closest('.sc-spark-bar');

      if (!barra) {
        return;
      }

      abreDia(Number(barra.dataset.day));
    });

    /* Enlace visual barra ↔ píldora del día. */
    nodos.spark.addEventListener('mouseover', function (evento) {
      var barra = evento.target.closest('.sc-spark-bar');

      if (!barra) {
        return;
      }

      marcaEnlazado(Number(barra.dataset.day));
    });

    nodos.spark.addEventListener('mouseout', function () {
      marcaEnlazado(null);
    });

    /* Tarjetas de venta: feedback breve + callback opcional. */
    nodos.panelInterior.addEventListener('click', function (evento) {
      if (evento.target.closest('.sc-close')) {
        cierraPanel();
        return;
      }
      var tarjeta = evento.target.closest('.sc-sale');

      if (!tarjeta) {
        return;
      }

      disparaVenta(tarjeta);
    });

    nodos.panelInterior.addEventListener('keydown', function (evento) {
      if (evento.key !== 'Enter' && evento.key !== ' ') {
        return;
      }

      var tarjeta = evento.target.closest('.sc-sale');

      if (!tarjeta) {
        return;
      }

      evento.preventDefault();
      disparaVenta(tarjeta);
    });

    /* Escape cierra el panel abierto. */
    document.addEventListener('keydown', function (evento) {
      if (evento.key !== 'Escape') {
        return;
      }

      if (nodos.panel.classList.contains('is-open')) {
        cierraPanel();
      }
    });

    /* Observe actual chart width, not address-bar/keyboard height changes.
       Also catches reopening a cached tab after rotating the phone. */
    function programaResize() {
      window.clearTimeout(temporizadorResize);
      temporizadorResize = window.setTimeout(function () {
        if (montado) dibujaSparkline(true);
      }, DEBOUNCE_RESIZE);
    }
    if (window.ResizeObserver) {
      var observer = new ResizeObserver(programaResize);
      observer.observe(nodos.spark);
    } else {
      window.addEventListener('resize', programaResize);
    }
  }

  function marcaEnlazado(dia) {
    Array.prototype.forEach.call(nodos.spark.querySelectorAll('.sc-spark-bar'), function (barra) {
      barra.classList.toggle('is-linked', dia != null && Number(barra.dataset.day) === dia);
    });
    Array.prototype.forEach.call(
      nodos.tira.querySelectorAll('.sc-day'),
      function (nodo) {
        nodo.classList.toggle(
          'is-linked',
          dia != null && Number(nodo.dataset.day) === dia
        );
      }
    );
  }

  function disparaVenta(tarjeta) {
    animaVenta(tarjeta);

    if (!config || typeof config.onSaleClick !== 'function') {
      return;
    }

    var id = tarjeta.dataset.saleId;
    var encontrada = leeVentas().filter(function (venta) {
      return venta.id === id;
    })[0];

    if (encontrada) {
      config.onSaleClick(encontrada);
    }
  }

  /* ==================================================================
     API PÚBLICA
     ================================================================== */

  function mount(opciones) {
    config = opciones || {};

    var raiz = typeof config.root === 'string'
      ? document.querySelector(config.root)
      : config.root;

    if (!raiz) {
      return false;
    }

    /* Idempotente: si ya se montó sobre el mismo nodo, sólo se
       actualizan las fuentes de datos y se repinta. Así una segunda
       llamada nunca duplica los listeners (lo que provocaría dobles
       disparos y toggles fantasma). */
    if (montado && nodos.raiz === raiz) {
      refresh();
      return true;
    }

    nodos = {
      raiz: raiz,
      hero: raiz.querySelector('#sc-hero'),
      numero: raiz.querySelector('#sc-num'),
      numeroFantasma: raiz.querySelector('#sc-num-ghost'),
      etiquetaDia: raiz.querySelector('#sc-daylabel'),
      metaHero: raiz.querySelector('#sc-hero-meta'),
      total: raiz.querySelector('#sc-total'),
      spark: raiz.querySelector('#sc-spark'),
      tira: raiz.querySelector('#sc-strip'),
      pie: raiz.querySelector('#sc-foot'),
      panel: raiz.querySelector('#sc-panel'),
      panelInterior: raiz.querySelector('#sc-panel-inner')
    };

    var faltante = Object.keys(nodos).filter(function (clave) {
      return !nodos[clave];
    });

    if (faltante.length) {
      window.console.warn(
        '[sales-calendar] faltan nodos: ' + faltante.join(', ')
      );

      return false;
    }

    instalaEventos();
    montado = true;
    refresh();

    return true;
  }

  function refresh() {
    if (!montado) {
      return;
    }

    var ahora = reconstruyeCache();
    if (diaSeleccionado != null && diaSeleccionado > diasDelMes) cierraPanel();

    pintaHero(ahora);
    dibujaSparkline();
    pintaTira();
    pintaMetricas();

    /* Si había un día abierto, se repinta con los datos nuevos. */
    if (diaSeleccionado != null &&
        nodos.panel.classList.contains('is-open')) {
      pintaPanelDia(diaSeleccionado, ventasDe(diaSeleccionado));

      var nodo = nodos.tira.querySelector(
        '[data-day="' + diaSeleccionado + '"]'
      );

      if (nodo) {
        nodo.classList.add('is-selected');
      }
    }
  }

  window.IntensitySalesCalendar = {
    mount: mount,
    refresh: refresh,
    openDay: abreDia,
    close: cierraPanel
  };
})(window, document);
