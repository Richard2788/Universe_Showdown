/**
 * Plantsfleshx — dados de animação do lutador (adversário da fase 4 da campanha).
 *
 * Arte: as spritesheets TRANSPARENTES fornecidas pelo autor são importadas
 * COMO ESTÃO por scripts/import-plantsfleshx.ps1 — uma folha por movimento,
 * sem recorte, sem reescala e sem edição de pixels. A fonte não tem
 * meta.json: a grade de cada folha foi medida por projeção alfa e é
 * declarada aqui por estado (`frameWidth`/`frameHeight`/`columns`/`rows`).
 * As células NÃO são todas do mesmo tamanho.
 *
 * Pivôs:
 *   - `anchorX` = eixo do CORPO em pixels da fonte (mediana do centro dos
 *     pés nas poses do estado), constante por estado para o corpo não
 *     deslizar entre frames. O `SpriteAnimator` desenha com `-anchorX` e o
 *     renderer espelha em torno dele.
 *   - `groundOffset` = margem vazia abaixo dos pés dentro da célula. A arte
 *     não está colada na base da célula; esse valor desloca o desenho para
 *     baixo para os pés caírem exatamente na linha do chão.
 *
 * Escala: a fonte é bem maior que o Plasmo (conteúdo de pé do walk ≈ 343 px).
 * O kit aplica `PLANT_SPRITE_SCALE = 0.30` no desenho, deixando o conteúdo de
 * pé em ~113 px no mundo (343 × 1,1 × 0,30), compatível com o oponente da
 * fase 4 — um pouco maior que a Sable.
 *
 * Alcance: Plantsfleshx é o lutador de MÉDIO ALCANCE. `PLANT_ATTACKS` mantém
 * dano, duração, janela ativa, altura e knockback do kit padrão e amplia
 * somente o `reach` (a extensão real dos braços/garras na arte). Assim o
 * balanceamento de dano/tempo não muda; muda a distância em que ele ameaça.
 *
 * Estados sem arte própria na fonte:
 *   - `idle` usa o primeiro frame do walk (pose neutra) — a fonte não tem
 *     folha parada;
 *   - `run` reutiliza o walk com fps maior (mesma substituição do Plasmo);
 *   - `kick` reutiliza a folha do mediumAttack (não há chute na fonte).
 */

import { ATTACKS } from '../fighters/Fighter.js';

/** Conteúdo de pé do walk na fonte (hMed ≈ 343 px) e alvo no mundo. */
const WALK_CONTENT_HEIGHT = 343;
const TARGET_WORLD_HEIGHT = 113;
export const PLANT_SPRITE_SCALE = TARGET_WORLD_HEIGHT / (WALK_CONTENT_HEIGHT * 1.1);

/**
 * Alcance de médio alcance: só `reach` muda em relação a ATTACKS.
 * O dano/timing continuam os mesmos para não alterar o balanceamento.
 */
export const PLANT_ATTACKS = Object.freeze({
  lightAttack: { ...ATTACKS.lightAttack, reach: 96 },
  mediumAttack: { ...ATTACKS.mediumAttack, reach: 118 },
  heavyAttack: { ...ATTACKS.heavyAttack, reach: 132 },
  kick: { ...ATTACKS.kick, reach: 104 },
});

// Células compartilhadas pelas folhas 4×3 (1536 × 1024).
const CELL_4X3 = { frameWidth: 384, frameHeight: 1024 / 3, columns: 4, rows: 3 };

// Arte do ataque médio, também usada pelo kick (que não tem folha própria).
const MEDIUM_ART = {
  image: 'mediumAttack.png',
  row: 0, col: 0,
  ...CELL_4X3,
  frames: 12,
  anchorX: 229,
  groundOffset: 32,
  loop: false,
};

