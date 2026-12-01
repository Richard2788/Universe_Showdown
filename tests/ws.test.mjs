/**
 * Postura, responsividade de input e estrutura WS/iWS.
 *
 * Contrato desta entrega (2026-11-25):
 *   - debounce no agachar (CROUCH_DEBOUNCE) e no levantar (STAND_TIME);
 *   - buffer de ataque (ATTACK_BUFFER): a pressão na borda de subida não se
 *     perde durante recuperação/stun — mas NÃO há auto-repeat (debounce);
 *   - correr e atacar no mesmo frame corta a velocidade da corrida;
 *   - estrutura WS (levantando) e iWS (agachado): variantes de golpe por
 *     postura, com data/state próprios; hoje os mapas estão vazios e o
 *     golpe usa ATTACKS/estado base (spritesheets virão depois).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  Fighter, ATTACKS,
  CROUCH_DEBOUNCE, STAND_TIME, ATTACK_BUFFER,
  WS_ATTACKS, IWS_ATTACKS,
} from '../src/fighters/Fighter.js';
import { CPUController, DIFFICULTIES } from '../src/ai/CPUController.js';
import { DT, mk } from './helpers.mjs';

/** Avança N frames com as ações dadas. */
const advance = (f, o, actions, n) => {
  for (let i = 0; i < n; i++) f.update(DT, actions, o);
};

/** Agacha 1 frame e solta até o debounce liberar — deixa o lutador em rise. */
function tapCrouch(f, o) {
  f.update(DT, { crouch: true }, o);
  for (let i = 0; i < Math.ceil(CROUCH_DEBOUNCE / DT) + 1 && !f.isRising(); i++) {
    f.update(DT, {}, o);
  }
}

describe('debounce de agachar/levantar', () => {
  it('agachar vale no mesmo frame e o tap é segurado por CROUCH_DEBOUNCE', () => {
    const f = mk(100), o = mk(500);
    f.update(DT, { crouch: true }, o);
    assert.equal(f.crouch, true, 'agachar deve ser imediato (responsivo)');
    assert.equal(f.isRising(), false);
    // Solta: o debounce mantém a postura baixa por ~60 ms.
    const hold = Math.ceil(CROUCH_DEBOUNCE / DT);
    advance(f, o, {}, hold - 1);
    assert.equal(f.crouch, true, 'debounce mantém agachado durante o tap');
    advance(f, o, {}, 1);
    assert.equal(f.crouch, false, 'depois do debounce o lutador levanta');
    assert.equal(f.isRising(), true, 'levantar abre a janela WS');
  });

  it('a janela de subida dura STAND_TIME e depois fecha', () => {
    const f = mk(100), o = mk(500);
    tapCrouch(f, o);
    assert.equal(f.isRising(), true);
    let frames = 0;
    while (f.isRising()) { f.update(DT, {}, o); frames++; if (frames > 120) break; }
    assert.ok(Math.abs(frames - STAND_TIME / DT) <= 1,
      `janela WS durou ${frames} frames, esperado ~${Math.round(STAND_TIME / DT)}`);
  });

  it('re-agachar durante a subida cancela a janela imediatamente', () => {
    const f = mk(100), o = mk(500);
    tapCrouch(f, o);
    assert.equal(f.isRising(), true);
    f.update(DT, { crouch: true }, o);
    assert.equal(f.crouch, true);
    assert.equal(f.isRising(), false);
  });
});

