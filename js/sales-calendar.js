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

  var ALTURA_SPARK = 38;
  var RETARDO_LETRA = 35;      // ms entre letras del brinco tipográfico
  var DURACION_TAP = 700;      // ms que dura la clase .is-tapped
  var DEBOUNCE_RESIZE = 180;   // ms

  /* ----------------------------------------------------------------
     ESTADO PRIVADO
     ---------------------------------------------------------------- */

  var config = null;
  var nodos = {};
  var diaSeleccionado = null;
  var cacheMes = {};           // { numeroDeDia: [ventas] }
  var diasDelMes = 30;
  var hoy = 1;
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

    nodos.numero.textContent = dia;
    nodos.numeroFantasma.textContent = dia;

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
  }

  /* ==================================================================
     SPARKLINE
     ================================================================== */

  function dibujaSparkline() {
    var svg = nodos.spark;
    var ancho = svg.clientWidth || svg.parentElement.clientWidth || 600;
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
        ' data-tip="' + escapaTexto(pista) + '"' +
        ' aria-label="Día ' + dia + '. ' + escapaTexto(pista) + '">' +
        dia +
        '</button>'
      );
    }

    nodos.tira.innerHTML = piezas.join('');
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
      metricaHtml('', piezas, 'piezas<br>vendidas', piezas + ' piezas salidas este mes'),
      metricaHtml('is-money', formateaDinero(ganancia), 'ganancia<br>del mes', 'Utilidad acumulada del mes'),
      metricaHtml('is-stock', stock, 'piezas<br>en stock', 'Inventario disponible ahora mismo'),
      metricaHtml('', formateaDinero(ticket), 'ticket<br>promedio', 'Valor promedio por pieza vendida')
    ].join('');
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

  function abreDia(dia) {
    var ventas = ventasDe(dia);
    var nodoDia = nodos.tira.querySelector('[data-day="' + dia + '"]');

    /* Segundo clic sobre el mismo día: se cierra. */
    if (diaSeleccionado === dia && nodos.panel.classList.contains('is-open')) {
      cierraPanel();
      return;
    }

    /* Día futuro sin ventas posibles: sacudida y nada más. */
    if (dia > hoy && !ventas.length) {
      if (nodoDia) {
        nodoDia.classList.remove('shake');
        void nodoDia.offsetWidth;
        nodoDia.classList.add('shake');

        window.setTimeout(function () {
          nodoDia.classList.remove('shake');
        }, 320);
      }

      return;
    }

    diaSeleccionado = dia;

    Array.prototype.forEach.call(
      nodos.tira.querySelectorAll('.sc-day'),
      function (nodo) {
        nodo.classList.toggle(
          'is-selected',
          Number(nodo.dataset.day) === dia
        );
      }
    );

    pintaPanelDia(dia, ventas);

    nodos.panel.classList.add('is-open');
    nodos.hero.setAttribute('aria-expanded', 'true');
  }

  function cierraPanel() {
    diaSeleccionado = null;

    nodos.panel.classList.remove('is-open');
    nodos.hero.setAttribute('aria-expanded', 'false');

    Array.prototype.forEach.call(
      nodos.tira.querySelectorAll('.sc-day.is-selected'),
      function (nodo) {
        nodo.classList.remove('is-selected');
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
      '</header>';

    if (!ventas.length) {
      nodos.panelInterior.innerHTML = encabezado +
        '<div class="sc-empty">' +
          '<p class="sc-empty-badge"><span>Sin movimiento</span></p>' +
          '<p class="sc-empty-text">Este día no registró ventas.' +
            '<small>Cada día en blanco es un drop esperando salir.</small>' +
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

    /* Letras individuales para el brinco tipográfico al tocar. */
    Array.prototype.forEach.call(
      nodos.panelInterior.querySelectorAll('.sc-sale-name'),
      function (nodo) {
        creaLetras(nodo);
      }
    );
  }

  function ventaHtml(venta, indice) {
    var ganancia = Number(venta.profit) || 0;
    var piezas = Number(venta.qty) || 1;
    var miniatura = venta.itemPhoto
      ? '<img src="' + escapaTexto(venta.itemPhoto) + '" alt="">'
      : '<span aria-hidden="true">🔥</span>';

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
            formateaDinero(Math.abs(ganancia)) + '</span>' +
        '</div>' +
      '</article>';
  }

  /* ------------------------------------------------------------------
     BRINCO TIPOGRÁFICO POR LETRA
     ------------------------------------------------------------------ */

  function creaLetras(nodo) {
    var texto = nodo.textContent;
    var piezas = '';

    for (var i = 0; i < texto.length; i++) {
      var caracter = texto.charAt(i);

      if (caracter === ' ') {
        piezas += '<span class="sc-letter">&nbsp;</span>';
        continue;
      }

      piezas += '<span class="sc-letter" style="animation-delay:' +
        (i * RETARDO_LETRA) + 'ms">' + escapaTexto(caracter) + '</span>';
    }

    nodo.innerHTML = piezas;
  }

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
      abreDia(hoy);
    });

    /* Tira de días (delegación). */
    nodos.tira.addEventListener('click', function (evento) {
      var nodo = evento.target.closest('.sc-day');

      if (!nodo) {
        return;
      }

      abreDia(Number(nodo.dataset.day));
    });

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

    /* Tarjetas de venta: brinco tipográfico + callback opcional. */
    nodos.panelInterior.addEventListener('click', function (evento) {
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

    /* El sparkline es responsivo: se redibuja al cambiar el ancho. */
    window.addEventListener('resize', function () {
      window.clearTimeout(temporizadorResize);

      temporizadorResize = window.setTimeout(function () {
        if (montado) {
          dibujaSparkline();
        }
      }, DEBOUNCE_RESIZE);
    });
  }

  function marcaEnlazado(dia) {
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
