import { anoDaDeclaracao, prepararDeclaracao, type Venda } from "@cnpjtec/motor-regras";
import { baseDeRegras } from "@cnpjtec/regras";
import { medirCaderno } from "./caderno-limite";
import { MESES } from "./declaracao";
import { DIA_DO_DAS } from "./lembretes";

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface PainelDoMes {
  /** Uso do limite do MEI no ano, pelo caderno. Nulo quando não há venda anotada no ano. */
  limite: {
    ano: number;
    realizado: string;
    limite: string;
    percentualUsado: number;
    regra: string;
  } | null;
  /** Próxima guia do MEI (DAS). */
  das: { vencimento: string; competencia: string; regra: "R32" };
  /** Declaração anual que está aberta ou é a próxima. */
  declaracao: { anoCalendario: number; prazo: string; situacao: string; regra: "R33" };
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Próximo vencimento da guia do MEI a partir de hoje, com o mês a que ela se refere. */
export function proximoDas(hoje: string): PainelDoMes["das"] {
  const m = DATA.exec(hoje);
  if (!m) throw new Error("Data inválida.");
  let ano = Number(m[1]);
  let mes = Number(m[2]);
  if (Number(m[3]) > DIA_DO_DAS) {
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }
  const competenciaMes = mes === 1 ? 12 : mes - 1;
  const competenciaAno = mes === 1 ? ano - 1 : ano;
  return {
    vencimento: `${ano}-${doisDigitos(mes)}-${doisDigitos(DIA_DO_DAS)}`,
    competencia: `${MESES[competenciaMes - 1]} de ${competenciaAno}`,
    regra: "R32",
  };
}

/**
 * Resumo do mês para a página da conta: quanto do limite já foi usado, a próxima guia e o prazo da
 * declaração anual. Puro: a data vem de fora. Os valores legais vêm da base de regras.
 */
export function montarPainel(vendas: Venda[], hoje: string): PainelDoMes {
  const m = DATA.exec(hoje);
  if (!m) throw new Error("Data inválida.");
  const ano = Number(m[1]);
  const agora = new Date(ano, Number(m[2]) - 1, Number(m[3]));

  const medida = medirCaderno(vendas, ano, agora);
  const limite = medida
    ? {
        ano,
        realizado: medida.realizado,
        limite: medida.limite,
        percentualUsado: Math.round(Number(medida.percentualUsado)),
        regra: baseDeRegras.parametros.limiteMeiAnual[String(ano)]?.regra ?? "R14",
      }
    : null;

  const anoDeclarado = anoDaDeclaracao(hoje);
  const d = prepararDeclaracao({ vendas, anoCalendario: anoDeclarado, hoje }, baseDeRegras.parametros);

  return {
    limite,
    das: proximoDas(hoje),
    declaracao: { anoCalendario: anoDeclarado, prazo: d.prazo, situacao: d.situacao, regra: "R33" },
  };
}
