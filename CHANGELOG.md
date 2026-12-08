# Changelog — Universe Showdown

Todas as mudanças relevantes do projeto são registradas aqui.
Formato inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); datas em ISO 8601. O projeto ainda não adota versionamento semântico formal — a versão atual em `package.json` é `0.1.0`.

## [Não lançado]

### Pendente

- Progresso persistente da campanha (save), seleção de personagem e desbloqueios.
- Gamepad.
- Sons de efeito (SFX).
- Pausa explícita em `visibilitychange`/perda de foco.
- Arena com arte final própria (o cenário por fase já pode ser transferido).
- Validação em aparelho Android/iOS físico.
- Publicação no Render.
- Licença do código e origem/licença dos assets.

### Adicionado

- **Cenários e músicas ORIGINAIS fixos + espaço CUSTOMIZADO separado (2026-12-08):** os packs fornecidos pelo autor foram copiados para `public/assets/phases/<personagem>/` — `plasmo` (stage.png + music.mp3), `volt` (Sukamura; somente music.mp3), `sable` (stage.png + music.mp3) e `plantsfleshx` (stage.jpg + music.mp3). O seletor **ORIGINAIS / CUSTOMIZADOS** no menu principal troca a fonte ativa (persistida em `us.assets.source`). O modo original ignora uploads; o modo custom usa envio da interface (IndexedDB) → `public/assets/phases/custom/<personagem>/` → original como fallback. O painel ganhou abas ORIGINAIS/CUSTOMIZADOS, prévia de música, miniatura e caminhos separados. A partida rápida sem oponente com kit agora usa a arena/música do jogador (Plasmo).
- **Plantsfleshx — adversário de médio alcance da fase 4 (2026-11-30):** as 8 spritesheets transparentes prontas do autor são usadas **como estão** — uma folha por movimento, sem recorte, reescala ou edição de pixels. `scripts/import-plantsfleshx.ps1` copia as folhas para `public/assets/characters/plantsfleshx/`; a fonte não tem `meta.json`, então a grade (`columns`/`rows`), as células, o pivô (`anchorX`) e a margem dos pés (`groundOffset`) foram medidos por projeção alfa e são declarados em `src/characters/Plantsfleshx.js`. O desenho aplica `PLANT_SPRITE_SCALE ≈ 0,2995` (`spriteScale`, conteúdo de pé ≈ 113 px). `idle` usa a pose neutra do walk, `run` reutiliza o walk a 14 fps e `kick` reutiliza a arte do `mediumAttack` (não há folha de parada/corrida/chute). A fase 4 da campanha agora é **PLANTSFLESHX** (`config/match.js`), com chip curto `PLANTS` no menu.
- **Médio alcance (`PLANT_ATTACKS`):** mantém dano, duração, janela ativa, altura, blockstun, chip e knockback de `ATTACKS` e amplia **somente** o `reach` (leve 96, médio 118, forte 132, chute 104); o contrapeso é a hurtbox meia-largura 52. *(Substituído em 2026-12-03 pelas caixas por frame das folhas `*_fix.png`.)*
- **`groundOffset` no `SpriteAnimator`:** deslocamento opcional em px da fonte para folhas com margem vazia abaixo dos pés; o desenho soma o valor a `-sh` (já dentro do `scale`), então os pés caem na linha do chão.
- **`frameOffsetsY` no `SpriteAnimator`:** deslocamento vertical opcional **por frame** (`[frameIndex]`), somado ao `groundOffset`; usado no pulo da Sable para cancelar a elevação desenhada. `tests/sable.test.mjs` ganhou 1 check que mede as margens (0/26/61/22/0 px) e confere o `dy` de cada frame no desenho.
- `tests/plantsfleshx.test.mjs` (12 checks): fase 4, dimensões nativas das 8 folhas, grade/células, `frames = columns × rows`, pivôs/`groundOffset`, substituições de idle/run/kick, escala, caixas por frame dos golpes, acerto real pela caixa, sincronia dos ataques, voo do pulo, duração do block, o deslocamento do `groundOffset` no desenho e a orientação da arte (`meta.artFacing = -1`).
- **Cenário e música por fase (transferência de arquivos):** cada fase da campanha ganha um cenário (imagem) e uma música próprios, com precedência **envio na interface (IndexedDB) > pasta `public/assets/phases/<fase>/` > padrão** (cenário procedural + silêncio). Candidatos da pasta: `stage.png|jpg|jpeg|webp` e `music.mp3|ogg|m4a|wav` (`public/assets/phases/LEIA-ME.txt` documenta a convenção). A partida rápida mapeia o oponente com kit para a fase dele (`?enemy=sable` → fase `sable`, `?enemy=plantsfleshx` → fase `plantsfleshx`) via `phaseForCharacter`; sem fase correspondente, mantém o padrão.
- **Painel "CENÁRIO E MÚSICA DAS FASES" no menu** (`src/ui/PhaseAssetsPanel.js` + overlay em `index.html`): 5 linhas com miniatura do cenário, status `ENVIADO`/`PASTA`/`VAZIO` com o caminho da pasta, envio por botão ou arrastar-e-soltar, `REMOVER` (volta para a pasta/padrão), `▶ TOCAR` de prévia da música e erro em pt-BR para tipo trocado (MIME **ou** extensão — Windows pode enviar `type` vazio).
- **`src/assets/PhaseAssets.js`:** módulo sem DOM no topo (loaders/probe/store injetáveis, testável em Node) — `MemoryPhaseStore`/`IndexedDBPhaseStore` (store `phase-assets`, `keyPath: phaseId`), cache por fase com revogação de blob URLs, fallback de envio corrompido para a pasta, `coverRect` (cover 960 × 540 sem deformar) e `defaultProbeAudio` por HEAD que ignora `text/html` (SPA fallback do Vite dev respondia 200 para caminho inexistente e escondia o `music.wav` real).
- **`src/assets/PhaseMusic.js`:** música em loop (volume 0,55) com pausa ao abrir o menu e retoma sem reiniciar a faixa, `stop()` no abandono da campanha, mudo persistido em `localStorage` (`us.music.muted`) e recusa de autoplay (`NotAllowedError`) engolida — o próximo gesto retoma. Botão **SOM** no rodapé (`#mute`) sincronizado por `syncMuteUI()`; sem tecla de atalho (a `M` é do menu).
- **Desenho do cenário:** `CanvasRenderer.drawStage(image)` (cover via `coverRect`) + `drawStageFloor()` (escurecimento abaixo de `y = 420` e linha do chão) por cima do fundo procedural original, extraído para `drawDefaultBackdrop()`.
- **Integração no `Game`:** `phaseAssets`/`music`/`activePhaseId`, `quickMatchPhase()`, `setPhaseAssets(phase)`, `applyStage(phaseId)` e `refreshPhaseAssets(phaseId)` (recarga em uso após envio/remoção); chamados em `applyPhase` (campanha) e `startMatch` (pvc/cvc), com `openMenu`→pausa, `closeMenu`→retoma e `abandonCampaign`→stop.
- `tests/phase-assets.test.mjs` (26 checks): convenção da pasta/candidatos, `coverRect`, `phaseForCharacter`, validação de arquivo, precedência upload > pasta, envio corrompido → pasta, `refresh` com revogação de blob URLs, `describe`, HEAD anti-SPA-fallback e o ciclo completo da música (loop, pausa/retomada, troca de fase, mudo persistente, autoplay e refresh).

