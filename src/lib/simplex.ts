/* ------------------------------------------------------------------
   Méthode du Simplexe — implémentation à deux phases
   Recherche opérationnelle · Chapitre 1 · Projet binôme
   ------------------------------------------------------------------ */

export type Op = "<=" | ">=" | "=";
export type Sense = "max" | "min";

export interface Constraint {
  a: number[];
  op: Op;
  b: number;
}
export interface Problem {
  sense: Sense;
  c: number[];
  cons: Constraint[];
}

export type Status = "optimal" | "unbounded" | "infeasible";

export interface SnapRow {
  label: string;
  base: string;
  cells: number[];
  rhs: number;
  ratio: number | null;
}

export interface Snap {
  title: string;
  phase: 1 | 2;
  kind: "init" | "pivot" | "cleanup" | "final";
  cols: string[];
  rows: SnapRow[];
  obj: number[];
  z: number;
  zLabel: string;
  entering: number | null;
  leaving: number | null;
  pivot: { r: number; c: number } | null;
  note: string;
  xs: number[];
}

export interface Solution {
  status: Status;
  snaps: Snap[];
  x: number[];
  z: number;
  iters: number;
  message: string;
  detail: string;
  remark: string;
  /** Variables hors base de coût réduit nul : optimum non unique (cours §3.1.2) */
  alternatives: string[];
}

export interface SolveOptions {
  /** Nombre de pivotements à coût constant pour explorer un autre sommet optimal. */
  extra?: number;
}

const EPS = 1e-9;
const SUB = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

function sub(i: number): string {
  return String(i)
    .split("")
    .map((d) => SUB[Number(d)])
    .join("");
}

/** Formatage français : virgule décimale, pas de -0. */
export function fmt(v: number, d = 2): string {
  if (!isFinite(v)) return "∞";
  let r = Math.abs(v) < 5e-4 ? 0 : v;
  let s = r.toFixed(d);
  if (/^-0([.,]0*)?$/.test(s)) s = (0).toFixed(d);
  return s.replace(".", ",");
}

interface Col {
  name: string;
  kind: "var" | "slack" | "surplus" | "artificial";
  j: number; // indice de la variable de décision
}
interface Row {
  label: string;
  cells: number[];
  rhs: number;
  basic: number; // indice de colonne de la variable de base
}
interface St {
  cols: Col[];
  rows: Row[];
  obj: number[];
  z: number;
}

/* ---------------------------------------------------------------- */

function canonicalize(st: St) {
  st.rows.forEach((row) => {
    const f = st.obj[row.basic];
    if (Math.abs(f) < EPS) return;
    st.obj = st.obj.map((v, k) => v - f * row.cells[k]);
    st.z -= f * row.rhs;
  });
}

function pivot(st: St, r: number, c: number) {
  const p = st.rows[r].cells[c];
  const row = st.rows[r];
  row.cells = row.cells.map((v) => v / p);
  row.rhs = row.rhs / p;
  for (let i = 0; i < st.rows.length; i++) {
    if (i === r) continue;
    const f = st.rows[i].cells[c];
    if (Math.abs(f) < EPS) continue;
    st.rows[i].cells = st.rows[i].cells.map((v, k) => v - f * row.cells[k]);
    st.rows[i].rhs -= f * row.rhs;
  }
  const f = st.obj[c];
  if (Math.abs(f) > EPS) {
    st.obj = st.obj.map((v, k) => v - f * row.cells[k]);
    st.z -= f * row.rhs;
  }
  st.rows[r].basic = c;
}

function snapshot(
  st: St,
  title: string,
  phase: 1 | 2,
  kind: Snap["kind"],
  note: string,
  n: number,
): Snap {
  const xs: number[] = [];
  for (let j = 0; j < n; j++) {
    let v = 0;
    for (const row of st.rows) if (st.cols[row.basic].j === j && st.cols[row.basic].kind === "var") v = row.rhs;
    xs.push(v);
  }
  return {
    title,
    phase,
    kind,
    cols: st.cols.map((c) => c.name),
    rows: st.rows.map((row) => ({
      label: row.label,
      base: st.cols[row.basic].name,
      cells: [...row.cells],
      rhs: row.rhs,
      ratio: null,
    })),
    obj: [...st.obj],
    z: st.z,
    zLabel: phase === 1 ? "z₁" : "z",
    entering: null,
    leaving: null,
    pivot: null,
    note,
    xs,
  };
}

