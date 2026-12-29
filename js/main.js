(function () {
  "use strict";

  var elements = window.SpectrumElements;
  var geothermalWorld = window.GeothermalWorld.create(document.getElementById("world-canvas"));
  var game = window.SpectrumGame.create(elements, 5);
  var spectroscope = window.Spectroscope.create(document.getElementById("spectrum-canvas"));
  var audio = window.GeyserAudio.create(
    document.getElementById("sound-toggle"),
    document.getElementById("sound-volume"),
    document.getElementById("sound-volume-value"),
    document.getElementById("sound-status")
  );
  var appShell = document.querySelector(".app-shell");
  var menuOverlay = document.getElementById("menu-overlay");
  var menuDialog = document.getElementById("menu-dialog");
  var menuViews = document.querySelectorAll("[data-menu-view]");
  var menuOpenButton = document.getElementById("menu-open-button");
  var settingsOpenButton = document.getElementById("settings-open-button");
  var pauseGameButton = document.getElementById("pause-game-button");
  var menuResumeButton = document.getElementById("menu-resume-button");
  var menuStartLabels = document.querySelectorAll("[data-menu-start-label]");
  var menuProgressNote = document.getElementById("menu-progress-note");
  var menuModeNote = document.getElementById("menu-mode-note");
  var menuGameModeButtons = document.querySelectorAll("[data-menu-game-mode]");
  var menuPauseCopy = document.getElementById("menu-pause-copy");
  var pausePrimaryButton = document.querySelector(
    '[data-menu-view="pause"] [data-menu-action="resume"]'
  );
  var menuIsOpen = false;
  var currentMenuScreen = "main";
  var previousMenuScreen = "main";
  var menuReturnFocus = null;
  var menuCloseTimer = 0;
  var LEVEL_CONFIGS = {
    1: {
      roundLimit: 5,
      correctToWin: 3,
      missLimit: 3,
      basePoints: 100,
      comboToWin: 1,
      pressureCycle: 18000,
      elementNames: ["Hydrogen", "Helium", "Neon"]
    },
    2: {
      roundLimit: 6,
      correctToWin: 4,
      missLimit: 3,
      basePoints: 150,
      comboToWin: 1,
      pressureCycle: 12000,
      elementNames: ["Hydrogen", "Helium", "Neon"]
    },
    3: {
      roundLimit: 8,
      correctToWin: 5,
      missLimit: 3,
      basePoints: 200,
      comboToWin: 3,
      minimumConfidence: 90,
      pressureCycle: 9000,
      durations: {
        beginner: 45,
        challenge: 24,
        "split-lane": 35
      },
      elementNames: elements.map(function (element) { return element.name; })
    },
    4: {
      roundLimit: 10,
      correctToWin: 7,
      missLimit: 3,
      basePoints: 250,
      comboToWin: 4,
      minimumConfidence: 95,
      pressureCycle: 4200,
      durations: {
        beginner: 35,
        challenge: 18,
        "split-lane": 24
      },
      elementNames: elements.map(function (element) { return element.name; })
    }
  };
  var LEVEL_PROGRESS_KEY = "geyser-spectrum-highest-unlocked-level";
  var currentLevel = 1;
  var highestUnlockedLevel = 1;
  var gameMode = "beginner";
  var BEGINNER_DURATION_SECONDS = 90;
  var CHALLENGE_DURATION_SECONDS = 30;
  var SPLIT_LANE_DURATION_SECONDS = 60;
  var SPLIT_LANE_MATCH_TOLERANCE_NM = 1.67;
  var prismAngle = document.getElementById("prism-angle");
  var prismAngleValue = document.getElementById("prism-angle-value");
  var lightAngleControl = document.getElementById("light-angle-control");
  var lightAngle = document.getElementById("incident-angle");
  var lightAngleValue = document.getElementById("incident-angle-value");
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
  var levelFourStatus = document.getElementById("level-four-status");
  var levelFourAccess = document.getElementById("level-four-access");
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
  var puzzleStages = document.getElementById("puzzle-stages");
  var puzzleStageItems = document.querySelectorAll("[data-puzzle-step]");
  var levelResultScreen = document.getElementById("level-result-screen");
  var finaleSequence = document.getElementById("finale-sequence");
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
  var advanceDeadline = 0;
  var pausedRoundRemainingMs = 0;
  var pausedAdvanceRemainingMs = 0;
  var expeditionPaused = false;
  var pausedRunLevel = 1;
  var pausedLevelChanged = false;
  var ROUND_DURATION_SECONDS = BEGINNER_DURATION_SECONDS;
  var activeRoundDurationSeconds = ROUND_DURATION_SECONDS;
  var nextRoundBonusSeconds = 0;
  var displayedStreak = 0;
  var displayedLevel = 0;
  var animationTimers = {};
  var answerOptions = document.getElementById("answer-options");
  var answerLegend = document.getElementById("answer-legend");
  var gameButton = document.getElementById("game-button");
  var gameDescription = document.getElementById("game-description");
  var gameFeedback = document.getElementById("game-feedback");
  var roundLabel = document.getElementById("round-label");
  var progressLabel = document.getElementById("progress-label");
  var sampleName = document.getElementById("sample-name");
  var scoreDisplay = document.getElementById("session-score");
  var sessionFinished = false;
  var puzzleStep = 1;

  function formatDuration(totalSeconds) {
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function updateMenuControls() {
    var state = game.getState();
    var levelName = currentLevel === 4 ? "Caldera Convergence" : "Level " + currentLevel;
    menuStartLabels.forEach(function (label) {
      label.textContent = "Begin " + levelName;
    });
    var instructionStartLabel = document.querySelector(
      '[data-menu-view="instructions"] [data-menu-start-label]'
    );
    var instructionStart = instructionStartLabel.closest("button");
    var canResume = state.active && expeditionPaused && !pausedLevelChanged;
    instructionStart.setAttribute("data-menu-action", canResume ? "resume" : "start");
    instructionStartLabel.textContent = canResume ? "Resume expedition" : "Begin " + levelName;
    menuResumeButton.hidden = !canResume;
    pausePrimaryButton.setAttribute("data-menu-action", canResume ? "resume" : "start");
    pausePrimaryButton.querySelector("span:first-child").textContent = canResume
      ? "Resume expedition"
      : "Begin selected level";
    menuPauseCopy.textContent = pausedLevelChanged
      ? "A new level is selected. Begin it to replace your suspended run, or return to the level map."
      : "Your timer and the volcanic world are paused until you return.";
    menuOpenButton.textContent = state.active && !expeditionPaused ? "PAUSE" : "MENU";
    menuOpenButton.setAttribute("aria-label", state.active && !expeditionPaused
      ? "Pause the expedition and open the menu"
      : "Open the expedition menu");
    pauseGameButton.hidden = !state.active || sessionFinished;
    if (menuProgressNote) {
      menuProgressNote.textContent = "SELECTED · " + levelName.toUpperCase();
    }
  }

  function showMenuScreen(screen) {
    var activeView = null;
    currentMenuScreen = screen;
    menuViews.forEach(function (view) {
      var selected = view.getAttribute("data-menu-view") === screen;
      view.hidden = !selected;
      view.classList.remove("is-entering");
      if (selected) {
        activeView = view;
      }
    });
    if (!activeView) {
      throw new Error("Unknown expedition menu screen: " + screen);
    }
    menuDialog.setAttribute("aria-labelledby", activeView.querySelector("h2").id);
    if (screen === "levels") {
      updateLevelSelection();
    }
    activeView.classList.add("is-entering");
    if (menuIsOpen) {
      var firstControl = activeView.querySelector("button:not(:disabled), input:not(:disabled)");
      if (firstControl) {
        firstControl.focus();
      }
    }
  }

  function openMenu(screen) {
    var activeRun = game.getState().active && !sessionFinished;
    if (activeRun && !expeditionPaused) {
      pauseExpedition();
    }
    if (!menuIsOpen) {
      menuReturnFocus = document.activeElement;
      menuIsOpen = true;
      menuOverlay.hidden = false;
      menuOverlay.classList.remove("is-closing");
      window.clearTimeout(menuCloseTimer);
      appShell.inert = true;
      document.body.classList.add("menu-open");
    }
    if (screen && screen !== "main" && screen !== "pause") {
      previousMenuScreen = activeRun ? "pause" : "main";
    }
    menuOverlay.classList.add("is-visible");
    showMenuScreen(screen || (activeRun ? "pause" : "main"));
  }

  function closeMenu() {
    if (!menuIsOpen) {
      return;
    }
    menuIsOpen = false;
    menuOverlay.classList.remove("is-visible");
    menuOverlay.classList.add("is-closing");
    appShell.inert = false;
    document.body.classList.remove("menu-open");
    updateLevelSelection();
    window.clearTimeout(menuCloseTimer);
    menuCloseTimer = window.setTimeout(function () {
      menuOverlay.hidden = true;
      menuOverlay.classList.remove("is-closing");
    }, 220);
    var focusTarget = menuReturnFocus && menuReturnFocus.isConnected
      ? menuReturnFocus
      : menuOpenButton;
    menuReturnFocus = null;
    if (focusTarget && typeof focusTarget.focus === "function") {
      focusTarget.focus();
    }
  }

  function navigateMenu(screen) {
    previousMenuScreen = currentMenuScreen;
    showMenuScreen(screen);
  }

  menuDialog.addEventListener("click", function (event) {
    var target = event.target.closest("button");
    if (!target || target.disabled) {
      return;
    }
    var nextScreen = target.getAttribute("data-menu-screen");
    if (nextScreen) {
      navigateMenu(nextScreen);
      return;
    }
    var action = target.getAttribute("data-menu-action");
    var selectedMode = target.getAttribute("data-menu-game-mode");
    if (selectedMode) {
      if (!game.getState().active) {
        gameMode = selectedMode;
        updateGameModePresentation();
      }
      return;
    }
    if (action === "start" || action === "restart") {
      closeMenu();
      restartLevel();
    } else if (action === "resume") {
      resumeExpedition();
    } else if (action === "back") {
      showMenuScreen(previousMenuScreen);
    } else if (action === "main-menu") {
      showMenuScreen("main");
    }
  });

  menuDialog.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (currentMenuScreen === "pause") {
        resumeExpedition();
      } else if (currentMenuScreen !== "main") {
        showMenuScreen(previousMenuScreen);
      } else if (game.getState().active && expeditionPaused) {
        showMenuScreen("pause");
      }
      return;
    }
    if (event.key !== "Tab") {
      return;
    }
    var activeView = menuDialog.querySelector("[data-menu-view]:not([hidden])");
    var focusable = activeView.querySelectorAll(
      "button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])"
    );
    if (!focusable.length) {
      event.preventDefault();
      menuDialog.focus();
      return;
    }
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  menuOpenButton.addEventListener("click", function () {
    openMenu();
  });
  settingsOpenButton.addEventListener("click", function () {
    openMenu("settings");
  });
  pauseGameButton.addEventListener("click", function () {
    openMenu("pause");
  });

  function loadLevelProgress() {
    try {
      var savedLevel = window.localStorage.getItem(LEVEL_PROGRESS_KEY);
      if (savedLevel === null) {
        return;
      }
      var parsedLevel = Number(savedLevel);
      if (Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 4) {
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
      var menuSelection = button.hasAttribute("data-menu-level");
      button.disabled = !unlocked || (game.getState().active &&
        !(menuSelection && menuIsOpen && currentMenuScreen === "levels"));
      button.classList.toggle("is-active", selected);
      button.classList.toggle("is-unlocked", unlocked);
      button.setAttribute("aria-pressed", String(selected));
      button.setAttribute("aria-label", unlocked
        ? "Level " + level + (selected ? ", selected" : ", unlocked")
        : "Level " + level + ", locked");
      button.querySelector("[data-level-access]").textContent = !unlocked
        ? "LOCKED"
        : selected ? "SELECTED" : "UNLOCKED";
    });
    geothermalWorld.setEruptionHandler(function () {
      audio.playEruption();
    });
    var levelThreeUnlocked = highestUnlockedLevel >= 3;
    levelThreeStatus.classList.toggle("is-unlocked", levelThreeUnlocked);
    levelThreeStatus.setAttribute("aria-label", levelThreeUnlocked
      ? "Level 3 unlocked; advanced spectral puzzles"
      : "Level 3 locked");
    levelThreeAccess.textContent = !levelThreeUnlocked
      ? "LOCKED"
      : currentLevel === 3 ? "SELECTED" : "UNLOCKED";
    var levelFourUnlocked = highestUnlockedLevel >= 4;
    levelFourStatus.classList.toggle("is-unlocked", levelFourUnlocked);
    levelFourStatus.setAttribute("aria-label", levelFourUnlocked
      ? "Level 4 unlocked; final twin-lane convergence"
      : "Level 4 locked");
    levelFourAccess.textContent = !levelFourUnlocked
      ? "LOCKED"
      : currentLevel === 4 ? "SELECTED" : "UNLOCKED";
    updateMenuControls();
  }

  function updateLevelPresentation() {
    var config = LEVEL_CONFIGS[currentLevel];
    geothermalWorld.setPressureCycle(config.pressureCycle);
    lightAngleControl.hidden = currentLevel < 3;
    answerLegend.textContent = currentLevel >= 3 ? "IDENTIFY THE ELEMENTAL FINGERPRINT…" : "THE SPECTRUM BELONGS TO…";
    answerOptions.querySelectorAll(".answer-option").forEach(function (option) {
      var elementName = option.querySelector("input").value;
      option.hidden = config.elementNames.indexOf(elementName) === -1;
    });
    hudLevelTotal.textContent = "OF " + String(config.roundLimit).padStart(2, "0");
    sessionProgress.setAttribute("aria-valuemax", String(config.roundLimit));
    progressLabel.textContent = config.roundLimit + " SAMPLES";
    updateLevelObjectives(game.getState());
    updateLevelSelection();
    updatePuzzlePresentation();
  }

  function updateModeControls() {
    var disabled = game.getState().active;
    gameModeButtons.forEach(function (button) {
      button.disabled = disabled ||
        (currentLevel === 4 && button.getAttribute("data-game-mode") !== "split-lane");
    });
    menuGameModeButtons.forEach(function (button) {
      var mode = button.getAttribute("data-menu-game-mode");
      var selected = mode === gameMode;
      button.disabled = disabled || (currentLevel === 4 && mode !== "split-lane");
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    menuModeNote.textContent = gameModeNote.textContent;
    updateLevelSelection();
  }

  function updatePuzzlePresentation() {
    var advanced = currentLevel >= 3;
    var state = game.getState();
    var activeRound = advanced && state.active && !state.answered;
    puzzleStages.hidden = !advanced;
    puzzleStageItems.forEach(function (item) {
      var step = Number(item.getAttribute("data-puzzle-step"));
      item.classList.toggle("is-active", advanced && puzzleStep === step);
      item.classList.toggle("is-complete", advanced && puzzleStep > step);
      if (advanced && puzzleStep === step) {
        item.setAttribute("aria-current", "step");
      } else {
        item.removeAttribute("aria-current");
      }
    });
    lightAngle.disabled = !activeRound || puzzleStep !== 2;
    prismAngle.disabled = advanced && (!activeRound || puzzleStep !== 3);
    slitWidth.disabled = advanced && (!activeRound || puzzleStep !== 3);

    if (!advanced || !activeRound) {
      return;
    }
    if (puzzleStep === 1) {
      gameDescription.textContent = "STEP 1 / 3 · Identify the element from its complete emission-line fingerprint.";
      gameButton.querySelector("span:first-child").textContent = "Verify element";
    } else if (puzzleStep === 2) {
      gameDescription.textContent = "STEP 2 / 3 · Set the incident light angle to the element’s calibration.";
      gameButton.querySelector("span:first-child").textContent = "Confirm beam angle";
    } else {
      gameDescription.textContent = currentLevel === 4
        ? "STEP 3 / 3 · Align every target across both lanes at 95%+ confidence."
        : "STEP 3 / 3 · Narrow the slit and align every absorption target at 90%+ confidence.";
      gameButton.querySelector("span:first-child").textContent = "Open spectral lock";
    }
  }

  function updateGameModePresentation() {
    if (currentLevel === 4) {
      gameMode = "split-lane";
    }
    var beginner = gameMode === "beginner";
    var splitLane = gameMode === "split-lane";
    var levelDurations = LEVEL_CONFIGS[currentLevel].durations;
    ROUND_DURATION_SECONDS = levelDurations
      ? levelDurations[gameMode]
      : beginner
        ? BEGINNER_DURATION_SECONDS
        : splitLane ? SPLIT_LANE_DURATION_SECONDS : CHALLENGE_DURATION_SECONDS;
    gameCard.classList.toggle("is-beginner", beginner);
    gameCard.classList.toggle("is-split-lane", splitLane);
    gameCard.classList.toggle("is-caldera-final", currentLevel === 4);
    laneLocks.hidden = !splitLane;
    geothermalWorld.setEnvironment(splitLane ? "split-lane" : "basin");
    gameModeButtons.forEach(function (button) {
      button.disabled = game.getState().active ||
        (currentLevel === 4 && button.getAttribute("data-game-mode") !== "split-lane");
    });
    gameModeTitle.textContent = currentLevel === 4
      ? "CALDERA CONVERGENCE"
      : beginner
      ? "GUIDED BEGINNER"
      : splitLane ? "SPLIT-LANE RUN" : "FIELD CHALLENGE";
    gameModeNote.textContent = currentLevel === 4
      ? ROUND_DURATION_SECONDS + "S / SAMPLE · TWIN LOCKS · " + LEVEL_CONFIGS[currentLevel].comboToWin + "-LOCK STREAK"
      : currentLevel === 3
      ? ROUND_DURATION_SECONDS + "S / SAMPLE · " + LEVEL_CONFIGS[currentLevel].comboToWin + "-LOCK COMBO REQUIRED"
      : beginner
      ? "ONE BRIGHT TARGET · 90 SECONDS PER SAMPLE"
      : splitLane
        ? "TWO FULL PATTERNS · SYNC COMBOS · 60 SECONDS"
        : "FULL SPECTRUM LOCK · 30 SECONDS PER SAMPLE";
    timerLabel.textContent = "TIME / " + ROUND_DURATION_SECONDS + "S";
    timerValue.setAttribute("aria-label", ROUND_DURATION_SECONDS + "-second per-sample countdown");
    gameModeMeta.textContent = currentLevel === 4
      ? "FINAL ASCENT · " + LEVEL_CONFIGS[currentLevel].comboToWin + "-LOCK STREAK"
      : currentLevel === 3
      ? "ADVANCED · " + LEVEL_CONFIGS[currentLevel].comboToWin + "-LOCK STREAK"
      : beginner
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
      gameDescription.textContent = currentLevel === 4
        ? "Identify the full fingerprint, calibrate its beam, then synchronize every target across both spectral lanes."
        : beginner
        ? currentLevel === 3
          ? "Identify one of six elements, tune its incident beam, then align the complete absorption fingerprint."
          : "Practice at your own pace: identify the sample, then align one bright target to open its simple lock."
        : splitLane
          ? currentLevel === 3
            ? "Confirm the element, tune its light angle, and synchronize every absorption line across both lanes."
            : "Follow the twin steam lanes. Identify the sample, then align its full absorption pattern in each lane."
          : currentLevel === 3
            ? "Read the full emission fingerprint, calibrate the beam angle, then align every target line."
            : "Compare the full emission pattern, choose an element, and align every absorption target before time runs out.";
      gameFeedback.textContent = currentLevel === 4
        ? "Open seven twin-lane locks, earn a four-lock streak, and survive the rapid eruptions."
        : currentLevel === 3
        ? "Open five locks, earn a three-lock combo, and finish each multi-step sample before its timer expires."
        : beginner
          ? "Start when you’re ready. There’s no rush."
          : splitLane
            ? "A gentler 60-second countdown gives you time to read both lanes."
            : "Start a 30-second field challenge when you’re ready.";
      gameButton.querySelector("span:first-child").textContent = currentLevel === 4
        ? "Enter the final sequence"
        : currentLevel > 1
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
    var laneIndex = 0;
    orderedLines.forEach(function (line, index) {
      if (index > 0 &&
          line.wavelength - orderedLines[index - 1].wavelength > SPLIT_LANE_MATCH_TOLERANCE_NM) {
        laneIndex = 1 - laneIndex;
      }
      lanes[laneIndex].push(line);
    });
    return lanes;
  }

  function analyzeSplitLanes(element) {
    var lanes = splitAbsorptionLanes(element.absorption);
    return lanes.map(function (targetLines) {
      return spectroscope.analyze(element, {
        targetLines: targetLines,
        minimumConfidence: LEVEL_CONFIGS[currentLevel].minimumConfidence
      });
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
    if (game.getState().active && !game.getState().answered &&
        (currentLevel < 3 || puzzleStep === 3)) {
      gameButton.querySelector("span:first-child").textContent =
        synchronized ? "Synchronize lanes" : "Check identification";
    }
  }

  function displayTargetForMode(element) {
    if (!element || !Array.isArray(element.absorption) || element.absorption.length === 0 ||
        (currentLevel < 3 && gameMode === "challenge")) {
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
    if (currentLevel >= 3) {
      return element;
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
        lockStatus.textContent = currentLevel >= 3
          ? "Full fingerprint active · align every absorption target."
          : gameMode === "beginner"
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

  function updateLightAngle() {
    var angle = Number(lightAngle.value);
    lightAngleValue.value = angle + "°";
    lightAngleValue.textContent = angle + "°";
    spectroscope.setSettings({ lightAngle: angle });

    var state = game.getState();
    var selected = answerOptions.querySelector("input:checked");
    if (currentLevel >= 3 && state.active && !state.answered && puzzleStep === 2 && selected) {
      var target = elements.find(function (element) { return element.name === selected.value; });
      var aligned = Math.abs(angle - target.incidentAngle) <= 1;
      gameFeedback.textContent = aligned
        ? "Beam resonance acquired at " + angle + "°. Confirm to lock the angle."
        : "Beam at " + angle + "°. Target calibration: " + target.incidentAngle + "° ±1°.";
      gameFeedback.className = aligned ? "game-feedback is-correct" : "game-feedback";
    }
  }

  function setLockTarget(element) {
    var target = displayTargetForMode(element);
    spectroscope.setTarget(target);
    lockMatch.textContent = "—%";
    lockIcon.textContent = "◇";
    lockIcon.className = "lock-readout-icon";
    lockStatus.textContent = element
      ? currentLevel >= 3
        ? element.name.toUpperCase() + " · FULL " + element.absorption.length + "-LINE FINGERPRINT"
        : gameMode === "beginner"
        ? "SINGLE TARGET · ALIGN WITH THE BRIGHTEST LINE."
        : gameMode === "split-lane"
          ? "FULL PATTERN · ALIGN EACH LANE INDEPENDENTLY."
          : element.name.toUpperCase() + " TARGET · " + element.absorption.length + " ABSORPTION MARKERS"
      : "Select an element to reveal its absorption targets.";
    updateSplitLaneReadouts(element);
  }

  gameModeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (game.getState().active ||
          (currentLevel === 4 && button.getAttribute("data-game-mode") !== "split-lane")) {
        return;
      }
      gameMode = button.getAttribute("data-game-mode");
      updateGameModePresentation();
    });
  });

  levelSelectButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var level = Number(button.getAttribute("data-level-select"));
      var menuLevel = button.hasAttribute("data-menu-level");
      if ((game.getState().active &&
          !(menuLevel && menuIsOpen && currentMenuScreen === "levels")) ||
          level > highestUnlockedLevel || !LEVEL_CONFIGS[level]) {
        return;
      }
      if (game.getState().active && expeditionPaused) {
        pausedLevelChanged = level !== pausedRunLevel;
      }
      currentLevel = level;
      puzzleStep = 1;
      updateGameModePresentation();
    });
  });

  prismAngle.addEventListener("input", updatePrismSettings);
  slitWidth.addEventListener("input", updatePrismSettings);
  lightAngle.addEventListener("input", updateLightAngle);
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
    comboMultiplier.textContent = currentLevel >= 3
      ? (state.multiplier || 1) + "× MULT · BEST " + state.bestStreak + "/" + state.comboToWin
      : (state.multiplier || 1) + "× MULTIPLIER";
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
      config.correctToWin + "+ locks open" +
      (config.comboToWin > 1 ? " and a " + config.comboToWin + "-lock combo" : "");
    levelScoringNote.textContent = currentLevel === 1
      ? config.basePoints + " PTS / LOCK · COMBO MULTIPLIERS · 3 MISSES ENDS RUN"
      : config.basePoints + " PTS / LOCK · " +
        (config.comboToWin > 1 ? config.comboToWin + "-LOCK COMBO REQUIRED · " : "COMBO MULTIPLIERS · ") +
        (config.minimumConfidence ? config.minimumConfidence + "% LOCK · " : "") +
        missesAllowed + " MISSES ALLOWED";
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

  function pauseExpedition() {
    if (expeditionPaused) {
      return;
    }
    expeditionPaused = true;
    pausedRunLevel = currentLevel;
    pausedLevelChanged = false;
    if (roundDeadline) {
      pausedRoundRemainingMs = Math.max(1, roundDeadline - Date.now());
      window.clearInterval(roundTimer);
      roundTimer = 0;
      roundDeadline = 0;
    }
    if (advanceTimeout) {
      pausedAdvanceRemainingMs = Math.max(1, advanceDeadline - Date.now());
      window.clearTimeout(advanceTimeout);
      advanceTimeout = 0;
      advanceDeadline = 0;
    }
    geothermalWorld.setPaused(true);
    updateMenuControls();
  }

  function resumeExpedition() {
    if (pausedLevelChanged) {
      showMenuScreen("levels");
      return;
    }
    expeditionPaused = false;
    geothermalWorld.setPaused(false);
    var state = game.getState();
    if (pausedRoundRemainingMs > 0 && state.active && !state.answered) {
      roundDeadline = Date.now() + pausedRoundRemainingMs;
      roundTimer = window.setInterval(updateTimer, 100);
      updateTimer();
    }
    if (pausedAdvanceRemainingMs > 0 && state.active && state.answered) {
      advanceDeadline = Date.now() + pausedAdvanceRemainingMs;
      advanceTimeout = window.setTimeout(function () {
        advanceTimeout = 0;
        advanceDeadline = 0;
        advanceRound();
      }, pausedAdvanceRemainingMs);
    }
    pausedRoundRemainingMs = 0;
    pausedAdvanceRemainingMs = 0;
    closeMenu();
    updateMenuControls();
  }

  function updateTimer() {
    if (!roundDeadline) {
      return;
    }
    var remaining = Math.max(0, roundDeadline - Date.now());
    var seconds = Math.ceil(remaining / 1000);
    timerValue.textContent = formatDuration(seconds);
    timerBar.style.width = (remaining / (activeRoundDurationSeconds * 1000) * 100) + "%";
    if (gameMode === "beginner" && currentLevel < 3) {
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

  geothermalWorld.setHazardCollisionHandler(function (hazard) {
    var state = game.getState();
    if (!state.active || state.answered || !roundDeadline) {
      return;
    }

    roundDeadline = Math.max(Date.now(), roundDeadline - hazard.penaltySeconds * 1000);
    updateTimer();
    state = game.getState();
    if (state.active && !state.answered) {
      gameFeedback.textContent = "Collision with " + hazard.label.toLowerCase() +
        " — penalty: -" + hazard.penaltySeconds + " seconds.";
      gameFeedback.className = "game-feedback is-incorrect";
    }
  });

  function startRoundTimer(bonusSeconds) {
    stopRoundTimer();
    window.clearTimeout(advanceTimeout);
    advanceTimeout = 0;
    advanceDeadline = 0;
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
      showFinished(next.won, next.state);
    } else {
      showSample(next.sample, next.state);
    }
  }

  function expireRound() {
    var result = game.timeout();
    if (result.result !== "timed_out") {
      return;
    }
    audio.playMiss();
    if (result.lost) {
      showLevelResult(false, result.state);
      return;
    }
    answerOptions.disabled = true;
    gameButton.disabled = true;
    gameButton.setAttribute("aria-disabled", "true");
    updatePuzzlePresentation();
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
    advanceDeadline = Date.now() + 1300;
    advanceTimeout = window.setTimeout(function () {
      advanceTimeout = 0;
      advanceDeadline = 0;
      advanceRound();
    }, 1300);
  }

  function showSample(sample, state) {
    stopRoundTimer();
    var bonusSeconds = nextRoundBonusSeconds;
    nextRoundBonusSeconds = 0;
    puzzleStep = 1;
    sampleName.textContent = "Unknown sample " + String(state.round).padStart(2, "0");
    answerOptions.querySelectorAll("input").forEach(function (input) { input.checked = false; });
    spectroscope.setLines(sample.lines, currentLevel >= 3 ? sample.incidentAngle : 48);
    if (currentLevel >= 3) {
      prismAngle.value = "48";
      slitWidth.value = "2";
      lightAngle.value = "48";
      updatePrismSettings();
      updateLightAngle();
    } else {
      lightAngle.value = "48";
      updateLightAngle();
    }
    setLockTarget(null);
    updateModeControls();
    roundLabel.textContent = "ROUND " + String(state.round).padStart(2, "0") + " / " + String(state.roundLimit).padStart(2, "0");
    gameDescription.textContent = currentLevel === 4
      ? "Identify the full fingerprint, calibrate the beam, then synchronize every absorption target across both lanes."
      : gameMode === "beginner"
      ? "Step 1: compare the brightest emission line with the element choices. Then align the single target."
      : gameMode === "split-lane"
        ? "Choose the element and align its complete absorption pattern independently in each lane."
        : "Choose an element to reveal its absorption targets. Align them with the emission peaks to open the lock.";
    gameFeedback.textContent = currentLevel === 4
      ? "Rapid eruptions are closing in. Match both lanes before the countdown reaches zero."
      : gameMode === "beginner"
      ? "Take your time. The brightest line is your first clue."
      : gameMode === "split-lane"
        ? "Watch the steam drift. Both lanes must match together to synchronize the lock."
        : "Compare the line positions, then make your call.";
    gameFeedback.className = "game-feedback";
    updateSamplesRemaining(state);
    answerOptions.disabled = false;
    gameButton.querySelector("span:first-child").textContent = "Check identification";
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");
    updateScore(state);
    updateProgress(state);
    updateLevelObjectives(state);
    updatePuzzlePresentation();
    updateLevelSelection();
    startRoundTimer(bonusSeconds);
  }

  function rewardForScore(score, level) {
    if (level === 4) {
      return "APEX · CALDERA KEEPER";
    }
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
    advanceDeadline = 0;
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
    updatePuzzlePresentation();

    if (won && currentLevel < 4) {
      saveHighestUnlockedLevel(currentLevel + 1);
    }
    var unlockNextLevel = won && currentLevel < 4;
    var levelTwoVictory = won && currentLevel === 2;
    var levelThreeVictory = won && currentLevel === 3;
    var finaleVictory = won && currentLevel === 4;
    var unmetRequirements = [];
    if (state.correct < state.correctToWin) {
      unmetRequirements.push(state.correctToWin + " locks");
    }
    if (state.comboToWin > 1 && state.bestStreak < state.comboToWin) {
      unmetRequirements.push(state.comboToWin + "-lock combo (best: " + state.bestStreak + ")");
    }
    if (state.misses >= state.missLimit) {
      unmetRequirements.push("fewer than " + state.missLimit + " misses");
    }
    levelResultScreen.className = "level-result-screen " + (won ? "is-win" : "is-loss") +
      (currentLevel === 2 ? " is-level-two" : "") +
      (finaleVictory ? " is-finale" : "");
    finaleSequence.hidden = !finaleVictory;
    if (finaleVictory) {
      geothermalWorld.setPressureCycle(1800);
      geothermalWorld.setEnvironment("finale");
      audio.playFinale();
    }
    levelResultKicker.textContent = won
      ? "LEVEL " + currentLevel + " COMPLETE"
      : "LEVEL " + currentLevel + " / FIELD CLOSED";
    levelResultSymbol.textContent = won ? "✦" : "×";
    levelResultTitle.textContent = won
      ? currentLevel === 2
        ? "Pressure mastered."
        : currentLevel === 4 ? "The caldera falls silent."
          : currentLevel === 3 ? "Spectral array solved." : "The spectrum is yours."
      : "The signal faded.";
    levelResultCopy.textContent = finaleVictory
      ? "You synchronized " + state.correct + " twin-target locks. The final eruption breaks, the six-element spectrum ignites, and your score reaches " + state.score + " points."
      : won
      ? "You opened " + state.correct + " of " + state.roundLimit + " elemental locks and earned " +
        state.score + " points."
      : "You opened " + state.correct + " locks with a best streak of " + state.bestStreak +
        ". Still needed: " + unmetRequirements.join(" and ") + ". Your score was " +
        state.score + " points. Adjust your approach and try again.";
    levelUnlockNotice.hidden = !unlockNextLevel;
    levelUnlockKicker.textContent = levelTwoVictory
      ? "ADVANCED LAB UNLOCKED"
      : levelThreeVictory ? "FINAL DESCENT UNLOCKED" : "PRESSURE RUN UNLOCKED";
    levelUnlockTitle.textContent = levelTwoVictory
      ? "LEVEL 3 · SIX ELEMENTS, THREE-STEP LOCKS"
      : levelThreeVictory
        ? "LEVEL 4 · TWIN LOCKS, FOUR-LOCK STREAK"
        : "LEVEL 2 · 12-SECOND GEYSER CYCLES";
    continueLevelButton.hidden = !won || currentLevel >= 4;
    continueLevelButton.querySelector("span:first-child").textContent = "Begin Level " + (currentLevel + 1);
    levelReward.hidden = !won;
    levelRewardName.textContent = won ? rewardForScore(state.score, currentLevel) : "";
    restartLevelButton.querySelector("span:first-child").textContent = "Restart Level " + currentLevel;
    levelResultScreen.hidden = false;
    updateModeControls();
    updateMenuControls();
    (continueLevelButton.hidden ? restartLevelButton : continueLevelButton).focus();
  }

  function showFinished(won, state) {
    showLevelResult(won, state);
  }

  function restartLevel() {
    stopRoundTimer();
    window.clearTimeout(advanceTimeout);
    advanceTimeout = 0;
    advanceDeadline = 0;
    pausedRoundRemainingMs = 0;
    pausedAdvanceRemainingMs = 0;
    expeditionPaused = false;
    pausedRunLevel = currentLevel;
    pausedLevelChanged = false;
    geothermalWorld.setPaused(false);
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
    puzzleStep = 1;
    levelResultScreen.hidden = true;
    levelResultScreen.classList.remove("is-win", "is-loss", "is-level-two", "is-finale");
    finaleSequence.hidden = true;
    levelUnlockNotice.hidden = true;
    continueLevelButton.hidden = true;
    gamePlay.inert = false;
    gamePlay.removeAttribute("aria-hidden");
    geothermalWorld.setPressureCycle(LEVEL_CONFIGS[currentLevel].pressureCycle);
    geothermalWorld.setEnvironment(gameMode === "split-lane" ? "split-lane" : "basin");
    var sample = game.start(LEVEL_CONFIGS[currentLevel]);
    showSample(sample, game.getState());
    gameButton.focus();
  }

  function revealResult(result, analysis) {
    var state = result.state;
    lockMatch.textContent = analysis.confidence + "%";
    if (result.result === "correct") {
      audio.playMatch(state.streak);
    } else if (result.result === "misaligned" || result.result === "try_again") {
      audio.playMismatch();
    } else if (result.result === "incorrect") {
      audio.playMiss();
    }

    if (result.result === "misaligned") {
      if (gameMode === "beginner" && currentLevel < 3) {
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

    updatePuzzlePresentation();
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
      if (gameMode === "beginner" && currentLevel < 3) {
        lockStatus.textContent = "SINGLE-TARGET LOCK OPEN · 1/1 LINE ALIGNED";
      } else if (gameMode === "split-lane") {
        lockStatus.textContent = "DUAL PATTERN LOCKS SYNCHRONIZED · " +
          analysis.matched + "/" + analysis.expected + " LINES ALIGNED";
      }
      lockIcon.textContent = "◆";
      lockIcon.className = "lock-readout-icon is-open";
      if (gameMode === "beginner" && currentLevel < 3) {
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
    if (currentLevel >= 3 && puzzleStep === 1) {
      if (selected.value !== state.sample.name) {
        revealResult(game.submit(selected.value, true, {
          allowRetry: gameMode === "beginner"
        }), {
          matched: 0,
          expected: state.sample.lines.length,
          confidence: 0,
          threshold: 80,
          resolved: false
        });
        return;
      }
      answerOptions.disabled = true;
      puzzleStep = 2;
      setLockTarget(target);
      updatePuzzlePresentation();
      gameFeedback.textContent = target.name + " identified. Match the displayed " +
        target.incidentAngle + "° incident-angle calibration, then continue.";
      gameFeedback.className = "game-feedback is-correct";
      return;
    }
    if (currentLevel >= 3 && puzzleStep === 2) {
      if (Math.abs(Number(lightAngle.value) - state.sample.incidentAngle) > 1) {
        gameFeedback.textContent = "The beam is still out of resonance. Tune it to " +
          state.sample.incidentAngle + "° ±1° before continuing.";
        gameFeedback.className = "game-feedback is-incorrect";
        return;
      }
      puzzleStep = 3;
      updatePuzzlePresentation();
      if (gameMode === "split-lane") {
        updateSplitLaneReadouts(target);
      }
      gameFeedback.textContent = "Incident beam locked at " + state.sample.incidentAngle +
        "°. Now disperse and align the complete absorption pattern.";
      gameFeedback.className = "game-feedback is-correct";
      return;
    }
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
      analysis = spectroscope.analyze(target, {
        singleTarget: gameMode === "beginner" && currentLevel < 3,
        minimumConfidence: LEVEL_CONFIGS[currentLevel].minimumConfidence
      });
    }
    revealResult(game.submit(selected.value, analysis.resolved, {
      allowRetry: gameMode === "beginner"
    }), analysis);
  });

  answerOptions.addEventListener("change", function () {
    if (game.getState().active && !game.getState().answered) {
      var selected = answerOptions.querySelector("input:checked");
      var target = elements.find(function (element) { return element.name === (selected && selected.value); });
      if (currentLevel >= 3 && puzzleStep === 1) {
        setLockTarget(null);
        gameFeedback.textContent = selected
          ? "Compare the complete emission fingerprint, then verify your element choice."
          : "Read the full line pattern before choosing an element.";
        gameFeedback.className = "game-feedback";
        return;
      }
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
    if (currentLevel >= 4 || highestUnlockedLevel < currentLevel + 1) {
      return;
    }
    currentLevel += 1;
    if (currentLevel === 4) {
      gameMode = "split-lane";
    }
    puzzleStep = 1;
    updateGameModePresentation();
    restartLevel();
  });
  loadLevelProgress();
  updateGameModePresentation();
  openMenu("main");
})();