describe('buffer de ataque (responsividade com debounce)', () => {
  it('pressão durante a recuperação do golpe dispara assim que ele acaba', () => {
    const f = mk(100), o = mk(500);
    f.update(DT, { lightAttack: true }, o);           // leve (0,28 s)
    assert.equal(f.attackName, 'lightAttack');
    const lateFrames = Math.round(0.2 / DT);          // ~0,2 s de recuperação
    advance(f, o, {}, lateFrames);
    f.update(DT, { mediumAttack: true }, o);          // pressiona o médio
    assert.equal(f.attackName, 'lightAttack');        // ainda no leve
    for (let i = 0; i < 12 && f.attackName !== 'mediumAttack'; i++) {
      f.update(DT, { mediumAttack: true }, o);
    }
    assert.equal(f.attackName, 'mediumAttack',
      'o médio pressionado no fim do leve deve sair em seguida');
  });

  it('segurar o botão NÃO re-dispara (debounce de borda de subida)', () => {
    const f = mk(100), o = mk(500);
    const total = Math.ceil(ATTACKS.mediumAttack.duration / DT) + 3;
    advance(f, o, { mediumAttack: true }, total);
    assert.equal(f.attack, null, 'sem auto-repeat enquanto a tecla fica segura');
  });

  it('pressão cedo demais (stun longo) expira junto com ATTACK_BUFFER', () => {
    const f = mk(100), o = mk(500);
    f.blockTimer = 0.3; // blockstun > buffer
    f.update(DT, { lightAttack: true }, o);
    assert.equal(f.attack, null, 'não ataca durante o blockstun');
    advance(f, o, {}, Math.ceil(0.3 / DT) + 3); // stun acaba e o buffer expirou
    assert.equal(f.attack, null, 'a pressão antiga não vira golpe depois');
  });

  it('pressão no fim do stun é aproveitada quando a ação libera', () => {
    const f = mk(100), o = mk(500);
    f.blockTimer = 0.03; // stun curto, dentro do buffer
    f.update(DT, { lightAttack: true }, o);
    for (let i = 0; i < 4 && !f.attack; i++) f.update(DT, {}, o);
    assert.equal(f.attackName, 'lightAttack');
  });

  it('pulo pressionado no fim do golpe também é lembrado', () => {
    const f = mk(100), o = mk(500);
    f.update(DT, { lightAttack: true }, o);
    advance(f, o, {}, Math.round(0.2 / DT)); // recuperação do leve
    f.update(DT, { jump: true }, o);         // pulo durante o golpe
    for (let i = 0; i < 12 && f.y === 0; i++) f.update(DT, { jump: true }, o);
    assert.ok(f.y > 0, 'o pulo deve sair assim que o golpe termina');
  });
});

describe('corrida é cortada ao atacar', () => {
  it('atacar correndo não desliza a 250 px/s no frame do golpe', () => {
    const f = mk(100), o = mk(500);
    f.face = 1;
    advance(f, o, { right: true, run: true }, 10);
    assert.equal(f.running, true);
    const xBefore = f.x;
    f.update(DT, { right: true, run: true, lightAttack: true }, o);
    assert.equal(f.attackName, 'lightAttack');
    assert.equal(f.running, false, 'atacar remove o estado de corrida');
    assert.ok(Math.abs(f.x - xBefore) < 1e-9,
      `não pode deslizar com RUN_SPEED no frame do golpe (Δ ${f.x - xBefore}px)`);
  });
});

describe('CPU — pools por postura e punição de quem levanta', () => {
  /** CPU à esquerda (300); oponente à direita (380 → 80 px, dentro do leve). */
  const cpuAt = (difficulty = 'dificil', opponentX = 380) => {
    const f = new Fighter(300, '#fff', 1, { hurtboxHalfWidth: 35 });
    const o = new Fighter(opponentX, '#fff', -1, { hurtboxHalfWidth: 35 });
    return { f, o, cpu: new CPUController(f, o, difficulty) };
  };

  it('sem pools de postura, allowedAttacks vale em todas as posturas', () => {
    const { f, o, cpu } = cpuAt();
    assert.deepEqual(cpu.attackPool(), DIFFICULTIES.dificil.allowedAttacks);
    f.update(DT, { crouch: true }, o);
    assert.equal(f.crouch, true);
    assert.deepEqual(cpu.attackPool(), DIFFICULTIES.dificil.allowedAttacks,
      'agachado sem profile.iws ⇒ fallback');

    const rising = cpuAt();
    tapCrouch(rising.f, rising.o);
    assert.equal(rising.f.isRising(), true);
    assert.deepEqual(rising.cpu.attackPool(), DIFFICULTIES.dificil.allowedAttacks,
      'levantando sem profile.ws ⇒ fallback');
  });

  it('profile.iws/profile.ws restringem o pool pela postura do lutador', () => {
    const { f, o, cpu } = cpuAt();
    cpu.profile = { ...cpu.profile, ws: ['mediumAttack'], iws: ['kick'] };

    tapCrouch(f, o);
    assert.equal(f.isRising(), true);
    assert.deepEqual(cpu.attackPool(), ['mediumAttack']);
    assert.equal(cpu.bestRange(), cpu.rangeOf('mediumAttack'));

    f.update(DT, { crouch: true }, o); // re-agacha: cancela a subida
    assert.equal(f.crouch, true);
    assert.deepEqual(cpu.attackPool(), ['kick']);
  });

  it('pune quem levanta com o golpe mais rápido primeiro (kick)', () => {
    const { cpu, o } = cpuAt();
    tapCrouch(o, cpu.fighter); // oponente entra na janela WS
    assert.equal(o.isRising(), true);
    cpu.thinkTimer = 10;       // evita decisão periódica (só a punição)
    const a = cpu.update(DT);
    assert.equal(a.kick, true, 'kick entra primeiro na punição de subida');
    assert.equal(a.lightAttack, false);
    assert.equal(cpu.stateName, 'punish-rise:kick');
  });

  it('perfil sem punish (fácil) não pune a subida', () => {
    const { f, cpu, o } = cpuAt('facil');
    tapCrouch(o, f);
    cpu.thinkTimer = 10;
    cpu.intent = 'pause';
    const a = cpu.update(DT);
    assert.equal(a.kick, false);
    assert.equal(a.lightAttack, false);
  });

  it('golpe da CPU na janela de subida sai como WS no Fighter', () => {
    const { f, o, cpu } = cpuAt();
    tapCrouch(f, o); // a própria CPU está levantando
    assert.equal(f.isRising(), true);
    cpu.profile = { ...cpu.profile, ws: ['lightAttack'] };
    o.hitTimer = 0.3;   // oponente exposto → punição usa o pool WS
    cpu.thinkTimer = 10;
    const a = cpu.update(DT);
    assert.equal(a.lightAttack, true);
    f.update(DT, a, o);
    assert.equal(f.attackName, 'lightAttack');
    assert.equal(f.attackFrom, 'ws', 'o Fighter classifica pela postura (levantando)');
  });
});

