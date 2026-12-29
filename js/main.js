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
    scoreDisplay.textContent = String(state.score).padStart(2, "0") + " PTS";
  }

  function showSample(sample, state) {
    sampleName.textContent = "Unknown sample " + String(state.round).padStart(2, "0");
    spectroscope.setLines(sample.lines);
    roundLabel.textContent = "ROUND " + String(state.round).padStart(2, "0") + " / " + String(state.roundLimit).padStart(2, "0");
    gameDescription.textContent = "Read the emission lines and identify the element in this unknown sample.";
    gameFeedback.textContent = "Compare the line positions, then make your call.";
    gameFeedback.className = "game-feedback";
    progressLabel.textContent = (state.roundLimit - state.round + 1) + (state.roundLimit - state.round === 0 ? " SAMPLE LEFT" : " SAMPLES LEFT");
    answerOptions.disabled = false;
    answerOptions.querySelectorAll("input").forEach(function (input) { input.checked = false; });
    gameButton.querySelector("span:first-child").textContent = "Check identification";
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");
  }

  function showFinished(state) {
    sessionFinished = true;
    sampleName.textContent = "Session complete";
    spectroscope.setLines([]);
    roundLabel.textContent = "COMPLETE";
    gameDescription.textContent = "You’ve read all five samples. Every line tells a story.";
    gameFeedback.textContent = "Field session complete — " + state.score + " points earned.";
    gameFeedback.className = "game-feedback is-correct";
    progressLabel.textContent = state.streak + " STREAK";
    answerOptions.disabled = true;
    gameButton.querySelector("span:first-child").textContent = "Run it again";
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");
  }

  function revealResult(result) {
    var state = result.state;
    updateScore(state);
    answerOptions.disabled = true;
    gameButton.disabled = false;
    gameButton.removeAttribute("aria-disabled");

    if (result.result === "correct") {
      gameFeedback.textContent = "Correct — " + state.sample.name + " at " +
        state.sample.lines.map(function (line) { return Math.round(line.wavelength); }).join(", ") + " nm.";
      gameFeedback.className = "game-feedback is-correct";
      gameButton.querySelector("span:first-child").textContent =
        state.round === state.roundLimit ? "See session results" : "Next sample";
      return;
    }

    gameFeedback.textContent = "Not quite. This fingerprint belongs to " + state.sample.name + ".";
    gameFeedback.className = "game-feedback is-incorrect";
    gameButton.querySelector("span:first-child").textContent =
      state.round === state.roundLimit ? "See session results" : "Next sample";
  }

  gameButton.addEventListener("click", function () {
    if (sessionFinished) {
      sessionFinished = false;
      updateScore({ score: 0 });
      showSample(game.start(), game.getState());
      return;
    }

    var state = game.getState();
    if (!state.active) {
      showSample(game.start(), game.getState());
      updateScore(game.getState());
      return;
    }

    if (state.answered) {
      var next = game.next();
      if (next.done) {
        showFinished(next.state);
      } else {
        showSample(next.sample, next.state);
      }
      return;
    }

    var selected = answerOptions.querySelector("input:checked");
    if (!selected) {
      gameFeedback.textContent = "Choose an element before checking your identification.";
      gameFeedback.className = "game-feedback is-incorrect";
      return;
    }

    revealResult(game.submit(selected.value));
  });

  answerOptions.addEventListener("change", function () {
    if (game.getState().active && !game.getState().answered) {
      gameFeedback.textContent = "Ready to check your identification.";
      gameFeedback.className = "game-feedback";
    }
  });
})();
