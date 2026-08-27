import {
  N,
  SIZE,
  type Color,
  type Point,
  type State,
  coord,
  legalMoves,
  libertiesOf,
  opp,
  pass,
  play,
  score,
} from "./engine";

export type EvalParts = {
  area: number;
  liberties: number;
  center: number;
};

export type Candidate = {
  point: Point | "pass";
  name: string;
  value: number;
};

export type DepthSnap = {
  depth: number;
  best: string;
  value: number;
  nodes: number;
};

export type SearchTrace = {
  depths: DepthSnap[];
  candidates: Candidate[];
  parts: EvalParts;
  pv: string[];
  nodes: number;
  ms: number;
};

const AREA_W = 1;
const LIB_W = 0.35;
const CENTER_W = 0.18;

function centerDist(p: Point) {
  const x = p % SIZE;
  const y = Math.floor(p / SIZE);
  return Math.abs(x - 2) + Math.abs(y - 2);
}

export function evalParts(state: State, color: Color): EvalParts {
  const sc = score(state);
  const area = color === 1 ? sc.blackArea - sc.whiteArea : sc.whiteArea - sc.blackArea;
  const libs = libertiesOf(state.cells, color) - libertiesOf(state.cells, opp(color));
  let own = 0;
  let theirs = 0;
  let nOwn = 0;
  let nTheirs = 0;
  for (let p = 0; p < N; p++) {
    const v = state.cells[p]!;
    if (v === color) {
      own += centerDist(p);
      nOwn += 1;
    } else if (v === opp(color)) {
      theirs += centerDist(p);
      nTheirs += 1;
    }
  }
  const ownAvg = nOwn ? own / nOwn : 3;
  const theirAvg = nTheirs ? theirs / nTheirs : 3;
  const center = theirAvg - ownAvg;
  return { area, liberties: libs, center };
}

export function evalState(state: State, color: Color) {
  const p = evalParts(state, color);
  return AREA_W * p.area + LIB_W * p.liberties + CENTER_W * p.center;
}

function orderMoves(moves: Point[], varied: boolean) {
  return moves
    .map((p) => {
      const d = centerDist(p);
      const x = p % SIZE;
      const y = Math.floor(p / SIZE);
      const edge = x === 0 || x === 4 || y === 0 || y === 4 ? 1 : 0;
      const corner = (x === 0 || x === 4) && (y === 0 || y === 4) ? 1 : 0;
      const jitter = varied ? Math.random() * 0.6 : 0;
      return { p, key: -d * 2.4 - edge * 3.2 - corner * 8 + jitter };
    })
    .sort((a, b) => b.key - a.key)
    .map((m) => m.p);
}

type Ctx = { nodes: number; deadline: number };

function negamax(
  state: State,
  depth: number,
  alpha: number,
  beta: number,
  color: Color,
  ctx: Ctx,
): number {
  ctx.nodes += 1;
  if (state.over || depth === 0 || performance.now() > ctx.deadline) {
    return evalState(state, color);
  }
  const moves = orderMoves(legalMoves(state), false);
  let best = -Infinity;
  if (moves.length === 0) {
    const passed = pass(state);
    return -negamax(passed, depth - 1, -beta, -alpha, opp(color), ctx);
  }
  for (const m of moves) {
    const r = play(state, m);
    if ("illegal" in r) continue;
    const v = -negamax(r.state, depth - 1, -beta, -alpha, opp(color), ctx);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
    if (performance.now() > ctx.deadline) break;
  }
  if (best === -Infinity) return evalState(state, color);
  return best;
}

function greedyLine(state: State, plies: number): string[] {
  const line: string[] = [];
  let s = state;
  for (let i = 0; i < plies; i++) {
    if (s.over) break;
    const moves = orderMoves(legalMoves(s), false);
    if (moves.length === 0) {
      s = pass(s);
      line.push("pass");
      continue;
    }
    let best: Point | null = null;
    let bestV = -Infinity;
    for (const m of moves) {
      const r = play(s, m);
      if ("illegal" in r) continue;
      const v = -evalState(r.state, r.state.toPlay);
      if (v > bestV) {
        bestV = v;
        best = m;
      }
    }
    if (best === null) break;
    const r = play(s, best);
    if ("illegal" in r) break;
    line.push(coord(best));
    s = r.state;
  }
  return line;
}

export function think(
  state: State,
  budgetMs = 280,
  varied = false,
): { move: Point | "pass"; trace: SearchTrace } {
  const start = performance.now();
  const color = state.toPlay;
  const ctx: Ctx = { nodes: 0, deadline: start + budgetMs };
  const moves = orderMoves(legalMoves(state), varied);
  const parts = evalParts(state, 1);
  const depths: DepthSnap[] = [];
  let bestMove: Point = moves[0] ?? 12;
  let bestValue = -Infinity;

  if (state.over || moves.length === 0) {
    return {
      move: "pass",
      trace: { depths, candidates: [], parts, pv: ["pass"], nodes: 0, ms: 0 },
    };
  }

  const maxDepth = 5;
  for (let d = 1; d <= maxDepth; d++) {
    let localBest: Point = bestMove;
    let localVal = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;
    for (const m of moves) {
      if (performance.now() > ctx.deadline && d > 1) break;
      const r = play(state, m);
      if ("illegal" in r) continue;
      const v = -negamax(r.state, d - 1, -beta, -alpha, opp(color), ctx);
      if (v > localVal) {
        localVal = v;
        localBest = m;
      }
      if (v > alpha) alpha = v;
    }
    if (performance.now() > ctx.deadline && d > 1 && localVal === -Infinity) break;
    if (localVal > -Infinity) {
      bestMove = localBest;
      bestValue = localVal;
      depths.push({
        depth: d,
        best: coord(localBest),
        value: localVal,
        nodes: ctx.nodes,
      });
    }
    if (performance.now() > ctx.deadline) break;
  }

  const candidates: Candidate[] = [];
  for (const m of moves) {
    const r = play(state, m);
    if ("illegal" in r) continue;
    const value = -evalState(r.state, r.state.toPlay);
    candidates.push({ point: m, name: coord(m), value });
  }
  candidates.sort((a, b) => b.value - a.value);

  let applied = state;
  const placed = play(state, bestMove);
  if (!("illegal" in placed)) applied = placed.state;
  const pv = [coord(bestMove), ...greedyLine(applied, 3)];

  return {
    move: bestMove,
    trace: {
      depths,
      candidates: candidates.slice(0, 8),
      parts,
      pv,
      nodes: ctx.nodes,
      ms: performance.now() - start,
    },
  };
}

export function displayValue(value: number, toPlay: Color) {
  return toPlay === 1 ? value : -value;
}
