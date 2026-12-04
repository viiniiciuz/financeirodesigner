"use client";
// Página pública: o cliente abre o link do briefing e responde, sem login.
// Dois formatos: "passo" (uma pergunta por tela) e "conversa" (estilo chat).
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Paperclip, X, CheckCircle2, ListChecks, Clock, Lock, ArrowLeft, ArrowRight, Send } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { ANEXO_EXTS, ANEXO_MAX_BYTES, ANEXO_MAX_POR_PERGUNTA, TEXTOS } from "@/lib/briefings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nomeSeguro = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);
const vazia = (q, v, arqs) => (q.tipo === "anexo" ? !(arqs || []).length : Array.isArray(v) ? v.length === 0 : !String(v || "").trim());
const textoResposta = (q, v, arqs) => (q.tipo === "anexo" ? (arqs || []).map((a) => a.name).join(", ") : Array.isArray(v) ? v.join(", ") : String(v || "").trim());

// Campo de resposta de uma pergunta (usado nos dois formatos)
function CampoResposta({ q, valor, onValor, arquivos, onArquivos, t, onErro, onEnter, autoFocus }) {
  const ref = useRef(null);
  useEffect(() => { if (autoFocus && ref.current) ref.current.focus(); }, [autoFocus, q.id]);

  if (q.tipo === "texto") {
    return <input ref={ref} className="bf-input" value={valor || ""} maxLength={500} placeholder={t.digite} onChange={(e) => onValor(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEnter && onEnter(); } }} />;
  }
  if (q.tipo === "texto_longo") {
    return <textarea ref={ref} className="bf-input" value={valor || ""} maxLength={5000} rows={4} placeholder={t.digite} onChange={(e) => onValor(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onEnter && onEnter(); } }} />;
  }
  if (q.tipo === "escolha" || q.tipo === "caixas") {
    const multi = q.tipo === "caixas";
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {(q.opcoes || []).map((o, i) => {
          const marcado = multi ? (valor || []).includes(o) : valor === o;
          return (
            <button key={o} type="button" className={`bf-opt ${marcado ? "on" : ""}`} onClick={() => onValor(multi ? (marcado ? (valor || []).filter((x) => x !== o) : [...(valor || []), o]) : o)}>
              <span className="bf-key">{multi ? (marcado ? "✓" : "") : String.fromCharCode(65 + i)}</span>{o}
            </button>
          );
        })}
      </div>
    );
  }
  // anexo
  const add = (lista) => {
    const novos = [];
    for (const file of lista) {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!ANEXO_EXTS.includes(ext)) { onErro(`"${file.name}": ${t.tipoArq}`); continue; }
      if (file.size > ANEXO_MAX_BYTES) { onErro(`"${file.name}" ${t.grande}`); continue; }
      novos.push(file);
    }
    onArquivos([...(arquivos || []), ...novos].slice(0, ANEXO_MAX_POR_PERGUNTA));
  };
  return (
    <div>
      <label className="bf-drop">
        <input type="file" multiple accept={ANEXO_EXTS.map((x) => "." + x).join(",")} style={{ display: "none" }} onChange={(e) => { add([...e.target.files]); e.target.value = ""; }} disabled={(arquivos || []).length >= ANEXO_MAX_POR_PERGUNTA} />
        <Paperclip size={16} /> <b>{t.anexar}</b>
        <span className="bf-muted" style={{ fontSize: 12 }}>{t.anexoInfo} · máx. {ANEXO_MAX_POR_PERGUNTA}</span>
      </label>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
        {(arquivos || []).map((file, idx) => (
          <div key={idx} className="bf-file">
            <Paperclip size={12} />
            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</span>
            <button type="button" onClick={() => onArquivos(arquivos.filter((_, j) => j !== idx))}><X size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ResponderBriefing() {
  const { token } = useParams();
  const [b, setB] = useState(undefined); // undefined = carregando, null = não encontrado
  const [tela, setTela] = useState("abertura");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [resp, setResp] = useState({});
  const [arquivos, setArquivos] = useState({});
  const [passo, setPasso] = useState(0); // 0 = nome/e-mail; 1..N = perguntas
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!UUID.test(String(token))) { setB(null); return; }
    supabase.rpc("briefing_publico", { p_token: token }).then(({ data, error }) => setB(error ? null : data || null));
  }, [token]);

  const t = TEXTOS[b?.idioma] || TEXTOS.pt;
  const escuro = b?.tema === "escuro";
  const cor = "#0056FF"; // cor da identidade do Zentrix em todos os formatos
  const perguntas = b?.perguntas || [];
  const N = perguntas.length;

  const enviar = async () => {
    setErro(""); setEnviando(true);
    try {
      const respostas = [];
      for (const q of perguntas) {
        if (q.tipo === "anexo") {
          const enviados = [];
          for (const file of arquivos[q.id] || []) {
            const path = `${token}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${nomeSeguro(file.name)}`;
            const { error } = await supabase.storage.from("briefings").upload(path, file, { contentType: file.type || undefined });
            if (error) throw new Error(`"${file.name}": ${t.erroEnvio}`);
            enviados.push({ path, nome: file.name.slice(0, 120) });
          }
          respostas.push({ pergunta_id: q.id, pergunta: q.texto, tipo: q.tipo, arquivos: enviados });
        } else {
          respostas.push({ pergunta_id: q.id, pergunta: q.texto, tipo: q.tipo, resposta: textoResposta(q, resp[q.id]).slice(0, 5000) });
        }
      }
      const { error } = await supabase.rpc("responder_briefing", { p_token: token, p_nome: nome.trim(), p_email: email.trim(), p_respostas: respostas });
      if (error) throw new Error(error.message?.includes("Muitas respostas") ? t.muitas : t.erroEnvio);
      setTela("enviado");
    } catch (err) { setErro(err.message || t.erroEnvio); }
    setEnviando(false);
  };

  const moldura = (conteudo, largo) => (
    <div className={`bf ${escuro ? "escuro" : ""}`} style={{ "--bf-accent": cor }}>
      <div className="bf-card" style={largo ? { width: 640 } : undefined}>{conteudo}</div>
    </div>
  );

  if (b === undefined) return <div className="bf"><div className="bf-muted">…</div></div>;
  if (b === null) return moldura(<div style={{ textAlign: "center" }}><b style={{ fontSize: 17 }}>{t.indisponivel}</b><div className="bf-muted" style={{ marginTop: 6 }}>{t.indisponivelSub}</div></div>);

  if (tela === "enviado") return moldura(
    <div style={{ textAlign: "center", padding: "10px 0" }}>
      <div className="bf-ok"><CheckCircle2 size={30} /></div>
      <div style={{ fontSize: 22, fontWeight: 800, marginTop: 14 }}>{t.obrigado}</div>
      <div className="bf-muted" style={{ marginTop: 8 }}>{t.obrigadoSub}</div>
    </div>
  );

  // ---------- Abertura ----------
  if (tela === "abertura") {
    const minutos = Math.max(2, Math.round(N * 0.8));
    const remetente = b.remetente || "";
    return moldura(
      <div>
        {remetente && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="bf-avatar">{remetente.trim()[0]?.toUpperCase()}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{remetente}</div>
              {b.remetente_sub && <div className="bf-muted" style={{ fontSize: 12 }}>{b.remetente_sub}</div>}
            </div>
          </div>
        )}
        <div className="bf-eyebrow" style={{ marginTop: remetente ? 28 : 0 }}>{b.para ? b.titulo : b.tipo || "Briefing"}</div>
        <h1 className="bf-h1">{b.para || b.titulo}</h1>
        {b.descricao && <p className="bf-muted" style={{ fontSize: 15, lineHeight: 1.55, whiteSpace: "pre-wrap", margin: "12px 0 0" }}>{b.descricao}</p>}
        <div className="bf-meta">
          <span><ListChecks size={14} /> {N} {t.perguntas}</span>
          <span><Clock size={14} /> ~{minutos} {t.min}</span>
          <span><Lock size={14} /> {t.privado}</span>
        </div>
        <button className="bf-btn" onClick={() => { setTela(b.formato === "conversa" ? "conversa" : "passo"); setPasso(0); }}>{t.comecar} <ArrowRight size={16} /></button>
      </div>
    );
  }

  // ---------- Conversa ----------
  if (tela === "conversa") {
    return moldura(
      <Conversa b={b} t={t} perguntas={perguntas} nome={nome} setNome={setNome} email={email} setEmail={setEmail}
        resp={resp} setResp={setResp} arquivos={arquivos} setArquivos={setArquivos} enviar={enviar} enviando={enviando} erro={erro} setErro={setErro} />,
      true
    );
  }

  // ---------- Passo a passo ----------
  const q = passo > 0 ? perguntas[passo - 1] : null;
  const avancar = () => {
    setErro("");
    if (passo === 0) { if (!nome.trim()) { setErro(t.preenchaNome); return; } setPasso(1); return; }
    if (q.obrigatoria && vazia(q, resp[q.id], arquivos[q.id])) { setErro(t.obrigatoria); return; }
    if (passo < N) setPasso(passo + 1); else enviar();
  };
  const ultimo = passo === N;

  return moldura(
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div className="bf-eyebrow">{b.titulo}</div>
        <div className="bf-muted" style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" }}>{passo} {t.de} {N}</div>
      </div>
      <div className="bf-progress"><div style={{ width: `${(passo / N) * 100}%` }} /></div>

      {passo === 0 ? (
        <div key="id">
          <h2 className="bf-h2">{t.antes}</h2>
          <label className="bf-label">{t.nome} *</label>
          <input className="bf-input" autoFocus value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") avancar(); }} />
          <label className="bf-label">{t.email}</label>
          <input className="bf-input" type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") avancar(); }} />
        </div>
      ) : (
        <div key={q.id}>
          <h2 className="bf-h2">{q.texto}{q.obrigatoria && <span style={{ color: "var(--bf-accent)" }}> *</span>}</h2>
          <CampoResposta q={q} t={t} autoFocus valor={resp[q.id]} onValor={(v) => setResp((p) => ({ ...p, [q.id]: v }))}
            arquivos={arquivos[q.id]} onArquivos={(l) => setArquivos((p) => ({ ...p, [q.id]: l }))} onErro={setErro} onEnter={avancar} />
        </div>
      )}

      {erro && <div className="bf-erro">{erro}</div>}
      <div style={{ display: "flex", gap: 10, marginTop: 26 }}>
        <button className="bf-ghost" onClick={() => { setErro(""); if (passo === 0) setTela("abertura"); else setPasso(passo - 1); }}><ArrowLeft size={15} /> {t.voltar}</button>
        <button className="bf-btn" style={{ marginTop: 0 }} disabled={enviando} onClick={avancar}>
          {enviando ? t.enviando : ultimo ? <>{t.enviar} <Send size={15} /></> : <>{t.proximo} <ArrowRight size={15} /></>}
        </button>
      </div>
    </div>
  );
}

