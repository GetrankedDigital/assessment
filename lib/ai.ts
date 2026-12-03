import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { ALAT_OBLAST, upitOblast, upitOpsti } from "./prompt";
import { validirajOblast, type OblastZak, type Zakljucak } from "./zakljucak";
import type { Stanje } from "./obracun";

// Koji servis piše zaključak: "openai" (podrazumijevano) ili "anthropic".
export const PROVAJDER: "openai" | "anthropic" =
  (process.env.AI_PROVIDER || "openai").toLowerCase() === "anthropic" ? "anthropic" : "openai";

export const MODEL =
  PROVAJDER === "openai"
    ? process.env.OPENAI_MODEL || "gpt-6.1-terra"
    : process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

const IME = PROVAJDER === "openai" ? "OpenAI" : "Anthropic";
const VAR_KLJUC = PROVAJDER === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY";
const VAR_MODEL = PROVAJDER === "openai" ? "OPENAI_MODEL" : "ANTHROPIC_MODEL";

export class GreskaAI extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

function provjeriKljuc() {
  if (!process.env[VAR_KLJUC]) throw new GreskaAI(`Na serveru nije podešen ${VAR_KLJUC}.`, 500);
}

function prevediStatus(s: number, poruka: string): GreskaAI {
  if (s === 401) return new GreskaAI(`${IME} API ključ nije ispravan.`, 500);
  if (s === 404) return new GreskaAI(`Model ${MODEL} nije dostupan za ovaj API ključ (podesite ${VAR_MODEL}).`, 500);
  if (s === 429) return new GreskaAI(`Dostignut limit ${IME} API-ja ili nema kredita – pokušajte za minut ili dopunite kredit.`, 429);
  if (s === 529 || s >= 500) return new GreskaAI(`${IME} servis je trenutno preopterećen – pokušajte ponovo.`, 503);
  return new GreskaAI(`Greška ${IME} API-ja: ` + poruka, 502);
}

function prevedi(e: unknown): GreskaAI {
  if (e instanceof GreskaAI) return e;
  if (e instanceof OpenAI.APIError) return prevediStatus(e.status ?? 502, e.message);
  if (e instanceof Anthropic.APIError) return prevediStatus(e.status ?? 502, e.message);
  return new GreskaAI("Greška pri generisanju: " + (e instanceof Error ? e.message : String(e)));
}

// ---------- OpenAI ----------

function openai() {
  provjeriKljuc();
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 2 });
}

async function oblastOpenAI(S: Stanje, n: number): Promise<OblastZak> {
  // Responses API: novi modeli podržavaju alate (strukturisan izlaz) samo ovdje, uz razmišljanje.
  const r = await openai().responses.create({
    model: MODEL,
    // uključuje i tokene razmišljanja
    max_output_tokens: 32000,
    tools: [
      {
        type: "function",
        name: ALAT_OBLAST.name,
        description: ALAT_OBLAST.description,
        parameters: ALAT_OBLAST.input_schema as Record<string, unknown>,
        strict: false,
      },
    ],
    tool_choice: { type: "function", name: ALAT_OBLAST.name },
    input: [{ role: "user", content: upitOblast(S, n) }],
  });
  if (r.status === "incomplete" && r.incomplete_details?.reason === "max_output_tokens")
    throw new GreskaAI("Odgovor je prekinut (predug) – pokušajte ponovo.");
  const poziv = r.output.find((o) => o.type === "function_call");
  if (!poziv || poziv.type !== "function_call") throw new GreskaAI("Model nije vratio strukturisan odgovor.");
  let ulaz: unknown;
  try {
    ulaz = JSON.parse(poziv.arguments);
  } catch {
    throw new GreskaAI("Model je vratio neispravan JSON – pokušajte ponovo.");
  }
  return validirajOblast(S, n, ulaz);
}

async function opstiOpenAI(S: Stanje, z: Zakljucak): Promise<string> {
  const r = await openai().responses.create({
    model: MODEL,
    max_output_tokens: 8000,
    input: [{ role: "user", content: upitOpsti(S, z) }],
  });
  return (r.output_text || "").trim();
}

// ---------- Anthropic (rezervna opcija) ----------

function anthropic() {
  provjeriKljuc();
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2 });
}

async function oblastAnthropic(S: Stanje, n: number): Promise<OblastZak> {
  const msg = await anthropic().messages.create({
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
}

async function opstiAnthropic(S: Stanje, z: Zakljucak): Promise<string> {
  const msg = await anthropic().messages.create({
    model: MODEL,
    max_tokens: 2000,
    messages: [{ role: "user", content: upitOpsti(S, z) }],
  });
  return msg.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("\n")
    .trim();
}

// ---------- Javne funkcije ----------

export async function generisiOblast(S: Stanje, n: number): Promise<OblastZak> {
  try {
    return PROVAJDER === "openai" ? await oblastOpenAI(S, n) : await oblastAnthropic(S, n);
  } catch (e) {
    throw prevedi(e);
  }
}

export async function generisiOpsti(S: Stanje, z: Zakljucak): Promise<string> {
  try {
    const t = PROVAJDER === "openai" ? await opstiOpenAI(S, z) : await opstiAnthropic(S, z);
    if (!t) throw new GreskaAI("Model nije vratio tekst.");
    return t;
  } catch (e) {
    throw prevedi(e);
  }
}
