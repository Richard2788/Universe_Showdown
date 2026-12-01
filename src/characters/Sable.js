/**
 * Sable — dados de animação da personagem (adversária da fase 3 da campanha).
 *
 * Arte: as spritesheets TRANSPARENTES fornecidas pelo autor são importadas
 * COMO ESTÃO por scripts/import-sable.ps1 — uma folha por estado, sem
 * recorte, sem reescala e sem edição de pixels. O `meta.json` da fonte define
 * a grade de cada folha (`frames`, `frame_w`, `frame_h`), que é declarada
 * aqui por estado (`frameWidth`/`frameHeight`/`columns`). As células NÃO são
 * todas do mesmo tamanho: cada estado tem a sua.
 *
 * Pivôs: `anchorX` é o eixo do CORPO em pixels da fonte (pés/tronco
 * plantados), constante por estado para o corpo não deslizar entre frames.
 * O `SpriteAnimator` desenha com `-anchorX` e o renderer espelha em torno
 * dele; a base da célula (`frameHeight`) é a linha do chão — inclusive no
 * pulo, em que a elevação desenhada na folha se soma ao `f.y` da física.
 *
 * Escala: a arte vem no tamanho nativo (conteúdo de pé do idle = 168 px). O
 * kit aplica `SABLE_SPRITE_SCALE = 96 / 168` no desenho para manter a paridade
 * com o Plasmo (conteúdo de pé ≈ 96 px ⇒ ~105 px com o 1,1 do renderer).
 *
 * Timings dos ataques sincronizados com ATTACKS em src/fighters/Fighter.js:
 *   - frameTime = duração do golpe / nº de frames;
 *   - activeFrom/activeTo = floor(activeStart|activeEnd / frameTime),
 *     limitado aos frames — mesma fórmula do Plasmo.
 *
 * Estados sem arte própria na fonte: `kick` reutiliza a sheet do
 * heavyAttack (substituição explícita, como run→walk no Plasmo).
 * Folhas importadas mas ainda não solicitadas pelo runtime: `rise`
 * (levantando) e `walkBack` (andar para trás) — ficam prontas para quando o
 * Fighter passar a pedir esses estados.
 */

/** Conteúdo de pé do idle na fonte (8..175) e escala global de paridade. */
const IDLE_CONTENT_HEIGHT = 168;
export const SABLE_SPRITE_SCALE = 96 / IDLE_CONTENT_HEIGHT;

// Arte do soco forte (também usada pelo kick, que não tem folha própria).
const HEAVY_ART = {
  image: 'heavyAttack.png',
  row: 0, col: 0,
  frames: 4, columns: 4,
  frameWidth: 203, frameHeight: 206,
  anchorX: 66, // corpo entre os pés plantados e o tronco
  loop: false,
  activeFrom: 1, activeTo: 2,
};

