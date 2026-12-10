import { describe, expect, it } from "vitest";
import { notaMensalConsolidada, PerfilInvalido, resumirVendas, type Venda } from "./index";

const v = (data: string, valor: string, tipo: Venda["tipo"], compradorTemCnpj = false): Venda => ({
  data,
  valor,
  tipo,
  compradorTemCnpj,
});

describe("resumo de vendas", () => {
  it("separa mercadoria e serviço por mês e no ano", () => {
    const r = resumirVendas(
      [
        v("2026-01-05", "80.00", "mercadoria"),
        v("2026-01-20", "120.50", "mercadoria", true),
        v("2026-03-02", "200", "servico"),
        v("2025-12-31", "999", "mercadoria"),
      ],
      2026,
    );
    expect(r.meses).toHaveLength(12);
    expect(r.meses[0]).toMatchObject({ mercadoria: "200.50", servico: "0.00", total: "200.50", quantidade: 2, vendasParaEmpresa: 1 });
    expect(r.meses[2]).toMatchObject({ servico: "200.00", total: "200.00" });
    expect(r.totalDoAno).toMatchObject({ mercadoria: "200.50", servico: "200.00", total: "400.50", quantidade: 3, vendasParaEmpresa: 1 });
  });

  it("soma sem erro de arredondamento", () => {
    const vendas = Array.from({ length: 10 }, () => v("2026-02-01", "0.10", "mercadoria"));
    expect(resumirVendas(vendas, 2026).totalDoAno.total).toBe("1.00");
  });

  it("ano sem vendas dá zero", () => {
    expect(resumirVendas([], 2027).totalDoAno).toMatchObject({ total: "0.00", quantidade: 0 });
  });

  it.each(["2026-02-30", "2026-13-01", "01/02/2026", ""])("recusa data %s", (data) => {
    expect(() => resumirVendas([v(data, "1", "servico")], 2026)).toThrow(PerfilInvalido);
  });

  it.each(["-1", "abc", "1.234"])("recusa valor %s", (valor) => {
    expect(() => resumirVendas([v("2026-01-01", valor, "servico")], 2026)).toThrow(PerfilInvalido);
  });
});

describe("nota mensal consolidada do MEI", () => {
  const vendas: Venda[] = [
    { data: "2027-03-02", valor: "100.00", tipo: "mercadoria", compradorTemCnpj: false },
    { data: "2027-03-15", valor: "50.50", tipo: "mercadoria", compradorTemCnpj: false },
    { data: "2027-03-20", valor: "80.00", tipo: "servico", compradorTemCnpj: false },
    { data: "2027-03-21", valor: "900.00", tipo: "mercadoria", compradorTemCnpj: true },
    { data: "2027-04-01", valor: "10.00", tipo: "mercadoria", compradorTemCnpj: false },
  ];

  it("junta só as vendas a pessoa física do mês, separando produto e serviço", () => {
    const n = notaMensalConsolidada(vendas, 2027, 3);
    expect(n.pessoaFisica).toMatchObject({ mercadoria: "150.50", servico: "80.00", total: "230.50", quantidade: 3 });
    expect(n.empresa).toMatchObject({ total: "900.00", quantidade: 1, vendasParaEmpresa: 1 });
    expect(n.prazo).toBe("2027-03-31");
    expect(n.regrasAplicadas).toEqual(["R43", "R44", "R45"]);
  });

  it("prazo no último dia do mês, inclusive fevereiro", () => {
    expect(notaMensalConsolidada([], 2028, 2).prazo).toBe("2028-02-29");
    expect(notaMensalConsolidada([], 2027, 2).pessoaFisica.total).toBe("0.00");
  });

  it("recusa mês inválido", () => {
    expect(() => notaMensalConsolidada(vendas, 2027, 13)).toThrow();
  });
});
