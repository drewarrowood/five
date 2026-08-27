import {
  type Color,
  type Point,
  type State,
  atariGroups,
  coord,
  eyesOf,
  groupAt,
  opp,
  score,
} from "./engine";

const WHISPERS = [
  "The empty point that stares back.",
  "Do not fill what already lives.",
  "A second eye is a kind of silence.",
  "Leave the dying stone. It teaches the living.",
  "The center is a rumor. The edge is a fact.",
  "Capture is louder than territory. Territory lasts.",
  "If it has one liberty, it is already speaking.",
  "Ko is a door you may not walk through twice.",
  "The board is small. That is the difficulty.",
  "Play the stone that makes two meanings.",
  "What you surround, you already own.",
  "A group with no eyes is a guest.",
  "Patience is also a move.",
  "The corner looks generous. It is a trap for the greedy.",
  "Count the breaths around a stone. That is its life.",
];

export function whisperFor(state: State) {
  let h = state.toPlay * 17 + state.hashes.length * 13;
  for (let i = 0; i < state.cells.length; i++) h = (h + state.cells[i]! * (i + 3)) | 0;
  return WHISPERS[Math.abs(h) % WHISPERS.length]!;
}

export function explainPlay(
  before: State,
  after: State,
  point: Point | "pass",
  captured: Point[],
): string {
  const color = before.toPlay;
  const who = color === 1 ? "Black" : "White";
  if (point === "pass") {
    if (after.over) {
      const sc = score(after);
      const winner = sc.result > 0 ? "Black" : "White";
      return `Two passes. The board is still. ${winner} by ${Math.abs(sc.result).toFixed(1)} — stones and the empty they enclose, plus White’s half-point komi.`;
    }
    return `${who} passes. The other may still play. Two passes in a row ends the game.`;
  }

  const name = coord(point);
  const g = groupAt(after.cells, point);
  const libs = g.liberties.size;

  if (before.cells.every((c) => c === 0)) {
    if (libs === 4) {
      return `${who} plays ${name}. A stone lives by its liberties — the empty points touching it. This one has four.`;
    }
    return `${who} opens at ${name}. Liberties are the empty points beside a stone. Run out, and it comes off.`;
  }

  if (captured.length) {
    const n = captured.length;
    const word = n === 1 ? "stone comes" : "stones come";
    return `${who} plays ${name} and ${n} ${word} off. A group with no liberties is captured.`;
  }

  const oppAtari = atariGroups(after.cells, opp(color));
  if (oppAtari.length) {
    const stones = oppAtari[0]!.stones.map(coord).join("·");
    return `${who} plays ${name}. ${stones} is in atari — one liberty left. One more touch and it dies.`;
  }

  const ownAtari = atariGroups(after.cells, color);
  if (ownAtari.some((ag) => ag.stones.includes(point))) {
    return `${who} plays ${name} into atari. One liberty. The next stone there would kill it.`;
  }

  if (after.ko !== null) {
    return `${who} takes at ${name}. Ko: the recapture point is forbidden for one turn, or the board would repeat.`;
  }

  const eyes = eyesOf(after.cells, color);
  if (eyes >= 2) {
    return `${who} plays ${name}. Two eyes. A group that keeps two untouched empties inside cannot be killed.`;
  }

  if (libs === 1) {
    return `${who} plays ${name}. One liberty remains. That is atari.`;
  }

  if (libs === 2) {
    return `${who} plays ${name}. Two liberties — breathing, but not safe.`;
  }

  if (g.stones.length > 1) {
    return `${who} connects at ${name}. The group now shares ${libs} liberties.`;
  }

  return `${who} plays ${name}. ${libs} liberties.`;
}

export function openingLine(): string {
  return "Black plays first. Stones need liberties. Surround a group until it has none, and it comes off the board.";
}

export function helpCards() {
  return [
    {
      title: "Liberties",
      body: "Empty points beside a stone. A group shares them. Zero liberties, and the stones come off.",
    },
    {
      title: "Atari",
      body: "One liberty left. The next play on that point captures.",
    },
    {
      title: "Capture",
      body: "Fill the last liberty of an enemy group. Those stones leave. You keep the count.",
    },
    {
      title: "Ko",
      body: "A repeating capture is forbidden for one turn. Play elsewhere first, then take back.",
    },
    {
      title: "Two eyes",
      body: "Two separate empty points inside a group. It cannot be killed. That is life.",
    },
    {
      title: "Counting",
      body: "Chinese area: every stone plus every empty it surrounds. White is given half a point (komi).",
    },
  ];
}

export function toPlayName(c: Color) {
  return c === 1 ? "Black" : "White";
}
