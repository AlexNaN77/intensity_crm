/* INTENSITY · recortes de las prendas. Los comparten Outfits, Avisos y Visitas.
 * Se piden una sola vez a intensitywear.store, así siempre son los últimos. Sin ellos se usa la foto del catálogo.
 */
window.IntensityRecortes = (function () {
  'use strict';

  const TIENDA = 'https://intensitywear.store';
  let va = null;
  const datos = () => typeof PRENDAS_3D === 'undefined' ? {} : PRENDAS_3D;
  const baja = () => va ||= new Promise(ok => {
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
    const s = Object.assign(document.createElement('script'), { src: `${TIENDA}/js/22-prendas-datos.js?d=${dia}` });
    s.onload = () => ok(datos());
    s.onerror = () => { va = null; ok({}); };
    document.head.append(s);
  });
  /* p: { id, photo }. Si la foto del catálogo cambió, el recorte viejo deja de usarse. */
  const foto = p => { const r = datos()[p.id]; return r && p.photo.includes(r[0]) ? `${TIENDA}/images/prendas/${p.id}-${r[0]}.webp` : p.photo; };

  return { baja, foto };
})();