- **Responsividade de entrada:** buffer de ataque (`ATTACK_BUFFER = 0,1 s`) — uma pressão na borda de subida feita durante recuperação de golpe, blockstun, pouso ou no ar dispara assim que o lutador pode agir, sem auto-repeat; o pulo ganhou o mesmo registro de borda (pressionar durante um golpe não se perde).
- **Debounce de postura:** agachar continua imediato, mas a postura é segurada por `CROUCH_DEBOUNCE = 0,06 s` (tap de 1 frame não pisca agachado/em pé) e o levantar abre a janela `STAND_TIME = 0,15 s`.
- **Estrutura WS/iWS:** `WS_ATTACKS`/`IWS_ATTACKS` (mapas vazios) e `Fighter.startAttack(name, from)`/`attackFrom`/`attackState`/`classifyAttack()`/`isRising()` — golpe agachado é **iWS** (Instant While Standing) e golpe durante a subida é **WS** (While Standing). Sem variante cadastrada, usa `ATTACKS` e o estado visual base; as spritesheets entram depois.
- **CPU por postura:** `CPUController.attackPool()` escolhe `profile.ws` (levantando) / `profile.iws` (agachado) com fallback para `allowedAttacks`; perfis com `punish` punem a janela de subida (`punish-rise:`) com `kick`/leve primeiro, antes de a postura fechar.
- `tests/ws.test.mjs` (19 checks): debounce de agachar/levantar, buffers (ataque e pulo), corte da corrida, resolução das variantes WS/iWS e pools/punição de subida da CPU.

