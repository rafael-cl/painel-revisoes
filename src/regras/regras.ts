/**
 * Regras do sistema de revisões.
 *
 * Este módulo é "puro": não acessa interface, banco de dados nem o relógio
 * do sistema. Tudo que ele precisa (inclusive a data de hoje) chega por
 * parâmetro, e tudo que ele produz é devolvido como valor novo, sem alterar
 * os objetos recebidos. Isso deixa as regras fáceis de testar e garante que
 * a interface e o armazenamento possam mudar sem mexer na lógica.
 */

import {
  type DataISO,
  diaDaSemana,
  diferencaDias,
  ehDataValida,
  formatarCurta,
  segundaDaSemana,
  somarDias,
} from './datas';

// ---------------------------------------------------------------------------
// Tipos (iguais ao formato do backup JSON)
// ---------------------------------------------------------------------------

export const ETAPAS = ['R1', 'R2', 'R3', 'R4'] as const;
export type Etapa = (typeof ETAPAS)[number];

export interface Registro {
  tipo: Etapa;
  data: DataISO;
  total: number;
  acertos: number;
}

export interface Proxima {
  tipo: Etapa;
  data: DataISO;
}

export interface Assunto {
  id: string;
  materia: string;
  titulo: string;
  /** Dia em que terminei o PDF. */
  estudado: DataISO;
  /** Próxima revisão. `null` significa que o assunto está no bloco misto. */
  prox: Proxima | null;
  hist: Registro[];
}

export interface Misto {
  /** Segunda-feira da semana, no formato AAAA-MM-DD. */
  id: DataISO;
  total: number;
  acertos: number;
  /** Dia em que o caderno foi feito. */
  data: DataISO;
}

export interface Dados {
  assuntos: Assunto[];
  mistos: Misto[];
}

// ---------------------------------------------------------------------------
// Constantes das regras
// ---------------------------------------------------------------------------

export const MATERIAS_PRINCIPAIS = [
  'Língua Portuguesa',
  'Direito Administrativo',
  'Direito Constitucional',
  'Raciocínio Lógico-Matemático',
  'Informática',
] as const;

export const INSTRUCOES: Record<Etapa, string> = {
  R1: 'Resumo + 30 a 40 questões do PDF inteiro',
  R2: 'Resumo + 20 a 30 questões',
  R3: 'Resumo + 20 questões de bancas variadas',
  R4: 'Só questões, de 15 a 20',
};

/** Faixa de questões sugerida em cada etapa (usada como dica no formulário). */
export const QUESTOES_SUGERIDAS: Record<Etapa, readonly [number, number]> = {
  R1: [30, 40],
  R2: [20, 30],
  R3: [20, 20],
  R4: [15, 20],
};

/** Dias entre a revisão feita e a próxima etapa. Depois da R4 vem o misto. */
export const INTERVALO_APOS: Record<Etapa, number | null> = {
  R1: 7,
  R2: 30,
  R3: 90,
  R4: null,
};

/** Quando o acerto fica abaixo de 70%, a mesma revisão volta depois deste prazo. */
export const DIAS_PARA_REPETIR = 7;

export const MINIMO_PARA_AVANCAR = 70;
export const MINIMO_SEM_RESSALVA = 85;

/** Assunto sem histórico entra na ordem da fila como se tivesse 75% de acerto. */
export const ACERTO_SEM_HISTORICO = 75;

export const LIMITE_FILA_SEM_AVISO = 3;
export const AVISO_FILA_CHEIA =
  'Faça no máximo 1 bloco de revisão hoje, seguindo a ordem. O resto espera sem problema.';

export const LEMBRETE_RESSALVA = 'Reveja no resumo o que errou.';
export const LEMBRETE_REPETIR = 'Volte na apostila nos pontos fracos.';

export const QUESTOES_MISTO: readonly [number, number] = [30, 40];

// ---------------------------------------------------------------------------
// Cadastro e R1
// ---------------------------------------------------------------------------

/**
 * Data da R1: o sábado da semana em que o PDF foi terminado.
 * Se terminei no sábado ou no domingo, a R1 cai no mesmo dia.
 */
