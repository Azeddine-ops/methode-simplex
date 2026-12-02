import type { Snap } from "../lib/simplex";
import { fmt } from "../lib/simplex";

const HEAD = "eyebrow text-ink/55 bg-paper2";

export default function TableauView({ snap }: { snap: Snap }) {
  const ent = snap.entering;
  const lev = snap.leaving;

  const isPivot = (r: number, c: number) => snap.pivot && snap.pivot.r === r && snap.pivot.c === c;

  return (
    <div className="rise border border-ink/70 bg-card" key={snap.title}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink/70 bg-paper2 px-3 py-2">
        <span className="eyebrow text-ink">{snap.title}</span>
        <span className="eyebrow text-ink/50">
          base : {snap.rows.map((r) => r.base).join(" · ") || "—"}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="tw text-[13px]">
          <thead>
            <tr>
              <th className={`${HEAD} text-left`}>Ligne</th>
              <th className={`${HEAD} text-left`}>Base</th>
              {snap.cols.map((name, j) => (
                <th
                  key={j}
                  className={`${HEAD} text-right ${
                    ent === j ? "bg-rouge/12 text-rouge" : ""
                  }`}
                >
                  <span className="inline-block">{name}</span>
                  {ent === j && <span className="ml-1 text-rouge">▲</span>}
                </th>
              ))}
              <th className={`${HEAD} text-right`}>b</th>
              <th className={`${HEAD} text-right`}>Rapport</th>
            </tr>
          </thead>
          <tbody>
            {snap.rows.map((row, i) => (
              <tr
                key={i}
                className={`transition-colors duration-200 ${lev === i ? "bg-rouge/8" : ""}`}
              >
                <td className="text-ink/50">{row.label}</td>
                <td className="font-semibold">
                  <span className={lev === i ? "text-rouge" : ""}>{row.base}</span>
                  {lev === i && <span className="ml-1 text-rouge">▼</span>}
                </td>
                {row.cells.map((v, j) => (
                  <td
                    key={j}
                    className={`text-right transition-colors duration-200 ${
                      ent === j ? "bg-rouge/8" : ""
                    } ${Math.abs(v) < 1e-9 ? "text-ink/35" : ""}`}
                  >
                    {isPivot(i, j) ? (
                      <span className="relative inline-block px-1.5 text-ink">
                        <svg
                          key={snap.title}
                          className="pointer-events-none absolute -inset-x-1.5 -inset-y-2 overflow-visible"
                          viewBox="0 0 100 44"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <path
                            className="ellipse-draw"
                            d="M4 22 A46 18 0 1 1 96 22 A46 18 0 1 1 4 22"
                            fill="none"
                            stroke="#c6362b"
                            strokeWidth="2"
                            strokeLinecap="round"
                            pathLength={100}
                            vectorEffect="non-scaling-stroke"
                            transform="rotate(-4 50 22)"
                          />
                        </svg>
                        {fmt(v)}
                      </span>
                    ) : (
                      <span className={Math.abs(v) < 1e-9 ? "text-ink/35" : ""}>{fmt(v)}</span>
                    )}
                  </td>
                ))}
                <td className="text-right font-semibold">{fmt(row.rhs)}</td>
                <td className="text-right text-bleu">
                  {row.ratio === null ? <span className="text-ink/30">—</span> : fmt(row.ratio)}
                </td>
              </tr>
            ))}
            {snap.rows.length === 0 && (
              <tr>
                <td colSpan={snap.cols.length + 3} className="py-4 text-center text-ink/50">
                  Aucune contrainte : la base est vide.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink">
              <td className="bg-paper2 font-semibold">{snap.zLabel}</td>
              <td className="bg-paper2 text-ink/40">coûts réduits</td>
              {snap.obj.map((v, j) => (
                <td
                  key={j}
                  className={`text-right transition-colors duration-200 ${
                    ent === j ? "bg-rouge/12 font-semibold text-rouge" : ""
                  } ${v < -1e-9 ? "font-semibold" : "text-ink/70"}`}
                >
                  {fmt(v)}
                </td>
              ))}
              <td className="text-right font-semibold">{fmt(snap.z)}</td>
              <td className="text-right text-ink/30">—</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="border-t border-ink/20 px-3 py-2 text-[11.5px] leading-relaxed text-ink/55">
        {ent !== null && (
          <span className="mr-3 text-rouge">▲ colonne entrante {snap.cols[ent]}</span>
        )}
        {lev !== null && <span className="text-rouge">▼ ligne sortante {snap.rows[lev]?.label}</span>}
        {(ent === null || lev === null) && (
          <span className="text-ink/45">
            {snap.kind === "final" ? "Tableau final" : "Aucun pivotement sur ce tableau"}
          </span>
        )}
      </div>
    </div>
  );
}
