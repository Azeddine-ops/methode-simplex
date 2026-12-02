import { useEffect, useState } from "react";
import type { Op, Problem, Sense, Solution } from "../lib/simplex";
import { PRESETS, fmt, solve } from "../lib/simplex";
import Plot from "./Plot";
import TableauView from "./TableauView";

const SUB = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];
const sub = (i: number) => SUB[i] ?? String(i);
const num = (s: string) => {
  const v = parseFloat(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : 0;
};

type CRow = { a: string[]; op: Op; b: string };

/* Ébénisterie — cours §2.3.8 (solution unique, 3 pivotements, z* = 280) */
const INITIAL: Problem = {
  sense: "max",
  c: [60, 30, 20],
  cons: [
    { a: [8, 6, 1], op: "<=", b: 48 },
    { a: [4, 2, 1.5], op: "<=", b: 20 },
    { a: [2, 1.5, 0.5], op: "<=", b: 8 },
    { a: [0, 1, 0], op: "<=", b: 5 },
  ],
};

export default function Solver() {
  const [sense, setSense] = useState<Sense>(INITIAL.sense);
  const [cStr, setCStr] = useState<string[]>(INITIAL.c.map(String));
  const [rows, setRows] = useState<CRow[]>(
    INITIAL.cons.map((c) => ({ a: c.a.map(String), op: c.op, b: String(c.b) })),
  );
  const [res, setRes] = useState<Solution | null>(() => solve(INITIAL));
  const [problem, setProblem] = useState<Problem | null>(INITIAL);
  const [iter, setIter] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [presetId, setPresetId] = useState<string | null>("ebenisterie");
  const [extra, setExtra] = useState(0);

  const touch = () => {
    setDirty(true);
    setPlaying(false);
  };

  const build = (): Problem => ({
    sense,
    c: cStr.map(num),
    cons: rows.map((r) => ({ a: r.a.map(num), op: r.op, b: num(r.b) })),
  });

  const run = (p: Problem, ex = 0) => {
    setProblem(p);
    setRes(solve(p, { extra: ex }));
    setIter(0);
    setDirty(false);
    setPlaying(false);
  };

  useEffect(() => {
    if (!playing || !res) return;
    if (iter >= res.snaps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setIter((i) => i + 1), 1650);
    return () => clearTimeout(t);
  }, [playing, iter, res]);

  const applyPreset = (pr: Problem) => {
    setExtra(0);
    setSense(pr.sense);
    setCStr(pr.c.map(String));
    setRows(pr.cons.map((c) => ({ a: c.a.map(String), op: c.op, b: String(c.b) })));
    run({
      sense: pr.sense,
      c: [...pr.c],
      cons: pr.cons.map((c) => ({ a: [...c.a], op: c.op, b: c.b })),
    });
  };

  const setCoef = (i: number, v: string) => {
    setCStr((s) => s.map((x, k) => (k === i ? v : x)));
    touch();
  };
  const setCell = (ri: number, ci: number, v: string) => {
    setRows((rs) => rs.map((r, k) => (k === ri ? { ...r, a: r.a.map((x, j) => (j === ci ? v : x)) } : r)));
    touch();
  };
  const addVar = () => {
    if (cStr.length >= 5) return;
    setCStr((s) => [...s, "0"]);
    setRows((rs) => rs.map((r) => ({ ...r, a: [...r.a, "0"] })));
    touch();
  };
  const delVar = (i: number) => {
    if (cStr.length <= 2) return;
    setCStr((s) => s.filter((_, k) => k !== i));
    setRows((rs) => rs.map((r) => ({ ...r, a: r.a.filter((_, j) => j !== i) })));
    touch();
  };
  const addRow = () => {
    if (rows.length >= 6) return;
    setRows((rs) => [...rs, { a: cStr.map(() => "0"), op: "<=", b: "10" }]);
    touch();
  };
  const delRow = (i: number) => {
    if (rows.length <= 1) return;
    setRows((rs) => rs.filter((_, k) => k !== i));
    touch();
  };

  const snap = res && res.snaps[Math.min(iter, res.snaps.length - 1)];

  /* Explorer un autre sommet optimal : pivotement à coût réduit nul (§3.1.2) */
  const explore = () => {
    if (!problem || extra >= 4) return;
    const n = extra + 1;
    setExtra(n);
    run(problem, n);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
      {/* ------------------------- FORMULAIRE ------------------------- */}
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-[76px] lg:max-h-[calc(100vh_-_100px)] lg:overflow-y-auto lg:pr-2">
          <div className="border border-ink/70 bg-card">
            <div className="flex items-center justify-between border-b border-ink/70 bg-paper2 px-4 py-2.5">
              <span className="eyebrow">Saisie du problème</span>
              <span className="eyebrow text-ink/45">PL · {cStr.length} inconnues</span>
            </div>

            <div className="space-y-5 p-4">
              {/* sens */}
              <div>
                <div className="eyebrow mb-2 text-ink/50">Sens de l'optimisation</div>
                <div className="flex">
                  {(["max", "min"] as Sense[]).map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        setSense(s);
                        touch();
                      }}
                      className="btn flex-1"
                      style={
                        sense === s
                          ? { background: "#16130f", color: "#f2ede3" }
                          : { background: "transparent", color: "#16130f" }
                      }
                    >
                      {s === "max" ? "Maximiser z" : "Minimiser z"}
                    </button>
                  ))}
                </div>
              </div>

              {/* fonction objectif */}
              <div>
                <div className="eyebrow mb-2 text-ink/50">Fonction objectif</div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
                  <span className="text-[15px] font-semibold">{sense === "max" ? "max z =" : "min z ="}</span>
                  {cStr.map((v, i) => (
                    <span key={i} className="flex items-center gap-1.5">
                      {i > 0 && <span className="text-ink/45">+</span>}
                      <input
                        className="field"
                        value={v}
                        inputMode="decimal"
                        aria-label={`coefficient de x${i + 1}`}
                        onChange={(e) => setCoef(i, e.target.value)}
                      />
                      <span className="text-[13px] text-ink/70">·x{sub(i + 1)}</span>
                      {cStr.length > 2 && (
                        <button
                          onClick={() => delVar(i)}
                          className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink/5 text-[14px] text-ink/40 transition-all hover:bg-rouge hover:text-white"
                          title="Supprimer cette variable"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                  {cStr.length < 5 && (
                    <button onClick={addVar} className="btn btn-dashed">
                      + inconnue
                    </button>
                  )}
                </div>
              </div>

              {/* contraintes */}
              <div>
                <div className="eyebrow mb-1 text-ink/50">Contraintes · xⱼ ≥ 0</div>
                <div className="border-t border-ink/15">
                  {rows.map((r, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-end gap-x-2 gap-y-2 border-b border-ink/15 py-2.5"
                    >
                      <span className="eyebrow mb-1 w-7 shrink-0 text-ink/45">C{sub(i + 1)}</span>
                      {r.a.map((v, j) => (
                        <span key={j} className="flex flex-col items-center">
                          <input
                            className="field"
                            value={v}
                            inputMode="decimal"
                            aria-label={`contrainte ${i + 1}, coefficient x${j + 1}`}
                            onChange={(e) => setCell(i, j, e.target.value)}
                          />
                          <span className="mt-0.5 text-[10px] text-ink/50">x{sub(j + 1)}</span>
                        </span>
                      ))}
                      <select
                        className="field-sel mb-[1px]"
                        value={r.op}
                        aria-label={`opérateur contrainte ${i + 1}`}
                        onChange={(e) => {
                          const op = e.target.value as Op;
                          setRows((rs) => rs.map((x, k) => (k === i ? { ...x, op } : x)));
                          touch();
                        }}
                      >
                        <option value="<=">{"≤"}</option>
                        <option value=">=">{"≥"}</option>
                        <option value="=">{"="}</option>
                      </select>
                      <input
                        className="field"
                        value={r.b}
                        inputMode="decimal"
                        aria-label={`second membre contrainte ${i + 1}`}
                        onChange={(e) => {
                          const b = e.target.value;
                          setRows((rs) => rs.map((x, k) => (k === i ? { ...x, b } : x)));
                          touch();
                        }}
                      />
                      {rows.length > 1 && (
                        <button
                          onClick={() => delRow(i)}
                          aria-label={`supprimer la contrainte ${i + 1}`}
                          className="mb-1 ml-auto text-[14px] text-ink/35 transition-colors hover:text-rouge"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <button onClick={addRow} className="btn btn-dashed" disabled={rows.length >= 6}>
                    + contrainte
                  </button>
                  <span className="eyebrow text-ink/35">{rows.length}/6</span>
                </div>
              </div>

              {/* résolution */}
              <div className="flex items-center gap-3 pt-1">
                <button
                  className="btn btn-red flex-1"
                  onClick={() => {
                    setExtra(0);
                    run(build(), 0);
                  }}
                >
                  Résoudre par le simplexe
                </button>
              </div>
              {dirty && (
                <p className="rise text-[12px] text-rouge">
                  ▲ Formule modifiée — relancez la résolution pour actualiser les tableaux.
                </p>
              )}
            </div>
          </div>

          {/* exemples */}
          <div className="mt-5">
            <div className="eyebrow mb-2 text-ink/50">Exemples du chapitre</div>
            <ul className="border-t border-ink/15">
              {PRESETS.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => {
                      setPresetId(p.id);
                      applyPreset(p.p);
                    }}
                    className={`group flex w-full items-baseline gap-3 border-b border-ink/15 py-2.5 text-left transition-colors hover:bg-paper2 ${
                      presetId === p.id ? "bg-paper2" : ""
                    }`}
                  >
                    <span className="text-[14px] font-semibold underline decoration-rouge decoration-2 underline-offset-4 group-hover:text-rouge">
                      {p.label}
                    </span>
                    <span className="ml-auto shrink-0 text-[11px] text-ink/40 transition-colors group-hover:text-rouge">
                      charger →
                    </span>
                    <span className="sr-only">{p.blurb}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] leading-relaxed text-ink/55">
              {PRESETS.find((p) => p.id === presetId)?.blurb ?? "Cinq problèmes types pour tester l'algorithme."}
            </p>
          </div>
        </div>
      </div>

      {/* ------------------------- RÉSULTATS ------------------------- */}
      <div className="lg:col-span-7">
        {!res && (
          <div className="flex min-h-[340px] flex-col items-center justify-center border border-dashed border-ink/40 bg-card/60 px-6 py-14 text-center">
            <span className="display text-[44px] text-ink/30">Aucun tableau</span>
            <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-ink/55">
              Saisissez une fonction objectif et des contraintes, puis lancez la résolution.
              Chaque pivotement sera donné sous forme de tableau annoté.
            </p>
          </div>
        )}

        {res && problem && (
          <div className="space-y-6">
            {/* statut + solution */}
            <StatusCard
              res={res}
              onExplore={explore}
              canExplore={!dirty && extra < 4}
              explored={extra}
            />

            {/* figure */}
            <Plot problem={problem} res={res} />

            {/* itérations */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-3">
                  <h3 className="display text-[30px]">Déroulé des tableaux</h3>
                  <span className="eyebrow text-ink/45">{res.snaps.length} étapes</span>
                </div>
                <div className="flex items-center gap-2">
                  <button className="btn" onClick={() => setIter((i) => Math.max(0, i - 1))} disabled={iter === 0}>
                    ← Préc.
                  </button>
                  <button
                    className="btn"
                    onClick={() => setIter((i) => Math.min(res.snaps.length - 1, i + 1))}
                    disabled={iter >= res.snaps.length - 1}
                  >
                    Suiv. →
                  </button>
                  <button
                    className={`btn ${playing ? "btn-red" : ""}`}
                    onClick={() => setPlaying((p) => !p)}
                    disabled={iter >= res.snaps.length - 1 && !playing}
                  >
                    {playing ? "■ Pause" : "▶ Lecture"}
                  </button>
                </div>
              </div>

              <div className="mb-3 flex flex-wrap gap-1">
                {res.snaps.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setIter(i);
                      setPlaying(false);
                    }}
                    className={`num border px-2.5 py-1 text-[11.5px] transition-colors ${
                      i === iter
                        ? "border-rouge bg-rouge text-card"
                        : s.phase === 1
                          ? "border-bleu/40 text-bleu hover:bg-bleu/10"
                          : "border-ink/30 text-ink/70 hover:bg-paper2"
                    }`}
                    title={s.title}
                  >
                    {String(i).padStart(2, "0")}
                    <span className="ml-1 opacity-60">{s.phase === 1 ? "P1" : "P2"}</span>
                  </button>
                ))}
              </div>

              {snap && (
                <div className="space-y-3">
                  <TableauView snap={snap} />
                  <div className="border-l-2 border-rouge bg-card px-4 py-3">
                    <div className="eyebrow mb-1.5 text-rouge">Lecture du tableau</div>
                    <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink/85">{snap.note}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusCard({
  res,
  onExplore,
  canExplore,
  explored,
}: {
  res: Solution;
  onExplore: () => void;
  canExplore: boolean;
  explored: number;
}) {
  const ok = res.status === "optimal";
  const multi = ok && res.alternatives.length > 0;
  const tone =
    res.status === "optimal"
      ? { border: "border-olive", bg: "bg-olive", text: "text-olive" }
      : { border: "border-rouge", bg: "bg-rouge", text: "text-rouge" };

  return (
    <div className="border border-ink/70 bg-card">
      <div className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 ${tone.bg}`}>
        <span className="eyebrow text-card">
          {ok
            ? multi
              ? "Solution optimale · non unique"
              : "Solution optimale"
            : res.status === "unbounded"
              ? "Problème non borné"
              : "Système irréalisable"}
        </span>
        <span className="eyebrow text-card/80">
          {ok ? `${res.iters} pivotement${res.iters > 1 ? "s" : ""}` : "arrêt de l'algorithme"}
        </span>
      </div>

      <div className="grid gap-0 sm:grid-cols-[1.1fr_1fr]">
        <div className="border-b border-ink/15 p-5 sm:border-b-0 sm:border-r">
          <div className="eyebrow mb-2 text-ink/50">Valeur optimale</div>
          {ok ? (
            <div className="display text-[clamp(44px,7vw,68px)]">
              z<span className="align-super text-[0.42em]">*</span> = {fmt(res.z)}
            </div>
          ) : (
            <div className={`display text-[clamp(34px,5.4vw,52px)] ${tone.text}`}>
              {res.status === "unbounded" ? "z* = +∞" : "z* : ∅"}
            </div>
          )}
          <p className="mt-3 text-[13px] leading-relaxed text-ink/70">{res.message}</p>
          <p className="mt-2 border-t border-dashed border-ink/25 pt-2 text-[11.5px] leading-relaxed text-ink/50">
            {res.remark}
          </p>
        </div>

        <div className="p-5">
          <div className="eyebrow mb-2 text-ink/50">Variables de base</div>
          {ok ? (
            <ul className="space-y-1.5">
              {res.x.map((v, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 border-b border-ink/12 pb-1.5">
                  <span className="text-[14px] text-ink/75">x{sub(i + 1)}</span>
                  <span className="num text-[19px] font-semibold">{fmt(v)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] leading-relaxed text-ink/65">{res.detail}</p>
          )}
          {ok && !multi && (
            <p className="mt-3 text-[12px] leading-relaxed text-ink/55">
              Les variables non listées (écart, excès, artificielles) sont nulles à l'optimum ; toutes
              vérifient xⱼ ≥ 0.
            </p>
          )}
          {multi && (
            <div className="mt-4 border-l-2 border-rouge bg-rouge/5 px-3 py-2.5">
              <div className="eyebrow text-rouge">Optimum non unique · cours §3.1.2</div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/75">
                Coût réduit nul sur {res.alternatives.join(", ")} : ces variables peuvent entrer dans
                la base sans modifier z*. Deux sommets voisins portent la même valeur optimale.
              </p>
              <button className="btn mt-2.5" onClick={onExplore} disabled={!canExplore}>
                Explorer un autre sommet →
              </button>
              {explored > 0 && (
                <span className="ml-2 text-[11.5px] text-ink/55">
                  {explored}/4 échange{explored > 1 ? "s" : ""} à coût constant
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
