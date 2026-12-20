/* Chapter 9 — The Wrapping Line.
   Sort incoming crates, wrap workshop batches, and load the sleigh.
   Painted sprites live in art/. */
'use strict';

(function () {
  var canvas = document.getElementById('shop');
  var ctx = canvas.getContext('2d');
  var runEl = document.getElementById('run');
  var timeEl = document.getElementById('time');
  var livesEl = document.getElementById('lives');
  var bowsEl = document.getElementById('bows');
  var lastEl = document.getElementById('last');
  var pauseBtn = document.getElementById('pause');
  var hintEl = document.getElementById('hint');
  var startSheet = document.getElementById('start-sheet');
  var pauseSheet = document.getElementById('pause-sheet');
  var winSheet = document.getElementById('win-sheet');
  var outSheet = document.getElementById('out-sheet');
  var winTimeEl = document.getElementById('win-time');
  var portraitEl = document.getElementById('portrait');
  var statusEl = document.getElementById('status');
  var wrapButton = document.getElementById('wrap-box');
  var rejectButton = document.getElementById('reject-box');
  var clearJamButton = document.getElementById('clear-jam');
  var cargoBays = document.getElementById('cargo-bays');
  var beltMessage = document.getElementById('belt-message');
  var damageWarning = document.getElementById('damage-warning');
  var cargoButtons = Array.from(cargoBays.querySelectorAll('button'));
  var cargoLabels = cargoButtons.map(function (button) { return button.querySelector('strong'); });
  var upButton = document.getElementById('mark-up');
  var downButton = document.getElementById('mark-down');

  var VIEW_W = 844;
  var VIEW_H = 390;
  var stage = new URLSearchParams(location.search).get('stage');
  var sorting = stage === 'sort-the-first-crates';
  var loading = stage === 'load-the-sleigh';
  var packing = !sorting && !loading;
  var NEED = 367;
  var MISSED_DAMAGE_COST = 2;
  var DAMAGE_WARNING_SECONDS = 1.35;
  var BATCH_VALUE = 125;
  var SORT_GOAL = 90;
  var SORT_CRATES = 120;
  var BAY_CAPACITY = 20;
  var BAY_COUNT = cargoButtons.length;
  var LOAD_GOAL = BAY_CAPACITY * BAY_COUNT;
  var bayLeft = 428;
  var bayTop = 70;
  var BAY_SPACING = 62;
  var LOAD_SECTIONS = [
    { count: 24, speed: 0.79, weave: 0 },
    { count: 24, speed: 0.86, weave: 1 / 3 },
    { count: 24, speed: 0.93, weave: 2 / 3 },
    { count: 56, speed: 1, weave: 1 },
    { count: 32, speed: 1, weave: .85 }
  ];
  var LOAD_BELT_RATE = 0.8;
  var LOAD_GIFT_SCALE = 0.75;
  var BONUS_WINDOW = 22;
  var FINAL_WINDOW = 132;
  var SCRAP_X = 345;
  var SCRAP_Y = 347;
  var FINAL_SECONDS = 15;
  var JAM_SECONDS = 6;
  var JAM_TAPS = 16;
  var DEPARTURE_SECONDS = 2.5;
  var LOAD_SECONDS = 0.44;
  var SPAWN_X = 920;
  var TARGET = 456;
  var MEET = 26;
  var HIT_HALF_WIDTH = 94;
  var SPEED = (232 / 0.3) * 0.25 * (loading ? 1.2 * LOAD_BELT_RATE : 1);
  var INTERVAL = 0.72;
  var FIRST_SPAWN = 0.4 * 0.3;
  var LANES = [150, 206, 262, 318];
  var MARK_MIN = 150;
  var MARK_MAX = 318;
  var MARK_SPEED = 460;
  // Keep the vertical tempo when the belt's forward speed changes.
  var GIFT_SWAY_RATE = 0.7 / (96 * LOAD_BELT_RATE);
  var PRESENT_TYPES = [
    { id: 'plain', name: 'Plain', points: 1, weight: 4, src: 'art/present-plain.webp' },
    { id: 'ribbon', name: 'Ribbon', points: 3, weight: 3, src: 'art/present-ribbon.webp' },
    { id: 'gilt', name: 'Gilt', points: 5, weight: 2, src: 'art/present-gilt.webp' },
    { id: 'torn', name: 'Torn', points: -5, damaged: true, weight: 2, src: 'art/present-torn.webp' },
    { id: 'crushed', name: 'Crushed', points: -5, damaged: true, weight: 1, src: 'art/present-crushed.webp' }
  ];
  var objective = sorting ? 'Sort 72 crates plus 18 rush orders (' + SORT_GOAL + ' total).'
    : loading ? 'Load 16 gifts plus 4 rush orders per bay. Fill all four bays, then load the oversized gift.'
      : 'Score ' + NEED + ' points total. The rush batch adds 92 to the original 275.';
  document.getElementById('wrap-goal').textContent = objective;
  if (sorting || loading) {
    document.getElementById('wrap-jam-tip').hidden = true;
    document.getElementById('wrap-stage-title').textContent = sorting ? 'Sort the First Crates' : 'Load the Sleigh';
    document.getElementById('wrap-win-title').textContent = sorting ? 'Shipment sorted' : 'The sleigh is loaded';
    document.getElementById('wrap-win-copy').textContent = sorting
      ? 'The good crates are ready for the wrapping line.'
      : 'The gifts are on their way to the children.';
    document.getElementById('wrap-how').textContent = sorting
      ? 'Wrap intact crates. Reject torn or crushed ones.'
      : 'Tap a bay to select it. Load intact gifts only. Let torn or crushed gifts pass.';
    document.getElementById('wrap-tip').textContent = sorting
      ? 'Both actions score. Watch for late lane changes.'
      : 'Switch bays when full. Rush orders change lanes.';
    document.getElementById('wrap-score-label').textContent = sorting ? 'Sorted' : 'Loaded';
    if (loading) {
      wrapButton.textContent = 'Load';
      document.getElementById('wrap-bows').textContent = 'Even a miss spends a bow. Loading a damaged gift costs a life.';
    }
  } else {
    rejectButton.textContent = 'Discard';
    rejectButton.setAttribute('aria-keyshortcuts', 'X');
    document.getElementById('wrap-tip').textContent =
      'Wrap dead center for +1. Watch for a second gift beside high-value ones.';
  }

  var sceneImg = new Image();
  var trentImg = new Image();
  sceneImg.src = sorting ? 'art/freight-intake.webp' : loading ? 'art/loading-bay.webp' : 'art/wrapping-shop.webp';
  var beltImg = new Image();
  const workbench = new Image();
  workbench.src = '../shelf-escape/art/props/wood-crate.webp';
  beltImg.src = 'art/painted-belt.webp';
  trentImg.src = 'art/painted-trent-wrap.webp';
  var trentWorkImg = new Image();
  trentWorkImg.src = 'art/painted-trent-work.webp';
  var workBootAnchors = [[.36, .94], [.30, .94], [.50, .95], [.46, .96]];
  var goodBoxImg = new Image();
  var tornBoxImg = new Image();
  var tornFlamesImg = new Image();
  var damagedBoxImg = new Image();
  var targetingBowImg = new Image();
  targetingBowImg.src = 'art/targeting-bow.webp';
  var wrapMotionImg = new Image();
  wrapMotionImg.src = 'art/painted-fold-and-ribbon.webp';
  goodBoxImg.src = 'art/box-good.webp?v=painted-hd';
  tornBoxImg.src = 'art/box-torn.webp';
  tornFlamesImg.src = 'art/painted-torn-flames.webp';
  damagedBoxImg.src = 'art/box-damaged.webp';
  var typeIndex;
  for (typeIndex = 0; typeIndex < PRESENT_TYPES.length; typeIndex++) {
    PRESENT_TYPES[typeIndex].img = new Image();
    PRESENT_TYPES[typeIndex].img.src = PRESENT_TYPES[typeIndex].src;
  }

  var state = 'title';
  var cssW = 844;
  var cssH = 390;
  var dpr = 1;
  var view = { s: 1, ox: 0, oy: 0 };
  var played = 0;
  var victorySent = false;
  var rotateHold = false;
  var visualTime = 0, lastRaid = -1;
  var lastFrame = 0;
  var shake = 0;
  var score = 0;
  var timeLeft = 0;
  var lives = readLives();
  var beltTime = 0;
  var beltTravel = 0;
  var deadline = 0;
  var jammed = null;
  var jamTime = 0;
  var runaway=0, surgeAt=0;
  var cargoAnchor;
  var jamTaps = 0;
  var batch = 0;
  var sorted = 0;
  var cargo = [];
  var selectedBay = 0;
  var finalDispatch = false;
  var departure = 0;
  var spawned = 0;
  var parcels = [];
  var bag = [];
  var roundDeck = [];
  var bowsLeft = 0;
  var bowT = 0;
  var missTime = 0;
  var damageWarningTime = 0;
  var markY = 262;
  var lastWord = 'Wait';
  var lastKind = '';
  var controls = [
    { button: upButton, direction: -1, keys: ['ArrowUp', 'w', 'W'], key: false, pointer: null },
    { button: downButton, direction: 1, keys: ['ArrowDown', 's', 'S'], key: false, pointer: null }
  ];

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function readLives() {
    var raw = new URLSearchParams(location.search).get('lives');
    var legacyLives = /^(7|8|9|10)$/.test(raw || '') ? Number(raw) : 7;
    return sorting ? 3 + (window.TrentMissionBonus || legacyLives - 7) : legacyLives;
  }

  function reduceMotion() {
    return motionQuery.matches;
  }

  function imageReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  function say(text) {
    statusEl.textContent = text;
  }

  function selectedBayFull() {
    return loading && !finalDispatch && cargo[selectedBay].length >= BAY_CAPACITY;
  }

  function renderHud() {
    var shown = Math.ceil(timeLeft);
    if (shown < 0) shown = 0;
    runEl.textContent = sorting ? sorted + ' / ' + SORT_GOAL
      : loading ? cargo.reduce(function (count, bay) { return count + bay.length; }, 0) + ' / ' + LOAD_GOAL
        : score + ' / ' + NEED;
    timeEl.textContent = String(shown);
    window.Aftermath?.badge(livesEl,1-lives/readLives());
    livesEl.textContent = String(lives);
    bowsEl.textContent = String(bowsLeft);
    lastEl.textContent = lastWord;
    lastEl.className = lastKind;
    rejectButton.hidden = loading;
    rejectButton.disabled = Boolean(jammed || departure);
    damageWarning.hidden = state !== 'play' || damageWarningTime <= 0;
    clearJamButton.hidden = !jammed;
    wrapButton.disabled = Boolean(jammed || departure || state === 'play' && !bowsLeft);
    cargoBays.hidden = !loading || finalDispatch;
    if (loading && !finalDispatch) {
      cargoButtons.forEach(function (button, i) {
        button.setAttribute('aria-pressed', String(i === selectedBay));
        button.classList.toggle('full', cargo[i].length === BAY_CAPACITY);
        cargoLabels[i].textContent = cargo[i].length + '/' + BAY_CAPACITY;
      });
    }
    var message = '';
    var urgent = false;
    if (departure) message = 'The last gifts are headed to the sleigh.';
    else if (finalDispatch) message = 'Final dispatch · Load the oversized gift';
    else if (jammed) {
      message = 'Tap Clear jam rapidly · ' + jamTime.toFixed(1) + 's · ' + jamTaps + '/' + JAM_TAPS;
      urgent = true;
    }
    else if (selectedBayFull()) {
      message = 'BAY ' + (selectedBay + 1) + ' IS FULL\nChoose another bay';
      urgent = true;
    } else if (batch) message = loading ? 'Section ' + batch + ' / ' + LOAD_SECTIONS.length : 'Batch ' + batch + ' / 4';
    beltMessage.hidden = !message || state !== 'play' || (!damageWarning.hidden && !urgent);
    beltMessage.classList.toggle('urgent', urgent);
    beltMessage.classList.toggle('bay-full', selectedBayFull());
    if (beltMessage.textContent !== message) beltMessage.textContent = message;
  }

  function moveMark(distance) {
    markY = Math.max(MARK_MIN, Math.min(MARK_MAX, markY + distance));
    hintEl.hidden = true;
  }

  function holding(control) {
    return control.key || control.pointer !== null;
  }

  function clearMovement() {
    controls.forEach(function (control) {
      control.key = false;
      if (control.pointer !== null && control.button.hasPointerCapture(control.pointer)) {
        control.button.releasePointerCapture(control.pointer);
      }
      control.pointer = null;
      control.button.classList.remove('held');
    });
  }

  function shuffle(items) {
    for (var i = items.length - 1; i > 0; i--) {
      var swap = Math.floor(Math.random() * (i + 1));
      var held = items[i];
      items[i] = items[swap];
      items[swap] = held;
    }
  }

  function nextType() {
    if (!bag.length) {
      PRESENT_TYPES.forEach(function (type) {
        for (var n = 0; n < type.weight; n++) bag.push(type);
      });
      shuffle(bag);
    }
    return bag.pop();
  }

  function sortingShipment() {
    var shipment = Array.from({ length: SORT_CRATES }, nextType);
    var briefing = [0, 1, 3, 2];
    briefing.forEach(function (type, index) {
      var swap = shipment.findIndex(function (item, position) {
        return position >= index && item === PRESENT_TYPES[type];
      });
      var held = shipment[index];
      shipment[index] = shipment[swap];
      shipment[swap] = held;
    });
    var eligible = [];
    var intact = 0;
    shipment.forEach(function (type, index) {
      if (type.damaged) return;
      intact++;
      if (index >= briefing.length) eligible.push(index);
    });
    // Keep the slow tutorial examples and convert one quarter of the intact shipment.
    shuffle(eligible);
    eligible.slice(0, Math.round(intact / 4)).forEach(function (index, count) {
      shipment[index] = Object.assign({}, PRESENT_TYPES[3 + count % 2], { points: shipment[index].points });
    });
    return shipment;
  }

  function travelTime(speed, windowWidth) {
    return (SPAWN_X - TARGET + windowWidth) / speed;
  }

  function planRound() {
    bag = [];
    var deck = [];
    var next = FIRST_SPAWN;
    var speed = SPEED;
    function add(type, lane, number, jam, weave) {
      deck.push({ at: next, y: LANES[lane], speed: speed, batch: number, type: type, jam: jam,
        weave: weave });
    }
    if (sorting) {
      var shipment = sortingShipment();
      for (var i = 0; i < SORT_CRATES; i++) {
        if (i === 4) next += travelTime(speed, 0) - travelTime(SPEED, 0);
        speed = i < 4 ? SPEED * 0.72 : SPEED;
        add(shipment[i], i < 4 ? 2 : i * 3 % LANES.length);
        next += i < 4 ? 1.15 : INTERVAL;
      }
    } else if (loading) {
      LOAD_SECTIONS.forEach(function (section, index) {
        var nextSpeed = SPEED * section.speed;
        // Preserve the gap between sections at the bow when the next shipment moves faster.
        if (index) next += travelTime(speed, 0) - travelTime(nextSpeed, 0);
        speed = nextSpeed;
        for (var i = 0; i < section.count; i++) {
          var straight = i % 4 === 3;
          var lane = straight ? Math.floor(i / 4) % LANES.length : i * 3 % LANES.length;
          add(nextType(), lane, index + 1, false, straight ? 0 : section.weave);
          next += INTERVAL;
        }
      });
    } else {
      var rates = [0.84, 1.06, 1.3, 1.3];
      for (var number = 1; number <= 4; number++) {
        speed = SPEED * rates[number - 1] * 1.15 * 1.10;
        var value = 0;
        var index = 0;
        while (value < BATCH_VALUE) {
          var type = nextType();
          var lane = number === 1 ? [1, 2, 1, 2, 3, 2][index % 6] : index * 3 % LANES.length;
          add(type, lane, number);
          value += Math.max(0, type.points);
          if (type.points > 1) {
            // A two-lane gap keeps both boxes readable at the same belt position.
            add(PRESENT_TYPES[0], (lane + 2) % LANES.length, number);
            value++;
          }
          index++;
          next += number === 1 ? 0.92 : number === 2 ? 0.75 : 0.65;
        }
        if (number < 4) {
          add(PRESENT_TYPES[4], 2, number, true);
          next += (SPAWN_X - TARGET) / speed + 1.25;
        }
      }
    }
    // The last shipment uses a diverter. Each parcel changes lanes before
    // reaching the bow. Paired presents exchange lanes together.
    const split=sorting?72:loading?96:deck.findIndex(p=>p.batch===4);
    deck.forEach((p,i)=>{
      if(i<split || p.jam)return;
      const lane=LANES.indexOf(p.y);
      const offset=sorting?1:loading?2:3;
      p.divert=LANES[(lane+offset)%LANES.length];
    });
    roundDeck = deck;
    var last = deck[deck.length - 1];
    return last.at + travelTime(last.speed, HIT_HALF_WIDTH) + 0.12;
  }

  function resetBelt() {
    score = 0;
    sorted = 0;
    cargo = cargoButtons.map(function () { return []; });
    selectedBay = 0;
    jammed = null;
    jamTime = 0;
    runaway=0;surgeAt=0;
    jamTaps = 0;
    batch = 0;
    finalDispatch = false;
    departure = 0;
    beltTime = 0;
    beltTravel = 0;
    deadline = planRound();
    timeLeft = deadline;
    bowsLeft = roundDeck.filter(function (entry) { return !entry.jam; }).length;
    played = 0;lastRaid = -1;
    spawned = 0;
    parcels = [];
    bowT = 0;
    missTime = 0;
    damageWarningTime = 0;
    shake = 0;
    markY = 262;
    lastWord = 'Wait';
    lastKind = '';
    lives = readLives();
  }

  var scrapsUntil=0,tornGift=null;
  var beltPost, checkedShipment;
  function canResumeBelt(){
    // A checkpoint must leave enough usable packages for a winning run.
    const ahead=roundDeck.slice(spawned).filter(item=>!item.jam);
    const good=ahead.filter(item=>!item.type.damaged);
    if(sorting)return sorted+ahead.length-good.length+Math.min(bowsLeft,good.length)>=SORT_GOAL;
    if(loading)return cargo.reduce((n,b)=>n+b.length,0)+Math.min(bowsLeft,good.length)>=LOAD_GOAL;
    return score+good.slice(0,bowsLeft).reduce((n,item)=>n+item.type.points,0)>=NEED;
  }
  function saveBelt(){
    // Keep the actual deck and in-flight parcels. Type objects hold artwork.
    beltPost={divert:roundDeck[spawned-1]?.divert!==undefined,roundDeck,spawned,batch,deadline,beltTime,beltTravel,bowsLeft,score,sorted,
      markY,played,selectedBay,surgeAt,runaway,cargo:cargo.map(b=>b.slice()),
      parcels:parcels.filter(p=>p.loadedAt===undefined&&p.rejectedAt===undefined).map(p=>({...p}))};
    window.Field?.checkpoint(beltPost.divert?'Checkpoint • Track the lane change before the bow':'Belt checkpoint');
  }
  function beginRun() {
    scrapsUntil=0;checkedShipment=-1;
    if(!window.Field?.begin(state==='over' && !!beltPost))beltPost=null;
    clearMovement();
    resetBelt();
    if(beltPost){
      ({roundDeck,spawned,batch,deadline,beltTime,beltTravel,bowsLeft,score,sorted,
        markY,played,selectedBay,surgeAt,runaway}=beltPost);
      parcels=beltPost.parcels.map(p=>({...p}));
      cargo=beltPost.cargo.map(b=>b.slice());
      timeLeft=deadline-beltTime;
      window.Field?.note('Back at the belt checkpoint');
    }
    victorySent = false;
    state = 'play';
    startSheet.hidden = true;
    pauseSheet.hidden = true;
    winSheet.hidden = true;
    outSheet.hidden = true;
    hintEl.hidden = false;
    renderHud();
    say(objective);
  }

  function openPause() {
    if (state !== 'play') return;
    state = 'pause';
    clearMovement();
    pauseSheet.hidden = false;
  }

  function closePause() {
    if (state !== 'pause') return;
    state = 'play';
    pauseSheet.hidden = true;
    lastFrame = performance.now();
  }

  function giveUp() {
    if (state !== 'pause') return;
    state = 'title';
    pauseSheet.hidden = true;
    startSheet.hidden = false;
    lives = readLives();
    say('Gave up. The run was not finished.');
  }

  function win() {
    var seconds;
    if (state === 'win') return;
    seconds = Math.max(0, Math.round(played));
    state = 'win';
    if(packing)window.Field?.score(score);
    clearMovement();
    winTimeEl.textContent = 'Finished in ' + seconds + ' seconds.';
    winSheet.hidden = false;
    say('Level cleared in ' + seconds + ' seconds.');
    if (!victorySent) {
      victorySent = true;
      window.dispatchEvent(new CustomEvent('wrapping-line:complete', {
        detail: { seconds: seconds }
      }));
      if (window.parent !== window) {
        var relay = { type: 'wrapping-line:complete', detail: { seconds: seconds } };
        try {
          var relayRun = new URLSearchParams(location.search).get('runId');
          if (relayRun) relay.runId = relayRun;
        } catch (ignoreRelay) {}
        window.parent.postMessage(relay, (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '*');
      }
    }
  }

  function endRun(reason) {
    var line = window.TrentGameOver('wrap', sorting ? 0 : loading ? 2 : 1);
    var hint = document.getElementById('out-detail');
    hint.hidden = reason !== 'jam';
    if (!hint.hidden) hint.textContent = 'Tap Clear jam ' + JAM_TAPS + ' times within ' + JAM_SECONDS + ' seconds on your next try.';
    state = 'over';
    if(reason==='jam')window.Field?.hit('Belt jammed');
    clearMovement();
    hintEl.hidden = true;
    outSheet.querySelector('p').textContent = line;
    const title = window.Field?.failureTitle || 'Game over';
    outSheet.querySelector('h1').textContent = title;
    outSheet.hidden = false;
    say(title + '. ' + line);
  }

  function startFinalDispatch() {
    finalDispatch = true;
    parcels = parcels.filter(function (parcel) { return parcel.loadedAt !== undefined; });
    roundDeck = [{
      at: beltTime + 0.35, y: LANES[2], speed: SPEED * 0.65, type: PRESENT_TYPES[2], final: true
    }];
    spawned = 0;
    bowsLeft = 1;
    deadline = beltTime + FINAL_SECONDS;
    lastWord = 'Ready';
    say('All four bays are full. Load the oversized gift when it reaches the bow.');
  }

  function loseLife(message) {
    window.Field?.hit('Life lost');
    lives -= 1;
    if (lives <= 0) endRun('lives');
    else say(message + ' ' + lives + (lives === 1 ? ' life left.' : ' lives left.'));
  }

  function missedDiscard() {
    score -= MISSED_DAMAGE_COST;
    lastWord = '-' + MISSED_DAMAGE_COST;
    lastKind = 'bad';
    damageWarningTime = DAMAGE_WARNING_SECONDS;
    say(damageWarning.textContent);
  }

  function meetPresent(parcel) {
    var points = parcel.type.points;
    parcel.hit = true;
    parcel.wrappedAt = visualTime;
    if (parcel.final) {
      bowsLeft = 0;
      departure = DEPARTURE_SECONDS;
      lastWord = 'Loaded';
      lastKind = 'good';
      if (window.TrentSfx) window.TrentSfx.play('bell');
      say('Final gift loaded. The sleigh is away!');
      return;
    }
    if (!parcel.type.damaged) {
      bowT = 0.36;
      lastKind = 'good';
      if (window.TrentSfx) window.TrentSfx.play(points > 1 ? 'bell' : 'bow');
      if (window.TrentSfx && !sorting) {
        window.TrentSfx.play(loading ? (points > 1 ? 'foley-impact-b' : 'foley-impact-a') : 'paper');
      }
      if (sorting) {
        sorted++;
        lastWord = 'Kept';
        say('Good crate kept. ' + sorted + ' sorted.');
        if (sorted >= SORT_GOAL) win();
      } else if (loading) {
        parcel.loadedAt = visualTime;
        parcel.bay = selectedBay;
        parcel.slot = cargo[selectedBay].length;
        cargo[selectedBay].push(parcel.type);
        lastWord = 'Loaded';
        say('Bay ' + (selectedBay + 1) + ': ' + cargo[selectedBay].length + ' of ' + BAY_CAPACITY + '.');
        if (cargo.every(function (bay) { return bay.length === BAY_CAPACITY; })) startFinalDispatch();
      } else {
        var centered = Math.abs(parcel.x - TARGET) <= BONUS_WINDOW;
        score += points + Number(centered);
        lastWord = centered ? '+' + (points + 1) + ' ★' : '+' + points;
        say((centered ? 'Center wrap. ' : '') + score + ' points.');
      }
      return;
    }
    if (packing) missedDiscard();
    else {
      lastWord = 'Damaged';
      lastKind = 'bad';
    }
    parcel.explodedAt = visualTime;
    window.Front?.sound('glass-crack',.6);
    parcel.explodedX = parcel.x;
    if (!reduceMotion()) shake = 6;
    if (window.TrentSfx) window.TrentSfx.play(parcel.type.id === 'torn' ? 'paper' : 'foley-impact-a');
    loseLife('Damaged box.');
  }

  function selectedParcel() {
    var closest = finalDispatch ? FINAL_WINDOW : HIT_HALF_WIDTH;
    var box = null;
    for (var i = 0; i < parcels.length; i++) {
      var candidate = parcels[i];
      var gap = Math.abs(candidate.x - TARGET);
      if (!candidate.judged && !candidate.jam && gap <= closest &&
          Math.abs(candidate.y - markY) <= (candidate.final ? 39 : MEET)) {
        box = candidate;
        closest = gap;
      }
    }
    return box;
  }

  function tryWrap() {
    if (state !== 'play' || bowsLeft === 0 || jammed || departure) return;
    hintEl.hidden = true;
    if (selectedBayFull()) {
      lastWord = 'Bay full';
      lastKind = 'bad';
      renderHud();
      // Restart even on consecutive taps while the same warning is visible.
      beltMessage.classList.remove('bay-full');
      void beltMessage.offsetWidth;
      beltMessage.classList.toggle('bay-full', true);
      say(beltMessage.textContent);
      return;
    }
    var box = selectedParcel();
    if (!finalDispatch) bowsLeft--;
    if (box) {
      box.judged = true;
      meetPresent(box);
    } else {
      lastWord = 'Miss';
      lastKind = 'bad';
      missTime = 0.85;
      if (window.TrentSfx) window.TrentSfx.play('miss');
      say(finalDispatch ? 'Line up with the final gift and try again.'
        : 'Miss. ' + bowsLeft + (bowsLeft === 1 ? ' bow left.' : ' bows left.'));
    }
    if (!sorting && !finalDispatch && !bowsLeft && state === 'play' && (loading || score < NEED)) {
      endRun('bows');
    }
  }

  function tryReject() {
    if (loading || state !== 'play' || jammed) return;
    var box = selectedParcel();
    if (!box) return;
    hintEl.hidden = true;
    var damaged = Boolean(box.type.damaged);
    if (packing && !damaged) {
      say('That package is still good. Wrap it instead.');
      return;
    }
    box.rejectedAt = visualTime;
    box.judged = true;
    lastWord = damaged ? (sorting ? 'Rejected' : 'Discarded') : 'Good crate';
    lastKind = damaged ? 'good' : 'bad';
    if (damaged) {
      if (window.TrentSfx) window.TrentSfx.play('paper');
      if (sorting) {
        sorted++;
        say('Damaged crate sent to scrap. ' + sorted + ' sorted.');
        if (sorted >= SORT_GOAL) win();
      } else say('Damaged package sent to waste.');
    } else {
      if (window.TrentSfx) window.TrentSfx.play('miss');
      loseLife('That crate was intact.');
    }
  }

  wrapButton.addEventListener('click', tryWrap);
  rejectButton.addEventListener('click', tryReject);
  cargoButtons.forEach(function (button, i) {
    button.addEventListener('click', function () {
      if (state === 'play' && !finalDispatch) selectedBay = i;
    });
  });
  clearJamButton.addEventListener('click', function () {
    if (state !== 'play' || !jammed) return;
    jamTaps++;
    if (window.TrentSfx) window.TrentSfx.play('lever');
    if (jamTaps < JAM_TAPS) return;
    jammed.rejectedAt = visualTime;
    jammed = null;
    if (window.TrentSfx) window.TrentSfx.play('foley-metal-a');
    runaway=5;
    window.Field?.note('Belt surging • Rapid wrap!',1400);
    lastWord = 'Cleared';
    lastKind = 'good';
    say('Jam cleared. Get ready for the next batch.');
  });

  function update(dt) {
    const second = spawned>0 && roundDeck[spawned-1]?.divert!==undefined;
    if((!beltPost || (second && !beltPost.divert)) && !jammed && !departure && !finalDispatch && spawned>=roundDeck.length*.40 && lives>0 && checkedShipment!==spawned){
      checkedShipment=spawned;
      if(canResumeBelt())saveBelt();
    }
    if(loading&&batch>=2&&batch>surgeAt&&!finalDispatch&&!departure){
      surgeAt=batch;runaway=4;
      window.Field?.note('Drive slipping • Fast belt!',1200);
      window.TrentSfx?.play('foley-metal-b');
    }
    if(runaway>0){runaway=Math.max(0,runaway-dt);dt*=1.26;}
    if (bowT > 0) bowT -= dt;
    if (missTime > 0) missTime -= dt;
    if (damageWarningTime > 0) damageWarningTime -= dt;
    if (departure) {
      departure = Math.max(0, departure - dt);
      if (!departure) win();
      return;
    }
    if (jammed) {
      jamTime = Math.max(0, jamTime - dt);
      if (jamTime === 0) endRun('jam');
      return;
    }
    var direction = Number(holding(controls[1])) - Number(holding(controls[0]));
    if (direction) moveMark(direction * MARK_SPEED * dt);
    beltTime += dt;
    beltTravel += dt * (roundDeck[Math.max(0, spawned - 1)]?.speed || SPEED);
    timeLeft = deadline - beltTime;
    while (spawned < roundDeck.length && roundDeck[spawned].at <= beltTime) {
      var entry = roundDeck[spawned++];
      parcels.push(Object.assign({ x: SPAWN_X, judged: false, hit: false, laneY: entry.y }, entry));
      if (entry.batch && entry.batch !== batch) {
        batch = entry.batch;
        say(loading ? 'Section ' + batch + ' of ' + LOAD_SECTIONS.length + '.' : 'Batch ' + batch + ' of 4.');
      }
    }
    for (var i = parcels.length - 1; i >= 0; i--) {
      var parcel = parcels[i];
      if (parcel.loadedAt !== undefined) {
        if (visualTime - parcel.loadedAt >= LOAD_SECONDS) parcels.splice(i, 1);
        continue;
      }
      if (parcel.rejectedAt !== undefined) {
        if (visualTime - parcel.rejectedAt > 0.5) parcels.splice(i, 1);
        continue;
      }
      parcel.x -= parcel.speed * dt;
      if(parcel.divert!==undefined){
        const t=Math.min(1,Math.max(0,((SPAWN_X-parcel.x)/(SPAWN_X-TARGET)-.12)/.46));
        parcel.y=parcel.laneY+(parcel.divert-parcel.laneY)*t*t*(3-2*t);
      } else if (loading && (parcel.final || parcel.weave)) {
        var center = (MARK_MIN + MARK_MAX) / 2;
        var amplitude = parcel.final ? 46 : (MARK_MAX - MARK_MIN) / 2;
        var phase = LANES.indexOf(parcel.laneY) * Math.PI / 2;
        var target = center + amplitude * Math.sin((SPAWN_X - parcel.x) * GIFT_SWAY_RATE + phase);
        parcel.y = parcel.laneY + (target - parcel.laneY) * (parcel.final ? 1 : parcel.weave);
      }
      if (parcel.jam && parcel.x <= TARGET) {
        parcel.x = TARGET;
        jammed = parcel;
        jamTime = JAM_SECONDS;
        jamTaps = 0;
        lastWord = 'Jammed';
        lastKind = 'bad';
        if (window.TrentSfx) window.TrentSfx.play('foley-metal-b');
        say('Belt jam. Tap Clear jam rapidly, ' + JAM_TAPS + ' times within ' + JAM_SECONDS + ' seconds.');
        return;
      }
      if (parcel.final && parcel.x < TARGET - FINAL_WINDOW) {
        parcel.x = SPAWN_X;
        say('The oversized gift is coming around again.');
      }
      if (packing && !parcel.jam && !parcel.judged && parcel.type.damaged && parcel.x < TARGET - HIT_HALF_WIDTH) {
        parcel.judged = true;
        missedDiscard();
      }
      if(!parcel.jam&&parcel.type.damaged&&!parcel.hit&&!parcel.rejectedAt && parcel.x<148){
        tornGift=parcel.type;scrapsUntil=visualTime+.86;parcels.splice(i,1);
        window.TrentSfx?.play('paper',.65);
        continue;
      }
      if (parcel.x < -90) parcels.splice(i, 1);
    }
    if (timeLeft <= 0 && damageWarningTime <= 0) {
      if (packing && score >= NEED) win();
      else endRun('time');
    }
  }

  function trentFrame() {
    var step;
    if (bowT > 0) {
      step = Math.floor((0.36 - bowT) / 0.09);
      step = Math.max(0, Math.min(3, step));
      return 2 + step;
    }
    if (reduceMotion()) return 0;
    return Math.floor(visualTime * 1000 / 520) % 2;
  }

  function drawCover(img) {
    var scale;
    var dw;
    var dh;
    if (!imageReady(img)) return;
    scale = Math.max(cssW / view.s / img.naturalWidth, cssH / view.s / img.naturalHeight);
    dw = img.naturalWidth * scale;
    dh = img.naturalHeight * scale;
    cargoAnchor={x:VIEW_W/2+dw*.201,y:(cssH/view.s-dh)/2-view.oy/view.s+dh*.418,scale:dw/844};
    ctx.drawImage(img, (VIEW_W - dw) / 2, (cssH / view.s - dh) / 2 - view.oy / view.s, dw, dh);
  }

  function shopLight(x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(x, y);ctx.scale(rx, ry);
    var fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, color);fade.addColorStop(1, 'transparent');
    ctx.fillStyle = fade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function drawIntakeDock() {
    var time = reduceMotion() ? 0 : visualTime;
    shopLight(215, 92, 156, 112, 'rgba(100,145,179,.33)');
    var crossing = (time * .16) % 1;
    if (!reduceMotion() && crossing < .65) {
      shopLight(101 + crossing * 244, 86, 30, 39, 'rgba(33,51,66,.55)');
    }
    var tier = Math.min(3, Math.floor(sorted / (SORT_GOAL / 3)));
    if (!imageReady(goodBoxImg)) return;
    ctx.save();
    ctx.filter = 'brightness(.73) saturate(.45)';
    for (var crate = 0; crate < tier * 2; crate++) {
      // Small, shadowed stock at the loading door stays behind the active conveyor.
      var x = 685 + (crate % 3) * 31;
      var y = 192 - (crate >= 3 ? 25 : 0);
      ctx.drawImage(goodBoxImg, x, y, 30, 27);
    }
    ctx.restore();
  }

  function drawWrappingShop() {
    const time=reduceMotion()?0:visualTime;
    // The dispatch stack is behind the worker and out of the live lanes.
    const stacked=Math.min(15,Math.floor(16*Math.max(0,score)/NEED));
    if(stacked){
      Winter.contact(ctx,326,306,83,12,.75);
      for(let n=0;n<stacked;n++){
        const col=n%5,row=Math.floor(n/5);
        drawGift(PRESENT_TYPES[(n+row)%3],273+col*27,291-row*24,31);
      }
    }
    shopLight(348,145,177,183,'rgba(255,187,92,.18)');
    shopLight(243,195,138,174,'rgba(137,194,234,.12)');
    for(let i=0;i<9;i++){
      shopLight(430+i*35,31+12*Math.sin(i*.65),27,24,
        'rgba(248,154,61,'+(.13+.09*Math.sin(time*2+i))+')');
    }
  }

  // A rack of live rollers shares its centre lines with the aiming and
  // diversion logic. Keep the top of each belt at the parcel's bottom edge.
  function drawConveyors(){
    if(!imageReady(beltImg))return;
    const w=beltImg.naturalWidth,h=beltImg.naturalHeight;
    const left=TARGET-36, right=Math.max(SPAWN_X,(cssW-view.ox)/view.s+24);
    const travel=reduceMotion()?0:beltTravel;
    Winter.contact(ctx,660,377,339,22,.92);
    ctx.save();
    if(jammed&&!reduceMotion())ctx.translate(2*Math.sin(visualTime*32),0);
    for(const x of [left+13,left+167,left+366,right-38]){
      const post=ctx.createLinearGradient(x,0,x+15,0);
      post.addColorStop(0,'#161418');post.addColorStop(.27,'#866b50');
      post.addColorStop(.58,'#453c34');post.addColorStop(1,'#18181a');
      ctx.fillStyle=post;ctx.fillRect(x,168,15,206);
      Winter.contact(ctx,x+7,375,27,6,.8);
    }
    for(const y of LANES){
      const top=y+21;
      ctx.drawImage(beltImg,0,0,w,h*.72,left,top,right-left,27);
      ctx.save();
      ctx.beginPath();ctx.rect(left+41,top+2,right-left-94,5);ctx.clip();
      for(let x=left-travel%170;x<right;x+=170)
        ctx.drawImage(beltImg,w*.21,h*.09375,w*.55,h*.109375,x,top+2,171,5);
      ctx.restore();
      if(Math.abs(markY-y)<=MEET)shopLight(TARGET,top,72,23,'rgba(255,185,64,.55)');
    }
    ctx.restore();
  }

  function drawLoadingThreshold() {
    var time = reduceMotion() ? 0 : visualTime;
    var load = cargo.reduce(function (count, bay) { return count + bay.length; }, 0) / LOAD_GOAL;
    shopLight(544, 115, 175, 116, 'rgba(106,146,183,.23)');
    shopLight(407, 112, 126, 92, 'rgba(244,177,104,' + (.14 + load * .31) + ')');
    shopLight(663, 113, 102, 85, 'rgba(244,188,119,' + (.12 + load * .25) + ')');
    if (departure || state === 'win') {
      var ramp = departure ? 1 - departure / DEPARTURE_SECONDS : 1;
      shopLight(552, 158, 180, 61, 'rgba(254,213,148,' + (.18 + ramp * .44) + ')');
    }
    ctx.strokeStyle = '#493c31';
    ctx.lineWidth = 4;
    ctx.beginPath();ctx.moveTo(716, 58);ctx.lineTo(799, 58);ctx.stroke();
    for (var strap = 0; strap < 3; strap++) {
      var x = 724 + strap * 31;
      ctx.beginPath();ctx.moveTo(x, 58);ctx.quadraticCurveTo(x - 4, 103, x + 7, 104);ctx.quadraticCurveTo(x + 17, 102, x + 12, 65);ctx.stroke();
    }
    if (!reduceMotion()) for (var drift = 0; drift < 7; drift++) {
      var flow = (time * .38 + drift * .21) % 1;
      shopLight(370 + flow * 299, 170 + Math.sin(flow * Math.PI + drift) * 13,
        24 + flow * 47, 5, 'rgba(218,231,241,' + Math.sin(flow * Math.PI) * .29 + ')');
    }
  }

  function drawTornFlames(x, y, size, phase) {
    if (!imageReady(tornFlamesImg)) return;
    var frame = reduceMotion() ? 2 : Math.floor(visualTime * 12 + phase) % 6;
    var sw = tornFlamesImg.naturalWidth / 3;
    var sh = tornFlamesImg.naturalHeight / 2;
    ctx.drawImage(tornFlamesImg, frame % 3 * sw, Math.floor(frame / 3) * sh, sw, sh,
      x - size / 2, y - size * 0.87, size, size);
  }

  function drawBox(parcel) {
    var damaged = parcel.type.damaged;
    var accent = damaged ? '#9a3538' : ({ plain: '#eee1bf', ribbon: '#44886f', gilt: '#e7b745' })[parcel.type.id];
    ctx.save();
    ctx.translate(parcel.x, parcel.y);
    var scale = parcel.final ? 1.32 : 0.75;
    var jamPulse = parcel === jammed ? .92 + (reduceMotion() ? 0 : .04 * Math.sin(visualTime * 27)) : 1;
    ctx.scale(scale, scale * jamPulse);
    var art = goodBoxImg;
    if (parcel.type.id === 'torn') art = tornBoxImg;
    if (parcel.type.id === 'crushed') {
      art = damagedBoxImg;
      ctx.rotate(-.17);
    }
    if (imageReady(art)) {
      var h = 88 * art.naturalHeight / art.naturalWidth;
      ctx.drawImage(art, -44, -h * .5, 88, h);
      if (parcel.type.id === 'torn') drawTornFlames(25, -h * 0.29, 49, parcel.at * 7);
      if (!damaged && !sorting && !loading) {
        ctx.fillStyle = accent;
        ctx.fillRect(-13, 0, 26, 15);
        ctx.fillStyle = '#21332c';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 12px system-ui';
        ctx.fillText(String(parcel.type.points), 0, 8);
      }
      ctx.restore();
      return;
    }
    ctx.fillStyle = damaged ? '#80614d' : '#c99458';
    roundBox(-39, -25, 78, 56);
    ctx.fillStyle = damaged ? '#ae7b60' : '#e2ad6d';
    ctx.fillRect(-37, -22, 74, 15);
    ctx.fillStyle = accent;
    ctx.fillRect(-7, -24, 14, 54);
    ctx.fillStyle = '#fff2d7';
    ctx.fillRect(14, 1, 16, 9);
    if (damaged) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#3d231d';
      ctx.beginPath();
      ctx.moveTo(-28,-21);
      ctx.lineTo(-14,-4);
      ctx.lineTo(-23,7);
      ctx.lineTo(-6,29);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoxBurst(parcel) {
    var phase = (visualTime - parcel.explodedAt) / .46;
    Front.light(ctx,parcel.x,parcel.y,307,1-phase);
    if (phase >= 1) return;
    var count = reduceMotion() ? 5 : 15;
    ctx.save();
    ctx.globalAlpha = 1 - phase;
    if (parcel.type.id === 'crushed' && imageReady(damagedBoxImg)) {
      var spread = 24 * phase;
      ctx.drawImage(damagedBoxImg, parcel.explodedX - 32 - spread, parcel.y - 16 + phase * 14, 64 + spread * 2, 32 * (1 - phase * .8));
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#ffc45d';
    for (var index = 0; index < count; index++) {
      var angle = index * Math.PI * 2 / count;
      var radius = 8 + phase * (35 + (index % 4) * 9);
      ctx.beginPath();
      ctx.arc(parcel.explodedX + Math.cos(angle) * radius, parcel.y + Math.sin(angle) * radius, 3 + index % 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function paintFallback(parcel, size) {
    var x = parcel.x;
    var y = parcel.y;
    var w = size;
    var h = size * 0.78;
    var id = parcel.type.id;
    ctx.save();
    ctx.translate(x, y);
    if (id === 'crushed') {
      ctx.scale(1.12, 0.72);
      ctx.fillStyle = '#b43338';
      roundBox(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#e7d3a4';
      ctx.beginPath();
      ctx.moveTo(-8, -h * 0.2);
      ctx.lineTo(10, 4);
      ctx.lineTo(-2, h * 0.28);
      ctx.lineTo(-16, 2);
      ctx.fill();
    } else if (id === 'torn') {
      ctx.fillStyle = '#c4a574';
      roundBox(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#efe2c4';
      ctx.beginPath();
      ctx.moveTo(w * 0.08, -h * 0.2);
      ctx.lineTo(w * 0.42, -h * 0.05);
      ctx.lineTo(w * 0.22, h * 0.34);
      ctx.lineTo(-4, h * 0.08);
      ctx.fill();
    } else if (id === 'gilt') {
      ctx.fillStyle = '#e2b84a';
      roundBox(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#f3e2a8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -h / 2);
      ctx.lineTo(0, h / 2);
      ctx.moveTo(-w / 2, 0);
      ctx.lineTo(w / 2, 0);
      ctx.stroke();
      ctx.fillStyle = '#c5363a';
      ctx.beginPath();
      ctx.ellipse(-12, -h * 0.42, 14, 8, -0.4, 0, Math.PI * 2);
      ctx.ellipse(12, -h * 0.42, 14, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'ribbon') {
      ctx.fillStyle = '#a32632';
      roundBox(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#2f8a45';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, -h / 2);
      ctx.lineTo(0, h / 2);
      ctx.moveTo(-w / 2, -2);
      ctx.lineTo(w / 2, -2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#c9a36a';
      roundBox(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#8a6230';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -h / 2);
      ctx.lineTo(0, h / 2);
      ctx.moveTo(-w / 2, 0);
      ctx.lineTo(w / 2, 0);
      ctx.stroke();
      ctx.fillStyle = '#c5363a';
      ctx.beginPath();
      ctx.arc(0, -4, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function roundBox(x, y, w, h) {
    var r = 8;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function drawGift(type, x, y, size) {
    var img = type.img;
    if (imageReady(img)) {
      var height = size * img.naturalHeight / img.naturalWidth;
      ctx.drawImage(img, x - size / 2, y - height / 2, size, height);
    } else {
      paintFallback({ type: type, x: x, y: y }, size);
    }
  }

  function drawWrapMotion(parcel, progress) {
    if (!imageReady(wrapMotionImg) || progress <= 0 || progress >= 1) return;
    var frame = Math.min(3, Math.floor(progress * 4));
    var cell = wrapMotionImg.naturalWidth / 2;
    var ribbon = frame >= 2;
    var size = ribbon ? 45 : 65;
    var x = ribbon ? parcel.x : parcel.x - 30 + progress * 86;
    var lift = ribbon ? 33 + (1 - progress) * 28 : 16 + Math.sin(progress * Math.PI) * 12;
    ctx.save();
    ctx.globalAlpha = Math.min(1, progress * 14, (1 - progress) * 14);
    ctx.drawImage(wrapMotionImg, frame % 2 * cell, Math.floor(frame / 2) * cell,
      cell, cell, x - size / 2, parcel.y - lift, size, size);
    ctx.restore();
  }

  function drawParcels() {
    for (var i = 0; i < parcels.length; i++) {
      var parcel = parcels[i];
      if(parcel.loadedAt===undefined && parcel.explodedAt===undefined && parcel.rejectedAt===undefined)
        Winter.contact(ctx,parcel.x,parcel.y+26,38,8,.78);
      if (parcel.loadedAt !== undefined) {
        var progress = Math.min(1, (visualTime - parcel.loadedAt) / LOAD_SECONDS);
        var spot = cargoSpot(parcel.bay, parcel.slot);
        var size = 84 * LOAD_GIFT_SCALE;
        var settle = 1 - Math.pow(1 - progress, 3);
        drawGift(parcel.type, parcel.x + (spot.x - parcel.x) * settle,
          parcel.y + (spot.y - parcel.y) * settle, size + (16 - size) * settle);
      } else if (parcel.rejectedAt !== undefined) {
        var fall = (visualTime - parcel.rejectedAt) / 0.5;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, (1 - fall) * 2.2));
        drawBox(Object.assign({}, parcel, {
          x: parcel.x + (SCRAP_X - parcel.x) * fall,
          y: parcel.y + (SCRAP_Y - parcel.y) * fall * fall
        }));
        ctx.restore();
      } else if (parcel.explodedAt !== undefined) drawBoxBurst(parcel);
      else if (loading) {
        var giftSize = (parcel.final ? 120 : 84) * LOAD_GIFT_SCALE;
        drawGift(parcel.type, parcel.x, parcel.y, giftSize);
        if (parcel.type.id === 'torn') {
          drawTornFlames(parcel.x + giftSize * 0.27, parcel.y - giftSize * 0.30,
            giftSize * 0.56, parcel.at * 7);
        }
      }
      else if (parcel.hit) {
        var wrap = reduceMotion() ? 1 : Math.min(1, (visualTime - parcel.wrappedAt) / .27);
        if (wrap < 1) drawBox(parcel);
        ctx.save();
        ctx.beginPath();
        ctx.rect(parcel.x - 42, parcel.y - 42, 84 * wrap, 84);
        ctx.clip();
        drawGift(parcel.type, parcel.x, parcel.y, 84);
        ctx.restore();
        if (wrap > 0 && wrap < 1) {
          var foldX = parcel.x - 42 + wrap * 84;
          var edge = ctx.createLinearGradient(foldX - 8, 0, foldX + 4, 0);
          edge.addColorStop(0, 'rgba(255,246,219,0)');
          edge.addColorStop(.65, 'rgba(255,246,219,.72)');
          edge.addColorStop(1, 'rgba(50,31,20,.26)');
          ctx.fillStyle = edge;
          ctx.fillRect(foldX - 8, parcel.y - 35, 12, 70);
        }
        drawWrapMotion(parcel, wrap);
      }
      else drawBox(parcel);
    }
  }

  function drawScrapChute() {
    Winter.contact(ctx,SCRAP_X,SCRAP_Y+31,54,10,.84);
    if(!Winter.prop(ctx,'bin',SCRAP_X-43,SCRAP_Y-18,86,53)){
      ctx.fillStyle = '#624436';
      roundBox(SCRAP_X - 37, SCRAP_Y - 13, 74, 36);
      ctx.fillStyle = '#211d16';
      roundBox(SCRAP_X - 32, SCRAP_Y - 9, 64, 15);
    }
    ctx.save();ctx.shadowColor='#230d08';ctx.shadowBlur=3;
    ctx.fillStyle = '#fff1dc';
    ctx.font = '700 11px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('SCRAP', SCRAP_X, SCRAP_Y + 19);ctx.restore();
  }

  function cargoSpot(bay, slot) {
    return { x: bayLeft + 8 + bay * BAY_SPACING + slot % 4 * 13, y: bayTop + 57 - Math.floor(slot / 4) * 9 };
  }

  function drawCargo() {
    if (departure) {
      var progress = reduceMotion() ? 1 : 1 - departure / DEPARTURE_SECONDS;
      const anchor=cargoAnchor||{x:604,y:163,scale:1};
      const size=anchor.scale, x=anchor.x, y=anchor.y;
      const loaded=cargo.flat();
      const gift=i=>drawGift(loaded[i],x+(i/3%8-3.5)*11*size,y-Math.floor(i/24)*10*size,16*size);
      for(let i=0;i<loaded.length;i+=3)gift(i);
      // Race up to the runner, scramble over the rim, then settle behind the front row.
      const run=Math.min(1,progress/.33),climb=Math.max(0,Math.min(1,(progress-.33)/.34));
      const dx=140+(x-85*size-140)*run+78*size*climb;
      const dy=362+(y+51*size-362)*run-64*size*climb-35*size*Math.sin(Math.PI*climb);
      const pose=run<1?13+Math.floor(progress*36)%4:climb<.4?6:climb<1?7:progress<.78?9:0;
      Winter.mac(ctx,pose,dx,dy,76+(49*size-76)*run);
      for(let i=0;i<Math.min(24,loaded.length);i+=3)gift(i);
      return;
    }
    cargo.forEach(function (bay, index) {
      var x = bayLeft + index * BAY_SPACING;
      ctx.fillStyle = index === selectedBay ? '#355c3cee' : '#241912e8';
      roundBox(x, bayTop, 56, 66);
      ctx.font = '700 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff1dc';
      ctx.fillText('BAY ' + (index + 1), x + 28, bayTop + 16);
      bay.forEach(function (type, i) {
        if (parcels.some(function (parcel) { return parcel.bay === index && parcel.slot === i; })) return;
        var spot = cargoSpot(index, i);
        drawGift(type, spot.x, spot.y, 12);
      });
    });
  }

  function drawBow() {
    if (!imageReady(targetingBowImg)) return;
    var width = 78 * 0.65;
    var height = width * targetingBowImg.naturalHeight / targetingBowImg.naturalWidth;
    ctx.save();
    ctx.shadowColor = '#ffcd70';
    ctx.shadowBlur = 7;
    ctx.drawImage(targetingBowImg, TARGET - width / 2, markY - height / 2, width, height);
    ctx.restore();
  }

  function drawTrent() {
    var frame;
    var destH = 268;
    var footX = 214;
    var footY = 356;
    if (!imageReady(trentImg)) return;
    Winter.contact(ctx,footX,footY-1,65,13,.76);
    frame = trentFrame();
    if (!loading && !sorting && bowT > 0 && !reduceMotion() && imageReady(trentWorkImg)) {
      var workFrame = frame - 2;
      var anchor = workBootAnchors[workFrame];
      var cellW = trentWorkImg.naturalWidth / 2;
      var cellH = trentWorkImg.naturalHeight / 2;
      var workHeight = destH * .93;
      var workWidth = workHeight * cellW / cellH;
      ctx.drawImage(trentWorkImg, workFrame % 2 * cellW, Math.floor(workFrame / 2) * cellH,
        cellW, cellH, footX + 21 - anchor[0] * workWidth, footY - anchor[1] * workHeight,
        workWidth, workHeight);
      Aftermath.wound(ctx,235,227,15);
      return;
    }
    var frameW = trentImg.naturalWidth / 3;
    var frameH = trentImg.naturalHeight / 2;
    var width = destH * frameW / frameH;
    var lean = bowT > 0 && !reduceMotion() ? Math.sin(Math.PI * bowT / .36) * .058 : 0;
    ctx.save();
    ctx.translate(footX, footY);
    ctx.rotate(lean);
    ctx.drawImage(trentImg,
      frame % 3 * frameW, Math.floor(frame / 3) * frameH, frameW, frameH,
      -width / 2, -destH * 0.982, width, destH);
    Front.coat(ctx,17,0,232,played,9,1,false,false);
    ctx.restore();
  }

  function drawMiss() {
    if (missTime <= 0) return;
    ctx.save();
    ctx.font = '900 23px system-ui';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2a1013';
    ctx.fillStyle = '#ffb5ab';
    ctx.strokeText('MISS', TARGET - 30, markY);
    ctx.fillText('MISS', TARGET - 30, markY);
    ctx.restore();
  }

  function render() {
    var mag = reduceMotion() ? 0 : shake;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.setTransform(
      dpr * view.s, 0, 0, dpr * view.s,
      dpr * (view.ox + Math.sin(visualTime * 40) * mag),
      dpr * view.oy
    );
    drawCover(sceneImg);
    if(!sorting && !loading){
      Front.shaft(ctx,519,86,11,254,96,visualTime);
      for(const x of [186,321,414])Front.shaft(ctx,x,115,96,218,64,visualTime,true);
    }else if(loading){
      Front.drift(ctx,2,VIEW_W,248,80,visualTime,0,.42);
    }
    if (sorting) drawIntakeDock();
    else if (loading) drawLoadingThreshold();
    else drawWrappingShop();
    if(state==='play')Front.radio(9,played);
    const raid=played%14;
    if(!departure){
      if(sorting){
        Winter.contact(ctx,326,298,75,10,.57);
        Front.prop(ctx,11,326,298,89);
        Front.fire(ctx,366,288,28,visualTime);
      }
      if(raid>10&&!reduceMotion()){
        const age=raid-10;
        if(age<.1&&state==='play'&&lastRaid!==Math.floor(played/14)){
          Front.sound('blast',.57);lastRaid=Math.floor(played/14);
        }
        Front.light(ctx,363,58,500,.84-age);
        for(let j=0;j<23;j++){
          const t=Math.max(0,age-j*.055),x=24+(j*317)%786;
          ctx.fillStyle='#755337ac';ctx.fillRect(x+t*13,t*t*120,3+j%9,3+j%4);
          if(t>0&&t<1.48&&j%4===1){
            ctx.save();ctx.translate(x+t*21,t*t*165);ctx.rotate(j+t*7);
            const glass=ctx.createRadialGradient(-2,-3,1,0,0,8);
            glass.addColorStop(0,'#fff0ca');glass.addColorStop(.36,j%3?'#c02c1a':'#ecaf39');
            glass.addColorStop(1,'#390d0a');ctx.fillStyle=glass;
            ctx.beginPath();ctx.arc(0,0,8,.25,5.68);ctx.lineTo(1,0);ctx.fill();
            ctx.fillStyle='#deb96d';ctx.fillRect(-3,-11,6,4);ctx.restore();
          }
          if(t>1&&t<2&&j%3===0){
            const dust=t-1;
            ctx.save();ctx.globalAlpha=.38*Math.sin(dust*Math.PI);
            Winter.effect(ctx,0,3,x+21*dust,246+(j*31)%53-dust*28,54+61*dust);
            ctx.restore();
          }
        }
      }
    }else Front.prop(ctx,13,546,336,184,Math.sin(visualTime*5)*.025);
    if(!departure){
      const work=reduceMotion()||jammed?0:Math.sin(visualTime*3.6);
      const station=packing?336:394;
      Winter.contact(ctx,station,338,70,12,.78);
      if(imageReady(workbench)) ctx.drawImage(workbench,station-46,289,92,52);
      Winter.contact(ctx,station,296,49,9,.69);
      Aftermath.prop(ctx,sorting?5:4,station,298,80,work*.035);
    }
    drawConveyors();
    if (!loading) drawScrapChute();
    if (loading) {
      if(!departure&&cargoAnchor){
        ctx.save();
        ctx.translate(cargoAnchor.x,cargoAnchor.y);
        ctx.scale(cargoAnchor.scale,cargoAnchor.scale);
        var loaded=cargo.flat();
        for(var box=0;box<loaded.length;box+=3)
          drawGift(loaded[box],-44+(box/3%8)*11,-Math.floor(box/24)*10,16);
        ctx.restore();
      }
      drawCargo();
    }
    if(runaway>0&&!reduceMotion()){
      shopLight(750,292,120,110,'rgba(255,114,37,'+(.28+.14*Math.sin(visualTime*14))+')');
      for(var spark=0;spark<14;spark++){
        var a=(visualTime*2+spark*.258)%1;
        ctx.fillStyle='#ffca61';ctx.fillRect(694+spark*5-a*55,324-a*(34+spark*3),7,2);
      }
    }
    if (!departure) {
      drawParcels();
      drawBow();
      drawTrent();
      const chew=scrapsUntil-visualTime;
      const dogX=loading?166:140;
      Winter.contact(ctx,dogX,361,51,8,.71);
      const idle=reduceMotion()?0:visualTime%17;
      const pose=chew>0?8:idle>15?4:idle>12?3:idle>10?1:0;
      Winter.mac(ctx,pose,dogX,362+(chew>0?Math.sin(chew*26)*4:0),76);
      if(!pose&&!reduceMotion())Winter.vapor(ctx,dogX+25,349,visualTime*.85,.53,1);
      if(chew>0){
          if(tornGift)drawGift(tornGift,169,340+Math.sin(chew*26)*4,Math.max(4,chew*48));
        for(let n=0;n<12;n++){
          const age=.86-chew;
          ctx.fillStyle=n%2?'#c38446':'#ec5041';
          ctx.fillRect(161+Math.cos(n*2)*age*72,336-age*(139+n*4)+211*age*age,7,5);
        }
      }
      drawMiss();
    }
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    dpr = Math.min(window.Field?.density ?? Infinity, window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var controls = wrapButton.getBoundingClientRect();
    var playHeight = controls.top > 4 ? controls.top - 4 : cssH;
    view.s = Math.min(cssW / VIEW_W, playHeight / VIEW_H);
    if (view.s < 0.01) view.s = 0.01;
    view.ox = (cssW - VIEW_W * view.s) / 2;
    view.oy = (playHeight - VIEW_H * view.s) / 2;
    // Align the four cargo previews with the free space in the HUD. The
    // gift flight animation uses the same origin as the filled slots.
    bayLeft = (cssW * .33 - view.ox) / view.s - (BAY_SPACING * BAY_COUNT - 6) / 2;
    bayTop = (8 - view.oy) / view.s;
  }

  function loop(now) {
    var dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (window.Field?.tick(now, state==='play', state==='pause',render)) {
      requestAnimationFrame(loop);
      return;
    }
    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (state !== 'pause') visualTime += dt;
    if (state === 'play') {
      played += dt;
      update(dt);
      if (shake > 0) shake = Math.max(0, shake - dt * 18);
    }
    renderHud();
    render();
    requestAnimationFrame(loop);
  }

  function portraitWanted() {
    return window.TrentOrientation.blocked(true);
  }

  function syncPortrait() {
    var show = portraitWanted();
    portraitEl.hidden = !show || window.TrentOrientation.embedded;
    if (show && state === 'play') {
      rotateHold = true;
      openPause();
    } else if (!show && rotateHold && state === 'pause') {
      rotateHold = false;
      closePause();
    }
  }

  controls.forEach(function (control) {
    var button = control.button;
    button.addEventListener('pointerdown', function (event) {
      if (state !== 'play' || event.button !== 0 || control.pointer !== null) return;
      event.preventDefault();
      control.pointer = event.pointerId;
      button.setPointerCapture(event.pointerId);
      button.classList.add('held');
      if (!holding(controls[control.direction < 0 ? 1 : 0])) moveMark(control.direction * 8);
    });

    function release(event) {
      if (event.pointerId !== control.pointer) return;
      control.pointer = null;
      button.classList.toggle('held', holding(control));
    }

    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    button.addEventListener('click', function (event) {
      if (state === 'play' && event.detail === 0) moveMark(control.direction * 12);
    });
  });

  window.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === 'play') openPause();
      else if (state === 'pause') closePause();
      return;
    }
    if (state !== 'play') return;
    if (event.code === 'KeyX' && packing) {
      event.preventDefault();
      if (!event.repeat) tryReject();
      return;
    }
    if (event.code === 'Space' && event.target !== rejectButton && event.target !== wrapButton && event.target !== upButton && event.target !== downButton) {
      event.preventDefault();
      if (!event.repeat) tryWrap();
      return;
    }
    var control = controls.find(function (arrow) { return arrow.keys.includes(event.key); });
    if (!control) return;
    event.preventDefault();
    control.key = true;
    control.button.classList.add('held');
  });
  window.addEventListener('keyup', function (event) {
    var control = controls.find(function (arrow) { return arrow.keys.includes(event.key); });
    if (!control) return;
    control.key = false;
    control.button.classList.toggle('held', holding(control));
  });
  window.addEventListener('blur', clearMovement);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) openPause();
  });
  window.addEventListener('pagehide', function () { openPause(); });

  document.getElementById('start').addEventListener('click', beginRun);
  document.getElementById('resume').addEventListener('click', closePause);
  document.getElementById('give-up').addEventListener('click', giveUp);
  document.getElementById('retry').addEventListener('click', beginRun);
  document.getElementById('out-retry').addEventListener('click', beginRun);
  pauseBtn.addEventListener('click', function () {
    if (state === 'play') openPause();
    else if (state === 'pause') closePause();
  });
  window.TrentOrientation.subscribe(syncPortrait);
  window.addEventListener('resize', function () {
    resize();
    syncPortrait();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      resize();
      syncPortrait();
    });
  }

  resetBelt(false);
  renderHud(); // Set action visibility before measuring space above the buttons.
  resize();
  syncPortrait();
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
