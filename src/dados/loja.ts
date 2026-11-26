/**
 * A "loja" guarda o estado atual dos dados e a pilha do desfazer.
 *
 * Toda ação do usuário passa por `executar`, que recebe uma função pura
 * (dados antigos → dados novos). A loja atualiza a tela na hora, grava só o
 * que mudou e guarda uma foto do estado anterior. Desfazer é só calcular a
 * diferença entre o estado atual e essa foto e gravar de volta. Por isso
 * qualquer ação (registrar, adiar, editar, excluir, importar) pode ser desfeita
 * do mesmo jeito.
 */

import type { Dados } from '../regras';
import { DADOS_VAZIOS, diferencas, type Repositorio } from './repositorio';

export type Situacao = 'carregando' | 'pronto' | 'erro';

export interface EstadoLoja {
  dados: Dados;
  situacao: Situacao;
  erro: string | null;
  /** Descrição da ação que o desfazer vai reverter, ou null se não houver. */
  ultimaAcao: string | null;
}

interface Passo {
  rotulo: string;
  antes: Dados;
}

const LIMITE_DESFAZER = 30;

export class Loja {
  private estado: EstadoLoja = { dados: DADOS_VAZIOS, situacao: 'carregando', erro: null, ultimaAcao: null };
  private pilha: Passo[] = [];
  private ouvintes = new Set<(e: EstadoLoja) => void>();
  private pararDeOuvir: (() => void) | null = null;
  private readonly repositorio: Repositorio;
  /** Chamado quando uma gravação falha (por exemplo, sem permissão). */
  aoFalharGravacao: (erro: Error) => void = () => {};

  constructor(repositorio: Repositorio) {
    this.repositorio = repositorio;
  }

  get tipo() {
    return this.repositorio.tipo;
  }

  obter(): EstadoLoja {
    return this.estado;
  }

  assinar(ouvinte: (e: EstadoLoja) => void): () => void {
    this.ouvintes.add(ouvinte);
    return () => this.ouvintes.delete(ouvinte);
  }

  iniciar(): void {
    this.pararDeOuvir?.();
    this.pararDeOuvir = this.repositorio.assinar(
      (dados) => this.mudar({ dados, situacao: 'pronto', erro: null }),
      (erro) => this.mudar({ situacao: 'erro', erro: erro.message }),
    );
  }

  encerrar(): void {
    this.pararDeOuvir?.();
    this.pararDeOuvir = null;
  }

  /**
   * Executa uma ação. Se `transformar` lançar um erro (dado inválido),
   * nada é gravado e o erro sobe para quem chamou mostrar na tela.
   */
  executar(rotulo: string, transformar: (dados: Dados) => Dados): void {
    const antes = this.estado.dados;
    const depois = transformar(antes);
    const mudancas = diferencas(antes, depois);
    if (mudancas.length === 0) return;
    this.pilha.push({ rotulo, antes });
    if (this.pilha.length > LIMITE_DESFAZER) this.pilha.shift();
    this.mudar({ dados: depois, ultimaAcao: rotulo });
    this.gravar(mudancas);
  }

  /** Desfaz a última ação. Devolve a descrição do que foi desfeito. */
  desfazer(): string | null {
    const passo = this.pilha.pop();
    if (!passo) return null;
    const mudancas = diferencas(this.estado.dados, passo.antes);
    this.mudar({ dados: passo.antes, ultimaAcao: this.pilha.at(-1)?.rotulo ?? null });
    this.gravar(mudancas);
    return passo.rotulo;
  }

  private gravar(mudancas: Parameters<Repositorio['aplicar']>[0]): void {
    if (mudancas.length === 0) return;
    this.repositorio.aplicar(mudancas).catch((e: unknown) => {
      this.aoFalharGravacao(e instanceof Error ? e : new Error(String(e)));
    });
  }

  private mudar(parcial: Partial<EstadoLoja>): void {
    this.estado = { ...this.estado, ...parcial };
    this.ouvintes.forEach((f) => f(this.estado));
  }
}
