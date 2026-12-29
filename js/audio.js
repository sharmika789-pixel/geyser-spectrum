(function () {
  "use strict";

  function createAudio(toggleButton, volumeSlider, volumeOutput, soundStatus) {
    var AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    var context = null;
    var masterGain = null;
    var musicBus = null;
    var effectsBus = null;
    var noiseBuffer = null;
    var enabled = true;
    var volume = Number(volumeSlider.value) / 100;
    var musicTimer = 0;
    var musicStep = 0;
    var musicPlaying = false;
    var droneOscillators = [];
    var melody = [146.83, 174.61, 196, 220, 261.63, 220, 196, 174.61];

    function updateControls() {
      toggleButton.textContent = enabled ? "SOUND ON" : "SOUND OFF";
      toggleButton.setAttribute("aria-pressed", String(enabled));
      toggleButton.setAttribute("aria-label", enabled ? "Mute all game audio" : "Enable game audio");
      volumeOutput.value = Math.round(volume * 100) + "%";
      volumeOutput.textContent = volumeOutput.value;
      volumeSlider.setAttribute("aria-valuetext", Math.round(volume * 100) + " percent");

      if (!AudioContextConstructor) {
        soundStatus.textContent = "Audio is unavailable in this browser.";
      } else if (!enabled) {
        soundStatus.textContent = "Music and effects muted.";
      } else if (volume === 0) {
        soundStatus.textContent = "Volume is at zero.";
      } else if (musicPlaying) {
        soundStatus.textContent = "Ambient music and effects are live.";
      } else {
        soundStatus.textContent = "Sound starts with your first interaction.";
      }
    }

    function reportAudioError(error) {
      soundStatus.textContent = "Audio could not start. Check your browser audio settings.";
      console.error("Unable to start Geyser Spectrum audio.", error);
    }

    function ensureContext() {
      if (!AudioContextConstructor) {
        return false;
      }
      if (!context) {
        try {
          context = new AudioContextConstructor();
          masterGain = context.createGain();
          musicBus = context.createGain();
          effectsBus = context.createGain();
          musicBus.gain.value = 0.72;
          effectsBus.gain.value = 0.8;
          musicBus.connect(masterGain);
          effectsBus.connect(masterGain);
          masterGain.connect(context.destination);
          masterGain.gain.value = enabled ? volume : 0;

          var noiseLength = Math.floor(context.sampleRate * 0.75);
          noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
          var noise = noiseBuffer.getChannelData(0);
          var seed = 731;
          for (var index = 0; index < noise.length; index += 1) {
            seed = (seed * 16807) % 2147483647;
            noise[index] = (seed / 1073741823.5 - 1) * (1 - index / noise.length);
          }
        } catch (error) {
          reportAudioError(error);
          return false;
        }
      }
      if (context.state === "suspended") {
        context.resume().catch(reportAudioError);
      }
      return true;
    }

    function setMasterVolume() {
      if (masterGain && context) {
        masterGain.gain.setTargetAtTime(
          enabled ? volume : 0,
          context.currentTime,
          0.04
        );
      }
    }

    function scheduleTone(frequency, duration, type, level, bus, delay, endFrequency) {
      if (!context || context.state === "closed" || !enabled || volume === 0) {
        return;
      }
      var startAt = context.currentTime + (delay || 0);
      var oscillator = context.createOscillator();
      var envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, startAt);
      if (endFrequency) {
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startAt + duration);
      }
      envelope.gain.setValueAtTime(0.0001, startAt);
      envelope.gain.exponentialRampToValueAtTime(level, startAt + Math.min(0.06, duration / 3));
      envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      oscillator.connect(envelope);
      envelope.connect(bus);
      oscillator.start(startAt);
      oscillator.stop(startAt + duration + 0.03);
    }

    function scheduleMusicNote() {
      if (!musicPlaying || !context || context.state === "closed") {
        return;
      }
      var note = melody[musicStep % melody.length];
      scheduleTone(note, 2.55, "sine", 0.11, musicBus, 0);
      scheduleTone(note * 1.5, 2.15, "triangle", 0.035, musicBus, 0.12);
      musicStep += 1;
    }

    function startMusic() {
      if (musicPlaying || !enabled || volume === 0 || !ensureContext()) {
        return;
      }
      musicPlaying = true;
      setMasterVolume();
      var now = context.currentTime;
      [
        { frequency: 55, level: 0.045 },
        { frequency: 82.41, level: 0.022 }
      ].forEach(function (voice) {
        var oscillator = context.createOscillator();
        var gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(voice.frequency, now);
        gain.gain.setValueAtTime(voice.level, now);
        oscillator.connect(gain);
        gain.connect(musicBus);
        oscillator.start(now);
        droneOscillators.push(oscillator);
      });
      scheduleMusicNote();
      musicTimer = window.setInterval(scheduleMusicNote, 2900);
      updateControls();
    }

    function stopMusic() {
      if (!musicPlaying) {
        return;
      }
      window.clearInterval(musicTimer);
      musicTimer = 0;
      droneOscillators.forEach(function (oscillator) {
        try {
          oscillator.stop(context.currentTime + 0.04);
        } catch (error) {
          if (error.name !== "InvalidStateError") {
            reportAudioError(error);
          }
        }
      });
      droneOscillators = [];
      musicPlaying = false;
      updateControls();
    }

    function startFromGesture() {
      if (!enabled || volume === 0 || !ensureContext()) {
        return;
      }
      startMusic();
      setMasterVolume();
    }

    function playButton() {
      if (!context && (!enabled || !ensureContext())) {
        return;
      }
      startFromGesture();
      scheduleTone(920, 0.055, "sine", 0.045, effectsBus, 0);
    }

    function playMatch(streak) {
      if (!context || !enabled || volume === 0) {
        return;
      }
      [523.25, 659.25, 783.99].forEach(function (frequency, index) {
        scheduleTone(frequency, 0.22, "sine", 0.16, effectsBus, index * 0.065);
      });
      if (streak >= 4) {
        scheduleTone(1046.5, 0.55, "triangle", 0.13, effectsBus, 0.22);
      }
    }

    function playMismatch() {
      if (!context || !enabled || volume === 0) {
        return;
      }
      scheduleTone(310, 0.16, "triangle", 0.12, effectsBus, 0);
      scheduleTone(233.08, 0.2, "sine", 0.1, effectsBus, 0.11);
    }

    function playMiss() {
      if (!context || !enabled || volume === 0) {
        return;
      }
      scheduleTone(196, 0.48, "sawtooth", 0.12, effectsBus, 0, 82.41);
    }

    function playEruption() {
      if (!context || context.state !== "running" || !enabled || volume === 0) {
        return;
      }
      scheduleTone(72, 0.78, "sawtooth", 0.2, effectsBus, 0, 35);
      var source = context.createBufferSource();
      var filter = context.createBiquadFilter();
      var envelope = context.createGain();
      source.buffer = noiseBuffer;
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(520, context.currentTime);
      filter.frequency.exponentialRampToValueAtTime(145, context.currentTime + 0.62);
      envelope.gain.setValueAtTime(0.0001, context.currentTime);
      envelope.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.09);
      envelope.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.7);
      source.connect(filter);
      filter.connect(envelope);
      envelope.connect(effectsBus);
      source.start();
      source.stop(context.currentTime + 0.72);
    }

    function playFinale() {
      if (!context || !enabled || volume === 0) {
        return;
      }
      [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach(function (frequency, index) {
        scheduleTone(frequency, 1.55, "triangle", 0.14, effectsBus, index * 0.13);
      });
      scheduleTone(55, 1.8, "sine", 0.22, effectsBus, 0);
    }

    toggleButton.addEventListener("click", function () {
      enabled = !enabled;
      setMasterVolume();
      if (enabled) {
        startFromGesture();
      } else {
        stopMusic();
      }
      updateControls();
    });

    volumeSlider.addEventListener("input", function () {
      volume = Number(volumeSlider.value) / 100;
      setMasterVolume();
      if (enabled && volume > 0) {
        startFromGesture();
      } else if (volume === 0) {
        stopMusic();
      }
      updateControls();
    });

    document.addEventListener("pointerdown", startFromGesture);
    document.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight" ||
          event.key === " " || event.key === "a" || event.key === "A" ||
          event.key === "d" || event.key === "D" || event.key === "Enter") {
        startFromGesture();
      }
    });
    document.addEventListener("click", function (event) {
      if (event.target.closest && event.target.closest("button")) {
        playButton();
      }
    });

    if (!AudioContextConstructor) {
      toggleButton.disabled = true;
      volumeSlider.disabled = true;
    }
    updateControls();

    return Object.freeze({
      playMatch: playMatch,
      playMismatch: playMismatch,
      playMiss: playMiss,
      playEruption: playEruption,
      playFinale: playFinale
    });
  }

  window.GeyserAudio = Object.freeze({ create: createAudio });
})();
