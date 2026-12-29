"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const previousWindow = global.window;
global.window = {};
require("../js/game.js");

const elements = ["Hydrogen", "Helium", "Neon", "Sodium", "Oxygen", "Calcium"]
  .map(name => ({ name }));
const createGame = global.window.SpectrumGame.create;
if (previousWindow === undefined) {
  delete global.window;
} else {
  global.window = previousWindow;
}

function rules(overrides = {}) {
  return Object.assign({
    roundLimit: 5,
    missLimit: 3,
    correctToWin: 3,
    basePoints: 100,
    comboToWin: 1,
    elementNames: elements.map(element => element.name)
  }, overrides);
}

function submitWrong(game) {
  const state = game.getState();
  const wrongName = elements.find(element => element.name !== state.sample.name).name;
  return game.submit(wrongName, true);
}

function playSequence(sequence, gameRules) {
  const game = createGame(elements, gameRules.roundLimit);
  game.start(gameRules);
  let result;

  sequence.forEach((correct, index) => {
    result = correct
      ? game.submit(game.getState().sample.name, true)
      : submitWrong(game);
    if (index < sequence.length - 1) {
      game.next();
    }
  });

  return { game, result: game.next() };
}

test("correct answers build capped multipliers and bonus time, and restart resets the run", () => {
  const game = createGame(elements, 5);
  game.start(rules());
  const awards = [];
  const bonuses = [];

  for (let round = 0; round < 5; round += 1) {
    const result = game.submit(game.getState().sample.name, true);
    assert.equal(result.result, "correct");
    awards.push(result.award);
    bonuses.push(result.timeBonus);
    if (round < 4) {
      game.next();
    }
  }

  assert.deepEqual(awards, [100, 100, 200, 200, 300]);
  assert.deepEqual(bonuses, [2, 4, 6, 8, 8]);
  assert.equal(game.getState().score, 900);
  assert.equal(game.getState().multiplier, 3);
  assert.equal(game.next().won, true);

  game.start(rules());
  assert.equal(game.getState().score, 0);
  assert.equal(game.getState().streak, 0);
  assert.equal(game.getState().round, 1);
});

test("beginner retries and misaligned correct guesses do not consume a sample", () => {
  const game = createGame(elements, 5);
  game.start(rules());
  const retry = game.submit(
    elements.find(element => element.name !== game.getState().sample.name).name,
    true,
    { allowRetry: true }
  );
  assert.equal(retry.result, "try_again");
  assert.equal(retry.state.misses, 0);
  assert.equal(retry.state.answered, false);

  const misaligned = game.submit(game.getState().sample.name, false);
  assert.equal(misaligned.result, "misaligned");
  assert.equal(misaligned.state.misses, 0);
  assert.equal(misaligned.state.answered, false);

  assert.equal(game.submit(game.getState().sample.name, true).result, "correct");
});

test("three incorrect guesses end the run without satisfying its objective", () => {
  const game = createGame(elements, 5);
  game.start(rules());

  for (let miss = 1; miss <= 3; miss += 1) {
    const result = submitWrong(game);
    assert.equal(result.state.misses, miss);
    assert.equal(result.lost, miss === 3);
    if (miss < 3) {
      game.next();
    }
  }

  assert.equal(game.getState().active, false);
  assert.equal(game.next().won, false);
});

test("timeouts count toward the same miss limit", () => {
  const game = createGame(elements, 5);
  game.start(rules());

  for (let miss = 1; miss <= 3; miss += 1) {
    const result = game.timeout();
    assert.equal(result.result, "timed_out");
    assert.equal(result.state.misses, miss);
    assert.equal(result.lost, miss === 3);
    if (miss < 3) {
      game.next();
    }
  }

  assert.equal(game.getState().active, false);
});

test("a high correct count cannot replace the required consecutive-lock streak", () => {
  const runRules = rules({
    roundLimit: 7,
    correctToWin: 5,
    comboToWin: 3
  });
  const blocked = playSequence([true, true, false, true, true, false, true], runRules);
  assert.equal(blocked.game.getState().correct, 5);
  assert.equal(blocked.game.getState().misses, 2);
  assert.equal(blocked.game.getState().bestStreak, 2);
  assert.equal(blocked.result.won, false);

  const cleared = playSequence([true, true, true, false, true, false, true], runRules);
  assert.equal(cleared.game.getState().correct, 5);
  assert.equal(cleared.game.getState().misses, 2);
  assert.equal(cleared.game.getState().bestStreak, 3);
  assert.equal(cleared.result.won, true);
});

test("invalid level rules are rejected before a run starts", () => {
  const game = createGame(elements, 5);
  assert.throws(() => game.start(rules({ correctToWin: 6 })), /Invalid level rules/);
  assert.throws(() => game.start(rules({ elementNames: ["Unknown"] })), /Invalid level rules/);
});
