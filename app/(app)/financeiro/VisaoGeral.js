"use client";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Circle, CircleDashed, CheckCircle2, MessageCircle, Paperclip, FileText, Plus, Pencil, Trash2, Wallet, User, Building2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/lib/useAuth";
import { Card, EmptyState, Button, IconBtn, Modal } from "@/components/ui";
import CobrancaModal from "@/components/CobrancaModal";
import { DemandaForm, PagamentosModal } from "./Freelas";
import { TrabalhoForm } from "./Empresas";
import ConfirmarMensalidade from "@/components/ConfirmarMensalidade";
import { MESES, toBRL, toBRDate, todayISO, statusFinanceiroEmpresa, statusFinanceiroFreela, sumPagamentos, urlSegura, limparVazios, mensalidadesAbertas, confirmarMensalidade } from "@/lib/helpers";

const diasAte = (iso) => {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - hoje) / 86400000);
};
const dataRelativa = (iso) => {
  const n = diasAte(iso);
  if (n === null) return "Sem data";
  if (n === 0) return "Hoje";
  if (n === -1) return "Ontem";
  if (n === 1) return "Amanhã";
  const [y, m, d] = iso.split("-");
  return y === String(new Date().getFullYear()) ? `${d}/${m}` : `${d}/${m}/${y}`;
};

const TAG = {
  Cliente: { cor: "#6F9BC8", icon: User },
  Empresa: { cor: "#A79BC9", icon: Building2 },
};
function TagTipo({ tipo }) {
  const t = TAG[tipo];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "1px 7px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, color: t.cor, background: `${t.cor}1F`, border: `1px solid ${t.cor}40` }}>
      <t.icon size={10} /> {tipo}
    </span>
  );
}

