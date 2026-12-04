"use client";
import { useEffect, useState } from "react";
import VisaoGeral from "./VisaoGeral";
import Freelas from "./Freelas";
import Empresas from "./Empresas";

const ABAS = [["geral", "Pagamentos"], ["freelas", "Freelas"], ["empresas", "Empresas"]];

export default function FinanceiroPage() {
  const [aba, setAba] = useState("geral");
  useEffect(() => {
    try {
      const daUrl = new URLSearchParams(window.location.search).get("aba");
      const salva = localStorage.getItem("zf-financeiro-aba");
      const a = daUrl || salva;
      if (ABAS.some(([k]) => k === a)) setAba(a);
    } catch {}
  }, []);
  const trocar = (a) => {
    setAba(a);
    try {
      localStorage.setItem("zf-financeiro-aba", a);
      window.history.replaceState(null, "", a === "geral" ? "/financeiro" : `/financeiro?aba=${a}`);
    } catch {}
  };

  return (
    <div>
      <div className="section-head">
        <div className="section-title">Financeiro</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {ABAS.map(([k, l]) => (
            <button key={k} className={`chip ${aba === k ? "chip-active" : ""}`} onClick={() => trocar(k)}>{l}</button>
          ))}
        </div>
      </div>
      {aba === "geral" && <VisaoGeral />}
      {aba === "freelas" && <Freelas />}
      {aba === "empresas" && <Empresas />}
    </div>
  );
}
