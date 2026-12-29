(function () {
  "use strict";

  var MIN_WAVELENGTH = 380;
  var MAX_WAVELENGTH = 700;
  var TICKS = [400, 450, 500, 550, 600, 650, 700];

  function wavelengthColor(wavelength) {
    var red = 0;
    var green = 0;
    var blue = 0;

    if (wavelength >= 380 && wavelength < 440) {
      red = -(wavelength - 440) / 60;
      blue = 1;
    } else if (wavelength < 490) {
      green = (wavelength - 440) / 50;
      blue = 1;
    } else if (wavelength < 510) {
      green = 1;
      blue = -(wavelength - 510) / 20;
    } else if (wavelength < 580) {
      red = (wavelength - 510) / 70;
      green = 1;
    } else if (wavelength < 645) {
      red = 1;
      green = -(wavelength - 645) / 65;
    } else {
      red = 1;
    }

    var attenuation = wavelength < 420
      ? 0.3 + 0.7 * (wavelength - 380) / 40
      : wavelength > 645
        ? 0.3 + 0.7 * (700 - wavelength) / 55
        : 1;

    return "rgb(" + Math.round(red * attenuation * 255) + ", " +
      Math.round(green * attenuation * 255) + ", " +
      Math.round(blue * attenuation * 255) + ")";
  }

  function createSpectroscope(canvas) {
    var context = canvas.getContext("2d");

    if (!context) {
      throw new Error("The spectrum canvas could not create a 2D rendering context.");
    }

    var lines = [];
    var settings = { prismAngle: 48, slitWidth: 7, mode: "bands" };
    var resizeObserver;

    function draw() {
      var bounds = canvas.getBoundingClientRect();
      var pixelRatio = Math.max(1, window.devicePixelRatio || 1);
      var width = Math.max(1, bounds.width);
      var height = Math.max(1, bounds.height);
      var scale = width / 640;
      var plot = {
        left: 39 * scale,
        right: width - 17 * scale,
        top: 18 * scale,
        bottom: height - 30 * scale
      };

      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, width, height);

      var backdrop = context.createLinearGradient(0, plot.top, 0, plot.bottom);
      backdrop.addColorStop(0, "#142228");
      backdrop.addColorStop(1, "#101a1e");
      context.fillStyle = backdrop;
      context.fillRect(0, 0, width, height);

      var centerWavelength = (MIN_WAVELENGTH + MAX_WAVELENGTH) / 2;
      var plotCenter = (plot.left + plot.right) / 2;
      var dispersion = 0.75 + (settings.prismAngle - 20) / 50 * 0.45;
      var spread = (plot.right - plot.left) * dispersion;
      var xFor = function (wavelength) {
        return plotCenter + (wavelength - centerWavelength) /
          (MAX_WAVELENGTH - MIN_WAVELENGTH) * spread;
      };

      var bandGradient = context.createLinearGradient(plotCenter - spread / 2, 0, plotCenter + spread / 2, 0);
      [380, 410, 440, 460, 490, 510, 530, 580, 600, 645, 680, 700].forEach(function (wavelength) {
        bandGradient.addColorStop((wavelength - MIN_WAVELENGTH) / (MAX_WAVELENGTH - MIN_WAVELENGTH), wavelengthColor(wavelength));
      });
      var bandCenter = plot.top + (plot.bottom - plot.top) * 0.68;
      var bandHeight = Math.max(8, settings.slitWidth * 4 * scale);
      context.save();
      context.beginPath();
      context.rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
      context.clip();
      context.globalAlpha = settings.mode === "bands" ? 0.76 : 0.12;
      context.shadowColor = "rgba(207, 186, 255, 0.65)";
      context.shadowBlur = Math.max(3, settings.slitWidth * 1.5 * scale);
      context.fillStyle = bandGradient;
      context.fillRect(plotCenter - spread / 2, bandCenter - bandHeight / 2, spread, bandHeight);
      context.restore();

      var labelSpacing = Math.max(34, 38 * scale);
      var labeledLines = lines.slice().sort(function (first, second) {
        return second.intensity - first.intensity;
      }).reduce(function (accepted, line) {
        var x = xFor(line.wavelength);
        if (x > plot.left + labelSpacing / 2 && x < plot.right - labelSpacing / 2 && accepted.every(function (other) {
          return Math.abs(x - xFor(other.wavelength)) >= labelSpacing;
        })) {
          accepted.push(line);
        }
        return accepted;
      }, []);

      context.font = Math.max(8, 9 * scale) + "px 'DM Mono', monospace";
      context.textBaseline = "middle";

      TICKS.forEach(function (wavelength) {
        var x = xFor(wavelength);
        if (x < plot.left || x > plot.right) {
          return;
        }
        context.beginPath();
        context.moveTo(x, plot.top);
        context.lineTo(x, plot.bottom);
        context.strokeStyle = "rgba(191, 213, 202, 0.10)";
        context.lineWidth = 1;
        context.stroke();
        context.fillStyle = "#82928c";
        context.textAlign = wavelength === 700 ? "right" : "center";
        context.fillText(String(wavelength), x, plot.bottom + 15 * scale);
      });

      context.save();
      context.beginPath();
      context.rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
      context.clip();
      lines.forEach(function (line, index) {
        var x = xFor(line.wavelength);
        var intensity = Math.max(0.2, Math.min(1, line.intensity));
        var color = wavelengthColor(line.wavelength);
        var lineHeight = (plot.bottom - plot.top) * (0.48 + intensity * 0.38);
        var center = plot.top + (plot.bottom - plot.top) * (0.67 + (index % 2) * 0.03);

        context.save();
        context.shadowColor = color;
        context.shadowBlur = (7 + settings.slitWidth * 1.1) * scale;
        context.strokeStyle = color;
        context.globalAlpha = 0.72 + intensity * 0.28;
        context.lineWidth = Math.max(1.5 * scale, settings.slitWidth * scale * dispersion * 0.7);
        context.beginPath();
        context.moveTo(x, center);
        context.lineTo(x, center - lineHeight);
        context.stroke();
        context.restore();

        if (labeledLines.indexOf(line) !== -1) {
          context.fillStyle = "#d7e5dc";
          context.globalAlpha = 0.85;
          context.textAlign = "center";
          context.font = Math.max(7, 8 * scale) + "px 'DM Mono', monospace";
          context.fillText(Math.round(line.wavelength) + " nm", x, plot.top + 9 * scale);
          context.globalAlpha = 1;
        }
      });

      if (lines.length === 0) {
        context.fillStyle = "#81928a";
        context.textAlign = "center";
        context.font = Math.max(9, 10 * scale) + "px 'DM Sans', sans-serif";
        context.fillText("Adjust the prism or begin a field session", width / 2, plot.top + (plot.bottom - plot.top) * 0.36);
      }
      context.restore();
    }

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(draw);
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener("resize", draw);
    }

    draw();

    return {
      setLines: function (nextLines) {
        lines = Array.isArray(nextLines) ? nextLines.slice() : [];
        draw();
      },
      setSettings: function (nextSettings) {
        if (typeof nextSettings.prismAngle === "number") {
          settings.prismAngle = Math.max(20, Math.min(70, nextSettings.prismAngle));
        }
        if (typeof nextSettings.slitWidth === "number") {
          settings.slitWidth = Math.max(2, Math.min(16, nextSettings.slitWidth));
        }
        if (nextSettings.mode === "lines" || nextSettings.mode === "bands") {
          settings.mode = nextSettings.mode;
        }
        draw();
      },
      destroy: function () {
        if (resizeObserver) {
          resizeObserver.disconnect();
        } else {
          window.removeEventListener("resize", draw);
        }
      }
    };
  }

  window.Spectroscope = Object.freeze({ create: createSpectroscope });
})();