/** Test du rapport minimal : ligne de plus petit bᵢ/aᵢⱼ (aᵢⱼ > 0), départage par Bland. */
function chooseLeaving(st: St, ent: number): { lev: number; best: number; ratios: (number | null)[] } {
  const ratios: (number | null)[] = st.rows.map((row) => {
    const a = row.cells[ent];
    return a > EPS && row.rhs >= -EPS ? row.rhs / a : null;
  });
  let best = Infinity;
  let lev = -1;
  ratios.forEach((q, i) => {
    if (q === null) return;
    if (q < best - 1e-9) {
      best = q;
      lev = i;
    } else if (q < best + 1e-9 && lev >= 0 && st.rows[i].basic < st.rows[lev].basic) {
      lev = i;
    }
  });
  return { lev, best, ratios };
}

/** Éléments relevés AVANT le pivotement (le tableau affiché est celui d'après). */
interface Pre {
  ent: number;
  lev: number;
  entVal: number;
  pivotVal: number;
  outName: string;
  lineLabel: string;
  ratio: number;
  ratios: (number | null)[];
}

function annotatedSnap(st: St, pre: Pre, phase: 1 | 2, n: number, title: string): Snap {
  const s = snapshot(st, title, phase, "pivot", "", n);
  const inName = st.cols[pre.ent].name;
  s.rows.forEach((r, i) => (r.ratio = pre.ratios[i]));
  s.entering = pre.ent;
  s.leaving = pre.lev;
  s.pivot = { r: pre.lev, c: pre.ent };
  s.note =
    `Variable entrante : ${inName} — plus petit ${phase === 1 ? "z₁ − c₁" : "zⱼ − cⱼ"} = ${fmt(pre.entVal)}.\n` +
    `Variable sortante : ${pre.outName} (ligne ${pre.lineLabel}) — test du rapport minimal bᵢ/aᵢⱼ = ${fmt(pre.ratio)} : c'est le plus petit rapport de la colonne.\n` +
    `Élément pivot : ${fmt(pre.pivotVal)} en (${pre.lineLabel}, ${inName}). La ligne est divisée par cet élément — il vaut alors 1 — puis les autres lignes sont annulées sur cette colonne.`;
  return s;
}

/* ------------------------- Boucle simplex ------------------------ */

type Outcome = "optimal" | "unbounded";

function runSimplex(
  st: St,
  phase: 1 | 2,
  n: number,
  snaps: Snap[],
  counters: { iters: number },
  extra: { n: number },
): Outcome {
  let bland = false;
  let guard = 0;

  for (;;) {
    if (++guard > 400) break;

    /* --- variable entrante : plus petit z_j - c_j --- */
    let ent = -1;
    if (bland) {
      for (let j = 0; j < st.obj.length; j++)
        if (st.obj[j] < -EPS) {
          ent = j;
          break;
        }
    } else {
      let best = -EPS;
      for (let j = 0; j < st.obj.length; j++)
        if (st.obj[j] < best - 1e-12) {
          best = st.obj[j];
          ent = j;
        }
      if (guard > 150) bland = true; // garde anti-cyclage (règle de Bland)
    }
    if (ent < 0) {
      /* --- solutions multiples : coût réduit nul, pivot à coût constant --- */
      if (phase === 2 && extra.n > 0) {
        let alt = -1;
        for (let j = 0; j < st.obj.length; j++) {
          if (Math.abs(st.obj[j]) > 1e-9) continue;
          if (st.rows.some((r) => r.basic === j)) continue;
          if (st.rows.some((r) => r.cells[j] > EPS)) {
            alt = j;
            break;
          }
        }
        if (alt >= 0) {
          const forced = chooseLeaving(st, alt);
          if (forced.lev >= 0) {
            extra.n--;
            const pre: Pre = {
              ent: alt,
              lev: forced.lev,
              entVal: st.obj[alt],
              pivotVal: st.rows[forced.lev].cells[alt],
              outName: st.cols[st.rows[forced.lev].basic].name,
              lineLabel: st.rows[forced.lev].label,
              ratio: forced.best,
              ratios: forced.ratios,
            };
            pivot(st, forced.lev, alt);
            counters.iters++;
            const s = annotatedSnap(
              st,
              pre,
              2,
              n,
              `Solution multiple ${snaps.filter((x) => x.phase === 2).length} · phase 2`,
            );
            s.note =
              `Solution multiple : le coût réduit de ${st.cols[alt].name} est nul, on peut l'introduire dans la base sans modifier z*.\n` +
              s.note;
            snaps.push(s);
            continue;
          }
        }
      }
      return "optimal";
    }

    /* --- test du rapport minimal --- */
    const { lev, best, ratios } = chooseLeaving(st, ent);

    if (lev < 0) {
      const s = snapshot(
        st,
        phase === 1 ? "Arrêt · phase 1" : "Arrêt · phase 2",
        phase,
        "final",
        `Colonne ${st.cols[ent].name} sans coefficient strictement positif : aucune contrainte ne limite la croissance de cette variable.\nLe problème est ${phase === 1 ? "irréalisable" : "non borné"} : z peut augmenter indéfiniment.`,
        n,
      );
      s.entering = ent;
      snaps.push(s);
      return "unbounded";
    }

    const pre: Pre = {
      ent,
      lev,
      entVal: st.obj[ent],
      pivotVal: st.rows[lev].cells[ent],
      outName: st.cols[st.rows[lev].basic].name,
      lineLabel: st.rows[lev].label,
      ratio: best,
      ratios,
    };
    pivot(st, lev, ent);
    if (phase === 2) counters.iters++;
    const idx = snaps.filter((s) => s.phase === phase).length;
    snaps.push(annotatedSnap(st, pre, phase, n, `Itération ${idx} · phase ${phase}`));
  }
  return "optimal";
}

