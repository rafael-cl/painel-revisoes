import { useMemo, useState } from 'preact/hooks';
import { type Assunto, type Marco, etapaAtual, formatarCurta, marcos, materiasCadastradas } from '../../regras';
import { CabecalhoTela, tomDoAcerto, Vazio } from '../componentes';
import { useApp } from '../contexto';

function MarcoRodovia({ marco, hoje }: { marco: Marco; hoje: string }) {
  const atrasado = marco.estado === 'atual' && marco.data !== null && marco.data < hoje;
  const classes = [
    'marco',
    `marco--${marco.estado}`,
    marco.etapa === 'Misto' ? 'marco--misto' : '',
    atrasado ? 'marco--atrasado' : '',
    marco.estado === 'feito' && marco.percentual !== null ? `marco--${tomDoAcerto(marco.percentual)}` : '',
  ].join(' ');
  let detalhe = '';
  if (marco.estado === 'feito') detalhe = marco.percentual !== null ? `${marco.percentual}%` : 'ok';
  else if (marco.estado === 'atual') detalhe = marco.etapa === 'Misto' ? 'semanal' : formatarCurta(marco.data!);
  const titulo =
    marco.estado === 'feito'
      ? `${marco.etapa} concluída${marco.percentual !== null ? ` com ${marco.percentual}%` : ''}${marco.tentativas > 1 ? ` (${marco.tentativas} tentativas)` : ''}`
      : marco.estado === 'atual'
        ? marco.etapa === 'Misto'
          ? 'No bloco misto semanal'
          : `${marco.etapa} prevista para ${formatarCurta(marco.data!)}${atrasado ? ' (atrasada)' : ''}`
        : `${marco.etapa} ainda não chegou`;
  return (
    <li class={classes} title={titulo}>
      <span class="marco__placa">{marco.etapa === 'Misto' ? 'MX' : marco.etapa}</span>
      <span class="marco__detalhe">{detalhe}</span>
      {marco.tentativas > 1 && <span class="marco__repeticoes">×{marco.tentativas}</span>}
      <span class="sr-only">{titulo}</span>
    </li>
  );
}

function LinhaAssunto({ assunto }: { assunto: Assunto }) {
  const { abrir, hoje } = useApp();
  const lista = marcos(assunto);
  return (
    <li class="linha-rodovia">
      <button type="button" class="linha-rodovia__nome" onClick={() => abrir({ tipo: 'editar', id: assunto.id })}>
        <span class="rotulo-materia">{assunto.materia}</span>
        <strong>{assunto.titulo}</strong>
      </button>
      <ol class="estrada" aria-label={`Etapas de ${assunto.titulo}`}>
        {lista.map((m) => (
          <MarcoRodovia key={m.etapa} marco={m} hoje={hoje} />
        ))}
      </ol>
    </li>
  );
}

const ORDEM_ETAPA = { R1: 0, R2: 1, R3: 2, R4: 3, Misto: 4 } as const;

export function TelaRodovia() {
  const { estado } = useApp();
  const { assuntos } = estado.dados;
  const [filtro, setFiltro] = useState('');
  const materias = useMemo(() => materiasCadastradas(assuntos), [assuntos]);
  const visiveis = useMemo(
    () =>
      assuntos
        .filter((a) => !filtro || a.materia === filtro)
        .sort(
          (a, b) =>
            a.materia.localeCompare(b.materia, 'pt-BR') ||
            ORDEM_ETAPA[etapaAtual(a)] - ORDEM_ETAPA[etapaAtual(b)] ||
            (a.prox?.data ?? '').localeCompare(b.prox?.data ?? '') ||
            a.titulo.localeCompare(b.titulo, 'pt-BR'),
        ),
    [assuntos, filtro],
  );
  const noMisto = visiveis.filter((a) => a.prox === null).length;

  return (
    <section class="tela">
      <CabecalhoTela
        titulo="Rodovia"
        subtitulo={`${visiveis.length} ${visiveis.length === 1 ? 'assunto' : 'assuntos'} · ${noMisto} no bloco misto`}
      >
        {materias.length > 1 && (
          <label class="filtro">
            <span class="sr-only">Filtrar por matéria</span>
            <select value={filtro} onChange={(e) => setFiltro(e.currentTarget.value)}>
              <option value="">Todas as matérias</option>
              {materias.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        )}
      </CabecalhoTela>

      <div class="legenda" aria-hidden="true">
        <span><i class="legenda__cor legenda__cor--feito" /> Concluída (acerto)</span>
        <span><i class="legenda__cor legenda__cor--atual" /> Próxima (data)</span>
        <span><i class="legenda__cor legenda__cor--futuro" /> Ainda não chegou</span>
        <span><i class="legenda__cor legenda__cor--misto" /> Bloco misto</span>
      </div>

      {visiveis.length === 0 ? (
        <Vazio titulo="Nenhum assunto por aqui">
          <p>Cadastre um PDF terminado para ele aparecer na rodovia.</p>
        </Vazio>
      ) : (
        <ul class="rodovia">
          {visiveis.map((a) => (
            <LinhaAssunto key={a.id} assunto={a} />
          ))}
        </ul>
      )}
    </section>
  );
}
