/** Janelas de cadastrar, registrar e editar assuntos. */

import { useMemo, useState } from 'preact/hooks';
import {
  type Assunto,
  ETAPAS,
  type EtapaOuMisto,
  INSTRUCOES,
  QUESTOES_SUGERIDAS,
  dataR1,
  decidir,
  descreverDecisao,
  editarAssunto,
  ehDataValida,
  etapaAtual,
  formatarCurta,
  formatarExtenso,
  LEMBRETE_REPETIR,
  LEMBRETE_RESSALVA,
  lembrete,
  materiasSugeridas,
  novoAssunto,
  registrarRevisao,
} from '../regras';
import { Advertencia, Campo, Erro, inteiro, Janela, PlacaEtapa } from './componentes';
import { novoId, useApp } from './contexto';
import { Icone } from './Icone';

function ListaMaterias({ id }: { id: string }) {
  const { estado } = useApp();
  const lista = useMemo(() => materiasSugeridas(estado.dados.assuntos), [estado.dados.assuntos]);
  return (
    <datalist id={id}>
      {lista.map((m) => (
        <option key={m} value={m} />
      ))}
    </datalist>
  );
}

// ---------------------------------------------------------------------------

export function JanelaCadastrar() {
  const { hoje, fechar, agir } = useApp();
  const [materia, setMateria] = useState('');
  const [titulo, setTitulo] = useState('');
  const [estudado, setEstudado] = useState(hoje);
  // Enquanto você não mexe na data da R1, ela acompanha a data de término.
  const [r1Manual, setR1Manual] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const r1Calculada = ehDataValida(estudado) ? dataR1(estudado) : '';
  const r1 = r1Manual ?? r1Calculada;

  const salvar = (e: Event) => {
    e.preventDefault();
    let assunto: Assunto;
    try {
      assunto = novoAssunto({ id: novoId(), materia, titulo, estudado, dataR1: r1 || undefined });
    } catch (err) {
      setErro((err as Error).message);
      return;
    }
    const falha = agir(
      `Cadastrar "${assunto.titulo}"`,
      (d) => ({ ...d, assuntos: [...d.assuntos, assunto] }),
      `"${assunto.titulo}" cadastrado. R1 em ${formatarCurta(assunto.prox!.data)}.`,
    );
    if (falha) setErro(falha);
    else fechar();
  };

  return (
    <Janela
      titulo="Cadastrar PDF terminado"
      aoFechar={fechar}
      rodape={
        <>
          <button type="button" class="botao botao--fantasma" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" form="form-cadastrar" class="botao botao--primario">
            <Icone nome="check" /> Cadastrar
          </button>
        </>
      }
    >
      <form id="form-cadastrar" class="formulario" onSubmit={salvar}>
        <Campo rotulo="Matéria" dica="Escolha uma das sugestões ou digite uma nova.">
          <input
            value={materia}
            onInput={(e) => setMateria(e.currentTarget.value)}
            list="sugestoes-materias"
            autoComplete="off"
            required
            autoFocus
          />
        </Campo>
        <ListaMaterias id="sugestoes-materias" />
        <Campo rotulo="Assunto (título do PDF)">
          <input value={titulo} onInput={(e) => setTitulo(e.currentTarget.value)} required autoComplete="off" />
        </Campo>
        <div class="formulario__linha">
          <Campo rotulo="Terminei em">
            <input type="date" value={estudado} onInput={(e) => setEstudado(e.currentTarget.value)} required />
          </Campo>
          <Campo
            rotulo="Data da R1"
            dica={
              r1Manual !== null && r1Manual !== r1Calculada ? (
                <button type="button" class="link" onClick={() => setR1Manual(null)}>
                  Voltar para a data calculada ({r1Calculada && formatarCurta(r1Calculada)})
                </button>
              ) : (
                'Sábado da mesma semana. Pode alterar.'
              )
            }
          >
            <input type="date" value={r1} onInput={(e) => setR1Manual(e.currentTarget.value)} required />
          </Campo>
        </div>
        {ehDataValida(r1) && (
          <p class="previa previa--neutra">
            <PlacaEtapa etapa="R1" tamanho="pequena" />
            <span>
              A primeira revisão cai em <strong>{formatarExtenso(r1)}</strong>.
            </span>
          </p>
        )}
        <Erro mensagem={erro} />
      </form>
    </Janela>
  );
}

// ---------------------------------------------------------------------------