export const SABLE_DATA = {
  // Defaults só para estados sem célula declarada; todos declaram a sua.
  meta: { frameWidth: 88, frameHeight: 176, pivotX: 41, pivotY: 176 },
  states: {
    // 88 × 176 — respiração parada; corpo no eixo 41.
    idle: {
      image: 'idle.png', row: 0, col: 0,
      frames: 6, columns: 6,
      frameWidth: 88, frameHeight: 176,
      anchorX: 41,
      fps: 8, loop: true,
    },
    // 100 × 172 — passada para frente; corpo no eixo 48,6.
    walk: {
      image: 'walk.png', row: 0, col: 0,
      frames: 7, columns: 7,
      frameWidth: 100, frameHeight: 172,
      anchorX: 48.6,
      fps: 10, loop: true,
    },
    // 142 × 157 — inclinação da corrida; eixo no tronco (72), pés atrás.
    run: {
      image: 'run.png', row: 0, col: 0,
      frames: 5, columns: 5,
      frameWidth: 142, frameHeight: 157,
      anchorX: 72,
      fps: 14, loop: true,
    },
    // 102 × 184 — voo: 4 frames × 0,2 s = 0,8 s = tempo de ar medido da
    // física (impulso vy 620 → ~48 passos de 60 Hz). O 5º frame (pousou)
    // fica segurado no chão pelo landingTimer (0,2 s).
    // A folha desenha o corpo subindo dentro da célula (margem vazia abaixo
    // dos pés: 0, 26, 61, 22 e 0 px), o que somaria à elevação do f.y. O
    // frameOffsetsY desce cada frame por essa margem: os pés seguem SÓ a
    // física e a pose (pernas recolhidas) continua a da arte.
    jump: {
      image: 'jump.png', row: 0, col: 0,
      frames: 5, columns: 5,
      frameWidth: 102, frameHeight: 184,
      anchorX: 50,
      frameTime: 0.2, loop: false,
      frameOffsetsY: [0, 26, 61, 22, 0],
    },
    // 80 × 99 — desce uma vez e trava na pose mais funda (loop false).
    crouch: {
      image: 'crouch.png', row: 0, col: 0,
      frames: 3, columns: 3,
      frameWidth: 80, frameHeight: 99,
      anchorX: 35,
      fps: 8, loop: false,
    },
    // 149 × 198 — guarda + aura elétrica; eixo dos pés plantados (68,6).
    block: {
      image: 'block.png', row: 0, col: 0,
      frames: 4, columns: 4,
      frameWidth: 149, frameHeight: 198,
      anchorX: 68.6,
      fps: 6, loop: false,
    },
    // 154 × 183 — 6 frames em 0,3 s (fps 20) = mesma duração de hitstun.
    hit: {
      image: 'hit.png', row: 0, col: 0,
      frames: 6, columns: 6,
      frameWidth: 154, frameHeight: 183,
      anchorX: 70,
      fps: 20, loop: false,
    },
    // 127 × 145 — jab rápido (0,28 s em 2 frames).
    lightAttack: {
      image: 'lightAttack.png', row: 0, col: 0,
      frames: 2, columns: 2,
      frameWidth: 127, frameHeight: 145,
      anchorX: 54,
      frameTime: 0.14, loop: false,
      activeFrom: 1, activeTo: 1,
    },
    // 202 × 194 — a célula é larga pelo braço estendido; o corpo fica em 64,5
    // (não no centro da célula). Janela ativa no frame 2.
    mediumAttack: {
      image: 'mediumAttack.png', row: 0, col: 0,
      frames: 4, columns: 4,
      frameWidth: 202, frameHeight: 194,
      anchorX: 64.5,
      frameTime: 0.12, loop: false,
      activeFrom: 2, activeTo: 2,
    },
    // 203 × 206 — arremesso + esmagamento; janela ativa nos frames 1–2.
    heavyAttack: {
      ...HEAVY_ART,
      frameTime: 0.18,
    },
    // Substituição explícita: a fonte não tem chute — usa a sheet do
    // heavyAttack com o timing do kick de ATTACKS.
    kick: {
      ...HEAVY_ART,
      frameTime: 0.13,
    },
    // 82 × 162 — subida (3 poses). Arte pronta; o Fighter ainda não pede
    // 'rise' (o levantar é coberto pela janela WS + idle).
    rise: {
      image: 'rise.png', row: 0, col: 0,
      frames: 3, columns: 3,
      frameWidth: 82, frameHeight: 162,
      anchorX: 39.6,
      frameTime: 0.05, loop: false,
    },
    // 121 × 146 — passada para trás (4 poses). Arte pronta; o runtime ainda
    // anda para trás com o walk espelhado.
    walkBack: {
      image: 'walkBack.png', row: 0, col: 0,
      frames: 4, columns: 4,
      frameWidth: 121, frameHeight: 146,
      anchorX: 47,
      fps: 8, loop: true,
    },
  },
};

/**
 * Tempo de ar do kit: 4 frames no ar (0,8 s = voo medido da física com
 * impulso vy 620) + 1 frame de pouso segurado no chão (0,2 s).
 * Consumido pelo Fighter no landingTimer.
 */
export const SABLE_JUMP_ANIM = { frames: 5, frameTime: 0.2, airFrames: 4 };

/**
 * Reação de block: MESMA duração do kit padrão (8 × 1/6 = 4 × 1/3 ≈ 1,33 s)
 * para o tempo de recuperação visual não mudar entre personagens.
 */
export const SABLE_BLOCK_ANIM = { frames: 4, frameTime: 1 / 3 };
