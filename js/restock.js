/* ==================================================================
   INTENSITY · QUÉ REPONER
   ------------------------------------------------------------------
   Sustituye al bloque "Alertas de stock", que solo avisaba cuando la
   prenda ya estaba agotada o casi. Aquí se cruza el inventario con
   el ritmo real de venta para avisar ANTES de quedarse sin nada.

   Contrato:
     IntensityRestock.mount({
       root:        '#restock',
       getSales:     () => data.sales,
       getInventory: () => data.inventory,
       itemStatus:   itemStatus,
       totalStock:   totalStock,
       money:        money,
       sizes:        SIZES,
       onRestock:    id => openItemModal(id),
       onSeeAll:     () => switchTab('inventario')
     });

     IntensityRestock.refresh();   // repinta con datos frescos
     IntensityRestock.items();     // devuelve el análisis calculado

   Igual que los otros módulos: NADA se lee de variables globales.
   `data` en panel.html es un `let`, así que no vive en `window`.
   ================================================================== */

window.IntensityRestock = (function () {
  'use strict';

  /* ---------------------------------------------------------------
     ESTADO INTERNO
     --------------------------------------------------------------- */

  var cfg = null;
  var nodos = {};
  var montado = false;

  // Nivel visible en la lista. 'all' = todos.
  var filtro = 'all';

  // Umbral de "se está acabando", en días.
  var DIAS_AVISO = 21;

  // Ventana de análisis del ritmo de venta, en días.
  var VENTANA = 60;

  /* ---------------------------------------------------------------
     UTILIDADES
     --------------------------------------------------------------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function dinero(n) {
    if (cfg && typeof cfg.money === 'function') return cfg.money(n);
    return '$' + (Math.round(Number(n)) || 0).toLocaleString('es-MX');
  }

  function piezas(item) {
    if (cfg && typeof cfg.totalStock === 'function') {
      return cfg.totalStock(item);
    }

    var t = 0;
    var s = item && item.stock;
    if (s) Object.keys(s).forEach(function (k) { t += Number(s[k]) || 0; });
    return t;
  }

  function nodo(sel) {
    if (!sel) return null;
    return typeof sel === 'string' ? document.querySelector(sel) : sel;
  }

  /* ---------------------------------------------------------------
     ANÁLISIS
     El corazón del módulo: convierte inventario + ventas en una
     lista ordenada por urgencia real.
     --------------------------------------------------------------- */

  function analizar() {
    var inventario = (cfg.getInventory && cfg.getInventory()) || [];
    var ventas = (cfg.getSales && cfg.getSales()) || [];

    var ahora = Date.now();
    var desde = ahora - VENTANA * 86400000;

    /* Piezas vendidas por prenda dentro de la ventana, y fecha de la
       primera venta observada: sin ella no se puede estimar un ritmo
       honesto (una prenda subida ayer no lleva 60 días vendiéndose). */
    var vendidas = {};
    var primera = {};

    ventas.forEach(function (v) {
      var t = new Date(v.date).getTime();
      if (!t || t < desde) return;

      // Se casa por id y, si no lo hay, por nombre.
      var clave = v.itemId || v.itemName;
      if (!clave) return;

      vendidas[clave] = (vendidas[clave] || 0) + (Number(v.qty) || 1);

      if (!primera[clave] || t < primera[clave]) primera[clave] = t;
    });

    var filas = [];

    inventario.forEach(function (item) {
      // Los borradores no se venden: no procede avisar de ellos.
      var estado = cfg.itemStatus ? cfg.itemStatus(item) : null;
      if (estado === 'draft' || item.status === 'draft') return;

      var stock = piezas(item);

      /* Ritmo de venta en piezas por día. Se mide desde la primera
         venta observada, no desde el inicio de la ventana, para no
         diluir el ritmo de una prenda reciente. */
      var n = vendidas[item.id] || vendidas[item.name] || 0;
      var ini = primera[item.id] || primera[item.name] || null;

      var ritmo = 0;
      if (n > 0 && ini) {
        var dias = Math.max(1, (ahora - ini) / 86400000);
        ritmo = n / dias;
      }

      // Días hasta agotarse. null = no hay base para estimarlo.
      var restan = null;
      if (stock > 0 && ritmo > 0) restan = Math.round(stock / ritmo);

      /* Clasificación por urgencia:
           gone     · sin piezas, ya se están perdiendo ventas
           critical · quedan 2 o menos
           soon     · el pronóstico lo agota dentro del umbral
         Lo que no entra en ninguno, no se lista. */
      var nivel = null;

      if (stock === 0 || estado === 'sold') {
        nivel = 'gone';
      } else if (stock <= 2) {
        nivel = 'critical';
      } else if (restan !== null && restan <= DIAS_AVISO) {
        nivel = 'soon';
      }

      if (!nivel) return;

      filas.push({
        id: item.id,
        nombre: item.name || 'Sin nombre',
        foto: item.photo || null,
        stock: stock,
        tallas: item.stock || {},
        precio: Number(item.price) || 0,
        ritmo: ritmo,
        porSemana: ritmo * 7,
        restan: restan,
        nivel: nivel
      });
    });

    /* Orden por urgencia: primero agotados, luego críticos, luego
       pronóstico. Dentro de cada nivel, lo que menos aguanta. */
    var peso = { gone: 0, critical: 1, soon: 2 };

    filas.sort(function (a, b) {
      if (peso[a.nivel] !== peso[b.nivel]) return peso[a.nivel] - peso[b.nivel];

      // Los agotados que más se vendían van primero: duelen más.
      if (a.nivel === 'gone') return b.ritmo - a.ritmo;

      var ra = a.restan === null ? 9999 : a.restan;
      var rb = b.restan === null ? 9999 : b.restan;
      if (ra !== rb) return ra - rb;

      return a.stock - b.stock;
    });

    return filas;
  }

  /* Dinero que no se puede facturar por estar agotado: precio de
     venta × el ritmo semanal de cada prenda agotada. Es una
     estimación de venta perdida por semana, no un valor contable. */
  function dineroParado(filas) {
    var total = 0;
    var cuantas = 0;

    filas.forEach(function (f) {
      if (f.nivel !== 'gone') return;
      cuantas++;
      total += f.precio * f.porSemana;
    });

    return { total: Math.round(total), cuantas: cuantas };
  }

  /* ---------------------------------------------------------------
     PINTADO
     --------------------------------------------------------------- */

  function textoDias(f) {
    if (f.nivel === 'gone') return 'AGOTADO';
    if (f.restan === null) return f.stock + ' PZS';
    if (f.restan <= 1) return '~1 DÍA';
    if (f.restan <= 30) return '~' + f.restan + ' DÍAS';

    var sem = Math.round(f.restan / 7);
    return '~' + sem + ' SEM';
  }

  function textoRitmo(f) {
    /* Sin ventas registradas no se inventa un ritmo. En una prenda
       agotada eso además es información útil: nunca llegó a venderse. */
    if (f.ritmo <= 0) {
      return {
        txt: f.nivel === 'gone' ? 'nunca se vendió' : 'sin ritmo aún',
        desconocido: true
      };
    }

    var s = f.porSemana;
    var ritmo = s >= 1
      ? s.toFixed(1).replace('.0', '') + '/semana'
      : (f.ritmo * 30).toFixed(1).replace('.0', '') + '/mes';

    /* En las agotadas el ritmo es lo que mide el daño: se enuncia
       como pérdida, no como dato neutro. */
    if (f.nivel === 'gone') {
      return { txt: 'perdías ' + ritmo, desconocido: false };
    }

    return { txt: ritmo, desconocido: false };
  }

  function filaHtml(f, sizes) {
    var tallas = (sizes || ['S', 'M', 'L', 'XL']).map(function (t) {
      var v = Number(f.tallas[t]) || 0;
      return '<span class="rs-size' + (v === 0 ? ' is-zero' : '') + '">' +
        esc(t) + ':' + v + '</span>';
    }).join('<span class="rs-sep">·</span>');

    var miniatura = f.foto
      ? '<img src="' + esc(f.foto) + '" alt="" loading="lazy" decoding="async">'
      : '<span class="rs-thumb-letter">' +
        esc((f.nombre || '?').trim().charAt(0).toUpperCase()) + '</span>';

    var ritmo = textoRitmo(f);

    return '' +
      '<article class="rs-row" data-level="' + f.nivel + '" data-id="' + esc(f.id) + '">' +
        '<div class="rs-thumb">' + miniatura + '</div>' +

        '<div class="rs-body">' +
          '<h3 class="rs-name">' + esc(f.nombre) + '</h3>' +
          '<div class="rs-meta">' + tallas + '</div>' +
        '</div>' +

        '<div class="rs-nums">' +
          '<span class="rs-days">' + textoDias(f) + '</span>' +
          '<span class="rs-rate' + (ritmo.desconocido ? ' is-unknown' : '') + '">' +
            esc(ritmo.txt) +
          '</span>' +
        '</div>' +

        '<button type="button" class="rs-btn" data-restock="' + esc(f.id) + '">' +
          '<span>Reponer</span>' +
        '</button>' +
      '</article>';
  }

  function vacioHtml(hayFiltro) {
    if (hayFiltro) {
      return '' +
        '<div class="rs-empty">' +
          '<p class="rs-empty-tag"><span>Nada aquí</span></p>' +
          '<p class="rs-empty-text">Ninguna prenda en este nivel.' +
            '<small>Prueba con otro filtro.</small>' +
          '</p>' +
        '</div>';
    }

    return '' +
      '<div class="rs-empty">' +
        '<p class="rs-empty-tag"><span>Todo surtido</span></p>' +
        '<p class="rs-empty-text">Ninguna prenda necesita reposición.' +
          '<small>Nada se está acabando en las próximas tres semanas.</small>' +
        '</p>' +
      '</div>';
  }

  function pintar() {
    var filas = analizar();
    var parado = dineroParado(filas);

    var cuenta = {
      all: filas.length,
      gone: 0,
      critical: 0,
      soon: 0
    };

    filas.forEach(function (f) { cuenta[f.nivel]++; });

    /* Cabecera: la cifra solo aparece si de verdad hay algo agotado.
       Enseñar "$0 parado" cuando todo está bien es ruido. */
    if (nodos.frozen) {
      if (parado.cuantas > 0 && parado.total > 0) {
        nodos.frozen.hidden = false;
        nodos.frozenValue.textContent = dinero(parado.total);
        nodos.frozenGhost.textContent = dinero(parado.total);
        nodos.frozenSub.innerHTML = parado.cuantas +
          (parado.cuantas === 1 ? ' prenda agotada' : ' prendas agotadas') +
          ' · <em>por semana</em>';
      } else {
        nodos.frozen.hidden = true;
      }
    }

    // Tira de filtros: solo se muestran los niveles con contenido.
    if (nodos.tabs) {
      var defs = [
        { k: 'all', txt: 'Todo' },
        { k: 'gone', txt: 'Agotado' },
        { k: 'critical', txt: 'Crítico' },
        { k: 'soon', txt: 'Se acaba' }
      ];

      // Si el filtro activo se quedó sin elementos, se vuelve a Todo.
      if (filtro !== 'all' && !cuenta[filtro]) filtro = 'all';

      nodos.tabs.innerHTML = defs.filter(function (d) {
        return d.k === 'all' ? cuenta.all > 0 : cuenta[d.k] > 0;
      }).map(function (d) {
        return '<button type="button" class="rs-tab' +
          (filtro === d.k ? ' is-on' : '') + '"' +
          ' data-level="' + d.k + '" data-filter="' + d.k + '"' +
          ' aria-pressed="' + (filtro === d.k) + '">' +
          '<span>' + d.txt +
            ' <b class="rs-tab-n">' + cuenta[d.k] + '</b>' +
          '</span></button>';
      }).join('');

      nodos.tabs.hidden = cuenta.all === 0;
    }

    // Lista
    var visibles = filtro === 'all'
      ? filas
      : filas.filter(function (f) { return f.nivel === filtro; });

    if (!visibles.length) {
      nodos.lista.innerHTML = vacioHtml(filas.length > 0);
    } else {
      var sizes = cfg.sizes;
      nodos.lista.innerHTML = visibles.map(function (f, i) {
        return filaHtml(f, sizes).replace(
          '<article class="rs-row"',
          '<article style="animation-delay:' + Math.min(i * 34, 300) + 'ms" class="rs-row"'
        );
      }).join('');
    }

    return filas;
  }

  /* ---------------------------------------------------------------
     EVENTOS · delegación, se instala una sola vez
     --------------------------------------------------------------- */

  function instalarEventos() {
    nodos.raiz.addEventListener('click', function (ev) {
      var tab = ev.target.closest('[data-filter]');
      if (tab && nodos.raiz.contains(tab)) {
        filtro = tab.getAttribute('data-filter');
        pintar();
        return;
      }

      var btn = ev.target.closest('[data-restock]');
      if (btn && nodos.raiz.contains(btn)) {
        var id = btn.getAttribute('data-restock');
        if (typeof cfg.onRestock === 'function') cfg.onRestock(id);
        return;
      }

      var todo = ev.target.closest('[data-seeall]');
      if (todo && nodos.raiz.contains(todo)) {
        if (typeof cfg.onSeeAll === 'function') cfg.onSeeAll();
      }
    });
  }

  /* ---------------------------------------------------------------
     API PÚBLICA
     --------------------------------------------------------------- */

  function mount(opciones) {
    var raiz = nodo(opciones && opciones.root);
    if (!raiz) return false;

    // Idempotente: repetir mount refresca, no duplica escuchas.
    if (montado && nodos.raiz === raiz) {
      cfg = opciones;
      pintar();
      return true;
    }

    cfg = opciones;
    nodos.raiz = raiz;

    nodos.lista = raiz.querySelector('[data-rs="list"]');
    nodos.tabs = raiz.querySelector('[data-rs="tabs"]');
    nodos.frozen = raiz.querySelector('[data-rs="frozen"]');
    nodos.frozenValue = raiz.querySelector('[data-rs="frozen-value"]');
    nodos.frozenGhost = raiz.querySelector('[data-rs="frozen-ghost"]');
    nodos.frozenSub = raiz.querySelector('[data-rs="frozen-sub"]');

    if (!nodos.lista) return false;

    instalarEventos();
    montado = true;

    pintar();
    return true;
  }

  function refresh() {
    if (!montado) return false;
    pintar();
    return true;
  }

  function items() {
    if (!cfg) return [];
    return analizar();
  }

  return {
    mount: mount,
    refresh: refresh,
    items: items
  };
})();
