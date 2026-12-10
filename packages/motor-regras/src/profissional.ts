import DecimalBase from "decimal.js";
import { ParametroAusente, PerfilInvalido } from "./classificar";
import type { DecimalTexto, ParametrosDoMotor, ParametrosDoProfissional } from "./tipos";

const Decimal = DecimalBase.clone({ precision: 40 });
type D = DecimalBase;

/** Grupo da profissão para o desconto do IBS/CBS (art. 130 e art. 127 da LC 214). */
export type GrupoDoProfissional = "saude" | "intelectual" | "outra";

export interface EntradaDoProfissional {
  /** Quanto entra por mês, bruto. */
  receitaMensal: DecimalTexto;
  /** Gastos do trabalho por mês (aluguel de sala, material). Entram no livro-caixa e no lucro da ME. */
  despesasMensais: DecimalTexto;
  grupo: GrupoDoProfissional;
  /** A atividade segue o fator R do Simples (Anexo III ou V). Sem isso, a ME não é calculada. */
  sujeitaAoFatorR: boolean;
  /** Mensalidade do contador da ME, informada pela pessoa (estimativa, não é valor legal). */
  contadorMensal: DecimalTexto;
  /** ISS fixo do autônomo cobrado pela prefeitura, por mês (varia por cidade). */
  issAutonomoMensal: DecimalTexto;
}

export interface CustoDaPessoaFisica {
  cbs: DecimalTexto;
  ibs: DecimalTexto;
  inss: DecimalTexto;
  impostoDeRenda: DecimalTexto;
  iss: DecimalTexto;
  total: DecimalTexto;
  sobra: DecimalTexto;
  /** Total sem CBS e IBS, se a dispensa do nanoempreendedor valer (ponto em aberto, R47). */
  totalSeNano: DecimalTexto | null;
}

export interface CustoDaEmpresa {
  anexo: "III" | "V";
  proLabore: DecimalTexto;
  aliquotaEfetiva: DecimalTexto;
  das: DecimalTexto;
  inssProLabore: DecimalTexto;
  impostoDeRendaProLabore: DecimalTexto;
  impostoSobreLucro: DecimalTexto;
  contador: DecimalTexto;
  total: DecimalTexto;
  sobra: DecimalTexto;
}

export interface ComparacaoDoProfissional {
  ano: string;
  receitaMensal: DecimalTexto;
  pessoaFisica: CustoDaPessoaFisica;
  /** Melhor das opções de ME (Anexo III com pró-labore de 28% ou Anexo V com pró-labore mínimo). */
  empresa: CustoDaEmpresa | null;
  alternativaDaEmpresa: CustoDaEmpresa | null;
  melhor: "pessoa_fisica" | "empresa" | "empate" | null;
  /** Quanto a melhor opção deixa a mais no bolso por mês. */
  diferencaMensal: DecimalTexto;
  regrasAplicadas: string[];
  avisos: string[];
}

const dinheiro = (d: D) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);

/** "R$ 4.583,33", para os avisos em texto. */
function reais(d: D): string {
  const [inteiro = "0", centavos = "00"] = dinheiro(d).split(".");
  return `R$ ${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${centavos}`;
}

function lerValor(v: string, nome: string): D {
  let d: D;
  try {
    d = new Decimal(v);
  } catch {
    throw new PerfilInvalido(`${nome} inválido.`);
  }
  if (!d.isFinite() || d.isNegative()) throw new PerfilInvalido(`${nome} inválido.`);
  return d;
}

/**
 * Imposto de renda do mês: tabela progressiva sobre o rendimento menos as deduções (INSS e
 * livro-caixa) e, depois, a redução da Lei 15.270, que olha o rendimento tributável bruto (R52).
 */
