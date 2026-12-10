"use client";
import { useState } from "react";
import { Modal, Field, Input, Select, Button, CurrencyInput } from "@/components/ui";
import { FORMAS_PAGAMENTO, MESES, toBRL, todayISO } from "@/lib/helpers";

// Aceita "23,5", "23.5" ou "23:40" (horas:minutos) e devolve horas decimais (ou null)
export function lerHoras(txt) {
  const t = String(txt || "").trim().replace(",", ".");
  if (!t) return null;
  if (t.includes(":")) { const [h, m] = t.split(":"); const v = Number(h) + Number(m || 0) / 60; return isFinite(v) && v >= 0 ? v : null; }
  const v = Number(t);
  return isFinite(v) && v >= 0 ? v : null;
}
export const fmtHoras = (h) => { const t = Math.round(h * 60); return `${Math.floor(t / 60)}h${String(t % 60).padStart(2, "0")}`; };

// m = item de mensalidadesAbertas; onConfirm({ valor, forma, horas })
export default function ConfirmarMensalidade({ m, onClose, onConfirm }) {
  const taxa = Number(m.empresa.valor_hora || 0);
  const [horas, setHoras] = useState("");
  const [valor, setValor] = useState(m.valor || "");
  const [forma, setForma] = useState(FORMAS_PAGAMENTO[0]);
  const [enviando, setEnviando] = useState(false);
  const [dataRec, setDataRec] = useState(m.vencimento < todayISO() ? m.vencimento : todayISO());

  const aoDigitarHoras = (v) => {
    setHoras(v);
    const h = lerHoras(v);
    if (taxa && h !== null) setValor(Math.round(h * taxa * 100) / 100);
  };
  async function enviar() {
    if (!(Number(valor) > 0)) return alert("Informe o valor recebido.");
    if (!dataRec) return alert("Informe a data do recebimento.");
    setEnviando(true);
    await onConfirm({ valor: Number(valor), forma, horas: taxa ? lerHoras(horas) : null, data: dataRec });
    setEnviando(false);
  }
  async function semPagamento() {
    if (!confirm(`Registrar que não houve pagamento em ${mes}? Essa mensalidade deixa de aparecer como pendente.`)) return;
    setEnviando(true);
    await onConfirm({ semPagamento: true });
    setEnviando(false);
  }
  const mes = MESES[Number(m.mes_referencia.slice(5, 7)) - 1];

  return (
    <Modal title={`Confirmar pagamento · ${m.empresa.nome}`} width={440} onClose={onClose}>
      <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 14 }}>
        Mensalidade de {mes}.{taxa ? ` Valor por hora: ${toBRL(taxa)}.` : ""} Informe quanto você recebeu neste mês.
      </div>
      <div className="form-grid">
        {taxa > 0 && <Field label="Horas trabalhadas (opcional)" full><Input placeholder="Ex.: 23:40 ou 23,67" value={horas} onChange={(e) => aoDigitarHoras(e.target.value)} /></Field>}
        <Field label="Valor recebido"><CurrencyInput value={valor} onChange={setValor} /></Field>
        <Field label="Data do recebimento"><Input type="date" value={dataRec} onChange={(e) => setDataRec(e.target.value)} /></Field>
        <Field label="Forma de pagamento"><Select value={forma} onChange={(e) => setForma(e.target.value)}>{FORMAS_PAGAMENTO.map((f) => <option key={f} value={f}>{f}</option>)}</Select></Field>
      </div>
      {taxa > 0 && lerHoras(horas) !== null && <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 8 }}>{fmtHoras(lerHoras(horas))} × {toBRL(taxa)} = {toBRL(Math.round(lerHoras(horas) * taxa * 100) / 100)}</div>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
        <button onClick={semPagamento} disabled={enviando} style={{ background: "none", border: "none", padding: 0, color: "var(--muted)", fontSize: 12.5, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>Sem pagamento neste mês</button>
        <div style={{ display: "flex", gap: 8 }}>
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button onClick={enviar} disabled={enviando}>Confirmar pagamento</Button>
        </div>
      </div>
    </Modal>
  );
}
