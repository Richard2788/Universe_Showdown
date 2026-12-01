/**
 * Hitstun: ao levar dano, o lutador perde o controle pelas MESMAS portas do
 * blockstun (mover, agachar, pular e iniciar golpe), mas o knockback continua
 * deslizando. Contrato de regressão da correção de 2026-12-01.
 *
 * 8 checks. O atacante fica à ESQUERDA (x=300) e o alvo em 330; o "leve" não
 * tem knockback, então qualquer deslocamento com input durante o stun é falha.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mk, step, ATTACKS, DT } from './helpers.mjs';

/**
 * Atacante à esquerda (300) acerta o defensor (330) e devolve os dois com o
 * hitstun já aplicado (o frame do contato não roda o update do defensor).
 */
function hit(atk, dStartX = 330) {
  const a = mk(300), d = mk(dStartX);
  step(a, { [atk]: true }, d);
  const frames = Math.round(ATTACKS[atk].activeStart / DT);
  for (let i = 0; i < frames; i++) { step(a, {}, d); step(d, {}, a); }
  step(a, {}, d); // frame do contato
  return { a, d };
}

describe('hitstun bloqueia ações', () => {
  it('o dano liga o hitstun', () => {
    const { d } = hit('lightAttack');
    assert.ok(d.hitTimer > 0, 'hitTimer deve ficar ativo após o dano');
  });

  it('não anda enquanto o hitstun está ativo (leve não tem knockback)', () => {
    const { a, d } = hit('lightAttack');
    const x0 = d.x;
    for (let i = 0; i < 10; i++) { step(a, {}, d); step(d, { right: true }, a); }
    assert.ok(d.hitTimer > 0, 'ainda deveria estar em hitstun');
    assert.ok(Math.abs(d.x - x0) < 1, `moveu ${(d.x - x0).toFixed(1)} px durante o hitstun`);
    assert.notEqual(d.getState(), 'walk', 'não deve animar caminhada no hitstun');
  });

  it('não inicia golpe durante o hitstun', () => {
    const { a, d } = hit('lightAttack');
    d.update(DT, { lightAttack: true }, a);
    assert.equal(d.attack, null);
  });

  it('não pula durante o hitstun', () => {
    const { a, d } = hit('lightAttack');
    for (let i = 0; i < 10; i++) step(d, { jump: true }, a);
    assert.equal(d.y, 0);
    assert.ok(d.hitTimer > 0, 'ainda deveria estar em hitstun');
  });

  it('não agacha durante o hitstun', () => {
    const { a, d } = hit('lightAttack');
    step(d, { crouch: true }, a);
    assert.equal(d.crouch, false);
  });

  it('recupera o controle quando o hitstun termina', () => {
    const { a, d } = hit('lightAttack');
    const frames = Math.ceil(d.hitTimer / DT) + 2;
    for (let i = 0; i < frames; i++) { step(a, {}, d); step(d, {}, a); }
    assert.equal(d.hitTimer, 0);
    const x0 = d.x;
    for (let i = 0; i < 10; i++) step(d, { right: true }, a);
    assert.ok(d.x > x0 + 10, 'deve voltar a andar depois do hitstun');
  });

  it('pressão perto do fim do hitstun dispara após a recuperação', () => {
    const { a, d } = hit('lightAttack');
    d.hitTimer = 0.03; // dentro do buffer de 0,1 s
    d.update(DT, { lightAttack: true }, a);
    assert.equal(d.attack, null, 'ainda travado no hitstun');
    for (let i = 0; i < 4 && !d.attack; i++) step(d, {}, a);
    assert.equal(d.attackName, 'lightAttack');
  });

  it('input contrário não altera o deslocamento do knockback', () => {
    const comInput = hit('kick');
    const semInput = hit('kick');
    assert.equal(comInput.d.x, semInput.d.x, 'mesmo ponto de partida');
    const x0 = comInput.d.x;
    for (let i = 0; i < 10; i++) {
      step(comInput.a, {}, comInput.d);
      step(comInput.d, { left: true }, comInput.a); // tentar voltar para o atacante
    }
    for (let i = 0; i < 10; i++) {
      step(semInput.a, {}, semInput.d);
      step(semInput.d, {}, semInput.a);
    }
    assert.ok(Math.abs(comInput.d.x - semInput.d.x) < 1,
      `input deslocou ${(comInput.d.x - semInput.d.x).toFixed(1)} px durante o hitstun`);
    assert.ok(comInput.d.x > x0 + 5, 'o knockback deve deslizar para longe');
  });
});
