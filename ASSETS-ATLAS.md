# Atlas de sprites e pipeline de animação — Universe Showdown

> Documento do formato de animação, do pipeline de arte e do inventário atual de sprites.
> **Atualizado em:** 2026-11-23.
> **Estado:** Plasmo com arte real por estado; oponente em atlas placeholder; arena procedural; sem áudio.

## 1. Decisão de formato

O projeto usa **spritesheet (atlas) controlada por código**. Cenários usam desenho procedural + camadas parallax em Canvas. Vídeo e GIF ficam descartados: não permitem pausar no frame exato da hitbox nem trocar de estado no meio do movimento.

Existem dois modelos de atlas, com o mesmo runtime:

| Modelo | Uso atual | Célula | Organização |
|---|---|---|---|
| **Placeholder procedural** | Oponente e fallback | 96 × 96 | Grade fixa 19 × 6 (1824 × 576). |
| **Arte real por estado** | Plasmo (Player 01) | Variável por estado | Uma PNG por estado, com `frameWidth`/`frameHeight`/`columns` próprios. |

O runtime (`SpriteAnimator`) não precisa saber qual modelo está em uso: cada estado pode declarar sua própria imagem e dimensões; quando não declara, herda `meta`.

## 2. Modelo placeholder — grade 96 × 96

`src/characters/animations.js` descreve a grade fixa de **19 colunas × 6 linhas** → imagem de **1824 × 576 px**. `src/characters/PlaceholderAtlas.js` desenha a atlas inteira em um canvas offscreen, com bonecos procedurais, sem arquivo de imagem.

```text
col:  0    1    2    3    4    5    6    7   ...  10  ...  15  ...  18
row 0 [idle idle idle idle|walk walk walk walk walk walk|run run run run run run ...]
row 1 [jump jump|crch crch|block block|hit hit hit| (vago) ]
row 2 [leve leve leve leve leve leve| (vago) ... ]
row 3 [médio ... 11 frames ... ]
row 4 [forte ... 19 frames ... ]
row 5 [chute ... 13 frames ... ]
```

Regras do modelo placeholder:

- Cada célula é desenhada com o personagem **de frente para a direita**.
- A base da célula é a linha do chão: `pivotY = 96`, `pivotX = 48`.
- O espelhamento para a esquerda é feito em runtime por `scale(face, 1)`.
- Frames ativos recebem uma marca ciano no topo da célula (depuração).
- Dois canvas são gerados em `Game.setupAnimators()`: um por lutador.

Estados do placeholder:

| Estado | Frames | fps/`frameTime` | Loop |
|---|---:|---|---|
| `idle` | 4 | 8 fps | Sim |
| `walk` | 6 | 12 fps | Sim |
| `run` | 6 | 20 fps | Sim |
| `jump` | 2 | 6 fps | Não |
| `crouch` | 2 | 8 fps | Sim |
| `block` | 2 | 8 fps | Não |
| `hit` | 3 | 12 fps | Não |
| `lightAttack` | 6 | 0,28/6 s | Não |
| `mediumAttack` | 11 | 0,48/11 s | Não |
| `heavyAttack` | 19 | 0,72/19 s | Não |
| `kick` | 13 | 0,52/13 s | Não |

## 3. Modelo de arte real — uma atlas por estado

Cada estado do Plasmo tem seu próprio PNG em `public/assets/characters/plasmo/`. O estado declara, em `src/characters/Plasmo.js`:

- `image`: nome do PNG;
- `frames`, `columns`;
- `frameWidth`, `frameHeight`;
- `pivotX`, `pivotY`;
- `fps` (estados cíclicos) ou `frameTime` (golpes e pulo);
- `loop`;
- `activeFrom`/`activeTo` (golpes);
- `frameAnchors` (âncora horizontal por frame).

Exemplo reduzido:

```js
idle: {
  image: 'idle.png',
  row: 0, col: 0, frames: 12, columns: 12,
  frameWidth: 320, frameHeight: 320,
  pivotX: 160, pivotY: 320,
  fps: 8, loop: true,
  frameAnchors: [154.2, 154.2, 157.9, /* ... */],
}
```

### Formato do JSON de animação

O formato continua compatível com JSON e com o template `public/assets/characters/knight/knight.json`. O runtime lê `meta.frameWidth`/`meta.frameHeight` e aceita sobrescritas por estado.

```jsonc
{
  "meta": {
    "image": "knight.png",
    "frameWidth": 96,
    "frameHeight": 96,
    "columns": 19,
    "rows": 6,
    "pivotX": 48,
    "pivotY": 96
  },
  "states": {
    "idle": {
      "row": 0, "col": 0, "frames": 4, "fps": 8, "loop": true
    },
    "lightAttack": {
      "row": 2, "col": 0, "frames": 6,
      "frameTime": 0.0467, "loop": false,
      "activeFrom": 2, "activeTo": 3
    },
    // Exemplo de sobrescrita por estado: valores de célula do Plasmo.
    "jump": {
      "row": 0, "col": 0, "frames": 25, "columns": 25,
      "frameWidth": 161, "frameHeight": 133,
      "pivotX": 80, "pivotY": 133,
      "frameTime": 0.047, "loop": false
    }
  }
}
```

