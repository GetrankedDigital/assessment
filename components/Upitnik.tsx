"use client";
import { memo } from "react";
import { OPSTI, type Pitanje, type Poglavlje } from "@/lib/konstante";
import { isRev, numv, qnum, type Odgovor, type Stanje } from "@/lib/obracun";

export type Izmjena = (f: (S: Stanje) => Stanje) => void;

export function OpstiPodaci({ S, set }: { S: Stanje; set: Izmjena }) {
  return (
    <section className="sec">
      <div className="sh">
        <h2>OPŠTI PODACI</h2>
        <span>Upitnik v11 · 416 pitanja + 8 prijedloga</span>
      </div>
      <div className="kv">
        {OPSTI.map((lab, i) => {
          const k = "o" + (i + 1);
          return (
            <Polje key={k} id={"in-" + k} lab={lab} v={S.opsti[k] || ""} onChange={(v) => set((s) => ({ ...s, opsti: { ...s.opsti, [k]: v } }))} />
          );
        })}
      </div>
      <div className="info">
        <p>
          <b>Kako se radi.</b> Za svako pitanje izaberite <b>Da</b>, <b>Djelimično</b>, <b>Ne</b> ili <b>N/P</b> i u polje „Dokaz“ upišite naziv, broj i datum dokumenta ili ime sagovornika. „Da“ bez dokaza ne priznaje se kao „Da“. Oznaka „Preth.“ pokazuje nalaz prethodne procjene.
        </p>
        <p>
          <b>Čuvanje.</b> Svaka izmjena se automatski čuva u bazi; procjenu može nastaviti bilo koji član tima, i sa drugog računara.
        </p>
        <p>
          <b>Obračun i zaključak.</b> „12. Pregled analize“ računa se pri svakoj izmjeni. Kad je upitnik popunjen, u „11. Zaključak“ AI model izrađuje gotov zaključak po kriterijumima K-1 do K-10, u formatu Zaključka V12; procjenitelj ga pregleda, uređuje i štampa u PDF.
        </p>
        <p>
          <b>Indeks</b> = (Da + 0,5 × Djelimično) / (Da + Djelimično + Ne) × 100; N/P ne ulazi u indeks. Kod pitanja 1.61–1.71, 5.19, 5.23, 5.24, 8.17 i 10.13 povoljan je odgovor „Ne“ i računa se obrnuto.
        </p>
      </div>
    </section>
  );
}

function Polje({ id, lab, v, onChange }: { id: string; lab: string; v: string; onChange: (v: string) => void }) {
  return (
    <>
      <label htmlFor={id}>{lab}</label>
      <input id={id} type="text" value={v} onChange={(e) => onChange(e.target.value)} />
    </>
  );
}

export function PoglavljeView({ ch, S, set, dalje }: { ch: Poglavlje; S: Stanje; set: Izmjena; dalje: () => void }) {
  return (
    <section className="sec">
      <div className="sh">
        <h2>
          {ch.no}. {ch.title}
        </h2>
        <span>Prethodna ocjena: {ch.preth}</span>
      </div>
      {ch.crit.length > 0 && (
        <details className="crit">
          <summary>KRITERIJUMI PROCJENE</summary>
          {ch.crit.map((p, i) => (
            <p key={i} className={(p.li ? "li " : "") + (p.i ? "it " : "") + (p.c === "navy" ? "navy" : p.c === "red" ? "red" : "")}>
              {p.t}
            </p>
          ))}
        </details>
      )}
      {ch.groups.map((g) => (
        <div className="grp" key={g.title}>
          <div className="gh">{g.title}</div>
          {g.smj && <div className="smj">Smjernica: {g.smj}</div>}
          {g.podrucje && (
            <div className="q">
              <div className="no" />
              <div className="dok">
                <span>Područje:</span>
                <input type="text" value={S.s.podrucje || ""} onChange={(e) => { const v = e.target.value; set((s) => ({ ...s, s: { ...s.s, podrucje: v } })); }} />
              </div>
            </div>
          )}
          {g.qs.map((q) => (
            <PitanjeView key={q.id} c={ch.no} q={q} a={S.a[q.id]} d={S.d[q.id] || ""} s={S.s} set={set} />
          ))}
        </div>
      ))}
      {ch.no === 2 && <p className="small">Ocjena oblasti 2 daje se po pravilima P1–P5 – vidjeti „12. Pregled analize“ (pet oznaka procjenitelja upisuje se tamo).</p>}
      <div className="next">
        <button className="btn pri" onClick={dalje}>
          {ch.no < 10 ? "Sljedeća oblast →" : "Pregled analize →"}
        </button>
      </div>
    </section>
  );
}