- **Sable — Fase 1 (kit):** `src/characters/roster.js` centraliza kits de personagem (`label`, cor, `folder`, `cacheBust`, `hurtbox`, `renderScale`, `attacks`, `jumpAnim`, `blockAnim`, dados de animação). O `Game` aplica o kit no jogador e no oponente (`configureFighterKit`/`applyEnemyKit`), com `?enemy=sable` como smoke de dev, `?player=<id>` para testar kit alheio e restauração de padrão quando o oponente volta a ser placeholder. `Fighter` aceita `attacks`/`jumpAnim`/`blockAnim` próprios; a CPU lê `opponent.attacks`. A fase 3 da campanha agora é **SABLE** (`config/match.js`).
- **Sable — arte definitiva (2026-11-30):** as spritesheets transparentes prontas do autor são usadas **como estão** — uma folha nativa por estado, sem recorte, reescala ou edição de pixels. `scripts/import-sable.ps1` copia cada folha para `public/assets/characters/sable/` e valida a grade contra o `meta.json`; cada estado declara a própria célula (`frameWidth`/`frameHeight`/`columns`) e o pivô de corpo (`anchorX`) em `Sable.js`. O desenho aplica `SABLE_SPRITE_SCALE = 96/168 ≈ 0,5714` via `spriteScale` (sombra/hurtbox/rótulo continuam em `renderScale: 1`). `run` tem folha própria; `kick` reutiliza a arte do soco forte (a fonte não tem chute); `rise` (levantando) e `walkBack` (andando para trás) foram importados e ficaram prontos, ainda não solicitados pelo `Fighter`. 12 PNGs na pasta.
- `tests/sable.test.mjs` atualizado para o contrato da arte importada: dimensões nativas das folhas por estado, células/pivôs, escala e substituição do kick; `tests/mirror.test.mjs` valida o `anchorX` por estado.
- Rótulo do oponente com **nome do kit** no HUD e no canvas (`SABLE · dificuldade` em partida rápida; campanha já usava `phase.name`).

### Alterado

- **Hitbox do Plantsfleshx por frame (2026-12-03):** os golpes fraco/médio/forte passam a usar as caixas desenhadas em verde nas folhas `lightAttack_fix.png`, `mediumAttack_fix.png` e `heavyAttack_fix.png`. Cada golpe declara `hitboxFrames` (retângulo por frame, convertido dos pixels da fonte para o mundo pela escala do desenho) e a janela ativa coincide com os frames marcados: leve 4–6, médio 4–7 e forte 5–7. O `Fighter` agora testa sobreposição 2D real entre hitbox e hurtbox quando o golpe tem caixa; kits sem `hitboxFrames` continuam no `reach` horizontal. Dano, duração, altura, blockstun, chip e knockback seguem os de `ATTACKS`; o chute (arte do médio) mantém o alcance simples. O alcance resultante é bem menor que os antigos 96/118/132 — as caixas cobrem o contato real da garra/cabeça, não o rastro visual do efeito.
- **Orientação do Plantsfleshx (2026-11-30):** as spritesheets nativas olham para a **esquerda**, ao contrário de Plasmo/Sable (direita), então o espelhamento por `face` deixava o lutador de costas para o oponente. `PLANT_DATA.meta.artFacing = -1` declara a orientação da arte e o `SpriteAnimator.draw` multiplica `face` por esse valor: com o adversário à direita a arte é desenhada como está; à esquerda, espelhada. Nenhum pixel da folha foi alterado.
- **Pulo da Sable sem elevação dupla (2026-11-30):** a folha desenha o corpo subindo dentro da célula (margem vazia abaixo dos pés: 0, 26, 61, 22 e 0 px), o que somava à elevação do `f.y`. `SpriteAnimator.draw` passou a aceitar `frameOffsetsY` (array por frame) e o `jump` da Sable declara esses valores: os pés seguem **só** a física e a pose (pernas recolhidas) continua a da arte. Nenhum pixel da folha foi alterado.
- `CREDITS.md`: a origem das spritesheets da Sable e do Plantsfleshx foi confirmada como **arte autoral do projeto**; a licença de uso continua a definir (status Pendente, não mais "origem a confirmar").
- **Corrida cortada ao atacar:** o movimento passou a ser aplicado DEPOIS do ataque — no frame em que o golpe começa o lutador não desliza com `RUN_SPEED` e `running` fica falso (antes ele avançava um frame a 250 px/s ao iniciar o golpe correndo).
- `scripts/measure-anchors.ps1` parametrizado (`-Src`/`-Out`/`-CellWidth`) — sem parâmetros mantém o mapa fixo do Plasmo.
- Hurtbox da Sable: altura visual 105 (paridade com o render de 96 × 1,1).

