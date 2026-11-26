"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Prijava({ greska }: { greska?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [lozinka, setLozinka] = useState("");
  const [msg, setMsg] = useState<{ t: string; err?: boolean } | null>(greska ? { t: greska, err: true } : null);
  const [radi, setRadi] = useState(false);

  async function prijavi(e: React.FormEvent) {
    e.preventDefault();
    setRadi(true);
    setMsg(null);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password: lozinka });
    setRadi(false);
    if (error) return setMsg({ t: error.message === "Invalid login credentials" ? "Pogrešan email ili lozinka." : error.message, err: true });
    router.replace("/procjene");
    router.refresh();
  }
  async function reset() {
    if (!email.trim()) return setMsg({ t: "Upišite email, pa kliknite ponovo.", err: true });
    const site = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), { redirectTo: site + "/postavi-lozinku" });
    setMsg(error ? { t: error.message, err: true } : { t: "Ako nalog postoji, poslali smo link za novu lozinku." });
  }
  return (
    <div className="auth">
      <div className="card">
        <h2>Prijava</h2>
        <p>Procjena rizika – banke. Nalog otvara administrator tima.</p>
        <form onSubmit={prijavi}>
          <div className="fld">
            <label htmlFor="em">Email</label>
            <input id="em" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="fld">
            <label htmlFor="lz">Lozinka</label>
            <input id="lz" type="password" autoComplete="current-password" value={lozinka} onChange={(e) => setLozinka(e.target.value)} required />
          </div>
          {msg && <div className={"msg " + (msg.err ? "err" : "ok")}>{msg.t}</div>}
          <button className="btn pri" type="submit" disabled={radi} style={{ width: "100%", justifyContent: "center" }}>
            {radi ? "Prijavljujem…" : "Prijavi se"}
          </button>
        </form>
        <p style={{ marginTop: 14 }}>
          <button className="linkbtn" onClick={reset}>
            Zaboravljena lozinka
          </button>
        </p>
      </div>
    </div>
  );
}