| Campo | Significado |
|---|---|
| `row`, `col`, `frames` | Posição e extensão do estado na grade. |
| `columns` | Colunas da atlas do estado; usado para calcular a posição linear. |
| `frameWidth`, `frameHeight` | Tamanho da célula daquele estado. |
| `fps` | Velocidade de estados cíclicos (idle, walk, crouch) e da reação `block` (6 fps). |
| `frameTime` | Duração de **cada** frame em segundos; usada em golpes para que a animação dure exatamente a duração do golpe. |
| `loop` | Reinicia ao terminar (só idle/walk/run/crouch; `block` é one-shot, `loop: false`). |
| `activeFrom`, `activeTo` | Índices de frames ativos (contato visual). |
| `frameAnchors` | Pivô horizontal **por frame** (px dentro da célula). |
| `anchorX` | Pivô horizontal constante do estado (usado por Sable/Plantsfleshx). |
| `groundOffset` | Margem vazia abaixo dos pés (px da fonte); desloca o desenho para baixo até o chão. |
| `frameOffsetsY` | Deslocamento vertical **por frame** (px da fonte); usado no pulo da Sable para cancelar a elevação desenhada. |
| `meta.artFacing` | Para que lado a **arte nativa** olha (`1` = direita, padrão; `-1` = esquerda, Plantsfleshx). O desenho multiplica `face` por esse valor. |

## 4. Inventário atual das atlases

### 4.1 Plasmo

Fonte de verdade: `src/characters/Plasmo.js`. Dimensões conferidas nos PNGs em `public/assets/characters/plasmo/`.

`meta` guarda apenas defaults; cada estado declara a própria célula (ver tabela).

| Estado | Arquivo | Imagem | Célula | Frames | Timing | Loop | Ativo |
|---|---|---|---:|---:|---|---|---|
| `idle` | `idle.png` | 3840 × 320 | 320 × 320 | 12 | 8 fps | Sim | — |
| `walk` | `walk.png` | 2240 × 320 | 320 × 320 | 7 | 10 fps | Sim | — |
| `run` | `walk.png` | 2240 × 320 | 320 × 320 | 7 | 20 fps | Sim | — |
| `jump` | `jump.png` | 4025 × 133 | 161 × 133 | 25 | `frameTime = 0,047` | Não | — |
| `crouch` | `crouch.png` | 3520 × 320 | 320 × 320 | 11 | 10 fps | Sim | — |
| `block` | `block.png` | 3200 × 320 | 320 × 320 | 8 (células 2→9) | 6 fps | Não | — |
| `hit` | `hit.png` | 2880 × 320 | 320 × 320 | 9 | 30 fps | Não | — |
| `lightAttack` | `lightAttack.png` | 3200 × 320 | 320 × 320 | 10 | `frameTime = 0,028` | Não | 5–7 |
| `mediumAttack` | `mediumAttack.png` | 3200 × 320 | 320 × 320 | 10 | `frameTime = 0,048` | Não | 5–6 |
| `heavyAttack` | `heavyAttack.png` | 5120 × 320 | 320 × 320 | 16 | `frameTime = 0,045` | Não | 7–11 |
| `kick` | `kick.png` | 1280 × 320 | 320 × 320 | 4 | `frameTime = 0,13` | Não | 1–2 |

Observações:

- `run` reutiliza `walk.png` a 20 fps com as mesmas âncoras; não existe sheet própria de corrida.
- `block` (sheet correta de 2026-11-23, 1 × 10, 10 poses) usa retângulos manuais por frame na extração: a grade da sheet é irregular (~120 px/pose), então o corte uniforme de `floor(1195/10)` cortaria a pose 8. O runtime consome só as células 2→9 (**8 frames**, `col: 2, frames: 8`): a pose 0–1 é o escudo se formando antes do impacto, então a reação começa já com o escudo formado e termina no último sprite — one-shot `loop: false`, disparada apenas em bloqueio bem-sucedido (`blockAnimTimer`, contrato em `tests/blockanim.test.mjs`). `hit` (sheet de 2026-11-20, 5 × 2, 9 poses) herdou a célula 320 × 320 que era do `block` — os dois estados declaram `frameWidth`/`frameHeight` próprios. `hit` roda a 30 fps para cobrir as 9 poses nos 0,3 s de hitstun.
- `jump` tem 25 frames: os 16 primeiros cobrem o tempo de ar da física; os 9 restantes são a recuperação de aterrissagem em solo (`airFrames = 16` em `Fighter.js`).
- Não há estados `victory`/`defeat` nem animação de nocaute.

