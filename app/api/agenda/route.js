import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { extrairEventos } from "@/lib/ical";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Só aceita o endereço iCal secreto do Google Agenda (evita usar o servidor para buscar outros sites)
function urlValida(u) {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && x.hostname === "calendar.google.com" && x.pathname.startsWith("/calendar/ical/");
  } catch { return false; }
}

export async function GET(request) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supa.auth.getUser(token);
  if (error || !data?.user) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const link = data.user.user_metadata?.ical_url;
  if (!link) return NextResponse.json({ conectado: false, eventos: [] });
  if (!urlValida(link)) return NextResponse.json({ conectado: true, erro: "Link da agenda inválido.", eventos: [] });

  const { searchParams } = new URL(request.url);
  const ini = searchParams.get("inicio"), fim = searchParams.get("fim");
  if (!ISO.test(ini || "") || !ISO.test(fim || "")) return NextResponse.json({ erro: "Período inválido." }, { status: 400 });
  const de = new Date(`${ini}T00:00:00-03:00`), ate = new Date(`${fim}T23:59:59-03:00`);
  if (!(ate > de) || ate - de > 100 * 86400000) return NextResponse.json({ erro: "Período inválido." }, { status: 400 });

  let texto;
  try {
    const r = await fetch(link, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!r.ok) return NextResponse.json({ conectado: true, erro: "Não foi possível ler a agenda. Confira o link.", eventos: [] });
    texto = await r.text();
    if (texto.length > 8_000_000) return NextResponse.json({ conectado: true, erro: "Agenda grande demais.", eventos: [] });
  } catch {
    return NextResponse.json({ conectado: true, erro: "Não foi possível ler a agenda agora.", eventos: [] });
  }

  let resultado;
  try { resultado = extrairEventos(texto, ini, fim); }
  catch { return NextResponse.json({ conectado: true, erro: "O link não parece ser de uma agenda do Google. Gere o endereço iCal de novo.", eventos: [] }); }
  const eventos = resultado.eventos;
  return NextResponse.json({ conectado: true, eventos });
}
