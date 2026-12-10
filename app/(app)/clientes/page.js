"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, CalendarDays, Repeat, Check } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/lib/useAuth";
import ConfirmarMensalidade from "@/components/ConfirmarMensalidade";
import { Button, Card, EmptyState, IconBtn, Tag, Badge, Modal, Field, Input, Select, TextArea, CurrencyInput } from "@/components/ui";
import { TIPO_CONTRATACAO, toBRL, toBRDate, sumPagamentos, colorForName, limparVazios, mensalidadesAbertas, confirmarMensalidade, todayISO } from "@/lib/helpers";

const norm = (s) => String(s || "").trim().toLowerCase();

// Data (dd/mm/aaaa) do dia "dia" no mês seguinte ao atual
function diaNoProximoMes(dia) {
  const h = new Date(); const y = h.getMonth() === 11 ? h.getFullYear() + 1 : h.getFullYear(); const m = (h.getMonth() + 1) % 12;
  const d = Math.min(dia, new Date(y, m + 1, 0).getDate());
  return `${String(d).padStart(2, "0")}/${String(m + 1).padStart(2, "0")}/${y}`;
}

// Próxima data de um pagamento que se repete todo mês no dia "dia" (ajusta meses curtos)
function proximoPagamento(dia) {
  const hoje = new Date();
  let y = hoje.getFullYear(), m = hoje.getMonth();
  const ultimo = (yy, mm) => new Date(yy, mm + 1, 0).getDate();
  let d = Math.min(dia, ultimo(y, m));
  if (d < hoje.getDate()) { m += 1; if (m > 11) { m = 0; y += 1; } d = Math.min(dia, ultimo(y, m)); }
  return `${String(d).padStart(2, "0")}/${String(m + 1).padStart(2, "0")}/${y}`;
}

