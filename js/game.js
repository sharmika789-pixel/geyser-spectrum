(function () {
  "use strict";

  function createGame(elements, roundsPerSession) {
    var MAX_SCORE_MULTIPLIER = 5;
    var MAX_BONUS_SECONDS = 8;
    var defaultElementNames = elements.slice(0, 3).map(function (element) {
      return element.name;
    });
    var rules = {
      roundLimit: roundsPerSession || 5,
      missLimit: 3,
      correctToWin: 3,
      basePoints: 100,
      comboToWin: 1,
      elementNames: defaultElementNames
    };
    var activeElements = elements.slice(0, 3);
    var state = {
      active: false,
      round: 0,
      score: 0,
      correct: 0,
      misses: 0,
      streak: 0,
      bestStreak: 0,
      multiplier: 1,
      timeBonus: 0,
      sample: null,
      answered: false,
      lastSampleName: null
    };

    function chooseSample() {
      var available = activeElements.filter(function (element) {
        return element.name !== state.lastSampleName;
      });
      var pool = available.length > 0 ? available : activeElements;
      var sample = pool[Math.floor(Math.random() * pool.length)];
      state.sample = sample;
      state.lastSampleName = sample.name;
      state.answered = false;
      state.timeBonus = 0;
      return sample;
    }

    function start(nextRules) {
      if (nextRules) {
        var nextElementNames = nextRules.elementNames || rules.elementNames;
        var nextComboToWin = nextRules.comboToWin === undefined
          ? rules.comboToWin
          : nextRules.comboToWin;
        if (!Number.isInteger(nextRules.roundLimit) || nextRules.roundLimit < 1 ||
            !Number.isInteger(nextRules.missLimit) || nextRules.missLimit < 1 ||
            !Number.isInteger(nextRules.correctToWin) || nextRules.correctToWin < 1 ||
            nextRules.correctToWin > nextRules.roundLimit ||
            !Number.isFinite(nextRules.basePoints) || nextRules.basePoints < 1 ||
            !Number.isInteger(nextComboToWin) || nextComboToWin < 1 ||
            nextComboToWin > nextRules.roundLimit ||
            !Array.isArray(nextElementNames) || nextElementNames.length === 0 ||
            nextElementNames.some(function (name) {
              return !elements.some(function (element) { return element.name === name; });
            })) {
          throw new Error("Invalid level rules.");
        }
        rules = {
          roundLimit: nextRules.roundLimit,
          missLimit: nextRules.missLimit,
          correctToWin: nextRules.correctToWin,
          basePoints: nextRules.basePoints,
          comboToWin: nextComboToWin,
          elementNames: nextElementNames.slice()
        };
        activeElements = elements.filter(function (element) {
          return rules.elementNames.indexOf(element.name) !== -1;
        });
      }
      state.active = true;
      state.round = 1;
      state.score = 0;
      state.correct = 0;
      state.misses = 0;
      state.streak = 0;
      state.bestStreak = 0;
      state.multiplier = 1;
      state.timeBonus = 0;
      state.lastSampleName = null;
      return chooseSample();
    }

    function submit(guess, spectralMatch, options) {
      if (!state.active || state.answered || !state.sample) {
        return { result: "unavailable", state: getState() };
      }

      if (!activeElements.some(function (element) { return element.name === guess; })) {
        return { result: "invalid", state: getState() };
      }

      if (guess === state.sample.name && spectralMatch !== true) {
        return { result: "misaligned", state: getState() };
      }

      if (guess !== state.sample.name && options && options.allowRetry) {
        return { result: "try_again", state: getState() };
      }

      state.answered = true;
      if (guess === state.sample.name) {
        state.correct += 1;
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
        var multiplier = Math.min(MAX_SCORE_MULTIPLIER, 1 + Math.floor((state.streak - 1) / 2));
        var award = rules.basePoints * multiplier;
        state.score += award;
        state.multiplier = Math.min(MAX_SCORE_MULTIPLIER, 1 + Math.floor(state.streak / 2));
        state.timeBonus = Math.min(MAX_BONUS_SECONDS, state.streak * 2);
        return {
          result: "correct",
          state: getState(),
          award: award,
          multiplier: multiplier,
          timeBonus: state.timeBonus
        };
      }

      state.streak = 0;
      state.multiplier = 1;
      state.timeBonus = 0;
      state.misses += 1;
      var lost = state.misses >= rules.missLimit;
      if (lost) {
        state.active = false;
      }
      return { result: "incorrect", state: getState(), lost: lost };
    }

    function timeout() {
      if (!state.active || state.answered || !state.sample) {
        return { result: "unavailable", state: getState() };
      }

      state.answered = true;
      state.streak = 0;
      state.multiplier = 1;
      state.timeBonus = 0;
      state.misses += 1;
      var lost = state.misses >= rules.missLimit;
      if (lost) {
        state.active = false;
      }
      return { result: "timed_out", state: getState(), lost: lost };
    }

    function next() {
      if (!state.active) {
        return {
          done: true,
          won: hasMetWinConditions(),
          sample: null,
          state: getState()
        };
      }
      if (!state.answered) {
        return { done: false, sample: state.sample, state: getState() };
      }
      if (state.round >= rules.roundLimit) {
        state.active = false;
        return {
          done: true,
          won: hasMetWinConditions(),
          sample: null,
          state: getState()
        };
      }
      state.round += 1;
      return { done: false, sample: chooseSample(), state: getState() };
    }

    function hasMetWinConditions() {
      return state.correct >= rules.correctToWin &&
        state.bestStreak >= rules.comboToWin &&
        state.misses < rules.missLimit;
    }

    function getState() {
      return {
        active: state.active,
        round: state.round,
        roundLimit: rules.roundLimit,
        score: state.score,
        correct: state.correct,
        misses: state.misses,
        missLimit: rules.missLimit,
        correctToWin: rules.correctToWin,
        comboToWin: rules.comboToWin,
        basePoints: rules.basePoints,
        streak: state.streak,
        bestStreak: state.bestStreak,
        multiplier: state.multiplier,
        timeBonus: state.timeBonus,
        sample: state.sample,
        answered: state.answered
      };
    }

    return Object.freeze({ start: start, submit: submit, timeout: timeout, next: next, getState: getState });
  }

  window.SpectrumGame = Object.freeze({ create: createGame });
})();
