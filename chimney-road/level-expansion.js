'use strict';
(function () {
  window.TrentAddRoofTiers = function (roofs, mainRoofs, width) {
    mainRoofs.forEach(function (main, index) {
      var span = 196;
      var x = Math.max(14, Math.min(width - span - 14, main.x + main.w * .45 - span / 2));
      var preferredOffset = index % 2 ? -146 : 152;
      var offsets = [preferredOffset, -preferredOffset, 184, -178, 125, -121];
      var offset = offsets.find(function (candidate) {
        return !roofs.some(function (roof) {
          return x < roof.x + roof.w && x + span > roof.x && Math.abs(main.y + candidate - roof.y) < 58;
        });
      });
      if (offset === undefined) return;
      roofs.push({ x: x, y: main.y + offset, w: span, name: offset < 0 ? 'Upper terrace' : 'Lower terrace',
        role: 'end', permanent: true, destroyed: false,
        cap: offset > 0 && index % 3 === 0 && index > 2 ? 'right' : null });
    });
  };

  function chimneyX(roof) {
    if (!roof || !roof.cap) return null;
    var span = Math.max(0, roof.w - 74);
    if (roof.cap === 'left') return roof.x + 16;
    if (roof.cap === 'right') return roof.x + roof.w - 58;
    var along = typeof roof.cap === 'number' ? roof.cap : 0.5;
    return roof.x + 16 + span * Math.max(0, Math.min(1, along));
  }

  window.TrentAddBombHole = function (roofs, roof, holeWidth) {
    holeWidth = holeWidth || 112;
    if (!roof || holeWidth < 64 || holeWidth >= roof.w - 40) return false;
    var savedCap = roof.cap;
    var savedX = savedCap && savedCap !== 'left' && savedCap !== 'right' ? chimneyX(roof) : null;
    var half = (roof.w - holeWidth) / 2;
    var holeX = roof.x + half;
    roofs.push(Object.assign({}, roof, { originalIndex: undefined, x: holeX, w: holeWidth,
      cap: null, role: 'bomb-section', section: true, permanent: false }));
    roofs.push(Object.assign({}, roof, { originalIndex: undefined, x: holeX + holeWidth,
      w: half, cap: roof.cap === 'right' ? 'right' : null, section: true, permanent: true, permanentRoute: true }));
    roof.w = half;
    roof.cap = savedCap === 'left' ? 'left' : null;
    var rightPiece = roofs[roofs.length - 1];
    if (savedCap === 'right') rightPiece.cap = 'right';
    if (savedX != null) {
      var host = null;
      if (savedX >= roof.x && savedX <= roof.x + roof.w - 50) host = roof;
      else if (savedX >= rightPiece.x && savedX <= rightPiece.x + rightPiece.w - 50) host = rightPiece;
      else host = Math.abs(savedX - (roof.x + roof.w)) <= Math.abs(savedX - rightPiece.x) ? roof : rightPiece;
      var span = Math.max(1, host.w - 74);
      host.cap = Math.max(0, Math.min(1, (savedX - host.x - 16) / span));
    }
    roof.section = roof.permanent = roof.permanentRoute = true;
    return true;
  };

  window.TrentRoofExpansion = function (roofs, objectives, options) {
    var scale = options.flags ? 2 : 4;
    var horizontal = options.flags ? 1 : 1.5;
    roofs.forEach(function (roof, index) {
      roof.originalIndex = index; roof.authoredY = roof.y; roof.authoredX = roof.x;
      roof.x *= horizontal; roof.w *= horizontal;
      roof.y = 300 + (roof.y - 300) * scale;
      if (!options.flags && roof.w < 300) {
        roof.x = Math.max(0, Math.min(options.width - 300, roof.x - (300 - roof.w) / 2));
        roof.w = 300;
      }
      roof.permanent = true;
      roof.destroyed = false;
    });
    objectives.forEach(function (item) { item.y = 300 + (item.y - 300) * scale; });
    var authored = roofs.slice();
    var route = [];
    var expansion = { route: route, authored: authored, scale: scale,
      top: 300 + (-620 - 300) * scale, bottom: 300 + (1120 - 300) * scale };
    if (options.flags) return expansion;

    var mainRoofs = authored.filter(function (roof) { return roof.role === 'main'; });
    var bombCandidates = authored.filter(function (roof, index) {
      return index !== 0 && !roof.goal && roof.w >= 524;
    });
    var bombWant = Math.max(8, Math.round(authored.length * 0.25));
    var bombed = [];
    for (var bombIndex = 0; bombIndex < bombWant && bombed.length < bombCandidates.length; bombIndex++) {
      var bombRoof = bombCandidates[Math.min(bombCandidates.length - 1, Math.floor(bombIndex * bombCandidates.length / bombWant))];
      if (bombed.indexOf(bombRoof) >= 0) {
        bombRoof = bombCandidates.filter(function (roof) { return bombed.indexOf(roof) < 0; })[0];
      }
      if (!bombRoof) break;
      bombed.push(bombRoof);
      window.TrentAddBombHole(roofs, bombRoof, Math.min(112, bombRoof.w - 460));
    }

    function bridge(left, right) {
      var startX = left.x + left.w - 45;
      var endX = right.x + 45;
      var rise = right.y - left.y;
      var dx = endX - startX;
      var gap = Math.max(left.x - right.x - right.w, right.x - left.x - left.w, 0);
      if (gap <= 155 && Math.abs(rise) <= 104) return;
      var steps = Math.max(2, Math.ceil(Math.abs(rise) / 110), Math.ceil(Math.abs(dx) / 225));
      for (var i = 1; i < steps; i++) {
        var t = i / steps;
        var span = 300;
        var x = Math.max(12, Math.min(options.width - span - 12, startX + dx * t - span / 2));
        var y = left.y + rise * t;
        var overlap = roofs.some(function (other) {
          return Math.abs(other.y - y) < 1 && x < other.x + other.w && x + span > other.x;
        });
        if (overlap) continue;
        var roof = { x: x, y: y, w: span, name: 'Stone landing', role: 'route',
          permanent: true, permanentRoute: true, destroyed: false };
        roofs.push(roof);
        route.push({ roof: roof, x: x + span / 2, y: y });
      }
    }
    mainRoofs.forEach(function (roof, i) {
      if (i) {
        var left = mainRoofs[i - 1];
        // The original outline reaches past any center bomb hole.
        var rightHalf = roofs.find(function (part) {
          return part !== left && part.name === left.name && part.permanent && part.x > left.x;
        });
        bridge(rightHalf || left, roof);
      }
      route.push({ roof: roof, x: roof.x + roof.w / 2, y: roof.y });
    });
    return expansion;
  };
})();
