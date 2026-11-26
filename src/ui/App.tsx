import { useEffect, useMemo, useState } from 'preact/hooks';
import { configFirebase, firebaseConfigurado } from '../dados/config';
import { criarRepositorioLocal } from '../dados/local';
import { Loja } from '../dados/loja';
import { filaDoDia } from '../regras';
import { Toast } from './componentes';
import { type Conta, ProvedorApp, useApp } from './contexto';
import { Dialogos } from './dialogos';
import { Icone, type NomeIcone } from './Icone';
import { TelaAgenda } from './telas/Agenda';
import { TelaAjustes } from './telas/Ajustes';
import { TelaDesempenho } from './telas/Desempenho';
import { TelaHoje } from './telas/Hoje';
import { TelaMisto } from './telas/Misto';
import { TelaRodovia } from './telas/Rodovia';

/** Texto exibido abaixo do título. Mude à vontade. */
const OBJETIVO = 'Rumo à PRF 2027 · Agente Administrativo';

const ROTAS = [
  { id: 'hoje', nome: 'Hoje', icone: 'hoje', Tela: TelaHoje },
  { id: 'rodovia', nome: 'Rodovia', icone: 'rodovia', Tela: TelaRodovia },
  { id: 'agenda', nome: 'Agenda', icone: 'agenda', Tela: TelaAgenda },
  { id: 'misto', nome: 'Misto', icone: 'misto', Tela: TelaMisto },
  { id: 'desempenho', nome: 'Desempenho', icone: 'desempenho', Tela: TelaDesempenho },
  { id: 'ajustes', nome: 'Ajustes', icone: 'ajustes', Tela: TelaAjustes },
] as const satisfies readonly { id: string; nome: string; icone: NomeIcone; Tela: () => unknown }[];

type IdRota = (typeof ROTAS)[number]['id'];

/** Rotas pelo "#" da URL (#/rodovia). Funciona no GitHub Pages sem configuração extra e o botão voltar do tablet funciona. */
function useRota(): IdRota {
  const ler = (): IdRota => {
    const id = location.hash.replace(/^#\/?/, '');
    return (ROTAS.find((r) => r.id === id)?.id ?? 'hoje') as IdRota;
  };
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const mudar = () => {
      setRota(ler());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', mudar);
    return () => window.removeEventListener('hashchange', mudar);
  }, []);
  return rota;
}

function Marca() {
  return (
    <svg class="marca" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="12" fill="var(--verde)" />
      <rect x="6" y="6" width="52" height="52" rx="9" fill="none" stroke="#fff" stroke-width="3" />
      <path d="M28 18h8l9 36H19z" fill="var(--asfalto)" />
      <path d="M32 21v6M32 32v8M32 45v8" stroke="var(--amarelo)" stroke-width="2.6" />
    </svg>
  );
}

