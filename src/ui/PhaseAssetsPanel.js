/**
 * PhaseAssetsPanel — painel "Cenário e Música" do menu, com DUAS fontes
 * separadas:
 *
 *   - **ORIGINAIS**: arquivos fixos versionados em
 *     `public/assets/phases/<personagem>/` (somente leitura, com prévia);
 *   - **CUSTOMIZADOS**: envio pela interface (IndexedDB) ou arquivos copiados
 *     para `public/assets/phases/custom/<personagem>/`. Quando não há custom,
 *     o original é usado como fallback.
 *
 * A fonte ativa é global, escolhida no menu principal ou nas abas deste
 * painel, e persistida no navegador (`us.assets.source`). Quem guarda e
 * resolve os arquivos é `PhaseAssets`; quem toca é `PhaseMusic`; o `Game`
 * aplica a troca na fase em uso.
 */
import { PHASES } from '../config/match.js';
import {
  fileError, MUSIC_KIND, STAGE_KIND,
  ORIGINAL_SOURCE, CUSTOM_SOURCE, normalizeAssetSource,
  phaseAssetPath, customPhaseAssetPath,
} from '../assets/PhaseAssets.js';

/** Arena do jogador (Plasmo) — usada na partida rápida sem oponente com kit. */
const PLAYER_ENTRY = Object.freeze({
  id: 'plasmo',
  name: 'PLASMO',
  title: 'Arena do jogador (partida rápida)',
});

const SLOT_DEFS = [
  {
    kind: STAGE_KIND,
    label: 'CENÁRIO',
    accept: 'image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif',
    emptyOriginal: 'nenhum cenário original',
    emptyCustom: 'nenhum custom — usa o original',
    file: 'stage.png',
    pick: 'ENVIAR IMAGEM',
  },
  {
    kind: MUSIC_KIND,
    label: 'MÚSICA',
    accept: 'audio/*,.mp3,.ogg,.wav,.m4a,.aac,.webm',
    emptyOriginal: 'nenhuma música original',
    emptyCustom: 'nenhuma custom — usa a original',
    file: 'music.mp3',
    pick: 'ENVIAR ÁUDIO',
  },
];

const MODE_LABELS = Object.freeze({
  [ORIGINAL_SOURCE]: 'ORIGINAIS',
  [CUSTOM_SOURCE]: 'CUSTOMIZADOS',
});

const MODE_HINTS = Object.freeze({
  [ORIGINAL_SOURCE]:
    'Arquivos fixos em public/assets/phases/<personagem>/ — não são alterados pelo envio.',
  [CUSTOM_SOURCE]:
    'Envie pela interface ou copie para public/assets/phases/custom/<personagem>/. Sem custom, o original é usado.',
});

