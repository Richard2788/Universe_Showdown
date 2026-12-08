/**
 * CPUController — IA do oponente (CPU) do protótipo.
 *
 * Observa o próprio lutador e o oponente e devolve, a cada passo fixo, um
 * objeto `actions` com a MESMA forma do input do teclado/touch. O Fighter
 * não sabe se quem joga é humano ou IA — mesma física, nenhum trapaça
 * (sem alcance extra, sem leitura de hitbox oculta).
 *
 * Perfis em DIFFICULTIES: dificuldade controla tempo de reação, ritmo de
 * decisão, agressividade, esquiva e — principalmente — `allowedAttacks`,
 * a lista de tipos de golpe que a CPU pode usar.
 *
 * Postura (2026-11-25): `attackPool()` escolhe o pool pela postura ATUAL do
 * lutador — `profile.iws` agachado (Instant While Standing) e `profile.ws`
 * levantando (While Standing), ambos opcionais com fallback para
 * `allowedAttacks`. Perfis com `punish` também punem quem está LEVANTANDO
 * (janela WS vulnerável, sem guarda baixa) com o golpe mais rápido primeiro.
 *
 * Defesa (2026-11-24): bloqueio CLÁSSICO e confiável — ao ver o oponente
 * atacar em alcance, a CPU segura o recuo (e agacha para chute, que fura a
 * guarda em pé). Apenas o atraso (reaction) e a chance de ESQUIVAR
 * (dodgeChance) variam por dificuldade; não existe "chance de bloquear".
 */
import { ATTACKS } from '../fighters/Fighter.js';

// Ordem do mais forte ao mais fraco (para punição: usa o mais forte possível).
const ATTACK_ORDER = ['heavyAttack', 'kick', 'mediumAttack', 'lightAttack'];

// Punição de quem está LEVANTANDO: a janela WS dura ~0,15 s e o levantado
// não tem guarda baixa — golpe rápido/baixo primeiro (kick e leve) para
// entrar antes de a postura fechar.
const RISE_PUNISH_ORDER = ['kick', 'lightAttack', 'mediumAttack', 'heavyAttack'];

// Distância máxima em que o golpe do oponente ainda é uma ameaça real
// (alcance do forte + meia-hurtbox do alvo, com margem). Dentro dela a CPU
// reage com defesa tradicional.
const BLOCK_RANGE = 140;

/**
 * Chance de a CPU fechar a distância antes de atacar quando o golpe FORTE
 * está no pool mas ainda não alcança (ex.: Plantsfleshx, cujo forte tem
 * reach menor que leve/médio). Ajuda a IA a usar o golpe mais forte em vez
 * de depender só do chute de alcance maior. Perfis podem sobrescrever.
 */
const DEFAULT_STEP_IN_CHANCE = 0.4;

export const DIFFICULTIES = {
  facil: {
    label: 'FÁCIL',
    reaction: [0.45, 0.8],   // atraso para reagir ao golpe do oponente (s)
    think: [0.4, 0.8],       // intervalo entre decisões (s)
    aggression: 0.25,        // chance de atacar quando está em alcance
    dodgeChance: 0.15,       // chance de ESQUIVAR (recuar/pular) em vez de bloquear
    pauseChance: 0.35,       // chance de pausar (fica parado) ao decidir
    jumpChance: 0.05,        // chance de pular para fechar distância
    runDistance: 200,        // reduzido de 250 para permitir caminhada mais próxima
    stepInChance: 0.15,      // chance de fechar p/ usar o forte quando ele é curto
    punish: false,           // pune hitstun/recuperação do oponente?
    allowedAttacks: ['lightAttack', 'kick'],
    weights: { lightAttack: 3, kick: 1 },
  },
  medio: {
    label: 'MÉDIO',
    reaction: [0.25, 0.4],
    think: [0.22, 0.4],
    aggression: 0.5,
    dodgeChance: 0.35,
    pauseChance: 0.2,
    jumpChance: 0.08,
    runDistance: 130,        // reduzido de 220 para permitir caminhada mais próxima
    stepInChance: 0.3,       // chance de fechar p/ usar o forte quando ele é curto
    punish: false,
    allowedAttacks: ['lightAttack', 'mediumAttack', 'kick'],
    weights: { lightAttack: 3, mediumAttack: 2, kick: 1.5 },
  },
  dificil: {
    label: 'DIFÍCIL',
    reaction: [0.1, 0.2],
    think: [0.12, 0.2],
    aggression: 0.75,
    dodgeChance: 0.6,
    pauseChance: 0.08,
    jumpChance: 0.12,
    runDistance: 130,        // reduzido de 170 para permitir caminhada mais próxima
    stepInChance: 0.4,       // chance de fechar p/ usar o forte quando ele é curto
    punish: true,
    allowedAttacks: ['lightAttack', 'mediumAttack', 'heavyAttack', 'kick'],
    weights: { lightAttack: 3, mediumAttack: 2, heavyAttack: 1.2, kick: 1.5 },
  },
  // ── Perfis das fases 4 e 5 da campanha ──────────────────────────────
  // Não aparecem no menu de partida rápida: existem para escalar a
  // dificuldade além do "difícil" sem tocar nos perfis já validados.
  elite: {
    label: 'ELITE',
    reaction: [0.06, 0.12],
    think: [0.08, 0.14],
    aggression: 0.88,
    dodgeChance: 0.7,
    pauseChance: 0.04,
    jumpChance: 0.14,
    runDistance: 120,
    stepInChance: 0.6,       // elite fecha mais para usar o forte curto
    punish: true,
    allowedAttacks: ['lightAttack', 'mediumAttack', 'heavyAttack', 'kick'],
    weights: { lightAttack: 3, mediumAttack: 2, heavyAttack: 1.8, kick: 1.6 },
  },
  lendario: {
    label: 'LENDÁRIO',
    reaction: [0.03, 0.08],
    think: [0.05, 0.1],
    aggression: 0.95,
    dodgeChance: 0.8,
    pauseChance: 0.02,
    jumpChance: 0.16,
    runDistance: 110,
    stepInChance: 0.65,      // lendário também fecha para o forte curto
    punish: true,
    allowedAttacks: ['lightAttack', 'mediumAttack', 'heavyAttack', 'kick'],
    weights: { lightAttack: 3, mediumAttack: 2, heavyAttack: 2.2, kick: 1.8 },
  },
};

