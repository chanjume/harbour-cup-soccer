// Harbour Cup Soccer — synthesised sound effects (WebAudio, no audio files).
// One file, one job: whistle, kick thump and crowd cheer, all generated at
// run time so the game ships no media and loads nothing from the network.
export function createAudio() {
  let ctx = null;
  let crowdGain = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdGain.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // Filtered noise burst: the crowd roar. Volume follows the crowd meter.
  function noiseBurst(seconds, volume) {
    if (!ensure()) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    playKick() {
      tone(140, 0.09, 'sine', 0.25);
      noiseBurst(0.05, 0.08);
    },
    playPass() {
      tone(220, 0.06, 'triangle', 0.12);
    },
    playWhistle(times = 1) {
      for (let i = 0; i < times; i += 1) tone(2350, 0.28, 'square', 0.06, i * 0.35);
    },
    playCrowdCheer() {
      noiseBurst(1.6, 0.35);
      tone(523, 0.5, 'sine', 0.05);
      tone(659, 0.5, 'sine', 0.05, 0.08);
    },
    playGoalHorn() {
      tone(392, 0.4, 'sawtooth', 0.1);
      tone(523, 0.5, 'sawtooth', 0.1, 0.15);
    },
  };
}
