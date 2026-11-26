"use client";
import { KDEF, OCJ, PRIH, ROWLAB, TICKS, UDEF } from "@/lib/konstante";
import { obStats, oblast2, stats, type Stanje } from "@/lib/obracun";
import type { Izmjena } from "./Upitnik";

const SH = ["1. Stanje bezbjednosti", "2. Razbojništvo", "3. Zaštita na radu", "4. Protivpravno djelovanje", "5. Pravni rizici", "6. Požar", "7. Elementarne nepogode", "8. IKT (8.1–8.24)", "9. Kontinuitet (BCP)", "10. Podaci o ličnosti"];

function Status({ v, k }: { v: boolean | null; k: boolean }) {
  if (v === null) return <span className="st-null">nedostaje odgovor</span>;
  if (k) return v ? <span className="st-yes">PRISUTAN</span> : <span className="st-no">nije prisutan</span>;
  return v ? <span className="st-ok">ispunjen</span> : <span className="st-fail">NIJE ISPUNJEN</span>;
}
function Linkovi({ ids, idi }: { ids: string[]; idi: (id: string) => void }) {
  if (!ids.length) return <>–</>;
  return (
    <>
      {ids.map((id, i) => (
        <span key={id}>
          {i > 0 && ", "}
          <button onClick={() => idi(id)}>{id}</button>
        </span>
      ))}
    </>
  );
}

