import { PerfilInvalido } from "@cnpjtec/motor-regras";
import { compararParaProfissao, PedidoPfOuMe } from "@/lib/pf-ou-me";

/** Pessoa física com CNPJ técnico ou ME: conta do mês. Nada é guardado. */
export async function POST(request: Request): Promise<Response> {
  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const pedido = PedidoPfOuMe.safeParse(corpo);
  if (!pedido.success) return Response.json({ erro: "Confira os valores informados." }, { status: 400 });
  try {
    return Response.json(compararParaProfissao(pedido.data));
  } catch (e) {
    if (e instanceof PerfilInvalido) return Response.json({ erro: e.message }, { status: 400 });
    if (e instanceof Error && e.message === "Profissão desconhecida.") return Response.json({ erro: e.message }, { status: 400 });
    throw e;
  }
}
