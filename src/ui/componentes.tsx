/** Peças visuais reaproveitadas pelas telas. */

import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { EtapaOuMisto } from '../regras';
import { useApp } from './contexto';
import { Icone } from './Icone';

/** Placa da etapa, no estilo dos escudos de rodovia. */
export function PlacaEtapa({ etapa, tamanho = 'normal' }: { etapa: EtapaOuMisto; tamanho?: 'normal' | 'pequena' }) {
  const classe = etapa === 'Misto' ? 'placa-etapa placa-etapa--misto' : 'placa-etapa';
  return (
    <span class={`${classe} placa-etapa--${tamanho}`} aria-label={etapa === 'Misto' ? 'Bloco misto' : `Revisão ${etapa}`}>
      {etapa === 'Misto' ? 'MX' : etapa}
    </span>
  );
}

/** Placa amarela de advertência (losango com exclamação). */
export function Advertencia({ children, titulo }: { children: ComponentChildren; titulo?: string }) {
  return (
    <div class="advertencia" role="note">
      <span class="advertencia__losango" aria-hidden="true">
        <span>!</span>
      </span>
      <div>
        {titulo && <strong class="advertencia__titulo">{titulo}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: ComponentChildren }) {
  return (
    <div class="vazio">
      <div class="vazio__pista" aria-hidden="true">
        <span />
      </div>
      <h3>{titulo}</h3>
      {children && <div class="vazio__texto">{children}</div>}
    </div>
  );
}

export function CabecalhoTela({
  titulo,
  subtitulo,
  children,
}: {
  titulo: string;
  subtitulo?: ComponentChildren;
  children?: ComponentChildren;
}) {
  return (
    <header class="cabecalho-tela">
      <div>
        <h2>{titulo}</h2>
        {subtitulo && <p class="cabecalho-tela__sub">{subtitulo}</p>}
      </div>
      {children && <div class="cabecalho-tela__acoes">{children}</div>}
    </header>
  );
}

/** Cor da faixa de acerto, usada em barras e números. */
export function tomDoAcerto(p: number): 'bom' | 'medio' | 'ruim' {
  if (p >= 85) return 'bom';
  if (p >= 70) return 'medio';
  return 'ruim';
}

export function Percentual({ valor }: { valor: number }) {
  return <span class={`pct pct--${tomDoAcerto(valor)}`}>{valor}%</span>;
}

/**
 * Janela de diálogo usando o <dialog> nativo do navegador, que já cuida
 * de foco, tecla Esc e acessibilidade.
 */
export function Janela({
  titulo,
  aoFechar,
  children,
  rodape,
  largura = 'normal',
}: {
  titulo: ComponentChildren;
  aoFechar: () => void;
  children: ComponentChildren;
  rodape?: ComponentChildren;
  largura?: 'normal' | 'estreita';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      class={`janela janela--${largura}`}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onClick={(e) => {
        // Clique no fundo escurecido fecha a janela.
        if (e.target === ref.current) aoFechar();
      }}
    >
      <div class="janela__caixa">
        <header class="janela__topo">
          <h2>{titulo}</h2>
          <button type="button" class="botao-icone" onClick={aoFechar} aria-label="Fechar">
            <Icone nome="fechar" />
          </button>
        </header>
        <div class="janela__corpo">{children}</div>
        {rodape && <footer class="janela__rodape">{rodape}</footer>}
      </div>
    </dialog>
  );
}

export function Campo({
  rotulo,
  dica,
  children,
}: {
  rotulo: string;
  dica?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <label class="campo">
      <span class="campo__rotulo">{rotulo}</span>
      {children}
      {dica && <span class="campo__dica">{dica}</span>}
    </label>
  );
}

export function Erro({ mensagem }: { mensagem: string | null }) {
  if (!mensagem) return null;
  return (
    <p class="erro" role="alert">
      {mensagem}
    </p>
  );
}

/** Aviso flutuante no rodapé, com o botão Desfazer quando cabe. */
export function Toast() {
  const { aviso, dispensarAviso, desfazer } = useApp();
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(dispensarAviso, aviso.podeDesfazer ? 7000 : 4500);
    return () => clearTimeout(t);
  }, [aviso, dispensarAviso]);
  if (!aviso) return null;
  return (
    <div class={`toast toast--${aviso.tom}`} role="status" key={aviso.id}>
      <span>{aviso.texto}</span>
      {aviso.podeDesfazer && (
        <button
          type="button"
          class="toast__botao"
          onClick={() => {
            dispensarAviso();
            desfazer();
          }}
        >
          <Icone nome="desfazer" tamanho={16} /> Desfazer
        </button>
      )}
    </div>
  );
}

/** Converte o valor de um campo numérico em inteiro, ou NaN se estiver vazio. */
export function inteiro(valor: string): number {
  if (valor.trim() === '') return Number.NaN;
  const n = Number(valor);
  return Number.isFinite(n) ? n : Number.NaN;
}
