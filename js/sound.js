// Tiny synthesized desk sounds. Nothing plays until the person has touched the page.
export function createSound() {
  let ac = null,
    master = null,
    enabled = true;
  let lastRattle = 0,
    lastKnock = 0;
  // browsers refuse audio before the first gesture, so stay silent until there has been one
  let armed = false;
  const arm = () => {
    armed = true;
  };
  for (const type of ["pointerdown", "keydown"])
    window.addEventListener(type, arm, { capture: true, once: true });

  function ctx() {
    if (!enabled || !armed) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.5;
      master.connect(ac.destination);
    }
    if (ac.state === "suspended") void ac.resume(); // resumes inside the user gesture
    return ac;
  }

  function noiseBuffer(a, dur) {
    const b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++)
      d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    return b;
  }

  function tone(
    freq,
    dur,
    { type = "sine", gain = 0.3, slide = 0, delay = 0, q } = {},
  ) {
    const a = ctx();
    if (!a) return;
    const t = a.currentTime + delay;
    const o = a.createOscillator(),
      g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide)
      o.frequency.exponentialRampToValueAtTime(
        Math.max(20, freq * slide),
        t + dur,
      );
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (q) {
      const f = a.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = q;
      o.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function thud(freq, dur, gain) {
    const a = ctx();
    if (!a) return;
    const t = a.currentTime;
    const src = a.createBufferSource();
    src.buffer = noiseBuffer(a, dur);
    const f = a.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq;
    const g = a.createGain();
    g.gain.value = gain;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
  }

  return {
    get enabled() {
      return enabled;
    },
    set enabled(v) {
      enabled = v;
      if (!v && ac) void ac.suspend();
    },
    unlock() {
      ctx();
    },
    pick() {
      tone(520, 0.08, { type: "triangle", gain: 0.12, slide: 1.4 });
    },
    knock(k = 0.5) {
      const now = performance.now();
      if (now - lastKnock < 40) return;
      lastKnock = now;
      thud(700 + k * 900, 0.09, 0.25 + k * 0.4);
      tone(180 + k * 60, 0.08, {
        type: "sine",
        gain: 0.1 + k * 0.15,
        slide: 0.6,
      });
    },
    clack(k = 0.5) {
      const now = performance.now();
      if (now - lastKnock < 30) return;
      lastKnock = now;
      tone(900 + Math.random() * 400, 0.05, {
        type: "square",
        gain: 0.04 + k * 0.08,
        q: 6,
      });
    },
    rattle(k = 0.5) {
      const now = performance.now();
      if (now - lastRattle < 60) return;
      lastRattle = now;
      tone(2600 + Math.random() * 900, 0.03, {
        type: "square",
        gain: 0.03 + k * 0.05,
        q: 12,
      });
    },
    dock() {
      thud(1800, 0.05, 0.6);
      tone(320, 0.06, { type: "square", gain: 0.08, q: 4 });
    },
    boot() {
      thud(240, 0.35, 0.7);
      tone(60, 0.5, { type: "sine", gain: 0.25, slide: 1.8 });
      tone(15600, 1.2, { type: "sine", gain: 0.012, delay: 0.1 });
      tone(660, 0.12, { type: "triangle", gain: 0.08, delay: 0.32 });
      tone(990, 0.18, { type: "triangle", gain: 0.08, delay: 0.42 });
    },
    off() {
      tone(400, 0.25, { type: "sine", gain: 0.1, slide: 0.2 });
    },
    eject() {
      tone(300, 0.14, { type: "triangle", gain: 0.12, slide: 2.2 });
    },
    squeak() {
      tone(1200, 0.16, { type: "sawtooth", gain: 0.05, slide: 1.5, q: 3 });
      tone(1700, 0.12, { type: "sine", gain: 0.07, slide: 1.25, delay: 0.05 });
    },
    meow() {
      tone(520, 0.32, { type: "sawtooth", gain: 0.05, slide: 1.4, q: 2 });
      tone(700, 0.22, { type: "sine", gain: 0.06, slide: 0.7, delay: 0.14 });
    },
    lamp() {
      thud(3000, 0.03, 0.5);
      tone(1400, 0.03, { type: "square", gain: 0.04 });
    },
  };
}
