import { create } from "zustand";
import { displayValue, think, type SearchTrace } from "./ai";
import { playCapture, playPass, playStone, unlockAudio } from "./audio";
import {
  type Point,
  type State,
  cloneState,
  emptyState,
  legalMoves,
  pass,
  play,
  score,
} from "./engine";
import { explainPlay, openingLine, whisperFor } from "./narrate";

export type Phase = "intro" | "table" | "mind";

export type Stats = {
  games: number;
  blackWins: number;
  whiteWins: number;
  captures: number;
};

const STATS_KEY = "five-stats";

function loadStats(): Stats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { games: 0, blackWins: 0, whiteWins: 0, captures: 0 };
    return { games: 0, blackWins: 0, whiteWins: 0, captures: 0, ...JSON.parse(raw) };
  } catch {
    return { games: 0, blackWins: 0, whiteWins: 0, captures: 0 };
  }
}

function saveStats(s: Stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

let watchToken = 0;
let thinkToken = 0;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export interface FiveStore {
  phase: Phase;
  state: State;
  watching: boolean;
  help: boolean;
  line: string;
  whisper: string;
  ghost: Point | null;
  considering: Point | null;
  scanDepth: number;
  trace: SearchTrace | null;
  thinking: boolean;
  stats: Stats;
  recorded: boolean;
  sit: () => void;
  watch: () => void;
  stopWatch: () => void;
  beginMind: () => void;
  leaveMind: () => void;
  toggleHelp: () => void;
  setGhost: (p: Point | null) => void;
  tryPlay: (p: Point) => void;
  pass: () => void;
  newGame: () => void;
}

function applyResult(
  get: () => FiveStore,
  set: (p: Partial<FiveStore>) => void,
  before: State,
  after: State,
  point: Point | "pass",
  captured: Point[],
) {
  const line = explainPlay(before, after, point, captured);
  set({
    state: after,
    line,
    whisper: whisperFor(after),
    considering: null,
    ghost: null,
  });
  if (after.over && !get().recorded) {
    const sc = score(after);
    const stats = { ...get().stats };
    stats.games += 1;
    stats.captures += after.captured[0] + after.captured[1];
    if (sc.result > 0) stats.blackWins += 1;
    else stats.whiteWins += 1;
    saveStats(stats);
    set({ stats, recorded: true });
  }
}

async function presentThought(
  token: number,
  trace: SearchTrace,
  set: (p: Partial<FiveStore>) => void,
) {
  for (const snap of trace.depths) {
    if (token !== thinkToken) return false;
    set({
      scanDepth: snap.depth,
      trace,
      line: `depth ${snap.depth} · ${snap.best}  ${snap.value >= 0 ? "+" : ""}${snap.value.toFixed(1)}`,
    });
    await sleep(160);
  }
  for (const c of trace.candidates.slice(0, 6)) {
    if (token !== thinkToken) return false;
    if (c.point === "pass") continue;
    set({ considering: c.point, trace });
    await sleep(110);
  }
  return token === thinkToken;
}

async function queueAi(get: () => FiveStore, set: (p: Partial<FiveStore>) => void) {
  const s = get().state;
  if (s.over) return;
  const watching = get().watching;
  if (!watching && s.toPlay === 1) return;
  const token = ++thinkToken;
  set({ thinking: true, considering: null });
  await sleep(watching ? 280 + Math.random() * 220 : 80);
  if (token !== thinkToken) return;
  const { move, trace } = think(s, watching ? 220 : 300, watching);
  set({ trace, thinking: true });
  if (get().phase === "mind") {
    const ok = await presentThought(token, trace, set);
    if (!ok) return;
  } else {
    await sleep(120);
  }
  if (token !== thinkToken) return;
  const before = get().state;
  if (before.over) {
    set({ thinking: false, considering: null });
    return;
  }
  if (move === "pass") {
    playPass();
    applyResult(get, set, before, pass(before), "pass", []);
  } else {
    const r = play(before, move);
    if ("illegal" in r) {
      applyResult(get, set, before, pass(before), "pass", []);
    } else {
      playStone(before.toPlay);
      if (r.captured.length) playCapture(r.captured.length);
      applyResult(get, set, before, r.state, move, r.captured);
    }
  }
  set({ thinking: false, considering: null });
  const next = get().state;
  if (get().watching && !next.over) {
    void queueAi(get, set);
  } else if (!get().watching && next.toPlay === 2 && !next.over) {
    void queueAi(get, set);
  }
}

export const useFive = create<FiveStore>((set, get) => ({
  phase: "intro",
  state: emptyState(),
  watching: false,
  help: false,
  line: openingLine(),
  whisper: "The empty point that stares back.",
  ghost: null,
  considering: null,
  scanDepth: 0,
  trace: null,
  thinking: false,
  stats: { games: 0, blackWins: 0, whiteWins: 0, captures: 0 },
  recorded: false,
  sit: () => {
    unlockAudio();
    watchToken += 1;
    thinkToken += 1;
    const stats = typeof window !== "undefined" ? loadStats() : get().stats;
    set({
      phase: "table",
      state: emptyState(),
      watching: false,
      help: false,
      line: openingLine(),
      whisper: "Black takes the first breath.",
      thinking: false,
      considering: null,
      trace: null,
      recorded: false,
      stats,
    });
  },
  watch: () => {
    unlockAudio();
    watchToken += 1;
    thinkToken += 1;
    const stats = typeof window !== "undefined" ? loadStats() : get().stats;
    set({
      phase: "table",
      state: emptyState(),
      watching: true,
      help: false,
      line: "They will play. Watch the liberties.",
      whisper: "Two minds, one small board.",
      thinking: false,
      considering: null,
      trace: null,
      recorded: false,
      stats,
    });
    void queueAi(get, set);
  },
  stopWatch: () => {
    watchToken += 1;
    thinkToken += 1;
    set({ watching: false, thinking: false, considering: null });
  },
  beginMind: () => {
    set({ phase: "mind" });
    if (get().watching && !get().thinking && !get().state.over) {
      void queueAi(get, set);
    }
  },
  leaveMind: () => set({ phase: "table" }),
  toggleHelp: () => set({ help: !get().help }),
  setGhost: (ghost) => set({ ghost }),
  tryPlay: (p) => {
    const { state, watching, thinking } = get();
    if (watching || thinking || state.over || state.toPlay !== 1) return;
    const r = play(state, p);
    if ("illegal" in r) {
      set({ line: `You cannot play there (${r.illegal}).` });
      return;
    }
    unlockAudio();
    playStone(1);
    if (r.captured.length) playCapture(r.captured.length);
    thinkToken += 1;
    applyResult(get, set, state, r.state, p, r.captured);
    if (!get().state.over) void queueAi(get, set);
  },
  pass: () => {
    const { state, watching, thinking } = get();
    if (watching || thinking || state.over || state.toPlay !== 1) return;
    unlockAudio();
    playPass();
    thinkToken += 1;
    applyResult(get, set, state, pass(state), "pass", []);
    if (!get().state.over) void queueAi(get, set);
  },
  newGame: () => {
    const watching = get().watching;
    if (watching) get().watch();
    else get().sit();
  },
}));

export function liveScore(state: State) {
  return score(state);
}

export function liveEval(trace: SearchTrace | null, toPlay: 1 | 2) {
  if (!trace) return 0;
  const last = trace.depths[trace.depths.length - 1];
  if (last) return displayValue(last.value, toPlay);
  return displayValue(trace.parts.area, 1);
}

export { cloneState, legalMoves };
