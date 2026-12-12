import { baseDeRegras } from "@cnpjtec/regras";
import { describe, expect, it } from "vitest";
import { montarPainel, proximoDas } from "./painel";

const venda = (data: string, valor: string) => ({
  data,
  valor,
  tipo: "mercadoria" as const,
  compradorTemCnpj: false,
});

describe("painel do mês", () => {
  it("a guia vence no mesmo mês até o dia do vencimento", () => {
    expect(proximoDas("2026-12-12")).toMatchObject({ vencimento: "2026-12-20", competencia: "novembro de 2026" });
    expect(proximoDas("2026-12-20")).toMatchObject({ vencimento: "2026-12-20" });
  });

  it("depois do vencimento, mostra a guia do mês seguinte, virando o ano", () => {
    expect(proximoDas("2026-12-21")).toMatchObject({ vencimento: "2027-01-20", competencia: "dezembro de 2026" });
  });

  it("soma o que foi anotado no ano contra o limite da base de regras", () => {
    const p = montarPainel([venda("2026-01-10", "3500.00"), venda("2026-02-10", "3500.00")], "2026-12-12");
    expect(p.limite?.realizado).toBe("7000.00");
    expect(p.limite?.limite).toBe(Number(baseDeRegras.parametros.limiteMeiAnual["2026"]!.valor).toFixed(2));
    expect(p.limite?.percentualUsado).toBeGreaterThan(0);
  });

  it("sem venda anotada no ano, não inventa uso do limite", () => {
    expect(montarPainel([], "2026-12-12").limite).toBeNull();
  });

  it("em dezembro, a próxima declaração é a do ano que está acabando", () => {
    const p = montarPainel([], "2026-12-12");
    expect(p.declaracao).toMatchObject({ anoCalendario: 2026, prazo: "2027-05-31", situacao: "ano_em_curso" });
  });

  it("até maio, a declaração aberta é a do ano anterior", () => {
    const p = montarPainel([], "2027-03-01");
    expect(p.declaracao).toMatchObject({ anoCalendario: 2026, situacao: "no_prazo" });
  });
});