export class CPUController {
  /**
   * @param {Fighter} fighter   lutador controlado pela IA
   * @param {Fighter} opponent  adversário
   * @param {string}  difficulty chave de DIFFICULTIES ('facil'|'medio'|'dificil')
   */
  constructor(fighter, opponent, difficulty = 'facil') {
    this.fighter = fighter;
    this.opponent = opponent;
    this.time = 0;
    this.thinkTimer = 0;      // tempo até a próxima decisão
    this.intent = 'pause';    // approach | retreat | pause | jump
    this.intentTimer = 0;     // duração da intenção atual
    this.stateName = 'pause'; // rótulo para o debug
    this.sawAttack = false;   // oponente iniciou um golpe?
    this.reactAt = Infinity;  // instância em que a reação dispara
    this.reacted = false;     // reação deste golpe já foi processada?
    this.crouchBlock = false; // golpe baixo em curso → guarda baixa no block
    this.jumpForward = false; // o pulo pedido é de aproximação (direção travada)?
    this.defendTimer = 0;     // compromisso com a defesa do reflexo (s)
    // Objeto de ações na MESMA forma do input do teclado. Reutilizado entre
    // frames (zerado no início de cada update).
    this.actions = {
      left: false, right: false, crouch: false, jump: false,
      run: false,
      lightAttack: false, mediumAttack: false, heavyAttack: false, kick: false,
    };
    this.setDifficulty(difficulty);
  }

  setDifficulty(name) {
    this.difficulty = DIFFICULTIES[name] ? name : this.difficulty;
    this.profile = DIFFICULTIES[this.difficulty];
    this.thinkTimer = 0;
  }

  rand([min, max]) { return min + Math.random() * (max - min); }

  /**
   * Kit de golpes do lutador controlado (padrão: ATTACKS global).
   * A CPU decide com os MESMOS golpes que o Fighter executa — personagem
   * com kit próprio (ex.: Sable) não precisa de nenhuma troca aqui.
   */
  get attacks() { return this.fighter?.attacks ?? ATTACKS; }

  /**
   * Pool de golpes permitidos na POSTURA ATUAL do lutador (estrutura WS/iWS):
   *   - agachado    → `profile.iws` (Instant While Standing)   ou allowedAttacks;
   *   - levantando  → `profile.ws`  (While Standing)           ou allowedAttacks;
   *   - em pé       → allowedAttacks.
   * `ws`/`iws` são opcionais — hoje ausentes (fallback idêntico). Quando os
   * golpes WS/iWS tiverem dados/sprites, basta preencher os perfis.
   */
  attackPool() {
    const p = this.profile;
    if (this.fighter.crouch) return p.iws ?? p.allowedAttacks;
    if (this.fighter.isRising()) return p.ws ?? p.allowedAttacks;
    return p.allowedAttacks;
  }

