import { useMemo, useState } from 'preact/hooks';
import {
  calendario,
  diferencaDias,
  formatarDiaMes,
  formatarDiaDoMes,
  formatarExtenso,
  formatarExtensoMaiuscula,
  segundaDaSemana,
  somarDias,
} from '../../regras';
import { CabecalhoTela, PlacaEtapa } from '../componentes';
import { useApp } from '../contexto';

const DIAS = 14;
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

export function TelaAgenda() {
  const { estado, hoje, abrir } = useApp();
  const { assuntos } = estado.dados;
  const dias = useMemo(() => calendario(assuntos, hoje, DIAS), [assuntos, hoje]);
  const [escolhido, setEscolhido] = useState(hoje);
  const total = dias.reduce((s, d) => s + d.quantidade, 0);
  const maximo = Math.max(1, ...dias.map((d) => d.quantidade));

  // A grade começa na segunda-feira para as colunas baterem com os dias da semana.
  const inicio = segundaDaSemana(hoje);
  const fim = somarDias(hoje, DIAS - 1);
  const celulas = diferencaDias(inicio, fim) + 1;
  const linhas = Math.ceil(celulas / 7) * 7;

  const doDia = assuntos
    .filter((a) => a.prox && (escolhido === hoje ? a.prox.data <= hoje : a.prox.data === escolhido))
    .sort((a, b) => a.prox!.data.localeCompare(b.prox!.data) || a.titulo.localeCompare(b.titulo, 'pt-BR'));

  return (
    <section class="tela">
      <CabecalhoTela titulo="Próximos 14 dias" subtitulo={`${total} ${total === 1 ? 'revisão' : 'revisões'} no período. As atrasadas contam hoje.`} />
      <div class="agenda" role="grid" aria-label="Calendário de revisões">
        {SEMANA.map((d) => (
          <span key={d} class="agenda__semana" role="columnheader">
            {d}
          </span>
        ))}
        {Array.from({ length: linhas }, (_, i) => {
          const data = somarDias(inicio, i);
          const info = dias.find((d) => d.data === data);
          if (!info) return <span key={data} class="agenda__dia agenda__dia--fora" aria-hidden="true" />;
          const intensidade = info.quantidade / maximo;
          return (
            <button
              key={data}
              type="button"
              role="gridcell"
              class={[
                'agenda__dia',
                data === hoje ? 'agenda__dia--hoje' : '',
                data === escolhido ? 'agenda__dia--escolhido' : '',
                info.quantidade === 0 ? 'agenda__dia--livre' : '',
                intensidade >= 0.5 ? 'agenda__dia--forte' : '',
              ].join(' ')}
              style={{ '--intensidade': intensidade.toFixed(2) }}
              onClick={() => setEscolhido(data)}
              aria-label={`${formatarExtenso(data)}: ${info.quantidade} ${info.quantidade === 1 ? 'revisão' : 'revisões'}`}
            >
              <span class="agenda__data">{data === hoje ? 'hoje' : formatarDiaMes(data)}</span>
              <span class="agenda__qtd">{info.quantidade || '·'}</span>
              {info.atrasadas > 0 && <span class="agenda__atrasadas">{info.atrasadas} atrasada{info.atrasadas > 1 ? 's' : ''}</span>}
            </button>
          );
        })}
      </div>

      <div class="painel">
        <h3 class="painel__titulo">
          {escolhido === hoje ? `Hoje, ${formatarDiaDoMes(hoje)}` : formatarExtensoMaiuscula(escolhido)}
        </h3>
        {doDia.length === 0 ? (
          <p class="texto-suave">Nenhuma revisão neste dia.</p>
        ) : (
          <ul class="lista-simples">
            {doDia.map((a) => (
              <li key={a.id}>
                <button type="button" class="lista-simples__item" onClick={() => abrir({ tipo: 'editar', id: a.id })}>
                  <PlacaEtapa etapa={a.prox!.tipo} tamanho="pequena" />
                  <span>
                    <strong>{a.titulo}</strong>
                    <span class="rotulo-materia">{a.materia}</span>
                  </span>
                  {a.prox!.data < hoje && <span class="etiqueta etiqueta--atraso">atrasada</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
