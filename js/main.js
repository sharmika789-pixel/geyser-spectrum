(function () {
  "use strict";

  var elements = window.SpectrumElements;
  var geothermalWorld = window.GeothermalWorld.create(document.getElementById("world-canvas"));
  var game = window.SpectrumGame.create(elements, 5);
  var spectroscope = window.Spectroscope.create(document.getElementById("spectrum-canvas"));
  var LEVEL_CONFIGS = {
    1: {
      roundLimit: 5,
      correctToWin: 3,
      missLimit: 3,
      basePoints: 100,
      pressureCycle: 18000
    },
    2: {
      roundLimit: 6,
      correctToWin: 4,
      missLimit: 3,
      basePoints: 150,
      pressureCycle: 12000
    }
  };
  var LEVEL_PROGRESS_KEY = "geyser-spectrum-highest-unlocked-level";
  var currentLevel = 1;
  var highestUnlockedLevel = 1;
  var gameMode = "beginner";
  var BEGINNER_DURATION_SECONDS = 90;
  var CHALLENGE_DURATION_SECONDS = 30;
  var SPLIT_LANE_DURATION_SECONDS = 60;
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
  var timerLabel = document.getElementById("timer-label");
  var timerStat = document.querySelector(".timer-stat");
  var gameCard = document.querySelector(".game-card");
  var gameModeTitle = document.getElementById("game-mode-title");
  var gameModeButtons = document.querySelectorAll("[data-game-mode]");
  var gameModeNote = document.getElementById("game-mode-note");
  var gameModeMeta = document.getElementById("game-mode-meta");
  var gamePlay = document.getElementById("game-play");
  var levelSelectButtons = document.querySelectorAll("[data-level-select]");
  var levelObjectiveTitle = document.getElementById("level-objective-title");
  var levelObjectiveText = document.getElementById("level-objective-text");
  var levelScoringNote = document.getElementById("level-scoring-note");
  var levelThreeStatus = document.getElementById("level-three-status");
  var levelThreeAccess = document.getElementById("level-three-access");
  var progressSaveStatus = document.getElementById("progress-save-status");
  var laneLocks = document.getElementById("lane-locks");
  var laneLockCards = [
    document.getElementById("lane-lock-one"),
    document.getElementById("lane-lock-two")
  ];
  var laneLockStates = [
    document.getElementById("lane-one-state"),
    document.getElementById("lane-two-state")
  ];
  var laneLockCounts = [
    document.getElementById("lane-one-count"),
    document.getElementById("lane-two-count")
  ];
  var laneSyncStatus = document.getElementById("lane-sync-status");
  var levelResultScreen = document.getElementById("level-result-screen");
  var levelResultKicker = document.getElementById("level-result-kicker");
  var levelResultSymbol = document.getElementById("level-result-symbol");
  var levelResultTitle = document.getElementById("level-result-title");
  var levelResultCopy = document.getElementById("level-result-copy");
  var levelUnlockNotice = document.getElementById("level-unlock-notice");
  var levelUnlockKicker = document.getElementById("level-unlock-kicker");
  var levelUnlockTitle = document.getElementById("level-unlock-title");
  var levelReward = document.getElementById("level-reward");
  var levelRewardName = document.getElementById("level-reward-name");
  var restartLevelButton = document.getElementById("restart-level-button");
  var continueLevelButton = document.getElementById("continue-level-button");
  var hudScore = document.getElementById("hud-score");
  var hudCombo = document.getElementById("hud-combo");
  var hudLevel = document.getElementById("hud-level");
  var hudLevelTotal = document.getElementById("hud-level-total");
  var comboMultiplier = document.getElementById("combo-multiplier");
  var scorePop = document.getElementById("score-pop");
  var hudTimeBonus = document.getElementById("hud-time-bonus");
  var missCounter = document.getElementById("miss-counter");
  var progressLabelHud = document.getElementById("hud-progress-label");
  var sessionProgress = document.getElementById("session-progress");
  var sessionProgressBar = document.getElementById("session-progress-bar");
  var roundTimer = 0;
  var roundDeadline = 0;
  var advanceTimeout = 0;
  var ROUND_DURATION_SECONDS = BEGINNER_DURATION_SECONDS;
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

  function formatDuration(totalSeconds) {
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function loadLevelProgress() {
    try {
      var savedLevel = window.localStorage.getItem(LEVEL_PROGRESS_KEY);
      if (savedLevel === null) {
        return;
      }
      var parsedLevel = Number(savedLevel);
      if (parsedLevel === 1 || parsedLevel === 2 || parsedLevel === 3) {
        highestUnlockedLevel = parsedLevel;
      } else {
        progressSaveStatus.textContent = "Saved level progress was invalid; this session starts at Level 1.";
        console.warn("Ignoring invalid saved Geyser Spectrum level progress:", savedLevel);
      }
    } catch (error) {
      progressSaveStatus.textContent = "Level unlocks could not be loaded and will last only this visit.";
      console.error("Unable to load Geyser Spectrum level progress.", error);
    }
  }

  function saveHighestUnlockedLevel(level) {
    highestUnlockedLevel = Math.max(highestUnlockedLevel, level);
    updateLevelSelection();
    try {
      window.localStorage.setItem(LEVEL_PROGRESS_KEY, String(highestUnlockedLevel));
    } catch (error) {
      progressSaveStatus.textContent = "Level unlocked for this visit, but browser storage could not save it.";
      console.error("Unable to save Geyser Spectrum level progress.", error);
    }
  }

  function updateLevelSelection() {
    levelSelectButtons.forEach(function (button) {
      var level = Number(button.getAttribute("data-level-select"));
      var unlocked = level <= highestUnlockedLevel;
      var selected = level === currentLevel;
      button.disabled = !unlocked || game.getState().active;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.querySelector("[data-level-access]").textContent = !unlocked
        ? "LOCKED"
        : selected ? "SELECTED" : "UNLOCKED";
    });
    var levelThreeUnlocked = highestUnlockedLevel >= 3;
    levelThreeStatus.classList.toggle("is-unlocked", levelThreeUnlocked);
    levelThreeStatus.setAttribute("aria-label", levelThreeUnlocked
      ? "Level 3 unlocked; gameplay coming soon"
      : "Level 3 locked");
    levelThreeAccess.textContent = levelThreeUnlocked ? "UNLOCKED · SOON" : "LOCKED";
  }

  function updateLevelPresentation() {
    var config = LEVEL_CONFIGS[currentLevel];
    geothermalWorld.setPressureCycle(config.pressureCycle);
    hudLevelTotal.textContent = "OF " + String(config.roundLimit).padStart(2, "0");
    sessionProgress.setAttribute("aria-valuemax", String(config.roundLimit));
    progressLabel.textContent = config.roundLimit + " SAMPLES";
    updateLevelObjectives(game.getState());
    updateLevelSelection();
  }

  function updateModeControls() {
    var disabled = game.getState().active;
    gameModeButtons.forEach(function (button) {
      button.disabled = disabled;
    });
    updateLevelSelection();
  }

  function updateGameModePresentation() {
    var beginner = gameMode === "beginner";
    var splitLane = gameMode === "split-lane";
    ROUND_DURATION_SECONDS = beginner
      ? BEGINNER_DURATION_SECONDS
      : splitLane ? SPLIT_LANE_DURATION_SECONDS : CHALLENGE_DURATION_SECONDS;
    gameCard.classList.toggle("is-beginner", beginner);
    gameCard.classList.toggle("is-split-lane", splitLane);
    laneLocks.hidden = !splitLane;
    geothermalWorld.setEnvironment(splitLane ? "split-lane" : "basin");
    gameModeTitle.textContent = beginner
      ? "GUIDED BEGINNER"
      : splitLane ? "SPLIT-LANE RUN" : "FIELD CHALLENGE";
    gameModeNote.textContent = beginner
      ? "ONE BRIGHT TARGET · 90 SECONDS PER SAMPLE"
      : splitLane
        ? "TWO FULL PATTERNS · SYNC COMBOS · 60 SECONDS"
        : "FULL SPECTRUM LOCK · 30 SECONDS PER SAMPLE";
    timerLabel.textContent = "TIME / " + ROUND_DURATION_SECONDS + "S";
    timerValue.setAttribute("aria-label", ROUND_DURATION_SECONDS + "-second per-sample countdown");
    gameModeMeta.textContent = beginner
      ? "GUIDED · TAKE YOUR TIME"
      : splitLane ? "SYNC COMBOS · BONUS TIME" : "CHALLENGE · 30S LIMIT";
    gameModeButtons.forEach(function (button) {
      var selected = button.getAttribute("data-game-mode") === gameMode;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    if (!game.getState().active) {
      timerValue.textContent = formatDuration(ROUND_DURATION_SECONDS);
      timerBar.style.width = "100%";
    }
    if (!sessionFinished) {
      gameDescription.textContent = beginner
        ? "Practice at your own pace: identify the sample, then align one bright target to open its simple lock."
        : splitLane
          ? "Follow the twin steam lanes. Identify the sample, then align its full absorption pattern in each lane."
          : "Compare the full emission pattern, choose an element, and align every absorption target before time runs out.";
      gameFeedback.textContent = beginner
        ? "Start when you’re ready. There’s no rush."
        : splitLane
          ? "A gentler 60-second countdown gives you time to read both lanes."
          : "Start a 30-second field challenge when you’re ready.";
      gameButton.querySelector("span:first-child").textContent = currentLevel > 1
        ? "Begin Level " + currentLevel
        : beginner ? "Begin guided practice" : splitLane ? "Enter split lanes" : "Begin field session";
    }
    updateSplitLaneReadouts(null);
    updateLevelPresentation();
    updateModeControls();
  }

  function splitAbsorptionLanes(absorption) {
    var orderedLines = absorption.slice().sort(function (first, second) {
      return first.wavelength - second.wavelength;
    });
    var lanes = [[], []];
    orderedLines.forEach(function (line, index) {
      lanes[index % 2].push(line);
    });
    return lanes;
  }

  function analyzeSplitLanes(element) {
    var lanes = splitAbsorptionLanes(element.absorption);
    return lanes.map(function (targetLines) {
      return spectroscope.analyze(element, { targetLines: targetLines });
    });
  }

  function updateSplitLaneReadouts(element, analyses) {
    if (gameMode !== "split-lane") {
      return;
    }
    if (!element || !Array.isArray(element.absorption) || element.absorption.length === 0) {
      laneLockCards.forEach(function (card, index) {
        card.classList.remove("is-matched");
        laneLockStates[index].textContent = "WAITING";
        laneLockCounts[index].textContent = "— / — LINES";
      });
      laneSyncStatus.textContent = "Match both independent patterns to synchronize the lock.";
      return;
    }

    var laneResults = analyses || analyzeSplitLanes(element);
    laneLockCards.forEach(function (card, index) {
      var result = laneResults[index];
      card.classList.toggle("is-matched", result.resolved);
      laneLockStates[index].textContent = result.resolved ? "MATCHED" : "ALIGN PEAKS";
      laneLockCounts[index].textContent = result.matched + " / " + result.expected + " LINES";
    });
    var synchronized = laneResults.every(function (result) { return result.resolved; });
    laneSyncStatus.textContent = synchronized
      ? "BOTH LANES MATCH · SYNCHRONIZED UNLOCK READY"
      : "Match both independent patterns to synchronize the lock.";
    if (game.getState().active && !game.getState().answered) {
      gameButton.querySelector("span:first-child").textContent =
        synchronized ? "Synchronize lanes" : "Check identification";
    }
  }

  function displayTargetForMode(element) {
    if (!element || gameMode === "challenge" || !Array.isArray(element.absorption) || element.absorption.length === 0) {
      return element;
    }
    if (gameMode === "split-lane") {
      var lanes = splitAbsorptionLanes(element.absorption);
      var laneTargets = [];
      lanes.forEach(function (targetLines, laneIndex) {
        targetLines.forEach(function (line) {
          laneTargets.push({
            wavelength: line.wavelength,
            intensity: line.intensity,
            lane: laneIndex
          });
        });
      });
      return { name: element.name, absorption: laneTargets, lanes: lanes };
    }
    var strongestTarget = element.absorption.reduce(function (strongest, line) {
      return line.intensity > strongest.intensity ? line : strongest;
    });
    return {
      name: element.name,
      absorption: [strongestTarget]
    };
  }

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
        lockStatus.textContent = gameMode === "beginner"
          ? "One target active · align it with the brightest emission line."
          : gameMode === "split-lane"
            ? "Full patterns active · check each lane alignment."
            : "Target armed · tune prism angle and slit for a precise match.";
        lockMatch.textContent = "—%";
        lockIcon.textContent = "◇";
        lockIcon.className = "lock-readout-icon";
        if (gameMode === "split-lane") {
          updateSplitLaneReadouts(elements.find(function (element) {
            return element.name === selected.value;
          }));
        }
      }
    }
  }

  function setLockTarget(element) {
    var target = displayTargetForMode(element);
    spectroscope.setTarget(target);
    lockMatch.textContent = "—%";
    lockIcon.textContent = "◇";
    lockIcon.className = "lock-readout-icon";
    lockStatus.textContent = element
      ? gameMode === "beginner"
        ? "SINGLE TARGET · ALIGN WITH THE BRIGHTEST LINE."
        : gameMode === "split-lane"
          ? "FULL PATTERN · ALIGN EACH LANE INDEPENDENTLY."
          : element.name.toUpperCase() + " TARGET · " + element.absorption.length + " ABSORPTION MARKERS"
      : "Select an element to reveal its absorption targets.";
    updateSplitLaneReadouts(element);
  }

  gameModeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (game.getState().active) {
        return;
      }
      gameMode = button.getAttribute("data-game-mode");
      updateGameModePresentation();
    });
  });

  levelSelectButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var level = Number(button.getAttribute("data-level-select"));
      if (game.getState().active || level > highestUnlockedLevel || !LEVEL_CONFIGS[level]) {
        return;
      }
      currentLevel = level;
      updateGameModePresentation();
    });
  });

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
    sessionProgress.setAttribute("aria-valuemax", String(state.roundLimit));
    sessionProgressBar.style.width = (completed / state.roundLimit * 100) + "%";
    hudLevelTotal.textContent = "OF " + String(state.roundLimit).padStart(2, "0");
  }

  function updateLevelObjectives(state) {
    var config = LEVEL_CONFIGS[currentLevel];
    var missesAllowed = config.missLimit - 1;
    levelObjectiveTitle.textContent = "LEVEL " + currentLevel + " OBJECTIVE";
    levelObjectiveText.textContent = "Finish " + config.roundLimit + " samples with " +
      config.correctToWin + "+ locks open";
    levelScoringNote.textContent = currentLevel === 1
      ? config.basePoints + " PTS / LOCK · COMBO MULTIPLIERS · 3 MISSES ENDS RUN"
      : config.basePoints + " PTS / LOCK · COMBO MULTIPLIERS · " + missesAllowed + " MISSES ALLOWED";
    missCounter.textContent = currentLevel === 1
      ? state.misses + " / " + state.missLimit + " MISSES"
      : Math.min(state.misses, missesAllowed) + " / " + missesAllowed + " MISSES ALLOWED";
    missCounter.classList.toggle("is-warning", state.misses >= state.missLimit - 1);
  }

  function updateSamplesRemaining(state) {
    var remaining = state.roundLimit - state.round + (state.answered ? 0 : 1);
    progressLabel.textContent = remaining + (remaining === 1 ? " SAMPLE LEFT" : " SAMPLES LEFT");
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
    timerValue.textContent = formatDuration(seconds);
    timerBar.style.width = (remaining / (activeRoundDurationSeconds * 1000) * 100) + "%";
    if (gameMode === "beginner") {
      timerStat.classList.remove("is-low", "is-critical");
    } else if (gameMode === "split-lane") {
      timerStat.classList.toggle("is-low", seconds <= 20 && seconds > 10);
      timerStat.classList.toggle("is-critical", seconds <= 10);
    } else {
      timerStat.classList.toggle("is-low", seconds <= 10 && seconds > 5);
      timerStat.classList.toggle("is-critical", seconds <= 5);
    }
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
    timerValue.textContent = formatDuration(activeRoundDurationSeconds);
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
    if (result.lost) {
      showLevelResult(false, result.state);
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
    updateLevelObjectives(result.state);
    updateSamplesRemaining(result.state);
    advanceTimeout = window.setTimeout(advanceRound, 1300);
  }

  function showSample(sample, state) {
    stopRoundTimer();
    var bonusSeconds = nextRoundBonusSeconds;
    nextRoundBonusSeconds = 0;
    sampleName.textContent = "Unknown sample " + String(state.round).padStart(2, "0");
    spectroscope.setLines(sample.lines);
    setLockTarget(null);
    updateModeControls();
    roundLabel.textContent = "ROUND " + String(state.round).padStart(2, "0") + " / " + String(state.roundLimit).padStart(2, "0");
    gameDescription.textContent = gameMode === "beginner"
      ? "Step 1: compare the brightest emission line with the element choices. Then align the single target."
      : gameMode === "split-lane"
        ? "Choose the element and align its complete absorption pattern independently in each lane."
        : "Choose an element to reveal its absorption targets. Align them with the emission peaks to open the lock.";
    gameFeedback.textContent = gameMode === "beginner"
      ? "Take your time. The brightest line is your first clue."
      : gameMode === "split-lane"
        ? "Watch the steam drift. Both lanes must match together to synchronize the lock."
        : "Compare the line positions, then make your call.";
    gameFeedback.className = "game-feedback";
    updateSamplesRemaining(state);
    answerOptions.disabled = false;
    answerOptions.querySelectorAll("input").forEach(function (input) { input.checked = false; });
    gameButton.querySelector("span:first-child").textContent = "Check identification";
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");
    updateScore(state);
    updateProgress(state);
    updateLevelObjectives(state);
    startRoundTimer(bonusSeconds);
  }

  function rewardForScore(score) {
    if (score >= 800) {
      return "GOLD · PRISM MASTER";
    }
    if (score >= 500) {
      return "SILVER · SPECTRUM SCOUT";
    }
    return "BRONZE · FIELD OBSERVER";
  }

  function showLevelResult(won, state) {
    stopRoundTimer();
    window.clearTimeout(advanceTimeout);
    advanceTimeout = 0;
    sessionFinished = true;
    nextRoundBonusSeconds = 0;
    sampleName.textContent = won ? "Level " + currentLevel + " complete" : "Level " + currentLevel + " ended";
    spectroscope.setLines([]);
    roundLabel.textContent = won ? "LEVEL " + currentLevel + " COMPLETE" : "LEVEL " + currentLevel + " LOST";
    answerOptions.disabled = true;
    setLockTarget(null);
    updateScore(state);
    updateProgress(state);
    updateLevelObjectives(state);
    progressLabel.textContent = state.correct + " LOCKS OPEN";
    timerValue.textContent = "00:00";
    timerBar.style.width = "0%";
    timerStat.classList.remove("is-low", "is-critical");
    hudTimeBonus.textContent = "";
    hudTimeBonus.setAttribute("aria-label", "");
    hudTimeBonus.classList.remove("is-active");
    gameButton.querySelector("span:first-child").textContent = "Run it again";
    gameButton.disabled = true;
    gamePlay.inert = true;
    gamePlay.setAttribute("aria-hidden", "true");

    if (won && currentLevel < 3) {
      saveHighestUnlockedLevel(currentLevel + 1);
    }
    var unlockNextLevel = won && currentLevel < 3;
    var levelTwoVictory = won && currentLevel === 2;
    levelResultScreen.className = "level-result-screen " + (won ? "is-win" : "is-loss") +
      (currentLevel === 2 ? " is-level-two" : "");
    levelResultKicker.textContent = won
      ? "LEVEL " + currentLevel + " COMPLETE"
      : "LEVEL " + currentLevel + " / FIELD CLOSED";
    levelResultSymbol.textContent = won ? "✦" : "×";
    levelResultTitle.textContent = won
      ? currentLevel === 2 ? "Pressure mastered." : "The spectrum is yours."
      : "The signal faded.";
    levelResultCopy.textContent = won
      ? "You opened " + state.correct + " of " + state.roundLimit + " elemental locks and earned " +
        state.score + " points."
      : "You opened " + state.correct + " locks; " + state.correctToWin +
        " were needed. Your score was " + state.score + " points. Adjust your approach and try again.";
    levelUnlockNotice.hidden = !unlockNextLevel;
    levelUnlockKicker.textContent = levelTwoVictory ? "NEXT EXPEDITION OPEN" : "PRESSURE RUN UNLOCKED";
    levelUnlockTitle.textContent = levelTwoVictory
      ? "LEVEL 3 UNLOCKED · GAMEPLAY COMING SOON"
      : "LEVEL 2 · 12-SECOND GEYSER CYCLES";
    continueLevelButton.hidden = !won || currentLevel !== 1;
    continueLevelButton.querySelector("span:first-child").textContent = "Begin Level 2";
    levelReward.hidden = !won;
    levelRewardName.textContent = won ? rewardForScore(state.score) : "";
    restartLevelButton.querySelector("span:first-child").textContent = "Restart Level " + currentLevel;
    levelResultScreen.hidden = false;
    updateModeControls();
    (continueLevelButton.hidden ? restartLevelButton : continueLevelButton).focus();
  }

  function showFinished(state) {
    showLevelResult(state.correct >= state.correctToWin && state.misses < state.missLimit, state);
  }

  function restartLevel() {
    stopRoundTimer();
    window.clearTimeout(advanceTimeout);
    advanceTimeout = 0;
    Object.keys(animationTimers).forEach(function (key) {
      window.clearTimeout(animationTimers[key]);
    });
    animationTimers = {};
    [scorePop, hudCombo, hudLevel, hudTimeBonus, gameCard, lockIcon].forEach(function (element) {
      element.classList.remove(
        "is-visible", "is-celebrating", "is-incrementing", "is-combo",
        "is-level-up", "is-arriving", "is-open", "is-shaking", "is-timeout"
      );
    });
    scorePop.textContent = "";
    sessionFinished = false;
    displayedStreak = 0;
    displayedLevel = 0;
    nextRoundBonusSeconds = 0;
    levelResultScreen.hidden = true;
    levelResultScreen.classList.remove("is-win", "is-loss", "is-level-two");
    levelUnlockNotice.hidden = true;
    continueLevelButton.hidden = true;
    gamePlay.inert = false;
    gamePlay.removeAttribute("aria-hidden");
    var sample = game.start(LEVEL_CONFIGS[currentLevel]);
    showSample(sample, game.getState());
    gameButton.focus();
  }

  function revealResult(result, analysis) {
    var state = result.state;
    lockMatch.textContent = analysis.confidence + "%";

    if (result.result === "misaligned") {
      if (gameMode === "beginner") {
        gameFeedback.textContent = "Almost. Align the one diamond target with the brightest emission line, then check again. A precise lock uses a 48° prism angle and a narrow slit.";
        gameFeedback.className = "game-feedback is-incorrect";
        lockStatus.textContent = "SINGLE TARGET MISALIGNED · TRY AGAIN";
        lockIcon.textContent = "◈";
        lockIcon.className = "lock-readout-icon is-misaligned";
        return;
      }
      if (gameMode === "split-lane") {
        gameFeedback.textContent = "Correct element, but both lane patterns must align — " +
          analysis.matched + " of " + analysis.expected + " match at " + analysis.confidence +
          "% confidence. Check each lane, then tune the prism or narrow the slit.";
        gameFeedback.className = "game-feedback is-incorrect";
        lockStatus.textContent = "TWIN TARGETS MISALIGNED · " + analysis.matched + "/" +
          analysis.expected + " · NEED " + analysis.threshold + "%+";
        lockIcon.textContent = "◈";
        lockIcon.className = "lock-readout-icon is-misaligned";
        return;
      }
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

    if (result.result === "try_again") {
      gameFeedback.textContent = "Not quite. Try another element; Beginner practice has no penalty and your time is unchanged.";
      gameFeedback.className = "game-feedback";
      lockStatus.textContent = "TRY ANOTHER ELEMENT · NO PENALTY";
      lockIcon.textContent = "◇";
      lockIcon.className = "lock-readout-icon";
      return;
    }

    if (result.lost) {
      showLevelResult(false, state);
      return;
    }

    stopRoundTimer();
    updateScore(state);
    updateProgress(state);
    updateLevelObjectives(state);
    updateSamplesRemaining(state);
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
      if (gameMode === "beginner") {
        lockStatus.textContent = "SINGLE-TARGET LOCK OPEN · 1/1 LINE ALIGNED";
      } else if (gameMode === "split-lane") {
        lockStatus.textContent = "DUAL PATTERN LOCKS SYNCHRONIZED · " +
          analysis.matched + "/" + analysis.expected + " LINES ALIGNED";
      }
      lockIcon.textContent = "◆";
      lockIcon.className = "lock-readout-icon is-open";
      if (gameMode === "beginner") {
        var strongestLine = state.sample.lines.reduce(function (strongest, line) {
          return line.intensity > strongest.intensity ? line : strongest;
        });
        gameFeedback.textContent = "Correct — you aligned " + state.sample.name + "'s strongest line at " +
          Math.round(strongestLine.wavelength) + " nm. +" + result.award + " points at " +
          result.multiplier + "×." + streakMessage + bonusMessage;
      } else if (gameMode === "split-lane") {
        gameFeedback.textContent = "Correct — both full patterns synchronized. +" + result.award +
          " points at " + result.multiplier + "×." +
          (state.streak >= 2 ? " Sync combo ×" + state.streak + "!" : "") + bonusMessage;
      } else {
        gameFeedback.textContent = "Correct — " + state.sample.name + " at " +
          state.sample.lines.map(function (line) { return Math.round(line.wavelength); }).join(", ") +
          " nm. +" + result.award + " points at " + result.multiplier + "×." + streakMessage + bonusMessage;
      }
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
      restartLevel();
      return;
    }

    var state = game.getState();
    if (!state.active) {
      nextRoundBonusSeconds = 0;
      showSample(game.start(LEVEL_CONFIGS[currentLevel]), game.getState());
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
    var analysis;
    if (gameMode === "split-lane") {
      var laneAnalyses = analyzeSplitLanes(target);
      updateSplitLaneReadouts(target, laneAnalyses);
      var expectedTargets = laneAnalyses.reduce(function (total, lane) {
        return total + lane.expected;
      }, 0);
      var matchedTargets = laneAnalyses.reduce(function (total, lane) {
        return total + lane.matched;
      }, 0);
      var weightedConfidence = laneAnalyses.reduce(function (total, lane) {
        return total + lane.confidence * lane.expected;
      }, 0);
      analysis = {
        matched: matchedTargets,
        expected: expectedTargets,
        confidence: expectedTargets ? Math.round(weightedConfidence / expectedTargets) : 0,
        threshold: laneAnalyses[0].threshold,
        resolved: laneAnalyses.every(function (lane) { return lane.resolved; })
      };
    } else {
      analysis = spectroscope.analyze(target, { singleTarget: gameMode === "beginner" });
    }
    revealResult(game.submit(selected.value, analysis.resolved, {
      allowRetry: gameMode === "beginner"
    }), analysis);
  });

  answerOptions.addEventListener("change", function () {
    if (game.getState().active && !game.getState().answered) {
      var selected = answerOptions.querySelector("input:checked");
      var target = elements.find(function (element) { return element.name === (selected && selected.value); });
      setLockTarget(target || null);
      gameFeedback.textContent = gameMode === "beginner"
        ? "Step 2: align the single target with the brightest line, then check."
        : gameMode === "split-lane"
          ? "Match both complete lane patterns, then check for a synchronized unlock."
        : "Ready to check your identification.";
      gameFeedback.className = "game-feedback";
    }
  });

  restartLevelButton.addEventListener("click", restartLevel);
  continueLevelButton.addEventListener("click", function () {
    if (currentLevel !== 1 || highestUnlockedLevel < 2) {
      return;
    }
    currentLevel = 2;
    updateGameModePresentation();
    restartLevel();
  });
  loadLevelProgress();
  updateGameModePresentation();
})();
