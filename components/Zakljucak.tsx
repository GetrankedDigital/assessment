"use client";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { CRIT, DATA, KDEF, PRIH, QIDX, SCOL, TICKS, UDEF, WORD, cap } from "@/lib/konstante";
import { chOf, cjStats, hashStanja, isRev, obStats, oblast2, odgovoreno, qnum, stats, type Stanje } from "@/lib/obracun";
import { ocjenaOblasti, sveMjere, ukupnaOcjena, type Mjera, type OblastZak, type Prioritet, type Zakljucak } from "@/lib/zakljucak";
import { fmtDatum } from "./Lista";
import Dijalog, { type DugmeDijaloga } from "./Dijalog";

const PRK: Record<Prioritet, string> = { P1: "P1 – 30 dana", P2: "P2 – 90 dana", P3: "P3 – 12 mjeseci" };

type Props = {
  id: string;
  S: Stanje;
  zak: Zakljucak | null;
  setZak: (f: (z: Zakljucak | null) => Zakljucak | null) => void;
  sacuvajOdmah: () => Promise<boolean>;
};

type Pitaj = { naslov: string; tekst: React.ReactNode; dugmad: DugmeDijaloga[]; res: (v: number) => void };

async function api(id: string, body: object, signal?: AbortSignal) {
  const r = await fetch(`/api/procjene/${id}/zakljucak`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const j = await r.json().catch(() => ({ greska: "Server nije odgovorio (HTTP " + r.status + ")." }));
  if (!r.ok || j.greska) throw new Error(j.greska || "HTTP " + r.status);
  return j;
}

export default function ZakljucakView({ id, S, zak, setZak, sacuvajOdmah }: Props) {
  const [edit, setEdit] = useState(false);
  // Napredak generisanja: koraci (početak + oblasti + 11.5), vrijeme početka, oblasti koje se upravo pišu
  const [nap, setNap] = useState<{ gotovo: number; ukupno: number; start: number; trenutno: number[]; opsti: boolean } | null>(null);
  const [sad, setSad] = useState(0);
  useEffect(() => {
    if (!nap) return;
    setSad(Date.now());
    const t = setInterval(() => setSad(Date.now()), 1000);
    return () => clearInterval(t);
  }, [nap?.start]);
  const [radi, setRadi] = useState(false);
  const [opstiSt, setOpstiSt] = useState("");
  const [poruka, setPoruka] = useState("");
  const [pitaj, setPitaj] = useState<Pitaj | null>(null);
  const ctl = useRef<AbortController | null>(null);
  const o2 = oblast2(S);

  const upitaj = (naslov: string, tekst: React.ReactNode, dugmad: DugmeDijaloga[]) => new Promise<number>((res) => setPitaj({ naslov, tekst, dugmad, res }));

  async function upisi(putanja: string[], vrijednost: unknown) {
    const { error } = await supabaseBrowser().rpc("zak_set", { pid: id, putanja, vrijednost });
    if (error) setPoruka("Izmjena nije sačuvana: " + error.message);
    else if (putanja[0] !== "edited") {
      await supabaseBrowser().rpc("zak_set", { pid: id, putanja: ["edited"], vrijednost: true });
      await supabaseBrowser().from("procjene").update({ zak_status: "uređen" }).eq("id", id);
      setPoruka("Izmjena sačuvana.");
    }
  }
  function izmijeni(putanja: string[], vrijednost: unknown, primijeni: (z: Zakljucak) => void) {
    setZak((z) => {
      if (!z) return z;
      const nz = structuredClone(z);
      primijeni(nz);
      nz.edited = true;
      return nz;
    });
    upisi(putanja, vrijednost);
  }

  async function generisi(sta: "sve" | number | "opsti") {
    setPoruka("");
    if (sta === "sve") {
      if (zak?.edited) {
        const ok = await upitaj("Generisati ponovo?", <p>Ručne izmjene u zaključku biće zamijenjene novim tekstom. Prethodni zaključak ostaje sačuvan kao verzija samo ako ste kliknuli „Sačuvaj verziju“.</p>, [{ t: "Odustani", v: 0 }, { t: "Generiši ponovo", v: 1, cls: "pri" }]);
        if (!ok) return;
      }
      let bez = 0;
      Object.keys(QIDX).forEach((q) => {
        if (!QIDX[q].prop && !odgovoreno(S, q)) bez++;
      });
      if (bez > 0) {
        const ok = await upitaj("Upitnik nije potpun", <p>Bez odgovora je {bez} pitanja. AI model će ih navesti kao nedostatak podataka. Generisati zaključak sada?</p>, [{ t: "Odustani", v: 0 }, { t: "Generiši", v: 1, cls: "pri" }]);
        if (!ok) return;
      }
      if (o2.ocj === null) {
        const ok = await upitaj("Oblast 2 nije potpuna", <p>Ocjena oblasti 2 ne može se odrediti: {o2.obr} Nastaviti bez oblasti 2?</p>, [{ t: "Odustani", v: 0 }, { t: "Nastavi", v: 1, cls: "pri" }]);
        if (!ok) return;
      }
    }
    if (!(await sacuvajOdmah())) {
      setPoruka("Odgovori nijesu sačuvani – zaključak nije pokrenut.");
      return;
    }
    setRadi(true);
    {
      const nOblasti = sta === "sve" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => !(n === 2 && o2.ocj === null)).length : typeof sta === "number" ? 1 : 0;
      const ukupno = (sta === "sve" ? 1 : 0) + nOblasti + (sta === "sve" || sta === "opsti" ? 1 : 0);
      setNap({ gotovo: 0, ukupno, start: Date.now(), trenutno: [], opsti: false });
    }
    const korak = () => setNap((x) => (x ? { ...x, gotovo: x.gotovo + 1 } : x));
    ctl.current = new AbortController();
    const sig = ctl.current.signal;
    try {
      if (sta === "sve") {
        const r = await api(id, { korak: "pocetak" }, sig);
        setZak(() => r.zakljucak);
        setOpstiSt("čeka");
        korak();
      }
      const todo = sta === "sve" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => !(n === 2 && o2.ocj === null)) : typeof sta === "number" ? [sta] : [];
      const postavi = (n: number, a: OblastZak) => setZak((z) => (z ? { ...z, oblasti: { ...z.oblasti, [n]: a } } : z));
      todo.forEach((n) => postavi(n, { ...(zak?.oblasti?.[n] || {}), status: "čeka" }));
      let i = 0;
      let kriticno = "";
      const radnik = async () => {
        while (i < todo.length && !sig.aborted && !kriticno) {
          const n = todo[i++];
          postavi(n, { ...(zak?.oblasti?.[n] || {}), status: "radi" });
          setNap((x) => (x ? { ...x, trenutno: [...x.trenutno, n] } : x));
          try {
            const r = await api(id, { korak: "oblast", oblast: n }, sig);
            postavi(n, r.oblast);
          } catch (e) {
            const m = e instanceof Error ? e.message : String(e);
            postavi(n, { status: "greška", err: sig.aborted ? "prekinuto" : m });
            if (/ključ|ANTHROPIC|OPENAI|limit|kredit/i.test(m)) kriticno = m;
          }
          setNap((x) => (x ? { ...x, gotovo: x.gotovo + 1, trenutno: x.trenutno.filter((k) => k !== n) } : x));
        }
      };
      await Promise.all([radnik(), radnik()]);
      if (kriticno) setPoruka(kriticno);
      if (!sig.aborted && !kriticno && (sta === "sve" || sta === "opsti")) {
        setOpstiSt("radi");
        setNap((x) => (x ? { ...x, opsti: true } : x));
        try {
          const r = await api(id, { korak: "opsti" }, sig);
          setZak((z) => (z ? { ...z, opsti: r.opsti } : z));
          setOpstiSt("gotovo");
        } catch (e) {
          setOpstiSt("greška: " + (e instanceof Error ? e.message : String(e)));
        }
      }
    } catch (e) {
      setPoruka(sig.aborted ? "Generisanje je zaustavljeno." : "Generisanje nije uspjelo: " + (e instanceof Error ? e.message : String(e)));
    }
    setRadi(false);
    setNap(null);
    ctl.current = null;
  }

  async function sacuvajVerziju() {
    const r = await fetch(`/api/procjene/${id}/verzija`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ napomena: "ručno sačuvano" }) });
    const j = await r.json().catch(() => ({}));
    setPoruka(r.ok ? "Verzija zaključka je sačuvana." : "Verzija nije sačuvana: " + (j.greska || r.status));
  }
  function stampaj() {
    setEdit(false);
    setTimeout(() => window.print(), 80);
  }

  const imaOblasti = !!zak && Object.values(zak.oblasti || {}).some((a) => a.status === "ok");
  return (
    <section className="sec">
      <div className="sh">
        <h2>11. ZAKLJUČAK STANJA BEZBJEDNOSTI – OBJEDINJENA ANALIZA</h2>
        <span>AI · kriterijumi K-1 do K-10</span>
      </div>
      <div className="gen">
        <div className="row">
          <button className="btn pri" disabled={radi} onClick={() => generisi("sve")}>
            {imaOblasti ? "Generiši ponovo cijeli zaključak" : "Generiši zaključak"}
          </button>
          {radi && (
            <button className="btn lite" onClick={() => ctl.current?.abort()}>
              Zaustavi
            </button>
          )}
          <button className="btn lite" disabled={!imaOblasti || radi} onClick={() => setEdit(!edit)}>
            {edit ? "Završi uređivanje" : "Uredi zaključak"}
          </button>
          <button className="btn lite" disabled={!imaOblasti} onClick={stampaj}>
            Štampaj / PDF
          </button>
          <button className="btn lite" disabled={!imaOblasti || radi} onClick={sacuvajVerziju}>
            Sačuvaj verziju
          </button>
        </div>
        <div className="chips">
          {Array.from({ length: 10 }, (_, k) => {
            const a = zak?.oblasti?.[k + 1];
            const s = a?.status || "";
            return (
              <span key={k} className={"chip " + (s === "ok" ? "ok" : s === "radi" ? "run" : s === "greška" ? "err" : "")} title={a?.err || ""}>
                Oblast {k + 1}: {s === "ok" ? "gotovo" : s || "nije generisano"}
              </span>
            );
          })}
          {opstiSt && <span className={"chip " + (opstiSt === "gotovo" ? "ok" : opstiSt === "radi" ? "run" : /greška/.test(opstiSt) ? "err" : "")}>11.5: {opstiSt}</span>}
        </div>
        {radi && nap && <Napredak nap={nap} sad={sad} />}
        {poruka && <p className="hint">{poruka}</p>}
      </div>
      <div className="repw">
        <Izvjestaj S={S} zak={zak} edit={edit} izmijeni={izmijeni} regen={(n) => !radi && generisi(n)} />
      </div>
      {pitaj && (
        <Dijalog
          naslov={pitaj.naslov}
          dugmad={pitaj.dugmad}
          onClose={(v) => {
            const p = pitaj;
            setPitaj(null);
            p.res(v);
          }}
        >
          {pitaj.tekst}
        </Dijalog>
      )}
    </section>
  );
}

