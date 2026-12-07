"use client";
import { useEffect, useState } from "react";
import { TrendingUp, CheckCircle2, Clock, KanbanSquare, Receipt, PiggyBank, Eye, EyeOff } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { CircleDashed, ChevronDown, ChevronRight } from "lucide-react";
import Calendario from "./Calendario";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/lib/useAuth";
import { useTheme, chartColors } from "@/lib/theme";
import { StatCard, Card, EmptyState, IconBtn } from "@/components/ui";
import { toBRL, toBRDate, sumPagamentos, statusFinanceiroFreela, statusFinanceiroEmpresa, MESES_ABREV, recebidoNoMes, despesasDoMes, mensalidadesAbertas, todayISO } from "@/lib/helpers";

export default function DashboardPage() {
  const { userId } = useAuth();
  const [theme] = useTheme();
  const C = chartColors(theme);
  const [loading, setLoading] = useState(true);
  const [demandas, setDemandas] = useState([]);
  const [pagamentosFreela, setPagamentosFreela] = useState([]);
  const [trabalhos, setTrabalhos] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [cards, setCards] = useState([]);
  const [despesas, setDespesas] = useState([]);

  useEffect(() => { if (userId) load(); }, [userId]);

  // Olhinho: os valores em R$ começam escondidos toda vez que o dashboard abre; só aparecem ao clicar
  const [fechadosDem, setFechadosDem] = useState({});
  const [oculto, setOculto] = useState(true);
  const alternarOculto = () => setOculto((o) => !o);
  const money = (v) => (oculto ? "R$ ••••••" : toBRL(v));

  async function load() {
    setLoading(true);
    const [{ data: d }, { data: pf }, { data: te }, { data: e }, { data: c }, { data: qc }, { data: desp }] = await Promise.all([
      supabase.from("demandas_freela").select("*"),
      supabase.from("pagamentos_freela").select("*"),
      supabase.from("trabalhos_empresa").select("*"),
      supabase.from("empresas").select("*"),
      supabase.from("clientes").select("*"),
      supabase.from("quadro_cards").select("*"),
      supabase.from("despesas").select("*"),
    ]);
    setDemandas(d || []); setPagamentosFreela(pf || []); setTrabalhos(te || []); setEmpresas(e || []); setClientes(c || []); setCards(qc || []); setDespesas(desp || []);
    setLoading(false);
  }

  if (loading) return <div style={{ color: "var(--muted)" }}>Carregando…</div>;

  const empresasMap = Object.fromEntries(empresas.map((e) => [e.id, e]));
  const pagsDe = (demandaId) => pagamentosFreela.filter((p) => p.demanda_id === demandaId);

  const now = new Date();
  const curMonth = now.getMonth(), curYear = now.getFullYear();
  const inMonth = (dateStr, y, m) => { if (!dateStr) return false; const d = new Date(dateStr); return d.getUTCFullYear() === y && d.getUTCMonth() === m; };

  const freelaMes = demandas.filter((d) => inMonth(d.data_contratacao, curYear, curMonth));
  const empresaMes = trabalhos.filter((t) => inMonth(t.mes_referencia || t.data, curYear, curMonth));

  const fatFreela = freelaMes.reduce((a, d) => a + Number(d.valor_total || 0), 0);
  const mensalidades = mensalidadesAbertas(empresas, trabalhos);
  const mensalidadesMes = mensalidades.filter((m) => inMonth(m.mes_referencia, curYear, curMonth));
  const fatEmpresa = empresaMes.reduce((a, t) => a + Number(t.valor || 0), 0) + mensalidadesMes.reduce((a, m) => a + m.valor, 0);
  const fatTotal = fatFreela + fatEmpresa;

  const pendFreela = freelaMes.reduce((a, d) => a + Math.max(0, Number(d.valor_total) - sumPagamentos(pagsDe(d.id))), 0);
  const pendEmpresa = empresaMes.filter((t) => !t.pago).reduce((a, t) => a + Number(t.valor || 0), 0) + mensalidadesMes.reduce((a, m) => a + m.valor, 0);
  const pendTotal = pendFreela + pendEmpresa;
  const recTotal = fatTotal - pendTotal;

  const despMes = despesasDoMes(despesas, curYear, curMonth).reduce((a, x) => a + Number(x.valor || 0), 0);
  const recebidoCaixa = recebidoNoMes(pagamentosFreela, trabalhos, curYear, curMonth).total;
  const lucroMes = recebidoCaixa - despMes;

  // Demandas em aberto no quadro: freelas e cartões que não foram concluídos
  const aberta = (s) => s !== "concluido" && s !== "cancelado";
  const demandasAbertas = demandas.filter((d) => aberta(d.status_trabalho)).length + cards.filter((x) => aberta(x.status)).length;

  const allStFreela = demandas.map((d) => statusFinanceiroFreela(d, pagsDe(d.id)));
  const allStEmpresa = trabalhos.map(statusFinanceiroEmpresa);
  const pagamentosPendentes = allStFreela.filter((s) => s === "pendente" || s === "parcial").length + allStEmpresa.filter((s) => s === "pendente").length + mensalidades.filter((m) => m.status === "pendente").length;
  const pagamentosAtrasados = allStFreela.filter((s) => s === "atrasado").length + allStEmpresa.filter((s) => s === "atrasado").length + mensalidades.filter((m) => m.status === "atrasado").length;

  // últimos 6 meses
  const chartMonths = [];
  { let y = curYear, m = curMonth - 5; if (m < 0) { y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; } for (let i = 0; i < 6; i++) { chartMonths.push({ y, m }); m++; if (m > 11) { m = 0; y++; } } }
  const chartData = chartMonths.map(({ y, m }) => {
    const fF = demandas.filter((d) => inMonth(d.data_contratacao, y, m));
    const fE = trabalhos.filter((t) => inMonth(t.mes_referencia || t.data, y, m));
    return { name: `${MESES_ABREV[m]}/${String(y).slice(2)}`, total: fF.reduce((a, d) => a + Number(d.valor_total || 0), 0) + fE.reduce((a, t) => a + Number(t.valor || 0), 0) };
  });


  const upcoming = [];
  demandas.forEach((d) => { const st = statusFinanceiroFreela(d, pagsDe(d.id)); if (st !== "pago" && st !== "cancelado") upcoming.push({ nome: d.cliente, valor: Number(d.valor_total) - sumPagamentos(pagsDe(d.id)), venc: d.vencimento_pagamento, status: st }); });
  trabalhos.forEach((t) => { const st = statusFinanceiroEmpresa(t); if (st !== "pago" && st !== "cancelado") upcoming.push({ nome: empresasMap[t.empresa_id]?.nome || "—", valor: t.valor, venc: t.data_prevista_pagamento, status: st }); });
  mensalidades.forEach((m) => upcoming.push({ nome: m.empresa.nome, valor: m.valor, venc: m.vencimento, status: m.status }));
  upcoming.sort((a, b) => (a.venc || "9999").localeCompare(b.venc || "9999"));

  // ---- Demandas (estilo ClickUp) e eventos do calendário ----
  const hojeISO = todayISO();
  const diasAte = (iso) => { const [y, m, d] = iso.split("-").map(Number); const h = new Date(); h.setHours(0, 0, 0, 0); return Math.round((new Date(y, m - 1, d) - h) / 86400000); };
  const servicoDe = (d) => (d.servico === "Outros" ? d.servico_custom || "Outros" : d.servico || "Demanda");
  const tarefas = [
    ...demandas.filter((d) => aberta(d.status_trabalho) && d.prazo_entrega).map((d) => ({ key: "d" + d.id, titulo: servicoDe(d), sub: d.cliente, prazo: String(d.prazo_entrega).slice(0, 10) })),
    ...cards.filter((x) => aberta(x.status) && x.prazo).map((x) => ({ key: "c" + x.id, titulo: x.titulo, sub: x.etiqueta || "Quadro", prazo: String(x.prazo).slice(0, 10) })),
  ].map((t) => ({ ...t, dias: diasAte(t.prazo) })).sort((a, b) => a.prazo.localeCompare(b.prazo));
  const gruposTarefas = [
    { key: "atraso", label: "Em atraso", cor: "var(--danger)", itens: tarefas.filter((t) => t.dias < 0) },
    { key: "hoje", label: "Hoje", cor: "#D1A85F", itens: tarefas.filter((t) => t.dias === 0) },
    { key: "amanha", label: "Amanhã", cor: "var(--text)", itens: tarefas.filter((t) => t.dias === 1) },
    { key: "prox", label: "Próximos", cor: "var(--muted)", itens: tarefas.filter((t) => t.dias > 1) },
  ].filter((g) => g.itens.length);
  const quando = (t) => (t.dias < -1 ? `há ${-t.dias} dias` : t.dias === -1 ? "Ontem" : t.dias === 0 ? "Hoje" : t.dias === 1 ? "Amanhã" : toBRDate(t.prazo).slice(0, 5));
  const eventos = [
    ...tarefas.map((t) => ({ data: t.prazo, titulo: `${t.titulo} · ${t.sub}`, tipo: t.dias < 0 ? "atrasado" : "demanda" })),
    ...upcoming.filter((u) => u.venc).map((u) => ({ data: String(u.venc).slice(0, 10), titulo: `${u.nome} · ${money(u.valor)}`, tipo: u.status === "atrasado" ? "atrasado" : "receber" })),
  ];
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 10 }}>
        <div style={{ fontSize: 22, fontWeight: 700 }}>{saudacao}, Vinicius</div>
        <IconBtn icon={oculto ? EyeOff : Eye} title={oculto ? "Mostrar valores" : "Ocultar valores"} onClick={alternarOculto} />
      </div>
      <div className="grid-4">
        <StatCard label="Faturamento do mês" value={money(fatTotal)} icon={TrendingUp} accent={C.accent} />
        <StatCard label="Total recebido" value={money(recTotal)} icon={CheckCircle2} accent="#7FB89A" />
        <StatCard label="Total pendente" value={money(pendTotal)} icon={Clock} accent="#D1A85F" />
        <StatCard label="Demandas em aberto" value={demandasAbertas} icon={KanbanSquare} accent={C.neutral} />
      </div>

      <div className="grid-4" style={{ marginTop: 14 }}>
        <StatCard label="Faturamento Freelancer" value={money(fatFreela)} />
        <StatCard label="Faturamento Empresas" value={money(fatEmpresa)} />
        <StatCard label="Pagamentos pendentes" value={pagamentosPendentes} accent="#D1A85F" />
        <StatCard label="Pagamentos atrasados" value={pagamentosAtrasados} accent="#C9726F" />
      </div>

      <div className="grid-4" style={{ marginTop: 14 }}>
        <StatCard label="Despesas do mês" value={money(despMes)} icon={Receipt} accent="#C9726F" />
        <StatCard label="Lucro do mês" value={money(lucroMes)} icon={PiggyBank} accent={lucroMes < 0 ? "#C9726F" : C.accent} sub="Recebido no mês menos despesas" />
      </div>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <Card style={{ padding: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Faturamento por mês</div>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={chartData}>
              <CartesianGrid stroke={C.grid} strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="name" stroke={C.axis} fontSize={11.5} tickLine={false} axisLine={false} />
              <YAxis stroke={C.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => (oculto ? "•••" : `${(v / 1000).toFixed(0)}k`)} />
              <Tooltip contentStyle={{ background: C.tipBg, border: `1px solid ${C.tipBorder}`, borderRadius: 12, fontSize: 12.5, color: C.tipText }} itemStyle={{ color: C.tipText }} cursor={{ fill: C.cursor }} formatter={(v) => money(v)} />
              <Bar dataKey="total" radius={[10, 10, 0, 0]} fill={C.bar} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card style={{ padding: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Demandas</div>
          {gruposTarefas.length === 0 ? <EmptyState text="Nenhuma demanda com prazo." /> : (
            <div style={{ maxHeight: 290, overflowY: "auto" }}>
              {gruposTarefas.map((g) => {
                const fechado = fechadosDem[g.key];
                return (
                  <div key={g.key}>
                    <button onClick={() => setFechadosDem((p) => ({ ...p, [g.key]: !p[g.key] }))} style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", background: "none", border: "none", padding: "8px 0 4px", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: g.cor }}>
                      {fechado ? <ChevronRight size={14} /> : <ChevronDown size={14} />}{g.label}<span style={{ color: "var(--muted)", fontWeight: 500 }}>{g.itens.length}</span>
                    </button>
                    {!fechado && g.itens.map((t) => (
                      <div key={t.key} style={{ display: "grid", gridTemplateColumns: "18px minmax(0, 1fr) auto", gap: 8, alignItems: "center", padding: "7px 0", borderTop: "1px solid var(--border)" }}>
                        <CircleDashed size={16} style={{ color: t.dias < 0 ? "var(--danger)" : "var(--muted)" }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 11, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.sub}</div>
                          <div style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.titulo}</div>
                        </div>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: g.key === "atraso" ? "var(--danger)" : g.key === "hoje" ? "#D1A85F" : "var(--muted)" }}>{quando(t)}</div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Calendario eventos={eventos} />
    </div>
  );
}
