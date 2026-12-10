"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { medir } from "@/lib/medir";

interface Ocupacao {
  nome: string;
  oficial: string;
  cnae: string;
  atividade: string;
  imposto: string;
}

interface Profissao {
  id: string;
  nome: string;
  conselho: string;
  categoria: "saude" | "saude_a_confirmar" | "intelectual" | "regulamentada";
  reducao: number | null;
}

interface Resposta {
  consulta: string;
  profissao: Profissao | null;
  ocupacoes: Ocupacao[];
  fonte: { baixadoEm: string; total: number };
}

const EXEMPLOS = ["fisioterapeuta", "manicure", "revendedora Natura", "motorista de aplicativo", "advogado", "confeiteira"];

function Regra({ id }: { id: string }) {
  return (
    <a className="ref" href={`#regra-${id}`}>
      (regra {id})
    </a>
  );
}

function TextoDaReducao({ p }: { p: Profissao }) {
  if (p.categoria === "saude")
    return (
      <>
        A partir de 2027, o imposto novo (IBS e CBS) sobre o seu atendimento tem desconto de 60%, por ser serviço de
        saúde. <Regra id="R48" />
      </>
    );
  if (p.categoria === "intelectual")
    return (
      <>
        A partir de 2027, o imposto novo (IBS e CBS) sobre o seu serviço tem desconto de 30%, por ser uma das
        profissões com conselho listadas na lei. <Regra id="R49" />
      </>
    );
  if (p.categoria === "saude_a_confirmar")
    return (
      <>
        O seu serviço pode ter o desconto de 60% da saúde, mas a lei não cita a sua profissão pelo nome. Confirme com
        um contador. <Regra id="R48" />
      </>
    );
  return <>A lei não dá desconto no imposto novo (IBS e CBS) para a sua profissão.</>;
}

/** "Minha profissão pode ser MEI?": busca na lista oficial do Anexo XI e nas profissões regulamentadas. */
export function PodeSerMei({ inicial = "" }: { inicial?: string }) {
  const [consulta, setConsulta] = useState(inicial);
  const [resposta, setResposta] = useState<Resposta | null>(null);
  const [carregando, setCarregando] = useState(false);
  const ultimo = useRef(0);

  useEffect(() => {
    const q = consulta.trim();
    if (q.length < 3) {
      setResposta(null);
      return;
    }
    const pedido = ++ultimo.current;
    const espera = setTimeout(async () => {
      setCarregando(true);
      try {
        const r = await fetch(`/api/pode-ser-mei?q=${encodeURIComponent(q)}`);
        if (pedido !== ultimo.current) return;
        if (r.ok) {
          setResposta((await r.json()) as Resposta);
          medir("profissao_consultada");
        }
      } finally {
        if (pedido === ultimo.current) setCarregando(false);
      }
    }, 300);
    return () => clearTimeout(espera);
  }, [consulta]);

  const p = resposta?.profissao ?? null;
  const ocupacoes = resposta?.ocupacoes ?? [];

  return (
    <>
      <label className="campo-busca">
        <span>Qual é a sua profissão?</span>
        <input
          type="search"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder="Ex.: fisioterapeuta, manicure, confeiteira"
          autoComplete="off"
          maxLength={120}
        />
        <span className="dica">
          Toque para testar:{" "}
          {EXEMPLOS.map((e, i) => (
            <span key={e}>
              {i > 0 && ", "}
              <button type="button" className="secundario" onClick={() => setConsulta(e)}>
                {e}
              </button>
            </span>
          ))}
        </span>
      </label>

      <div aria-live="polite" className="resultado-mei-area">
        {carregando && <p className="observacao">Procurando na lista oficial…</p>}

        {resposta && !carregando && p && (
          <section className="resultado-mei resultado-mei-nao" aria-label={`${p.nome} não pode ser MEI`}>
            <p className="resultado-mei-titulo">{p.nome} não pode ser MEI</p>
            <ul className="lista-mei">
              <li>
                A sua profissão tem conselho ({p.conselho}) e não está na lista oficial de ocupações do MEI.{" "}
                <Regra id="R46" />
              </li>
              <li>
                <TextoDaReducao p={p} />
              </li>
              <li>
                Quem fatura pouco pode ficar fora do imposto novo, mas ainda não está definido se isso vale para quem não
                pode ser MEI. Confirme com um contador. <Regra id="R47" />
              </li>
              <li>
                Você tem dois caminhos: atender como pessoa física (autônomo, com o CNPJ técnico quando precisar) ou
                abrir uma empresa, como uma microempresa no Simples Nacional. <Regra id="R50" />
              </li>
            </ul>
            <div className="resultado-mei-acoes">
              <Link className="botao" href="/cnpj-tecnico">
                Vou precisar de CNPJ técnico?
              </Link>
              <Link className="botao botao-contorno" href={`/pf-ou-me?profissao=${p.id}`}>
                Pessoa física ou ME: qual vale mais para mim?
              </Link>
              <Link className="botao botao-contorno" href="/ajuda">
                Falar com um contador
              </Link>
            </div>
          </section>
        )}

        {resposta && !carregando && ocupacoes.length > 0 && (
          <section className="resultado-mei resultado-mei-sim" aria-label="Pode ser MEI">
            <p className="resultado-mei-titulo">
              {p ? "Também achamos na lista do MEI" : ocupacoes.length === 1 ? "Pode ser MEI" : "Pode ser MEI. Veja qual é a sua:"}
            </p>
            <ul className="ocupacoes">
              {ocupacoes.map((o) => (
                <li key={`${o.oficial}-${o.cnae}`}>
                  <strong>{o.nome}</strong>
                  <span>
                    {o.atividade}. Código CNAE {o.cnae}.
                  </span>
                  <span>Na guia do MEI entra: {o.imposto}.</span>
                </li>
              ))}
            </ul>
            {!p && (
              <div className="resultado-mei-acoes">
                <Link className="botao" href="/abrir-mei">
                  Abrir o meu MEI
                </Link>
                <Link className="botao botao-contorno" href="/minha-situacao">
                  Ver o que muda para mim em 2027
                </Link>
              </div>
            )}
          </section>
        )}

        {resposta && !carregando && !p && ocupacoes.length === 0 && (
          <section className="resultado-mei resultado-mei-talvez" aria-label="Não achamos">
            <p className="resultado-mei-titulo">Não achamos essa profissão na lista do MEI</p>
            <p>
              Tente uma palavra mais simples, como "doceira" em vez de "bolos para festa". Se a sua atividade não estiver
              na lista oficial, ela não pode ser MEI. <Regra id="R46" /> Nesse caso, os caminhos são atender como pessoa
              física ou abrir uma microempresa. <Regra id="R50" />
            </p>
            <div className="resultado-mei-acoes">
              <Link className="botao botao-contorno" href="/ajuda">
                Falar com um contador
              </Link>
            </div>
          </section>
        )}

        {resposta && (
          <p className="observacao">
            Lista oficial de ocupações permitidas ao MEI (Anexo XI da Resolução CGSN 140/2018), com{" "}
            {resposta.fonte.total} ocupações, conferida em {resposta.fonte.baixadoEm.split("-").reverse().join("/")}.
          </p>
        )}
      </div>
    </>
  );
}
