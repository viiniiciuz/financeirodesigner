import ical from "node-ical";

const fmtData = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false });
const pad = (n) => String(n).padStart(2, "0");
const txt = (v) => (v && typeof v === "object" && "val" in v ? v.val : v);

// Lê o texto .ics e devolve os eventos entre "ini" e "fim" (YYYY-MM-DD), um a um, ignorando os que não puderem ser lidos
export function extrairEventos(texto, ini, fim) {
  const de = new Date(`${ini}T00:00:00-03:00`), ate = new Date(`${fim}T23:59:59-03:00`);
  const parsed = ical.sync.parseICS(texto);
  const eventos = [];
  let ignorados = 0;
  for (const ev of Object.values(parsed)) {
    if (!ev || ev.type !== "VEVENT" || !ev.start) continue;
    try {
      let ocorrencias;
      if (ev.rrule) {
        try { ocorrencias = ical.expandRecurringEvent(ev, { from: new Date(de.getTime() - 86400000), to: ate, includeOverrides: true, excludeExdates: true, expandOngoing: true }); }
        catch { ocorrencias = ev.rrule.between(new Date(de.getTime() - 86400000), ate, true).map((s) => ({ start: s, summary: ev.summary })); }
      } else {
        ocorrencias = [{ start: ev.start, summary: ev.summary }];
      }
      for (const o of ocorrencias) {
        const s = o.start instanceof Date ? o.start : new Date(o.start);
        if (isNaN(s)) continue;
        const diaInteiro = ev.datetype === "date";
        const data = diaInteiro ? `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}` : fmtData.format(s);
        if (data < ini || data > fim) continue;
        eventos.push({ data, titulo: String(txt(o.summary) ?? txt(ev.summary) ?? "Evento").slice(0, 120), hora: diaInteiro ? null : fmtHora.format(s) });
      }
    } catch { ignorados += 1; }
    if (eventos.length > 600) break;
  }
  eventos.sort((a, b) => (a.data + (a.hora || "")).localeCompare(b.data + (b.hora || "")));
  return { eventos, ignorados };
}
