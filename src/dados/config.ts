/**
 * Configuração do Firebase, lida do arquivo `.env` na raiz do projeto.
 *
 * Esses valores NÃO são segredos: todo app web do Firebase os envia para o
 * navegador de qualquer visitante. Quem protege seus dados são as regras de
 * segurança do Firestore (arquivo `firestore.rules`), que só deixam cada conta
 * ler e gravar os próprios dados.
 *
 * Se as variáveis estiverem vazias, o app funciona no modo local (só neste navegador).
 */

export interface ConfigFirebase {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

const env = import.meta.env;

export const configFirebase: ConfigFirebase = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
  appId: env.VITE_FIREBASE_APP_ID ?? '',
};

export const firebaseConfigurado = Object.values(configFirebase).every((v) => v.trim() !== '');
