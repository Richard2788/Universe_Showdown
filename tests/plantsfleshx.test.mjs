/**
 * Plantsfleshx — kit, arte importada e sincronia (adversário da fase 4).
 *
 * Contrato da arte (2026-11-30): as spritesheets transparentes prontas do
 * autor são usadas COMO ESTÃO — uma folha por movimento, sem recorte/reescala
 * de pixels. A fonte não tem meta.json: a grade (colunas × linhas) foi medida
 * por projeção alfa e é declarada por estado. Cada estado tem a própria
 * célula, um `anchorX` de corpo e um `groundOffset` para os pés caírem na
 * linha do chão. `PLANT_ATTACKS` usa as caixas de acerto por frame desenhadas
 * nas folhas `*_fix.png` (alcance/janela ativa vêm delas); dano, duração,
 * altura e knockback continuam os de ATTACKS.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PHASES } from '../src/config/match.js';
import { ROSTER } from '../src/characters/roster.js';
import { Fighter, ATTACKS, BLOCK_ANIM } from '../src/fighters/Fighter.js';
import {
  PLANT_SPRITE_SCALE, PLANT_ATTACKS, PLANT_JUMP_ANIM, PLANT_BLOCK_ANIM,
} from '../src/characters/Plantsfleshx.js';
import { SpriteAnimator } from '../src/rendering/SpriteAnimator.js';
import { CPUController } from '../src/ai/CPUController.js';
import { DT } from './helpers.mjs';

const kit = ROSTER.plantsfleshx;

/** Dimensões esperadas dos PNGs — exatamente as folhas nativas importadas. */
const SOURCE_PNG = {
  walk: [1448, 1086],
  block: [1536, 1024],
  crouch: [1536, 1024],
  hit: [1536, 1024],
  heavyAttack: [1536, 1024],
  jump: [1536, 1024],
  lightAttack: [1536, 1024],
  mediumAttack: [1536, 1024],
};

