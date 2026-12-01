/**
 * Sable — kit, arte importada e sincronia (Fases 1 e 2 do plano).
 *
 * Contrato da arte (2026-11-30): as spritesheets transparentes prontas do
 * autor são usadas COMO ESTÃO — uma folha por estado, sem recorte/reescala
 * de pixels. Cada estado declara a própria célula (`frameWidth` ×
 * `frameHeight`), o número de frames e um `anchorX` de corpo (pivô do
 * desenho). O kit aplica SABLE_SPRITE_SCALE global no renderer para manter a
 * paridade de tamanho com o Plasmo. Os timings de ataque continuam
 * derivados de ATTACKS pela mesma fórmula do Plasmo; nada aqui altera
 * números de combate. O pulo declara `frameOffsetsY` (margens vazias abaixo
 * dos pés medidas por projeção alfa) para os pés seguirem só o `f.y` da
 * física, sem somar a elevação desenhada na folha.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PHASES } from '../src/config/match.js';
import { ROSTER } from '../src/characters/roster.js';
import { Fighter, ATTACKS, BLOCK_ANIM } from '../src/fighters/Fighter.js';
import {
  SABLE_SPRITE_SCALE, SABLE_JUMP_ANIM, SABLE_BLOCK_ANIM,
} from '../src/characters/Sable.js';
import { SpriteAnimator } from '../src/rendering/SpriteAnimator.js';
import { DT } from './helpers.mjs';

const kit = ROSTER.sable;

/** Dimensões esperadas dos PNGs — exatamente as folhas nativas importadas. */
const SOURCE_PNG = {
  idle: [528, 176],
  walk: [700, 172],
  run: [710, 157],
  jump: [510, 184],
  crouch: [240, 99],
  block: [596, 198],
  hit: [924, 183],
  lightAttack: [254, 145],
  mediumAttack: [808, 194],
  heavyAttack: [812, 206],
  rise: [246, 162],
  walkBack: [484, 146],
};

