"use client";
// Sino de notificações da barra do topo (ex.: "Ana respondeu o briefing")
import { useEffect, useRef, useState } from "react";
import { Bell, ClipboardList, X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

const quando = (iso) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
};

export default function Notificacoes() {
  const [itens, setItens] = useState([]);
  const [aberto, setAberto] = useState(false);
  const caixa = useRef(null);

  async function load() {
    const { data, error } = await supabase.from("notificacoes").select("*").order("created_at", { ascending: false }).limit(30);
    if (!error) setItens(data || []);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 60000); // confere a cada minuto
    const foco = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", foco);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", foco); };
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e) => { if (caixa.current && !caixa.current.contains(e.target)) setAberto(false); };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  const naoLidas = itens.filter((n) => !n.lida).length;

  const marcarTodas = async () => {
    const ids = itens.filter((n) => !n.lida).map((n) => n.id);
    if (!ids.length) return;
    setItens((p) => p.map((n) => ({ ...n, lida: true })));
    await supabase.from("notificacoes").update({ lida: true }).in("id", ids);
  };
  const abrir = async (n) => {
    if (!n.lida) await supabase.from("notificacoes").update({ lida: true }).eq("id", n.id);
    if (n.link && n.link.startsWith("/")) window.location.href = n.link;
    else { setItens((p) => p.map((x) => (x.id === n.id ? { ...x, lida: true } : x))); }
  };
  const apagar = async (n) => {
    setItens((p) => p.filter((x) => x.id !== n.id));
    await supabase.from("notificacoes").delete().eq("id", n.id);
  };

  return (
    <div ref={caixa} style={{ position: "relative" }}>
      <button onClick={() => setAberto((a) => !a)} title="Notificações" style={{ display: "inline-flex", position: "relative", background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 12, width: 38, height: 38, alignItems: "center", justifyContent: "center", color: "var(--text)", cursor: "pointer" }}>
        <Bell size={17} />
        {naoLidas > 0 && (
          <span style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 99, background: "var(--danger)", color: "#fff", fontSize: 10.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{naoLidas > 9 ? "9+" : naoLidas}</span>
        )}
      </button>
      {aberto && (
        <div className="card" style={{ position: "absolute", right: 0, top: 46, width: 340, maxWidth: "calc(100vw - 24px)", padding: 0, zIndex: 60, overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", borderBottom: "1px solid var(--border)" }}>
            <span style={{ fontWeight: 700, fontSize: 13.5 }}>Notificações</span>
            {naoLidas > 0 && <button onClick={marcarTodas} className="link-btn" style={{ fontSize: 12, color: "var(--accent-text)", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>Marcar todas como lidas</button>}
          </div>
          <div style={{ maxHeight: 380, overflowY: "auto" }}>
            {itens.length === 0 ? (
              <div style={{ padding: 22, textAlign: "center", color: "var(--muted)", fontSize: 13 }}>Nenhuma notificação por enquanto.</div>
            ) : itens.map((n) => (
              <div key={n.id} style={{ display: "flex", gap: 10, padding: "11px 14px", borderBottom: "1px solid var(--border)", background: n.lida ? "transparent" : "var(--hover)", alignItems: "flex-start" }}>
                <ClipboardList size={16} style={{ color: "var(--accent-text)", marginTop: 2, flexShrink: 0 }} />
                <button onClick={() => abrir(n)} style={{ flex: 1, minWidth: 0, background: "none", border: "none", textAlign: "left", cursor: "pointer", color: "var(--text)", fontFamily: "inherit", padding: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: n.lida ? 500 : 700 }}>{n.titulo}</div>
                  {n.descricao && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.descricao}</div>}
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>{quando(n.created_at)}</div>
                </button>
                <button onClick={() => apagar(n)} title="Apagar" style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", padding: 2 }}><X size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
