// Every sound the game makes, synthesised with WebAudio: no audio files are
// shipped, so the game loads nothing over the network and nothing at all from
// disk but its own code. Sounds start only after the player's first gesture,
// which is when browsers allow audio to begin.

/** Build the sound board. Call `unlock()` from a user gesture before playing. */
export function createAudio() {
  let context = null;
  let unlocked = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    return context;
  }

  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    unlocked = true;
  }

  /** A short filtered-noise thump: a boot striking the ball. */
  function kick(power) {
    if (!unlocked) return;
    const ctx = ensure();
    if (!ctx) return;
    const time = ctx.currentTime;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.09), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420 + power * 500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5 + power * 0.4, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(time);
  }

  /** A referee whistle: two sharp tones, the second longer. */
  function whistle(long) {
    if (!unlocked) return;
    const ctx = ensure();
    if (!ctx) return;
    const time = ctx.currentTime;
    const notes = long ? [[0, 0.35], [0.4, 0.8]] : [[0, 0.22]];
    for (const [offset, length] of notes) {
      const oscillator = ctx.createOscillator();
      oscillator.type = 'square';
      oscillator.frequency.value = 2350;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time + offset);
      gain.gain.exponentialRampToValueAtTime(0.12, time + offset + 0.02);
      gain.gain.setValueAtTime(0.12, time + offset + length - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + offset + length);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(time + offset);
      oscillator.stop(time + offset + length + 0.05);
    }
  }

  /** A crowd roar: rising filtered noise that swells and fades over two seconds. */
  function cheer() {
    if (!unlocked) return;
    const ctx = ensure();
    if (!ctx) return;
    const time = ctx.currentTime;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.5, time + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 2);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(time);
    source.stop(time + 2.1);
  }

  return { unlock, kick, whistle, cheer };
}