export const PLANT_DATA = {
  // Defaults só para estados sem célula declarada; todos declaram a sua.
  // `artFacing: -1` = a arte nativa olha para a ESQUERDA (Plasmo/Sable olham
  // para a direita). O SpriteAnimator multiplica `face` por esse valor para o
  // personagem encarar o oponente sem espelhar errado.
  meta: {
    frameWidth: 384, frameHeight: 1024 / 3, pivotX: 192, pivotY: 1024 / 3,
    artFacing: -1,
  },
  states: {
    // Walk, frame 0: pose neutra (a fonte não tem folha de idle).
    idle: {
      image: 'walk.png', row: 0, col: 0,
      frames: 1, columns: 3, rows: 3,
      frameWidth: 1448 / 3, frameHeight: 362,
      anchorX: 264.3, groundOffset: 19,
      fps: 4, loop: true,
    },
    // 9 poses de passada; corpo no eixo 264,3.
    walk: {
      image: 'walk.png', row: 0, col: 0,
      frames: 9, columns: 3, rows: 3,
      frameWidth: 1448 / 3, frameHeight: 362,
      anchorX: 264.3, groundOffset: 19,
      fps: 10, loop: true,
    },
    // Mesma folha do walk, mais rápida (não há folha de corrida na fonte).
    run: {
      image: 'walk.png', row: 0, col: 0,
      frames: 9, columns: 3, rows: 3,
      frameWidth: 1448 / 3, frameHeight: 362,
      anchorX: 264.3, groundOffset: 19,
      fps: 14, loop: true,
    },
    // 12 poses: 8 no ar (0,824 s ≈ voo medido da física) + 4 de pouso.
    jump: {
      image: 'jump.png', row: 0, col: 0,
      ...CELL_4X3,
      frames: 12,
      anchorX: 250, groundOffset: 11,
      frameTime: 0.103, loop: false,
    },
    // 6 poses de agachamento; trava na mais funda (loop false).
    crouch: {
      image: 'crouch.png', row: 0, col: 0,
      frames: 6, columns: 3, rows: 2,
      frameWidth: 512, frameHeight: 512,
      anchorX: 287, groundOffset: 54,
      fps: 8, loop: false,
    },
    // 10 poses de guarda; mesma duração da reação padrão (ver PLANT_BLOCK_ANIM).
    block: {
      image: 'block.png', row: 0, col: 0,
      frames: 10, columns: 5, rows: 2,
      frameWidth: 1536 / 5, frameHeight: 512,
      anchorX: 181.5, groundOffset: 54,
      frameTime: 2 / 15, loop: false,
    },
    // 9 poses em 0,3 s (30 fps) = mesma duração do hitstun.
    hit: {
      image: 'hit.png', row: 0, col: 0,
      frames: 9, columns: 3, rows: 3,
      frameWidth: 512, frameHeight: 1024 / 3,
      anchorX: 280.2, groundOffset: 6,
      fps: 30, loop: false,
    },
    // Jab rápido: 12 frames em 0,28 s; janela ativa 6–9 (0,14–0,22 s).
    lightAttack: {
      image: 'lightAttack.png', row: 0, col: 0,
      ...CELL_4X3,
      frames: 12,
      anchorX: 234, groundOffset: 25,
      frameTime: 0.28 / 12, loop: false,
      activeFrom: 6, activeTo: 9,
    },
    // Mordida/golpe médio: 12 frames em 0,48 s; janela ativa 6–8.
    mediumAttack: {
      ...MEDIUM_ART,
      frameTime: 0.48 / 12,
      activeFrom: 6, activeTo: 8,
    },
    // Investida pesada: 12 frames em 0,72 s; janela ativa 5–8.
    heavyAttack: {
      image: 'heavyAttack.png', row: 0, col: 0,
      ...CELL_4X3,
      frames: 12,
      anchorX: 235.2, groundOffset: 24,
      frameTime: 0.72 / 12, loop: false,
      activeFrom: 5, activeTo: 8,
    },
    // Substituição explícita: a fonte não tem chute — usa a arte do médio
    // com o timing do kick de ATTACKS (janela ativa 3–8).
    kick: {
      ...MEDIUM_ART,
      frameTime: 0.52 / 12,
      activeFrom: 3, activeTo: 8,
    },
  },
};

/**
 * Tempo de ar do kit: 8 frames no ar a 0,103 s = 0,824 s, que cobre o voo
 * real da física (impulso vy 620 / g 1500 ≈ 0,827 s). Os 4 frames restantes
 * são a recuperação de pouso no chão.
 */
export const PLANT_JUMP_ANIM = { frames: 12, frameTime: 0.103, airFrames: 8 };

/**
 * Reação de block: MESMA duração do kit padrão (10 × 2/15 = 8 × 1/6 ≈ 1,33 s)
 * para o tempo de recuperação visual não mudar entre personagens.
 */
export const PLANT_BLOCK_ANIM = { frames: 10, frameTime: 2 / 15 };