  /** Alcance efetivo de um golpe: mesma condição de acerto do Fighter + margem. */
  rangeOf(name) {
    return this.attacks[name].reach + this.opponent.hurtbox.halfWidth - 2;
  }

  /** Maior alcance entre os golpes permitidos (para decidir aproximar). */
  bestRange() {
    let range = 0;
    for (const name of this.attackPool()) {
      range = Math.max(range, this.rangeOf(name));
    }
    return range;
  }

  /**
   * Vale fechar a distância antes de atacar? Só quando o FORTE está no pool
   * e ainda não alcança, embora outro golpe (ex.: chute) alcance. Isso
   * acontece no Plantsfleshx (reach 65,96 do forte < 70,83 do leve/médio):
   * parado no alcance do leve, o forte nunca entrava no pool de
   * `pickAttack` e a CPU só usava chute/leve. Em kits onde o forte é o mais
   * longo (ATTACKS padrão: 96), isto é sempre falso — comportamento intacto.
   */
  shouldStepIn(dist) {
    const pool = this.attackPool();
    if (!pool.includes('heavyAttack')) return false;
    return dist > this.rangeOf('heavyAttack') && dist <= this.bestRange();
  }

  /** Sorteia um golpe permitido cujo alcance cobre a distância atual. */
  pickAttack(dist) {
    const targetY = this.opponent.y;
    const pool = this.attackPool().filter((n) => {
      const atk = this.attacks[n];
      if (dist > this.rangeOf(n) || targetY >= atk.maxTargetY) return false;
      // Golpe alto passa por cima de quem agacha — não adianta usá-lo.
      if (atk.height === 'high' && this.opponent.crouch) return false;
      return true;
    });
    if (pool.length === 0) return null;
    const weights = this.profile.weights;
    // vs agachado: o chute (low) acerta e fura o block em pé — peso dobrado.
    const weightOf = (n) => {
      let w = weights[n] ?? 1;
      if (this.opponent.crouch && this.attacks[n].height === 'low') w *= 2;
      return w;
    };
    let total = 0;
    for (const n of pool) total += weightOf(n);
    let roll = Math.random() * total;
    for (const n of pool) {
      roll -= weightOf(n);
      if (roll <= 0) return n;
    }
    return pool[pool.length - 1];
  }

