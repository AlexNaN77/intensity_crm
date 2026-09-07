/* INTENSITY · render bookkeeping only. No data persistence or auth here.
 * Existing panels and entry animations stay intact. A data write invalidates
 * cached renders; a hidden panel is rebuilt on its next visible visit.
 */
(function (window, document) {
  'use strict';
  let revision = 0;
  const rendered = new Map();
  const panels = new Map();

  function isVisible(tab) {
    let panel = panels.get(tab);
    if (!panel) {
      panel = document.getElementById('panel-' + tab);
      if (panel) panels.set(tab, panel);
    }
    // No geometry reads: this must not trigger synchronous layout.
    return !!panel && panel.classList.contains('active');
  }

  function shouldRender(key, tab, context = '') {
    if (!isVisible(tab)) return false;
    const signature = revision + '|' + context;
    if (rendered.get(key) === signature) return false;
    rendered.set(key, signature);
    return true;
  }

  window.IntensityRender = {
    isVisible,
    shouldRender,
    invalidate() { revision++; },
    // Public only for frontend regression tests and diagnostics.
    get revision() { return revision; }
  };
})(window, document);
