import { useMemo } from 'preact/hooks';
import {
  AVISO_FILA_CHEIA,
  INSTRUCOES,
  type ItemFila,
  adiarParaAmanha,
  calendario,
  elegiveisMisto,
  filaDoDia,
  filaPrecisaDeAviso,
  formatarCurta,
  formatarExtensoMaiuscula,
  mistoDaSemana,
} from '../../regras';
import { Advertencia, CabecalhoTela, Percentual, PlacaEtapa, Vazio } from '../componentes';
import { useApp } from '../contexto';
import { Icone } from '../Icone';

function textoAtraso(dias: number): string {
  if (dias === 0) return 'Vence hoje';
  if (dias === 1) return 'Atrasada há 1 dia';
  return `Atrasada há ${dias} dias`;
}

function CartaoFila({ item, posicao }: { item: ItemFila; posicao: number }) {
  const { abrir, agir, hoje } = useApp();
  const { assunto, prox, diasAtraso } = item;
  const ultimo = assunto.hist.length > 0;
  return (
    <li class={`cartao-fila ${diasAtraso > 0 ? 'cartao-fila--atrasada' : ''}`}>
      <div class="cartao-fila__lateral">
        <span class="cartao-fila__posicao" aria-label={`Posição ${posicao}`}>
          {posicao}º
        </span>
        <PlacaEtapa etapa={prox.tipo} />
      </div>
      <div class="cartao-fila__conteudo">
        <div class="cartao-fila__topo">
          <span class="rotulo-materia">{assunto.materia}</span>
          <span class={`etiqueta ${diasAtraso > 0 ? 'etiqueta--atraso' : 'etiqueta--hoje'}`}>{textoAtraso(diasAtraso)}</span>
        </div>
        <h3 class="cartao-fila__titulo">{assunto.titulo}</h3>
        <p class="cartao-fila__instrucao">
          <Icone nome="livro" tamanho={16} /> {INSTRUCOES[prox.tipo]}
        </p>
        {item.lembrete && <Advertencia>{item.lembrete}</Advertencia>}
        <p class="cartao-fila__meta">
          {ultimo ? (
            <>
              Último acerto <Percentual valor={item.ultimoAcerto} />
            </>
          ) : (
            'Primeira revisão deste assunto'
          )}
          {diasAtraso > 0 && <> · prevista para {formatarCurta(prox.data)}</>}
        </p>
        <div class="cartao-fila__acoes">
          <button type="button" class="botao botao--primario" onClick={() => abrir({ tipo: 'registrar', id: assunto.id })}>
            <Icone nome="check" /> Registrar
          </button>
          <button
            type="button"
            class="botao botao--secundario"
            onClick={() =>
              agir(
                `Adiar "${assunto.titulo}"`,
                (d) => ({ ...d, assuntos: d.assuntos.map((a) => (a.id === assunto.id ? adiarParaAmanha(a, hoje) : a)) }),
                `"${assunto.titulo}" passou para amanhã.`,
              )
            }
          >
            <Icone nome="amanha" /> Passar para amanhã
          </button>
          <button
            type="button"
            class="botao botao--fantasma"
            onClick={() => abrir({ tipo: 'editar', id: assunto.id })}
            aria-label={`Editar ${assunto.titulo}`}
          >
            <Icone nome="editar" /> Editar
          </button>
        </div>
      </div>
    </li>
  );
}

export function TelaHoje() {
  const { estado, hoje, abrir } = useApp();
  const { assuntos, mistos } = estado.dados;
  const fila = useMemo(() => filaDoDia(assuntos, hoje), [assuntos, hoje]);
  const proximos = useMemo(() => calendario(assuntos, hoje, 14).slice(1).find((d) => d.quantidade > 0), [assuntos, hoje]);
  const mistoPendente = elegiveisMisto(assuntos).length > 0 && !mistoDaSemana(mistos, hoje);

  return (
    <section class="tela">
      <CabecalhoTela
        titulo="Fila de hoje"
        subtitulo={
          <>
            {formatarExtensoMaiuscula(hoje)} ·{' '}
            {fila.length === 0 ? 'nada pendente' : fila.length === 1 ? '1 revisão' : `${fila.length} revisões`}
          </>
        }
      />

      {filaPrecisaDeAviso(fila.length) && <Advertencia titulo="Fila cheia">{AVISO_FILA_CHEIA}</Advertencia>}

      {assuntos.length === 0 ? (
        <Vazio titulo="Comece cadastrando um PDF">
          <p>Quando terminar o PDF da semana, cadastre aqui. O painel calcula a R1 e as próximas revisões sozinho.</p>
          <button type="button" class="botao botao--primario" onClick={() => abrir({ tipo: 'cadastrar' })}>
            <Icone nome="mais" /> Cadastrar PDF terminado
          </button>
        </Vazio>
      ) : fila.length === 0 ? (
        <Vazio titulo="Pista livre!">
          <p>Nenhuma revisão vence hoje. Aproveite para seguir no PDF da semana e nos flashcards.</p>
          {proximos && (
            <p>
              Próxima parada: <strong>{formatarCurta(proximos.data)}</strong>, com {proximos.quantidade}{' '}
              {proximos.quantidade === 1 ? 'revisão' : 'revisões'}.
            </p>
          )}
        </Vazio>
      ) : (
        <ol class="fila">
          {fila.map((item, i) => (
            <CartaoFila key={item.assunto.id} item={item} posicao={i + 1} />
          ))}
        </ol>
      )}

      {mistoPendente && (
        <a class="lembrete-misto" href="#/misto">
          <PlacaEtapa etapa="Misto" tamanho="pequena" />
          <span class="lembrete-misto__texto">
            <strong>Bloco misto da semana ainda não registrado.</strong>
            <span>Monte o caderno no TEC e registre o resultado.</span>
          </span>
          <Icone nome="amanha" />
        </a>
      )}
    </section>
  );
}
