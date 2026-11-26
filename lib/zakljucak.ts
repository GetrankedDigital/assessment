// Model zaključka i pravila K-4, K-5, K-8, K-9 koja provodi aplikacija (ne model).
import { cjeline, oblast2, rnd, type Stanje } from "./obracun";

export type Prioritet = "P1" | "P2" | "P3";
export type Mjera = { mjera: string; opis: string; prioritet: Prioritet; nosilac: string };
export type CjZak = { q: string; name: string; s: number; s0: number | null; idx: number | null; tekst: string };
export type OblastZak = {
  status: "ok" | "radi" | "greška" | "čeka";
  cj?: CjZak[];
  box?: string;
  mjere?: Mjera[];
  dosljednost?: string[];
  err?: string;
  at?: string;
};
export type Zakljucak = {
  v: 1;
  hash?: string;
  generatedAt?: string;
  generatedBy?: string;
  model?: string;
  edited?: boolean;
  m111?: string;
  oblasti: Record<string, OblastZak>;
  opsti?: { tekst: string; at?: string };
};

export const prazanZak = (): Zakljucak => ({ v: 1, oblasti: {}, opsti: { tekst: "" } });

/** Provjera odgovora modela: tačan broj cjelina, ocjena najviše ±1 od polazne (K-4), prioritet P1–P3. */
export function validirajOblast(S: Stanje, n: number, r: unknown): OblastZak {
  const o = (r || {}) as { cjeline?: unknown[]; ocjena_oblasti?: unknown; mjere?: unknown[]; dosljednost?: unknown[] };
  if (!Array.isArray(o.cjeline)) throw new Error("odgovor nema niz cjeline");
  const lista = o.cjeline as { q?: unknown; ocjena?: unknown; tekst?: unknown }[];
  const cj = cjeline(S, n).map(({ name, q, c }, i) => {
    const x = lista.find((y) => y && String(y.q ?? "").replace(/\s/g, "") === q.replace(/\s/g, "")) || lista[i];
    if (!x || typeof x.tekst !== "string" || !x.tekst.trim()) throw new Error("nedostaje cjelina " + q);
    let s = parseInt(String(x.ocjena), 10);
    if (!(s >= 1 && s <= 5)) s = c.s0 || 3;
    if (c.s0) s = Math.max(c.s0 - 1, Math.min(c.s0 + 1, s));
    return { q, name, s, s0: c.s0, idx: c.idx, tekst: x.tekst.trim() };
  });
  const mjere: Mjera[] = (Array.isArray(o.mjere) ? o.mjere : [])
    .map((m) => m as Record<string, unknown>)
    .filter((m) => m && m.mjera)
    .map((m) => {
      const p = String(m.prioritet || "").match(/P[123]/);
      return {
        mjera: String(m.mjera).trim(),
        opis: String(m.opis || "").trim(),
        prioritet: (p ? p[0] : "P3") as Prioritet,
        nosilac: String(m.nosilac || "").trim(),
      };
    });
  return {
    status: "ok",
    cj,
    box: String(o.ocjena_oblasti || "").trim(),
    mjere,
    dosljednost: (Array.isArray(o.dosljednost) ? o.dosljednost : []).map(String).filter((x) => x.trim()),
    at: new Date().toISOString(),
  };
}

/** K-5 (oblast 2: K-6) */
export function ocjenaOblasti(S: Stanje, n: number, z: Zakljucak | null): number | null {
  if (n === 2) return oblast2(S).ocj;
  const ar = z?.oblasti?.[n];
  if (!ar || ar.status !== "ok" || !ar.cj) return null;
  const ss = ar.cj.map((c) => c.s).filter(Boolean);
  if (!ss.length) return null;
  let g = rnd(ss.reduce((a, b) => a + b, 0) / ss.length);
  if (Math.max(...ss) >= 4) g = Math.max(g, 4);
  return g;
}

/** K-8 */
export function ukupnaOcjena(og: (number | null)[]): number | null {
  const v = og.filter((x): x is number => !!x);
  if (v.length < 10) return null;
  return rnd(v.reduce((a, b) => a + b, 0) / 10);
}

export function sveMjere(z: Zakljucak | null) {
  const out: (Mjera & { n: number; i: number })[] = [];
  if (!z?.oblasti) return out;
  for (let n = 1; n <= 10; n++) {
    const a = z.oblasti[n];
    if (a?.status === "ok" && a.mjere) a.mjere.forEach((m, i) => out.push({ ...m, n, i }));
  }
  return out;
}

export function statusZak(z: Zakljucak | null) {
  if (!z?.oblasti) return "";
  const done = Object.values(z.oblasti).filter((a) => a.status === "ok").length;
  if (!done) return "";
  if (done < 10 || !z.opsti?.tekst) return "djelimičan";
  return z.edited ? "uređen" : "generisan";
}