/* ---------------- izvještaj (isti raspored kao Zaključak V12) ---------------- */
type IzProps = {
  S: Stanje;
  zak: Zakljucak | null;
  edit: boolean;
  izmijeni: (p: string[], v: unknown, f: (z: Zakljucak) => void) => void;
  regen: (n: number | "opsti") => void;
};

function Ed({ edit, v, onSave, as = "div" }: { edit: boolean; v: string; onSave: (v: string) => void; as?: "div" | "p" | "b" }) {
  const Tag = as;
  return (
    <Tag
      key={v}
      data-e=""
      contentEditable={edit}
      suppressContentEditableWarning
      onBlur={(e) => {
        const t = (e.currentTarget as HTMLElement).innerText.replace(/ /g, " ").trim();
        if (edit && t !== v) onSave(t);
      }}
    >
      {v}
    </Tag>
  );
}
function Blok({ s, idx, kor }: { s: number | null; idx: number | null; kor: boolean }) {
  if (!s)
    return (
      <div className="blk">
        <div className="sq" style={{ background: "#cbd2db" }}>
          <b>–</b>
          <i>NEMA</i>
        </div>
      </div>
    );
  return (
    <div className="blk">
      <div className="sq" style={{ background: SCOL[s] }}>
        <b>{s}</b>
        <i>{WORD[s].toUpperCase()}</i>
      </div>
      <small>{PRIH[s]}</small>
      <small className="k">
        indeks {idx == null ? "–" : idx + "%"}
        {kor ? " · korig." : ""}
      </small>
    </div>
  );
}
const Gp = ({ s }: { s: number | null }) => <span className="gp" style={{ background: s ? SCOL[s] : "#cbd2db" }}>{s ? `${s} – ${WORD[s]}` : "–"}</span>;

