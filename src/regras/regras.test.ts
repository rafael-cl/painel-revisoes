import { describe, expect, it } from 'vitest';
import {
  type Assunto,
  AVISO_FILA_CHEIA,
  LEMBRETE_REPETIR,
  LEMBRETE_RESSALVA,
  acertoPorMateria,
  adiarParaAmanha,
  calendario,
  dataR1,
  decidir,
  descreverDecisao,
  editarAssunto,
  elegiveisMisto,
  faixaDeAcerto,
  filaDoDia,
  filaPrecisaDeAviso,
  historicoMistos,
  lembrete,
  marcos,
  materiasSugeridas,
  mistoDaSemana,
  novoAssunto,
  percentual,
  registrarMisto,
  registrarRevisao,
  resumoMisto,
  ultimoAcerto,
  ultimosRegistros,
} from './regras';

// Semana de referência: seg 23/11/2026 a dom 29/11/2026.
const SEG = '2026-11-23';
const QUI = '2026-11-26';
const SEX = '2026-11-27';
const SAB = '2026-11-28';
const DOM = '2026-11-29';

function assunto(parcial: Partial<Assunto> = {}): Assunto {
  return {
    id: 'a1',
    materia: 'Direito Administrativo',
    titulo: 'Atos administrativos',
    estudado: SEG,
    prox: { tipo: 'R1', data: SAB },
    hist: [],
    ...parcial,
  };
}

describe('data da R1', () => {
  it('cai no sábado da semana em que terminei o PDF', () => {
    expect(dataR1(SEG)).toBe(SAB);
    expect(dataR1(QUI)).toBe(SAB);
    expect(dataR1(SEX)).toBe(SAB);
  });

  it('cai no mesmo dia se terminei no sábado', () => {
    expect(dataR1(SAB)).toBe(SAB);
  });

  it('cai no mesmo dia se terminei no domingo', () => {
    expect(dataR1(DOM)).toBe(DOM);
  });

  it('pode ser editada no cadastro', () => {
    const a = novoAssunto({ id: 'x', materia: ' Informática ', titulo: 'Redes', estudado: QUI, dataR1: '2026-11-30' });
    expect(a.prox).toEqual({ tipo: 'R1', data: '2026-11-30' });
    expect(a.materia).toBe('Informática');
  });

  it('é calculada sozinha quando não informada', () => {
    const a = novoAssunto({ id: 'x', materia: 'Informática', titulo: 'Redes', estudado: QUI });
    expect(a.prox).toEqual({ tipo: 'R1', data: SAB });
    expect(a.hist).toEqual([]);
  });

  it('recusa cadastro sem matéria ou sem assunto', () => {
    expect(() => novoAssunto({ id: 'x', materia: ' ', titulo: 'Redes', estudado: QUI })).toThrow();
    expect(() => novoAssunto({ id: 'x', materia: 'Info', titulo: '', estudado: QUI })).toThrow();
  });
});

describe('faixas de acerto', () => {
  it('85% exato avança sem ressalva', () => {
    expect(faixaDeAcerto(20, 17)).toBe('avanca'); // 85%
    expect(faixaDeAcerto(40, 34)).toBe('avanca'); // 85%
  });

  it('70% exato avança com ressalva', () => {
    expect(faixaDeAcerto(20, 14)).toBe('avanca-com-ressalva'); // 70%
    expect(faixaDeAcerto(30, 21)).toBe('avanca-com-ressalva'); // 70%
  });

  it('logo abaixo de 85% fica na faixa de ressalva', () => {
    expect(faixaDeAcerto(39, 33)).toBe('avanca-com-ressalva'); // 84,6%
    expect(percentual(39, 33)).toBe(84);
  });

  it('logo abaixo de 70% repete', () => {
    expect(faixaDeAcerto(40, 27)).toBe('repete'); // 67,5%
    expect(faixaDeAcerto(33, 23)).toBe('repete'); // 69,7%
    expect(percentual(33, 23)).toBe(69);
  });

  it('recusa números inválidos', () => {
    expect(() => faixaDeAcerto(0, 0)).toThrow();
    expect(() => faixaDeAcerto(10, 11)).toThrow();
    expect(() => faixaDeAcerto(10, -1)).toThrow();
    expect(() => faixaDeAcerto(10.5, 5)).toThrow();
  });
});

