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
    var lastLightning = startTime;
    var lightningAt = -1000;
    var nextLightning = 4300;
    var stars = [];
    var rocks = [];
    var width = 1;
    var height = 1;
    var pixelRatio = 1;
    var randomSeed = 78131;

    function random() {
      randomSeed = (randomSeed * 16807) % 2147483647;
      return (randomSeed - 1) / 2147483646;
    }

    function rebuildScene() {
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

      rocks = [];
      [0.025, 0.13, 0.29, 0.4, 0.78, 0.9, 0.98].forEach(function (position) {
        var size = width * (0.022 + random() * 0.027);
        rocks.push({
          x: width * position,
          y: height * (0.84 + random() * 0.13),
          size: size,
          height: height * (0.038 + random() * 0.042),
          shade: Math.round(random() * 23)
        });
      });
      for (var rockIndex = 0; rockIndex < Math.floor(width / 16); rockIndex += 1) {
        var size = random() * 17 + 5;
        rocks.push({
          x: random() * width,
          y: height * (0.79 + random() * 0.23),
          size: size,
          height: size * (0.32 + random() * 0.4),
          shade: Math.round(random() * 23)
        });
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

    function drawLightning(intensity) {
      if (intensity <= 0) {
        return;
      }

      var glow = intensity * 0.9;
      context.save();
      context.globalAlpha = intensity;
      context.strokeStyle = "#d7fff4";
      context.shadowColor = "#9ce7ff";
      context.shadowBlur = 19 * intensity;
      context.lineWidth = 1.7;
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
      context.restore();
    }

    function drawGeyser(center, elapsed, offset) {
      var cycle = (elapsed / 10500 + offset) % 1;
      var intensity = cycle < 0.47 ? Math.sin(cycle / 0.47 * Math.PI) : 0;
      intensity = Math.pow(Math.max(0, intensity), 0.82);
      var ground = height * 0.79;
      var sourceX = width * center;
      var plumeHeight = height * (0.14 + 0.28 * intensity);
      var pulse = 0.72 + Math.sin(elapsed * 0.003 + offset * 9) * 0.18;

      var pool = context.createRadialGradient(sourceX, ground, 1, sourceX, ground, width * 0.09);
      pool.addColorStop(0, "rgba(191, 255, 237, 0.62)");
      pool.addColorStop(0.15, "rgba(89, 214, 192, 0.32)");
      pool.addColorStop(1, "rgba(67, 180, 166, 0)");
      context.fillStyle = pool;
      context.beginPath();
      context.ellipse(sourceX, ground, width * 0.09, height * 0.046, 0, 0, Math.PI * 2);
      context.fill();

      context.save();
      context.globalAlpha = 0.14 + intensity * 0.27;
      for (var puff = 0; puff < 11; puff += 1) {
        var age = (elapsed * 0.00006 + puff / 11 + offset) % 1;
        var drift = Math.sin(elapsed * 0.00042 + puff * 2 + offset * 8);
        var puffX = sourceX + drift * width * (0.014 + age * 0.018);
        var puffY = ground - height * (0.035 + age * (0.11 + intensity * 0.31));
        var radiusX = width * (0.009 + age * 0.014);
        var radiusY = height * (0.014 + age * 0.025);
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
        var sway = Math.sin(elapsed * 0.002 + offset * 7) * width * 0.009;
        context.save();
        context.globalAlpha = Math.min(0.94, intensity * 1.2);
        context.lineCap = "round";
        context.shadowColor = "#8de9dd";
        context.shadowBlur = 20 * intensity;
        context.strokeStyle = "rgba(120, 222, 216, 0.42)";
        context.lineWidth = Math.max(5, width * 0.009);
        context.beginPath();
        context.moveTo(sourceX, ground - height * 0.027);
        context.bezierCurveTo(sourceX + sway, ground - plumeHeight * 0.39, sourceX - sway, ground - plumeHeight * 0.76, sourceX + sway * 0.34, tip);
        context.stroke();
        context.strokeStyle = "rgba(224, 255, 246, 0.86)";
        context.lineWidth = Math.max(1.4, width * 0.002);
        context.beginPath();
        context.moveTo(sourceX, ground - height * 0.031);
        context.bezierCurveTo(sourceX + sway, ground - plumeHeight * 0.42, sourceX - sway, ground - plumeHeight * 0.75, sourceX + sway * 0.34, tip);
        context.stroke();
        context.restore();

        for (var spray = 0; spray < 13; spray += 1) {
          var sprayAge = (cycle * 2.1 + spray / 13) % 1;
          var sprayX = sourceX + (randomValue(spray, offset) - 0.5) * width * 0.055 * intensity;
          var sprayY = tip + plumeHeight * sprayAge * 0.73;
          context.fillStyle = "rgba(187, 251, 239, " + (intensity * (1 - sprayAge) * 0.65) + ")";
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

    function draw(now) {
      var elapsed = now - startTime;
      context.clearRect(0, 0, width, height);

      var sky = context.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#08121a");
      sky.addColorStop(0.4, "#132226");
      sky.addColorStop(0.73, "#573c34");
      sky.addColorStop(1, "#13201d");
      context.fillStyle = sky;
      context.fillRect(0, 0, width, height);

      var horizonGlow = context.createRadialGradient(width * 0.79, height * 0.68, 0, width * 0.79, height * 0.68, width * 0.52);
      horizonGlow.addColorStop(0, "rgba(238, 130, 71, 0.37)");
      horizonGlow.addColorStop(0.28, "rgba(202, 102, 64, 0.16)");
      horizonGlow.addColorStop(1, "rgba(202, 102, 64, 0)");
      context.fillStyle = horizonGlow;
      context.fillRect(0, 0, width, height);

      var coolHaze = context.createRadialGradient(width * 0.13, height * 0.69, 0, width * 0.13, height * 0.69, width * 0.49);
      coolHaze.addColorStop(0, "rgba(56, 154, 145, 0.19)");
      coolHaze.addColorStop(1, "rgba(56, 154, 145, 0)");
      context.fillStyle = coolHaze;
      context.fillRect(0, 0, width, height);

      stars.forEach(function (star) {
        var shimmer = reducedMotion ? 0.68 : 0.38 + (Math.sin(elapsed * 0.0012 + star.phase) + 1) * 0.2;
        context.fillStyle = "rgba(225, 237, 224, " + shimmer + ")";
        context.beginPath();
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        context.fill();
      });

      var lightning = Math.max(0, 1 - (now - lightningAt) / 520);
      if (!reducedMotion && now - lastLightning > nextLightning) {
        lightningAt = now;
        lastLightning = now;
        nextLightning = 13000 + random() * 9500;
        lightning = 1;
      }
      if (lightning > 0) {
        context.fillStyle = "rgba(172, 219, 235, " + (lightning * 0.12) + ")";
        context.fillRect(0, 0, width, height * 0.63);
      }

      var distantHaze = context.createLinearGradient(0, height * 0.48, 0, height * 0.83);
      distantHaze.addColorStop(0, "rgba(225, 153, 116, 0)");
      distantHaze.addColorStop(0.55, "rgba(224, 166, 130, 0.18)");
      distantHaze.addColorStop(1, "rgba(224, 166, 130, 0)");
      context.fillStyle = distantHaze;
      context.fillRect(0, height * 0.48, width, height * 0.35);

      drawMountain([
        [0, 0.67], [0.09, 0.56], [0.17, 0.62], [0.28, 0.47], [0.35, 0.57],
        [0.46, 0.51], [0.56, 0.65], [0.7, 0.53], [0.82, 0.65], [0.93, 0.52],
        [1, 0.59], [1, 0.86], [0, 0.86]
      ], "#384743", "#172522");
      drawMountain([
        [0, 0.75], [0.13, 0.67], [0.23, 0.72], [0.33, 0.63], [0.47, 0.72],
        [0.6, 0.61], [0.7, 0.72], [0.86, 0.62], [1, 0.72], [1, 0.88], [0, 0.88]
      ], "#2d3933", "#101a18");

      drawMountain([
        [0.35, 0.8], [0.49, 0.61], [0.58, 0.68], [0.7, 0.43], [0.79, 0.54],
        [0.89, 0.39], [1, 0.63], [1, 0.84], [0.35, 0.84]
      ], "#202c29", "#101816");
      drawMountain([
        [0.56, 0.81], [0.67, 0.58], [0.73, 0.65], [0.81, 0.27], [0.89, 0.55],
        [0.95, 0.62], [1, 0.7], [1, 0.87], [0.56, 0.87]
      ], "#3a342e", "#121b18");

      polygon([
        [0.81, 0.27], [0.89, 0.55], [0.95, 0.62], [1, 0.7], [1, 0.84],
        [0.79, 0.8], [0.84, 0.62], [0.77, 0.53]
      ], "#26211f");
      polygon([
        [0.81, 0.28], [0.77, 0.53], [0.84, 0.62], [0.79, 0.8], [0.68, 0.81],
        [0.73, 0.64], [0.67, 0.58]
      ], "#252f29");

      var craterGlow = context.createRadialGradient(width * 0.81, height * 0.29, 1, width * 0.81, height * 0.29, width * 0.12);
      craterGlow.addColorStop(0, "rgba(255, 225, 142, 0.94)");
      craterGlow.addColorStop(0.09, "rgba(255, 121, 59, 0.72)");
      craterGlow.addColorStop(0.36, "rgba(248, 89, 46, 0.24)");
      craterGlow.addColorStop(1, "rgba(248, 89, 46, 0)");
      context.fillStyle = craterGlow;
      context.beginPath();
      context.ellipse(width * 0.81, height * 0.29, width * 0.12, height * 0.1, 0, 0, Math.PI * 2);
      context.fill();

      context.save();
      context.lineCap = "round";
      context.lineJoin = "round";
      context.shadowColor = "#ff672d";
      context.shadowBlur = width * 0.024;
      context.strokeStyle = "rgba(247, 89, 37, 0.86)";
      context.lineWidth = Math.max(7, width * 0.009);
      context.beginPath();
      context.moveTo(width * 0.81, height * 0.29);
      context.bezierCurveTo(width * 0.795, height * 0.38, width * 0.845, height * 0.4, width * 0.822, height * 0.49);
      context.bezierCurveTo(width * 0.8, height * 0.56, width * 0.875, height * 0.61, width * 0.86, height * 0.76);
      context.moveTo(width * 0.813, height * 0.37);
      context.bezierCurveTo(width * 0.76, height * 0.46, width * 0.824, height * 0.52, width * 0.781, height * 0.63);
      context.stroke();
      context.shadowBlur = width * 0.009;
      context.strokeStyle = "rgba(255, 211, 111, 0.9)";
      context.lineWidth = Math.max(1.4, width * 0.0018);
      context.beginPath();
      context.moveTo(width * 0.81, height * 0.3);
      context.bezierCurveTo(width * 0.795, height * 0.38, width * 0.845, height * 0.4, width * 0.822, height * 0.49);
      context.bezierCurveTo(width * 0.8, height * 0.56, width * 0.875, height * 0.61, width * 0.86, height * 0.76);
      context.stroke();
      context.restore();

      drawLightning(lightning);

      var ground = context.createLinearGradient(0, height * 0.72, 0, height);
      ground.addColorStop(0, "#29312a");
      ground.addColorStop(0.25, "#171e1a");
      ground.addColorStop(1, "#0a100e");
      polygon([
        [0, 0.75], [0.13, 0.72], [0.25, 0.76], [0.38, 0.72], [0.52, 0.78],
        [0.67, 0.72], [0.81, 0.77], [0.93, 0.73], [1, 0.76], [1, 1], [0, 1]
      ], ground);

      for (var fissure = 0; fissure < 6; fissure += 1) {
        var fissureX = width * (0.08 + fissure * 0.16);
        context.save();
        context.globalAlpha = 0.18 + Math.sin(elapsed * 0.001 + fissure) * 0.04;
        context.strokeStyle = fissure % 2 === 0 ? "#f47745" : "#e8af69";
        context.shadowColor = "#f05a31";
        context.shadowBlur = 10;
        context.lineWidth = Math.max(1, width * 0.0015);
        context.beginPath();
        context.moveTo(fissureX, height * 0.81);
        context.lineTo(fissureX + width * 0.018, height * 0.86);
        context.lineTo(fissureX + width * 0.011, height * 0.9);
        context.stroke();
        context.restore();
      }

      drawGeyser(0.56, elapsed, 0.11);
      drawGeyser(0.69, elapsed, 0.61);

      var groundMist = context.createLinearGradient(0, height * 0.72, 0, height * 0.86);
      groundMist.addColorStop(0, "rgba(166, 227, 212, 0)");
      groundMist.addColorStop(0.5, "rgba(153, 217, 202, 0.17)");
      groundMist.addColorStop(1, "rgba(153, 217, 202, 0)");
      context.fillStyle = groundMist;
      context.fillRect(0, height * 0.72, width, height * 0.14);

      drawRocks();

      var vignette = context.createLinearGradient(0, 0, 0, height);
      vignette.addColorStop(0, "rgba(4, 10, 12, 0.14)");
      vignette.addColorStop(0.53, "rgba(4, 10, 12, 0)");
      vignette.addColorStop(1, "rgba(4, 10, 12, 0.34)");
      context.fillStyle = vignette;
      context.fillRect(0, 0, width, height);
    }

    function animate(now) {
      if (!running) {
        return;
      }
      if (now - lastFrame >= 1000 / 30) {
        draw(now);
        lastFrame = now;
      }
      frameId = window.requestAnimationFrame(animate);
    }

    function updateAnimation() {
      var shouldRun = !reducedMotion && visible && !document.hidden;
      if (shouldRun && !running) {
        running = true;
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
    rebuildScene();
    updateAnimation();

    return Object.freeze({
      destroy: function () {
        running = false;
        window.cancelAnimationFrame(frameId);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        if (resizeObserver) {
          resizeObserver.disconnect();
        } else {
          window.removeEventListener("resize", rebuildScene);
        }
        if (intersectionObserver) {
          intersectionObserver.disconnect();
        }
      }
    });
  }

  window.GeothermalWorld = Object.freeze({ create: createWorld });
})();
