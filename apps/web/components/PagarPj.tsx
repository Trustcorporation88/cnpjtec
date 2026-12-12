"use client";

import { type FormEvent, useState } from "react";
import { lerValor, mostrarValor } from "@/lib/dinheiro";
import { medir } from "@/lib/medir";
import type { RespostaPagarPj } from "@/lib/pagar-pj";

type Regime = "mei" | "simples" | "lucro_presumido_ou_real";
type Servico = "profissional" | "limpeza_seguranca" | "manutencao_obra" | "outro";

const REGIMES: { id: Regime; nome: string }[] = [
  { id: "lucro_presumido_ou_real", nome: "Lucro presumido ou lucro real" },
  { id: "simples", nome: "Simples Nacional (ME ou EPP)" },
  { id: "mei", nome: "MEI" },
];

const SERVICOS: { id: Servico; nome: string }[] = [
  { id: "profissional", nome: "Profissional: contabilidade, advocacia, engenharia, TI, consultoria, design, medicina" },
  { id: "limpeza_seguranca", nome: "Limpeza, conservação, segurança, vigilância ou locação de mão de obra" },
  { id: "manutencao_obra", nome: "Obra ou conserto: hidráulica, elétrica, pintura, alvenaria, carpintaria, veículos" },
  { id: "outro", nome: "Outro serviço" },
];

const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const dataBr = (iso: string) => iso.split("-").reverse().join("/");
const pct = (t: string) => `${t.replace(".", ",").replace(/,00$/, "")}%`;

function Linha({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={destaque ? "conta-linha conta-total" : "conta-linha"}>
      <dt>{rotulo}</dt>
      <dd>{mostrarValor(valor)}</dd>
    </div>
  );
}

