import { z } from "zod";

/** Situação da regra no ordenamento. */
export const StatusRegra = z.enum([
  "EM_VIGOR",
  "EFEITO_FUTURO",
  "PENDENTE",
  "ANUNCIADO",
  "A_CONFIRMAR",
  "ESTIMATIVA",
]);

/** Até onde a fonte foi conferida por nós. */
export const Conferencia = z.enum([
  "OFICIAL",
  "SECUNDARIA",
  "NAO_CONFERIDA",
  "SEM_NORMA",
]);

export const TrilhaRegra = z.enum(["A", "B", "C", "D", "E", "TODAS"]);

const DataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const DecimalTexto = z.string().regex(/^\d+(\.\d+)?$/);

export const Regra = z
  .object({
    id: z.string().regex(/^R\d{2}$/),
    trilhas: z.array(TrilhaRegra).min(1),
    regra: z.string().min(10),
    vigenciaInicio: DataIso.nullable(),
    vigenciaFim: DataIso.nullable(),
    fonte: z.string().min(3),
    status: StatusRegra,
    conferencia: Conferencia,
    observacao: z.string().optional(),
  })
  .strict();

const Parametro = z
  .object({ valor: DecimalTexto, regra: z.string().regex(/^R\d{2}$/) })
  .strict();

export const Parametros = z
  .object({
    /** Limite anual de receita bruta do MEI, por ano-calendário. */
    limiteMeiAnual: z.record(z.string().regex(/^\d{4}$/), Parametro),
    /** Fração do limite do MEI que define o teto do nanoempreendedor. */
    fracaoLimiteNano: Parametro,
    /** Fração da receita de transporte de passageiros e entrega que entra no teste do nano. */
    fracaoReceitaTransporteEntrega: Parametro,
    /** Salário mínimo por ano-calendário, base do INSS do MEI. */
    salarioMinimo: z.record(z.string().regex(/^\d{4}$/), Parametro),
    fracaoInssMei: Parametro,
    icmsMei: Parametro,
    issMei: Parametro,
    /**
     * Tabelas do Simples Nacional por ano: faixas de receita bruta em 12 meses, alíquota nominal,
     * parcela a deduzir e a parte da CBS e do IBS na guia. Só as faixas 1 a 4 (até R$ 1,8 milhão).
     */
    simplesNacional: z
      .record(
        z.string().regex(/^\d{4}$/),
        z.record(
          z.enum(["I", "III"]),
          z
            .object({
              regra: z.string().regex(/^R\d{2}$/),
              faixas: z
                .array(
                  z
                    .object({ ate: DecimalTexto, aliquota: DecimalTexto, deduzir: DecimalTexto, cbs: DecimalTexto, ibs: DecimalTexto, municipalEstadual: DecimalTexto })
                    .strict(),
                )
                .min(1),
            })
            .strict(),
        ),
      )
      .optional(),
    /**
     * Profissional que não pode ser MEI: pessoa física com CNPJ técnico ou microempresa no Simples.
     * Valores do ano indicado em `ano`.
     */
    profissional: z
      .object({
        ano: z.string().regex(/^\d{4}$/),
        cbs: Parametro,
        ibs: Parametro,
        reducaoSaude: Parametro,
        reducaoIntelectual: Parametro,
        irpfMensal: z
          .object({
            regra: z.string().regex(/^R\d{2}$/),
            faixas: z.array(z.object({ ate: DecimalTexto.nullable(), aliquota: DecimalTexto, deduzir: DecimalTexto }).strict()).min(1),
            isentoAte: DecimalTexto,
            reducaoMaxima: DecimalTexto,
            reducaoAte: DecimalTexto,
            reducaoA: DecimalTexto,
            reducaoB: DecimalTexto,
            descontoSimplificado: DecimalTexto,
          })
          .strict(),
        inssAutonomo: z.object({ regra: z.string().regex(/^R\d{2}$/), aliquota: DecimalTexto, teto: DecimalTexto }).strict(),
        inssProLabore: Parametro,
        fatorR: Parametro,
        anexoV: z
          .object({
            regra: z.string().regex(/^R\d{2}$/),
            faixas: z.array(z.object({ ate: DecimalTexto, aliquota: DecimalTexto, deduzir: DecimalTexto }).strict()).min(1),
          })
          .strict(),
        /** ISS fixo do profissional autônomo pessoa física, por cidade (valor por trimestre). */
        issAutonomoMunicipal: z
          .array(
            z
              .object({
                id: z.string().regex(/^[a-z0-9-]+$/),
                cidade: z.string().min(2),
                uf: z.string().regex(/^[A-Z]{2}$/),
                regra: z.string().regex(/^R\d{2}$/),
                ano: z.string().regex(/^\d{4}$/),
                valorTrimestral: DecimalTexto,
                fonte: z.string().min(5),
              })
              .strict(),
          )
          .optional(),
      })
      .strict()
      .optional(),
    /**
     * Retenções de quem paga uma empresa por serviço: imposto de renda, contribuições federais
     * (por ano de início de vigência) e INSS.
     */
    retencoes: z
      .object({
        irrfProfissional: Parametro,
        irrfLimpezaSeguranca: Parametro,
        irrfDispensaAte: Parametro,
        /** Chave é o ano em que a alíquota passa a valer; vale até o ano da chave seguinte. */
        contribuicoesFederais: z.record(
          z.string().regex(/^\d{4}$/),
          z
            .object({
              valor: DecimalTexto,
              /** Quais contribuições a alíquota soma, como aparece na tela. */
              tributos: z.string().min(3),
              codigo: z.string().regex(/^\d{4}$/).optional(),
              regra: z.string().regex(/^R\d{2}$/),
            })
            .strict(),
        ),
        contribuicoesDispensaAte: Parametro,
        inssCessao: Parametro,
        cppMei: Parametro,
      })
      .strict()
      .optional(),
  })
  .strict();

export const BaseDeRegras = z
  .object({
    versao: z.string(),
    atualizadoEm: DataIso,
    parametros: Parametros,
    regras: z.array(Regra).min(1),
  })
  .strict();

export type Regra = z.infer<typeof Regra>;
export type Parametros = z.infer<typeof Parametros>;
export type BaseDeRegras = z.infer<typeof BaseDeRegras>;
export type StatusRegra = z.infer<typeof StatusRegra>;
export type Conferencia = z.infer<typeof Conferencia>;
