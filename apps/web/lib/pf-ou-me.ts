import { compararPessoaFisicaEEmpresa, type ComparacaoDoProfissional, type ParametrosDoMotor } from "@cnpjtec/motor-regras";
import { baseDeRegras } from "@cnpjtec/regras";
import { profissoes, type Profissao } from "@cnpjtec/regras/ocupacoes";
import { z } from "zod";

/** Valor já normalizado no navegador por lerValor: "8000.00". */
const Dinheiro = z.string().trim().regex(/^\d{1,9}(\.\d{1,2})?$/, "Valor inválido.");

export const PedidoPfOuMe = z
  .object({
    profissao: z.string().regex(/^[a-z-]+$/),
    receitaMensal: Dinheiro,
    despesasMensais: Dinheiro.default("0"),
    contadorMensal: Dinheiro.default("400"),
    issAutonomoMensal: Dinheiro.default("0"),
  })
  .strict();
export type PedidoPfOuMe = z.input<typeof PedidoPfOuMe>;

export function profissaoPorId(id: string): Profissao | undefined {
  return profissoes.find((p) => p.id === id);
}

export interface RespostaPfOuMe extends ComparacaoDoProfissional {
  profissao: { id: string; nome: string; grupo: "saude" | "intelectual" | "outra"; descontoAConfirmar: boolean };
}

/** Compara pessoa física com CNPJ técnico e ME no Simples para uma profissão regulamentada. */
export function compararParaProfissao(pedido: z.output<typeof PedidoPfOuMe>): RespostaPfOuMe {
  const p = profissaoPorId(pedido.profissao);
  if (!p) throw new Error("Profissão desconhecida.");
  const grupo = p.categoria === "saude" ? "saude" : p.categoria === "intelectual" ? "intelectual" : "outra";
  const r = compararPessoaFisicaEEmpresa(
    {
      receitaMensal: pedido.receitaMensal,
      despesasMensais: pedido.despesasMensais,
      contadorMensal: pedido.contadorMensal,
      issAutonomoMensal: pedido.issAutonomoMensal,
      grupo,
      sujeitaAoFatorR: p.fatorR === true,
    },
    baseDeRegras.parametros as unknown as ParametrosDoMotor,
  );
  if (p.categoria === "saude_a_confirmar") {
    r.avisos.unshift("A lei não cita a sua profissão pelo nome no desconto de 60% da saúde. A conta usou o imposto sem desconto; confirme com um contador.");
  }
  if (!p.fatorR) {
    r.avisos.unshift("Para a sua profissão, o anexo do Simples Nacional depende da atividade exata. A conta da ME fica com o contador.");
  }
  return { ...r, profissao: { id: p.id, nome: p.nome, grupo, descontoAConfirmar: p.categoria === "saude_a_confirmar" } };
}
