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
 * Hitbox: os golpes fraco/médio/forte têm caixas desenhadas sobre a própria
 * arte (marcação verde nas folhas de referência). Cada golpe declara um
 * retângulo por frame em `hitboxFrames` — a caixa acompanha o membro que
 * ataca (garra, cabeça, investida) em vez de usar um alcance fixo. As caixas
 * são convertidas dos pixels da fonte para o mundo pela mesma escala do
 * desenho (`PLANT_WORLD_SCALE`) e a janela ativa é a dos frames marcados.
 * `reach` continua preenchido com a maior borda dianteira para a CPU e para o
 * fallback do debug; dano, duração, altura e knockback seguem os de ATTACKS.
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

// Células compartilhadas pelas folhas 4×3 (1536 × 1024).
const CELL_4X3 = { frameWidth: 384, frameHeight: 1024 / 3, columns: 4, rows: 3 };
const ATTACK_FRAMES = 12;

// Escala total do desenho: `CanvasRenderer` aplica 1,1 × `spriteScale`.
const PLANT_WORLD_SCALE = 1.1 * PLANT_SPRITE_SCALE;

/**
 * Caixas de acerto desenhadas em verde nas folhas de referência (pixels da
 * célula, 0-based): [x0, y0, x1, y1]. O corpo está em `anchorX` e a arte olha
 * para a esquerda, então a borda dianteira é `anchorX - x0`.
 *
 * Só os frames marcados têm caixa. Os valores foram medidos nas folhas
 * `lightAttack_fix.png`, `mediumAttack_fix.png` e `heavyAttack_fix.png`.
 */
const LIGHT_HITBOXES = Object.freeze({
  4: [39, 107, 191, 241],
  5: [19, 119, 190, 251],
  6: [35, 117, 225, 233],
});
const MEDIUM_HITBOXES = Object.freeze({
  4: [17, 155, 107, 249],
  5: [27, 177, 139, 266],
  6: [24, 138, 137, 249],
  7: [14, 144, 148, 253],
});
const HEAVY_HITBOXES = Object.freeze({
  5: [35, 110, 149, 239],
  6: [69, 53, 185, 209],
  7: [81, 96, 184, 264],
});

/**
 * Converte a caixa da fonte para o mundo: `near`/`far` são as distâncias
 * horizontais a partir do centro do corpo (positivas para frente) e
 * `bottom`/`top` são alturas acima do chão. A conversão usa a mesma escala do
 * desenho, inclusive o `groundOffset` da folha.
 */
function plantHitbox(anchorX, groundOffset, [x0, y0, x1, y1]) {
  return Object.freeze({
    near: (anchorX - x1) * PLANT_WORLD_SCALE,
    far: (anchorX - x0) * PLANT_WORLD_SCALE,
    bottom: (CELL_4X3.frameHeight - groundOffset - y1) * PLANT_WORLD_SCALE,
    top: (CELL_4X3.frameHeight - groundOffset - y0) * PLANT_WORLD_SCALE,
  });
}

/** Array de 12 frames (índice da animação) com a caixa ativa ou null. */
function plantHitboxFrames(anchorX, groundOffset, boxes) {
  const frames = new Array(ATTACK_FRAMES).fill(null);
  for (const [index, rect] of Object.entries(boxes)) {
    frames[Number(index)] = plantHitbox(anchorX, groundOffset, rect);
  }
  return Object.freeze(frames);
}

/** Maior borda dianteira das caixas — usada como `reach` (CPU/debug). */
function plantReach(frames) {
  const far = frames.reduce((max, box) => (box ? Math.max(max, box.far) : max), 0);
  return Math.round(far * 100) / 100;
}

/** Janela ativa contínua de `from` a `to` (frames inclusivos da animação). */
function frameWindow(duration, from, to) {
  const frameTime = duration / ATTACK_FRAMES;
  return {
    activeStart: from * frameTime,
    activeEnd: (to + 1) * frameTime - 1e-9,
  };
}

const LIGHT_BOXES = plantHitboxFrames(234, 25, LIGHT_HITBOXES);
const MEDIUM_BOXES = plantHitboxFrames(229, 32, MEDIUM_HITBOXES);
const HEAVY_BOXES = plantHitboxFrames(235.2, 24, HEAVY_HITBOXES);

/**
 * Golpes do Plantsfleshx. Fraco/médio/forte usam as caixas por frame das
 * folhas corrigidas; dano, altura, blockstun, chip e knockback continuam os
 * de ATTACKS. O chute (arte do médio) segue com o alcance simples.
 */
export const PLANT_ATTACKS = Object.freeze({
  lightAttack: {
    ...ATTACKS.lightAttack,
    ...frameWindow(ATTACKS.lightAttack.duration, 4, 6),
    reach: plantReach(LIGHT_BOXES),
    hitboxFrameTime: ATTACKS.lightAttack.duration / ATTACK_FRAMES,
    hitboxFrames: LIGHT_BOXES,
  },
  mediumAttack: {
    ...ATTACKS.mediumAttack,
    ...frameWindow(ATTACKS.mediumAttack.duration, 4, 7),
    reach: plantReach(MEDIUM_BOXES),
    hitboxFrameTime: ATTACKS.mediumAttack.duration / ATTACK_FRAMES,
    hitboxFrames: MEDIUM_BOXES,
  },
  heavyAttack: {
    ...ATTACKS.heavyAttack,
    ...frameWindow(ATTACKS.heavyAttack.duration, 5, 7),
    reach: plantReach(HEAVY_BOXES),
    hitboxFrameTime: ATTACKS.heavyAttack.duration / ATTACK_FRAMES,
    hitboxFrames: HEAVY_BOXES,
  },
  kick: { ...ATTACKS.kick, reach: 104 },
});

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
    // Jab rápido: 12 frames em 0,28 s; caixa nos frames 4–6 (0,093–0,163 s).
    lightAttack: {
      image: 'lightAttack.png', row: 0, col: 0,
      ...CELL_4X3,
      frames: 12,
      anchorX: 234, groundOffset: 25,
      frameTime: 0.28 / 12, loop: false,
      activeFrom: 4, activeTo: 6,
    },
    // Mordida/golpe médio: 12 frames em 0,48 s; caixa nos frames 4–7.
    mediumAttack: {
      ...MEDIUM_ART,
      frameTime: 0.48 / 12,
      activeFrom: 4, activeTo: 7,
    },
    // Investida pesada: 12 frames em 0,72 s; caixa nos frames 5–7.
    heavyAttack: {
      image: 'heavyAttack.png', row: 0, col: 0,
      ...CELL_4X3,
      frames: 12,
      anchorX: 235.2, groundOffset: 24,
      frameTime: 0.72 / 12, loop: false,
      activeFrom: 5, activeTo: 7,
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
