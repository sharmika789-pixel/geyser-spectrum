(function () {
  "use strict";

  window.SpectrumElements = Object.freeze([
    {
      name: "Hydrogen",
      symbol: "H",
      absorption: [
        { wavelength: 410.2, intensity: 0.55 },
        { wavelength: 434.0, intensity: 0.65 },
        { wavelength: 486.1, intensity: 0.78 },
        { wavelength: 656.3, intensity: 0.92 }
      ],
      lines: [
        { wavelength: 410.2, intensity: 0.52 },
        { wavelength: 434.0, intensity: 0.7 },
        { wavelength: 486.1, intensity: 0.84 },
        { wavelength: 656.3, intensity: 1 }
      ]
    },
    {
      name: "Helium",
      symbol: "He",
      absorption: [
        { wavelength: 402.6, intensity: 0.48 },
        { wavelength: 447.1, intensity: 0.82 },
        { wavelength: 501.6, intensity: 0.58 },
        { wavelength: 587.6, intensity: 0.9 },
        { wavelength: 667.8, intensity: 0.7 }
      ],
      lines: [
        { wavelength: 402.6, intensity: 0.48 },
        { wavelength: 447.1, intensity: 0.75 },
        { wavelength: 501.6, intensity: 0.58 },
        { wavelength: 587.6, intensity: 1 },
        { wavelength: 667.8, intensity: 0.7 }
      ]
    },
    {
      name: "Neon",
      symbol: "Ne",
      absorption: [
        { wavelength: 585.2, intensity: 0.58 },
        { wavelength: 594.5, intensity: 0.65 },
        { wavelength: 603.0, intensity: 0.82 },
        { wavelength: 607.4, intensity: 0.56 },
        { wavelength: 614.3, intensity: 0.72 },
        { wavelength: 621.7, intensity: 0.61 },
        { wavelength: 626.6, intensity: 0.86 },
        { wavelength: 633.4, intensity: 0.71 },
        { wavelength: 638.3, intensity: 0.92 },
        { wavelength: 640.2, intensity: 0.8 },
        { wavelength: 650.7, intensity: 0.64 },
        { wavelength: 659.9, intensity: 0.72 },
        { wavelength: 667.8, intensity: 0.52 },
        { wavelength: 692.9, intensity: 0.6 }
      ],
      lines: [
        { wavelength: 585.2, intensity: 0.66 },
        { wavelength: 594.5, intensity: 0.75 },
        { wavelength: 603.0, intensity: 0.91 },
        { wavelength: 607.4, intensity: 0.62 },
        { wavelength: 614.3, intensity: 0.82 },
        { wavelength: 621.7, intensity: 0.72 },
        { wavelength: 626.6, intensity: 0.95 },
        { wavelength: 633.4, intensity: 0.8 },
        { wavelength: 638.3, intensity: 1 },
        { wavelength: 640.2, intensity: 0.88 },
        { wavelength: 650.7, intensity: 0.74 },
        { wavelength: 659.9, intensity: 0.78 },
        { wavelength: 667.8, intensity: 0.61 },
        { wavelength: 692.9, intensity: 0.68 }
      ]
    }
  ]);
})();
