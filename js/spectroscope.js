(function () {
  "use strict";

  var MIN_WAVELENGTH = 380;
  var MAX_WAVELENGTH = 700;
  var MATCH_CONFIDENCE_THRESHOLD = 80;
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
    var settings = { prismAngle: 48, slitWidth: 7, lightAngle: 48, mode: "bands" };
    var sampleIncidentAngle = 48;
    var target = null;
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
      var incidenceShift = (settings.lightAngle - sampleIncidentAngle) * 0.45;
      var dispersion = 0.75 + (settings.prismAngle - 20) / 50 * 0.45;
      var calibratedDispersion = 0.75 + (48 - 20) / 50 * 0.45;
      var spread = (plot.right - plot.left) * dispersion;
      var calibratedSpread = (plot.right - plot.left) * calibratedDispersion;
      var xFor = function (wavelength) {
        return plotCenter + (wavelength - centerWavelength) /
          (MAX_WAVELENGTH - MIN_WAVELENGTH) * calibratedSpread;
      };
      var observedXFor = function (wavelength) {
        return plotCenter + (wavelength + incidenceShift - centerWavelength) /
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
      if (target && Array.isArray(target.absorption)) {
        target.absorption.forEach(function (line) {
          var targetX = xFor(line.wavelength);
          if (targetX < plot.left || targetX > plot.right) {
            return;
          }
          var notchWidth = Math.max(2, settings.slitWidth * 0.32 * scale);
          var laneColor = line.lane === 0 ? "#8bded1" : line.lane === 1 ? "#efb77e" : "#f4c184";
          context.globalAlpha = 0.36 + line.intensity * 0.48;
          context.fillStyle = "#071015";
          context.fillRect(targetX - notchWidth / 2, bandCenter - bandHeight * 0.68, notchWidth, bandHeight * 1.36);
          context.fillStyle = laneColor;
          context.fillRect(targetX - 0.55 * scale, bandCenter - bandHeight * 0.68, Math.max(1, scale), bandHeight * 1.36);
        });
        context.globalAlpha = 1;
      }
      context.restore();

      var labelSpacing = Math.max(34, 38 * scale);
      var labeledLines = lines.slice().sort(function (first, second) {
        return second.intensity - first.intensity;
      }).reduce(function (accepted, line) {
        var x = observedXFor(line.wavelength);
        if (x > plot.left + labelSpacing / 2 && x < plot.right - labelSpacing / 2 && accepted.every(function (other) {
          return Math.abs(x - observedXFor(other.wavelength)) >= labelSpacing;
        })) {
          accepted.push(line);
        }
        return accepted;
      }, []);
      var labeledTargets = target && Array.isArray(target.absorption)
        ? target.absorption.slice().sort(function (first, second) {
          return first.wavelength - second.wavelength;
        }).reduce(function (accepted, line) {
          var x = xFor(line.wavelength);
          if (x > plot.left + labelSpacing / 2 && x < plot.right - labelSpacing / 2 &&
              accepted.every(function (other) {
                return Math.abs(x - xFor(other.wavelength)) >= labelSpacing;
              })) {
            accepted.push(line);
          }
          return accepted;
        }, [])
        : [];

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

      if (target && Array.isArray(target.absorption)) {
        context.save();
        context.beginPath();
        context.rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
        context.clip();
        target.absorption.forEach(function (line) {
          var x = xFor(line.wavelength);
          if (x < plot.left || x > plot.right) {
            return;
          }
          var laneGuideColor = line.lane === 0
            ? "rgba(139, 222, 209, 0.38)"
            : line.lane === 1 ? "rgba(239, 183, 126, 0.38)" : "rgba(241, 187, 126, 0.36)";
          var laneMarkerColor = line.lane === 0 ? "#8bded1" : line.lane === 1 ? "#efb77e" : "#f4c184";
          context.strokeStyle = laneGuideColor;
          context.lineWidth = 1;
          context.setLineDash([2 * scale, 3 * scale]);
          context.beginPath();
          context.moveTo(x, plot.top + 13 * scale);
          context.lineTo(x, bandCenter - bandHeight * 0.8);
          context.stroke();
          context.setLineDash([]);
          context.fillStyle = laneMarkerColor;
          context.beginPath();
          context.moveTo(x, plot.top + 3 * scale);
          context.lineTo(x + 3.2 * scale, plot.top + 7 * scale);
          context.lineTo(x, plot.top + 11 * scale);
          context.lineTo(x - 3.2 * scale, plot.top + 7 * scale);
          context.closePath();
          context.fill();
          if (labeledTargets.indexOf(line) !== -1) {
            context.fillStyle = "#f2d2a7";
            context.font = Math.max(7, 8 * scale) + "px 'DM Mono', monospace";
            context.textAlign = "center";
            context.fillText(Math.round(line.wavelength), x, plot.top + 15 * scale);
          }
        });
        context.restore();
      }

      context.save();
      context.beginPath();
      context.rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
      context.clip();
      lines.forEach(function (line, index) {
        var x = observedXFor(line.wavelength);
        var intensity = Math.max(0.2, Math.min(1, line.intensity));
        var color = wavelengthColor(line.wavelength + incidenceShift);
        var lineHeight = (plot.bottom - plot.top) * (0.48 + intensity * 0.38);
        var center = plot.top + (plot.bottom - plot.top) * (0.67 + (index % 2) * 0.03);
        if (x < plot.left || x > plot.right) {
          return;
        }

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
          context.fillText(Math.round(line.wavelength) + " nm", x, plot.top + (target ? 35 : 9) * scale);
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
      setLines: function (nextLines, incidentAngle) {
        if (incidentAngle !== undefined && (!Number.isFinite(incidentAngle) ||
            incidentAngle < 20 || incidentAngle > 70)) {
          throw new Error("The sample incident angle must be between 20 and 70 degrees.");
        }
        lines = Array.isArray(nextLines) ? nextLines.slice() : [];
        sampleIncidentAngle = incidentAngle === undefined ? 48 : incidentAngle;
        canvas.setAttribute("aria-label", "Emission spectrum with " + lines.length + " observed spectral lines.");
        draw();
      },
      setSettings: function (nextSettings) {
        if (typeof nextSettings.prismAngle === "number") {
          settings.prismAngle = Math.max(20, Math.min(70, nextSettings.prismAngle));
        }
        if (typeof nextSettings.lightAngle === "number") {
          settings.lightAngle = Math.max(20, Math.min(70, nextSettings.lightAngle));
        }
        if (typeof nextSettings.slitWidth === "number") {
          settings.slitWidth = Math.max(2, Math.min(16, nextSettings.slitWidth));
        }
        if (nextSettings.mode === "lines" || nextSettings.mode === "bands") {
          settings.mode = nextSettings.mode;
        }
        draw();
      },
      setTarget: function (element) {
        target = element || null;
        canvas.setAttribute("aria-label", target
          ? "Emission spectrum with " + lines.length + " observed lines and " + target.absorption.length +
            " absorption targets" + (target.lanes ? " across two independent lanes" : "") + " for " + target.name + "."
          : "Emission spectrum with " + lines.length + " observed spectral lines.");
        draw();
      },
      analyze: function (element, options) {
        var minimumConfidence = MATCH_CONFIDENCE_THRESHOLD;
        if (options && options.minimumConfidence !== undefined) {
          if (!Number.isInteger(options.minimumConfidence) ||
              options.minimumConfidence < 1 || options.minimumConfidence > 100) {
            throw new Error("The minimum match confidence must be an integer from 1 to 100.");
          }
          minimumConfidence = options.minimumConfidence;
        }
        var targetedLines = options && Array.isArray(options.targetLines) ? options.targetLines : null;
        var referenceLines = targetedLines || element && element.lines;
        var observationLines = lines;
        var singleTarget = !!(options && options.singleTarget);
        if (singleTarget && Array.isArray(referenceLines) && referenceLines.length > 0) {
          var strongestReference = referenceLines.reduce(function (strongest, line) {
            return line.intensity > strongest.intensity ? line : strongest;
          });
          referenceLines = [strongestReference];
        }
        if (!Array.isArray(referenceLines) || referenceLines.length === 0 || observationLines.length === 0) {
          return {
            matched: 0,
            observed: observationLines.length,
            expected: Array.isArray(referenceLines) ? referenceLines.length : 0,
            confidence: 0,
            maxError: null,
            tolerance: Math.max(0.5, 1.8 - settings.slitWidth * 0.065),
            threshold: minimumConfidence,
            resolved: false
          };
        }

        var centerWavelength = (MIN_WAVELENGTH + MAX_WAVELENGTH) / 2;
        var currentDispersion = 0.75 + (settings.prismAngle - 20) / 50 * 0.45;
        var calibratedDispersion = 0.75 + (48 - 20) / 50 * 0.45;
        var ratio = currentDispersion / calibratedDispersion;
        var incidenceShift = (settings.lightAngle - sampleIncidentAngle) * 0.45;
        var resolution = settings.slitWidth * 0.22;
        var tolerance = Math.max(0.5, 1.8 - settings.slitWidth * 0.065);
        var observed = observationLines.map(function (line) {
          return {
            wavelength: centerWavelength + (line.wavelength - centerWavelength) * ratio + incidenceShift,
            intensity: line.intensity
          };
        }).sort(function (first, second) {
          return first.wavelength - second.wavelength;
        }).reduce(function (resolvedLines, line) {
          var previous = resolvedLines[resolvedLines.length - 1];
          if (previous && line.wavelength - previous.wavelength < resolution) {
            var combinedIntensity = previous.intensity + line.intensity;
            previous.wavelength = (previous.wavelength * previous.intensity + line.wavelength * line.intensity) / combinedIntensity;
            previous.intensity = combinedIntensity;
          } else {
            resolvedLines.push({ wavelength: line.wavelength, intensity: line.intensity });
          }
          return resolvedLines;
        }, []);
        if (singleTarget) {
          observed = [observed.reduce(function (strongest, line) {
            return line.intensity > strongest.intensity ? line : strongest;
          })];
        } else if (targetedLines) {
          observed = observed.filter(function (line) {
            return referenceLines.some(function (referenceLine) {
              return Math.abs(line.wavelength - referenceLine.wavelength) <= tolerance;
            });
          });
        }

        var referenceAssignments = [];
        function assignPeak(observedIndex, visitedReferences) {
          var candidates = referenceLines.map(function (referenceLine, referenceIndex) {
            return {
              index: referenceIndex,
              error: Math.abs(observed[observedIndex].wavelength - referenceLine.wavelength)
            };
          }).filter(function (candidate) {
            return candidate.error <= tolerance;
          }).sort(function (first, second) {
            return first.error - second.error;
          });

          for (var index = 0; index < candidates.length; index += 1) {
            var referenceIndex = candidates[index].index;
            if (visitedReferences[referenceIndex]) {
              continue;
            }
            visitedReferences[referenceIndex] = true;
            if (referenceAssignments[referenceIndex] === undefined ||
                assignPeak(referenceAssignments[referenceIndex], visitedReferences)) {
              referenceAssignments[referenceIndex] = observedIndex;
              return true;
            }
          }
          return false;
        }

        observed.forEach(function (line, observedIndex) {
          assignPeak(observedIndex, {});
        });

        var errors = referenceAssignments.map(function (observedIndex, referenceIndex) {
          return observed[observedIndex]
            ? Math.abs(observed[observedIndex].wavelength - referenceLines[referenceIndex].wavelength)
            : null;
        }).filter(function (error) {
          return error !== null;
        });
        var matched = errors.length;
        var precision = observed.length ? matched / observed.length : 0;
        var recall = matched / referenceLines.length;
        var fScore = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
        var averageError = matched === 0 ? tolerance : errors.reduce(function (sum, error) { return sum + error; }, 0) / matched;
        var alignment = Math.max(0, 1 - averageError / (tolerance * 2));
        var confidence = Math.round(fScore * alignment * 100);

        return {
          matched: matched,
          observed: observed.length,
          expected: referenceLines.length,
          confidence: confidence,
          maxError: errors.length ? Math.max.apply(Math, errors) : null,
          tolerance: tolerance,
          threshold: minimumConfidence,
          resolved: observed.length === referenceLines.length &&
            matched === referenceLines.length &&
            confidence >= minimumConfidence
        };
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
