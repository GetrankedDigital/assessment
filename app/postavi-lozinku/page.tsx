"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function PostaviLozinku() {
  const router = useRouter();
  const [l1, setL1] = useState("");
  const [l2, setL2] = useState("");
  const [msg, setMsg] = useState<{ t: string; err?: boolean } | null>(null);
  // Ako je link iz emaila vratio tokene u #hash (podrazumijevani Supabase šablon), postavi sesiju.
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1));
    const at = h.get("access_token"), rt = h.get("refresh_token");
    if (at && rt) {
      supabaseBrowser()
        .auth.setSession({ access_token: at, refresh_token: rt })
        .then(({ error }) => {
          if (error) setMsg({ t: error.message, err: true });
          history.replaceState(null, "", window.location.pathname);
        });
    }
  }, []);
  async function sacuvaj(e: React.FormEvent) {
    e.preventDefault();
    if (l1.length < 10) return setMsg({ t: "Lozinka mora imati najmanje 10 znakova.", err: true });
    if (l1 !== l2) return setMsg({ t: "Lozinke se ne poklapaju.", err: true });
    const sb = supabaseBrowser();
    const { data } = await sb.auth.getSession();
    if (!data.session) return setMsg({ t: "Sesija nije pronađena – otvorite ponovo link iz emaila.", err: true });
    const { error } = await sb.auth.updateUser({ password: l1 });
    if (error) return setMsg({ t: error.message, err: true });
    router.replace("/procjene");
    router.refresh();
  }
  return (
    <div className="auth">
      <div className="card">
        <h2>Postavite lozinku</h2>
        <p>Najmanje 10 znakova.</p>
        <form onSubmit={sacuvaj}>
          <div className="fld">
            <label htmlFor="l1">Nova lozinka</label>
            <input id="l1" type="password" autoComplete="new-password" value={l1} onChange={(e) => setL1(e.target.value)} />
          </div>
          <div className="fld">
            <label htmlFor="l2">Ponovite lozinku</label>
            <input id="l2" type="password" autoComplete="new-password" value={l2} onChange={(e) => setL2(e.target.value)} />
          </div>
          {msg && <div className={"msg " + (msg.err ? "err" : "ok")}>{msg.t}</div>}
          <button className="btn pri" type="submit" style={{ width: "100%", justifyContent: "center" }}>
            Sačuvaj i nastavi
          </button>
        </form>
      </div>
    </div>
  );
}