/** Escapa o nome do arquivo antes de entrar no innerHTML. */
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export class PhaseAssetsPanel {
  /**
   * @param {HTMLElement} root contêiner das linhas de fase
   * @param {import('../assets/PhaseAssets.js').PhaseAssets} assets
   * @param {object} [options]
   * @param {typeof PHASES} [options.phases]
   * @param {(phaseId:string)=>void} [options.onChange] avisou o jogo para
   *   recarregar os assets da fase (cenário/música em uso trocam na hora)
   * @param {(source:'original'|'custom')=>void} [options.onModeChange] a
   *   fonte ativa mudou nas abas do painel
   * @param {(url:string)=>HTMLAudioElement|null} [options.createAudio] prévia
   */
  constructor(root, assets, {
    phases = PHASES, onChange, onModeChange, createAudio,
  } = {}) {
    this.root = root;
    this.assets = assets;
    this.phases = phases;
    this.onChange = onChange ?? (() => {});
    this.onModeChange = onModeChange ?? (() => {});
    this.createAudio = createAudio
      ?? ((url) => (typeof Audio !== 'undefined' ? new Audio(url) : null));
    // `plasmo` (jogador) primeiro; as fases da campanha em seguida, sem
    // duplicar um id que já exista na lista.
    const entries = new Map();
    for (const entry of [PLAYER_ENTRY, ...phases]) {
      if (entry?.id && !entries.has(entry.id)) entries.set(entry.id, entry);
    }
    this.entries = [...entries.values()];
    this.mode = normalizeAssetSource(assets.source ?? ORIGINAL_SOURCE);
    this.rows = new Map(); // phaseId → referências da linha
    this.error = null;     // { phaseId, kind, message } do último envio inválido
    this.previewAudio = null;
    this.previewPhase = null;
    this.tabs = null;
    this.modeHint = null;
    this.list = null;
  }

  /** Monta as abas, as linhas e carrega o status atual de cada uma. */
  mount() {
    if (!this.root) return this;
    this.root.innerHTML = '';
    this.rows.clear();
    this._buildHeader();
    this.list = document.createElement('div');
    this.list.className = 'asset-list-rows';
    this.root.appendChild(this.list);
    this._renderRows();
    this.refresh().catch(() => {});
    return this;
  }

  /** Reconsulta a origem de todos os assets (após envio, remoção ou troca). */
  async refresh() {
    const mode = this.mode;
    await Promise.all([...this.rows.keys()].map((phaseId) => this._refreshRow(phaseId, mode)));
  }

  /**
   * Troca a fonte exibida/aplicada. `apply: false` é usado quando o menu
   * principal já aplicou a troca no jogo e só precisa sincronizar o painel.
   */
  setMode(source, { apply = true } = {}) {
    const next = normalizeAssetSource(source, this.mode);
    const changed = next !== this.mode;
    this.mode = next;
    this._syncTabs();
    if (apply) this.onModeChange(next);
    if (!changed || !this.list) return Promise.resolve();
    this.error = null;
    this.stopPreview();
    this._renderRows();
    return this.refresh();
  }

  /** Para a prévia da música (ao fechar o painel ou trocar de fonte). */
  stopPreview() {
    if (this.previewAudio) {
      try {
        this.previewAudio.pause();
      } catch { /* noop */ }
    }
    this.previewAudio = null;
    this.previewPhase = null;
    this._syncPreviewButtons();
  }

  _buildHeader() {
    const tabs = document.createElement('div');
    tabs.className = 'asset-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.innerHTML = `
      <button type="button" role="tab" data-source="${ORIGINAL_SOURCE}">${MODE_LABELS[ORIGINAL_SOURCE]}</button>
      <button type="button" role="tab" data-source="${CUSTOM_SOURCE}">${MODE_LABELS[CUSTOM_SOURCE]}</button>`;
    tabs.addEventListener('click', (event) => {
      const button = event.target.closest?.('button[data-source]');
      if (button) this.setMode(button.dataset.source).catch(() => {});
    });
    const hint = document.createElement('p');
    hint.className = 'asset-mode-hint';
    this.tabs = tabs;
    this.modeHint = hint;
    this.root.append(tabs, hint);
    this._syncTabs();
  }

  _syncTabs() {
    if (!this.tabs) return;
    for (const button of this.tabs.querySelectorAll('button[data-source]')) {
      const active = button.dataset.source === this.mode;
      button.classList.toggle('is-selected', active);
      button.setAttribute('aria-selected', String(active));
    }
    if (this.modeHint) this.modeHint.textContent = MODE_HINTS[this.mode];
  }

  _renderRows() {
    if (!this.list) return;
    this.list.innerHTML = '';
    this.rows.clear();
    this.entries.forEach((entry, index) => {
      this.list.appendChild(this._buildRow(entry, index));
    });
  }

  _buildRow(entry, index) {
    const row = document.createElement('div');
    row.className = 'asset-row';
    row.dataset.phase = entry.id;
    const head = document.createElement('div');
    head.className = 'asset-row-head';
    head.innerHTML = `<b>${index + 1} · ${escapeHtml(entry.name)}</b>`
      + `<span>${escapeHtml(entry.title ?? '')}</span>`;
    row.appendChild(head);

    const slots = document.createElement('div');
    slots.className = 'asset-slots';
    row.appendChild(slots);

    const refs = { entry, slots: {} };
    for (const def of SLOT_DEFS) {
      slots.appendChild(this._buildSlot(entry, def, refs));
    }
    this.rows.set(entry.id, refs);
    return row;
  }

  _buildSlot(entry, def, refs) {
    const custom = this.mode === CUSTOM_SOURCE;
    const slot = document.createElement('div');
    slot.className = `asset-slot is-${def.kind}`;
    slot.dataset.kind = def.kind;
    slot.innerHTML = `
      <span class="asset-slot-kind">${def.label}</span>
      ${def.kind === STAGE_KIND ? '<img class="asset-thumb" alt="Prévia do cenário" hidden>' : ''}
      <span class="asset-slot-status"></span>
      <small class="asset-path"></small>
      <span class="asset-slot-actions">
        ${def.kind === MUSIC_KIND
          ? '<button type="button" data-act="preview" hidden>▶ OUVIR</button>'
          : ''}
        ${custom ? `<button type="button" data-act="pick">${def.pick}</button>` : ''}
        ${custom ? '<button type="button" data-act="clear" hidden>REMOVER</button>' : ''}
      </span>
      ${custom ? `<input type="file" accept="${def.accept}" hidden>` : ''}`;

    const input = slot.querySelector('input[type="file"]');
    const pickBtn = slot.querySelector('[data-act="pick"]');
    const clearBtn = slot.querySelector('[data-act="clear"]');
    const previewBtn = slot.querySelector('[data-act="preview"]');
    const slotRefs = {
      phaseId: entry.id,
      slot,
      status: slot.querySelector('.asset-slot-status'),
      path: slot.querySelector('.asset-path'),
      thumb: slot.querySelector('.asset-thumb'),
      input,
      clearBtn,
      previewBtn,
      def,
    };
    refs.slots[def.kind] = slotRefs;

    pickBtn?.addEventListener('click', () => input.click());
    input?.addEventListener('change', () => {
      const file = input.files?.[0] ?? null;
      input.value = ''; // permite reenviar o mesmo arquivo
      if (file) this._handleFile(entry.id, def.kind, file);
    });
    clearBtn?.addEventListener('click', () => this._clear(entry.id, def.kind));
    if (previewBtn) {
      previewBtn.addEventListener('click', async () => {
        const describe = await this.assets.describe(entry.id, this.mode);
        const music = describe.music;
        if (!music?.src) return;
        this._togglePreview(entry.id, music.src);
      });
    }

    // Arrastar e soltar: só no modo custom, onde o envio é permitido.
    if (custom) {
      for (const type of ['dragenter', 'dragover']) {
        slot.addEventListener(type, (event) => {
          event.preventDefault();
          slot.classList.add('is-dragover');
        });
      }
      for (const type of ['dragleave', 'drop']) {
        slot.addEventListener(type, (event) => {
          event.preventDefault();
          slot.classList.remove('is-dragover');
        });
      }
      slot.addEventListener('drop', (event) => {
        const file = event.dataTransfer?.files?.[0] ?? null;
        if (file) this._handleFile(entry.id, def.kind, file);
      });
    }
    return slot;
  }

  async _handleFile(phaseId, kind, file) {
    const invalid = fileError(kind, file);
    if (invalid) {
      this.error = { phaseId, kind, message: invalid };
      await this._refreshRow(phaseId, this.mode);
      return;
    }
    try {
      await this.assets.setOverride(phaseId, kind, file);
    } catch (error) {
      this.error = { phaseId, kind, message: `falha ao salvar: ${error?.message ?? error}` };
      await this._refreshRow(phaseId, this.mode);
      return;
    }
    this.error = null;
    // Avisa o jogo ANTES de atualizar a linha: o Game recarrega primeiro e o
    // painel reaproveita o mesmo cache/blob URL da miniatura.
    this.onChange(phaseId);
    await this._refreshRow(phaseId, this.mode);
  }

  async _clear(phaseId, kind) {
    try {
      await this.assets.clearOverride(phaseId, kind);
    } catch (error) {
      this.error = { phaseId, kind, message: `falha ao remover: ${error?.message ?? error}` };
      await this._refreshRow(phaseId, this.mode);
      return;
    }
    this.error = null;
    this.onChange(phaseId);
    await this._refreshRow(phaseId, this.mode);
  }

  async _refreshRow(phaseId, mode = this.mode) {
    const refs = this.rows.get(phaseId);
    if (!refs) return;
    const describe = await this.assets.describe(phaseId, mode);
    if (this.mode !== mode) return; // a fonte mudou durante a consulta
    for (const def of SLOT_DEFS) {
      const entry = refs.slots[def.kind];
      const desc = describe[def.kind];
      this._renderStatus(entry, desc);
      if (def.kind === STAGE_KIND) this._renderThumb(entry, desc);
      if (def.kind === MUSIC_KIND) entry.previewBtn.hidden = !desc?.src;
      const custom = mode === CUSTOM_SOURCE;
      if (entry.clearBtn) entry.clearBtn.hidden = desc?.source !== 'upload';
      // Caminho exibido quando não há arquivo da fonte ativa. No modo custom
      // com fallback original, mostra onde o custom deve ser copiado.
      const showPath = !desc || (custom && desc.origin === ORIGINAL_SOURCE);
      entry.path.textContent = showPath
        ? (custom ? customPhaseAssetPath(phaseId, def.file) : phaseAssetPath(phaseId, def.file))
        : '';
      entry.path.hidden = !showPath;
    }
    this._syncPreviewButtons();
  }

  _renderStatus(entry, desc) {
    const { phaseId, kind, message } = this.error ?? {};
    if (phaseId === entry.phaseId && kind === entry.def.kind && message) {
      entry.status.innerHTML = `<em class="is-error">ERRO</em> ${escapeHtml(message)}`;
      return;
    }
    if (desc) {
      const badge = desc.source === 'upload'
        ? '<em class="is-upload">ENVIADO</em>'
        : desc.origin === CUSTOM_SOURCE
          ? '<em class="is-custom">CUSTOM</em>'
          : desc.fallback
            ? '<em class="is-original">ORIGINAL</em>'
            : '<em class="is-folder">ORIGINAL</em>';
      const suffix = desc.fallback ? ' <small>(fallback)</small>' : '';
      entry.status.innerHTML = `${badge} ${escapeHtml(desc.name)}${suffix}`;
      return;
    }
    const empty = this.mode === CUSTOM_SOURCE ? entry.def.emptyCustom : entry.def.emptyOriginal;
    entry.status.innerHTML = `<em>VAZIO</em> ${empty}`;
  }

  _renderThumb(entry, desc) {
    if (!entry.thumb) return;
    if (desc?.src) {
      entry.thumb.src = desc.src;
      entry.thumb.hidden = false;
    } else {
      entry.thumb.removeAttribute('src');
      entry.thumb.hidden = true;
    }
  }

  async _togglePreview(phaseId, url) {
    if (this.previewPhase === phaseId) {
      this.stopPreview();
      return;
    }
    this.stopPreview();
    const audio = this.createAudio(url);
    if (!audio) return;
    audio.loop = true;
    audio.volume = 0.8;
    try {
      const result = audio.play();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch { /* noop */ }
    this.previewAudio = audio;
    this.previewPhase = phaseId;
    this._syncPreviewButtons();
  }

  _syncPreviewButtons() {
    for (const [phaseId, refs] of this.rows) {
      const button = refs.slots[MUSIC_KIND]?.previewBtn;
      if (!button) continue;
      const active = this.previewPhase === phaseId;
      button.textContent = active ? '■ PARAR' : '▶ OUVIR';
      button.classList.toggle('is-active', active);
    }
  }
}
