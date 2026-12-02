import { useMemo } from "react";
import type { Problem, Solution } from "../lib/simplex";
import { buildPlot, fmt } from "../lib/simplex";

const ML = 46,
  MR = 20,
  MT = 20,
  MB = 40;
const VW = 480,
  VH = 350;
const W = VW - ML - MR;
const H = VH - MT - MB;

export default function Plot({ problem, res }: { problem: Problem; res: Solution }) {
  const data = useMemo(() => {
    try {
      return problem.c.length === 2 ? buildPlot(problem) : null;
    } catch {
      return null;
    }
  }, [problem]);

  if (problem.c.length !== 2) {
    return (
      <Panel title="Région admissible">
        <div className="flex h-[240px] items-center justify-center px-6 text-center text-[13px] leading-relaxed text-ink/55">
          Le tracé n'est disponible qu'en deux dimensions (x₁, x₂).
          <br />
          Changez le problème en 2 inconnues pour visualiser le polyèdre.
        </div>
      </Panel>
    );
  }

  if (!data) {
    return (
      <Panel title="Région admissible">
        <div className="flex h-[240px] items-center justify-center px-6 text-center text-[13px] leading-relaxed text-ink/55">
          {res.status === "infeasible"
            ? "Aucun point ne vérifie simultanément toutes les contraintes : la région admissible est vide."
            : "Région non représentable : contraintes dégénérées."}
        </div>
      </Panel>
    );
  }

  const { poly, lines, bounds } = data;
  const sx = (x: number) => ML + ((x - bounds.x0) / (bounds.x1 - bounds.x0)) * W;
  const sy = (y: number) => MT + H - ((y - bounds.y0) / (bounds.y1 - bounds.y0)) * H;

  /* segment d'une droite A x + B y = C découpé au cadre */
  const seg = (A: number, B: number, C: number): [number, number][] => {
    const pts: [number, number][] = [];
    const push = (x: number, y: number) => {
      if (
        x >= bounds.x0 - 1e-6 &&
        x <= bounds.x1 + 1e-6 &&
        y >= bounds.y0 - 1e-6 &&
        y <= bounds.y1 + 1e-6
      )
        pts.push([x, y]);
    };
    if (Math.abs(A) > 1e-12) {
      push(C / A, bounds.y0);
      push(C / A, bounds.y1);
    }
    if (Math.abs(B) > 1e-12) {
      push(bounds.x0, C / B);
      push(bounds.x1, C / B);
    }
    return pts.length >= 2 ? [pts[0], pts[pts.length - 1]] : [];
  };

  const gridX = Array.from({ length: 7 }, (_, i) => bounds.x0 + ((bounds.x1 - bounds.x0) * i) / 6);
  const gridY = Array.from({ length: 6 }, (_, i) => bounds.y0 + ((bounds.y1 - bounds.y0) * i) / 5);

  const path = res.snaps
    .filter(
      (s) =>
        s.phase === 2 &&
        s.kind !== "final" &&
        s.xs.length >= 2 &&
        res.status !== "infeasible",
    )
    .map((s, i) => ({ x: sx(s.xs[0]), y: sy(s.xs[1]), i }));

  const last = path[path.length - 1];
  const unbounded = res.status === "unbounded";

  return (
    <Panel title="Région admissible & chemin du simplexe">
      <svg viewBox={`0 0 ${VW} ${VH}`} className="block w-full" role="img"
        aria-label="Région admissible et chemin du simplexe">
        <defs>
          <pattern id="hatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#3f6b4a" strokeWidth="1.6" opacity="0.28" />
          </pattern>
          <marker id="arrow" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
            <path d="M0,0 L9,4.5 L0,9 z" fill="#c6362b" />
          </marker>
        </defs>

        {/* grille */}
        {gridX.map((x, i) => (
          <line key={`gx${i}`} x1={sx(x)} y1={MT} x2={sx(x)} y2={MT +H} stroke="#c9c0ae" strokeWidth="0.6" opacity="0.55" />
        ))}
        {gridY.map((y, i) => (
          <line key={`gy${i}`} x1={ML} y1={sy(y)} x2={ML + W} y2={sy(y)} stroke="#c9c0ae" strokeWidth="0.6" opacity="0.55" />
        ))}

        {/* région admissible */}
        <polygon
          points={poly.map(([x, y]) => `${sx(x)},${sy(y)}`).join(" ")}
          fill="url(#hatch)"
          stroke="#3f6b4a"
          strokeWidth="1.8"
        />

        {/* contraintes */}
        {lines.map((l, i) => {
          const s = seg(l.A, l.B, l.C);
          if (s.length < 2) return null;
          return (
            <line
              key={`l${i}`}
              x1={sx(s[0][0])}
              y1={sy(s[0][1])}
              x2={sx(s[1][0])}
              y2={sy(s[1][1])}
              stroke="#16130f"
              strokeWidth="1.1"
              opacity="0.6"
              strokeDasharray="7 5"
            />
          );
        })}

        {/* axes */}
        <line x1={ML} y1={MT} x2={ML} y2={MT + H + 6} stroke="#16130f" strokeWidth="1.4" markerStart="url(#arrow)" />
        <line x1={ML - 6} y1={MT + H} x2={ML + W} y2={MT + H} stroke="#16130f" strokeWidth="1.4" markerEnd="url(#arrow)" />
        <text x={ML + W - 4} y={MT + H + 24} textAnchor="end" fontSize="13" fill="#16130f" fontFamily="IBM Plex Mono">
          x₁
        </text>
        <text x={ML - 14} y={MT + 12} textAnchor="middle" fontSize="13" fill="#16130f" fontFamily="IBM Plex Mono">
          x₂
        </text>

        {/* chemin du simplexe */}
        {path.length > 1 && (
          <polyline
            points={path.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke="#c6362b"
            strokeWidth="2"
            strokeDasharray="8 5"
            markerEnd="url(#arrow)"
          />
        )}
        {path.map((p) => (
          <g key={p.i}>
            <circle cx={p.x} cy={p.y} r="5.5" fill="#fbf8f1" stroke="#c6362b" strokeWidth="2" />
            <text
              x={p.x}
              y={p.y - 12}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="#c6362b"
              fontFamily="IBM Plex Mono"
            >
              {p.i}
            </text>
          </g>
        ))}
        {last && res.status === "optimal" && (
          <text
            x={last.x + (last.x > ML + W * 0.62 ? -12 : 14)}
            y={last.y + (last.y < MT + 30 ? 22 : -14)}
            textAnchor={last.x > ML + W * 0.62 ? "end" : "start"}
            fontSize="14"
            fontWeight="600"
            fill="#c6362b"
            fontFamily="IBM Plex Mono"
          >
            z* = {fmt(res.z)}
          </text>
        )}
      </svg>

      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-ink/20 px-3 py-2 text-[11.5px] text-ink/60">
        <span className="flex items-center gap-2">
          <span className="inline-block h-3 w-4 border border-olive bg-olive/25" /> région admissible
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-px w-5 border-t border-dashed border-ink/70" /> contraintes
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-0.5 w-5 bg-rouge" /> itérations du simplexe
        </span>
        {unbounded && <span className="ml-auto text-rouge">région non bornée — cadrée pour l'affichage</span>}
      </div>
    </Panel>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-ink/70 bg-card">
      <div className="border-b border-ink/70 bg-paper2 px-3 py-2">
        <span className="eyebrow text-ink">{title}</span>
      </div>
      {children}
    </div>
  );
}
