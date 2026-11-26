import { NextResponse } from "next/server";
import { trenutniKorisnik } from "@/lib/supabase/server";
import { normalizuj } from "@/lib/obracun";
import { ocjenaOblasti, ukupnaOcjena, type Zakljucak } from "@/lib/zakljucak";

// Sačuva trenutni zaključak kao verziju (osnova za kasnije poređenje).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { sb, user } = await trenutniKorisnik();
  if (!user) return NextResponse.json({ greska: "Niste prijavljeni." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { napomena?: string };
  const [{ data: p }, { data: z }] = await Promise.all([
    sb.from("procjene").select("stanje").eq("id", id).maybeSingle(),
    sb.from("zakljucci").select("podaci").eq("procjena_id", id).maybeSingle(),
  ]);
  if (!p || !z) return NextResponse.json({ greska: "Nema zaključka za čuvanje." }, { status: 404 });
  const S = normalizuj(p.stanje);
  const og: (number | null)[] = [];
  for (let k = 1; k <= 10; k++) og.push(ocjenaOblasti(S, k, z.podaci as Zakljucak));
  const { error } = await sb.from("zakljucak_verzije").insert({ procjena_id: id, podaci: z.podaci, ukupna_ocjena: ukupnaOcjena(og), ocjene_oblasti: og, napomena: String(body.napomena || "ručno sačuvano").slice(0, 200) });
  if (error) return NextResponse.json({ greska: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