### 4.2 Sable

Fonte de verdade: `src/characters/Sable.js`. PNGs em `public/assets/characters/sable/`, importados **como estão** por `scripts/import-sable.ps1` a partir das spritesheets transparentes do autor (uma folha por estado + `meta.json`; ver CREDITS.md).

A arte **não é recortada nem reescalada** no import. Cada estado declara a própria célula: `frameWidth` × `frameHeight`, `columns` e `anchorX` (pivô do corpo em px da fonte). O `meta` guarda apenas os defaults do idle; nenhuma célula é compartilhada entre estados de tamanhos diferentes.

| Estado | Arquivo | Célula | Frames | `anchorX` | Timing | Loop | Ativo |
|---|---|---:|---:|---:|---|---|---|
| `idle` | `idle.png` | 88 × 176 | 6 | 41 | 8 fps | Sim | — |
| `walk` | `walk.png` | 100 × 172 | 7 | 48,6 | 10 fps | Sim | — |
| `run` | `run.png` | 142 × 157 | 5 | 72 | 14 fps | Sim | — |
| `jump` | `jump.png` | 102 × 184 | 5 | 50 | `frameTime = 0,2` | Não | — |
| `crouch` | `crouch.png` | 80 × 99 | 3 | 35 | 8 fps | Não | — |
| `block` | `block.png` | 149 × 198 | 4 | 68,6 | 6 fps | Não | — |
| `hit` | `hit.png` | 154 × 183 | 6 | 70 | 20 fps | Não | — |
| `lightAttack` | `lightAttack.png` | 127 × 145 | 2 | 54 | `frameTime = 0,14` | Não | 1–1 |
| `mediumAttack` | `mediumAttack.png` | 202 × 194 | 4 | 64,5 | `frameTime = 0,12` | Não | 2–2 |
| `heavyAttack` | `heavyAttack.png` | 203 × 206 | 4 | 66 | `frameTime = 0,18` | Não | 1–2 |
| `kick` | `heavyAttack.png` | 203 × 206 | 4 | 66 | `frameTime = 0,13` | Não | 1–2 |
| `rise` | `rise.png` | 82 × 162 | 3 | 39,6 | `frameTime = 0,05` | Não | (não pedido) |
| `walkBack` | `walkBack.png` | 121 × 146 | 4 | 47 | 8 fps | Sim | (não pedido) |

Observações:

- **Escala:** a arte é usada no tamanho nativo; o desenho aplica `SABLE_SPRITE_SCALE = 96 / 168 ≈ 0,5714` (`spriteScale` no kit) para o conteúdo de pé ficar em ~96 px, como o Plasmo. `renderScale` continua `1`, então sombra, hurtbox, rótulo e efeitos não encolhem junto.
- **Pivô:** `anchorX` é o eixo do corpo (pés/tronco plantados), constante por estado — o corpo não desliza entre frames. Em células largas por causa do golpe (ex.: `mediumAttack`, 202 px), o corpo fica à esquerda do centro (64,5), e não no meio da célula; no impacto do forte a arte já desenha o avanço do corpo para a frente.
- **Chão:** a base da célula é a linha do chão. No `jump`, a folha desenha o corpo subindo dentro da célula; `frameOffsetsY` (margem vazia abaixo dos pés medida por projeção alfa: `[0, 26, 61, 22, 0]`) desce cada frame por esse valor, então os pés seguem **só** o `f.y` da física e a elevação desenhada não é somada. A pose (pernas recolhidas no ápice) continua a da arte.
- `kick` **não tem arte própria na fonte**: reutiliza `heavyAttack.png` (a fonte não tem chute) — substituição explícita em `Sable.js`, como `run → walk` no Plasmo. Não existe `kick.png` nesta pasta.
- `rise` (3 poses de levantar) e `walkBack` (4 poses de andar para trás) foram importados e estão prontos, mas o `Fighter` ainda não pede esses estados: levantar usa a janela WS + idle e andar para trás usa `walk` espelhado.
- `jump`: 4 frames no ar (4 × 0,2 = 0,8 s = voo medido da física com impulso `vy = 620`) + frame de pouso segurado no chão pelo `landingTimer` (`SABLE_JUMP_ANIM`, `airFrames: 4`). O ápice físico (0,413 s) cai no frame 2.
- `block`: 4 frames com a guarda já formada no frame 0 e a aura crescendo até o escudo completo. `SABLE_BLOCK_ANIM = { frames: 4, frameTime: 1/3 }` — **mesma duração total** do kit padrão (8 × 1/6 s) para o tempo de recuperação de bloqueio não mudar.
- `crouch` desce uma vez e trava na pose mais funda (`loop: false`); a folha progride de em pé-parcial → fundo, então em loop ficaria "pulsando".
- `hit` tem 6 frames em 0,3 s (fps 20) = mesma duração de hitstun do Plasmo.
- `hurtbox.height` (105) só posiciona rótulo/debug; o combate usa `halfWidth` (42).