### Corrigido

- **CPU do Plantsfleshx não usava o ataque forte (2026-12-08):** o forte tem `reach` 65,96 — MENOR que o leve/médio (70,83) — porque a caixa por frame cobre só o contato real da garra. A IA aproximava até o alcance do leve e, parada ali, filtrava o forte em `pickAttack` (distante demais), sobrando chute/leve. Agora `shouldStepIn()` detecta quando o forte está no pool mas ainda não alcança e a CPU fecha a distância até o alcance do próprio forte (`stepIn`, chance por perfil: fácil 0,15 · médio 0,4 · difícil 0,4 · elite 0,6 · lendário 0,65). No sorteio simulado de 30 s, o forte passou de 0 para 8–12 usos; kits onde o forte é o mais longo (ATTACKS padrão, 96) mantêm o comportamento anterior. Contrato em `tests/plantsfleshx.test.mjs` (step-in, limites e sorteio do forte).
- **Hitstun real (2026-12-01):** `Fighter.update` passou a tratar `hitTimer` como stun nas MESMAS portas do blockstun — não andar, não agachar, não pular e não iniciar golpe durante os 0,3 s de reação ao dano. O knockback continua deslizando (física fora do ramo de ações) e o buffer de 0,1 s segue valendo perto do fim do stun. Antes, leve/médio (sem knockback) não tiravam o controle do atingido, que podia andar e revidar imediatamente. Contrato em `tests/hitstun.test.mjs`.
- **Idle correto com ações parciais (2026-12-01):** `moving` passou a comparar `Boolean(actions.left) !== Boolean(actions.right)`. O `InputManager` só cria a chave da ação usada, então soltar a direção deixava `{ right: false }` com `left` undefined — `undefined !== false` ligava `walking` e o personagem "andava no lugar" no idle. Contrato em `tests/locomotion.test.mjs`.
- **Dependência `node` removida (2026-12-01):** o pacote `node@27.0.0-alpha.0.1.1` estava em `dependencies` (binário de ~154 MB com `preinstall`), conflitando com `engines.node >=20.19.0` e arriscando o `npm ci` do deploy. Ficou apenas `sat` (mantido, reservado para a futura integração SAT); `npm ci` limpo revalidado (15 pacotes, `node_modules` de 214 MB → 22 MB).

### Verificado

- `npm test`: **215 checks aprovados**, 49 suítes (19 arquivos), 0 falhas — inclui os contratos de hitstun (`tests/hitstun.test.mjs`, 8 checks), de ações parciais do input (`tests/locomotion.test.mjs`, 2 checks), da fonte de assets (`tests/phase-assets.test.mjs`) e do forte/step-in do Plantsfleshx (`tests/plantsfleshx.test.mjs`); `npm run build` concluída sem erro e `npm ci` revalidado em instalação limpa.
- Smoke visual no Chrome headless (`?enemy=plantsfleshx&debug=1`): kit carregado (11 folhas), fase 4 `PLANTSFLESHX` (vida 140, hurtbox 52 × 125), alcances 96/118/132/104, chip `PLANTS` no menu e partida rápida mapeando para `plantsfleshx` — 0 erros de console.

## [2026-11-24] — Pulo travado e bloqueio clássico da CPU

### Alterado