export function dataR1(estudado: DataISO): DataISO {
  const dia = diaDaSemana(estudado);
  if (dia === 6 || dia === 0) return estudado;
  return somarDias(estudado, 6 - dia);
}

export function novoAssunto(campos: {
  id: string;
  materia: string;
  titulo: string;
  estudado: DataISO;
  /** Opcional: se vier, substitui a data calculada da R1. */
  dataR1?: DataISO;
}): Assunto {
  const materia = campos.materia.trim();
  const titulo = campos.titulo.trim();
  if (!materia) throw new Error('Informe a matéria.');
  if (!titulo) throw new Error('Informe o assunto.');
  if (!ehDataValida(campos.estudado)) throw new Error('Data de término inválida.');
  const r1 = campos.dataR1 ?? dataR1(campos.estudado);
  if (!ehDataValida(r1)) throw new Error('Data da R1 inválida.');
  return {
    id: campos.id,
    materia,
    titulo,
    estudado: campos.estudado,
    prox: { tipo: 'R1', data: r1 },
    hist: [],
  };
}

// ---------------------------------------------------------------------------
// Acerto e decisão
// ---------------------------------------------------------------------------

export type Faixa = 'avanca' | 'avanca-com-ressalva' | 'repete';

function validarQuestoes(total: number, acertos: number): void {
  if (!Number.isInteger(total) || total <= 0) {
    throw new Error('O número de questões precisa ser um inteiro maior que zero.');
  }
  if (!Number.isInteger(acertos) || acertos < 0) {
    throw new Error('O número de acertos precisa ser um inteiro igual ou maior que zero.');
  }
  if (acertos > total) throw new Error('Os acertos não podem passar do total de questões.');
}

/**
 * Percentual exibido, arredondado para baixo.
 * Arredondar para baixo mantém o número coerente com a faixa: 84,6% aparece
 * como 84% e de fato não alcança os 85%.
 */
export function percentual(total: number, acertos: number): number {
  if (total <= 0) return 0;
  return Math.floor((acertos * 100) / total);
}

/**
 * Decide a faixa usando só inteiros (acertos × 100 comparado com limite × total).
 * Assim 70% e 85% exatos nunca sofrem com arredondamento de ponto flutuante.
 */
export function faixaDeAcerto(total: number, acertos: number): Faixa {
  validarQuestoes(total, acertos);
  if (acertos * 100 >= MINIMO_SEM_RESSALVA * total) return 'avanca';
  if (acertos * 100 >= MINIMO_PARA_AVANCAR * total) return 'avanca-com-ressalva';
  return 'repete';
}

export function etapaSeguinte(etapa: Etapa): Etapa | null {
  const i = ETAPAS.indexOf(etapa);
  return ETAPAS[i + 1] ?? null;
}

export interface Decisao {
  faixa: Faixa;
  percentual: number;
  /** Próxima revisão, ou `null` quando o assunto vai para o misto. */
  prox: Proxima | null;
  registro: Registro;
}

/**
 * O que acontece ao registrar uma revisão.
 * O intervalo sempre conta a partir de `dataFeita`, e não da data prevista.
 */
export function decidir(etapa: Etapa, total: number, acertos: number, dataFeita: DataISO): Decisao {
  if (!ehDataValida(dataFeita)) throw new Error('Data da revisão inválida.');
  const faixa = faixaDeAcerto(total, acertos);
  const registro: Registro = { tipo: etapa, data: dataFeita, total, acertos };
  let prox: Proxima | null;
  if (faixa === 'repete') {
    prox = { tipo: etapa, data: somarDias(dataFeita, DIAS_PARA_REPETIR) };
  } else {
    const seguinte = etapaSeguinte(etapa);
    const intervalo = INTERVALO_APOS[etapa];
    prox = seguinte && intervalo !== null ? { tipo: seguinte, data: somarDias(dataFeita, intervalo) } : null;
  }
  return { faixa, percentual: percentual(total, acertos), prox, registro };
}

