import DecimalBase from "decimal.js";
import { ParametroAusente, PerfilInvalido } from "./classificar";
import { diaDoMesSeguinte, diaUtilAteh } from "./dias-uteis";
import type { DecimalTexto, ParametrosDoMotor } from "./tipos";

const Decimal = DecimalBase.clone({ precision: 40 });

/** Regime da empresa que contrata ou que presta o serviço. */
export type RegimeDaEmpresa = "mei" | "simples" | "lucro_presumido_ou_real";

/**
 * Tipo do serviço, nos grupos que mudam a retenção.
 * - profissional: profissões da lista do imposto de renda (advocacia, contabilidade, engenharia, TI...).
 * - limpeza_seguranca: limpeza, conservação, segurança, vigilância e locação de mão de obra.
 * - manutencao_obra: hidráulica, elétrica, pintura, alvenaria, carpintaria, conserto de veículos e de outros bens.
 * - outro: serviço fora dessas listas.
 */
export type TipoDeServico = "profissional" | "limpeza_seguranca" | "manutencao_obra" | "outro";

export interface EntradaDasRetencoes {
  /** Valor bruto da nota. */
  valorDaNota: DecimalTexto;
  /** Data do pagamento ou do crédito, o que vier primeiro (AAAA-MM-DD). */
  dataDoPagamento: string;
  /** Data de emissão da nota (AAAA-MM-DD). Se faltar, usa a do pagamento. Conta o prazo do INSS. */
  dataDaNota?: string | undefined;
  regimeDeQuemContrata: RegimeDaEmpresa;
  regimeDoPrestador: RegimeDaEmpresa;
  servico: TipoDeServico;
  /** Pessoas do prestador à disposição de quem contrata, ou obra por empreitada. */
  cessaoOuEmpreitada: boolean;
  /** Prestador do Simples numa atividade do Anexo IV (limpeza, vigilância, obras, advocacia). */
  prestadorNoAnexoIV?: boolean | undefined;
}

export interface Retencao {
  tributo: "imposto_de_renda" | "contribuicoes" | "inss";
  nome: string;
  /** Alíquota em percentual, como "1.50". */
  aliquota: DecimalTexto;
  valor: DecimalTexto;
  /** Retenção de até R$ 10 que a lei dispensa. O valor fica zero. */
  dispensada: boolean;
  vencimento: string;
  /** Código da guia (DARF). Nulo quando a guia sai pela DCTFWeb ou o código não foi conferido. */
  codigo: string | null;
  regra: string;
}

export interface ResultadoDasRetencoes {
  valorDaNota: DecimalTexto;
  retencoes: Retencao[];
  totalRetido: DecimalTexto;
  /** O que vai para o prestador. */
  valorAPagar: DecimalTexto;
  /** Contribuição que quem contrata paga por conta própria, sem descontar do prestador. */
  custoDeQuemContrata: { nome: string; aliquota: DecimalTexto; valor: DecimalTexto; vencimento: string; regra: string } | null;
  regrasAplicadas: string[];
  avisos: string[];
}

const dinheiro = (d: DecimalBase) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
const percentual = (d: DecimalBase) => d.times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
const DATA = /^\d{4}-\d{2}-\d{2}$/;

function lerData(v: string | undefined, nome: string): string {
  if (!v || !DATA.test(v) || Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()) || new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) !== v) {
    throw new PerfilInvalido(`${nome} inválida.`);
  }
  return v;
}

/** Alíquota das contribuições federais vigente no ano: a da chave mais recente que não passa do ano. */
function contribuicoesDoAno(tabela: Record<string, { valor: string; tributos: string; regra: string; codigo?: string | undefined }>, ano: number) {
  const chave = Object.keys(tabela)
    .map(Number)
    .filter((a) => a <= ano)
    .sort((a, b) => b - a)[0];
  if (chave === undefined) throw new ParametroAusente(`Não há alíquota de contribuições cadastrada para ${ano}.`);
  return tabela[String(chave)]!;
}

/**
 * Quanto quem contrata retém ao pagar uma empresa por serviço, quanto sobra para o prestador e quando
 * vence cada guia. O ISS fica fora da conta, porque depende da lei de cada cidade.
 */
