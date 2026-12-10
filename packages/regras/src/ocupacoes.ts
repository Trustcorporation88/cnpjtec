import { z } from "zod";
import dadosMei from "../dados/ocupacoes-mei.json";
import dadosProfissoes from "../dados/profissoes.json";
import { normalizar, PALAVRAS_VAZIAS, raiz } from "./servicos";

/**
 * "Minha profissão pode ser MEI?": a lista oficial de ocupações permitidas ao MEI (Anexo XI da
 * Resolução CGSN 140/2018, lida do PDF da Receita por servicos/anexo-xi/ler_anexo_xi.py) e as
 * profissões regulamentadas que não podem ser MEI, com a redução de IBS/CBS de cada grupo.
 */
const OcupacaoMei = z
  .object({
    ocupacao: z.string().min(3),
    cnae: z.string().regex(/^\d{4}-\d\/\d{2}$/),
    descricao: z.string().min(3),
    iss: z.boolean(),
    icms: z.boolean(),
    tabela: z.enum(["A", "B"]),
  })
  .strict();
export type OcupacaoMei = z.infer<typeof OcupacaoMei>;

const TabelaMei = z
  .object({
    fonte: z.string(),
    url: z.string().url(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    baixadoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    total: z.number().int(),
    itens: z.array(OcupacaoMei).min(400),
  })
  .strict()
  .refine((t) => t.total === t.itens.length, "total diferente do número de itens");
export const tabelaMei = TabelaMei.parse(dadosMei);

const CategoriaProfissao = z.enum(["saude", "saude_a_confirmar", "intelectual", "regulamentada"]);
export type CategoriaProfissao = z.infer<typeof CategoriaProfissao>;
const Profissao = z
  .object({
    id: z.string().regex(/^[a-z-]+$/),
    nome: z.string(),
    conselho: z.string(),
    categoria: CategoriaProfissao,
    /** No Simples Nacional, a atividade vai para o Anexo III ou V conforme o fator R (R54). */
    fatorR: z.literal(true).optional(),
    sinonimos: z.array(z.string().regex(/^[a-z ]+$/)).min(1),
  })
  .strict();
export type Profissao = z.infer<typeof Profissao>;
export const profissoes = z
  .object({ fonte: z.string(), profissoes: z.array(Profissao).min(1) })
  .strict()
  .parse(dadosProfissoes).profissoes;

/** Regras que valem para cada grupo de profissão regulamentada (ver regras.json). */
export const REGRAS_DA_CATEGORIA: Record<CategoriaProfissao, string[]> = {
  saude: ["R46", "R47", "R48", "R50"],
  saude_a_confirmar: ["R46", "R47", "R50"],
  intelectual: ["R46", "R47", "R49", "R50"],
  regulamentada: ["R46", "R47", "R50"],
};

/** Redução de IBS/CBS do grupo, em %, ou null quando a lei não dá redução ou ela não está clara. */
export function reducaoDaCategoria(categoria: CategoriaProfissao): number | null {
  return categoria === "saude" ? 60 : categoria === "intelectual" ? 30 : null;
}

const VAZIAS = new Set([...PALAVRAS_VAZIAS, "independente", "ambulante", "pode", "ser", "mei", "profissao", "quero"]);

function palavras(texto: string): string[] {
  return normalizar(texto)
    .split(" ")
    .filter((p) => p.length > 1 && !VAZIAS.has(p))
    .map(raiz);
}

/**
 * Palavras do dia a dia ligadas às palavras do Anexo XI. Só ligam palavras: a resposta continua
 * saindo da lista oficial.
 */
const SINONIMOS: Record<string, string[]> = {
  uber: ["motorista"], "99": ["motorista"], indrive: ["motorista"], aplicativo: ["motorista"], app: ["motorista"],
  ifood: ["entregador", "motoboy"], rappi: ["entregador", "motoboy"], loggi: ["entregador", "motoboy"],
  entregador: ["entregador", "motoboy"], entregadora: ["entregador", "motoboy"], entrega: ["entregador", "motoboy"], entregas: ["entregador", "motoboy"],
  natura: ["cosmeticos", "perfumaria"], avon: ["cosmeticos", "perfumaria"], boticario: ["cosmeticos", "perfumaria"],
  eudora: ["cosmeticos", "perfumaria"], jequiti: ["cosmeticos", "perfumaria"], maquiagem: ["cosmeticos"],
  revendedora: ["comerciante"], revendedor: ["comerciante"], revenda: ["comerciante"], revendo: ["comerciante"],
  vendo: ["comerciante"], vendedora: ["comerciante"], vendedor: ["comerciante"],
  bolo: ["doceiro", "confeiteiro"], bolos: ["doceiro", "confeiteiro"], doce: ["doceiro"], doces: ["doceiro"],
  salgado: ["salgadeiro"], salgados: ["salgadeiro"], marmita: ["cozinheiro"], marmitas: ["cozinheiro"],
  unha: ["manicure"], unhas: ["manicure"], cabelo: ["cabeleireiro"], faxina: ["diarista"], faxineira: ["diarista"],
};
const SINONIMOS_RAIZ = new Map(
  Object.entries(SINONIMOS).map(([k, v]) => [raiz(normalizar(k)), v.map((x) => raiz(normalizar(x)))]),
);

const indice = tabelaMei.itens.map((item) => ({
  item,
  ocupacao: new Set(palavras(item.ocupacao)),
  descricao: new Set(palavras(item.descricao)),
}));

function casa(conjunto: Set<string>, termo: string): boolean {
  // Palavra com sinônimo casa só pelos sinônimos: "natura" é a marca, não "produtos naturais".
  const alternativas = SINONIMOS_RAIZ.get(termo);
  if (alternativas) return alternativas.some((a) => casaPalavra(conjunto, a));
  return casaPalavra(conjunto, termo);
}

function casaPalavra(conjunto: Set<string>, termo: string): boolean {
  if (conjunto.has(termo)) return true;
  // Palavra ainda sendo digitada: "cabelei" casa com "cabeleireir".
  if (termo.length >= 4) for (const p of conjunto) if (p.startsWith(termo)) return true;
  return false;
}

export function buscarOcupacoesMei(consulta: string, limite = 8): OcupacaoMei[] {
  const termos = [...new Set(palavras(consulta))];
  if (termos.length === 0) return [];
  return indice
    .map(({ item, ocupacao, descricao }) => {
      let pontos = 0;
      let naOcupacao = 0;
      for (const t of termos) {
        if (casa(ocupacao, t)) {
          pontos += 3;
          naOcupacao += 1;
        } else if (casa(descricao, t)) pontos += 1;
      }
      // Pelo menos metade das palavras tem de estar no nome da ocupação.
      const valido = naOcupacao > 0 && naOcupacao * 2 >= termos.length;
      return { item, pontos: valido ? pontos : 0 };
    })
    .filter((r) => r.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos || a.item.ocupacao.length - b.item.ocupacao.length)
    // Fica só o que chega perto do melhor resultado, para não listar ocupação que casou por acaso.
    .filter((r, _, todos) => r.pontos >= (todos[0]?.pontos ?? 0) * 0.6)
    .slice(0, limite)
    .map((r) => r.item);
}

export function acharProfissaoRegulamentada(consulta: string): Profissao | null {
  const termos = new Set(palavras(consulta));
  if (termos.size === 0) return null;
  let melhor: { p: Profissao; tamanho: number } | null = null;
  for (const p of profissoes) {
    for (const s of p.sinonimos) {
      const alvo = palavras(s);
      if (alvo.length > 0 && alvo.every((t) => termos.has(t)) && (!melhor || alvo.length > melhor.tamanho)) {
        melhor = { p, tamanho: alvo.length };
      }
    }
  }
  return melhor?.p ?? null;
}

export interface RespostaPodeSerMei {
  consulta: string;
  profissao: (Profissao & { reducao: number | null; regras: string[] }) | null;
  ocupacoes: OcupacaoMei[];
}

export function podeSerMei(consulta: string, limite = 8): RespostaPodeSerMei {
  const p = acharProfissaoRegulamentada(consulta);
  return {
    consulta,
    profissao: p ? { ...p, reducao: reducaoDaCategoria(p.categoria), regras: REGRAS_DA_CATEGORIA[p.categoria] } : null,
    ocupacoes: buscarOcupacoesMei(consulta, limite),
  };
}

/** "CABELEIREIRO(A) INDEPENDENTE" vira "Cabeleireiro(a)". */
export function nomeDaOcupacao(ocupacao: string): string {
  const semIndependente = ocupacao.replace(/\s+INDEPENDENTE\b/g, "").trim().replace(/[,;]$/, "");
  const minusculas = semIndependente.toLocaleLowerCase("pt-BR");
  return minusculas.charAt(0).toLocaleUpperCase("pt-BR") + minusculas.slice(1);
}