/** Frase da prévia ao vivo, por exemplo "78%. Passou! R3 em sáb 27/12". */
export function descreverDecisao(d: Decisao): string {
  const p = `${d.percentual}%.`;
  if (d.faixa === 'repete') {
    return `${p} Abaixo de 70%. A ${d.registro.tipo} se repete em ${formatarCurta(d.prox!.data)}.`;
  }
  if (d.prox === null) return `${p} Passou! O assunto vai para o bloco misto.`;
  return `${p} Passou! ${d.prox.tipo} em ${formatarCurta(d.prox.data)}.`;
}

export function registrarRevisao(
  assunto: Assunto,
  total: number,
  acertos: number,
  dataFeita: DataISO,
): { assunto: Assunto; decisao: Decisao } {
  if (!assunto.prox) throw new Error('Este assunto já está no bloco misto e não tem revisão pendente.');
  const decisao = decidir(assunto.prox.tipo, total, acertos, dataFeita);
  return {
    assunto: { ...assunto, prox: decisao.prox, hist: [...assunto.hist, decisao.registro] },
    decisao,
  };
}

// ---------------------------------------------------------------------------
// Histórico e lembretes
// ---------------------------------------------------------------------------

/**
 * Registro mais recente pela data. Em caso de empate, vale o que foi
 * lançado por último (a ordem do array).
 */
export function ultimoRegistro(assunto: Assunto): Registro | null {
  let melhor: Registro | null = null;
  for (const r of assunto.hist) {
    if (!melhor || r.data >= melhor.data) melhor = r;
  }
  return melhor;
}

/** Percentual do último registro, ou 75 se o assunto ainda não tem histórico. */
export function ultimoAcerto(assunto: Assunto): number {
  const r = ultimoRegistro(assunto);
  return r ? percentual(r.total, r.acertos) : ACERTO_SEM_HISTORICO;
}

/**
 * Lembrete que aparece na próxima revisão, deduzido do último registro.
 * Como ele vem do histórico, funciona também com backups importados.
 */
export function lembrete(assunto: Assunto): string | null {
  if (!assunto.prox) return null;
  const r = ultimoRegistro(assunto);
  if (!r) return null;
  const faixa = faixaDeAcerto(r.total, r.acertos);
  if (faixa === 'avanca-com-ressalva') return LEMBRETE_RESSALVA;
  if (faixa === 'repete') return LEMBRETE_REPETIR;
  return null;
}

// ---------------------------------------------------------------------------
// Fila do dia
// ---------------------------------------------------------------------------

export interface ItemFila {
  assunto: Assunto;
  prox: Proxima;
  diasAtraso: number;
  ultimoAcerto: number;
  lembrete: string | null;
}

/**
 * Revisões vencidas ou que vencem hoje.
 * Ordem: pior último acerto primeiro, depois a data prevista mais antiga.
 */
export function filaDoDia(assuntos: readonly Assunto[], hojeData: DataISO): ItemFila[] {
  const itens: ItemFila[] = [];
  for (const assunto of assuntos) {
    const prox = assunto.prox;
    if (!prox || prox.data > hojeData) continue;
    itens.push({
      assunto,
      prox,
      diasAtraso: diferencaDias(prox.data, hojeData),
      ultimoAcerto: ultimoAcerto(assunto),
      lembrete: lembrete(assunto),
    });
  }
  return itens.sort(
    (a, b) =>
      a.ultimoAcerto - b.ultimoAcerto ||
      a.prox.data.localeCompare(b.prox.data) ||
      a.assunto.materia.localeCompare(b.assunto.materia, 'pt-BR') ||
      a.assunto.titulo.localeCompare(b.assunto.titulo, 'pt-BR'),
  );
}

export function filaPrecisaDeAviso(tamanho: number): boolean {
  return tamanho > LIMITE_FILA_SEM_AVISO;
}

export function adiarParaAmanha(assunto: Assunto, hojeData: DataISO): Assunto {
  if (!assunto.prox) throw new Error('Este assunto não tem revisão pendente.');
  return { ...assunto, prox: { ...assunto.prox, data: somarDias(hojeData, 1) } };
}