export function Izvjestaj({ S, zak, edit, izmijeni, regen }: IzProps) {
  const o = S.opsti;
  const o2 = oblast2(S);
  const org = o.o1 || "", obj = o.o2 || "";
  const has = !!zak && Object.values(zak.oblasti || {}).some((a) => a.status === "ok");
  const zastario = !!zak?.hash && zak.hash !== hashStanja(S);
  const zag = (
    <div className="rh">
      <b>UPITNIK SA ČEK LISTOM – REVIZIJA PROCJENE RIZIKA (v11 – ZAKLJUČAK)</b>
      <span>{[org, obj].filter(Boolean).join(" – ")}</span>
    </div>
  );
  if (!has || !zak)
    return (
      <div className="rep">
        {zag}
        <div className="empty" style={{ padding: "40px 10px" }}>
          <b>Zaključak još nije generisan</b>Kad je upitnik popunjen, kliknite „Generiši zaključak“. AI model piše opis stanja za svaku od 53 cjeline, ocjene uz korekcije po K-4, mjere sa prioritetima po K-9 i opšti zaključak; obračun indeksa i ocjena oblasti radi aplikacija po K-2, K-3, K-5, K-6 i K-8.
        </div>
      </div>
    );

  const sag = [o.o6, o.o7, o.o8].filter(Boolean).join(", ");
  let daN = 0, daNo = 0, none = 0, dataAns = 0;
  Object.keys(QIDX).forEach((id) => {
    const q = QIDX[id];
    if (q.prop) return;
    if (q.k) {
      if (odgovoreno(S, id)) dataAns++;
      return;
    }
    const a = S.a[id];
    if (!a) none++;
    if (a === "da" && !isRev(chOf(id), qnum(id))) {
      daN++;
      if (!(S.d[id] || "").trim()) daNo++;
    }
  });
  const m111Auto = `Analiza je izrađena na osnovu obilaska objekta${o.o4 ? " " + o.o4 : ""}, intervjua i razgovora sa odgovornim licima${sag ? " (" + sag + ")" : ""}. Odgovoreno je ${389 - none} od 389 pitanja sa ocjenom Da/Djelimično/Ne/N/P i ${dataAns} od 27 pitanja sa podacima u oblasti 2. Za svaku od 53 cjeline izračunat je indeks usklađenosti, napisan opis utvrđenog stanja i data veličina opasnosti po skali 1–5; gdje je stručna ocjena odstupila od indeksa, razlog je naveden u opisu. Ocjena oblasti je prosjek ocjena cjelina zaokružen na cijeli broj; ako je bilo koja cjelina ocijenjena sa 4 ili 5, oblast ne može biti ocijenjena niže od 4. Oblast 2 ocjenjuje se po pravilima P1–P5. ${o.o9 ? "Prethodna procjena: " + o.o9 + ". " : "Procjena se radi po prvi put, pa nema poređenja sa prethodnom procjenom. "}Od ${daN} odgovora „Da“ za ${daNo} nije upisan dokaz ili napomena. Opise cjelina, korekcije ocjena i mjere predložio je AI model po kriterijumima ispod; procjenitelj ih je pregledao.`;
  const og = Array.from({ length: 10 }, (_, i) => ocjenaOblasti(S, i + 1, zak));
  const ai = Array.from({ length: 10 }, (_, i) => (i === 1 ? null : obStats(S, i + 1).ind));
  const dora = stats(S, 8, 25, 32).ind;
  const ms = sveMjere(zak);
  const tot = ukupnaOcjena(og);
  const hi = og.map((s, i) => (s && s >= 4 ? `${s === 5 ? "ekstremna" : "velika"} opasnost u oblasti ${i + 1}` : "")).filter(Boolean);
  const p1 = ms.filter((m) => m.prioritet === "P1");

  return (
    <div className={"rep" + (edit ? " edit" : "")}>
      {zag}
      {zastario && <div className="warn">Odgovori u upitniku su mijenjani nakon generisanja ({fmtDatum(zak.generatedAt || "")}). Generišite zaključak ponovo ili pojedinačne oblasti.</div>}
      <div className="tb">11. ZAKLJUČAK STANJA BEZBJEDNOSTI – OBJEDINJENA ANALIZA</div>
      <table className="info">
        <tbody>
          {[
            ["Organizacija (Banka)", org],
            ["Objekat / adresa", [obj, o.o3].filter(Boolean).join(", ")],
            ["Datum obilaska / intervjua", o.o4],
            ["Procjenu sprovodi", o.o5],
            ["Sagovornici", sag],
            ["Prethodna procjena", o.o9 || "po prvi put se radi – nema prethodne ocjene za poređenje"],
          ].map((r) => (
            <tr key={r[0]}>
              <td>{r[0]}</td>
              <td>{r[1] || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>11.1 Način izrade analize</h3>
      <Ed edit={edit} as="p" v={zak.m111 || m111Auto} onSave={(v) => izmijeni(["m111"], v, (z) => (z.m111 = v))} />
      <h4>Kriterijumi za izvođenje zaključka (izvedeni iz Zaključka V12 – Poslovnica Tivat)</h4>
      <table>
        <tbody>
          <tr>
            <th style={{ width: 110 }}>KRITERIJUM</th>
            <th>PRAVILO</th>
          </tr>
          {CRIT.map((c) => (
            <tr key={c[0]} className="keep">
              <td><b>{c[0]}</b></td>
              <td>{c[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>11.2 Zbirni pregled veličine opasnosti po oblastima</h3>
      <table className="sum keep">
        <tbody>
          <tr>
            <th>Oblast</th>
            <th>Indeks</th>
            <th>Prethodna</th>
            <th>Nova ocjena</th>
            <th>Prihvatljivost rizika</th>
          </tr>
          {og.map((s, i) => (
            <tr key={i}>
              <td>{i + 1}. {cap(DATA[i].title)}</td>
              <td><b>{i === 1 ? <span style={{ color: "#7a8494", fontWeight: 400 }}>P1–P5</span> : ai[i] == null ? "–" : ai[i] + "%"}</b></td>
              <td style={{ color: "#7a8494" }}>{o.o9 ? DATA[i].preth : "–"}</td>
              <td className="sc" style={{ background: s ? SCOL[s] : "#cbd2db" }}>{s ? `${s} ${WORD[s]}` : "–"}</td>
              <td>{s ? PRIH[s] : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        Napomena: indeks u tabeli računa sve odgovore oblasti; ocjena oblasti slijedi pravilo prosjeka cjelina (kod cjeline 4–5 ne niže od 4), pa se može razlikovati od preporuke iz indeksa. Za oblast 2 indeks se ne daje; ocjena proizlazi iz pravila P1–P5. Oblast 8 obuhvata 8.1–8.24; DORA prijedlozi 8.25–8.32 ({dora == null ? "–" : dora + "%"}) ne ulaze u ocjenu.
      </p>
      <h4>Indeks usklađenosti i veličina opasnosti po oblastima</h4>
      <div className="bars keep">
        {og.map((s, i) => {
          const t = cap(DATA[i].title);
          return (
            <div className="r" key={i}>
              <span>{i + 1}. {t.length > 40 ? t.slice(0, 40) + "…" : t}</span>
              <span className="b">
                {i === 1 ? <i style={{ color: "#7a8494", fontWeight: 400, fontStyle: "italic" }}>pravila P1–P5 (bez indeksa)</i> : ai[i] == null ? null : <i style={{ width: ai[i] + "%", background: s ? SCOL[s] : "#cbd2db" }}>{ai[i]}%</i>}
              </span>
              <span className="p" style={{ background: s ? SCOL[s] : "#cbd2db" }}>{s ? `${s} ${WORD[s]}` : "–"}</span>
            </div>
          );
        })}
      </div>

      <h3>11.3 Identifikacija rizika i veličina opasnosti po cjelinama</h3>
      {Array.from({ length: 10 }, (_, k) => {
        const n = k + 1;
        const a = zak.oblasti[n];
        const g = og[k];
        if (!a || a.status !== "ok" || !a.cj)
          return (
            <div key={n}>
              <div className="ah">{n}. {DATA[k].title}</div>
              <p className="ph">
                Oblast nije generisana{a?.err ? ": " + a.err : ""}.{" "}
                <span className="rb"><button onClick={() => regen(n)}>Generiši oblast</button></span>
              </p>
            </div>
          );
        const avg = a.cj.reduce((x, c) => x + c.s, 0) / a.cj.length;
        return (
          <div key={n}>
            <div className="ah">{n}. {DATA[k].title}</div>
            <table>
              <tbody>
                <tr>
                  <th style={{ width: 130 }}>ZAHTJEVI ZA PROCJENU RIZIKA</th>
                  <th>OPIS IDENTIFIKOVANIH RIZIKA (utvrđeno stanje, prvo lice)</th>
                  <th style={{ width: 100 }}>VELIČINA OPASNOSTI</th>
                </tr>
                {a.cj.map((c, i) => {
                  const cs = cjStats(S, c.q);
                  const lo = c.s0 ? Math.max(1, c.s0 - 1) : 1, hiS = c.s0 ? Math.min(5, c.s0 + 1) : 5;
                  return (
                    <tr key={c.q}>
                      <td>
                        <div className="cjn">{c.name}</div>
                        <div className="cjm">
                          pitanja {c.q}
                          <br />
                          Da {cs.da} · Djel. {cs.djel} · Ne {cs.ne}
                          {cs.np ? ` · N/P ${cs.np}` : ""}
                          {cs.none ? ` · bez odg. ${cs.none}` : ""}
                        </div>
                      </td>
                      <td>
                        <Ed edit={edit} v={c.tekst} onSave={(v) => izmijeni(["oblasti", String(n), "cj", String(i), "tekst"], v, (z) => (z.oblasti[n].cj![i].tekst = v))} />
                      </td>
                      <td>
                        <Blok s={c.s} idx={cs.idx} kor={!!c.s0 && c.s !== c.s0} />
                        <span className="ctl">
                          <select
                            aria-label="Ocjena cjeline"
                            value={c.s}
                            onChange={(e) => {
                              const v = parseInt(e.target.value, 10);
                              izmijeni(["oblasti", String(n), "cj", String(i), "s"], v, (z) => (z.oblasti[n].cj![i].s = v));
                            }}
                          >
                            {Array.from({ length: hiS - lo + 1 }, (_, j) => lo + j).map((v) => (
                              <option key={v} value={v}>{v} {WORD[v]}</option>
                            ))}
                          </select>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!!a.dosljednost?.length && (
              <p className="note">
                <b>Dosljednost (K-10):</b> {a.dosljednost.join(" · ")}
              </p>
            )}
            {n === 2 && <Oblast2Tabele S={S} />}
            <table className="box keep">
              <tbody>
                <tr>
                  <td>
                    <div className="cjn">OCJENA OBLASTI {n}</div>
                    <div className="cjm">
                      prethodna procjena: {o.o9 ? DATA[k].preth : "–"}
                      <br />
                      {n === 2 ? (
                        <>pravila P1–P5 (poglavlje 2);<br />K prisutan ili U neispunjen: ≥ 4</>
                      ) : (
                        <>pravilo: prosjek cjelina;<br />uz cjelinu 4–5 ne niže od 4<br />prosjek: {avg.toFixed(2).replace(".", ",")}</>
                      )}
                    </div>
                  </td>
                  <td>
                    <Ed edit={edit} v={a.box || ""} onSave={(v) => izmijeni(["oblasti", String(n), "box"], v, (z) => (z.oblasti[n].box = v))} />
                    <span className="ctl"><button onClick={() => regen(n)}>Generiši oblast ponovo</button></span>
                  </td>
                  <td style={{ width: 110, textAlign: "center" }}>
                    <Gp s={g} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      })}

      <h3>11.4 Mjere za postupanje sa rizicima</h3>
      <p className="note">Prioritet P1 – sprovesti u roku od 30 dana; P2 – u roku od 90 dana; P3 – do 12 mjeseci ili do sljedeće redovne procjene. Prioritet je određen po kriterijumu K-9. Nosioci su prijedlog i potvrđuje ih organizacija.</p>
      {Array.from({ length: 10 }, (_, k) => {
        const n = k + 1;
        const a = zak.oblasti[n];
        if (!a || a.status !== "ok") return null;
        const mj = a.mjere || [];
        const set = (nm: Mjera[]) => izmijeni(["oblasti", String(n), "mjere"], nm, (z) => (z.oblasti[n].mjere = nm));
        return (
          <div key={n}>
            <div className="ah keep">MJERE ZA POSTUPANJE SA RIZICIMA – OBLAST {n}</div>
            {!mj.length && !edit ? (
              <p className="ph">Nema nalaza koji traže mjeru.</p>
            ) : (
              <table>
                <tbody>
                  <tr>
                    <th style={{ width: 120 }}>MJERA</th>
                    <th>OPIS I OBRAZLOŽENJE</th>
                    <th style={{ width: 86 }}>PRIORITET / ROK</th>
                    <th style={{ width: 100 }}>NOSILAC</th>
                  </tr>
                  {mj.map((m, i) => (
                    <tr key={i}>
                      <td><Ed edit={edit} as="b" v={m.mjera} onSave={(v) => set(mj.map((x, j) => (j === i ? { ...x, mjera: v } : x)))} /></td>
                      <td><Ed edit={edit} v={m.opis} onSave={(v) => set(mj.map((x, j) => (j === i ? { ...x, opis: v } : x)))} /></td>
                      <td>
                        <span className={"pr" + m.prioritet[1]}>{PRK[m.prioritet]}</span>
                        <span className="ctl">
                          <select aria-label="Prioritet" value={m.prioritet} onChange={(e) => set(mj.map((x, j) => (j === i ? { ...x, prioritet: e.target.value as Prioritet } : x)))}>
                            <option>P1</option>
                            <option>P2</option>
                            <option>P3</option>
                          </select>
                          <button title="Ukloni mjeru" onClick={() => set(mj.filter((_, j) => j !== i))}>✕</button>
                        </span>
                      </td>
                      <td><Ed edit={edit} v={m.nosilac} onSave={(v) => set(mj.map((x, j) => (j === i ? { ...x, nosilac: v } : x)))} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <span className="ctl">
              <button onClick={() => set([...mj, { mjera: "Nova mjera", opis: "Opis i obrazloženje", prioritet: "P3", nosilac: "Služba bezbjednosti" }])}>+ Dodaj mjeru</button>
            </span>
          </div>
        );
      })}

      <h3>11.5 Opšti zaključak stanja bezbjednosti</h3>
      <div className="tot keep" style={{ background: tot ? SCOL[tot] : "#94a3b8" }}>
        UKUPNA OCJENA: {tot ? `${tot} – ${WORD[tot].toUpperCase()} OPASNOST` : "nije moguće – nisu ocijenjene sve oblasti"}
        <span>{hi.join("; ")}</span>
      </div>
      {zak.opsti?.tekst ? (
        <Ed edit={edit} as="p" v={zak.opsti.tekst} onSave={(v) => izmijeni(["opsti", "tekst"], v, (z) => (z.opsti = { ...(z.opsti || {}), tekst: v }))} />
      ) : (
        <p className="ph">
          Opšti zaključak nije generisan. <span className="rb"><button onClick={() => regen("opsti")}>Generiši 11.5</button></span>
        </p>
      )}
      <p className="note">
        Predviđeno je {p1.length} mjera P1, {ms.filter((m) => m.prioritet === "P2").length} mjera P2 i {ms.filter((m) => m.prioritet === "P3").length} mjera P3.
      </p>
      {p1.length > 0 && (
        <>
          <h4>Prioritetne mjere P1 (30 dana)</h4>
          <ul style={{ margin: "0 0 8px", paddingLeft: 18 }}>
            {p1.map((m, i) => (
              <li key={i}>
                {m.mjera} – {m.nosilac} (oblast {m.n})
              </li>
            ))}
          </ul>
        </>
      )}
      <table className="sig keep" style={{ marginTop: 16 }}>
        <tbody>
          <tr>
            <td><b>Sastavio:</b></td>
            <td><b>Odgovorno lice:</b></td>
            <td><b>Datum:</b></td>
          </tr>
          <tr>
            <td>{o.o5 || "—"}</td>
            <td>—</td>
            <td>{fmtDatum(zak.generatedAt || "").slice(0, 11)}</td>
          </tr>
          <tr>
            <td style={{ height: 34, color: "#9aa6b6", verticalAlign: "bottom" }}>potpis</td>
            <td style={{ color: "#9aa6b6", verticalAlign: "bottom" }}>potpis</td>
            <td style={{ color: "#9aa6b6", verticalAlign: "bottom" }}>potpis</td>
          </tr>
        </tbody>
      </table>
      <div className="ft">
        Zaključak je izrađen iz odgovora upisanih u upitnik v11 (stanje od {fmtDatum(zak.generatedAt || "")}). Opise i mjere predložio je AI model ({zak.model || "model"}) po kriterijumima K-1 do K-10; obračun indeksa i ocjena oblasti izvršila je aplikacija.
      </div>
    </div>
  );
}

function Oblast2Tabele({ S }: { S: Stanje }) {
  const o2 = oblast2(S);
  const dec = o2.ocj === null ? "ne može se odrediti – nedostaju odgovori" : o2.ocj <= 2 ? "MOŽE raditi bez fizičkog obezbjeđenja." : o2.ocj === 3 ? "USLOVNO – dodatne mjere i ponovna procjena u roku od 12 mjeseci." : "NE MOŽE raditi bez fizičkog obezbjeđenja.";
  return (
    <>
      <table className="keep">
        <tbody>
          <tr>
            <th>ISKLJUČUJUĆI KRITERIJUMI (pravilo P2 – bilo koji prisutan: ne može bez zaštitara)</th>
            <th style={{ width: 110 }}>PITANJA</th>
            <th style={{ width: 90 }}>STATUS</th>
          </tr>
          {KDEF.map((k) => (
            <tr key={k[0]}>
              <td><b>{k[0]}</b> {k[1]}</td>
              <td>{k[2]}</td>
              <td>{o2.K[k[0]] === null ? "nedostaje odgovor" : o2.K[k[0]] ? <b>PRISUTAN</b> : "nije prisutan"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="keep">
        <tbody>
          <tr>
            <th>USLOVI ZA RAD BEZ FIZIČKOG OBEZBJEĐENJA (pravilo P3 – moraju biti ispunjeni svi)</th>
            <th style={{ width: 110 }}>PITANJA</th>
            <th style={{ width: 90 }}>STATUS</th>
          </tr>
          {UDEF.map((u) => (
            <tr key={u[0]}>
              <td><b>{u[0]}</b> {u[1]}</td>
              <td>{u[2]}{u[0] === "U7" && S.s.q2_63_odg ? ` (${S.s.q2_63_odg} min)` : ""}</td>
              <td>{o2.U[u[0]] === null ? "nedostaje odgovor" : o2.U[u[0]] ? "ispunjen" : <b>NIJE ISPUNJEN</b>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="keep info">
        <tbody>
          <tr><td>P1 – poslovnica izvan kompleksa</td><td>{o2.p1}</td></tr>
          <tr><td>P4 – povećanje za jedan nivo</td><td>{o2.p4}</td></tr>
          <tr><td>Oznake procjenitelja</td><td>{TICKS.map((t) => t[1].slice(0, 2) + (S.t[t[0]] ? " upisana" : " nije upisana")).join("; ")}</td></tr>
          <tr><td>Polazna ocjena</td><td>{o2.baza}</td></tr>
          <tr><td>PRIJEDLOG ODLUKE</td><td><b>{dec}</b></td></tr>
        </tbody>
      </table>
    </>
  );
}

function mmss(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function Napredak({ nap, sad }: { nap: { gotovo: number; ukupno: number; start: number; trenutno: number[]; opsti: boolean }; sad: number }) {
  const proteklo = Math.max(0, sad - nap.start);
  const pct = nap.ukupno ? Math.round((nap.gotovo / nap.ukupno) * 100) : 0;
  // Procjena: prosjek po završenom koraku × preostali koraci / 2 (dvije oblasti se pišu istovremeno)
  const preostalo = nap.gotovo > 1 ? ((proteklo / nap.gotovo) * (nap.ukupno - nap.gotovo)) / 2 : null;
  const sta = nap.opsti
    ? "Piše se opšti zaključak 11.5"
    : nap.trenutno.length
      ? "Piše se " + (nap.trenutno.length > 1 ? "oblasti " : "oblast ") + [...nap.trenutno].sort((a, b) => a - b).join(" i ")
      : nap.gotovo === 0
        ? "Priprema zaključka"
        : "Sljedeći korak";
  return (
    <div className="nap" role="status" aria-live="polite">
      <div className="nap-red">
        <b>
          <span className="nap-tacka" />
          {sta}…
        </b>
        <span>
          ⏱ {mmss(proteklo)}
          {preostalo !== null && <> · još oko {mmss(preostalo)}</>}
        </span>
      </div>
      <div className="nap-traka">
        <i style={{ width: Math.max(pct, 3) + "%" }} />
      </div>
      <div className="nap-red mali">
        <span>
          Završeno {nap.gotovo} od {nap.ukupno} koraka ({pct} %)
        </span>
        <span>Ne zatvarajte stranicu dok generisanje traje.</span>
      </div>
    </div>
  );
}