describe('decisão ao registrar', () => {
  it('R1 aprovada: R2 7 dias depois do dia em que fiz', () => {
    const d = decidir('R1', 40, 36, SAB);
    expect(d.faixa).toBe('avanca');
    expect(d.prox).toEqual({ tipo: 'R2', data: '2026-12-05' });
  });

  it('R2 aprovada: R3 30 dias depois', () => {
    expect(decidir('R2', 25, 22, '2026-12-05').prox).toEqual({ tipo: 'R3', data: '2027-01-04' });
  });

  it('R3 aprovada: R4 90 dias depois', () => {
    expect(decidir('R3', 20, 18, '2027-01-04').prox).toEqual({ tipo: 'R4', data: '2027-04-04' });
  });

  it('R4 aprovada (70% ou mais): vai para o misto', () => {
    expect(decidir('R4', 20, 14, '2027-04-04').prox).toBeNull();
    expect(decidir('R4', 20, 20, '2027-04-04').prox).toBeNull();
  });

  it('R4 abaixo de 70%: repete a R4 em 7 dias, sem ir para o misto', () => {
    const d = decidir('R4', 20, 13, '2027-04-04');
    expect(d.faixa).toBe('repete');
    expect(d.prox).toEqual({ tipo: 'R4', data: '2027-04-11' });
  });

  it('abaixo de 70% repete a mesma etapa em 7 dias', () => {
    expect(decidir('R2', 30, 18, '2026-12-05').prox).toEqual({ tipo: 'R2', data: '2026-12-12' });
  });

  it('revisão registrada com atraso conta a partir do dia em que foi feita', () => {
    // A R1 estava prevista para 28/11, mas só foi feita em 03/12.
    const a = assunto();
    const { assunto: depois, decisao } = registrarRevisao(a, 40, 34, '2026-12-03');
    expect(decisao.prox).toEqual({ tipo: 'R2', data: '2026-12-10' });
    expect(depois.hist).toEqual([{ tipo: 'R1', data: '2026-12-03', total: 40, acertos: 34 }]);
    // O objeto original não foi alterado.
    expect(a.hist).toEqual([]);
  });

  it('descreve a prévia ao vivo', () => {
    expect(descreverDecisao(decidir('R2', 50, 39, '2026-11-26'))).toBe('78%. Passou! R3 em sáb 26/12.');
    expect(descreverDecisao(decidir('R1', 20, 10, SAB))).toBe(
      '50%. Abaixo de 70%. A R1 se repete em sáb 05/12.',
    );
    expect(descreverDecisao(decidir('R4', 20, 18, SAB))).toBe('90%. Passou! O assunto vai para o bloco misto.');
  });

  it('não registra revisão em assunto que já está no misto', () => {
    expect(() => registrarRevisao(assunto({ prox: null }), 20, 18, SAB)).toThrow();
  });
});

describe('lembretes', () => {
  it('70% a 84%: reveja no resumo o que errou', () => {
    const { assunto: a } = registrarRevisao(assunto(), 40, 30, SAB); // 75%
    expect(lembrete(a)).toBe(LEMBRETE_RESSALVA);
  });

  it('abaixo de 70%: volte na apostila', () => {
    const { assunto: a } = registrarRevisao(assunto(), 40, 20, SAB);
    expect(lembrete(a)).toBe(LEMBRETE_REPETIR);
  });

  it('85% ou mais: sem lembrete', () => {
    const { assunto: a } = registrarRevisao(assunto(), 40, 38, SAB);
    expect(lembrete(a)).toBeNull();
  });

  it('sem histórico ou no misto: sem lembrete', () => {
    expect(lembrete(assunto())).toBeNull();
    expect(lembrete(assunto({ prox: null, hist: [{ tipo: 'R4', data: SAB, total: 20, acertos: 14 }] }))).toBeNull();
  });
});

