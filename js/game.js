(function () {
  "use strict";

  function createGame(elements, roundsPerSession) {
    var roundLimit = roundsPerSession || 5;
    var MAX_SCORE_MULTIPLIER = 5;
    var MAX_BONUS_SECONDS = 8;
    var MAX_MISSES = 3;
    var CORRECT_TO_WIN = 3;
    var state = {
      active: false,
      round: 0,
      score: 0,
      correct: 0,
      misses: 0,
      streak: 0,
      multiplier: 1,
      timeBonus: 0,
      sample: null,
      answered: false,
      lastSampleName: null
    };

    function chooseSample() {
      var available = elements.filter(function (element) {
        return element.name !== state.lastSampleName;
      });
      var pool = available.length > 0 ? available : elements;
      var sample = pool[Math.floor(Math.random() * pool.length)];
      state.sample = sample;
      state.lastSampleName = sample.name;
      state.answered = false;
      state.timeBonus = 0;
      return sample;
    }

    function start() {
      state.active = true;
      state.round = 1;
      state.score = 0;
      state.correct = 0;
      state.misses = 0;
      state.streak = 0;
      state.multiplier = 1;
      state.timeBonus = 0;
      state.lastSampleName = null;
      return chooseSample();
    }

    function submit(guess, spectralMatch, options) {
      if (!state.active || state.answered || !state.sample) {
        return { result: "unavailable", state: getState() };
      }

      if (!elements.some(function (element) { return element.name === guess; })) {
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
        var multiplier = Math.min(MAX_SCORE_MULTIPLIER, 1 + Math.floor((state.streak - 1) / 2));
        var award = 100 * multiplier;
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
      var lost = state.misses >= MAX_MISSES;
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
      var lost = state.misses >= MAX_MISSES;
      if (lost) {
        state.active = false;
      }
      return { result: "timed_out", state: getState(), lost: lost };
    }

    function next() {
      if (!state.active) {
        return {
          done: true,
          won: state.correct >= CORRECT_TO_WIN && state.misses < MAX_MISSES,
          sample: null,
          state: getState()
        };
      }
      if (!state.answered) {
        return { done: false, sample: state.sample, state: getState() };
      }
      if (state.round >= roundLimit) {
        state.active = false;
        return {
          done: true,
          won: state.correct >= CORRECT_TO_WIN && state.misses < MAX_MISSES,
          sample: null,
          state: getState()
        };
      }
      state.round += 1;
      return { done: false, sample: chooseSample(), state: getState() };
    }

    function getState() {
      return {
        active: state.active,
        round: state.round,
        roundLimit: roundLimit,
        score: state.score,
        correct: state.correct,
        misses: state.misses,
        missLimit: MAX_MISSES,
        correctToWin: CORRECT_TO_WIN,
        streak: state.streak,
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
