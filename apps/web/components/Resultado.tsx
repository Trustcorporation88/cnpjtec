"use client";

import Link from "next/link";
import { separarPorQuando } from "@cnpjtec/conteudo";
import { mostrarValor } from "@/lib/dinheiro";
import type { RespostaDoRaioX } from "@/lib/respostas";
import { Radar, type DadosDoRadar } from "./Radar";

interface Frase {
  texto: string;
  regra?: string;
}

/** Abre a lista de fontes antes de o navegador pular para a regra citada. */
function abrirFontes() {
  const fontes = document.querySelector<HTMLDetailsElement>("details.fontes");
  if (fontes) fontes.open = true;
}

function Lista({ frases, classe }: { frases: Frase[]; classe: string }) {
  return (
    <ul className={classe}>
      {frases.map((f) => (
        <li key={f.texto}>
          {f.texto}
          {f.regra && (
            <>
              {" "}
              <a className="ref" href={`#regra-${f.regra}`} onClick={abrirFontes}>
                (regra {f.regra})
              </a>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

interface Passo {
  href: string;
  texto: string;
}

/** Caminhos que fazem sentido para esta situação, do mais útil para o menos. */
function proximosPassos(trilhas: string[], fazerAgora: Frase[], fora: boolean): Passo[] {
  const meiSimples = trilhas.includes("C_MEI_SERVICO") || trilhas.includes("D_MEI_REVENDA");
  const pessoaFisica = trilhas.includes("A_NANO") || trilhas.includes("B_PF_CONTRIBUINTE");
  const passos: Passo[] = [];
  if (meiSimples) passos.push({ href: "/caderno", texto: "Abrir o caderno de vendas" });
  if (!fora) passos.push({ href: "/limite", texto: "Medir o meu limite mês a mês" });
  if (pessoaFisica) passos.push({ href: "/simulador", texto: "Comparar nano, MEI e CNPJ técnico" });
  if (trilhas.includes("B_PF_CONTRIBUINTE")) passos.push({ href: "/cnpj-tecnico", texto: "Ver o caminho do CNPJ técnico" });
  if (fazerAgora.some((f) => f.regra === "R23" || f.regra === "R24" || f.regra === "R25")) {
    passos.push({ href: "/cadesp", texto: "Ver como tirar a inscrição estadual" });
  }
  if (meiSimples) passos.push({ href: "/das", texto: "Ver como gerar a guia do MEI" });
  if (trilhas.includes("D_MEI_REVENDA")) passos.push({ href: "/cofre", texto: "Guardar as notas de compra no cofre" });
  if (pessoaFisica) passos.push({ href: "/abrir-mei", texto: "Ver como abrir um MEI, se valer a pena" });
  return passos;
}

/** Um botão para o passo principal e os outros como links simples, para não competir com ele. */
function ProximosPassos({ passos }: { passos: Passo[] }) {
  const [principal, ...outros] = passos;
  if (!principal) return null;
  return (
    <section className="proximos-passos" aria-labelledby="t-proximos">
      <h2 id="t-proximos">Próximo passo</h2>
      <p>
        <Link className="botao" href={principal.href}>
          {principal.texto}
        </Link>
      </p>
      {outros.length > 0 && (
        <ul className="lista">
          {outros.map((p) => (
            <li key={p.href}>
              <Link href={p.href}>{p.texto}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Resultado({
  resposta,
  aoRecomecar,
  radar,
  uf,
}: {
  resposta: RespostaDoRaioX;
  aoRecomecar: () => void;
  radar: DadosDoRadar | null;
  uf: string;
}) {
  const d = resposta.diagnostico;
  const fora = d.trilhas.includes("FORA_DO_ALCANCE");
  const mei = d.trilhas.some((t) => t === "C_MEI_SERVICO" || t === "D_MEI_REVENDA" || t === "E_ME_EPP");
  const contaDiferente = d.numeros.receitaBrutaTotal !== d.numeros.receitaComputadaNano;

  return (
    <article className="resultado" aria-live="polite">
      <div className="placa">
        <p>Sua situação em {resposta.ano}</p>
        <h1>{d.titulo}</h1>
      </div>

      <p className="resumo">{d.resumo}</p>

      {!fora && (
        <section aria-labelledby="t-conta">
          <h2 id="t-conta">A conta</h2>
          <dl className="conta">
            <div>
              <dt>Você recebe no ano</dt>
              <dd>{mostrarValor(d.numeros.receitaBrutaTotal)}</dd>
            </div>
            {!mei && contaDiferente && (
              <div>
                <dt>Entra na conta do limite (corridas e entregas contam só uma parte)</dt>
                <dd>{mostrarValor(d.numeros.receitaComputadaNano)}</dd>
              </div>
            )}
            {mei ? (
              <div>
                <dt>Limite do MEI</dt>
                <dd>{mostrarValor(d.numeros.limiteMei)}</dd>
              </div>
            ) : (
              <div>
                <dt>Limite do nanoempreendedor</dt>
                <dd>menos de {mostrarValor(d.numeros.limiteNano)}</dd>
              </div>
            )}
          </dl>
          {resposta.observacoes.map((o) => (
            <p key={o} className="observacao">
              {o}
            </p>
          ))}
        </section>
      )}

      <section aria-labelledby="t-agora">
        <h2 id="t-agora">O que fazer</h2>
        {separarPorQuando(d.fazerAgora).map((grupo, i) => (
          <div key={grupo.titulo} className="bloco-quando">
            <h3 id={`t-quando-${i}`}>{grupo.titulo}</h3>
            <Lista frases={grupo.frases} classe="lista fazer" />
          </div>
        ))}
      </section>

      {d.naoPrecisa.length > 0 && (
        <section aria-labelledby="t-nao">
          <h2 id="t-nao">Você não precisa</h2>
          <Lista frases={d.naoPrecisa} classe="lista dispensa" />
        </section>
      )}

      {d.semDefinicao.length > 0 && (
        <section className="indefinido" aria-labelledby="t-gov">
          <h2 id="t-gov">O governo ainda não definiu</h2>
          <p>Estes pontos podem mudar o seu resultado. Quando saírem, a gente atualiza.</p>
          <Lista frases={d.semDefinicao} classe="lista" />
        </section>
      )}

      <ProximosPassos passos={proximosPassos(d.trilhas, d.fazerAgora, fora)} />

      {radar && d.trilhas.includes("B_PF_CONTRIBUINTE") && (
        <Radar dados={radar} trilha="B_PF_CONTRIBUINTE" uf={uf} />
      )}

      {d.comContador.length > 0 && (
        <section aria-labelledby="t-contador">
          <h2 id="t-contador">Para olhar com um contador</h2>
          <Lista frases={d.comContador} classe="lista" />
        </section>
      )}

      <p>
        Ficou alguma dúvida?{" "}
        <Link href={`/ajuda?trilhas=${d.trilhas.join(",")}`}>Pergunte a um contador</Link>. A gente responde pelo
        WhatsApp.
      </p>

      <details className="fontes">
        <summary>De onde tiramos isso</summary>
        <ul>
          {d.regras.map((r) => (
            <li key={r.id} id={`regra-${r.id}`}>
              <p>
                <strong>Regra {r.id}.</strong> {r.regra}
              </p>
              <p className="fonte">
                Fonte: {r.fonte}. {r.situacao}
              </p>
            </li>
          ))}
        </ul>
        <p className="fonte">Versão das regras: {resposta.versaoDasRegras}.</p>
      </details>

      <div className="acoes">
        <button type="button" className="secundario" onClick={aoRecomecar}>
          Refazer as perguntas
        </button>
      </div>
    </article>
  );
}
