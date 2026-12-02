import cover from "./assets/cover.jpg";
import history from "./assets/history.jpg";
import paper from "./assets/paper.jpg";
import Solver from "./components/Solver";

const NOTES: { n: string; t: string; d: string }[] = [
  {
    n: "1.1",
    t: "Formulation du problème",
    d: "Optimiser z = c₁x₁ + … + cₙxₙ sous des contraintes linéaires et xⱼ ≥ 0. L'ensemble des solutions réalisables forme un polyèdre : le simplexe ne cherche pas dans le vide, il en parcourt les sommets, un sommet après l'autre.",
  },
  {
    n: "1.2",
    t: "Forme standard",
    d: "Chaque inégalité devient une égalité : variable d'écart sᵢ ≥ 0 pour « ≤ », variable d'excès uᵢ plus variable artificielle aᵢ ≥ 0 pour « ≥ », une seule artificielle pour « = ». Si bᵢ < 0, la ligne entière est multipliée par −1 et le sens est inversé.",
  },
  {
    n: "1.3",
    t: "Lecture du tableau",
    d: "Les lignes sont les contraintes, les colonnes les variables, la dernière ligne les coûts réduits. La base regroupe les variables de valeur non nulle ; toute variable hors base vaut 0. Lire une ligne, c'est exprimer une variable de base en fonction des variables hors base.",
  },
  {
    n: "1.4",
    t: "Coûts réduits et optimalité",
    d: "zⱼ − cⱼ mesure le gain d'une unité de la variable j ; le cours note cette même quantité c̄ⱼ = cⱼ − zⱼ après avoir multiplié z par −1 si besoin — les nombres de nos tableaux sont exactement les c̄ⱼ du cours. Tant qu'un coût réduit est négatif, z s'améliore : on prend la variable la plus négative. Dès que tous sont ≥ 0, la solution est optimale.",
  },
  {
    n: "1.5",
    t: "Test du rapport minimal",
    d: "La variable entrante croît jusqu'à saturation d'une contrainte : on retient le plus petit rapport bᵢ/aᵢⱼ parmi les aᵢⱼ strictement positifs. Si la colonne ne contient aucun coefficient positif, rien ne retient la variable : le problème est non borné.",
  },
  {
    n: "1.6",
    t: "Phase 1 puis phase 2",
    d: "Avec des « ≥ » ou des « = », le point de départ n'est pas réalisable. La phase 1 maximise −Σaᵢ : si elle s'arrête à 0, toutes les artificielles sont nulles, la base est réalisable et l'on rétablit la fonction objectif d'origine pour la phase 2.",
  },
  {
    n: "1.7",
    t: "Dégénérescence",
    d: "Plusieurs rapports minimaux valent 0 : la solution ne s'améliore pas, mais le pivotement continue. Le risque est de boucler indéfiniment ; la règle de Bland — variable entrante de plus petit indice — garantit l'arrêt.",
  },
  {
    n: "1.8",
    t: "Coût de l'algorithme",
    d: "Le simplexe visite les sommets d'un polyèdre à d dimensions : exponentiel au pire (Klee–Minty, 1972), remarquablement rapide en pratique. Khachiyan (1979) puis Karmarkar (1984) ont donné des algorithmes en temps polynomial.",
  },
];

const TIMELINE: { y: string; t: string }[] = [
  { y: "1939", t: "Kantorovitch pose les fondements de la programmation linéaire avec « On the optimal use of resources »." },
  { y: "1947", t: "Dantzig, civil au Pentagone en tant qu'expert mathématicien, cherche une méthode pour ses problèmes de planning. Après discussion avec l'économiste Koopmans : aucune méthodologie n'existe, il s'y met." },
  { y: "1949", t: "« Application of the simplex method to a transportation problem », dans Activity Analysis of Production and Allocation (Koopmans, Chicago) : la référence [2] du cours." },
  { y: "1975", t: "Nobel d'économie à Kantorovitch et Koopmans pour la théorie de l'allocation optimale des ressources." },
  { y: "1979", t: "Khachiyan : la méthode de l'ellipsoïde, premier algorithme de programmation linéaire en temps polynomial." },
  { y: "1984", t: "Karmarkar : l'algorithme intérieur, adopté par les solveurs modernes aux côtés du simplexe." },
];

