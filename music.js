'use strict';
const soundtrack = document.getElementById('soundtrack');
const musicButton = document.getElementById('music');
let archiveOpen = false;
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
let musicSegment = 'opening';
let filmVolume = 1;
function updateTrackVolume() {
  // The boss master runs about 7 LU louder. Keep a small lift for the fight.
  window.TrentAudioSettings.applyVolume(soundtrack, (musicSegment === 'boss:chimney' ? 0.18 : 0.35) * filmVolume);
}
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
  updateTrackVolume();
});

let segmentTrack = '01-jingle-bells.mp3';
let beforeBoss = null;
const playlistPlayer = window.TrentPlaylist.createPlayer(soundtrack, function () {
  return wantsMusic && !archiveOpen && !scoredFilm && !document.hidden;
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

// Draw without replacement. Only new level runs advance this rotation.
const rotationKey = 'trent-level-music-v1';
const levelSongs = window.TrentPlaylist.files;
let remainingSongs = [];
let lastSong = null;
try {
  const saved = JSON.parse(localStorage.getItem(rotationKey));
  if (Array.isArray(saved?.remaining) && levelSongs.includes(saved.last) &&
      new Set(saved.remaining).size === saved.remaining.length &&
      saved.remaining.every(song => levelSongs.includes(song) && song !== saved.last)) {
    remainingSongs = saved.remaining;
    lastSong = saved.last;
  }
} catch {}

function nextLevelSong() {
  if (!remainingSongs.length) remainingSongs = levelSongs.slice();
  const choices = remainingSongs.filter(song => song !== lastSong && !soundtrack.src.endsWith('/' + song));
  const pool = choices.length ? choices : remainingSongs;
  lastSong = pool[Math.floor(Math.random() * pool.length)];
  remainingSongs.splice(remainingSongs.indexOf(lastSong), 1);
  try {
    localStorage.setItem(rotationKey, JSON.stringify({ remaining: remainingSongs, last: lastSong }));
  } catch {}
  return lastSong;
}

// A segment spans its film, instructions, gameplay, and completion screens.
// Keeping the same key preserves the source and playback position on retries.
function startMusicSegment(key, fixedTrack, fresh = false) {
  if (!fresh && musicSegment === key) { syncMusic(); return; }
  musicSegment = key;
  updateTrackVolume();
  segmentTrack = fixedTrack || null;
  playlistPlayer.next();
}

function startBossMusic() {
  if (!beforeBoss) beforeBoss = { segment: musicSegment, track: soundtrack.src, position: soundtrack.currentTime };
  startMusicSegment('boss:chimney', window.TrentPlaylist.bossFile);
}

function endBossMusic() {
  if (!beforeBoss) return;
  const previous = beforeBoss;
  beforeBoss = null;
  if (musicSegment === 'boss:chimney') {
    startMusicSegment(previous.segment, previous.track);
    if (previous.position > 0) soundtrack.currentTime = previous.position;
  }
}

window.TrentMusic = {
  archive(open){archiveOpen=open;syncMusic();},
  startBoss: startBossMusic,
  endBoss: endBossMusic,
  enabled: function () { return wantsMusic && filmVolume > 0; },
  sync: syncMusic,
  startScene: syncMusic,
  startChapter: function (id) { startMusicSegment('chapter:' + id); },
  startLevel: function (chapterId, levelId, fresh = false) {
    const key = 'level:' + chapterId + ':' + levelId;
    startMusicSegment(key, fresh ? nextLevelSong() : null, fresh);
  },
  startLevelEffects: function (media) {
    levelEffects = media;
    // Recheck playback after a mobile browser starts the movie's effects audio.
    media.addEventListener('playing', syncMusic);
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
      levelEffects.removeEventListener('playing', syncMusic);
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
