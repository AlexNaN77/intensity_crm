/* INTENSITY · outfits para compartir.
 * Se cuelgan las prendas en el taller, se les pone nombre y sale un enlace de la tienda.
 * Todo vive en Supabase (sql/03-outfits.sql). No lee ni escribe intensity_crm_v1.
 * El perchero 3D es el de la tienda (js/perchero-3d.js) y baja hasta que se abre el taller.
 * Los recortes de las prendas se piden a intensitywear.store: siempre son los últimos.
 * Usa de index.html: sb, esc, toast, confirmDo.
 */
window.IntensityOutfits = (function () {
  'use strict';

  const TIENDA = 'https://intensitywear.store';
  const LUGARES = ['gorra', 'arriba', 'abajo'];
  const DE = { gorra: 'gorra', arriba: 'prenda de arriba', abajo: 'pants' };
  const IDEAS = 4;
  const $ = id => document.getElementById(id);
  const calmado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let outfits = [], codigos = [], prendas = new Map(), ideas = [], turno = 0;

  /* ---------- formato ---------- */
  const pesos = n => '$' + (Number(n) || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 });
  const cuantas = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
  const enlaceDe = nombre => nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 40).replace(/-$/, '');
  const urlDe = o => `${TIENDA}/fit/${o.enlace}`;
  const historiaDe = (o, baja) => `${TIENDA}/fit/imagen.php?${new URLSearchParams({ outfit: o.enlace, h: 1, v: Date.parse(o.actualizado) || 1, ...(baja ? { b: 1 } : {}) })}`;
  const total = ids => ids.reduce((n, id) => n + (prendas.get(id)?.price || 0), 0);

  function explica(error) {
    const code = error?.code || '';
    if (['42P01', 'PGRST205', 'PGRST202'].includes(code)) return 'Falta instalar los outfits en Supabase: corre sql/03-outfits.sql.';
    if (code === '23505') return 'Ese enlace ya existe, cambia el nombre o el enlace.';
    if (code === '23503') return /prendas/.test(error.message || '') ? 'Una de las prendas ya no existe, cámbiala por otra.' : 'Este outfit ya trajo pedidos, puedes pausarlo.';
    if (code === '23514') return 'Hay un dato que no cabe, revisa el nombre, el enlace y el mensaje.';
    if (code === '42501') return 'Esta cuenta no administra los outfits.';
    return 'No se pudo conectar con Supabase, revisa tu internet e inténtalo de nuevo.';
  }

  /* ---------- prendas: las mismas que se ven en la tienda ---------- */
  let recortes = {}, pideRecortes = null;
  const fotos = new Map();
  const bajaRecortes = () => pideRecortes ||= new Promise(ok => {
    const s = Object.assign(document.createElement('script'), { src: `${TIENDA}/js/22-prendas-datos.js?d=${hoy()}` });
    s.onload = () => { recortes = typeof PRENDAS_3D === 'undefined' ? {} : PRENDAS_3D; ok(); };
    s.onerror = () => { pideRecortes = null; ok(); };       // sin recortes se usa la foto del catálogo
    document.head.append(s);
  });
  function foto(id) {
    if (!id) return null;
    if (fotos.has(id)) return fotos.get(id);
    const p = prendas.get(id), d = recortes[id];
    const f = !p?.photo ? null : d && p.photo.includes(d[0])
      ? { src: `${TIENDA}/images/prendas/${id}-${d[0]}.webp`, w: d[1], h: d[2], pinzas: d.slice(3, 7), color: d[7] }
      : { src: p.photo, w: 330, h: 430, pinzas: [.27, .004, .73, .004], color: '', foto: true };
    fotos.set(id, f);
    return f;
  }
  function lee(productos, tipos, drops) {
    const tipo = new Map(tipos.filter(t => t.active).map(t => [t.id, t.name])), activos = new Set(drops.filter(d => d.active).map(d => d.id));
    fotos.clear();
    prendas = new Map(productos.map(p => {
      const de = tipo.get(p.garment_type_id) || '', piezas = ['S', 'M', 'L', 'XL'].reduce((n, t) => n + Math.max(0, Number(p.stock?.[t]) || 0), 0);
      return [p.id, {
        id: p.id, nombre: String(p.piece_name || p.name || '').trim(), tipo: de, price: Number(p.price) || 0, photo: String(p.photo || ''), drop: p.drop_id, piezas,
        lugar: /gorra|beanie/i.test(de) ? 'gorra' : /pant|jogger|short/i.test(de) ? 'abajo' : /accesorio|otro/i.test(de) ? '' : 'arriba',
        /* Se ve en la tienda: disponible, con piezas y con su tipo y su drop activos. */
        visible: String(p.status).toLowerCase() === 'available' && piezas > 0 && (p.garment_type_id == null || tipo.has(p.garment_type_id)) && (p.drop_id == null || activos.has(p.drop_id))
      }];
    }));
  }
  const deLugar = lugar => [...prendas.values()].filter(p => p.visible && p.lugar === lugar);

  /* Qué combina con qué, igual que en la tienda: mismo drop, neutros entre sí o un color con neutro. */
  function tono(id) {
    const hex = foto(id)?.color;
    if (!hex) return null;
    const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, l, neutro: (d ? d / (1 - Math.abs(2 * l - 1)) : 0) < .16 || l < .14 || l > .84 };
  }
  function combina(a, b) {
    let puntos = a.drop && a.drop === b.drop ? 3 : 0;
    const x = tono(a.id), y = tono(b.id);
    if (x && y) {
      const dl = Math.abs(x.l - y.l), dh = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h));
      if (x.neutro && y.neutro) puntos += dl < .16 ? 2 : 1.6;
      else if (x.neutro !== y.neutro) puntos += Math.min(x.neutro ? x.l : y.l, 1 - (x.neutro ? x.l : y.l)) < .18 ? 1.5 : .8;
      else puntos += dh < 24 ? 1.3 : -2.5;
    }
    return puntos - (foto(b.id)?.foto ? 1.2 : 0);
  }
  /* bodega > 0 le da más peso a las prendas con más piezas y con recorte. */
  function ordena(lugar, con, bodega = 0, evita) {
    const otras = con.map(id => prendas.get(id)).filter(Boolean);
    return deLugar(lugar).map((p, i) => ({ id: p.id, k: otras.reduce((n, o) => n + combina(o, p), 0) + bodega * Math.log2(1 + p.piezas) - (evita?.has(p.id) ? 4 : 0) - (bodega && foto(p.id)?.foto ? 3 : 0) - i * .0001 }))
      .sort((a, b) => b.k - a.k).map(x => x.id);
  }
  const azar = (lista, n) => lista[Math.floor(Math.random() * Math.min(n, lista.length))] || 0;
  function arma(arriba, bodega, evita, suerte = 3) {
    const f = { gorra: 0, arriba, abajo: 0 };
    f.abajo = azar(ordena('abajo', [arriba], bodega, evita), suerte);
    f.gorra = azar(ordena('gorra', [arriba, f.abajo], bodega, evita), suerte);
    return f;
  }
  const idsDe = f => LUGARES.map(l => f[l]).filter(Boolean);
  const fitDe = ids => ids.reduce((f, id) => { const l = prendas.get(id)?.lugar || 'arriba'; if (!f[l]) f[l] = id; return f; }, { gorra: 0, arriba: 0, abajo: 0 });

  /* Lo que más piezas tiene y todavía no sale en un outfit. */
  function piensaIdeas() {
    const usadas = new Set(outfits.filter(o => o.estado === 'publicado').flatMap(o => o.prendas)), ya = new Set();
    const tops = ordena('arriba', [], 1, usadas).slice(0, 16).sort(() => Math.random() - .5).slice(0, IDEAS);
    ideas = tops.map(id => { const f = arma(id, .9, new Set([...usadas, ...ya])); idsDe(f).forEach(x => ya.add(x)); return f; });
  }

  /* ---------- lectura ---------- */
  async function refresh() {
    const mio = ++turno;
    $('of-error').hidden = true;
    if (!outfits.length) $('of-list').innerHTML = '<p class="cd-loading">Cargando outfits…</p>';
    try {
      const r = await Promise.all([
        sb.rpc('es_admin_intensity'),
        sb.from('outfits_resumen').select('*').order('creado', { ascending: false }),
        sb.from('products').select('id,name,piece_name,price,photo,stock,status,drop_id,garment_type_id'),
        sb.from('garment_types').select('id,name,active'),
        sb.from('drops').select('id,active'),
        sb.from('codigos').select('id,codigo,influencer,activo,termina').order('creado', { ascending: false }),
        bajaRecortes()
      ]);
      const mal = r.find(x => x?.error);
      if (mal) throw mal.error;
      if (!r[0].data) throw { code: '42501' };
      if (mio !== turno) return;
      outfits = r[1].data || [];
      lee(r[2].data || [], r[3].data || [], r[4].data || []);
      codigos = r[5].data || [];
      if (!ideas.length || ideas.some(f => idsDe(f).some(id => !prendas.get(id)?.visible))) piensaIdeas();
      pinta();
    } catch (error) {
      if (mio !== turno) return;
      console.error('[Intensity] Outfits:', error);
      $('of-list').innerHTML = '';
      $('of-ideas-card').hidden = true;
      $('of-error').hidden = false;
      $('of-error-text').textContent = explica(error);
    }
  }

  /* ---------- pintar ---------- */
  const silueta = ids => `<span class="of-silueta">${ids.map(id => [prendas.get(id)?.lugar || 'arriba', foto(id)]).filter(x => x[1]).map(([l, f]) =>
    `<span class="es-${l}" style="--a:${f.pinzas[0]};--b:${f.pinzas[2]}"><img src="${esc(f.src)}" alt="" loading="lazy" width="${f.w}" height="${f.h}"></span>`).join('')}</span>`;
  const ESTADO = { publicado: ['activo', 'Publicado'], pausado: ['pausado', 'Pausado'], borrador: ['espera', 'Borrador'] };

  function tarjeta(o) {
    const [clase, letrero] = ESTADO[o.estado], faltan = o.prendas.filter(id => !prendas.get(id)?.visible), porConfirmar = o.pedidos - o.confirmados;
    const dato = (t, n, extra = '') => `<div><dt>${t}</dt><dd>${n}${extra}</dd><span class="cd-bar"><i style="width:${o.visitas ? clamp(Number(n) / o.visitas * 100, 0, 100) : 0}%"></i></span></div>`;
    const avisa = !faltan.length ? '' : faltan.length === o.prendas.length ? 'Ya no queda ninguna de sus prendas, el enlace no abre el outfit.'
      : `${esc(prendas.get(faltan[0])?.nombre || 'Una prenda')} ya no está en la tienda, el outfit sale sin esa prenda.`;
    return `
      <article class="of-card is-${clase}">
        <button type="button" class="of-muro" data-of="edita" data-id="${o.id}" aria-label="Editar ${esc(o.nombre)}">${silueta(o.prendas)}</button>
        <div class="of-body">
          <div class="cd-top">
            <div><h3>${esc(o.nombre)}</h3>${o.mensaje ? `<p><em>${esc(o.mensaje)}</em></p>` : ''}</div>
            <span class="cd-state">${letrero}</span>
          </div>
          <p class="cd-rules">${[esc(urlDe(o).replace('https://', '')), pesos(total(o.prendas)), o.codigo && `Código ${esc(o.codigo)}`, o.estado === 'publicado' && o.en_tienda && 'También en la tienda'].filter(Boolean).join(' · ')}</p>
          ${avisa ? `<p class="of-avisa"><span class="material-icons" aria-hidden="true">error_outline</span>${avisa}</p>` : ''}
          ${o.publicado ? `<dl class="cd-stats of-stats">
            ${dato('Lo abrieron', o.visitas)}${dato('Lo guardaron', o.guardados)}${dato('Al carrito', o.carritos)}
            ${dato('Pedidos', o.pedidos, porConfirmar > 0 ? `<small> ${porConfirmar} por confirmar</small>` : '')}
            <div class="of-vendido"><dt>Vendido</dt><dd>${pesos(o.vendido)}</dd></div>
          </dl>` : '<p class="of-nota">Solo tú lo ves. Publícalo para que su enlace funcione.</p>'}
          <div class="cd-actions">
            ${o.estado === 'publicado' ? `<button type="button" class="btn btn-cream" data-of="comparte" data-id="${o.id}">Compartir</button>
            <button type="button" class="btn btn-ghost" data-of="copia" data-id="${o.id}">Copiar enlace</button>`
            : `<button type="button" class="btn btn-primary" data-of="publica" data-id="${o.id}">Publicar</button>`}
            <button type="button" class="btn btn-ghost" data-of="edita" data-id="${o.id}">Editar</button>
            ${o.estado === 'publicado' ? `<button type="button" class="btn btn-ghost" data-of="pausa" data-id="${o.id}">Pausar</button>` : ''}
            ${o.pedidos ? '' : `<button type="button" class="btn btn-red-out" data-of="borra" data-id="${o.id}">Borrar</button>`}
          </div>
        </div>
      </article>`;
  }

  function pinta() {
    const suma = k => outfits.reduce((n, o) => n + Number(o[k] || 0), 0), vendido = suma('vendido'), visitas = suma('visitas');
    $('c-out').textContent = outfits.filter(o => o.estado === 'publicado').length;
    $('of-lectura').hidden = !visitas && !vendido;
    $('of-lectura').innerHTML = vendido
      ? `Tus outfits han vendido <strong>${pesos(vendido)}</strong> en ${cuantas(suma('confirmados'), 'pedido confirmado', 'pedidos confirmados')}.`
      : `${visitas === 1 ? 'Una persona abrió' : `<strong>${visitas}</strong> personas abrieron`} tus outfits, todavía no confirmas pedidos que vengan de ellos.`;
    $('of-list').innerHTML = outfits.map(tarjeta).join('') || '<p class="cd-none">Todavía no hay outfits. <em>Arma el primero o empieza con una idea de abajo.</em></p>';
    pintaIdeas();
  }
  function pintaIdeas() {
    $('of-ideas-card').hidden = !ideas.length;
    $('of-ideas').innerHTML = ideas.map((f, i) => {
      const ids = idsDe(f), piezas = ids.reduce((n, id) => n + prendas.get(id).piezas, 0);
      return `<button type="button" class="of-idea" data-of="idea" data-i="${i}"><span class="of-muro">${silueta(ids)}</span>
        <span class="of-idea-pie"><b>${pesos(total(ids))}</b><span>${cuantas(piezas, 'pieza', 'piezas')}</span></span></button>`;
    }).join('');
  }

  /* ---------- acciones de la lista ---------- */
  async function copia(texto, listo) {
    try { await navigator.clipboard.writeText(texto); toast('check_circle', listo); }
    catch { window.prompt('Copia el texto:', texto); }
  }
  async function corre(trabajo, listo) {
    try {
      const { error } = await trabajo();
      if (error) throw error;
      toast('check_circle', listo);
      await refresh();
      return true;
    } catch (error) {
      console.error('[Intensity] Outfits:', error);
      toast('error', explica(error));
      return false;
    }
  }
  const cambia = (o, fila) => () => sb.from('outfits').update(fila).eq('id', o.id);

  function alTocarLista(event) {
    const boton = event.target.closest('[data-of]');
    if (!boton) return;
    const o = outfits.find(x => x.id === Number(boton.dataset.id));
    switch (boton.dataset.of) {
      case 'edita': return abreTaller(o, fitDe(o.prendas));
      case 'idea': return abreTaller(null, { ...ideas[boton.dataset.i] });
      case 'comparte': return abreCompartir(o);
      case 'copia': return copia(urlDe(o), `Enlace de ${o.nombre} copiado`);
      case 'publica': return corre(cambia(o, { estado: 'publicado' }), `${o.nombre} publicado`).then(bien => bien && abreCompartir(outfits.find(x => x.id === o.id)));
      case 'pausa': return corre(cambia(o, { estado: 'pausado' }), `${o.nombre} pausado, su enlace ya no lo abre`);
      case 'borra': return confirmDo(`¿Borrar ${o.nombre}?`, o.publicado ? 'Su enlace dejará de abrir y se borra lo que lleva contado.' : 'Es un borrador, nadie más lo ha visto.',
        () => corre(() => sb.from('outfits').delete().eq('id', o.id), `${o.nombre} borrado`));
    }
  }

  /* ================= el taller ================= */
  let abierto = null, fit = null, listas = {}, K, lienzo = null, foco = null, manoEnlace = false;
  const taller = $('of-taller'), escena = $('of-escena');

  const baja3D = () => window.IntensityPercheroListo ||= new Promise((ok, falla) => {
    const s = Object.assign(document.createElement('script'), { src: 'js/perchero-3d.js' });
    s.onload = ok;
    s.onerror = () => { window.IntensityPercheroListo = null; falla(new Error('no bajó el perchero')); };
    document.head.append(s);
  });

  /* Una barra sin fin: la elegida al centro, a los lados lo que mejor combina y atrás un lugar vacío. */
  function vuelta(lugar) {
    const resto = ordena(lugar, idsDe({ ...fit, [lugar]: 0 })).filter(id => id !== fit[lugar]);
    return [...(fit[lugar] ? [fit[lugar]] : []), ...resto.filter((_, i) => i % 2 === 0), 0, ...resto.filter((_, i) => i % 2).reverse()];
  }

  /* Tres barras, con las mismas proporciones que «Arma tu fit» en la tienda. */
  function cuelga() {
    if (!K) return pintaPlano();
    K.mide(); K.vacia();
    const W = K.ancho, H = K.alto, cx = W / 2, e = clamp(Math.min((H - 12) / 1562, W / 600), .16, .64), sobra = Math.max(0, H - 1562 * e);
    const r = Math.max(6.5, 21 * e), baja = 72 * e + 4, y1 = sobra * .42 + 296 * e, y2 = y1 + baja + 500 * e;
    const base = { x: cx, r, cuelga: baja, paso: clamp(cx * .8, 335 * e + 14, 470 * e + 30), apaga: .5, alto: 500 * e };
    const pon = (id, extra) => K.pon({ ...base, ...extra, id, prendas: listas[id], i: Math.max(0, listas[id].indexOf(fit[id])) });
    pon('abajo', { y: y2, z: -20, zona: [y2 - r * 2, H] });
    pon('arriba', { y: y1, z: 0, zona: [y1 - r * 2, y2 - r * 2] });
    pon('gorra', { y: y1 - r * .7, z: 14, alto: 385 * e, sobre: true, giro: .9, grosor: 15, paso: base.paso * .84, zona: [0, y1 - r * 2] });
    $('of-flechas').innerHTML = LUGARES.map(l => [-1, 1].map(d => {
      const z = K.riel(l), y = l === 'gorra' ? z.y - z.alto * .3 : z.y + z.cuelga + z.alto * .5;
      return `<button type="button" data-ta="mueve" data-lugar="${l}" data-d="${d}" aria-label="${d < 0 ? 'Anterior' : 'Siguiente'}, ${DE[l]}" style="transform:translate(${z.x + d * z.paso * .6 - 22}px,${y - 22}px)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'}"/></svg></button>`;
    }).join('')).join('');
  }
  const pintaPlano = () => { $('of-plano').innerHTML = silueta(idsDe(fit)); };

  async function monta() {
    const mio = abierto;
    if (K === undefined) {
      try {
        await baja3D();
        if (abierto !== mio) return;
        lienzo = Object.assign(document.createElement('canvas'), { className: 'of-lienzo' });
        lienzo.setAttribute('aria-hidden', 'true');
        escena.prepend(lienzo);
        K = IntensityPerchero.crear(lienzo, {
          recorte: foto,
          alCambiar: (riel, id) => { navigator.vibrate?.(6); fit[riel] = id; pintaPanel(); },
          alTocar: (riel, id) => id ? K.gira(riel) : abreCloset(riel),
          alPintar: () => {}
        });
        if (!K) lienzo.remove();
        else K.ilumina({ x: .5, y: .36, alto: .52, fuerza: 1 });
      } catch (error) { console.warn('[Intensity] Taller sin 3D:', error.message); K = undefined; }
    }
    taller.classList.toggle('sin-3d', !K);
    cuelga();
    K?.entra(-1);
  }

  function abreTaller(o, dado) {
    if (!prendas.size) return;
    const arriba = dado?.arriba || azar(ordena('arriba', [], .6), 10);
    abierto = { o };
    fit = dado && idsDe(dado).length ? dado : arma(arriba, .4);
    LUGARES.forEach(l => { if (fit[l] && !prendas.get(fit[l])?.visible) fit[l] = 0; });
    listas = Object.fromEntries(LUGARES.map(l => [l, vuelta(l)]));
    foco = document.activeElement;
    $('of-form').reset();
    $('of-form-error').hidden = true;
    $('of-taller-t').innerHTML = o ? 'Editar <em>outfit</em>' : 'Nuevo <em>outfit</em>';
    const vigentes = codigos.filter(c => c.activo && !(c.termina && hoy() > c.termina) || c.id === o?.codigo_id);
    $('of-codigo').innerHTML = '<option value="">Sin código</option>' + vigentes.map(c => `<option value="${c.id}">${esc(c.codigo)} · ${esc(c.influencer)}</option>`).join('');
    $('of-nombre').value = o?.nombre || '';
    $('of-enlace').value = o?.enlace || '';
    $('of-mensaje').value = o?.mensaje || '';
    $('of-codigo').value = o?.codigo_id || '';
    $('of-tienda').checked = o ? o.en_tienda : true;
    manoEnlace = Boolean(o);
    $('of-enlace').disabled = Boolean(o?.publicado);
    $('of-enlace-help').textContent = o?.publicado ? 'Ya se compartió, por eso no se puede cambiar.' : 'Se escribe solo con el nombre, puedes cambiarlo.';
    $('of-borrador').textContent = o?.estado === 'publicado' ? 'Guardar' : 'Guardar borrador';
    $('of-publica').textContent = o?.estado === 'publicado' ? 'Guardar y compartir' : 'Publicar';
    cierraCloset();
    pintaPanel();
    taller.hidden = false;
    document.documentElement.classList.add('of-fijo');
    requestAnimationFrame(() => taller.classList.add('is-open'));
    taller.scrollTop = $('of-form').scrollTop = 0;
    $('of-taller-t').focus({ preventScroll: true });
    monta();
  }
  function cierraTaller() {
    if (!abierto) return;
    abierto = null;
    taller.classList.remove('is-open');
    document.documentElement.classList.remove('of-fijo');
    K?.vacia();
    setTimeout(() => { if (!abierto) taller.hidden = true; }, calmado ? 0 : 280);
    foco?.focus?.({ preventScroll: true });
  }

  function pintaPanel() {
    const ids = idsDe(fit);
    $('of-prendas').innerHTML = LUGARES.map(l => {
      const p = prendas.get(fit[l]);
      return `<li class="${p ? '' : 'es-vacia'}">
        <button type="button" class="of-mini" data-ta="closet" data-lugar="${l}" tabindex="-1" aria-hidden="true">${p ? `<img src="${esc(foto(p.id)?.src)}" alt="">` : ''}</button>
        <div><h4>${p ? esc(p.nombre) : `Sin ${DE[l]}`}</h4>${p ? `<p>${cuantas(p.piezas, 'pieza', 'piezas')} · ${pesos(p.price)}</p>` : ''}</div>
        <button type="button" class="btn btn-ghost" data-ta="closet" data-lugar="${l}">${p ? 'Cambiar' : 'Elegir'}</button>
        ${p ? `<button type="button" class="of-quita" data-ta="quita" data-lugar="${l}" aria-label="Quitar ${esc(p.nombre)}">✕</button>` : ''}
      </li>`;
    }).join('');
    $('of-total').textContent = pesos(total(ids));
  }
  function ponPrenda(lugar, id) {
    fit[lugar] = id;
    if (!listas[lugar].includes(id)) listas[lugar].unshift(id);
    if (K) K.ir(lugar, id); else pintaPlano();
    pintaPanel();
  }
  function ponFit(nuevo) {
    fit = nuevo;
    if (K && !calmado) LUGARES.forEach((l, i) => { if (!listas[l].includes(fit[l])) listas[l].unshift(fit[l]); K.ruleta(l, fit[l], 1.1 + i * .35); });
    else { listas = Object.fromEntries(LUGARES.map(l => [l, vuelta(l)])); cuelga(); }
    pintaPanel();
  }

  /* ---------- clóset: todas las de un lugar, con buscador ---------- */
  function abreCloset(lugar) {
    const ids = ordena(lugar, idsDe({ ...fit, [lugar]: 0 }));
    $('of-closet').dataset.lugar = lugar;
    $('of-closet-t').textContent = { gorra: 'Gorras', arriba: 'Prendas de arriba', abajo: 'Pants' }[lugar];
    $('of-busca').value = '';
    $('of-closet-lista').innerHTML = ids.map(id => {
      const p = prendas.get(id), f = foto(id);
      return `<button type="button" class="of-percha${f?.foto ? ' es-foto' : ''}" data-ta="elige" data-id="${id}" data-busca="${esc(enlaceDe(`${p.nombre} ${p.tipo}`))}" aria-pressed="${fit[lugar] === id}">
        <img src="${esc(f?.src || '')}" alt="" loading="lazy"><b>${esc(p.nombre)}</b><span>${cuantas(p.piezas, 'pieza', 'piezas')}</span></button>`;
    }).join('') || '<p class="cd-none">No hay prendas de este tipo en la tienda.</p>';
    $('of-closet').hidden = false;
    $('of-closet-lista').scrollTop = 0;
    if (matchMedia('(hover: hover)').matches) $('of-busca').focus();
  }
  function cierraCloset() { $('of-closet').hidden = true; }

  function alTocarTaller(event) {
    const boton = event.target.closest('[data-ta]');
    if (!boton) return;
    const { ta, lugar, id, d } = boton.dataset;
    switch (ta) {
      case 'cierra': return cierraTaller();
      case 'cierra-closet': return cierraCloset();
      case 'closet': return abreCloset(lugar);
      case 'elige': ponPrenda($('of-closet').dataset.lugar, Number(id)); return cierraCloset();
      case 'quita': return ponPrenda(lugar, 0);
      case 'mueve': return K?.avanza(lugar, Number(d));
      case 'suerte': return ponFit(arma(azar(ordena('arriba', [], 0).sort(() => Math.random() - .5), 99), 0, null, 5));
      case 'bodega': return ponFit(arma(azar(ordena('arriba', [], 1), 12), 1.4, null, 2));
      case 'borrador': return guarda(abierto.o?.estado === 'publicado' ? 'publicado' : abierto.o?.estado === 'pausado' ? 'pausado' : 'borrador', false);
      case 'publica': return guarda('publicado', true);
    }
  }

  async function guarda(estado, comparte) {
    const o = abierto.o, valor = id => $('of-' + id).value.trim(), ids = idsDe(fit);
    const fila = {
      nombre: valor('nombre'), mensaje: valor('mensaje'), prendas: ids, codigo_id: Number(valor('codigo')) || null, en_tienda: $('of-tienda').checked, estado,
      ...(o?.publicado ? {} : { enlace: valor('enlace') || enlaceDe(valor('nombre')) })
    };
    const mal = !ids.length ? 'Cuelga al menos una prenda.'
      : fila.nombre.length < 2 ? 'Ponle nombre al outfit.'
      : fila.enlace !== undefined && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fila.enlace) || fila.enlace?.length === 1 ? 'El enlace lleva letras sin acento, números y guiones, por ejemplo pierna-negro.' : '';
    const falla = texto => { $('of-form-error').textContent = texto; $('of-form-error').hidden = false; $('of-form-error').scrollIntoView({ block: 'nearest' }); };
    if (mal) return falla(mal);
    const botones = [$('of-borrador'), $('of-publica')];
    botones.forEach(b => { b.disabled = true; });
    try {
      const { data, error } = o
        ? await sb.from('outfits').update(fila).eq('id', o.id).select('id').single()
        : await sb.from('outfits').insert(fila).select('id').single();
      if (error) throw error;
      toast('check_circle', estado === 'publicado' ? `${fila.nombre} publicado` : `${fila.nombre} guardado`);
      cierraTaller();
      await refresh();
      const listo = outfits.find(x => x.id === data.id);
      if (comparte && listo) abreCompartir(listo);
    } catch (error) {
      console.error('[Intensity] Outfits:', error);
      falla(explica(error));
    } finally {
      botones.forEach(b => { b.disabled = false; });
    }
  }

  /* ================= compartir ================= */
  let compartido = null, archivo = {}, saludo = 0;
  /* Cómo empieza el texto. Lo demás se arma solo, y todo se puede cambiar a mano. */
  const SALUDOS = [
    ['Del día', n => `Mi gente, ahí les va el outfit del día: ${n}.`],
    ['Nuevo', n => `Mi gente, aquí les va un outfit: ${n}.`],
    ['Para regalar', n => `Mi gente, si no saben qué regalar, ahí les va: ${n}.`]
  ];
  const textoDe = (o, i) => [`${SALUDOS[i][1](o.nombre)}${o.mensaje ? ` ${o.mensaje}` : ''}`, 'Ábranlo, guárdenlo o cámbienle lo que quieran:', urlDe(o), o.codigo && `Código: ${o.codigo}`].filter(Boolean).join('\n');
  function ponSaludo(i) {
    const caja = $('of-texto'), antes = SALUDOS[saludo][1](compartido.nombre), ahora = SALUDOS[i][1](compartido.nombre);
    /* Si ya lo editó a mano, solo cambia la primera frase. */
    caja.value = caja.value.startsWith(antes) ? ahora + caja.value.slice(antes.length) : textoDe(compartido, i);
    saludo = i;
    pintaSaludos();
  }
  function pintaSaludos() {
    const caja = $('of-saludos');
    if (!caja) return;                               // página guardada de antes, sin este renglón
    caja.innerHTML = SALUDOS.map(([t], i) => `<button type="button" class="filter-chip${i === saludo ? ' active' : ''}" data-co="saludo" data-i="${i}" aria-pressed="${i === saludo}">${t}</button>`).join('');
  }
  function abreCompartir(o) {
    compartido = o;
    $('of-comparte-t').textContent = o.nombre;
    $('of-historia').src = historiaDe(o);
    $('of-baja').href = historiaDe(o, true);
    $('of-liga').textContent = urlDe(o).replace('https://', '');
    saludo = 0;
    pintaSaludos();
    $('of-texto').value = textoDe(o, saludo);
    $('of-comparte').classList.add('open');
    $('of-comparte-x').focus();
  }
  function cierraCompartir() { $('of-comparte').classList.remove('open'); compartido = null; }
  /* En celular la imagen se manda directo a Instagram o WhatsApp; en computadora se descarga. */
  async function mandaImagen(event) {
    if (!matchMedia('(pointer: coarse)').matches || !navigator.canShare) return;
    event.preventDefault();
    const de = historiaDe(compartido);
    try {
      if (archivo.de !== de) {
        const r = await fetch(de);
        if (!r.ok) throw new Error(`imagen ${r.status}`);
        archivo = { de, foto: new File([await r.blob()], `${compartido.enlace}.jpg`, { type: 'image/jpeg' }) };
      }
      if (!navigator.canShare({ files: [archivo.foto] })) return location.assign(event.target.closest('a').href);
      await navigator.share({ files: [archivo.foto] });
    } catch (error) {
      if (error.name === 'NotAllowedError') toast('check_circle', 'La imagen está lista, toca otra vez para mandarla');
      else if (error.name !== 'AbortError') toast('error', 'No se pudo bajar la imagen, inténtalo de nuevo');
    }
  }

  /* ---------- montaje ---------- */
  $('panel-outfits').addEventListener('click', alTocarLista);
  $('of-new').addEventListener('click', () => abreTaller(null, null));
  $('of-retry').addEventListener('click', refresh);
  $('of-otras').addEventListener('click', () => { piensaIdeas(); pintaIdeas(); });
  taller.addEventListener('click', alTocarTaller);
  $('of-form').addEventListener('submit', event => event.preventDefault());
  $('of-nombre').addEventListener('input', () => { if (!manoEnlace) $('of-enlace').value = enlaceDe($('of-nombre').value); });
  $('of-enlace').addEventListener('input', () => { manoEnlace = true; });
  $('of-enlace').addEventListener('change', () => { $('of-enlace').value = enlaceDe($('of-enlace').value); manoEnlace = Boolean($('of-enlace').value); });
  $('of-busca').addEventListener('input', () => {
    const q = enlaceDe($('of-busca').value).split('-').filter(Boolean);
    document.querySelectorAll('#of-closet-lista .of-percha').forEach(b => { b.hidden = !q.every(x => b.dataset.busca.includes(x)); });
  });
  $('of-imagen').addEventListener('click', () => $('of-baja').click());
  $('of-comparte').addEventListener('click', event => {
    const boton = event.target.closest('[data-co]');
    if (!boton && event.target !== $('of-comparte')) return;
    switch (boton?.dataset.co) {
      case 'saludo': ponSaludo(Number(boton.dataset.i)); return $('of-saludos').children[saludo].focus();
      case 'texto': return copia($('of-texto').value, 'Texto copiado');
      case 'enlace': return copia(urlDe(compartido), 'Enlace copiado');
      case 'wa': return window.open(`https://wa.me/?text=${encodeURIComponent($('of-texto').value)}`, '_blank', 'noopener');
      case 'imagen': return mandaImagen(event);
      default: cierraCompartir();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || $('confirm-modal').classList.contains('open')) return;
    if ($('of-comparte').classList.contains('open')) return cierraCompartir();
    if (!abierto) return;
    if (!$('of-closet').hidden) return cierraCloset();
    cierraTaller();
  });
  /* El foco no se sale del taller mientras está abierto. */
  taller.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const zona = $('of-closet').hidden ? taller : $('of-closet');
    const lista = [...zona.querySelectorAll('button:not(:disabled):not([tabindex="-1"]), input, select, textarea')].filter(n => n.offsetParent && !n.hidden);
    const [a, z] = [lista[0], lista[lista.length - 1]];
    if (event.shiftKey && (document.activeElement === a || !zona.contains(document.activeElement))) { event.preventDefault(); z?.focus(); }
    else if (!event.shiftKey && (document.activeElement === z || !zona.contains(document.activeElement))) { event.preventDefault(); a?.focus(); }
  });
  let mide = 0;
  new ResizeObserver(() => { cancelAnimationFrame(mide); mide = requestAnimationFrame(() => { if (abierto && K) cuelga(); }); }).observe(escena);

  return { refresh };
})();
