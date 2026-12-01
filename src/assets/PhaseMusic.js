/**
 * PhaseMusic — toca a música da fase atual em loop, com pausa no menu e
 * botão de mudo persistente.
 *
 * A reprodução é "intenção + elemento": `wantPlaying` registra se a música
 * DEVERIA tocar, para que pausar no menu e voltar à partida não recriem o
 * áudio nem reiniciem a faixa do zero. A recusa de autoplay do navegador
 * (`NotAllowedError`) é engolida — a próxima interação do jogador (abrir/
 * fechar o menu, começar partida) chama `resume()` e o áudio toca.
 *
 * Não há outro áudio no jogo: este é o primeiro (fase da campanha ou
 * oponente com kit na partida rápida).
 */

/** Volume padrão da música de fase (0..1). */
export const MUSIC_VOLUME = 0.55;

/** Chave do mudo no localStorage (o jogo ainda não tem preferências). */
export const MUSIC_MUTED_KEY = 'us.music.muted';

function readMuted(storage) {
  try {
    return storage?.getItem(MUSIC_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(storage, muted) {
  try {
    if (muted) storage?.setItem(MUSIC_MUTED_KEY, '1');
    else storage?.removeItem(MUSIC_MUTED_KEY);
  } catch {
    // Sem localStorage (modo privado): o mudo vale só para esta sessão.
  }
}

export class PhaseMusic {
  /**
   * @param {object} options
   * @param {import('./PhaseAssets.js').PhaseAssets} options.assets
   * @param {number} [options.volume]
   * @param {boolean} [options.muted]
   * @param {(url:string)=>HTMLAudioElement|null} [options.createAudio]
   * @param {Storage} [options.storage] onde persistir o mudo
   */
  constructor({ assets, volume = MUSIC_VOLUME, muted, createAudio, storage } = {}) {
    this.assets = assets;
    this.volume = volume;
    this.createAudio = createAudio
      ?? ((url) => (typeof Audio !== 'undefined' ? new Audio(url) : null));
    this.storage = storage
      ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.muted = muted ?? readMuted(this.storage);
    this.audio = null;
    this.phaseId = null;
    this.wantPlaying = false;
  }

  /** Liga/desliga a música (botão SOM) e persiste a escolha. */
  setMuted(value) {
    this.muted = Boolean(value);
    writeMuted(this.storage, this.muted);
    if (this.audio) this.audio.muted = this.muted;
    return this.muted;
  }

  toggleMuted() {
    return this.setMuted(!this.muted);
  }

  /**
   * Toca a música de uma fase. Se já for a fase atual, só retoma — não
   * reinicia a faixa. Sem música para a fase, silencia (mantém a fase atual
   * registrada para o painel saber o que está ativo).
   */
  async play(phaseId) {
    if (!phaseId) {
      this.stop();
      return;
    }
    if (this.phaseId === phaseId && this.audio) {
      this.wantPlaying = true;
      this._resume();
      return;
    }
    this._teardown();
    this.phaseId = phaseId;
    const { music } = await this.assets.resolve(phaseId);
    if (this.phaseId !== phaseId) return; // outra fase assumiu durante a carga
    if (!music) return;
    const audio = this.createAudio(music.url);
    if (!audio) return;
    audio.loop = true;
    audio.volume = this.volume;
    audio.muted = this.muted;
    this.audio = audio;
    this.wantPlaying = true;
    this._resume();
  }

  /**
   * Pausa SEM perder a intenção de tocar (ex.: menu aberto): `resume()` volta
   * a mesma faixa de onde parou. Quem deve apagar a intenção é `stop()`.
   */
  pause() {
    try {
      this.audio?.pause();
    } catch { /* noop */ }
  }

  /** Retoma de onde parou, quando a intenção ainda é tocar. */
  resume() {
    if (!this.wantPlaying || !this.audio) return;
    this._resume();
  }

  /** Silencia, apaga a intenção de tocar e esquece a fase atual. */
  stop() {
    this.pause();
    this.phaseId = null;
    this._teardown();
    this.wantPlaying = false;
  }

  /**
   * Recarrega a música de uma fase após envio/remoção no painel: se ela
   * estiver em uso, o elemento é recriado com o arquivo novo e volta a tocar
   * do início; caso contrário, só invalida o que estiver guardado.
   */
  async refresh(phaseId) {
    if (this.phaseId !== phaseId) return;
    const resume = this.wantPlaying;
    this._teardown();
    if (resume) await this.play(phaseId);
  }

  _teardown() {
    if (!this.audio) return;
    try {
      this.audio.pause();
    } catch { /* noop */ }
    try {
      // Solta a URL antiga para o navegador não segurar o arquivo em memória.
      if (typeof this.audio.removeAttribute === 'function') {
        this.audio.removeAttribute('src');
        this.audio.load?.();
      }
    } catch { /* noop */ }
    this.audio = null;
  }

  _resume() {
    if (!this.audio) return;
    try {
      const result = this.audio.play();
      if (result && typeof result.catch === 'function') {
        // Autoplay bloqueado (sem gesto do usuário ainda): tenta de novo no
        // próximo resume()/gesto, sem poluir o console com rejeição.
        result.catch(() => {});
      }
    } catch { /* noop */ }
  }
}
