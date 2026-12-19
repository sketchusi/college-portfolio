/* Moves between pages of this site without reloading, so the music player keeps playing.
   A click on an ordinary link to another page of the site fetches that page and swaps it in.
   Anything unusual (other sites, files, new tabs, a page that fails to load) falls back to a normal page load. */
(function(){
  if (!window.fetch || !window.DOMParser || !history.pushState) return;
  if (window.KJNav) return;
  window.KJNav = true;

  var FILE = /\.(mp3|wav|m4a|ogg|flac|jpe?g|png|gif|webp|svg|pdf|zip|css|js|json|txt)$/i;
  var busy = false, shown = location.pathname + location.search, loaded = {};
  Array.prototype.forEach.call(document.querySelectorAll('script[src]'), function(s){ loaded[pathOf(s.getAttribute('src'))] = true; });

  function samePage(u){ return u.pathname === location.pathname && u.search === location.search; }
  function pathOf(src){ try { return new URL(src, location.href).pathname; } catch (e) { return src; } }

  function hardGo(url){ location.href = url; }

  function load(url, push, scrollY, prev){
    if (busy) return;
    busy = true;
    fetch(url, { credentials: 'same-origin' }).then(function(r){
      var type = r.headers.get('content-type') || '';
      if (!r.ok || type.indexOf('text/html') < 0) throw new Error('not a page');
      return r.text();
    }).then(function(html){
      var doc = new DOMParser().parseFromString(html, 'text/html');
      if (doc.querySelector('meta[http-equiv="refresh"]')) throw new Error('redirect page');
      if (push) {
        history.replaceState(Object.assign({}, history.state, { y: window.pageYOffset }), '');
        history.pushState(prev ? { y: 0, prev: prev } : { y: 0 }, '', url);
      }
      try { swap(doc); } catch (err) { if (window.console) console.error('Page swap failed', err); }
      shown = location.pathname + location.search;
      var hash = new URL(url, location.href).hash;
      var target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (target) target.scrollIntoView(); else window.scrollTo(0, scrollY || 0);
      busy = false;
    }).catch(function(){
      busy = false;
      hardGo(url);
    });
  }

  function swap(doc){
    document.title = doc.title;
    document.documentElement.lang = doc.documentElement.lang || 'en';

    /* styles: drop this page's own <style> blocks (not the player's), add the new page's */
    Array.prototype.forEach.call(document.head.querySelectorAll('style:not(#kjp-style)'), function(s){ s.remove(); });
    Array.prototype.forEach.call(doc.head.querySelectorAll('style'), function(s){ document.head.appendChild(s.cloneNode(true)); });
    var have = {};
    Array.prototype.forEach.call(document.head.querySelectorAll('link[rel="stylesheet"]'), function(l){ have[l.getAttribute('href')] = true; });
    Array.prototype.forEach.call(doc.head.querySelectorAll('link[rel="stylesheet"]'), function(l){
      var h = l.getAttribute('href');
      if (!have[h]) {
        /* a new version of a stylesheet already loaded replaces the old link */
        var old = Array.prototype.filter.call(document.head.querySelectorAll('link[rel="stylesheet"]'), function(x){ return pathOf(x.getAttribute('href')) === pathOf(h); })[0];
        var n = l.cloneNode(true);
        if (old) old.parentNode.replaceChild(n, old); else document.head.appendChild(n);
      }
    });

    /* body: keep the music player, replace everything else */
    var keep = Array.prototype.filter.call(document.body.children, function(el){ return el.classList.contains('kjp') || el.classList.contains('kjp-video'); });
    Array.prototype.slice.call(document.body.children).forEach(function(el){ if (keep.indexOf(el) < 0) el.remove(); });
    Array.prototype.forEach.call(doc.body.attributes, function(a){ document.body.setAttribute(a.name, a.value); });

    var scripts = [];
    Array.prototype.slice.call(doc.body.childNodes).forEach(function(node){
      if (node.nodeType === 1 && node.tagName === 'SCRIPT') { scripts.push(node); return; }
      document.body.insertBefore(document.importNode(node, true), keep[0] || null);
    });
    /* scripts inside the page body run again for the new page; shared files already loaded are skipped */
    scripts.forEach(function(old){
      var src = old.getAttribute('src');
      if (src && loaded[pathOf(src)]) return;
      if (src) loaded[pathOf(src)] = true;
      var s = document.createElement('script');
      if (src) s.src = src; else s.textContent = old.textContent;
      document.body.appendChild(s);
    });

    if (window.KJSettings) window.KJSettings.apply(window.KJSettings.load());
    if (window.KJPlayer) window.KJPlayer.refresh();
    window.dispatchEvent(new Event('kjpagechange'));
  }

  document.addEventListener('click', function(e){
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download')) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (err) { return; }
    if (u.origin !== location.origin) return;
    if (FILE.test(u.pathname)) return;
    var onSettings = location.pathname === '/settings', toSettings = u.pathname === '/settings';
    if (onSettings && toSettings) { /* the cog (or Settings link) again: go back to where I was */
      e.preventDefault();
      if (history.state && history.state.prev) history.back(); else load('/', true);
      return;
    }
    if (samePage(u)) {
      if (u.hash) return; /* #links on the same page: the browser scrolls */
      e.preventDefault(); /* the page I am already on: no reload, just back to the top */
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    e.preventDefault();
    load(u.pathname + u.search + u.hash, true, 0, toSettings ? location.pathname + location.search + location.hash : null);
  });

  window.addEventListener('popstate', function(e){
    if (location.pathname + location.search === shown) return; /* only the #part changed: the browser scrolls */
    load(location.pathname + location.search + location.hash, false, e.state && e.state.y);
  });

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
})();
