export const SIZE = 5;
export const N = SIZE * SIZE;
export const KOMI = 0.5;

export type Color = 1 | 2;
export type Point = number;
export type Cell = 0 | Color;

export type State = {
  cells: Uint8Array;
  toPlay: Color;
  ko: number | null;
  hashes: number[];
  captured: [number, number];
  last: Point | "pass" | null;
  passes: number;
  over: boolean;
};

export type PlayOk = { state: State; captured: Point[] };
export type PlayResult = PlayOk | { illegal: string };

export function emptyState(): State {
  return {
    cells: new Uint8Array(N),
    toPlay: 1,
    ko: null,
    hashes: [],
    captured: [0, 0],
    last: null,
    passes: 0,
    over: false,
  };
}

export function cloneState(s: State): State {
  return {
    cells: new Uint8Array(s.cells),
    toPlay: s.toPlay,
    ko: s.ko,
    hashes: s.hashes.slice(),
    captured: [s.captured[0], s.captured[1]],
    last: s.last,
    passes: s.passes,
    over: s.over,
  };
}

export function opp(c: Color): Color {
  return c === 1 ? 2 : 1;
}

export function inBounds(p: number) {
  return p >= 0 && p < N;
}

export function neighbors(p: Point): Point[] {
  const x = p % SIZE;
  const out: Point[] = [];
  if (p - SIZE >= 0) out.push(p - SIZE);
  if (p + SIZE < N) out.push(p + SIZE);
  if (x > 0) out.push(p - 1);
  if (x < SIZE - 1) out.push(p + 1);
  return out;
}

export function coord(p: Point) {
  const col = "ABCDE"[p % SIZE]!;
  const row = SIZE - Math.floor(p / SIZE);
  return `${col}${row}`;
}

export function parseCoord(s: string): Point | null {
  const m = /^([A-Ea-e])([1-5])$/.exec(s.trim());
  if (!m) return null;
  const x = m[1]!.toUpperCase().charCodeAt(0) - 65;
  const y = SIZE - Number(m[2]);
  return y * SIZE + x;
}

export function hashOf(cells: Uint8Array, toPlay: Color) {
  let h = toPlay + 1;
  for (let i = 0; i < N; i++) h = (h * 3 + cells[i]!) | 0;
  return h;
}

export function groupAt(cells: Uint8Array, p: Point) {
  const color = cells[p] as Cell;
  const stones: Point[] = [];
  const liberties = new Set<Point>();
  if (color === 0) return { stones, liberties, color };
  const seen = new Uint8Array(N);
  const stack = [p];
  seen[p] = 1;
  while (stack.length) {
    const q = stack.pop()!;
    stones.push(q);
    for (const n of neighbors(q)) {
      const v = cells[n]!;
      if (v === 0) liberties.add(n);
      else if (v === color && !seen[n]) {
        seen[n] = 1;
        stack.push(n);
      }
    }
  }
  return { stones, liberties, color };
}

function removeGroup(cells: Uint8Array, stones: Point[]) {
  for (const p of stones) cells[p] = 0;
}

export function play(state: State, point: Point): PlayResult {
  if (state.over) return { illegal: "over" };
  if (!inBounds(point)) return { illegal: "off-board" };
  if (state.cells[point] !== 0) return { illegal: "occupied" };
  if (state.ko === point) return { illegal: "ko" };

  const color = state.toPlay;
  const next = cloneState(state);
  next.cells[point] = color;

  const taken: Point[] = [];
  const seen = new Set<Point>();
  for (const n of neighbors(point)) {
    if (next.cells[n] !== opp(color) || seen.has(n)) continue;
    const g = groupAt(next.cells, n);
    for (const s of g.stones) seen.add(s);
    if (g.liberties.size === 0) {
      removeGroup(next.cells, g.stones);
      taken.push(...g.stones);
    }
  }

  const own = groupAt(next.cells, point);
  if (own.liberties.size === 0) return { illegal: "suicide" };

  const h = hashOf(next.cells, opp(color));
  if (state.hashes.includes(h)) return { illegal: "superko" };

  next.captured[color === 1 ? 0 : 1] += taken.length;
  next.ko = taken.length === 1 && own.stones.length === 1 ? taken[0]! : null;
  next.toPlay = opp(color);
  next.last = point;
  next.passes = 0;
  next.hashes = [...state.hashes, h];
  if (next.hashes.length > 64) next.hashes = next.hashes.slice(-64);
  return { state: next, captured: taken };
}

export function pass(state: State): State {
  if (state.over) return state;
  const next = cloneState(state);
  next.toPlay = opp(state.toPlay);
  next.last = "pass";
  next.passes = state.passes + 1;
  next.ko = null;
  next.hashes = [...state.hashes, hashOf(next.cells, next.toPlay)];
  if (next.passes >= 2) next.over = true;
  return next;
}

export function whyIllegal(state: State, point: Point): string | null {
  const r = play(state, point);
  return "illegal" in r ? r.illegal : null;
}

export function legalMoves(state: State): Point[] {
  const moves: Point[] = [];
  if (state.over) return moves;
  for (let p = 0; p < N; p++) {
    if (state.cells[p] !== 0) continue;
    if (!("illegal" in play(state, p))) moves.push(p);
  }
  return moves;
}

export type AreaScore = {
  black: number;
  white: number;
  komi: number;
  blackArea: number;
  whiteArea: number;
  result: number;
};

export function score(state: State): AreaScore {
  const cells = state.cells;
  const seen = new Uint8Array(N);
  let black = 0;
  let white = 0;
  for (let p = 0; p < N; p++) {
    if (cells[p] === 1) black += 1;
    else if (cells[p] === 2) white += 1;
  }
  for (let p = 0; p < N; p++) {
    if (cells[p] !== 0 || seen[p]) continue;
    const region: Point[] = [];
    const stack = [p];
    seen[p] = 1;
    let touchesB = false;
    let touchesW = false;
    while (stack.length) {
      const q = stack.pop()!;
      region.push(q);
      for (const n of neighbors(q)) {
        const v = cells[n]!;
        if (v === 1) touchesB = true;
        else if (v === 2) touchesW = true;
        else if (!seen[n]) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    if (touchesB && !touchesW) black += region.length;
    else if (touchesW && !touchesB) white += region.length;
  }
  const result = black - (white + KOMI);
  return {
    black,
    white: white + KOMI,
    komi: KOMI,
    blackArea: black,
    whiteArea: white,
    result,
  };
}

export function libertiesOf(cells: Uint8Array, color: Color) {
  let n = 0;
  const seen = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    if (cells[p] !== color || seen[p]) continue;
    const g = groupAt(cells, p);
    for (const s of g.stones) seen[s] = 1;
    n += g.liberties.size;
  }
  return n;
}

export function atariGroups(cells: Uint8Array, color: Color) {
  const groups: { stones: Point[]; liberties: Point[] }[] = [];
  const seen = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    if (cells[p] !== color || seen[p]) continue;
    const g = groupAt(cells, p);
    for (const s of g.stones) seen[s] = 1;
    if (g.liberties.size === 1) {
      groups.push({ stones: g.stones, liberties: [...g.liberties] });
    }
  }
  return groups;
}

export function eyesOf(cells: Uint8Array, color: Color) {
  let eyes = 0;
  for (let p = 0; p < N; p++) {
    if (cells[p] !== 0) continue;
    const ns = neighbors(p);
    if (ns.length < 2) continue;
    if (ns.every((n) => cells[n] === color)) eyes += 1;
  }
  return eyes;
}
