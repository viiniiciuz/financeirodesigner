import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import ical from "node-ical";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const fmtData = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false });
const pad = (n) => String(n).padStart(2, "0");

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

  const eventos = [];
  try {
    const parsed = ical.sync.parseICS(texto);
    for (const ev of Object.values(parsed)) {
      if (ev.type !== "VEVENT" || !ev.start) continue;
      const ocorrencias = ev.rrule
        ? ical.expandRecurringEvent(ev, { from: de, to: ate, includeOverrides: true, excludeExdates: true, expandOngoing: true })
        : [{ start: ev.start, end: ev.end, summary: ev.summary }];
      for (const o of ocorrencias) {
        const s = o.start;
        if (!s || s < new Date(de.getTime() - 86400000) || s > ate) continue;
        const diaInteiro = ev.datetype === "date";
        const data = diaInteiro ? `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}` : fmtData.format(s);
        if (data < ini || data > fim) continue;
        const titulo = String(o.summary?.val ?? o.summary ?? ev.summary?.val ?? ev.summary ?? "Evento").slice(0, 120);
        eventos.push({ data, titulo, hora: diaInteiro ? null : fmtHora.format(s) });
      }
      if (eventos.length > 600) break;
    }
  } catch {
    return NextResponse.json({ conectado: true, erro: "Não foi possível ler os eventos da agenda.", eventos: [] });
  }
  eventos.sort((a, b) => (a.data + (a.hora || "")).localeCompare(b.data + (b.hora || "")));
  return NextResponse.json({ conectado: true, eventos });
}
