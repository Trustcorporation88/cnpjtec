import type { Metadata } from "next";
import { baseDeRegras } from "@cnpjtec/regras";
import { profissoes } from "@cnpjtec/regras/ocupacoes";
import { ComparadorPfOuMe, type CidadeComIss } from "@/components/ComparadorPfOuMe";
import { Fontes } from "@/components/Fontes";
import { citar } from "@/lib/regras-tela";

export const metadata: Metadata = {
  title: "Pessoa física com CNPJ técnico ou ME? | ProContador",
  description:
    "Para quem não pode ser MEI, como fisioterapeuta, psicólogo e dentista: compare quanto paga em 2027 como pessoa física com CNPJ técnico e como microempresa no Simples Nacional, e veja os riscos de cada caminho.",
};

export const dynamic = "force-dynamic";

/** ISS fixo de autônomo por cidade, da base de regras (valor por trimestre dividido por 3). */
function cidadesComIss(): CidadeComIss[] {
  const lista = baseDeRegras.parametros.profissional?.issAutonomoMunicipal ?? [];
  return lista.map((c) => ({
    id: c.id,
    cidade: c.cidade,
    uf: c.uf,
    ano: c.ano,
    regra: c.regra,
    trimestral: c.valorTrimestral,
    mensal: (Math.round((Number(c.valorTrimestral) / 3) * 100) / 100).toFixed(2),
  }));
}

function Regra({ id }: { id: string }) {
  return (
    <a className="ref" href={`#regra-${id}`}>
      (regra {id})
    </a>
  );
}

export default async function PaginaPfOuMe({ searchParams }: { searchParams: Promise<{ profissao?: string; receita?: string }> }) {
  const { profissao, receita } = await searchParams;
  const receitaInicial = receita && /^\d{1,9}(\.\d{1,2})?$/.test(receita) ? receita.replace(".", ",") : "";
  const opcoes = profissoes.map((p) => ({ id: p.id, nome: p.nome }));
  const inicial = opcoes.some((o) => o.id === profissao) ? profissao! : "fisioterapeuta";
  return (
    <article className="guia">
      <div className="placa">
        <p>Para quem não pode ser MEI</p>
        <h1>Pessoa física com CNPJ técnico ou ME?</h1>
      </div>
      <p className="resumo">
        Diga quanto entra por mês e veja quanto você paga em 2027 em cada caminho: continuar pessoa física, agora com o
        imposto novo, ou abrir uma microempresa no Simples Nacional.
      </p>

      <ComparadorPfOuMe profissoes={opcoes} inicial={inicial} receitaInicial={receitaInicial} cidades={cidadesComIss()} />

      <section aria-labelledby="t-riscos-pf">
        <h2 id="t-riscos-pf">Os riscos de continuar pessoa física em 2027</h2>
        <ul className="lista-mei">
          <li>
            <strong>Imposto novo sobre tudo o que entra.</strong> A partir de 2027, quem atende como pessoa física e não
            é nanoempreendedor paga CBS e IBS sobre o que recebe, sem quase nada para abater. A saúde tem desconto de
            60%. <Regra id="R51" /> <Regra id="R48" />
          </li>
          <li>
            <strong>CNPJ técnico e nota fiscal.</strong> Quem passa a pagar o imposto novo precisa de inscrição no CNPJ
            da pessoa física e de documento fiscal. Deixar de emitir pode dar multa. <Regra id="R11" /> <Regra id="R29" />
          </li>
          <li>
            <strong>Imposto de renda alto e todo mês.</strong> O carnê-leão chega a 27,5% para quem recebe mais de R$
            7.350 no mês, e o atraso tem multa e juros. <Regra id="R52" />
          </li>
          <li>
            <strong>INSS de 20%.</strong> O autônomo paga 20% do que recebe, até o teto, todo mês. <Regra id="R53" />
          </li>
          <li>
            <strong>A Receita vê tudo.</strong> Os recibos do Receita Saúde vão para a declaração dos pacientes e são
            cruzados com o seu carnê-leão. Diferença leva à malha fina. <Regra id="R56" />
          </li>
          <li>
            <strong>Dúvida do nanoempreendedor.</strong> Quem recebe pouco pode ficar fora do imposto novo, mas não está
            definido se isso vale para profissão que não pode ser MEI. <Regra id="R47" />
          </li>
        </ul>
      </section>

      <section aria-labelledby="t-riscos-me">
        <h2 id="t-riscos-me">O que pesa na ME</h2>
        <ul className="lista-mei">
          <li>
            <strong>Contador todo mês.</strong> A ME tem guia, folha do pró-labore e declarações. O contador é um custo
            fixo, mesmo nos meses fracos.
          </li>
          <li>
            <strong>Pró-labore de 28% todo mês.</strong> Para pagar 6% e não 15,5%, o salário que você se paga precisa
            ser de pelo menos 28% do que entra. Se esquecer, a guia sobe. <Regra id="R54" />
          </li>
          <li>
            <strong>Abrir e fechar tem custo e prazo.</strong> Contrato, registro no conselho como empresa, alvará e
            inscrição na prefeitura. Veja os valores da sua cidade com o contador.
          </li>
          <li>
            <strong>Lucro acima de R$ 50 mil por mês.</strong> A partir desse valor, o lucro distribuído tem retenção
            de 10% de imposto de renda. <Regra id="R55" />
          </li>
        </ul>
      </section>

      <Fontes regras={citar(["R11", "R29", "R47", "R48", "R49", "R50", "R51", "R52", "R53", "R54", "R55", "R56", "R57"])} versao={baseDeRegras.versao} />
    </article>
  );
}