### 4.3 Plantsfleshx

Fonte de verdade: `src/characters/Plantsfleshx.js`. PNGs em `public/assets/characters/plantsfleshx/`, importados **como estão** por `scripts/import-plantsfleshx.ps1` a partir da pasta externa `plantshx_nobg` (uma folha transparente por movimento, **sem** `meta.json`; ver CREDITS.md).

A fonte não declara a grade: colunas, linhas e células foram medidas por projeção alfa e são declaradas por estado junto com `anchorX` (eixo do corpo) e `groundOffset` (margem vazia abaixo dos pés). Nenhuma célula é compartilhada entre folhas de tamanhos diferentes.

| Estado | Arquivo | Célula | Grade | Frames | `anchorX` | `groundOffset` | Timing | Loop | Ativo |
|---|---|---:|---:|---:|---:|---:|---|---|---|
| `idle` | `walk.png` | 482,67 × 362 | 3 × 3 | 1 | 264,3 | 19 | 4 fps | Sim | — |
| `walk` | `walk.png` | 482,67 × 362 | 3 × 3 | 9 | 264,3 | 19 | 10 fps | Sim | — |
| `run` | `walk.png` | 482,67 × 362 | 3 × 3 | 9 | 264,3 | 19 | 14 fps | Sim | — |
| `jump` | `jump.png` | 384 × 341,33 | 4 × 3 | 12 | 250 | 11 | `frameTime = 0,103` | Não | — |
| `crouch` | `crouch.png` | 512 × 512 | 3 × 2 | 6 | 287 | 54 | 8 fps | Não | — |
| `block` | `block.png` | 307,2 × 512 | 5 × 2 | 10 | 181,5 | 54 | `frameTime = 2/15` | Não | — |
| `hit` | `hit.png` | 512 × 341,33 | 3 × 3 | 9 | 280,2 | 6 | 30 fps | Não | — |
| `lightAttack` | `lightAttack.png` | 384 × 341,33 | 4 × 3 | 12 | 234 | 25 | `frameTime = 0,28/12` | Não | 4–6 |
| `mediumAttack` | `mediumAttack.png` | 384 × 341,33 | 4 × 3 | 12 | 229 | 32 | `frameTime = 0,48/12` | Não | 4–7 |
| `heavyAttack` | `heavyAttack.png` | 384 × 341,33 | 4 × 3 | 12 | 235,2 | 24 | `frameTime = 0,72/12` | Não | 5–7 |
| `kick` | `mediumAttack.png` | 384 × 341,33 | 4 × 3 | 12 | 229 | 32 | `frameTime = 0,52/12` | Não | 3–8 |

Observações:

- **Escala:** a arte é usada no tamanho nativo; `PLANT_SPRITE_SCALE = 113 / (343 × 1,1) ≈ 0,2995` (`spriteScale` no kit) deixa o conteúdo de pé em ~113 px no mundo — um pouco maior que a Sable (105) e menor que o chefe. `renderScale = 1,1` fica só para sombra/rótulo.
- **Pivô:** `anchorX` é a mediana do centro dos pés nas poses do estado. Células largas por causa do golpe mantêm o corpo à esquerda do centro (ex.: `mediumAttack`, 384 px de célula, corpo em 229).
- **Orientação:** as folhas nativas olham para a **esquerda** — o oposto do Plasmo e da Sable, que olham para a direita. `PLANT_DATA.meta.artFacing = -1` declara isso e o `SpriteAnimator` multiplica `face` pelo valor: com o oponente à direita (`face = -1`) a arte é desenhada como está (olhando para a esquerda); com o oponente à esquerda (`face = 1`) ela é espelhada. Sem esse ajuste o lutador ficava de costas para o adversário.
- **Chão:** a fonte tem margem vazia abaixo dos pés, variável por folha. `groundOffset` (px da fonte) desloca o desenho para baixo no `SpriteAnimator.draw` (`-sh + groundOffset`), então os pés caem na linha do chão em vez de flutuarem. O valor é a mediana da margem; pequenas diferenças entre frames ficam abaixo de ~1 px no mundo.
- `idle` usa o **primeiro frame do walk** (pose neutra) — a fonte não tem folha parada. `run` reutiliza o walk a 14 fps. `kick` reutiliza a arte do `mediumAttack` com o timing do chute de `ATTACKS`; não existe `kick.png`.
- **Hitbox por frame:** fraco/médio/forte declaram `hitboxFrames` com a caixa desenhada em verde nas folhas `*_fix.png`. A caixa é convertida dos pixels da fonte para o mundo (mesma escala do desenho, incluindo `groundOffset`) e acompanha o membro que ataca: leve nos frames 4–6, médio 4–7 e forte 5–7. Dano, duração, altura, blockstun, chip e knockback continuam os de `ATTACKS`; `reach` guarda a maior borda dianteira (leve/médio 70,83, forte 65,96) para a CPU e o debug. O chute (arte do médio) mantém o alcance simples de 104.
- `jump`: 8 frames no ar a 0,103 s = 0,824 s (voo medido da física ≈ 0,827 s) + 4 frames de pouso (`PLANT_JUMP_ANIM`, `airFrames: 8`).
- `block`: 10 frames a 2/15 s = 1,333 s — **mesma duração total** do kit padrão (8 × 1/6 s), sem vantagem de recuperação.
- `hit`: 9 frames a 30 fps = 0,3 s de hitstun.
- `crouch` trava na pose mais funda (`loop: false`).
- `hurtbox.height` (125) só posiciona rótulo/debug; o combate usa `halfWidth` (52).

