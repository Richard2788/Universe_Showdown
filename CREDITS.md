# Créditos, origem e licenças de assets — Universe Showdown

> Inventário de código, sprites, fontes, áudio e ferramentas de terceiros.
> **Atualizado em:** 2026-11-30.
> **Status:** a publicação pública está **bloqueada** até que a licença do código e as licenças das artes (Plasmo, Sable e Plantsfleshx) sejam definidas.

## 1. Resumo

| Categoria | Item | Origem | Licença | Status |
|---|---|---|---|---|
| Código | Aplicação Universe Showdown | Repositório GitHub `Richard2788/Universe_Showdown` | A definir (não há `LICENSE`) | Pendente |
| Personagem | Plasmo (Player 01) | Spritesheets extraídos de JPEGs; pipeline em `extract-plasmo.ps1` | Desconhecida / a confirmar | **Bloqueante** |
| Personagem | Sable (adversária da fase 3) | Spritesheets PNG com fundo transparente, **arte autoral do projeto**; importadas como estão por `import-sable.ps1` | A definir (não há `LICENSE`) | Pendente |
| Personagem | Plantsfleshx (adversário da fase 4) | Spritesheets PNG com fundo transparente, **arte autoral do projeto** (`plantshx_nobg`); importadas como estão por `import-plantsfleshx.ps1` | A definir (não há `LICENSE`) | Pendente |
| Personagem | Oponente placeholder | Desenho procedural em `PlaceholderAtlas.js` | Original do projeto (a confirmar) | Provisório |
| Template | `knight.json` | Template de formato de animação | Original do projeto | Sem PNG |
| Cenário | Arena e parallax | Desenho procedural em `CanvasRenderer.js` | Original do projeto | Provisório |
| Cenário | Cenários originais dos personagens | `public/assets/phases/<personagem>/stage.*` — Plasmo, Sable e Plantsfleshx; Volt/Sukamura não tem cenário | Fornecidos pelo autor; licença a confirmar | Pendente |
| Cenário | Cenário customizado | Enviado pelo jogador (IndexedDB) ou copiado para `public/assets/phases/custom/<personagem>/` | Do usuário que enviar; verificar antes de redistribuir | Sob demanda |
| UI | HUD, menu e controles | HTML/CSS do projeto | Original do projeto | — |
| Fontes | `Inter, ui-sans-serif, system-ui` | Fontes do sistema operacional; nenhum arquivo empacotado | Respectivas licenças do sistema | — |
| Áudio | Músicas originais dos personagens | `public/assets/phases/<personagem>/music.mp3` — Plasmo ("The Finalizer", TEKKEN Project/Bandai Namco), Volt ("Hacked", TEKKEN Project/Bandai Namco), Sable ("Go! Alex! Hope is Born!", JAM Project/SF6), Plantsfleshx ("Breaker's Yard", Seth Grey) | Desconhecida / a confirmar | **Pendente** |
| Áudio | Música customizada | Enviada pelo jogador (IndexedDB) ou copiada para `public/assets/phases/custom/<personagem>/music.*` | Do usuário que enviar; verificar antes de redistribuir | Sob demanda |
| Áudio | Efeitos sonoros | Não implementados | — | Pendente |
| Dependência | Vite 7.3.8 | npm | MIT | OK |
| Dependência | SAT.js (`sat`) 0.9.0 | npm | MIT | Declarada, não usada |

## 2. Código do projeto

- Repositório: <https://github.com/Richard2788/Universe_Showdown>
- Versão em `package.json`: `0.1.0`
- **Licença:** não há arquivo `LICENSE` no repositório. A licença do código precisa ser definida antes de qualquer distribuição pública.
- Autoria: o histórico Git e o repositório remoto identificam o mantenedor como `Richard2788`; a documentação não substitui um aviso formal de copyright.
- A definir:
  - titular do copyright;
  - licença (MIT, Apache-2.0, GPL, proprietária etc.);
  - texto de atribuição exigido;
  - política para contribuições.

**Ação necessária:** adicionar `LICENSE` na raiz e atualizar este arquivo com a decisão.

## 3. Personagens e sprites

### 3.1 Plasmo — Player 01

Arquivos em `public/assets/characters/plasmo/`:

- `idle.png` / `idle.json`
- `walk.png` / `walk.json`
- `jump.png` / `jump.json`
- `crouch.png` / `crouch.json`
- `block.png` / `block.json`
- `hit.png` / `hit.json`
- `lightAttack.png` / `lightAttack.json`
- `mediumAttack.png` / `mediumAttack.json`
- `heavyAttack.png` / `heavyAttack.json`
- `kick.png` / `kick.json`

Dados de runtime: `src/characters/Plasmo.js`.

**Origem conhecida:** o cabeçalho de `scripts/extract-plasmo.ps1` indica que os spritesheets foram extraídos de JPEGs (WhatsApp), com fundo preto, chroma key, recorte de bounding box e montagem de uma atlas por estado.

