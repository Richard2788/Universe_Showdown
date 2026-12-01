/**
 * PhaseAssets — cenário (imagem) e música de cada fase, por transferência de
 * arquivos.
 *
 * Duas fontes, nesta ordem de precedência:
 *
 *   1. **Envio pela interface** (painel "Cenário e Música" do menu): o arquivo
 *      fica no IndexedDB deste navegador e sobrepõe a pasta. Não altera o
 *      repositório — serve para testar na hora, neste aparelho.
 *   2. **Pasta versionada** `public/assets/phases/<fase>/`:
 *      `stage.png` (ou `.jpg`/`.jpeg`/`.webp`) e `music.mp3`
 *      (ou `.ogg`/`.m4a`/`.wav`). Copiar o arquivo para lá basta: o jogo
 *      carrega sozinho e a fase usa os dois automaticamente.
 *
 * Sem nenhum dos dois, a fase mantém o cenário procedural e o silêncio — o
 * comportamento atual do jogo, sem depender de asset externo.
 *
 * Módulo sem DOM no topo: `Image`/`Audio`/`indexedDB` só aparecem dentro de
 * funções, com fallbacks, para poder ser testado em Node injetando carregadores
 * e armazenamento falsos.
 */

/** Onde ficam os arquivos das fases (mesmo padrão absoluto de characters/). */
export const PHASES_DIR = '/assets/phases';

/** Cenário: a primeira variante encontrada na pasta vence. */
export const STAGE_CANDIDATES = Object.freeze([
  'stage.png', 'stage.jpg', 'stage.jpeg', 'stage.webp',
]);

/** Música: a primeira variante encontrada na pasta vence. */
export const MUSIC_CANDIDATES = Object.freeze([
  'music.mp3', 'music.ogg', 'music.m4a', 'music.wav',
]);

export const STAGE_KIND = 'stage';
export const MUSIC_KIND = 'music';

const STAGE_EXTS = Object.freeze(['png', 'jpg', 'jpeg', 'webp', 'gif']);
const MUSIC_EXTS = Object.freeze(['mp3', 'ogg', 'oga', 'wav', 'm4a', 'aac', 'webm']);
const KINDS = Object.freeze([STAGE_KIND, MUSIC_KIND]);

/** Id de fase seguro para virar nome de pasta (sem `..`, espaços ou barra). */
export function safePhaseId(phaseId) {
  return typeof phaseId === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(phaseId);
}

/** Caminho público de um arquivo de fase: `/assets/phases/<fase>/<arquivo>`. */
export function phaseAssetPath(phaseId, file) {
  return `${PHASES_DIR}/${phaseId}/${file}`;
}

/** Extensão minúscula sem o ponto (`'stage.PNG'` → `'png'`). */
export function fileExtension(name) {
  const value = String(name ?? '');
  const index = value.lastIndexOf('.');
  return index < 0 ? '' : value.slice(index + 1).toLowerCase();
}

/**
 * Aceita um arquivo como cenário: qualquer `image/*` ou extensão de imagem
 * (o Windows costuma mandar `file.type` vazio em alguns formatos, por isso a
 * extensão também vale).
 */
export function isStageFile(file) {
  if (!file) return false;
  if (String(file.type ?? '').startsWith('image/')) return true;
  return STAGE_EXTS.includes(fileExtension(file.name));
}

/** Aceita um arquivo como música: `audio/*` ou extensão de áudio conhecida. */
export function isMusicFile(file) {
  if (!file) return false;
  if (String(file.type ?? '').startsWith('audio/')) return true;
  return MUSIC_EXTS.includes(fileExtension(file.name));
}

/**
 * Motivo (em pt-BR) para REJEITAR o arquivo, ou `null` se for válido.
 * Usado pelo painel de envio e pelos testes de contrato.
 */
export function fileError(kind, file) {
  if (!KINDS.includes(kind)) return 'tipo de asset desconhecido';
  if (!file) return 'nenhum arquivo recebido';
  const valid = kind === STAGE_KIND ? isStageFile(file) : isMusicFile(file);
  if (valid) return null;
  return kind === STAGE_KIND
    ? 'envie uma imagem (PNG, JPG, WEBP ou GIF)'
    : 'envie um áudio (MP3, OGG, WAV ou M4A)';
}

/**
 * Retângulo que COBRE a arena (960 × 540) sem deformar a imagem: escala
 * `max(larg/al, alt/ah)` e centralização nos dois eixos. Usado pelo renderer
 * para desenhar o cenário da fase como fundo.
 */
export function coverRect(imageWidth, imageHeight, width, height) {
  if (!(imageWidth > 0 && imageHeight > 0 && width > 0 && height > 0)) {
    return { dx: 0, dy: 0, dw: width, dh: height };
  }
  const scale = Math.max(width / imageWidth, height / imageHeight);
  const dw = imageWidth * scale;
  const dh = imageHeight * scale;
  return { dx: (width - dw) / 2, dy: (height - dh) / 2, dw, dh };
}

