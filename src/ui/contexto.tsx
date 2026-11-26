/**
 * Contexto compartilhado pelas telas: a loja de dados, o dia de hoje,
 * os avisos (toasts) e a abertura de diálogos.
 */

import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { EstadoLoja, Loja } from '../dados/loja';
import { hoje as calcularHoje, type DataISO } from '../regras';

export type Dialogo =
  | { tipo: 'cadastrar' }
  | { tipo: 'registrar'; id: string }
  | { tipo: 'editar'; id: string }
  | null;

export interface Conta {
  modo: 'local' | 'nuvem';
  nome?: string | null;
  email?: string | null;
  sair?: () => void;
}

interface Aviso {
  id: number;
  texto: string;
  podeDesfazer: boolean;
  tom: 'normal' | 'erro';
}

interface Contexto {
  loja: Loja;
  estado: EstadoLoja;
  hoje: DataISO;
  conta: Conta;
  dialogo: Dialogo;
  abrir: (d: Dialogo) => void;
  fechar: () => void;
  /**
   * Executa uma ação na loja e mostra um aviso com o botão Desfazer.
   * Devolve a mensagem de erro, se a ação foi recusada pelas regras.
   */
  agir: (
    rotulo: string,
    transformar: Parameters<Loja['executar']>[1],
    mensagem?: string | (() => string),
  ) => string | null;
  desfazer: () => void;
  avisar: (texto: string, tom?: Aviso['tom']) => void;
  aviso: Aviso | null;
  dispensarAviso: () => void;
}

const Ctx = createContext<Contexto | null>(null);

export function useApp(): Contexto {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp precisa estar dentro de <ProvedorApp>.');
  return c;
}

/** O dia de hoje, atualizado quando vira a meia-noite ou quando o app volta para a tela. */
function useHoje(): DataISO {
  const [dia, setDia] = useState(calcularHoje);
  useEffect(() => {
    const atualizar = () => setDia(calcularHoje());
    const t = setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, []);
  return dia;
}

function useEstadoLoja(loja: Loja): EstadoLoja {
  const [estado, setEstado] = useState(() => loja.obter());
  useEffect(() => {
    setEstado(loja.obter());
    const parar = loja.assinar(setEstado);
    loja.iniciar();
    return () => {
      parar();
      loja.encerrar();
    };
  }, [loja]);
  return estado;
}

export function ProvedorApp({ loja, conta, children }: { loja: Loja; conta: Conta; children: ComponentChildren }) {
  const estado = useEstadoLoja(loja);
  const hoje = useHoje();
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const contador = useRef(0);

  const mostrarAviso = useCallback((texto: string, podeDesfazer: boolean, tom: Aviso['tom'] = 'normal') => {
    contador.current++;
    setAviso({ id: contador.current, texto, podeDesfazer, tom });
  }, []);

  useEffect(() => {
    loja.aoFalharGravacao = (e) =>
      mostrarAviso(`Não foi possível salvar na nuvem: ${e.message}`, false, 'erro');
  }, [loja, mostrarAviso]);

  const agir = useCallback<Contexto['agir']>(
    (rotulo, transformar, mensagem) => {
      try {
        loja.executar(rotulo, transformar);
        const texto = typeof mensagem === 'function' ? mensagem() : mensagem;
        mostrarAviso(texto || rotulo, true);
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    },
    [loja, mostrarAviso],
  );

  const desfazer = useCallback(() => {
    const r = loja.desfazer();
    mostrarAviso(r ? `Desfeito: ${r}` : 'Não há nada para desfazer.', false);
  }, [loja, mostrarAviso]);

  // Ctrl+Z (ou Cmd+Z) desfaz, desde que você não esteja digitando num campo.
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 'z' || ev.shiftKey) return;
      const alvo = ev.target;
      if (alvo instanceof Element && alvo.closest('input, textarea, select, [contenteditable]')) return;
      if (document.querySelector('dialog[open]')) return;
      ev.preventDefault();
      desfazer();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [desfazer]);

  const valor = useMemo<Contexto>(
    () => ({
      loja,
      estado,
      hoje,
      conta,
      dialogo,
      abrir: setDialogo,
      fechar: () => setDialogo(null),
      agir,
      desfazer,
      avisar: (texto, tom) => mostrarAviso(texto, false, tom),
      aviso,
      dispensarAviso: () => setAviso(null),
    }),
    [loja, estado, hoje, conta, dialogo, agir, desfazer, aviso, mostrarAviso],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function novoId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
