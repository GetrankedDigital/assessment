import Anthropic from "@anthropic-ai/sdk";
import { ALAT_OBLAST, upitOblast, upitOpsti } from "./prompt";
import { validirajOblast, type OblastZak, type Zakljucak } from "./zakljucak";
import type { Stanje } from "./obracun";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

function klijent() {
  if (!process.env.ANTHROPIC_API_KEY) throw new GreskaAI("Na serveru nije podešen ANTHROPIC_API_KEY.", 500);
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2 });
}

export class GreskaAI extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

function prevedi(e: unknown): GreskaAI {
  if (e instanceof GreskaAI) return e;
  if (e instanceof Anthropic.APIError) {
    const s = e.status ?? 502;
    if (s === 401) return new GreskaAI("Anthropic API ključ nije ispravan.", 500);
    if (s === 404) return new GreskaAI(`Model ${MODEL} nije dostupan za ovaj API ključ (podesite ANTHROPIC_MODEL).`, 500);
    if (s === 429) return new GreskaAI("Dostignut limit Anthropic API-ja – pokušajte za minut.", 429);
    if (s === 529 || s >= 500) return new GreskaAI("Anthropic servis je trenutno preopterećen – pokušajte ponovo.", 503);
    return new GreskaAI("Greška Anthropic API-ja: " + e.message, 502);
  }
  return new GreskaAI("Greška pri generisanju: " + (e instanceof Error ? e.message : String(e)));
}

export async function generisiOblast(S: Stanje, n: number): Promise<OblastZak> {
  try {
    const msg = await klijent().messages.create({
      model: MODEL,
      max_tokens: 12000,
      tools: [ALAT_OBLAST],
      tool_choice: { type: "tool", name: ALAT_OBLAST.name },
      messages: [{ role: "user", content: upitOblast(S, n) }],
    });
    const blok = msg.content.find((b) => b.type === "tool_use");
    if (!blok || blok.type !== "tool_use") throw new GreskaAI("Model nije vratio strukturisan odgovor.");
    if (msg.stop_reason === "max_tokens") throw new GreskaAI("Odgovor je prekinut (predug) – pokušajte ponovo.");
    return validirajOblast(S, n, blok.input);
  } catch (e) {
    throw prevedi(e);
  }
}

export async function generisiOpsti(S: Stanje, z: Zakljucak): Promise<string> {
  try {
    const msg = await klijent().messages.create({
      model: MODEL,
      max_tokens: 2000,
      messages: [{ role: "user", content: upitOpsti(S, z) }],
    });
    const t = msg.content
      .filter((b) => b.type === "text")
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("\n")
      .trim();
    if (!t) throw new GreskaAI("Model nije vratio tekst.");
    return t;
  } catch (e) {
    throw prevedi(e);
  }
}
