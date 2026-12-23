'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const root = __dirname;
const campaign = fs.readFileSync(path.join(root, 'campaign.js'), 'utf8');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'levels.js'), 'utf8'), { window });
const chapters = vm.runInNewContext(
  campaign.slice(campaign.indexOf('var CHAPTERS = '), campaign.indexOf('var PIN_TO_ID = ')) + 'CHAPTERS'
);

test('campaign films keep chapter briefings, stage objectives and radio flashbacks in sync', () => {
  const story = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'film-captions.js'), 'utf8'), { window: story });
  const films = story.TrentFilmCaptions;
  const opening = vm.runInNewContext(campaign.slice(campaign.indexOf('var OPENING_FILM = '),
    campaign.indexOf('var CAST_FILM = ')) + 'OPENING_FILM');
  assert.deepEqual(Array.from(films.opening.shots, s => s[1]), Array.from(opening.lines));
  assert.deepEqual(Array.from(films.opening.shots, s => s[0]), Array.from(opening.captionFrames));
  const lines = id => Array.from(films[id].shots, s => s[1]);
  const call = id => {
    const script = lines(id);
    const first = script.findIndex(line => line.startsWith('“It’s Buddy.'));
    assert.ok(first >= 0, id);
    return script.slice(first, first + 2);
  };
  for (const id of ['night', 'shelf']) assert.deepEqual(call(id), call('opening'));
  const seen = new Set();
  for (const chapter of chapters) {
    for (const {id} of [chapter, ...window.TrentLevels[chapter.id]]) {
      const script = lines(id).join(' ');
      assert.ok(!seen.has(script), id);
      seen.add(script);
      assert.doesNotMatch(script, /\bMac\b/);
    }
  }
  assert.equal(seen.size, 44);
});

test('every campaign level plays its story before opening the correct game stage', () => {
  let intro, finishIntro, mission, music;
  const context = {
    window: {
      TrentMusic: { startLevel: (chapter, stage) => { music = { chapter, stage }; } },
      TrentChapter6: { startMission: (score, options) => { mission = { score, options }; } }
    },
    URL,
    location: { href: 'https://example.test/game/' },
    closeMission() {},
    playIntro(data, done) { intro = data; finishIntro = done; },
    openMissionFrame(url) { mission = new URL(url); }
  };
  vm.runInNewContext(campaign.slice(
    campaign.indexOf('function launchMissionLevel('),
    campaign.indexOf('function launchQuizPractice(')
  ), context);

  for (const chapter of chapters) {
    for (const [index, level] of window.TrentLevels[chapter.id].entries()) {
      assert.ok(level, `${chapter.id} level ${index + 1} has no story`);
      const extended = ['beat-the-blackout', 'the-listening-post'].includes(level.id);
      assert.equal(level.lines.length, extended ? 4 : 3);
      assert.ok(level.lines.every(line => typeof line === 'string' && line.length));
      assert.ok(fs.existsSync(path.join(root, 'assets', 'level-video', level.id + '.mp4')), level.id);
      const run = { chapter, levels: window.TrentLevels[chapter.id], levelIndex: index, score: 0 };
      context.launchMissionLevel(run);
      assert.equal(intro.title, level.title);
      assert.equal(intro.filmSeconds, extended ? 34 : 24);
      assert.deepEqual(Array.from(intro.captionFrames), extended ? [0, 204, 408, 612] : [0, 192, 384]);
      if (level.continuity) {
        assert.equal(intro.continuity, level.continuity);
        const { frameCount, captionFrames, lines } = intro.continuity;
        assert.equal(captionFrames.length, lines.length);
        assert.equal(captionFrames[0], 0);
        assert.ok(captionFrames.every((frame, i) => frame < (captionFrames[i + 1] ?? frameCount)));
      }
      assert.equal(intro.videoPath, './assets/level-video/' + level.id + '.mp4');
      assert.equal(intro.newLevel, true);
      assert.equal(intro.musicLevel, level.original ? 'main' : level.id);
      finishIntro();
      const stage = level.original ? null : level.id;
      assert.equal(music.stage, stage || 'main');
      if (chapter.id === 'shelf') {
        assert.equal(mission.options.stage || null, stage);
        assert.equal(mission.options.sequence, index + 1);
      } else {
        assert.equal(mission.searchParams.get('stage'), stage);
        assert.equal(mission.searchParams.get('sequence'), String(index + 1));
      }
    }
  }
});

test('the standalone final fight still opens without a level intro', () => {
  let mission;
  const context = {
    window: {},
    URL,
    location: { href: 'https://example.test/game/' },
    openMissionFrame(url) { mission = new URL(url); }
  };
  vm.runInNewContext(campaign.slice(
    campaign.indexOf('function launchFinalFight('),
    campaign.indexOf('function launchQuizPractice(')
  ), context);
  context.launchFinalFight(chapters.find(chapter => chapter.id === 'chimney'), true);
  assert.equal(mission.searchParams.get('stage'), 'final-fight');
  assert.equal(mission.searchParams.has('sequence'), false);
});

