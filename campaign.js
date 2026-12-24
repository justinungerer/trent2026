'use strict';

/* Campaign router. Continue codes live in this file. They are bookmarks, not security.
   The latest code is stored under trent-campaign-pin. Campaign resume does not read trent-quiz-cinema2.
   The prologue has no quiz. Chapters 1–10 each draw 10 questions from WWII-TRIVIA-BANK.md
   in trivia.js. Chapter 6 then launches Ribbonfall with the score mapped in quiz.js. */

var PIN_KEY = 'trent-campaign-pin';
var FILM_PLAYBACK_RATE = 1.15;
var OPENING_PLAYBACK_RATE = 1; // Keep the embedded score at its recorded tempo.
var FILM_VERSION = 'trent-blonde-intro-1';
var CHAPTER_CLOSING_ART_VERSION = 'blond-trent-2';
var CONTINUITY_FILM_VERSION = 'continuity-portrait-1';
var REVISED_FILM_VERSION = 'continuity-portrait-3';
var CONTINUITY_FILM_SECONDS = {
  'above-the-lanterns': 53,
  'beat-the-blackout': 51,
  'camp': 78,
  'chimney': 65,
  'clear-the-points': 50,
  'corridor-route': 53,
  'defend-the-workshop': 52,
  'depot-orders': 52,
  'escape-the-camp': 49,
  'freight-gate': 51,
  'frost': 84,
  'gatehouse-code': 54,
  'hold-the-gate': 53,
  'lights-across-the-valley': 50,
  'load-the-sleigh': 53,
  'night': 67,
  'normandy-crossing': 51,
  'out-of-the-cell': 54,
  'packing-line': 52,
  'prologue': 63,
  'rail': 82,
  'ramp-and-rally': 48,
  'ride-to-the-yard': 55,
  'road-to-the-sleigh': 53,
  'send-the-rescue-train': 51,
  'shelf': 82,
  'siding-signals': 50,
  'sort-the-first-crates': 52,
  'the-broken-dispatch': 50,
  'the-cell-passage': 52,
  'the-eaves': 54,
  'the-last-dispatch': 53,
  'the-listening-post': 57,
  'the-loading-spur': 49,
  'the-scout-screen': 50,
  'the-stable-escape': 50,
  'through-the-seawall': 49,
  'tower-routes': 49,
  'tower': 68,
  'wire': 71,
  'workshop-approach': 51,
  'wrap': 72,
  'yard-dispatches': 53,
  'yard': 78
};
var campaignRoot = document.getElementById('app');
var cinema = document.getElementById('cinema');
var ending = document.getElementById('ending');
var endingVideo = document.getElementById('ending-video');
var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

var active = null;
var pendingMissionUrl = '';
var missionLandscape = false;
var missionInstructionsAccepted = false;
var resumeEndingAfterTurn = false;
var introToken = 0;
var introRaf = 0;
var introDone = null;
var cleanupIntroVideo = null;
var openingTimer = 0;
var openingVideo = null;

var CREDITS = [
  'Creator', 'Director', 'Writer', 'Game Designer', 'Level Designer',
  'Producer', 'Developer', 'Gameplay Programmer', 'UI Designer',
  'Art Direction', 'Character Design', 'Animation', 'Cinematics',
  'Music', 'Sound Design', 'Research', 'Tester', 'Marketing'
];

var OPENING_FILM = {
  "id": "opening",
  "filmSeconds": 144,
  "captionFrames": [
    0,
    96,
    216,
    336,
    480,
    600,
    696,
    768,
    840,
    960,
    1056,
    1176,
    1344,
    1464,
    1560,
    1704,
    1800,
    1920,
    2016,
    2112,
    2184,
    2280,
    2424,
    2544,
    2640,
    2712,
    2784,
    2856,
    2976,
    3096,
    3168,
    3312
  ],
  "lines": [
    "December 1944",
    "“Dear Santa, you can keep the presents.”",
    "“Please bring Dad home for Christmas.”",
    "Santa tied a star to the bear meant for that little girl.",
    "Hitler signed the order himself. Break their will before dawn.",
    "“Take Santa alive.”",
    "Santa held the letter against his heart.",
    "",
    "They beat him to his knees and dragged him away.",
    "The bear with the little gold star fell into a drift.",
    "Two Nazi officers spread a map across the depot desk.",
    "For weeks, Buddy had spied on the Nazis from the top shelf.",
    "Tonight they laid out the whole raid beneath his feet.",
    "Santa would disappear behind the wire.",
    "Rudolph was already locked in the freight yard.",
    "The bombers were headed for the workshop.",
    "The night shift would be trapped inside.",
    "Buddy counted the sentry’s steps.",
    "Through the window, he saw a flash of red.",
    "Santa lifted his head.",
    "Santa was still alive.",
    "The guards could trace a single call. Buddy called Trent anyway.",
    "“It’s Buddy. I’ve seen Santa. He’s alive.”",
    "“They’re coming for the workshop. You have to—”",
    "Three men cut Buddy off in the alley.",
    "“Buddy?”",
    "One last sound. A blow. Then static.",
    "Hockey had taught Trent to see a gap before it opened.",
    "On skis he could get the warning through before the bombs fell.",
    "“Left wing, Mack.”",
    "“We warn the valley. Then we bring them all home.”",
    "Trent Saves Christmas"
  ]
};

var CAST_FILM = {
  "id": "cast",
  "filmSeconds": 86,
  "captionFrames": [
    0,
    161,
    321,
    482,
    642,
    774,
    886,
    1037,
    1198,
    1348,
    1499,
    1640,
    1772,
    1923
  ],
  "lines": [
    "Every Christmas since 1944, I’ve looked for two sets of tracks in the snow.",
    "One pair of boots. Four paws. Without them, the bells would have fallen silent forever.",
    "Before the war, he’d stay on the ice long after the other boys went home.",
    "Trent Ungerer. On the ice, he could see a gap before it opened.",
    "In combat, that split second could bring a friend home.",
    "Mack. Trent’s bulldog has always played left wing.",
    "When Trent loses the trail, Mack puts his nose to the snow.",
    "On his collar, a soldier’s tag. Turn it over and you’ll find one name. TRENT.",
    "Buddy. The elf on the shelf knows every guard by his boots.",
    "For weeks, the Nazis have planned their raids right under his feet.",
    "Rudolph. He knows the way to every house in the valley.",
    "Even in a blackout, the sleigh can follow his light.",
    "Santa Claus. He reads every letter, right down to the last word.",
    "“Let me tell you how Trent saved Christmas.”   — Santa Claus"
  ]
};