  /**
   * Avança a IA um passo fixo e devolve as ações do frame.
   * @param {number} dt passo fixo da simulação
   */
  update(dt) {
    const a = this.actions;
    for (const key in a) a[key] = false;
    this.time += dt;
    const f = this.fighter, o = this.opponent, p = this.profile;

    // Ocupado (golpe próprio, hitstun, recuperação de pouso): só observa.
    if (f.attack || f.hitTimer > 0 || f.landingTimer > 0) {
      this.stateName = f.attack ? 'attack' : f.hitTimer > 0 ? 'hit' : 'landing';
      this.sawAttack = false; this.reacted = false; this.reactAt = Infinity;
      return a;
    }

    const dist = Math.abs(o.x - f.x);
    const dir = Math.sign(o.x - f.x) || 1;
    const oRecovering = Boolean(o.attack && o.attack.elapsed >= o.attack.data.activeEnd);
    const oExposed = o.hitTimer > 0 || oRecovering;

    // ── Reflexo com atraso do perfil: resposta ao golpe do oponente ──
    if (o.attack && !this.sawAttack) {
      this.sawAttack = true;
      this.reactAt = this.time + this.rand(p.reaction);
    } else if (!o.attack) {
      this.sawAttack = false;
      this.reacted = false;
      this.crouchBlock = false;
    }
    // Reage assim que o golpe entra no alcance defensivo: o atacante pode
    // iniciar longe e entrar correndo — o atraso do perfil continua valendo.
    if (this.sawAttack && !this.reacted && dist < BLOCK_RANGE && this.time >= this.reactAt) {
      this.reacted = true;
      // Chute (low) fura a guarda em pé: bloquear tradicionalmente é agachar.
      this.crouchBlock = Boolean(o.attack && this.attacks[o.attackName]?.height === 'low');
      if (Math.random() < p.dodgeChance) {
        // Esquiva em vez de bloquear (só sorteio; o bloqueio é o padrão).
        this.crouchBlock = false;
        this.jumpForward = false; // pulo de esquiva: reto, no lugar (sem direção)
        this.intent = Math.random() < 0.25 ? 'jump' : 'retreat';
        this.intentTimer = this.rand([0.25, 0.6]);
        this.defendTimer = this.intentTimer; // compromisso: não re-decide
        this.stateName = 'dodge';
      } else {
        // Bloqueio clássico: segura o recuo até o fim do golpe em curso.
        this.intent = 'block';
        this.intentTimer = o.attack
          ? Math.max(0.4, o.attack.data.duration - o.attack.elapsed + 0.2)
          : 0.4;
        this.defendTimer = this.intentTimer; // compromisso: não re-decide
        this.stateName = 'block';
      }
    }

    // ── Punição: oponente em hitstun/recuperação ou LEVANTANDO → golpe ──
    // Quem está na janela WS (levantando) não tem guarda baixa e fica
    // vulnerável por ~0,15 s: a ordem prioriza kick/leve para entrar antes
    // de a postura fechar. Pool = postura ATUAL da própria CPU (WS/iWS).
    const oRising = o.isRising();
    if (p.punish && (oExposed || oRising) && o.y < 110) {
      const pool = this.attackPool();
      for (const name of (oRising ? RISE_PUNISH_ORDER : ATTACK_ORDER)) {
        if (!pool.includes(name)) continue;
        if (o.y >= this.attacks[name].maxTargetY) continue; // golpe não alcança a altura
        if (dist <= this.rangeOf(name)) {
          a[name] = true;
          this.intent = 'pause'; this.intentTimer = 0.12;
          this.stateName = (oRising ? 'punish-rise:' : 'punish:') + name;
          return a;
        }
      }
    }

    // ── Decisão periódica ──
    // Enquanto a defesa do reflexo (block ou esquiva) está em curso, não
    // re-decide: segura a postura escolhida até o timer do reflexo acabar.
    this.defendTimer = Math.max(0, this.defendTimer - dt);
    const defending = this.defendTimer > 0;
    this.thinkTimer -= dt;
    if (!defending && this.thinkTimer <= 0) {
      this.thinkTimer = this.rand(p.think);
      // Forte curto fora de alcance: com chance do perfil, fecha a distância
      // antes de atacar para que o forte entre nas opções de `pickAttack`.
      if (this.shouldStepIn(dist) && Math.random() < (p.stepInChance ?? DEFAULT_STEP_IN_CHANCE)) {
        this.intent = 'stepIn';
        this.intentTimer = this.rand(p.think) + 0.15;
        this.stateName = 'step-in';
      } else if (o.y < 90 && dist <= this.bestRange() && Math.random() < p.aggression) {
        const name = this.pickAttack(dist);
        if (name) {
          a[name] = true;
          this.intent = 'pause'; this.intentTimer = 0.12;
          this.stateName = 'attack:' + name;
        }
      } else if (Math.random() < p.pauseChance) {
        this.intent = 'pause';
        this.intentTimer = this.rand([0.2, 0.6]);
        this.stateName = 'pause';
      } else if (Math.random() < p.jumpChance && dist > 140) {
        this.intent = 'jump';
        this.jumpForward = true; // aproximação: pula já avançando (impulso travado)
        this.intentTimer = 0.15;
        this.stateName = 'jump';
      } else {
        this.intent = 'approach';
        this.intentTimer = this.rand(p.think) + 0.25;
        this.stateName = 'approach';
      }
    }

    // ── Execução da intenção corrente ──
    switch (this.intent) {
      case 'approach':
        if (dist > this.rangeOf('lightAttack')) {
          if (dir > 0) a.right = true; else a.left = true;
          // Longe o bastante, corre para encurtar a distância.
          a.run = dist > (p.runDistance ?? 220);
        }
        break;
      case 'stepIn':
        // Fecha só até o alcance do FORTE (golpe curto). Assim ele entra no
        // pool de `pickAttack` na próxima decisão sem inventar alcance.
        if (dist > this.rangeOf('heavyAttack')) {
          if (dir > 0) a.right = true; else a.left = true;
        }
        break;
      case 'retreat':
        if (dir > 0) a.left = true; else a.right = true;
        break;
      case 'block': // segurar o recuo = postura de defesa no Fighter
        if (dir > 0) a.left = true; else a.right = true;
        // Chute (low): guarda baixa junto com o recuo, senão o golpe fura.
        if (this.crouchBlock) a.crouch = true;
        break;
      case 'jump':
        a.jump = true;
        // Direção travada no impulso do pulo (2026-11-24): o pulo de
        // aproximação já sai avançando; o pulo de esquiva fica no lugar
        // (dodgeChance usa `jumpForward` falso → pulo reto, sem direção).
        if (this.jumpForward) { if (dir > 0) a.right = true; else a.left = true; }
        break;
    }
    this.intentTimer -= dt;
    if (this.intentTimer <= 0 && this.intent !== 'pause') this.intent = 'pause';

    return a;
  }
}
