import { nomeDaOcupacao, podeSerMei, tabelaMei } from "@cnpjtec/regras/ocupacoes";

function impostoNaGuia(iss: boolean, icms: boolean): string {
  if (iss && icms) return "ICMS e ISS (comércio ou indústria e serviço)";
  if (icms) return "ICMS (comércio ou indústria)";
  if (iss) return "ISS (serviço)";
  return "só o INSS (sem ICMS e sem ISS)";
}

/** "Minha profissão pode ser MEI?": lista oficial do Anexo XI e profissões regulamentadas. Nada é guardado. */
export async function GET(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams.get("q")?.slice(0, 120) ?? "";
  const r = podeSerMei(q, 6);
  return Response.json(
    {
      consulta: r.consulta,
      profissao: r.profissao,
      ocupacoes: r.ocupacoes.map((o) => ({
        nome: nomeDaOcupacao(o.ocupacao),
        oficial: o.ocupacao,
        cnae: o.cnae,
        atividade: o.descricao.charAt(0) + o.descricao.slice(1).toLocaleLowerCase("pt-BR"),
        imposto: impostoNaGuia(o.iss, o.icms),
      })),
      fonte: { baixadoEm: tabelaMei.baixadoEm, total: tabelaMei.total },
    },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
