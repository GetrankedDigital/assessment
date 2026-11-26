// Obračun upitnika v11: indeksi, cjeline (K-1..K-3), oblast 2 (P1–P5), ocjene oblasti (K-5) i ukupna ocjena (K-8).
// Čiste funkcije – iste se koriste u pregledaču i na serveru.
import { CJ, DATA, QIDX, REV, KDEF, UDEF } from "./konstante";

export type Odgovor = "da" | "djel" | "ne" | "np";
export type Stanje = {
  v: number;
  opsti: Record<string, string>;
  a: Record<string, Odgovor>;
  d: Record<string, string>;
  s: Record<string, string>;
  t: Record<string, boolean>;
};

export function prazno(): Stanje {
  return { v: 11, opsti: {}, a: {}, d: {}, s: {}, t: {} };
}

export function normalizuj(x: unknown): Stanje {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Stanje>;
  return {
    v: 11,
    opsti: { ...(o.opsti || {}) },
    a: { ...(o.a || {}) },
    d: { ...(o.d || {}) },
    s: { ...(o.s || {}) },
    t: { ...(o.t || {}) },
  };
}

export const qnum = (id: string) => parseInt(id.split(".")[1], 10);
export const chOf = (id: string) => parseInt(id.split(".")[0], 10);
export function isRev(c: number, n: number) {
  const a = REV[String(c)];
  return !!a && a.indexOf(n) >= 0;
}
export function numv(S: Stanje, k: string): number | null {
  const s = (S.s[k] || "").toString().replace(",", ".").trim();
  if (s === "") return null;
  const x = parseFloat(s);
  return isNaN(x) ? null : x;
}
export function scoreOf(i: number | null): number | null {
  return i == null ? null : i >= 90 ? 1 : i >= 75 ? 2 : i >= 55 ? 3 : i >= 35 ? 4 : 5;
}
export const rnd = (x: number) => Math.floor(x + 0.5);

export function qlist(spec: string): string[] {
  const out: string[] = [];
  spec
    .replace(/\s/g, "")
    .split(",")
    .forEach((p) => {
      if (p.indexOf("–") >= 0) {
        const [a, b] = p.split("–");
        const c = a.split(".")[0];
        for (let i = qnum(a); i <= qnum(b); i++) out.push(c + "." + i);
      } else out.push(p);
    });
  return out;
}

export function normAns(S: Stanje, id: string): Odgovor | null {
  let a = S.a[id];
  if (!a) return null;
  if (isRev(chOf(id), qnum(id))) {
    if (a === "da") a = "ne";
    else if (a === "ne") a = "da";
  }
  return a;
}

export type CjStat = { da: number; djel: number; ne: number; np: number; none: number; ids: string[]; idx: number | null; s0: number | null };
export function cjStats(S: Stanje, spec: string): CjStat {
  const c: CjStat = { da: 0, djel: 0, ne: 0, np: 0, none: 0, ids: [], idx: null, s0: null };
  qlist(spec).forEach((id) => {
    const q = QIDX[id];
    if (!q || q.k || q.prop) return;
    c.ids.push(id);
    const a = normAns(S, id);
    if (!a) c.none++;
    else c[a]++;
  });
  const n = c.da + c.djel + c.ne;
  c.idx = n ? Math.round(((c.da + 0.5 * c.djel) / n) * 100) : null;
  c.s0 = scoreOf(c.idx);
  return c;
}

export type ObStat = { n: number; da: number; djel: number; ne: number; np: number; none: number; neL: string[]; djL: string[]; dokL: string[]; noneL: string[]; ind: number | null; ocj: number };
export function stats(S: Stanje, c: number, from = 1, to = 999): ObStat {
  const s: ObStat = { n: 0, da: 0, djel: 0, ne: 0, np: 0, none: 0, neL: [], djL: [], dokL: [], noneL: [], ind: null, ocj: 0 };
  DATA[c - 1].groups.forEach((g) =>
    g.qs.forEach((q) => {
      if (q.k) return;
      const n = qnum(q.id);
      if (n < from || n > to) return;
      s.n++;
      let a: Odgovor | undefined = S.a[q.id];
      if (a === "da" && !(S.d[q.id] || "").trim() && !isRev(c, n)) s.dokL.push(q.id);
      if (isRev(c, n)) {
        if (a === "da") a = "ne";
        else if (a === "ne") a = "da";
      }
      if (!a) {
        s.none++;
        s.noneL.push(q.id);
      } else {
        s[a]++;
        if (a === "ne") s.neL.push(q.id);
        if (a === "djel") s.djL.push(q.id);
      }
    }),
  );
  const b = s.da + s.djel + s.ne;
  s.ind = b > 0 ? Math.round(((s.da + 0.5 * s.djel) / b) * 100) : null;
  s.ocj = scoreOf(s.ind) || 0;
  return s;
}
export const obStats = (S: Stanje, c: number) => stats(S, c, 1, c === 8 ? 24 : 999);

type Tri = boolean | null;
function and3(...x: Tri[]): Tri {
  let r: Tri = true;
  for (const v of x) {
    if (v === false) return false;
    if (v === null) r = null;
  }
  return r;
}
function or3(...x: Tri[]): Tri {
  let r: Tri = false;
  for (const v of x) {
    if (v === true) return true;
    if (v === null) r = null;
  }
  return r;
}
const not3 = (x: Tri): Tri => (x === null ? null : !x);