export function JanelaRegistrar({ id }: { id: string }) {
  const { estado, hoje, fechar, agir } = useApp();
  const assunto = estado.dados.assuntos.find((a) => a.id === id);
  const etapa = assunto?.prox?.tipo;
  const [min, max] = etapa ? QUESTOES_SUGERIDAS[etapa] : [0, 0];
  const [total, setTotal] = useState('');
  const [acertos, setAcertos] = useState('');
  const [data, setData] = useState(hoje);
  const [erro, setErro] = useState<string | null>(null);

  if (!assunto || !etapa) {
    return (
      <Janela titulo="Registrar revisão" aoFechar={fechar} largura="estreita">
        <p>Este assunto não tem revisão pendente.</p>
      </Janela>
    );
  }

  const nTotal = inteiro(total);
  const nAcertos = inteiro(acertos);
  let previa: { texto: string; tom: string; extra: string | null } | null = null;
  if (Number.isFinite(nTotal) && Number.isFinite(nAcertos) && ehDataValida(data)) {
    try {
      const d = decidir(etapa, nTotal, nAcertos, data);
      previa = {
        texto: descreverDecisao(d),
        tom: d.faixa,
        extra:
          d.faixa === 'avanca-com-ressalva' && d.prox
            ? `Na próxima revisão vai aparecer: "${LEMBRETE_RESSALVA}"`
            : d.faixa === 'repete'
              ? `Na próxima revisão vai aparecer: "${LEMBRETE_REPETIR}"`
              : null,
      };
    } catch (e) {
      previa = { texto: (e as Error).message, tom: 'invalida', extra: null };
    }
  }

  const salvar = (e: Event) => {
    e.preventDefault();
    let texto = '';
    const falha = agir(
      `Registrar ${etapa} de "${assunto.titulo}"`,
      (d) => {
        const atual = d.assuntos.find((a) => a.id === id);
        if (!atual) throw new Error('Este assunto não existe mais.');
        const r = registrarRevisao(atual, nTotal, nAcertos, data);
        texto = descreverDecisao(r.decisao);
        return { ...d, assuntos: d.assuntos.map((a) => (a.id === id ? r.assunto : a)) };
      },
      // O aviso mostra o resultado da revisão, por exemplo "78%. Passou! R3 em sáb 27/12."
      () => texto,
    );
    if (falha) setErro(falha);
    else fechar();
  };

  const atrasoTexto = assunto.prox!.data < hoje ? `Prevista para ${formatarCurta(assunto.prox!.data)}.` : null;
  const aviso = lembrete(assunto);

  return (
    <Janela
      titulo={
        <span class="titulo-com-placa">
          <PlacaEtapa etapa={etapa} tamanho="pequena" /> Registrar {etapa}
        </span>
      }
      aoFechar={fechar}
      rodape={
        <>
          <button type="button" class="botao botao--fantasma" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" form="form-registrar" class="botao botao--primario" disabled={previa?.tom === 'invalida'}>
            <Icone nome="check" /> Registrar
          </button>
        </>
      }
    >
      <form id="form-registrar" class="formulario" onSubmit={salvar}>
        <div class="resumo-assunto">
          <span class="rotulo-materia">{assunto.materia}</span>
          <strong>{assunto.titulo}</strong>
          <span class="resumo-assunto__instrucao">{INSTRUCOES[etapa]}</span>
          {atrasoTexto && <span class="resumo-assunto__extra">{atrasoTexto}</span>}
        </div>
        {aviso && <Advertencia>{aviso}</Advertencia>}
        <div class="formulario__linha formulario__linha--tres">
          <Campo rotulo="Questões feitas" dica={min === max ? `Sugestão: ${min}` : `Sugestão: ${min} a ${max}`}>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={total}
              onInput={(e) => setTotal(e.currentTarget.value)}
              required
              autoFocus
            />
          </Campo>
          <Campo rotulo="Acertos">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={acertos}
              onInput={(e) => setAcertos(e.currentTarget.value)}
              required
            />
          </Campo>
          <Campo rotulo="Feita em">
            <input type="date" value={data} max={hoje} onInput={(e) => setData(e.currentTarget.value)} required />
          </Campo>
        </div>
        {previa ? (
          <div class={`previa previa--${previa.tom}`} aria-live="polite">
            <strong>{previa.texto}</strong>
            {previa.extra && <span>{previa.extra}</span>}
          </div>
        ) : (
          <p class="previa previa--neutra" aria-live="polite">
            Preencha questões e acertos para ver o que acontece. 85% ou mais avança. De 70% a 84% avança com
            lembrete. Abaixo de 70% repete em 7 dias.
          </p>
        )}
        <Erro mensagem={erro} />
      </form>
    </Janela>
  );
}

