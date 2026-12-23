'use strict';
(function () {
  var name = document.documentElement.getAttribute('data-game');
  if (!name) return;
  var campaignMusic = null;
  try {
    if (window.parent !== window && window.parent.TrentMusic && window.parent.TrentMusic.sync) {
      campaignMusic = window.parent.TrentMusic;
    }
  } catch (error) {}
  var music = campaignMusic ? null : new Audio();
  var wantsMusic = false;
  var bossMusic = false;
  var encounterFilm = null;
  var previousTrack = null;
  var gate = null;
  var orientation = window.TrentOrientation;
  var landscape = orientation.gameUsesLandscape(name);
  var audioSettings = window.TrentAudioSettings;
  var musicVolume = 1;
  function updateTrackVolume() {
    audioSettings.applyVolume(music, (bossMusic ? 0.18 : 0.35) * musicVolume);
  }
  if (music) audioSettings.subscribe('music', function (volume) {
    musicVolume = volume;
    updateTrackVolume();
  });
  var player = campaignMusic ? { sync: campaignMusic.sync } : window.TrentPlaylist.createPlayer(music, function () {
    return !document.hidden && !encounterFilm && wantsMusic && parentMusicEnabled();
  }, function () {
    return bossMusic ? window.TrentPlaylist.bossFile : previousTrack;
  });

  function addMenuVolume(sheet, resume) {
    if (!sheet) return;
    var card = sheet.querySelector('.card, .panel') || sheet;
    var controls = document.createElement('div');
    controls.className = 'game-audio-menu';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Volume');
    [['music', 'Music'], ['effects', 'Sound effects']].forEach(function (row) {
      var kind = row[0];
      var label = document.createElement('label');
      var input = document.createElement('input');
      var value = document.createElement('output');
      input.type = 'range';
      input.max = '100';
      input.setAttribute('aria-label', row[1]);
      label.append(row[1], input, value);
      controls.appendChild(label);
      input.addEventListener('input', function () { audioSettings.set(kind, input.valueAsNumber / 100); });
      input.addEventListener('keydown', function (event) { event.stopPropagation(); });
      audioSettings.subscribe(kind, function (volume) {
        input.value = Math.round(volume * 100);
        value.textContent = input.value + '%';
      });
    });
    // Shared briefing and loss sheets expose these actions only while paused.
    var exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'ghost exit-title';
    exit.textContent = 'Exit to title screen';
    exit.onclick = function () {
      if (campaignMusic) {
        window.parent.postMessage({type:'trent:exit-title',runId:new URLSearchParams(location.search).get('runId')},location.origin);
      } else if (window.confirm('Exit to the title screen? Unsaved progress will be lost.')) {
        location.assign('../');
      }
    };
    card.append(exit, controls);
    if (resume) {
      var showWhenPaused = function () { exit.hidden = controls.hidden = !/^resume\b/i.test(resume.textContent.trim()); };
      new MutationObserver(showWhenPaused).observe(resume, { childList: true, characterData: true, subtree: true });
      showWhenPaused();
    }
  }

  function installAudioMenu() {
    var style = document.createElement('style');
    style.textContent = '.game-audio-menu{display:grid;gap:2px;margin-top:8px;font:700 13px/1.15 system-ui;text-align:left}' +
      'button.exit-title{min-height:44px;white-space:normal;line-height:1.15;padding:8px 12px;font:700 15px/1.15 system-ui;color:#ffe6c3;background:#562922;border:1px solid #deac7b;border-radius:9px}' +
      'button.exit-title[hidden]{display:none!important}' +
      '.game-audio-menu[hidden]{display:none!important}' +
      '.card:has(> .game-audio-menu:not([hidden])),.panel:has(> .game-audio-menu:not([hidden])){max-height:min(100%,calc(100dvh - 24px));overflow-y:auto}' +
      '.game-audio-menu label{display:grid;grid-template-columns:6.1em minmax(45px,1fr) 3em;align-items:center;gap:8px;min-height:32px}' +
      '.game-audio-menu input{width:100%;min-width:0;height:32px;margin:0;accent-color:#b47834;touch-action:none}' +
      '.game-audio-menu output{text-align:right;font-variant-numeric:tabular-nums}' +
      '@media(max-height:340px) and (orientation:landscape){' +
      '.game-audio-menu{grid-template-columns:1fr 1fr;gap:10px}' +
      '.game-audio-menu label{grid-template-columns:minmax(0,1fr) 2.7em;gap:0 4px}' +
      '.game-audio-menu output{grid-column:2;grid-row:1}' +
      '.game-audio-menu input{grid-column:1/-1;grid-row:2;height:24px}}';
    document.head.appendChild(style);
    var pauseSheet = document.querySelector('#pause-sheet, #paused');
    if (pauseSheet) addMenuVolume(pauseSheet);
    else addMenuVolume(document.querySelector('#sheet, #panel'), document.querySelector('#action, #start'));

    if (name !== 'chimney-road') return;
    var stage = document.querySelector('.stage');
    var observer = new MutationObserver(function () {
      var boxSheet = document.getElementById('box-sheet');
      if (!boxSheet) return;
      observer.disconnect();
      addMenuVolume(boxSheet, document.getElementById('box-start'));
    });
    observer.observe(stage, { childList: true });
  }

  installAudioMenu();

  function setBossMusic(active) {
    if (campaignMusic) {
      if (active) campaignMusic.startBoss();
      else campaignMusic.endBoss();
      return;
    }
    if (bossMusic === active) {
      sync();
      return;
    }
    if (active) previousTrack = music.src;
    bossMusic = active;
    updateTrackVolume();
    player.next();
    if (!active) previousTrack = null;
  }

  if (name === 'chimney-road') {
    window.addEventListener('trent:encounter-film', function (event) {
      var previous = encounterFilm;
      encounterFilm = event.detail;
      if (campaignMusic) {
        if (encounterFilm) campaignMusic.startIntro('last-roof', encounterFilm);
        else campaignMusic.stopIntro(previous);
      } else {
        sync();
      }
    });
    if (!campaignMusic) audioSettings.subscribe('music', function (volume) {
      var film = document.querySelector('#last-roof video');
      if (film) audioSettings.applyVolume(film, .65 * volume);
    });
    window.addEventListener('trent:boss-music', function (event) { setBossMusic(event.detail); });
  }

  function parentMusicEnabled() {
    try {
      return window.parent === window || !window.parent.TrentMusic || window.parent.TrentMusic.enabled();
    } catch (error) {
      return true;
    }
  }

  function blocked() {
    return orientation.blocked(landscape);
  }
  window.TrentGameOrientation = { blocked: blocked };

  function sync() {
    var waiting = blocked();
    if (gate && gate.hidden === waiting) {
      gate.hidden = !waiting;
      for (var child of document.body.children) {
        if (child !== gate && child.tagName !== 'SCRIPT') child.inert = waiting;
      }
      if (waiting) gate.focus({ preventScroll: true });
    }
    player.sync();
  }

  function start(event) {
    if (blocked()) return;
    wantsMusic = true;
    sync();
  }

  if (!orientation.embedded && !document.getElementById('portrait')) {
    gate = document.createElement('div');
    gate.id = 'turn-gate';
    gate.hidden = true;
    gate.tabIndex = -1;
    gate.classList.toggle('upright', !landscape);
    gate.innerHTML = '<div class="rotate-mark" aria-hidden="true"></div>' +
      (landscape ? '<h1>Turn your phone sideways</h1><p>This minigame plays in landscape.</p>' :
        '<h1>Turn your phone upright</h1><p>This minigame plays in portrait.</p>');
    var style = document.createElement('style');
    style.textContent = '#turn-gate{position:fixed;inset:0;z-index:80;display:grid;place-items:center;align-content:center;gap:12px;background:#0c171e;color:#f8ecd4;text-align:center;padding:24px}#turn-gate[hidden]{display:none!important}#turn-gate h1,#turn-gate p{margin:0}#turn-gate .rotate-mark{width:92px;height:148px;border:8px solid #f8ecd4;border-radius:16px;transform:rotate(90deg)}#turn-gate.upright .rotate-mark{transform:none}';
    document.head.appendChild(style);
    document.body.appendChild(gate);
  }

  window.addEventListener('keydown', function (event) {
    if (blocked()) event.stopImmediatePropagation();
  }, true);
  document.addEventListener('pointerdown', start);
  document.addEventListener('keydown', start);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', function () {
    if (music) music.pause();
    if (window.parent !== window) {
      try { window.parent.removeEventListener('trent:musicchange', sync); } catch (error) {}
    }
  });
  window.addEventListener('pageshow', function () {
    if (window.parent !== window) {
      try { window.parent.addEventListener('trent:musicchange', sync); } catch (error) {}
    }
    sync();
  });
  orientation.subscribe(sync);
  if (window.parent !== window) {
    try { window.parent.addEventListener('trent:musicchange', sync); } catch (error) {}
  }
  if (!campaignMusic) player.next();
  sync();
})();
