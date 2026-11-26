/**
 * Leitura e escrita do backup em JSON.
 *
 * O formato é o mesmo da versão feita no claude.ai, então backups antigos
 * continuam funcionando. A leitura valida campo por campo e explica o que
 * está errado, em vez de aceitar dados quebrados em silêncio.
 */

import { ehDataValida } from './datas';
import { type Assunto, type Dados, ETAPAS, type Etapa, type Misto, type Registro, semanaDe } from './regras';

export const VERSAO_BACKUP = 1;

export function exportarBackup(dados: Dados, agora: Date = new Date()): string {
  const conteudo = {
    app: 'painel-revisoes',
    versao: VERSAO_BACKUP,
    exportadoEm: agora.toISOString(),
    assuntos: dados.assuntos,
    mistos: dados.mistos,
  };
  return JSON.stringify(conteudo, null, 2);
}

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function ehEtapa(v: unknown): v is Etapa {
  return typeof v === 'string' && (ETAPAS as readonly string[]).includes(v);
}

function ehInteiro(v: unknown, minimo: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= minimo;
}

function texto(v: unknown, campo: string, onde: string): string {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`${onde}: o campo "${campo}" está vazio ou ausente.`);
  return v.trim();
}

function data(v: unknown, campo: string, onde: string): string {
  if (!ehDataValida(v)) throw new Error(`${onde}: o campo "${campo}" não é uma data AAAA-MM-DD válida.`);
  return v;
}

function lerRegistro(v: unknown, onde: string): Registro {
  if (!ehObjeto(v)) throw new Error(`${onde}: registro de histórico inválido.`);
  if (!ehEtapa(v.tipo)) throw new Error(`${onde}: etapa "${String(v.tipo)}" desconhecida.`);
  if (!ehInteiro(v.total, 1)) throw new Error(`${onde}: "total" precisa ser um inteiro maior que zero.`);
  if (!ehInteiro(v.acertos, 0) || v.acertos > v.total) {
    throw new Error(`${onde}: "acertos" precisa ficar entre 0 e o total.`);
  }
  return { tipo: v.tipo, data: data(v.data, 'data', onde), total: v.total, acertos: v.acertos };
}

function lerAssunto(v: unknown, i: number): Assunto {
  const onde = `Assunto ${i + 1}`;
  if (!ehObjeto(v)) throw new Error(`${onde}: formato inválido.`);
  const id = texto(v.id, 'id', onde);
  let prox: Assunto['prox'] = null;
  if (v.prox !== null && v.prox !== undefined) {
    if (!ehObjeto(v.prox) || !ehEtapa(v.prox.tipo)) throw new Error(`${onde}: "prox" inválido.`);
    prox = { tipo: v.prox.tipo, data: data(v.prox.data, 'prox.data', onde) };
  }
  const hist = v.hist ?? [];
  if (!Array.isArray(hist)) throw new Error(`${onde}: "hist" precisa ser uma lista.`);
  return {
    id,
    materia: texto(v.materia, 'materia', onde),
    titulo: texto(v.titulo, 'titulo', onde),
    estudado: data(v.estudado, 'estudado', onde),
    prox,
    hist: hist.map((r, j) => lerRegistro(r, `${onde}, histórico ${j + 1}`)),
  };
}

function lerMisto(v: unknown, i: number): Misto {
  const onde = `Bloco misto ${i + 1}`;
  if (!ehObjeto(v)) throw new Error(`${onde}: formato inválido.`);
  if (!ehInteiro(v.total, 1)) throw new Error(`${onde}: "total" precisa ser um inteiro maior que zero.`);
  if (!ehInteiro(v.acertos, 0) || v.acertos > v.total) {
    throw new Error(`${onde}: "acertos" precisa ficar entre 0 e o total.`);
  }
  const dia = data(v.data, 'data', onde);
  // O id deve ser a segunda-feira da semana. Se vier diferente, corrigimos a partir da data.
  const id = ehDataValida(v.id) ? semanaDe(v.id) : semanaDe(dia);
  return { id, total: v.total, acertos: v.acertos, data: dia };
}

/** Converte o conteúdo de um arquivo de backup em dados válidos, ou lança um erro explicativo. */
export function lerBackup(conteudo: string): Dados {
  let json: unknown;
  try {
    json = JSON.parse(conteudo);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  if (!ehObjeto(json) || !Array.isArray(json.assuntos)) {
    throw new Error('O arquivo não parece um backup do painel: falta a lista "assuntos".');
  }
  const assuntos = json.assuntos.map(lerAssunto);
  const ids = new Set<string>();
  for (const a of assuntos) {
    if (ids.has(a.id)) throw new Error(`Há dois assuntos com o mesmo id "${a.id}".`);
    ids.add(a.id);
  }
  const mistosBrutos = json.mistos ?? [];
  if (!Array.isArray(mistosBrutos)) throw new Error('"mistos" precisa ser uma lista.');
  // Se houver duas entradas para a mesma semana, fica a última.
  const porSemana = new Map<string, Misto>();
  mistosBrutos.map(lerMisto).forEach((m) => porSemana.set(m.id, m));
  const mistos = [...porSemana.values()].sort((a, b) => b.id.localeCompare(a.id));
  return { assuntos, mistos };
}
