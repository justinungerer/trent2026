'use strict';
const soundtrack = document.getElementById('soundtrack');
const musicButton = document.getElementById('music');
let scoredFilm = null;
let levelEffects = null;
let effectsVolume = 0.5;

function updateLevelEffects() {
  if (!levelEffects) return;
  window.TrentAudioSettings.applyVolume(levelEffects, effectsVolume);
  levelEffects.muted = !effectsVolume;
}

window.TrentAudioSettings.subscribe('effects', function (volume) {
  effectsVolume = volume;
  updateLevelEffects();
});
let filmVolume = 1;
let filmGain = 0.65;
let wantsMusic = true;

function updateFilmVolume() {
  if (!scoredFilm) return;
  window.TrentAudioSettings.applyVolume(scoredFilm, filmGain * filmVolume);
  scoredFilm.muted = !wantsMusic || !filmVolume;
}

window.TrentAudioSettings.subscribe('music', function (volume) {
  filmVolume = volume;
  updateFilmVolume();
  window.TrentAudioSettings.applyVolume(soundtrack, 0.35 * volume);
});
let musicSegment = 'opening';
let segmentTrack = '01-jingle-bells.mp3';
let beforeBoss = null;
const playlistPlayer = window.TrentPlaylist.createPlayer(soundtrack, function () {
  return wantsMusic && !scoredFilm && !document.hidden;
}, function () { return segmentTrack; });

function updateMusic() {
  musicButton.textContent = wantsMusic ? 'Music on' : 'Music off';
  musicButton.setAttribute('aria-pressed', String(wantsMusic));
}

function syncMusic() {
  playlistPlayer.sync();
}

musicButton.onclick = function () {
  wantsMusic = !wantsMusic;
  updateFilmVolume();
  syncMusic();
  updateMusic();
  window.dispatchEvent(new Event('trent:musicchange'));
};

document.addEventListener('pointerdown', syncMusic);
document.addEventListener('keydown', syncMusic);
document.addEventListener('visibilitychange', syncMusic);

// A segment spans its film, instructions, gameplay, and completion screens.
// Keeping the same key preserves the source and playback position on retries.
function startMusicSegment(key, fixedTrack) {
  if (musicSegment === key) { syncMusic(); return; }
  musicSegment = key;
  segmentTrack = fixedTrack || null;
  playlistPlayer.next();
}

function startBossMusic() {
  if (!beforeBoss) beforeBoss = { segment: musicSegment, track: soundtrack.src };
  startMusicSegment('boss:chimney', window.TrentPlaylist.bossFile);
}

function endBossMusic() {
  if (!beforeBoss) return;
  const previous = beforeBoss;
  beforeBoss = null;
  if (musicSegment === 'boss:chimney') startMusicSegment(previous.segment, previous.track);
}

window.TrentMusic = {
  startBoss: startBossMusic,
  endBoss: endBossMusic,
  enabled: function () { return wantsMusic && filmVolume > 0; },
  sync: syncMusic,
  startScene: syncMusic,
  startChapter: function (id) { startMusicSegment('chapter:' + id); },
  startLevel: function (chapterId, levelId) { startMusicSegment('level:' + chapterId + ':' + levelId); },
  startLevelEffects: function (media) {
    levelEffects = media;
    updateLevelEffects();
  },
  startIntro: function (filmId, video) {
    if (video) {
      filmGain = filmId === 'ending' ? 0.8 : 0.65;
      scoredFilm = video;
      syncMusic();
      updateFilmVolume();
    }
    else if (filmId === 'cast') startMusicSegment('opening', '01-jingle-bells.mp3');
    else if (filmId === 'ending') {
      startMusicSegment('ending', '01-jingle-bells.mp3');
      soundtrack.currentTime = 0;
    }
    else startMusicSegment('chapter:' + filmId);
  },
  stopIntro: function (reusable) {
    if (levelEffects) {
      window.TrentAudioSettings.release(levelEffects);
      levelEffects = null;
    }
    if (scoredFilm) {
      // iOS can attach a MediaElementSource only once to a reused video.
      if (scoredFilm !== reusable) window.TrentAudioSettings.release(scoredFilm);
      scoredFilm = null;
    }
    // Let a following film claim the audio before restarting the playlist.
    queueMicrotask(syncMusic);
  }
};

const musicObserver = new MutationObserver(syncMusic);
musicObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
updateMusic();
playlistPlayer.next();