describe('fila do dia', () => {
  const comAcerto = (id: string, acertos: number, data: string): Assunto =>
    assunto({
      id,
      titulo: id,
      prox: { tipo: 'R2', data },
      hist: [{ tipo: 'R1', data: '2026-11-01', total: 100, acertos }],
    });

  it('mostra só as vencidas ou que vencem hoje', () => {
    const fila = filaDoDia(
      [
        comAcerto('ontem', 80, '2026-11-25'),
        comAcerto('hoje', 80, QUI),
        comAcerto('amanha', 80, SEX),
        assunto({ id: 'misto', prox: null }),
      ],
      QUI,
    );
    expect(fila.map((i) => i.assunto.id)).toEqual(['ontem', 'hoje']);
    expect(fila[0]!.diasAtraso).toBe(1);
    expect(fila[1]!.diasAtraso).toBe(0);
  });

  it('ordena pelo pior último acerto e depois pela data mais antiga', () => {
    const fila = filaDoDia(
      [
        comAcerto('bom', 95, '2026-11-20'),
        comAcerto('ruim-recente', 60, QUI),
        comAcerto('ruim-antigo', 60, '2026-11-24'),
        comAcerto('medio', 80, QUI),
      ],
      QUI,
    );
    expect(fila.map((i) => i.assunto.id)).toEqual(['ruim-antigo', 'ruim-recente', 'medio', 'bom']);
  });

  it('assunto sem histórico conta como 75%', () => {
    const novo = assunto({ id: 'novo', prox: { tipo: 'R1', data: QUI } });
    expect(ultimoAcerto(novo)).toBe(75);
    const fila = filaDoDia([comAcerto('80', 80, QUI), novo, comAcerto('70', 70, QUI)], QUI);
    expect(fila.map((i) => i.assunto.id)).toEqual(['70', 'novo', '80']);
  });

  it('usa o registro mais recente para o último acerto', () => {
    const a = assunto({
      prox: { tipo: 'R2', data: QUI },
      hist: [
        { tipo: 'R1', data: '2026-11-10', total: 10, acertos: 5 },
        { tipo: 'R1', data: '2026-11-17', total: 10, acertos: 9 },
      ],
    });
    expect(ultimoAcerto(a)).toBe(90);
  });

  it('avisa quando há mais de 3 revisões', () => {
    expect(filaPrecisaDeAviso(3)).toBe(false);
    expect(filaPrecisaDeAviso(4)).toBe(true);
    expect(AVISO_FILA_CHEIA).toContain('no máximo 1 bloco');
  });

  it('passar para amanhã muda só a data', () => {
    const a = assunto({ prox: { tipo: 'R3', data: '2026-11-20' } });
    const adiado = adiarParaAmanha(a, QUI);
    expect(adiado.prox).toEqual({ tipo: 'R3', data: SEX });
    expect(adiado.hist).toBe(a.hist);
  });
});

describe('edição', () => {
  it('muda título, matéria, etapa e data', () => {
    const e = editarAssunto(assunto(), { titulo: 'Novo', materia: 'Informática', etapa: 'R3', data: '2026-12-10' });
    expect(e).toMatchObject({ titulo: 'Novo', materia: 'Informática', prox: { tipo: 'R3', data: '2026-12-10' } });
  });

  it('pode mandar direto para o misto', () => {
    expect(editarAssunto(assunto(), { titulo: 'X', materia: 'Y', etapa: 'Misto', data: null }).prox).toBeNull();
  });

  it('exige data quando a etapa não é o misto', () => {
    expect(() => editarAssunto(assunto(), { titulo: 'X', materia: 'Y', etapa: 'R2', data: null })).toThrow();
  });
});

describe('rodovia', () => {
  it('mostra concluídos com acerto, atual com data e futuros', () => {
    const a = assunto({
      prox: { tipo: 'R3', data: '2026-12-26' },
      hist: [
        { tipo: 'R1', data: SAB, total: 40, acertos: 20 },
        { tipo: 'R1', data: '2026-12-05', total: 40, acertos: 36 },
        { tipo: 'R2', data: '2026-11-26', total: 25, acertos: 20 },
      ],
    });
    const m = marcos(a);
    expect(m.map((x) => x.estado)).toEqual(['feito', 'feito', 'atual', 'futuro', 'futuro']);
    expect(m[0]).toMatchObject({ etapa: 'R1', percentual: 90, tentativas: 2, data: '2026-12-05' });
    expect(m[1]).toMatchObject({ etapa: 'R2', percentual: 80 });
    expect(m[2]).toMatchObject({ etapa: 'R3', data: '2026-12-26', percentual: null });
    expect(m[4]!.etapa).toBe('Misto');
  });

  it('assunto no misto tem todos os marcos concluídos', () => {
    expect(marcos(assunto({ prox: null })).map((x) => x.estado)).toEqual(['feito', 'feito', 'feito', 'feito', 'atual']);
  });
});