export type Oblast2 = { K: Record<string, Tri>; U: Record<string, Tri>; p1: string; p4: string; baza: string; ocj: number | null; obr: string; kPr: string[] };
export function oblast2(S: Stanje): Oblast2 {
  const isDa = (n: number): Tri => {
    const a = S.a["2." + n];
    return a == null ? null : a === "da";
  };
  const t = S.t;
  const u22 = isDa(2);
  const K: Record<string, Tri> = {};
  const U: Record<string, Tri> = {};
  K.K1 = and3(isDa(17), isDa(18));
  K.K2 = and3(isDa(23), not3(and3(isDa(24), !!t.atm)));
  K.K3 = u22 === false ? false : and3(isDa(8), !t.ulaz);
  K.K4 = and3(isDa(13), or3(isDa(10), !!t.granica));
  U.U1 = and3(u22, isDa(3));
  U.U2 = and3(isDa(5), isDa(6));
  U.U3 = isDa(7);
  U.U4 = or3(isDa(20), and3(isDa(21), !!t.tajmer));
  U.U5 = and3(isDa(55), isDa(56), isDa(59), isDa(60), isDa(61), isDa(62));
  U.U6 = and3(not3(isDa(68)), isDa(69), not3(isDa(71)), isDa(72));
  const odz = numv(S, "q2_63_odg");
  U.U7 = odz === null ? null : odz < 1;
  const kPr: string[] = [], kNull: string[] = [], uNe: string[] = [], uNull: string[] = [];
  for (const k of KDEF.map((x) => x[0])) {
    if (K[k] === true) kPr.push(k);
    if (K[k] === null) kNull.push(k);
  }
  for (const u of UDEF.map((x) => x[0])) {
    if (U[u] === false) uNe.push(u);
    if (U[u] === null) uNull.push(u);
  }
  const n40 = numv(S, "q2_40_odg"), n41 = numv(S, "q2_41_odg");
  const p4r: string[] = [];
  if (t.stopa) p4r.push("visoka stopa u opštini");
  if (S.s.q2_38 === "porast") p4r.push("porast razbojništava (2.38)");
  if (n40 !== null && n40 > 0) p4r.push("razbojništva u okruženju (2.40)");
  if (n41 !== null && n41 > 0) p4r.push("pokušaji u okruženju (2.41)");
  if (isDa(46) === true) p4r.push("napadi na objekte sa gotovinom (2.46)");
  const p4 = p4r.length > 0;
  let ocj: number | null = null, baza = "", p1: string;
  const obr: string[] = [];
  if (u22 === false) {
    p1 = "DA – poslovnica nije u tržnom centru, poslovnom kompleksu ni turističkom rizortu (2.2 „Ne“); bez zaštitara ocjena je 5.";
    ocj = 5;
    baza = "5 (pravilo P1)";
    obr.push("Pravilo P1: poslovnica nije u tržnom centru, poslovnom kompleksu ili turističkom rizortu, pa bez zaštitara ima ocjenu 5.");
  } else {
    p1 = u22 === null ? "nedostaje odgovor na 2.2" : "ne";
    if (kPr.length || uNe.length) {
      ocj = 4;
      baza = "4 (pravila P2/P3)";
      if (kPr.length) obr.push("Prisutni isključujući kriterijumi: " + kPr.join(", ") + " (P2).");
      if (uNe.length) obr.push("Nisu ispunjeni uslovi: " + uNe.join(", ") + " (P3).");
    } else if (u22 === null || kNull.length || uNull.length) {
      baza = "ne može se odrediti";
      obr.push("Nedostaju odgovori za: " + kNull.concat(uNull).join(", ") + (u22 === null ? " i 2.2" : "") + ".");
    } else {
      ocj = 2;
      baza = "2 (P5 – nema kriterijuma K, svi uslovi U ispunjeni)";
      obr.push("Nema isključujućih kriterijuma i ispunjeni su svi uslovi U1–U7 (P5).");
    }
  }
  let p4txt = p4 ? "DA, +1 nivo: " + p4r.join("; ") : "ne";
  if (ocj !== null && p4) {
    if (ocj < 5) {
      ocj++;
      obr.push("Pravilo P4: ocjena povećana za jedan nivo (" + p4r.join("; ") + ").");
    } else p4txt = "Uslov ispunjen (" + p4r.join("; ") + "), ali je ocjena već 5 pa se ne povećava.";
  }
  if (ocj !== null && ocj <= 3 && (kNull.length || uNull.length)) obr.push("Pažnja: bez odgovora su " + kNull.concat(uNull).join(", ") + ".");
  return { K, U, p1, p4: p4txt, baza, ocj, obr: obr.join(" "), kPr };
}

export function progres(S: Stanje) {
  let tot = 0, ans = 0;
  DATA.forEach((ch) =>
    ch.groups.forEach((g) =>
      g.qs.forEach((q) => {
        tot++;
        if (odgovoreno(S, q.id)) ans++;
      }),
    ),
  );
  return Math.round((ans / tot) * 100);
}
export function odgovoreno(S: Stanje, id: string): boolean {
  const q = QIDX[id];
  if (!q.k) return !!S.a[id];
  const k = q.k[0], c = chOf(id), n = qnum(id);
  if (k === "opt") return !!S.s["q" + c + "_" + n];
  if (k === "years") return !!(S.s["q" + c + "_" + n + "_2023"] || S.s["q" + c + "_" + n + "_2024"] || S.s["q" + c + "_" + n + "_2025"]);
  return !!S.s["q" + c + "_" + n + "_odg"];
}

export function hashStanja(S: Stanje) {
  const s = JSON.stringify([S.a, S.d, S.s, S.t, S.opsti]);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function cjeline(S: Stanje, n: number) {
  return CJ[n].map(([name, q]) => ({ name, q, c: cjStats(S, q) }));
}
