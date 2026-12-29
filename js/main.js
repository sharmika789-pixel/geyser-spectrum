(function () {
  "use strict";

  var elements = window.SpectrumElements;
  window.GeothermalWorld.create(document.getElementById("world-canvas"));
  var game = window.SpectrumGame.create(elements, 5);
  var spectroscope = window.Spectroscope.create(document.getElementById("spectrum-canvas"));
  var prismAngle = document.getElementById("prism-angle");
  var prismAngleValue = document.getElementById("prism-angle-value");
  var slitWidth = document.getElementById("slit-width");
  var slitWidthValue = document.getElementById("slit-width-value");
  var spectrumModeButtons = document.querySelectorAll("[data-spectrum-mode]");
  var lockStatus = document.getElementById("lock-status");
  var lockMatch = document.getElementById("lock-match");
  var lockIcon = document.getElementById("lock-icon");
  var calibrationLabel = document.getElementById("calibration-label");
  var resolutionValue = document.getElementById("resolution-value");
  var timerValue = document.getElementById("timer-value");
  var timerBar = document.getElementById("timer-bar");
  var timerStat = document.querySelector(".timer-stat");
  var hudScore = document.getElementById("hud-score");
  var hudCombo = document.getElementById("hud-combo");
  var hudLevel = document.getElementById("hud-level");
  var comboMultiplier = document.getElementById("combo-multiplier");
  var scorePop = document.getElementById("score-pop");
  var hudTimeBonus = document.getElementById("hud-time-bonus");
  var progressLabelHud = document.getElementById("hud-progress-label");
  var sessionProgress = document.getElementById("session-progress");
  var sessionProgressBar = document.getElementById("session-progress-bar");
  var roundTimer = 0;
  var roundDeadline = 0;
  var advanceTimeout = 0;
  var ROUND_DURATION_SECONDS = 30;
  var activeRoundDurationSeconds = ROUND_DURATION_SECONDS;
  var nextRoundBonusSeconds = 0;
  var displayedStreak = 0;
  var displayedLevel = 0;
  var animationTimers = {};
  var answerOptions = document.getElementById("answer-options");
  var gameButton = document.getElementById("game-button");
  var gameDescription = document.getElementById("game-description");
  var gameFeedback = document.getElementById("game-feedback");
  var roundLabel = document.getElementById("round-label");
  var progressLabel = document.getElementById("progress-label");
  var sampleName = document.getElementById("sample-name");
  var scoreDisplay = document.getElementById("session-score");
  var sessionFinished = false;

  function updatePrismSettings() {
    var angle = Number(prismAngle.value);
    var width = Number(slitWidth.value);
    prismAngleValue.value = angle + "°";
    prismAngleValue.textContent = angle + "°";
    slitWidthValue.value = width + " PX";
    slitWidthValue.textContent = width + " PX";
    spectroscope.setSettings({ prismAngle: angle, slitWidth: width });
    calibrationLabel.textContent = angle === 48 ? "CALIBRATION VERIFIED" : "REFERENCE DRIFT · RETURN TO 48°";
    resolutionValue.textContent = (width * 0.22).toFixed(1) + " NM";
    if (game.getState().active && !game.getState().answered) {
      var selected = answerOptions.querySelector("input:checked");
      if (selected) {
        lockStatus.textContent = "Target armed · tune prism angle and slit for a precise match.";
        lockMatch.textContent = "—%";
        lockIcon.textContent = "◇";
        lockIcon.className = "lock-readout-icon";
      }
    }
  }

  function setLockTarget(element) {
    spectroscope.setTarget(element);
    lockMatch.textContent = "—%";
    lockIcon.textContent = "◇";
    lockIcon.className = "lock-readout-icon";
    lockStatus.textContent = element
      ? element.name.toUpperCase() + " TARGET · " + element.absorption.length + " ABSORPTION MARKERS"
      : "Select an element to reveal its absorption targets.";
  }

  prismAngle.addEventListener("input", updatePrismSettings);
  slitWidth.addEventListener("input", updatePrismSettings);
  spectrumModeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      spectrumModeButtons.forEach(function (modeButton) {
        var selected = modeButton === button;
        modeButton.classList.toggle("is-active", selected);
        modeButton.setAttribute("aria-pressed", String(selected));
      });
      spectroscope.setSettings({ mode: button.getAttribute("data-spectrum-mode") });
    });
  });

  function updateScore(state) {
    var streak = state.streak || 0;
    scoreDisplay.textContent = String(state.score).padStart(2, "0") + " PTS";
    hudScore.textContent = String(state.score).padStart(4, "0");
    hudCombo.textContent = "×" + streak;
    hudCombo.classList.toggle("is-combo", streak >= 2);
    comboMultiplier.textContent = (state.multiplier || 1) + "× MULTIPLIER";
    if (streak > displayedStreak) {
      playAnimation(hudCombo, "is-incrementing", 500);
    }
    displayedStreak = streak;
  }

  function playAnimation(element, className, duration) {
    var key = element.id + ":" + className;
    window.clearTimeout(animationTimers[key]);
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
    animationTimers[key] = window.setTimeout(function () {
      element.classList.remove(className);
      delete animationTimers[key];
    }, duration);
  }

  function showScoreAward(result) {
    scorePop.textContent = "+" + result.award + " · " + result.multiplier + "×";
    playAnimation(scorePop, "is-visible", 900);
    playAnimation(document.querySelector(".game-card"), "is-celebrating", 900);
  }

  function updateProgress(state) {
    var completed = state.round - (state.answered ? 0 : 1);
    completed = Math.max(0, Math.min(state.roundLimit, completed));
    var level = Math.max(1, state.round);
    hudLevel.textContent = String(level).padStart(2, "0");
    if (displayedLevel > 0 && level > displayedLevel) {
      playAnimation(hudLevel, "is-level-up", 650);
    }
    displayedLevel = level;
    progressLabelHud.textContent = completed + " / " + state.roundLimit + " SAMPLES COMPLETE";
    sessionProgress.setAttribute("aria-valuenow", String(completed));
    sessionProgressBar.style.width = (completed / state.roundLimit * 100) + "%";
  }

  function stopRoundTimer() {
    if (roundTimer) {
      window.clearInterval(roundTimer);
      roundTimer = 0;
    }
    roundDeadline = 0;
  }

  function updateTimer() {
    if (!roundDeadline) {
      return;
    }
    var remaining = Math.max(0, roundDeadline - Date.now());
    var seconds = Math.ceil(remaining / 1000);
    timerValue.textContent = "00:" + String(seconds).padStart(2, "0");
    timerBar.style.width = (remaining / (activeRoundDurationSeconds * 1000) * 100) + "%";
    timerStat.classList.toggle("is-low", seconds <= 10 && seconds > 5);
    timerStat.classList.toggle("is-critical", seconds <= 5);
    if (remaining <= 0) {
      stopRoundTimer();
      expireRound();
    }
  }

  function startRoundTimer(bonusSeconds) {
    stopRoundTimer();
    window.clearTimeout(advanceTimeout);
    advanceTimeout = 0;
    activeRoundDurationSeconds = ROUND_DURATION_SECONDS + bonusSeconds;
    roundDeadline = Date.now() + activeRoundDurationSeconds * 1000;
    timerValue.textContent = "00:" + String(activeRoundDurationSeconds).padStart(2, "0");
    timerBar.style.width = "100%";
    timerStat.classList.remove("is-low", "is-critical");
    hudTimeBonus.textContent = bonusSeconds > 0 ? "+" + bonusSeconds + "s" : "";
    hudTimeBonus.setAttribute("aria-label", bonusSeconds > 0 ? bonusSeconds + " bonus seconds added" : "");
    hudTimeBonus.classList.toggle("is-active", bonusSeconds > 0);
    if (bonusSeconds > 0) {
      playAnimation(hudTimeBonus, "is-arriving", 850);
    }
    roundTimer = window.setInterval(updateTimer, 100);
  }

  function advanceRound() {
    var state = game.getState();
    if (!state.active || !state.answered) {
      return;
    }
    var next = game.next();
    if (next.done) {
      showFinished(next.state);
    } else {
      showSample(next.sample, next.state);
    }
  }

  function expireRound() {
    var result = game.timeout();
    if (result.result !== "timed_out") {
      return;
    }
    answerOptions.disabled = true;
    gameButton.disabled = true;
    gameButton.setAttribute("aria-disabled", "true");
    gameFeedback.textContent = "Time’s up — " + result.state.sample.name + " was missed. Moving to the next sample.";
    gameFeedback.className = "game-feedback is-incorrect";
    lockStatus.textContent = "TIME EXPIRED · COMBO RESET";
    lockMatch.textContent = "MISS";
    lockIcon.textContent = "◈";
    lockIcon.className = "lock-readout-icon is-misaligned";
    nextRoundBonusSeconds = 0;
    hudTimeBonus.textContent = "";
    hudTimeBonus.setAttribute("aria-label", "");
    hudTimeBonus.classList.remove("is-active");
    playAnimation(document.querySelector(".game-card"), "is-timeout", 650);
    updateScore(result.state);
    updateProgress(result.state);
    advanceTimeout = window.setTimeout(advanceRound, 1300);
  }

  function showSample(sample, state) {
    stopRoundTimer();
    var bonusSeconds = nextRoundBonusSeconds;
    nextRoundBonusSeconds = 0;
    sampleName.textContent = "Unknown sample " + String(state.round).padStart(2, "0");
    spectroscope.setLines(sample.lines);
    setLockTarget(null);
    roundLabel.textContent = "ROUND " + String(state.round).padStart(2, "0") + " / " + String(state.roundLimit).padStart(2, "0");
    gameDescription.textContent = "Choose an element to reveal its absorption targets. Align them with the emission peaks to open the lock.";
    gameFeedback.textContent = "Compare the line positions, then make your call.";
    gameFeedback.className = "game-feedback";
    progressLabel.textContent = (state.roundLimit - state.round + 1) + (state.roundLimit - state.round === 0 ? " SAMPLE LEFT" : " SAMPLES LEFT");
    answerOptions.disabled = false;
    answerOptions.querySelectorAll("input").forEach(function (input) { input.checked = false; });
    gameButton.querySelector("span:first-child").textContent = "Check identification";
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");
    updateScore(state);
    updateProgress(state);
    startRoundTimer(bonusSeconds);
  }

  function showFinished(state) {
    stopRoundTimer();
    sessionFinished = true;
    sampleName.textContent = "Session complete";
    spectroscope.setLines([]);
    roundLabel.textContent = "COMPLETE";
    gameDescription.textContent = "You’ve read all five samples. Every line tells a story.";
    gameFeedback.textContent = "Field session complete — " + state.score + " points earned.";
    gameFeedback.className = "game-feedback is-correct";
    progressLabel.textContent = state.streak + " STREAK";
    answerOptions.disabled = true;
    setLockTarget(null);
    updateScore(state);
    updateProgress(state);
    timerValue.textContent = "00:00";
    timerBar.style.width = "0%";
    timerStat.classList.remove("is-low", "is-critical");
    hudTimeBonus.textContent = "";
    hudTimeBonus.setAttribute("aria-label", "");
    hudTimeBonus.classList.remove("is-active");
    gameButton.querySelector("span:first-child").textContent = "Run it again";
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");
  }

  function revealResult(result, analysis) {
    var state = result.state;
    lockMatch.textContent = analysis.confidence + "%";

    if (result.result === "misaligned") {
      gameFeedback.textContent = "Correct element, but the lock is not aligned yet — " +
        analysis.matched + " of " + analysis.expected + " target lines match at " + analysis.confidence +
        "% confidence; at least " + analysis.threshold + "% is needed. Retune the prism or narrow the slit.";
      gameFeedback.className = "game-feedback is-incorrect";
      lockStatus.textContent = "LOCK MISALIGNED · " + analysis.matched + "/" + analysis.expected +
        " TARGETS · NEED " + analysis.threshold + "%+";
      lockIcon.textContent = "◈";
      lockIcon.className = "lock-readout-icon is-misaligned";
      return;
    }

    stopRoundTimer();
    updateScore(state);
    updateProgress(state);
    answerOptions.disabled = true;
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");

    if (result.result === "correct") {
      showScoreAward(result);
      nextRoundBonusSeconds = state.round < state.roundLimit ? result.timeBonus : 0;
      hudTimeBonus.textContent = nextRoundBonusSeconds > 0 ? "+" + nextRoundBonusSeconds + "s" : "";
      hudTimeBonus.setAttribute("aria-label", nextRoundBonusSeconds > 0
        ? nextRoundBonusSeconds + " bonus seconds awarded for the next sample"
        : "");
      hudTimeBonus.classList.toggle("is-active", nextRoundBonusSeconds > 0);
      var streakMessage = state.streak >= 2 ? " Combo ×" + state.streak + "!" : "";
      var bonusMessage = nextRoundBonusSeconds > 0 ? " +" + nextRoundBonusSeconds + "s on the next sample." : "";
      lockStatus.textContent = "ELEMENT LOCK OPEN · " + analysis.matched + "/" + analysis.expected + " LINES ALIGNED";
      lockIcon.textContent = "◆";
      lockIcon.className = "lock-readout-icon is-open";
      gameFeedback.textContent = "Correct — " + state.sample.name + " at " +
        state.sample.lines.map(function (line) { return Math.round(line.wavelength); }).join(", ") + " nm. +" +
        result.award + " points at " + result.multiplier + "×." + streakMessage + bonusMessage;
      gameFeedback.className = "game-feedback is-correct";
      gameButton.querySelector("span:first-child").textContent =
        state.round === state.roundLimit ? "See session results" : "Next sample";
      return;
    }

    lockStatus.textContent = "LOCK REJECTED · " + analysis.matched + "/" + analysis.expected + " TARGET LINES MATCH";
    lockIcon.textContent = "×";
    lockIcon.className = "lock-readout-icon is-misaligned";
    nextRoundBonusSeconds = 0;
    hudTimeBonus.textContent = "";
    hudTimeBonus.setAttribute("aria-label", "");
    hudTimeBonus.classList.remove("is-active");
    playAnimation(document.querySelector(".game-card"), "is-shaking", 430);
    gameFeedback.textContent = "Not quite. This fingerprint belongs to " + state.sample.name + ".";
    gameFeedback.className = "game-feedback is-incorrect";
    gameButton.querySelector("span:first-child").textContent =
      state.round === state.roundLimit ? "See session results" : "Next sample";
  }

  gameButton.addEventListener("click", function () {
    if (sessionFinished) {
      sessionFinished = false;
      nextRoundBonusSeconds = 0;
      updateScore({ score: 0 });
      showSample(game.start(), game.getState());
      return;
    }

    var state = game.getState();
    if (!state.active) {
      nextRoundBonusSeconds = 0;
      showSample(game.start(), game.getState());
      updateScore(game.getState());
      return;
    }

    if (state.answered) {
      advanceRound();
      return;
    }

    var selected = answerOptions.querySelector("input:checked");
    if (!selected) {
      gameFeedback.textContent = "Choose an element before checking your identification.";
      gameFeedback.className = "game-feedback is-incorrect";
      return;
    }

    var target = elements.find(function (element) { return element.name === selected.value; });
    var analysis = spectroscope.analyze(target);
    revealResult(game.submit(selected.value, analysis.resolved), analysis);
  });

  answerOptions.addEventListener("change", function () {
    if (game.getState().active && !game.getState().answered) {
      var selected = answerOptions.querySelector("input:checked");
      var target = elements.find(function (element) { return element.name === (selected && selected.value); });
      setLockTarget(target || null);
      gameFeedback.textContent = "Ready to check your identification.";
      gameFeedback.className = "game-feedback";
    }
  });
})();
