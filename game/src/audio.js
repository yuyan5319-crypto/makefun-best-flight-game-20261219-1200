// Engine and event sounds, synthesised live: a puttering prop whose pitch
// follows the throttle, wind that rises with speed, and a brass chime when
// a ring is threaded. Starts on the first key press, M mutes.

export function makeAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function start() {
    if (ctx) { ctx.resume?.(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return; }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    // Wind: looped filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function chime(freq = 880, seconds = 0.35) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }

  return {
    start,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    ring() { chime(988, 0.4); setTimeout(() => chime(1319, 0.5), 90); },
    thud() { chime(96, 0.5); },
    update(state) {
      if (!ctx || muted) return;
      const flying = state.phase === 'flying' || state.phase === 'landed';
      engineOsc.frequency.value = 52 + state.throttle * 88 + state.speed * 0.12;
      engineGain.gain.value = flying ? 0.028 + state.throttle * 0.05 : 0;
      windGain.gain.value = flying ? Math.min(0.06, state.speed / 3200) : 0;
    },
  };
}