var CHAPTERS = [
  {
    id: 'prologue',
    number: 0,
    title: 'Landing at Normandy',
    kicker: 'Prologue',
    filmSeconds: 28,
    captionFrames: [0, 83, 212, 368, 543],
    lines: [
      "Prologue. Six months earlier…",
      "It’s June 1944. At dawn, Trent’s landing craft noses into the Normandy surf.",
      "The ramp drops. Cold water pours in, and a sea of wire rises beyond the breakers.",
      "Through the smoke, Trent glimpses the seawall. For a moment, it’s the only solid thing in the world.",
      "As Trent rushes forward, bullets fly past him and bombs explode all around."
    ],
    event: 'prologue:complete',
    path: './prologue/',
    pin: 'BEACH',
    nextId: 'night',
    intro: {
      pan: 'x',
      bg: 'prologue/art/beach.webp',
      layers: [
        { src: 'prologue/art/craft.webp', h: 0.3, x: 0.22, toX: 0.02, y: 0.8 },
        { src: 'prologue/art/seawall.webp', h: 0.46, x: 0.98, toX: 0.78, y: 0.78 },
        { src: 'prologue/art/trent.webp', h: 0.48, x: 0.18, toX: 0.62, y: 0.82, sheet: { fw: 539, start: 2, count: 6, ms: 125, still: 0 } }
      ]
    }
  },
  {
    id: 'night',
    number: 1,
    title: 'The Night Broadcast',
    kicker: 'Chapter 1',
    line: 'Buddy witnesses the raid and warns Trent before his radio goes silent. Trent and Mack must reach the relay crews before the bombers strike.',
    filmSeconds: 3727 / 24,
    captionFrames: [0, 96, 216, 336, 480, 600, 696, 768, 840, 960, 1056, 1176, 1344, 1464, 1560, 1704, 1800, 1920, 2016, 2112, 2184, 2280, 2424, 2544, 2640, 2712, 2784, 2856, 3008, 3119, 3271, 3391, 3511, 3583],
    videoVersion: 'night-letter-1',
    lines: [
      "December 1944",
      "“Dear Santa, you can keep the presents.”",
      "“Please bring Dad home for Christmas.”",
      "Santa tied a star to the bear meant for that little girl.",
      "Hitler signed the order himself. Break their will before dawn.",
      "“Take Santa alive.”",
      "Santa held the letter against his heart.",
      "",
      "They beat him to his knees and dragged him away.",
      "The bear with the little gold star fell into a drift.",
      "Two Nazi officers spread a map across the depot desk.",
      "For weeks, Buddy had spied on the Nazis from the top shelf.",
      "Tonight they laid out the whole raid beneath his feet.",
      "Santa would disappear behind the wire.",
      "Rudolph was already locked in the freight yard.",
      "The bombers were headed for the workshop.",
      "The night shift would be trapped inside.",
      "Buddy counted the sentry’s steps.",
      "Through the window, he saw a flash of red.",
      "Santa lifted his head.",
      "Santa was still alive.",
      "The guards could trace a single call. Buddy called Trent anyway.",
      "“It’s Buddy. I’ve seen Santa. He’s alive.”",
      "“They’re coming for the workshop. You have to—”",
      "Three men cut Buddy off in the alley.",
      "“Buddy?”",
      "One last sound. A blow. Then static.",
      "If Trent warned the relay crews, they could clear the workshop.",
      "One untested sleigh waited at the airstrip.",
      "Get there in time and he could fight the raid himself.",
      "Hockey had taught Trent to see a gap before it opened.",
      "On skis he could get the warning through before the bombs fell.",
      "“Left wing, Mack.”",
      "“We warn the valley. Then we bring them all home.”"
    ],
    story: 'Buddy’s radio has gone silent. Trent must warn the valley stations before the bombers reach the workshop.',
    event: 'blackout-run:complete',
    path: './blackout-run/',
    pin: 'NIGHT',
    quizPin: 'CARRIER7',
    nextId: 'frost',
    intro: {
      pan: 'x',
      bg: 'night-broadcast/art/scene.webp',
      layers: [
        { src: 'night-broadcast/art/radio.webp', h: 0.28, x: 0.22, toX: 0.4, y: 0.78 },
        { src: 'night-broadcast/art/trent.webp', h: 0.58, x: 0.78, toX: 0.58, y: 0.84, sheet: { fw: 235, start: 2, count: 4, ms: 160, still: 0 } }
      ]
    }
  },
  {
    id: 'frost',
    number: 2,
    title: 'Frosted Skies',
    kicker: 'Chapter 2',
    line: 'Trent and Mack fly the experimental sleigh against the scouts, bombers and flagship to save the crew and Santa’s delivery sleigh.',
    filmSeconds: 34,
    captionFrames: [0, 281, 417, 535, 652, 734],
    lines: [
      "The radio warned of a raid on Santa’s hidden workshop. Now the bombers are crossing the mountains. Trent climbs into his prototype sleigh, modified for aerial combat against the Luftwaffe.",
      "Trent’s sleigh climbs into the snow, its magic engine echoing off the frozen cliffs.",
      "Below the cloud line, the workshop’s lights shine through the fir trees.",
      "Just over the horizon, Trent spots the first squadron of German fighters.",
      "Trent reaches down and arms the sleigh’s weapons.",
      "Then he pushes the throttle to full power."
    ],
    story: "The bombers are already in the mountains. Down in the valley, Santa’s workshop is still lit.",
    event: 'frosted-skies:complete',
    path: './frosted-skies/',
    pin: 'SKY',
    quizPin: 'TAILWIND8',
    nextId: 'rail',
    intro: {
      pan: 'y',
      bg: 'frosted-skies/art/valley.webp',
      layers: [
        { src: 'frosted-skies/art/drone.webp', h: 0.1, x: 0.9, toX: 0.2, y: 0.34 },
        { src: 'frosted-skies/art/sleigh.webp', h: 0.16, x: 0.2, toX: 0.62, y: 0.52, bob: true }
      ]
    }
  },
  {
    id: 'rail',
    number: 3,
    title: 'White Rail',
    kicker: 'Chapter 3',
    line: 'The freight yard holds Rudolph. Trent has to reach him before the next train leaves. Trent pumps a handcar through the snow and shifts tracks to miss crates, gaps, and a lowered signal arm. Buddy marked a safe approach with two pennants.',
    filmSeconds: 43,
    captionFrames: [0, 110, 322, 451, 682, 820],
    continuity: {
      frameCount: 1968,
      captionFrames: [0, 282, 432, 726, 912, 1230, 1428, 1722],
      lines: [
        "The workshop survived. With the raid broken, Trent can follow the old warning to the freight yard where Rudolph was taken.",
        "Trent left the sleigh beneath the pines. Ahead, every mile belonged to the enemy.",
        "New intelligence reveals Rudolph’s whereabouts, sending Trent on a side mission. He’ll need all the help he can get to rescue Santa.",
        "Through the trees, Trent spots the railway that leads to Rudolph’s freight yard.",
        "He can’t land the sleigh too close without being spotted. Luckily, a handcar waits beside the signal shed, its iron wheels rimmed with frost.",
        "The valley fills with the drone of bombers as snow swallows the tracks ahead.",
        "At the yard entrance, a lantern swings in the wind. Someone is still working in there, and Trent has to get inside.",
        "Flying into the yard would give him away. The handcar gives him a way in beneath the trees."
      ]
    },
    lines: [
      "After saving the secret workshop, Trent resumes Operation Rescue Santa Claus.",
      "New intelligence reveals Rudolph’s whereabouts, sending Trent on a side mission. He’ll need all the help he can get to rescue Santa.",
      "Through the trees, Trent spots the railway that leads to Rudolph’s freight yard.",
      "He can’t land the sleigh too close without being spotted. Luckily, a handcar waits beside the signal shed, its iron wheels rimmed with frost.",
      "The valley fills with the drone of bombers as snow swallows the tracks ahead.",
      "At the yard entrance, a lantern swings in the wind. Someone is still working in there, and Trent has to get inside."
    ],
    story: "At the edge of the forest, a handcar waits on the railway to Rudolph.",
    event: 'white-rail:complete',
    path: './white-rail/',
    pin: 'RAIL',
    quizPin: 'COASTLINE4',
    nextId: 'yard',
    intro: {
      pan: 'x',
      bg: 'white-rail/art/rails.webp',
      layers: [
        { src: 'white-rail/art/handcar.webp', h: 0.26, x: 0.2, toX: 0.72, y: 0.8 },
        { src: 'white-rail/art/trent.webp', h: 0.4, x: 0.2, toX: 0.72, y: 0.64, sheet: { fw: 459, start: 0, count: 6, ms: 53, still: 0 } }
      ]
    }
  },
  {
    id: 'yard',
    number: 4,
    title: 'Special Delivery',
    kicker: 'Chapter 4',
    line: 'Trent and his bulldog Mack slip into the freight yard to find Rudolph and Buddy. While Mack sends the inspectors running, Trent takes the dispatches that identify Buddy’s depot.',
    filmSeconds: 30,
    captionFrames: [0, 146, 255, 419, 501, 583],
    lines: [
      "Trent keeps his bulldog Mack close as they slip past the freight wagons.",
      "Trent finds a dispatch pouch beneath a pile of freight ledgers.",
      "Inside is the order that put Rudolph in danger, along with the address of a guarded depot.",
      "Trent sneaks into the stables and frees Rudolph.",
      "Rudolph knows where the guards are taking Buddy.",
      "Buddy is being held at the depot. The next train is Trent’s only lead."
    ],
    story: "The freight yard holds the orders that could lead Trent to both Rudolph and Buddy.",
    event: 'special-delivery:complete',
    path: './chapter-2/',
    pin: 'YARD',
    quizPin: 'BULLDOG2',
    nextId: 'tower',
    intro: {
      pan: 'x',
      bg: 'chapter-2/art/yard.webp',
      layers: [
        { src: 'chapter-2/art/guard.webp', h: 0.16, x: 0.8, toX: 0.55, y: 0.66 },
        { src: 'chapter-2/art/elf.webp', h: 0.14, x: 0.18, toX: 0.46, y: 0.62 }
      ]
    }
  },
  {
    id: 'tower',
    number: 5,
    title: 'The Switch Tower',
    kicker: 'Chapter 5',
    line: 'Buddy, the elf on the shelf, was caught spying and is held at the depot. A train can reach him. Use the tower switches to arrange falling cargo, clear the tracks and send the rescue train to Buddy.',
    filmSeconds: 28,
    captionFrames: [0, 136, 272, 409, 563],
    lines: [
      "Rudolph is injured and can’t fly. This is going to be a difficult jailbreak.",
      "At the switch tower, the station lights are the only color in the snow.",
      "A rescue train waits on the approach. The yard guards are watching the switches.",
      "Inside the tower, Trent spots the route to the depot on the board above the levers.",
      "Steam rolls across the glass as the train starts toward Buddy."
    ],
    story: "The winter train could reach Buddy’s depot, if it leaves the switch yard.",
    event: 'rescue-junction:complete',
    path: './rescue-junction/',
    pin: 'SWITCH',
    quizPin: 'SIGNAL9',
    nextId: 'shelf',
    intro: {
      pan: 'x',
      bg: 'switch-tower/art/scene.webp',
      layers: [
        { src: 'switch-tower/art/train.webp', h: 0.18, x: 0.15, toX: 0.78, y: 0.74 },
        { src: 'switch-tower/art/trent.webp', h: 0.52, x: 0.28, y: 0.86, sheet: { fw: 360, start: 2, count: 4, ms: 120, still: 0 } }
      ]
    }
  },
  {
    id: 'shelf',
    number: 6,
    title: 'The shelf operative',
    kicker: 'Chapter 6',
    line: 'Buddy has to escape his cell, restore the radio and leave the route to Santa’s camp in the Allied drop box before returning to Trent.',
    filmSeconds: 34,
    captionFrames: [0, 93, 241, 399, 575, 686],
    lines: [
      "Meanwhile, Buddy has just slipped out of his cell.",
      "Buddy hears a train pull in beyond the depot wall. Its whistle sounds like home.",
      "Hidden among the crates are the orders the guards took from him when he was caught.",
      "A mail hatch opens onto the alley. A dispatch points to the camp where Santa is being held.",
      "Buddy knows he must get a message to the Allied forces.",
      "He tucks the papers under his coat and steps out of the shadows."
    ],
    story: "The guards seized Buddy’s dispatch before it reached the Allies. Buddy is locked in a depot cell. His ribbon kit is on the bench outside, and the papers hidden in the depot could lead him to Santa.",
    event: null,
    path: './shelf-escape/',
    pin: 'DEPOT',
    quizPin: 'RIBBON3',
    nextId: 'wire',
    intro: {
      pan: 'x',
      bg: 'assets/depot.webp',
      layers: [
        { src: 'shelf-escape/art/animated/elf-walk.png', h: 0.46, x: 0.2, toX: 0.7, y: 0.84, sheet: { fw: 192, fh: 160, start: 0, count: 5, ms: 140, still: 0 } }
      ]
    }
  },
  {
    id: 'wire',
    number: 7,
    title: 'The Corridor',
    kicker: 'Chapter 7',
    line: 'Buddy is free, and the way to Santa is a first-person cartoon corridor maze. The enemies shoot. Trent picks up health and ammunition as he fights through to the green door.',
    filmSeconds: 31,
    captionFrames: [0, 154, 272, 417, 580, 662],
    lines: [
      "Buddy is free, and the papers have led Trent to a lonely outpost beyond the depot.",
      "A searchlight washes over the yard. Inside, footsteps echo down branching corridors.",
      "From the radio room comes a burst of static and a mention of Santa’s name.",
      "At the far end of the corridor, a green door opens onto the road to the camp.",
      "Guards patrol the labyrinth of the concentration camp.",
      "Trent is Santa’s only hope."
    ],
    story: "Rudolph is missing. A broken transmission points Trent toward the gatehouse, but he needs the written report.",
    event: 'listening-wire:complete',
    path: './listening-wire/',
    pin: 'WIRE',
    quizPin: 'LANTERN6',
    nextId: 'camp',
    intro: {
      pan: 'x',
      bg: 'listening-wire/art/scene.webp',
      layers: [
        { src: 'listening-wire/art/lamp.webp', h: 0.36, x: 0.08, toX: 0.78, y: 0.8 },
        { src: 'listening-wire/art/trent.webp', h: 0.62, x: 0.58, y: 0.86, sheet: { fw: 278, start: 2, count: 3, ms: 180, still: 0 } }
      ]
    }
  },
  {
    id: 'camp',
    number: 8,
    title: 'The Holding Camp',
    kicker: 'Chapter 8',
    line: 'Trent reaches Santa’s cell and can get him the first key. Santa has to get out of the locked building and fight through the yard. Buddy and Rudolph are waiting beyond the gate.',
    filmSeconds: 37,
    captionFrames: [0, 120, 259, 398, 518, 666],
    lines: [
      "Beyond the wire, Trent finds Santa alive in the frozen holding camp.",
      "The yard falls quiet. A guard’s footsteps crunch across the snow by the gate.",
      "Under the cover of the passage, Trent gets close enough to reach Santa’s cell.",
      "Buddy and Rudolph wait outside the fence. The workshop is still standing.",
      "Trent steals a guard’s key and slips it through the barred window of Santa’s cell.",
      "This is as close as Trent can get. Santa will have to fight his way across the prison yard to the open gate."
    ],
    story: "Santa is alive behind the wire. Buddy and Rudolph are waiting beyond the gate.",
    event: 'holding-camp:complete',
    path: './holding-camp/',
    pin: 'CAMP',
    quizPin: 'LOCKSMITH8',
    nextId: 'wrap',
    intro: {
      pan: 'x',
      bg: 'holding-camp/art/scene.webp',
      layers: [
        { src: 'holding-camp/art/trent.webp', h: 0.5, x: 0.22, toX: 0.48, y: 0.84, sheet: { fw: 412, start: 0, count: 4, ms: 150, still: 0 } },
        { src: 'holding-camp/art/santa.webp', h: 0.38, x: 0.4, toX: 0.7, y: 0.84, sheet: { fw: 348, start: 0, count: 4, ms: 150, still: 0 } }
      ]
    }
  },
  {
    id: 'wrap',
    number: 9,
    title: 'The Wrapping Line',
    kicker: 'Chapter 9',
    line: 'Santa’s secret workshop is still standing after the Luftwaffe raid. Parcels ride a belt while Trent, Buddy, Rudolph, and Santa ready the flight home. Trent sorts the damaged crates, wraps the good gifts in three batches, and balances the loads before the sleigh can leave.',
    filmSeconds: 38,
    captionFrames: [0, 90, 207, 370, 578, 795],
    lines: [
      "Santa is free, and the team is back together.",
      "The Nazi workshop the Allied raiders meant to destroy is still standing.",
      "Buddy, Rudolph, Santa, and Trent gather in the warm light for the first time since the rescue.",
      "The packing line in the Nazis’ secret toy factory rattles to life. A familiar smell of paper and pine fills the room.",
      "The team packs the presents into the sleigh for the children back home.",
      "Outside, snow settles on the rooftops that lead to the waiting sleigh."
    ],
    story: "The rescued crew gathers in the workshop to prepare for the flight home.",
    event: 'wrapping-line:complete',
    path: './wrapping-line/',
    pin: 'BOW',
    quizPin: 'SLEDBELLS5',
    nextId: 'chimney',
    intro: {
      pan: 'x',
      bg: 'wrapping-line/art/scene.webp',
      layers: [
        { src: 'wrapping-line/art/parcel.webp', h: 0.18, x: 0.15, toX: 0.82, y: 0.72 },
        { src: 'wrapping-line/art/trent.webp', h: 0.58, x: 0.4, y: 0.86, sheet: { fw: 302, start: 2, count: 3, ms: 120, still: 0 } }
      ]
    }
  },
  {
    id: 'chimney',
    number: 10,
    title: 'The Chimney Road',
    kicker: 'Chapter 10',
    line: 'Snowy roofs lead to the waiting sleigh. Trent climbs up and down the roofs, doubles back out of dead ends, and jumps the gaps, with Buddy, Rudolph, and Santa bound for home. The flight home comes after.',
    filmSeconds: 29,
    captionFrames: [0, 82, 190, 307, 470, 552],
    lines: [
      "At last, it’s time to escape Nazi Germany.",
      "High above the village, a sleigh waits among the chimney stacks.",
      "Trent, Buddy, Santa, and Rudolph can see its lantern through the snowfall.",
      "Below them, a few warm windows light the winding streets. Above, the clouds are beginning to clear.",
      "Nazi patrols move through the streets below.",
      "The last chimney sends up a plume of smoke. Beyond it lies the way home."
    ],
    story: "Patrols have closed the streets. Trent must lead the others across the roofs to the sleigh before dawn.",
    event: 'chimney-road:complete',
    path: './chimney-road/',
    pin: 'HOME',
    quizPin: 'ROOFTOP7',
    nextId: null,
    intro: {
      pan: 'x',
      bg: 'chimney-road/art/panorama.webp',
      layers: [
        { src: 'chimney-road/art/roof.webp', h: 0.14, x: 0.2, toX: 0.7, y: 0.74 },
        { src: 'chimney-road/art/sleigh.webp', h: 0.16, x: 0.92, y: 0.62 },
        { src: 'chimney-road/art/trent.webp', h: 0.42, x: 0.16, toX: 0.7, y: 0.72, sheet: { fw: 558, start: 2, count: 4, ms: 90, still: 0 } }
      ]
    }
  }
];

