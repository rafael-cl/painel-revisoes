import { useMemo, useState } from 'preact/hooks';
import {
  QUESTOES_MISTO,
  elegiveisMisto,
  formatarCurta,
  formatarDiaMes,
  historicoMistos,
  mistoDaSemana,
  percentual,
  registrarMisto,
  resumoMisto,
  semanaDe,
  somarDias,
  ehDataValida,
  faixaDeAcerto,
} from '../../regras';
import { CabecalhoTela, Campo, Erro, inteiro, Percentual, PlacaEtapa, tomDoAcerto, Vazio } from '../componentes';
import { useApp } from '../contexto';
import { Icone } from '../Icone';

export function TelaMisto() {
  const { estado, hoje, agir } = useApp();
  const { assuntos, mistos } = estado.dados;
  const semana = semanaDe(hoje);
  const resumo = useMemo(() => resumoMisto(assuntos), [assuntos]);
  const qtd = elegiveisMisto(assuntos).length;
  const daSemana = mistoDaSemana(mistos, hoje);
  const historico = historicoMistos(mistos, 8);

  const [total, setTotal] = useState('');
  const [acertos, setAcertos] = useState('');
  const [data, setData] = useState(hoje);
  const [editando, setEditando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const nT = inteiro(total);
  const nA = inteiro(acertos);
  let previa: string | null = null;
  try {
    if (Number.isFinite(nT) && Number.isFinite(nA)) {
      faixaDeAcerto(nT, nA);
      previa = `${percentual(nT, nA)}% de acerto`;
    }
  } catch (e) {
    previa = (e as Error).message;
  }

  const salvar = (e: Event) => {
    e.preventDefault();
    if (!ehDataValida(data)) return setErro('Informe a data.');
    const falha = agir(
      `Registrar bloco misto da semana de ${formatarDiaMes(semanaDe(data))}`,
      (d) => ({ ...d, mistos: registrarMisto(d.mistos, nT, nA, data) }),
      `Bloco misto registrado: ${percentual(nT, nA)}%.`,
    );
    if (falha) return setErro(falha);
    setErro(null);
    setTotal('');
    setAcertos('');
    setEditando(false);
  };

  const mostrarFormulario = !daSemana || editando;

  return (
    <section class="tela">
      <CabecalhoTela
        titulo="Bloco misto da semana"
        subtitulo={`Semana de ${formatarCurta(semana)} a ${formatarCurta(somarDias(semana, 6))}`}
      />

      {qtd === 0 ? (
        <Vazio titulo="Ainda sem assuntos para o misto">
          <p>
            Entram no bloco misto os assuntos que já passaram da R2, ou seja, que estão na R3, na R4 ou no misto. Assim
            que o primeiro chegar lá, ele aparece aqui.
          </p>
        </Vazio>
      ) : (
        <div class="grade-misto">
          <div class="painel painel--placa-azul">
            <div class="painel__cabeca">
              <PlacaEtapa etapa="Misto" />
              <div>
                <strong class="painel__grande">
                  {qtd} {qtd === 1 ? 'assunto' : 'assuntos'}
                </strong>
                <span>
                  de {resumo.length} {resumo.length === 1 ? 'matéria' : 'matérias'}
                </span>
              </div>
            </div>
            <p>
              Monte no TEC um caderno de <strong>{QUESTOES_MISTO[0]} a {QUESTOES_MISTO[1]} questões</strong> misturando
              estes assuntos:
            </p>
            <ul class="chips">
              {resumo.map((r) => (
                <li key={r.materia} class="chip">
                  {r.materia} <b>{r.quantidade}</b>
                </li>
              ))}
            </ul>
          </div>

          <div class="painel">
            {daSemana && !editando ? (
              <div class="misto-feito">
                <span class="misto-feito__selo">
                  <Icone nome="check" tamanho={28} />
                </span>
                <div>
                  <strong>Feito nesta semana!</strong>
                  <p>
                    {daSemana.acertos} de {daSemana.total} questões, com{' '}
                    <Percentual valor={percentual(daSemana.total, daSemana.acertos)} /> de acerto, em{' '}
                    {formatarCurta(daSemana.data)}.
                  </p>
                  <button
                    type="button"
                    class="link"
                    onClick={() => {
                      setTotal(String(daSemana.total));
                      setAcertos(String(daSemana.acertos));
                      setData(daSemana.data);
                      setEditando(true);
                    }}
                  >
                    Corrigir o resultado
                  </button>
                </div>
              </div>
            ) : null}
            {mostrarFormulario && (
              <form class="formulario" onSubmit={salvar}>
                <h3 class="painel__titulo">{editando ? 'Corrigir resultado' : 'Registrar resultado'}</h3>
                <div class="formulario__linha formulario__linha--tres">
                  <Campo rotulo="Questões">
                    <input type="number" inputMode="numeric" min={1} value={total} onInput={(e) => setTotal(e.currentTarget.value)} required />
                  </Campo>
                  <Campo rotulo="Acertos">
                    <input type="number" inputMode="numeric" min={0} value={acertos} onInput={(e) => setAcertos(e.currentTarget.value)} required />
                  </Campo>
                  <Campo rotulo="Feito em">
                    <input type="date" value={data} max={hoje} onInput={(e) => setData(e.currentTarget.value)} required />
                  </Campo>
                </div>
                {previa && <p class="campo__dica">{previa}</p>}
                <Erro mensagem={erro} />
                <div class="formulario__acoes">
                  {editando && (
                    <button type="button" class="botao botao--fantasma" onClick={() => setEditando(false)}>
                      Cancelar
                    </button>
                  )}
                  <button type="submit" class="botao botao--primario">
                    <Icone nome="check" /> Salvar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {historico.length > 0 && (
        <div class="painel">
          <h3 class="painel__titulo">Últimas semanas</h3>
          <ul class="barras">
            {historico.map((m) => {
              const p = percentual(m.total, m.acertos);
              return (
                <li key={m.id} class="barra">
                  <span class="barra__rotulo">
                    {formatarDiaMes(m.id)} a {formatarDiaMes(somarDias(m.id, 6))}
                  </span>
                  <span class="barra__trilho">
                    <span class={`barra__valor barra__valor--${tomDoAcerto(p)}`} style={{ width: `${p}%` }} />
                  </span>
                  <span class="barra__numero">
                    <Percentual valor={p} /> <small>{m.acertos}/{m.total}</small>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