- **Pulo travado:** a direção e a velocidade horizontal são fixadas no **impulso** — depois de pular não dá para mudar o arco nem acelerar. Andar no impulso usa a velocidade fixa do ar (62,5 px/s); **corrida antes do pulo mantém o impulso de 250 px/s**; sem direção (ou com as duas direções) o pulo é reto, no lugar. O impulso encerra no pouso.
- Sem controle no ar: mover, agachar, atacar e **bloquear** passam a exigir estar no chão (`y === 0`) — antes, o pulo era controlado a cada frame no ar.
- **Bloqueio clássico da CPU:** ao ver o oponente atacar em alcance defensivo (140 px), a CPU segura o recuo e bloqueia até o fim do golpe — sem sorteio. `dodgeChance` só decide **esquivar** em vez de bloquear; `blockChance` foi removido dos perfis. Contra chute (low) ela agacha junto, senão o golpe fura a guarda em pé.
- Reação da IA também vale quando o atacante inicia longe e entra correndo no alcance; o compromisso da defesa (block/esquiva) não é mais sobrescrito pela decisão periódica.
- Pulo de aproximação da CPU já sai avançando (direção travada no impulso); o pulo de esquiva é reto.

### Adicionado

- `tests/jumplock.test.mjs` (9 checks): direção/velocidade travadas no impulso, pulo reto, impulso da corrida, fim do impulso no pouso e ausência de controle no ar.
- `tests/cpublock.test.mjs` (10 checks): recuo/clássico, defesa real sem dano, guarda baixa contra chute, bloqueio por entrada no alcance, duração do bloqueio, atraso por dificuldade, esquiva, pulos (esquiva reto / aproximação avançando) e contrato de dados dos perfis.

### Verificado

- `npm test`: **129 checks aprovados**, 30 suítes, 0 falhas; `npm run build` concluída sem erro.

## [2026-11-24] — Campanha de 5 fases: rounds, cronômetro e pontuação

### Adicionado

- Modo **CAMPANHA · 5 FASES** no menu, com fases escalonadas — SENTINELA, VOLT, KRONOS, NÊMESIS e ÔMEGA: vida, paleta, escala do oponente, perfil de IA e tempo de round crescem fase a fase (`src/config/match.js`).
- `src/game/MatchManager.js`: regras puras (sem DOM/`Fighter`) de melhor de 3, cronômetro por round, fim por nocaute ou tempo, pontuação (round, vida restante, tempo, KO, round perfeito, dano causado e bônus de fase) e progressão entre fases.
- HUD de campanha: fase/round, cronômetro com alerta aos 10 s e pontuação com zeros à esquerda. A partida rápida (`pvc`/`cvc`) continua sem relógio/placar.
- Overlay de resultado (vitória, derrota e fim da campanha) com estatísticas e ações **PRÓXIMA FASE**, **TENTAR NOVAMENTE**, **JOGAR NOVAMENTE** e **VOLTAR AO MENU**.
- Banners centrais `ROUND`, `LUTE!` e `K.O.`/pontuação desenhados no canvas.
- Perfis de IA `elite` e `lendario` para as fases 4 e 5 (não aparecem no menu de partida rápida).
- `Fighter` aceita `maxHealth` (oponentes mais fortes mantêm a barra em 100% quando cheios).

### Alterado

- `Game` ganhou o modo `campanha` (`startMatch`, `continueCampaign`, `retryPhase`, `restartCampaign`, `abandonCampaign`), banners e `snapshot()`; `reset()` foi separado em `resetFighters()`, que reaproveita os animadores existentes (sem recriar canvas por round).
- O oponente da campanha usa um atlas placeholder por fase (cor da paleta), com cache para não regenerar a cada round.
- `tests/match.test.mjs` (10 checks) cobre configuração das fases, rounds/cronômetro, pontuação, melhor de 3, derrota/retry e fim da campanha.

### Verificado

- `npm test`: **110 checks aprovados**, 25 suítes, 0 falhas; `npm run build` concluída sem erro.

## [2026-11-24] — Animação de block: uma reação por bloqueio

### Alterado

