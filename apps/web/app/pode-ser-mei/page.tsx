import type { Metadata } from "next";
import { baseDeRegras } from "@cnpjtec/regras";
import { Fontes } from "@/components/Fontes";
import { PodeSerMei } from "@/components/PodeSerMei";
import { citar } from "@/lib/regras-tela";

export const metadata: Metadata = {
  title: "Minha profissão pode ser MEI? | ProContador",
  description:
    "Digite a sua profissão e veja na lista oficial se ela pode ser MEI. Fisioterapeuta, psicólogo, advogado e outras profissões com conselho: veja o desconto no imposto novo e os seus caminhos.",
};

export const dynamic = "force-dynamic";

export default async function PaginaPodeSerMei({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return (
    <article className="guia">
      <div className="placa">
        <p>Lista oficial do MEI</p>
        <h1>Minha profissão pode ser MEI?</h1>
      </div>
      <p className="resumo">
        Só pode ser MEI quem faz uma das 471 ocupações da lista oficial. Digite a sua profissão e veja na hora se ela
        está na lista. Se não estiver, mostramos o que vale para você.
      </p>
      <PodeSerMei inicial={(q ?? "").slice(0, 120)} />
      <section aria-labelledby="t-conselho">
        <h2 id="t-conselho">Profissional de saúde ou com conselho</h2>
        <p>
          Fisioterapeuta, psicólogo, nutricionista, dentista, médico, advogado, arquiteto, engenheiro e outras
          profissões com conselho não podem ser MEI. Em troca, a lei dá desconto no imposto novo:
        </p>
        <ul className="lista">
          <li>
            <strong>60% de desconto</strong> para serviços de saúde, como fisioterapia, psicologia, nutrição,
            fonoaudiologia, enfermagem, odontologia e medicina. <a className="ref" href="#regra-R48">(regra R48)</a>
          </li>
          <li>
            <strong>30% de desconto</strong> para 18 profissões com conselho, como advogado, contador, arquiteto,
            engenheiro, administrador e profissional de educação física.{" "}
            <a className="ref" href="#regra-R49">(regra R49)</a>
          </li>
        </ul>
      </section>
      <Fontes regras={citar(["R46", "R47", "R48", "R49", "R50"])} versao={baseDeRegras.versao} />
    </article>
  );
}