// ---------------------------------------------------------------------------
// Edição
// ---------------------------------------------------------------------------

export type EtapaOuMisto = Etapa | 'Misto';

export function etapaAtual(assunto: Assunto): EtapaOuMisto {
  return assunto.prox ? assunto.prox.tipo : 'Misto';
}

export function editarAssunto(
  assunto: Assunto,
  campos: { titulo: string; materia: string; etapa: EtapaOuMisto; data: DataISO | null },
): Assunto {
  const titulo = campos.titulo.trim();
  const materia = campos.materia.trim();
  if (!titulo) throw new Error('Informe o assunto.');
  if (!materia) throw new Error('Informe a matéria.');
  let prox: Proxima | null = null;
  if (campos.etapa !== 'Misto') {
    if (!campos.data || !ehDataValida(campos.data)) throw new Error('Informe uma data válida para a revisão.');
    prox = { tipo: campos.etapa, data: campos.data };
  }
  return { ...assunto, titulo, materia, prox };
}

// ---------------------------------------------------------------------------
// Visão rodovia
// ---------------------------------------------------------------------------

export type EstadoMarco = 'feito' | 'atual' | 'futuro';

export interface Marco {
  etapa: EtapaOuMisto;
  estado: EstadoMarco;
  /** Acerto do último registro da etapa, quando houver. */
  percentual: number | null;
  /** Data prevista (marco atual) ou data em que foi feito (marco concluído). */
  data: DataISO | null;
  /** Quantas vezes a etapa foi feita (mais de 1 quando houve repetição). */
  tentativas: number;
}

export function marcos(assunto: Assunto): Marco[] {
  const atual = etapaAtual(assunto);
  const indiceAtual = atual === 'Misto' ? ETAPAS.length : ETAPAS.indexOf(atual);
  const lista: Marco[] = ETAPAS.map((etapa, i) => {
    const registros = assunto.hist.filter((r) => r.tipo === etapa);
    const ultimo = registros.reduce<Registro | null>((m, r) => (!m || r.data >= m.data ? r : m), null);
    const estado: EstadoMarco = i < indiceAtual ? 'feito' : i === indiceAtual ? 'atual' : 'futuro';
    return {
      etapa,
      estado,
      percentual: ultimo ? percentual(ultimo.total, ultimo.acertos) : null,
      data: estado === 'atual' ? assunto.prox!.data : estado === 'feito' ? (ultimo?.data ?? null) : null,
      tentativas: registros.length,
    };
  });
  lista.push({
    etapa: 'Misto',
    estado: atual === 'Misto' ? 'atual' : 'futuro',
    percentual: null,
    data: null,
    tentativas: 0,
  });
  return lista;
}

// ---------------------------------------------------------------------------
// Calendário
// ---------------------------------------------------------------------------

export interface DiaCalendario {
  data: DataISO;
  quantidade: number;
  atrasadas: number;
}

/** Próximos dias a partir de hoje. As revisões atrasadas contam no dia de hoje. */
export function calendario(assuntos: readonly Assunto[], hojeData: DataISO, dias = 14): DiaCalendario[] {
  const lista: DiaCalendario[] = Array.from({ length: dias }, (_, i) => ({
    data: somarDias(hojeData, i),
    quantidade: 0,
    atrasadas: 0,
  }));
  const ultimo = lista[lista.length - 1]?.data;
  for (const a of assuntos) {
    if (!a.prox || !ultimo || a.prox.data > ultimo) continue;
    if (a.prox.data < hojeData) {
      lista[0]!.quantidade++;
      lista[0]!.atrasadas++;
    } else {
      lista[diferencaDias(hojeData, a.prox.data)]!.quantidade++;
    }
  }
  return lista;
}

// ---------------------------------------------------------------------------
// Bloco misto
// ---------------------------------------------------------------------------

/** Assuntos que já passaram da R2: estão na R3, na R4 ou no misto. */
export function elegiveisMisto(assuntos: readonly Assunto[]): Assunto[] {
  return assuntos.filter((a) => a.prox === null || a.prox.tipo === 'R3' || a.prox.tipo === 'R4');
}

