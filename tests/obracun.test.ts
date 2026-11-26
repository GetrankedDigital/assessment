import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cjeline, normalizuj, obStats, oblast2, progres } from "../lib/obracun";
import { CJ } from "../lib/konstante";
import { ocjenaOblasti, ukupnaOcjena, validirajOblast, type Zakljucak } from "../lib/zakljucak";
import { upitOblast } from "../lib/prompt";

const S = normalizuj(JSON.parse(fs.readFileSync(new URL("./simulacija.json", import.meta.url), "utf8")));

test("indeksi oblasti kao u formi v11 (poglavlje 12)", () => {
  const ind = Array.from({ length: 10 }, (_, i) => obStats(S, i + 1).ind);
  assert.deepEqual(ind.filter((_, i) => i !== 1), [86, 91, 85, 85, 85, 73, 88, 69, 89]);
});

test("53 cjeline i indeksi cjelina kao u zaključku simulacije", () => {
  assert.equal(Object.values(CJ).reduce((a, b) => a + b.length, 0), 53);
  assert.deepEqual(cjeline(S, 1).map((c) => c.c.idx), [92, 79, 78, 95, 92, 83]);
  assert.deepEqual(cjeline(S, 2).map((c) => c.c.idx), [58, 83, 50, 0, 100, 90, 100]);
  assert.deepEqual(cjeline(S, 9).map((c) => c.c.idx), [88, 63, 73, 61]);
  assert.equal(cjeline(S, 4)[3].c.idx, 67); // 1.63, 1.64, 4.8
});

test("oblast 2: P1 → 5, K1 i K4 prisutni, U4 i U5 ispunjeni", () => {
  const o = oblast2(S);
  assert.equal(o.ocj, 5);
  assert.deepEqual(o.kPr, ["K1", "K4"]);
  assert.equal(o.U.U4, true);
  assert.equal(o.U.U5, true);
  assert.equal(o.U.U7, false);
});

test("K-4: ocjena modela ograničena na ±1 od polazne; K-5 i K-8", () => {
  const z: Zakljucak = { v: 1, oblasti: {} };
  for (let n = 1; n <= 10; n++) {
    if (n === 2) continue;
    const r = { cjeline: cjeline(S, n).map((c) => ({ q: c.q, ocjena: 5, tekst: "t" })), ocjena_oblasti: "x", mjere: [{ mjera: "m", opis: "o", prioritet: "P9", nosilac: "n" }], dosljednost: [] };
    z.oblasti[n] = validirajOblast(S, n, r);
  }
  const c1 = z.oblasti[1].cj!;
  assert.deepEqual(c1.map((c) => c.s), [2, 3, 3, 2, 2, 3]); // polazne 1,2,2,1,1,2 → najviše +1
  assert.equal(z.oblasti[1].mjere![0].prioritet, "P3");
  assert.equal(ocjenaOblasti(S, 1, z), 3); // prosjek 2,5 → 3
  const og = Array.from({ length: 10 }, (_, i) => ocjenaOblasti(S, i + 1, z));
  assert.equal(og[1], 5);
  assert.equal(ukupnaOcjena(og), og.every(Boolean) ? Math.floor(og.reduce((a, b) => a! + b!, 0)! / 10 + 0.5) : null);
});

test("upit za oblast sadrži sve cjeline i odgovore", () => {
  const p = upitOblast(S, 2);
  assert.equal((p.match(/### CJELINA/g) || []).length, 7);
  assert.match(p, /K1 PRISUTAN/);
  assert.match(p, /2\.29 \[2023: 14, 2024: 12, 2025: 11\]/);
  assert.ok(progres(S) > 90);
});