// Formato conversa: perguntas chegam como mensagens e o cliente responde embaixo
function Conversa({ b, t, perguntas, nome, setNome, email, setEmail, resp, setResp, arquivos, setArquivos, enviar, enviando, erro, setErro }) {
  const [etapa, setEtapa] = useState(-2); // -2 nome, -1 e-mail, 0..N-1 perguntas, N fim
  const [rascunho, setRascunho] = useState("");
  const fim = useRef(null);
  const N = perguntas.length;
  useEffect(() => { fim.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [etapa, erro]);

  const q = etapa >= 0 && etapa < N ? perguntas[etapa] : null;
  const responder = (pular) => {
    setErro("");
    if (etapa === -2) { if (!rascunho.trim()) { setErro(t.preenchaNome); return; } setNome(rascunho.trim()); setRascunho(""); setEtapa(-1); return; }
    if (etapa === -1) { setEmail(pular ? "" : rascunho.trim()); setRascunho(""); setEtapa(0); return; }
    const textual = q.tipo === "texto" || q.tipo === "texto_longo";
    const valor = textual ? (pular ? "" : rascunho) : resp[q.id];
    if (!pular && q.obrigatoria && vazia(q, valor, arquivos[q.id])) { setErro(t.obrigatoria); return; }
    if (textual) setResp((p) => ({ ...p, [q.id]: pular ? "" : rascunho }));
    if (pular && !textual) { setResp((p) => ({ ...p, [q.id]: undefined })); setArquivos((p) => ({ ...p, [q.id]: [] })); }
    setRascunho(""); setEtapa(etapa + 1);
  };

  const historico = [{ de: "bot", txt: `${t.ola}! ${t.chatInicio}` }];
  if (etapa > -2) historico.push({ de: "eu", txt: nome }, { de: "bot", txt: t.chatEmail });
  if (etapa > -1) historico.push({ de: "eu", txt: email || "—" });
  perguntas.forEach((p, i) => {
    if (i > etapa) return;
    historico.push({ de: "bot", txt: p.texto + (p.obrigatoria ? " *" : "") });
    if (i < etapa) historico.push({ de: "eu", txt: textoResposta(p, resp[p.id], arquivos[p.id]) || "—", anexo: p.tipo === "anexo" && (arquivos[p.id] || []).length > 0 });
  });
  if (etapa >= N) historico.push({ de: "bot", txt: t.chatFim });

  const textual = etapa < 0 || (q && (q.tipo === "texto" || q.tipo === "texto_longo"));
  const podePular = etapa === -1 || (q && !q.obrigatoria);

  return (
    <div className="bf-chat">
      <div className="bf-chat-head">
        <img src="/assistente.svg" alt="" className="bf-bot" />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{b.remetente ? t.assistente.replace("{nome}", b.remetente.trim().split(" ")[0]) : t.assistenteSo}</div>
          <div className="bf-muted" style={{ fontSize: 12 }}>{b.para ? `${b.titulo} · ` : ""}{Math.min(Math.max(etapa + 1, 0), N)} {t.de} {N}</div>
        </div>
      </div>
      <div className="bf-progress" style={{ margin: "0 0 4px" }}><div style={{ width: `${(Math.max(etapa, 0) / N) * 100}%` }} /></div>
      <div className="bf-chat-msgs">
        {historico.map((m, i) => (
          m.de === "bot" ? (
            <div key={i} className="bf-linha">
              <img src="/assistente.svg" alt="" className="bf-bot mini" style={{ visibility: historico[i + 1]?.de === "bot" ? "hidden" : "visible" }} />
              <div className="bf-msg bot">{m.txt}</div>
            </div>
          ) : (
            <div key={i} className="bf-msg eu">{m.anexo && <Paperclip size={12} style={{ marginRight: 4 }} />}{m.txt}</div>
          )
        ))}
        <div ref={fim} />
      </div>

      <div className="bf-chat-foot">
        {erro && <div className="bf-erro" style={{ marginTop: 0, marginBottom: 8 }}>{erro}</div>}
        {etapa >= N ? (
          <button className="bf-btn" style={{ marginTop: 0 }} disabled={enviando} onClick={enviar}>{enviando ? t.enviando : <>{t.enviar} <Send size={15} /></>}</button>
        ) : textual ? (
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            {q?.tipo === "texto_longo" ? (
              <textarea className="bf-input" autoFocus key={etapa} rows={2} value={rascunho} maxLength={5000} placeholder={t.digite} onChange={(e) => setRascunho(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); responder(false); } }} />
            ) : (
              <input className="bf-input" autoFocus key={etapa} type={etapa === -1 ? "email" : "text"} value={rascunho} maxLength={etapa === -1 ? 200 : 500} placeholder={etapa === -2 ? t.nome : etapa === -1 ? t.email : t.digite} onChange={(e) => setRascunho(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); responder(false); } }} />
            )}
            {podePular && <button className="bf-ghost" onClick={() => responder(true)}>{t.pular}</button>}
            <button className="bf-send" onClick={() => responder(false)} aria-label={t.proximo}><Send size={16} /></button>
          </div>
        ) : (
          <div>
            <CampoResposta q={q} t={t} valor={resp[q.id]} onValor={(v) => setResp((p) => ({ ...p, [q.id]: v }))}
              arquivos={arquivos[q.id]} onArquivos={(l) => setArquivos((p) => ({ ...p, [q.id]: l }))} onErro={setErro} />
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              {podePular && <button className="bf-ghost" onClick={() => responder(true)}>{t.pular}</button>}
              <button className="bf-btn" style={{ marginTop: 0 }} onClick={() => responder(false)}>{t.confirmar} <ArrowRight size={15} /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