## 5. Âncora por frame (`frameAnchors`)

O desenho ancora em `-anchorX`, não no centro da célula. `getFrameRect()` resolve a prioridade:

```text
frameAnchors[i] → anchorX (estado) → pivotX (meta)
```

Como o `scale(face, 1)` do renderer gira em torno desse ponto, o corpo permanece no mesmo eixo do lutador ao trocar de face — só braços e pernas trocam de lado. Sem isso, o sprite “pula” lateralmente ao virar.

- Placeholder (grade 96 × 96, corpo centrado): `pivotX = 48` já é a âncora.
- Plasmo: cada estado tem `frameAnchors` medido frame a frame como a média horizontal dos pixels visíveis (`A > 20`), porque o corpo muda de posição entre poses (pulo, golpes).
- Sable: cada estado declara um `anchorX` CONSTANTE — o eixo do corpo (pés/tronco plantados) em px da fonte. A célula pode ser larga por causa do golpe (ex.: `mediumAttack` 202 px), então o pivô não é o centro da célula; usar a âncora do corpo mantém o lutador no eixo ao virar e evita deslizar entre frames.
- Plantsfleshx: mesma ideia da Sable (`anchorX` constante = mediana dos pés), mais `groundOffset` quando a célula tem margem vazia embaixo. O pulo do Plasmo é o caso mais crítico de âncora por frame; nos kits importados o pivô constante já acompanha o corpo porque as folhas foram desenhadas com o mesmo eixo.
- Regenerar após trocar os PNGs:

  ```powershell
  powershell -File scripts/measure-anchors.ps1   # Plasmo (mapa fixo, imprime frameAnchors)
  powershell -File scripts/import-sable.ps1      # Sable (copia as folhas como estão)
  powershell -File scripts/import-plantsfleshx.ps1 # Plantsfleshx (copia as folhas como estão)
  ```

  No Plasmo, copie os arrays `frameAnchors` para `src/characters/Plasmo.js`. Na Sable e no Plantsfleshx, ajuste `anchorX`/`groundOffset` por estado nos arquivos de dados (o import não mede nem altera pixels).

O teste `tests/mirror.test.mjs` confere que todo estado do Plasmo tem `frameAnchors.length === frames` e que todo estado da Sable declara um `anchorX` dentro da própria célula; `tests/plantsfleshx.test.mjs` faz o mesmo para o Plantsfleshx e valida o `groundOffset`. `run` reutiliza as âncoras de `walk` no Plasmo.

## 6. Sincronia com a hitbox

`activeFrom`/`activeTo` devem casar com `activeStart`/`activeEnd` de `ATTACKS` (`src/fighters/Fighter.js`):

```text
activeFrom = floor(activeStart / frameTime)     frame em que a janela começa
activeTo   = ceil(activeEnd   / frameTime) - 1  último frame com tempo > activeStart
```

`activeEnd` é o FIM da janela: se ele cai exatamente no início de um frame (ex.: chute, 0,39 s = início do frame 3), esse frame **não** é ativo — por isso o `ceil(…) - 1`. O `ε = 1e-9` nas bordas absorve erro de ponto flutuante (`0,39 / 0,13 = 3,0000…1`). Com `frameTime = duração / frames`, a fórmula é equivalente a `(activeStart / duration) × frames` e reproduz **todos** os valores do Plasmo, da Sable e do Plantsfleshx — contrato verificado em `tests/sable.test.mjs` e `tests/plantsfleshx.test.mjs`.

Mapeamento atual (Plasmo):

| Golpe | Duração | Janela ativa | Frames | `activeFrom`–`activeTo` |
|---|---:|---:|---:|---:|
| Leve | 0,28 s | 0,14–0,22 s | 10 | 5–7 |
| Médio | 0,48 s | 0,24–0,33 s | 10 | 5–6 |
| Forte | 0,72 s | 0,32–0,50 s | 16 | 7–11 |
| Chute | 0,52 s | 0,13–0,39 s | 4 | 1–2 |

