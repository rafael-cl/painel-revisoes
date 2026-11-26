import { describe, expect, it } from 'vitest';
import { adiarParaAmanha, novoAssunto, type Dados } from '../regras';
import { criarRepositorioLocal } from './local';
import { Loja } from './loja';
import { diferencas, iguais } from './repositorio';

/** Imitação simples do localStorage para os testes. */
function armazenamentoFalso(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

const a1 = novoAssunto({ id: 'a1', materia: 'Informática', titulo: 'Redes', estudado: '2026-11-23' });
const a2 = novoAssunto({ id: 'a2', materia: 'Informática', titulo: 'Segurança', estudado: '2026-11-24' });

describe('diferenças', () => {
  it('ignora a ordem das chaves', () => {
    expect(iguais({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(iguais({ a: 1 }, { a: 1, b: undefined })).toBe(false);
  });

  it('lista criação, alteração e exclusão', () => {
    const antes: Dados = { assuntos: [a1, a2], mistos: [] };
    const depois: Dados = { assuntos: [adiarParaAmanha(a1, '2026-11-26'), { ...a2 }], mistos: [] };
    expect(diferencas(antes, depois).map((m) => m.id)).toEqual(['a1']);
    expect(diferencas(antes, { assuntos: [a2], mistos: [] })).toEqual([{ colecao: 'assuntos', id: 'a1', valor: null }]);
  });
});

describe('loja com desfazer', () => {
  function nova() {
    const armazenamento = armazenamentoFalso();
    const loja = new Loja(criarRepositorioLocal(armazenamento));
    loja.iniciar();
    return { loja, armazenamento };
  }

  it('grava as ações e mantém os dados ao reabrir', () => {
    const { loja, armazenamento } = nova();
    loja.executar('Cadastrar', (d) => ({ ...d, assuntos: [...d.assuntos, a1] }));
    expect(loja.obter().dados.assuntos).toHaveLength(1);
    const outra = new Loja(criarRepositorioLocal(armazenamento));
    outra.iniciar();
    expect(outra.obter().dados.assuntos).toEqual([a1]);
  });

  it('desfaz cadastro, adiamento e exclusão, em ordem', () => {
    const { loja } = nova();
    loja.executar('Cadastrar', (d) => ({ ...d, assuntos: [a1] }));
    loja.executar('Adiar', (d) => ({ ...d, assuntos: d.assuntos.map((a) => adiarParaAmanha(a, '2026-11-26')) }));
    loja.executar('Excluir', (d) => ({ ...d, assuntos: [] }));
    expect(loja.obter().ultimaAcao).toBe('Excluir');

    expect(loja.desfazer()).toBe('Excluir');
    expect(loja.obter().dados.assuntos[0]!.prox!.data).toBe('2026-11-27');
    expect(loja.desfazer()).toBe('Adiar');
    expect(loja.obter().dados.assuntos).toEqual([a1]);
    expect(loja.desfazer()).toBe('Cadastrar');
    expect(loja.obter().dados.assuntos).toEqual([]);
    expect(loja.desfazer()).toBeNull();
  });

  it('não grava nada quando a ação lança erro', () => {
    const { loja } = nova();
    expect(() =>
      loja.executar('Inválida', () => {
        throw new Error('dado ruim');
      }),
    ).toThrow('dado ruim');
    expect(loja.obter().ultimaAcao).toBeNull();
  });

  it('ignora ações que não mudam nada', () => {
    const { loja } = nova();
    loja.executar('Nada', (d) => d);
    expect(loja.desfazer()).toBeNull();
  });
});