var PIN_TO_ID = {
  BEACH: 'prologue',
  NIGHT: 'night',
  SKY: 'frost',
  RAIL: 'rail',
  YARD: 'yard',
  SWITCH: 'tower',
  DEPOT: 'shelf',
  WIRE: 'wire',
  CAMP: 'camp',
  BOW: 'wrap',
  HOME: 'chimney'
};
var COMPLETION_PIN = 'HOME2026';
var TEST_PIN = '19820424';
var testMode = false;
var unlockedThrough = -1;

function byId(id) {
  var i;
  for (i = 0; i < CHAPTERS.length; i++) {
    if (CHAPTERS[i].id === id) return CHAPTERS[i];
  }
  return null;
}

function normalizePin(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
}

function readStoredPin() {
  try {
    var value = normalizePin(localStorage.getItem(PIN_KEY) || '');
    if (value === TEST_PIN) return COMPLETION_PIN;
    return value === COMPLETION_PIN || PIN_TO_ID[value] ? value : '';
  } catch (error) {
    return '';
  }
}

function storePin(pin) {
  try {
    var saved = readStoredPin();
    if (saved === COMPLETION_PIN) return;
    if (pin !== COMPLETION_PIN && saved && byId(PIN_TO_ID[saved]).number > byId(PIN_TO_ID[pin]).number) return;
    localStorage.setItem(PIN_KEY, pin);
  } catch (error) {}
}

function stopIntro() {
  introToken += 1;
  if (introRaf) cancelAnimationFrame(introRaf);
  introRaf = 0;
  introDone = null;
  if (cleanupIntroVideo) cleanupIntroVideo();
  cleanupIntroVideo = null;
  cinema.hidden = true;
  if (window.TrentMusic) window.TrentMusic.stopIntro();
}

function clearOpeningFilm() {
  if (openingTimer) clearInterval(openingTimer);
  openingTimer = 0;
  if (openingVideo) {
    openingVideo.pause();
    if (window.TrentMusic) window.TrentMusic.stopIntro();
    openingVideo.removeAttribute('src');
    openingVideo.load();
    openingVideo = null;
  }
}

function releaseChapterSelect() {
  var picker = document.getElementById('mission-level');
  var frame = document.getElementById('game');
  if (!picker && frame) {
    try { picker = frame.contentDocument && frame.contentDocument.getElementById('mission-level'); }
    catch (error) { picker = null; }
  }
  if (!picker) return picker;
  var mission = document.getElementById('mission');
  if (mission && picker.parentElement !== mission) mission.insertBefore(picker, frame);
  picker.hidden = true;
  return picker;
}

function closeMission() {
  var exitDialog = document.getElementById('mission-exit');
  if (exitDialog.open) exitDialog.close('stay');
  releaseChapterSelect();
  if (window.TrentMusic) window.TrentMusic.endBoss();
  pendingMissionUrl = '';
  missionInstructionsAccepted = false;
  var menuButton = document.getElementById('mission-menu');
  menuButton.hidden = true;
  menuButton.style.visibility = '';
  menuButton.onclick = null;
  menuButton.style.top = '';
  menuButton.style.right = '';
  menuButton.style.left = '';
  menuButton.style.position = '';
  var levelPicker = document.getElementById('mission-level');
  if (levelPicker) levelPicker.hidden = true;
  var frame = document.getElementById('game');
  if (frame && frame.hasAttribute('src')) {
    // Replacing the frame keeps a queued blank navigation from racing the next level.
    var emptyFrame = frame.cloneNode(false);
    emptyFrame.removeAttribute('src');
    frame.replaceWith(emptyFrame);
  }
  var mission = document.getElementById('mission');
  mission.classList.remove('final-fight', 'rescue-yard');
  mission.hidden = true;
  document.body.classList.remove('playing');
  syncTurn();
}

function stopEndingVideo() {
  resumeEndingAfterTurn = false;
  endingVideo.pause();
  if (endingVideo.getAttribute('src') && window.TrentMusic) window.TrentMusic.stopIntro(endingVideo);
  endingVideo.removeAttribute('src');
  endingVideo.load();
}

const logKey = 'trent-mission-records-v1';
const records = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(logKey));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
  } catch {}
  return {};
})();
function clockText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
function logFinish(run) {
  const report = document.getElementById('game').contentWindow?.Field?.report();
  if (!report || testMode) return;
  const id = run.finalFight ? 'final-fight' : run.levels[run.levelIndex]?.id || run.chapter.id;
  const old = records[id];
  const points = Math.max(100, 10000 - report.seconds * 5 - report.hits * 150);
  run.earnedMedal = Headquarters.medal({score:points});
  records[id] = {
    clean: Boolean(old?.clean || old?.hits === 0 || !report.hits),
    plus: Boolean(old?.plus || (run.plus && report.hits<=1 && report.seconds<=run.plus)),
    best: Math.min(old?.best || Infinity, report.seconds),
    score: Math.max(old?.score || 0, points),
    ...(Number.isFinite(report.points) ? {gameScore:Math.max(old?.gameScore ?? -Infinity,report.points)}
      : Number.isFinite(old?.gameScore) ? {gameScore:old.gameScore} : {}),
    hits: (old?.hits || 0) + report.hits,
    clears: (old?.clears || 0) + 1,
    time: (old?.time || 0) + report.seconds
  };
  try { localStorage.setItem(logKey, JSON.stringify(records)); } catch {}
  return report;
}
function addLevelReplays(row, chapter, back, completed) {
  const details = document.createElement('details');
  details.className = 'mission-records';
  const summary = document.createElement('summary');
  summary.textContent = 'Replay a level';
  details.append(summary);
  (window.TrentLevels[chapter.id] || []).forEach((level, index) => {
    const record = records[level?.id || chapter.id];
    if (!completed && chapter.number*3+index >= TrentSaves.access().last) return;
    const button = document.createElement('button');
    button.className = 'secondary';
    button.textContent = (index + 1) + ' · ' + (level?.title || chapter.title);
    if (record) button.textContent += ' · '+Headquarters.medal(record)+' · Best ' + clockText(record.best) + ' · ' + (record.gameScore ?? record.score) + (record.gameScore == null ? ' mission pts' : ' pts');
    button.onclick = () => launchGame(chapter, 0, { returnToMenu: back, selectedLevel: index });
    details.append(button);
  });
  if (details.children.length > 1) row.append(details);
}
function showChapterMenu(lastChapter, complete, testPassword, quizAssist) {
  unlockedThrough = lastChapter;
  active = null;
  if (window.TrentTrivia) window.TrentTrivia.abort();
  clearOpeningFilm();
  stopIntro();
  closeMission();
  stopEndingVideo();
  ending.hidden = true;
  campaignRoot.hidden = false;
  campaignRoot.innerHTML = '';

  var section = document.createElement('section');
  section.className = 'campaign-start';
  var title = document.createElement('h1');
  title.tabIndex = -1;
  title.textContent = 'Chapter menu';
  section.appendChild(title);

  function button(label, handler, className) {
    var item = document.createElement('button');
    item.type = 'button';
    item.className = className;
    item.textContent = handler ? label : '—';
    item.disabled = !handler;
    if (handler) item.onclick = handler;
    else item.setAttribute('aria-label', 'Locked');
    return item;
  }

  var clips = document.createElement('div');
  clips.className = 'choices';
  function back() { showChapterMenu(lastChapter, complete, testPassword, quizAssist); }
  if (testPassword) {
    clips.appendChild(button('Opening film', function () { showOpeningFilm(back); }, 'secondary'));
    clips.appendChild(button('Ending video', complete ? function () { showEnding(testMode ? back : undefined); } : null, 'secondary'));
  }
  var testToggle = button('Test mode ' + (testMode ? 'on' : 'off'), function () {
    testMode = !testMode;
    back();
    document.getElementById('test-mode').focus({ preventScroll: true });
  }, 'secondary');
  testToggle.id = 'test-mode';
  testToggle.setAttribute('aria-pressed', String(testMode));
  clips.appendChild(testToggle);
  section.appendChild(clips);

  var chapters = document.createElement('div');
  chapters.className = 'choices';
  CHAPTERS.forEach(function (chapter) {
    var unlocked = chapter.number <= lastChapter;
    if (testMode && !unlocked) return;
    var row = document.createElement('div');
    row.className = 'chapter-menu-row';
    if (!testPassword && !testMode) {
      var chapterLabel = chapter.kicker + ' · ' + chapter.title;
      if (!unlocked) {
        var lockedChapter = button('', null, 'choice chapter-locked');
        lockedChapter.textContent = chapterLabel + ' · Locked';
        lockedChapter.removeAttribute('aria-label');
        row.appendChild(lockedChapter);
      } else if (chapter.number === lastChapter && !complete) {
        row.appendChild(button('Continue at ' + chapterLabel, function () {
          openChapter(chapter.id, { highlightCorrect: quizAssist });
        }, 'choice'));
      } else {
        var chapterHeading = document.createElement('h2');
        chapterHeading.className = 'chapter-replay-heading';
        chapterHeading.textContent = chapterLabel;
        row.appendChild(chapterHeading);
        function addReplay(label, skipQuiz) {
          var replay = button(label, function () {
            openChapter(chapter.id, { skipQuiz: skipQuiz, returnToMenu: back, replayEnding: !chapter.nextId });
          }, 'secondary');
          replay.setAttribute('aria-label', label + ' · ' + chapterLabel);
          row.appendChild(replay);
        }
        if (chapter.number) {
          addReplay('Replay without quiz', true);
          addReplay('Replay with quiz', false);
        } else {
          addReplay('Replay prologue', true);
          row.lastElementChild.classList.add('chapter-replay-single');
        }
      }
      if (unlocked) addLevelReplays(row, chapter, back, complete || chapter.number < lastChapter);
      chapters.appendChild(row);
      return;
    }
    var chapterAction = chapter.number === lastChapter ? 'Continue at ' : 'Replay ';
    row.appendChild(button(chapterAction + chapter.kicker + ' · ' + chapter.title,
      unlocked ? function () {
        openChapter(chapter.id, testMode ? { returnToMenu: back, highlightCorrect: quizAssist } : undefined);
      } : null, 'choice'));
    var introButton = button('Cutscene only',
      unlocked ? function () { playIntro(chapter, back, back); } : null, 'secondary');
    var levelPicker;
    var gameAction = testMode ? 'Play level' : 'Minigame only';
    var gameButton = button(gameAction, unlocked ? function () {
      if (testMode && levelPicker && levelPicker.value === 'final-fight') launchFinalFight(chapter, back);
      else launchGame(chapter, 0, { returnToMenu: back, selectedLevel: testMode && levelPicker ? Number(levelPicker.value) : undefined });
    } : null, 'secondary chapter-minigame');
    if (unlocked) {
      introButton.setAttribute('aria-label', 'Cutscene only · ' + chapter.title);
      gameButton.setAttribute('aria-label', gameAction + ' · ' + chapter.title);
    }
    row.append(introButton, gameButton);
    if (testMode && unlocked && chapter.number) {
      var quizButton = button('Quiz only', function () { launchQuizPractice(chapter, back); }, 'secondary');
      quizButton.setAttribute('aria-label', 'Quiz only · ' + chapter.title);
      row.appendChild(quizButton);
    }
    if (chapter.id === 'chimney') {
      var finalFightButton = button('Final fight only', unlocked ? function () { launchFinalFight(chapter, back); } : null, 'secondary chapter-final-fight');
      if (unlocked) finalFightButton.setAttribute('aria-label', 'Final fight only · ' + chapter.title);
      row.appendChild(finalFightButton);
    }
    if (testMode && unlocked) {
      levelPicker = document.createElement('select');
      levelPicker.className = 'chapter-level';
      levelPicker.setAttribute('aria-label', 'Test level · ' + chapter.title);
      window.TrentLevels[chapter.id].forEach(function (level, index) {
        var option = document.createElement('option');
        option.value = index;
        option.textContent = 'Level ' + (index + 1) + ' · ' + (level ? level.title : chapter.title);
        levelPicker.appendChild(option);
      });
      if (chapter.id === 'chimney') {
        var finalFightOption = document.createElement('option');
        finalFightOption.value = 'final-fight';
        finalFightOption.textContent = 'Final fight · Hitler guards the sleigh';
        levelPicker.appendChild(finalFightOption);
      }
      row.appendChild(levelPicker);
      var levelClosing = button('Level closing', function () {
        var index = Number(levelPicker.value);
        playChapterScenes(chapter, index, back, back);
      }, 'secondary');
      levelClosing.setAttribute('aria-label', 'Level closing · ' + chapter.title);
      levelPicker.addEventListener('change', function () {
        levelClosing.disabled = levelPicker.value === 'final-fight';
      });
      row.appendChild(levelClosing);
    }
    chapters.appendChild(row);
  });
  section.appendChild(chapters);
  if (!testMode && !testPassword) {
    const unlocked = CHAPTERS[lastChapter];
    const share = document.createElement('details');
    share.className = 'menu-password';
    share.innerHTML = '<summary>Share chapter password</summary><p class="pin-code"></p>';
    const code = share.querySelector('.pin-code');
    code.textContent = complete ? COMPLETION_PIN : unlocked.pin;
    window.TrentSaves.shareButtons(code, code.textContent, complete ? 'All chapters' : unlocked.kicker);
    section.appendChild(share);
  }
  section.appendChild(button('Start screen', showStart, 'primary'));
  campaignRoot.appendChild(section);
  title.focus({ preventScroll: true });
}

