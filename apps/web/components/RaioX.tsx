"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { lerValor } from "@/lib/dinheiro";
import type { RespostaDoRaioX } from "@/lib/respostas";
import type { DadosDoRadar } from "./Radar";
import { Resultado } from "./Resultado";
import { medir } from "@/lib/medir";
import { PERFIS, type Perfil } from "@/lib/perfis";
import { ProfissaoNoRaioX } from "./ProfissaoNoRaioX";

type TipoAtividade =
  | "transporte_passageiros"
  | "entrega_de_bens"
  | "servico"
  | "revenda_mercadoria"
  | "intermediacao_comissao";
type SimNao = "sim" | "nao" | "nao_sei";

interface Estado {
  vinculo?: "somente_empregado" | "conta_propria";
  temMei?: SimNao;
  tipos: TipoAtividade[];
  valores: Partial<Record<TipoAtividade, string>>;
  uf: string;
  inscricaoEstadual?: SimNao;
  /** Profissão com registro em conselho (fisioterapeuta, psicólogo...): não entra no MEI. */
  conselho?: boolean;
  profissao?: string;
  valorProfissao?: string;
}

/** Profissões regulamentadas (id e nome), vindas da base de regras. */
export type ProfissaoDoRaioX = { id: string; nome: string };

const ATIVIDADES: { tipo: TipoAtividade; rotulo: string; exemplo?: string; nome: string; dica: string }[] = [
  {
    tipo: "transporte_passageiros",
    rotulo: "Levo passageiros por aplicativo",
    nome: "as corridas",
    dica: "Coloque o valor total das corridas, antes de tirar gasolina e a taxa do aplicativo.",
  },
  {
    tipo: "entrega_de_bens",
    rotulo: "Faço entregas",
    nome: "as entregas",
    dica: "Coloque o valor total das entregas, antes de tirar gasolina e a taxa do aplicativo.",
  },
  {
    tipo: "servico",
    rotulo: "Presto serviço",
    exemplo: "Manicure, diarista, pedreiro, aula, conserto e outros",
    nome: "os seus serviços",
    dica: "Coloque tudo o que entra, antes de tirar os gastos.",
  },
  {
    tipo: "revenda_mercadoria",
    rotulo: "Compro produtos para revender",
    exemplo: "Natura, Avon, bebidas, roupas e outros",
    nome: "as suas vendas",
    dica: "Coloque o total das vendas, e não o lucro.",
  },
  {
    tipo: "intermediacao_comissao",
    rotulo: "Vendo por comissão, sem comprar o produto",
    nome: "as comissões",
    dica: "Coloque o total de comissão que você recebe.",
  },
];

const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];

type Passo =
  | { id: "vinculo" }
  | { id: "temMei" }
  | { id: "tipos" }
  | { id: "valor"; tipo: TipoAtividade }
  | { id: "profissao" }
  | { id: "valorProfissao" }
  | { id: "uf" }
  | { id: "inscricao" };

function passosPara(estado: Estado): Passo[] {
  const passos: Passo[] = [{ id: "vinculo" }];
  if (estado.vinculo !== "conta_propria") return passos;
  passos.push({ id: "temMei" }, { id: "tipos" });
  if (estado.conselho) passos.push({ id: "profissao" }, { id: "valorProfissao" });
  for (const tipo of estado.tipos) passos.push({ id: "valor", tipo });
  passos.push({ id: "uf" });
  if (estado.temMei === "sim" && estado.tipos.includes("revenda_mercadoria") && estado.uf === "SP") {
    passos.push({ id: "inscricao" });
  }
  return passos;
}

const SIM_NAO: { valor: SimNao; rotulo: string }[] = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "nao", rotulo: "Não" },
  { valor: "nao_sei", rotulo: "Não sei" },
];

function estadoInicial(perfil?: Perfil): Estado {
  const base: Estado = { tipos: [], valores: {}, uf: "SP" };
  if (!perfil) return base;
  const p = PERFIS[perfil].estado;
  return { ...base, ...p, tipos: [...p.tipos] };
}

