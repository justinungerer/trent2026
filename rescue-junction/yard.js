'use strict';

(function (exportTo) {
  const platforms = [
    { left: 42, right: 612, y: 154 },
    { left: 178, right: 216, y: 129 },
    { left: 226, right: 281, y: 102 },
    { left: 405, right: 443, y: 129 },
    { left: 453, right: 508, y: 102 }
  ];
  const controls = {
    signal: { x: 93, y: 154, label: 'Signal A' },
    south: { x: 158, y: 154, label: 'Signal B' },
    entry: { x: 254, y: 102, label: 'Entry', positions: ['main', 'siding'] },
    sidingSignal: { x: 319, y: 154, label: 'Signal S', labelY: 171 },
    sidingExit: { x: 423, y: 129, label: 'Siding', positions: ['merge', 'shed'], labelY: 109 },
    exit: { x: 481, y: 102, label: 'Exit', positions: ['through', 'depot'] },
    depotSignal: { x: 562, y: 129, label: 'Signal D', labelY: 143 }
  };
  const depotPoints = { x: 523, y: 154, label: 'Depot', positions: ['spur', 'platform'], labelY: 123 };
  const bridge = { x: 369, y: 78, label: 'Bridge', positions: ['spur', 'span'] };
  const latch = { x: 523, y: 154, label: 'Latch', positions: ['open', 'locked'], labelY: 123 };
  const carSpacing = 27;
  const rearOverhang = 12;
  const label = value => value[0].toUpperCase() + value.slice(1);

  function makeTrack(points) {
    const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
    const offsets = [0];
    for (const length of lengths) offsets.push(offsets.at(-1) + length);
    return { points, lengths, offsets, length: offsets.at(-1) };
  }

  const a = [-25, 203];
  const b = [-25, 235];
  const stopA = [97, 203];
  const stopB = [158, 235];
  const entry = [254, 203];
  const exit = [481, 203];
  const through = [668, 203];
  const depot = [593, 176];
  const spur = [622, 218];
  const spurBend = [580, 218];
  const stopD = [530, 176];
  const siding = [313, 237];
  const sidingStop = [441, 237];
  const sidingExit = [466, 237];
  const shedBend = [505, 252];
  const shed = [625, 252];

  const approaches = {
    signal: makeTrack([a, stopA]),
    south: makeTrack([b, stopB])
  };
  const sidingRoute = makeTrack([a, stopA, entry, siding, sidingStop]);
  const throughRoute = makeTrack([b, stopB, entry, exit, through]);
  const southDepotRoute = makeTrack([b, stopB, entry, exit, stopD]);
  const northDepotRoute = makeTrack([a, stopA, entry, exit, stopD]);
  const rails = [[a, stopA, entry, exit, through], [b, stopB, entry],
    [entry, siding, sidingExit, exit], [sidingExit, shedBend, shed],
    [exit, stopD, depot], [stopD, spurBend, spur]];
  const depotRail = { spur: [[521, 181], stopD, [553, 195]], platform: [[521, 181], stopD, [564, 176]] };
  const switchRails = {
    entry: { main: [[241, 203], entry, [283, 203]], siding: [[241, 203], entry, [280, 218]] },
    exit: { through: [[468, 203], exit, [510, 203]], depot: [[468, 203], exit, [506, 189]] },
    sidingExit: { merge: [[447, 237], sidingExit, [476, 214]], shed: [[447, 237], sidingExit, [491, 247]] },
    depotPoints: depotRail,
    bridge: { spur: depotRail.spur, span: depotRail.platform }
  };
  const points = { entry, exit, sidingExit, depotPoints: stopD, bridge: stopD, latch: stopD };

  const parkFreight = {
    train: 'freight', name: 'Freight', destination: 'Siding', at: 'signal', track: sidingRoute,
    switches: { entry: 'siding' }, speed: 124, stopped: 'parked',
    running: 'Freight is pulling into the siding.', arrived: 'The freight is parked at Signal S.'
  };
  const sendSupply = {
    train: 'supply', name: 'Supply train', destination: 'Through', at: 'south', track: throughRoute,
    switches: { entry: 'main', exit: 'through' }, speed: 150, offscreen: true,
    running: 'The supply train is crossing the yard.', arrived: 'The supply train has cleared the main line.'
  };
  const sendFreightToShed = {
    train: 'freight', name: 'Freight', destination: 'Engine shed', at: 'sidingSignal', extension: [sidingExit, shedBend, shed],
    switches: { sidingExit: 'shed' }, speed: 108, stopped: 'parked',
    running: 'The freight is leaving the siding for the engine shed.', arrived: 'The freight is clear of the siding.'
  };
  const approachDepot = {
    train: 'rescue', name: 'Rescue train', destination: 'Signal D', at: 'signal', track: northDepotRoute,
    switches: { entry: 'main', exit: 'depot' }, speed: 148,
    running: 'The rescue train is approaching Signal D.', arrived: 'Buddy’s rescue train is holding at Signal D.'
  };
  const finishRescue = {
    train: 'rescue', name: 'Rescue train', destination: 'Platform', at: 'depotSignal', extension: [depot],
    switches: { depotPoints: 'platform' }, speed: 68,
    running: 'The rescue train is pulling up to the platform.', arrived: 'Buddy’s rescue train reached the platform.'
  };
  const approachPilot = {
    train: 'pilot', name: 'Pilot engine', destination: 'Signal D', at: 'south', track: southDepotRoute,
    switches: { entry: 'main', exit: 'depot' }, speed: 148,
    running: 'The pilot engine is approaching Signal D.', arrived: 'The pilot engine is holding at Signal D.'
  };
  const parkPilot = {
    train: 'pilot', name: 'Pilot engine', destination: 'Spur', at: 'depotSignal', extension: [spurBend, spur],
    switches: { depotPoints: 'spur' }, speed: 102, stopped: 'parked',
    running: 'The pilot engine is entering the spur.', arrived: 'The pilot engine is parked in the spur.'
  };
  const mail = {
    ...sendSupply, train: 'mail', name: 'Mail train',
    running: 'The mail train is crossing the yard.', arrived: 'The mail train has cleared the main line.'
  };

  const depotPlatforms = [...platforms, { left: 543, right: 577, y: 129 }];
  const stages = [
    {
      title: 'The Passing Siding', result: 'Buddy is aboard', station: 'PICKUP',
      opening: 'Park the freight, let the supply train pass, then clear the way to Buddy’s platform.',
      initial: { entry: 'main', exit: 'through', sidingExit: 'merge', depotPoints: 'spur' },
      platforms: depotPlatforms, controls: { ...controls, depotPoints }, rails,
      plan: [parkFreight, sendSupply, sendFreightToShed, approachDepot, finishRescue]
    },
    {
      title: 'The Supply Crossing', result: 'The supply crossing is clear', station: 'TRANSFER',
      opening: 'Use the main for supplies and put the pilot engine on the spur. Keep the platform clear for Buddy.',
      initial: { entry: 'main', exit: 'depot', sidingExit: 'merge', depotPoints: 'platform' },
      platforms: depotPlatforms, controls: { ...controls, depotPoints }, rails,
      plan: [parkFreight, sendSupply, approachPilot, parkPilot, sendFreightToShed, approachDepot, finishRescue]
    },
    {
      title: 'The Depot Interlock', result: 'The rescue train reached the depot', station: 'DEPOT',
      opening: 'Clear the supply and mail trains. Unlock the bridge before throwing it, then lock it before clearing Signal D.',
      initial: { entry: 'siding', exit: 'depot', sidingExit: 'merge', bridge: 'spur', latch: 'open' },
      platforms: [...depotPlatforms, { left: 306, right: 347, y: 129 }, { left: 346, right: 387, y: 102 },
        { left: 356, right: 399, y: 78 }],
      controls: { ...controls, bridge, latch }, rails,
      plan: [sendSupply, parkFreight, approachPilot, { ...parkPilot, switches: { bridge: 'spur', latch: 'locked' } },
        sendFreightToShed, mail, approachDepot, { ...finishRescue, switches: { bridge: 'span', latch: 'locked' } }]
    }
  ];

  function pointOn(track, distance) {
    let remaining = Math.max(0, distance);
    for (let i = 0; i < track.lengths.length; i++) {
      const length = track.lengths[i];
      if (remaining <= length || i === track.lengths.length - 1) {
        const [x, y] = track.points[i];
        const [nextX, nextY] = track.points[i + 1];
        const fraction = Math.min(1, remaining / length);
        return {
          x: x + (nextX - x) * fraction,
          y: y + (nextY - y) * fraction,
          angle: Math.atan2(nextY - y, nextX - x)
        };
      }
      remaining -= length;
    }
  }

  function createYard(level = 0) {
    const layout = stages[level];
    const landingPlatforms = [...layout.platforms].sort((a, b) => a.y - b.y);
    const player = { x: 65, y: platforms[0].y, velocity: 0, grounded: true, facing: 1 };
    const trains = {
      freight: { cars: 3, motion: 'queued', color: ['#76634f', '#b59a76'] },
      supply: { cars: 3, motion: 'queued', color: ['#4b6871', '#8eb1bc'] },
      pilot: { cars: 0, motion: 'queued', color: ['#877047', '#e1bc75'] },
      mail: { cars: 2, motion: 'queued', color: ['#5d526a', '#ad90b5'] },
      rescue: { cars: 1, motion: 'queued', color: ['#ab4c46', '#e48d6a'] }
    };
    const state = { player, trains, ...layout.initial, completed: 0, won: false, message: layout.opening };
    let position = 0;
    let leg = layout.plan[position];
    let train = trains[leg.train];
    let signalDistance = 0;

    function queueLeg(first = false) {
      const track = approaches[leg.at];
      if (!track) {
        train.motion = 'waiting';
        return;
      }
      train.track = track;
      train.distance = first ? track.length : Math.max(0, track.length - 75);
      train.motion = first ? 'waiting' : 'arriving';
    }
    queueLeg(true);

    function nearby() {
      if (!player.grounded) return null;
      return Object.keys(layout.controls).find(key => {
        const control = layout.controls[key];
        return Math.abs(player.x - control.x) <= 18 && player.y === control.y;
      }) || null;
    }

    const rear = () => train.distance - train.cars * carSpacing - rearOverhang;

    function constraint(key) {
      if (train.motion === 'moving' && Object.hasOwn(leg.switches, key)) {
        const switchDistance = train.track.offsets[train.track.points.indexOf(points[key])];
        if (rear() < switchDistance) return 'Points locked until the last car clears.';
      }
      if (key === 'bridge' || key === 'latch') {
        if (leg.at !== 'depotSignal') return 'Wait for the train to stop at Signal D.';
        if (key === 'bridge' && state.latch === 'locked') return 'Open the latch before throwing Bridge.';
      }
      return '';
    }

    const locked = key => Boolean(constraint(key));
    const wrongSwitch = () => Object.keys(leg.switches).find(key => state[key] !== leg.switches[key]);

    function settingInstruction(key) {
      if (key === 'bridge' && state.latch === 'locked') return 'Open the latch before throwing Bridge';
      return 'Set ' + layout.controls[key].label + ' to ' + label(leg.switches[key]);
    }

    function interact() {
      if (state.won) return null;
      const key = nearby();
      if (!key) {
        state.message = 'Stand beside a lever or the signal box to use it.';
        return null;
      }
      const control = layout.controls[key];
      if (control.positions) {
        const reason = constraint(key);
        if (reason) {
          state.message = reason;
          return null;
        }
        state[key] = control.positions.find(setting => setting !== state[key]);
        state.message = control.label + ' set to ' + label(state[key]) + '.';
        return 'lever';
      }
      if (key !== leg.at) {
        state.message = control.label + ' stays red. The next train uses ' + layout.controls[leg.at].label + '.';
        return null;
      }
      if (train.motion !== 'waiting') {
        state.message = 'Wait for the train to clear.';
        return null;
      }
      const wrong = wrongSwitch();
      if (wrong) {
        state.message = 'Signal stays red. ' + settingInstruction(wrong) + '.';
        return null;
      }
      signalDistance = train.distance;
      train.track = leg.track || makeTrack([...train.track.points, ...leg.extension]);
      train.motion = 'moving';
      state.message = leg.running;
      return 'rail';
    }

    function signalGreen(key) {
      return key === leg.at && train.motion === 'moving' && rear() < signalDistance;
    }

    function objective() {
      if (state.won || train.motion === 'moving') return leg.running;
      const wrong = wrongSwitch();
      if (level === 0 && wrong) return settingInstruction(wrong).replace(/^Set /, 'Throw ');
      return leg.name + ' to ' + leg.destination + ' · ' + layout.controls[leg.at].label;
    }

    function jump() {
      if (!player.grounded || state.won) return false;
      player.velocity = -240;
      player.grounded = false;
      return true;
    }

    function movePlayer(dt, direction) {
      player.x = Math.max(48, Math.min(606, player.x + direction * 138 * dt));
      if (direction) player.facing = direction;
      const previousY = player.y;
      player.velocity += 780 * dt;
      player.y += player.velocity * dt;
      player.grounded = false;
      if (player.velocity < 0) return;
      for (const { left, right, y } of landingPlatforms) {
        if (player.x >= left && player.x <= right && previousY <= y && player.y >= y) {
          player.y = y;
          player.velocity = 0;
          player.grounded = true;
          break;
        }
      }
    }

    function tick(dt, direction = 0) {
      if (state.won) return;
      movePlayer(dt, direction);
      if (train.motion === 'waiting') return;
      const end = train.track.length + (train.motion === 'moving' && leg.offscreen ? train.cars * carSpacing + rearOverhang : 0);
      train.distance = Math.min(end, train.distance + dt * (train.motion === 'arriving' ? 100 : leg.speed));
      if (train.distance < end) return;
      if (train.motion === 'arriving') {
        train.motion = 'waiting';
        return;
      }

      train.motion = leg.offscreen ? 'departed' : leg.stopped || 'arrived';
      state.message = leg.arrived;
      const next = layout.plan[++position];
      state.completed = position;
      if (!next) {
        state.won = true;
        return;
      }
      leg = next;
      train = trains[leg.train];
      queueLeg();
    }

    return { state, layout, nearby, interact, locked, objective, signalGreen, jump, tick };
  }

  Object.assign(exportTo, { createYard, stages, width: 640, height: 264, switchRails, pointOn, carSpacing });
})(typeof module !== 'undefined' ? module.exports : (window.RescueYard = {}));
