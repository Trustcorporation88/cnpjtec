import { baseDeRegras } from "@cnpjtec/regras";
import { describe, expect, it } from "vitest";
import { calcularRetencoes, diaDoMesSeguinte, diaUtilAteh, ehDiaUtil, PerfilInvalido } from "./index";
import type { EntradaDasRetencoes } from "./index";

const p = baseDeRegras.parametros;

const base: EntradaDasRetencoes = {
  valorDaNota: "5000",
  dataDoPagamento: "2026-12-15",
  regimeDeQuemContrata: "lucro_presumido_ou_real",
  regimeDoPrestador: "lucro_presumido_ou_real",
  servico: "profissional",
  cessaoOuEmpreitada: false,
};

const de = (r: ReturnType<typeof calcularRetencoes>, tributo: string) => r.retencoes.find((x) => x.tributo === tributo);

describe("dias úteis", () => {
  it("pula fim de semana e feriado nacional", () => {
    expect(ehDiaUtil("2026-11-20")).toBe(false); // Consciência Negra, sexta
    expect(ehDiaUtil("2026-12-19")).toBe(false); // sábado
    expect(ehDiaUtil("2027-02-08")).toBe(false); // segunda de carnaval
    expect(ehDiaUtil("2027-03-26")).toBe(false); // sexta-feira santa
    expect(diaUtilAteh("2026-11-20")).toBe("2026-11-19");
    expect(diaUtilAteh("2027-03-20")).toBe("2027-03-19");
  });
  it("dia do mês seguinte vira o ano", () => {
    expect(diaDoMesSeguinte("2026-12-15", 20)).toBe("2027-01-20");
  });
});

describe("retenções ao pagar uma empresa por serviço", () => {
  it("serviço profissional entre empresas do lucro presumido, pago em dezembro de 2026", () => {
    const r = calcularRetencoes(base, p);
    expect(de(r, "imposto_de_renda")).toMatchObject({ aliquota: "1.50", valor: "75.00", codigo: "1708", vencimento: "2027-01-20", dispensada: false });
    expect(de(r, "contribuicoes")).toMatchObject({ aliquota: "4.65", valor: "232.50", codigo: "5952", vencimento: "2027-01-20" });
    expect(r.totalRetido).toBe("307.50");
    expect(r.valorAPagar).toBe("4692.50");
    expect(r.custoDeQuemContrata).toBeNull();
    expect(r.regrasAplicadas).toEqual(expect.arrayContaining(["R58", "R59", "R64", "R65"]));
  });

  it("a partir de 2027 só a CSLL de 1% é retida", () => {
    const r = calcularRetencoes({ ...base, dataDoPagamento: "2027-01-15" }, p);
    expect(de(r, "contribuicoes")).toMatchObject({ aliquota: "1.00", valor: "50.00", codigo: null, vencimento: "2027-02-19" });
    expect(r.totalRetido).toBe("125.00");
    expect(r.valorAPagar).toBe("4875.00");
    expect(r.regrasAplicadas).toContain("R60");
    expect(r.avisos.some((a) => a.includes("código da guia"))).toBe(true);
  });

  it("prestador do Simples não sofre retenção federal", () => {
    const r = calcularRetencoes({ ...base, regimeDoPrestador: "simples" }, p);
    expect(r.retencoes).toHaveLength(0);
    expect(r.totalRetido).toBe("0.00");
    expect(r.valorAPagar).toBe("5000.00");
    expect(r.regrasAplicadas).toContain("R61");
  });

  it("quem contrata no Simples retém só o imposto de renda", () => {
    const r = calcularRetencoes({ ...base, regimeDeQuemContrata: "simples" }, p);
    expect(r.retencoes.map((x) => x.tributo)).toEqual(["imposto_de_renda"]);
    expect(r.totalRetido).toBe("75.00");
  });

  it("MEI que contrata recebe aviso de regra não conferida", () => {
    const r = calcularRetencoes({ ...base, regimeDeQuemContrata: "mei" }, p);
    expect(r.avisos.some((a) => a.includes("MEI que contrata"))).toBe(true);
  });

  it("MEI de obra ou conserto: nada é retido e quem contrata paga 20% de INSS", () => {
    const r = calcularRetencoes({ ...base, valorDaNota: "1000", regimeDoPrestador: "mei", servico: "manutencao_obra", cessaoOuEmpreitada: true }, p);
    expect(r.retencoes).toHaveLength(0);
    expect(r.valorAPagar).toBe("1000.00");
    expect(r.custoDeQuemContrata).toMatchObject({ aliquota: "20.00", valor: "200.00", regra: "R63" });
  });

  it("limpeza com cessão de mão de obra soma imposto de renda, contribuições e INSS", () => {
    const r = calcularRetencoes(
      { ...base, valorDaNota: "10000", servico: "limpeza_seguranca", cessaoOuEmpreitada: true, dataDaNota: "2026-12-05" },
      p,
    );
    expect(de(r, "imposto_de_renda")?.valor).toBe("100.00");
    expect(de(r, "contribuicoes")?.valor).toBe("465.00");
    expect(de(r, "inss")).toMatchObject({ aliquota: "11.00", valor: "1100.00", vencimento: "2027-01-20", codigo: null });
    expect(r.totalRetido).toBe("1665.00");
    expect(r.valorAPagar).toBe("8335.00");
  });

  it("retenção de até R$ 10 é dispensada", () => {
    const r = calcularRetencoes({ ...base, valorDaNota: "200" }, p);
    expect(de(r, "imposto_de_renda")).toMatchObject({ valor: "0.00", dispensada: true });
    expect(de(r, "contribuicoes")).toMatchObject({ valor: "0.00", dispensada: true });
    expect(r.totalRetido).toBe("0.00");
    expect(r.regrasAplicadas).not.toContain("R65");
  });

  it("Simples com cessão sofre INSS só no Anexo IV", () => {
    const fora = calcularRetencoes({ ...base, regimeDoPrestador: "simples", servico: "limpeza_seguranca", cessaoOuEmpreitada: true }, p);
    expect(fora.retencoes).toHaveLength(0);
    const dentro = calcularRetencoes({ ...base, regimeDoPrestador: "simples", servico: "limpeza_seguranca", cessaoOuEmpreitada: true, prestadorNoAnexoIV: true }, p);
    expect(dentro.retencoes.map((x) => x.tributo)).toEqual(["inss"]);
    expect(dentro.totalRetido).toBe("550.00");
  });

  it("serviço fora das listas não tem retenção federal", () => {
    const r = calcularRetencoes({ ...base, servico: "outro" }, p);
    expect(r.retencoes).toHaveLength(0);
  });

  it("vencimento antecipa quando o dia 20 é feriado", () => {
    const r = calcularRetencoes({ ...base, dataDoPagamento: "2026-10-05" }, p);
    expect(de(r, "imposto_de_renda")?.vencimento).toBe("2026-11-19");
  });

  it("recusa entrada inválida", () => {
    expect(() => calcularRetencoes({ ...base, valorDaNota: "abc" }, p)).toThrow(PerfilInvalido);
    expect(() => calcularRetencoes({ ...base, valorDaNota: "0" }, p)).toThrow(PerfilInvalido);
    expect(() => calcularRetencoes({ ...base, dataDoPagamento: "2026-02-30" }, p)).toThrow(PerfilInvalido);
  });
});