/** Lê o IHDR de um PNG: { width, height } — sem dependência externa. */
function pngSize(path) {
  const buf = readFileSync(path);
  assert.equal(buf.readUInt32BE(12), 0x49484452, `${path}: não é PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const assetPath = (image) =>
  fileURLToPath(new URL(`../public/assets/characters/${kit.folder}/${image}`, import.meta.url));

describe('Plantsfleshx — kit e campanha', () => {
  it('é o adversário da quarta fase', () => {
    assert.equal(PHASES[3].id, 'plantsfleshx');
    assert.equal(PHASES[3].character, 'plantsfleshx');
    assert.equal(PHASES[3].name, kit.label);
  });

  it('cada estado usado pelo Fighter tem PNG com a célula declarada', () => {
    const states = ['idle', 'walk', 'run', 'jump', 'crouch', 'block', 'hit',
      'lightAttack', 'mediumAttack', 'heavyAttack', 'kick'];
    for (const name of states) {
      const state = kit.data.states[name];
      assert.ok(state, `estado ${name} ausente de PLANT_DATA`);
      assert.ok(state.frameWidth > 0 && state.frameHeight > 0,
        `${name}: célula não declarada`);
      assert.ok(state.anchorX >= 0 && state.anchorX < state.frameWidth,
        `${name}: anchorX ${state.anchorX} fora da célula ${state.frameWidth}`);
      assert.ok(Number.isFinite(state.groundOffset)
        && state.groundOffset >= 0 && state.groundOffset < state.frameHeight,
      `${name}: groundOffset inválido`);
      if (name !== 'idle') {
        assert.equal(state.frames, state.columns * state.rows,
          `${name}: frames ≠ columns × rows`);
      }
      const path = assetPath(state.image);
      assert.ok(existsSync(path), `atlas ausente: ${state.image}`);
      const { width, height } = pngSize(path);
      assert.ok(Math.abs(width - state.columns * state.frameWidth) < 1e-6,
        `${state.image}: largura ${width} ≠ columns × frameWidth`);
      assert.ok(Math.abs(height - state.rows * state.frameHeight) < 1e-6,
        `${state.image}: altura ${height} ≠ rows × frameHeight`);
    }
  });

  it('as folhas são as nativas importadas, sem recorte/reescala', () => {
    for (const [name, expected] of Object.entries(SOURCE_PNG)) {
      const state = kit.data.states[name];
      assert.ok(state, `estado ${name} ausente de PLANT_DATA`);
      const png = pngSize(assetPath(state.image));
      assert.deepEqual([png.width, png.height], expected,
        `${state.image}: dimensões diferentes da folha de origem`);
    }
  });

  it('idle, run e kick têm substituições explícitas', () => {
    const { idle, walk, run, kick, mediumAttack } = kit.data.states;
    assert.equal(idle.image, walk.image, 'idle usa a pose neutra do walk');
    assert.equal(idle.frames, 1);
    assert.equal(run.image, walk.image, 'run reutiliza o walk');
    assert.ok(run.fps > walk.fps, 'run deve tocar mais rápido que o walk');
    assert.equal(kick.image, mediumAttack.image, 'kick reutiliza o mediumAttack');
    assert.equal(kick.frames, mediumAttack.frames);
    assert.equal(kick.frameWidth, mediumAttack.frameWidth);
    assert.equal(kick.anchorX, mediumAttack.anchorX, 'mesma arte ⇒ mesmo pivô');
    assert.ok(!existsSync(assetPath('kick.png')),
      'kick.png não deve existir: o kick reutiliza mediumAttack.png');
  });

  it('a escala do desenho deixa o conteúdo de pé em ~113 px no mundo', () => {
    assert.equal(kit.renderScale, 1.1);
    assert.equal(kit.spriteScale, PLANT_SPRITE_SCALE);
    const worldHeight = 343 * 1.1 * PLANT_SPRITE_SCALE;
    assert.ok(Math.abs(worldHeight - 113) < 1, `altura ${worldHeight} fora do alvo`);
  });

  it('fraco/médio/forte usam as caixas por frame das folhas corrigidas', () => {
    // Frames marcados em verde nas folhas *_fix.png (0-based).
    const expected = {
      lightAttack: { frames: [4, 5, 6], reach: 70.83 },
      mediumAttack: { frames: [4, 5, 6, 7], reach: 70.83 },
      heavyAttack: { frames: [5, 6, 7], reach: 65.96 },
    };
    for (const [name, contract] of Object.entries(expected)) {
      const own = PLANT_ATTACKS[name];
      const state = kit.data.states[name];
      assert.equal(own.hitboxFrames.length, state.frames,
        `${name}: hitboxFrames deve ter um índice por frame`);
      const active = [];
      for (let i = 0; i < own.hitboxFrames.length; i++) {
        const box = own.hitboxFrames[i];
        if (!box) continue;
        active.push(i);
        assert.ok(box.far > box.near, `${name}#${i}: caixa sem largura`);
        assert.ok(box.top > box.bottom, `${name}#${i}: caixa sem altura`);
      }
      assert.deepEqual(active, contract.frames, `${name}: frames de hitbox errados`);
      assert.equal(state.activeFrom, contract.frames[0],
        `${name}: activeFrom deve ser o primeiro frame com caixa`);
      assert.equal(state.activeTo, contract.frames.at(-1),
        `${name}: activeTo deve ser o último frame com caixa`);
      assert.ok(Math.abs(own.reach - contract.reach) < 0.01,
        `${name}: reach ${own.reach} ≠ maior borda dianteira ${contract.reach}`);
      // Só o alcance/janela mudam: dano e reação continuam os de ATTACKS.
      for (const key of ['duration', 'damage', 'maxTargetY', 'height',
        'blockstun', 'chip', 'knockback']) {
        assert.equal(own[key], ATTACKS[name][key], `${name}.${key} mudou`);
      }
    }
    // O chute não faz parte da correção: mantém o alcance simples do kit.
    assert.equal(PLANT_ATTACKS.kick.hitboxFrames, undefined);
    assert.equal(PLANT_ATTACKS.kick.reach, 104);
  });

  it('a caixa por frame decide o acerto real (não o reach do kit base)', () => {
    const attacks = PLANT_ATTACKS;
    const light = attacks.lightAttack;
    const far = light.hitboxFrames[5].far; // frame 5 é o de maior alcance
    const make = (x) => new Fighter(x, '#fff', 1, {
      attacks,
      hurtboxHalfWidth: kit.hurtbox.halfWidth,
      hurtboxHeight: kit.hurtbox.height,
    });
    const attackAt = (a, d) => {
      a.startAttack('lightAttack');
      a.attack.elapsed = 5 * light.hitboxFrameTime - 1e-6;
      a.update(DT, {}, d);
    };
    // Encostando 1 px na borda dianteira da caixa: acerta.
    const near = make(300);
    const hitTarget = make(300 + far + kit.hurtbox.halfWidth - 1);
    attackAt(near, hitTarget);
    assert.equal(hitTarget.health, 95);
    // 1 px além da caixa: erra (o reach antigo de 96 ainda acertaria).
    const miss = make(300);
    const farTarget = make(300 + far + kit.hurtbox.halfWidth + 1);
    attackAt(miss, farTarget);
    assert.equal(farTarget.health, 100);
  });
});

