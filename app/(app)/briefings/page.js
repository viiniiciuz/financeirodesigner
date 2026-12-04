"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Link2, ChevronDown, ChevronRight, ArrowUp, ArrowDown, Paperclip, Wand2, Power } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/lib/useAuth";
import { Button, Card, EmptyState, IconBtn, Badge, Modal, Field, Input, Select, TextArea } from "@/components/ui";
import { TIPOS_BRIEFING, TIPOS_PERGUNTA, TEM_OPCOES, MODELO_INFO, CORES_DESTAQUE, IDIOMAS, FORMATOS, perguntasSugeridas, novoId } from "@/lib/briefings";
import { ListOrdered, MessagesSquare, Sun, Moon, Check } from "lucide-react";

const dataHora = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

export default function BriefingsPage() {
  const { userId } = useAuth();
  const [aba, setAba] = useState("meus");
  const [briefings, setBriefings] = useState([]);
  const [respostas, setRespostas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [faltaMigracao, setFaltaMigracao] = useState(false);
  const [editando, setEditando] = useState(null);
  const [aberto, setAberto] = useState({});
  const [copiado, setCopiado] = useState(null);
  const [faltaAparencia, setFaltaAparencia] = useState(false);

  useEffect(() => {
    try { if (new URLSearchParams(window.location.search).get("aba") === "respostas") setAba("respostas"); } catch {}
  }, []);
  useEffect(() => { if (userId) load(); }, [userId]);

  async function load() {
    setLoading(true);
    const [b, r] = await Promise.all([
      supabase.from("briefings").select("*").order("created_at", { ascending: false }),
      supabase.from("briefing_respostas").select("*").order("created_at", { ascending: false }),
    ]);
    setFaltaMigracao(!!(b.error || r.error));
    const teste = await supabase.from("briefings").select("formato").limit(1);
    setFaltaAparencia(!!teste.error);
    setBriefings(b.data || []); setRespostas(r.data || []);
    setLoading(false);
  }

  const trocar = (a) => { setAba(a); try { window.history.replaceState(null, "", a === "respostas" ? "/briefings?aba=respostas" : "/briefings"); } catch {} };
  const linkDe = (b) => `${window.location.origin}/b/${b.token}`;
  const copiar = async (b) => {
    try { await navigator.clipboard.writeText(linkDe(b)); setCopiado(b.id); setTimeout(() => setCopiado(null), 2000); }
    catch { prompt("Copie o link:", linkDe(b)); }
  };

  const salvar = async (f) => {
    if (!f.titulo.trim()) { alert("Dê um título ao briefing."); return; }
    const perguntas = f.perguntas
      .map((q) => ({ ...q, texto: q.texto.trim(), ...(TEM_OPCOES(q.tipo) ? { opcoes: (q.opcoes || []).map((o) => o.trim()).filter(Boolean) } : {}) }))
      .filter((q) => q.texto);
    if (perguntas.some((q) => TEM_OPCOES(q.tipo) && q.opcoes.length < 2)) { alert("Perguntas de escolha precisam de pelo menos 2 opções."); return; }
    if (perguntas.length === 0) { alert("Adicione pelo menos uma pergunta."); return; }
    const payload = { titulo: f.titulo.trim(), tipo: f.tipo, descricao: f.descricao || null, perguntas, user_id: userId };
    if (!faltaAparencia) Object.assign(payload, { para: f.para?.trim() || null, formato: f.formato, idioma: f.idioma, cor: f.cor || null, tema: f.tema });
    const { error } = f.id
      ? await supabase.from("briefings").update(payload).eq("id", f.id)
      : await supabase.from("briefings").insert(payload);
    if (error) { alert("Não foi possível salvar. Tente novamente."); return; }
    setEditando(null); load();
  };
  const alternarAtivo = async (b) => { await supabase.from("briefings").update({ ativo: !b.ativo }).eq("id", b.id); load(); };
  const excluir = async (b) => {
    if (!confirm(`Excluir o briefing "${b.titulo}" e todas as respostas dele?`)) return;
    const paths = respostas.filter((r) => r.briefing_id === b.id).flatMap((r) => (r.respostas || []).flatMap((x) => (x.arquivos || []).map((a) => a.path)));
    if (paths.length) await supabase.storage.from("briefings").remove(paths);
    await supabase.from("briefings").delete().eq("id", b.id); load();
  };

  const naoLidas = respostas.filter((r) => !r.lida).length;

  return (
    <div>
      <div className="section-head">
        <div>
          <div className="section-title">Briefings</div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>Crie questionários e receba as respostas dos clientes por link</div>
        </div>
        <Button onClick={() => setEditando({})} disabled={faltaMigracao}><Plus size={14} /> Novo briefing</Button>
      </div>

      {faltaMigracao && (
        <Card style={{ padding: 16, marginBottom: 16, borderColor: "var(--danger)" }}>
          <b>Falta uma atualização no banco.</b> <span style={{ color: "var(--muted)", fontSize: 13.5 }}>Abra o Supabase &rarr; SQL Editor, cole o conteúdo do arquivo <code>supabase/migracao-006-briefings.sql</code> e clique em Run. Depois recarregue esta página.</span>
        </Card>
      )}

      <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
        <button className={`chip ${aba === "respostas" ? "chip-active" : ""}`} onClick={() => trocar("respostas")}>Respostas ({respostas.length}){naoLidas > 0 ? ` · ${naoLidas} nova${naoLidas > 1 ? "s" : ""}` : ""}</button>
        <button className={`chip ${aba === "meus" ? "chip-active" : ""}`} onClick={() => trocar("meus")}>Meus briefings ({briefings.length})</button>
      </div>

      {loading ? <div style={{ color: "var(--muted)" }}>Carregando…</div> : aba === "meus" ? (
        briefings.length === 0 ? (
          <Card style={{ padding: 0 }}><EmptyState text="Nenhum briefing ainda. Crie um, copie o link e mande pro cliente." action={!faltaMigracao && <Button onClick={() => setEditando({})}><Plus size={14} /> Criar briefing</Button>} /></Card>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {briefings.map((b) => {
              const qtd = respostas.filter((r) => r.briefing_id === b.id).length;
              const open = aberto[b.id];
              return (
                <Card key={b.id} style={{ padding: 0, overflow: "hidden", opacity: b.ativo ? 1 : 0.65 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", flexWrap: "wrap" }}>
                    <button onClick={() => setAberto((p) => ({ ...p, [b.id]: !p[b.id] }))} style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", color: "var(--text)", cursor: "pointer", fontFamily: "inherit", flex: "1 1 240px", textAlign: "left", padding: 0 }}>
                      {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{b.titulo}</span>
                    </button>
                    {b.tipo && <Badge>{b.tipo}</Badge>}
                    <span style={{ fontSize: 12, color: "var(--muted)" }}>{(b.perguntas || []).length} perguntas</span>
                    <Badge color="#7FB89A" bg="rgba(127,184,154,0.14)">{qtd} resposta{qtd === 1 ? "" : "s"}</Badge>
                    {!b.ativo && <Badge color="#8B96AB">Link desativado</Badge>}
                    <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
                      <Button size="sm" variant="secondary" onClick={() => copiar(b)} disabled={!b.ativo}><Link2 size={13} /> {copiado === b.id ? "Copiado!" : "Copiar link"}</Button>
                      <IconBtn icon={Power} title={b.ativo ? "Desativar link" : "Ativar link"} onClick={() => alternarAtivo(b)} />
                      <IconBtn icon={Pencil} title="Editar" onClick={() => setEditando(b)} />
                      <IconBtn icon={Trash2} title="Excluir" danger onClick={() => excluir(b)} />
                    </div>
                  </div>
                  {open && (
                    <div style={{ padding: "0 16px 16px 40px", fontSize: 13.5, display: "flex", flexDirection: "column", gap: 6 }}>
                      {b.descricao && <div style={{ color: "var(--muted)", marginBottom: 4 }}>{b.descricao}</div>}
                      {(b.perguntas || []).map((q, i) => (
                        <div key={q.id || i}>
                          {i + 1}. {q.texto}{q.obrigatoria ? " *" : ""}
                          {q.tipo === "anexo" && <span style={{ color: "var(--muted)", fontSize: 12 }}> <Paperclip size={11} /> anexo</span>}
                          {TEM_OPCOES(q.tipo) && <span style={{ color: "var(--muted)", fontSize: 12 }}> ({(q.opcoes || []).join(" · ")})</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <Respostas respostas={respostas} briefings={briefings} onMudou={load} />
      )}

      {editando && <BriefingForm item={editando} faltaAparencia={faltaAparencia} onClose={() => setEditando(null)} onSave={salvar} />}
    </div>
  );
}

function Respostas({ respostas, briefings, onMudou }) {
  const [aberta, setAberta] = useState(null);
  const [links, setLinks] = useState({});
  const titulo = (r) => briefings.find((b) => b.id === r.briefing_id)?.titulo || "Briefing";

  const abrir = async (r) => {
    if (aberta === r.id) { setAberta(null); return; }
    setAberta(r.id);
    if (!r.lida) { await supabase.from("briefing_respostas").update({ lida: true }).eq("id", r.id); onMudou(); }
    const paths = (r.respostas || []).flatMap((x) => (x.arquivos || []).map((a) => a.path)).filter((p) => !links[p]);
    if (paths.length) {
      const { data } = await supabase.storage.from("briefings").createSignedUrls(paths, 60 * 60);
      const novos = {};
      (data || []).forEach((d) => { if (d.signedUrl) novos[d.path] = d.signedUrl; });
      setLinks((p) => ({ ...p, ...novos }));
    }
  };
  const excluir = async (r) => {
    if (!confirm(`Excluir a resposta de ${r.nome_cliente || "cliente"}?`)) return;
    const paths = (r.respostas || []).flatMap((x) => (x.arquivos || []).map((a) => a.path));
    if (paths.length) await supabase.storage.from("briefings").remove(paths);
    await supabase.from("briefing_respostas").delete().eq("id", r.id);
    onMudou();
  };

  if (respostas.length === 0) return <Card style={{ padding: 0 }}><EmptyState text="Nenhuma resposta ainda. Quando um cliente responder, ela aparece aqui e você recebe um aviso no sino." /></Card>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {respostas.map((r) => (
        <Card key={r.id} style={{ padding: 0, overflow: "hidden", borderColor: r.lida ? undefined : "var(--lime)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", flexWrap: "wrap" }}>
            <button onClick={() => abrir(r)} style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", color: "var(--text)", cursor: "pointer", fontFamily: "inherit", flex: "1 1 240px", textAlign: "left", padding: 0 }}>
              {aberta === r.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span><b>{r.nome_cliente || "Cliente"}</b> <span style={{ color: "var(--muted)" }}>respondeu</span> {titulo(r)}</span>
            </button>
            {!r.lida && <Badge color="var(--accent-text)">Nova</Badge>}
            <span style={{ fontSize: 12, color: "var(--muted)" }}>{dataHora(r.created_at)}</span>
            <IconBtn icon={Trash2} title="Excluir resposta" danger onClick={() => excluir(r)} />
          </div>
          {aberta === r.id && (
            <div style={{ padding: "0 16px 16px 40px", display: "flex", flexDirection: "column", gap: 14 }}>
              {r.email_cliente && <div style={{ fontSize: 13, color: "var(--muted)" }}>✉️ {r.email_cliente}</div>}
              {(r.respostas || []).map((x, i) => (
                <div key={i}>
                  <div style={{ fontSize: 12.5, color: "var(--muted)", fontWeight: 600 }}>{x.pergunta}</div>
                  {x.tipo === "anexo" ? (
                    (x.arquivos || []).length === 0 ? <div style={{ fontSize: 13.5 }}>—</div> : (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                        {x.arquivos.map((a) => (
                          <a key={a.path} href={links[a.path]} target="_blank" rel="noreferrer" className="chip" style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}>
                            <Paperclip size={12} /> {a.nome}
                          </a>
                        ))}
                      </div>
                    )
                  ) : (
                    <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap", marginTop: 2 }}>{x.resposta || "—"}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

function BriefingForm({ item, faltaAparencia, onClose, onSave }) {
  const novo = !item.id;
  const [f, setF] = useState({
    id: item.id || null,
    titulo: item.titulo ?? (MODELO_INFO[item.tipo || TIPOS_BRIEFING[0]]?.titulo || ""),
    tipo: item.tipo || TIPOS_BRIEFING[0],
    descricao: item.descricao ?? (MODELO_INFO[item.tipo || TIPOS_BRIEFING[0]]?.descricao || ""),
    perguntas: item.perguntas?.length ? item.perguntas : perguntasSugeridas(item.tipo || TIPOS_BRIEFING[0]),
    para: item.para || "",
    formato: item.formato || "passo",
    idioma: item.idioma || "pt",
    cor: item.cor || "",
    tema: item.tema || "claro",
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const setQ = (id, k, v) => set("perguntas", f.perguntas.map((q) => (q.id === id ? { ...q, [k]: v } : q)));
  const mover = (idx, d) => {
    const arr = [...f.perguntas]; const j = idx + d;
    if (j < 0 || j >= arr.length) return;
    [arr[idx], arr[j]] = [arr[j], arr[idx]]; set("perguntas", arr);
  };
  const usarSugeridas = () => {
    if (f.perguntas.some((q) => q.texto.trim()) && !confirm("Trocar as perguntas atuais pelas sugeridas para este tipo?")) return;
    const info = MODELO_INFO[f.tipo] || {};
    setF((p) => ({ ...p, perguntas: perguntasSugeridas(f.tipo), titulo: p.titulo.trim() ? p.titulo : info.titulo || p.titulo, descricao: p.descricao.trim() ? p.descricao : info.descricao || p.descricao }));
  };
  // "Começar com": em branco ou um modelo pronto
  const comecarCom = (tipo) => {
    if (f.perguntas.some((q) => q.texto.trim()) && !confirm("Trocar as perguntas atuais pelas deste modelo?")) return;
    if (!tipo) { setF((p) => ({ ...p, tipo: "Outro", titulo: "", descricao: "", perguntas: [{ id: novoId(), texto: "", tipo: "texto_longo", obrigatoria: true }] })); return; }
    const info = MODELO_INFO[tipo] || {};
    setF((p) => ({ ...p, tipo, perguntas: perguntasSugeridas(tipo), titulo: info.titulo || `Briefing de ${tipo.toLowerCase()}`, descricao: info.descricao || "" }));
  };
  const rotulo = { fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--muted)", margin: "18px 0 8px" };
  const pill = (ativo) => ({ display: "inline-flex", alignItems: "center", gap: 6 });

  return (
    <Modal title={f.id ? "Editar briefing" : "Novo briefing"} width={720} onClose={onClose}>
      {novo && (
        <>
          <div style={{ ...rotulo, marginTop: 0 }}>Começar com</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className={`chip ${f.tipo === "Outro" ? "chip-active" : ""}`} onClick={() => comecarCom(null)}>Em branco</button>
            {TIPOS_BRIEFING.filter((t) => t !== "Outro").map((t) => (
              <button key={t} type="button" className={`chip ${f.tipo === t ? "chip-active" : ""}`} onClick={() => comecarCom(t)}>{t}</button>
            ))}
          </div>
        </>
      )}

      <div className="form-grid" style={{ marginTop: 16 }}>
        <Field label="Título"><Input value={f.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ex.: Briefing de identidade visual" /></Field>
        <Field label="Para (nome do cliente, opcional)"><Input value={f.para} onChange={(e) => set("para", e.target.value)} placeholder="Ex.: Studio Norte" disabled={faltaAparencia} /></Field>
        {!novo && <Field label="Tipo de briefing"><Select value={f.tipo} onChange={(e) => set("tipo", e.target.value)}>{TIPOS_BRIEFING.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>}
        <Field label="Mensagem de abertura (opcional)" full><TextArea value={f.descricao} onChange={(e) => set("descricao", e.target.value)} placeholder="Aparece na tela de abertura. Ex.: Responda com calma, leva uns 10 minutos." /></Field>
      </div>

      {faltaAparencia ? (
        <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 14, padding: 12, border: "1px dashed var(--border-strong)", borderRadius: 12 }}>
          Para escolher formato, idioma e cores, rode no Supabase o arquivo <code>supabase/migracao-007-briefing-aparencia.sql</code>.
        </div>
      ) : (
        <>
          <div style={rotulo}>Como o cliente vê</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {FORMATOS.map((fm) => {
              const Icon = fm.value === "passo" ? ListOrdered : MessagesSquare;
              const ativo = f.formato === fm.value;
              return (
                <button key={fm.value} type="button" onClick={() => set("formato", fm.value)} style={{ textAlign: "left", padding: 14, borderRadius: 16, cursor: "pointer", fontFamily: "inherit", color: "var(--text)", background: ativo ? "var(--hover)" : "var(--surface2)", border: `1.5px solid ${ativo ? "var(--lime)" : "var(--border)"}` }}>
                  <Icon size={18} style={{ color: ativo ? "var(--accent-text)" : "var(--muted)" }} />
                  <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 6 }}>{fm.label}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{fm.sub}</div>
                </button>
              );
            })}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <div style={rotulo}>Idioma do formulário</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {IDIOMAS.map(([k, l]) => <button key={k} type="button" className={`chip ${f.idioma === k ? "chip-active" : ""}`} onClick={() => set("idioma", k)}>{l}</button>)}
              </div>
            </div>
            <div>
              <div style={rotulo}>Modo de cor</div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className={`chip ${f.tema === "claro" ? "chip-active" : ""}`} style={pill()} onClick={() => set("tema", "claro")}><Sun size={12} /> Claro</button>
                <button type="button" className={`chip ${f.tema === "escuro" ? "chip-active" : ""}`} style={pill()} onClick={() => set("tema", "escuro")}><Moon size={12} /> Escuro</button>
              </div>
            </div>
          </div>

          <div style={rotulo}>Cor de destaque</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className={`chip ${!f.cor ? "chip-active" : ""}`} onClick={() => set("cor", "")}>Da plataforma</button>
            {CORES_DESTAQUE.map((c) => (
              <button key={c} type="button" onClick={() => set("cor", c)} title={c} style={{ width: 26, height: 26, borderRadius: 99, background: c, border: "none", cursor: "pointer", outline: f.cor === c ? "2px solid var(--text)" : "none", outlineOffset: 2, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                {f.cor === c && <Check size={13} />}
              </button>
            ))}
            <label title="Outra cor" style={{ width: 26, height: 26, borderRadius: 99, overflow: "hidden", cursor: "pointer", background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)", outline: f.cor && !CORES_DESTAQUE.includes(f.cor) ? "2px solid var(--text)" : "none", outlineOffset: 2, position: "relative" }}>
              <input type="color" value={f.cor || "#2563EB"} onChange={(e) => set("cor", e.target.value)} style={{ opacity: 0, position: "absolute", inset: 0, cursor: "pointer" }} />
            </label>
          </div>
        </>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "18px 0 10px", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>Perguntas</div>
        <Button size="sm" variant="ghost" onClick={usarSugeridas}><Wand2 size={13} /> Usar perguntas sugeridas para {f.tipo}</Button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {f.perguntas.map((q, idx) => (
          <div key={q.id} style={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 14, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 12.5, color: "var(--muted)", width: 18 }}>{idx + 1}.</span>
              <Input value={q.texto} onChange={(e) => setQ(q.id, "texto", e.target.value)} placeholder="Escreva a pergunta" />
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", paddingLeft: 26 }}>
              <Select value={q.tipo} onChange={(e) => set("perguntas", f.perguntas.map((x) => (x.id === q.id ? { ...x, tipo: e.target.value, opcoes: TEM_OPCOES(e.target.value) ? x.opcoes || ["Opção 1", "Opção 2"] : undefined } : x)))} style={{ width: "auto", padding: "6px 10px", fontSize: 12.5 }}>
                {TIPOS_PERGUNTA.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--muted)", cursor: "pointer" }}>
                <input type="checkbox" checked={!!q.obrigatoria} onChange={(e) => setQ(q.id, "obrigatoria", e.target.checked)} /> Obrigatória
              </label>
              <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                <IconBtn icon={ArrowUp} title="Subir" onClick={() => mover(idx, -1)} />
                <IconBtn icon={ArrowDown} title="Descer" onClick={() => mover(idx, 1)} />
                <IconBtn icon={Trash2} title="Remover pergunta" danger onClick={() => set("perguntas", f.perguntas.filter((x) => x.id !== q.id))} />
              </div>
            </div>
            {TEM_OPCOES(q.tipo) && (
              <div style={{ paddingLeft: 26 }}>
                <TextArea value={(q.opcoes || []).join("\n")} onChange={(e) => setQ(q.id, "opcoes", e.target.value.split("\n"))} placeholder="Uma opção por linha" style={{ minHeight: 60, fontSize: 12.5 }} />
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>Uma opção por linha</div>
              </div>
            )}
          </div>
        ))}
      </div>
      <Button variant="secondary" size="sm" style={{ marginTop: 10 }} onClick={() => set("perguntas", [...f.perguntas, { id: novoId(), texto: "", tipo: "texto_longo", obrigatoria: false }])}><Plus size={13} /> Adicionar pergunta</Button>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button onClick={() => onSave(f)}>Salvar</Button>
      </div>
    </Modal>
  );
}