/* --------------------------- Construction ------------------------ */

export function solve(p: Problem, opts: SolveOptions = {}): Solution {
  const n = p.c.length;
  const extra = { n: Math.max(0, Math.min(4, opts.extra ?? 0)) };

  /* 1. Second membre positif */
  let flipped = 0;
  const cons = p.cons.map((c) => {
    let a = c.a.slice(0, n);
    let op = c.op;
    let b = c.b;
    if (b < 0) {
      a = a.map((v) => -v);
      b = -b;
      op = op === "<=" ? ">=" : op === ">=" ? "<=" : "=";
      flipped++;
    }
    return { a, op, b };
  });

  /* 2. Colonnes : variables de décision + écart/excès + artificielles */
  const cols: Col[] = [];
  for (let j = 0; j < n; j++) cols.push({ name: `x${sub(j + 1)}`, kind: "var", j });
  const rows: Row[] = [];
  cons.forEach((c, i) => {
    const cells: number[] = new Array(cols.length).fill(0);
    for (let j = 0; j < n; j++) cells[j] = c.a[j];
    let basic: number;
    if (c.op === "<=") {
      basic = cols.length;
      cols.push({ name: `s${sub(i + 1)}`, kind: "slack", j: -1 });
      cells.push(1);
    } else if (c.op === ">=") {
      cols.push({ name: `u${sub(i + 1)}`, kind: "surplus", j: -1 });
      cells.push(-1);
      basic = cols.length;
      cols.push({ name: `a${sub(i + 1)}`, kind: "artificial", j: -1 });
      cells.push(1);
    } else {
      basic = cols.length;
      cols.push({ name: `a${sub(i + 1)}`, kind: "artificial", j: -1 });
      cells.push(1);
    }
    rows.push({ label: `C${sub(i + 1)}`, cells, rhs: c.b, basic });
  });

  /* Les lignes écrites avant l'ajout des colonnes des lignes suivantes
     sont plus courtes que le tableau : on les complète. */
  rows.forEach((row) => {
    while (row.cells.length < cols.length) row.cells.push(0);
  });

  const st: St = { cols, rows, obj: [], z: 0 };
  const snaps: Snap[] = [];
  const counters = { iters: 0 };
  const hasArt = cons.some((c) => c.op !== "<=");

  const remarkParts: string[] = [];
  if (flipped) remarkParts.push(`${flipped} ligne(s) multipliée(s) par −1 pour rendre bᵢ ≥ 0.`);
  if (hasArt) remarkParts.push("Contraintes ≥ ou = : introduction de variables artificielles → phase 1.");

  /* ---------------------------- PHASE 1 --------------------------- */
  if (hasArt) {
    st.obj = st.cols.map((col) => (col.kind === "artificial" ? 1 : 0));
    st.z = 0;
    canonicalize(st);
    snaps.push(
      snapshot(
        st,
        "Mise en forme · phase 1",
        1,
        "init",
        "Phase 1 : on maximise −Σaᵢ (autrement dit on minimise la somme des artificielles).\nBase de départ : les artificielles et les variables d'écart. Le tableau est mis sous forme canonique.",
        n,
      ),
    );
    runSimplex(st, 1, n, snaps, counters, extra);

    if (st.z < -1e-7) {
      snaps.push(
        snapshot(
          st,
          "Arrêt · phase 1",
          1,
          "final",
          `Valeur optimale de la phase 1 : z₁ = ${fmt(st.z)} < 0, donc Σaᵢ > 0 : aucune solution réalisable ne permet d'annuler les artificielles.\nLe problème est irréalisable.`,
          n,
        ),
      );
      return finish("infeasible", snaps, p, st, n, "Phase 1 non nulle : système irréalisable.", remarkParts);
    }

    /* 3. Nettoyage des artificielles */
    let touched = 0;
    const doomed: number[] = [];
    st.rows.forEach((row, i) => {
      if (st.cols[row.basic].kind !== "artificial") return;
      let jc = -1;
      for (let j = 0; j < row.cells.length; j++) {
        if (st.cols[j].kind === "artificial") continue;
        if (Math.abs(row.cells[j]) > 1e-8) {
          jc = j;
          break;
        }
      }
      if (jc >= 0) {
        pivot(st, i, jc);
        touched++;
      } else {
        doomed.push(i);
      }
    });
    if (doomed.length) remarkParts.push(`${doomed.length} ligne(s) redondante(s) supprimée(s).`);
    if (touched || doomed.length) {
      const kept = st.rows.filter((_, i) => !doomed.includes(i));
      if (kept.length !== st.rows.length) st.rows = kept;
      snaps.push(
        snapshot(
          st,
          "Élimination des artificielles",
          1,
          "cleanup",
          doomed.length
            ? `${touched} artificielle(s) remplacée(s) par une variable du problème d'origine ; ${doomed.length} ligne(s) redondante(s) supprimée(s) (la contrainte est déjà vérifiée par les autres).`
            : `${touched} artificielle(s) remplacée(s) par une variable du problème d'origine : la base reste réalisable mais ne contient plus d'artificielle.`,
          n,
        ),
      );
    }

    /* 4. Suppression des colonnes artificielles */
    const keep = st.cols.map((col) => col.kind !== "artificial");
    const map = new Map<number, number>();
    let ni = 0;
    st.cols.forEach((_, j) => {
      if (keep[j]) map.set(j, ni++);
    });
    st.cols = st.cols.filter((_, j) => keep[j]);
    st.rows = st.rows
      .filter((row) => keep[row.basic])
      .map((row) => ({
        label: row.label,
        cells: row.cells.filter((_, j) => keep[j]),
        rhs: row.rhs,
        basic: map.get(row.basic) ?? 0,
      }));
    st.obj = st.obj.filter((_, j) => keep[j]);
  }

  /* ---------------------------- PHASE 2 --------------------------- */
  const c2 = p.sense === "max" ? p.c : p.c.map((v) => -v);
  st.obj = st.cols.map((col) => (col.kind === "var" ? -c2[col.j] : 0));
  st.z = 0;
  canonicalize(st);
  snaps.push(
    snapshot(
      st,
      "Tableau initial · phase 2",
      2,
      "init",
      hasArt
        ? "Phase 2 : la base est réalisable et ne contient plus d'artificielle. On rétablit la fonction objectif d'origine et on relance le pivotement."
        : `Forme standard : chaque contrainte ≤ reçoit sa variable d'écart sᵢ. On maximise ${p.sense === "max" ? "z" : "−z"} ; la ligne z est annulée sur les variables de base.`,
      n,
    ),
  );
  const out = runSimplex(st, 2, n, snaps, counters, extra);

  if (out === "unbounded")
    return finish("unbounded", snaps, p, st, n, "Aucune borne : la fonction objectif peut croître indéfiniment.", remarkParts);

  const zOpt = p.sense === "max" ? st.z : -st.z;
  const concl = snapshot(st, "Tableau optimal · phase 2", 2, "final", "", n);
  concl.note =
    "Tous les zⱼ − cⱼ de la ligne z sont positifs ou nuls : aucun pivotement n'est plus possible.\n" +
    `Solution optimale : ${concl.xs.map((v, i) => `x${sub(i + 1)} = ${fmt(v)}`).join("  ·  ")}   ·   z* = ${fmt(zOpt)}.`;
  snaps.push(concl);

  return finish("optimal", snaps, p, st, n, "Tous les zⱼ − cⱼ ≥ 0 : la solution de base courante est optimale.", remarkParts);
}