describe('Plantsfleshx — sincronia com PLANT_ATTACKS', () => {
  const ATTACK_STATES = ['lightAttack', 'mediumAttack', 'heavyAttack', 'kick'];

  it('frameTime × frames = duração do golpe e janela ativa no frame certo', () => {
    for (const name of ATTACK_STATES) {
      const state = kit.data.states[name];
      const atk = PLANT_ATTACKS[name];
      assert.ok(Math.abs(state.frameTime * state.frames - atk.duration) < 1e-9,
        `${name}: frameTime × frames ≠ duração`);
      const EPS = 1e-9;
      const from = Math.max(0, Math.floor(atk.activeStart / state.frameTime + EPS));
      const to = Math.max(0, Math.min(state.frames - 1,
        Math.ceil(atk.activeEnd / state.frameTime - EPS) - 1));
      assert.equal(state.activeFrom, from, `${name}: activeFrom fora da janela`);
      assert.equal(state.activeTo, to, `${name}: activeTo fora da janela`);
      assert.ok(state.activeFrom <= state.activeTo, `${name}: janela invertida`);
    }
  });

  it('pulo: o tempo de ar do kit cobre o voo REAL da física', () => {
    const f = new Fighter(100, '#fff', 1, {
      attacks: kit.attacks,
      jumpAnim: kit.jumpAnim,
      blockAnim: kit.blockAnim,
      hurtboxHalfWidth: kit.hurtbox.halfWidth,
      hurtboxHeight: kit.hurtbox.height,
      renderScale: kit.renderScale,
      spriteScale: kit.spriteScale,
    });
    const opp = new Fighter(300, '#fff', -1, {});
    f.update(DT, { jump: true }, opp);
    let airSteps = 0;
    let airborne = f.y !== 0;
    for (let i = 0; i < 400; i++) {
      if (airborne && f.y === 0) break; // pousou
      if (f.y !== 0) { airborne = true; airSteps++; }
      f.update(DT, {}, opp);
    }
    assert.ok(airborne && airSteps > 0, 'o impulso não tirou o lutador do chão');
    const airSeconds = airSteps * DT;
    assert.ok(
      Math.abs(PLANT_JUMP_ANIM.airFrames * PLANT_JUMP_ANIM.frameTime - airSeconds) < 0.03,
      `ar do kit (${(PLANT_JUMP_ANIM.airFrames * PLANT_JUMP_ANIM.frameTime).toFixed(3)} s) `
      + `≠ voo medido (${airSeconds.toFixed(3)} s)`,
    );
    assert.ok(PLANT_JUMP_ANIM.frames > PLANT_JUMP_ANIM.airFrames,
      'sem frame de pouso após o voo');
    assert.equal(PLANT_JUMP_ANIM.frames, kit.data.states.jump.frames,
      'frames do kit ≠ frames do estado jump');
  });

  it('block: reação com a MESMA duração do kit padrão', () => {
    const plant = PLANT_BLOCK_ANIM.frames * PLANT_BLOCK_ANIM.frameTime;
    const padrao = BLOCK_ANIM.frames * BLOCK_ANIM.frameTime;
    assert.ok(Math.abs(plant - padrao) < 1e-12,
      `reação do Plantsfleshx (${plant} s) ≠ reação padrão (${padrao} s)`);
    assert.equal(PLANT_BLOCK_ANIM.frames, kit.data.states.block.frames,
      'frames do kit ≠ frames do estado block');
  });
});

