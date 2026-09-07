/* INTENSITY / OBJECTIVES. Pure rendering + delegated UI actions.
   No storage, network, timers or changes to sales-linked accounting. */
(function (window, document) {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const money = value => '$' + number(value).toLocaleString('es-MX', {maximumFractionDigits:2});
  function percent(goal) {
    const target = number(goal.target), current = number(goal.current);
    if (target <= 0) return 0;
    if (current >= target) return 100;
    return Math.max(0, Math.min(99, Math.round(current / target * 100)));
  }
  function photo(value) {
    return typeof value === 'string' && /^(https?:\/\/|blob:|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(value) ? value : '';
  }
  function card(goal, index = 0, formatter = money) {
    const pct = percent(goal), done = pct === 100, linked = goal.type === 'money' && !!goal.linkSales;
    const fmt = value => escape(formatter(number(value)));
    const image = goal.type === 'item' ? photo(goal.photo) : '';
    const name = escape(goal.name), id = escape(goal.id);
    const largeAmounts = Math.max(String(formatter(number(goal.current))).length, String(formatter(number(goal.target))).length) > 12;
    return `<article class="sg-goal ${done?'is-done':''} ${linked?'is-linked':''} ${largeAmounts?'has-large-amounts':''}" style="--sg-progress:${pct}%;--sg-delay:${Math.min(index,6)*55}ms">
      <header class="sg-card-head"><span class="sg-serial">META / ${String(index+1).padStart(2,'0')}</span><span class="sg-kind">${goal.type==='money'?'DINERO':'OBJETO'} <span aria-hidden="true">${goal.type==='money'?'↗':'◇'}</span></span></header>
      <div class="sg-card-title">${image?`<img class="sg-photo" src="${escape(image)}" alt="" loading="lazy" decoding="async">`:''}<div><h3>${name}</h3>${goal.desc?`<p>${escape(goal.desc)}</p>`:''}</div></div>
      <div class="sg-progress-reading"><p class="sg-percentage">${pct}<span>%</span></p><p class="sg-progress-note">${done?'Meta<br><em>cumplida.</em>':'Hasta<br><em>ahora.</em>'}</p><span class="sg-target-mark" aria-hidden="true"><span></span></span></div>
      <div class="sg-ruler" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${escape('Progreso de '+goal.name)}" aria-valuetext="${escape(formatter(number(goal.current))+' de '+formatter(number(goal.target)))}"><span></span></div>
      <div class="sg-scale" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
      <dl class="sg-amounts"><div><dt>Acumulado</dt><dd>${fmt(goal.current)}</dd></div><div><dt>Objetivo</dt><dd>${fmt(goal.target)}</dd></div></dl>
      <div class="sg-remaining"><span>${done?'Completada':'Por completar'}</span><strong>${done?'✓':fmt(Math.max(0,number(goal.target)-number(goal.current)))}</strong></div>
      <footer class="sg-card-foot"><p class="sg-mode"><span aria-hidden="true">${linked?'↻':'+'}</span>${linked?'Vinculada a ganancias':'Registro manual'}</p><div class="sg-actions">${!linked?`<button type="button" class="sg-add" data-goal-action="progress" data-goal-id="${id}" aria-label="${escape('Sumar progreso a '+goal.name)}">+ Sumar</button>`:''}<button type="button" class="sg-edit" data-goal-action="edit" data-goal-id="${id}" aria-label="${escape('Editar '+goal.name)}">Editar <span aria-hidden="true">↗</span></button><button type="button" class="sg-delete" data-goal-action="delete" data-goal-id="${id}" aria-label="${escape('Borrar '+goal.name)}"><svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true"><path d="M3 5h14M7 5V3h6v2M5 5l1 12h8l1-12M8 8v6m4-6v6" stroke="currentColor" stroke-width="1.2"/></svg></button></div></footer>
    </article>`;
  }
  function overview(goals, id) {
    const root = document.getElementById(id);
    if (!root) return;
    const done = goals.filter(g => percent(g) === 100).length;
    const linked = goals.filter(g => g.type === 'money' && g.linkSales).length;
    root.innerHTML = `<p><strong>${goals.length-done}</strong><span>en progreso</span></p><p><strong>${done}</strong><span>cumplidas</span></p><p><strong>${linked}</strong><span>vinculadas a ganancias</span></p><span class="sg-overview-note">Cada meta lleva<br>su propia cuenta.</span>`;
  }
  function empty() {
    return '<div class="sg-empty"><span class="sg-empty-symbol" aria-hidden="true">↗</span><div><p class="sg-serial">TU PRÓXIMA META</p><h3>¿Qué sigue?</h3><p>Elige una cantidad o algo que quieras comprar.</p><button type="button" class="sg-new" data-goal-action="new">+ Crear mi primera meta</button></div></div>';
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-goal-action]');
    if (!button) return;
    const actions = {new:'openGoalModal',edit:'openGoalModal',progress:'openProgModal',delete:'deleteGoal'};
    const callback = window[actions[button.dataset.goalAction]];
    if (typeof callback === 'function') callback(button.dataset.goalAction === 'new' ? undefined : button.dataset.goalId);
  });
  window.IntensityGoals = {card, percent, overview, empty};
})(window, document);
