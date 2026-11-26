/**
 * Gera os ícones PNG do app (placa verde com uma estrada em perspectiva).
 * Não usa nenhuma biblioteca: desenha pixel a pixel e grava o PNG com o zlib do Node.
 *
 * Uso: node scripts/gerar-icones.mjs
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const VERDE = [11, 107, 58];
const BRANCO = [255, 255, 255];
const ASFALTO = [42, 45, 49];
const AMARELO = [245, 196, 0];

// ----- PNG -----
const tabelaCrc = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = tabelaCrc[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bloco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii');
  const tam = Buffer.alloc(4);
  tam.writeUInt32BE(dados.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, dados])));
  return Buffer.concat([tam, t, dados, crc]);
}
function png(largura, altura, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  const linhas = Buffer.alloc((largura * 4 + 1) * altura);
  for (let y = 0; y < altura; y++) {
    linhas[y * (largura * 4 + 1)] = 0;
    rgba.copy(linhas, y * (largura * 4 + 1) + 1, y * largura * 4, (y + 1) * largura * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', ihdr),
    bloco('IDAT', deflateSync(linhas, { level: 9 })),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

// ----- Desenho (coordenadas de 0 a 1) -----
function dentroRetanguloArredondado(x, y, margem, raio) {
  const min = margem;
  const max = 1 - margem;
  if (x < min || x > max || y < min || y > max) return false;
  const cx = Math.min(Math.max(x, min + raio), max - raio);
  const cy = Math.min(Math.max(y, min + raio), max - raio);
  return (x - cx) ** 2 + (y - cy) ** 2 <= raio ** 2;
}

function corDoPonto(x, y, { comMoldura, escala }) {
  // Tudo é desenhado em torno do centro, encolhido por `escala` (o ícone maskable precisa de folga).
  const u = 0.5 + (x - 0.5) / escala;
  const v = 0.5 + (y - 0.5) / escala;
  let cor = VERDE;
  if (comMoldura) {
    const borda = dentroRetanguloArredondado(u, v, 0.09, 0.12) && !dentroRetanguloArredondado(u, v, 0.125, 0.085);
    if (borda) return BRANCO;
  }
  // Estrada em perspectiva: estreita no horizonte (topo) e larga embaixo.
  const topo = 0.26;
  const base = 0.875;
  if (v >= topo && v <= base) {
    const t = (v - topo) / (base - topo);
    const meia = 0.045 + t * 0.275;
    const dx = Math.abs(u - 0.5);
    if (dx <= meia) {
      cor = ASFALTO;
      const acostamento = 0.012 + t * 0.02;
      if (dx >= meia - acostamento) return BRANCO;
      const meiaFaixa = 0.006 + t * 0.016;
      const traco = [
        [0.3, 0.36],
        [0.42, 0.51],
        [0.58, 0.7],
        [0.77, 0.875],
      ].some(([a, b]) => v >= a && v <= b);
      if (traco && dx <= meiaFaixa) return AMARELO;
    }
  }
  return cor;
}

function desenhar(tamanho, opcoes) {
  const amostras = 4; // 4x4 amostras por pixel para suavizar as bordas
  const rgba = Buffer.alloc(tamanho * tamanho * 4);
  for (let py = 0; py < tamanho; py++) {
    for (let px = 0; px < tamanho; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < amostras; sy++) {
        for (let sx = 0; sx < amostras; sx++) {
          const c = corDoPonto((px + (sx + 0.5) / amostras) / tamanho, (py + (sy + 0.5) / amostras) / tamanho, opcoes);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const n = amostras * amostras;
      const i = (py * tamanho + px) * 4;
      rgba[i] = Math.round(r / n);
      rgba[i + 1] = Math.round(g / n);
      rgba[i + 2] = Math.round(b / n);
      rgba[i + 3] = 255;
    }
  }
  return png(tamanho, tamanho, rgba);
}

mkdirSync('public/icones', { recursive: true });
const saidas = [
  ['icone-192.png', 192, { comMoldura: true, escala: 1 }],
  ['icone-512.png', 512, { comMoldura: true, escala: 1 }],
  ['icone-maskable-512.png', 512, { comMoldura: false, escala: 0.78 }],
  ['apple-touch-icon.png', 180, { comMoldura: true, escala: 1 }],
];
for (const [nome, tamanho, opcoes] of saidas) {
  writeFileSync(`public/icones/${nome}`, desenhar(tamanho, opcoes));
  console.log(`public/icones/${nome}`);
}
