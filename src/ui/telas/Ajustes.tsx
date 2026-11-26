import { useRef, useState } from 'preact/hooks';
import {
  type Dados,
  INSTRUCOES,
  ETAPAS,
  exportarBackup,
  lerBackup,
} from '../../regras';
import { Advertencia, CabecalhoTela, Janela, PlacaEtapa } from '../componentes';
import { useApp } from '../contexto';
import { Icone } from '../Icone';

function baixar(nome: string, conteudo: string) {
  const blob = new Blob([conteudo], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TelaAjustes() {
  const { estado, hoje, agir, avisar, conta } = useApp();
  const entrada = useRef<HTMLInputElement>(null);
  const [importado, setImportado] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const { assuntos, mistos } = estado.dados;

  const exportar = () => {
    baixar(`painel-revisoes-${hoje}.json`, exportarBackup(estado.dados));
    avisar('Backup baixado.');
  };

  const escolherArquivo = async (ev: Event) => {
    const arquivo = (ev.currentTarget as HTMLInputElement).files?.[0];
    (ev.currentTarget as HTMLInputElement).value = '';
    if (!arquivo) return;
    try {
      setImportado(lerBackup(await arquivo.text()));
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const confirmarImportacao = () => {
    if (!importado) return;
    const dados = importado;
    agir(
      'Importar backup',
      () => dados,
      `Backup importado: ${dados.assuntos.length} assuntos e ${dados.mistos.length} blocos mistos.`,
    );
    setImportado(null);
  };

  return (
    <section class="tela">
      <CabecalhoTela titulo="Ajustes e backup" />

      <div class="painel">
        <h3 class="painel__titulo">
          <Icone nome={conta.modo === 'nuvem' ? 'nuvem' : 'aparelho'} /> Onde seus dados ficam
        </h3>
        {conta.modo === 'nuvem' ? (
          <>
            <p>
              Conectado como <strong>{conta.nome || conta.email}</strong>
              {conta.nome && conta.email ? ` (${conta.email})` : ''}. Seus dados ficam na nuvem e aparecem iguais no PC
              e no tablet. Sem internet, o app continua funcionando e sincroniza quando a conexão voltar.
            </p>
            <button type="button" class="botao botao--secundario" onClick={conta.sair}>
              <Icone nome="sair" /> Sair da conta
            </button>
          </>
        ) : (
          <Advertencia titulo="Modo local">
            Os dados estão salvos só neste navegador. Para usar no tablet também, configure o Firebase (veja o README)
            ou leve um backup de um aparelho para o outro.
          </Advertencia>
        )}
      </div>

      <div class="painel">
        <h3 class="painel__titulo">Backup em JSON</h3>
        <p>
          Hoje há <strong>{assuntos.length}</strong> {assuntos.length === 1 ? 'assunto' : 'assuntos'} e{' '}
          <strong>{mistos.length}</strong> {mistos.length === 1 ? 'bloco misto' : 'blocos mistos'} registrados. Baixe um
          backup de vez em quando, por segurança. O arquivo também serve para trazer os dados da versão antiga do
          painel.
        </p>
        <div class="formulario__acoes formulario__acoes--esquerda">
          <button type="button" class="botao botao--primario" onClick={exportar}>
            <Icone nome="baixar" /> Exportar backup
          </button>
          <button type="button" class="botao botao--secundario" onClick={() => entrada.current?.click()}>
            <Icone nome="subir" /> Importar backup
          </button>
          <input ref={entrada} type="file" accept="application/json,.json" hidden onChange={escolherArquivo} />
        </div>
        {erro && (
          <p class="erro" role="alert">
            Não foi possível ler o arquivo. {erro}
          </p>
        )}
      </div>

      <div class="painel">
        <h3 class="painel__titulo">Como o painel decide</h3>
        <ul class="regras">
          {ETAPAS.map((e) => (
            <li key={e}>
              <PlacaEtapa etapa={e} tamanho="pequena" />
              <span>
                <strong>
                  {e === 'R1'
                    ? 'No sábado da semana em que terminou o PDF'
                    : e === 'R2'
                      ? '7 dias depois de fazer a R1'
                      : e === 'R3'
                        ? '30 dias depois de fazer a R2'
                        : '90 dias depois de fazer a R3'}
                </strong>
                {INSTRUCOES[e]}
              </span>
            </li>
          ))}
          <li>
            <PlacaEtapa etapa="Misto" tamanho="pequena" />
            <span>
              <strong>Depois da R4</strong>
              Caderno semanal de 30 a 40 questões com todos os assuntos da R3 em diante.
            </span>
          </li>
        </ul>
        <ul class="faixas">
          <li class="faixas__item faixas__item--bom">
            <b>85% ou mais</b> avança para a próxima etapa.
          </li>
          <li class="faixas__item faixas__item--medio">
            <b>70% a 84%</b> avança e lembra de rever no resumo o que errou.
          </li>
          <li class="faixas__item faixas__item--ruim">
            <b>Abaixo de 70%</b> repete a mesma revisão em 7 dias, voltando na apostila.
          </li>
        </ul>
        <p class="campo__dica">O intervalo sempre conta do dia em que a revisão foi feita, então um atraso não bagunça o resto.</p>
      </div>

      {importado && (
        <Janela
          titulo="Substituir os dados atuais?"
          aoFechar={() => setImportado(null)}
          largura="estreita"
          rodape={
            <>
              <button type="button" class="botao botao--fantasma" onClick={() => setImportado(null)}>
                Cancelar
              </button>
              <button type="button" class="botao botao--primario" onClick={confirmarImportacao}>
                Importar
              </button>
            </>
          }
        >
          <p>
            O backup tem <strong>{importado.assuntos.length}</strong> assuntos e <strong>{importado.mistos.length}</strong>{' '}
            blocos mistos. Ele vai <strong>substituir</strong> tudo o que está no painel agora ({assuntos.length} assuntos
            e {mistos.length} blocos mistos).
          </p>
          <p class="texto-suave">Se mudar de ideia logo depois, use o botão Desfazer.</p>
        </Janela>
      )}
    </section>
  );
}
