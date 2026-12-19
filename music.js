'use strict';
const soundtrack = document.getElementById('soundtrack');
const musicButton = document.getElementById('music');
let scoredFilm = null;
let filmVolume = 1;
let wantsMusic = true;

function updateFilmVolume() {
  if (!scoredFilm) return;
  window.TrentAudioSettings.applyVolume(scoredFilm, 0.65 * filmVolume);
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
  enabled: function () { return wantsMusic; },
  sync: syncMusic,
  startScene: syncMusic,
  startChapter: function (id) { startMusicSegment('chapter:' + id); },
  startLevel: function (chapterId, levelId) { startMusicSegment('level:' + chapterId + ':' + levelId); },
  startIntro: function (filmId, video) {
    if (filmId === 'opening' && video) {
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
  stopIntro: function () {
    if (scoredFilm) {
      window.TrentAudioSettings.release(scoredFilm);
      scoredFilm = null;
    }
    syncMusic();
  }
};

const musicObserver = new MutationObserver(syncMusic);
musicObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
updateMusic();
playlistPlayer.next();