export default function Analiza({ S, set, idi }: { S: Stanje; set: Izmjena; idi: (id: string) => void }) {
  const o2 = oblast2(S);
  const rows = Array.from({ length: 10 }, (_, i) => obStats(S, i + 1));
  const dora = stats(S, 8, 25, 32);
  const tot = rows.reduce((t, s) => ({ n: t.n + s.n, da: t.da + s.da, djel: t.djel + s.djel, ne: t.ne + s.ne, np: t.np + s.np, none: t.none + s.none }), { n: 0, da: 0, djel: 0, ne: 0, np: 0, none: 0 });
  const rank = rows.map((s, i) => [s.ind, i + 1] as const).filter(([ind, c]) => c !== 2 && ind != null).sort((a, b) => (a[0] as number) - (b[0] as number));
  const odg = tot.n - tot.none;
  const dc = o2.ocj === null ? ["d0", "Popuniti odgovore koji nedostaju"] : o2.ocj <= 2 ? ["d1", "MOŽE raditi bez fizičkog obezbjeđenja"] : o2.ocj === 3 ? ["d3", "USLOVNO – dodatne mjere i ponovna procjena u roku od 12 mjeseci"] : ["d4", "NE MOŽE raditi bez fizičkog obezbjeđenja"];
  return (
    <section className="sec">
      <div className="sh">
        <h2>12. PREGLED ANALIZE – AUTOMATSKI OBRAČUN</h2>
        <span>{[S.opsti.o1, S.opsti.o2].filter(Boolean).join(" · ")}</span>
      </div>
      <p className="small">Računa se samo iz odgovora. Indeks je polazna tačka, a ne konačna ocjena; konačne ocjene po cjelinama, opis stanja i mjere izrađuje „11. Zaključak“.</p>
      <div className="h3">12.1 Odgovori, indeks usklađenosti i preporučena ocjena po oblastima</div>
      <div className="tw">
        <table className="t">
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Oblast</th>
              <th>Pitanja</th>
              <th>Da</th>
              <th>Djel.</th>
              <th>Ne</th>
              <th>N/P</th>
              <th>Bez odg.</th>
              <th>Indeks</th>
              <th>Preporučena ocjena</th>
              <th>Prihvatljivost</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => {
              const c = i + 1;
              const oc = c === 2 ? o2.ocj : s.ocj;
              return (
                <tr key={c}>
                  <td>{ROWLAB[i]}</td>
                  <td className="c">{s.n}</td>
                  <td className="c">{s.da}</td>
                  <td className="c">{s.djel}</td>
                  <td className="c">{s.ne}</td>
                  <td className="c">{s.np}</td>
                  <td className="c">{s.none}</td>
                  <td className="c">{c === 2 ? "–" : s.ind == null ? "–" : s.ind + " %"}</td>
                  <td className="c">{oc ? <span className={"o" + oc}>{OCJ[oc]}</span> : "–"}{c === 2 && oc ? " (P1–P5)" : ""}</td>
                  <td className="c">{oc ? PRIH[oc] : "–"}</td>
                </tr>
              );
            })}
            <tr className="prop">
              <td>8h. Spremnost za DORA – prijedlozi 8.25–8.32 (van indeksa)</td>
              <td className="c">{dora.n}</td>
              <td className="c">{dora.da}</td>
              <td className="c">{dora.djel}</td>
              <td className="c">{dora.ne}</td>
              <td className="c">{dora.np}</td>
              <td className="c">{dora.none}</td>
              <td className="c">{dora.ind == null ? "–" : dora.ind + " %"}</td>
              <td className="c">van indeksa</td>
              <td className="c">–</td>
            </tr>
            <tr className="tot">
              <td>Ukupno oblasti 1–10</td>
              <td className="c">{tot.n}</td>
              <td className="c">{tot.da}</td>
              <td className="c">{tot.djel}</td>
              <td className="c">{tot.ne}</td>
              <td className="c">{tot.np}</td>
              <td className="c">{tot.none}</td>
              <td colSpan={3} />
            </tr>
          </tbody>
        </table>
        <p className="small" style={{ margin: "6px 0" }}>
          <b>Popunjenost:</b> {odg} od {tot.n} pitanja sa ocjenom ({Math.round(tot.n ? (odg / tot.n) * 100 : 0)} %). <b>Najslabije oblasti:</b>{" "}
          {rank.length ? rank.slice(0, 3).map(([ind, c]) => `oblast ${c} (${ind} %)`).join(", ") : "–"}.
        </p>
      </div>
      <div className="h3">12.2 Oblast 2 – pravila P1–P5 i prijedlog odluke o zaštitaru</div>
      <div className="tw ticks">
        <div className="small" style={{ margin: "0 0 4px" }}>
          Oznake procjenitelja (upitnik ih ne može izvesti iz odgovora Da/Ne):
        </div>
        {TICKS.map(([k, t]) => (
          <label key={k}>
            <input type="checkbox" checked={!!S.t[k]} onChange={(e) => { const v = e.target.checked; set((x) => ({ ...x, t: { ...x.t, [k]: v } })); }} />
            <span>{t}</span>
          </label>
        ))}
      </div>
      <div className="tw" style={{ marginTop: 8 }}>
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: 44 }} />
              <th style={{ textAlign: "left" }}>Isključujući kriterijumi (P2 – bilo koji prisutan: ne može bez zaštitara)</th>
              <th>Pitanja</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {KDEF.map((k) => (
              <tr key={k[0]}>
                <td className="c"><b>{k[0]}</b></td>
                <td>{k[1]}</td>
                <td className="c">{k[2]}</td>
                <td className="c"><Status v={o2.K[k[0]]} k /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="t" style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th style={{ width: 44 }} />
              <th style={{ textAlign: "left" }}>Uslovi za rad bez zaštitara (P3 – moraju biti ispunjeni svi)</th>
              <th>Pitanja</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {UDEF.map((u) => (
              <tr key={u[0]}>
                <td className="c"><b>{u[0]}</b></td>
                <td>{u[1]}</td>
                <td className="c">{u[2]}</td>
                <td className="c"><Status v={o2.U[u[0]]} k={false} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="res">
        <div className="r"><div>P1 – poslovnica izvan kompleksa</div><div>{o2.p1}</div></div>
        <div className="r"><div>P4 – povećanje za jedan nivo</div><div>{o2.p4}</div></div>
        <div className="r"><div>Polazna ocjena</div><div>{o2.baza}</div></div>
        <div className="r"><div>PRIJEDLOG OCJENE OBLASTI 2</div><div className="big">{o2.ocj ? <span className={"o" + o2.ocj}>{OCJ[o2.ocj]}</span> : "–"}</div></div>
        <div className="r"><div>PRIJEDLOG ODLUKE</div><div><span className={"dec " + dc[0]}>{dc[1]}</span></div></div>
        <div className="r"><div>Obrazloženje</div><div>{o2.obr}</div></div>
      </div>
      <div className="h3">12.3 Nalazi za mjere – iz odgovora po oblastima</div>
      <p className="small">Nepovoljni odgovori („Ne“; kod obrnutih pitanja „Da“) i „Djelimično“ su polazište za mjere. „Da“ bez dokaza treba dopuniti. Klik na broj pitanja vodi do pitanja.</p>
      <div className="tw">
        <table className="t">
          <thead>
            <tr>
              <th style={{ textAlign: "left", width: 150 }}>Oblast</th>
              <th>Nepovoljno („Ne“)</th>
              <th>Djelimično</th>
              <th>„Da“ bez dokaza</th>
              <th>Bez odgovora</th>
            </tr>
          </thead>
          <tbody>
            {[...rows, dora].map((s, i) => (
              <tr key={i} className={i === 10 ? "prop" : undefined}>
                <td><b>{i === 10 ? "8h. DORA prijedlozi" : SH[i]}</b></td>
                <td className="lst"><Linkovi ids={s.neL} idi={idi} /></td>
                <td className="lst"><Linkovi ids={s.djL} idi={idi} /></td>
                <td className="lst"><Linkovi ids={s.dokL} idi={idi} /></td>
                <td className="lst">{s.noneL.length > 20 ? s.noneL.length + " pitanja" : <Linkovi ids={s.noneL} idi={idi} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
