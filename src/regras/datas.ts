/**
 * Funções de data que trabalham só com strings AAAA-MM-DD.
 *
 * Por que strings? Um objeto Date carrega hora e fuso. Se você cria
 * `new Date('2026-12-27')`, o JavaScript entende meia-noite em UTC, que no
 * Brasil ainda é dia 26. Esse tipo de detalhe gera bugs difíceis de achar.
 * Aqui a data é só um dia do calendário. Para fazer contas, convertemos para
 * milissegundos em UTC (onde todo dia tem exatamente 24 horas) e voltamos
 * para string logo em seguida.
 */

export type DataISO = string;

const UM_DIA_MS = 86_400_000;
const PADRAO = /^(\d{4})-(\d{2})-(\d{2})$/;

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;
const DIAS_LONGOS = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;
const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

function partes(data: DataISO): [number, number, number] {
  const m = PADRAO.exec(data);
  if (!m) throw new Error(`Data inválida: "${data}". Use o formato AAAA-MM-DD.`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function paraMs(data: DataISO): number {
  const [a, m, d] = partes(data);
  return Date.UTC(a, m - 1, d);
}

function doMs(ms: number): DataISO {
  const dt = new Date(ms);
  return montar(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function montar(ano: number, mes: number, dia: number): DataISO {
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Verdadeiro se a string é uma data real no formato AAAA-MM-DD (rejeita 2026-02-30). */
export function ehDataValida(data: unknown): data is DataISO {
  if (typeof data !== 'string' || !PADRAO.test(data)) return false;
  return doMs(paraMs(data)) === data;
}

/** Hoje no fuso do aparelho. */
export function hoje(agora: Date = new Date()): DataISO {
  return montar(agora.getFullYear(), agora.getMonth() + 1, agora.getDate());
}

export function somarDias(data: DataISO, dias: number): DataISO {
  return doMs(paraMs(data) + dias * UM_DIA_MS);
}

/** Quantos dias vão de `de` até `ate`. Positivo se `ate` vem depois. */
export function diferencaDias(de: DataISO, ate: DataISO): number {
  return Math.round((paraMs(ate) - paraMs(de)) / UM_DIA_MS);
}

/** 0 = domingo, 1 = segunda ... 6 = sábado. */
export function diaDaSemana(data: DataISO): number {
  return new Date(paraMs(data)).getUTCDay();
}

/** Segunda-feira da semana (a semana vai de segunda a domingo). */
export function segundaDaSemana(data: DataISO): DataISO {
  const dias = (diaDaSemana(data) + 6) % 7;
  return somarDias(data, -dias);
}

/** "sáb 27/12" */
export function formatarCurta(data: DataISO): string {
  const [, m, d] = partes(data);
  return `${DIAS_CURTOS[diaDaSemana(data)]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** "27/12" */
export function formatarDiaMes(data: DataISO): string {
  const [, m, d] = partes(data);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** "27/12/2026" */
export function formatarCompleta(data: DataISO): string {
  const [a, m, d] = partes(data);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
}

/** "sábado, 27 de dezembro" */
export function formatarExtenso(data: DataISO): string {
  const [, m, d] = partes(data);
  return `${DIAS_LONGOS[diaDaSemana(data)]}, ${d} de ${MESES[m - 1]}`;
}

/** "Quinta-feira, 26 de novembro" (com inicial maiúscula, para começo de frase) */
export function formatarExtensoMaiuscula(data: DataISO): string {
  const t = formatarExtenso(data);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** "26 de novembro" */
export function formatarDiaDoMes(data: DataISO): string {
  const [, m, d] = partes(data);
  return `${d} de ${MESES[m - 1]}`;
}

export function nomeDiaCurto(data: DataISO): string {
  return DIAS_CURTOS[diaDaSemana(data)]!;
}