function finish(
  status: Status,
  snaps: Snap[],
  p: Problem,
  st: St,
  n: number,
  message: string,
  remarkParts: string[],
): Solution {
  const x: number[] = new Array(n).fill(0);
  if (status !== "infeasible") {
    st.rows.forEach((row) => {
      const col = st.cols[row.basic];
      if (col.kind === "var") x[col.j] = Math.abs(row.rhs) < 1e-9 ? 0 : row.rhs;
    });
  }
  let z = 0;
  if (status === "optimal") z = p.sense === "max" ? st.z : -st.z;
  else if (status === "unbounded") z = p.sense === "max" ? Infinity : -Infinity;

  const iters = snaps.filter((s) => s.kind === "pivot" && s.phase === 2).length;

  let detail: string;
  if (status === "optimal") {
    const xs = x.map((v, i) => `x${sub(i + 1)} = ${fmt(v)}`).join("  ·  ");
    detail = `${xs}   ·   z* = ${fmt(z)}`;
  } else if (status === "unbounded") {
    detail = p.sense === "max" ? "z* = +∞" : "z* = −∞";
  } else {
    detail = "Aucune solution réalisable";
  }

  const remark =
    remarkParts.length > 0
      ? remarkParts.join(" ")
      : "Second membre déjà positif : aucune transformation préalable nécessaire.";

  /* Coûts réduits nuls sur des variables hors base → optimum non unique (§3.1.2) */
  const alternatives: string[] = [];
  if (status === "optimal") {
    st.obj.forEach((v, j) => {
      if (Math.abs(v) > 1e-9) return;
      if (st.rows.some((r) => r.basic === j)) return;
      if (st.cols[j]) alternatives.push(st.cols[j].name);
    });
  }

  return {
    status,
    snaps,
    x,
    z,
    iters,
    message,
    detail,
    remark,
    alternatives,
  };
}