function showStart() {
  if (window.TrentMusic) window.TrentMusic.startScene();
  testMode = false;
  if (window.TrentTrivia) window.TrentTrivia.abort();
  clearOpeningFilm();
  stopIntro();
  active = null;
  closeMission();
  stopEndingVideo();
  ending.hidden = true;
  campaignRoot.hidden = false;
  campaignRoot.innerHTML = `
    <section class="campaign-start start-home">
      <h1 tabindex="-1">Trent Saves Christmas</h1>
      <p id="home-status" role="status"></p>
      <div class="home-actions">
        <button type="button" class="primary" id="campaign-start">New Game</button>
        <button type="button" class="primary" id="continue-open" aria-haspopup="dialog" disabled>Continue Game</button>
        <button type="button" class="secondary" id="password-open" aria-haspopup="dialog">Password</button>
      </div>
      <dialog class="home-dialog" id="password-dialog" aria-labelledby="password-label">
        <form id="pin-form">
          <label id="password-label" for="pin">Chapter or quiz password</label>
          <input id="pin" name="pin" maxlength="12" autocomplete="off" autocapitalize="characters"
            spellcheck="false" enterkeyhint="go" aria-describedby="pin-status" autofocus>
          <p id="pin-status" role="status"></p>
          <div class="home-actions">
            <button type="button" class="secondary" id="pin-cancel">Cancel</button>
            <button type="submit" class="primary" id="pin-submit">Enter</button>
          </div>
        </form>
      </dialog>
    </section>`;
  const section = campaignRoot.querySelector('.start-home');
  const dialog = section.querySelector('#password-dialog');
  const form = dialog.querySelector('form');
  const input = form.elements.pin;
  const status = dialog.querySelector('#pin-status');
  const start = section.querySelector('#campaign-start');
  start.onclick = () => window.TrentSaves.newGame(() => showOpeningFilm(showLogo, CAST_FILM));
  const password = section.querySelector('#password-open');
  password.onclick = () => dialog.showModal();
  section.querySelector('#pin-cancel').onclick = () => dialog.close();
  dialog.onclose = () => {
    form.reset();
    input.removeAttribute('aria-invalid');
    status.textContent = '';
  };
  input.oninput = function () {
    input.removeAttribute('aria-invalid');
    status.textContent = '';
  };
  form.onsubmit = function (event) {
    var pin = normalizePin(input.value);
    event.preventDefault();
    if (!pin) {
      status.textContent = 'Enter a password to continue.';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    if (pin === TEST_PIN) {
      dialog.close();
      showChapterMenu(CHAPTERS.length - 1, true, true);
      return;
    }
    if (pin === COMPLETION_PIN) {
      dialog.close();
      storePin(pin);
      showChapterMenu(CHAPTERS.length - 1, true);
      return;
    }
    var quizChapter = CHAPTERS.find(function (chapter) { return chapter.quizPin === pin; });
    var chapter = quizChapter || byId(PIN_TO_ID[pin]);
    if (!chapter) {
      status.textContent = 'That password is not on the list.';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    dialog.close();
    storePin(chapter.pin);
    showChapterMenu(chapter.number, false, false, Boolean(quizChapter));
  };
  window.TrentSaves.home(section, start);
  Headquarters.home(section);
  password.before(section.querySelector('#headquarters-open'));
  section.querySelector('h1').focus({ preventScroll: true });
}

function showSharedChapter() {
  closeMission();
  active = null;
  campaignRoot.hidden = false;
  campaignRoot.innerHTML = '<section class="campaign-start"><p class="eyebrow"></p>' +
    '<h1 tabindex="-1"></h1><p class="lead"></p>' +
    '<button type="button" class="primary"></button></section>';
  campaignRoot.querySelector('.eyebrow').textContent = sharedChapter.kicker;
  var title = campaignRoot.querySelector('h1');
  title.textContent = sharedChapter.title;
  campaignRoot.querySelector('.lead').textContent = sharedQuiz
    ? 'Watch the chapter film, then get at least 5 of 10 quiz questions right to play the minigame.'
    : 'Watch the films and play all three levels.' + (sharedChapter.number ? ' The quiz is skipped.' : '');
  var play = campaignRoot.querySelector('button');
  play.textContent = sharedChapter.number ? 'Play ' + sharedChapter.kicker : 'Play the Prologue';
  play.onclick = function () {
    openChapter(sharedChapter.id, { skipQuiz: !sharedQuiz, returnToMenu: showSharedChapter, quizHome: showSharedChapter });
  };
  title.focus({ preventScroll: true });
}

function showLogo() {
  if (window.TrentMusic) window.TrentMusic.startScene();
  var section = document.createElement('section');
  var title = document.createElement('h1');
  var begin = document.createElement('button');
  if (window.TrentTrivia) window.TrentTrivia.abort();
  clearOpeningFilm();
  stopIntro();
  active = null;
  closeMission();
  stopEndingVideo();
  ending.hidden = true;
  campaignRoot.hidden = false;
  campaignRoot.innerHTML = '';
  section.className = 'campaign-start logo-screen';
  title.className = 'logo-title';
  title.tabIndex = -1;
  title.textContent = 'Trent Saves Christmas';
  begin.type = 'button';
  begin.className = 'primary';
  begin.id = 'logo-begin';
  begin.textContent = 'Begin';
  begin.onclick = function () {
    openChapter('prologue');
  };
  var creditWindow = document.createElement('div');
  creditWindow.className = 'title-credit-window';
  creditWindow.setAttribute('role', 'region');
  creditWindow.setAttribute('aria-label', 'Opening credits');
  creditWindow.tabIndex = 0;
  var reel = document.createElement('dl');
  reel.className = 'credit-reel';
  var credits = CREDITS.map(function (role) { return [role, 'Justin Ungerer']; });
  credits.forEach(function (row) {
    var credit = document.createElement('div');
    var role = document.createElement('dt');
    var name = document.createElement('dd');
    role.textContent = row[0];
    name.textContent = row[1];
    if (row[0] === 'Music') {
      var note = document.createElement('small');
      note.className = 'credit-note';
      note.textContent = '(except 1 track)';
      name.appendChild(note);
    }
    credit.append(role, name);
    reel.appendChild(credit);
  });
  creditWindow.appendChild(reel);
  section.append(title, creditWindow, begin);
  campaignRoot.appendChild(section);
  title.focus({ preventScroll: true });
}

function playFilm(video, rate) {
  rate = rate || FILM_PLAYBACK_RATE;
  video.defaultPlaybackRate = rate;
  video.playbackRate = rate;
  return video.play();
}

function showOpeningFilm(done, film) {
  film = film || OPENING_FILM;
  var revision = filmCaptionRevision(film.id);
  var generation = ++introToken;
  clearOpeningFilm();
  campaignRoot.hidden = false;
  campaignRoot.innerHTML = '';

  var section = document.createElement('section');
  section.className = 'campaign-start opening-film';
  section.innerHTML = '<video muted playsinline preload="auto"></video>' +
    '<button type="button" class="overlay-skip">Skip</button>';

  function finishOpening() {
    if (generation !== introToken) return;
    introToken += 1;
    clearOpeningFilm();
    done();
  }

  var rate = film === OPENING_FILM ? OPENING_PLAYBACK_RATE : FILM_PLAYBACK_RATE;
  openingVideo = section.querySelector('video');
  openingVideo.defaultPlaybackRate = rate;
  var description = (revision || film).lines.join(' ').trim();
  openingVideo.setAttribute('aria-label', description);
  openingVideo.src = './assets/' + film.id + '.mp4?v=' + (revision ? revision.videoVersion || REVISED_FILM_VERSION : FILM_VERSION);
  openingVideo.addEventListener('ended', finishOpening);
  function recoverOpening() {
    if (generation !== introToken || !openingVideo || section.querySelector('video') !== openingVideo) return;
    clearInterval(openingTimer);
    openingTimer = 0;
    clearOpeningFilm();
    section.querySelector('.opening-sound')?.remove();
    var recovery = document.createElement('div');
    recovery.className = 'film-recovery';
    recovery.innerHTML = '<p role="alert">The film couldn’t play. Try again or choose Skip to continue.</p>';
    var retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.onclick = function () { showOpeningFilm(done, film); };
    recovery.appendChild(retry);
    section.appendChild(recovery);
  }
  openingVideo.addEventListener('error', recoverOpening, { once: true });
  section.querySelector('button').onclick = finishOpening;
  campaignRoot.appendChild(section);
  // Use the live Jingle Bells track so Skip and the title roll never restart it.
  if (film === CAST_FILM && window.TrentMusic) {
    openingVideo.muted = true;
    window.TrentMusic.startIntro(film.id);
  } else if (window.TrentMusic) window.TrentMusic.startIntro(film.id, openingVideo);
  else openingVideo.muted = false;
  syncTurn();
  // Only count continuous stalls. Slow downloads must not cut off the ending.
  var lastTime = 0;
  var stalled = 0;
  openingTimer = setInterval(function () {
    if (generation !== introToken || !openingVideo) return;
    if (document.hidden || turnNeeded() || openingVideo.currentTime !== lastTime) stalled = 0;
    else stalled++;
    lastTime = openingVideo.currentTime;
    if (stalled >= 24) recoverOpening();
  }, 500);
}

function endingNeedsLandscape() {
  return !ending.hidden && document.getElementById('ending-home').hidden;
}

function wantsLandscape() {
  if (endingNeedsLandscape()) return true;
  return missionInstructionsAccepted && missionLandscape && !document.getElementById('mission').hidden;
}

function turnNeeded() {
  return window.TrentOrientation.blocked(wantsLandscape());
}

function fitFilmControls() {
  var viewport = window.visualViewport;
  if (!viewport) return;
  var root = document.documentElement;
  // Fixed controls are laid out against the layout viewport. The visible
  // rectangle can be smaller or panned on phones.
  root.style.setProperty('--film-visible-top', Math.max(0, viewport.offsetTop) + 'px');
  root.style.setProperty('--film-visible-left', Math.max(0, viewport.offsetLeft) + 'px');
  root.style.setProperty('--film-visible-width', viewport.width + 'px');
}

function syncTurn() {
  var gate = document.getElementById('turn-gate');
  var heading = document.getElementById('turn-heading');
  var note = document.getElementById('turn-note');
  var mark = document.getElementById('turn-mark');
  var needed = turnNeeded();
  var landscape = wantsLandscape();
  var focusGate = needed && gate.hidden;
  if (gate.hidden === needed) gate.hidden = !needed;
  if (needed) {
    heading.textContent = landscape ? 'Turn your phone sideways' : 'Turn your phone upright';
    note.textContent = endingNeedsLandscape() ? 'The ending film plays in landscape.' : landscape ? 'This minigame plays in landscape.' :
      document.getElementById('mission').hidden ? 'The campaign continues in portrait.' :
      missionInstructionsAccepted ? 'This minigame plays in portrait.' : 'Read the minigame instructions in portrait.';
    mark.classList.toggle('upright', !landscape);
  }
  document.body.classList.toggle('waiting-for-rotation', needed);
  [document.querySelector('header'), campaignRoot, cinema, ending,
    document.getElementById('mission'), document.querySelector('.quiz-modal')].forEach(function (screen) {
    if (screen && screen.inert !== needed) screen.inert = needed;
  });
  if (focusGate) heading.focus({ preventScroll: true });

  var pauseFilm = needed || document.hidden;
  if (openingVideo) {
    if (pauseFilm) openingVideo.pause();
    else if (openingVideo.paused && !openingVideo.ended) {
      var movie = openingVideo;
      playFilm(movie, movie.defaultPlaybackRate).catch(function (error) {
        if (error.name !== 'NotAllowedError' || movie !== openingVideo || document.hidden || turnNeeded()) return;
        if (movie.muted) return;
        movie.muted = true;
        var sound = document.createElement('button');
        sound.type = 'button';
        sound.className = 'overlay-skip opening-sound';
        sound.textContent = 'Play sound';
        sound.onclick = function () {
          if (movie !== openingVideo || !window.TrentMusic?.enabled()) return;
          movie.muted = false;
          playFilm(movie, movie.defaultPlaybackRate).then(function () {
            sound.remove();
          }).catch(function () {
            movie.muted = true;
            if (movie === openingVideo && !turnNeeded() && !document.hidden)
              playFilm(movie, movie.defaultPlaybackRate).catch(function () {});
          });
        };
        movie.parentNode.appendChild(sound);
        playFilm(movie, movie.defaultPlaybackRate).catch(function () {});
      });
    }
  }
  if (pauseFilm && !endingVideo.hidden && !endingVideo.paused) {
    resumeEndingAfterTurn = true;
    endingVideo.pause();
  } else if (!pauseFilm && resumeEndingAfterTurn && !ending.hidden && !endingVideo.hidden) {
    resumeEndingAfterTurn = false;
    playFilm(endingVideo).catch(endingPlaybackFailed);
  }

  if (!needed && pendingMissionUrl) {
    document.getElementById('game').src = pendingMissionUrl;
    pendingMissionUrl = '';
  }
}

function pauseCard(doc) {
  var nodes = doc.querySelectorAll('#pause-sheet, #paused, #sheet, #panel, #box-sheet');
  var i;
  var el;
  var heading;
  var button;
  for (i = 0; i < nodes.length; i++) {
    el = nodes[i];
    if (el.hidden || !el.getClientRects().length) continue;
    heading = el.querySelector('h1, h2');
    button = el.querySelector('button');
    var title = heading ? heading.textContent.trim() : '';
    var action = button ? button.textContent.trim() : '';
    if (!/^(paused|run paused|hold position)$/i.test(title) && !/^resume\b/i.test(action)) continue;
    return el.querySelector('.card, .panel') || el;
  }
  return null;
}

function chapterSelectNode() {
  var picker = document.getElementById('mission-level');
  if (picker) return picker;
  var frame = document.getElementById('game');
  try { return frame && frame.contentDocument && frame.contentDocument.getElementById('mission-level'); }
  catch (error) { return null; }
}

function placeMissionMenu() {
  var menu = document.getElementById('mission-menu');
  var frame = document.getElementById('game');
  var levelPicker = chapterSelectNode();
  if (!frame) return;
  var doc;
  try { doc = frame.contentDocument; } catch (e) { doc = null; }
  // During the briefing the pause control is hidden and has no useful position.
  if (menu && !missionInstructionsAccepted && window.matchMedia('(pointer: coarse) and (orientation: portrait)').matches) {
    menu.style.top = menu.style.right = '';
    return;
  }
  if (menu && !menu.hidden && doc) {
    menu.style.visibility = doc.querySelector('#last-roof:not([hidden]),#rescue:not([hidden])') ? 'hidden' : '';
    var pause = doc.getElementById('box-pause');
    if (!pause || !pause.getClientRects().length) pause = doc.getElementById('pause');
    if (pause && pause.getClientRects().length) {
      var rect = pause.getBoundingClientRect();
      var frameRect = frame.getBoundingClientRect();
      var pauseRight = frameRect.left + rect.right;
      menu.style.position = 'fixed';
      menu.style.width = 'max-content';
      menu.style.maxWidth = 'calc(100% - 24px)';
      menu.style.margin = '0';
      menu.style.transform = 'none';
      menu.style.top = (frameRect.top + rect.bottom + 8) + 'px';
      menu.style.left = 'auto';
      menu.style.right = Math.max(8, window.innerWidth - pauseRight) + 'px';
      // This check also runs on a timer. Resizing an unchanged canvas clears
      // its pixels and forces a fresh backing store between animation frames.
      var bounds = menu.getBoundingClientRect();
      var geometry = [frameRect.width, frameRect.height, bounds.left, bounds.top, bounds.width, bounds.height].join(',');
      if (doc.documentElement.dataset.menuGeometry !== geometry) {
        doc.documentElement.dataset.menuGeometry = geometry;
        doc.documentElement.style.setProperty('--chapter-menu-bottom', (bounds.bottom - frameRect.top) + 'px');
        try { frame.contentWindow.dispatchEvent(new Event('resize')); } catch (error) {}
      }
    }
  }
  if (!levelPicker) return;
  var allow = !!(testMode && active && active.returnToMenu && active.chapter);
  var card = allow && doc ? pauseCard(doc) : null;
  if (!card || levelPicker.dataset.hold === '1') {
    if (!levelPicker.dataset.hold) releaseChapterSelect();
    return;
  }
  syncMissionLevel();
  var attached = levelPicker.parentElement === card;
  if (!attached) card.appendChild(levelPicker);
  levelPicker.hidden = false;
  levelPicker.style.position = 'static';
  levelPicker.style.zIndex = 'auto';
  levelPicker.style.width = '100%';
  levelPicker.style.maxWidth = 'none';
  levelPicker.style.margin = '12px 0 0';
  levelPicker.style.top = 'auto';
  levelPicker.style.left = 'auto';
  levelPicker.style.right = 'auto';
  levelPicker.style.transform = 'none';
  // Start at the pause instructions and Resume, even when the selector needs scrolling.
  if (!attached) card.scrollTop = 0;
}

function syncMissionLevel() {
  var picker = document.getElementById('mission-level');
  if (!picker) return;
  var show = !!(testMode && active && active.returnToMenu && active.chapter);
  if (!show) {
    picker.hidden = true;
    return;
  }
  var signature = String(unlockedThrough);
  if (picker.dataset.unlock !== signature) {
    var menu = document.createElement('option');
    menu.value = 'chapter-menu';
    menu.textContent = 'Return to chapter menu';
    picker.replaceChildren(menu);
    CHAPTERS.forEach(function (chapter) {
      if (chapter.number > unlockedThrough) return;
      var option = document.createElement('option');
      option.value = chapter.id;
      option.textContent = chapter.kicker + ' · ' + chapter.title;
      picker.appendChild(option);
    });
    picker.dataset.unlock = signature;
  }
  picker.setAttribute('aria-label', 'Chapter');
  if (picker.value !== active.chapter.id) picker.value = active.chapter.id;
}

function confirmMissionExit(onLeave) {
  var dialog = document.getElementById('mission-exit');
  if (dialog.open) return;
  var toTitle = onLeave === showStart;
  document.getElementById('mission-exit-title').textContent = toTitle ? 'Exit to title screen?' : 'Leave this level?';
  document.getElementById('mission-exit-copy').textContent = toTitle
    ? 'Unsaved progress will be lost. Your last save will stay intact.' : 'Progress in this run will be lost.';
  dialog.querySelector('[value="leave"]').textContent = toTitle ? 'Exit to title screen' : 'Leave level';
  var run = active;
  var frame = document.getElementById('game');
  var doc = frame.contentDocument;
  if (doc && !pauseCard(doc)) {
    var pause = doc.getElementById('box-pause');
    if (!pause || !pause.getClientRects().length) pause = doc.getElementById('pause');
    if (pause && pause.getClientRects().length) pause.click();
  }
  dialog.returnValue = 'stay';
  dialog.addEventListener('close', function () {
    if (dialog.returnValue === 'leave' && active === run) onLeave();
  }, { once: true });
  dialog.showModal();
}

function openMissionFrame(url, title) {
  document.getElementById('game').title = title;
  var menuButton = document.getElementById('mission-menu');
  var returnToMenu = active && active.returnToMenu;
  menuButton.textContent = returnToMenu?.menuLabel || (returnToMenu === showSharedChapter ? 'Chapter start' : 'Chapter menu');
  menuButton.hidden = !returnToMenu;
  document.getElementById('mission').classList.toggle('briefing-menu', Boolean(returnToMenu));
  menuButton.onclick = returnToMenu ? function () {
    confirmMissionExit(returnToMenu);
  } : null;
  var address = new URL(url, location.href);
  document.getElementById('mission').classList.toggle('final-fight', address.searchParams.get('stage') === 'final-fight');
  address.searchParams.set('layout', 'yard-beams-health');
  address.searchParams.set('briefing', 'portrait-start');
  var game = address.pathname.split('/').filter(Boolean).pop();
  document.getElementById('mission').classList.toggle('rescue-yard', game === 'rescue-junction');
  missionLandscape = window.TrentOrientation.gameUsesLandscape(game);
  missionInstructionsAccepted = false;
  pendingMissionUrl = address.href;
  campaignRoot.hidden = true;
  cinema.hidden = true;
  ending.hidden = true;
  document.getElementById('mission').hidden = false;
  document.body.classList.add('playing');
  var frame = document.getElementById('game');
  frame.removeEventListener('load', placeMissionMenu);
  frame.addEventListener('load', placeMissionMenu);
  frame.addEventListener('load', installQuizRetakes);
  var chapterSelect = document.getElementById('mission-level');
  if (chapterSelect) delete chapterSelect.dataset.hold;
  syncMissionLevel();
  placeMissionMenu();
  syncTurn();
}

function fitCanvas(canvas) {
  var rect = canvas.getBoundingClientRect();
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var width = Math.max(1, Math.round(rect.width * dpr));
  var height = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

function introShotAt(chapter, elapsed) {
  var index = chapter.captionFrames.length - 1;
  while (index > 0 && chapter.captionFrames[index] * 1000 / 24 > elapsed) index -= 1;
  return index;
}

function drawFallbackIntroCaption(ctx, chapter, elapsed, width, height) {
  width = width || ctx.canvas.width;
  height = height || ctx.canvas.height;
  var index = introShotAt(chapter, elapsed);
  var line = chapter.lines[index];
  var size = Math.round(Math.min(width * 41 / 720, height * 0.08));
  var rows = [''];
  var row = 0;
  ctx.font = size + 'px Georgia, serif';
  line.split(/\s+/).forEach(function (word) {
    var next = rows[row] ? rows[row] + ' ' + word : word;
    if (rows[row] && ctx.measureText(next).width > width * 0.86) rows[++row] = word;
    else rows[row] = next;
  });
  var lineHeight = size * 1.29;
  var block = rows.length * lineHeight;
  var top = Math.min(height * 0.80 - block / 2, height * 0.94 - block);
  var shade = ctx.createLinearGradient(0, top - size * 3, 0, height);
  shade.addColorStop(0, 'rgba(2,7,16,0)');
  shade.addColorStop(.55, 'rgba(2,7,16,.84)');
  shade.addColorStop(1, '#030712');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#fff1dc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(1, size / 12);
  ctx.strokeStyle = '#050b16';
  rows.forEach(function (line, i) {
    var y = top + (i + .5) * lineHeight;
    ctx.strokeText(line, width/2, y);
    ctx.fillText(line, width/2, y);
  });
}

function drawWinterAir(ctx, chapter, shot, t, width, height) {
  var place = chapter.weather?.[shot] || 'd';
  var interior = place === 'd' || place === 'l';
  ctx.save();
  ctx.scale(width / 720, height / 1280);
  var glow = ctx.createRadialGradient(335, 475, 126, 335, 475, 806);
  glow.addColorStop(0, interior ? '#ffb2490a' : '#819ad10a');
  glow.addColorStop(1, '#010717b8');
  ctx.fillStyle = glow;
  ctx.fillRect(0,0,720,1280);
  if (!reduceMotion.matches && !chapter.staticArt) {
    if (place === 's' || place === 'l') {
      var x = (t % 7) * 181 - 210;
      ctx.save();
      ctx.transform(1, 0, -.23, 1, x, 0);
      var light = ctx.createLinearGradient(0,0,212,0);
      light.addColorStop(0,'#fff2c800');
      light.addColorStop(.5,'#fff2c82d');
      light.addColorStop(1,'#fff2c800');
      ctx.fillStyle = light;
      ctx.fillRect(0,0,212,1280);
      ctx.restore();
    }
    var rain = place === 'r';
    for (var i=0; i<(interior ? 36 : 166); i++) {
      var depth = ((i * 73) % 101) / 100;
      var speed = (interior ? -24 : rain ? 762 : 56) * (1 + depth * depth * 2);
      var px = (i*269 - t*speed*.45 + 14*Math.sin(i+t) + 72000)%720;
      var py = (i*587 + t*speed + 12800)%1280;
      ctx.fillStyle = interior ? '#ffd78c' : '#e3eeff';
      ctx.globalAlpha = .13 + depth * (rain ? .14 : .45);
      ctx.beginPath();
      ctx.ellipse(px,py,.6+depth*1.65,rain ? 11 : 1+2*depth,.42,0,Math.PI*2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Match the film framing when wide illustrations are cropped for portrait stills.
var portraitFocusX = {
  'assets/chapter-film-art/rail-b.webp': .72,
  'assets/chapter-film-art/camp-a.webp': .15,
  'assets/chapter-film-art/wire-b.webp': .74
};
var portraitFocusY = {
  'assets/chapter-film-art/rail-b.webp': .04,
  'assets/level-film-art/defend-the-workshop.webp': .04,
  'assets/level-film-art/camp-cell-threshold.webp': .03
};
function preparePaintedIntro(chapter) {
  var images = chapter.artwork.map(function (path) {
    var image = new Image();
    image.decoding = 'async';
    image.src = chapter.staticArt ? path + '?v=' + CHAPTER_CLOSING_ART_VERSION : path;
    return image;
  });
  var waitingShot = -1;
  var waitingSince = 0;
  return {
    ready: function (elapsed, now) {
      var shot = introShotAt(chapter, elapsed);
      if (images[shot].complete) return true;
      if (waitingShot !== shot) {
        waitingShot = shot;
        waitingSince = now;
      }
      return now - waitingSince >= 6000;
    },
    draw: function (ctx, elapsed) {
      var shot = introShotAt(chapter, elapsed);
      var image = images[shot];
      var artKey = chapter.artwork[shot].split('?')[0].replace(/^\.\//, '');
      var canvas = ctx.canvas;
      var width = Math.min(canvas.width, canvas.height * 9 / 16);
      var height = width * 16 / 9;
      var frame = elapsed * 24 / 1000;
      var start = chapter.captionFrames[shot];
      var end = chapter.captionFrames[shot + 1] || chapter.filmSeconds * 24;
      var progress = Math.max(0, Math.min(1, (frame - start) / (end - start)));
      var drift = reduceMotion.matches ? 0 : progress * progress * (3 - 2 * progress);
      var zoom = reduceMotion.matches || chapter.staticArt ? 1 : 1.012 + (shot % 2 ? 1 - drift : drift) * .185;
      ctx.fillStyle = '#071018';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate((canvas.width - width) / 2, (canvas.height - height) / 2);
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      if (image.complete && image.naturalWidth) {
        // The deciding punch is a post-fight replay. Hold the wind-up, then cut on impact.
        if (!reduceMotion.matches && artKey.endsWith('/strike.webp')) zoom = 1 + .54 * progress ** 4;
        var excess = zoom - 1;
        var pan = shot % 2 ? 0.77 : 0.23;
        if (artKey.endsWith('/strike.webp')) pan = .27;
        var diptych = /\/(bear|watch|left-wing|pursuit|letter|storm|resolve)\.webp$/.test(chapter.artwork[shot]);
        var sourceWidth = image.naturalWidth / (diptych ? 2 : 1);
        var left = diptych && ['w', 'b'].includes(chapter.weather[shot]) ? sourceWidth : 0;
        var cropWidth = Math.min(sourceWidth, image.naturalHeight * width / height);
        var cropHeight = cropWidth * height / width;
        var focusX = portraitFocusX[artKey] ?? .5;
        var focusY = portraitFocusY[artKey] ?? .4;
        ctx.drawImage(image, left+(sourceWidth-cropWidth)*focusX, (image.naturalHeight-cropHeight)*focusY,
          cropWidth, cropHeight, -width*excess*pan, -height*excess*focusY, width*zoom, height*zoom);
      }
      drawWinterAir(ctx, chapter, shot, elapsed / 1000, width, height);
      drawFallbackIntroCaption(ctx, chapter, elapsed, width, height);
      if (!reduceMotion.matches && !chapter.staticArt) {
        ctx.globalAlpha = Math.max(0, 1 - Math.min(frame-start, end-frame) / 8);
        ctx.fillStyle = '#040913';
        ctx.fillRect(0,0,width,height);
      }
      ctx.restore();
    }
  };
}

function prepareIntroVideo(chapter, resetClock) {
  var previous = document.getElementById('intro-video');
  var video = previous.cloneNode(false);
  previous.replaceWith(video);
  var sound = document.getElementById('intro-sound');
  var playingScore = false;
  function releaseScore() {
    if (playingScore) window.TrentMusic?.stopIntro();
    playingScore = false;
    sound.hidden = true;
  }
  function failedPlayback() {
    if (!requested) return;
    failed = true;
    video.pause();
    releaseScore();
    displayVideo(false);
  }
  sound.onclick = function () {
    if (!requested || (!chapter.musicLevel && !window.TrentMusic?.enabled())) return;
    video.muted = false;
    playFilm(video).then(function () { sound.hidden = true; }).catch(function () {
      video.muted = true;
      if (requested) playFilm(video).catch(failedPlayback);
    });
  };
  var showing = false;
  var requested = false;
  var failed = false;

  function displayVideo(display) {
    showing = display;
    cinema.classList.toggle('has-video', display);
  }

  function showFrame() {
    if (requested && video.readyState >= 2 && !video.paused && !video.seeking) displayVideo(true);
  }

  // Buffering must never skip dialogue or the first shot.
  var stalled = 0;
  var lastMediaTime = 0;
  function movieClock(delta) {
    var current = video.currentTime;
    stalled = current === lastMediaTime ? stalled + delta : 0;
    lastMediaTime = current;
    if (stalled >= 12000) failedPlayback();
    return current * 1000;
  }

  function updateVideo() {
    // Stay on the illustrated version through this scene once selected.
    // Switching back mid-scene would replay the last video timestamp.
    if (reduceMotion.matches) failed = true;
    var allowed = !failed && !document.hidden && !turnNeeded();
    if (requested === allowed) return showing;
    requested = allowed;
    if (!allowed) {
      if (reduceMotion.matches) releaseScore();
      video.pause();
      displayVideo(false);
    } else {
      if (!video.hasAttribute('src')) {
        var path = chapter.videoPath || './assets/intro-video/' + chapter.id + '.mp4';
        video.src = path + '?v=' + (chapter.continuity ? chapter.continuity.videoVersion || REVISED_FILM_VERSION : CONTINUITY_FILM_VERSION);
      }
      if (!playingScore && window.TrentMusic) {
        if (chapter.musicLevel) window.TrentMusic.startLevelEffects(video);
        else window.TrentMusic.startIntro('campaign', video);
        playingScore = true;
      }
      playFilm(video).catch(function (error) {
        if (!requested || error.name === 'AbortError') return;
        if (error.name !== 'NotAllowedError' || video.muted) return failedPlayback();
        video.muted = true;
        sound.hidden = false;
        playFilm(video).catch(failedPlayback);
      });
    }
    return showing;
  }

  video.muted = true;
  video.onplaying = showFrame;
  updateVideo.clock = movieClock;
  video.onseeked = showFrame;
  video.onended = function () {
    if (requested && introDone) introDone();
  };

  video.onerror = failedPlayback;
  function onVisibilityChange() {
    resetClock();
    updateVideo();
  }
  document.addEventListener('visibilitychange', onVisibilityChange);
  cleanupIntroVideo = function () {
    requested = false;
    sound.onclick = null;
    sound.hidden = true;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    video.onplaying = video.onseeked = video.onended = video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    displayVideo(false);
  };
  updateVideo.useFallback = function () { return failed || reduceMotion.matches; };
  return updateVideo;
}

function filmCaptionRevision(filmId) {
  var revision = window.TrentFilmCaptions && window.TrentFilmCaptions[filmId];
  if (!revision) return null;
  return {
    frameCount: revision.frameCount,
    stills: revision.shots.map(function (shot) { return shot[2]; }),
    weather: revision.shots.map(function (shot) { return shot[3]; }),
    videoVersion: revision.videoVersion,
    captionFrames: revision.shots.map(function (shot) { return shot[0]; }),
    lines: revision.shots.map(function (shot) { return shot[1]; })
  };
}

// Story time is keyed to the film, independent of retries or time spent playing.
var dispatchLog = {
  prologue: ['Normandy', 390],
  night: ['Mountain relay', 10], frost: ['Alpine airspace', 44],
  rail: ['Rail junction', 82], yard: ['Supply depot', 118],
  tower: ['Freight yard', 151], shelf: ['Depot offices', 181],
  wire: ['Security wing', 215], camp: ['Holding camp', 249],
  wrap: ['North Pole workshop', 288], chimney: ['Village rooftops', 327]
};
function showDispatchTime(chapter) {
  var stamp = document.getElementById('dispatch-time');
  var place = dispatchLog[chapter.id];
  if (!stamp) return;
  stamp.hidden = !place || !!chapter.artwork;
  if (stamp.hidden) return;
  var minutes = place[1] + (chapter.sequence || 0) * 8;
  var clock = function (m) {
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };
  if (chapter.newLevel && chapter.id !== 'prologue') {
    var left = 360 - minutes;
    var hours = Math.floor(left / 60);
    stamp.textContent = clock(minutes) + '  /  ' + (hours ? hours + 'h ' : '') + left % 60 + 'm until dawn';
  } else {
    stamp.textContent = place[0] + '  /  ' + (chapter.id === 'prologue' ? '06 JUN 44' : '25 DEC 44') + '  /  ' + clock(minutes);
  }
}
function playIntro(chapter, done, back) {
  var canvas = document.getElementById('intro-canvas');
  var ctx = canvas.getContext('2d');
  var filmId = chapter.videoPath ? chapter.videoPath.split('/').pop().slice(0, -4) : chapter.id;
  var continuity = chapter.artwork ? null : filmCaptionRevision(filmId) || chapter.continuity;
  if (continuity) {
    chapter = Object.assign({}, chapter, {
      continuity: continuity,
      lines: continuity.lines,
      weather: continuity.weather,
      captionFrames: continuity.captionFrames,
      filmSeconds: continuity.frameCount / 24
    });
  }
  var duration = (continuity || chapter.artwork ? chapter.filmSeconds : CONTINUITY_FILM_SECONDS[filmId] || chapter.filmSeconds) * 1000;
  var progress = document.getElementById('intro-progress');
  var elapsed = 0;
  var last = performance.now();
  var token;
  var updateVideo;
  var painted;
  var fallbackArt;
  stopIntro();
  token = introToken;
  if (chapter.musicLevel) window.TrentMusic?.startLevel(chapter.id, chapter.musicLevel, chapter.newLevel);
  document.getElementById('intro-kicker').textContent = chapter.kicker;
  var introTitle = document.getElementById('intro-title');
  introTitle.textContent = chapter.title;
  showDispatchTime(chapter);
  introTitle.setAttribute('aria-description', chapter.lines.join(' '));
  progress.style.transform = 'scaleX(0)';
  cinema.dataset.chapter = chapter.id;
  cinema.classList.toggle('painted-closing',!!chapter.artwork);
  cinema.classList.remove('story-running');
  var skip = document.getElementById('intro-skip');
  skip.textContent = testMode && chapter.videoPath && !chapter.artwork ? 'Skip to gameplay' : 'Skip';
  var menu = document.getElementById('intro-menu');
  menu.hidden = !testMode || !back;
  menu.onclick = menu.hidden ? null : back;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  cinema.hidden = false;
  campaignRoot.hidden = true;
  syncTurn();
  if (chapter.artwork) {
    painted = preparePaintedIntro(chapter);
    var cue = new Audio(chapter.interludeEffects);
    window.TrentMusic?.startLevelEffects(cue);
    var cueButton = document.getElementById('intro-sound');
    var cueBlocked = false;
    var waitingForArt = false;
    cueButton.onclick = function () {
      cueBlocked = false;
      cueButton.hidden = true;
      resetPaintedClock();
    };
    var cueSuspended = false;
    var resetPaintedClock = function () {
      last = performance.now();
      cueSuspended = document.hidden || turnNeeded();
      if (cueSuspended || cueBlocked || waitingForArt) return cue.pause();
      if (cue.readyState >= 1) cue.currentTime = elapsed / 1000;
      cue.play().catch(function (error) {
        if (token !== introToken || cueSuspended || waitingForArt || error.name === 'AbortError') return;
        cueBlocked = true;
        if (error.name === 'NotAllowedError' && !cue.muted) cueButton.hidden = false;
        else window.TrentMusic?.stopIntro();
      });
    };
    resetPaintedClock();
    document.addEventListener('visibilitychange', resetPaintedClock);
    cleanupIntroVideo = function () {
      document.removeEventListener('visibilitychange', resetPaintedClock);
      cueButton.hidden = true;
      cueButton.onclick = null;
      cue.pause();
      cue.removeAttribute('src');
      cue.load();
    };
  } else {
    updateVideo = prepareIntroVideo(chapter, function () {
      last = performance.now();
    });
    updateVideo();
  }
  introTitle.focus({ preventScroll: true });
  introDone = function () {
    if (introToken !== token) return;
    stopIntro();
    done();
  };
  function tick(now) {
    if (introToken !== token) return;
    syncTurn();
    if (painted && cueSuspended !== (document.hidden || turnNeeded())) resetPaintedClock();
    if (document.hidden || turnNeeded()) {
      if (updateVideo) updateVideo();
      last = now;
      introRaf = requestAnimationFrame(tick);
      return;
    }
    var delta = Math.max(0, now - last);
    var nextElapsed = elapsed + (painted ? Math.min(delta, 100) : delta);
    var waiting = painted && !painted.ready(nextElapsed, now);
    if (painted && waiting !== waitingForArt) {
      waitingForArt = waiting;
      resetPaintedClock();
    }
    if (!waiting) elapsed = nextElapsed;
    last = now;
    if (updateVideo) updateVideo();
    if (updateVideo && !updateVideo.useFallback()) elapsed = updateVideo.clock(delta);
    var fallback = painted || updateVideo.useFallback();
    // Video and stills use the same source timeline, even after a playback error.
    if (painted) {
      if (!cueBlocked && !waitingForArt && cue.readyState >= 2 && !cue.seeking && Math.abs(cue.currentTime - elapsed / 1000) > .42) cue.currentTime = elapsed / 1000;
      fitCanvas(canvas);
      painted.draw(ctx, elapsed);
    } else if (fallback) {
      fitCanvas(canvas);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (continuity?.stills?.[0]) {
        if (!fallbackArt) fallbackArt = preparePaintedIntro(Object.assign({}, chapter, {
          artwork: continuity.stills, staticArt: true
        }));
        fallbackArt.draw(ctx, elapsed);
      } else {
        drawFallbackIntroCaption(ctx, chapter, elapsed * chapter.filmSeconds * 1000 / duration);
      }
    }
    cinema.classList.toggle('story-running', elapsed > 3200 * (fallback ? 1 : FILM_PLAYBACK_RATE));
    progress.style.transform = 'scaleX(' + Math.min(1, elapsed / duration) + ')';
    if (fallback && elapsed >= duration) {
      introDone();
      return;
    }
    introRaf = requestAnimationFrame(tick);
  }
  introRaf = requestAnimationFrame(tick);
}

function launchGame(chapter, score, options) {
  var levels = window.TrentLevels[chapter.id];
  var selectedLevel = options.selectedLevel;
  var practice = options.returnToMenu && Number.isInteger(selectedLevel) &&
    selectedLevel >= 0 && selectedLevel < levels.length;
  active = {
    chapter: chapter,
    score: score,
    returnToMenu: options.returnToMenu,
    replayEnding: options.replayEnding,
    levels: levels,
    levelIndex: practice ? selectedLevel : (options.resumeIndex || 0),
    flightLoadout: options.flightLoadout,
    plus: options.plus,
    practice: practice
  };
  launchMissionLevel(active);
}

function launchFinalFight(chapter, returnToMenu) {
  active = {
    chapter: chapter, score: 0, returnToMenu: returnToMenu,
    levels: [null], levelIndex: 0, practice: true, finalFight: true
  };
  openMissionLevel(active, 'final-fight');
}

function launchMissionLevel(run) {
  var level = run.levels[run.levelIndex];
  run.runId = null;
  if (run.levels.length > 1) closeMission();
  if (level) {
    playLevelFilm(run.chapter,run.levelIndex,level,function () {
      openMissionLevel(run, level.original ? undefined : level.id);
    }, run.returnToMenu);
    return;
  }
  openMissionLevel(run);
}

function playLevelFilm(chapter,index,level,done,back) {
    var filmSeconds = level.filmSeconds || 24;
    playIntro({
      id: chapter.id,
      newLevel: true,
      sequence: index + 1,
      musicLevel: level.original ? 'main' : level.id,
      kicker: chapter.kicker + ' · Level ' + (index + 1),
      title: level.title,
      lines: level.lines,
      continuity: level.continuity,
      filmSeconds: filmSeconds,
      captionFrames: level.lines.map(function (_, index) {
        return Math.floor(index * filmSeconds * 24 / level.lines.length);
      }),
      videoPath: './assets/level-video/' + level.id + '.mp4',
      videoVersion: level.videoVersion
    }, done, back);
}

function openMissionLevel(run, stage) {
  var chapter = run.chapter;
  if (window.TrentMusic && !run.finalFight) window.TrentMusic.startLevel(chapter.id, stage || 'main');
  run.runId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  if (chapter.id === 'shelf') {
    window.TrentChapter6.startMission(run.score, {
      runId: run.runId, stage: stage, sequence: run.levels.length > 1 ? run.levelIndex + 1 : null
    });
    return;
  }
  var url = new URL(chapter.path, location.href);
  var bonus = run.score >= 8 ? run.score - 7 : 0;
  url.searchParams.set('runId', run.runId);
  if (stage) url.searchParams.set('stage', stage);
  if (run.levels.length > 1) url.searchParams.set('sequence', String(run.levelIndex + 1));
  if (chapter.id === 'frost' && run.levelIndex > 0 && run.flightLoadout) {
    url.searchParams.set('loadout', JSON.stringify(run.flightLoadout));
  }
  if (bonus) url.searchParams.set('bonus', String(bonus));
  if (chapter.path === './wrapping-line/') url.searchParams.set('lives', String(7 + bonus));
  openMissionFrame(url.href, chapter.title + (run.finalFight ? ' · Final fight' : ''));
}

function retakeQuiz(chapter, previous, play) {
  window.TrentMusic?.startChapter(chapter.id);
  function resume(score) {
    window.TrentTrivia.abort();
    campaignRoot.replaceChildren();
    campaignRoot.hidden = true;
    play(score);
  }
  window.TrentTrivia.start({
    ...chapter, title: 'Retake quiz',
    story: 'Your best score is ' + previous + '/10. You keep your best rewards even if you stop early.'
  }, {
    testMode,
    previousScore: previous,
    homeLabel: 'Keep rewards and play',
    onHome: () => resume(previous),
    onFinish(score, total) {
      const best = Math.max(previous, score);
      const saved = best === previous || window.TrentSaves.improveScore(chapter, best);
      const section = document.createElement('section');
      section.className = 'campaign-start';
      section.innerHTML = '<p class="eyebrow"></p><h1 tabindex="-1"></h1>' +
        '<p class="lead"></p><button type="button" class="primary">Continue</button>';
      section.querySelector('.eyebrow').textContent = chapter.kicker + ' · Quiz retake';
      section.querySelector('h1').textContent = best >= 8 && best > previous ? 'Rewards upgraded' : 'Rewards kept';
      section.querySelector('.lead').textContent = 'This round ' + score + '/' + total + ' · Best ' + best + '/' + total +
        (saved ? '' : '. Could not update the local save. Your bonus still applies this run.');
      section.querySelector('button').onclick = () => resume(best);
      campaignRoot.replaceChildren(section);
      campaignRoot.hidden = false;
      section.querySelector('h1').focus();
    }
  });
}

function installQuizRetakes() {
  const run = active;
  const doc = this.contentDocument;
  if (!run?.chapter.number || !doc) return;
  const runId = run.runId;
  // Some games reuse their briefing for losses. Others have a dedicated
  // loss card, and the rooftop fight has its own rematch screen.
  for (const sheet of doc.querySelectorAll('#gameover, #sheet, #panel, #lose-sheet, #out-sheet, #box-sheet')) {
    const title = sheet.querySelector('h1, h2');
    const retry = sheet.querySelector('#restart-level, #action, #start, #retry-lose, #out-retry, #retry, #again, #box-start');
    if (!title || !retry) continue;
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'ghost retake-quiz';
    button.textContent = 'Retake quiz · ' + run.score + '/10';
    button.onclick = () => {
      if (active !== run || run.runId !== runId || button.hidden) return;
      const level = run.levels[run.levelIndex];
      const stage = sheet.id === 'box-sheet' ? 'final-fight' : level?.original ? undefined : level?.id;
      run.runId = null;
      closeMission();
      retakeQuiz(run.chapter, run.score, score => {
        run.score = score;
        openMissionLevel(run, stage);
      });
    };
    retry.after(button);
    const sync = () => {
      button.hidden = !/^game over$/i.test(title.textContent.trim());
    };
    new MutationObserver(sync).observe(title, {childList:true, characterData:true, subtree:true});
    sync();
  }
}

function launchQuizPractice(chapter, back) {
  if (window.TrentMusic) window.TrentMusic.startChapter(chapter.id);
  function retry() { launchQuizPractice(chapter, back); }
  window.TrentTrivia.start({...chapter, story: 'Quiz practice only. These rewards apply in the campaign.'}, {
    testMode: true,
    onHome: back,
    homeLabel: 'Chapter menu',
    onFinish: function (score, total) {
      var section = document.createElement('section');
      section.className = 'campaign-start';
      section.innerHTML = '<p class="eyebrow"></p><h1 tabindex="-1">Practice complete</h1>' +
        '<p class="lead"></p><div class="choices">' +
        '<button type="button" class="primary">Try another round</button>' +
        '<button type="button" class="secondary">Chapter menu</button></div>';
      section.querySelector('.eyebrow').textContent = chapter.kicker + ' · Quiz practice';
      section.querySelector('.lead').textContent = score + ' of ' + total + ' correct.';
      section.querySelector('.primary').onclick = retry;
      section.querySelector('.secondary').onclick = back;
      campaignRoot.replaceChildren(section);
      campaignRoot.hidden = false;
      window.scrollTo(0, 0);
      section.querySelector('h1').focus({ preventScroll: true });
    }
  });
}

function afterIntro(chapter, options) {
  if (!chapter.number || options.skipQuiz) {
    launchGame(chapter, 0, options);
    return;
  }
  window.TrentMusic?.startChapter(chapter.id);
  window.TrentTrivia.start(chapter, {
    story: chapter.story,
    testMode: testMode,
    highlightCorrect: options.highlightCorrect,
    onClear: function (correct) { showQuizPin(chapter, correct, options); },
    onHome: options.quizHome || (testMode && options.returnToMenu) || showStart,
    homeLabel: testMode && options.returnToMenu ? 'Chapter menu' : undefined
  });
}

function openChapter(id, options) {
  options = options || {};
  var chapter = byId(id);
  if (!chapter) {
    showStart();
    return;
  }
  clearOpeningFilm();
  active = null;
  closeMission();
  stopEndingVideo();
  ending.hidden = true;
  playIntro(chapter, function () { afterIntro(chapter, options); }, options.returnToMenu);
}

function showQuizPin(chapter, score, options) {
  var section = document.createElement('section');
  section.className = 'campaign-start pin-card';
  section.innerHTML = '<p class="eyebrow"></p><h1 tabindex="-1">Quiz passed</h1>' +
    '<p class="pin-code"></p><p class="lead">Write down this quiz password. Enter it at the start screen to restart this chapter with correct answers highlighted in green.</p>' +
    '<button type="button" class="primary">Continue to minigame</button>';
  if (testMode && options.returnToMenu) {
    var menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'secondary';
    menu.textContent = 'Chapter menu';
    menu.onclick = options.returnToMenu;
    section.appendChild(menu);
  }
  section.querySelector('.eyebrow').textContent = chapter.kicker + ' · ' + score + ' of 10 correct';
  var code = section.querySelector('.pin-code');
  code.textContent = chapter.quizPin;
  code.setAttribute('aria-label', 'Quiz password ' + code.textContent);
  window.TrentSaves.shareButtons(code, chapter.quizPin, chapter.kicker + ' quiz');
  section.querySelector('.primary').onclick = function () {
    launchGame(chapter, score, options);
  };
  campaignRoot.replaceChildren(section);
  campaignRoot.hidden = false;
  section.querySelector('h1').focus({ preventScroll: true });
}

function showRestored() {
  stopEndingVideo();
  endingVideo.hidden = true;
  document.getElementById('ending-skip').hidden = true;
  document.getElementById('ending-gate').hidden = false;
  document.querySelector('#ending-gate h1').textContent = 'Trent saved Christmas!';
  document.getElementById('ending-copy').textContent = 'You got Santa home in time, Trent. Merry Christmas! Save your password ' + COMPLETION_PIN + ' to replay any chapter or film.';
  document.getElementById('ending-play').hidden = true;
  const totals = Object.values(records);
  const stats = document.createElement('section');
  stats.id = 'final-stats';
  const sum = key => totals.reduce((n, entry) => n + (Number(entry[key])||0), 0);
  const heading = document.createElement('h2');
  heading.textContent = 'Campaign record';
  stats.append(heading);
  const grid = document.createElement('dl');
  for(const [label,value] of [['Levels cleared',totals.length],['Total clears',sum('clears')],
      ['Clear time',clockText(sum('time'))],['Best times combined',clockText(sum('best'))],
      ['Hits on clears',sum('hits')],['Best mission points',sum('score')]]){
    const tile=document.createElement('div');
    const name=document.createElement('dt'), amount=document.createElement('dd');
    name.textContent=label;amount.textContent=value;
    tile.append(name,amount);grid.append(tile);
  }
  const caption=document.createElement('small');
  caption.textContent='On this device · Includes completed replays. Mission points reward fast clears and fewer hits.';
  stats.append(grid,caption);
  document.getElementById('final-stats')?.remove();
  document.getElementById('ending-home').before(stats);
  document.getElementById('ending-home').hidden = false;
  document.getElementById('ending-gate').scrollTop=0;
  syncTurn();
  document.getElementById('ending-home').focus({ preventScroll: true });
}

function showEnding(returnToMenu) {
  document.getElementById('final-stats')?.remove();
  var home = document.getElementById('ending-home');
  var hasMenu = typeof returnToMenu === 'function';
  home.textContent = returnToMenu?.menuLabel || (hasMenu ? 'Chapter menu' : 'Start screen');
  home.onclick = hasMenu ? returnToMenu : showStart;
  closeMission();
  cinema.hidden = true;
  campaignRoot.hidden = true;
  stopEndingVideo();
  ending.hidden = false;
  endingVideo.hidden = true;
  document.getElementById('ending-skip').hidden = true;
  document.getElementById('ending-gate').hidden = false;
  document.querySelector('#ending-gate h1').textContent = 'A hero’s welcome';
  document.getElementById('ending-copy').textContent = 'Trent brought Santa home. Now it’s his turn to get a Christmas surprise.';
  document.getElementById('ending-play').hidden = false;
  document.getElementById('ending-home').hidden = true;
  syncTurn();
  document.getElementById('ending-play').focus({ preventScroll: true });
}

function endingPlaybackFailed() {
  // Skip, navigation and rotation can all interrupt a pending play() promise.
  if (ending.hidden || endingVideo.hidden || resumeEndingAfterTurn) return;
  stopEndingVideo();
  endingVideo.hidden = true;
  document.getElementById('ending-gate').hidden = false;
  document.getElementById('ending-skip').hidden = false;
  document.getElementById('ending-copy').textContent = 'The ending video did not start. Try again or skip to the completion screen.';
  document.getElementById('ending-play').focus({ preventScroll: true });
}

function playEnding() {
  if (turnNeeded()) return;
  document.getElementById('ending-gate').hidden = true;
  document.getElementById('ending-skip').hidden = false;
  endingVideo.hidden = false;
  endingVideo.muted = true;
  endingVideo.defaultMuted = true;
  if (window.TrentMusic) window.TrentMusic.startIntro('ending', endingVideo);
  endingVideo.playsInline = true;
  endingVideo.setAttribute('playsinline', '');
  endingVideo.setAttribute('webkit-playsinline', '');
  endingVideo.preload = 'auto';
  if (!endingVideo.getAttribute('src')) {
    endingVideo.src = new URL('./assets/ending.mp4?v=homecoming-2', location.href).href;
  }
  try { endingVideo.currentTime = 0; } catch (error) {}
  playFilm(endingVideo).catch(endingPlaybackFailed);
}

function playChapterScenes(chapter, levelIndex, done, back) {
  var levels = window.TrentLevels[chapter.id];
  var chapterComplete = levelIndex === levels.length - 1;
  var stories = window.TrentChapterScenes && window.TrentChapterScenes[chapter.id];
  var shots = stories && stories[chapterComplete ? 'chapterEnd' : levelIndex === 0 ? 'afterFirst' : 'afterSecond'];
  if (!shots) {
    done();
    return;
  }
  var totalFrames = 0;
  var starts = shots.map(function (shot) {
    var start = totalFrames;
    totalFrames += shot.frames || 168;
    return start;
  });
  var original = shots.find(function (shot) { return !shot.frames; });
  var level = levels[levelIndex];
  playIntro({
    id: chapter.id,
    musicLevel: level.original ? 'main' : level.id,
    interludeEffects: './assets/bridge-audio/' + original.art.replace('.webp', '.m4a') + '?v=legend-1',
    kicker: chapter.kicker + (chapterComplete ? ' · Complete' : ' · Level ' + (levelIndex + 1) + ' complete'),
    title: chapterComplete ? chapter.title : level.title,
    filmSeconds: totalFrames / 24,
    captionFrames: starts,
    lines: shots.map(function (shot) { return shot.line; }),
    weather: shots.map(function (shot) { return shot.weather; }),
    artwork: shots.map(function (shot) {
      return (shot.art.startsWith('assets/') ? './' : './assets/chapter-scenes/') + shot.art + '?v=' + CHAPTER_CLOSING_ART_VERSION;
    })
  }, done, back);
}

function finishMission() {
  var run = active;
  const report=logFinish(run);
  if(run.plus && report){
    Headquarters.result(run,report);
    return;
  }
  if (run.practice) {
    run.returnToMenu();
    return;
  }
  var chapterComplete = run.levelIndex + 1 === run.levels.length;
  run.runId = null;
  closeMission();
  playChapterScenes(run.chapter, run.levelIndex, function () {
    if (!run.returnToMenu && window.TrentSaves && !testMode) {
      window.TrentSaves.offer(run, advance);
    } else advance();
  }, run.returnToMenu);

  function advance() {
    if (!chapterComplete) {
      run.levelIndex++;
      launchMissionLevel(run);
    } else if (run.replayEnding) showEnding(run.returnToMenu);
    else if (run.returnToMenu) run.returnToMenu();
    else finishChapter(run.chapter);
  }
}

function finishChapter(chapter) {
  active = null;
  if (chapter.nextId) openChapter(chapter.nextId);
  else showEnding();
}

window.addEventListener('message', function (event) {
  var frame = document.getElementById('game');
  var data = event.data;
  if (event.origin !== location.origin) return;
  if (!active || !frame || event.source !== frame.contentWindow) return;
  if (!data || !data.runId || data.runId !== active.runId) return;
  if (data.type === 'rescue-junction:ready' && active.chapter.id === 'tower') { placeMissionMenu(); return; }
  if (data.type === 'trent:exit-title') {
    confirmMissionExit(showStart);
    return;
  }
  if (data.type === 'trent:restart-level') {
    const level=active.levels[active.levelIndex];
    openMissionLevel(active,level?.original ? undefined : level?.id);
    return;
  }
  if (data.type === 'trent:restart-minigame' && active.levels.length > 1) {
    if (!active.practice) active.levelIndex = 0;
    launchMissionLevel(active);
    return;
  }
  if (data.type !== active.chapter.event) return;
  if (active.chapter.id === 'frost') active.flightLoadout = data.detail?.loadout;
  finishMission();
});

document.getElementById('intro-skip').onclick = function () {
  if (introDone) introDone();
};
window.TrentOrientation.acceptMissionInstructions = function (source) {
  var frame = document.getElementById('game');
  if (document.getElementById('mission').hidden || source !== frame.contentWindow) return false;
  document.getElementById('mission').classList.remove('briefing-menu');
  missionInstructionsAccepted = true;
  syncTurn();
  return true;
};
window.TrentOrientation.subscribe(syncTurn);
if (window.visualViewport) {
  fitFilmControls();
  window.addEventListener('resize', function () {
    fitFilmControls();
    // On rotation WebKit can deliver the new visual viewport before the
    // layout viewport has caught up. Recheck once layout has settled.
    window.requestAnimationFrame(fitFilmControls);
  });
  window.visualViewport.addEventListener('resize', fitFilmControls);
  window.visualViewport.addEventListener('scroll', fitFilmControls);
}
document.addEventListener('visibilitychange', syncTurn);
document.getElementById('mission-level').addEventListener('change', function () {
  if (!active || !active.chapter || !testMode || !active.returnToMenu) return;
  var choice = this.value;
  this.value = active.chapter.id;
  if (choice === 'chapter-menu') {
    confirmMissionExit(active.returnToMenu);
    return;
  }
  var chapter = byId(choice);
  if (!chapter || chapter.number > unlockedThrough || chapter.id === active.chapter.id) return;
  var picker = this;
  var back = active.returnToMenu;
  var score = active.score || 0;
  confirmMissionExit(function () {
    picker.dataset.hold = '1';
    releaseChapterSelect();
    launchGame(chapter, score, { returnToMenu: back, selectedLevel: 0 });
  });
});
window.addEventListener('resize', placeMissionMenu);
setInterval(function () {
  if (!document.getElementById('mission').hidden) placeMissionMenu();
}, 300);
document.getElementById('ending-play').onclick = playEnding;
document.getElementById('ending-skip').onclick = showRestored;
document.getElementById('ending-home').onclick = showStart;
endingVideo.addEventListener('ended', showRestored);
endingVideo.addEventListener('error', endingPlaybackFailed);

window.TrentCampaign = {
  openMissionFrame: openMissionFrame,
  onShelfWon: function (runId) {
    if (active && active.chapter && active.chapter.id === 'shelf' && active.runId === runId) finishMission();
  }
};

var shareParams = new URLSearchParams(location.search);
if (!shareParams.has('play')) shareParams = new URLSearchParams(location.hash.slice(1));
var sharedChapter = CHAPTERS.find(function (chapter) {
  return shareParams.get('play') === (chapter.number ? 'chapter-' + chapter.number : 'prologue');
});
var sharedQuiz = sharedChapter && sharedChapter.number > 0 && shareParams.get('quiz') === '1';
if (sharedChapter && sharedChapter.number <= TrentSaves.access().chapter) showSharedChapter();
else {
  showStart();
  if(sharedChapter)document.getElementById('home-status').textContent='Enter a password or load a save to open '+sharedChapter.kicker+'.';
}
