/* Suspend only decorative infinite motion well outside the viewport.
   No scroll listener, per-frame JS, layout reads, or device/browser sniffing.
   Visible animations, hover states and entry animations keep their CSS. */
(function (document) {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    if (!('IntersectionObserver' in window)) return;
    const nearby = new Map();
    function update(node) {
      node.toggleAttribute('data-motion-idle', document.hidden || !nearby.get(node));
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        nearby.set(entry.target, entry.isIntersecting);
        update(entry.target);
      });
    }, { rootMargin: '240px 0px' });
    document.querySelectorAll('#sales-calendar, #business-status .bs-card').forEach(node => {
      nearby.set(node, true);
      observer.observe(node);
    });
    document.addEventListener('visibilitychange', () => nearby.forEach((value, node) => update(node)));
  });
})(document);