Sable (mesmos tempos de `ATTACKS`, menos frames por golpe): leve 1–1 (2 f × 0,14), médio 2–2 (4 f × 0,12), forte 1–2 (4 f × 0,18) e chute 1–2 (4 f × 0,13, arte do forte).

Plantsfleshx (12 frames por golpe, `frameTime = duração/12`): leve 4–6, médio 4–7, forte 5–7 — os mesmos frames com caixa nas folhas `*_fix.png` — e chute 3–8 (arte do médio). Os golpes fraco/médio/forte usam `hitboxFrames` 2D; o chute continua no alcance simples.

Quando o golpe for reajustado no combate, recalcular os índices aqui e em `Plasmo.js`/`Sable.js`/`Plantsfleshx.js`. O critério de aceite é: **o frame de contato visual coincide com a janela em que a hitbox causa dano**.

### 6.1 Postura, WS e iWS (estrutura)

O `Fighter` tem uma máquina de postura com debounce e a estrutura dos golpes intermediários entre agachar e levantar (`src/fighters/Fighter.js`):

| Constante | Valor | Papel |
|---|---:|---|
| `CROUCH_DEBOUNCE` | 0,06 s | postura mínima agachada após soltar — o agachar em si é imediato |
| `STAND_TIME` | 0,15 s | janela "levantando" (WS) aberta depois do debounce |
| `ATTACK_BUFFER` | 0,1 s | buffer de ataque (e pulo) por borda de subida, sem auto-repeat |

- `classifyAttack()` devolve `'iws'` (agachado), `'ws'` (levantando) ou `null` (em pé); `isRising()` expõe a janela de subida.
- `WS_ATTACKS` / `IWS_ATTACKS` mapeiam o nome base do golpe para `{ data?, state? }`: `data` sobrescreve `ATTACKS[nome]` (timings/alcance próprios) e `state` aponta para a atlas futura (`wsLightAttack`…). **Vazios hoje** ⇒ o golpe usa os dados e o estado base, sem mudança de balanceamento.
- Sprites: quando as folhas WS/iWS existirem, o estado entra em `Sable.js`/`Plasmo.js` com o nome declarado em `state` e a extração segue o pipeline da §8.

**CPU e postura.** `CPUController.attackPool()` consulta a postura do próprio lutador a cada decisão: `profile.iws` quando agachado, `profile.ws` quando levantando e `profile.allowedAttacks` em pé (os dois primeiros são opcionais; ausência = fallback). Perfis com `punish` também tratam a janela de subida como abertura: `RISE_PUNISH_ORDER` (`kick` → leve → médio → forte) entra antes de a postura fechar e o estado aparece no debug como `punish-rise:<golpe>`. A ordem padrão de punição de hitstun/recuperação continua `ATTACK_ORDER` (mais forte possível).

## 7. Pipeline de desenho (runtime)

```text
Game.update(dt)  ← passo fixo 1/60 s
 ├─ Fighter.update(dt)              lógica: estado, física, hitbox
 ├─ animator.setState(f.getState()) muda de estado se necessário
 └─ animator.update(dt)             avança índice de frame (fps/frameTime)

CanvasRenderer.render()
 ├─ animator.getFrameRect()  → (sx, sy, sw, sh) da célula atual
 └─ animator.draw(ctx, x, groundY, face, scale)
      translate(x, groundY) → scale(face × scale, scale) →
      drawImage(image, sx, sy, sw, sh, -anchorX, -sh + groundOffset + frameOffsetsY, sw, sh)
```

Pontos-chave:

- A animação avança **na simulação**, não no `requestAnimationFrame`; o frame nunca fica atrelado à taxa de renderização.
- `groundOffset` (opcional, px da fonte) desloca o desenho para baixo quando a folha tem margem vazia abaixo dos pés; sem ele a base da célula é a linha do chão.
- `frameOffsetsY` (opcional, array por frame) faz o mesmo por frame — no pulo da Sable cancela a elevação desenhada (`[0, 26, 61, 22, 0]`) para os pés seguirem só o `f.y`.
- Estados não-loop (`hit`, golpes, `jump`) congelam no último frame.
- `animator.isActive()` indica que o frame atual é de contato; o renderer usa isso para a marca visual.
- O renderer escolhe a imagem do estado atual (`stateImages.get(stateName)`) e cai para a atlas placeholder quando a arte daquele estado ainda não carregou.
- O carregamento das PNGs do Plasmo é assíncrono; o placeholder cobre o intervalo até a imagem estar disponível.

## 8. Pipeline de produção dos sprites

### Plasmo — `scripts/extract-plasmo.ps1`

O script documenta o processo usado:

1. Origem: spritesheets em JPEG, com fundo preto e grades variadas.
2. Chroma key para remover o fundo.
3. Recorte por bounding box de cada frame.
4. Normalização por uma escala global (`96 / 191`), preservando a proporção relativa entre poses.
5. Montagem de **uma atlas por estado**, com pés na base da célula e personagem olhando para a direita.
6. Medição das âncoras por frame com `scripts/measure-anchors.ps1`.

