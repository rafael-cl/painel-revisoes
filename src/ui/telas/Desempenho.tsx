import { useMemo } from 'preact/hooks';
import { acertoPorMateria, formatarDiaMes, percentual, ultimosRegistros } from '../../regras';
import { CabecalhoTela, Percentual, PlacaEtapa, tomDoAcerto, Vazio } from '../componentes';
import { useApp } from '../contexto';

export function TelaDesempenho() {
  const { estado } = useApp();
  const { assuntos } = estado.dados;
  const porMateria = useMemo(() => acertoPorMateria(assuntos), [assuntos]);
  const ultimos = useMemo(() => ultimosRegistros(assuntos, 20), [assuntos]);
  const totalQ = porMateria.reduce((s, m) => s + m.total, 0);
  const totalA = porMateria.reduce((s, m) => s + m.acertos, 0);
  const geral = percentual(totalQ, totalA);

  if (porMateria.length === 0) {
    return (
      <section class="tela">
        <CabecalhoTela titulo="Desempenho" />
        <Vazio titulo="Sem revisões registradas ainda">
          <p>Os números aparecem aqui depois da primeira revisão registrada.</p>
        </Vazio>
      </section>
    );
  }

  return (
    <section class="tela">
      <CabecalhoTela titulo="Desempenho" subtitulo="Acerto nas revisões, ponderado pelo número de questões." />

      <div class="indicadores">
        <div class={`indicador indicador--${tomDoAcerto(geral)}`}>
          <span class="indicador__valor">{geral}%</span>
          <span class="indicador__rotulo">acerto geral</span>
        </div>
        <div class="indicador">
          <span class="indicador__valor">{totalQ.toLocaleString('pt-BR')}</span>
          <span class="indicador__rotulo">questões nas revisões</span>
        </div>
        <div class="indicador">
          <span class="indicador__valor">{porMateria.reduce((s, m) => s + m.registros, 0)}</span>
          <span class="indicador__rotulo">revisões feitas</span>
        </div>
      </div>

      <div class="painel">
        <h3 class="painel__titulo">Por matéria</h3>
        <ul class="barras">
          {porMateria.map((m) => (
            <li key={m.materia} class="barra barra--larga">
              <span class="barra__rotulo">{m.materia}</span>
              <span class="barra__trilho">
                <span class={`barra__valor barra__valor--${tomDoAcerto(m.percentual)}`} style={{ width: `${m.percentual}%` }} />
                <span class="barra__marca barra__marca--70" title="70%" />
                <span class="barra__marca barra__marca--85" title="85%" />
              </span>
              <span class="barra__numero">
                <Percentual valor={m.percentual} /> <small>{m.acertos}/{m.total}</small>
              </span>
            </li>
          ))}
        </ul>
        <p class="campo__dica">As marcas na barra indicam 70% e 85%, os limites da regra de acerto.</p>
      </div>

      <div class="painel">
        <h3 class="painel__titulo">Últimos registros</h3>
        <div class="tabela-rolagem">
          <table class="tabela">
            <thead>
              <tr>
                <th>Data</th>
                <th>Etapa</th>
                <th>Assunto</th>
                <th class="num">Questões</th>
                <th class="num">Acerto</th>
              </tr>
            </thead>
            <tbody>
              {ultimos.map(({ assunto, registro }, i) => (
                <tr key={`${assunto.id}-${i}`}>
                  <td class="mono">{formatarDiaMes(registro.data)}</td>
                  <td>
                    <PlacaEtapa etapa={registro.tipo} tamanho="pequena" />
                  </td>
                  <td>
                    <strong>{assunto.titulo}</strong>
                    <span class="rotulo-materia">{assunto.materia}</span>
                  </td>
                  <td class="num mono">
                    {registro.acertos}/{registro.total}
                  </td>
                  <td class="num">
                    <Percentual valor={percentual(registro.total, registro.acertos)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
