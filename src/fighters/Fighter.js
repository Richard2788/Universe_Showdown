import { WALK_SPEED, RUN_SPEED } from '../config/game.js';

export const ATTACKS = {
  // reach = comprimento da hitbox do golpe, medido do CENTRO do lutador,
  // alinhado à extensão real do membro na arte (a mão do golpe fraco chega
  // a ~82px do centro; o smash do forte a ~93px ≈ duas meias-hurtboxes).
  // maxTargetY = altura máxima (y do oponente) que o golpe alcança: golpes
  // de chão não acertam quem está no ar — o pulo é esquiva real. O forte
  // é o golpe alto e alcança pulos baixos (110).
  // height = trajetória do golpe:
  //   'high' → passa por cima de quem agacha (agachar esquiva);
  //   'low'  → atinge agachado, MAS só é bloqueado agachado (fura o block em pé);
  //   'mid'  → atinge agachado; bloqueável em ambas as posturas.
  // blockstun = trava do defensor ao bloquear; chip = dano ao bloquear.
  // knockback = impulso (px/s) que empurra quem é ATINGIDO sem defesa —
  // só o forte e o chute arremessam; leve/médio não deslocam.
  lightAttack:  { duration: 0.28, damage: 5,  reach: 82, activeStart: 0.14, activeEnd: 0.22, maxTargetY: 90,  height: 'high', blockstun: 0.14, chip: 0, knockback: 0 },
  mediumAttack: { duration: 0.48, damage: 10, reach: 62, activeStart: 0.24, activeEnd: 0.33, maxTargetY: 90,  height: 'mid',  blockstun: 0.18, chip: 0, knockback: 0 },
  heavyAttack:  { duration: 0.72, damage: 16, reach: 96, activeStart: 0.32, activeEnd: 0.50, maxTargetY: 110, height: 'mid',  blockstun: 0.26, chip: 2, knockback: 340 },
  kick:         { duration: 0.52, damage: 12, reach: 67, activeStart: 0.13, activeEnd: 0.39, maxTargetY: 90,  height: 'low',  blockstun: 0.20, chip: 0, knockback: 240 },
};

// Hurtbox padrão (personagens sem configuração própria). 35 mantém os corpos
// comparáveis: o Plasmo (48) continua com alvo mais largo — trade-off do seu
// longo alcance — sem dar alcance grátis demais a quem o acerta.
export const HURTBOX_HALF_WIDTH = 35;

// Recuo empurrado ao bloquear (px) — o "recuo" físico da defesa. O bloqueio
// do FORTE empurra bem mais, deixando o impacto pesado visível (o médio/leve
// mantém o recuo curto de "um pouco para trás").
const BLOCK_PUSHBACK = 28;
const BLOCK_PUSHBACK_HEAVY = 46;
// Atrito do knockback (px/s²): velocidade de arremesso decai até parar.
const KB_FRICTION = 1200;

// Pulo travado: a direção e a velocidade horizontal são fixadas no IMPULSO.
// Depois de pular não dá mais para mudar o arco nem acelerar — segurar para o
// lado no ar não faz nada, e a velocidade é a escolhida no voo (andar: metade
// da caminhada; corrida: o impulso de 250 px/s é mantido). Pulo sem direção
// é reto, sem deslocar.
const AIR_JUMP_SPEED = WALK_SPEED / 2;

// Animação do pulo do Plasmo: 25 frames (arco completo da sheet 5×5).
// Os 16 primeiros cobrem o tempo de ar da física (vy 560 / g 1500 =
// 0,747 s ≈ 16 × 0,047); os 9 restantes são a recuperação de aterrissagem
// (splat → poça → reforma) que roda em solo, segurando o estado 'jump'.
// Exportado porque o kit padrão (roster.js) aponta para ele; cada
// personagem pode passar um `jumpAnim` próprio em options.
export const JUMP_ANIM = { frames: 25, frameTime: 0.047, airFrames: 16 };

// Reação de block: UMA jogada por bloqueio bem-sucedido, sem repetir enquanto
// o recuo é segurado. Começa no primeiro sprite com o escudo já formado e vai
// até o último da sheet (Plasmo: col 2, 8 frames a 6 fps = 1,33 s — sincrono
// com o estado `block` de src/characters/Plasmo.js, mesmo critério do JUMP_ANIM).
// A reação tem prioridade sobre andar/correr até terminar; depois, segurar para
// trás mostra 'walk' de novo (o input de block É caminhar para trás).
export const BLOCK_ANIM = { frames: 8, frameTime: 1 / 6 };
// Duração da reação de block do kit padrão (derivada acima). O Fighter usa
// a versão DERIVADA DO KIT (`this.blockAnimTime`) — este valor fica como
// referência/documentação do kit padrão.
export const BLOCK_ANIM_TIME = BLOCK_ANIM.frames * BLOCK_ANIM.frameTime;