/* -------------------- Région admissible (2 variables) ------------ */

export interface PlotData {
  poly: [number, number][];
  lines: { A: number; B: number; C: number }[];
  bounds: { x0: number; x1: number; y0: number; y1: number };
}

function hull(pts: [number, number][]): [number, number][] {
  if (pts.length <= 1) return pts;
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const pt of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 1e-9) lower.pop();
    lower.push(pt);
  }
  const upper: [number, number][] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const pt = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 1e-9) upper.pop();
    upper.push(pt);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function buildPlot(p: Problem): PlotData | null {
  if (p.c.length < 2) return null;
  const cons = p.cons.map((c) => {
    let a = c.a.slice(0, 2);
    let op = c.op;
    let b = c.b;
    if (b < 0) {
      a = a.map((v) => -v);
      b = -b;
      op = op === "<=" ? ">=" : op === ">=" ? "<=" : "=";
    }
    return { a, op, b };
  });

  const lines = cons.map((c) => ({ A: c.a[0], B: c.a[1], C: c.b }));
  /* les axes participent à l'énumération des sommets, pas au tracé des contraintes */
  const enumLines = [...lines, { A: 1, B: 0, C: 0 }, { A: 0, B: 1, C: 0 }];
  const sat = (x: number, y: number, box: boolean, x1: number, y1: number) => {
    if (x < -1e-7 || y < -1e-7) return false;
    if (box && (x > x1 + 1e-7 || y > y1 + 1e-7)) return false;
    for (const c of cons) {
      const v = c.a[0] * x + c.a[1] * y;
      if (c.op === "<=" && v > c.b + 1e-7) return false;
      if (c.op === ">=" && v < c.b - 1e-7) return false;
      if (c.op === "=" && Math.abs(v - c.b) > 1e-6) return false;
    }
    return true;
  };

  const verts = (extra: { A: number; B: number; C: number }[], box: boolean, x1: number, y1: number) => {
    const all = [...enumLines, ...extra];
    const out: [number, number][] = [];
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const d = all[i].A * all[j].B - all[j].A * all[i].B;
        if (Math.abs(d) < 1e-9) continue;
        const x = (all[i].C * all[j].B - all[j].C * all[i].B) / d;
        const y = (all[i].A * all[j].C - all[j].A * all[i].C) / d;
        if (sat(x, y, box, x1, y1)) out.push([x, y]);
      }
    return out;
  };

  // 1re passe : cadrage
  let v0 = verts([], false, 0, 0);
  let mx = 1;
  let my = 1;
  v0.forEach(([x, y]) => {
    mx = Math.max(mx, x);
    my = Math.max(my, y);
  });
  cons.forEach((c) => {
    if (c.op === "=") return;
    if (c.a[0] > EPS) mx = Math.max(mx, c.b / c.a[0]);
    if (c.a[1] > EPS) my = Math.max(my, c.b / c.a[1]);
  });
  const x1 = Math.max(mx * 1.35, 1);
  const y1 = Math.max(my * 1.35, 1);

  // 2e passe : boîte de cadrage
  const box = [
    { A: 1, B: 0, C: x1 },
    { A: 0, B: 1, C: y1 },
  ];
  const pts = verts(box, true, x1, y1);
  if (pts.length === 0) return null;
  const poly = hull(pts);
  if (poly.length === 0) return null;
  return { poly, lines, bounds: { x0: 0, x1, y0: 0, y1 } };
}

