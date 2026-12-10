import type { Metadata } from "next";
import { baseDeRegras } from "@cnpjtec/regras";
import { Fontes } from "@/components/Fontes";
import { NotaMensal } from "@/components/NotaMensal";
import { citar } from "@/lib/regras-tela";

export const metadata: Metadata = {
  title: "Nota mensal do MEI | ProContador",
  description:
    "A partir de 2027 o MEI pode emitir uma nota só por mês para as vendas a pessoa física. Veja o total do mês com as vendas do seu caderno.",
};

export default function PaginaNotaMensal() {
  return (
    <article className="guia">
      <div className="placa">
        <p>Para quem é MEI, a partir de 2027</p>
        <h1>Nota mensal do MEI</h1>
      </div>
      <p className="resumo">
        A partir de janeiro de 2027, o MEI pode juntar numa nota só, por mês, as vendas feitas para pessoa física
        sem CNPJ, sem colocar o nome de cada cliente. Escolha o mês e veja o total, já separado entre produto e
        serviço, com as vendas do seu caderno. <a className="ref" href="#regra-R43">(regra R43)</a>
      </p>

      <NotaMensal />

      <section aria-labelledby="t-como-funciona">
        <h2 id="t-como-funciona">Como funciona</h2>
        <ul className="lista">
          <li>
            <strong>Uma nota por mês, até o último dia do mês.</strong> Vale para as vendas a pessoa física sem CNPJ.
            É uma opção: quem preferir pode continuar emitindo uma nota por venda.{" "}
            <a className="ref" href="#regra-R43">(regra R43)</a>
          </li>
          <li>
            <strong>Venda para empresa continua com nota própria.</strong> Cada venda para quem tem CNPJ precisa da
            sua nota, com os dados do cliente. <a className="ref" href="#regra-R44">(regra R44)</a>
          </li>
          <li>
            <strong>Produto e serviço vão em notas diferentes.</strong> Produto sai na nota de produto do seu estado;
            serviço sai na nota de serviço nacional (NFS-e).
          </li>
          <li>
            <strong>O DAS não muda.</strong> O MEI continua pagando o valor fixo por mês, e quem compra do MEI não
            ganha crédito do imposto novo. <a className="ref" href="#regra-R45">(regra R45)</a>
          </li>
        </ul>
      </section>

      <section aria-labelledby="t-falta">
        <h2 id="t-falta">O que ainda falta sair</h2>
        <p>
          A regra já foi publicada, mas o passo a passo técnico da nota mensal (o modelo e os campos) e a forma como
          cada estado vai aceitar ainda não saíram. Quando sair, atualizamos esta página. Até lá, use o total daqui
          para conferir com o seu contador ou com o emissor de notas que você usa.
        </p>
      </section>

      <Fontes regras={citar(["R43", "R44", "R45", "R34", "R33"])} versao={baseDeRegras.versao} />
    </article>
  );
}
