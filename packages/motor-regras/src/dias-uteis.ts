/**
 * Dias úteis bancários nacionais: sem sábado, domingo, feriado nacional, Carnaval, Sexta-feira Santa e
 * Corpus Christi. Feriado estadual ou municipal não entra na conta.
 */

const FIXOS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), em UTC. */
function pascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

function somarDias(d: Date, dias: number): Date {
  return new Date(d.getTime() + dias * 86_400_000);
}

function feriadosMoveis(ano: number): string[] {
  const p = pascoa(ano);
  return [somarDias(p, -48), somarDias(p, -47), somarDias(p, -2), somarDias(p, 60)].map(iso);
}

export function ehDiaUtil(dataIso: string): boolean {
  const d = new Date(`${dataIso}T00:00:00Z`);
  const semana = d.getUTCDay();
  if (semana === 0 || semana === 6) return false;
  if (FIXOS.includes(dataIso.slice(5))) return false;
  return !feriadosMoveis(d.getUTCFullYear()).includes(dataIso);
}

/** A própria data, se for dia útil, ou o último dia útil antes dela. */
export function diaUtilAteh(dataIso: string): string {
  let d = new Date(`${dataIso}T00:00:00Z`);
  while (!ehDiaUtil(iso(d))) d = somarDias(d, -1);
  return iso(d);
}

/** Dia `dia` do mês seguinte ao da data informada, como data ISO. */
export function diaDoMesSeguinte(dataIso: string, dia: number): string {
  const ano = Number(dataIso.slice(0, 4));
  const mes = Number(dataIso.slice(5, 7));
  return iso(new Date(Date.UTC(mes === 12 ? ano + 1 : ano, mes === 12 ? 0 : mes, dia)));
}
