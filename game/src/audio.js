// Tiny WebAudio sound effects, synthesized at run time: no audio files are
// shipped. A cannon is filtered noise, a pickup is a bright blip, a hit is a
// low thud, and the win is a little rising arpeggio. Everything is quiet until
// the player first interacts, as browsers require.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        ctx = new AudioContext();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function blip(freq, seconds, type, gainValue, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  }

  function noise(seconds, filterFreq, gainValue) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const length = Math.floor(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(ac.destination);
    source.start();
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Silence everything (used while staging a screenshot). */
    quiet() {
      muted = true;
    },
    cannon() {
      noise(0.45, 320, 0.5);
      blip(90, 0.25, 'sine', 0.25, 45);
    },
    enemyCannon() {
      noise(0.35, 260, 0.22);
    },
    pickup() {
      blip(660, 0.12, 'triangle', 0.18, 990);
    },
    coin() {
      blip(880, 0.1, 'square', 0.1, 1320);
      blip(1320, 0.14, 'square', 0.08, 1760);
    },
    hit() {
      noise(0.2, 200, 0.4);
      blip(70, 0.2, 'sawtooth', 0.2, 40);
    },
    sink() {
      noise(0.9, 180, 0.4);
      blip(160, 0.8, 'sine', 0.2, 40);
    },
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        window.setTimeout(() => blip(freq, 0.3, 'triangle', 0.18), i * 130);
      });
    },
    lose() {
      [392, 330, 262, 196].forEach((freq, i) => {
        window.setTimeout(() => blip(freq, 0.35, 'sawtooth', 0.12), i * 160);
      });
    },
  };
}