const OPC: [Odgovor, string][] = [
  ["da", "Da"],
  ["djel", "Djelimično"],
  ["ne", "Ne"],
  ["np", "N/P"],
];

const PitanjeView = memo(function PitanjeView({ c, q, a, d, s, set }: { c: number; q: Pitanje; a?: Odgovor; d: string; s: Record<string, string>; set: Izmjena }) {
  const n = qnum(q.id);
  const setS = (k: string, v: string) => set((x) => ({ ...x, s: { ...x.s, [k]: v } }));
  let meta: React.ReactNode = null;
  if (!q.k) {
    meta = (
      <>
        <div className="seg" role="radiogroup" aria-label={"Odgovor " + q.id}>
          {OPC.map(([v, t]) => (
            <label key={v} className={v + (a === v ? " sel" : "")}>
              <input type="radio" name={"r" + q.id} value={v} checked={a === v} onChange={() => set((x) => ({ ...x, a: { ...x.a, [q.id]: v } }))} />
              {t}
            </label>
          ))}
        </div>
        <button
          className="clr"
          type="button"
          onClick={() =>
            set((x) => {
              const na = { ...x.a };
              delete na[q.id];
              return { ...x, a: na };
            })
          }
        >
          poništi
        </button>
      </>
    );
  } else if (q.k[0] === "num" || q.k[0] === "text") {
    const sk = `q${c}_${n}_odg`;
    meta = (
      <div className="dok">
        <span>Odgovor:</span>
        <input type="text" className={"inp" + (q.k[0] === "num" ? " n" : "")} inputMode={q.k[0] === "num" ? "decimal" : "text"} value={s[sk] || ""} onChange={(e) => setS(sk, e.target.value)} />
        {q.k[1] && <span>{q.k[1] as string}</span>}
      </div>
    );
  } else if (q.k[0] === "opt") {
    const sk = `q${c}_${n}`;
    meta = (
      <div className="seg">
        {(q.k[1] as [string, string][]).map(([v, t]) => (
          <label key={v} className={"opt" + (s[sk] === v ? " sel" : "")}>
            <input type="radio" name={"r" + q.id} value={v} checked={s[sk] === v} onChange={() => setS(sk, v)} />
            {t}
          </label>
        ))}
      </div>
    );
  } else if (q.k[0] === "years") {
    const ukupno = [2023, 2024, 2025].map((y) => numv({ s } as Stanje, `q${c}_${n}_${y}`)).filter((x): x is number => x !== null);
    meta = (
      <div className="yrs">
        <span>Broj:</span>
        {[2023, 2024, 2025].map((y) => (
          <span key={y} style={{ display: "contents" }}>
            <span>{y}.</span>
            <input type="text" inputMode="numeric" value={s[`q${c}_${n}_${y}`] || ""} onChange={(e) => setS(`q${c}_${n}_${y}`, e.target.value)} aria-label={q.id + " " + y} />
          </span>
        ))}
        <span>Ukupno:</span>
        <b>{ukupno.length ? ukupno.reduce((x, y) => x + y, 0) : ""}</b>
      </div>
    );
  }
  return (
    <div className={"q" + (a ? " ans" : "")} id={"q-" + q.id.replace(".", "_")}>
      <div className="no">{q.id}</div>
      <div className="qt">{q.t}</div>
      {q.n.map((nt, i) => (
        <div key={i} className={"note " + nt.c}>
          {nt.t}
        </div>
      ))}
      <div className="meta">
        {meta}
        {q.p && <span className="tag">Preth.: {q.p}</span>}
        {isRev(c, n) && <span className="tag rev">povoljno je „Ne“ – računa se obrnuto</span>}
        {q.prop && <span className="tag prop">prijedlog – van indeksa</span>}
      </div>
      <div className="dok">
        <span>{q.k ? "Izvor / napomena:" : "Dokaz / napomena:"}</span>
        <input type="text" value={d} onChange={(e) => { const v = e.target.value; set((x) => ({ ...x, d: { ...x.d, [q.id]: v } })); }} aria-label={"Dokaz " + q.id} />
      </div>
    </div>
  );
});