// Monta uma lista só: cada empresa vira um item "empresa" (junto com o cliente de mesmo nome,
// se existir) e cada cliente sem empresa vira um item "cliente".
function montarLista(clientes, empresas) {
  const porNome = {};
  clientes.forEach((c) => { porNome[norm(c.nome)] = porNome[norm(c.nome)] || c; });
  const usados = new Set();
  const lista = empresas.map((e) => {
    const gemeo = porNome[norm(e.nome)] || null;
    if (gemeo) usados.add(gemeo.id);
    return { key: "e" + e.id, tipo: "empresa", nome: e.nome, empresa: e, cliente: gemeo };
  });
  clientes.forEach((c) => { if (!usados.has(c.id)) lista.push({ key: "c" + c.id, tipo: "cliente", nome: c.nome, cliente: c }); });
  return lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export default function ClientesPage() {
  const { userId } = useAuth();
  const [clientes, setClientes] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [demandas, setDemandas] = useState([]);
  const [pagamentos, setPagamentos] = useState([]);
  const [trabalhos, setTrabalhos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [faltaMigracao, setFaltaMigracao] = useState(false);
  const [filtro, setFiltro] = useState("todos");
  const [modal, setModal] = useState(null);

  useEffect(() => { if (userId) load(); }, [userId]);

  const [confirmando, setConfirmando] = useState(null);

  async function load() {
    setLoading(true);
    const [c, e, d, p, t, teste] = await Promise.all([
      supabase.from("clientes").select("*").order("created_at", { ascending: true }),
      supabase.from("empresas").select("*").order("created_at", { ascending: true }),
      supabase.from("demandas_freela").select("id, cliente, valor_total"),
      supabase.from("pagamentos_freela").select("demanda_id, valor"),
      supabase.from("trabalhos_empresa").select("empresa_id, valor, servico, mes_referencia"),
      supabase.from("clientes").select("valor_contrato").limit(1),
    ]);
    setClientes(c.data || []); setEmpresas(e.data || []); setDemandas(d.data || []); setPagamentos(p.data || []); setTrabalhos(t.data || []);
    setFaltaMigracao(!!teste.error);
    setLoading(false);
  }

  const erro = () => alert("Não foi possível salvar. Tente novamente.");

  const save = async (f) => {
    if (!f.nome.trim()) { alert("Preencha o nome."); return; }
    if (f.tipo === "cliente") {
      const payload = limparVazios({ nome: f.nome.trim(), empresa_texto: f.empresa_texto, whatsapp: f.whatsapp, email: f.email, valor_contrato: f.valor_contrato, data_pagamento: f.data_pagamento, user_id: userId });
      const { error } = f.clienteId
        ? await supabase.from("clientes").update(payload).eq("id", f.clienteId)
        : await supabase.from("clientes").insert(payload);
      if (error) return erro();
    } else {
      const payload = limparVazios({
        nome: f.nome.trim(), responsavel: f.responsavel, telefone: f.whatsapp, email: f.email, valor_padrao: f.valor_contrato, data_pagamento: f.data_pagamento,
        tipo_contratacao: f.tipo_contratacao, ativo: f.ativo, observacoes: f.observacoes, cor: f.cor || colorForName(f.nome), user_id: userId,
      }, ["valor_padrao"]);
      if (f.valor_hora !== "" && f.valor_hora !== undefined) payload.valor_hora = Number(f.valor_hora);
      else if (f.empresaId && f.tinhaValorHora) payload.valor_hora = null;
      const { error } = f.empresaId
        ? await supabase.from("empresas").update(payload).eq("id", f.empresaId)
        : await supabase.from("empresas").insert(payload);
      if (error) return erro();
      // Mantém um cliente com o mesmo nome, usado nas demandas freela
      const gemeo = { nome: f.nome.trim(), whatsapp: f.whatsapp || null, email: f.email || null, user_id: userId };
      if (f.clienteId) await supabase.from("clientes").update(gemeo).eq("id", f.clienteId);
      else await supabase.from("clientes").insert(gemeo);
    }
    setModal(null); load();
  };

  const remove = async (item) => {
    if (!confirm(`Excluir ${item.tipo === "empresa" ? "a empresa" : "o cliente"} "${item.nome}"?`)) return;
    if (item.empresa) await supabase.from("empresas").delete().eq("id", item.empresa.id);
    if (item.cliente) await supabase.from("clientes").delete().eq("id", item.cliente.id);
    load();
  };

  const lista = montarLista(clientes, empresas).filter((i) => filtro === "todos" || i.tipo === filtro);

  return (
    <div>
      <div className="section-head">
        <div className="section-title">Clientes</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {[["todos", "Todos"], ["cliente", "Clientes"], ["empresa", "Empresas"]].map(([k, l]) => (
            <button key={k} className={`chip ${filtro === k ? "chip-active" : ""}`} onClick={() => setFiltro(k)}>{l}</button>
          ))}
          <Button onClick={() => setModal({})}><Plus size={14} /> Novo cadastro</Button>
        </div>
      </div>

      {faltaMigracao && (
        <Card style={{ padding: 16, marginBottom: 16, borderColor: "var(--danger)" }}>
          <b>Falta uma atualização no banco.</b> <span style={{ color: "var(--muted)", fontSize: 13.5 }}>Abra o Supabase &rarr; SQL Editor, cole o conteúdo do arquivo <code>supabase/migracao-006-briefings.sql</code> e clique em Run. Sem ela, o valor do contrato e a data do pagamento não são salvos.</span>
        </Card>
      )}

      {loading ? <div style={{ color: "var(--muted)" }}>Carregando…</div> : lista.length === 0 ? (
        <Card style={{ padding: 0 }}><EmptyState text="Nenhum cadastro aqui ainda." action={<Button onClick={() => setModal({})}><Plus size={14} /> Cadastrar</Button>} /></Card>
      ) : (
        <div className="cards-grid">
          {lista.map((item) => {
            const e = item.empresa, c = item.cliente;
            const servicos = demandas.filter((d) => norm(d.cliente) === norm(item.nome));
            const freelaTotal = servicos.reduce((a, s) => a + Number(s.valor_total || 0), 0);
            const freelaRecebido = servicos.reduce((a, s) => a + sumPagamentos(pagamentos.filter((p) => p.demanda_id === s.id)), 0);
            const empresaTotal = e ? trabalhos.filter((t) => t.empresa_id === e.id).reduce((a, t) => a + Number(t.valor || 0), 0) : 0;
            const valorContrato = e ? e.valor_padrao : c?.valor_contrato;
            const dataPagamento = e ? e.data_pagamento : c?.data_pagamento;
            const telefone = e ? e.telefone || c?.whatsapp : c?.whatsapp;
            const email = e ? e.email || c?.email : c?.email;
            return (
              <Card key={item.key} style={{ padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    {e ? <Tag nome={e.nome} cor={e.cor || colorForName(e.nome)} /> : <div style={{ fontWeight: 700, fontSize: 14.5 }}>{c.nome}</div>}
                    <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {e && !e.ativo && <Badge color="#8B96AB">Inativa</Badge>}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <IconBtn icon={Pencil} title="Editar" onClick={() => setModal(item)} />
                    <IconBtn icon={Trash2} title="Excluir" danger onClick={() => remove(item)} />
                  </div>
                </div>
                <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 3 }}>
                  {c?.empresa_texto && !e && <div>🏢 {c.empresa_texto}</div>}
                  {e?.responsavel && <div>👤 {e.responsavel}</div>}
                  {telefone && <div>📱 {telefone}</div>}
                  {email && <div>✉️ {email}</div>}
                  {e && <div>Contratação: {e.tipo_contratacao}</div>}
                </div>
                {(() => {
                  const mensal = e && e.tipo_contratacao === "Mensal";
                  const aberta = mensal ? mensalidadesAbertas([e], trabalhos)[0] : null;
                  const dia = dataPagamento ? parseInt(String(dataPagamento).slice(8, 10), 10) : null;
                  if (!valorContrato && !dataPagamento && !e?.valor_hora) return null;
                  const linha = { display: "flex", alignItems: "center", gap: 8, fontSize: 13 };
                  return (
                    <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                      {e?.valor_hora ? <>
                        <div style={{ fontWeight: 700, fontSize: 20 }}>{toBRL(e.valor_hora)}/hora</div>
                        {valorContrato ? <div style={{ fontSize: 12.5, color: "var(--muted)" }}>Previsto no mês: {toBRL(valorContrato)}</div> : null}
                      </> : valorContrato ? <div style={{ fontWeight: 700, fontSize: 20 }}>{toBRL(valorContrato)}{mensal ? "/mês" : ""}</div> : null}
                      {dataPagamento && mensal && dia ? <>
                        <div style={linha}><Repeat size={14} /> Vencimento: todo dia {dia}</div>
                        {aberta ? (
                          <div style={{ ...linha, flexWrap: "wrap" }}>
                            <CalendarDays size={14} style={{ color: aberta.status === "atrasado" ? "var(--danger)" : undefined }} />
                            <span style={{ color: aberta.status === "atrasado" ? "var(--danger)" : undefined, fontWeight: aberta.status === "atrasado" ? 700 : 400 }}>
                              {aberta.status === "atrasado" ? "Atrasado" : "Próximo pagamento"}: {toBRDate(aberta.vencimento)}
                            </span>
                            <button className="fin-link" onClick={() => setConfirmando(aberta)}><Check size={14} /> Confirmar pagamento</button>
                          </div>
                        ) : (
                          <div style={linha}><CalendarDays size={14} /> {String(dataPagamento).slice(0, 7) > todayISO().slice(0, 7) ? `Primeiro pagamento: ${toBRDate(dataPagamento)}` : <>Próximo pagamento: {diaNoProximoMes(dia)} <span style={{ color: "var(--success)", fontWeight: 700 }}>· mês pago</span></>}</div>
                        )}
                      </> : dataPagamento ? <div style={linha}><CalendarDays size={14} /> Pagamento: {toBRDate(dataPagamento)}</div> : null}
                    </div>
                  );
                })()}
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)", display: "grid", gridTemplateColumns: e ? "1fr" : "1fr 1fr", gap: 10 }}>
                  <div style={{ minWidth: 0 }}><div style={{ fontSize: 11, color: "var(--muted)" }}>Faturado</div><div style={{ fontWeight: 700, fontSize: 13, whiteSpace: "nowrap" }}>{toBRL(e ? empresaTotal : freelaTotal)}</div></div>
                  {!e && <div style={{ minWidth: 0 }}><div style={{ fontSize: 11, color: "var(--muted)" }}>Pendente (freela)</div><div style={{ fontWeight: 700, fontSize: 13, color: "#D1A85F", whiteSpace: "nowrap" }}>{toBRL(freelaTotal - freelaRecebido)}</div></div>}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {confirmando && <ConfirmarMensalidade m={confirmando} onClose={() => setConfirmando(null)} onConfirm={async (d) => {
        const { error } = await confirmarMensalidade(supabase, userId, confirmando, d);
        if (error) return alert("Não foi possível confirmar. Tente novamente.");
        setConfirmando(null); load();
      }} />}
      {modal && <CadastroForm item={modal} onClose={() => setModal(null)} onSave={save} />}
    </div>
  );
}

function CadastroForm({ item, onClose, onSave }) {
  const e = item.empresa, c = item.cliente;
  const [f, setF] = useState({
    tipo: item.tipo || "cliente",
    empresaId: e?.id || null, clienteId: c?.id || null,
    nome: item.nome || "",
    empresa_texto: c?.empresa_texto || "",
    whatsapp: (e ? e.telefone || c?.whatsapp : c?.whatsapp) || "",
    email: (e ? e.email || c?.email : c?.email) || "",
    valor_contrato: (e ? e.valor_padrao : c?.valor_contrato) ?? "",
    valor_hora: e?.valor_hora ?? "", tinhaValorHora: e?.valor_hora != null,
    data_pagamento: (e ? e.data_pagamento : c?.data_pagamento) || "",
    responsavel: e?.responsavel || "",
    tipo_contratacao: e?.tipo_contratacao || "Mensal",
    ativo: e ? e.ativo : true,
    observacoes: e?.observacoes || "",
    cor: e?.cor || null,
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const editandoEmpresa = !!e;
  const ehEmpresa = f.tipo === "empresa";

  return (
    <Modal title={item.key ? "Editar cadastro" : "Novo cadastro"} width={540} onClose={onClose}>
      <div className="form-grid">
        <Field label="Tipo" full>
          <div style={{ display: "flex", gap: 6 }}>
            {[["cliente", "Cliente"], ["empresa", "Empresa"]].map(([k, l]) => (
              <button key={k} type="button" disabled={editandoEmpresa && k === "cliente"} className={`chip ${f.tipo === k ? "chip-active" : ""}`} onClick={() => set("tipo", k)}>{l}</button>
            ))}
          </div>
          {editandoEmpresa && <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 6 }}>Uma empresa com trabalhos lançados não volta a ser cliente.</div>}
        </Field>
        <Field label="Nome" full><Input value={f.nome} onChange={(ev) => set("nome", ev.target.value)} /></Field>
        {ehEmpresa
          ? <Field label="Responsável"><Input value={f.responsavel} onChange={(ev) => set("responsavel", ev.target.value)} /></Field>
          : <Field label="Empresa (opcional)"><Input value={f.empresa_texto} onChange={(ev) => set("empresa_texto", ev.target.value)} /></Field>}
        <Field label={ehEmpresa ? "Telefone" : "WhatsApp"}><Input value={f.whatsapp} onChange={(ev) => set("whatsapp", ev.target.value)} /></Field>
        <Field label="E-mail" full={!ehEmpresa}><Input value={f.email} onChange={(ev) => set("email", ev.target.value)} /></Field>
        {ehEmpresa && <Field label="Tipo de contratação"><Select value={f.tipo_contratacao} onChange={(ev) => set("tipo_contratacao", ev.target.value)}>{TIPO_CONTRATACAO.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>}
        {ehEmpresa && <Field label="Valor por hora (opcional)"><CurrencyInput value={f.valor_hora} onChange={(v) => set("valor_hora", v)} /></Field>}
        <Field label={ehEmpresa && f.valor_hora ? "Valor previsto no mês" : "Valor do contrato"}><CurrencyInput value={f.valor_contrato} onChange={(v) => set("valor_contrato", v)} /></Field>
        <Field label={ehEmpresa && f.tipo_contratacao === "Mensal" ? "Dia do pagamento (repete todo mês)" : "Data do pagamento"}><Input type="date" value={f.data_pagamento} onChange={(ev) => set("data_pagamento", ev.target.value)} /></Field>
        {ehEmpresa && <>
          <Field label="Status"><Select value={f.ativo ? "1" : "0"} onChange={(ev) => set("ativo", ev.target.value === "1")}><option value="1">Ativa</option><option value="0">Inativa</option></Select></Field>
          <Field label="Observações" full><TextArea value={f.observacoes} onChange={(ev) => set("observacoes", ev.target.value)} /></Field>
        </>}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button onClick={() => onSave(f)}>Salvar</Button>
      </div>
    </Modal>
  );
}
