/* ==================================================================
   INTENSITY · ESTADO DEL NEGOCIO — MÓDULO
   ------------------------------------------------------------------
   Bento de 6 indicadores con artwork conceptual por tarjeta.

   Contrato público:

     IntensityBusinessStatus.mount({
       root:         '#business-status',
       getSales:     () => data.sales,
       getInventory: () => data.inventory,
       getContacts:  () => data.contacts,
       itemStatus:   itemStatus,     // clasificador del panel
       totalStock:   totalStock,     // sumador de tallas del panel
       money:        money,
       onOrders:     () => switchTab('contactos')
     });

     IntensityBusinessStatus.refresh();
     IntensityBusinessStatus.metrics();   // devuelve los cálculos

   Igual que el calendario: no lee variables globales del panel,
   todo entra por `mount`.
   ================================================================== */

(function (window, document) {
  'use strict';

  /* ----------------------------------------------------------------
     ESTADO PRIVADO
     ---------------------------------------------------------------- */

  var config = null;
  var nodos = {};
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

  /* Dinero abreviado: los totales grandes no deben romper la tarjeta. */
  function dineroCorto(valor) {
    var numero = Math.round(Number(valor)) || 0;
    var signo = numero < 0 ? '-' : '';
    var absoluto = Math.abs(numero);

    if (absoluto >= 1000000) {
      return signo + '$' + (absoluto / 1000000).toFixed(1).replace('.0', '') + 'M';
    }

    if (absoluto >= 100000) {
      return signo + '$' + Math.round(absoluto / 1000) + 'k';
    }

    return formateaDinero(numero);
  }

  function lista(nombre) {
    if (!config || typeof config[nombre] !== 'function') {
      return [];
    }

    return config[nombre]() || [];
  }

  function suma(coleccion, campo) {
    return coleccion.reduce(function (acumulado, elemento) {
      return acumulado + (Number(elemento[campo]) || 0);
    }, 0);
  }

  /* Fallbacks propios por si el panel no pasa sus helpers. */

  function stockDe(item) {
    if (config && typeof config.totalStock === 'function') {
      return Number(config.totalStock(item)) || 0;
    }

    var tallas = item.stock || {};

    return Object.keys(tallas).reduce(function (total, talla) {
      return total + (Number(tallas[talla]) || 0);
    }, 0);
  }

  function estadoDe(item) {
    if (config && typeof config.itemStatus === 'function') {
      return config.itemStatus(item);
    }

    if (item.status === 'draft') {
      return 'draft';
    }

    if (item.status === 'sold' || stockDe(item) === 0) {
      return 'sold';
    }

    return stockDe(item) <= 2 ? 'low' : 'available';
  }

  /* ==================================================================
     CÁLCULO DE INDICADORES
     ================================================================== */

  function metrics() {
    var ventas = lista('getSales');
    var inventario = lista('getInventory');
    var contactos = lista('getContacts');

    /* --- Ganancia e ingresos --- */
    var ganancia = suma(ventas, 'profit');
    var ingresos = suma(ventas, 'total');

    var piezas = ventas.reduce(function (total, venta) {
      return total + (Number(venta.qty) || 1);
    }, 0);

    /* --- Margen promedio sobre ingresos --- */
    var margen = ingresos > 0
      ? (ganancia / ingresos) * 100
      : 0;

    /* --- Ganancia del mes en curso, para comparar --- */
    var ahora = new Date();
    var anio = ahora.getFullYear();
    var mes = ahora.getMonth();

    var delMes = ventas.filter(function (venta) {
      var fecha = new Date(venta.date);

      return !isNaN(fecha.getTime()) &&
        fecha.getFullYear() === anio &&
        fecha.getMonth() === mes;
    });

    var gananciaMes = suma(delMes, 'profit');

    /* --- Estados del catálogo --- */
    var enVenta = 0;
    var stockBajo = 0;
    var agotados = 0;
    var borradores = 0;
    var valorInventario = 0;
    var unidadesInventario = 0;

    inventario.forEach(function (item) {
      var estado = estadoDe(item);
      var unidades = stockDe(item);

      if (estado === 'available' || estado === 'low') {
        enVenta++;
      }

      if (estado === 'low') {
        stockBajo++;
      }

      if (estado === 'sold') {
        agotados++;
      }

      if (estado === 'draft') {
        borradores++;
      }

      /* El valor del inventario solo cuenta piezas realmente
         disponibles: un borrador no es capital en venta. */
      if (estado !== 'draft') {
        unidadesInventario += unidades;
        valorInventario += unidades * (Number(item.price) || 0);
      }
    });

    /* --- Pedidos por cerrar --- */
    var activos = contactos.filter(function (contacto) {
      return contacto.status === 'active';
    }).length;

    var tibios = contactos.filter(function (contacto) {
      return contacto.status === 'cold';
    }).length;

    return {
      ganancia: ganancia,
      gananciaMes: gananciaMes,
      ingresos: ingresos,
      ventas: ventas.length,
      piezas: piezas,
      margen: margen,
      enVenta: enVenta,
      stockBajo: stockBajo,
      agotados: agotados,
      borradores: borradores,
      totalItems: inventario.length,
      valorInventario: valorInventario,
      unidadesInventario: unidadesInventario,
      pedidosActivos: activos,
      pedidosTibios: tibios
    };
  }

  /* ==================================================================
     PINTADO
     ================================================================== */

  function refresh() {
    if (!montado) {
      return;
    }

    var m = metrics();

    pintaHeroe(m);
    pintaEnVenta(m);
    pintaMargen(m);
    pintaInventario(m);
    pintaStockBajo(m);
    pintaPedidos(m);
    pintaStudio(m);
  }

  /* Presentation only; the existing metric calculations remain authoritative. */
  function pintaStudio(m) {
    function text(id, value) {
      var node = nodos.raiz.querySelector('#' + id);
      if (node) node.textContent = value;
    }
    text('si-active-state', m.totalItems ? Math.round(m.enVenta / m.totalItems * 100) + '% del catálogo' : 'Sin catálogo');
    var fill = nodos.raiz.querySelector('#si-active-fill');
    if (fill) fill.style.width = (m.totalItems ? m.enVenta / m.totalItems * 100 : 0) + '%';
    text('si-margin-state', m.ingresos <= 0 ? 'Sin datos' : m.margen < 0 ? 'Negativo' : m.margen >= 40 ? 'Alto · ≥ 40%' : m.margen >= 25 ? 'Medio · 25–39%' : 'Bajo · < 25%');
    text('si-margin-profit', formateaDinero(m.ganancia));
    text('si-margin-revenue', formateaDinero(m.ingresos));
    text('si-inventory-full', formateaDinero(m.valorInventario));
    text('si-inventory-units', m.unidadesInventario);
    nodos.inventoryValue.title = 'Valor a precio de venta: ' + formateaDinero(m.valorInventario);
    text('si-low-state', m.stockBajo || m.agotados ? 'Revisar' : 'Sin alertas');
    text('si-orders-cold', m.pedidosTibios);
  }

  function pintaHeroe(m) {
    var texto = dineroCorto(m.ganancia);

    nodos.heroValue.textContent = texto;
    nodos.heroGhost.textContent = texto;
    nodos.heroValue.title = 'Ganancia total: ' + formateaDinero(m.ganancia);
    nodos.hero.style.setProperty('--bp-number-size', Math.min(24, 145 / texto.length) + 'cqi');
    nodos.hero.classList.toggle('is-negative', m.ganancia < 0);
    nodos.profitState.textContent = m.ventas === 0
      ? 'Todavía no hay ventas.'
      : m.ganancia < 0
        ? 'Balance negativo. Revisa la ganancia de tus ventas.'
        : m.ganancia === 0
          ? 'Ventas registradas, sin ganancia acumulada.'
          : 'Ganancia acumulada de tus ventas.';
    nodos.revenueFull.textContent = formateaDinero(m.ingresos);
    nodos.profitFull.textContent = formateaDinero(m.ganancia);
    nodos.monthFull.textContent = formateaDinero(m.gananciaMes);

    nodos.heroMeta.innerHTML = [
      chip('', m.ventas, m.ventas === 1 ? 'venta' : 'ventas'),
      chip('', m.piezas, m.piezas === 1 ? 'pieza' : 'piezas'),
      chip(
        m.gananciaMes < 0 ? 'is-negative' : (m.gananciaMes > 0 ? 'is-positive' : ''),
        dineroCorto(m.gananciaMes),
        'ganancia / mes'
      )
    ].join('');

    nodos.hero.classList.toggle('is-empty', m.ventas === 0);
  }

  function chip(variante, valor, etiqueta) {
    return '<span class="bs-chip ' + variante + '">' +
      '<span class="bs-chip-value">' + escapaTexto(valor) + '</span>' +
      '<span class="bs-chip-label">' + escapaTexto(etiqueta) + '</span>' +
      '</span>';
  }

  function pintaEnVenta(m) {
    nodos.activeValue.textContent = m.enVenta;

    var extra = m.borradores > 0
      ? ' · <em>' + m.borradores + ' en borrador</em>'
      : '';

    nodos.activeSub.innerHTML = m.totalItems > 0
      ? 'de ' + m.totalItems + ' en catálogo' + extra
      : 'sin catálogo aún';

    nodos.active.classList.toggle('is-empty', m.enVenta === 0);
  }

  function pintaMargen(m) {
    var tiene = m.ingresos > 0;

    nodos.marginValue.textContent = tiene
      ? Math.round(m.margen) + '%'
      : '—';

    /* Semáforo del margen: verde sano, amarillo justo, rojo malo. */
    nodos.margin.classList.remove('is-green', 'is-yellow', 'is-red');

    if (tiene) {
      if (m.margen >= 40) {
        nodos.margin.classList.add('is-green');
      } else if (m.margen >= 25) {
        nodos.margin.classList.add('is-yellow');
      } else {
        nodos.margin.classList.add('is-red');
      }
    }

    nodos.marginSub.innerHTML = tiene
      ? formateaDinero(m.ingresos) + ' facturado'
      : '<em>aún sin ventas</em>';

    nodos.margin.classList.toggle('is-empty', !tiene);
  }

  function pintaInventario(m) {
    nodos.inventoryValue.textContent = dineroCorto(m.valorInventario);

    nodos.inventorySub.innerHTML = m.unidadesInventario > 0
      ? m.unidadesInventario + ' piezas en bodega'
      : '<em>bodega vacía</em>';

    nodos.inventory.classList.toggle('is-empty', m.valorInventario === 0);
  }

  function pintaStockBajo(m) {
    nodos.lowValue.textContent = m.stockBajo;

    var partes = [];

    if (m.agotados > 0) {
      partes.push(m.agotados + (m.agotados === 1 ? ' agotado' : ' agotados'));
    }

    partes.push('≤ 2 piezas');

    nodos.lowSub.innerHTML = m.agotados > 0
      ? '<em>' + escapaTexto(partes[0]) + '</em> · ' + partes[1]
      : '≤ 2 piezas por modelo';

    var hayProblema = m.stockBajo > 0 || m.agotados > 0;

    nodos.low.classList.toggle('is-empty', !hayProblema);
    nodos.low.classList.toggle('is-yellow', m.stockBajo > 0);
    nodos.low.classList.toggle('is-red', m.stockBajo === 0 && m.agotados > 0);
  }

  function pintaPedidos(m) {
    nodos.ordersValue.textContent = m.pedidosActivos;

    var extra = m.pedidosTibios > 0
      ? ' · <em>' + m.pedidosTibios + ' sin responder</em>'
      : '';

    nodos.ordersSub.innerHTML = m.pedidosActivos > 0
      ? 'conversaciones abiertas' + extra
      : m.pedidosTibios > 0 ? '<em>sin conversaciones activas</em>' : '<em>nadie esperando respuesta</em>';

    nodos.orders.classList.toggle('is-empty', m.pedidosActivos === 0);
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

    /* Idempotente: una segunda llamada refresca en lugar de
       duplicar listeners. */
    if (montado && nodos.raiz === raiz) {
      refresh();
      return true;
    }

    nodos = {
      raiz: raiz,

      hero: raiz.querySelector('#bs-hero'),
      heroValue: raiz.querySelector('#bs-hero-value'),
      heroGhost: raiz.querySelector('#bs-hero-ghost'),
      heroMeta: raiz.querySelector('#bs-hero-meta'),
      profitState: raiz.querySelector('#bp-profit-state'),
      revenueFull: raiz.querySelector('#bp-revenue-full'),
      profitFull: raiz.querySelector('#bp-profit-full'),
      monthFull: raiz.querySelector('#bp-month-full'),

      active: raiz.querySelector('#bs-active'),
      activeValue: raiz.querySelector('#bs-active-value'),
      activeSub: raiz.querySelector('#bs-active-sub'),

      margin: raiz.querySelector('#bs-margin'),
      marginValue: raiz.querySelector('#bs-margin-value'),
      marginSub: raiz.querySelector('#bs-margin-sub'),

      inventory: raiz.querySelector('#bs-inventory'),
      inventoryValue: raiz.querySelector('#bs-inventory-value'),
      inventorySub: raiz.querySelector('#bs-inventory-sub'),

      low: raiz.querySelector('#bs-low'),
      lowValue: raiz.querySelector('#bs-low-value'),
      lowSub: raiz.querySelector('#bs-low-sub'),

      orders: raiz.querySelector('#bs-orders'),
      ordersValue: raiz.querySelector('#bs-orders-value'),
      ordersSub: raiz.querySelector('#bs-orders-sub'),
      ordersBtn: raiz.querySelector('#bs-orders-btn')
    };

    var faltante = Object.keys(nodos).filter(function (clave) {
      return !nodos[clave];
    });

    if (faltante.length) {
      window.console.warn(
        '[business-status] faltan nodos: ' + faltante.join(', ')
      );

      return false;
    }

    if (typeof config.onOrders === 'function') {
      nodos.ordersBtn.addEventListener('click', function () {
        config.onOrders();
      });
    }

    var actions = {inventory:'onInventory', sales:'onSales', restock:'onRestock', cold:'onCold'};
    raiz.addEventListener('click', function (event) {
      var button = event.target.closest('[data-bs-action]');
      if (!button || !raiz.contains(button)) return;
      var callback = config[actions[button.dataset.bsAction]];
      if (typeof callback === 'function') callback();
    });

    /* Si un artwork no carga, la tarjeta se queda limpia en lugar
       de mostrar el icono de imagen rota. */
    Array.prototype.forEach.call(
      raiz.querySelectorAll('.bs-art'),
      function (imagen) {
        imagen.addEventListener('error', function () {
          imagen.style.display = 'none';
        });
      }
    );

    montado = true;
    refresh();

    return true;
  }

  window.IntensityBusinessStatus = {
    mount: mount,
    refresh: refresh,
    metrics: metrics
  };
})(window, document);