export function RaioX({
  ano,
  radar,
  perfil,
  profissoes = [],
}: {
  ano: number;
  radar: DadosDoRadar | null;
  perfil?: Perfil | undefined;
  profissoes?: ProfissaoDoRaioX[];
}) {
  const [estado, setEstado] = useState<Estado>(() => estadoInicial(perfil));
  const [indice, setIndice] = useState(perfil ? PERFIS[perfil].passo : 0);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [resposta, setResposta] = useState<RespostaDoRaioX | null>(null);
  const [soProfissao, setSoProfissao] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  const passos = useMemo(() => passosPara(estado), [estado]);
  const passo = passos[Math.min(indice, passos.length - 1)] as Passo;
  const ultimo = estado.vinculo !== undefined && indice >= passos.length - 1;

  function irPara(novo: number) {
    setErro(null);
    setIndice(novo);
    requestAnimationFrame(() => titulo.current?.focus());
  }

  function validar(): string | null {
    switch (passo.id) {
      case "vinculo":
        return estado.vinculo ? null : "Escolha uma das opções.";
      case "temMei":
        return estado.temMei ? null : "Escolha uma das opções.";
      case "tipos":
        return estado.tipos.length > 0 || estado.conselho ? null : "Marque pelo menos uma opção.";
      case "profissao":
        return estado.profissao ? null : "Escolha a sua profissão.";
      case "valorProfissao":
        return lerValor(estado.valorProfissao ?? "") === null
          ? "Digite um valor em reais, só com números. Exemplo: 8000"
          : null;
      case "valor":
        return lerValor(estado.valores[passo.tipo] ?? "") === null
          ? "Digite um valor em reais, só com números. Exemplo: 2500"
          : null;
      case "uf":
        return null;
      case "inscricao":
        return estado.inscricaoEstadual ? null : "Escolha uma das opções.";
    }
  }

  async function enviar() {
    if (estado.conselho && estado.tipos.length === 0) {
      medir("raio_x_concluido");
      setSoProfissao(true);
      requestAnimationFrame(() => window.scrollTo({ top: 0 }));
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const corpo =
        estado.vinculo === "somente_empregado"
          ? { vinculo: estado.vinculo }
          : {
              vinculo: estado.vinculo,
              temMei: estado.temMei,
              atividades: estado.tipos.map((tipo) => ({
                tipo,
                mediaMensal: lerValor(estado.valores[tipo] ?? "") ?? "0",
              })),
              uf: estado.uf,
              ...(passos.some((p) => p.id === "inscricao")
                ? { inscricaoEstadual: estado.inscricaoEstadual }
                : {}),
            };
      const r = await fetch("/api/raio-x", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      });
      if (!r.ok) {
        const problema = (await r.json().catch(() => null)) as { detail?: string } | null;
        setErro(problema?.detail ?? "Não deu para montar o resultado. Tente de novo.");
        return;
      }
      const resultado = (await r.json()) as RespostaDoRaioX;
      medir("raio_x_concluido");
      setResposta(resultado);
      requestAnimationFrame(() => window.scrollTo({ top: 0 }));
    } catch {
      setErro("Sem conexão com a internet. Confira o sinal e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  function aoContinuar(evento: FormEvent) {
    evento.preventDefault();
    const problema = validar();
    if (problema) return setErro(problema);
    if (ultimo) void enviar();
    else irPara(indice + 1);
  }

  function recomecar() {
    setResposta(null);
    setSoProfissao(false);
    setEstado({ tipos: [], valores: {}, uf: "SP" });
    irPara(0);
  }

  const profissaoEscolhida = estado.conselho ? profissoes.find((p) => p.id === estado.profissao) : undefined;
  const blocoDaProfissao = profissaoEscolhida ? (
    <ProfissaoNoRaioX
      profissao={profissaoEscolhida}
      receitaMensal={lerValor(estado.valorProfissao ?? "") ?? "0"}
      temMei={estado.temMei}
      temOutrasAtividades={estado.tipos.length > 0}
    />
  ) : null;

  if (soProfissao && blocoDaProfissao) {
    return (
      <div className="pergunta">
        {blocoDaProfissao}
        <div className="acoes">
          <button type="button" className="secundario" onClick={recomecar}>
            Responder de novo
          </button>
        </div>
      </div>
    );
  }

  if (resposta) {
    return (
      <>
        {blocoDaProfissao}
        <Resultado resposta={resposta} aoRecomecar={recomecar} radar={radar} uf={estado.uf} />
      </>
    );
  }

  const atividade = passo.id === "valor" ? ATIVIDADES.find((a) => a.tipo === passo.tipo) : undefined;

  return (
    <form className="pergunta" onSubmit={aoContinuar} noValidate>
      {indice === 0 && (
        <p className="abertura">
          Em {ano} o imposto muda para quem trabalha por conta própria. Toque nas opções e veja o que
          muda para você. É de graça e não precisa de cadastro.
        </p>
      )}
      {/* O total muda conforme as respostas, então mostramos só o número e avisamos a última. */}
      <p className="progresso">
        {ultimo && !(passo.id === "uf" && estado.temMei === "sim" && estado.tipos.includes("revenda_mercadoria"))
          ? "Última pergunta"
          : `Pergunta ${indice + 1}`}
      </p>

      <fieldset aria-describedby={erro ? "erro" : undefined}>
        <legend>
          <h1 ref={titulo} tabIndex={-1}>
            {passo.id === "vinculo" && "Como você ganha o seu dinheiro hoje?"}
            {passo.id === "temMei" && "Você tem MEI?"}
            {passo.id === "tipos" && "O que você faz para ganhar dinheiro?"}
            {passo.id === "valor" && `Quanto você recebe por mês com ${atividade?.nome}, em média?`}
            {passo.id === "profissao" && "Qual é a sua profissão?"}
            {passo.id === "valorProfissao" && "Quanto você recebe por mês com a sua profissão, em média?"}
            {passo.id === "uf" && "Em que estado você trabalha?"}
            {passo.id === "inscricao" && "O seu MEI tem inscrição estadual?"}
          </h1>
        </legend>

        {passo.id === "vinculo" && (
          <div className="opcoes">
            <Opcao
              nome="vinculo"
              marcado={estado.vinculo === "conta_propria"}
              aoMarcar={() => setEstado({ ...estado, vinculo: "conta_propria" })}
              rotulo="Trabalho por conta própria"
              exemplo="Vale também para quem tem emprego e faz um extra"
            />
            <Opcao
              nome="vinculo"
              marcado={estado.vinculo === "somente_empregado"}
              aoMarcar={() => setEstado({ ...estado, vinculo: "somente_empregado" })}
              rotulo="Só tenho emprego"
              exemplo="Carteira assinada ou concurso, sem nenhum extra"
            />
          </div>
        )}

        {passo.id === "temMei" && (
          <>
            <p className="dica">
              MEI é o cadastro de microempreendedor. Quem é MEI paga um valor único todo mês.
            </p>
            <div className="opcoes">
              {SIM_NAO.map((o) => (
                <Opcao
                  key={o.valor}
                  nome="temMei"
                  marcado={estado.temMei === o.valor}
                  aoMarcar={() => setEstado({ ...estado, temMei: o.valor })}
                  rotulo={o.rotulo}
                />
              ))}
            </div>
          </>
        )}

        {passo.id === "tipos" && (
          <>
            <p className="dica">Pode marcar mais de uma.</p>
            <div className="opcoes">
              {ATIVIDADES.map((a) => (
                <Opcao
                  key={a.tipo}
                  tipo="checkbox"
                  nome="tipos"
                  marcado={estado.tipos.includes(a.tipo)}
                  aoMarcar={() =>
                    setEstado({
                      ...estado,
                      tipos: estado.tipos.includes(a.tipo)
                        ? estado.tipos.filter((t) => t !== a.tipo)
                        : ATIVIDADES.map((x) => x.tipo).filter(
                            (t) => t === a.tipo || estado.tipos.includes(t),
                          ),
                    })
                  }
                  rotulo={a.rotulo}
                  {...(a.exemplo ? { exemplo: a.exemplo } : {})}
                />
              ))}
              {profissoes.length > 0 && (
                <Opcao
                  tipo="checkbox"
                  nome="tipos"
                  marcado={estado.conselho === true}
                  aoMarcar={() => setEstado({ ...estado, conselho: !estado.conselho })}
                  rotulo="Trabalho numa profissão com registro em conselho"
                  exemplo="Fisioterapeuta, psicólogo, dentista, advogado, contador, engenheiro e outras"
                />
              )}
            </div>
          </>
        )}

        {passo.id === "valor" && atividade && (
          <>
            <p className="dica">{atividade.dica}</p>
            <label className="campo-valor">
              <span aria-hidden="true">R$</span>
              <input
                key={atividade.tipo}
                inputMode="decimal"
                autoComplete="off"
                aria-label="Valor por mês, em reais"
                placeholder="0"
                value={estado.valores[atividade.tipo] ?? ""}
                onChange={(e) =>
                  setEstado({
                    ...estado,
                    valores: { ...estado.valores, [atividade.tipo]: e.target.value },
                  })
                }
              />
              <span>por mês</span>
            </label>
          </>
        )}

        {passo.id === "profissao" && (
          <label className="campo-uf">
            <span className="dica">Essas profissões não entram no MEI. Mostramos o caminho certo para a sua.</span>
            <select
              value={estado.profissao ?? ""}
              onChange={(e) => setEstado({ ...estado, profissao: e.target.value })}
            >
              <option value="" disabled>
                Escolha a profissão
              </option>
              {profissoes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
        )}

        {passo.id === "valorProfissao" && (
          <>
            <p className="dica">Coloque tudo o que entra com a profissão, antes de tirar os gastos.</p>
            <label className="campo-valor">
              <span aria-hidden="true">R$</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                aria-label="Valor por mês com a profissão, em reais"
                placeholder="0"
                value={estado.valorProfissao ?? ""}
                onChange={(e) => setEstado({ ...estado, valorProfissao: e.target.value })}
              />
              <span>por mês</span>
            </label>
          </>
        )}

        {passo.id === "uf" && (
          <label className="campo-uf">
            <span className="dica">Algumas regras mudam de um estado para outro.</span>
            <select value={estado.uf} onChange={(e) => setEstado({ ...estado, uf: e.target.value })}>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </label>
        )}

        {passo.id === "inscricao" && (
          <>
            <p className="dica">
              É um cadastro no estado, diferente do CNPJ. Em São Paulo ele se chama CADESP.
            </p>
            <div className="opcoes">
              {SIM_NAO.map((o) => (
                <Opcao
                  key={o.valor}
                  nome="inscricao"
                  marcado={estado.inscricaoEstadual === o.valor}
                  aoMarcar={() => setEstado({ ...estado, inscricaoEstadual: o.valor })}
                  rotulo={o.rotulo}
                />
              ))}
            </div>
          </>
        )}
      </fieldset>

      {erro && (
        <p id="erro" className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="acoes">
        <button type="submit" className="principal" disabled={enviando}>
          {enviando ? "Montando o resultado" : ultimo ? "Ver o meu resultado" : "Continuar"}
        </button>
        {indice > 0 && (
          <button type="button" className="secundario" onClick={() => irPara(indice - 1)}>
            Voltar
          </button>
        )}
      </div>
    </form>
  );
}

function Opcao(props: {
  nome: string;
  tipo?: "radio" | "checkbox";
  marcado: boolean;
  aoMarcar: () => void;
  rotulo: string;
  exemplo?: string;
}) {
  return (
    <label className="opcao" data-marcado={props.marcado}>
      <input
        type={props.tipo ?? "radio"}
        name={props.nome}
        checked={props.marcado}
        onChange={props.aoMarcar}
      />
      <span>
        <strong>{props.rotulo}</strong>
        {props.exemplo && <small>{props.exemplo}</small>}
      </span>
    </label>
  );
}