/**
 * Fase da campanha correspondente a um oponente de partida rápida
 * (`?enemy=sable` → fase 3). Sem personagem correspondente, `null` — a partida
 * rápida fica com o cenário procedural e sem música.
 */
export function phaseForCharacter(character, phases) {
  if (!character) return null;
  return phases.find((phase) => phase.character === character) ?? null;
}

/** Resumo da origem de um asset para a UI: `upload` | `folder` | `null`. */
export function describeSource(entry) {
  if (!entry) return null;
  return { source: entry.source, name: entry.name, src: entry.src ?? null };
}

// ── Armazenamento dos envios (IndexedDB, com fallback em memória) ──────────

/** Store em memória: testes e navegadores sem IndexedDB (modo privado). */
export class MemoryPhaseStore {
  constructor() {
    this._records = new Map();
  }

  async get(phaseId) {
    const record = this._records.get(phaseId);
    return record ? { ...record } : null;
  }

  async set(record) {
    this._records.set(record.phaseId, { ...record });
  }

  async delete(phaseId) {
    this._records.delete(phaseId);
  }

  async keys() {
    return [...this._records.keys()];
  }
}

/**
 * Store no IndexedDB do navegador. Abertura preguiçosa (só quando um envio
 * acontece) e uma única conexão reutilizada.
 */
export class IndexedDBPhaseStore {
  constructor({ name = 'universe-showdown', storeName = 'phase-assets' } = {}) {
    this.name = name;
    this.storeName = storeName;
    this._db = null;
    this._opening = null;
  }

  _open() {
    if (this._db) return Promise.resolve(this._db);
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB indisponível neste ambiente'));
    }
    if (!this._opening) {
      this._opening = new Promise((resolve, reject) => {
        const request = indexedDB.open(this.name, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(this.storeName)) {
            db.createObjectStore(this.storeName, { keyPath: 'phaseId' });
          }
        };
        request.onsuccess = () => { this._db = request.result; resolve(this._db); };
        request.onerror = () => reject(request.error ?? new Error('falha ao abrir o IndexedDB'));
        request.onblocked = () => reject(new Error('IndexedDB bloqueado por outra aba'));
      });
    }
    return this._opening;
  }

  async get(phaseId) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const request = db.transaction(this.storeName, 'readonly')
        .objectStore(this.storeName).get(phaseId);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  }

  async set(record) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('gravação abortada'));
    });
  }

  async delete(phaseId) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).delete(phaseId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async keys() {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const request = db.transaction(this.storeName, 'readonly')
        .objectStore(this.storeName).getAllKeys();
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error);
    });
  }
}

/** IndexedDB quando existe; memória fora do navegador (testes/Node). */
export function createPhaseStore() {
  return typeof indexedDB !== 'undefined'
    ? new IndexedDBPhaseStore()
    : new MemoryPhaseStore();
}

// ── Carregadores padrão (só usados no navegador) ───────────────────────────

/** Carrega uma imagem; resolve `null` quando o arquivo não existe. */
export function defaultLoadImage(url) {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** Prova a existência de um áudio pelo elemento (fallback do HEAD). */
function probeAudioElement(url) {
  if (typeof Audio === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const done = (value) => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      resolve(value);
    };
    audio.onloadedmetadata = () => done(true);
    audio.onerror = () => done(null);
    audio.src = url;
  });
}

/**
 * Prova se a música existe: HEAD (barato) e, se o servidor não aceitar o
 * método (405/501) ou a rede falhar, cai para o elemento de áudio.
 *
 * Um 200 com `text/html` NÃO conta: servidores com SPA fallback (Vite dev,
 * hosts estáticos) respondem a qualquer caminho inexistente com a index.html.
 * Nesse caso devolve `null` ("não sei") para o chamador tentar o próximo
 * candidato (ex.: `music.mp3` ausente → `music.wav` presente).
 */
export async function defaultProbeAudio(url) {
  if (typeof fetch === 'function') {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      if (response.ok) {
        const type = response.headers?.get?.('content-type') ?? '';
        if (type.includes('text/html')) return null;
        return true;
      }
      if (response.status !== 405 && response.status !== 501) return null;
    } catch {
      // Sem rede/CORS: tenta pelo elemento de áudio abaixo.
    }
  }
  return probeAudioElement(url);
}

// ── Resolução dos assets de uma fase ───────────────────────────────────────

export class PhaseAssets {
  /**
   * @param {object} [options]
   * @param {object} [options.store] store de envios (padrão: IndexedDB/memória)
   * @param {(url:string)=>Promise<object|null>} [options.loadImage]
   * @param {(url:string)=>Promise<boolean|null>} [options.probeAudio]
   * @param {(blob:Blob)=>string} [options.createObjectURL]
   * @param {(url:string)=>void} [options.revokeObjectURL]
   */
  constructor({ store, loadImage, probeAudio, createObjectURL, revokeObjectURL } = {}) {
    this.store = store ?? createPhaseStore();
    this.loadImage = loadImage ?? defaultLoadImage;
    this.probeAudio = probeAudio ?? defaultProbeAudio;
    this.createObjectURL = createObjectURL
      ?? ((blob) => (typeof URL !== 'undefined' ? URL.createObjectURL(blob) : ''));
    this.revokeObjectURL = revokeObjectURL
      ?? ((url) => { try { URL.revokeObjectURL(url); } catch { /* noop */ } });
    this.cache = new Map(); // phaseId → Promise<{ stage, music }>
    this.objectUrls = new Map(); // `${phaseId}:${kind}` → blob URL criada
  }