export function impostoDeRendaMensal(rendimento: D, deducoes: D, p: ParametrosDoProfissional["irpfMensal"]): D {
  const base = Decimal.max(rendimento.minus(Decimal.max(deducoes, p.descontoSimplificado)), 0);
  const faixa = p.faixas.find((f) => f.ate === null || base.lessThanOrEqualTo(f.ate))!;
  const imposto = Decimal.max(base.times(faixa.aliquota).minus(faixa.deduzir), 0);
  let reducao = new Decimal(0);
  if (rendimento.lessThanOrEqualTo(p.isentoAte)) reducao = Decimal.min(imposto, p.reducaoMaxima);
  else if (rendimento.lessThanOrEqualTo(p.reducaoAte)) {
    reducao = Decimal.max(new Decimal(p.reducaoA).minus(rendimento.times(p.reducaoB)), 0);
  }
  return Decimal.max(imposto.minus(reducao), 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

function aliquotaEfetiva(rbt12: D, faixas: { ate: string; aliquota: string; deduzir: string }[]): D | null {
  const f = faixas.find((x) => rbt12.lessThanOrEqualTo(x.ate));
  if (!f) return null;
  return rbt12.times(f.aliquota).minus(f.deduzir).dividedBy(rbt12);
}

/**
 * Para quem não pode ser MEI: quanto custa por mês atender como pessoa física (CNPJ técnico,
 * carnê-leão, INSS de autônomo, CBS e IBS com o desconto da profissão) e como ME no Simples
 * Nacional (DAS, pró-labore, INSS e IR do pró-labore, contador). Valores do ano dos parâmetros.
 */
export function compararPessoaFisicaEEmpresa(
  entrada: EntradaDoProfissional,
  parametros: ParametrosDoMotor,
): ComparacaoDoProfissional {
  const p = parametros.profissional;
  if (!p) throw new ParametroAusente("Faltam os parâmetros do profissional.");
  const ano = p.ano;
  const salario = parametros.salarioMinimo[ano];
  const tabelaIII = parametros.simplesNacional?.[ano]?.III;
  const limiteMei = parametros.limiteMeiAnual[ano];
  if (!salario || !tabelaIII || !limiteMei) throw new ParametroAusente(`Faltam parâmetros de ${ano}.`);

  const receita = lerValor(entrada.receitaMensal, "Valor recebido por mês");
  const despesas = lerValor(entrada.despesasMensais, "Gastos do mês");
  const contador = lerValor(entrada.contadorMensal, "Mensalidade do contador");
  const issAutonomo = lerValor(entrada.issAutonomoMensal, "ISS do autônomo");
  if (receita.isZero()) throw new PerfilInvalido("Informe quanto você recebe por mês.");
  if (despesas.greaterThan(receita)) throw new PerfilInvalido("Os gastos não podem passar do que você recebe.");

  const regras = new Set<string>([p.irpfMensal.regra, p.inssAutonomo.regra, p.cbs.regra, salario.regra, "R50"]);
  const avisos: string[] = [];
  const minimo = new Decimal(salario.valor);
  const teto = new Decimal(p.inssAutonomo.teto);

  // Pessoa física com CNPJ técnico.
  const desconto =
    entrada.grupo === "saude" ? new Decimal(p.reducaoSaude.valor) : entrada.grupo === "intelectual" ? new Decimal(p.reducaoIntelectual.valor) : new Decimal(0);
  if (entrada.grupo === "saude") regras.add(p.reducaoSaude.regra);
  if (entrada.grupo === "intelectual") regras.add(p.reducaoIntelectual.regra);
  const fatorDesconto = new Decimal(1).minus(desconto);
  const cbs = receita.times(p.cbs.valor).times(fatorDesconto).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const ibs = receita.times(p.ibs.valor).times(fatorDesconto).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const baseInss = Decimal.min(Decimal.max(receita, minimo), teto);
  const inss = baseInss.times(p.inssAutonomo.aliquota).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  // Carnê-leão: o que entrou é o rendimento; INSS e gastos do livro-caixa são deduções.
  const ir = impostoDeRendaMensal(receita, inss.plus(despesas), p.irpfMensal);
  const totalPf = cbs.plus(ibs).plus(inss).plus(ir).plus(issAutonomo);
  const limiteNano = new Decimal(limiteMei.valor).times(parametros.fracaoLimiteNano.valor);
  const podeSerNano = receita.times(12).lessThan(limiteNano);
  if (podeSerNano) {
    regras.add("R47");
    avisos.push(
      `Quem recebe menos de ${reais(limiteNano.dividedBy(12))} por mês pode ficar fora da CBS e do IBS como nanoempreendedor, mas não está definido se isso vale para quem não pode ser MEI.`,
    );
  }
  const pessoaFisica: CustoDaPessoaFisica = {
    cbs: dinheiro(cbs),
    ibs: dinheiro(ibs),
    inss: dinheiro(inss),
    impostoDeRenda: dinheiro(ir),
    iss: dinheiro(issAutonomo),
    total: dinheiro(totalPf),
    sobra: dinheiro(receita.minus(despesas).minus(totalPf)),
    totalSeNano: podeSerNano ? dinheiro(totalPf.minus(cbs).minus(ibs)) : null,
  };
  if (issAutonomo.isZero()) avisos.push("O ISS do autônomo é um valor fixo cobrado pela prefeitura e não entrou na conta. Confira o valor da sua cidade.");

  // ME no Simples Nacional.
  let empresa: CustoDaEmpresa | null = null;
  let alternativa: CustoDaEmpresa | null = null;
  if (entrada.sujeitaAoFatorR) {
    const rbt12 = receita.times(12);
    const efetivaIII = aliquotaEfetiva(rbt12, tabelaIII.faixas);
    const efetivaV = aliquotaEfetiva(rbt12, p.anexoV.faixas);
    if (!efetivaIII || !efetivaV) {
      avisos.push("Receita acima de R$ 1,8 milhão por ano: a comparação com a ME precisa de um contador.");
    } else {
      regras.add(tabelaIII.regra).add(p.anexoV.regra).add(p.fatorR.regra).add(p.inssProLabore.regra);
      const opcao = (anexo: "III" | "V"): CustoDaEmpresa => {
        const proLabore =
          anexo === "III"
            ? Decimal.max(minimo, receita.times(p.fatorR.valor).toDecimalPlaces(2, Decimal.ROUND_UP))
            : minimo;
        const efetiva = anexo === "III" ? efetivaIII : efetivaV;
        const das = receita.times(efetiva).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
        const inssPl = Decimal.min(proLabore, teto).times(p.inssProLabore.valor).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
        const irPl = impostoDeRendaMensal(proLabore, inssPl, p.irpfMensal);
        // Lucro distribuído: sem IR até R$ 50 mil no mês; acima, retenção de 10% sobre o total (R55).
        const lucro = Decimal.max(receita.minus(despesas).minus(das).minus(proLabore).minus(contador), 0);
        const sobreLucro = lucro.greaterThan(50000) ? lucro.times("0.10").toDecimalPlaces(2, Decimal.ROUND_HALF_UP) : new Decimal(0);
        const total = das.plus(inssPl).plus(irPl).plus(contador).plus(sobreLucro);
        return {
          anexo,
          proLabore: dinheiro(proLabore),
          aliquotaEfetiva: efetiva.times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
          das: dinheiro(das),
          inssProLabore: dinheiro(inssPl),
          impostoDeRendaProLabore: dinheiro(irPl),
          impostoSobreLucro: dinheiro(sobreLucro),
          contador: dinheiro(contador),
          total: dinheiro(total),
          sobra: dinheiro(receita.minus(despesas).minus(total)),
        };
      };
      const iii = opcao("III");
      const v = opcao("V");
      [empresa, alternativa] = new Decimal(iii.total).lessThanOrEqualTo(v.total) ? [iii, v] : [v, iii];
      avisos.push(
        "Na ME, a guia do Simples já inclui a CBS e o IBS pela tabela do Simples. O desconto de 60% ou 30% da profissão vale para quem paga pelo regime regular.",
      );
      if (new Decimal(empresa.impostoSobreLucro).greaterThan(0)) regras.add("R55");
    }
  }

  let melhor: ComparacaoDoProfissional["melhor"] = null;
  let diferenca = new Decimal(0);
  if (empresa) {
    diferenca = new Decimal(pessoaFisica.total).minus(empresa.total);
    melhor = diferenca.abs().lessThan(1) ? "empate" : diferenca.greaterThan(0) ? "empresa" : "pessoa_fisica";
  }

  return {
    ano,
    receitaMensal: dinheiro(receita),
    pessoaFisica,
    empresa,
    alternativaDaEmpresa: alternativa,
    melhor,
    diferencaMensal: dinheiro(diferenca.abs()),
    regrasAplicadas: [...regras].sort(),
    avisos,
  };
}