export default function Financeiro() {
  const { userId } = useAuth();
  const [aba, setAba] = useState("pagamentos");
  const [db, setDb] = useState({ demandas: [], pagamentos: [], trabalhos: [], empresas: [], clientes: [] });
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState(null);
  const [fechados, setFechados] = useState({});
  const [cobrando, setCobrando] = useState(null);
  const [novo, setNovo] = useState(false);
  const [formFreela, setFormFreela] = useState(null);
  const [formEmpresa, setFormEmpresa] = useState(null);
  const [pagFreela, setPagFreela] = useState(null);
  const [confirmando, setConfirmando] = useState(null);

  useEffect(() => {
    try { if (new URLSearchParams(window.location.search).get("aba") === "historico") setAba("historico"); } catch {}
  }, []);
  useEffect(() => { if (userId) load(); }, [userId]);

  async function load() {
    const [{ data: pf }, { data: df }, { data: te }, { data: emp }, { data: cli }, { data: cfg }] = await Promise.all([
      supabase.from("pagamentos_freela").select("*"),
      supabase.from("demandas_freela").select("*"),
      supabase.from("trabalhos_empresa").select("*"),
      supabase.from("empresas").select("*"),
      supabase.from("clientes").select("*"),
      supabase.from("config").select("*").eq("user_id", userId).maybeSingle(),
    ]);
    setDb({ pagamentos: pf || [], demandas: df || [], trabalhos: te || [], empresas: emp || [], clientes: cli || [] });
    setConfig(cfg || null);
    setLoading(false);
  }

  // ---------- Monta as linhas ----------
  const empresasMap = Object.fromEntries(db.empresas.map((e) => [e.id, e]));
  const demandasMap = Object.fromEntries(db.demandas.map((d) => [d.id, d]));
  const clientesMap = Object.fromEntries(db.clientes.map((c) => [(c.nome || "").trim().toLowerCase(), c]));
  const servicoDe = (d) => (d ? (d.servico === "Outros" ? d.servico_custom : d.servico) : "");
  const pagsDe = (id) => db.pagamentos.filter((p) => p.demanda_id === id);

  // Recebidos (cada pagamento é uma linha)
  const recebidos = [
    ...db.pagamentos.map((p) => { const d = demandasMap[p.demanda_id]; return { key: "p" + p.id, tipo: "Cliente", nome: d?.cliente || "—", servico: servicoDe(d), valor: p.valor, data: p.data, forma: p.forma, comprovante: p.comprovante_url, nf: null, demanda: d }; }),
    ...db.trabalhos.filter((t) => t.pago).map((t) => { const e = empresasMap[t.empresa_id]; return { key: "t" + t.id, tipo: "Empresa", nome: e?.nome || "—", servico: t.servico, valor: t.valor, data: t.data_pagamento || t.data, forma: t.forma_pagamento || "—", comprovante: t.comprovante_url, nf: t.nf_arquivo_url, trabalho: t }; }),
  ].sort((a, b) => (b.data || "").localeCompare(a.data || ""));

  // Em aberto (atrasado ou pendente)
  const emAberto = [];
  db.demandas.forEach((d) => {
    const pags = pagsDe(d.id);
    const st = statusFinanceiroFreela(d, pags);
    const saldo = Math.max(0, Number(d.valor_total || 0) - sumPagamentos(pags));
    if (st === "pago" || st === "cancelado" || saldo <= 0) return;
    emAberto.push({ key: "f" + d.id, tipo: "Cliente", nome: d.cliente, servico: servicoDe(d), saldo, total: Number(d.valor_total || 0), vencimento: d.vencimento_pagamento, status: st, telefone: clientesMap[(d.cliente || "").trim().toLowerCase()]?.whatsapp || "", demanda: d });
  });
  db.trabalhos.forEach((t) => {
    const st = statusFinanceiroEmpresa(t);
    if (st === "pago" || st === "cancelado") return;
    const e = empresasMap[t.empresa_id];
    emAberto.push({ key: "e" + t.id, tipo: "Empresa", nome: e?.nome || "—", contato: e?.responsavel || "", servico: t.servico, saldo: Number(t.valor || 0), total: Number(t.valor || 0), vencimento: t.data_prevista_pagamento, status: st, telefone: e?.telefone || "", trabalho: t });
  });
  mensalidadesAbertas(db.empresas, db.trabalhos).forEach((m) => {
    emAberto.push({ key: "m" + m.empresa.id + m.mes_referencia, tipo: "Empresa", nome: m.empresa.nome, contato: m.empresa.responsavel || "", servico: `Mensalidade ${MESES[Number(m.mes_referencia.slice(5, 7)) - 1]}${m.empresa.valor_hora ? " (previsto)" : ""}`, saldo: m.valor, total: m.valor, vencimento: m.vencimento, status: m.status, telefone: m.empresa.telefone || "", mensal: m });
  });
  emAberto.sort((a, b) => (a.vencimento || "9999").localeCompare(b.vencimento || "9999"));

  // O que foi pago aparece em "Pagamentos" só no mês do pagamento; depois fica só no Histórico
  const mesAtual = todayISO().slice(0, 7);
  const pagosNoMes = recebidos.filter((r) => (r.data || "").startsWith(mesAtual));

  let grupos;
  if (aba === "pagamentos") {
    grupos = [
      { key: "atrasado", label: "Atrasado", cor: "var(--danger)", modo: "aberto", itens: emAberto.filter((i) => i.status === "atrasado") },
      { key: "pendente", label: "Pendente", cor: "#D1A85F", modo: "aberto", itens: emAberto.filter((i) => i.status !== "atrasado") },
      { key: "pago", label: "Pago", cor: "var(--success)", modo: "pago", itens: pagosNoMes },
    ].filter((g) => g.itens.length);
  } else {
    const porMes = {};
    recebidos.forEach((r) => { const k = (r.data || "").slice(0, 7) || "sem"; (porMes[k] = porMes[k] || []).push(r); });
    grupos = Object.keys(porMes).sort().reverse().map((k) => ({ key: k, label: k === "sem" ? "Sem data" : `${MESES[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`, modo: "pago", itens: porMes[k] }));
  }

  const totalAberto = emAberto.reduce((a, r) => a + r.saldo, 0);
  const totalAtrasado = emAberto.filter((r) => r.status === "atrasado").reduce((a, r) => a + r.saldo, 0);
  const totalPagoMes = pagosNoMes.reduce((a, r) => a + Number(r.valor || 0), 0);

  // ---------- Ações ----------
  const salvarDemanda = async (item, entrada) => {
    const payload = limparVazios({ ...item, user_id: userId }, ["valor_total"]);
    let id = item.id;
    if (id) {
      const { error } = await supabase.from("demandas_freela").update(payload).eq("id", id);
      if (error) return alert("Não foi possível salvar. Tente novamente.");
    } else {
      delete payload.id;
      const { data, error } = await supabase.from("demandas_freela").insert(payload).select().single();
      if (error) return alert("Não foi possível salvar. Tente novamente.");
      id = data.id;
    }
    if (entrada && entrada.valor > 0) {
      await supabase.from("pagamentos_freela").insert({ demanda_id: id, user_id: userId, valor: entrada.valor, data: item.data_contratacao || todayISO(), forma: entrada.forma, descricao: "Entrada / início" });
    }
    setFormFreela(null); load();
  };
  const salvarTrabalho = async (item) => {
    const payload = limparVazios({ ...item, user_id: userId }, ["valor"]);
    let error;
    if (item.id) ({ error } = await supabase.from("trabalhos_empresa").update(payload).eq("id", item.id));
    else { delete payload.id; ({ error } = await supabase.from("trabalhos_empresa").insert(payload)); }
    if (error) return alert("Não foi possível salvar. Tente novamente.");
    setFormEmpresa(null); load();
  };
  const receber = async (i) => {
    if (i.demanda) { setPagFreela(i.demanda); return; }
    if (i.mensal) { setConfirmando(i.mensal); return; }
    if (!confirm(`Marcar ${toBRL(i.saldo)} de ${i.nome} como recebido hoje?`)) return;
    await supabase.from("trabalhos_empresa").update({ pago: true, data_pagamento: todayISO() }).eq("id", i.trabalho.id);
    load();
  };
  const editar = (i) => { if (i.demanda) setFormFreela(i.demanda); else if (i.trabalho) setFormEmpresa(i.trabalho); };
  const excluir = async (i) => {
    if (i.demanda) {
      if (!confirm(`Excluir a demanda de ${i.nome} e todos os pagamentos dela?`)) return;
      await supabase.from("demandas_freela").delete().eq("id", i.demanda.id);
    } else if (i.trabalho) {
      if (!confirm(`Excluir o trabalho de ${i.nome}?`)) return;
      await supabase.from("trabalhos_empresa").delete().eq("id", i.trabalho.id);
    }
    load();
  };
  const alternar = (k) => setFechados((p) => ({ ...p, [k]: !p[k] }));
  const trocar = (a) => { setAba(a); try { window.history.replaceState(null, "", a === "historico" ? "/financeiro?aba=historico" : "/financeiro"); } catch {} };

  return (
    <div>
      <div className="section-head">
        <div className="section-title">Financeiro</div>
        <Button onClick={() => setNovo(true)}><Plus size={14} /> Novo lançamento</Button>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 6 }}>
          <button className={`chip ${aba === "pagamentos" ? "chip-active" : ""}`} onClick={() => trocar("pagamentos")}>Pagamentos</button>
          <button className={`chip ${aba === "historico" ? "chip-active" : ""}`} onClick={() => trocar("historico")}>Histórico</button>
        </div>
        {aba === "pagamentos" && !loading && (
          <div style={{ fontSize: 12.5, color: "var(--muted)", display: "flex", gap: 16, flexWrap: "wrap" }}>
            {totalAtrasado > 0 && <span>Atrasado: <b style={{ color: "var(--danger)" }}>{toBRL(totalAtrasado)}</b></span>}
            <span>A receber: <b style={{ color: "var(--text)" }}>{toBRL(totalAberto)}</b></span>
            <span>Pago no mês: <b style={{ color: "var(--success)" }}>{toBRL(totalPagoMes)}</b></span>
          </div>
        )}
      </div>

      <Card style={{ padding: 0, overflow: "hidden" }}>
        {loading ? <div style={{ padding: 20, color: "var(--muted)" }}>Carregando…</div> : grupos.length === 0 ? (
          <EmptyState text={aba === "pagamentos" ? "Nenhum pagamento em aberto nem recebido este mês." : "Nenhum pagamento recebido ainda."} action={aba === "pagamentos" && <Button onClick={() => setNovo(true)}><Plus size={14} /> Novo lançamento</Button>} />
        ) : (
          <div className="fin-list">
            <div className="fin-row fin-head">
              <span />
              <span>Nome</span>
              <span>Valor</span>
              <span>{aba === "pagamentos" ? "Vencimento" : "Data"}</span>
              <span />
            </div>
            {grupos.map((g) => {
              const fechado = fechados[aba + g.key];
              const soma = g.itens.reduce((a, i) => a + Number(g.modo === "aberto" ? i.saldo : i.valor || 0), 0);
              return (
                <div key={g.key}>
                  <button className="fin-group" onClick={() => alternar(aba + g.key)}>
                    {fechado ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                    <span style={{ color: g.cor || "var(--text)" }}>{g.label}</span>
                    <span className="fin-count">{g.itens.length}</span>
                    <span className="fin-sum">{toBRL(soma)}</span>
                  </button>
                  {!fechado && g.itens.map((i) => (
                    <div key={i.key} className="fin-row">
                      <span className="fin-icon">
                        {g.modo === "pago" ? <CheckCircle2 size={17} style={{ color: "var(--success)" }} />
                          : i.status === "parcial" ? <Circle size={17} style={{ color: "#D1A85F" }} />
                          : <CircleDashed size={17} style={{ color: i.status === "atrasado" ? "var(--danger)" : "var(--muted)" }} />}
                      </span>
                      <span style={{ minWidth: 0 }}>
                        <span className="fin-crumb">
                          <TagTipo tipo={i.tipo} />
                          {i.servico}{i.status === "parcial" ? " · saldo restante" : ""}
                        </span>
                        <span className="fin-name">{i.nome}</span>
                      </span>
                      <span className="fin-val">{toBRL(g.modo === "aberto" ? i.saldo : i.valor)}</span>
                      <span className="fin-date" style={{ color: i.status === "atrasado" ? "var(--danger)" : undefined }} title={toBRDate(g.modo === "aberto" ? i.vencimento : i.data)}>
                        {g.modo === "aberto" ? dataRelativa(i.vencimento) : toBRDate(i.data)}
                      </span>
                      <span className="fin-act">
                        {g.modo === "aberto" ? (
                          <>
                            <button className="fin-link" onClick={() => receber(i)}><Wallet size={14} /> Receber</button>
                            <button className="fin-link" onClick={() => setCobrando(i)} title="Cobrar no WhatsApp"><MessageCircle size={14} /></button>
                          </>
                        ) : (
                          <>
                            <span style={{ color: "var(--muted)" }}>{i.forma}</span>
                            {i.comprovante && <a href={urlSegura(i.comprovante)} target="_blank" rel="noreferrer" title="Comprovante" style={{ color: "var(--muted)" }}><Paperclip size={14} /></a>}
                            {i.nf && <a href={urlSegura(i.nf)} target="_blank" rel="noreferrer" title="Nota fiscal" style={{ color: "var(--muted)" }}><FileText size={14} /></a>}
                          </>
                        )}
                        {!i.mensal && <IconBtn icon={Pencil} title="Editar" onClick={() => editar(i)} />}
                        {g.modo === "aberto" && !i.mensal && <IconBtn icon={Trash2} title="Excluir" danger onClick={() => excluir(i)} />}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {novo && (
        <Modal title="Novo lançamento" width={440} onClose={() => setNovo(false)}>
          <div style={{ fontSize: 13.5, color: "var(--muted)", marginBottom: 14 }}>Esse trabalho é de um cliente ou de uma empresa?</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {[["Cliente", "Freela, projeto avulso", () => setFormFreela({})], ["Empresa", "Contrato, trabalho mensal", () => setFormEmpresa({})]].map(([t, sub, fn]) => {
              const T = TAG[t];
              return (
                <button key={t} onClick={() => { setNovo(false); fn(); }} className="card" style={{ padding: 16, cursor: "pointer", textAlign: "left", fontFamily: "inherit", color: "var(--text)" }}>
                  <T.icon size={20} style={{ color: T.cor }} />
                  <div style={{ fontWeight: 700, marginTop: 8 }}>{t}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{sub}</div>
                </button>
              );
            })}
          </div>
        </Modal>
      )}
      {formFreela && <DemandaForm item={formFreela} clientes={db.clientes} onClose={() => setFormFreela(null)} onSave={salvarDemanda} />}
      {formEmpresa && <TrabalhoForm userId={userId} item={formEmpresa} empresas={db.empresas} onClose={() => setFormEmpresa(null)} onSave={salvarTrabalho} />}
      {pagFreela && <PagamentosModal userId={userId} item={pagFreela} pagamentos={pagsDe(pagFreela.id)} onClose={() => setPagFreela(null)} onChange={load} />}
      {confirmando && <ConfirmarMensalidade m={confirmando} onClose={() => setConfirmando(null)} onConfirm={async (d) => {
        const { error } = await confirmarMensalidade(supabase, userId, confirmando, d);
        if (error) return alert("Não foi possível confirmar. Tente novamente.");
        setConfirmando(null); load();
      }} />}
      {cobrando && <CobrancaModal item={cobrando} config={config} onClose={() => setCobrando(null)} />}
    </div>
  );
}
