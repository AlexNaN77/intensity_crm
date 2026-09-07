/* Navigation presentation only. The original switchTab owns panel rendering.
 * No storage, API requests, replacement routes, or duplicate click handlers.
 */
(function (window, document) {
  'use strict';
  const nav = document.getElementById('crm-navigation');
  if (!nav) return;
  const track = nav.querySelector('.cn-track');
  const tabs = [...track.querySelectorAll('.tab-btn')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = tabs.find(tab => tab.classList.contains('active')) || tabs[0];

  tabs.forEach(tab => {
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    if (panel) {
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
    }
  });

  function reveal(tab, animate) {
    if (track.scrollWidth <= track.clientWidth) return;
    const rail = track.getBoundingClientRect();
    const button = tab.getBoundingClientRect();
    if (button.left >= rail.left + 5 && button.right <= rail.right - 5) return;
    const left = track.scrollLeft + button.left - rail.left - (track.clientWidth - button.width) / 2;
    track.scrollTo({ left, behavior: animate && !reducedMotion.matches ? 'smooth' : 'instant' });
  }

  function sync(tabId, options = {}) {
    const selected = tabs.find(tab => tab.dataset.tab === tabId);
    if (!selected) return;
    current = selected;
    tabs.forEach(tab => {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    if (options.reveal !== false) reveal(selected, options.animate !== false);
  }

  track.addEventListener('keydown', event => {
    const origin = event.target.closest('.tab-btn');
    if (!origin || !tabs.includes(origin) || event.altKey || event.ctrlKey || event.metaKey) return;
    const index = tabs.indexOf(origin);
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    // Reuse the existing click -> switchTab path; keyboard and pointer stay equal.
    tabs[next].click();
    tabs[next].focus({ preventScroll: true });
  });

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => reveal(current, false)).observe(track);
  } else {
    window.addEventListener('resize', () => reveal(current, false), { passive: true });
  }
  window.IntensityNav = { sync };
  sync(current.dataset.tab, { reveal: false });
})(window, document);
