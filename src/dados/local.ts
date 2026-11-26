/**
 * Armazenamento só neste navegador, usado quando o Firebase não está configurado.
 * Os dados ficam no localStorage (cabem com folga: anos de revisões ocupam poucas
 * centenas de KB). Outras abas abertas são avisadas pelo evento "storage".
 */

import { lerBackup, type Dados } from '../regras';
import { aplicarEmMemoria, DADOS_VAZIOS, type Mudanca, type Repositorio } from './repositorio';

const CHAVE = 'painel-revisoes:dados';

function ler(armazenamento: Storage): Dados {
  const bruto = armazenamento.getItem(CHAVE);
  if (!bruto) return DADOS_VAZIOS;
  return lerBackup(bruto);
}

export function criarRepositorioLocal(armazenamento: Storage = localStorage): Repositorio {
  const ouvintes = new Set<(d: Dados) => void>();

  return {
    tipo: 'local',

    assinar(aoMudar, aoErrar) {
      ouvintes.add(aoMudar);
      try {
        aoMudar(ler(armazenamento));
      } catch (e) {
        aoErrar(e instanceof Error ? e : new Error(String(e)));
      }
      const aoMudarOutraAba = (ev: StorageEvent) => {
        if (ev.key !== CHAVE) return;
        try {
          aoMudar(ler(armazenamento));
        } catch (e) {
          aoErrar(e instanceof Error ? e : new Error(String(e)));
        }
      };
      globalThis.addEventListener?.('storage', aoMudarOutraAba);
      return () => {
        ouvintes.delete(aoMudar);
        globalThis.removeEventListener?.('storage', aoMudarOutraAba);
      };
    },

    async aplicar(mudancas: readonly Mudanca[]) {
      const novo = aplicarEmMemoria(ler(armazenamento), mudancas);
      armazenamento.setItem(CHAVE, JSON.stringify(novo));
      ouvintes.forEach((f) => f(novo));
    },
  };
}