/* --------------------------- Exemples ---------------------------- */

export interface Preset {
  id: string;
  label: string;
  blurb: string;
  p: Problem;
}

export const PRESETS: Preset[] = [
  {
    id: "ebenisterie",
    label: "Ébénisterie — solution unique",
    blurb: "Cours §2.3.8 : max 60x₁ + 30x₂ + 20x₃. Optimum x = (2, 0, 8), z* = 280 en 3 pivotements, b̄ = (24, 8, 2, 5).",
    p: {
      sense: "max",
      c: [60, 30, 20],
      cons: [
        { a: [8, 6, 1], op: "<=", b: 48 },
        { a: [4, 2, 1.5], op: "<=", b: 20 },
        { a: [2, 1.5, 0.5], op: "<=", b: 8 },
        { a: [0, 1, 0], op: "<=", b: 5 },
      ],
    },
  },
  {
    id: "chiens",
    label: "Nourriture pour chiens — §2.1",
    blurb: "Cours §2.1 : max P = 12B + 8W. Optimum en M(250, 100), P* = 3800, il reste 700 kg de bœuf.",
    p: {
      sense: "max",
      c: [12, 8],
      cons: [
        { a: [4, 4], op: "<=", b: 1400 },
        { a: [6, 3], op: "<=", b: 1800 },
        { a: [2, 6], op: "<=", b: 1800 },
      ],
    },
  },
  {
    id: "multiple",
    label: "Tables à 35 € — solutions multiples",
    blurb: "Cours §3.1.2 : même ébénisterie, une table à 35 €. Optimum non unique, e₁ = (2, 0, 8) et e₂ = (0, 1,6 ; 11,2), z* = 280 dans les deux cas.",
    p: {
      sense: "max",
      c: [60, 35, 20],
      cons: [
        { a: [8, 6, 1], op: "<=", b: 48 },
        { a: [4, 2, 1.5], op: "<=", b: 20 },
        { a: [2, 1.5, 0.5], op: "<=", b: 8 },
        { a: [0, 1, 0], op: "<=", b: 5 },
      ],
    },
  },
  {
    id: "regime",
    label: "Problème du régime — 4 variables",
    blurb: "Cours : min 50x₁ + 20x₂ + 30x₃ + 80x₄ sous 4 contraintes ≥ : phase 1 et variables artificielles.",
    p: {
      sense: "min",
      c: [50, 20, 30, 80],
      cons: [
        { a: [400, 200, 150, 500], op: ">=", b: 500 },
        { a: [30, 20, 0, 0], op: ">=", b: 60 },
        { a: [20, 20, 40, 40], op: ">=", b: 100 },
        { a: [20, 40, 10, 50], op: ">=", b: 80 },
      ],
    },
  },
  {
    id: "nonborne",
    label: "Exemple 2.4 — solution non bornée",
    blurb: "Cours §2.2 : max x₁ + x₂ sous x₁ + 2x₂ ≥ 4 et 2x₁ + x₂ ≥ 5. Aucune contrainte dans le sens de la croissance.",
    p: {
      sense: "max",
      c: [1, 1],
      cons: [
        { a: [1, 2], op: ">=", b: 4 },
        { a: [2, 1], op: ">=", b: 5 },
      ],
    },
  },
  {
    id: "irrealisable",
    label: "Exemple 2.3 — pas de solution",
    blurb: "Cours §2.2 : x₁ + 2x₂ ≤ 4, 2x₁ + x₂ ≤ 5 et 6x₁ + 5x₂ ≥ 30. Contraintes incompatibles, z₁ < 0 en phase 1.",
    p: {
      sense: "max",
      c: [1, 1],
      cons: [
        { a: [1, 2], op: "<=", b: 4 },
        { a: [2, 1], op: "<=", b: 5 },
        { a: [6, 5], op: ">=", b: 30 },
      ],
    },
  },
];