/** Quem vai pagar uma empresa por serviço: quanto reter, quanto pagar ao prestador e quando vence cada guia. */
export function PagarPj() {
  const [valor, setValor] = useState("");
  const [dataDoPagamento, setDataDoPagamento] = useState(hoje());
  const [dataDaNota, setDataDaNota] = useState("");
  const [contrata, setContrata] = useState<Regime>("lucro_presumido_ou_real");
  const [prestador, setPrestador] = useState<Regime>("lucro_presumido_ou_real");
  const [servico, setServico] = useState<Servico>("profissional");
  const [cessao, setCessao] = useState(false);
  const [anexoIV, setAnexoIV] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [r, setR] = useState<RespostaPagarPj | null>(null);

  async function calcular(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const valorDaNota = lerValor(valor);
    if (!valorDaNota) return setErro("Diga o valor da nota, por exemplo 5.000.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataDoPagamento)) return setErro("Diga a data do pagamento.");
    setEnviando(true);
    try {
      const resposta = await fetch("/api/pagar-pj", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          valorDaNota,
          dataDoPagamento,
          ...(dataDaNota ? { dataDaNota } : {}),
          regimeDeQuemContrata: contrata,
          regimeDoPrestador: prestador,
          servico,
          cessaoOuEmpreitada: cessao,
          ...(prestador === "simples" && cessao ? { prestadorNoAnexoIV: anexoIV } : {}),
        }),
      });
      const corpo = (await resposta.json()) as RespostaPagarPj & { erro?: string };
      if (!resposta.ok) return setErro(corpo.erro ?? "Não deu para calcular. Tente de novo.");
      setR(corpo);
      medir("pagamento_pj_calculado");
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  const ativas = r?.retencoes.filter((x) => !x.dispensada) ?? [];
  const dispensadas = r?.retencoes.filter((x) => x.dispensada) ?? [];

  return (
    <>
      <form className="formulario-pfme" onSubmit={calcular} noValidate>
        <label>
          <span>Valor da nota do prestador</span>
          <input inputMode="decimal" placeholder="Ex.: 5.000" value={valor} onChange={(e) => setValor(e.target.value)} />
        </label>
        <label>
          <span>Data em que você vai pagar</span>
          <input type="date" value={dataDoPagamento} onChange={(e) => setDataDoPagamento(e.target.value)} />
        </label>
        <label>
          <span>Regime da sua empresa (quem paga)</span>
          <select value={contrata} onChange={(e) => setContrata(e.target.value as Regime)}>
            {REGIMES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Regime do prestador (quem emite a nota)</span>
          <select value={prestador} onChange={(e) => setPrestador(e.target.value as Regime)}>
            {REGIMES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
          <small>Se a nota disser &quot;optante pelo Simples Nacional&quot;, escolha Simples ou MEI.</small>
        </label>
        <label>
          <span>Que serviço é</span>
          <select value={servico} onChange={(e) => setServico(e.target.value as Servico)}>
            {SERVICOS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="marcar">
          <input type="checkbox" checked={cessao} onChange={(e) => setCessao(e.target.checked)} />
          <span>As pessoas do prestador trabalham na sua empresa (cessão de mão de obra) ou é uma obra por empreitada</span>
        </label>
        {cessao && (
          <label>
            <span>Data de emissão da nota</span>
            <input type="date" value={dataDaNota} onChange={(e) => setDataDaNota(e.target.value)} />
            <small>O prazo do INSS conta da data da nota. Se deixar em branco, usamos a data do pagamento.</small>
          </label>
        )}
        {cessao && prestador === "simples" && (
          <label className="marcar">
            <input type="checkbox" checked={anexoIV} onChange={(e) => setAnexoIV(e.target.checked)} />
            <span>O prestador está no Anexo IV do Simples (limpeza, vigilância, obras, advocacia)</span>
          </label>
        )}
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="principal" disabled={enviando}>
          {enviando ? "Calculando…" : "Ver quanto reter e pagar"}
        </button>
      </form>

      {r && (
        <section className="pfme-resultado" aria-live="polite" aria-labelledby="pj-veredito">
          <p id="pj-veredito" className="pfme-veredito">
            {ativas.length > 0
              ? `Pague ${mostrarValor(r.valorAPagar)} ao prestador e recolha ${mostrarValor(r.totalRetido)} em guias.`
              : `Pague o valor cheio da nota, ${mostrarValor(r.valorAPagar)}. Não há retenção federal neste caso.`}
          </p>

          <div className="pfme-colunas">
            <article className="pfme-caminho">
              <h3>O pagamento</h3>
              <dl>
                <Linha rotulo="Valor da nota" valor={r.valorDaNota} />
                {ativas.map((x) => (
                  <Linha key={x.tributo} rotulo={`${x.nome} retido (${pct(x.aliquota)})`} valor={x.valor} />
                ))}
                <Linha rotulo="Valor a pagar ao prestador" valor={r.valorAPagar} destaque />
              </dl>
              {dispensadas.length > 0 && (
                <p className="dica">
                  {dispensadas.map((x) => x.nome).join(" e ")}: a retenção daria até R$ 10, e a lei dispensa. Pague esse
                  valor junto ao prestador.
                </p>
              )}
            </article>

            {(ativas.length > 0 || r.custoDeQuemContrata) && (
              <article className="pfme-caminho">
                <h3>As guias que você paga</h3>
                <ul className="lista-mei">
                  {ativas.map((x) => (
                    <li key={x.tributo}>
                      <strong>{x.nome}:</strong> {mostrarValor(x.valor)} até {dataBr(x.vencimento)}
                      {x.codigo ? `, DARF código ${x.codigo}` : x.tributo === "inss" ? ", pela DCTFWeb" : ""}.{" "}
                      <a className="ref" href={`#regra-${x.regra}`}>
                        (regra {x.regra})
                      </a>
                    </li>
                  ))}
                  {r.custoDeQuemContrata && (
                    <li>
                      <strong>{r.custoDeQuemContrata.nome}:</strong> {mostrarValor(r.custoDeQuemContrata.valor)} (
                      {pct(r.custoDeQuemContrata.aliquota)} da nota), até {dataBr(r.custoDeQuemContrata.vencimento)}, pela
                      DCTFWeb. Não desconte do MEI.{" "}
                      <a className="ref" href={`#regra-${r.custoDeQuemContrata.regra}`}>
                        (regra {r.custoDeQuemContrata.regra})
                      </a>
                    </li>
                  )}
                </ul>
              </article>
            )}
          </div>

          {r.avisos.length > 0 && (
            <ul className="lista-mei">
              {r.avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          )}
          <p className="observacao">
            Conta feita com as regras {r.regrasAplicadas.join(", ")}. É uma estimativa: confirme com o seu contador antes de
            pagar.
          </p>
        </section>
      )}
    </>
  );
}
