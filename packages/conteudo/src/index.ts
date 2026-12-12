import type { Resultado, Trilha } from "@cnpjtec/motor-regras";
import { buscarRegra } from "@cnpjtec/regras";
import {
  rotuloDoStatus,
  textoDaLacuna,
  textoDaPendencia,
  textoDaTrilha,
  textoDoAlerta,
  type Frase,
} from "./textos";

export * from "./textos";

export interface RegraCitada {
  id: string;
  regra: string;
  fonte: string;
  status: string;
  rotuloDoStatus: string;
  /** Verdadeiro quando a fonte ainda não foi conferida no texto oficial. */
  emRevisao: boolean;
  /** Frase pronta para a lista de fontes: se já vale, desde quando, e se já foi conferida. */
  situacao: string;
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** Data da base de regras (AAAA-MM-DD) por extenso, como "1º de janeiro de 2027". */
export function dataPorExtenso(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  if (!ano || !mes || !dia) throw new Error(`Data inválida na base de regras: ${iso}.`);
  return `${dia === 1 ? "1º" : dia} de ${MESES[mes - 1]} de ${ano}`;
}

function hojeIso(hoje: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${hoje.getFullYear()}-${p(hoje.getMonth() + 1)}-${p(hoje.getDate())}`;
}

/** Diz se a regra vale e desde quando, sem escrever data à mão: a data vem da base de regras. */
export function rotuloDaRegra(id: string, hoje: Date = new Date()): string {
  const r = buscarRegra(id);
  if (r.status === "EFEITO_FUTURO" && r.vigenciaInicio) {
    return r.vigenciaInicio > hojeIso(hoje)
      ? `Vale a partir de ${dataPorExtenso(r.vigenciaInicio)}`
      : "Já vale, com mudança prevista no próprio texto da regra";
  }
  return rotuloDoStatus[r.status] ?? r.status;
}

/** Diz se a fonte da regra já foi confirmada no texto da lei ou se ainda espera o contador. */
export function conferenciaDaRegra(id: string): string {
  const { conferencia } = buscarRegra(id);
  if (conferencia === "OFICIAL") return "Confirmada no texto oficial da lei.";
  if (conferencia === "SEM_NORMA") return "Ainda não existe lei publicada sobre isso.";
  return "Aguardando a conferência do contador.";
}

export interface GrupoDeFrases {
  /** Título do bloco, como "Agora" ou "A partir de 1º de janeiro de 2027". */
  titulo: string;
  frases: Frase[];
}

/**
 * Separa as frases pelo momento em que valem: primeiro o que já vale, depois cada data futura,
 * em ordem. A data vem da regra citada na frase; frase sem regra fica em "Agora".
 */
export function separarPorQuando(frases: Frase[], hoje: Date = new Date()): GrupoDeFrases[] {
  const hojeTexto = hojeIso(hoje);
  const agora: Frase[] = [];
  const futuras = new Map<string, Frase[]>();
  for (const f of frases) {
    const inicio = f.regra ? buscarRegra(f.regra).vigenciaInicio : undefined;
    if (inicio && inicio > hojeTexto) {
      futuras.set(inicio, [...(futuras.get(inicio) ?? []), f]);
    } else {
      agora.push(f);
    }
  }
  const grupos: GrupoDeFrases[] = [];
  if (agora.length > 0) grupos.push({ titulo: "Agora", frases: agora });
  for (const data of [...futuras.keys()].sort()) {
    grupos.push({ titulo: `A partir de ${dataPorExtenso(data)}`, frases: futuras.get(data)! });
  }
  return grupos;
}

/** Frase completa da situação da regra, para a lista "De onde tiramos isso". */
export function situacaoDaRegra(id: string, hoje: Date = new Date()): string {
  return `${rotuloDaRegra(id, hoje)}. ${conferenciaDaRegra(id)}`;
}

export interface Diagnostico {
  trilhas: Trilha[];
  titulo: string;
  resumo: string;
  fazerAgora: Frase[];
  naoPrecisa: Frase[];
  /** O que o governo ainda não definiu e pode mudar este resultado. */
  semDefinicao: Frase[];
  /** O que precisa de um contador porque ainda não há regra cadastrada. */
  comContador: Frase[];
  numeros: {
    receitaBrutaTotal: string;
    receitaComputadaNano: string;
    limiteNano: string;
    limiteMei: string;
  };
  regras: RegraCitada[];
}

function semRepetir(frases: Frase[]): Frase[] {
  const vistas = new Set<string>();
  return frases.filter((f) => (vistas.has(f.texto) ? false : (vistas.add(f.texto), true)));
}

/** Monta o diagnóstico em linguagem simples a partir do resultado do motor. Não decide nada. */
export function montarDiagnostico(resultado: Resultado): Diagnostico {
  const [principal, ...demais] = resultado.trilhas;
  if (!principal) throw new Error("Resultado sem trilha.");

  const base = textoDaTrilha[principal];
  const fazerAgora: Frase[] = [...base.fazerAgora];
  const naoPrecisa: Frase[] = [...base.naoPrecisa];
  for (const trilha of demais) {
    fazerAgora.push(...textoDaTrilha[trilha].fazerAgora);
    naoPrecisa.push(...textoDaTrilha[trilha].naoPrecisa);
  }
  for (const alerta of resultado.alertas) {
    fazerAgora.push({ texto: textoDoAlerta[alerta.codigo].texto, regra: alerta.regra });
  }

  const semDefinicao: Frase[] = resultado.pendencias.map((id) => ({
    texto: textoDaPendencia[id] ?? buscarRegra(id).regra,
    regra: id,
  }));
  const comContador: Frase[] = resultado.lacunas.map((l) => ({ texto: textoDaLacuna[l] }));

  const ids = new Set<string>([
    ...resultado.regrasAplicadas,
    ...resultado.pendencias,
    ...resultado.alertas.map((a) => a.regra),
    ...[...fazerAgora, ...naoPrecisa].flatMap((f) => (f.regra ? [f.regra] : [])),
  ]);
  const regras: RegraCitada[] = [...ids].sort().map((id) => {
    const r = buscarRegra(id);
    return {
      id: r.id,
      regra: r.regra,
      fonte: r.fonte,
      status: r.status,
      rotuloDoStatus: rotuloDaRegra(r.id),
      emRevisao: r.conferencia !== "OFICIAL" && r.conferencia !== "SEM_NORMA",
      situacao: situacaoDaRegra(r.id),
    };
  });

  const titulo =
    principal === "C_MEI_SERVICO" && demais.includes("D_MEI_REVENDA")
      ? "Você é MEI, presta serviço e vende produtos."
      : base.titulo;

  return {
    trilhas: resultado.trilhas,
    titulo,
    resumo: base.resumo,
    fazerAgora: semRepetir(fazerAgora),
    naoPrecisa: semRepetir(naoPrecisa),
    semDefinicao,
    comContador,
    numeros: {
      receitaBrutaTotal: resultado.receitaBrutaTotal,
      receitaComputadaNano: resultado.receitaComputadaNano,
      limiteNano: resultado.limiteNano,
      limiteMei: resultado.limiteMei,
    },
    regras,
  };
}