**O que ainda falta registrar:**

- autor/origem artística dos desenhos;
- licença ou cessão de uso;
- permissão para uso comercial e modificação, se aplicável;
- URL/origem dos arquivos originais;
- data de aquisição;
- atribuição exigida.

**Status:** **origem/licença a confirmar**. Não redistribuir publicamente até a regularização.

### 3.2 Sable — adversária da fase 3

Arquivos em `public/assets/characters/sable/` (12 folhas nativas, células por estado):

- `idle.png`, `walk.png`, `run.png`, `jump.png`, `crouch.png`, `block.png`, `hit.png`
- `lightAttack.png`, `mediumAttack.png`, `heavyAttack.png` (o `kick` reutiliza a arte do `heavyAttack`; não há `kick.png`)
- `rise.png`, `walkBack.png` (importados e prontos; ainda não solicitados pelo runtime)

Dados de runtime: `src/characters/Sable.js`; kit em `src/characters/roster.js`.

**Origem conhecida:** spritesheets PNG com fundo transparente (uma folha por estado, com `meta.json`) de **arte autoral do projeto** (confirmado pelo autor em 2026-11-30), fornecidas a partir de uma pasta externa ao repositório (`spritesheets_lutadora_transparentes`); importadas **como estão** por `scripts/import-sable.ps1` (sem recorte/reescala de pixels). Célula e pivô de corpo são declarados por estado em `Sable.js`. As folhas `caminhando_tras`/`levantando` foram importadas como `walkBack`/`rise`, mas o Fighter ainda não pede esses estados.

**O que ainda falta registrar:**

- licença ou cessão de uso (a origem artística já foi confirmada como autoral);
- permissão para uso comercial e modificação, se aplicável;
- data de criação/aquisição, se relevante;
- atribuição exigida.

**Status:** **licença a definir** (arte autoral do projeto). Não redistribuir publicamente até a regularização.

### 3.3 Plantsfleshx — adversário da fase 4

Arquivos em `public/assets/characters/plantsfleshx/` (8 folhas nativas, células por estado):

- `walk.png` (usado por `idle`, `walk` e `run`)
- `block.png`, `crouch.png`, `hit.png`, `jump.png`
- `lightAttack.png`, `mediumAttack.png`, `heavyAttack.png` (o `kick` reutiliza a arte do `mediumAttack`; não há `kick.png`)

Dados de runtime: `src/characters/Plantsfleshx.js` (grade, pivôs, `groundOffset`, escala e `PLANT_ATTACKS`); kit em `src/characters/roster.js`.

**Origem conhecida:** spritesheets PNG com fundo transparente (uma folha por movimento, **sem** `meta.json`) de **arte autoral do projeto** (confirmado pelo autor em 2026-11-30), fornecidas a partir de uma pasta externa ao repositório (`plantshx_nobg`); importadas **como estão** por `scripts/import-plantsfleshx.ps1` (sem recorte/reescala de pixels). A grade foi medida por projeção alfa e é declarada em `Plantsfleshx.js`. As caixas de acerto por frame (`PLANT_ATTACKS`) foram medidas das marcações verdes nas folhas de referência `*_fix.png`; nenhum pixel da arte foi alterado.

**O que ainda falta registrar:**

- licença ou cessão de uso (a origem artística já foi confirmada como autoral);
- permissão para uso comercial e modificação, se aplicável;
- data de criação/aquisição, se relevante;
- atribuição exigida.

**Status:** **licença a definir** (arte autoral do projeto). Não redistribuir publicamente até a regularização.

### 3.4 Oponente placeholder

- Gerado proceduralmente por `src/characters/PlaceholderAtlas.js` em canvas offscreen.
- Cores e poses definidas em código.
- Não há arquivo de imagem externo.
- É um asset provisório, não a arte final do oponente.

**Status:** provisório; substituir por arte real e registrar a licença.

### 3.5 Template `knight.json`

- Arquivo: `public/assets/characters/knight/knight.json`.
- É apenas um template do formato de animação.
- **Não existe `knight.png`** no repositório.
- O knight não é um personagem jogável.

**Status:** template técnico; sem asset gráfico.

## 4. Cenário e efeitos

- Arena, chão, montanhas e ruínas são desenhados proceduralmente em `src/rendering/CanvasRenderer.js`.
- Não há PNG de cenário nem camadas parallax externas no desenho procedural — **exceto os cenários dos personagens**: `public/assets/phases/<personagem>/stage.*` (originais, versionados: Plasmo, Sable e Plantsfleshx) e `public/assets/phases/custom/<personagem>/stage.*` (customizados, opcionais). O cenário original é desenhado por cima do procedural; o customizado usa o original como fallback. Registrar origem/licença de qualquer cenário incluído em uma build distribuída.
- Efeitos de bloqueio (escudo, faíscas e anel de choque) são desenhados em Canvas.
- A marca de contato no frame ativo é um indicador visual de depuração.

