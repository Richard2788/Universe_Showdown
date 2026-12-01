/**
 * PhaseAssetsPanel — painel "Cenário e Música" do menu: transfere um arquivo
 * de cenário (imagem) e um de música para CADA fase da campanha.
 *
 * Duas formas de transferir, com a mesma leitura de status:
 *   - **ENVIAR** (botão ou arrastar o arquivo para o quadro): o arquivo vai
 *     para o IndexedDB deste navegador e sobrepõe a pasta;
 *   - **pasta da fase**: copiar para `public/assets/phases/<fase>/` com os
 *     nomes `stage.png` e `music.mp3` (o painel mostra o caminho exato).
 *
 * O painel só mostra e aplica; quem guarda e quem desenha/toca fica em
 * `PhaseAssets` (armazenamento/resolução), `PhaseMusic` (reprodução) e no
 * `Game` (troca de fase).
 */
import { PHASES } from '../config/match.js';
import { fileError, MUSIC_KIND, STAGE_KIND } from '../assets/PhaseAssets.js';

const SLOT_DEFS = [
  {
    kind: STAGE_KIND,
    label: 'CENÁRIO',
    accept: 'image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif',
    empty: 'nenhum — a fase usa o fundo procedural',
    file: 'stage.png',
    pick: 'ENVIAR IMAGEM',
  },
  {
    kind: MUSIC_KIND,
    label: 'MÚSICA',
    accept: 'audio/*,.mp3,.ogg,.wav,.m4a,.aac,.webm',
    empty: 'nenhuma — a fase fica em silêncio',
    file: 'music.mp3',
    pick: 'ENVIAR ÁUDIO',
  },
];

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
   * @param {(url:string)=>HTMLAudioElement|null} [options.createAudio] prévia
   */
  constructor(root, assets, { phases = PHASES, onChange, createAudio } = {}) {
    this.root = root;
    this.assets = assets;
    this.phases = phases;
    this.onChange = onChange ?? (() => {});
    this.createAudio = createAudio
      ?? ((url) => (typeof Audio !== 'undefined' ? new Audio(url) : null));
    this.rows = new Map(); // phaseId → referências da linha
    this.error = null;     // { phaseId, kind, message } do último envio inválido
    this.previewAudio = null;
    this.previewPhase = null;
  }

  /** Monta as linhas das fases e carrega o status atual de cada uma. */
  mount() {
    if (!this.root) return this;
    this.root.innerHTML = '';
    this.rows.clear();
    this.phases.forEach((phase, index) => this.root.appendChild(this._buildRow(phase, index)));
    this.refresh().catch(() => {});
    return this;
  }

  /** Reconsulta a origem de todos os assets (após envio, remoção ou troca). */
  async refresh() {
    await Promise.all([...this.rows.keys()].map((phaseId) => this._refreshRow(phaseId)));
  }

  /** Para a prévia da música (ao fechar o painel). */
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

  _buildRow(phase, index) {
    const row = document.createElement('div');
    row.className = 'asset-row';
    row.dataset.phase = phase.id;
    const head = document.createElement('div');
    head.className = 'asset-row-head';
    head.innerHTML = `<b>${index + 1} · ${escapeHtml(phase.name)}</b>`
      + `<span>${escapeHtml(phase.title ?? '')}</span>`;
    row.appendChild(head);

    const slots = document.createElement('div');
    slots.className = 'asset-slots';
    row.appendChild(slots);

    const refs = { phase, slots: {} };
    for (const def of SLOT_DEFS) {
      slots.appendChild(this._buildSlot(phase, def, refs));
    }
    this.rows.set(phase.id, refs);
    return row;
  }

  _buildSlot(phase, def, refs) {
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
          ? '<button type="button" data-act="preview" hidden>▶ TOCAR</button>'
          : ''}
        <button type="button" data-act="pick">${def.pick}</button>
        <button type="button" data-act="clear" hidden>REMOVER</button>
      </span>
      <input type="file" accept="${def.accept}" hidden>`;

    const input = slot.querySelector('input[type="file"]');
    const pickBtn = slot.querySelector('[data-act="pick"]');
    const clearBtn = slot.querySelector('[data-act="clear"]');
    const previewBtn = slot.querySelector('[data-act="preview"]');
    const entry = {
      phaseId: phase.id,
      slot,
      status: slot.querySelector('.asset-slot-status'),
      path: slot.querySelector('.asset-path'),
      thumb: slot.querySelector('.asset-thumb'),
      input,
      clearBtn,
      previewBtn,
      def,
    };
    refs.slots[def.kind] = entry;

    pickBtn.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      const file = input.files?.[0] ?? null;
      input.value = ''; // permite reenviar o mesmo arquivo
      if (file) this._handleFile(phase.id, def.kind, file);
    });
    clearBtn.addEventListener('click', () => this._clear(phase.id, def.kind));
    if (previewBtn) {
      previewBtn.addEventListener('click', async () => {
        const describe = await this.assets.describe(phase.id);
        const music = describe.music;
        if (!music?.src) return;
        this._togglePreview(phase.id, music.src);
      });
    }

    // Arrastar e soltar: o quadro inteiro aceita o arquivo do tipo dele.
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
      if (file) this._handleFile(phase.id, def.kind, file);
    });
    return slot;
  }

  async _handleFile(phaseId, kind, file) {
    const invalid = fileError(kind, file);
    if (invalid) {
      this.error = { phaseId, kind, message: invalid };
      await this._refreshRow(phaseId);
      return;
    }
    try {
      await this.assets.setOverride(phaseId, kind, file);
    } catch (error) {
      this.error = { phaseId, kind, message: `falha ao salvar: ${error?.message ?? error}` };
      await this._refreshRow(phaseId);
      return;
    }
    this.error = null;
    // Avisa o jogo ANTES de atualizar a linha: o Game recarrega primeiro e o
    // painel reaproveita o mesmo cache/blob URL da miniatura.
    this.onChange(phaseId);
    await this._refreshRow(phaseId);
  }

  async _clear(phaseId, kind) {
    try {
      await this.assets.clearOverride(phaseId, kind);
    } catch (error) {
      this.error = { phaseId, kind, message: `falha ao remover: ${error?.message ?? error}` };
      await this._refreshRow(phaseId);
      return;
    }
    this.error = null;
    this.onChange(phaseId);
    await this._refreshRow(phaseId);
  }

  async _refreshRow(phaseId) {
    const refs = this.rows.get(phaseId);
    if (!refs) return;
    const describe = await this.assets.describe(phaseId);
    for (const def of SLOT_DEFS) {
      const entry = refs.slots[def.kind];
      const desc = describe[def.kind];
      this._renderStatus(entry, desc);
      if (def.kind === STAGE_KIND) this._renderThumb(entry, desc);
      if (def.kind === MUSIC_KIND) entry.previewBtn.hidden = !desc?.src;
      entry.clearBtn.hidden = desc?.source !== 'upload';
      entry.path.textContent = desc
        ? ''
        : `public/assets/phases/${phaseId}/${def.file}`;
      entry.path.hidden = Boolean(desc);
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
        : '<em class="is-folder">PASTA</em>';
      entry.status.innerHTML = `${badge} ${escapeHtml(desc.name)}`;
      return;
    }
    entry.status.innerHTML = `<em>VAZIO</em> ${entry.def.empty}`;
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
      button.textContent = active ? '■ PARAR' : '▶ TOCAR';
      button.classList.toggle('is-active', active);
    }
  }
}