Limitações do pipeline:

- Os dois scripts são PowerShell e dependem de Windows.
- Os caminhos padrão apontam para a máquina do autor e precisam ser parametrizados.
- O script de extração assume JPEGs de origem e parâmetros de célula próprios; a atlas final é específica do Plasmo.
- Não há automação em CI para regenerar ou validar as imagens.

### Sable — `scripts/import-sable.ps1`

1. Origem: spritesheets PNG com **fundo transparente** (uma folha por estado) + `meta.json` com `frames`/`frame_w`/`frame_h` — parâmetro `-Source` (a pasta é externa ao repositório; ver CREDITS.md).
2. Valida cada folha contra a `meta.json` (largura = `frames × frame_w`, altura = `frame_h`).
3. **Copia a folha como está** para `public/assets/characters/sable/` com o nome do estado (`idle.png`, `walk.png`, …). Não há recorte, reescala nem edição de pixels.
4. As células e o pivô de corpo (`anchorX`) são declarados por estado em `src/characters/Sable.js`; `SABLE_SPRITE_SCALE = 96 / altura_de_pé_do_idle` (0,5714) é aplicada no desenho pelo renderer.
5. Remove `kick.png` órfão (o kick usa a arte do `heavyAttack`).

Validação: `tests/sable.test.mjs` confere, para cada estado, que o PNG existe, que suas dimensões batem com a folha nativa importada, que a célula declarada (`frames × frameWidth` por `frameHeight`) fecha e que o `anchorX` está dentro da célula.

### Plantsfleshx — `scripts/import-plantsfleshx.ps1`

1. Origem: spritesheets PNG com **fundo transparente**, uma por movimento, sem `meta.json` — parâmetro `-Source` (pasta externa `plantshx_nobg`; ver CREDITS.md).
2. **Copia a folha como está** para `public/assets/characters/plantsfleshx/` com o nome do estado (`walk.png`, `block.png`, …). Não há recorte, reescala nem edição de pixels.
3. A grade (colunas × linhas), as células, o pivô (`anchorX`) e a margem dos pés (`groundOffset`) são declarados por estado em `src/characters/Plantsfleshx.js`; `PLANT_SPRITE_SCALE` calibra o desenho para ~113 px.
4. Remove `kick.png` órfão (o kick usa a arte do `mediumAttack`).

Validação: `tests/plantsfleshx.test.mjs` confere que cada PNG existe, que a largura/altura batem com `columns × frameWidth` e `rows × frameHeight`, que `frames = columns × rows` (exceto o idle de 1 frame), que `anchorX`/`groundOffset` estão dentro da célula, que os frames de `hitboxFrames` são exatamente os frames marcados nas folhas, que o `reach` é a maior borda dianteira das caixas e que a caixa por frame decide o acerto real.

## 9. Placeholder, fallback e arte real

### Placeholder

- O oponente usa `buildPlaceholderAtlas('#ff638c')` com a grade 96 × 96.
- O Plasmo usa `buildPlaceholderAtlas('#51e3e8')` apenas como fallback inicial.
- O renderer mantém o desenho procedural antigo como fallback caso um lutador não tenha `animator` ou os dados da atlas sejam inválidos.

### Trocar o oponente por arte real

1. Produzir as PNGs por estado, olhando para a direita e com pés na base da célula.
2. Criar um arquivo de dados no formato de `src/characters/Plasmo.js` (ou um JSON compatível).
3. Em `Game.setupAnimators()`, carregar as imagens com `loadAtlasImage()` e associar cada estado com `setImage(nome, imagem)`.
4. Medir as âncoras por frame (`frameAnchors`) ou declarar um `anchorX` de corpo por estado (como a Sable e o Plantsfleshx); se a célula tiver margem abaixo dos pés, declarar `groundOffset`.
5. Rodar `npm test` e validar o espelhamento e a sincronia das hitboxes.

Nada muda em `SpriteAnimator` nem no renderer.

## 10. Template `knight.json`

`public/assets/characters/knight/knight.json` é apenas um **template do formato**. Não existe `knight.png` no repositório e o knight não é um personagem jogável.

Para converter uma atlas exportada pelo TexturePacker para o formato do runtime, use o script cross-platform:

```bash
node scripts/convert-texturepacker.mjs <atlas-texturepacker.json> [saida.json]
```

Convenção de nomes esperada: `<personagem>_<estado>_<índice>.png`, com frames de cada estado contíguos na mesma linha.

## 11. Origem, licença e atribuição