**Status:** arte procedural provisória, original do projeto (a confirmar na licença do código); cenário transferido sob demanda, de responsabilidade de quem enviar.

## 5. Fontes

- O CSS usa `Inter, ui-sans-serif, system-ui, sans-serif`.
- Nenhum arquivo `.woff`, `.woff2` ou `.ttf` é distribuído no repositório.
- O navegador resolve a fonte localmente; não há licença de fonte a distribuir enquanto nenhum arquivo for empacotado.
- Se uma fonte for adicionada no futuro, registrar nome, versão, licença e URL.

## 6. Áudio

- Nenhum efeito sonoro ou voz implementado.
- **Músicas originais (fixas):** arquivos `public/assets/phases/<personagem>/music.mp3` versionados com o projeto:
  - `plasmo/music.mp3` — "The Finalizer" (TEKKEN Project & Bandai Namco Game Music), fornecido pelo autor em `Downloads/plasmo_mus_e_scenario/`;
  - `volt/music.mp3` — "Hacked" (TEKKEN Project & Bandai Namco Game Music), fornecido em `Downloads/sukamura_mus/` (Sukamura é o placeholder "Volt"; sem sprites/cenário);
  - `sable/music.mp3` — "Go! Alex! Hope is Born!" (JAM Project / Street Fighter 6), fornecido em `Downloads/sable_mus_e_scenario/`;
  - `plantsfleshx/music.mp3` — "Breaker's Yard" (Seth Grey), fornecido em `Downloads/plantsfleshx_mus_e_scenario/`.
  **Licenças de redistribuição não confirmadas** — registrar/regularizar antes de publicar uma build.
- **Música customizada:** enviada pelo jogador (IndexedDB, não sai do navegador) ou colocada em `public/assets/phases/custom/<personagem>/music.*`. Sem custom, o original é usado como fallback.
- Ao adicionar áudio:
  - registrar autor, origem e licença;
  - confirmar permissão para uso e modificação;
  - respeitar políticas de autoplay do navegador (a recusa é tratada e o áudio retoma no primeiro gesto);
  - manter opção de mute/volume (botão **SOM** no rodapé, persistente).

## 7. Ferramentas e dependências de terceiros

### Dependências diretas

| Pacote | Versão | Licença | Uso |
|---|---|---|---|
| `vite` | 7.3.8 | MIT | Desenvolvimento e build. |
| `sat` | 0.9.0 | MIT | Declarado, **não integrado** à colisão atual. |

### Dependências transitivas

O `package-lock.json` registra as dependências transitivas do Vite (Rollup, esbuild, PostCSS, entre outras). Todas devem ser tratadas conforme suas respectivas licenças ao distribuir a build. Verificar o lockfile e os pacotes em `node_modules` antes de publicar.

### Ferramentas de produção de arte

- A documentação sugere Aseprite, Krita, Piskel, TexturePacker e Free Texture Packer como ferramentas possíveis.
- Nenhuma dessas ferramentas é distribuída com o jogo; o uso é apenas no pipeline de produção.
- Se uma ferramenta gerar assets derivados, registrar a licença do asset final, não apenas a da ferramenta.

## 8. Atribuições

Ainda não há atribuições formais registradas no jogo ou nos documentos.

Quando houver, incluir:

- nome do autor/organização;
- título do asset;
- URL de origem;
- licença;
- texto de atribuição exigido;
- local onde a atribuição aparece (tela de créditos, README, etc.).

## 9. Checklist antes de publicar

- [ ] Definir e adicionar `LICENSE` para o código.
- [ ] Registrar autor, origem e licença dos sprites do Plasmo.
- [ ] Definir a licença dos sprites da Sable (origem autoral já confirmada).
- [ ] Definir a licença dos sprites do Plantsfleshx (origem autoral já confirmada).
- [ ] Confirmar permissão de uso, modificação e distribuição.
- [ ] Substituir o oponente placeholder por arte com licença registrada.
- [ ] Registrar licença da arte final do cenário.
- [ ] Registrar licença de qualquer cenário/música por fase incluído em uma build distribuída.
- [ ] Registrar licença de qualquer fonte empacotada.
- [ ] Registrar licença de qualquer áudio adicionado.
- [ ] Revisar licenças das dependências diretas e transitivas.
- [ ] Incluir tela ou seção de créditos, se exigido.
- [ ] Atualizar este arquivo e o `CHANGELOG.md`.
- [ ] Só então publicar no Render.

## 10. Manutenção

Cada novo asset deve entrar na tabela do resumo com, no mínimo:

| Campo | Obrigatório |
|---|---|
| Nome do asset | Sim |
| Arquivo/caminho | Sim |
| Autor/origem | Sim |
| Licença | Sim |
| URL de origem | Quando existir |
| Data de aquisição | Sim |
| Atribuição exigida | Quando existir |
| Status (provisório/final) | Sim |

A ausência de licença é um bloqueador de publicação, não um detalhe opcional.
