import type { Metadata } from "next";
import { baseDeRegras } from "@cnpjtec/regras";
import { Fontes } from "@/components/Fontes";
import { PagarPj } from "@/components/PagarPj";
import { citar } from "@/lib/regras-tela";

export const metadata: Metadata = {
  title: "Vou pagar um prestador PJ | ProContador",
  description:
    "Vai pagar uma empresa por um serviço? Veja quanto reter de imposto de renda, CSLL, Cofins, PIS e INSS, quanto pagar ao prestador e quando vence cada guia, com as regras de 2026 e de 2027.",
};

export const dynamic = "force-dynamic";

function Regra({ id }: { id: string }) {
  return (
    <a className="ref" href={`#regra-${id}`}>
      (regra {id})
    </a>
  );
}

export default function PaginaPagarPj() {
  return (
    <article className="guia">
      <div className="placa">
        <p>Para quem contrata</p>
        <h1>Vou pagar um prestador PJ</h1>
      </div>
      <p className="resumo">
        Quando uma empresa paga outra por um serviço, às vezes precisa segurar parte do valor e pagar ao governo. Diga o
        valor da nota, quem é quem e que serviço é, e veja quanto reter, quanto vai para o prestador e quando vence
        cada guia.
      </p>

      <PagarPj />

      <section aria-labelledby="t-antes-de-pagar">
        <h2 id="t-antes-de-pagar">Antes de pagar, confira a nota</h2>
        <ul className="lista-mei">
          <li>
            <strong>CNPJ e razão social</strong> do prestador, iguais aos do cartão CNPJ, e o CNPJ ativo.
          </li>
          <li>
            <strong>Descrição do serviço e mês</strong> em que ele foi feito.
          </li>
          <li>
            <strong>Valor bruto e retenções</strong> destacadas na nota, quando houver, batendo com a conta acima.
          </li>
          <li>
            <strong>Regime do prestador.</strong> Nota de empresa do Simples ou de MEI diz que ela é optante. Nesse caso
            não há retenção de imposto de renda nem de CSLL, Cofins e PIS. <Regra id="R61" />
          </li>
          <li>
            <strong>Nota no padrão nacional.</strong> Desde novembro de 2026, empresas do Simples emitem a nota de
            serviço pelo emissor nacional. <Regra id="R66" />
          </li>
        </ul>
      </section>

      <section aria-labelledby="t-o-que-muda-2027">
        <h2 id="t-o-que-muda-2027">O que muda em 2027</h2>
        <p>
          Para pagamentos a partir de 1º de janeiro de 2027, a retenção de 4,65% (CSLL, Cofins e PIS) dá lugar à retenção
          só da CSLL, de 1%. O imposto de renda retido continua igual. A conta acima escolhe a regra pela data do
          pagamento. <Regra id="R59" /> <Regra id="R60" />
        </p>
      </section>

      <section aria-labelledby="t-depois-de-pagar">
        <h2 id="t-depois-de-pagar">Depois de pagar</h2>
        <ul className="lista-mei">
          <li>
            <strong>Pague as guias no prazo.</strong> Imposto de renda e contribuições vencem no último dia útil do
            segundo decêndio do mês seguinte ao pagamento, em geral perto do dia 20. <Regra id="R58" />
          </li>
          <li>
            <strong>Informe as retenções.</strong> Elas vão na EFD-Reinf e na DCTFWeb. Mande ao contador a nota e o
            comprovante. <Regra id="R65" />
          </li>
          <li>
            <strong>Veja o ISS na prefeitura.</strong> Algumas cidades mandam quem contrata reter o ISS. Isso depende
            da lei de cada cidade e não entra na conta acima. <Regra id="R64" />
          </li>
        </ul>
      </section>

      <Fontes regras={citar(["R58", "R59", "R60", "R61", "R62", "R63", "R64", "R65", "R66"])} versao={baseDeRegras.versao} />
    </article>
  );
}
