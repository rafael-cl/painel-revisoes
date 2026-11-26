/**
 * Contrato do armazenamento.
 *
 * O resto do app só conhece esta interface. Existem duas implementações:
 * uma local (localStorage, usada quando o Firebase não está configurado)
 * e outra na nuvem (Firestore, que sincroniza PC e tablet). Trocar uma pela
 * outra não exige mudar nada na interface nem nas regras.
 *
 * Cada assunto e cada bloco misto é gravado como um item separado. Assim,
 * se você registrar uma revisão no tablet e outra no PC, uma não apaga a outra.
 */

import type { Assunto, Dados, Misto } from '../regras';

export type Mudanca =
  | { colecao: 'assuntos'; id: string; valor: Assunto | null }
  | { colecao: 'mistos'; id: string; valor: Misto | null };

export interface Repositorio {
  readonly tipo: 'local' | 'nuvem';
  /** Avisa sempre que os dados mudam (inclusive por outro aparelho). Devolve a função para parar. */
  assinar(aoMudar: (dados: Dados) => void, aoErrar: (erro: Error) => void): () => void;
  /** Grava as mudanças. `valor: null` apaga o item. */
  aplicar(mudancas: readonly Mudanca[]): Promise<void>;
}

/** Comparação profunda que ignora a ordem das chaves (o Firestore não garante a ordem). */
export function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => iguais(x, b[i]));
  }
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const ka = Object.keys(ra);
  if (ka.length !== Object.keys(rb).length) return false;
  return ka.every((k) => Object.hasOwn(rb, k) && iguais(ra[k], rb[k]));
}

function diferencasColecao<T extends { id: string }>(
  colecao: 'assuntos' | 'mistos',
  antes: readonly T[],
  depois: readonly T[],
): Mudanca[] {
  const mudancas: Mudanca[] = [];
  const mapaAntes = new Map(antes.map((x) => [x.id, x]));
  const idsDepois = new Set<string>();
  for (const item of depois) {
    idsDepois.add(item.id);
    if (!iguais(mapaAntes.get(item.id), item)) mudancas.push({ colecao, id: item.id, valor: item } as unknown as Mudanca);
  }
  for (const id of mapaAntes.keys()) {
    if (!idsDepois.has(id)) mudancas.push({ colecao, id, valor: null });
  }
  return mudancas;
}

/** Lista o que precisa ser gravado para transformar `antes` em `depois`. */
export function diferencas(antes: Dados, depois: Dados): Mudanca[] {
  return [
    ...diferencasColecao('assuntos', antes.assuntos, depois.assuntos),
    ...diferencasColecao('mistos', antes.mistos, depois.mistos),
  ];
}

/** Aplica mudanças sobre um conjunto de dados em memória. */
export function aplicarEmMemoria(dados: Dados, mudancas: readonly Mudanca[]): Dados {
  const assuntos = new Map(dados.assuntos.map((a) => [a.id, a]));
  const mistos = new Map(dados.mistos.map((m) => [m.id, m]));
  for (const m of mudancas) {
    if (m.colecao === 'assuntos') {
      if (m.valor) assuntos.set(m.id, m.valor);
      else assuntos.delete(m.id);
    } else if (m.valor) mistos.set(m.id, m.valor);
    else mistos.delete(m.id);
  }
  return { assuntos: [...assuntos.values()], mistos: [...mistos.values()] };
}

export const DADOS_VAZIOS: Dados = { assuntos: [], mistos: [] };
