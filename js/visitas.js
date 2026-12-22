/* INTENSITY · visitas de la tienda.
 * Cuánta gente entra, qué ve, hasta dónde llega y de dónde viene. Cada persona cuenta una vez al día
 * y no se guarda quién es. Los números salen de visitas_resumen (sql/04-avisos-visitas.sql).
 * No lee ni escribe intensity_crm_v1. Usa de index.html: sb, esc, toast; y js/recortes.js.
 */
window.IntensityVisitas = (function () {
  'use strict';

  const TIENDA = 'https://intensitywear.store';
  const DE = {
    instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', whatsapp: 'WhatsApp', google: 'Google', influencer: 'Enlaces de tus códigos',
    outfit: 'Tus outfits', regalo: 'Fits que se mandan entre ellos', tutorial: 'El tutorial', directo: 'Directo', otro: 'Otras páginas'
  };
  const PASOS = [['personas', 'Entraron'], ['vieron', 'Abrieron una prenda'], ['carritos', 'Agregaron al carrito'], ['pedidos', 'Mandaron su pedido']];
  const PRIMERAS = 8;
  const $ = id => document.getElementById(id);

  let dias = 30, dato = null, prendas = new Map(), turno = 0, todas = false, elegido = -1;

  /* ---------- formato ---------- */
  const num = n => Number(n || 0).toLocaleString('es-MX');
  const cuantas = (n, una, varias) => `${num(n)} ${n === 1 ? una : varias}`;
  const fecha = (iso, largo) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-MX', largo ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' }).replace('.', ''); };
  const pct = (a, b) => !b ? '0%' : a && a / b < .01 ? 'menos de 1%' : `${Math.round(a / b * 100)}%`;
  const { foto } = IntensityRecortes;

  function explica(error) {
    const code = error?.code || '';
    if (['42P01', 'PGRST205', 'PGRST202', '42883'].includes(code)) return 'Las visitas todavía no están encendidas en la base de datos, SOMA las activa.';
    if (code === '42501') return 'Esta cuenta no administra las visitas.';
    return 'No se pudo conectar con Supabase, revisa tu internet e inténtalo de nuevo.';
  }

  /* ---------- lectura ---------- */
  async function refresh() {
    const mio = ++turno;
    $('vi-error').hidden = true;
    $('vi-cuerpo').classList.toggle('espera', !!dato);
    if (!dato) $('vi-lectura').textContent = 'Contando visitas…';
    try {
      const [admin, r, p] = await Promise.all([
        sb.rpc('es_admin_intensity'), sb.rpc('visitas_resumen', { p_dias: dias }),
        sb.from('products').select('id,name,piece_name,photo,stock,status'), IntensityRecortes.baja()
      ]);
      const falla = r.error || admin.error || p.error;
      if (falla) throw falla;
      if (!admin.data) throw { code: '42501' };
      if (mio !== turno) return;
      dato = r.data; elegido = -1;
      prendas = new Map((p.data || []).map(x => [x.id, { id: x.id, nombre: String(x.piece_name || x.name || '').trim() || 'Prenda sin nombre', photo: String(x.photo || ''), stock: x.stock || {}, visible: x.status === 'available' }]));
      pinta();
    } catch (error) {
      if (mio !== turno) return;
      console.error('[Intensity] Visitas:', error);
      $('vi-cuerpo').hidden = true; $('vi-lectura').textContent = '';
      $('vi-error').hidden = false;
      $('vi-error-text').textContent = explica(error);
    } finally { $('vi-cuerpo').classList.remove('espera'); }
  }

  /* ---------- pintar ---------- */
  function lectura(d) {
    const dif = d.hoy - d.ayer_a_esta_hora;
    if (!d.empezo) return 'Todavía no hay visitas contadas, aparecerán en cuanto alguien entre a la tienda.';
    const hoy = dif === 0 || !d.ayer ? '' : dif > 0 ? `, <strong>${num(dif)} más</strong> que ayer a esta hora` : `, ${num(-dif)} menos que ayer a esta hora`;
    return `${d.hoy === 1 ? 'Hoy ha entrado' : 'Hoy han entrado'} <strong>${cuantas(d.hoy, 'persona', 'personas')}</strong>${hoy}.`;
  }

  function tope(max) { const p = 10 ** Math.floor(Math.log10(Math.max(1, max))); return [1, 2, 2.5, 5, 10].map(k => k * p).find(v => v >= max && Number.isInteger(v / 2)) || Math.max(2, Math.ceil(max / 2) * 2); }

  function grafica(d) {
    const L = d.dias || [], max = tope(Math.max(2, ...L.map(x => x.personas))), n = L.length, cada = n > 45 ? 14 : n > 10 ? 7 : 1;
    const barras = L.map((x, i) => `<li data-i="${i}"${i === n - 1 ? ' class="hoy"' : ''}><i style="height:${x.personas / max * 100}%"></i>${(n - 1 - i) % cada === 0 ? `<span>${i === n - 1 ? 'Hoy' : esc(fecha(x.dia))}</span>` : ''}</li>`).join('');
    $('vi-dias').innerHTML = `
      <div class="vi-eje" aria-hidden="true"><span>${num(max)}</span><span>${num(max / 2)}</span><span>0</span></div>
      <ol class="vi-barras${n > 45 ? ' densa' : ''}" tabindex="0" role="img" aria-label="Personas por día en los últimos ${n} días. Usa las flechas para leer cada día.">${barras}</ol>
      <div class="vi-globo" id="vi-globo" role="status" hidden></div>`;
  }
  function globo(i) {
    const L = dato?.dias || [], g = $('vi-globo'), ol = $('vi-dias').querySelector('.vi-barras');
    if (!g || !ol) return;
    ol.querySelector('.es')?.classList.remove('es');
    elegido = i;
    if (i < 0 || !L[i]) { g.hidden = true; return; }
    const li = ol.children[i], caja = $('vi-dias').getBoundingClientRect(), b = li.getBoundingClientRect();
    li.classList.add('es');
    g.innerHTML = `<b>${cuantas(L[i].personas, 'persona', 'personas')}</b><span>${esc(i === L.length - 1 ? 'hoy, va a medias' : fecha(L[i].dia, true))}</span>`;
    g.hidden = false;
    const w = g.offsetWidth, x = b.left - caja.left + b.width / 2;
    g.style.left = `${Math.max(0, Math.min(caja.width - w, x - w / 2))}px`;
  }

  const barra = (nombre, valor, max, nota = '', tono = '') => `
    <li><div class="vi-fila"><span>${esc(nombre)}</span><b>${num(valor)}</b></div><div class="vi-riel"><i${tono ? ` class="${tono}"` : ''} style="width:${max ? Math.max(valor ? 1.2 : 0, valor / max * 100) : 0}%"></i></div>${nota ? `<small>${esc(nota)}</small>` : ''}</li>`;

  function embudo(d) {
    const p = d.periodo || {}, max = p.personas || 0;
    $('vi-embudo').innerHTML = PASOS.map(([k, t], i) => barra(t, p[k] || 0, max, i && max ? `${pct(p[k] || 0, max)} de quienes entraron` : '', `t${i}`)).join('');
    const cae = PASOS.slice(1).map(([k, t], i) => [p[PASOS[i][0]] || 0, p[k] || 0, i]).filter(x => x[0] >= 20).map(([a, b, i]) => [b / a, i]).sort((a, b) => a[0] - b[0])[0];
    $('vi-embudo-nota').textContent = !cae ? '' : [
      'Donde más gente se va es al entrar, sin abrir ninguna prenda.',
      'Donde más gente se va es después de ver la prenda, revisa sus fotos y sus tallas.',
      'Donde más gente se va es con el carrito lleno, sin mandar el pedido.'
    ][cae[1]];
  }

  function masVistas(d) {
    const L = (d.prendas || []).filter(x => prendas.has(x.id)), max = L[0]?.personas || 0, ve = todas ? L : L.slice(0, PRIMERAS);
    $('vi-prendas').innerHTML = !L.length ? '<li class="cd-none">Todavía nadie abre una prenda en estos días.</li>' : ve.map(x => {
      const p = prendas.get(x.id), n = t => Math.max(0, parseInt(p.stock[t], 10) || 0), total = Object.values(p.stock).reduce((a, v) => a + (parseInt(v, 10) || 0), 0);
      const sin = ['S', 'M', 'L', 'XL'].filter(t => !n(t)), una = /gorra|accesorio/i.test(p.nombre) || sin.length === 3 && total > 0;
      const marca = !p.visible ? 'Oculta' : !total ? 'Agotada' : !una && sin.length ? `Sin ${sin.join(', ')}` : '';
      return `
        <li class="vi-prenda">
          <img src="${esc(foto(p))}" alt="" loading="lazy" decoding="async">
          <div><div class="vi-fila"><span>${esc(p.nombre)}</span><b>${num(x.personas)}</b></div>
          <div class="vi-riel"><i style="width:${x.personas / max * 100}%"></i></div>
          <small>${x.carritos ? cuantas(x.carritos, 'la agregó', 'la agregaron') : 'Nadie la agregó'} al carrito${marca ? ` <em>${esc(marca)}</em>` : ''}</small></div>
        </li>`;
    }).join('');
    $('vi-mas').hidden = L.length <= PRIMERAS;
    $('vi-mas').textContent = todas ? 'Ver menos' : `Ver las ${L.length}`;
  }

  function origen(d) {
    const L = d.llegan || [], max = L[0]?.personas || 0;
    $('vi-llegan').innerHTML = L.length ? L.map(x => barra(DE[x.de] || x.de, x.personas, max)).join('') : '<li class="cd-none">Aquí verás si llegan por Instagram, por WhatsApp o por otro lado.</li>';
    const t = d.tallas || {}, m = Math.max(0, ...Object.values(t));
    $('vi-tallas-card').hidden = !m;
    $('vi-tallas').innerHTML = ['S', 'M', 'L', 'XL'].map(k => barra(k, t[k] || 0, m)).join('');
    const e = d.equipos || {}, s = (e.celular || 0) + (e.compu || 0);
    $('vi-equipo').textContent = s ? `${pct(e.celular || 0, s)} entra desde el celular.` : '';
  }

  function tabla(d) {
    $('vi-tabla').innerHTML = `<table><thead><tr><th scope="col">Día</th><th scope="col">Personas</th></tr></thead><tbody>${[...(d.dias || [])].reverse().map(x => `<tr><th scope="row">${esc(fecha(x.dia, true))}</th><td>${num(x.personas)}</td></tr>`).join('')}</tbody></table>`;
  }

  function pinta() {
    const d = dato, p = d.periodo || {};
    $('vi-lectura').innerHTML = lectura(d);
    $('vi-cuerpo').hidden = !d.empezo;
    if (!d.empezo) return;
    const dif = d.antes ? Math.round((p.personas / d.antes - 1) * 100) : null;
    $('vi-total').textContent = num(p.personas);
    $('vi-total-de').textContent = `${p.personas === 1 ? 'persona' : 'personas'} en ${dias} días${dif === null || Math.abs(dif) > 999 ? '' : dif === 0 ? ', igual que en los anteriores' : `, ${Math.abs(dif)}% ${dif > 0 ? 'más' : 'menos'} que en los ${dias} anteriores`}`;
    document.querySelectorAll('[data-vi-dias]').forEach(b => { const si = Number(b.dataset.viDias) === dias; b.classList.toggle('active', si); b.setAttribute('aria-pressed', si); });
    grafica(d); embudo(d); masVistas(d); origen(d); tabla(d);
  }

  /* ---------- acciones ---------- */
  const caja = $('vi-dias');
  const enDonde = e => { const li = e.target.closest?.('[data-i]'); if (li) return Number(li.dataset.i); const L = [...caja.querySelectorAll('.vi-barras > li')]; if (!L.length) return -1; const r = L[0].parentNode.getBoundingClientRect(); return Math.max(0, Math.min(L.length - 1, Math.floor((e.clientX - r.left) / r.width * L.length))); };
  caja.addEventListener('pointermove', e => { if (e.target.closest('.vi-barras')) globo(enDonde(e)); });
  caja.addEventListener('pointerdown', e => { if (e.target.closest('.vi-barras')) globo(enDonde(e)); });
  caja.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') globo(-1); });
  caja.addEventListener('focusout', () => globo(-1));
  caja.addEventListener('keydown', e => {
    const n = dato?.dias?.length || 0, i = elegido < 0 ? n : elegido;
    const a = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: n - 1 }[e.key];
    if (a === undefined || !n) return;
    e.preventDefault(); globo(Math.max(0, Math.min(n - 1, a)));
  });
  document.querySelectorAll('[data-vi-dias]').forEach(b => b.addEventListener('click', () => { dias = Number(b.dataset.viDias); todas = false; document.querySelectorAll('[data-vi-dias]').forEach(x => x.classList.toggle('active', x === b)); refresh(); }));
  $('vi-mas').addEventListener('click', () => { todas = !todas; masVistas(dato); });
  $('vi-retry').addEventListener('click', refresh);

  return { refresh };
})();
