/* The Favourite music page: one record at a time, arrows to change record, and play controls
   (back a song, rewind, pause, fast forward, skip). The record keeps spinning while its song plays
   and stops when the song ends or is paused. It uses the site's music player to make the sound. */
(function(){
  if (window.KJFavInit) { window.KJFavInit(); return; }

  var hasFile = {}, idx = 0, timer = null, SEEK = 10;

  function stage(){ return document.querySelector('.fav-stage'); }
  function slides(){ var s = stage(); return s ? Array.prototype.slice.call(s.querySelectorAll('.fav[data-track]')) : []; }
  function player(){ return window.KJPlayer; }
  function state(){ return player() && player().state ? player().state() : {}; }
  function fmt(s){ s = Math.max(0, s || 0); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
  function id(card){ return card.getAttribute('data-track'); }
  function slug(card){ return card.getAttribute('data-slug') || ''; }
  function ok(card){ return !!hasFile[card.getAttribute('data-src')]; }

  function show(i){
    var list = slides(); if (!list.length) return;
    idx = (i + list.length) % list.length;
    list.forEach(function(card, n){ card.classList.toggle('current', n === idx); });
    if (location.pathname === '/favourites' && slug(list[idx]) && history.replaceState) {
      try { history.replaceState(history.state, '', '/favourites?record=' + slug(list[idx])); } catch (e) {}
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-fav^="dot:"]'), function(d){
      var on = Number(d.getAttribute('data-fav').slice(4)) === idx;
      d.classList.toggle('on', on); d.setAttribute('aria-current', on ? 'true' : 'false');
    });
    sync();
  }

  function sync(){
    var list = slides(); if (!list.length) return;
    var st = state();
    list.forEach(function(card){
      var good = ok(card);
      card.classList.toggle('has-audio', good);
      card.classList.toggle('is-playing', good && st.cur === id(card) && !!st.playing);
    });
    var card = list[idx], playingThis = card.classList.contains('is-playing');
    var controls = document.querySelector('.fav-controls');
    if (controls) {
      controls.classList.toggle('no-audio', !ok(card));
      controls.classList.toggle('on-air', playingThis);
      var pb = controls.querySelector('[data-fav="play"]');
      pb.setAttribute('aria-label', playingThis ? 'Pause' : 'Play');
    }
    var note = document.querySelector('.fav-status');
    if (note) note.textContent = ok(card) ? '' : 'The song for this record has not been added yet.';
  }

  function tick(){
    var list = slides(); if (!list.length) { clearInterval(timer); timer = null; return; }
    var st = state(), card = list[idx], mine = st.cur === id(card);
    var t = mine ? st.t : 0, d = mine ? st.d : 0;
    var fill = document.querySelector('.fav-fill'), a = document.querySelector('.fav-time-a'), b = document.querySelector('.fav-time-b');
    if (fill) fill.style.width = (d ? Math.min(100, t / d * 100) : 0) + '%';
    if (a) a.textContent = fmt(t);
    if (b) b.textContent = fmt(d);
  }

  /* change record: while music is playing, the next record that has a song starts straight away */
  function move(delta){
    var list = slides(); if (!list.length) return;
    var wasPlaying = !!state().playing;
    var target = idx;
    for (var n = 1; n <= list.length; n++) {
      var cand = (idx + delta * n + list.length * n) % list.length;
      if (!wasPlaying || ok(list[cand])) { target = cand; break; }
    }
    show(target);
    if (wasPlaying && ok(list[target]) && player()) player().start(id(list[target]));
  }

  function playPause(){
    var list = slides(), card = list[idx];
    if (!card || !ok(card) || !player()) return;
    if (state().cur === id(card)) player().toggle(); else player().start(id(card));
  }

  function seekBy(sec){
    var card = slides()[idx];
    if (card && ok(card) && player() && state().cur === id(card)) player().seekBy(sec);
  }

  function init(){
    var list = slides();
    if (!list.length) { if (timer) { clearInterval(timer); timer = null; } return; }
    list.forEach(function(card){
      var src = card.getAttribute('data-src');
      if (!src || src in hasFile || !window.fetch) return;
      hasFile[src] = false;
      fetch(src, { method: 'HEAD' }).then(function(r){ hasFile[src] = r.ok; sync(); }).catch(function(){});
    });
    var st = state(), start = 0, want = new URLSearchParams(location.search).get('record'), found = false;
    list.forEach(function(card, n){ if (want && slug(card) === want) { start = n; found = true; } });
    if (!found) list.forEach(function(card, n){ if (id(card) === st.cur) start = n; });
    show(start);
    if (!timer) timer = setInterval(tick, 300);
    tick();
  }
  window.KJFavInit = init;

  document.addEventListener('click', function(e){
    var el = e.target.closest && e.target.closest('[data-fav], .fav-stage .vinyl');
    if (!el || !stage()) return;
    var a = el.getAttribute('data-fav');
    if (!a) { playPause(); return; }
    if (a === 'prev') move(-1);
    else if (a === 'next') move(1);
    else if (a === 'play') playPause();
    else if (a === 'rew') seekBy(-SEEK);
    else if (a === 'ff') seekBy(SEEK);
    else if (a.indexOf('dot:') === 0) show(Number(a.slice(4)));
  });
  document.addEventListener('keydown', function(e){
    if (!stage() || e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') move(-1); else if (e.key === 'ArrowRight') move(1);
  });
  window.addEventListener('kjplayer', function(){
    if (!stage()) return;
    var st = state(), list = slides();
    list.forEach(function(card, n){ if (st.playing && id(card) === st.cur && n !== idx) show(n); });
    sync();
  });
  window.addEventListener('kjpagechange', init);
  init();
})();
