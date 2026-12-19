const DRONE = [55, 82.41, 123.47];
const SCALE = [220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33, 659.25];

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

export function createResonance() {
  let ctx = null;
  let master = null;
  let droneGain = null;
  let started = false;
  let enabled = false;

  function ensure() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();

    master = ctx.createGain();
    master.gain.value = 0.055;
    master.connect(ctx.destination);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 340;
    lowpass.Q.value = 0.7;
    lowpass.connect(master);

    droneGain = ctx.createGain();
    droneGain.gain.value = 0.0001;
    droneGain.connect(lowpass);

    const levels = [0.62, 0.3, 0.18];
    DRONE.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = levels[index];
      osc.connect(gain);
      gain.connect(droneGain);
      osc.start();
    });
    started = true;
  }

  function ramp(param, value, seconds) {
    const now = ctx.currentTime;
    const current = Math.max(param.value, 0.0001);
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.exponentialRampToValueAtTime(Math.max(value, 0.0001), now + seconds);
  }

  return {
    async setEnabled(next) {
      ensure();
      if (!started) return;
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch (error) {
          return;
        }
      }
      enabled = next;
      ramp(droneGain.gain, next ? 1 : 0.0001, next ? 1.15 : 0.55);
    },
    chime(nx, ny) {
      if (!enabled || !ctx || ctx.state !== 'running') return;
      const index = Math.round((1 - clamp01(ny)) * (SCALE.length - 1));
      const freq = SCALE[index];
      const now = ctx.currentTime;

      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp01(nx) * 2 - 1;
      panner.connect(ctx.destination);

      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(0.07, now + 0.018);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      envelope.connect(panner);

      [freq, freq * 2].forEach((tone, partial) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = tone;
        const gain = ctx.createGain();
        gain.gain.value = partial === 0 ? 0.85 : 0.38;
        osc.connect(gain);
        gain.connect(envelope);
        osc.start(now);
        osc.stop(now + 1.4);
      });
    },
    dispose() {
      if (!ctx) return;
      ctx.close();
      ctx = null;
      started = false;
      enabled = false;
    },
  };
}
