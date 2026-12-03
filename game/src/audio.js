// Synthesized sound effects, no audio files: a WebAudio engine hum that follows
// the player's speed, skid noise, countdown beeps and lap chimes.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      // Looping noise buffer for skids.
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buf;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter).connect(skidGain).connect(ctx.destination);
      skidSrc.start();
    } catch {
      ctx = null;
    }
  }

  function beep(freq, dur, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    /** Call from any user gesture: browsers block audio before one. */
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    /** Continuous engine + skid levels, called every frame while racing. */
    update(speedNorm, drifting, racing) {
      if (!ctx || muted || !racing) {
        if (engineGain) engineGain.gain.value = 0;
        if (skidGain) skidGain.gain.value = 0;
        return;
      }
      engineOsc.frequency.value = 55 + speedNorm * 165;
      engineFilter.frequency.value = 500 + speedNorm * 1800;
      engineGain.gain.value = 0.05 + speedNorm * 0.05;
      skidGain.gain.value = drifting ? 0.09 : 0;
    },
    countBeep(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.16, 0.22);
    },
    lapChime() {
      beep(660, 0.14, 0.2);
      beep(990, 0.22, 0.2, 0.12);
    },
    overtake() {
      beep(1180, 0.08, 0.12);
    },
    finishFanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.3, 0.2, i * 0.13));
    },
  };
}
