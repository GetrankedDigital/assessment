"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type K = { id: string; email: string; ime: string; uloga: string; created_at: string };

export default function Korisnici({ pocetni, mojId }: { pocetni: K[]; mojId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [ime, setIme] = useState("");
  const [nacin, setNacin] = useState<"email" | "lozinka">("email");
  const [lozinka, setLozinka] = useState("");
  const [msg, setMsg] = useState<{ t: string; err?: boolean } | null>(null);
  const [radi, setRadi] = useState(false);

  async function dodaj(e: React.FormEvent) {
    e.preventDefault();
    setRadi(true);
    setMsg(null);
    const r = await fetch("/api/admin/pozovi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, ime, lozinka: nacin === "lozinka" ? lozinka : undefined }) });
    const j = await r.json().catch(() => ({}));
    setRadi(false);
    if (!r.ok) return setMsg({ t: j.greska || "Greška " + r.status, err: true });
    setMsg({ t: nacin === "email" ? `Pozivnica je poslata na ${email}.` : `Nalog ${email} je kreiran. Pošaljite korisniku lozinku drugim kanalom i zamolite ga da je promijeni.` });
    setEmail("");
    setIme("");
    setLozinka("");
    router.refresh();
  }
  async function uloga(id: string, u: string) {
    const r = await fetch("/api/admin/pozovi", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, uloga: u }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) setMsg({ t: j.greska || "Greška", err: true });
    router.refresh();
  }
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,420px),1fr))", alignItems: "start" }}>
      <div className="card">
        <div className="lh"><h2>Tim</h2></div>
        <table className="lt">
          <thead>
            <tr><th>Ime</th><th>Email</th><th>Uloga</th></tr>
          </thead>
          <tbody>
            {pocetni.map((k) => (
              <tr key={k.id}>
                <td>{k.ime || "—"}</td>
                <td>{k.email}</td>
                <td>
                  {k.id === mojId ? (
                    <b>{k.uloga}</b>
                  ) : (
                    <select value={k.uloga} onChange={(e) => uloga(k.id, e.target.value)} aria-label={"Uloga " + k.email}>
                      <option value="procjenitelj">procjenitelj</option>
                      <option value="admin">admin</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card" style={{ padding: 16 }}>
        <h2 style={{ margin: "0 0 10px", color: "var(--navy)", fontSize: 18 }}>Dodaj procjenitelja</h2>
        <form onSubmit={dodaj}>
          <div className="fld"><label htmlFor="ki">Ime i prezime</label><input id="ki" value={ime} onChange={(e) => setIme(e.target.value)} /></div>
          <div className="fld"><label htmlFor="ke">Email</label><input id="ke" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="fld">
            <label htmlFor="kn">Način</label>
            <select id="kn" value={nacin} onChange={(e) => setNacin(e.target.value as "email" | "lozinka")}>
              <option value="email">Pošalji pozivnicu emailom</option>
              <option value="lozinka">Kreiraj nalog sa privremenom lozinkom</option>
            </select>
          </div>
          {nacin === "lozinka" && (
            <div className="fld"><label htmlFor="kl">Privremena lozinka (najmanje 10 znakova)</label><input id="kl" type="text" value={lozinka} onChange={(e) => setLozinka(e.target.value)} /></div>
          )}
          {msg && <div className={"msg " + (msg.err ? "err" : "ok")}>{msg.t}</div>}
          <button className="btn pri" disabled={radi} type="submit">{radi ? "Šaljem…" : "Dodaj"}</button>
        </form>
        <p className="small" style={{ margin: "12px 0 0" }}>Besplatni Supabase šalje svega nekoliko emailova na sat. Ako pozivnica ne stigne, kreirajte nalog sa privremenom lozinkom.</p>
      </div>
    </div>
  );
}
