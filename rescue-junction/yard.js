'use strict';

(function (exportTo) {
  const makeTrack = points => ({
    points,
    length: points.slice(1).reduce((total, p, i) =>
      total + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0)
  });
  const tracks = {
    north: makeTrack([[-108, 112], [166, 112]]),
    south: makeTrack([[-108, 276], [166, 276]]),
    northEntry: makeTrack([[166, 112], [236, 112], [316, 194], [363, 194]]),
    southEntry: makeTrack([[166, 276], [236, 276], [316, 194], [363, 194]]),
    main: makeTrack([[363, 194], [669, 194]]),
    sidingIn: makeTrack([[363, 194], [439, 304], [557, 304]]),
    sidingOut: makeTrack([[557, 304], [591, 304], [669, 194]]),
    throughBranch: makeTrack([[669, 194], [781, 194]]),
    depotBranch: makeTrack([[669, 194], [754, 83], [781, 83]]),
    through: makeTrack([[781, 194], [972, 194]]),
    depot: makeTrack([[781, 83], [972, 83]])
  };

  const timetable = [
    { name: 'Short freight', origin: 'north', destination: 'through', cars: 1, speed: 140,
      hint: 'Set the Entry points to Main and the Exit points to Through. Then clear signal A.' },
    { name: 'Long freight', origin: 'north', destination: 'through', cars: 4, speed: 110,
      hint: 'The points stay locked until the last car clears them.' },
    { name: 'South freight', origin: 'south', destination: 'through', cars: 2, speed: 140,
      hint: 'The long freight is still ahead. Keep B red until its route clears.' },
    { name: 'Waiting freight', origin: 'north', destination: 'through', cars: 1, speed: 125,
      hint: 'Through is holding this freight for a priority train behind it. Put this freight in the siding.' },
    { name: 'Priority freight', origin: 'north', destination: 'depot', cars: 2, speed: 155,
      hint: 'Send the priority freight to the depot. Release the waiting freight from S afterward.' },
    { name: 'Last freight', origin: 'south', destination: 'through', cars: 3, speed: 119,
      hint: 'Clear the last freight. Buddy’s rescue locomotive is next.' },
    { name: 'Buddy’s rescue train', origin: 'north', destination: 'depot', cars: 1, speed: 158,
      hint: 'Set the Exit points to Depot and clear A before the departure window closes.' }
  ];
  const switchLabels = { entry: 'Entry points', exit: 'Exit points' };
  const signalLabels = { north: 'A', south: 'B', siding: 'S' };
  const destinationLabels = { through: 'Through', depot: 'Depot', siding: 'Siding', main: 'Main' };
  const MAX_STRIKES = 3;
  const RESCUE_WINDOW = 19;
  const carSpacing = 25;
  const tailLength = train => train.cars * carSpacing + 9;

  function joinTracks(names) {
    return makeTrack(names.flatMap((name, i) => tracks[name].points.slice(i ? 1 : 0)));
  }

  function pointOn(track, distance) {
    let remaining = Math.max(0, distance);
    for (let i = 1; i < track.points.length; i++) {
      const [x, y] = track.points[i - 1];
      const [nextX, nextY] = track.points[i];
      const dx = nextX - x;
      const dy = nextY - y;
      const length = Math.hypot(dx, dy);
      if (remaining <= length || i === track.points.length - 1) {
        const ratio = Math.min(1, remaining / length);
        return { x: x + dx * ratio, y: y + dy * ratio, angle: Math.atan2(dy, dx) };
      }
      remaining -= length;
    }
  }

  function createYard() {
    const trains = timetable.map((order, id) => ({
      ...order, id, state: 'pending', at: order.origin, pos: 0, path: tracks[order.origin]
    }));
    const switches = { entry: 'main', exit: 'through' };
    const signals = { north: false, south: false, siding: false };
    const state = {
      trains, switches, signals, status: 'running', time: 0, strikes: 0, departures: 0,
      rescueTime: null, message: timetable[0].hint
    };

    const waiting = at => trains.find(train => train.at === at && train.state === 'waiting');
    const due = id => {
      switch (id) {
        case 0: return true;
        case 1: return trains[0].state === 'away';
        case 2: return trains[1].state === 'moving' || trains[1].state === 'away';
        case 3: return trains[1].state === 'away' && trains[2].state === 'away';
        case 4: return !['pending', 'arriving'].includes(trains[3].state);
        case 5: return trains[3].state === 'away' && trains[4].state === 'away';
        case 6: return trains[5].state === 'moving' || trains[5].state === 'away';
      }
    };

    function reserved(block) {
      return trains.some(train => train.state === 'moving' && train.holds.some(hold =>
        hold.block === block && train.pos - tailLength(train) < hold.until));
    }

    function approachBusy(at) {
      return trains.some(train => train.at === at &&
        (train.state === 'arriving' || train.state === 'waiting' ||
          (train.state === 'moving' && train.pos - tailLength(train) < tracks[at].length)));
    }

    function nextArrivals() {
      return trains.filter(train => train.state === 'pending' || train.state === 'arriving').slice(0, 2);
    }

    function route(at) {
      const toSiding = at !== 'siding' && switches.entry === 'siding';
      const prefix = at === 'siding' ? 'sidingIn' : at;
      const legs = [];
      if (at !== 'siding') legs.push([at + 'Entry', 'entry']);
      if (toSiding) {
        legs.push(['sidingIn', 'siding']);
      } else {
        legs.push(at === 'siding' ? ['sidingOut', 'siding'] : ['main', 'main']);
        legs.push([switches.exit + 'Branch', 'exit'], [switches.exit, switches.exit]);
      }
      let position = tracks[prefix].length;
      const holds = legs.map(([name, block]) => {
        position += tracks[name].length;
        return { block, until: position };
      });
      return {
        to: toSiding ? 'siding' : switches.exit,
        holds,
        path: joinTracks([prefix, ...legs.map(([name]) => name)]),
        from: tracks[prefix].length
      };
    }

    function blocked(train, candidate) {
      if (candidate.to === 'siding' && (waiting('siding') || reserved('siding'))) {
        return { block: 'siding', reason: 'The siding is occupied.' };
      }
      if (candidate.to === 'siding' && tailLength(train) > 108) {
        return { block: 'siding', reason: 'This train is too long for the siding.' };
      }
      if (train.id === 3 && candidate.to === 'through' && trains[4].state !== 'away') {
        return { block: 'through', reason: 'Through is holding this freight until the priority train reaches the depot. Use the siding.' };
      }
      const conflict = candidate.holds.find(hold => reserved(hold.block));
      if (conflict) return {
        block: conflict.block,
        reason: 'The last car has not cleared ' + (destinationLabels[conflict.block] || switchLabels[conflict.block]) + '.'
      };
      return null;
    }

    function inspect(at) {
      const train = waiting(at);
      if (!train) return null;
      const candidate = route(at);
      return { train, candidate, obstruction: blocked(train, candidate) };
    }

    function flip(point) {
      if (state.status !== 'running' || !Object.hasOwn(switchLabels, point)) return false;
      if (reserved(point)) {
        state.message = switchLabels[point] + ' locked until the last car clears.';
        return false;
      }
      switches[point] = point === 'entry'
        ? switches.entry === 'main' ? 'siding' : 'main'
        : switches.exit === 'through' ? 'depot' : 'through';
      state.message = switchLabels[point] + ' set to ' + destinationLabels[switches[point]] + '.';
      return true;
    }

    function release(at) {
      if (state.status !== 'running' || !Object.hasOwn(signals, at)) return false;
      if (signals[at]) {
        signals[at] = false;
        state.message = 'Signal ' + signalLabels[at] + ' back to red. The committed train continues through.';
        return false;
      }
      const info = inspect(at);
      if (!info) {
        state.message = 'Signal ' + signalLabels[at] + ' stays red until a train is waiting.';
        return false;
      }
      if (info.obstruction) {
        state.message = info.obstruction.reason;
        return false;
      }
      const { train, candidate } = info;
      train.path = candidate.path;
      train.pos = candidate.from;
      train.holds = candidate.holds;
      train.to = candidate.to;
      train.state = 'moving';
      signals[at] = true;
      if (train.id === 6) state.rescueTime = null;
      state.message = train.name + ' routed to ' + destinationLabels[train.to] + '.';
      return true;
    }

    function strike(train, cause) {
      state.strikes++;
      state.rescueTime = null;
      state.status = state.strikes >= MAX_STRIKES ? 'lost' : 'running';
      state.message = cause + (state.status === 'lost' ? ' The depot route is closed.' : ' The train will try again.');
      train.state = 'pending';
      train.at = train.origin;
      train.retryAt = state.time + 1.1;
    }

    function tick(dt) {
      if (state.status !== 'running') return;
      state.time += dt;
      for (const train of trains) {
        if (train.state === 'pending' && due(train.id) &&
            state.time >= (train.retryAt || 0) && !approachBusy(train.origin)) {
          train.path = tracks[train.origin];
          train.pos = 0;
          train.state = 'arriving';
        } else if (train.state === 'arriving') {
          train.pos = Math.min(train.path.length, train.pos + train.speed * dt);
          if (train.pos === train.path.length) {
            train.state = 'waiting';
            state.message = train.hint;
            if (train.id === 6) state.rescueTime = RESCUE_WINDOW;
          }
        } else if (train.state === 'moving') {
          const signalAt = tracks[train.at === 'siding' ? 'sidingIn' : train.at].length;
          const rearWasBeforeSignal = train.pos - tailLength(train) < signalAt;
          train.pos += train.speed * dt;
          if (rearWasBeforeSignal && train.pos - tailLength(train) >= signalAt) {
            signals[train.at] = false;
          }
          if (train.to === 'siding' && train.pos >= train.path.length) {
            train.at = 'siding';
            train.path = tracks.sidingIn;
            train.pos = train.path.length;
            train.state = 'waiting';
            state.message = 'The siding is occupied. Clear the priority train from A before releasing S.';
          } else if (train.pos - tailLength(train) >= train.path.length) {
            if (train.to !== train.destination) {
              strike(train, train.name + ' went to the wrong exit.');
              if (state.status === 'lost') return;
            } else {
              train.state = 'away';
              state.departures++;
              if (state.departures === trains.length) {
                state.status = 'won';
                state.message = 'The rescue train is through. Buddy will hear that whistle.';
                return;
              }
              state.message = train.name + ' cleared the yard.';
            }
          }
        }
      }
      if (state.rescueTime !== null) {
        state.rescueTime = Math.max(0, state.rescueTime - dt);
        if (!state.rescueTime) strike(trains[6], 'The rescue train missed its departure window.');
      }
    }

    return { state, tick, flip, release, inspect, reserved, nextArrivals };
  }

  Object.assign(exportTo, {
    createYard, pointOn, tracks, signalLabels, destinationLabels, MAX_STRIKES, carSpacing
  });
})(typeof module !== 'undefined' ? module.exports : (window.RescueYard = {}));
