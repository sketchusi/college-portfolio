/* Music player bar at the bottom of every page.
   - Pages choose what plays with <body data-player="home"> (every project + favourites) or data-player="project:bhm".
   - An element with data-track="<track key>" switches the music to that track when it scrolls into view,
     but only after the visitor has pressed play (browsers block sound that starts by itself).
   - YouTube tracks play in YouTube's own embedded player, shown above the bar while one is playing. */
(function(){
  var cfg = window.KJ_PLAYLIST;
  if (!cfg) return;
  var S = window.KJSettings ? window.KJSettings.load() : {};
  if (S.player === 'off') return;

  /* what plays depends on the page: <body data-player="..."> is read again every time the page changes */
  function ctx(){ return document.body.getAttribute('data-player') || 'home'; }
  function pool(){
    var ids = [], c = ctx();
    function add(id){ if (cfg.tracks[id] && ids.indexOf(id) < 0) ids.push(id); }
    if (c === 'favourites') {
      (cfg.favourites || []).forEach(add);
    } else if (c.indexOf('project:') === 0) {
      var p = cfg.projects[c.slice(8)];
      (p ? p.tracks : []).forEach(add);
    } else {
      Object.keys(cfg.projects).forEach(function(k){ cfg.projects[k].tracks.forEach(add); });
      (cfg.favourites || []).forEach(add);
    }
    return ids;
  }
  var songs = [], avail = {}, bag = [], bagReady = false;

  /* ---------- markup and styles ---------- */
  var css = [
    '.kjp{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:80;width:min(640px,calc(100vw - 32px));height:64px;display:flex;align-items:center;gap:14px;padding:0 24px 0 12px;background:#2b1a10;border:1px solid rgba(242,228,204,.18);border-radius:999px;box-shadow:0 6px 24px rgba(0,0,0,.4),0 0 0 2px rgba(194,81,31,.55);color:#f2e4cc;font-family:Roboto,Arial,sans-serif;}',
    '.kjp-ctl{display:flex;align-items:center;gap:2px;flex-shrink:0;}',
    '.kjp-info{flex:1 1 0;min-width:0;line-height:1.3;}',
    '.kjp-title{display:block;font-size:.88rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.kjp-sub{display:block;font-size:.74rem;color:#d8bd9c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.kjp button{width:32px;height:32px;border:none;border-radius:50%;background:transparent;color:#f2e4cc;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;}',
    '.kjp button:hover{color:#fff;background:rgba(242,228,204,.12);}',
    '.kjp button.kjp-play{background:#c2511f;color:#fff;width:40px;height:40px;}',
    '.kjp button.kjp-play:hover{background:#8a3416;}',
    '.kjp svg{width:15px;height:15px;fill:currentColor;}',
    '.kjp-prog{flex:1.3 1 0;display:flex;align-items:center;gap:8px;font-size:.7rem;color:#d8bd9c;font-variant-numeric:tabular-nums;}',
    '.kjp-bar{flex:1;height:5px;border-radius:999px;background:rgba(242,228,204,.2);position:relative;cursor:pointer;}',
    '.kjp-fill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:999px;background:#c2511f;}',
    '.kjp-vol{width:72px;flex-shrink:0;accent-color:#c2511f;}',
    '.kjp-video{position:fixed;right:16px;bottom:calc(96px + env(safe-area-inset-bottom,0px));width:290px;height:200px;z-index:79;background:#000;box-shadow:0 6px 24px rgba(0,0,0,.45);display:none;}',
    '.kjp-video.on{display:block;}',
    '.kjp-video iframe{width:100%;height:100%;border:0;}',
    '@media (max-width:640px){.kjp{right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));width:calc(100vw - 20px);gap:10px;padding-right:18px;}.kjp-prog span,.kjp-vol{display:none;}.kjp-video{right:10px;bottom:calc(86px + env(safe-area-inset-bottom,0px));}}'
  ].join('\n');
  var style = document.createElement('style'); style.id = 'kjp-style'; style.textContent = css; document.head.appendChild(style);

  var ICON = {
    play:  '<svg viewBox="0 0 16 16"><path d="M4 1.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 16 16"><rect x="2.5" y="1.5" width="4" height="13"/><rect x="9.5" y="1.5" width="4" height="13"/></svg>',
    next:  '<svg viewBox="0 0 16 16"><path d="M2 2l9 6-9 6z"/><rect x="12" y="2" width="2.5" height="12"/></svg>',
    prev:  '<svg viewBox="0 0 16 16"><path d="M14 2l-9 6 9 6z"/><rect x="1.5" y="2" width="2.5" height="12"/></svg>'
  };

  var root = document.createElement('div');
  root.innerHTML =
    '<div class="kjp-video" id="kjpVideo"><div id="kjpYT"></div></div>' +
    '<div class="kjp" role="region" aria-label="Music player">' +
      '<div class="kjp-ctl">' +
        '<button type="button" id="kjpPrev" aria-label="Previous song">' + ICON.prev + '</button>' +
        '<button type="button" class="kjp-play" id="kjpPlay" aria-label="Play">' + ICON.play + '</button>' +
        '<button type="button" id="kjpNext" aria-label="Next song">' + ICON.next + '</button>' +
      '</div>' +
      '<div class="kjp-info"><span class="kjp-title" id="kjpTitle">Music</span><span class="kjp-sub" id="kjpSub">Press play for random songs</span></div>' +
      '<div class="kjp-prog"><span id="kjpCur">0:00</span><div class="kjp-bar" id="kjpBar"><div class="kjp-fill" id="kjpFill"></div></div><span id="kjpDur">0:00</span></div>' +
      '<input class="kjp-vol" id="kjpVol" type="range" min="0" max="100" value="80" aria-label="Volume">' +
    '</div>';
  while (root.firstChild) document.body.appendChild(root.firstChild);

  function $(id){ return document.getElementById(id); }
  var elTitle = $('kjpTitle'), elSub = $('kjpSub'), btnPlay = $('kjpPlay'), btnNext = $('kjpNext'), btnPrev = $('kjpPrev');
  var elFill = $('kjpFill'), elCur = $('kjpCur'), elDur = $('kjpDur'), elBar = $('kjpBar'), elVol = $('kjpVol'), elVideo = $('kjpVideo');

  /* songs whose audio file is not on the site yet are left out */
  function computeSongs(){
    songs = pool().filter(function(id){ return avail[id] !== false; });
    var show = songs.length > 0;
    document.querySelector('.kjp').style.display = show ? '' : 'none';
    if (!show) { stopAll(); setPlaying(false); elVideo.classList.remove('on'); }
  }
  function checkFiles(){
    pool().forEach(function(id){
      if (id in avail) return;
      var t = cfg.tracks[id];
      avail[id] = true;
      if (t.type !== 'file' || !window.fetch) return;
      fetch(t.src, { method: 'HEAD' }).then(function(r){ if (!r.ok) { avail[id] = false; computeSongs(); } }).catch(function(){});
    });
  }

  /* ---------- state ---------- */
  var audio = new Audio(); audio.preload = 'metadata';
  var yt = null, ytReady = false, ytLoading = false, ytQueue = [];
  var cur = null, playing = false, active = false, history = [], failures = 0, ignoreUntil = 0;

  var vol = 0.8;
  try { var v = parseFloat(localStorage.getItem('kj-volume')); if (!isNaN(v)) vol = Math.min(1, Math.max(0, v)); } catch (e) {}
  elVol.value = Math.round(vol * 100); audio.volume = vol;

  function fmt(s){ s = Math.max(0, s || 0); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
  function notify(){ try { window.dispatchEvent(new CustomEvent('kjplayer', { detail: { cur: cur, playing: playing } })); } catch (e) {} }
  function setPlaying(p){
    playing = p;
    btnPlay.innerHTML = p ? ICON.pause : ICON.play;
    btnPlay.setAttribute('aria-label', p ? 'Pause' : 'Play');
    notify();
  }
  function showInfo(id){
    var t = cfg.tracks[id];
    elTitle.textContent = t.title;
    elSub.textContent = t.artist;
  }

  /* ---------- YouTube ---------- */
  function withYT(fn){
    if (yt && ytReady) { fn(); return; }
    ytQueue.push(fn);
    if (ytLoading) return;
    ytLoading = true;
    window.onYouTubeIframeAPIReady = function(){
      yt = new YT.Player('kjpYT', {
        width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: function(){ ytReady = true; yt.setVolume(Math.round(vol * 100)); ytQueue.splice(0).forEach(function(f){ f(); }); },
          onStateChange: function(e){
            if (!cur || cfg.tracks[cur].type !== 'yt') return;
            if (e.data === 1) { failures = 0; setPlaying(true); }
            else if (e.data === 2) { setPlaying(false); }
            else if (e.data === 0) { setPlaying(false); next(); }
          },
          onError: function(e){
            if (window.console) console.warn('Music player: YouTube error', e && e.data);
            failures++;
            elSub.textContent = 'This song could not be played, skipping';
            if (failures < songs.length) setTimeout(next, 1200); else setPlaying(false);
          }
        }
      });
    };
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }

  /* ---------- playing tracks ---------- */
  function stopAll(){
    audio.pause();
    if (yt && ytReady) { try { yt.pauseVideo(); } catch (e) {} }
  }
  function start(id, noHistory){
    var t = cfg.tracks[id]; if (!t) return;
    if (!noHistory && cur && cur !== id) history.push(cur);
    cur = id; showInfo(id); active = true; notify();
    if (!bagReady) { bag = shuffled(songs.filter(function(x){ return x !== id; })); bagReady = true; }
    else { var bi = bag.indexOf(id); if (bi >= 0) bag.splice(bi, 1); }
    elFill.style.width = '0'; elCur.textContent = '0:00'; elDur.textContent = '0:00';
    if (t.type === 'file') {
      elVideo.classList.remove('on');
      if (yt && ytReady) { try { yt.pauseVideo(); } catch (e) {} }
      audio.src = t.src;
      audio.play().then(function(){ setPlaying(true); }).catch(function(){ setPlaying(false); });
    } else {
      audio.pause();
      elVideo.classList.add('on');
      withYT(function(){ yt.loadVideoById(t.id); });
    }
  }
  function shuffled(list){
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pick(exclude){
    bag = bag.filter(function(id){ return songs.indexOf(id) >= 0; });
    if (!bagReady) { bag = shuffled(songs.filter(function(id){ return id !== exclude; })); bagReady = true; }
    if (!bag.length) {
      bag = shuffled(songs);
      if (bag.length > 1 && bag[0] === exclude) { var t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t; }
    }
    return bag.shift();
  }
  function next(){ start(pick(cur)); }
  function prev(){
    var t = currentTime();
    if (t > 3 || !history.length) { seek(0); return; }
    start(history.pop(), true);
  }
  function currentTime(){
    if (!cur) return 0;
    if (cfg.tracks[cur].type === 'file') return audio.currentTime || 0;
    try { return yt && ytReady ? yt.getCurrentTime() : 0; } catch (e) { return 0; }
  }
  function duration(){
    if (!cur) return 0;
    if (cfg.tracks[cur].type === 'file') return audio.duration || 0;
    try { return yt && ytReady ? yt.getDuration() : 0; } catch (e) { return 0; }
  }
  function seek(sec){
    if (!cur) return;
    if (cfg.tracks[cur].type === 'file') audio.currentTime = sec;
    else if (yt && ytReady) yt.seekTo(sec, true);
  }

  /* the track belonging to the section in the middle of the screen, if any */
  function sectionTrack(){
    var els = document.querySelectorAll('[data-track]'), mid = window.innerHeight / 2;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.top <= mid && r.bottom >= mid && songs.indexOf(els[i].getAttribute('data-track')) >= 0) return els[i].getAttribute('data-track');
    }
    return null;
  }

  /* ---------- controls ---------- */
  btnPlay.addEventListener('click', function(){
    if (!cur) { start(sectionTrack() || pick(null)); return; }
    if (playing) {
      active = false; stopAll(); setPlaying(false);
    } else {
      active = true;
      if (cfg.tracks[cur].type === 'file') { audio.play().then(function(){ setPlaying(true); }).catch(function(){}); }
      else if (yt && ytReady) { yt.playVideo(); }
    }
  });
  btnNext.addEventListener('click', next);
  btnPrev.addEventListener('click', prev);
  elBar.addEventListener('click', function(e){
    var r = elBar.getBoundingClientRect(), d = duration();
    if (d) seek(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * d);
  });
  elVol.addEventListener('input', function(){
    vol = elVol.value / 100; audio.volume = vol;
    if (yt && ytReady) yt.setVolume(Math.round(vol * 100));
    try { localStorage.setItem('kj-volume', String(vol)); } catch (e) {}
  });
  audio.addEventListener('ended', function(){ setPlaying(false); next(); });
  audio.addEventListener('pause', function(){ if (cur && cfg.tracks[cur].type === 'file') setPlaying(false); });
  audio.addEventListener('playing', function(){ setPlaying(true); });
  audio.addEventListener('error', function(){ if (audio.src) { failures++; if (failures < songs.length) setTimeout(next, 800); } });

  setInterval(function(){
    if (!cur) return;
    var t = currentTime(), d = duration();
    elCur.textContent = fmt(t); elDur.textContent = fmt(d);
    elFill.style.width = (d ? Math.min(100, t / d * 100) : 0) + '%';
  }, 400);


  /* ---------- remember the song between pages ---------- */
  var STATE_KEY = 'kj-player-state';
  function save(){
    if (!cur) return;
    try { localStorage.setItem(STATE_KEY, JSON.stringify({ cur: cur, t: currentTime(), playing: !!(playing && active), ts: Date.now() })); } catch (e) {}
  }
  setInterval(save, 1000);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden') save(); });

  (function restore(){
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null'); } catch (e) {}
    if (!s || !cfg.tracks[s.cur] || cfg.tracks[s.cur].type !== 'file') return;
    var t = cfg.tracks[s.cur];
    var resume = s.playing && (Date.now() - s.ts) < 20000;
    var startAt = (s.t || 0) + (resume ? (Date.now() - s.ts) / 1000 : 0);
    cur = s.cur; showInfo(cur);
    audio.src = t.src;
    audio.addEventListener('loadedmetadata', function once(){
      audio.removeEventListener('loadedmetadata', once);
      if (startAt > 0 && startAt < audio.duration - 1) audio.currentTime = startAt;
    });
    if (resume) {
      active = true; ignoreUntil = Date.now() + 2500;
      audio.play().then(function(){ setPlaying(true); }).catch(function(){
        active = false; setPlaying(false);
        elSub.textContent = t.artist + ' · press play to continue';
      });
    }
  })();

  /* a different audio player on the page starting (e.g. my drumbeat) pauses this one */
  document.addEventListener('play', function(e){
    if (e.target && e.target.tagName === 'AUDIO' && e.target !== audio) { active = false; stopAll(); setPlaying(false); }
  }, true);

  /* scrolling into a section with data-track switches the music (only after the visitor pressed play) */
  var io = null;
  function observeSections(){
    if (io) { io.disconnect(); io = null; }
    if (!('IntersectionObserver' in window)) return;
    io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if (!en.isIntersecting || !active || Date.now() < ignoreUntil) return;
        var id = en.target.getAttribute('data-track');
        if (id !== cur && songs.indexOf(id) >= 0) start(id);
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    Array.prototype.forEach.call(document.querySelectorAll('[data-track]'), function(el){ io.observe(el); });
  }

  /* called when a page is swapped in without a reload */
  window.KJPlayer = {
    refresh: function(){ ignoreUntil = Date.now() + 1500; checkFiles(); computeSongs(); observeSections(); },
    /* play a song by its key (pauses it if it is already playing) */
    play: function(id){ if (!cfg.tracks[id]) return; if (cur === id) btnPlay.click(); else start(id); },
    /* start a song even if it is already playing */
    start: function(id){ if (cfg.tracks[id]) start(id); },
    toggle: function(){ if (cur) btnPlay.click(); },
    seekBy: function(sec){ if (!cur) return; var d = duration(), t = Math.max(0, currentTime() + sec); seek(d ? Math.min(t, Math.max(0, d - 0.5)) : t); },
    /* volume from 0 to 1 (used by the settings page) */
    setVolume: function(v){
      vol = Math.min(1, Math.max(0, v)); audio.volume = vol; elVol.value = Math.round(vol * 100);
      if (yt && ytReady) { try { yt.setVolume(Math.round(vol * 100)); } catch (e) {} }
      try { localStorage.setItem('kj-volume', String(vol)); } catch (e) {}
    },
    /* the songs that can play on this page right now */
    songs: function(){ return songs.slice(); },
    state: function(){ return { cur: cur, playing: playing, t: currentTime(), d: duration() }; }
  };

  checkFiles(); computeSongs(); observeSections();
})();
