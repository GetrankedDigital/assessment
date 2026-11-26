import Link from "next/link";

export default function Zaglavlje({ podnaslov, ime, admin, children }: { podnaslov?: string; ime?: string; admin?: boolean; children?: React.ReactNode }) {
  return (
    <div className="top">
      <h1>
        <Link href="/procjene">Procjena rizika – banke</Link>
        <small>{podnaslov || "Upitnik v11 · zaključak po kriterijumima K-1 do K-10"}</small>
      </h1>
      <div className="acts">
        {children}
        {admin && (
          <Link className="btn ghost" href="/admin">
            Korisnici
          </Link>
        )}
        {ime && <span className="who">{ime}</span>}
        <form action="/auth/odjava" method="post">
          <button className="btn ghost" type="submit">
            Odjava
          </button>
        </form>
      </div>
      <div className="status" id="status" />
    </div>
  );
}
