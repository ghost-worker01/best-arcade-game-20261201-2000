// Synthesized sound effects with plain WebAudio oscillators — no audio files,
// no network, nothing loaded. The context is created on the first real user
// gesture, so screenshots and silent play never touch it.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Unlock (and resume) the context from a user gesture. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freqFrom, freqTo, duration, type, volume, delay) {
    if (muted || !ensure()) return;
    const start = context.currentTime + (delay || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** A matched ember: a bright rising chime, higher with the combo. */
  function catchEmber(combo) {
    const base = 520 + Math.min(combo, 20) * 18;
    tone(base, base * 1.6, 0.14, 'sine', 0.5, 0);
    tone(base * 2, base * 2.4, 0.1, 'triangle', 0.2, 0.02);
  }

  /** A wrong colour: a dull low thud. */
  function wrongColor() {
    tone(180, 90, 0.18, 'square', 0.25, 0);
  }

  /** A void shard hit: a harsh falling saw. */
  function shardHit() {
    tone(320, 60, 0.35, 'sawtooth', 0.4, 0);
    tone(160, 40, 0.3, 'square', 0.25, 0.05);
  }

  /** A supernova: a sparkling arpeggio. */
  function supernova() {
    tone(880, 880, 0.09, 'sine', 0.4, 0);
    tone(1174, 1174, 0.09, 'sine', 0.35, 0.07);
    tone(1568, 2093, 0.16, 'sine', 0.35, 0.14);
  }

  /** Attuning to a new colour: a short click. */
  function attune() {
    tone(700, 940, 0.06, 'triangle', 0.3, 0);
  }

  /** A wave cleared: a rising three-note fanfare. */
  function waveClear() {
    tone(523, 523, 0.12, 'triangle', 0.4, 0);
    tone(659, 659, 0.12, 'triangle', 0.4, 0.1);
    tone(784, 1046, 0.2, 'triangle', 0.4, 0.2);
  }

  /** Game over: a slow descending line. */
  function gameOver() {
    tone(392, 392, 0.18, 'triangle', 0.35, 0);
    tone(311, 311, 0.18, 'triangle', 0.35, 0.18);
    tone(233, 155, 0.4, 'triangle', 0.35, 0.36);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { unlock, catchEmber, wrongColor, shardHit, supernova, attune, waveClear, gameOver, toggleMute, isMuted };
}