- `block` deixa de ser postura em loop: agora é uma reação **one-shot disparada apenas em bloqueio bem-sucedido** (`blockAnimTimer` = 8 sprites a 6 fps = 1,33 s, `loop: false`, células 2→9 da sheet — começa com o escudo já formado e termina no último sprite). Segurar para trás sem levar golpe mostra `walk`/`idle`: não existe mais “block parado” em nenhum personagem (`Fighter.getState` é compartilhado por todos).
- A reação tem prioridade sobre andar **e agachar**: a sequência completa joga uma vez por bloqueio (inclusive no bloqueio agachado) e a guarda baixa só volta quando o play termina. Ela só é cortada por atacar, pular ou golpe que furar.
- Novo bloqueio durante um play em curso re-arma do frame 0 (`blockAnimPulse` no impacto + `SpriteAnimator.rewind()` consumido no `Game.update`), para que a 2ª sequência também mostre todos os sprites — combo bloqueado não deixa o sprite congelado no meio.
- `Game.reset()` zera `blockAnimTimer`/`blockAnimPulse`: round novo nunca começa em `block` sem levar golpe.
- `public/assets/characters/plasmo/block.json` (documentação) e o placeholder em `animations.js` alinhados ao runtime: `col: 2, frames: 8, fps: 6, loop: false`.

### Adicionado

- Teste `tests/blockanim.test.mjs` com 12 checks cobrindo o contrato: sem golpe = walk/idle, reação única com prioridade sobre andar/agachar, cortes (atacar/pular/furar), block agachado e re-arm em combo.

### Verificado

- `npm test`: **100 checks aprovados**, 0 falhas; `npm run build` concluída sem erro.

## [2026-11-23] — Bloqueio com sheet nova, tela cheia e proximidade da CPU

### Adicionado

- Nova spritesheet de bloqueio do Plasmo (`WhatsApp Image 2026-11-23 at 14.40.50.jpeg`, 10 poses em grade 1 × 10) com o fundo preto do JPEG removido por chroma key — nenhuma PNG do jogo tem fundo opaco. A sheet enviada antes (2026-11-20) era na verdade o estado `hit` e foi realocada para ele.
- Botão de tela cheia também no menu do jogo; o menu permanece aberto para escolher modo e dificuldade.

### Alterado

- `block` do Plasmo: 4 → 8 frames (sheet nova 2026-11-23 com 10 poses; o runtime usa as células 2→9) e célula 192 × 192 → 320 × 320, com novas âncoras por frame; `extract-plasmo.ps1` (manifesto) e `measure-anchors.ps1` apontam para a sheet nova (retângulos manuais por frame, pois a grade da sheet é irregular).
- `hit` do Plasmo: 3 → 9 frames (sheet de 2026-11-20, grade 5 × 2), célula 192 × 192 → 320 × 320 e 12 → 30 fps — as 9 poses (impacto → atordoado → recupera a guarda) cabem nos 0,3 s de hitstun.
- CPU mais próxima do oponente: `runDistance` 300 / 220 / 170 → 200 / 130 / 130 e margem de `rangeOf` de +8 para −2 px, para que hitboxes menores (ex.: golpe fraco do Knight) alcancem a hurtbox no limite de proximidade.
- Teste `runDistance por perfil` atualizado para os novos valores, com justificativa no próprio teste.

### Corrigido

- Erro “ResizeObserver loop completed with undelivered notifications” ao alternar a tela cheia: `Game.js` passa a usar a flag `_isFullscreen` (atualizada nos eventos `fullscreenchange`) e uma checagem de idempotência em `resize()`.

### Verificado

- `npm test`: **88 checks aprovados**, 0 falhas; `npm run build` concluída sem erro.

## [2026-11-23] — Sincronização documental com o estado real

### Adicionado

- `CHANGELOG.md` com o histórico de marcos do projeto.
- `CREDITS.md` com inventário de origem/licença de código, sprites, fontes e ferramentas.
- Seção de fontes de verdade no contexto de produção.
- Tabela real de golpes, movimentação, defesa e IA nos documentos.
- Registro explícito de limitações, dívidas técnicas e critérios de aceite pendentes.
- Inventário detalhado da arte do Plasmo em `ASSETS-ATLAS.md`.

### Alterado

- `CONTEXTO-DE-PRODUCAO.md`: status de “planejamento/pré-produção” para **protótipo jogável (alpha)**.
- `CONTEXTO-DE-PRODUCAO.md`: arquitetura proposta substituída pela árvore real de `src/`.
- `CONTEXTO-DE-PRODUCAO.md`: controles atualizados com corrida, atalhos de dificuldade, menu e tela cheia.
- `CONTEXTO-DE-PRODUCAO.md`: tabela de decisões e histórico de alterações atualizados.
- `README.md`: status, funcionalidades, comandos, controles, estrutura, testes e limitações reescritos.
- `README.md`: instruções do Render atualizadas para `npm ci && npm run build`, com aviso de que o deploy ainda não ocorreu.
- `PLANO-DE-MELHORIAS.md`: roadmap e checkboxes alinhados ao código; itens de validação física e deploy mantidos abertos.
- `ASSETS-ATLAS.md`: modelo de atlas corrigido para separar placeholder 96 × 96 de arte real por estado.