export function calcularRetencoes(entrada: EntradaDasRetencoes, parametros: ParametrosDoMotor): ResultadoDasRetencoes {
  const p = parametros.retencoes;
  if (!p) throw new ParametroAusente("Não há parâmetros de retenção na base de regras.");

  let valor: DecimalBase;
  try {
    valor = new Decimal(entrada.valorDaNota);
  } catch {
    throw new PerfilInvalido("Valor da nota inválido.");
  }
  if (!valor.isFinite() || valor.lessThanOrEqualTo(0)) throw new PerfilInvalido("Informe o valor da nota.");
  const pagamento = lerData(entrada.dataDoPagamento, "Data do pagamento");
  const nota = entrada.dataDaNota ? lerData(entrada.dataDaNota, "Data da nota") : pagamento;
  const ano = Number(pagamento.slice(0, 4));

  const prestadorNoSimples = entrada.regimeDoPrestador !== "lucro_presumido_ou_real";
  const contrataNoSimples = entrada.regimeDeQuemContrata !== "lucro_presumido_ou_real";
  const vencimentoFederal = diaUtilAteh(diaDoMesSeguinte(pagamento, 20));

  const regras = new Set<string>();
  const avisos: string[] = [];
  const retencoes: Retencao[] = [];

  // Imposto de renda.
  const aliquotaIr =
    entrada.servico === "profissional" ? p.irrfProfissional : entrada.servico === "limpeza_seguranca" ? p.irrfLimpezaSeguranca : null;
  if (prestadorNoSimples) {
    regras.add("R61");
  } else if (aliquotaIr) {
    regras.add(aliquotaIr.regra);
    const calculado = new Decimal(valor.times(aliquotaIr.valor).toDecimalPlaces(2, Decimal.ROUND_HALF_UP));
    const dispensada = calculado.lessThanOrEqualTo(p.irrfDispensaAte.valor);
    retencoes.push({
      tributo: "imposto_de_renda",
      nome: "Imposto de renda",
      aliquota: percentual(new Decimal(aliquotaIr.valor)),
      valor: dispensada ? "0.00" : dinheiro(calculado),
      dispensada,
      vencimento: vencimentoFederal,
      codigo: "1708",
      regra: aliquotaIr.regra,
    });
    if (entrada.regimeDeQuemContrata === "mei") {
      regras.add("R61");
      avisos.push("Não conferimos se o MEI que contrata precisa reter o imposto de renda. Confirme com um contador antes de pagar.");
    }
  }

  // CSLL, Cofins e PIS/Pasep (só a CSLL a partir de 2027).
  const servicoComContribuicoes = entrada.servico !== "outro";
  if (servicoComContribuicoes && !prestadorNoSimples) {
    if (contrataNoSimples) {
      regras.add("R61");
    } else {
      const c = contribuicoesDoAno(p.contribuicoesFederais, ano);
      regras.add(c.regra);
      const calculado = new Decimal(valor.times(c.valor).toDecimalPlaces(2, Decimal.ROUND_HALF_UP));
      const dispensada = calculado.lessThanOrEqualTo(p.contribuicoesDispensaAte.valor);
      retencoes.push({
        tributo: "contribuicoes",
        nome: c.tributos,
        aliquota: percentual(new Decimal(c.valor)),
        valor: dispensada ? "0.00" : dinheiro(calculado),
        dispensada,
        vencimento: vencimentoFederal,
        codigo: c.codigo ?? null,
        regra: c.regra,
      });
      if (!c.codigo && !dispensada) avisos.push(`O código da guia de ${c.tributos} retida ainda não foi conferido. Confirme com o contador.`);
    }
  }

  // INSS de 11% na cessão de mão de obra ou empreitada.
  if (entrada.cessaoOuEmpreitada) {
    regras.add(p.inssCessao.regra);
    const sofre =
      entrada.regimeDoPrestador === "lucro_presumido_ou_real" ||
      (entrada.regimeDoPrestador === "simples" && entrada.prestadorNoAnexoIV === true);
    if (sofre) {
      retencoes.push({
        tributo: "inss",
        nome: "INSS",
        aliquota: percentual(new Decimal(p.inssCessao.valor)),
        valor: dinheiro(valor.times(p.inssCessao.valor)),
        dispensada: false,
        vencimento: diaUtilAteh(diaDoMesSeguinte(nota, 20)),
        codigo: null,
        regra: p.inssCessao.regra,
      });
      avisos.push("Se a nota separar material ou equipamento, o INSS pode ser calculado sobre uma base menor. Confira com o contador.");
    } else if (entrada.regimeDoPrestador === "simples") {
      avisos.push("Empresa do Simples só sofre a retenção de INSS nas atividades do Anexo IV, como limpeza, vigilância e obras. Confirme o anexo com o prestador.");
    }
  }

  // Contribuição patronal de quem contrata MEI para obra e conserto.
  let custoDeQuemContrata: ResultadoDasRetencoes["custoDeQuemContrata"] = null;
  if (entrada.regimeDoPrestador === "mei" && entrada.servico === "manutencao_obra") {
    regras.add(p.cppMei.regra);
    custoDeQuemContrata = {
      nome: "INSS patronal pago por quem contrata",
      aliquota: percentual(new Decimal(p.cppMei.valor)),
      valor: dinheiro(valor.times(p.cppMei.valor)),
      vencimento: diaUtilAteh(diaDoMesSeguinte(pagamento, 20)),
      regra: p.cppMei.regra,
    };
    avisos.push(
      "Essa contribuição vale para hidráulica, eletricidade, pintura, alvenaria, carpintaria e conserto de veículos. Em outro conserto feito por MEI, ela não existe.",
    );
  }

  regras.add("R64");
  avisos.push("O ISS depende da cidade: veja na prefeitura se você precisa reter. A conta acima não inclui o ISS.");

  const total = retencoes.reduce((t, r) => t.plus(r.valor), new Decimal(0));
  if (total.greaterThan(0)) {
    regras.add("R65");
    avisos.push("Quem retém informa as retenções na EFD-Reinf e na DCTFWeb do mês seguinte. O contador costuma fazer isso.");
  }

  return {
    valorDaNota: dinheiro(valor),
    retencoes,
    totalRetido: dinheiro(total),
    valorAPagar: dinheiro(valor.minus(total)),
    custoDeQuemContrata,
    regrasAplicadas: [...regras],
    avisos,
  };
}
