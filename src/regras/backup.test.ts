import { describe, expect, it } from 'vitest';
import { exportarBackup, lerBackup } from './backup';
import type { Dados } from './regras';

const exemplo: Dados = {
  assuntos: [
    {
      id: 'abc',
      materia: 'Língua Portuguesa',
      titulo: 'Crase',
      estudado: '2026-11-23',
      prox: { tipo: 'R2', data: '2026-12-05' },
      hist: [{ tipo: 'R1', data: '2026-11-28', total: 40, acertos: 31 }],
    },
    {
      id: 'def',
      materia: 'Informática',
      titulo: 'Redes',
      estudado: '2026-06-01',
      prox: null,
      hist: [],
    },
  ],
  mistos: [{ id: '2026-11-23', total: 36, acertos: 28, data: '2026-11-26' }],
};

describe('backup', () => {
  it('exporta e importa sem perder nada', () => {
    expect(lerBackup(exportarBackup(exemplo))).toEqual(exemplo);
  });

  it('importa o formato da versão do claude.ai (sem campos extras)', () => {
    expect(lerBackup(JSON.stringify(exemplo))).toEqual(exemplo);
  });

  it('aceita backup sem a lista de mistos', () => {
    expect(lerBackup(JSON.stringify({ assuntos: [] }))).toEqual({ assuntos: [], mistos: [] });
  });

  it('corrige o id do misto para a segunda-feira da semana', () => {
    const d = lerBackup(JSON.stringify({ assuntos: [], mistos: [{ id: '2026-11-26', total: 30, acertos: 20, data: '2026-11-26' }] }));
    expect(d.mistos[0]!.id).toBe('2026-11-23');
  });

  it('explica o erro quando o arquivo é inválido', () => {
    expect(() => lerBackup('isso não é json')).toThrow('JSON válido');
    expect(() => lerBackup('{}')).toThrow('assuntos');
    const ruim = structuredClone(exemplo) as unknown as { assuntos: { prox: unknown }[] };
    ruim.assuntos[0]!.prox = { tipo: 'R9', data: '2026-01-01' };
    expect(() => lerBackup(JSON.stringify(ruim))).toThrow('Assunto 1');
    const acertoDemais = structuredClone(exemplo);
    acertoDemais.assuntos[0]!.hist[0]!.acertos = 50;
    expect(() => lerBackup(JSON.stringify(acertoDemais))).toThrow('acertos');
  });

  it('recusa ids repetidos', () => {
    const dup = { assuntos: [exemplo.assuntos[0], exemplo.assuntos[0]], mistos: [] };
    expect(() => lerBackup(JSON.stringify(dup))).toThrow('mesmo id');
  });
});
