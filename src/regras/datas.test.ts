import { describe, expect, it } from 'vitest';
import {
  diaDaSemana,
  diferencaDias,
  ehDataValida,
  formatarCurta,
  formatarExtenso,
  hoje,
  segundaDaSemana,
  somarDias,
} from './datas';

describe('datas', () => {
  it('soma dias atravessando mês, ano e ano bissexto', () => {
    expect(somarDias('2026-11-28', 7)).toBe('2026-12-05');
    expect(somarDias('2026-12-28', 7)).toBe('2027-01-04');
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(somarDias('2027-02-28', 1)).toBe('2027-03-01');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('não é afetado pelo horário de verão nem pelo fuso', () => {
    // 90 dias somados um a um devem dar o mesmo que 90 de uma vez.
    let d = '2026-09-01';
    for (let i = 0; i < 90; i++) d = somarDias(d, 1);
    expect(d).toBe(somarDias('2026-09-01', 90));
  });

  it('calcula a diferença em dias', () => {
    expect(diferencaDias('2026-11-23', '2026-11-26')).toBe(3);
    expect(diferencaDias('2026-11-26', '2026-11-23')).toBe(-3);
    expect(diferencaDias('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('identifica o dia da semana e a segunda-feira', () => {
    expect(diaDaSemana('2026-11-26')).toBe(4); // quinta
    expect(diaDaSemana('2026-11-29')).toBe(0); // domingo
    expect(segundaDaSemana('2026-11-26')).toBe('2026-11-23');
    expect(segundaDaSemana('2026-11-23')).toBe('2026-11-23');
    // Domingo pertence à semana que começou na segunda anterior.
    expect(segundaDaSemana('2026-11-29')).toBe('2026-11-23');
  });

  it('valida datas', () => {
    expect(ehDataValida('2026-11-26')).toBe(true);
    expect(ehDataValida('2026-02-30')).toBe(false);
    expect(ehDataValida('26/11/2026')).toBe(false);
    expect(ehDataValida(null)).toBe(false);
  });

  it('usa o dia local para "hoje"', () => {
    // 23h50 do dia 26 no horário local continua sendo dia 26.
    expect(hoje(new Date(2026, 10, 26, 23, 50))).toBe('2026-11-26');
    expect(hoje(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
  });

  it('formata em português', () => {
    expect(formatarCurta('2026-12-26')).toBe('sáb 26/12');
    expect(formatarExtenso('2026-11-26')).toBe('quinta-feira, 26 de novembro');
  });
});
