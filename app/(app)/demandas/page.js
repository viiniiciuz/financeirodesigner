"use client";
import Quadro from "./Quadro";

export default function DemandasPage() {
  return (
    <div>
      <div className="section-head">
        <div className="section-title">Demandas</div>
      </div>
      <Quadro onAbrirLista={() => { window.location.href = "/financeiro?aba=freelas"; }} />
    </div>
  );
}
