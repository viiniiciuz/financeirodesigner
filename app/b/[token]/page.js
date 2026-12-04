"use client";
// Página pública: o cliente abre o link do briefing e responde, sem login
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Paperclip, X, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Card, Button, Field, Input, TextArea, Badge } from "@/components/ui";
import { ANEXO_EXTS, ANEXO_MAX_BYTES, ANEXO_MAX_POR_PERGUNTA } from "@/lib/briefings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nomeSeguro = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);

export default function ResponderBriefing() {
  const { token } = useParams();
  const [briefing, setBriefing] = useState(undefined); // undefined = carregando, null = não encontrado
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [resp, setResp] = useState({});
  const [arquivos, setArquivos] = useState({});
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  useEffect(() => {
    if (!UUID.test(String(token))) { setBriefing(null); return; }
    supabase.rpc("briefing_publico", { p_token: token }).then(({ data, error }) => setBriefing(error ? null : data || null));
  }, [token]);

  const addArquivos = (qid, lista) => {
    const atuais = arquivos[qid] || [];
    const novos = [];
    for (const file of lista) {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!ANEXO_EXTS.includes(ext)) { setErro(`"${file.name}": envie PDF, imagem (PNG, JPG, WEBP) ou ZIP.`); continue; }
      if (file.size > ANEXO_MAX_BYTES) { setErro(`"${file.name}" passa de 10 MB.`); continue; }
      novos.push(file);
    }
    setArquivos((p) => ({ ...p, [qid]: [...atuais, ...novos].slice(0, ANEXO_MAX_POR_PERGUNTA) }));
  };

  const enviar = async (e) => {
    e.preventDefault();
    setErro("");
    if (!nome.trim()) { setErro("Preencha seu nome."); return; }
    for (const q of briefing.perguntas) {
      const v = resp[q.id];
      const vazio = q.tipo === "anexo" ? !(arquivos[q.id] || []).length : Array.isArray(v) ? v.length === 0 : !String(v || "").trim();
      if (q.obrigatoria && vazio) { setErro(`Responda: "${q.texto}"`); return; }
    }
    setEnviando(true);
    try {
      const respostas = [];
      for (const q of briefing.perguntas) {
        if (q.tipo === "anexo") {
          const enviados = [];
          for (const file of arquivos[q.id] || []) {
            const path = `${token}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${nomeSeguro(file.name)}`;
            const { error } = await supabase.storage.from("briefings").upload(path, file, { contentType: file.type || undefined });
            if (error) throw new Error(`Não foi possível enviar "${file.name}".`);
            enviados.push({ path, nome: file.name.slice(0, 120) });
          }
          respostas.push({ pergunta_id: q.id, pergunta: q.texto, tipo: q.tipo, arquivos: enviados });
        } else {
          const v = resp[q.id];
          respostas.push({ pergunta_id: q.id, pergunta: q.texto, tipo: q.tipo, resposta: (Array.isArray(v) ? v.join(", ") : String(v || "")).trim().slice(0, 5000) });
        }
      }
      const { error } = await supabase.rpc("responder_briefing", { p_token: token, p_nome: nome.trim(), p_email: email.trim(), p_respostas: respostas });
      if (error) throw new Error(error.message?.includes("Muitas respostas") ? "Muitas respostas em pouco tempo. Tente de novo mais tarde." : "Não foi possível enviar. Tente de novo.");
      setEnviado(true);
    } catch (err) {
      setErro(err.message || "Não foi possível enviar. Tente de novo.");
    }
    setEnviando(false);
  };

  const moldura = (conteudo) => (
    <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", padding: "6vh 16px" }}>
      <div style={{ width: 640, maxWidth: "100%" }}>{conteudo}</div>
    </div>
  );

  if (briefing === undefined) return moldura(<div style={{ color: "var(--muted)", textAlign: "center" }}>Carregando…</div>);
  if (briefing === null) return moldura(<Card style={{ padding: 28, textAlign: "center" }}><b>Este briefing não está disponível.</b><div style={{ color: "var(--muted)", fontSize: 13.5, marginTop: 6 }}>Confira o link com quem te enviou.</div></Card>);
  if (enviado) return moldura(
    <Card style={{ padding: 32, textAlign: "center" }}>
      <CheckCircle2 size={36} style={{ color: "var(--success)" }} />
      <div style={{ fontSize: 18, fontWeight: 800, marginTop: 10 }}>Respostas enviadas!</div>
      <div style={{ color: "var(--muted)", fontSize: 13.5, marginTop: 6 }}>Obrigado. Já recebemos tudo e vamos começar a trabalhar no seu projeto.</div>
    </Card>
  );

  return moldura(
    <form onSubmit={enviar}>
      <Card style={{ padding: 28 }}>
        {briefing.tipo && <Badge>{briefing.tipo}</Badge>}
        <div style={{ fontSize: 22, fontWeight: 800, marginTop: 10 }}>{briefing.titulo}</div>
        {briefing.descricao && <div style={{ color: "var(--muted)", fontSize: 14, marginTop: 8, whiteSpace: "pre-wrap" }}>{briefing.descricao}</div>}

        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24 }}>
          <div className="form-grid">
            <Field label="Seu nome *"><Input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} /></Field>
            <Field label="Seu e-mail"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} /></Field>
          </div>
          {briefing.perguntas.map((q, i) => (
            <Field key={q.id} label={`${i + 1}. ${q.texto}${q.obrigatoria ? " *" : ""}`}>
              {q.tipo === "texto" && <Input value={resp[q.id] || ""} onChange={(e) => setResp((p) => ({ ...p, [q.id]: e.target.value }))} maxLength={500} />}
              {q.tipo === "texto_longo" && <TextArea value={resp[q.id] || ""} onChange={(e) => setResp((p) => ({ ...p, [q.id]: e.target.value }))} maxLength={5000} style={{ minHeight: 96 }} />}
              {(q.tipo === "escolha" || q.tipo === "caixas") && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 2 }}>
                  {(q.opcoes || []).map((o) => {
                    const multi = q.tipo === "caixas";
                    const marcado = multi ? (resp[q.id] || []).includes(o) : resp[q.id] === o;
                    const alternar = () => setResp((p) => {
                      if (!multi) return { ...p, [q.id]: o };
                      const atual = p[q.id] || [];
                      return { ...p, [q.id]: atual.includes(o) ? atual.filter((x) => x !== o) : [...atual, o] };
                    });
                    return (
                      <label key={o} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, cursor: "pointer" }}>
                        <input type={multi ? "checkbox" : "radio"} name={q.id} checked={marcado} onChange={alternar} style={{ width: 16, height: 16, accentColor: "var(--lime)" }} />
                        {o}
                      </label>
                    );
                  })}
                </div>
              )}
              {q.tipo === "anexo" && (
                <div>
                  <input id={`arq-${q.id}`} type="file" multiple accept={ANEXO_EXTS.map((x) => "." + x).join(",")} style={{ display: "none" }}
                    onChange={(e) => { addArquivos(q.id, [...e.target.files]); e.target.value = ""; }} />
                  <Button variant="secondary" size="sm" onClick={() => document.getElementById(`arq-${q.id}`).click()} disabled={(arquivos[q.id] || []).length >= ANEXO_MAX_POR_PERGUNTA}>
                    <Paperclip size={13} /> Anexar arquivos
                  </Button>
                  <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 10 }}>PDF, imagens ou ZIP · até 10 MB cada · máx. {ANEXO_MAX_POR_PERGUNTA}</span>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                    {(arquivos[q.id] || []).map((file, idx) => (
                      <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 10, padding: "6px 10px" }}>
                        <Paperclip size={12} style={{ color: "var(--muted)" }} />
                        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</span>
                        <button type="button" onClick={() => setArquivos((p) => ({ ...p, [q.id]: p[q.id].filter((_, j) => j !== idx) }))} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer" }}><X size={14} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Field>
          ))}
        </div>

        {erro && <div style={{ color: "var(--danger)", fontSize: 13, marginTop: 16 }}>{erro}</div>}
        <Button type="submit" disabled={enviando} style={{ marginTop: 20, justifyContent: "center", width: "100%" }}>{enviando ? "Enviando…" : "Enviar respostas"}</Button>
      </Card>
    </form>
  );
}