describe('calendário', () => {
  it('conta 14 dias e joga as atrasadas para hoje', () => {
    const cal = calendario(
      [
        assunto({ id: '1', prox: { tipo: 'R1', data: '2026-11-20' } }),
        assunto({ id: '2', prox: { tipo: 'R1', data: QUI } }),
        assunto({ id: '3', prox: { tipo: 'R2', data: SAB } }),
        assunto({ id: '4', prox: { tipo: 'R3', data: '2026-12-09' } }), // último dia (hoje + 13)
        assunto({ id: '5', prox: { tipo: 'R3', data: '2026-12-10' } }), // fora da janela
        assunto({ id: '6', prox: null }),
      ],
      QUI,
    );
    expect(cal).toHaveLength(14);
    expect(cal[0]).toEqual({ data: QUI, quantidade: 2, atrasadas: 1 });
    expect(cal[2]).toEqual({ data: SAB, quantidade: 1, atrasadas: 0 });
    expect(cal[13]).toEqual({ data: '2026-12-09', quantidade: 1, atrasadas: 0 });
    expect(cal.reduce((s, d) => s + d.quantidade, 0)).toBe(4);
  });
});

describe('bloco misto', () => {
  const lista = [
    assunto({ id: 'r1', prox: { tipo: 'R1', data: SAB } }),
    assunto({ id: 'r2', prox: { tipo: 'R2', data: SAB } }),
    assunto({ id: 'r3', materia: 'Informática', prox: { tipo: 'R3', data: SAB } }),
    assunto({ id: 'r4', prox: { tipo: 'R4', data: SAB } }),
    assunto({ id: 'misto', prox: null }),
  ];

  it('inclui só quem já passou da R2', () => {
    expect(elegiveisMisto(lista).map((a) => a.id)).toEqual(['r3', 'r4', 'misto']);
  });

  it('resume por matéria', () => {
    expect(resumoMisto(lista)).toEqual([
      { materia: 'Direito Administrativo', quantidade: 2 },
      { materia: 'Informática', quantidade: 1 },
    ]);
  });

  it('registra uma vez por semana (segunda a domingo) e substitui se registrar de novo', () => {
    let mistos = registrarMisto([], 36, 28, QUI);
    expect(mistos).toEqual([{ id: SEG, total: 36, acertos: 28, data: QUI }]);
    mistos = registrarMisto(mistos, 40, 35, DOM);
    expect(mistos).toEqual([{ id: SEG, total: 40, acertos: 35, data: DOM }]);
    mistos = registrarMisto(mistos, 30, 25, '2026-11-30');
    expect(mistos.map((m) => m.id)).toEqual(['2026-11-30', SEG]);
    expect(mistoDaSemana(mistos, SAB)?.total).toBe(40);
    expect(mistoDaSemana(mistos, '2026-12-07')).toBeNull();
  });

  it('histórico mais recente primeiro, com limite', () => {
    const mistos = ['2026-10-05', '2026-11-02', '2026-10-19'].map((id) => ({ id, total: 30, acertos: 20, data: id }));
    expect(historicoMistos(mistos, 2).map((m) => m.id)).toEqual(['2026-11-02', '2026-10-19']);
  });
});

describe('desempenho', () => {
  const lista = [
    assunto({
      id: '1',
      materia: 'Informática',
      hist: [
        { tipo: 'R1', data: '2026-11-01', total: 10, acertos: 10 },
        { tipo: 'R2', data: '2026-11-08', total: 30, acertos: 15 },
      ],
    }),
    assunto({ id: '2', materia: 'Direito Constitucional', hist: [{ tipo: 'R1', data: '2026-11-05', total: 20, acertos: 17 }] }),
    assunto({ id: '3', materia: 'Português', hist: [] }),
  ];

  it('acerto ponderado pelo número de questões', () => {
    // Informática: 25 de 40 = 62%, e não a média simples (100% + 50%) / 2 = 75%.
    expect(acertoPorMateria(lista)).toEqual([
      { materia: 'Direito Constitucional', total: 20, acertos: 17, percentual: 85, registros: 1 },
      { materia: 'Informática', total: 40, acertos: 25, percentual: 62, registros: 2 },
    ]);
  });

  it('últimos registros do mais recente para o mais antigo', () => {
    expect(ultimosRegistros(lista, 2).map((r) => r.registro.data)).toEqual(['2026-11-08', '2026-11-05']);
  });
});

describe('matérias sugeridas', () => {
  it('principais primeiro e depois as cadastradas, sem repetir', () => {
    const s = materiasSugeridas([
      assunto({ materia: 'Ética no Serviço Público' }),
      assunto({ materia: 'informática' }),
      assunto({ materia: 'Arquivologia' }),
    ]);
    expect(s.slice(0, 5)).toContain('Informática');
    expect(s.slice(5)).toEqual(['Arquivologia', 'Ética no Serviço Público']);
  });
});
