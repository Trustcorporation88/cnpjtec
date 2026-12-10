"use client";

import Link from "next/link";
import { notaMensalConsolidada, type NotaMensalConsolidada } from "@cnpjtec/motor-regras";
import { useEffect, useMemo, useState } from "react";
import { carregarDoAparelho, juntarCadernos, lerCaderno, type Caderno } from "@/lib/caderno";
import { mostrarValor } from "@/lib/dinheiro";

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function dataBr(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/**
 * Resumo do mês para a nota mensal do MEI (Resolução CGSN 196/2026), feito a partir do Caderno de vendas.
 * Só lê o caderno (do aparelho e, com conta, da nuvem); não muda nada nele.
 */
export function NotaMensal() {
  const agora = new Date();
  const [caderno, setCaderno] = useState<Caderno>({ versao: 1, vendas: [] });
  const [carregado, setCarregado] = useState(false);
  const [comConta, setComConta] = useState(false);
  const [ano, setAno] = useState(agora.getFullYear());
  const [mes, setMes] = useState(agora.getMonth() + 1);

  useEffect(() => {
    const local = carregarDoAparelho();
    setCaderno(local);
    (async () => {
      try {
        const r = await fetch("/api/caderno", { cache: "no-store" });
        if (r.ok) {
          setCaderno(juntarCadernos(lerCaderno(await r.text()).caderno, local));
          setComConta(true);
        }
      } catch {
        // Sem internet: fica com o que está no aparelho.
      } finally {
        setCarregado(true);
      }
    })();
  }, []);

  const nota = useMemo<NotaMensalConsolidada | null>(() => {
    try {
      return notaMensalConsolidada(caderno.vendas, ano, mes);
    } catch {
      return null;
    }
  }, [caderno, ano, mes]);

  const anos = useMemo(() => {
    const lista = new Set<number>([agora.getFullYear(), agora.getFullYear() + 1]);
    for (const v of caderno.vendas) lista.add(Number(v.data.slice(0, 4)));
    return [...lista].filter(Number.isFinite).sort((a, b) => b - a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caderno]);

  const pf = nota?.pessoaFisica;
  const semVendas = !!nota && nota.pessoaFisica.quantidade === 0 && nota.empresa.quantidade === 0;

  return (
    <section className="nota-mensal" aria-labelledby="t-resumo-mes">
      <h2 id="t-resumo-mes">Resumo do mês</h2>
      <div className="nota-mensal-periodo">
        <label>
          <span>Mês</span>
          <select value={mes} onChange={(e) => setMes(Number(e.target.value))}>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Ano</span>
          <select value={ano} onChange={(e) => setAno(Number(e.target.value))}>
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!carregado && <p className="dica">Lendo o seu caderno…</p>}
      {carregado && !comConta && (
        <p className="dica">
          Usando as vendas anotadas neste aparelho. Para juntar com as do WhatsApp e de outros aparelhos,{" "}
          <Link href="/entrar?voltar=/nota-mensal">entre na sua conta</Link>.
        </p>
      )}

      {carregado && nota && pf && (
        <>
          {semVendas ? (
            <p>
              Nenhuma venda anotada em {MESES[mes - 1]} de {ano}. Anote as vendas no{" "}
              <Link href="/caderno">Caderno de vendas</Link> e volte aqui no fim do mês.
            </p>
          ) : (
            <dl className="nota-mensal-valores">
              <div className="conta-linha">
                <dt>Produtos vendidos a pessoa física (nota de produto)</dt>
                <dd>{mostrarValor(pf.mercadoria)}</dd>
              </div>
              <div className="conta-linha">
                <dt>Serviços prestados a pessoa física (nota de serviço)</dt>
                <dd>{mostrarValor(pf.servico)}</dd>
              </div>
              <div className="conta-linha conta-total">
                <dt>Total do mês a pessoa física ({pf.quantidade} {pf.quantidade === 1 ? "venda" : "vendas"})</dt>
                <dd>{mostrarValor(pf.total)}</dd>
              </div>
              <div className="conta-linha">
                <dt>Prazo para emitir</dt>
                <dd>até {dataBr(nota.prazo)}</dd>
              </div>
            </dl>
          )}
          {ano < 2027 && !semVendas && (
            <p className="nota-mensal-alerta">
              A nota mensal vale para vendas a partir de janeiro de 2027. Em {ano}, este resumo serve só para você
              conferir as vendas.
            </p>
          )}
          {nota.empresa.quantidade > 0 && (
            <p className="nota-mensal-alerta">
              Você também vendeu {mostrarValor(nota.empresa.total)} para empresa ({nota.empresa.quantidade}{" "}
              {nota.empresa.quantidade === 1 ? "venda" : "vendas"}). Essas ficam fora da nota do mês: cada uma precisa
              da sua própria nota, com o CNPJ do cliente.
            </p>
          )}
        </>
      )}
      {carregado && !nota && (
        <p className="erro" role="alert">
          Há uma venda com data ou valor estranho no caderno. Abra o <Link href="/caderno">Caderno de vendas</Link> e
          confira.
        </p>
      )}
    </section>
  );
}