// ---------------------------------------------------------------------------

export function JanelaEditar({ id }: { id: string }) {
  const { estado, hoje, fechar, agir } = useApp();
  const assunto = estado.dados.assuntos.find((a) => a.id === id);
  const [titulo, setTitulo] = useState(assunto?.titulo ?? '');
  const [materia, setMateria] = useState(assunto?.materia ?? '');
  const [etapa, setEtapa] = useState<EtapaOuMisto>(assunto ? etapaAtual(assunto) : 'R1');
  const [data, setData] = useState(assunto?.prox?.data ?? hoje);
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!assunto) {
    return (
      <Janela titulo="Editar assunto" aoFechar={fechar} largura="estreita">
        <p>Este assunto não existe mais.</p>
      </Janela>
    );
  }

  const salvar = (e: Event) => {
    e.preventDefault();
    const falha = agir(
      `Editar "${titulo.trim() || assunto.titulo}"`,
      (d) => ({
        ...d,
        assuntos: d.assuntos.map((a) =>
          a.id === id ? editarAssunto(a, { titulo, materia, etapa, data: etapa === 'Misto' ? null : data }) : a,
        ),
      }),
      'Alterações salvas.',
    );
    if (falha) setErro(falha);
    else fechar();
  };

  const excluir = () => {
    agir(
      `Excluir "${assunto.titulo}"`,
      (d) => ({ ...d, assuntos: d.assuntos.filter((a) => a.id !== id) }),
      `"${assunto.titulo}" excluído.`,
    );
    fechar();
  };

  if (confirmando) {
    return (
      <Janela titulo="Excluir assunto?" aoFechar={() => setConfirmando(false)} largura="estreita"
        rodape={
          <>
            <button type="button" class="botao botao--fantasma" onClick={() => setConfirmando(false)}>
              Voltar
            </button>
            <button type="button" class="botao botao--perigo" onClick={excluir}>
              Excluir
            </button>
          </>
        }
      >
        <p>
          <strong>{assunto.titulo}</strong> ({assunto.materia}) e seus {assunto.hist.length} registros de revisão serão
          apagados. Logo depois você ainda pode usar o botão Desfazer.
        </p>
      </Janela>
    );
  }

  return (
    <Janela
      titulo="Editar assunto"
      aoFechar={fechar}
      rodape={
        <>
          <button type="button" class="botao botao--perigo-fantasma rodape__esquerda" onClick={() => setConfirmando(true)}>
            Excluir
          </button>
          <button type="button" class="botao botao--fantasma" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" form="form-editar" class="botao botao--primario">
            <Icone nome="check" /> Salvar
          </button>
        </>
      }
    >
      <form id="form-editar" class="formulario" onSubmit={salvar}>
        <Campo rotulo="Assunto">
          <input value={titulo} onInput={(e) => setTitulo(e.currentTarget.value)} required />
        </Campo>
        <Campo rotulo="Matéria">
          <input value={materia} onInput={(e) => setMateria(e.currentTarget.value)} list="sugestoes-editar" required />
        </Campo>
        <ListaMaterias id="sugestoes-editar" />
        <div class="formulario__linha">
          <Campo rotulo="Etapa atual">
            <select value={etapa} onChange={(e) => setEtapa(e.currentTarget.value as EtapaOuMisto)}>
              {ETAPAS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              <option value="Misto">Bloco misto</option>
            </select>
          </Campo>
          <Campo rotulo="Data da próxima revisão">
            <input
              type="date"
              value={etapa === 'Misto' ? '' : data}
              disabled={etapa === 'Misto'}
              onInput={(e) => setData(e.currentTarget.value)}
              required={etapa !== 'Misto'}
            />
          </Campo>
        </div>
        <p class="campo__dica">
          O histórico de revisões não muda. Terminado em {formatarCurta(assunto.estudado)}, com{' '}
          {assunto.hist.length} {assunto.hist.length === 1 ? 'registro' : 'registros'}.
        </p>
        <Erro mensagem={erro} />
      </form>
    </Janela>
  );
}

export function Dialogos() {
  const { dialogo } = useApp();
  if (!dialogo) return null;
  if (dialogo.tipo === 'cadastrar') return <JanelaCadastrar />;
  if (dialogo.tipo === 'registrar') return <JanelaRegistrar key={dialogo.id} id={dialogo.id} />;
  return <JanelaEditar key={dialogo.id} id={dialogo.id} />;
}
