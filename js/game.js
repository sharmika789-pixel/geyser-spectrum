(function () {
  "use strict";

  function createGame(elements, roundsPerSession) {
    var roundLimit = roundsPerSession || 5;
    var state = {
      active: false,
      round: 0,
      score: 0,
      streak: 0,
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
      return sample;
    }

    function start() {
      state.active = true;
      state.round = 1;
      state.score = 0;
      state.streak = 0;
      state.lastSampleName = null;
      return chooseSample();
    }

    function submit(guess, spectralMatch) {
      if (!state.active || state.answered || !state.sample) {
        return { result: "unavailable", state: getState() };
      }

      if (!elements.some(function (element) { return element.name === guess; })) {
        return { result: "invalid", state: getState() };
      }

      if (guess === state.sample.name && spectralMatch !== true) {
        return { result: "misaligned", state: getState() };
      }

      state.answered = true;
      if (guess === state.sample.name) {
        state.score += 100 + state.streak * 25;
        state.streak += 1;
        return { result: "correct", state: getState() };
      }

      state.streak = 0;
      return { result: "incorrect", state: getState() };
    }

    function timeout() {
      if (!state.active || state.answered || !state.sample) {
        return { result: "unavailable", state: getState() };
      }

      state.answered = true;
      state.streak = 0;
      return { result: "timed_out", state: getState() };
    }

    function next() {
      if (!state.active || !state.answered) {
        return { done: false, sample: state.sample, state: getState() };
      }
      if (state.round >= roundLimit) {
        state.active = false;
        return { done: true, sample: null, state: getState() };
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
        streak: state.streak,
        sample: state.sample,
        answered: state.answered
      };
    }

    return Object.freeze({ start: start, submit: submit, timeout: timeout, next: next, getState: getState });
  }

  window.SpectrumGame = Object.freeze({ create: createGame });
})();
