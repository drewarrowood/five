import { Board } from "@/components/board";
import { displayValue } from "@/lib/go/ai";
import { coord, score } from "@/lib/go/engine";
import { useFive } from "@/lib/go/store";
import { toPlayName } from "@/lib/go/narrate";
import { cn } from "@/lib/cn";

export function Mind() {
  const state = useFive((s) => s.state);
  const trace = useFive((s) => s.trace);
  const considering = useFive((s) => s.considering);
  const scanDepth = useFive((s) => s.scanDepth);
  const thinking = useFive((s) => s.thinking);
  const whisper = useFive((s) => s.whisper);
  const leaveMind = useFive((s) => s.leaveMind);
  const sc = score(state);
  const last = trace?.depths[trace.depths.length - 1];
  const evalV = last ? displayValue(last.value, state.toPlay) : sc.blackArea - sc.whiteArea;
  const bar = Math.max(-1, Math.min(1, evalV / 8));
  const who = toPlayName(state.toPlay);
  const consideringName = considering !== null ? coord(considering) : last?.best;
  const parts = trace?.parts;
  const maxPart = Math.max(
    0.4,
    Math.abs(parts?.area ?? 0),
    Math.abs(parts?.liberties ?? 0),
    Math.abs(parts?.center ?? 0),
  );

  return (
    <div className="flex min-h-dvh flex-col bg-bg px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.8rem,env(safe-area-inset-top))] text-fg">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-3xl leading-none">Five</p>
          <p className="mt-1 text-sm text-muted">
            {state.over
              ? "Counted"
              : thinking
                ? `${who} is searching`
                : consideringName
                  ? `${who} played ${consideringName}`
                  : `${who} is looking`}
            {consideringName && thinking ? (
              <span className="text-fg"> · {consideringName}</span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={leaveMind}
          className="grid size-11 place-items-center rounded-full text-muted hover:text-fg"
          aria-label="Back to the board"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
      </header>

      <div className="mx-auto mt-4 flex w-full min-h-0 max-w-lg flex-1 flex-col md:max-w-4xl md:grid md:grid-cols-[1fr_18rem] md:items-stretch md:gap-8">
        <div className="flex min-h-0 flex-1 flex-col">
          <EvalBar value={evalV} t={bar} />
          <div className="mt-3 min-h-64 flex-1">
            <Board mind />
          </div>
        </div>

        <aside className="mt-5 space-y-5 md:mt-0">
          <section>
            <p className="text-xs uppercase tracking-widest text-subtle">Depth</p>
            <ol className="mt-2 space-y-1 font-mono text-sm tabular-nums text-muted">
              {(trace?.depths ?? []).map((d) => (
                <li key={d.depth} className={cn(d.depth === scanDepth && "text-fg")}>
                  {d.depth} · {d.best.padEnd(4, " ")} {fmt(d.value)}
                  <span className="text-subtle"> · {d.nodes}</span>
                </li>
              ))}
              {!trace?.depths.length && <li>waiting</li>}
            </ol>
          </section>
          <section>
            <p className="text-xs uppercase tracking-widest text-subtle">Parts</p>
            <div className="mt-2 space-y-2">
              <Meter label="area" value={parts?.area ?? 0} max={maxPart} />
              <Meter label="liberties" value={parts?.liberties ?? 0} max={maxPart} />
              <Meter label="center" value={parts?.center ?? 0} max={maxPart} />
            </div>
          </section>
          <section>
            <p className="text-xs uppercase tracking-widest text-subtle">Principal variation</p>
            <p className="mt-2 font-mono text-sm text-fg">
              {(trace?.pv ?? ["—"]).join(" → ")}
            </p>
          </section>
          <p className="text-sm leading-relaxed text-muted italic">{whisper}</p>
        </aside>
      </div>
    </div>
  );
}

function fmt(n: number) {
  const s = n.toFixed(1);
  return n >= 0 ? `+${s}` : s;
}

function EvalBar({ value, t }: { value: number; t: number }) {
  const pct = 50 + t * 46;
  return (
    <div>
      <div className="mb-1 flex justify-between font-mono text-xs tabular-nums text-muted">
        <span>White</span>
        <span className="text-fg">{fmt(value)}</span>
        <span>Black</span>
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="absolute inset-y-0 left-1/2 w-px bg-fg/30" />
        <div
          className="absolute top-0 h-full w-2 rounded-full bg-accent"
          style={{ left: `calc(${pct}% - 4px)` }}
        />
      </div>
    </div>
  );
}

function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  const w = Math.min(100, (Math.abs(value) / max) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-subtle">
        <span>{label}</span>
        <span className="font-mono tabular-nums">{fmt(value)}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${Math.round(w)}%` }}
        />
      </div>
    </div>
  );
}
