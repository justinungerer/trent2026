'use strict';

(function (exportTo) {
  const width = 640;
  const height = 264;
  const platforms = [
    { left: 42, right: 612, y: 154 },
    { left: 178, right: 216, y: 129 },
    { left: 226, right: 281, y: 102 },
    { left: 405, right: 443, y: 129 },
    { left: 453, right: 508, y: 102 }
  ];
  const controls = {
    signal: { x: 93, y: 154 },
    entry: { x: 254, y: 102 },
    exit: { x: 481, y: 102 }
  };

  function makeTrack(points) {
    const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
    return { points, lengths, length: lengths.reduce((sum, length) => sum + length, 0) };
  }

  const stem = [[-25, 203], [97, 203], [254, 203]];
  const tracks = {
    approach: makeTrack(stem.slice(0, 2)),
    siding: makeTrack([...stem, [313, 237], [468, 237]]),
    sidingTail: makeTrack([[468, 237], [481, 203]]),
    main: makeTrack([[254, 203], [481, 203]]),
    through: makeTrack([[481, 203], [628, 203]]),
    depot: makeTrack([...stem, [481, 203], [535, 176], [593, 176]])
  };
  const carSpacing = 27;
  const rearOverhang = 12;
  const entryDistance = stem[2][0] - stem[0][0];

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

  function createYard() {
    const player = { x: 65, y: platforms[0].y, velocity: 0, grounded: true, facing: 1 };
    const freight = { cars: 3, route: 'approach', distance: tracks.approach.length, motion: 'waiting' };
    const rescue = { cars: 1, route: 'approach', distance: 42, motion: 'queued' };
    const state = {
      player, freight, rescue, entry: 'main', exit: 'through', won: false,
      message: 'Main is holding the freight. Reach the entry lever and throw it to Siding.'
    };

    function nearby() {
      if (!player.grounded) return null;
      return Object.keys(controls).find(key => {
        const control = controls[key];
        return Math.abs(player.x - control.x) <= 18 && player.y === control.y;
      }) || null;
    }

    const rear = train => train.distance - train.cars * carSpacing - rearOverhang;
    const locked = key => key === 'entry'
      ? (freight.motion === 'moving' && rear(freight) < entryDistance) ||
        (rescue.motion === 'moving' && rear(rescue) < entryDistance)
      : rescue.motion === 'moving' && rear(rescue) < tracks.approach.length + 481 - 97;

    function interact() {
      if (state.won) return null;
      const key = nearby();
      if (!key) {
        state.message = 'Stand beside a lever or the signal box to use it.';
        return null;
      }
      if (key !== 'signal') {
        if (locked(key)) {
          state.message = 'Points locked until the last car clears.';
          return null;
        }
        if (key === 'entry') {
          state.entry = state.entry === 'main' ? 'siding' : 'main';
          state.message = state.entry === 'siding' ? 'Entry set to Siding.' : 'Entry set to Main.';
        } else {
          state.exit = state.exit === 'through' ? 'depot' : 'through';
          state.message = state.exit === 'depot' ? 'Exit set to Depot.' : 'Exit set to Through.';
        }
        return 'lever';
      }

      if (freight.motion === 'waiting') {
        if (state.entry !== 'siding') {
          state.message = 'Signal stays red. Throw the entry lever to Siding for the freight.';
          return null;
        }
        freight.route = 'siding';
        freight.motion = 'moving';
        state.message = 'Freight is pulling into the siding.';
      } else if (rescue.motion === 'waiting') {
        if (state.entry !== 'main' || state.exit !== 'depot') {
          state.message = 'Signal stays red. The rescue train needs Entry on Main and Exit on Depot.';
          return null;
        }
        rescue.route = 'depot';
        rescue.motion = 'moving';
        state.message = 'Rescue train cleared for Buddy’s depot.';
      } else {
        state.message = 'Wait for the train to clear.';
        return null;
      }
      return 'rail';
    }

    function objective() {
      if (freight.motion === 'waiting') return state.entry === 'main'
        ? 'Throw Entry to Siding' : 'Clear the freight at Signal A';
      if (rescue.motion === 'moving' || state.won) return 'Rescue train bound for Buddy';
      if (freight.motion === 'moving') return 'Freight is entering the siding';
      if (state.entry !== 'main') return 'Throw Entry back to Main';
      if (state.exit !== 'depot') return 'Throw Exit to Depot';
      return rescue.motion === 'waiting' ? 'Clear the rescue train at Signal A' : 'Rescue train approaching Signal A';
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
      for (const { left, right, y } of [...platforms].reverse()) {
        if (player.x >= left && player.x <= right && previousY <= y && player.y >= y) {
          player.y = y;
          player.velocity = 0;
          player.grounded = true;
          break;
        }
      }
    }

    function advance(train, dt, speed) {
      const end = tracks[train.route].length;
      train.distance = Math.min(end, train.distance + dt * speed);
      return train.distance === end;
    }

    function tick(dt, direction) {
      if (state.won) return;
      movePlayer(dt, direction);
      if (freight.motion === 'moving' && advance(freight, dt, 124)) {
        freight.motion = 'parked';
        rescue.motion = 'arriving';
        state.message = 'The freight is parked. The rescue train has a clear main line.';
      }
      if (rescue.motion === 'arriving' && advance(rescue, dt, 100)) {
        rescue.motion = 'waiting';
      } else if (rescue.motion === 'moving' && advance(rescue, dt, 148)) {
        rescue.motion = 'arrived';
        state.won = true;
        state.message = 'The rescue train pulled in beside Buddy’s platform.';
      }
    }

    return { state, nearby, interact, locked, objective, jump, tick };
  }

  Object.assign(exportTo, { createYard, width, height, platforms, controls, tracks, pointOn, carSpacing });
})(typeof module !== 'undefined' ? module.exports : (window.RescueYard = {}));
