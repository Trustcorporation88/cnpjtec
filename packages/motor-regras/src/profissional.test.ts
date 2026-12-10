import Decimal from "decimal.js";
import { baseDeRegras } from "@cnpjtec/regras";
import { describe, expect, it } from "vitest";
import { compararPessoaFisicaEEmpresa, impostoDeRendaMensal } from "./profissional";
import type { ParametrosDoMotor } from "./tipos";

const parametros = baseDeRegras.parametros as unknown as ParametrosDoMotor;
const ir = parametros.profissional!.irpfMensal;

describe("imposto de renda mensal (Lei 15.270)", () => {
  it("zera até R$ 5.000 com o desconto simplificado", () => {
    expect(impostoDeRendaMensal(new Decimal(5000), new Decimal(0), ir).toFixed(2)).toBe("0.00");
  });
  it("reduz entre R$ 5.000 e R$ 7.350", () => {
    // Base 6.000 - 607,20 = 5.392,80; 27,5% - 908,73 = 574,29; redução 978,62 - 0,133145 x 6.000 = 179,75.
    expect(impostoDeRendaMensal(new Decimal(6000), new Decimal(0), ir).toFixed(2)).toBe("394.54");
  });
  it("sem redução acima de R$ 7.350", () => {
    // Base 8.000 - 2.600 = 5.400; 27,5% - 908,73 = 576,27.
    expect(impostoDeRendaMensal(new Decimal(8000), new Decimal(2600), ir).toFixed(2)).toBe("576.27");
  });
});

describe("pessoa física com CNPJ técnico ou ME", () => {
  const base = { contadorMensal: "400", issAutonomoMensal: "0", grupo: "saude" as const, sujeitaAoFatorR: true };

  it("fisioterapeuta com R$ 8 mil por mês: ME no Anexo III sai bem mais barata", () => {
    const r = compararPessoaFisicaEEmpresa({ ...base, receitaMensal: "8000", despesasMensais: "1000" }, parametros);
    // CBS 8.000 x 10,4% x 40% = 332,80; IBS 3,20; INSS 20% = 1.600; IR 576,27.
    expect(r.pessoaFisica).toMatchObject({ cbs: "332.80", ibs: "3.20", inss: "1600.00", impostoDeRenda: "576.27", total: "2512.27", sobra: "4487.73" });
    // Anexo III: DAS 6% = 480; pró-labore 28% = 2.240; INSS 11% = 246,40; IR 0; contador 400.
    expect(r.empresa).toMatchObject({ anexo: "III", das: "480.00", proLabore: "2240.00", inssProLabore: "246.40", impostoDeRendaProLabore: "0.00", total: "1126.40" });
    expect(r.alternativaDaEmpresa?.anexo).toBe("V");
    expect(r.melhor).toBe("empresa");
    expect(r.diferencaMensal).toBe("1385.87");
    expect(r.regrasAplicadas).toEqual(expect.arrayContaining(["R48", "R51", "R52", "R53", "R54"]));
  });

  it("com R$ 3 mil por mês a pessoa física fica um pouco melhor e pode cair no nanoempreendedor", () => {
    const r = compararPessoaFisicaEEmpresa({ ...base, receitaMensal: "3000", despesasMensais: "0" }, parametros);
    expect(r.pessoaFisica.total).toBe("726.00");
    expect(r.pessoaFisica.totalSeNano).toBe("600.00");
    expect(r.empresa?.total).toBe("771.51");
    expect(r.melhor).toBe("pessoa_fisica");
    expect(r.regrasAplicadas).toContain("R47");
    expect(r.avisos[0]).toContain("R$ 4.583,33");
  });

  it("profissão fora do fator R: só a pessoa física é calculada", () => {
    const r = compararPessoaFisicaEEmpresa({ ...base, grupo: "intelectual", sujeitaAoFatorR: false, receitaMensal: "8000", despesasMensais: "0" }, parametros);
    expect(r.empresa).toBeNull();
    expect(r.melhor).toBeNull();
    // CBS com 30% de desconto: 8.000 x 10,4% x 70% = 582,40.
    expect(r.pessoaFisica.cbs).toBe("582.40");
  });

  it("não aceita gasto maior que a receita", () => {
    expect(() => compararPessoaFisicaEEmpresa({ ...base, receitaMensal: "1000", despesasMensais: "2000" }, parametros)).toThrow();
  });
});
