/**
 * roster.js — registro de personagens com arte/kit próprios.
 *
 * Cada entrada ("kit") reúne TUDO que identifica um personagem no runtime:
 *   - data     → dados de animação (PLASMO_DATA / SABLE_DATA, formato
 *                idêntico ao de src/characters/animations.js);
 *   - folder   → subpasta em public/assets/characters/ (uma atlas por estado);
 *   - cacheBust→ query string de cache por PERSONAGEM (troque ao re-exportar
 *                a arte de um kit sem afetar os outros);
 *   - attacks  → kit de golpes consumido pelo Fighter e pela CPU;
 *   - jumpAnim/blockAnim → timings das animações especiais do kit;
 *   - renderScale/hurtbox → físico visual;
 *   - spriteScale → escala opcional SÓ do desenho (arte em tamanho nativo,
 *     ex.: Sable), sem encolher sombra/rótulo/efeitos baseados em renderScale;
 *   - label    → rótulo desenhado no canvas (não confundir com o HUD, que
 *                continua PLAYER 01/CPU por contrato de teste).
 *
 * Plasmo é o Player 01; Sable é a adversária da fase 3; Plantsfleshx é o
 * adversário de médio alcance da fase 4. Todos passam pelo mesmo pipeline,
 * para que a troca de personagem não recrie o lutador.
 */
import { ATTACKS, JUMP_ANIM, BLOCK_ANIM } from '../fighters/Fighter.js';
import { PLASMO_DATA } from './Plasmo.js';
import {
  SABLE_DATA, SABLE_JUMP_ANIM, SABLE_BLOCK_ANIM, SABLE_SPRITE_SCALE,
} from './Sable.js';
import {
  PLANT_DATA, PLANT_ATTACKS, PLANT_JUMP_ANIM, PLANT_BLOCK_ANIM, PLANT_SPRITE_SCALE,
} from './Plantsfleshx.js';

export const ROSTER = {
  plasmo: {
    id: 'plasmo',
    label: 'PLASMO',
    color: '#51e3e8',
    data: PLASMO_DATA,
    folder: 'plasmo',
    cacheBust: '?v=20261123-block-hit',
    attacks: ATTACKS,
    jumpAnim: JUMP_ANIM,
    blockAnim: BLOCK_ANIM,
    renderScale: 1,
    hurtbox: { halfWidth: 48, height: 100 },
  },
  sable: {
    id: 'sable',
    label: 'SABLE',
    color: '#f0c75e',
    data: SABLE_DATA,
    folder: 'sable',
    cacheBust: '?v=20261130-sable-raw',
    attacks: ATTACKS,
    jumpAnim: SABLE_JUMP_ANIM,
    blockAnim: SABLE_BLOCK_ANIM,
    // A arte é usada no tamanho NATIVO (import-sable.ps1 não redimensiona):
    // spriteScale global deixa o conteúdo de pé em ~96 px, como o Plasmo.
    renderScale: 1,
    spriteScale: SABLE_SPRITE_SCALE,
    // Meia-largura 42 (mais estreita que as 48 do Plasmo) e altura visual
    // ~105 px (96 × 1,1) — valores do plano da Sable; a altura só posiciona
    // rótulo/debug, o combate usa meia-largura.
    hurtbox: { halfWidth: 42, height: 105 },
  },
  plantsfleshx: {
    id: 'plantsfleshx',
    label: 'PLANTSFLESHX',
    color: '#7ee081',
    data: PLANT_DATA,
    folder: 'plantsfleshx',
    cacheBust: '?v=20261130-plantsfleshx-raw',
    // Médio alcance: só o reach muda em relação a ATTACKS (ver PLANT_ATTACKS).
    attacks: PLANT_ATTACKS,
    jumpAnim: PLANT_JUMP_ANIM,
    blockAnim: PLANT_BLOCK_ANIM,
    // A arte é usada no tamanho NATIVO; a escala global deixa o conteúdo de
    // pé em ~113 px no mundo — o oponente mais imponente antes do chefe.
    renderScale: 1.1,
    spriteScale: PLANT_SPRITE_SCALE,
    // Alvo mais largo (52) que Plasmo/Sable: corpo volumoso, alcançado com
    // mais facilidade; o alcance maior dos golpes é o contrapeso.
    hurtbox: { halfWidth: 52, height: 125 },
  },
};

/** Busca um kit pelo id ('plasmo' | 'sable' | 'plantsfleshx' | ...); null se não existir. */
export function getKit(id) {
  return ROSTER[id] ?? null;
}
