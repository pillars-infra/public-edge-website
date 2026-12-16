// Runs synchronously in <head>: paint the stored theme first, then register this
// open-source project with the shared RE8CH navigator before it renders.
(function () {
  var root = document.documentElement;
  var stored = null;
  try { stored = localStorage.getItem('re8ch-product-theme'); } catch (error) { stored = null; }
  var explicit = stored === 'light' || stored === 'dark';
  var system = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  var resolve = function () { return explicit ? stored : (system && system.matches ? 'dark' : 'light'); };
  root.dataset.theme = resolve();

  // The shared navigator owns the theme control, but its "auto" follows the
  // clock. Until the reader picks a theme, hand it the system preference just
  // before it upgrades (deferred scripts run after readyState "interactive"),
  // and follow later system changes.
  var follow = function () {
    var nav = document.querySelector('re8ch-navigator');
    var theme = resolve();
    if (!nav) { root.dataset.theme = theme; return; }
    if (typeof nav.applyTheme === 'function') nav.applyTheme(theme, false);
    else nav.setAttribute('theme', theme);
  };
  document.addEventListener('readystatechange', function () { if (document.readyState === 'interactive') follow(); });
  if (system && !explicit) {
    var onChange = function () {
      try { if (/^(light|dark)$/.test(localStorage.getItem('re8ch-product-theme') || '')) return; } catch (error) { /* storage blocked */ }
      follow();
    };
    if (system.addEventListener) system.addEventListener('change', onChange); else if (system.addListener) system.addListener(onChange);
  }

  var script = document.currentScript;
  var site = root.dataset.site;
  var products = {
    advfab: { label: 'AdvFab', color: '#0d9488' },
    'public-edge': { label: 'Public Edge', color: '#e0700b' },
    'among-clusters': { label: 'Among Clusters', color: '#6d5dfc' }
  };
  var product = products[site];
  if (!product || !script) return;
  var siteRoot = new URL('./', script.src);
  product.icon = 'https://brand-assets.re8ch.com/PRODUCTS/' + site + '/SVG/icon-light.svg';
  product.href = siteRoot.href;
  var config = window.RE8CH_NAVIGATOR_CONFIG = window.RE8CH_NAVIGATOR_CONFIG || {};
  config.products = config.products || {};
  config.products[site] = product;
})();

// Match the favicon and inline product marks to the navigator's resolved theme.
(function () {
  function syncMarks() {
    var mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    document.querySelectorAll('link[rel="icon"], img[src*="/PRODUCTS/"]').forEach(function (el) {
      var prop = el.tagName === 'IMG' ? 'src' : 'href';
      var next = el[prop].replace(/(PRODUCTS\/(?:among-clusters|advfab|public-edge|bifurcate)\/SVG\/)icon(?:-light|-dark)?\.svg/, '$1icon-' + mode + '.svg');
      if (el[prop] !== next) el[prop] = next;
    });
  }
  document.addEventListener('DOMContentLoaded', syncMarks);
  window.addEventListener('re8ch-theme-change', syncMarks);
})();
