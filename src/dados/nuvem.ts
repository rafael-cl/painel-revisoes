/**
 * Armazenamento na nuvem com Firebase (login Google + Firestore).
 *
 * Os dados ficam em:
 *   usuarios/{seu uid}/assuntos/{id do assunto}
 *   usuarios/{seu uid}/mistos/{segunda-feira da semana}
 *
 * O Firestore guarda uma cópia no próprio aparelho (IndexedDB). Por isso o app
 * abre e funciona sem internet, e as mudanças feitas offline sobem sozinhas
 * quando a conexão volta.
 *
 * Este arquivo só é carregado quando o Firebase está configurado, então quem
 * usa o modo local não baixa a biblioteca do Firebase.
 */

import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { Assunto, Dados, Misto } from '../regras';
import { lerBackup } from '../regras';
import type { ConfigFirebase } from './config';
import type { Mudanca, Repositorio } from './repositorio';

export interface Usuario {
  uid: string;
  nome: string | null;
  email: string | null;
  foto: string | null;
}

let app: FirebaseApp | null = null;
let banco: Firestore | null = null;

function iniciar(config: ConfigFirebase): { app: FirebaseApp; banco: Firestore } {
  if (!app || !banco) {
    app = initializeApp(config);
    banco = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  }
  return { app, banco };
}

function paraUsuario(u: User): Usuario {
  return { uid: u.uid, nome: u.displayName, email: u.email, foto: u.photoURL };
}

export function observarLogin(config: ConfigFirebase, aoMudar: (u: Usuario | null) => void): () => void {
  const { app } = iniciar(config);
  return onAuthStateChanged(getAuth(app), (u) => aoMudar(u ? paraUsuario(u) : null));
}

export async function entrarComGoogle(config: ConfigFirebase): Promise<void> {
  const auth = getAuth(iniciar(config).app);
  const provedor = new GoogleAuthProvider();
  provedor.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provedor);
  } catch (e) {
    // Alguns navegadores de tablet bloqueiam a janela de login. Nesse caso
    // tentamos o login por redirecionamento, que abre na mesma aba.
    const codigo = (e as { code?: string }).code;
    if (codigo === 'auth/popup-blocked' || codigo === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provedor);
      return;
    }
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return;
    throw e;
  }
}

export async function sair(config: ConfigFirebase): Promise<void> {
  await signOut(getAuth(iniciar(config).app));
}

/** O Firestore não aceita "/" no id do documento. Codificamos para aceitar ids vindos de backups. */
const idDoc = (id: string) => encodeURIComponent(id);

/** O Firestore recusa campos `undefined`. Passar pelo JSON remove qualquer um que tenha escapado. */
const limpar = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Tamanho máximo de um lote de gravação no Firestore é 500 operações. */
const TAMANHO_LOTE = 400;

export function criarRepositorioNuvem(config: ConfigFirebase, uid: string): Repositorio {
  const { banco } = iniciar(config);
  const colAssuntos = collection(banco, 'usuarios', uid, 'assuntos');
  const colMistos = collection(banco, 'usuarios', uid, 'mistos');

  return {
    tipo: 'nuvem',

    assinar(aoMudar, aoErrar) {
      let assuntos: Assunto[] | null = null;
      let mistos: Misto[] | null = null;
      const emitir = () => {
        if (assuntos === null || mistos === null) return;
        try {
          // Passa pelo mesmo validador do backup, para nunca entrar dado quebrado na tela.
          const dados: Dados = lerBackup(JSON.stringify({ assuntos, mistos }));
          aoMudar(dados);
        } catch (e) {
          aoErrar(e instanceof Error ? e : new Error(String(e)));
        }
      };
      const erro = (e: Error) => aoErrar(new Error(`Não foi possível ler seus dados: ${e.message}`));
      const p1 = onSnapshot(
        colAssuntos,
        (snap) => {
          assuntos = snap.docs.map((d) => d.data() as Assunto);
          emitir();
        },
        erro,
      );
      const p2 = onSnapshot(
        colMistos,
        (snap) => {
          mistos = snap.docs.map((d) => d.data() as Misto);
          emitir();
        },
        erro,
      );
      return () => {
        p1();
        p2();
      };
    },

    async aplicar(mudancas: readonly Mudanca[]) {
      const promessas: Promise<void>[] = [];
      for (let i = 0; i < mudancas.length; i += TAMANHO_LOTE) {
        const lote = writeBatch(banco);
        for (const m of mudancas.slice(i, i + TAMANHO_LOTE)) {
          const ref = doc(m.colecao === 'assuntos' ? colAssuntos : colMistos, idDoc(m.id));
          if (m.valor) lote.set(ref, limpar(m.valor));
          else lote.delete(ref);
        }
        // Não esperamos um lote para montar o próximo: offline, a promessa só
        // termina quando a internet volta, mas a tela já foi atualizada.
        promessas.push(lote.commit());
      }
      await Promise.all(promessas);
    },
  };
}
