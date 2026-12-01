/**
 * Plantsfleshx — kit, arte importada e sincronia (adversário da fase 4).
 *
 * Contrato da arte (2026-11-30): as spritesheets transparentes prontas do
 * autor são usadas COMO ESTÃO — uma folha por movimento, sem recorte/reescala
 * de pixels. A fonte não tem meta.json: a grade (colunas × linhas) foi medida
 * por projeção alfa e é declarada por estado. Cada estado tem a própria
 * célula, um `anchorX` de corpo e um `groundOffset` para os pés caírem na
 * linha do chão. `PLANT_ATTACKS` altera SÓ o alcance (lutador de médio
 * alcance); dano, duração, janela ativa e knockback continuam os de ATTACKS.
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

  it('o médio alcance amplia SÓ o reach (dano/timing intactos)', () => {
    for (const name of ['lightAttack', 'mediumAttack', 'heavyAttack', 'kick']) {
      const own = PLANT_ATTACKS[name];
      const base = ATTACKS[name];
      assert.ok(own.reach > base.reach, `${name}: reach não aumentou`);
      for (const key of ['duration', 'damage', 'activeStart', 'activeEnd',
        'maxTargetY', 'height', 'blockstun', 'chip', 'knockback']) {
        assert.equal(own[key], base[key], `${name}.${key} mudou (só reach deveria mudar)`);
      }
    }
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
