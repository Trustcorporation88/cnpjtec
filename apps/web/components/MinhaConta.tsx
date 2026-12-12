"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { carregarDoAparelho, juntarCadernos, lerCaderno, type Caderno } from "@/lib/caderno";
import { mostrarValor } from "@/lib/dinheiro";
import { montarPainel, type PainelDoMes } from "@/lib/painel";

interface Conta {
  telefone: string;
  criadaEm: string;
}

function hojeEmBrasilia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function dataBr(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

/** Os três números que o MEI precisa ver no mês: limite, guia e declaração. */
function Painel({ painel }: { painel: PainelDoMes }) {
  const { limite, das, declaracao } = painel;
  return (
    <section className="painel-mes" aria-labelledby="t-painel">
      <h2 id="t-painel">Seu mês</h2>
      <dl className="conta">
        <div>
          <dt>Limite do MEI em {limite?.ano ?? "este ano"}</dt>
          <dd>
            {limite ? (
              <>
                {mostrarValor(limite.realizado)} de {mostrarValor(limite.limite)} ({limite.percentualUsado}% usado,{" "}
                <Link href="/caderno">pelo seu caderno</Link>)
              </>
            ) : (
              <>
                Ainda sem vendas anotadas neste ano. <Link href="/caderno">Anote no caderno</Link> para acompanhar.
              </>
            )}
          </dd>
        </div>
        <div>
          <dt>Próxima guia do MEI (DAS)</dt>
          <dd>
            A de {das.competencia} vence em {dataBr(das.vencimento)}. <Link href="/das">Ver como gerar</Link>{" "}
            <a className="ref" href="#painel-fontes">(regra {das.regra})</a>
          </dd>
        </div>
        <div>
          <dt>Declaração anual de {declaracao.anoCalendario}</dt>
          <dd>
            {declaracao.situacao === "ano_em_curso"
              ? `Abre em janeiro e vai até ${dataBr(declaracao.prazo)}.`
              : declaracao.situacao === "no_prazo"
                ? `Entregue até ${dataBr(declaracao.prazo)}.`
                : `O prazo acabou em ${dataBr(declaracao.prazo)}. Entregue o quanto antes.`}{" "}
            <Link href="/declaracao">Ver os valores</Link>{" "}
            <a className="ref" href="#painel-fontes">(regra {declaracao.regra})</a>
          </dd>
        </div>
      </dl>
      <p className="fonte" id="painel-fontes">
        Valores e prazos tirados da base de regras do ProContador (regras {limite?.regra ?? "R14"}, {das.regra} e{" "}
        {declaracao.regra}).
      </p>
    </section>
  );
}

function mostrarTelefone(t: string): string {
  const n = t.replace(/^\+55/, "");
  return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
}

export function MinhaConta() {
  const [conta, setConta] = useState<Conta | null | undefined>(undefined);
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [painel, setPainel] = useState<PainelDoMes | null>(null);

  useEffect(() => {
    // O painel lê o caderno do aparelho e o da nuvem, sem gravar nada.
    const hoje = hojeEmBrasilia();
    const local = carregarDoAparelho();
    const mostrar = (c: Caderno) => {
      try {
        setPainel(montarPainel(c.vendas, hoje));
      } catch {
        setPainel(null);
      }
    };
    mostrar(local);
    fetch("/api/caderno", { cache: "no-store" })
      .then(async (r) => (r.ok ? mostrar(juntarCadernos(lerCaderno(await r.text()).caderno, local)) : undefined))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    fetch("/api/conta", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ conta: Conta | null }>)
      .then((e) => {
        if (!e.conta) window.location.replace("/entrar?voltar=/conta");
        else setConta(e.conta);
      })
      .catch(() => setConta(null));
  }, []);

  async function sair() {
    await fetch("/api/conta/sair", { method: "POST" }).catch(() => null);
    window.location.assign("/");
  }

  async function apagar() {
    setErro(null);
    const r = await fetch("/api/conta", { method: "DELETE" }).catch(() => null);
    if (!r || !r.ok) return setErro("Não conseguimos apagar agora. Tente de novo em instantes.");
    window.location.assign("/?conta=apagada");
  }

  if (conta === undefined) return <p className="carregando">Carregando…</p>;
  if (conta === null) return <p className="erro" role="alert">Não conseguimos abrir a sua conta. Recarregue a página.</p>;

  return (
    <div className="guia">
      <h1>Minha conta</h1>
      <p className="resumo">
        Celular {mostrarTelefone(conta.telefone)}, conta criada em{" "}
        {new Date(conta.criadaEm).toLocaleDateString("pt-BR")}.
      </p>

      {painel && <Painel painel={painel} />}

      <section aria-labelledby="t-servicos">
        <h2 id="t-servicos">O que fica guardado</h2>
        <ul className="lista-links">
          <li><Link href="/caderno">Caderno de vendas</Link>: as vendas que você anota, para o limite e a declaração anual.</li>
          <li><Link href="/declaracao">Declaração anual</Link>: os valores da DASN-SIMEI tirados do caderno, prontos para copiar.</li>
          <li><Link href="/cofre">Cofre de notas</Link>: as notas das compras que você fez da marca, para provar de onde veio a mercadoria.</li>
        </ul>
      </section>

      <section aria-labelledby="t-dados">
        <h2 id="t-dados">Seus dados</h2>
        <p>Você pode baixar tudo o que guardamos ou apagar a conta quando quiser. Não pedimos senha do gov.br.</p>
        <div className="acoes">
          <a className="botao secundario" href="/api/conta/dados">Baixar meus dados</a>
          <button type="button" className="secundario" onClick={sair}>Sair deste aparelho</button>
        </div>
        {!confirmando ? (
          <button type="button" className="secundario perigo" onClick={() => setConfirmando(true)}>Apagar a conta</button>
        ) : (
          <div className="confirmar" role="alertdialog" aria-labelledby="t-apagar">
            <p id="t-apagar">
              Isso apaga para sempre o caderno, as notas e a conta. As vendas que estão neste aparelho continuam nele.
              Quer mesmo apagar?
            </p>
            <div className="acoes">
              <button type="button" className="secundario perigo" onClick={apagar}>Sim, apagar tudo</button>
              <button type="button" className="secundario" onClick={() => setConfirmando(false)}>Não, manter</button>
            </div>
          </div>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
      </section>
    </div>
  );
}