### Corrigido

- Removida a afirmação de que SAT.js estava integrado. O pacote `sat` está declarado, mas **não é importado**; a colisão atual é própria.
- Corrigidos os valores de balanceamento documentados: forte tem **16** de dano (não 18), e as janelas são expressas em segundos, não em frames fixos.
- Removida a descrição de rounds/timer/resultado como implementados; o estado real é vida única + `ROUND END`.
- Corrigida a descrição da arte: Plasmo usa uma atlas por estado; o oponente usa placeholder procedural.
- Removida a seção contraditória “Começar do zero” do README, que mandava criar um scaffold já existente.

### Verificado

- `npm test`: **88 checks aprovados**, 18 suítes, 0 falhas.
- `vite build` em diretório temporário: **build concluída sem erro**.
- `sat` sem importação em `src/` ou `tests/`.

## [2026-11-21]

### Adicionado

- Empurrão de bloqueio (28 px normal, 46 px no forte).
- Efeito visual de impacto de bloqueio com escudo, faíscas e anel de choque do forte.
- Script `measure-anchors.ps1` para medir âncoras horizontais por frame.
- Testes de espelhamento (`mirror`) e de efeito de bloqueio (`blockfx`).

### Alterado

- Pulo corrigido para garantir a travessia completa por cima do oponente.
- Agachamento e layout touch ajustados para telas menores.
- `Plasmo.js` atualizado com novas âncoras por frame.
- `physics.js` passou a fixar o x do lutador que está embaixo na aterrissagem do outro.

## [2026-11-19]

### Adicionado

- Testes automatizados de módulos: loop, input, HUD, defesa, knockback, locomoção, corrida, balanceamento e âncoras.
- Pulo atravessável: separação de corpos só ocorre quando ambos estão no chão.
- Correções de rastreamento simultâneo de pointers e teclado.

### Alterado

- Colisões e botões de controle ajustados.
- `Fighter` passou a expor `justLanded`, `blockTimer`, `blockFx` e estado de corrida.
- `Game.js` foi dividido em módulos menores (`GameLoop`, `InputManager`, `HUD`, `TouchControls`, `physics`).

## [2026-11-18]

### Alterado

- `.gitignore` passou a excluir `node_modules/`, `dist/`, cache do Vite, logs e arquivos de ambiente.
- Arquivos de build e dependências deixaram de ser versionados.

## [2026-11-17]

### Adicionado

- Atlas placeholder 96 × 96 com layout 19 × 6.
- Spritesheets reais do Plasmo por estado.
- Combate básico com quatro golpes.
- IA inicial (`CPUController`) com perfis de dificuldade.
- Knockback, hitstun, blockstun e debounce de borda de subida.
- Efeitos visuais iniciais e correção de recorte de sprites.
- Scripts `extract-plasmo.ps1` (extração/chroma key) e `convert-texturepacker.mjs` (conversão de atlas).

### Corrigido

- Recorte e alinhamento das células do Plasmo.
- Pivot e espelhamento dos sprites.

## [2026-11-16]

### Adicionado

- Documentos iniciais: `CONTEXTO-DE-PRODUCAO.md`, `PLANO-DE-MELHORIAS.md` e `README.md`.
- Scaffold Vite na raiz com `index.html`, `src/main.js` e `src/styles/main.css`.
- Fundação mobile-first: Canvas, `Game`, `Fighter` e `CanvasRenderer`.
- Input unificado com suporte a teclado e touch.
- Instruções de instalação, build e publicação no Render.

### Alterado

- Prioridades do roadmap ajustadas para Mobile First.
- Estado real do protótipo registrado nos documentos.

---

## Como manter

- Toda mudança relevante de comportamento, arquitetura, deploy ou licença deve gerar uma entrada.
- Use as seções **Adicionado**, **Alterado**, **Corrigido**, **Removido**, **Verificado** e **Pendente** quando aplicável.
- Registre a data, a evidência (teste/build) e, se possível, o commit.
- Não registre como concluído o que depende de validação em dispositivo físico ou deploy sem evidência.
