// Drive noises made with the Web Audio API, so there are no audio files.
// Silent until the visitor switches sound on.

export function createSound() {
  let context = null;
  let hum = null;
  let enabled = false;

  function tone(frequency, delay, length, volume, type = "square") {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }

  return {
    toggle() {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      enabled = !enabled;
      if (enabled) {
        context ??= new Audio();
        context.resume();
        // Quiet spindle hum.
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = 90;
        gain.gain.value = 0.025;
        oscillator.connect(gain).connect(context.destination);
        oscillator.start();
        hum = oscillator;
        tone(660, 0, 0.1, 0.05);
      } else {
        hum?.stop();
        hum = null;
      }
      return enabled;
    },
    seek() {
      if (!enabled) return;
      [0, 0.05, 0.09, 0.17].forEach((delay, i) => tone(140 + i * 60, delay, 0.03, 0.07));
    },
    found() {
      if (!enabled) return;
      tone(523, 0.2, 0.15, 0.06, "triangle");
      tone(784, 0.3, 0.25, 0.06, "triangle");
    },
    miss() {
      if (!enabled) return;
      tone(110, 0.2, 0.2, 0.07);
    },
    complete() {
      if (!enabled) return;
      [392, 523, 659, 784, 1047].forEach((note, i) => tone(note, 0.3 + i * 0.13, 0.4, 0.06, "triangle"));
    },
  };
}