export interface ResumoMateria {
  materia: string;
  quantidade: number;
}

export function resumoMisto(assuntos: readonly Assunto[]): ResumoMateria[] {
  const contagem = new Map<string, number>();
  for (const a of elegiveisMisto(assuntos)) contagem.set(a.materia, (contagem.get(a.materia) ?? 0) + 1);
  return [...contagem]
    .map(([materia, quantidade]) => ({ materia, quantidade }))
    .sort((a, b) => b.quantidade - a.quantidade || a.materia.localeCompare(b.materia, 'pt-BR'));
}

export function semanaDe(data: DataISO): DataISO {
  return segundaDaSemana(data);
}

export function mistoDaSemana(mistos: readonly Misto[], hojeData: DataISO): Misto | null {
  const id = semanaDe(hojeData);
  return mistos.find((m) => m.id === id) ?? null;
}

/** Registra (ou substitui) o resultado do bloco misto da semana da data informada. */
export function registrarMisto(
  mistos: readonly Misto[],
  total: number,
  acertos: number,
  data: DataISO,
): Misto[] {
  validarQuestoes(total, acertos);
  if (!ehDataValida(data)) throw new Error('Data inválida.');
  const novo: Misto = { id: semanaDe(data), total, acertos, data };
  return [...mistos.filter((m) => m.id !== novo.id), novo].sort((a, b) => b.id.localeCompare(a.id));
}

export function historicoMistos(mistos: readonly Misto[], limite = 8): Misto[] {
  return [...mistos].sort((a, b) => b.id.localeCompare(a.id)).slice(0, limite);
}

// ---------------------------------------------------------------------------
// Desempenho
// ---------------------------------------------------------------------------

export interface DesempenhoMateria {
  materia: string;
  total: number;
  acertos: number;
  percentual: number;
  registros: number;
}

/** Acerto por matéria, ponderado pelo número de questões. */
export function acertoPorMateria(assuntos: readonly Assunto[]): DesempenhoMateria[] {
  const mapa = new Map<string, DesempenhoMateria>();
  for (const a of assuntos) {
    for (const r of a.hist) {
      const atual = mapa.get(a.materia) ?? { materia: a.materia, total: 0, acertos: 0, percentual: 0, registros: 0 };
      atual.total += r.total;
      atual.acertos += r.acertos;
      atual.registros++;
      mapa.set(a.materia, atual);
    }
  }
  return [...mapa.values()]
    .map((m) => ({ ...m, percentual: percentual(m.total, m.acertos) }))
    .sort((a, b) => a.materia.localeCompare(b.materia, 'pt-BR'));
}

export interface RegistroComAssunto {
  assunto: Assunto;
  registro: Registro;
}

export function ultimosRegistros(assuntos: readonly Assunto[], limite = 20): RegistroComAssunto[] {
  const todos: RegistroComAssunto[] = [];
  for (const a of assuntos) for (const r of a.hist) todos.push({ assunto: a, registro: r });
  return todos.sort((x, y) => y.registro.data.localeCompare(x.registro.data)).slice(0, limite);
}

// ---------------------------------------------------------------------------
// Matérias
// ---------------------------------------------------------------------------

/** Matérias principais primeiro, depois as cadastradas por mim, sem repetir. */
export function materiasSugeridas(assuntos: readonly Assunto[]): string[] {
  const vistas = new Set<string>();
  const lista: string[] = [];
  const adicionar = (m: string) => {
    const chave = m.trim().toLocaleLowerCase('pt-BR');
    if (!chave || vistas.has(chave)) return;
    vistas.add(chave);
    lista.push(m.trim());
  };
  MATERIAS_PRINCIPAIS.forEach(adicionar);
  [...assuntos.map((a) => a.materia)].sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach(adicionar);
  return lista;
}

export function materiasCadastradas(assuntos: readonly Assunto[]): string[] {
  return [...new Set(assuntos.map((a) => a.materia))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
