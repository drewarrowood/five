let ctx: AudioContext | null = null;

function ac() {
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  try {
    ac();
  } catch {
    /* ignore */
  }
}

function blip(freq: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const a = ac();
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function playStone(color: 1 | 2) {
  try {
    blip(color === 1 ? 220 : 330, 0.09, 0.07, "triangle");
  } catch {
    /* ignore */
  }
}

export function playCapture(n: number) {
  try {
    blip(140, 0.16 + n * 0.04, 0.08, "sine");
  } catch {
    /* ignore */
  }
}

export function playPass() {
  try {
    blip(180, 0.05, 0.03, "sine");
  } catch {
    /* ignore */
  }
}
