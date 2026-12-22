/* INTENSITY · códigos de influencers y pedidos de la tienda.
 * Todo vive en Supabase (sql/01-codigos.sql). No lee ni escribe intensity_crm_v1:
 * confirmar un pedido aquí no crea una venta ni mueve inventario.
 * Usa de index.html: sb, esc, toast, confirmDo.
 */
window.IntensityCodigos = (function () {
  'use strict';

  const TIENDA = 'https://intensitywear.store/';
  const MAX_PEDIDOS = 200;
  const $ = id => document.getElementById(id);

  let codigos = [];
  let pedidos = [];
  let filtro = 'pendiente';
  let editando = null;
  let turno = 0;

  /* ---------- formato ---------- */
  const pesos = value => {
    const n = Number(value) || 0;
    return '$' + n.toLocaleString('es-MX', {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2
    });
  };
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
  const dia = iso => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const cuando = iso => new Date(iso).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
  });
  const usados = c => Number(c.confirmados) + Number(c.apartados);
  const vencido = p => p.estado === 'pendiente' && Date.parse(p.vence) <= Date.now();
  const APLICA = {
    todas: ['', 'El descuento cuenta en todo el carrito, también en prendas ya rebajadas.'],
    sin_rebaja: ['Solo prendas sin rebaja', 'Las prendas con precio anterior tachado se cobran igual, sin descuento extra.'],
    con_rebaja: ['Solo prendas rebajadas', 'Solo descuenta en prendas con precio anterior tachado.']
  };
  const descuento = c => c.tipo === 'porcentaje' ? `${Number(c.valor)}%` : pesos(c.valor);

  function estado(c) {
    if (!c.activo) return ['pausado', 'Pausado'];
    if (c.termina && hoy() > c.termina) return ['fin', 'Venció'];
    if (c.limite && usados(c) >= c.limite) return ['fin', 'Agotado'];
    if (c.inicia && hoy() < c.inicia) return ['espera', `Empieza el ${dia(c.inicia)}`];
    return ['activo', 'Activo'];
  }

  function condiciones(c) {
    const list = [];
    if (APLICA[c.aplica]?.[0]) list.push(APLICA[c.aplica][0]);
    if (c.minimo) list.push(`Desde ${pesos(c.minimo)}`);
    if (c.inicia && hoy() >= c.inicia) list.push(`Desde el ${dia(c.inicia)}`);
    list.push(c.termina ? `Hasta el ${dia(c.termina)}` : 'Sin fecha límite');
    return list.join(' · ');
  }

  function explica(error) {
    const code = error?.code || '';
    if (['42P01', 'PGRST205', 'PGRST202'].includes(code)) return 'Falta instalar los códigos en Supabase: corre sql/01-codigos.sql.';
    if (code === '23505') return 'Ese código ya existe, usa otro.';
    if (code === '23503') return 'Este código ya tiene pedidos, puedes pausarlo.';
    if (code === '23514') return 'Hay un dato fuera de rango, revisa los campos.';
    if (code === '42501') return 'Esta cuenta no administra los códigos.';
    return 'No se pudo conectar con Supabase, revisa tu internet e inténtalo de nuevo.';
  }

  /* ---------- lectura ---------- */
  async function refresh() {
    const mine = ++turno;
    $('cd-error').hidden = true;
    if (!codigos.length && !pedidos.length) $('cd-list').innerHTML = '<p class="cd-loading">Cargando códigos…</p>';
    try {
      const [admin, codes, orders] = await Promise.all([
        sb.rpc('es_admin_intensity'),
        sb.from('codigos_resumen').select('*').order('creado', { ascending: false }),
        sb.from('pedidos').select('id,folio,codigo,items,subtotal,descuento,total,canal,estado,creado,vence')
          .order('creado', { ascending: false }).limit(MAX_PEDIDOS)
      ]);
      const failed = admin.error || codes.error || orders.error;
      if (failed) throw failed;
      if (!admin.data) throw { code: '42501' };
      if (mine !== turno) return;
      codigos = codes.data || [];
      pedidos = orders.data || [];
      paint();
    } catch (error) {
      if (mine !== turno) return;
      console.error('[Intensity] Códigos:', error);
      $('cd-list').innerHTML = '';
      paintCount();
      $('cd-error').hidden = false;
      $('cd-error-text').textContent = explica(error);
    }
  }

  /* ---------- pintar ---------- */
  function paintCount() {
    const open = pedidos.filter(p => p.estado === 'pendiente' && !vencido(p)).length;
    $('c-cod').textContent = open;
    $('c-cod').title = `${open} por confirmar`;
  }

  function codeCard(c) {
    const [key, label] = estado(c);
    const used = usados(c);
    const pct = c.limite ? Math.min(100, used / c.limite * 100) : 0;
    return `
      <article class="cd-ticket is-${key}">
        <div class="cd-stub">
          <strong>${esc(descuento(c))}</strong><span>de descuento</span>
        </div>
        <div class="cd-body">
          <div class="cd-top">
            <div><h3>${esc(c.codigo)}</h3><p><em>${esc(c.influencer)}</em></p></div>
            <span class="cd-state">${esc(label)}</span>
          </div>
          <p class="cd-rules">${esc(condiciones(c))}</p>
          <dl class="cd-stats">
            <div><dt>${c.limite ? 'Canjes usados' : 'Canjes, sin límite'}</dt>
              <dd>${used}${c.limite ? `<small> de ${c.limite}</small>` : ''}</dd>
              ${c.limite ? `<span class="cd-bar"><i style="width:${pct}%"></i></span>` : ''}</div>
            <div><dt>Ventas confirmadas</dt><dd>${c.confirmados}${Number(c.apartados) ? `<small> + ${c.apartados} por confirmar</small>` : ''}</dd></div>
            <div><dt>Total vendido</dt><dd>${esc(pesos(c.vendido))}</dd></div>
          </dl>
          <div class="cd-actions">
            <button type="button" class="btn btn-cream" data-cd="link" data-id="${c.id}">Copiar enlace</button>
            <button type="button" class="btn btn-ghost" data-cd="copy" data-id="${c.id}">Copiar código</button>
            <button type="button" class="btn btn-ghost" data-cd="edit" data-id="${c.id}">Editar</button>
            <button type="button" class="btn btn-ghost" data-cd="toggle" data-id="${c.id}">${c.activo ? 'Pausar' : 'Activar'}</button>
            ${Number(c.pedidos) ? '' : `<button type="button" class="btn btn-red-out" data-cd="delete" data-id="${c.id}">Borrar</button>`}
          </div>
        </div>
      </article>`;
  }

  function orderCard(p) {
    const late = vencido(p);
    const hours = Math.max(1, Math.round((Date.parse(p.vence) - Date.now()) / 36e5));
    const label = late ? 'Pasaron 48 h' : { pendiente: 'Por confirmar', confirmado: 'Confirmado', cancelado: 'Cancelado' }[p.estado];
    const hold = p.estado !== 'pendiente' || !p.codigo ? ''
      : late ? `Ya no aparta su canje de ${p.codigo}.` : `Aparta un canje de ${p.codigo} por ${hours} h más.`;
    return `
      <article class="cd-order is-${late ? 'vencido' : esc(p.estado)}">
        <header>
          <h3>${esc(p.folio)}</h3><span class="cd-state">${esc(label)}</span>
          <p>${esc(cuando(p.creado))} · ${p.canal === 'whatsapp' ? 'WhatsApp' : 'Instagram'}</p>
        </header>
        <ul>${(Array.isArray(p.items) ? p.items : []).map(i =>
          `<li><span>${esc(i.cantidad)} × ${esc(i.nombre)} <b>${esc(i.talla)}</b></span><span>${esc(pesos(i.precio * i.cantidad))}</span></li>`).join('')}
          ${p.codigo ? `<li class="cd-off"><span>Código ${esc(p.codigo)}</span><span>-${esc(pesos(p.descuento))}</span></li>` : ''}
        </ul>
        <footer>
          <strong>${esc(pesos(p.total))}</strong>
          <div class="cd-actions">
            ${p.estado === 'cancelado' ? '' : `<button type="button" class="btn btn-ghost" data-cd="cancel" data-id="${p.id}">Cancelar</button>`}
            ${p.estado === 'confirmado' ? '' : `<button type="button" class="btn btn-primary" data-cd="confirm" data-id="${p.id}">Confirmar</button>`}
          </div>
          ${hold ? `<p>${esc(hold)}</p>` : ''}
        </footer>
      </article>`;
  }

  const FILTROS = {
    pendiente: [p => p.estado === 'pendiente' && !vencido(p), 'No hay pedidos por confirmar.'],
    vencido: [vencido, 'No hay pedidos sin confirmar de más de 48 horas.'],
    confirmado: [p => p.estado === 'confirmado', 'Todavía no confirmas pedidos.'],
    cancelado: [p => p.estado === 'cancelado', 'No hay pedidos cancelados.'],
    todos: [() => true, 'Todavía no llegan pedidos de la tienda.']
  };

  function paint() {
    paintCount();
    $('cd-list').innerHTML = codigos.map(codeCard).join('') ||
      '<p class="cd-none">Todavía no hay códigos. <em>Crea el primero para un influencer.</em></p>';
    const [rule, none] = FILTROS[filtro];
    const list = pedidos.filter(rule);
    document.querySelectorAll('[data-pf]').forEach(chip => {
      const on = chip.dataset.pf === filtro;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', String(on));
      chip.querySelector('b').textContent = pedidos.filter(FILTROS[chip.dataset.pf][0]).length;
    });
    $('cd-orders').innerHTML = list.map(orderCard).join('') || `<p class="cd-none">${none}</p>`;
    $('cd-limit').hidden = pedidos.length < MAX_PEDIDOS;
  }

  /* ---------- acciones ---------- */
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); toast('check_circle', done); }
    catch { window.prompt('Copia el texto:', text); }
  }

  async function run(work, done) {
    try {
      const { data, error } = await work();
      if (error) throw error;
      if (done) toast('check_circle', done);
      await refresh();
      return data;
    } catch (error) {
      console.error('[Intensity] Códigos:', error);
      toast('error', explica(error));
      return null;
    }
  }

  async function confirmOrder(p, force = false) {
    const answer = await run(() => sb.rpc('confirmar_pedido', { pedido_id: p.id, forzar: force }));
    if (!answer) return;
    if (answer.ok) return toast('check_circle', `${p.folio} confirmado. Registra la venta aparte.`);
    if (answer.motivo === 'agotado') {
      confirmDo(`${answer.codigo} ya está lleno`,
        `Lleva ${answer.usados} de ${answer.limite} canjes y este pedido ya no tenía el suyo apartado. Si lo confirmas, el código queda pasado de su límite.`,
        () => confirmOrder(p, true));
    } else toast('error', 'Ese pedido ya no existe.');
  }

  function onClick(event) {
    const button = event.target.closest('[data-cd]');
    if (!button) return;
    const id = Number(button.dataset.id);
    const c = codigos.find(x => x.id === id);
    const p = pedidos.find(x => x.id === id);
    switch (button.dataset.cd) {
      case 'link': return copy(`${TIENDA}?codigo=${encodeURIComponent(c.codigo)}`, `Enlace de ${c.influencer} copiado`);
      case 'copy': return copy(c.codigo, `${c.codigo} copiado`);
      case 'edit': return openModal(c);
      case 'toggle': return run(() => sb.from('codigos').update({ activo: !c.activo }).eq('id', id),
        c.activo ? `${c.codigo} pausado` : `${c.codigo} activo`);
      case 'delete': return confirmDo(`¿Borrar ${c.codigo}?`, 'El enlace del influencer dejará de dar descuento.',
        () => run(() => sb.from('codigos').delete().eq('id', id), `${c.codigo} borrado`));
      case 'confirm': button.disabled = true; return confirmOrder(p).finally(() => { button.disabled = false; });
      case 'cancel': return confirmDo(`¿Cancelar ${p.folio}?`,
        p.codigo ? `Se libera su canje de ${p.codigo}.` : 'Lo podrás confirmar después si cambian de opinión.',
        () => run(() => sb.rpc('cancelar_pedido', { pedido_id: id }), `${p.folio} cancelado`));
    }
  }

  /* ---------- formulario ---------- */
  function syncForm() {
    const percent = $('cd-tipo').value === 'porcentaje';
    $('cd-valor-label').textContent = percent ? 'Porcentaje *' : 'Pesos *';
    $('cd-valor').max = percent ? 100 : 100000;
    $('cd-valor').placeholder = percent ? '10' : '100';
    $('cd-aplica-help').textContent = APLICA[$('cd-aplica').value][1];
  }

  function openModal(c = null) {
    editando = c;
    $('cd-form').reset();
    $('cd-form-error').hidden = true;
    $('cd-modal-title').innerHTML = c ? 'Editar <em>código</em>' : 'Nuevo <em>código</em>';
    const locked = Boolean(c && Number(c.pedidos));
    $('cd-codigo').disabled = locked;
    $('cd-codigo-help').textContent = locked
      ? 'Ya tiene pedidos, por eso no se puede cambiar.' : 'Letras, números, guion o guion bajo. Por ejemplo, MARIA10.';
    if (c) {
      for (const key of ['codigo', 'influencer', 'tipo', 'aplica', 'limite', 'inicia', 'termina']) $('cd-' + key).value = c[key] ?? '';
      $('cd-valor').value = Number(c.valor);
      $('cd-minimo').value = c.minimo ? Number(c.minimo) : '';
      $('cd-activo').value = String(c.activo);
    }
    syncForm();
    $('cd-modal').classList.add('open');
    $(locked ? 'cd-influencer' : 'cd-codigo').focus();
  }

  function closeModal() { $('cd-modal').classList.remove('open'); editando = null; }

  async function saveCode(event) {
    event.preventDefault();
    const value = id => $('cd-' + id).value.trim();
    const row = {
      codigo: value('codigo').toUpperCase(),
      influencer: value('influencer'),
      tipo: value('tipo'),
      valor: Number(value('valor')),
      aplica: value('aplica'),
      limite: value('limite') ? Number(value('limite')) : null,
      inicia: value('inicia') || null,
      termina: value('termina') || null,
      minimo: value('minimo') ? Number(value('minimo')) : null,
      activo: value('activo') === 'true'
    };
    const wrong =
      !/^[A-Z0-9_-]{3,24}$/.test(row.codigo) ? 'El código lleva de 3 a 24 letras, números o guiones, sin espacios ni acentos.'
      : !row.influencer ? 'Falta el nombre del influencer.'
      : row.tipo === 'porcentaje' && !(row.valor >= 1 && row.valor <= 100) ? 'El porcentaje va de 1 a 100.'
      : row.tipo === 'fijo' && !(row.valor > 0 && row.valor <= 100000) ? 'Escribe cuántos pesos descuenta.'
      : row.limite !== null && !(Number.isInteger(row.limite) && row.limite > 0) ? 'El límite de canjes es un número entero.'
      : row.minimo !== null && !(row.minimo > 0) ? 'La compra mínima debe ser mayor a cero.'
      : row.inicia && row.termina && row.termina < row.inicia ? 'La fecha límite es antes de la fecha de inicio.' : '';
    const fail = text => { $('cd-form-error').textContent = text; $('cd-form-error').hidden = false; };
    if (wrong) return fail(wrong);

    const submit = $('cd-save');
    submit.disabled = true;
    try {
      const { error } = editando
        ? await sb.from('codigos').update(row).eq('id', editando.id)
        : await sb.from('codigos').insert(row);
      if (error) throw error;
      toast('check_circle', `${row.codigo} guardado`);
      closeModal();
      refresh();
    } catch (error) {
      console.error('[Intensity] Códigos:', error);
      fail(explica(error));
    } finally {
      submit.disabled = false;
    }
  }

  /* ---------- montaje ---------- */
  $('panel-codigos').addEventListener('click', onClick);
  $('cd-new').addEventListener('click', () => openModal());
  $('cd-retry').addEventListener('click', refresh);
  $('cd-reload').addEventListener('click', refresh);
  $('cd-form').addEventListener('submit', saveCode);
  $('cd-tipo').addEventListener('change', syncForm);
  $('cd-aplica').addEventListener('change', syncForm);
  document.querySelectorAll('#cd-modal [data-close]').forEach(b => b.addEventListener('click', closeModal));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('cd-modal').classList.contains('open')) closeModal();
  });
  document.querySelectorAll('[data-pf]').forEach(chip => chip.addEventListener('click', () => { filtro = chip.dataset.pf; paint(); }));

  return { refresh };
})();
