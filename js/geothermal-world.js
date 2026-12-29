(function () {
  "use strict";

  function createWorld(canvas) {
    var context = canvas.getContext("2d");
    if (!context) {
      throw new Error("The geothermal world could not create a 2D canvas context.");
    }

    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var resizeObserver;
    var intersectionObserver;
    var frameId = 0;
    var running = false;
    var visible = true;
    var lastFrame = 0;
    var startTime = performance.now();
    var paused = false;
    var pausedAt = 0;
    var lastLightning = startTime;
    var lightningAt = -1000;
    var nextLightning = 4300;
    var stars = [];
    var embers = [];
    var vaporMotes = [];
    var rocks = [];
    var width = 1;
    var height = 1;
    var pixelRatio = 1;
    var randomSeed = 78131;
    var player = null;
    var environment = "basin";
    var hazardCollisionHandler = null;
    var eruptionHandler = null;
    var lastEruptionCycles = {};
    var keys = { left: false, right: false };
    var jumpQueued = false;
    var pointer = { x: 0, y: 0, active: false };
    var vents = [
      { id: "west", position: 0.56, offset: 0.02, rotation: 1 },
      { id: "middle", position: 0.69, offset: 0.32, rotation: -0.8 },
      { id: "east", position: 0.86, offset: 0.5, rotation: 0.65 }
    ];
    var movingObstacles = [
      { id: "slag-west", start: 0.1, end: 0.47, travelTime: 5200, offset: 0.1, rotation: 1 },
      { id: "slag-east", start: 0.54, end: 0.96, travelTime: 6400, offset: 0.68, rotation: -1 }
    ];
    var hazardAlert = canvas.parentElement.querySelector(".world-alert");
    var hazardAlertTimer = 0;
    var eruptionPeriod = 18000;
    var terrain = [
      [0, 0.75], [0.13, 0.72], [0.25, 0.76], [0.38, 0.72], [0.52, 0.78],
      [0.67, 0.72], [0.81, 0.77], [0.93, 0.73], [1, 0.76]
    ];

    function clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    }

    function surfaceAt(x) {
      var position = clamp(x / width, 0, 1);
      for (var index = 1; index < terrain.length; index += 1) {
        if (position <= terrain[index][0]) {
          var previous = terrain[index - 1];
          var next = terrain[index];
          var fraction = (position - previous[0]) / (next[0] - previous[0]);
          return height * (previous[1] + (next[1] - previous[1]) * fraction);
        }
      }
      return height * terrain[terrain.length - 1][1];
    }

    function playerSize() {
      var heightInPixels = Math.max(38, height * 0.13);
      return { height: heightInPixels, width: heightInPixels * 0.48 };
    }

    function random() {
      randomSeed = (randomSeed * 16807) % 2147483647;
      return (randomSeed - 1) / 2147483646;
    }

    function rebuildScene() {
      var previousWidth = width;
      var bounds = canvas.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      pixelRatio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      randomSeed = 78131;
      stars = [];
      for (var index = 0; index < Math.floor(width / 8); index += 1) {
        stars.push({
          x: random() * width,
          y: random() * height * 0.57,
          radius: random() * 1.05 + 0.25,
          phase: random() * Math.PI * 2
        });
      }

      embers = [];
      for (var emberIndex = 0; emberIndex < Math.min(48, Math.floor(width / 18)); emberIndex += 1) {
        var emberSeed = emberIndex + 1;
        embers.push({
          x: randomValue(emberSeed, 1.2) * width,
          offset: randomValue(emberSeed, 2.4) * height,
          radius: randomValue(emberSeed, 3.6) * 1.7 + 0.7,
          speed: randomValue(emberSeed, 4.8) * 0.035 + 0.018,
          drift: randomValue(emberSeed, 6) * width * 0.018 + 3,
          phase: randomValue(emberSeed, 7.2) * Math.PI * 2,
          heat: randomValue(emberSeed, 8.4)
        });
      }

      vaporMotes = [];
      for (var moteIndex = 0; moteIndex < Math.min(22, Math.floor(width / 24)); moteIndex += 1) {
        vaporMotes.push({
          x: random() * width,
          y: random() * height * 0.76,
          radius: random() * 1.2 + 0.45,
          speed: random() * 0.015 + 0.007,
          drift: random() * width * 0.012 + 2,
          phase: random() * Math.PI * 2
        });
      }

      rocks = [];
      [0.025, 0.13, 0.29, 0.4, 0.78, 0.9, 0.98].forEach(function (position) {
        var size = Math.max(26, width * (0.028 + random() * 0.032));
        rocks.push({
          x: width * position,
          y: surfaceAt(width * position),
          size: size,
          height: height * (0.045 + random() * 0.04),
          shade: Math.round(random() * 23)
        });
      });
      for (var rockIndex = 0; rockIndex < Math.floor(width / 16); rockIndex += 1) {
        var size = random() * 17 + 5;
        var rockX = random() * width;
        rocks.push({
          x: rockX,
          y: surfaceAt(rockX),
          size: size,
          height: size * (0.32 + random() * 0.4),
          shade: Math.round(random() * 23)
        });
      }

      if (!player) {
        player = {
          x: width * 0.47,
          y: surfaceAt(width * 0.47),
          vx: 0,
          vy: 0,
          facing: 1,
          lookAngle: 0,
          walkTime: 0,
          grounded: true,
          targetX: null,
          bump: 0,
          hazardFlash: 0,
          recoil: 0,
          lastHazardId: null,
          lastHazardCycle: -1
        };
      } else {
        player.x = clamp(player.x / Math.max(1, previousWidth) * width, 0, width);
        player.targetX = null;
        player.y = surfaceAt(player.x);
        player.vx = 0;
        player.vy = 0;
        player.grounded = true;
      }

      draw(performance.now());
    }

    function polygon(points, fill) {
      context.beginPath();
      context.moveTo(points[0][0] * width, points[0][1] * height);
      for (var index = 1; index < points.length; index += 1) {
        context.lineTo(points[index][0] * width, points[index][1] * height);
      }
      context.closePath();
      context.fillStyle = fill;
      context.fill();
    }

    function drawMountain(points, topColor, bottomColor) {
      var mountain = context.createLinearGradient(0, height * 0.2, 0, height * 0.83);
      mountain.addColorStop(0, topColor);
      mountain.addColorStop(1, bottomColor);
      polygon(points, mountain);
    }

    function drawMagmaFlow(points, elapsed, phase) {
      var pulse = reducedMotion
        ? 0.85
        : 0.68 + Math.sin(elapsed * 0.004 + phase) * 0.2 + Math.sin(elapsed * 0.011 + phase) * 0.12;
      context.save();
      context.lineCap = "round";
      context.lineJoin = "round";
      context.beginPath();
      points.forEach(function (point, index) {
        if (index === 0) {
          context.moveTo(width * point[0], height * point[1]);
        } else {
          context.lineTo(width * point[0], height * point[1]);
        }
      });
      context.globalAlpha = pulse;
      context.strokeStyle = "#ff4c22";
      context.shadowColor = "#ff431c";
      context.shadowBlur = width * 0.045;
      context.lineWidth = Math.max(12, width * 0.02);
      context.stroke();
      context.shadowBlur = width * 0.018;
      context.strokeStyle = "#ff8a38";
      context.lineWidth = Math.max(5, width * 0.008);
      context.stroke();
      context.shadowBlur = width * 0.006;
      context.strokeStyle = "#ffe49a";
      context.lineWidth = Math.max(1.5, width * 0.0022);
      context.stroke();

      if (!reducedMotion && points.length > 1) {
        var progress = (elapsed * 0.00011 + phase * 0.17) % 1;
        var segmentPosition = progress * (points.length - 1);
        var segmentIndex = Math.min(points.length - 2, Math.floor(segmentPosition));
        var segmentProgress = segmentPosition - segmentIndex;
        var firstPoint = points[segmentIndex];
        var secondPoint = points[segmentIndex + 1];
        var emberX = width * (firstPoint[0] + (secondPoint[0] - firstPoint[0]) * segmentProgress);
        var emberY = height * (firstPoint[1] + (secondPoint[1] - firstPoint[1]) * segmentProgress);
        context.globalAlpha = 0.9;
        context.fillStyle = "#fff0b2";
        context.shadowColor = "#ff5a22";
        context.shadowBlur = width * 0.025;
        context.beginPath();
        context.arc(emberX, emberY, Math.max(2, width * 0.003), 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }

    function drawEmbers(elapsed) {
      embers.forEach(function (ember) {
        var emberY = height - ((ember.offset + elapsed * ember.speed) % (height + 12));
        var emberX = ember.x + Math.sin(elapsed * 0.0014 + ember.phase) * ember.drift;
        var shimmer = reducedMotion ? 0.7 : 0.45 + (Math.sin(elapsed * 0.006 + ember.phase) + 1) * 0.22;
        context.save();
        context.globalAlpha = shimmer;
        context.fillStyle = ember.heat > 0.76 ? "#ffd98c" : "#ff7740";
        context.shadowColor = ember.heat > 0.76 ? "#ffe5a0" : "#ff5128";
        context.shadowBlur = ember.radius * 5;
        context.beginPath();
        context.arc(emberX, emberY, ember.radius, 0, Math.PI * 2);
        context.fill();
        context.restore();
      });
    }

    function drawVaporMotes(elapsed) {
      vaporMotes.forEach(function (mote) {
        var rise = reducedMotion ? 0 : elapsed * mote.speed;
        var moteY = ((mote.y - rise) % (height + 12) + height + 12) % (height + 12);
        var moteX = mote.x + (reducedMotion ? 0 : Math.sin(elapsed * 0.0007 + mote.phase) * mote.drift);
        var flicker = reducedMotion ? 0.3 : 0.18 + (Math.sin(elapsed * 0.002 + mote.phase) + 1) * 0.11;
        context.save();
        context.globalAlpha = flicker;
        context.strokeStyle = "#c7eee2";
        context.lineWidth = mote.radius;
        context.shadowColor = "#9ce6d8";
        context.shadowBlur = 8;
        context.beginPath();
        context.moveTo(moteX, moteY);
        context.lineTo(moteX - mote.drift * 0.12, moteY + mote.radius * 3);
        context.stroke();
        context.restore();
      });
    }

    function drawLightBeams(elapsed, lightning) {
      var pulse = reducedMotion ? 0.62 : 0.48 + (Math.sin(elapsed * 0.0007) + 1) * 0.14;
      var beams = [
        { source: 0.8, destination: 0.64, width: 0.12, color: "255, 188, 129" },
        { source: 0.77, destination: 0.91, width: 0.105, color: "255, 130, 88" },
        { source: 0.69, destination: 0.47, width: 0.08, color: "160, 226, 215" }
      ];
      context.save();
      context.globalCompositeOperation = "screen";
      beams.forEach(function (beam, index) {
        var topX = width * beam.source;
        var bottomX = width * beam.destination +
          (reducedMotion ? 0 : Math.sin(elapsed * 0.00035 + index) * width * 0.012);
        var topY = height * (0.12 + index * 0.025);
        var bottomY = height * 0.76;
        var beamGradient = context.createLinearGradient(topX, topY, bottomX, bottomY);
        beamGradient.addColorStop(0, "rgba(" + beam.color + ", 0.01)");
        beamGradient.addColorStop(0.44, "rgba(" + beam.color + ", " + (0.075 + lightning * 0.08) + ")");
        beamGradient.addColorStop(1, "rgba(" + beam.color + ", 0)");
        context.globalAlpha = pulse;
        context.fillStyle = beamGradient;
        context.beginPath();
        context.moveTo(topX - width * 0.008, topY);
        context.lineTo(bottomX - width * beam.width, bottomY);
        context.lineTo(bottomX + width * beam.width, bottomY);
        context.lineTo(topX + width * 0.008, topY);
        context.closePath();
        context.fill();
      });
      context.restore();
    }

    function drawLightning(intensity) {
      if (intensity <= 0) {
        return;
      }

      var glow = intensity * 0.9;
      context.save();
      var flash = context.createRadialGradient(
        width * 0.66, height * 0.12, 0, width * 0.66, height * 0.12, width * 0.4
      );
      flash.addColorStop(0, "rgba(207, 246, 255, " + (intensity * 0.23) + ")");
      flash.addColorStop(1, "rgba(151, 218, 235, 0)");
      context.fillStyle = flash;
      context.fillRect(0, 0, width, height * 0.68);
      context.globalAlpha = intensity;
      context.strokeStyle = "#d7fff4";
      context.shadowColor = "#9ce7ff";
      context.shadowBlur = 25 * intensity;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(width * 0.68, height * 0.05);
      context.lineTo(width * 0.66, height * 0.17);
      context.lineTo(width * 0.69, height * 0.16);
      context.lineTo(width * 0.64, height * 0.33);
      context.lineTo(width * 0.65, height * 0.23);
      context.lineTo(width * 0.61, height * 0.24);
      context.lineTo(width * 0.63, height * 0.05);
      context.stroke();

      context.globalAlpha = glow * 0.55;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(width * 0.665, height * 0.19);
      context.lineTo(width * 0.62, height * 0.28);
      context.stroke();
      context.globalAlpha = intensity * 0.82;
      context.beginPath();
      context.moveTo(width * 0.66, height * 0.17);
      context.lineTo(width * 0.71, height * 0.22);
      context.lineTo(width * 0.7, height * 0.29);
      context.moveTo(width * 0.65, height * 0.24);
      context.lineTo(width * 0.59, height * 0.31);
      context.stroke();
      context.restore();
    }

    function drawFinaleAtmosphere(elapsed) {
      if (environment !== "finale") {
        return;
      }
      var intensity = reducedMotion ? 0.2 : 0.14 + (Math.sin(elapsed * 0.004) + 1) * 0.09;
      var glow = context.createRadialGradient(
        width * 0.8, height * 0.35, 0,
        width * 0.8, height * 0.35, width * 0.55
      );
      glow.addColorStop(0, "rgba(255, 219, 143, " + intensity + ")");
      glow.addColorStop(0.38, "rgba(244, 112, 73, " + (intensity * 0.48) + ")");
      glow.addColorStop(1, "rgba(244, 112, 73, 0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
    }

    function getVentState(vent, elapsed) {
      var cyclePosition = elapsed / eruptionPeriod + vent.offset;
      var phase = cyclePosition % 1;
      var intensity = 0.025;
      var stage = "dormant";

      if (phase >= 0.58 && phase < 0.66) {
        stage = "warning";
        intensity = 0.16 + (phase - 0.58) / 0.08 * 0.36;
      } else if (phase >= 0.66 && phase < 0.83) {
        stage = "erupting";
        intensity = 0.82 + Math.sin((phase - 0.66) / 0.17 * Math.PI) * 0.18;
      } else if (phase >= 0.83 && phase < 0.9) {
        stage = "cooling";
        intensity = 0.68 * (1 - (phase - 0.83) / 0.07);
      }

      return {
        stage: stage,
        phase: phase,
        cycle: Math.floor(cyclePosition),
        intensity: intensity
      };
    }

    function drawGeyser(vent, elapsed) {
      var state = getVentState(vent, elapsed);
      if (state.stage === "erupting" && eruptionHandler) {
        var eruptionKey = state.cycle + ":" + eruptionPeriod;
        if (lastEruptionCycles[vent.id] !== eruptionKey) {
          lastEruptionCycles[vent.id] = eruptionKey;
          eruptionHandler(vent.id);
        }
      }
      var intensity = state.intensity;
      var sourceX = width * vent.position;
      var ground = surfaceAt(sourceX);
      var plumeHeight = height * (0.16 + 0.48 * intensity);
      var pulse = 0.72 + Math.sin(elapsed * 0.003 + vent.offset * 9) * 0.18;

      var pool = context.createRadialGradient(sourceX, ground, 1, sourceX, ground, width * 0.09);
      pool.addColorStop(0, "rgba(255, 226, 156, " + (0.2 + intensity * 0.38) + ")");
      pool.addColorStop(0.12, "rgba(255, 102, 47, " + (0.16 + intensity * 0.26) + ")");
      pool.addColorStop(0.36, "rgba(82, 206, 184, " + (0.08 + intensity * 0.12) + ")");
      pool.addColorStop(1, "rgba(67, 180, 166, 0)");
      context.fillStyle = pool;
      context.beginPath();
      context.ellipse(sourceX, ground, width * 0.09, height * 0.046, 0, 0, Math.PI * 2);
      context.fill();

      if (state.stage === "warning" || state.stage === "erupting") {
        var routeRadius = width * 0.066;
        context.save();
        context.globalAlpha = state.stage === "erupting" ? 0.8 : 0.38;
        if (state.stage === "erupting") {
          context.fillStyle = "rgba(240, 108, 67, 0.15)";
          context.beginPath();
          context.ellipse(sourceX, ground, routeRadius, height * 0.035, 0, 0, Math.PI * 2);
          context.fill();
        }
        context.setLineDash(state.stage === "erupting" ? [5, 4] : [2, 5]);
        context.strokeStyle = state.stage === "erupting" ? "#f18a61" : "#e8c17d";
        context.lineWidth = 1.5;
        context.beginPath();
        context.ellipse(sourceX, ground, routeRadius, height * 0.035, 0, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
        context.restore();

        var markerY = ground - height * 0.045;
        context.save();
        context.globalAlpha = state.stage === "erupting" ? 0.95 : 0.7;
        context.fillStyle = state.stage === "erupting" ? "#f3a16f" : "#ead18f";
        context.beginPath();
        context.moveTo(sourceX, markerY - 7);
        context.lineTo(sourceX + 6, markerY + 5);
        context.lineTo(sourceX - 6, markerY + 5);
        context.closePath();
        context.fill();
        context.fillStyle = "#251d19";
        context.font = "bold 8px sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText("!", sourceX, markerY + 1);
        context.restore();
      }

      context.save();
      context.globalAlpha = 0.09 + intensity * 0.27;
      for (var puff = 0; puff < 13; puff += 1) {
        var age = (elapsed * 0.00006 + puff / 13 + vent.offset) % 1;
        var drift = Math.sin(elapsed * 0.00042 + puff * 2 + vent.offset * 8);
        var puffX = sourceX + drift * width * (0.018 + age * 0.026);
        var puffY = ground - height * (0.04 + age * (0.14 + intensity * 0.35));
        var radiusX = width * (0.012 + age * 0.022);
        var radiusY = height * (0.018 + age * 0.034);
        var puffGradient = context.createRadialGradient(puffX, puffY, 0, puffX, puffY, radiusX);
        puffGradient.addColorStop(0, "rgba(218, 246, 237, 0.76)");
        puffGradient.addColorStop(0.58, "rgba(185, 225, 217, 0.24)");
        puffGradient.addColorStop(1, "rgba(185, 225, 217, 0)");
        context.fillStyle = puffGradient;
        context.beginPath();
        context.ellipse(puffX, puffY, radiusX, radiusY, 0, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();

      if (intensity > 0.06) {
        var tip = ground - plumeHeight;
        var sway = Math.sin(elapsed * 0.002 + vent.offset * 7) * width * 0.018;
        var plumeWidth = width * (0.018 + intensity * 0.038);
        var plumeGlow = context.createLinearGradient(sourceX, tip, sourceX, ground);
        plumeGlow.addColorStop(0, "rgba(224, 246, 237, 0.04)");
        plumeGlow.addColorStop(0.34, "rgba(202, 241, 232, 0.16)");
        plumeGlow.addColorStop(1, "rgba(126, 222, 211, 0.28)");
        context.save();
        context.globalAlpha = Math.min(0.76, intensity * 0.82);
        context.fillStyle = plumeGlow;
        context.beginPath();
        context.moveTo(sourceX - plumeWidth * 0.35, ground - height * 0.025);
        context.bezierCurveTo(
          sourceX - plumeWidth * 0.9, ground - plumeHeight * 0.38,
          sourceX + sway - plumeWidth * 1.2, tip + plumeHeight * 0.24,
          sourceX + sway * 0.34 - plumeWidth * 0.72, tip
        );
        context.bezierCurveTo(
          sourceX + sway * 0.34 + plumeWidth * 0.78, tip + height * 0.025,
          sourceX - sway + plumeWidth * 1.05, ground - plumeHeight * 0.42,
          sourceX + plumeWidth * 0.4, ground - height * 0.025
        );
        context.closePath();
        context.fill();
        context.lineCap = "round";
        context.shadowColor = "#f4fff1";
        context.shadowBlur = 27 * intensity;
        context.strokeStyle = "rgba(191, 246, 235, 0.38)";
        context.lineWidth = Math.max(10, width * (0.014 + intensity * 0.016));
        context.beginPath();
        context.moveTo(sourceX, ground - height * 0.027);
        context.bezierCurveTo(sourceX + sway, ground - plumeHeight * 0.39, sourceX - sway, ground - plumeHeight * 0.76, sourceX + sway * 0.34, tip);
        context.stroke();
        context.strokeStyle = "rgba(239, 255, 247, 0.88)";
        context.lineWidth = Math.max(2, width * 0.003);
        context.beginPath();
        context.moveTo(sourceX, ground - height * 0.031);
        context.bezierCurveTo(sourceX + sway, ground - plumeHeight * 0.42, sourceX - sway, ground - plumeHeight * 0.75, sourceX + sway * 0.34, tip);
        context.stroke();
        context.restore();

        for (var spray = 0; spray < 18; spray += 1) {
          var sprayAge = (state.phase * 2.1 + spray / 18) % 1;
          var sprayX = sourceX + (randomValue(spray, vent.offset) - 0.5) * width * 0.09 * intensity;
          var sprayY = tip + plumeHeight * sprayAge * 0.68;
          context.fillStyle = "rgba(255, 226, 177, " + (intensity * (1 - sprayAge) * 0.68) + ")";
          context.beginPath();
          context.arc(sprayX, sprayY, (1 + (spray % 3)) * pulse, 0, Math.PI * 2);
          context.fill();
        }
      }

      context.save();
      context.fillStyle = "rgba(50, 128, 119, 0.82)";
      context.beginPath();
      context.ellipse(sourceX, ground, width * 0.021, height * 0.013, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(163, 240, 222, 0.44)";
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(sourceX, ground, width * 0.033, height * 0.02, 0, 0, Math.PI * 2);
      context.stroke();
      context.restore();

      var ventRotation = (reducedMotion ? 0 : elapsed * 0.0012) * vent.rotation +
        vent.offset * Math.PI * 2;
      var ventColor = state.stage === "erupting" ? "rgba(255, 156, 102, 0.92)" :
        state.stage === "warning" ? "rgba(242, 209, 137, 0.82)" : "rgba(156, 220, 204, 0.58)";
      context.save();
      context.translate(sourceX, ground);
      context.rotate(ventRotation);
      context.strokeStyle = ventColor;
      context.lineWidth = Math.max(1.5, width * 0.002);
      context.beginPath();
      context.ellipse(0, 0, width * 0.033, height * 0.02, 0, 0, Math.PI * 2);
      for (var vane = 0; vane < 4; vane += 1) {
        var angle = vane * Math.PI / 2;
        context.moveTo(Math.cos(angle) * width * 0.012, Math.sin(angle) * height * 0.007);
        context.lineTo(Math.cos(angle) * width * 0.03, Math.sin(angle) * height * 0.018);
      }
      context.stroke();
      context.restore();
    }

    function randomValue(index, offset) {
      var value = Math.sin(index * 127.1 + offset * 311.7) * 43758.5453;
      return value - Math.floor(value);
    }

    function drawRocks() {
      rocks.forEach(function (rock) {
        var left = rock.x - rock.size / 2;
        var top = rock.y - rock.height;
        var color = 28 + rock.shade;
        context.fillStyle = "rgb(" + color + ", " + (color + 8) + ", " + (color + 8) + ")";
        context.beginPath();
        context.moveTo(left, rock.y);
        context.lineTo(left + rock.size * 0.14, top + rock.height * 0.48);
        context.lineTo(left + rock.size * 0.42, top + rock.height * 0.13);
        context.lineTo(left + rock.size * 0.81, top + rock.height * 0.36);
        context.lineTo(left + rock.size, rock.y);
        context.closePath();
        context.fill();

        context.strokeStyle = "rgba(220, 140, 94, 0.14)";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(left + rock.size * 0.14, top + rock.height * 0.48);
        context.lineTo(left + rock.size * 0.42, top + rock.height * 0.13);
        context.lineTo(left + rock.size * 0.81, top + rock.height * 0.36);
        context.stroke();
      });
    }

    function movingObstacleState(obstacle, elapsed) {
      var travel = (elapsed / obstacle.travelTime + obstacle.offset) % 2;
      var progress = travel <= 1 ? travel : 2 - travel;
      var x = width * (obstacle.start + (obstacle.end - obstacle.start) * progress);
      return {
        x: x,
        y: surfaceAt(x) - height * 0.26,
        radius: width * 0.018,
        cycle: Math.floor(elapsed / (obstacle.travelTime * 2))
      };
    }

    function drawMovingObstacle(obstacle, elapsed) {
      var state = movingObstacleState(obstacle, elapsed);
      var radius = state.radius;
      context.save();
      context.translate(state.x, state.y);
      context.rotate(reducedMotion ? obstacle.offset * Math.PI : elapsed * 0.0018 * obstacle.rotation);
      context.fillStyle = "rgba(244, 100, 52, 0.16)";
      context.beginPath();
      context.arc(0, 0, radius * 1.8, 0, Math.PI * 2);
      context.fill();
      context.shadowColor = "#ff7043";
      context.shadowBlur = reducedMotion ? 0 : 12;
      context.fillStyle = "#30201c";
      context.strokeStyle = "#ed9b68";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(-radius, -radius * 0.24);
      context.lineTo(-radius * 0.38, -radius * 0.88);
      context.lineTo(radius * 0.42, -radius * 0.72);
      context.lineTo(radius, -radius * 0.08);
      context.lineTo(radius * 0.58, radius * 0.76);
      context.lineTo(-radius * 0.38, radius * 0.88);
      context.closePath();
      context.fill();
      context.stroke();
      context.shadowBlur = 0;
      context.strokeStyle = "rgba(255, 120, 69, 0.9)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(-radius * 0.48, -radius * 0.15);
      context.lineTo(radius * 0.12, radius * 0.12);
      context.lineTo(radius * 0.45, radius * 0.48);
      context.stroke();
      context.restore();
    }

    function drawSplitLanes(elapsed) {
      [0.075, 0.025].forEach(function (heightOffset, laneIndex) {
        var direction = laneIndex === 0 ? 1 : -1;
        context.save();
        context.lineCap = "round";
        context.lineJoin = "round";
        context.beginPath();
        for (var point = 0; point <= 20; point += 1) {
          var x = width * (0.035 + point / 20 * 0.93);
          var y = surfaceAt(x) - height * heightOffset;
          if (point === 0) {
            context.moveTo(x, y);
          } else {
            context.lineTo(x, y);
          }
        }
        context.strokeStyle = laneIndex === 0
          ? "rgba(109, 221, 208, 0.24)"
          : "rgba(245, 182, 119, 0.2)";
        context.shadowColor = laneIndex === 0 ? "#67d7cd" : "#f0a86f";
        context.shadowBlur = 9;
        context.lineWidth = Math.max(2, height * 0.006);
        context.stroke();
        context.setLineDash([4, 7]);
        context.shadowBlur = 0;
        context.strokeStyle = "rgba(230, 234, 214, 0.32)";
        context.lineWidth = 1;
        context.stroke();
        context.setLineDash([]);

        for (var puff = 0; puff < 5; puff += 1) {
          var progress = (elapsed * 0.000045 + puff / 5) % 1;
          var position = direction > 0 ? progress : 1 - progress;
          var puffX = width * (0.05 + position * 0.9);
          var puffY = surfaceAt(puffX) - height * (heightOffset + 0.035) -
            Math.sin(progress * Math.PI * 2 + puff) * height * 0.012;
          var radius = width * (0.008 + (puff % 3) * 0.002);
          var steam = context.createRadialGradient(puffX, puffY, 0, puffX, puffY, radius);
          steam.addColorStop(0, "rgba(225, 248, 236, 0.42)");
          steam.addColorStop(0.5, "rgba(183, 224, 215, 0.2)");
          steam.addColorStop(1, "rgba(183, 224, 215, 0)");
          context.fillStyle = steam;
          context.beginPath();
          context.ellipse(puffX, puffY, radius, radius * 0.58, 0, 0, Math.PI * 2);
          context.fill();
        }

        context.fillStyle = laneIndex === 0 ? "#a2e3d8" : "#ecc093";
        context.font = "7px monospace";
        context.textAlign = "right";
        context.fillText("LANE 0" + (laneIndex + 1), width * 0.96, surfaceAt(width * 0.96) -
          height * (heightOffset + 0.012));
        context.restore();
      });
    }

    function canOccupy(x, feetY) {
      var size = playerSize();
      var centerY = feetY - size.height * 0.48;
      var radius = size.width * 0.28;
      if (x < size.width * 0.6 || x > width - size.width * 0.6) {
        return false;
      }

      for (var rockIndex = 0; rockIndex < rocks.length; rockIndex += 1) {
        var rock = rocks[rockIndex];
        if (rock.size < Math.max(22, width * 0.03)) {
          continue;
        }
        var rockCenterY = rock.y - rock.height * 0.46;
        var rockRadius = rock.size * 0.4;
        var rockDistanceX = x - rock.x;
        var rockDistanceY = centerY - rockCenterY;
        if (rockDistanceX * rockDistanceX + rockDistanceY * rockDistanceY < (radius + rockRadius) * (radius + rockRadius)) {
          return false;
        }
      }

      return true;
    }

    function activeRouteBlockAt(x, feetY, elapsed) {
      var size = playerSize();
      var centerY = feetY - size.height * 0.48;
      var radius = size.width * 0.28;
      for (var index = 0; index < vents.length; index += 1) {
        var vent = vents[index];
        var state = getVentState(vent, elapsed);
        if (state.stage !== "erupting") {
          continue;
        }
        var ventX = width * vent.position;
        var ventY = surfaceAt(ventX) - size.height * 0.48;
        if (Math.abs(x - ventX) < width * 0.066 + radius &&
            Math.abs(centerY - ventY) < size.height * 0.42) {
          return {
            id: vent.id,
            label: "VENT " + (index + 1),
            type: "vent",
            vent: vent,
            cycle: state.cycle
          };
        }
      }
      for (var obstacleIndex = 0; obstacleIndex < movingObstacles.length; obstacleIndex += 1) {
        var obstacle = movingObstacles[obstacleIndex];
        var movingState = movingObstacleState(obstacle, elapsed);
        if (Math.abs(x - movingState.x) < movingState.radius + radius &&
            Math.abs(centerY - movingState.y) < movingState.radius + size.height * 0.12) {
          return {
            id: obstacle.id,
            label: "MOVING SLAG",
            type: "obstacle",
            cycle: movingState.cycle
          };
        }
      }
      return null;
    }

    function showHazardAlert(blockage) {
      if (!hazardAlert) {
        return;
      }
      hazardAlert.textContent = blockage.type === "vent"
        ? blockage.label + " ERUPTING — ROUTE BLOCKED. JUMP OVER OR WAIT."
        : blockage.label + " COLLISION — WATCH THE FLIGHT PATH.";
      hazardAlert.classList.add("is-visible");
      window.clearTimeout(hazardAlertTimer);
      hazardAlertTimer = window.setTimeout(function () {
        hazardAlert.classList.remove("is-visible");
      }, 2400);
    }

    function triggerHazardCollision(blockage, direction) {
      player.hazardFlash = 1;
      player.bump = 0.95;
      player.recoil = 0.18;
      player.vx = -direction * width * 0.12;
      player.facing = -direction;
      player.targetX = null;
      var recoilX = clamp(player.x - direction * width * 0.03, playerSize().width * 0.6, width - playerSize().width * 0.6);
      if (canOccupy(recoilX, player.y)) {
        player.x = recoilX;
      }
      player.lastHazardId = blockage.id;
      player.lastHazardCycle = blockage.cycle;
      showHazardAlert(blockage);
      if (hazardCollisionHandler) {
        hazardCollisionHandler({
          id: blockage.id,
          label: blockage.label,
          type: blockage.type,
          penaltySeconds: 5
        });
      }
    }

    function playerNeedsFrame() {
      return !!player && (
        keys.left || keys.right || jumpQueued || player.targetX !== null ||
        Math.abs(player.vx) > 0.2 || !player.grounded || player.bump > 0 || player.hazardFlash > 0
      );
    }

    function updatePlayer(delta, elapsed) {
      var size = playerSize();
      var direction = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      var currentBlockage = activeRouteBlockAt(player.x, player.y, elapsed);
      if (currentBlockage &&
          (player.lastHazardId !== currentBlockage.id || player.lastHazardCycle !== currentBlockage.cycle)) {
        triggerHazardCollision(currentBlockage, direction || player.facing);
      }
      if (player.recoil > 0) {
        player.recoil = Math.max(0, player.recoil - delta);
        direction = 0;
        player.targetX = null;
      } else if (direction !== 0) {
        player.targetX = null;
      } else if (player.targetX !== null) {
        var remaining = player.targetX - player.x;
        direction = Math.abs(remaining) < 2 ? 0 : Math.sign(remaining);
        if (direction === 0) {
          player.targetX = null;
        }
      }

      if (jumpQueued && player.grounded) {
        player.vy = -height * 1.12;
        player.grounded = false;
      }
      jumpQueued = false;

      var maxSpeed = width * 0.34;
      if (direction !== 0) {
        player.vx = clamp(player.vx + direction * width * 1.6 * delta, -maxSpeed, maxSpeed);
      } else {
        player.vx *= Math.exp(-8 * delta);
        if (Math.abs(player.vx) < 0.25) {
          player.vx = 0;
        }
      }

      var movement = player.vx * delta;
      if (player.targetX !== null && Math.abs(player.targetX - player.x) < Math.abs(movement)) {
        movement = player.targetX - player.x;
        player.vx = 0;
        player.targetX = null;
      }
      var nextX = player.x + movement;
      var blockage = movement !== 0 ? activeRouteBlockAt(nextX, player.y, elapsed) : null;
      if (movement !== 0 && (blockage || !canOccupy(nextX, player.y))) {
        player.vx = 0;
        player.targetX = null;
        if (blockage &&
            (player.lastHazardId !== blockage.id || player.lastHazardCycle !== blockage.cycle)) {
          triggerHazardCollision(blockage, direction || player.facing);
        } else {
          player.bump = 0.45;
        }
      } else {
        player.x = nextX;
      }

      if (Math.abs(player.vx) > 1) {
        player.facing = Math.sign(player.vx);
      }
      var floor = surfaceAt(player.x);
      if (!player.grounded) {
        player.vy += height * 2.65 * delta;
        player.y += player.vy * delta;
        if (player.y >= floor) {
          player.y = floor;
          player.vy = 0;
          player.grounded = true;
        }
      } else {
        player.y = floor;
      }
      player.walkTime += Math.abs(player.vx) * delta / Math.max(1, width) * 33;
      player.bump = Math.max(0, player.bump - delta * 2.8);
      player.hazardFlash = Math.max(0, player.hazardFlash - delta * 2.4);

      if (pointer.active) {
        var desiredAngle = Math.atan2(pointer.y - (player.y - size.height * 0.72), pointer.x - player.x);
        var angleDelta = Math.atan2(Math.sin(desiredAngle - player.lookAngle), Math.cos(desiredAngle - player.lookAngle));
        player.lookAngle += angleDelta * Math.min(1, delta * 10);
      } else {
        player.lookAngle += (player.facing * 0.2 - player.lookAngle) * Math.min(1, delta * 5);
      }
    }

    function drawExplorer(now) {
      var size = playerSize();
      var unit = size.height / 56;
      var step = player.grounded ? Math.sin(player.walkTime) : 0;
      var bob = player.grounded ? Math.abs(step) * unit * 1.3 : 0;
      var centerY = player.y - size.height * 0.72 + bob;
      var lampDistance = Math.max(72, width * 0.16);

      context.save();
      context.translate(player.x, centerY);
      context.rotate(player.lookAngle);
      var beam = context.createRadialGradient(0, 0, 1, lampDistance * 0.67, 0, lampDistance);
      beam.addColorStop(0, "rgba(255, 219, 148, 0.2)");
      beam.addColorStop(0.55, "rgba(246, 183, 109, 0.095)");
      beam.addColorStop(1, "rgba(246, 183, 109, 0)");
      context.fillStyle = beam;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(lampDistance, -lampDistance * 0.31);
      context.quadraticCurveTo(lampDistance * 0.88, 0, lampDistance, lampDistance * 0.31);
      context.closePath();
      context.fill();
      context.restore();

      context.save();
      context.globalAlpha = 0.6;
      context.fillStyle = "rgba(7, 11, 10, 0.9)";
      context.beginPath();
      context.ellipse(player.x, player.y + unit * 1.5, size.width * 0.72, unit * 3, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();

      context.save();
      context.translate(player.x, player.y + bob + player.bump * unit * 2);
      if (player.facing < 0) {
        context.scale(-1, 1);
      }
      context.scale(unit, unit);

      context.fillStyle = "#493d33";
      context.beginPath();
      context.rect(-11, -38, 9, 18);
      context.fill();
      context.fillStyle = "#b87350";
      context.beginPath();
      context.moveTo(-8, -38);
      context.lineTo(7, -38);
      context.lineTo(10, -20);
      context.lineTo(5, -16);
      context.lineTo(-7, -17);
      context.lineTo(-11, -26);
      context.closePath();
      context.fill();
      context.fillStyle = "rgba(255, 212, 151, 0.56)";
      context.fillRect(-4, -35, 3, 14);

      context.lineCap = "round";
      context.lineJoin = "round";
      context.strokeStyle = "#a7a18b";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-5, -19);
      context.lineTo(-6 - step * 4, -9);
      context.lineTo(-8 - step * 5, -2);
      context.moveTo(5, -19);
      context.lineTo(6 + step * 4, -9);
      context.lineTo(8 + step * 5, -2);
      context.stroke();
      context.strokeStyle = "#272c27";
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(-8 - step * 5, -2);
      context.lineTo(-4 - step * 5, -2);
      context.moveTo(8 + step * 5, -2);
      context.lineTo(12 + step * 5, -2);
      context.stroke();

      context.fillStyle = "#d39c72";
      context.beginPath();
      context.arc(0, -45, 7.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#303c35";
      context.beginPath();
      context.ellipse(-0.5, -48, 8.7, 6, 0, Math.PI, Math.PI * 2);
      context.lineTo(7, -44);
      context.lineTo(-8, -44);
      context.closePath();
      context.fill();
      context.fillStyle = "#f0c887";
      context.beginPath();
      context.arc(7, -47, 1.8, 0, Math.PI * 2);
      context.fill();
      context.shadowColor = "#ffcb81";
      context.shadowBlur = 8 + Math.sin(now * 0.006) * 2;
      context.fillStyle = "#fff0b7";
      context.beginPath();
      context.arc(7, -47, 1.1, 0, Math.PI * 2);
      context.fill();
      context.restore();

      if (player.bump > 0) {
        context.save();
        context.globalAlpha = player.bump;
        context.strokeStyle = "#f4ab71";
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(player.x, player.y - size.height * 0.48, size.width * (0.8 + player.bump * 0.35), 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }

      if (player.hazardFlash > 0) {
        context.save();
        context.globalAlpha = player.hazardFlash;
        context.strokeStyle = "#ff795c";
        context.shadowColor = "#ff684f";
        context.shadowBlur = 14;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(player.x, player.y - size.height * 0.48, size.width * (1.1 + (1 - player.hazardFlash) * 1.3), 0, Math.PI * 2);
        context.stroke();
        for (var spark = 0; spark < 6; spark += 1) {
          var angle = spark / 6 * Math.PI * 2 + now * 0.004;
          var distance = size.width * (0.8 + (1 - player.hazardFlash) * 1.9);
          context.fillStyle = spark % 2 === 0 ? "#ffd08b" : "#ff815b";
          context.beginPath();
          context.arc(
            player.x + Math.cos(angle) * distance,
            player.y - size.height * 0.48 + Math.sin(angle) * distance,
            1.5 + player.hazardFlash,
            0,
            Math.PI * 2
          );
          context.fill();
        }
        context.restore();
      }
    }

    function pointFromEvent(event) {
      var bounds = canvas.parentElement.getBoundingClientRect();
      return {
        x: clamp(event.clientX - bounds.left, 0, width),
        y: clamp(event.clientY - bounds.top, 0, height)
      };
    }

    function onPointerMove(event) {
      pointer = pointFromEvent(event);
      pointer.active = true;
      if (reducedMotion) {
        var size = playerSize();
        player.lookAngle = Math.atan2(pointer.y - (player.y - size.height * 0.72), pointer.x - player.x);
        draw(performance.now());
      } else {
        updateAnimation();
      }
    }

    function onPointerLeave() {
      pointer.active = false;
      if (reducedMotion) {
        player.lookAngle = player.facing * 0.2;
        draw(performance.now());
      }
    }

    function onPointerDown(event) {
      if (event.target.closest("a, button, input, label, summary")) {
        return;
      }
      if (event.button !== undefined && event.button !== 0 && event.pointerType !== "touch") {
        return;
      }
      var point = pointFromEvent(event);
      pointer = { x: point.x, y: point.y, active: true };
      player.targetX = clamp(point.x, playerSize().width * 0.6, width - playerSize().width * 0.6);
      canvas.parentElement.focus({ preventScroll: true });
      updateAnimation();
    }

    function onKeyDown(event) {
      if (!visible || document.hidden || !canvas.parentElement.contains(document.activeElement) ||
          event.target.isContentEditable ||
          event.target.closest("a, button, input, textarea, select, summary")) {
        return;
      }

      var code = event.code || event.key;
      if (code === "ArrowLeft" || code === "KeyA") {
        keys.left = true;
      } else if (code === "ArrowRight" || code === "KeyD") {
        keys.right = true;
      } else if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
        if (!event.repeat && player.grounded) {
          jumpQueued = true;
        }
      } else {
        return;
      }

      event.preventDefault();
      updateAnimation();
    }

    function onKeyUp(event) {
      var code = event.code || event.key;
      if (code === "ArrowLeft" || code === "KeyA") {
        keys.left = false;
      } else if (code === "ArrowRight" || code === "KeyD") {
        keys.right = false;
      }
      updateAnimation();
    }

    function onWindowBlur() {
      keys.left = false;
      keys.right = false;
      jumpQueued = false;
      updateAnimation();
    }

    function draw(now) {
      var visualTime = paused ? pausedAt : now;
      var elapsed = reducedMotion ? 0 : visualTime - startTime;
      context.clearRect(0, 0, width, height);

      var sky = context.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#050811");
      sky.addColorStop(0.39, "#11151a");
      sky.addColorStop(0.72, "#351d19");
      sky.addColorStop(1, "#100f11");
      context.fillStyle = sky;
      context.fillRect(0, 0, width, height);

      var horizonGlow = context.createRadialGradient(width * 0.79, height * 0.67, 0, width * 0.79, height * 0.67, width * 0.56);
      horizonGlow.addColorStop(0, "rgba(255, 94, 39, 0.45)");
      horizonGlow.addColorStop(0.28, "rgba(218, 76, 43, 0.2)");
      horizonGlow.addColorStop(1, "rgba(202, 102, 64, 0)");
      context.fillStyle = horizonGlow;
      context.fillRect(0, 0, width, height);

      var coolHaze = context.createRadialGradient(width * 0.13, height * 0.69, 0, width * 0.13, height * 0.69, width * 0.49);
      coolHaze.addColorStop(0, "rgba(110, 116, 124, 0.12)");
      coolHaze.addColorStop(1, "rgba(74, 82, 89, 0)");
      context.fillStyle = coolHaze;
      context.fillRect(0, 0, width, height);

      stars.forEach(function (star) {
        var shimmer = reducedMotion ? 0.68 : 0.38 + (Math.sin(elapsed * 0.0012 + star.phase) + 1) * 0.2;
        context.fillStyle = "rgba(225, 237, 224, " + shimmer + ")";
        context.beginPath();
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        context.fill();
      });

      var lightning = Math.max(0, 1 - (visualTime - lightningAt) / 520);
      if (!reducedMotion && !paused && visualTime - lastLightning > nextLightning) {
        lightningAt = visualTime;
        lastLightning = visualTime;
        nextLightning = 8500 + random() * 7500;
        lightning = 1;
      }
      if (lightning > 0) {
        context.fillStyle = "rgba(172, 219, 235, " + (lightning * 0.12) + ")";
        context.fillRect(0, 0, width, height * 0.63);
      }
      drawLightBeams(elapsed, lightning);

      var distantHaze = context.createLinearGradient(0, height * 0.48, 0, height * 0.83);
      distantHaze.addColorStop(0, "rgba(225, 153, 116, 0)");
      distantHaze.addColorStop(0.55, "rgba(255, 132, 82, 0.2)");
      distantHaze.addColorStop(1, "rgba(224, 166, 130, 0)");
      context.fillStyle = distantHaze;
      context.fillRect(0, height * 0.48, width, height * 0.35);

      drawMountain([
        [0, 0.66], [0.09, 0.53], [0.17, 0.61], [0.28, 0.43], [0.35, 0.56],
        [0.46, 0.47], [0.56, 0.64], [0.7, 0.49], [0.82, 0.63], [0.93, 0.47],
        [1, 0.59], [1, 0.86], [0, 0.86]
      ], "#323537", "#161719");
      drawMountain([
        [0, 0.75], [0.13, 0.66], [0.23, 0.73], [0.33, 0.61], [0.47, 0.72],
        [0.6, 0.59], [0.7, 0.71], [0.86, 0.6], [1, 0.71], [1, 0.89], [0, 0.89]
      ], "#242729", "#0d1012");

      drawMountain([
        [0.35, 0.8], [0.49, 0.59], [0.58, 0.68], [0.7, 0.4], [0.79, 0.53],
        [0.89, 0.35], [1, 0.62], [1, 0.84], [0.35, 0.84]
      ], "#191c20", "#0b0d10");
      drawMountain([
        [0.56, 0.81], [0.67, 0.55], [0.73, 0.64], [0.81, 0.2], [0.88, 0.47],
        [0.95, 0.6], [1, 0.68], [1, 0.87], [0.56, 0.87]
      ], "#292426", "#100e11");

      polygon([
        [0.81, 0.2], [0.88, 0.47], [0.95, 0.6], [1, 0.68], [1, 0.84],
        [0.79, 0.8], [0.84, 0.6], [0.77, 0.48]
      ], "#211819");
      polygon([
        [0.81, 0.21], [0.77, 0.48], [0.84, 0.6], [0.79, 0.8], [0.68, 0.81],
        [0.73, 0.63], [0.67, 0.55]
      ], "#242124");

      var craterPulse = reducedMotion ? 1 : 0.82 + Math.sin(elapsed * 0.008) * 0.18;
      var craterGlow = context.createRadialGradient(width * 0.81, height * 0.22, 1, width * 0.81, height * 0.25, width * 0.17);
      craterGlow.addColorStop(0, "rgba(255, 236, 169, " + craterPulse + ")");
      craterGlow.addColorStop(0.08, "rgba(255, 113, 48, 0.78)");
      craterGlow.addColorStop(0.36, "rgba(248, 67, 35, 0.3)");
      craterGlow.addColorStop(1, "rgba(248, 89, 46, 0)");
      context.fillStyle = craterGlow;
      context.beginPath();
      context.ellipse(width * 0.81, height * 0.25, width * 0.17, height * 0.14, 0, 0, Math.PI * 2);
      context.fill();

      drawMagmaFlow([
        [0.81, 0.23], [0.79, 0.33], [0.82, 0.42], [0.8, 0.5], [0.84, 0.59], [0.82, 0.67], [0.86, 0.77]
      ], elapsed, 0.4);
      drawMagmaFlow([
        [0.8, 0.35], [0.76, 0.42], [0.77, 0.5], [0.72, 0.56], [0.73, 0.64], [0.68, 0.73], [0.69, 0.79]
      ], elapsed, 1.7);
      drawMagmaFlow([
        [0.82, 0.39], [0.87, 0.45], [0.85, 0.52], [0.9, 0.58], [0.89, 0.65], [0.95, 0.74]
      ], elapsed, 2.9);

      drawLightning(lightning);

      var ground = context.createLinearGradient(0, height * 0.72, 0, height);
      ground.addColorStop(0, "#2c211d");
      ground.addColorStop(0.25, "#181514");
      ground.addColorStop(1, "#08090b");
      polygon([
        [0, 0.75], [0.13, 0.72], [0.25, 0.76], [0.38, 0.72], [0.52, 0.78],
        [0.67, 0.72], [0.81, 0.77], [0.93, 0.73], [1, 0.76], [1, 1], [0, 1]
      ], ground);

      if (environment === "split-lane") {
        drawSplitLanes(elapsed);
      }

      for (var fissure = 0; fissure < 8; fissure += 1) {
        var fissureX = width * (0.055 + fissure * 0.125);
        var fissurePulse = reducedMotion ? 0.72 : 0.56 + (Math.sin(elapsed * 0.003 + fissure * 1.7) + 1) * 0.19;
        context.save();
        context.globalAlpha = fissurePulse;
        context.strokeStyle = fissure % 2 === 0 ? "#ff5728" : "#ffc46d";
        context.shadowColor = "#ff3c1c";
        context.shadowBlur = 16;
        context.lineWidth = Math.max(2, width * 0.003);
        context.beginPath();
        context.moveTo(fissureX, height * 0.81);
        context.lineTo(fissureX + width * 0.018, height * 0.84);
        context.lineTo(fissureX - width * 0.008, height * 0.88);
        context.lineTo(fissureX + width * 0.013, height * 0.93);
        context.stroke();
        context.restore();
      }

      vents.forEach(function (vent) {
        drawGeyser(vent, elapsed);
      });

      var groundMist = context.createLinearGradient(0, height * 0.72, 0, height * 0.86);
      groundMist.addColorStop(0, "rgba(166, 227, 212, 0)");
      groundMist.addColorStop(0.5, "rgba(153, 217, 202, 0.17)");
      groundMist.addColorStop(1, "rgba(153, 217, 202, 0)");
      context.fillStyle = groundMist;
      context.fillRect(0, height * 0.72, width, height * 0.14);

      drawRocks();
      movingObstacles.forEach(function (obstacle) {
        drawMovingObstacle(obstacle, elapsed);
      });
      drawEmbers(elapsed);
        drawVaporMotes(elapsed);
      drawExplorer(visualTime);

      var vignette = context.createLinearGradient(0, 0, 0, height);
      vignette.addColorStop(0, "rgba(4, 10, 12, 0.14)");
      vignette.addColorStop(0.53, "rgba(4, 10, 12, 0)");
      vignette.addColorStop(1, "rgba(4, 10, 12, 0.34)");
      context.fillStyle = vignette;
      context.fillRect(0, 0, width, height);
      drawFinaleAtmosphere(elapsed);
    }

    function animate(now) {
      if (!running) {
        return;
      }
      var frameInterval = playerNeedsFrame() ? 1000 / 60 : 1000 / 30;
      if (now - lastFrame >= frameInterval) {
        var delta = lastFrame === 0 ? 1 / 30 : Math.min(0.05, (now - lastFrame) / 1000);
        updatePlayer(delta, reducedMotion ? 0 : now - startTime);
        draw(now);
        lastFrame = now;
        if (reducedMotion && !playerNeedsFrame()) {
          running = false;
          frameId = 0;
          return;
        }
      }
      frameId = window.requestAnimationFrame(animate);
    }

    function updateAnimation() {
      var shouldRun = visible && !document.hidden && !paused && (!reducedMotion || playerNeedsFrame());
      if (shouldRun && !running) {
        running = true;
        lastFrame = 0;
        frameId = window.requestAnimationFrame(animate);
      } else if (!shouldRun && running) {
        running = false;
        window.cancelAnimationFrame(frameId);
        draw(performance.now());
      }
    }

    function onVisibilityChange() {
      updateAnimation();
    }

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(rebuildScene);
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener("resize", rebuildScene);
    }

    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        updateAnimation();
      });
      intersectionObserver.observe(canvas);
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);
    canvas.parentElement.addEventListener("pointermove", onPointerMove);
    canvas.parentElement.addEventListener("pointerleave", onPointerLeave);
    canvas.parentElement.addEventListener("pointerdown", onPointerDown);
    rebuildScene();
    updateAnimation();

    return Object.freeze({
      setHazardCollisionHandler: function (handler) {
        if (handler !== null && typeof handler !== "function") {
          throw new Error("The hazard collision handler must be a function or null.");
        }
        hazardCollisionHandler = handler;
      },
      setEruptionHandler: function (handler) {
        if (handler !== null && typeof handler !== "function") {
          throw new Error("The eruption handler must be a function or null.");
        }
        eruptionHandler = handler;
      },
      setPaused: function (nextPaused) {
        if (typeof nextPaused !== "boolean") {
          throw new Error("The geothermal world pause state must be a boolean.");
        }
        if (paused === nextPaused) {
          return;
        }
        paused = nextPaused;
        if (paused) {
          pausedAt = performance.now();
        } else {
          var pauseDuration = performance.now() - pausedAt;
          startTime += pauseDuration;
          lastLightning += pauseDuration;
          lightningAt += pauseDuration;
          pausedAt = 0;
          draw(performance.now());
        }
        updateAnimation();
      },
      setPressureCycle: function (milliseconds) {
        if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
          throw new Error("The geyser pressure cycle must be a positive duration.");
        }
        eruptionPeriod = milliseconds;
        if (!paused) {
          draw(performance.now());
        }
      },
      setEnvironment: function (nextEnvironment) {
        environment = nextEnvironment === "split-lane" || nextEnvironment === "finale"
          ? nextEnvironment
          : "basin";
        if (reducedMotion && !paused) {
          draw(performance.now());
        } else {
          updateAnimation();
        }
      },
      destroy: function () {
        running = false;
        window.cancelAnimationFrame(frameId);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        document.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("blur", onWindowBlur);
        canvas.parentElement.removeEventListener("pointermove", onPointerMove);
        canvas.parentElement.removeEventListener("pointerleave", onPointerLeave);
        canvas.parentElement.removeEventListener("pointerdown", onPointerDown);
        if (resizeObserver) {
          resizeObserver.disconnect();
        } else {
          window.removeEventListener("resize", rebuildScene);
        }
        if (intersectionObserver) {
          intersectionObserver.disconnect();
        }
        window.clearTimeout(hazardAlertTimer);
      }
    });
  }

  window.GeothermalWorld = Object.freeze({ create: createWorld });
})();
