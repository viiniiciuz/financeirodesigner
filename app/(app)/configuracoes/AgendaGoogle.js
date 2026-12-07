"use client";
import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Button, Card, Input } from "@/components/ui";

const valido = (u) => { try { const x = new URL(u); return x.protocol === "https:" && x.hostname === "calendar.google.com" && x.pathname.startsWith("/calendar/ical/"); } catch { return false; } };

export default function AgendaGoogle() {
  const [conectada, setConectada] = useState(false);
  const [link, setLink] = useState("");
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setConectada(!!data?.user?.user_metadata?.ical_url)); }, []);

  async function gravar(valor) {
    setSalvando(true); setMsg("");
    const { error } = await supabase.auth.updateUser({ data: { ical_url: valor } });
    setSalvando(false);
    if (error) return setMsg("Não foi possível salvar. Tente novamente.");
    setConectada(!!valor); setLink("");
    setMsg(valor ? "Agenda conectada. Ela já aparece no calendário do Dashboard." : "Agenda desconectada.");
  }
  function conectar() {
    const l = link.trim();
    if (!valido(l)) return setMsg("Esse não parece o endereço secreto em formato iCal do Google Agenda. Confira o passo a passo abaixo.");
    gravar(l);
  }

  return (
    <Card style={{ padding: 20, maxWidth: 560, marginTop: 14 }}>
      <div style={{ fontWeight: 700, marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}><CalendarDays size={16} /> Google Agenda</div>
      <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
        Mostra os eventos da sua agenda no calendário do Dashboard (só leitura).
        {conectada && <b style={{ color: "var(--success)" }}> Conectada.</b>}
      </div>
      {conectada ? (
        <Button variant="secondary" onClick={() => gravar("")} disabled={salvando}>Desconectar</Button>
      ) : (
        <>
          <Input placeholder="Cole aqui o endereço secreto em formato iCal" value={link} onChange={(e) => setLink(e.target.value)} />
          <div style={{ marginTop: 10 }}><Button onClick={conectar} disabled={salvando}>Conectar</Button></div>
          <ol style={{ fontSize: 12.5, color: "var(--muted)", margin: "14px 0 0", paddingLeft: 18, lineHeight: 1.6 }}>
            <li>No computador, abra o Google Agenda e clique na engrenagem → Configurações.</li>
            <li>Em "Configurações das minhas agendas", escolha a sua agenda.</li>
            <li>Role até "Integrar agenda" e copie o <b>Endereço secreto no formato iCal</b>.</li>
            <li>Cole aqui. Não compartilhe esse link com ninguém.</li>
          </ol>
        </>
      )}
      {msg && <div style={{ fontSize: 12.5, marginTop: 10, color: "var(--muted)" }}>{msg}</div>}
    </Card>
  );
}
