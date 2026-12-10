import { describe, expect, it } from "vitest";
import { baseDeRegras } from "./index";
import {
  acharProfissaoRegulamentada,
  buscarOcupacoesMei,
  nomeDaOcupacao,
  podeSerMei,
  profissoes,
  REGRAS_DA_CATEGORIA,
  tabelaMei,
} from "./ocupacoes";

describe("ocupações do MEI (Anexo XI)", () => {
  it("tem a lista oficial completa, sem ocupação repetida no mesmo CNAE", () => {
    expect(tabelaMei.itens.length).toBe(471);
    const chaves = new Set(tabelaMei.itens.map((i) => `${i.ocupacao}|${i.cnae}`));
    expect(chaves.size).toBe(471);
  });

  it("acha pelo jeito que a pessoa fala", () => {
    expect(buscarOcupacoesMei("manicure")[0]?.ocupacao).toBe("MANICURE/PEDICURE INDEPENDENTE");
    expect(buscarOcupacoesMei("diarista")[0]?.cnae).toBe("9700-5/00");
    expect(buscarOcupacoesMei("motorista de aplicativo")[0]?.ocupacao).toContain("MOTORISTA");
    expect(buscarOcupacoesMei("cabelei").some((o) => o.ocupacao.startsWith("CABELEIREIRO"))).toBe(true);
  });

  it("não inventa: profissão fora da lista não acha ocupação", () => {
    expect(buscarOcupacoesMei("fisioterapeuta")).toEqual([]);
    expect(buscarOcupacoesMei("advogado")).toEqual([]);
  });

  it("deixa o nome legível", () => {
    expect(nomeDaOcupacao("CABELEIREIRO(A) INDEPENDENTE")).toBe("Cabeleireiro(a)");
  });
});

describe("profissões regulamentadas", () => {
  it("reconhece a profissão e a redução certa", () => {
    const fisio = podeSerMei("sou fisioterapeuta");
    expect(fisio.profissao?.id).toBe("fisioterapeuta");
    expect(fisio.profissao?.reducao).toBe(60);
    expect(fisio.ocupacoes).toEqual([]);
    expect(podeSerMei("advogada").profissao?.reducao).toBe(30);
    expect(podeSerMei("corretor de imóveis").profissao?.reducao).toBeNull();
    expect(acharProfissaoRegulamentada("médico veterinário")?.id).toBe("veterinario");
    expect(acharProfissaoRegulamentada("manicure")).toBeNull();
  });

  it("nenhuma profissão regulamentada da lista é ocupação do MEI", () => {
    for (const p of profissoes) {
      for (const s of p.sinonimos) {
        const achou = buscarOcupacoesMei(s).filter((o) => o.ocupacao.startsWith(s.toUpperCase()));
        expect(achou, `${p.id}: ${s}`).toEqual([]);
      }
    }
  });

  it("toda regra citada existe na base", () => {
    const ids = new Set(baseDeRegras.regras.map((r) => r.id));
    for (const regras of Object.values(REGRAS_DA_CATEGORIA)) for (const r of regras) expect(ids.has(r)).toBe(true);
  });
});
