"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui";
import { MESES, todayISO } from "@/lib/helpers";

const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const COR = {
  demanda: { fg: "var(--accent-text)", bg: "color-mix(in srgb, var(--lime) 14%, transparent)" },
  google: { fg: "var(--muted)", bg: "color-mix(in srgb, var(--muted) 16%, transparent)" },
  receber: { fg: "var(--success)", bg: "color-mix(in srgb, var(--success) 16%, transparent)" },
  atrasado: { fg: "var(--danger)", bg: "color-mix(in srgb, var(--danger) 14%, transparent)" },
};
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// eventos: [{ data: "YYYY-MM-DD", titulo, tipo: "demanda" | "receber" | "atrasado" }]
export default function Calendario({ eventos }) {
  const hoje = todayISO();
  const [ano, setAno] = useState(Number(hoje.slice(0, 4)));
  const [mes, setMes] = useState(Number(hoje.slice(5, 7)) - 1);
  const [aberto, setAberto] = useState(null);
  const [google, setGoogle] = useState([]);
  const [aviso, setAviso] = useState("");

  // Eventos do Google Agenda (se conectada em Configurações): mês visível com folga de uma semana
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data?.session?.access_token;
        if (!token) return;
        const ini = iso(ano, mes, 1), f = new Date(ano, mes + 1, 7);
        const r = await fetch(`/api/agenda?inicio=${ini}&fim=${iso(f.getFullYear(), f.getMonth(), f.getDate())}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const j = await r.json();
        if (vivo) setAviso(!r.ok ? "Não foi possível consultar o Google Agenda agora." : j.erro ? j.erro : j.conectado && (!j.eventos || j.eventos.length === 0) ? "Google Agenda conectada, sem eventos neste mês." : "");
        if (vivo) setGoogle(Array.isArray(j.eventos) ? j.eventos.map((e) => ({ data: e.data, titulo: e.hora ? `${e.hora} ${e.titulo}` : e.titulo, tipo: "google" })) : []);
      } catch { if (vivo) { setGoogle([]); setAviso("Não foi possível consultar o Google Agenda agora."); } }
    })();
    return () => { vivo = false; };
  }, [ano, mes]);

  const mover = (n) => { let m = mes + n, a = ano; if (m < 0) { m = 11; a -= 1; } if (m > 11) { m = 0; a += 1; } setMes(m); setAno(a); setAberto(null); };
  const irHoje = () => { setAno(Number(hoje.slice(0, 4))); setMes(Number(hoje.slice(5, 7)) - 1); setAberto(null); };

  const primeiro = new Date(ano, mes, 1).getDay();
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const diasMesAnt = new Date(ano, mes, 0).getDate();
  const total = Math.ceil((primeiro + diasNoMes) / 7) * 7;
  const celulas = [];
  for (let i = 0; i < total; i++) {
    const n = i - primeiro + 1;
    if (n < 1) celulas.push({ d: diasMesAnt + n, fora: true, data: iso(mes === 0 ? ano - 1 : ano, mes === 0 ? 11 : mes - 1, diasMesAnt + n) });
    else if (n > diasNoMes) celulas.push({ d: n - diasNoMes, fora: true, data: iso(mes === 11 ? ano + 1 : ano, mes === 11 ? 0 : mes + 1, n - diasNoMes) });
    else celulas.push({ d: n, fora: false, data: iso(ano, mes, n) });
  }
  const porDia = {};
  [...(eventos || []), ...google].forEach((e) => { if (e.data) (porDia[e.data] = porDia[e.data] || []).push(e); });

  return (
    <Card style={{ padding: 20, marginTop: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Calendário</div>
          <button className="chip" onClick={irHoje}>Hoje</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button className="icon-btn" aria-label="Mês anterior" onClick={() => mover(-1)} style={{ background: "none", border: "none", color: "var(--text)", cursor: "pointer", padding: 4, display: "flex" }}><ChevronLeft size={18} /></button>
          <div style={{ fontWeight: 600, fontSize: 14, minWidth: 140, textAlign: "center" }}>{MESES[mes]} de {ano}</div>
          <button className="icon-btn" aria-label="Próximo mês" onClick={() => mover(1)} style={{ background: "none", border: "none", color: "var(--text)", cursor: "pointer", padding: 4, display: "flex" }}><ChevronRight size={18} /></button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", borderTop: "1px solid var(--border)", borderLeft: "1px solid var(--border)" }}>
        {DIAS.map((d) => <div key={d} style={{ padding: "6px 8px", fontSize: 11, color: "var(--muted)", fontWeight: 600, borderRight: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>{d}</div>)}
        {celulas.map((c) => {
          const evs = porDia[c.data] || [];
          const ehHoje = c.data === hoje;
          const expandido = aberto === c.data;
          const vis = expandido ? evs : evs.slice(0, 2);
          return (
            <div key={c.data} style={{ minHeight: 84, padding: "4px 6px", borderRight: "1px solid var(--border)", borderBottom: "1px solid var(--border)", opacity: c.fora ? 0.45 : 1, minWidth: 0 }}>
              <div style={{ marginBottom: 3 }}>
                {ehHoje
                  ? <span style={{ display: "inline-block", minWidth: 22, textAlign: "center", borderRadius: 999, padding: "1px 6px", fontSize: 12, fontWeight: 700, background: "var(--grad)", color: "var(--on-lime)" }}>{c.d}</span>
                  : <span style={{ fontSize: 12 }}>{c.d}</span>}
              </div>
              {vis.map((e, i) => {
                const k = COR[e.tipo] || COR.demanda;
                return <div key={i} title={e.titulo} style={{ fontSize: 10.5, fontWeight: 600, color: k.fg, background: k.bg, borderRadius: 5, padding: "1px 5px", marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.titulo}</div>;
              })}
              {evs.length > 2 && <button onClick={() => setAberto(expandido ? null : c.data)} style={{ background: "none", border: "none", padding: 0, fontSize: 10.5, color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" }}>{expandido ? "ver menos" : `+${evs.length - 2} mais`}</button>}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12, fontSize: 11.5, color: "var(--muted)" }}>
        {[["Demandas", "demanda"], ["Pagamentos a receber", "receber"], ["Atrasado", "atrasado"], ["Google Agenda", "google"]].map(([l, k]) => (
          <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: COR[k].fg }} />{l}</span>
        ))}
      </div>
      {aviso && <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--muted)" }}>{aviso}</div>}
    </Card>
  );
}
