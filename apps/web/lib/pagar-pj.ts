import { calcularRetencoes, type ParametrosDoMotor, type ResultadoDasRetencoes } from "@cnpjtec/motor-regras";
import { baseDeRegras } from "@cnpjtec/regras";
import { z } from "zod";

/** Valor já normalizado no navegador por lerValor: "5000.00". */
const Dinheiro = z.string().trim().regex(/^\d{1,9}(\.\d{1,2})?$/, "Valor inválido.");
const Data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
const Regime = z.enum(["mei", "simples", "lucro_presumido_ou_real"]);

export const PedidoPagarPj = z
  .object({
    valorDaNota: Dinheiro,
    dataDoPagamento: Data,
    dataDaNota: Data.optional(),
    regimeDeQuemContrata: Regime,
    regimeDoPrestador: Regime,
    servico: z.enum(["profissional", "limpeza_seguranca", "manutencao_obra", "outro"]),
    cessaoOuEmpreitada: z.boolean().default(false),
    prestadorNoAnexoIV: z.boolean().optional(),
  })
  .strict();
export type PedidoPagarPj = z.input<typeof PedidoPagarPj>;
export type RespostaPagarPj = ResultadoDasRetencoes;

/** Quanto reter, quanto pagar ao prestador e quando vence cada guia. Nada é guardado. */
export function calcularPagamentoPj(pedido: z.output<typeof PedidoPagarPj>): RespostaPagarPj {
  return calcularRetencoes(pedido, baseDeRegras.parametros as unknown as ParametrosDoMotor);
}
