"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { normalizuj, progres, prazno, type Stanje } from "@/lib/obracun";
import Dijalog from "./Dijalog";

type Red = { id: string; banka: string; objekat: string; datum: string; procjenitelj: string; progress: number; zak_status: string; created_by: string | null; updated_at: string };

export function sazetak(S: Stanje) {
  return { banka: S.opsti.o1 || "", objekat: S.opsti.o2 || "", datum: S.opsti.o4 || "", procjenitelj: S.opsti.o5 || "", progress: progres(S) };
}
export function fmtDatum(d: string) {
  const x = new Date(d);
  if (isNaN(+x)) return "";
  const p = (n: number) => (n < 10 ? "0" : "") + n;
  return `${p(x.getDate())}.${p(x.getMonth() + 1)}.${x.getFullYear()}. ${p(x.getHours())}:${p(x.getMinutes())}`;
}

export default function Lista({ pocetna, mojId, admin }: { pocetna: Red[]; mojId: string; admin: boolean }) {
  const router = useRouter();
  const [redovi, setRedovi] = useState(pocetna);
  const [q, setQ] = useState("");
  const [greska, setGreska] = useState("");
  const [brisi, setBrisi] = useState<Red | null>(null);
  const [radi, setRadi] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const vidljivi = useMemo(() => {
    const s = q.toLowerCase();
    return redovi.filter((x) => !s || [x.banka, x.objekat, x.procjenitelj, x.datum].join(" ").toLowerCase().includes(s));
  }, [redovi, q]);

  async function nova(S: Stanje) {
    setRadi(true);
    setGreska("");
    const { data, error } = await supabaseBrowser()
      .from("procjene")
      .insert({ stanje: S, ...sazetak(S), updated_by: mojId })
      .select("id")
      .single();
    setRadi(false);
    if (error || !data) return setGreska("Procjena nije kreirana: " + (error?.message || ""));
    router.push("/procjene/" + data.id);
  }
  function uvezi(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const o = JSON.parse(String(r.result));
        if (!o || !o.a) throw new Error();
        nova(normalizuj(o));
      } catch {
        setGreska("Fajl nije snimak upitnika v11 (.json iz dugmeta „Sačuvaj fajl“ offline forme).");
      }
    };
    r.readAsText(f, "utf-8");
  }
  async function potvrdiBrisanje(v: number) {
    const x = brisi;
    setBrisi(null);
    if (!v || !x) return;
    const { error } = await supabaseBrowser().from("procjene").delete().eq("id", x.id);
    if (error) return setGreska("Brisanje nije uspjelo: " + error.message);
    setRedovi((r) => r.filter((y) => y.id !== x.id));
  }

  return (
    <>
      {greska && <div className="banner err">{greska}</div>}
      <div className="card">
        <div className="lh">
          <h2>Procjene rizika</h2>
          <div className="acts">
            <input className="srch" placeholder="Traži banku, poslovnicu, procjenitelja" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pretraga" />
            <button className="btn pri" disabled={radi} onClick={() => nova(prazno())}>
              + Nova procjena
            </button>
            <button className="btn lite" disabled={radi} onClick={() => fileRef.current?.click()}>
              Uvezi .json iz offline forme
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={uvezi} />
          </div>
        </div>
        {!redovi.length ? (
          <div className="empty">
            <b>Još nema procjena</b>Započnite novu procjenu ili uvezite .json fajl sačuvan iz offline forme v11.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="lt">
              <thead>
                <tr>
                  <th>Banka</th>
                  <th>Objekat / poslovnica</th>
                  <th className="hm">Datum obilaska</th>
                  <th className="hm">Procjenitelj</th>
                  <th>Popunjenost</th>
                  <th>Zaključak</th>
                  <th className="hm">Izmijenjeno</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {vidljivi.map((x) => (
                  <tr key={x.id} className="row" onClick={() => router.push("/procjene/" + x.id)}>
                    <td>
                      <b>{x.banka || "(bez naziva)"}</b>
                    </td>
                    <td>{x.objekat}</td>
                    <td className="hm">{x.datum}</td>
                    <td className="hm">{x.procjenitelj}</td>
                    <td>
                      <span className="bar">
                        <i style={{ width: (x.progress || 0) + "%" }} />
                      </span>
                      {x.progress || 0} %
                    </td>
                    <td>
                      <span className="pill" style={x.zak_status === "generisan" || x.zak_status === "uređen" ? { background: "#1d7a46" } : x.zak_status ? { background: "#d97706" } : undefined}>
                        {x.zak_status || "nema"}
                      </span>
                    </td>
                    <td className="hm">{fmtDatum(x.updated_at)}</td>
                    <td>
                      {(admin || x.created_by === mojId) && (
                        <button
                          className="btn danger"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBrisi(x);
                          }}
                        >
                          Obriši
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="small" style={{ margin: "10px 2px" }}>
        Odgovori se čuvaju automatski. Zaključak generiše AI model (ChatGPT) po kriterijumima K-1 do K-10 izvedenim iz Zaključka V12 – Poslovnica Tivat; procjenitelj ga pregleda i po potrebi uređuje.
      </p>
      {brisi && (
        <Dijalog naslov="Obrisati procjenu?" dugmad={[{ t: "Odustani", v: 0 }, { t: "Obriši", v: 1, cls: "danger" }]} onClose={potvrdiBrisanje}>
          <p>
            <b>{brisi.banka}</b> {brisi.objekat}
          </p>
          <p>Brišu se odgovori, zaključak i sve njegove verzije, za sve članove tima. Ovo se ne može vratiti.</p>
        </Dijalog>
      )}
    </>
  );
}