test('every chapter ending and level transition uses its own painted shots', () => {
  vm.runInNewContext(fs.readFileSync(path.join(root, 'chapter-scenes.js'), 'utf8'), { window });
  const scenes = window.TrentChapterScenes;
  const art = new Set();
  for (const chapter of chapters) {
    const { afterFirst, afterSecond, chapterEnd } = scenes[chapter.id];
    assert.deepEqual([afterFirst,afterSecond,chapterEnd].map(seq=>seq.filter(s=>!s.frames).length),[3,3,6]);
    for (const shot of [...afterFirst, ...afterSecond, ...chapterEnd]) {
      assert.ok(shot.line.trim() && shot.direction.trim());
      const bytes = fs.readFileSync(path.join(root, shot.art.startsWith('assets/') ? '' : 'assets/chapter-scenes', shot.art));
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', shot.art);
      if (shot.frames) { assert.ok(shot.frames >= 36); continue; }
      const hash = createHash('sha256').update(bytes).digest('hex');
      assert.ok(!art.has(hash), shot.art + ' repeats another shot');
      art.add(hash);
    }
  }
  assert.equal(art.size, 132);
});

test('closing scenes run during campaign progression and are optional in practice', () => {
  const state = {};
  const context = {
    window,
    COMPLETION_PIN: 'HOME2026',
    logFinish() {},
    CHAPTER_CLOSING_ART_VERSION: 'test-art',
    closeMission() {},
    byId: chapterId => chapters.find(chapter => chapter.id === chapterId),
    storePin: pin => { state.savedPin = pin; },
    finishChapter: chapter => { state.finished = chapter.id; },
    showEnding: () => { state.ending = true; },
    launchMissionLevel: run => { state.next = run.levelIndex; },
    playIntro(scene, done, back) { Object.assign(state, { scene, done, back }); }
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'chapter-scenes.js'), 'utf8'), { window });
  vm.runInNewContext(campaign.slice(
    campaign.indexOf('function playChapterScenes('),
    campaign.indexOf('function finishChapter(')
  ), context);

  const chapter = chapters[0];
  const active = { chapter, levelIndex: 0, levels: window.TrentLevels[chapter.id], runId: 'first' };
  context.active = active;
  context.finishMission();
  assert.equal(active.runId, null);
  assert.equal(state.scene.artwork.length, 3);
  assert.equal(state.scene.artwork[0], './assets/chapter-scenes/prologue-01.webp?v=test-art');
  assert.deepEqual(Array.from(state.scene.captionFrames), [0, 168, 336]);
  assert.equal(state.next, undefined);
  state.done();
  assert.equal(state.next, 1);

  active.levelIndex = 2;
  context.finishMission();
  assert.equal(state.scene.artwork.length, 7);
  assert.equal(state.savedPin, undefined, 'showing a password must not count as entering it');
  assert.equal(state.finished, undefined);
  state.done();
  assert.equal(state.finished, chapter.id);

  active.levelIndex = 1;
  active.practice = true;
  active.returnToMenu = () => { state.menu = true; };
  state.scene = null;
  context.finishMission();
  assert.equal(state.scene, null);
  assert.equal(state.menu, true);
  assert.equal(active.levelIndex, 1);

  active.finalFight = true;
  state.scene = null;
  state.menu = false;
  context.finishMission();
  assert.equal(state.scene, null);
  assert.equal(state.menu, true);

  const finalChapter = chapters.at(-1);
  context.active = {
    chapter: finalChapter,
    levels: window.TrentLevels[finalChapter.id],
    levelIndex: 2
  };
  context.finishMission();
  assert.equal(state.savedPin, undefined, 'watching the finale must not unlock it permanently');
  assert.equal(state.scene.artwork.length, 15);
  state.done();
  assert.equal(state.finished, finalChapter.id);
});


test('every campaign level and final fight has a distinct three-sentence game over', () => {
  vm.runInNewContext(fs.readFileSync(path.join(root, 'game-over.js'), 'utf8'), { window });
  const messages = [];
  for (const [chapter, levels] of Object.entries(window.TrentLevels)) {
    for (const [index] of levels.entries()) messages.push(window.TrentGameOver(chapter, index));
  }
  messages.push(window.TrentGameOver('final', 0));
  messages.push(window.TrentGameOver('frost', 0, 'workshop'), window.TrentGameOver('frost', 1, 'workshop'));
  for (const message of messages) assert.match(message, /^[^.!?]+[.!?] [^.!?]+[.!?] [^.!?]+[.!?]$/);
  assert.equal(new Set(messages).size, messages.length);
});
