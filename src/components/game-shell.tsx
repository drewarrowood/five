import { useEffect, type ReactNode } from "react";
import { Board } from "@/components/board";
import { Mind } from "@/components/mind";
import { helpCards } from "@/lib/go/narrate";
import { score } from "@/lib/go/engine";
import { useFive } from "@/lib/go/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function GameShell() {
  const phase = useFive((s) => s.phase);
  useEffect(() => {
    useFive.setState({ stats: loadSafe() });
  }, []);
  if (phase === "intro") return <Intro />;
  if (phase === "mind") return <Mind />;
  return <Table />;
}

function loadSafe() {
  try {
    const raw = localStorage.getItem("five-stats");
    if (!raw) return { games: 0, blackWins: 0, whiteWins: 0, captures: 0 };
    return { games: 0, blackWins: 0, whiteWins: 0, captures: 0, ...JSON.parse(raw) };
  } catch {
    return { games: 0, blackWins: 0, whiteWins: 0, captures: 0 };
  }
}

function Intro() {
  const sit = useFive((s) => s.sit);
  const watch = useFive((s) => s.watch);
  const stats = useFive((s) => s.stats);
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-end px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-16 md:justify-center">
      <p className="text-xs font-medium uppercase tracking-widest text-muted">A game of Go</p>
      <h1 className="font-display mt-3 text-8xl leading-none tracking-tight">Five</h1>
      <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
        A 5×5 board. The whole game, small enough to hold.
      </p>
      {stats.games > 0 && (
        <p className="mt-4 font-mono text-xs tabular-nums text-subtle">
          {stats.games} games · Black {stats.blackWins} · White {stats.whiteWins} · {stats.captures} taken
        </p>
      )}
      <div className="mt-10 flex flex-col gap-2 sm:flex-row">
        <Button className="h-12 rounded-2xl sm:flex-1" onClick={sit}>
          Sit down
        </Button>
        <Button variant="secondary" className="h-12 rounded-2xl sm:flex-1" onClick={watch}>
          Watch them play
        </Button>
      </div>
    </div>
  );
}

function Table() {
  const state = useFive((s) => s.state);
  const line = useFive((s) => s.line);
  const whisper = useFive((s) => s.whisper);
  const watching = useFive((s) => s.watching);
  const thinking = useFive((s) => s.thinking);
  const help = useFive((s) => s.help);
  const pass = useFive((s) => s.pass);
  const newGame = useFive((s) => s.newGame);
  const toggleHelp = useFive((s) => s.toggleHelp);
  const beginMind = useFive((s) => s.beginMind);
  const watch = useFive((s) => s.watch);
  const stopWatch = useFive((s) => s.stopWatch);
  const sit = useFive((s) => s.sit);
  const sc = score(state);
  const turn =
    state.over
      ? sc.result > 0
        ? "Black wins"
        : "White wins"
      : watching || thinking
        ? state.toPlay === 2
          ? "White is considering"
          : "Black is considering"
        : state.toPlay === 1
          ? "your move"
          : "White is considering";

  return (
    <div className="flex min-h-dvh flex-col bg-bg px-4 pb-[max(0.8rem,env(safe-area-inset-bottom))] pt-[max(0.7rem,env(safe-area-inset-top))]">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-3xl leading-none">Five</p>
          <p className="mt-1 text-sm text-muted">{turn}</p>
        </div>
        <div className="flex gap-1">
          <IconButton
            label={watching ? "Stop watching" : "Watch"}
            onClick={() => (watching ? stopWatch() : watch())}
          >
            <EyeIcon />
          </IconButton>
          <IconButton label="See the thinking" onClick={beginMind}>
            <BrainIcon />
          </IconButton>
        </div>
      </header>

      <div className="mx-auto flex w-full min-h-0 max-w-lg flex-1 flex-col md:max-w-4xl md:grid md:grid-cols-[1fr_18rem] md:items-stretch md:gap-8">
        <div className="mt-3 min-h-64 flex-1 md:mt-4">
          <Board />
        </div>
        <div className="mt-3 flex flex-col md:mt-4">
          <div className="flex items-end justify-between gap-4">
            <Score label="Black" value={sc.black.toFixed(1)} sub={`${state.captured[0]} taken`} />
            <Score label="White" value={sc.white.toFixed(1)} sub={`${state.captured[1]} taken`} align="right" />
          </div>
          <p className="mt-4 min-h-10 text-sm leading-relaxed text-muted italic">{whisper}</p>
          <p className="mt-3 min-h-16 text-sm leading-relaxed text-fg/90">{line}</p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="secondary"
              className="h-11 flex-1 rounded-xl"
              onClick={pass}
              disabled={watching || thinking || state.over || state.toPlay !== 1}
            >
              Pass
            </Button>
            <Button variant="secondary" className="h-11 flex-1 rounded-xl" onClick={newGame}>
              New
            </Button>
            <Button variant="secondary" className="h-11 flex-1 rounded-xl" onClick={toggleHelp}>
              How
            </Button>
          </div>
          <button type="button" className="mt-3 self-start text-sm text-subtle hover:text-muted" onClick={sit}>
            Leave the table
          </button>
        </div>
      </div>

      {help && <Help onClose={toggleHelp} />}
    </div>
  );
}

function Score({
  label,
  value,
  sub,
  align,
}: {
  label: string;
  value: string;
  sub: string;
  align?: "right";
}) {
  return (
    <div className={cn(align === "right" && "text-right")}>
      <p className="text-xs uppercase tracking-widest text-subtle">{label}</p>
      <p className="font-display text-4xl leading-none tabular-nums">{value}</p>
      <p className="mt-1 font-mono text-xs tabular-nums text-subtle">{sub}</p>
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full text-muted hover:text-fg"
    >
      {children}
    </button>
  );
}

function EyeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function BrainIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M9.5 3.5a3 3 0 0 0-3 3v.3A3.5 3.5 0 0 0 4 10.2c0 1.4.8 2.6 2 3.2v3.1a3.5 3.5 0 0 0 3.5 3.5h.2M14.5 3.5a3 3 0 0 1 3 3v.3a3.5 3.5 0 0 1 2.5 3.4c0 1.4-.8 2.6-2 3.2v3.1a3.5 3.5 0 0 1-3.5 3.5h-.2" />
      <path d="M12 3.5v17" />
    </svg>
  );
}

function Help({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-bg/92 px-5 py-10 backdrop-blur-sm">
      <div className="mx-auto max-w-md">
        <p className="font-display text-4xl">How it lives</p>
        <ul className="mt-8 space-y-6">
          {helpCards().map((c) => (
            <li key={c.title}>
              <p className="text-base text-fg">{c.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{c.body}</p>
            </li>
          ))}
        </ul>
        <Button className="mt-10 h-12 w-full rounded-2xl" onClick={onClose}>
          Back to the board
        </Button>
      </div>
    </div>
  );
}