// ── Postura (agachar/levantar), responsividade e WS/iWS ─────────────────
// Debounce de postura: o toque no agachar vale imediatamente (responsivo),
// mas a postura é SEGURADA por um tempo mínimo — um tap de 1 frame não faz
// o corpo piscar agachado/em pé (debounce honesto no agachar e no levantar).
export const CROUCH_DEBOUNCE = 0.06; // 60 ms (~4 frames a 60 Hz)
// Tempo de subida: depois que o debounce solta, o lutador fica nesta janela
// "levantando" — é nela que os golpes WS (While Standing) existem.
export const STAND_TIME = 0.15; // 150 ms (~9 frames a 60 Hz)
// Buffer de ataque: uma pressão registrada um pouco antes de o lutador poder
// agir (recuperação, stun, pouso, ar) dispara assim que ele pode — latência
// máxima de 1 pressão por borda de subida, sem auto-repeat.
export const ATTACK_BUFFER = 0.1;

// Estrutura dos golpes intermediários entre agachar e levantar. Os sprites
// e os dados definitivos serão criados depois; o Fighter já resolve as
// variantes e o estado visual por aqui.
//
// Formato (chave = nome base em ATTACKS):
//   WS_ATTACKS.lightAttack = {
//     data: { ...ATTACKS.lightAttack, duration: 0.3 }, // opcional
//     state: 'wsLightAttack',                          // atlas futura
//   }
//
// Se a variante não existir (hoje: todas), o golpe usa ATTACKS[nome] e o
// estado visual base — nenhum comportamento muda até os dados chegarem.
export const WS_ATTACKS = Object.freeze({});  // While Standing (levantando)
export const IWS_ATTACKS = Object.freeze({}); // Instant While Standing (agachado)

