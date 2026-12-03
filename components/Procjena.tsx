"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { DATA, cap } from "@/lib/konstante";
import { odgovoreno, obStats, type Stanje } from "@/lib/obracun";
import { statusZak, type Zakljucak } from "@/lib/zakljucak";
import Zaglavlje from "./Zaglavlje";
import { OpstiPodaci, PoglavljeView } from "./Upitnik";
import Analiza from "./Analiza";
import ZakljucakView from "./Zakljucak";
import { sazetak } from "./Lista";

type Props = { id: string; pocetno: Stanje; updatedAt: string; zakPocetni: Zakljucak | null; mojId: string; ime: string; admin: boolean };

export default function Procjena({ id, pocetno, updatedAt, zakPocetni, mojId, ime, admin }: Props) {
  const [S, setS] = useState<Stanje>(pocetno);
  const [zak, setZak] = useState<Zakljucak | null>(zakPocetni);
  const [tab, setTab] = useState("gen");
  const [status, setStatus] = useState("");
  const [sukob, setSukob] = useState(false);
  const zadnji = useRef(updatedAt);
  const prljavo = useRef(false);
  const cuva = useRef<Promise<boolean> | null>(null);
  const tajmer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const Sref = useRef(S);
  Sref.current = S;

  useEffect(() => {
    try {
      const t = localStorage.getItem("tab_" + id);
      if (t) setTab(t);
    } catch {}
  }, [id]);
  const idiNa = (t: string) => {
    setTab(t);
    try {
      localStorage.setItem("tab_" + id, t);
    } catch {}
    window.scrollTo(0, 0);
  };

  const sacuvaj = useCallback(
    async (silom = false): Promise<boolean> => {
      if (cuva.current) await cuva.current;
      if (!prljavo.current) return true;
      const rad = (async () => {
        prljavo.current = false;
        const st = Sref.current;
        const now = new Date().toISOString();
        let q = supabaseBrowser()
          .from("procjene")
          .update({ stanje: st, ...sazetak(st), updated_at: now, updated_by: mojId })
          .eq("id", id);
        if (!silom) q = q.eq("updated_at", zadnji.current);
        const { data, error } = await q.select("updated_at");
        if (error) {
          prljavo.current = true;
          setStatus("Nije sačuvano: " + error.message);
          return false;
        }
        if (!data || !data.length) {
          prljavo.current = true;
          setSukob(true);
          setStatus("Nije sačuvano – procjenu je u međuvremenu mijenjao drugi procjenitelj.");
          return false;
        }
        zadnji.current = data[0].updated_at;
        setStatus("Sačuvano " + new Date().toLocaleTimeString("sr-Latn-ME", { hour: "2-digit", minute: "2-digit" }));
        return true;
      })();
      cuva.current = rad;
      const ok = await rad;
      cuva.current = null;
      if (ok && prljavo.current) return sacuvaj();
      return ok;
    },
    [id, mojId],
  );

  const set = useCallback(
    (f: (s: Stanje) => Stanje) => {
      setS((s) => f(s));
      prljavo.current = true;
      setStatus("Mijenjano – čuvam…");
      if (tajmer.current) clearTimeout(tajmer.current);
      tajmer.current = setTimeout(() => {
        if (!sukob) sacuvaj();
      }, 1200);
    },
    [sacuvaj, sukob],
  );

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (prljavo.current) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const sacuvajOdmah = useCallback(async () => {
    if (tajmer.current) clearTimeout(tajmer.current);
    return sacuvaj();
  }, [sacuvaj]);

  function idiNaPitanje(qid: string) {
    idiNa("c" + qid.split(".")[0]);
    setTimeout(() => {
      const e = document.getElementById("q-" + qid.replace(".", "_"));
      if (e) {
        e.scrollIntoView({ block: "center" });
        e.classList.remove("flash");
        void e.offsetWidth;
        e.classList.add("flash");
      }
    }, 60);
  }

  const napredak = DATA.map((ch) => {
    let t = 0, a = 0;
    ch.groups.forEach((g) => g.qs.forEach((q) => { t++; if (odgovoreno(S, q.id)) a++; }));
    return [a, t];
  });
  const ukupnoOcj = Array.from({ length: 10 }, (_, i) => obStats(S, i + 1));
  const pct = (() => {
    const n = ukupnoOcj.reduce((x, s) => x + s.n, 0), none = ukupnoOcj.reduce((x, s) => x + s.none, 0);
    return Math.round(n ? ((n - none) / n) * 100 : 0);
  })();
  const stavke: [string, string, string][] = [
    ["gen", "Opšti podaci i uputstvo", ""],
    ...DATA.map((ch, i) => ["c" + ch.no, ch.no + ". " + cap(ch.title), napredak[i][0] + "/" + napredak[i][1]] as [string, string, string]),
    ["an", "12. Pregled analize", pct + " %"],
    ["zak", "11. Zaključak (AI)", statusZak(zak) || "–"],
  ];

  let sadrzaj: React.ReactNode;
  if (tab === "gen") sadrzaj = <OpstiPodaci S={S} set={set} />;
  else if (tab === "an") sadrzaj = <Analiza S={S} set={set} idi={idiNaPitanje} />;
  else if (tab === "zak") sadrzaj = <ZakljucakView id={id} S={S} zak={zak} setZak={setZak} sacuvajOdmah={sacuvajOdmah} />;
  else {
    const n = parseInt(tab.slice(1), 10);
    sadrzaj = <PoglavljeView key={n} ch={DATA[n - 1]} S={S} set={set} dalje={() => idiNa(n < 10 ? "c" + (n + 1) : "an")} />;
  }

  const [pdfRadi, setPdfRadi] = useState(false);
  const imaZak = !!zak && Object.values(zak.oblasti || {}).some((a) => a.status === "ok");
  async function sacuvajPdf() {
    if (!imaZak) {
      setStatus("PDF se pravi od zaključka – prvo generišite zaključak (11. Zaključak).");
      return;
    }
    setPdfRadi(true);
    setStatus("Pravim PDF…");
    try {
      await sacuvajOdmah();
      const r = await fetch(`/api/procjene/${id}/pdf`, { cache: "no-store" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.greska || "greška " + r.status);
      }
      const blob = await r.blob();
      const cd = r.headers.get("Content-Disposition") || "";
      const m = /filename\*=UTF-8''([^;]+)/.exec(cd);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = m ? decodeURIComponent(m[1]) : "Zakljucak.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setStatus("PDF je preuzet.");
    } catch (e) {
      setStatus("PDF nije napravljen: " + (e instanceof Error ? e.message : String(e)));
    }
    setPdfRadi(false);
  }

  return (
    <>
      <Zaglavlje podnaslov={[S.opsti.o1, S.opsti.o2].filter(Boolean).join(" · ") || "Nova procjena"} ime={ime} admin={admin}>
        <span className="who">{status}</span>
        <a className="btn ghost" href="/procjene" onClick={async (e) => { e.preventDefault(); await sacuvajOdmah(); window.location.href = "/procjene"; }}>
          ← Sve procjene
        </a>
        <button className="btn" onClick={sacuvajPdf} disabled={pdfRadi} title={imaZak ? "Preuzmi zaključak kao PDF" : "Prvo generišite zaključak"}>
          {pdfRadi ? "Pravim PDF…" : "Sačuvaj PDF"}
        </button>
      </Zaglavlje>
      <div className="wrap">
        {sukob && (
          <div className="banner err">
            Drugi procjenitelj je u međuvremenu sačuvao ovu procjenu. Vaše posljednje izmjene nijesu upisane.
            <button className="btn lite" onClick={() => window.location.reload()}>Učitaj njegovu verziju</button>
            <button className="btn danger" onClick={async () => { setSukob(false); prljavo.current = true; await sacuvaj(true); }}>Prepiši mojom verzijom</button>
          </div>
        )}
        <div className="pw">
          <nav className="side card">
            {stavke.map(([k, l, pr]) => {
              const done = k.startsWith("c") && pr && pr.split("/")[0] === pr.split("/")[1];
              return (
                <a key={k} className={(tab === k ? "on " : "") + (k === "zak" ? "zk " : "") + (done ? "done" : "")} onClick={() => idiNa(k)}>
                  <span>{l}</span>
                  <span className="pr">{pr}</span>
                </a>
              );
            })}
          </nav>
          <main className="mn">{sadrzaj}</main>
        </div>
      </div>
    </>
  );
}