describe('Plantsfleshx — CPU e ataque forte', () => {
  /** CPU do Plantsfleshx (fase 4, perfil elite) contra um alvo padrão. */
  const plantCpu = (opponentX = 500) => {
    const plant = new Fighter(300, '#7ee081', 1, {
      attacks: PLANT_ATTACKS,
      hurtboxHalfWidth: kit.hurtbox.halfWidth,
    });
    const opponent = new Fighter(opponentX, '#fff', -1, { hurtboxHalfWidth: 48 });
    return { plant, opponent, cpu: new CPUController(plant, opponent, 'elite') };
  };

  it('o forte tem MENOS alcance que leve/médio (por isso a IA antiga não o usava)', () => {
    assert.ok(PLANT_ATTACKS.heavyAttack.reach < PLANT_ATTACKS.lightAttack.reach);
    assert.ok(PLANT_ATTACKS.heavyAttack.reach < PLANT_ATTACKS.mediumAttack.reach);
  });

  it('o step-in só fecha quando o forte curto ainda não alcança', () => {
    const { cpu } = plantCpu(430); // 130 px: o chute alcança, o forte (≈112) não
    const heavyRange = cpu.rangeOf('heavyAttack');
    assert.equal(cpu.shouldStepIn(130), true);
    assert.equal(cpu.shouldStepIn(heavyRange), false, 'já no alcance do forte não precisa fechar');
    assert.equal(cpu.shouldStepIn(cpu.bestRange() + 1), false,
      'fora do alcance de qualquer golpe é aproximação normal, não step-in');
    assert.ok(cpu.bestRange() > heavyRange, 'o chute continua sendo o teto de alcance');
  });

  it('decidindo step-in, anda até o alcance do forte em vez de atacar de longe', () => {
    const { cpu } = plantCpu(430);
    cpu.thinkTimer = 0;
    const original = Math.random;
    Math.random = () => 0; // step-in garantido e timers mínimos
    let a;
    try {
      a = cpu.update(DT);
    } finally {
      Math.random = original;
    }
    assert.equal(cpu.stateName, 'step-in');
    assert.equal(a.right, true, 'fecha na direção do oponente');
    assert.equal(a.heavyAttack, false, 'fechar não é atacar');
  });

  it('no alcance do forte, o sorteio inclui o forte', () => {
    const { cpu } = plantCpu(430);
    // Sorteio determinístico: peso 1,8 do forte fica entre leve+médio e chute.
    // (0,7 × total 8,4 = 5,88 → depois de 3 do leve e 2 do médio, cai no forte.)
    const original = Math.random;
    Math.random = () => 0.7;
    try {
      assert.equal(cpu.pickAttack(cpu.rangeOf('heavyAttack')), 'heavyAttack');
    } finally {
      Math.random = original;
    }
  });
});

describe('SpriteAnimator — groundOffset e orientação', () => {
  it('desloca a base da célula para os pés caírem no chão', () => {
    const data = {
      meta: { frameWidth: 96, frameHeight: 96, pivotX: 48, pivotY: 96 },
      states: {
        idle: {
          image: 'idle.png', row: 0, col: 0, frames: 1, columns: 1,
          frameWidth: 96, frameHeight: 96, groundOffset: 19, loop: true,
        },
      },
    };
    const animator = new SpriteAnimator({ fake: true }, data);
    const draws = [];
    const ctx = {
      save() {}, restore() {}, translate() {}, scale() {},
      drawImage(...args) { draws.push(args); },
    };
    animator.draw(ctx, 100, 200, 1, 1);
    assert.equal(draws.length, 1);
    assert.equal(draws[0][5], -48, 'dx deve continuar no pivô');
    assert.equal(draws[0][6], -96 + 19, 'dy deve somar o groundOffset');
  });

  it('a arte nativa olha para a esquerda e respeita a face', () => {
    assert.equal(kit.data.meta.artFacing, -1, 'folhas desenhadas olhando para a esquerda');
    const animator = new SpriteAnimator({ fake: true }, kit.data);
    const scales = [];
    const ctx = {
      save() {}, restore() {}, translate() {},
      scale(x, y) { scales.push([x, y]); },
      drawImage() {},
    };
    animator.draw(ctx, 100, 200, 1, 1);
    assert.deepEqual(scales[0], [-1, 1],
      'face 1 (direita) deve espelhar a arte que olha para a esquerda');
    animator.draw(ctx, 100, 200, -1, 1);
    assert.deepEqual(scales[1], [1, 1],
      'face -1 (esquerda) desenha a arte nativa sem espelhar');
  });
});
