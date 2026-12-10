"use client";

import { type FormEvent, useState } from "react";
import { lerValor, mostrarValor } from "@/lib/dinheiro";
import { medir } from "@/lib/medir";
import type { RespostaPfOuMe } from "@/lib/pf-ou-me";

interface Opcao {
  id: string;
  nome: string;
}

function Linha({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={destaque ? "conta-linha conta-total" : "conta-linha"}>
      <dt>{rotulo}</dt>
      <dd>{mostrarValor(valor)}</dd>
    </div>
  );
}

const ano = (mensal: string) => (Number(mensal) * 12).toFixed(2);

export interface CidadeComIss {
  id: string;
  cidade: string;
  uf: string;
  ano: string;
  regra: string;
  trimestral: string;
  mensal: string;
}

/** Pessoa física com CNPJ técnico ou ME no Simples: quanto custa cada caminho por mês e no ano. */
export function ComparadorPfOuMe({
  profissoes,
  inicial,
  receitaInicial = "",
  cidades = [],
}: {
  profissoes: Opcao[];
  inicial: string;
  receitaInicial?: string;
  /** Cidades com ISS fixo de autônomo conhecido (valor por mês, já dividido do trimestre). */
  cidades?: CidadeComIss[];
}) {
  const [profissao, setProfissao] = useState(inicial);
  const [receita, setReceita] = useState(receitaInicial);
  const [despesas, setDespesas] = useState("");
  const [contador, setContador] = useState("400");
  const [iss, setIss] = useState("");
  const [cidade, setCidade] = useState("");
  const cidadeEscolhida = cidades.find((c) => c.id === cidade);

  function escolherCidade(id: string) {
    setCidade(id);
    const c = cidades.find((x) => x.id === id);
    setIss(c ? c.mensal.replace(".", ",") : "");
  }
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [r, setR] = useState<RespostaPfOuMe | null>(null);

  async function comparar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const valores = {
      receitaMensal: lerValor(receita),
      despesasMensais: despesas.trim() ? lerValor(despesas) : "0",
      contadorMensal: contador.trim() ? lerValor(contador) : "0",
      issAutonomoMensal: iss.trim() ? lerValor(iss) : "0",
    };
    if (!valores.receitaMensal) return setErro("Diga quanto entra por mês, por exemplo 8.000.");
    if (Object.values(valores).some((v) => v === null)) return setErro("Confira os valores: use só números, como 1.200,50.");
    setEnviando(true);
    try {
      const resposta = await fetch("/api/pf-ou-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profissao, ...valores }),
      });
      const corpo = (await resposta.json()) as RespostaPfOuMe & { erro?: string };
      if (!resposta.ok) return setErro(corpo.erro ?? "Não deu para calcular. Tente de novo.");
      setR(corpo);
      medir("profissao_consultada");
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  const pf = r?.pessoaFisica;
  const me = r?.empresa;

  return (
    <>
      <form className="formulario-pfme" onSubmit={comparar} noValidate>
        <label>
          <span>Sua profissão</span>
          <select value={profissao} onChange={(e) => setProfissao(e.target.value)}>
            {profissoes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Quanto entra por mês, em média</span>
          <input inputMode="decimal" placeholder="Ex.: 8.000" value={receita} onChange={(e) => setReceita(e.target.value)} />
        </label>
        <label>
          <span>Gastos do trabalho por mês (aluguel de sala, material)</span>
          <input inputMode="decimal" placeholder="0" value={despesas} onChange={(e) => setDespesas(e.target.value)} />
        </label>
        <label>
          <span>Mensalidade do contador, se abrir empresa</span>
          <input inputMode="decimal" value={contador} onChange={(e) => setContador(e.target.value)} />
          <small>Coloque o valor que te cobraram. R$ 400 é só um ponto de partida.</small>
        </label>
        {cidades.length > 0 && (
          <label>
            <span>Cidade onde você atende</span>
            <select value={cidade} onChange={(e) => escolherCidade(e.target.value)}>
              <option value="">Outra cidade</option>
              {cidades.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cidade} ({c.uf})
                </option>
              ))}
            </select>
            {cidadeEscolhida && (
              <small>
                Em {cidadeEscolhida.cidade}, o autônomo paga ISS fixo de {mostrarValor(cidadeEscolhida.trimestral)} por
                trimestre ({cidadeEscolhida.ano}), cerca de {mostrarValor(cidadeEscolhida.mensal)} por mês.{" "}
                <a className="ref" href={`#regra-${cidadeEscolhida.regra}`}>
                  (regra {cidadeEscolhida.regra})
                </a>
              </small>
            )}
          </label>
        )}
        <label>
          <span>ISS fixo de autônomo da sua cidade, por mês (se souber)</span>
          <input inputMode="decimal" placeholder="0" value={iss} onChange={(e) => setIss(e.target.value)} />
        </label>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="principal" disabled={enviando}>
          {enviando ? "Calculando…" : "Comparar os dois caminhos"}
        </button>
      </form>

      {r && pf && (
        <section className="pfme-resultado" aria-live="polite" aria-labelledby="pfme-veredito">
          <p id="pfme-veredito" className="pfme-veredito">
            {r.melhor === "empresa" &&
              `Para você, a ME sai mais barata: sobram ${mostrarValor(r.diferencaMensal)} a mais por mês (${mostrarValor(ano(r.diferencaMensal))} em ${r.ano}).`}
            {r.melhor === "pessoa_fisica" &&
              `Para você, continuar pessoa física sai mais barato: sobram ${mostrarValor(r.diferencaMensal)} a mais por mês (${mostrarValor(ano(r.diferencaMensal))} em ${r.ano}).`}
            {r.melhor === "empate" && "Os dois caminhos custam quase o mesmo. Pese os riscos abaixo."}
            {r.melhor === null && "Calculamos a pessoa física. A conta da empresa, para a sua profissão, fica com o contador."}
          </p>

          <div className="pfme-colunas">
            <article className={r.melhor === "pessoa_fisica" ? "pfme-caminho pfme-melhor" : "pfme-caminho"}>
              <h3>Pessoa física com CNPJ técnico</h3>
              <dl>
                <Linha rotulo="CBS (imposto novo federal)" valor={pf.cbs} />
                <Linha rotulo="IBS (imposto novo de estado e cidade)" valor={pf.ibs} />
                <Linha rotulo="INSS de autônomo (20%)" valor={pf.inss} />
                <Linha rotulo="Imposto de renda (carnê-leão)" valor={pf.impostoDeRenda} />
                {Number(pf.iss) > 0 && <Linha rotulo="ISS da prefeitura" valor={pf.iss} />}
                <Linha rotulo="Total por mês" valor={pf.total} destaque />
                <Linha rotulo={`Total em ${r.ano}`} valor={ano(pf.total)} />
                <Linha rotulo="Sobra no bolso por mês" valor={pf.sobra} destaque />
              </dl>
              {pf.totalSeNano && (
                <p className="dica">
                  Se a dispensa do nanoempreendedor valer para você (ainda não está definido), o total cai para{" "}
                  {mostrarValor(pf.totalSeNano)} por mês.
                </p>
              )}
            </article>

            {me && (
              <article className={r.melhor === "empresa" ? "pfme-caminho pfme-melhor" : "pfme-caminho"}>
                <h3>ME no Simples Nacional (Anexo {me.anexo})</h3>
                <dl>
                  <Linha rotulo={`Guia do Simples (${me.aliquotaEfetiva.replace(".", ",")}%)`} valor={me.das} />
                  <Linha rotulo="Salário que você se paga (pró-labore)" valor={me.proLabore} />
                  <Linha rotulo="INSS do pró-labore (11%)" valor={me.inssProLabore} />
                  <Linha rotulo="Imposto de renda do pró-labore" valor={me.impostoDeRendaProLabore} />
                  {Number(me.impostoSobreLucro) > 0 && <Linha rotulo="Imposto sobre lucro acima de R$ 50 mil" valor={me.impostoSobreLucro} />}
                  <Linha rotulo="Contador" valor={me.contador} />
                  <Linha rotulo="Total por mês" valor={me.total} destaque />
                  <Linha rotulo={`Total em ${r.ano}`} valor={ano(me.total)} />
                  <Linha rotulo="Sobra no bolso por mês" valor={me.sobra} destaque />
                </dl>
                {me.anexo === "III" && (
                  <p className="dica">
                    Para ficar no Anexo III, o pró-labore precisa ser de pelo menos 28% do que entra. Por isso ele aparece
                    nesse valor. O pró-labore não é gasto: é dinheiro seu, que só paga INSS e, às vezes, imposto de renda.
                  </p>
                )}
                {r.alternativaDaEmpresa && (
                  <p className="dica">
                    No Anexo {r.alternativaDaEmpresa.anexo}, o total seria {mostrarValor(r.alternativaDaEmpresa.total)} por mês.
                  </p>
                )}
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
            Conta de {r.ano} feita com as regras {r.regrasAplicadas.join(", ")}. É uma estimativa: confirme com um contador
            antes de decidir.
          </p>
        </section>
      )}
    </>
  );
}