  /**
   * Resolve os assets de uma fase (cacheada):
   * `{ stage: {image, src, source, name} | null, music: {url, src, source, name} | null }`.
   * `source` é `'upload'` (envio pela interface) ou `'folder'` (pasta da fase).
   */
  async resolve(phaseId) {
    if (!safePhaseId(phaseId)) return { stage: null, music: null };
    if (!this.cache.has(phaseId)) {
      this.cache.set(phaseId, this._load(phaseId));
    }
    return this.cache.get(phaseId);
  }

  /** Descarta o cache (e as blob URLs) de uma fase — chamado após enviar/remover. */
  async refresh(phaseId) {
    this.cache.delete(phaseId);
    const prefix = `${phaseId}:`;
    for (const key of [...this.objectUrls.keys()]) {
      if (!key.startsWith(prefix)) continue;
      this.revokeObjectURL(this.objectUrls.get(key));
      this.objectUrls.delete(key);
    }
  }

  /** Resumo para a UI: `{ stage: {source, name, src} | null, music: ... }`. */
  async describe(phaseId) {
    const { stage, music } = await this.resolve(phaseId);
    return { stage: describeSource(stage), music: describeSource(music) };
  }

  /** Guarda um arquivo enviado para uma fase (sobrepõe a pasta). */
  async setOverride(phaseId, kind, file) {
    if (!KINDS.includes(kind)) throw new Error(`tipo de asset desconhecido: ${kind}`);
    if (!safePhaseId(phaseId)) throw new Error(`fase inválida: ${phaseId}`);
    if (!file) throw new Error('nenhum arquivo recebido');
    const record = (await this.store.get(phaseId)) ?? { phaseId };
    record[kind] = file;
    record[`${kind}Name`] = file.name ?? kind;
    record.updatedAt = Date.now();
    await this.store.set(record);
    await this.refresh(phaseId);
  }

  /** Remove o envio de uma fase e volta para a pasta (ou para o padrão). */
  async clearOverride(phaseId, kind) {
    if (!KINDS.includes(kind)) throw new Error(`tipo de asset desconhecido: ${kind}`);
    const record = await this.store.get(phaseId);
    if (!record) return false;
    const had = Boolean(record[kind]) || Boolean(record[`${kind}Name`]);
    if (!had) return false;
    record[kind] = null;
    record[`${kind}Name`] = null;
    record.updatedAt = Date.now();
    await this.store.set(record);
    await this.refresh(phaseId);
    return true;
  }

  /** Lê os envios existentes (para a UI mostrar o que já está salvo). */
  async listOverrides() {
    if (typeof this.store.keys !== 'function') return [];
    try {
      return await this.store.keys();
    } catch {
      return [];
    }
  }

  async _load(phaseId) {
    let override = null;
    try {
      override = await this.store.get(phaseId);
    } catch (error) {
      console.warn('[Universe Showdown] envios da fase indisponíveis:', error);
    }
    return {
      stage: await this._loadStage(phaseId, override),
      music: await this._loadMusic(phaseId, override),
    };
  }

  /** Cenário: envio (blob) primeiro, depois a pasta da fase. */
  async _loadStage(phaseId, override) {
    const blob = override?.stage;
    if (blob) {
      const url = this.createObjectURL(blob);
      this.objectUrls.set(`${phaseId}:stage`, url);
      const image = await this.loadImage(url);
      if (image) {
        return {
          image, src: image.src || url, source: 'upload',
          name: override.stageName ?? 'arquivo enviado',
        };
      }
      // Envio corrompido/incompatível: descarta e cai para a pasta.
      this.revokeObjectURL(url);
      this.objectUrls.delete(`${phaseId}:stage`);
    }
    for (const file of STAGE_CANDIDATES) {
      const url = phaseAssetPath(phaseId, file);
      const image = await this.loadImage(url);
      if (image) return { image, src: image.src || url, source: 'folder', name: file };
    }
    return null;
  }

  /** Música: envio (blob) primeiro, depois a pasta da fase. */
  async _loadMusic(phaseId, override) {
    const blob = override?.music;
    if (blob) {
      const url = this.createObjectURL(blob);
      this.objectUrls.set(`${phaseId}:music`, url);
      const exists = await this.probeAudio(url);
      if (exists) {
        return { url, src: url, source: 'upload', name: override.musicName ?? 'arquivo enviado' };
      }
      this.revokeObjectURL(url);
      this.objectUrls.delete(`${phaseId}:music`);
    }
    for (const file of MUSIC_CANDIDATES) {
      const url = phaseAssetPath(phaseId, file);
      const exists = await this.probeAudio(url);
      if (exists) return { url, src: url, source: 'folder', name: file };
    }
    return null;
  }
}