export default function App() {
  return (
    <div className="relative min-h-screen">
      {/* texture papier */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.55] mix-blend-multiply"
        style={{ backgroundImage: `url(${paper})`, backgroundSize: "cover", backgroundPosition: "center" }}
      />

      {/* dos de couverture */}
      <div className="pointer-events-none fixed left-0 top-0 z-50 hidden h-full w-10 items-center justify-center border-r border-ink/25 bg-paper2 xl:flex">
        <span
          className="eyebrow whitespace-nowrap text-ink/60"
          style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
        >
          Chapitre 1 — Méthode du simplexe · Recherche opérationnelle
        </span>
      </div>

      <div className="relative z-10 xl:pl-10">
        {/* ------------------------------- EN-TÊTE ------------------------------- */}
        <header className="sticky top-0 z-40 border-b border-ink/25 bg-paper/92 backdrop-blur-[2px]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-3">
            <span className="eyebrow text-ink/70">R.O. · Projet 1</span>
            <nav className="hidden gap-7 md:flex">
              {[
                ["#rappels", "01 · Rappels"],
                ["#solveur", "02 · Solveur"],
                ["#reperes", "03 · Repères"],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  className="eyebrow text-ink/55 transition-colors hover:text-rouge"
                >
                  {label}
                </a>
              ))}
            </nav>
            <span className="eyebrow text-rouge">Binôme</span>
          </div>
        </header>

        {/* -------------------------------- COUVERTURE --------------------------- */}
        <section className="border-b border-ink/25">
          <div className="mx-auto grid max-w-[1440px] lg:grid-cols-12">
            <div className="px-5 py-12 lg:col-span-7 lg:py-20 lg:pr-16">
              <div className="eyebrow text-rouge">Recherche opérationnelle · Chapitre 1 · Année 2025 — 2026</div>

              <h1 className="display mt-7 text-[clamp(58px,10.5vw,138px)]">
                Méthode
                <br />
                du <em className="italic">simplexe</em>
              </h1>

              <div className="mt-7 flex max-w-2xl items-start gap-4 border-l-2 border-rouge pl-4">
                <p className="text-[15px] leading-relaxed text-ink/80">
                  Un programme de programmation linéaire qui saisit un problème, le met sous forme
                  standard, puis affiche <strong className="font-semibold">chaque tableau</strong> de la
                  résolution : variable entrante, variable sortante, élément pivot, test des rapports.
                  Tous les tableaux de cette page sont calculés en direct — rien n'est écrit à l'avance.
                </p>
              </div>

              <div className="mt-11 grid max-w-xl gap-5 border-t border-ink/25 pt-6 sm:grid-cols-2">
                <label className="block">
                  <span className="eyebrow text-ink/50">Binôme — membre 01</span>
                  <div className="mt-1.5 w-full border-b border-dashed border-ink/45 bg-transparent pb-1.5 text-[15px]">
                    Amara Azeddine
                  </div>
                </label>
                <label className="block">
                  <span className="eyebrow text-ink/50">Binôme — membre 02</span>
                  <div className="mt-1.5 w-full border-b border-dashed border-ink/45 bg-transparent pb-1.5 text-[15px]">
                    Tamazirt Walid
                  </div>
                </label>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <a href="#solveur" className="btn btn-red">
                  Ouvrir le solveur
                </a>
                <a href="#rappels" className="btn">
                  Rappels du chapitre
                </a>
              </div>
            </div>

            <div className="relative min-h-[300px] overflow-hidden border-t border-ink/25 lg:col-span-5 lg:min-h-0 lg:border-l lg:border-t-0">
              <img
                src={cover}
                alt="Bureau de recherche opérationnelle : crayon rouge, règle à calcul et tableaux vierges"
                className="absolute inset-0 h-full w-full object-cover"
                style={{ filter: "grayscale(0.3) sepia(0.28) contrast(1.06) brightness(1.02)" }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(242,237,227,0.55) 0%, rgba(242,237,227,0.05) 45%, rgba(22,19,15,0.35) 100%)",
                }}
              />
              <div className="stamp absolute bottom-6 left-6 border-[3px] border-rouge px-4 py-2 text-rouge">
                <div className="eyebrow leading-tight">Projet n° 1</div>
                <div className="text-[11px] leading-tight opacity-80">binôme · chapitre 1</div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------ BANDE CRITÈRE -------------------------- */}
        <section className="border-b border-ink/25 bg-paper2/70">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-10 md:flex-row md:items-center md:justify-between">
            <div className="display text-[clamp(40px,7vw,86px)]">
              z<sub className="text-[0.5em]">j</sub> − c<sub className="text-[0.5em]">j</sub> ≥ 0
            </div>
            <p className="max-w-md text-[13.5px] leading-relaxed text-ink/70 md:text-right">
              <span className="eyebrow block text-rouge">Critère d'optimalité</span>
              <span className="mt-2 block">
                Dès que tous les coûts réduits sont positifs ou nuls, aucune variable hors base ne peut
                plus améliorer z : le tableau courant est optimal. Tant qu'il en reste un de négatif, on
                pivot.
              </span>
            </p>
          </div>
        </section>

        {/* -------------------------------- 01 RAPPELS --------------------------- */}
        <section id="rappels" className="mx-auto max-w-[1440px] scroll-mt-16 px-5 py-16">
          <Head
            num="01"
            title="Rappels du chapitre"
            sub="Les huit points à maîtriser avant de saisir la moindre contrainte."
          />
          <div className="mt-10 grid gap-x-14 gap-y-9 md:grid-cols-2">
            {NOTES.map((it) => (
              <article key={it.n} className="grid grid-cols-[auto_1fr] gap-4 border-t border-ink/25 pt-4">
                <span className="display text-[26px] leading-none text-rouge">{it.n}</span>
                <div>
                  <h3 className="text-[15px] font-semibold tracking-tight">{it.t}</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink/75">{it.d}</p>
                </div>
              </article>
            ))}
          </div>

          {/* les 4 cas exigés par le cours §2.2 */}
          <div className="mt-14 border-t-2 border-ink pt-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
              <span className="eyebrow text-rouge">
                Les 4 cas qu'un algorithme doit détecter — cours §2.2
              </span>
              <span className="eyebrow text-ink/45">le solveur ci-dessous les traite tous</span>
            </div>
            <ul className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Solution unique", "Ébénisterie §2.3.8 — z* = 280"],
                ["Solutions multiples", "Tables à 35 € §3.1.2 — coût réduit nul"],
                ["Solution non bornée", "Exemple 2.4 §2.2 — aucune borne"],
                ["Pas de solution", "Exemple 2.3 §2.2 — phase 1 ≠ 0"],
              ].map(([t, e]) => (
                <li key={t} className="border-t border-ink/25 pt-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-rouge">✓</span>
                    <span className="text-[14.5px] font-semibold">{t}</span>
                  </div>
                  <p className="mt-1.5 pl-5 text-[12.5px] leading-relaxed text-ink/60">{e}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* -------------------------------- 02 SOLVEUR --------------------------- */}
        <section id="solveur" className="border-t border-ink/25 bg-paper2/45">
          <div className="mx-auto max-w-[1440px] scroll-mt-16 px-5 py-16">
            <Head
              num="02"
              title="Le solveur"
              sub="Saisissez z et les contraintes : forme standard, phase 1 si nécessaire, pivot jusqu'à l'optimum. Les six exemples du cours sont préchargés — ébénisterie, nourriture pour chiens, régime, exemples 2.3 et 2.4."
            />
            <div className="mt-11">
              <Solver />
            </div>
          </div>
        </section>

        {/* ------------------------------- 03 REPÈRES ---------------------------- */}
        <section id="reperes" className="relative scroll-mt-16 overflow-hidden border-t border-ink/25 bg-ink text-paper">
          <img
            src={history}
            alt="Salle de calcul des années 1950 : trieur à cartes perforées"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
            style={{ filter: "grayscale(0.5) sepia(0.4) contrast(1.1)" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(22,19,15,0.86) 0%, rgba(22,19,15,0.72) 100%)" }}
          />
          <div className="relative mx-auto max-w-[1440px] px-5 py-16">
            <div className="flex flex-col gap-4 border-t-2 border-paper/80 pt-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-start gap-5">
                <span className="display text-[clamp(40px,6vw,72px)] leading-none text-rouge">03</span>
                <h2 className="display text-[clamp(34px,5vw,58px)]">Repères historiques</h2>
              </div>
              <p className="max-w-sm text-[13px] leading-relaxed text-paper/70 sm:text-right">
                D'un problème d'affectation de l'Armée de l'air à l'outil de calcul le plus utilisé de
                l'industrie.
              </p>
            </div>

            <ol className="mt-11 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {TIMELINE.map((t) => (
                <li key={t.y} className="border-t border-paper/30 pt-4">
                  <div className="display text-[44px] leading-none text-paper">{t.y}</div>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-paper/75">{t.t}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* --------------------------------- PIED -------------------------------- */}
        <footer className="border-t-2 border-rouge">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-10 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="eyebrow text-rouge">Projet 1 · Chapitre 1</div>
              <div className="display mt-2 text-[34px]">Méthode du simplexe</div>
              <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-ink/60">
                Recherche opérationnelle — implémentation à deux phases (artificielles, phase 1,
                pivotement, phase 2), tableaux et tracés calculés dans le navigateur.
              </p>
            </div>
            <div className="text-[12.5px] text-ink/60 md:text-right">
              <div className="eyebrow text-ink/45">Binôme</div>
              <div className="mt-1.5">Amara Azeddine</div>
              <div>Tamazirt Walid</div>
            </div>
          </div>

          <div className="mt-8 border-t border-ink/20 pt-6">
            <div className="eyebrow text-ink/45">Références du chapitre</div>
            <div className="mt-3 grid gap-x-10 gap-y-2 text-[12.5px] leading-relaxed text-ink/65 md:grid-cols-2">
              <p>
                [1] J. L. Casti, <em className="font-display italic">Five Golden Rules</em>, Wiley, 1997 —
                l'exemple de la nourriture pour chiens.
              </p>
              <p>
                [2] G. B. Dantzig, « Application of the simplex method to a transportation problem »,
                in Tj. Koopmans (éd.), <em className="font-display italic">Activity Analysis of Production
                and Allocation</em>, Chicago, 1949.
              </p>
              <p>
                [3] M. Minoux, <em className="font-display italic">Programmation mathématique, théorie et
                algorithmes</em>, Dunod, 1983 — démonstration du point extrême, p. 35.
              </p>
              <p>
                Cours de référence : Y. Hamam &amp; H. Talbot,{" "}
                <em className="font-display italic">Introduction à la programmation mathématique —
                Programmation linéaire et optimisation combinatoire</em>, Groupe E.S.I.E.E., Cité
                Descartes, 2009.
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

function Head({ num, title, sub }: { num: string; title: string; sub: string }) {
  return (
    <div className="flex flex-col gap-4 border-t-2 border-ink pt-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-5">
        <span className="display text-[clamp(40px,6vw,72px)] leading-none text-rouge">{num}</span>
        <h2 className="display text-[clamp(34px,5vw,58px)]">{title}</h2>
      </div>
      <p className="max-w-sm text-[13px] leading-relaxed text-ink/60 sm:text-right">{sub}</p>
    </div>
  );
}
