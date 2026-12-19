/* Site settings, saved in this browser only. Runs on every page so the choices apply everywhere. */
(function(){
  var KEY = 'kj-settings';
  var defaults = { size: 100, theme: 'light', contrast: 'off', font: 'default', spacing: 'default', motion: 'on', links: 'default', player: 'on', pos: 'right' };
  var dark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function load(){
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
    var out = {};
    Object.keys(defaults).forEach(function(k){ out[k] = (s[k] !== undefined && s[k] !== null && s[k] !== '') ? s[k] : defaults[k]; });
    return out;
  }
  function save(s){ try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  function readableFont(on){
    if (on && !document.getElementById('kj-lexend')) {
      var l = document.createElement('link');
      l.id = 'kj-lexend'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600&display=swap';
      document.head.appendChild(l);
    }
  }

  function apply(s){
    var r = document.documentElement, c = r.classList;
    r.style.fontSize = s.size + '%';
    var isDark = s.theme === 'dark' || (s.theme === 'auto' && dark && dark.matches);
    c.toggle('theme-dark', !!isDark);
    c.toggle('contrast-high', s.contrast === 'on');
    c.toggle('font-readable', s.font === 'readable');
    c.toggle('spacing-roomy', s.spacing === 'roomy');
    c.toggle('spacing-compact', s.spacing === 'compact');
    c.toggle('no-motion', s.motion === 'off');
    c.toggle('underline-links', s.links === 'underline');
    c.toggle('player-left', s.pos === 'left');
    readableFont(s.font === 'readable');
  }

  window.KJSettings = { load: load, save: save, apply: apply, defaults: defaults };
  apply(load());
  /* "match my device" follows the device when it switches between light and dark */
  if (dark && dark.addEventListener) dark.addEventListener('change', function(){ apply(load()); });
})();
