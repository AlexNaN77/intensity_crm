/* INTENSITY / ATELIER. Presentation only; no sales, storage, auth or APIs.
   Production update() is called by the CRM's EXISTING clock. No new interval.
   Standalone previews call the same public update(date) with their fixture clock. */
(function (window, document) {
  'use strict';
  const root = document.getElementById('sales-workshop');
  if (!root) return;
  const periods = [
    { id:'madrugada', start:0, end:5, label:'Madrugada', greeting:'A TU RITMO,', note:'Las buenas ideas también saben descansar.' },
    { id:'amanecer', start:5, end:7, label:'Amanecer', greeting:'BUEN DÍA,', note:'Un café, una idea y todo por crear.' },
    { id:'manana', start:7, end:12, label:'Mañana', greeting:'BUEN DÍA,', note:'Vamos a darle forma a lo que sigue.' },
    { id:'mediodia', start:12, end:15, label:'Mediodía', greeting:'HOLA,', note:'Cada día cuenta. Hoy también.' },
    { id:'tarde', start:15, end:18, label:'Tarde', greeting:'BUENA TARDE,', note:'Tu siguiente idea empieza en este taller.' },
    { id:'atardecer', start:18, end:20, label:'Atardecer', greeting:'HOLA,', note:'Luz de última hora. Ideas para mañana.' },
    { id:'noche', start:20, end:24, label:'Noche', greeting:'BUENA NOCHE,', note:'Baja el ruido. Este pequeño taller es tuyo.' }
  ];
  const greeting = root.querySelector('.sw-salutation');
  const note = root.querySelector('#sw-greeting-note');
  const periodLabel = root.querySelector('#sw-period-label');
  const pause = root.querySelector('.sw-pause');
  const cat = root.querySelector('.sw-cat-button');
  const machine = root.querySelector('.sw-machine-button');
  const message = root.querySelector('#sw-secret-message');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastPeriod = '';
  let manualPause = false;
  let nearby = true;
  let messageTimer = null;
  function periodForHour(hour) {
    return periods.find(period => hour >= period.start && hour < period.end) || periods[0];
  }
  function update(date = new Date()) {
    if (!date || typeof date.getTime !== 'function' || !Number.isFinite(date.getTime())) return;
    const period = periodForHour(date.getHours());
    if (period.id === lastPeriod) return;
    root.dataset.period = period.id;
    greeting.textContent = period.greeting;
    note.textContent = period.note;
    periodLabel.textContent = period.label;
    root.querySelectorAll('.sw-phase-dial i').forEach((mark, index) => {
      mark.classList.toggle('is-current', index === periods.indexOf(period));
    });
    periodLabel.title = 'Hora local del dispositivo · ' + String(period.start).padStart(2,'0') + ':00–' + String(period.end).padStart(2,'0') + ':00. No representa clima real.';
    lastPeriod = period.id;
  }
  function syncMotion() {
    const paused = manualPause || reducedMotion.matches;
    root.toggleAttribute('data-paused', paused);
    root.toggleAttribute('data-idle', document.hidden || !nearby);
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-disabled', String(reducedMotion.matches));
    pause.setAttribute('aria-label', reducedMotion.matches ? 'Animación detenida por tu preferencia de movimiento reducido' : paused ? 'Reanudar animación del taller' : 'Pausar animación del taller');
    pause.querySelector('.sw-pause-label').textContent = reducedMotion.matches ? 'Sin movimiento' : paused ? 'Reanudar' : 'Pausar';
    pause.firstElementChild.textContent = paused ? '▷' : 'Ⅱ';
  }
  function say(text) {
    window.clearTimeout(messageTimer);
    message.textContent = text;
    messageTimer = window.setTimeout(() => { message.textContent = ''; }, 5500);
  }
  pause.addEventListener('click', () => {
    if (reducedMotion.matches) return;
    manualPause = !manualPause;
    syncMotion();
  });
  cat.addEventListener('click', () => {
    const awake = !root.hasAttribute('data-cat-awake');
    root.toggleAttribute('data-cat-awake', awake);
    cat.setAttribute('aria-pressed', String(awake));
    say(awake ? 'Miau, Alejandro. Control de calidad: siesta aprobada. ✳' : 'El supervisor vuelve a su siesta. Todo bajo control.');
  });
  machine.addEventListener('click', () => {
    const heart = !root.hasAttribute('data-secret-heart');
    root.toggleAttribute('data-secret-heart', heart);
    machine.setAttribute('aria-pressed', String(heart));
    say(heart ? 'Puntada secreta descubierta. Hecho con intensidad. ♥' : 'El secreto queda entre tú y el taller.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.clearTimeout(messageTimer);
      message.textContent = '';
    } else update();
    syncMotion();
  });
  window.addEventListener('pageshow', () => { update(); syncMotion(); });
  reducedMotion.addEventListener?.('change', syncMotion);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      nearby = entries[0].isIntersecting;
      // Only decorative motion pauses offscreen. No layout reads or scroll handler.
      root.toggleAttribute('data-idle', document.hidden || !nearby);
    }, { rootMargin:'120px 0px' }).observe(root);
  }
  window.IntensityWorkshop = { update, periodForHour, periods: periods.map(period => ({...period})) };
  update();
  syncMotion();
})(window, document);
