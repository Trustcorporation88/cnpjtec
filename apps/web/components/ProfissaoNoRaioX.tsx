"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { mostrarValor } from "@/lib/dinheiro";
import type { RespostaPfOuMe } from "@/lib/pf-ou-me";

/**
 * Bloco do questionário "Minha situação" para quem tem profissão com registro em conselho.
 * A profissão não entra no MEI (só pode ser MEI quem está na lista oficial, R46), então o bloco
 * mostra o caminho certo: pessoa física com CNPJ técnico ou ME no Simples (R47 a R50).
 */
export function ProfissaoNoRaioX(props: {
  profissao: { id: string; nome: string };
  receitaMensal: string;
  temMei: "sim" | "nao" | "nao_sei" | undefined;
  temOutrasAtividades: boolean;
}) {
  const { profissao, receitaMensal } = props;
  const [r, setR] = useState<RespostaPfOuMe | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetch("/api/pf-ou-me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profissao: profissao.id, receitaMensal }),
    })
      .then((x) => (x.ok ? (x.json() as Promise<RespostaPfOuMe>) : Promise.reject(new Error(String(x.status)))))
      .then((dados) => vivo && setR(dados))
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
    };
  }, [profissao.id, receitaMensal]);

  const conta = `/pf-ou-me?profissao=${encodeURIComponent(profissao.id)}&receita=${encodeURIComponent(receitaMensal)}`;
  const empresa = r?.empresa;

  return (
    <section className="resultado-mei resultado-mei-nao profissao-raio-x" aria-labelledby="profissao-raio-x-titulo">
      <h2 id="profissao-raio-x-titulo" className="resultado-mei-titulo">
        {profissao.nome}: a sua profissão não pode ser MEI
      </h2>
      <p>
        Só pode ser MEI quem trabalha numa das ocupações da lista oficial do Simples Nacional, e as profissões com
        registro em conselho não estão nela. Para o trabalho da profissão, os caminhos são dois: continuar pessoa
        física (com o CNPJ técnico que a Reforma cria) ou abrir uma microempresa (ME) no Simples Nacional.
      </p>
      {props.temMei === "sim" && (
        <p>
          O seu MEI pode continuar para outra atividade que esteja na lista, mas não pode emitir nota pelo trabalho da
          profissão.
        </p>
      )}

      {!r && !falhou && <p className="dica">Calculando os dois caminhos…</p>}
      {falhou && <p className="dica">Não deu para calcular agora. Abra a conta completa no botão abaixo.</p>}
      {r && (
        <dl className="profissao-raio-x-valores">
          <div className="conta-linha">
            <dt>Pessoa física, imposto por mês em {r.ano}</dt>
            <dd>{mostrarValor(r.pessoaFisica.total)}</dd>
          </div>
          {empresa && (
            <div className="conta-linha">
              <dt>ME no Simples (Anexo {empresa.anexo}), custo por mês</dt>
              <dd>{mostrarValor(empresa.total)}</dd>
            </div>
          )}
          <div className="conta-linha conta-total">
            <dt>Caminho que sai mais barato</dt>
            <dd>
              {r.melhor === "empresa" && "ME"}
              {r.melhor === "pessoa_fisica" && "Pessoa física"}
              {r.melhor === "empate" && "Empate"}
              {r.melhor === null && "Depende do contador"}
            </dd>
          </div>
        </dl>
      )}
      {r && (
        <p className="dica">
          Conta com {mostrarValor(receitaMensal)} por mês, sem despesas e com contador de R$ 400,00 na ME. Na conta
          completa você coloca as suas despesas, o ISS da sua cidade e vê os riscos de cada caminho.
        </p>
      )}
      {props.temOutrasAtividades && (
        <p>Abaixo está o resultado das outras atividades que você marcou.</p>
      )}

      <div className="resultado-mei-acoes">
        <Link className="botao" href={conta}>
          Ver a conta completa
        </Link>
        <Link className="botao botao-contorno" href="/pode-ser-mei">
          Consultar a lista do MEI
        </Link>
      </div>
    </section>
  );
}