export class Fighter {
  /**
   * @param {object} [options]
   * @param {number} [options.renderScale] escala visual do sprite (1 = padrão)
   * @param {number} [options.spriteScale] escala SÓ do desenho (arte nativa); padrão = renderScale
   * @param {number} [options.hurtboxHalfWidth] meia-largura da hurtbox (px, mundo)
   * @param {number} [options.hurtboxHeight] altura da hurtbox (px, mundo)
   * @param {number} [options.maxHealth] vida máxima (padrão 100; fases usam mais)
   * @param {object} [options.attacks] kit de golpes (padrão: ATTACKS deste módulo)
   * @param {object} [options.jumpAnim] timings do estado 'jump' (padrão: JUMP_ANIM)
   * @param {object} [options.blockAnim] reação de block {frames, frameTime} (padrão: BLOCK_ANIM)
   * @param {object} [options.wsAttacks] variantes WS (levantando) — estrutura, padrão vazio
   * @param {object} [options.iwsAttacks] variantes iWS (agachado) — estrutura, padrão vazio
   */
  constructor(x, color, face, options = {}) {
    this.x = x; this.y = 0; this.vy = 0; this.color = color; this.face = face;
    this.maxHealth = options.maxHealth ?? 100;
    // Kit do personagem: golpes + tempos de animação. O padrão é o kit do
    // Plasmo (constantes deste arquivo) — um lutador novo passa o próprio
    // em options (ex.: Sable em src/characters/Sable.js) sem tocar aqui.
    this.attacks = options.attacks ?? ATTACKS;
    this.jumpAnim = options.jumpAnim ?? JUMP_ANIM;
    this.blockAnim = options.blockAnim ?? BLOCK_ANIM;
    this.blockAnimTime = this.blockAnim.frames * this.blockAnim.frameTime;
    // Estrutura WS/iWS: variantes de golpe por postura (sprites depois).
    this.wsAttacks = options.wsAttacks ?? WS_ATTACKS;
    this.iwsAttacks = options.iwsAttacks ?? IWS_ATTACKS;
    this.attackFrom = null;  // postura de origem do golpe: 'ws'|'iws'|null
    this.attackState = null; // estado visual do golpe (atlas WS/iWS futura)
    this.attackBuffer = null; // { name, time } — input buffer de ataque
    this.crouchTimer = 0;    // debounce: tempo mínimo agachado
    this.riseTimer = 0;      // janela "levantando" (WS)
    this.health = this.maxHealth; this.attack = null; this.attackName = null;
    this.attackHit = false; this.crouch = false; this.hitTimer = 0;
    this.jumpBuffer = 0; // janela em que um comando de pulo ainda vale ao aterrissar
    this.jumpDir = 0;    // direção travada no impulso do pulo (-1|0|1)
    this.jumpSpeed = 0;  // velocidade travada no impulso (px/s); encerra no pouso
    this.landingTimer = 0; // recuperação de aterrissagem (estado 'jump' em solo)
    this.blocking = false; // segurando o recuo: em postura de defesa
    this.blockTimer = 0;   // blockstun: travado após defender um golpe
    this.blockAnimTimer = 0; // reação visual de block: só após bloqueio bem-sucedido
    this.blockAnimPulse = false; // sinal de re-arm: novo bloqueio reinicia o play (Game.js)
    this.blockFx = 0;      // efeito visual de impacto do bloqueio (decai)
    this.blockFxPower = 1; // intensidade do efeito (1 normal, >1 = bloqueio do forte)
    this.blockFxSide = 1;  // lado do defensor onde o golpe foi bloqueado (+1/-1)
    this.kbVx = 0;         // knockback: velocidade de arremesso (px/s, decai)
    this.running = false;  // correndo neste frame (só para frente; animação 'run')
    this.justLanded = false; // aterrissou neste frame (ar → chão; fixa o x do oponente)
    this.prev = {};        // ações do frame anterior (debounce honesto)
    // Cada personagem tem tamanho e hurtbox próprios (Plasmo é 4× maior).
    this.renderScale = options.renderScale ?? 1;
    // Escala do desenho separada do "tamanho físico": kits com arte em
    // tamanho nativo (Sable) usam spriteScale sem encolher sombra/efeitos.
    this.spriteScale = options.spriteScale ?? null;
    this.hurtbox = {
      halfWidth: options.hurtboxHalfWidth ?? HURTBOX_HALF_WIDTH,
      height: options.hurtboxHeight ?? 120,
    };
  }
  /** Estado lógico atual — alimenta o SpriteAnimator. */
  getState() {
    // O estado visual do golpe permite que as variantes WS/iWS tenham atlas
    // própria (attackState); hoje ele é o nome base do golpe.
    if (this.attack) return this.attackState ?? this.attackName;
    if (this.hitTimer > 0) return 'hit';
    // Reação de block: só existe depois de um bloqueio bem-sucedido (uma vez
    // por bloqueio). Segurar para trás SEM golpe cai no walk/idle — não há
    // "postura de block" sem impacto, para nenhum personagem. Ela vence
    // crouch/walk: a sequência completa (8 sprites) joga uma vez — agachar
    // ou andar só volta quando o timer termina.
    if (this.blockAnimTimer > 0) return 'block';
    if (this.crouch) return 'crouch';
    if (this.y > 0 || this.landingTimer > 0) return 'jump';
    if (this.running) return 'run';
    return this.walking ? 'walk' : 'idle'; // andar é detectado pelo input
  }

  /**
   * Hitbox do frame atual do golpe, quando o kit declara caixas por frame
   * (`hitboxFrames`, em px do mundo relativos ao centro e ao chão).
   * Retorna undefined quando o kit usa só `reach` e null quando o frame atual
   * não tem caixa (golpe não conecta nesse frame).
   */
  getAttackHitbox() {
    const data = this.attack?.data;
    const frames = data?.hitboxFrames;
    if (!frames) return undefined;
    const frameTime = data.hitboxFrameTime ?? data.duration / frames.length;
    const index = Math.min(frames.length - 1,
      Math.max(0, Math.floor(this.attack.elapsed / frameTime + 1e-9)));
    return frames[index] ?? null;
  }

  /**
   * O golpe conecta? Com caixa por frame, exige sobreposição 2D real entre a
   * hitbox e a hurtbox do oponente (frame sem caixa não conecta); sem o
   * sistema de caixas, mantém o alcance horizontal simples (`reach`).
   */
  attackConnects(opponent, { reach, hitbox }) {
    if (hitbox === undefined) {
      return Math.abs(opponent.x - this.x) < reach + opponent.hurtbox.halfWidth;
    }
    if (hitbox === null) return false;
    const a = this.x + this.face * hitbox.near;
    const b = this.x + this.face * hitbox.far;
    const left = Math.min(a, b);
    const right = Math.max(a, b);
    const bodyLeft = opponent.x - opponent.hurtbox.halfWidth;
    const bodyRight = opponent.x + opponent.hurtbox.halfWidth;
    const bodyBottom = opponent.y;
    const bodyTop = opponent.y + opponent.hurtbox.height;
    return right > bodyLeft && left < bodyRight
      && hitbox.top > bodyBottom && hitbox.bottom < bodyTop;
  }