- A origem e a licença dos sprites do Plasmo **não estão registradas** neste documento.
- O cabeçalho de `extract-plasmo.ps1` indica que os spritesheets vieram de JPEGs (WhatsApp), mas autor, licença e permissão de uso precisam ser confirmados.
- O inventário oficial e o checklist de publicação ficam em `CREDITS.md`.
- Não publicar o jogo publicamente até que a licença do código e a origem/licença dos assets estejam regularizadas.
- Novos assets devem registrar: autor, origem, licença, URL (se houver), data e atribuição exigida.

## 12. Estrutura de arquivos

```text
src/characters/animations.js        dados da grade placeholder (formato JSON)
src/characters/PlaceholderAtlas.js  atlas procedural (oponente/fallback)
src/characters/Plasmo.js            dados da arte real do Plasmo
src/characters/Sable.js             dados da arte real da Sable
src/characters/Plantsfleshx.js       dados da arte real do Plantsfleshx (e PLANT_ATTACKS)
src/rendering/SpriteAnimator.js     controle de frames, âncoras e drawImage
src/assets/PhaseAssets.js           assets originais/customizados (carga/precedência/fonte)
src/assets/PhaseMusic.js            loop, pausa no menu e mudo da música
src/ui/PhaseAssetsPanel.js          abas ORIGINAIS/CUSTOMIZADOS no menu
public/assets/characters/knight/    knight.json (template; sem PNG)
public/assets/characters/plasmo/    PNG + JSON por estado
public/assets/characters/sable/     folhas nativas por estado (importadas)
public/assets/characters/plantsfleshx/ folhas nativas por movimento (importadas)
public/assets/phases/<personagem>/  stage.* + music.* originais (ver LEIA-ME.txt)
public/assets/phases/custom/<personagem>/  stage.* + music.* customizados (opcional)
scripts/convert-texturepacker.mjs   conversão cross-platform de atlas
scripts/extract-plasmo.ps1          extração/normalização (Windows)
scripts/import-sable.ps1            cópia byte a byte das folhas da Sable
scripts/import-plantsfleshx.ps1      cópia byte a byte das folhas do Plantsfleshx
scripts/measure-anchors.ps1         medição de âncoras (Windows)
```

## 13. Manutenção

Ao alterar qualquer sprite ou janela de golpe:

1. Atualizar o PNG e os dados do estado (`frames`, `frameWidth`, `frameHeight`, `fps`/`frameTime`, `loop`, `activeFrom`/`activeTo`).
2. Regenerar `frameAnchors` e copiar os valores para o arquivo de dados.
3. Conferir a sincronia com `ATTACKS` em `Fighter.js`.
4. Rodar `npm test` — em especial `tests/mirror.test.mjs`.
5. Atualizar este documento e o inventário de `CREDITS.md` se a origem/licença mudar.

## 14. Cenário e música por fase

Os assets de fase **não são sprites** — são um cenário (imagem) e uma música por fase da campanha, transferidos pelo jogador ou versionados na pasta. Quem define a leitura é `src/assets/PhaseAssets.js`.

### 14.1 Convenção das pastas

```text
public/assets/phases/<personagem>/stage.png   # original fixo (ou .jpg / .jpeg / .webp)
public/assets/phases/<personagem>/music.mp3   # original fixo (ou .ogg / .m4a / .wav)
public/assets/phases/custom/<personagem>/stage.png  # custom copiado à mão
public/assets/phases/custom/<personagem>/music.mp3  # custom copiado à mão
```

Ids aceitos: `plasmo`, `volt`, `sable`, `plantsfleshx`, `sentinela`, `omega`. O primeiro candidato encontrado na ordem de `STAGE_CANDIDATES`/`MUSIC_CANDIDATES` vence. `public/assets/phases/LEIA-ME.txt` e `public/assets/phases/custom/LEIA-ME.txt` documentam as convenções.

### 14.2 Precedência e ciclo de vida

1. **Modo ORIGINAL** (padrão do jogo): somente `public/assets/phases/<personagem>/`; o envio da interface é ignorado.
2. **Modo CUSTOM** (menu): envio da interface (IndexedDB) → pasta `public/assets/phases/custom/<personagem>/` → pasta original como fallback.
3. **Padrão** — cenário procedural (`drawDefaultBackdrop`) e silêncio quando não há arquivo nenhum.

A fonte ativa é global e persistida em `us.assets.source`. Detalhes: envio corrompido cai para as pastas; blob URLs são revogadas no `refresh`; o HEAD de prova ignora `text/html` (SPA fallback responderia 200 para caminho inexistente). O cenário é desenhado com `coverRect` (cover de 960 × 540, sem deformar) e a linha do chão continua em `y = 420` — os pés dos lutadores não mudam de lugar.

### 14.3 Onde entra no desenho

`CanvasRenderer.draw()`: se `stageImage` estiver definido, desenha `drawStage(image)` + `drawStageFloor()`; caso contrário, o fundo procedural original. A imagem só é atribuída quando a fase pedida ainda é a ativa (cargas assíncronas atrasadas são descartadas).
