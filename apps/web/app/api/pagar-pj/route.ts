import { ParametroAusente, PerfilInvalido } from "@cnpjtec/motor-regras";
import { calcularPagamentoPj, PedidoPagarPj } from "@/lib/pagar-pj";

/** Pagamento a prestador PJ: retenções, valor líquido e vencimentos. Nada é guardado. */
export async function POST(request: Request): Promise<Response> {
  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const pedido = PedidoPagarPj.safeParse(corpo);
  if (!pedido.success) return Response.json({ erro: "Confira os dados informados." }, { status: 400 });
  try {
    return Response.json(calcularPagamentoPj(pedido.data));
  } catch (e) {
    if (e instanceof PerfilInvalido) return Response.json({ erro: e.message }, { status: 400 });
    if (e instanceof ParametroAusente) return Response.json({ erro: "Ainda não temos as regras para essa data." }, { status: 400 });
    throw e;
  }
}
