import { NextResponse, type NextRequest } from "next/server";
import { trenutniKorisnik } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

async function pokreniChrome() {
  const puppeteer = (await import("puppeteer-core")).default;
  if (process.env.CHROME_PATH) {
    // lokalni rad: putanja do instaliranog Chrome-a
    return puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ["--no-sandbox"] });
  }
  const chromium = (await import("@sparticuz/chromium")).default;
  return puppeteer.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: true,
    defaultViewport: { width: 1240, height: 1754 },
  });
}

function imeFajla(banka: string, objekat: string) {
  const nm = [banka, objekat].filter(Boolean).join("_").replace(/[^A-Za-z0-9ČčĆćŠšŽžĐđ]+/g, "_").replace(/^_+|_+$/g, "");
  return `Zakljucak_${nm || "procjena"}.pdf`;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user, profil } = await trenutniKorisnik();
  if (!user || !profil) return NextResponse.json({ greska: "Niste prijavljeni." }, { status: 401 });
  const [{ data: p }, { data: z }] = await Promise.all([
    sb.from("procjene").select("banka,objekat").eq("id", id).maybeSingle(),
    sb.from("zakljucci").select("podaci").eq("procjena_id", id).maybeSingle(),
  ]);
  if (!p) return NextResponse.json({ greska: "Procjena nije pronađena." }, { status: 404 });
  const oblasti = ((z?.podaci as { oblasti?: Record<string, { status?: string }> } | null)?.oblasti) || {};
  if (!Object.values(oblasti).some((a) => a?.status === "ok"))
    return NextResponse.json({ greska: "Zaključak još nije generisan." }, { status: 409 });

  const origin = request.nextUrl.origin;
  const host = request.nextUrl.hostname;
  let browser: Awaited<ReturnType<typeof pokreniChrome>> | null = null;
  try {
    browser = await pokreniChrome();
    const page = await browser.newPage();
    // Chrome otvara stranicu u ime istog korisnika (njegova sesija iz kolačića)
    const kolacici = request.cookies.getAll().map((c) => ({ name: c.name, value: c.value, domain: host, path: "/", secure: origin.startsWith("https"), httpOnly: false }));
    if (kolacici.length) await browser.setCookie(...kolacici);
    await page.goto(`${origin}/procjene/${id}/stampa`, { waitUntil: "networkidle0", timeout: 40000 });
    await page.waitForSelector("[data-spreman='1'] .rep", { timeout: 20000 });
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${imeFajla(p.banka, p.objekat).replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(imeFajla(p.banka, p.objekat))}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return NextResponse.json({ greska: "PDF nije napravljen: " + (e instanceof Error ? e.message : String(e)) }, { status: 500 });
  } finally {
    await browser?.close().catch(() => {});
  }
}