describe('estrutura WS / iWS', () => {
  it('os mapas nascem vazios (spritesheets/dados virão depois)', () => {
    assert.deepEqual({ ...WS_ATTACKS }, {});
    assert.deepEqual({ ...IWS_ATTACKS }, {});
  });

  it('golpe em pé usa a variante base e não marca postura', () => {
    const f = mk(100), o = mk(500);
    f.update(DT, { lightAttack: true }, o);
    assert.equal(f.attackFrom, null);
    assert.equal(f.getState(), 'lightAttack');
    assert.equal(f.attack.data, ATTACKS.lightAttack);
  });

  it('golpe agachado é iWS (Instant While Standing)', () => {
    const f = mk(100), o = mk(500);
    f.update(DT, { crouch: true }, o);
    f.update(DT, { crouch: true, lightAttack: true }, o);
    assert.equal(f.attackName, 'lightAttack');
    assert.equal(f.attackFrom, 'iws');
    assert.equal(f.attack.data, ATTACKS.lightAttack, 'sem variante ⇒ dados base');
  });

  it('golpe durante a subida é WS (While Standing)', () => {
    const f = mk(100), o = mk(500);
    tapCrouch(f, o);
    assert.equal(f.isRising(), true);
    f.update(DT, { lightAttack: true }, o);
    assert.equal(f.attackName, 'lightAttack');
    assert.equal(f.attackFrom, 'ws');
    assert.equal(f.attack.data, ATTACKS.lightAttack, 'sem variante ⇒ dados base');
  });

  it('variantes cadastradas trocam data e estado visual', () => {
    const ws = {
      lightAttack: {
        data: { ...ATTACKS.lightAttack, duration: 0.4, reach: 90 },
        state: 'wsLightAttack',
      },
    };
    const iws = {
      mediumAttack: {
        data: { ...ATTACKS.mediumAttack, duration: 0.5 },
        state: 'iwsMediumAttack',
      },
    };
    const o = mk(900);
    const rising = new Fighter(100, '#fff', 1, { wsAttacks: ws });
    const crouched = new Fighter(100, '#fff', 1, { iwsAttacks: iws });

    tapCrouch(rising, o);
    rising.update(DT, { lightAttack: true }, o);
    assert.equal(rising.attackFrom, 'ws');
    assert.equal(rising.attack.data.reach, 90, 'WS usa o data da variante');
    assert.equal(rising.getState(), 'wsLightAttack', 'WS usa o estado (atlas) da variante');

    crouched.update(DT, { crouch: true }, o);
    crouched.update(DT, { crouch: true, mediumAttack: true }, o);
    assert.equal(crouched.attackFrom, 'iws');
    assert.equal(crouched.attack.data.duration, 0.5, 'iWS usa o data da variante');
    assert.equal(crouched.getState(), 'iwsMediumAttack');
  });
});
