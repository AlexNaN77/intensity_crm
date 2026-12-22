/* INTENSITY · avisos de talla.
 * Quien no encontró su talla en la tienda dejó su WhatsApp. Aquí se ve qué tallas hacen falta
 * y a quién escribirle cuando llegan. Vive en Supabase (sql/04-avisos-visitas.sql).
 * No lee ni escribe intensity_crm_v1. Usa de index.html: sb, esc, toast, confirmDo; y js/recortes.js.
 */
window.IntensityAvisos = (function () {
  'use strict';

  const TIENDA = 'https://intensitywear.store';
  const TALLAS = ['S', 'M', 'L', 'XL', 'U'];
  const $ = id => document.getElementById(id);

  let avisos = [], prendas = new Map(), turno = 0, abiertas = new Set();

  /* ---------- formato ---------- */
  const cuantas = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
  const tallaDe = t => t === 'U' ? 'unitalla' : `talla ${t}`;
  const piezas = (p, t) => { const s = p?.stock || {}, n = x => Math.max(0, parseInt(x, 10) || 0); return t === 'U' ? Object.values(s).reduce((a, x) => a + n(x), 0) : n(s[t]); };
  const telefono = t => { const n = t.startsWith('52') && t.length === 12 ? t.slice(2) : ''; return n ? `${n.slice(0, 2)} ${n.slice(2, 6)} ${n.slice(6)}` : `+${t}`; };
  function hace(iso) {
    const d = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
    return d < 1 ? 'desde hoy' : d === 1 ? 'desde ayer' : d < 30 ? `desde hace ${d} días` : d < 60 ? 'desde hace un mes' : `desde hace ${Math.floor(d / 30)} meses`;
  }
  const enlace = p => `${TIENDA}/prenda/${p.id}/`;
  const mensaje = (a, p) => `Hola${a.nombre ? ` ${a.nombre}` : ''}, te escribo de Intensity. Ya hay ${a.talla === 'U' ? '' : `talla ${a.talla} de `}${p.nombre}, ${a.talla === 'U' ? 'la prenda' : 'la'} que estabas esperando. Aquí la puedes pedir: ${enlace(p)}`;
  const { foto } = IntensityRecortes;

  function explica(error) {
    const code = error?.code || '';
    if (['42P01', 'PGRST205', 'PGRST202'].includes(code)) return 'Los avisos todavía no están encendidos en la base de datos, SOMA los activa.';
    if (code === '42501') return 'Esta cuenta no administra los avisos.';
    return 'No se pudo conectar con Supabase, revisa tu internet e inténtalo de nuevo.';
  }

  /* ---------- lectura ---------- */
  async function refresh() {
    const mio = ++turno;
    $('av-error').hidden = true;
    if (!avisos.length) $('av-llego').innerHTML = '<p class="cd-loading">Cargando avisos…</p>';
    try {
      const [admin, a, p] = await Promise.all([
        sb.rpc('es_admin_intensity'),
        sb.from('avisos').select('id,product_id,talla,telefono,nombre,creado,avisado').not('telefono', 'is', null).order('creado').limit(2000),
        sb.from('products').select('id,name,piece_name,photo,stock,status'),
        IntensityRecortes.baja()
      ]);
      const falla = a.error || admin.error || p.error;
      if (falla) throw falla;
      if (!admin.data) throw { code: '42501' };
      if (mio !== turno) return;
      avisos = a.data || [];
      prendas = new Map((p.data || []).map(x => [x.id, { id: x.id, nombre: String(x.piece_name || x.name || '').trim() || 'Prenda sin nombre', photo: String(x.photo || ''), stock: x.stock || {}, visible: x.status === 'available' }]));
      pinta();
    } catch (error) {
      if (mio !== turno) return;
      console.error('[Intensity] Avisos:', error);
      $('av-llego').innerHTML = '';
      $('av-espera-card').hidden = true; $('av-lectura').hidden = true;
      $('av-error').hidden = false;
      $('av-error-text').textContent = explica(error);
    }
  }

  /* ---------- pintar ---------- */
  /* Junta a la gente por prenda y talla, en el orden en que se anotaron. */
  function grupos(lista) {
    const m = new Map();
    for (const a of lista) { const k = `${a.product_id}-${a.talla}`; if (!m.has(k)) m.set(k, { k, p: prendas.get(a.product_id), talla: a.talla, gente: [] }); m.get(k).gente.push(a); }
    return [...m.values()].filter(g => g.p);
  }

  function persona(a, g, llego) {
    return `
      <li class="av-persona${a.avisado ? ' ya' : ''}">
        <div><b>${esc(a.nombre || 'Sin nombre')}</b><span>${esc(telefono(a.telefono))} · ${esc(a.avisado ? 'ya le escribiste' : hace(a.creado))}</span></div>
        ${llego && !a.avisado ? `<a class="btn av-wa" href="https://wa.me/${esc(a.telefono)}?text=${encodeURIComponent(mensaje(a, g.p))}" target="_blank" rel="noopener" data-av="avisa" data-id="${a.id}">Avisarle</a>` : ''}
        ${a.avisado ? `<button type="button" class="btn btn-ghost" data-av="deshace" data-id="${a.id}">Deshacer</button>` : `<button type="button" class="av-borra" data-av="borra" data-id="${a.id}" aria-label="Borrar el aviso de ${esc(a.nombre || telefono(a.telefono))}"><span class="material-icons" aria-hidden="true">close</span></button>`}
      </li>`;
  }

  function tarjetaLlego(g) {
    const n = piezas(g.p, g.talla), faltan = g.gente.filter(a => !a.avisado).length;
    return `
      <article class="av-llego">
        <div class="av-foto"><img src="${esc(foto(g.p))}" alt="" loading="lazy" decoding="async"><strong>${g.talla === 'U' ? '1T' : g.talla}</strong></div>
        <div>
          <h3>${esc(g.p.nombre)}</h3>
          <p class="cd-rules">${esc(`${cuantas(n, 'pieza', 'piezas')} en ${tallaDe(g.talla)}`)}${faltan > n ? esc(` para ${faltan} personas, escríbeles en este orden`) : ''}${g.p.visible ? '' : ' · <b>Oculta en la tienda</b>'}</p>
          <ol class="av-gente">${g.gente.map(a => persona(a, g, true)).join('')}</ol>
        </div>
      </article>`;
  }

  function tarjetaEspera(p, gente) {
    const abierta = abiertas.has(p.id), por = t => gente.filter(a => a.talla === t).length;
    return `
      <article class="av-pide">
        <img src="${esc(foto(p))}" alt="" loading="lazy" decoding="async">
        <div class="av-datos">
          <h3>${esc(p.nombre)}</h3>
          <div class="av-tallas">${TALLAS.filter(por).map(t => `<span><b>${t === 'U' ? 'Unitalla' : t}</b>${por(t)}</span>`).join('')}</div>
          <button type="button" class="av-ver" data-av="abre" data-id="${p.id}" aria-expanded="${abierta}">${abierta ? 'Cerrar' : gente.length === 1 ? 'Ver quién la espera' : `Ver a las ${gente.length} personas`}</button>
        </div>
        ${abierta ? `<ol class="av-gente">${gente.map(a => persona(a, { p }, false)).join('')}</ol>` : ''}
      </article>`;
  }

  function pinta() {
    const hay = a => piezas(prendas.get(a.product_id), a.talla) > 0;
    const reciente = a => a.avisado && Date.now() - Date.parse(a.avisado) < 864e5;
    const llego = grupos(avisos.filter(a => hay(a) && (!a.avisado || reciente(a)))).filter(g => g.gente.length);
    const espera = avisos.filter(a => !a.avisado && prendas.has(a.product_id) && !hay(a));
    const porAvisar = avisos.filter(a => !a.avisado && prendas.has(a.product_id) && hay(a)).length;

    $('c-av').textContent = porAvisar;
    $('c-av').title = `${porAvisar} por avisar`;

    /* La frase de arriba: qué hacer ahora. */
    const tallas = TALLAS.map(t => [t, espera.filter(a => a.talla === t).length]).sort((a, b) => b[1] - a[1]), [top, n] = tallas[0];
    const frase = porAvisar
      ? `<strong>${cuantas(porAvisar, 'persona espera', 'personas esperan')}</strong> una talla que ya tienes, escríbeles.`
      : espera.length
        ? `<strong>${cuantas(espera.length, 'persona espera', 'personas esperan')}</strong> su talla.${n > 1 && top !== 'U' ? ` La que más te piden es la <strong>${top}</strong>.` : ''}`
        : '';
    $('av-lectura').hidden = !frase; $('av-lectura').innerHTML = frase;

    $('av-llego').innerHTML = llego.length ? llego.sort((a, b) => b.gente.filter(x => !x.avisado).length - a.gente.filter(x => !x.avisado).length).map(tarjetaLlego).join('')
      : `<p class="cd-none">${espera.length ? 'Cuando captures piezas de una talla que alguien espera, esa persona aparecerá aquí con su botón de WhatsApp.' : 'Todavía nadie espera una talla. Cuando alguien toque una talla agotada en la tienda y deje su WhatsApp, aparecerá aquí.'}</p>`;

    const por = new Map(); espera.forEach(a => por.set(a.product_id, [...(por.get(a.product_id) || []), a]));
    $('av-espera-card').hidden = !por.size;
    $('av-espera').innerHTML = [...por].sort((a, b) => b[1].length - a[1].length).map(([id, g]) => tarjetaEspera(prendas.get(id), g)).join('');
  }

  /* ---------- acciones ---------- */
  async function marca(a, valor) {
    const antes = a.avisado;
    a.avisado = valor; pinta();
    const { error } = await sb.from('avisos').update({ avisado: valor }).eq('id', a.id);
    if (error) { a.avisado = antes; pinta(); toast('error', explica(error)); }
  }
  function onClick(event) {
    const b = event.target.closest('[data-av]');
    if (!b) return;
    const id = Number(b.dataset.id), a = avisos.find(x => x.id === id);
    if (b.dataset.av === 'abre') { abiertas.has(id) ? abiertas.delete(id) : abiertas.add(id); pinta(); $('av-espera').querySelector(`[data-av="abre"][data-id="${id}"]`)?.focus(); return; }
    if (!a) return;
    /* El enlace abre WhatsApp solo; se marca en cuanto se toca y se puede deshacer. */
    if (b.dataset.av === 'avisa') setTimeout(() => marca(a, new Date().toISOString()), 300);
    if (b.dataset.av === 'deshace') marca(a, null);
    if (b.dataset.av === 'borra') confirmDo('Borrar aviso', `Se borrará el número de ${a.nombre || telefono(a.telefono)} y ya no podrás avisarle.`, async () => {
      const { error } = await sb.from('avisos').delete().eq('id', a.id);
      if (error) return toast('error', explica(error));
      avisos = avisos.filter(x => x !== a); pinta(); toast('check_circle', 'Aviso borrado');
    });
  }

  $('panel-avisos').addEventListener('click', onClick);
  $('av-retry').addEventListener('click', refresh);
  $('av-reload').addEventListener('click', refresh);
  return { refresh };
})();
