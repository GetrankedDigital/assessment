import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  const url = request.nextUrl.clone();
  url.pathname = "/prijava";
  url.search = "";
  return NextResponse.redirect(url, { status: 303 });
}