/** Lê o IHDR de um PNG: { width, height } — sem dependência externa. */
function pngSize(path) {
  const buf = readFileSync(path);
  assert.equal(buf.readUInt32BE(12), 0x49484452, `${path}: não é PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const assetPath = (image) =>
  fileURLToPath(new URL(`../public/assets/characters/${kit.folder}/${image}`, import.meta.url));

describe('Sable — kit e campanha', () => {
  it('é a adversária da terceira fase', () => {
    assert.equal(PHASES[2].id, 'sable');
    assert.equal(PHASES[2].character, 'sable');
    assert.equal(PHASES[2].name, ROSTER.sable.label);
  });

  it('cada estado usado pelo Fighter tem PNG com a célula declarada', () => {
    const states = ['idle', 'walk', 'run', 'jump', 'crouch', 'block', 'hit',
      'lightAttack', 'mediumAttack', 'heavyAttack', 'kick'];
    for (const name of states) {
      const state = kit.data.states[name];
      assert.ok(state, `estado ${name} ausente de SABLE_DATA`);
      assert.ok(state.frameWidth > 0 && state.frameHeight > 0,
        `${name}: célula não declarada`);
      assert.equal(state.columns, state.frames, `${name}: columns ≠ frames`);
      const path = assetPath(state.image);
      assert.ok(existsSync(path), `atlas ausente: ${state.image}`);
      const { width, height } = pngSize(path);
      assert.equal(height, state.frameHeight, `${state.image}: altura ≠ frameHeight`);
      assert.equal(width, state.frames * state.frameWidth,
        `${state.image}: largura ${width} ≠ frames (${state.frames}) × frameWidth (${state.frameWidth})`);
    }
  });

  it('as folhas são as nativas importadas, sem recorte/reescala', () => {
    for (const [name, [width, height]] of Object.entries(SOURCE_PNG)) {
      const state = kit.data.states[name];
      assert.ok(state, `estado ${name} ausente de SABLE_DATA`);
      const png = pngSize(assetPath(state.image));
      assert.deepEqual([png.width, png.height], [width, height],
        `${state.image}: dimensões diferentes da folha de origem`);
    }
    // Folhas extras importadas (ainda não pedidas pelo Fighter): prontas.
    assert.ok(kit.data.states.rise, 'rise ausente (levantando)');
    assert.ok(kit.data.states.walkBack, 'walkBack ausente (caminhando_tras)');
  });

  it('kick substitui explicitamente a arte do heavyAttack (sem chute na fonte)', () => {
    const { kick, heavyAttack } = kit.data.states;
    assert.equal(kick.image, heavyAttack.image);
    assert.equal(kick.frames, heavyAttack.frames);
    assert.equal(kick.frameWidth, heavyAttack.frameWidth);
    assert.equal(kick.frameHeight, heavyAttack.frameHeight);
    assert.equal(kick.anchorX, heavyAttack.anchorX, 'mesma arte ⇒ mesmo pivô');
    assert.ok(!existsSync(assetPath('kick.png')),
      'kick.png não deve existir: o kick reutiliza heavyAttack.png');
  });

  it('a escala do desenho deixa o conteúdo de pé no tamanho do Plasmo', () => {
    assert.equal(kit.renderScale, 1);
    assert.equal(kit.spriteScale, SABLE_SPRITE_SCALE);
    assert.ok(Math.abs(SABLE_SPRITE_SCALE - 96 / 168) < 1e-12);
  });

  it('o pivô fica no eixo do corpo, não no centro da célula larga', () => {
    for (const [name, s] of Object.entries(kit.data.states)) {
      assert.ok(Number.isFinite(s.anchorX), `${name}: anchorX ausente`);
      assert.ok(s.anchorX >= 0 && s.anchorX < s.frameWidth,
        `${name}: pivô ${s.anchorX} fora da célula ${s.frameWidth}`);
    }
    // O braço estendido alarga a célula do soco médio para a direita; o corpo
    // continua à esquerda do centro — o pivô precisa acompanhar o corpo.
    const medium = kit.data.states.mediumAttack;
    assert.ok(medium.anchorX < medium.frameWidth / 2);
  });
});

describe('Sable — sincronia com ATTACKS (fórmula do Plasmo)', () => {
  const ATTACK_STATES = ['lightAttack', 'mediumAttack', 'heavyAttack', 'kick'];

  it('frameTime × frames = duração do golpe e janela ativa no frame certo', () => {
    for (const name of ATTACK_STATES) {
      const state = kit.data.states[name];
      const atk = ATTACKS[name];
      assert.ok(Math.abs(state.frameTime * state.frames - atk.duration) < 1e-9,
        `${name}: frameTime (${state.frameTime}) × frames (${state.frames}) ≠ duração (${atk.duration})`);
      // Janela ativa em frames, derivada dos SEGUNDOS do combate — mesma
      // regra que reproduz todos os valores de src/characters/Plasmo.js:
      //   activeFrom = floor(activeStart/frameTime)  (frame em que começa)
      //   activeTo   = ceil(activeEnd/frameTime) - 1  (último frame com tempo
      //     > activeStart; activeEnd é EXCLUSIVO: 0.39 s = início do frame
      //     seguinte ⇒ kick termina no frame 2 e não no 3)
      // O ε absorve erro de ponto flutuante (0.39/0.13 = 3.0000…1).
      const EPS = 1e-9;
      const from = Math.max(0, Math.floor(atk.activeStart / state.frameTime + EPS));
      const to = Math.max(0, Math.min(state.frames - 1,
        Math.ceil(atk.activeEnd / state.frameTime - EPS) - 1));
      assert.equal(state.activeFrom, from,
        `${name}: activeFrom fora da janela de dano`);
      assert.equal(state.activeTo, to,
        `${name}: activeTo fora da janela de dano`);
      assert.ok(state.activeFrom <= state.activeTo, `${name}: janela invertida`);
    }
  });

  it('pulo: o tempo de ar do kit cobre o voo REAL da física e sobra frame de pouso', () => {
    // Mede o voo com o próprio Fighter (sem número mágico): impulso → chão.
    const f = new Fighter(100, '#fff', 1, {});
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
      Math.abs(SABLE_JUMP_ANIM.airFrames * SABLE_JUMP_ANIM.frameTime - airSeconds) < 0.03,
      `ar do kit (${(SABLE_JUMP_ANIM.airFrames * SABLE_JUMP_ANIM.frameTime).toFixed(3)} s) `
      + `≠ voo medido (${airSeconds.toFixed(3)} s)`,
    );
    assert.ok(SABLE_JUMP_ANIM.frames > SABLE_JUMP_ANIM.airFrames,
      'sem frame de pouso após o voo');
    assert.equal(SABLE_JUMP_ANIM.frames, kit.data.states.jump.frames,
      'frames do kit ≠ frames do estado jump');
  });

  it('pulo neutraliza a elevação desenhada: os pés seguem só a física', () => {
    const jump = kit.data.states.jump;
    assert.ok(Array.isArray(jump.frameOffsetsY), 'jump sem frameOffsetsY');
    assert.equal(jump.frameOffsetsY.length, jump.frames, 'um offset por frame');
    // Margens vazias abaixo dos pés, medidas por projeção alfa nas 5 poses
    // (frame 0 = impulso no chão, 2 = ápice, 4 = pouso).
    assert.deepEqual(jump.frameOffsetsY, [0, 26, 61, 22, 0]);

    const animator = new SpriteAnimator({ fake: true }, kit.data);
    animator.setState('jump');
    const draws = [];
    const ctx = {
      save() {}, restore() {}, translate() {}, scale() {},
      drawImage(...args) { draws.push(args); },
    };
    for (let i = 0; i < jump.frames; i++) {
      animator.frameIndex = i;
      animator.draw(ctx, 100, 200, 1, 1);
      assert.equal(draws[i][6], -jump.frameHeight + jump.frameOffsetsY[i],
        `frame ${i}: dy deve cancelar a elevação desenhada`);
    }
  });

  it('block: reação com a MESMA duração do kit padrão (sem vantagem de recuperação)', () => {
    const sable = SABLE_BLOCK_ANIM.frames * SABLE_BLOCK_ANIM.frameTime;
    const padrao = BLOCK_ANIM.frames * BLOCK_ANIM.frameTime;
    assert.ok(Math.abs(sable - padrao) < 1e-12,
      `reação da Sable (${sable} s) ≠ reação padrão (${padrao} s)`);
    assert.equal(SABLE_BLOCK_ANIM.frames, kit.data.states.block.frames,
      'frames do kit ≠ frames do estado block');
  });
});