function Casca() {
  const rota = useRota();
  const { estado, hoje, abrir, desfazer } = useApp();
  const pendentes = useMemo(() => filaDoDia(estado.dados.assuntos, hoje).length, [estado.dados.assuntos, hoje]);
  const atual = ROTAS.find((r) => r.id === rota) ?? ROTAS[0];
  const Tela = atual.Tela;

  return (
    <div class="app">
      <header class="topo">
        <div class="topo__placa">
          <Marca />
          <div class="topo__textos">
            <h1>
              <span class="some-no-celular">Painel de </span>Revisões
            </h1>
            <p>{OBJETIVO}</p>
          </div>
          <div class="topo__acoes">
            <button
              type="button"
              class="botao-icone botao-icone--claro"
              onClick={desfazer}
              disabled={!estado.ultimaAcao}
              title={estado.ultimaAcao ? `Desfazer: ${estado.ultimaAcao} (Ctrl+Z)` : 'Nada para desfazer'}
              aria-label="Desfazer a última ação"
            >
              <Icone nome="desfazer" />
            </button>
            <button
              type="button"
              class="botao botao--amarelo"
              onClick={() => abrir({ tipo: 'cadastrar' })}
              aria-label="Cadastrar PDF terminado"
            >
              <Icone nome="mais" /> <span class="some-no-celular">Cadastrar</span> PDF
            </button>
          </div>
        </div>
      </header>

      <nav class="pista" aria-label="Seções">
        <ul class="pista__lista">
          {ROTAS.map((r) => (
            <li key={r.id}>
              <a href={`#/${r.id}`} class="pista__item" aria-current={r.id === rota ? 'page' : undefined}>
                <Icone nome={r.icone} tamanho={18} />
                <span>{r.nome}</span>
                {r.id === 'hoje' && pendentes > 0 && <span class="contador">{pendentes}</span>}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main class="conteudo">
        {estado.situacao === 'carregando' ? (
          <p class="carregando">Carregando seus dados…</p>
        ) : estado.situacao === 'erro' ? (
          <div class="erro-geral" role="alert">
            <h2>Algo deu errado ao ler os dados</h2>
            <p>{estado.erro}</p>
          </div>
        ) : (
          <Tela />
        )}
      </main>

      <Dialogos />
      <Toast />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Modo local (sem Firebase configurado)
// ---------------------------------------------------------------------------

function AppLocal() {
  const loja = useMemo(() => new Loja(criarRepositorioLocal()), []);
  const conta = useMemo<Conta>(() => ({ modo: 'local' }), []);
  return (
    <ProvedorApp loja={loja} conta={conta}>
      <Casca />
    </ProvedorApp>
  );
}

// ---------------------------------------------------------------------------
// Modo nuvem (Firebase)
// ---------------------------------------------------------------------------

type ModuloNuvem = typeof import('../dados/nuvem');
type Usuario = import('../dados/nuvem').Usuario;

function TelaEntrada({ nuvem }: { nuvem: ModuloNuvem | null }) {
  const [erro, setErro] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const entrar = async () => {
    if (!nuvem) return;
    setEntrando(true);
    setErro(null);
    try {
      await nuvem.entrarComGoogle(configFirebase);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEntrando(false);
    }
  };
  return (
    <div class="entrada">
      <div class="entrada__placa">
        <Marca />
        <h1>Painel de Revisões</h1>
        <p>{OBJETIVO}</p>
      </div>
      <div class="entrada__pista" aria-hidden="true" />
      <div class="entrada__caixa">
        <p>Entre com sua conta Google para ver as mesmas revisões no PC e no tablet.</p>
        <button type="button" class="botao botao--primario botao--grande" onClick={entrar} disabled={!nuvem || entrando}>
          {entrando ? 'Abrindo o login…' : 'Entrar com Google'}
        </button>
        {erro && (
          <p class="erro" role="alert">
            {erro}
          </p>
        )}
      </div>
    </div>
  );
}

function AppNuvem() {
  const [nuvem, setNuvem] = useState<ModuloNuvem | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let parar: (() => void) | undefined;
    // O Firebase só é baixado aqui, em um arquivo separado.
    import('../dados/nuvem')
      .then((m) => {
        setNuvem(m);
        parar = m.observarLogin(configFirebase, setUsuario);
      })
      .catch((e: Error) => setErro(`Não foi possível carregar o Firebase: ${e.message}`));
    return () => parar?.();
  }, []);

  const loja = useMemo(
    () => (nuvem && usuario ? new Loja(nuvem.criarRepositorioNuvem(configFirebase, usuario.uid)) : null),
    [nuvem, usuario?.uid],
  );
  const conta = useMemo<Conta>(
    () => ({
      modo: 'nuvem',
      nome: usuario?.nome,
      email: usuario?.email,
      sair: () => void nuvem?.sair(configFirebase),
    }),
    [nuvem, usuario],
  );

  if (erro) {
    return (
      <div class="erro-geral" role="alert">
        <h2>Sem conexão com o Firebase</h2>
        <p>{erro}</p>
      </div>
    );
  }
  if (usuario === undefined) return <p class="carregando">Abrindo o painel…</p>;
  if (usuario === null || !loja) return <TelaEntrada nuvem={nuvem} />;
  return (
    <ProvedorApp key={usuario.uid} loja={loja} conta={conta}>
      <Casca />
    </ProvedorApp>
  );
}

export function App() {
  return firebaseConfigurado ? <AppNuvem /> : <AppLocal />;
}