  /** O lutador está na janela de subida (levantando)? Golpes aqui são WS. */
  isRising() {
    return this.riseTimer > 0 && !this.crouch;
  }

  /**
   * Postura de origem do próximo golpe (estrutura WS/iWS):
   *   'iws' → agachado: o golpe sai "instantâneo" do agachar;
   *   'ws'  → levantando: golpe da janela de subida;
   *   null  → em pé normal (usa ATTACKS direto).
   */
  classifyAttack() {
    if (this.crouch) return 'iws';
    if (this.riseTimer > 0) return 'ws';
    return null;
  }

  /**
   * Inicia um golpe resolvendo a variante WS/iWS da estrutura.
   * Sem variante cadastrada, usa ATTACKS[name] e o estado visual base —
   * os spritesheets/valores definitivos entram depois só nos mapas.
   * @param {string} name chave de this.attacks
   * @param {'ws'|'iws'|null} [from] postura de origem
   */
  startAttack(name, from = null) {
    const table = from === 'ws' ? this.wsAttacks : from === 'iws' ? this.iwsAttacks : null;
    const variant = table?.[name];
    this.attack = { data: variant?.data ?? this.attacks[name], elapsed: 0 };
    this.attackName = name;
    this.attackState = variant?.state ?? name;
    this.attackFrom = from;
    this.attackHit = false;
    this.blocking = false;
    this.blockAnimTimer = 0; // atacar corta a reação de block
    this.running = false;    // atacar remove a velocidade da corrida
  }
  update(dt, actions, opponent) {
    this.hitTimer = Math.max(0, this.hitTimer - dt);
    this.blockTimer = Math.max(0, this.blockTimer - dt);
    this.blockAnimTimer = Math.max(0, this.blockAnimTimer - dt);
    this.blockFx = Math.max(0, this.blockFx - dt);
    if (this.blockFx === 0) this.blockFxPower = 1; // reseta junto com o fade
    const prev = this.prev; // ações do frame anterior → borda de subida
    this.running = false;   // recalculado no ramo de movimento; falso ao atacar
    this.justLanded = false; // vira true só no frame ar → chão (embaixo)

    // ── Buffer de ataque (responsividade máxima) ──
    // Registra a BORDA DE SUBIDA de cada golpe mesmo quando o lutador ainda
    // não pode agir (no meio de outro golpe, stun, pouso ou no ar). Assim
    // nenhuma pressão "some" por 1–2 frames de timing. O debounce continua
    // valendo: 1 pressão = no máximo 1 golpe; segurar a tecla não repete.
    for (const name of Object.keys(this.attacks)) {
      if (actions[name] && !prev[name]) this.attackBuffer = { name, time: ATTACK_BUFFER };
    }
    if (this.attackBuffer) {
      this.attackBuffer.time -= dt;
      if (this.attackBuffer.time <= 0) this.attackBuffer = null;
    }
    // Pulo: a borda também é registrada com o lutador ocupado (golpe/stun);
    // o impulso sai assim que ele pode agir, dentro da mesma janela de 0,1 s.
    if (actions.jump && !prev.jump) this.jumpBuffer = 0.1;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.attack) {
      this.attack.elapsed += dt;
      const { activeStart, activeEnd, reach, damage, maxTargetY, height, blockstun, chip, knockback } = this.attack.data;
      const hitbox = this.getAttackHitbox();
      // Acerto: sobreposição com a hitbox do frame (ou alcance `reach` nos
      // kits antigos) E oponente abaixo da altura máxima do golpe (pular
      // esquiva; o forte alcança pulos baixos).
      if (!this.attackHit && this.attack.elapsed >= activeStart && this.attack.elapsed <= activeEnd
        && opponent.y < maxTargetY
        && this.attackConnects(opponent, { reach, hitbox })) {
        // Só o golpe alto (high) passa por cima de quem agacha (esquiva real,
        // sem contato — pode acertar se o alvo levantar).
        const whiffsOverCrouch = height === 'high' && opponent.crouch;
        // Defesa válida: high/mid bloqueiam em ambas as posturas; o low
        // (chute) atinge agachado, porém só o block AGACHADO o segura —
        // quem bloqueia em pé leva o dano.
        const canBlock = opponent.blocking && (height !== 'low' || opponent.crouch);
        if (whiffsOverCrouch) {
          // Passa por cima: nada acontece (pode acertar se o alvo levantar).
        } else if (canBlock) {
          // Defendeu: chip (só o forte tira vida), blockstun e recuo empurrado.
          opponent.health -= chip;
          opponent.blockTimer = blockstun;
          // Reação visual: um play por bloqueio bem-sucedido (reinicia aqui).
          opponent.blockAnimTimer = opponent.blockAnimTime;
          opponent.blockAnimPulse = true; // re-arm: se a anterior ainda toca, rebobina (Game.js)
          const heavy = this.attackName === 'heavyAttack';
          opponent.x += (this.x >= opponent.x ? -1 : 1)
            * (heavy ? BLOCK_PUSHBACK_HEAVY : BLOCK_PUSHBACK);
          // Gatilho do efeito visual de impacto do bloqueio (0,28 s de brilho);
          // o forte dispara em potência maior (raio/faíscas/anel de choque).
          opponent.blockFx = 0.28;
          opponent.blockFxPower = heavy ? 1.8 : 1;
          opponent.blockFxSide = this.x >= opponent.x ? 1 : -1;
          this.attackHit = true;
        } else {
          opponent.health -= damage;
          opponent.hitTimer = 0.3;
          opponent.blockAnimTimer = 0; // golpe que furou: cancela a reação de block
          // Knockback: forte e chute arremessam quem é atingido (sem bloqueio)
          // na direção oposta ao atacante; o deslizamento com atrito acontece
          // na física abaixo, mesmo durante o hitstun.
          opponent.kbVx = (this.x >= opponent.x ? -1 : 1) * knockback;
          this.attackHit = true;
        }
      }
      if (this.attack.elapsed >= this.attack.data.duration) {
        this.attack = null;
        this.attackState = null;
        this.attackFrom = null;
      }
    } else {
      // Recuperação de aterrissagem: sem input até a animação do pulo acabar
      // (frames de splat → poça → reforma rodam em solo).
      const grounded = this.landingTimer <= 0;
      // Chão de verdade: no ar não existe controle (o pulo é travado no
      // impulso) — mover, agachar, atacar e bloquear exigem estar em solo.
      const onGround = grounded && this.y === 0;
      // Stun: blockstun e hitstun travam as MESMAS ações (mover, agachar,
      // pular e iniciar golpe). O knockback continua deslizando porque é
      // física fora deste ramo; o buffer de 0,1 s preserva uma pressão feita
      // perto do fim do stun (ela dispara assim que o lutador pode agir).
      const stunned = this.blockTimer > 0 || this.hitTimer > 0;
      // ── Postura: agachar/levantar com debounce ──
      // Agachar começa imediatamente (responsivo), mas é SEGURADO por
      // CROUCH_DEBOUNCE após soltar — um tap de 1 frame não pisca entre
      // agachado/em pé. Quando o debounce termina, abre a janela
      // "levantando" (STAND_TIME), onde existem os golpes WS.
      const wantsCrouch = onGround && !stunned && Boolean(actions.crouch);
      this.crouchTimer = Math.max(0, this.crouchTimer - dt);
      this.riseTimer = Math.max(0, this.riseTimer - dt);
      if (wantsCrouch) {
        this.crouch = true;
        this.crouchTimer = CROUCH_DEBOUNCE; // renova enquanto segura
        this.riseTimer = 0;                 // re-agachar cancela a subida
      } else if (this.crouch) {
        if (this.crouchTimer > 0) this.crouch = true; // debounce: não levanta
        else {
          this.crouch = false;
          this.riseTimer = onGround ? STAND_TIME : 0; // janela WS
        }
      }
      // Agachar NÃO corta a reação de block: a sequência completa joga uma
      // vez por bloqueio (inclusive no bloqueio agachado); a guarda baixa
      // só volta quando o timer termina (getState prioriza a reação).
      // Corrida: só para frente (na direção do oponente, `this.face`), fora
      // de agachar, blockstun e hitstun. No ar a velocidade do impulso é
      // mantida (pulo corrido) mas `running` fica false — a animação é 'jump'.
      // Boolean() é obrigatório: o InputManager só cria a chave quando a ação
      // é usada, então soltar a direita deixa `{ right: false }` com `left`
      // undefined. `undefined !== false` daria "andando" parado (walk no idle).
      const moving = Boolean(actions.left) !== Boolean(actions.right);
      const dir = actions.right ? 1 : actions.left ? -1 : 0;
      const forward = moving && dir === this.face;
      const canRun = onGround && !stunned
        && !this.crouch && Boolean(actions.run) && forward;
      this.running = canRun && this.y === 0;
      // Pulo: consome o buffer de 0,1 s (a borda foi registrada no topo do
      // update, então um pulo pressionado durante um golpe também vale).
      if (this.jumpBuffer > 0 && this.y === 0 && grounded && !stunned) {
        this.vy = 620;  // antes 565; arco mais alto para garantir atravessada completa por cima
        this.jumpBuffer = 0;
        this.blockAnimTimer = 0; // pular corta a reação de block
        // Direção travada no impulso: no ar não dá para mudar o arco nem a
        // velocidade. Sem direção (ou duas direções), o pulo é reto no lugar.
        this.jumpDir = actions.right && !actions.left ? 1
          : actions.left && !actions.right ? -1 : 0;
        // Corrida antes do pulo mantém o impulso (250 px/s) no ar.
        this.jumpSpeed = this.running ? RUN_SPEED : AIR_JUMP_SPEED;
      }
      // ── Ataques: consome o buffer (1 borda de subida = 1 golpe) ──
      // A postura no momento da execução decide a variante (WS/iWS); sem
      // dados cadastrados, o golpe usa ATTACKS e o estado visual base.
      if (onGround && !stunned && this.attackBuffer) {
        const { name } = this.attackBuffer;
        this.attackBuffer = null;
        this.startAttack(name, this.classifyAttack());
      }
      // Movimento DEPOIS do ataque: começar um golpe corta a velocidade da
      // corrida — no frame em que o golpe sai o lutador não desliza a 250 px/s.
      if (onGround && !stunned && !this.crouch && !this.attack) {
        const speed = canRun ? RUN_SPEED : WALK_SPEED;
        if (actions.left) this.x -= speed * dt;
        if (actions.right) this.x += speed * dt;
      }
      this.walking = onGround && !stunned && moving && !this.crouch && !this.attack;
      // Defesa tradicional = recuo: segurar a direção que se afasta do
      // oponente (no chão, sem atacar). Em pé bloqueia high/mid; agachado
      // bloqueia mid/low — a checagem de acerto aplica a tabela.
      const away = opponent.x >= this.x ? -1 : 1;
      const holdingBack = away > 0 ? actions.right : actions.left;
      this.blocking = onGround && !stunned && !this.attack && holdingBack;
    }
    const wasAir = this.y > 0;
    this.vy -= 1500 * dt;
    this.y = Math.max(0, this.y + this.vy * dt);
    // Movimento horizontal durante o pulo: vem do IMPULSO travado no voo
    // (`jumpDir`/`jumpSpeed`) — atravessa o oponente quando a direção escolhida
    // aponta para ele, e o input não altera mais o arco nem a velocidade.
    const inAir = this.y > 0 && !this.attack && !this.crouch;
    if (inAir) {
      // Pulo travado (2026-11-24): a direção e a velocidade vêm do impulso.
      // O input não altera o arco — só o impulso definido no voo move o corpo.
      this.x += this.jumpDir * this.jumpSpeed * dt;
    }
    // Knockback: deslize para trás com atrito (vale mesmo em hitstun; não é
    // input do jogador — o jogador recupera o controle quando o stun acaba).
    if (this.kbVx !== 0) {
      this.x += this.kbVx * dt;
      const drop = KB_FRICTION * dt;
      this.kbVx = Math.abs(this.kbVx) <= drop ? 0 : this.kbVx - Math.sign(this.kbVx) * drop;
    }
    if (this.y === 0) {
      this.vy = 0;
      if (wasAir) {
        // Pouso: segura o estado 'jump' até a animação terminar no solo.
        this.landingTimer = Math.max(0, this.jumpAnim.frames * this.jumpAnim.frameTime
          - this.jumpAnim.airFrames * this.jumpAnim.frameTime);
        this.justLanded = true; // frame ar → chão: Game fixa o x do oponente
        this.jumpDir = 0; // impulso encerra no pouso
        this.jumpSpeed = 0;
      }
    }
    this.landingTimer = Math.max(0, this.landingTimer - dt);
    this.prev = { ...actions }; // guarda para o debounce do próximo frame
  }
}
