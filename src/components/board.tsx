import { useEffect, useRef, useState } from "react";
import { SIZE, type Point, coord, inBounds } from "@/lib/go/engine";
import { useFive } from "@/lib/go/store";
import { displayValue } from "@/lib/go/ai";
import { cn } from "@/lib/cn";

const PAD = 1;
const VB = SIZE + 1;

function pointFromClient(svg: SVGSVGElement, clientX: number, clientY: number): Point | null {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const p = pt.matrixTransform(ctm.inverse());
  const x = Math.round(p.x) - PAD;
  const y = Math.round(p.y) - PAD;
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return null;
  return y * SIZE + x;
}

export function Board({ mind = false }: { mind?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [side, setSide] = useState(280);
  const state = useFive((s) => s.state);
  const ghost = useFive((s) => s.ghost);
  const setGhost = useFive((s) => s.setGhost);
  const tryPlay = useFive((s) => s.tryPlay);
  const considering = useFive((s) => s.considering);
  const trace = useFive((s) => s.trace);
  const watching = useFive((s) => s.watching);
  const thinking = useFive((s) => s.thinking);
  const interactive = !mind && !watching && !thinking && !state.over && state.toPlay === 1;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight || w;
      setSide(Math.max(160, Math.floor(Math.min(w, h))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const heats =
    mind && trace
      ? trace.candidates
          .filter((c) => c.point !== "pass")
          .slice(0, 8)
          .map((c) => ({
            p: c.point as Point,
            v: displayValue(c.value, state.toPlay),
          }))
      : [];
  const maxAbs = Math.max(0.4, ...heats.map((h) => Math.abs(h.v)));

  function onPointer(e: React.PointerEvent<SVGSVGElement>) {
    if (!interactive) return;
    const svg = svgRef.current;
    if (!svg) return;
    const p = pointFromClient(svg, e.clientX, e.clientY);
    setGhost(p);
    if (e.type === "pointerdown") {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    }
    if (e.type === "pointerup" && p !== null) {
      tryPlay(p);
      setGhost(null);
      try {
        navigator.vibrate?.(12);
      } catch {
        /* ignore */
      }
    }
  }

  const last = typeof state.last === "number" ? state.last : null;

  return (
    <div ref={wrap} className="flex h-full w-full min-h-64 min-w-0 items-center justify-center">
      <svg
        ref={svgRef}
        width={side}
        height={side}
        viewBox={`0 0 ${VB} ${VB}`}
        className={cn("touch-none select-none", interactive && "cursor-pointer")}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerUp={onPointer}
        onPointerCancel={() => setGhost(null)}
        onPointerLeave={() => setGhost(null)}
        role="img"
        aria-label="5 by 5 Go board"
      >
        <rect x="0.15" y="0.15" width={VB - 0.3} height={VB - 0.3} rx="0.28" className="goban-fill" />
        {Array.from({ length: SIZE }, (_, i) => (
          <g key={i}>
            <line
              x1={PAD}
              y1={PAD + i}
              x2={PAD + SIZE - 1}
              y2={PAD + i}
              className="board-line"
            />
            <line
              x1={PAD + i}
              y1={PAD}
              x2={PAD + i}
              y2={PAD + SIZE - 1}
              className="board-line"
            />
          </g>
        ))}
        <circle cx={PAD + 2} cy={PAD + 2} r="0.07" className="hoshi" />
        {heats.map((h) => {
          const x = PAD + (h.p % SIZE);
          const y = PAD + Math.floor(h.p / SIZE);
          const t = h.v / maxAbs;
          const fill = t >= 0 ? `rgba(236,232,223,${0.18 + Math.abs(t) * 0.45})` : `rgba(20,18,16,${0.2 + Math.abs(t) * 0.5})`;
          return (
            <g key={`h${h.p}`}>
              <circle cx={x} cy={y} r="0.42" fill={fill} />
              <text
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                className="heat-label"
              >
                {h.v >= 0 ? "+" : ""}
                {h.v.toFixed(1)}
              </text>
            </g>
          );
        })}
        {Array.from({ length: N_STONES(state) }, (_, i) => {
          const v = state.cells[i]!;
          if (!v) return null;
          const x = PAD + (i % SIZE);
          const y = PAD + Math.floor(i / SIZE);
          return (
            <g key={i}>
              <circle
                cx={x + 0.03}
                cy={y + 0.04}
                r="0.4"
                fill="rgba(0,0,0,0.28)"
              />
              <circle
                cx={x}
                cy={y}
                r="0.4"
                fill={v === 1 ? "var(--color-stone-black)" : "var(--color-stone-white)"}
                stroke={v === 1 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.18)"}
                strokeWidth="0.03"
              />
            </g>
          );
        })}
        {last !== null && inBounds(last) && (
          <circle
            cx={PAD + (last % SIZE)}
            cy={PAD + Math.floor(last / SIZE)}
            r="0.11"
            fill={state.cells[last] === 1 ? "#ece8df" : "#161513"}
          />
        )}
        {interactive && ghost !== null && state.cells[ghost] === 0 && (
          <circle
            cx={PAD + (ghost % SIZE)}
            cy={PAD + Math.floor(ghost / SIZE)}
            r="0.4"
            fill="var(--color-stone-black)"
            opacity="0.38"
          />
        )}
        {considering !== null && (
          <circle
            cx={PAD + (considering % SIZE)}
            cy={PAD + Math.floor(considering / SIZE)}
            r="0.48"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="0.06"
            className="mind-pulse"
          />
        )}
      </svg>
      <span className="sr-only">
        {state.cells.reduce((acc, v, i) => (v ? `${acc}${v === 1 ? "Black" : "White"} ${coord(i)}. ` : acc), "")}
      </span>
    </div>
  );
}

function N_STONES(state: { cells: Uint8Array }) {
  return state.cells.length;
}
