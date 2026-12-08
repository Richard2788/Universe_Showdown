/**
 * Cenário e música por fase (transferência de arquivos).
 *
 * Contratos:
 *   - convenção da pasta `public/assets/phases/<fase>/` (caminho, candidatos,
 *     id de fase seguro) e o mapeamento oponente → fase na partida rápida;
 *   - `coverRect`: o cenário cobre a arena 960 × 540 sem deformar;
 *   - validação dos arquivos enviados (imagem × áudio);
 *   - precedência **envio (IndexedDB) > pasta > procedural/silêncio**;
 *   - ciclo de reprodução da música: loop, pausa no menu, troca de fase,
 *     mudo persistente, refresh pós-envio e engolir recusa de autoplay.
 *
 * Os carregadores de imagem/áudio e o armazenamento são injetados: os testes
 * rodam em Node, sem `Image`/`Audio`/`indexedDB`.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PHASES_DIR, STAGE_CANDIDATES, MUSIC_CANDIDATES,
  phaseAssetPath, customPhaseAssetPath, coverRect, safePhaseId, fileExtension,
  isStageFile, isMusicFile, fileError, phaseForCharacter,
  defaultProbeAudio, MemoryPhaseStore, PhaseAssets,
  ORIGINAL_SOURCE, CUSTOM_SOURCE, ASSET_SOURCE_KEY,
  isAssetSource, readAssetSource, writeAssetSource,
} from '../src/assets/PhaseAssets.js';
import { PhaseMusic, MUSIC_VOLUME, MUSIC_MUTED_KEY } from '../src/assets/PhaseMusic.js';
import { PHASES } from '../src/config/match.js';

/** Ambiente falso: arquivos da "pasta" + store em memória + blob URLs falsas. */
function fakeEnv({ folder = [], brokenUploads = false, source } = {}) {
  const folderSet = new Set(folder);
  const store = new MemoryPhaseStore();
  const revoked = [];
  const created = [];
  const exists = (url) => (url.startsWith('blob:') ? !brokenUploads : folderSet.has(url));
  const assets = new PhaseAssets({
    store,
    source,
    loadImage: async (url) => (exists(url) ? { src: url } : null),
    probeAudio: async (url) => (exists(url) ? true : null),
    createObjectURL: (blob) => {
      const url = `blob:${blob?.name ?? 'upload'}`;
      created.push(url);
      return url;
    },
    revokeObjectURL: (url) => revoked.push(url),
  });
  return { assets, store, revoked, created };
}

describe('Fases — convenção da pasta de transferência', () => {
  it('todo id de fase é seguro para virar nome de pasta', () => {
    for (const phase of PHASES) {
      assert.ok(safePhaseId(phase.id), `id inválido: ${phase.id}`);
    }
    assert.equal(safePhaseId('../etc'), false);
    assert.equal(safePhaseId('Fase 1'), false);
    assert.equal(safePhaseId(undefined), false);
  });

  it('o caminho público segue /assets/phases/<fase>/<arquivo>', () => {
    assert.ok(PHASES_DIR.startsWith('/'));
    assert.equal(
      phaseAssetPath('sentinela', 'stage.png'),
      '/assets/phases/sentinela/stage.png',
    );
    assert.equal(phaseAssetPath('omega', 'music.mp3'), '/assets/phases/omega/music.mp3');
  });

  it('os candidatos têm os nomes documentados e são únicos', () => {
    assert.equal(STAGE_CANDIDATES[0], 'stage.png');
    assert.equal(MUSIC_CANDIDATES[0], 'music.mp3');
    assert.equal(new Set(STAGE_CANDIDATES).size, STAGE_CANDIDATES.length);
    assert.equal(new Set(MUSIC_CANDIDATES).size, MUSIC_CANDIDATES.length);
    for (const file of [...STAGE_CANDIDATES, ...MUSIC_CANDIDATES]) {
      assert.match(file, /^[a-z]+\.[a-z0-9]+$/, `nome de arquivo inválido: ${file}`);
    }
  });

  it('partida rápida mapeia o oponente com kit para a fase dele', () => {
    const sable = phaseForCharacter('sable', PHASES);
    assert.equal(sable, PHASES[2]);
    assert.equal(sable.id, 'sable');
    // Plasmo não é fase da campanha → partida rápida fica procedural/silêncio.
    assert.equal(phaseForCharacter('plasmo', PHASES), null);
    assert.equal(phaseForCharacter(undefined, PHASES), null);
    assert.equal(phaseForCharacter('sable', []), null);
  });
});

describe('coverRect — o cenário cobre a arena sem deformar', () => {
  const W = 960, H = 540;

  it('imagem na proporção exata preenche o quadro', () => {
    assert.deepEqual(coverRect(1920, 1080, W, H), { dx: 0, dy: 0, dw: 960, dh: 540 });
  });

  it('panorâmica estoura na largura e fica centralizada', () => {
    const rect = coverRect(3000, 1000, W, H);
    assert.ok(rect.dw >= W && rect.dh >= H, 'deve cobrir a arena inteira');
    assert.ok(Math.abs(rect.dy) < 1e-9, 'sem sobra vertical');
    assert.ok(Math.abs(rect.dx - (W - rect.dw) / 2) < 1e-9, 'centralizado na horizontal');
    assert.ok(Math.abs(rect.dw / rect.dh - 3) < 1e-9, 'proporção 3:1 preservada');
  });

  it('vertical estoura na altura e fica centralizada', () => {
    const rect = coverRect(600, 1200, W, H);
    assert.ok(rect.dw >= W && rect.dh >= H, 'deve cobrir a arena inteira');
    assert.ok(Math.abs(rect.dx) < 1e-9, 'sem sobra horizontal');
    assert.ok(Math.abs(rect.dy - (H - rect.dh) / 2) < 1e-9, 'centralizado na vertical');
  });

  it('dimensão inválida cai no quadro cheio (sem quebrar o render)', () => {
    assert.deepEqual(coverRect(0, 0, W, H), { dx: 0, dy: 0, dw: W, dh: H });
    assert.deepEqual(coverRect(NaN, NaN, W, H), { dx: 0, dy: 0, dw: W, dh: H });
  });
});

describe('Arquivos enviados — validação por tipo e extensão', () => {
  it('aceita imagem e áudio, inclusive sem MIME (Windows)', () => {
    assert.equal(fileError('stage', { name: 'cena.png', type: '' }), null);
    assert.equal(fileError('stage', { name: 'cena.WEBP', type: 'image/webp' }), null);
    assert.equal(fileError('music', { name: 'theme.mp3', type: '' }), null);
    assert.equal(fileError('music', { name: 'theme.ogg', type: 'audio/ogg' }), null);
    assert.equal(isStageFile({ name: 'x.gif', type: '' }), true);
    assert.equal(isMusicFile({ name: 'x.webm', type: '' }), true);
    assert.equal(fileExtension('CENA.PNG'), 'png');
  });

  it('recusa o tipo trocado com mensagem em pt-BR', () => {
    assert.match(fileError('stage', { name: 'faixa.mp3', type: 'audio/mpeg' }), /imagem/);
    assert.match(fileError('music', { name: 'cena.png', type: 'image/png' }), /áudio/);
    assert.match(fileError('stage', null), /nenhum arquivo/);
    assert.match(fileError('wat', { name: 'x.png' }), /desconhecido/);
    assert.equal(isStageFile({ name: 'x.mp3', type: 'audio/mpeg' }), false);
    assert.equal(isMusicFile({ name: 'x.png', type: 'image/png' }), false);
  });
});

describe('PhaseAssets — precedência: envio > pasta > procedural', () => {
  it('usa a pasta quando não há envio e fica vazio sem arquivo nenhum', async () => {
    const { assets } = fakeEnv({
      folder: ['/assets/phases/volt/stage.png', '/assets/phases/volt/music.mp3'],
    });

    const volt = await assets.resolve('volt');
    assert.equal(volt.stage.source, 'folder');
    assert.equal(volt.stage.name, 'stage.png');
    assert.equal(volt.music.source, 'folder');
    assert.equal(volt.music.name, 'music.mp3');

    const sentinela = await assets.resolve('sentinela');
    assert.equal(sentinela.stage, null, 'sem arquivo → cenário procedural');
    assert.equal(sentinela.music, null, 'sem arquivo → silêncio');
  });

  it('o envio da interface sobrepõe a pasta e o REMOVER volta para ela', async () => {
    const { assets, store } = fakeEnv({
      folder: ['/assets/phases/volt/stage.png', '/assets/phases/volt/music.mp3'],
    });

    await assets.setOverride('volt', 'stage', { name: 'cena-nova.png', type: 'image/png' });
    let resolved = await assets.resolve('volt');
    assert.equal(resolved.stage.source, 'upload');
    assert.equal(resolved.stage.name, 'cena-nova.png');
    assert.equal(resolved.music.source, 'folder', 'só o cenário foi enviado');

    const record = await store.get('volt');
    assert.equal(record.stageName, 'cena-nova.png');
    assert.deepEqual(await assets.listOverrides(), ['volt']);

    assert.equal(await assets.clearOverride('volt', 'stage'), true);
    resolved = await assets.resolve('volt');
    assert.equal(resolved.stage.source, 'folder', 'removido → volta para a pasta');
    assert.deepEqual(await assets.listOverrides(), ['volt'], 'a música continua guardada');
    assert.equal(await assets.clearOverride('plantsfleshx', 'music'), false, 'nada a remover');
  });

  it('envio corrompido cai para a pasta em vez de quebrar a fase', async () => {
    const { assets } = fakeEnv({
      folder: ['/assets/phases/omega/stage.png'],
      brokenUploads: true,
    });
    await assets.setOverride('omega', 'stage', { name: 'quebrada.png', type: 'image/png' });
    const resolved = await assets.resolve('omega');
    assert.equal(resolved.stage.source, 'folder');
    assert.equal(resolved.stage.name, 'stage.png');
  });

  it('refresh descarta cache e revoga as blob URLs do envio', async () => {
    const { assets, revoked, created } = fakeEnv({ folder: [] });
    await assets.setOverride('sable', 'stage', { name: 'x.png', type: 'image/png' });
    const first = await assets.resolve('sable');
    assert.equal(first.stage.source, 'upload');
    assert.deepEqual(created, ['blob:x.png'], 'uma URL criada no primeiro load');
    assert.deepEqual(revoked, [], 'a URL ainda está em uso');

    await assets.refresh('sable');
    assert.deepEqual(revoked, ['blob:x.png'], 'URL revogada ao descartar o cache');
    await assets.resolve('sable');
    assert.equal(created.length, 2, 'load novo cria outra URL após o refresh');
  });

  it('id de fase inseguro não consulta o armazenamento', async () => {
    const { assets } = fakeEnv({ folder: ['/assets/phases/volt/stage.png'] });
    assert.deepEqual(await assets.resolve('../volt'), { stage: null, music: null });
    assert.deepEqual(await assets.resolve(''), { stage: null, music: null });
    await assert.rejects(
      () => assets.setOverride('../volt', 'stage', { name: 'x.png' }),
      /fase inválida/,
    );
    await assert.rejects(
      () => assets.setOverride('volt', 'video', { name: 'x.mp4' }),
      /desconhecido/,
    );
  });

  it('describe entrega origem, nome e src para a UI', async () => {
    const { assets } = fakeEnv({ folder: ['/assets/phases/sable/music.mp3'] });
    await assets.setOverride('sable', 'stage', { name: 'arena.png', type: 'image/png' });
    const describe = await assets.describe('sable');
    assert.deepEqual(Object.keys(describe), ['stage', 'music']);
    assert.equal(describe.stage.source, 'upload');
    assert.equal(describe.stage.name, 'arena.png');
    assert.equal(describe.stage.src, 'blob:arena.png');
    assert.equal(describe.stage.origin, CUSTOM_SOURCE);
    assert.equal(describe.music.source, 'folder');
    assert.equal(describe.music.src, '/assets/phases/sable/music.mp3');
    assert.equal(describe.music.origin, ORIGINAL_SOURCE);
    assert.equal(describe.music.fallback, true, 'custom sem arquivo cai no original');
  });

  it('modo original ignora o envio da interface e usa só a pasta versionada', async () => {
    const { assets } = fakeEnv({
      folder: ['/assets/phases/sable/stage.png', '/assets/phases/sable/music.mp3'],
      source: ORIGINAL_SOURCE,
    });
    await assets.setOverride('sable', 'stage', { name: 'custom.png', type: 'image/png' });

    const resolved = await assets.resolve('sable');
    assert.equal(resolved.stage.source, 'folder');
    assert.equal(resolved.stage.origin, ORIGINAL_SOURCE);
    assert.equal(resolved.stage.name, 'stage.png');
    assert.equal(resolved.stage.fallback, false);
    assert.equal(resolved.music.name, 'music.mp3');

    const customView = await assets.describe('sable', CUSTOM_SOURCE);
    assert.equal(customView.stage.source, 'upload', 'a visão custom ainda enxerga o envio');
    assert.equal(customView.stage.origin, CUSTOM_SOURCE);
  });

  it('modo custom usa a pasta custom e cai para o original quando falta', async () => {
    const { assets } = fakeEnv({
      source: CUSTOM_SOURCE,
      folder: [
        customPhaseAssetPath('plantsfleshx', 'stage.jpg'),
        customPhaseAssetPath('plantsfleshx', 'music.mp3'),
        '/assets/phases/plantsfleshx/stage.jpg',
        '/assets/phases/sable/stage.jpg',
      ],
    });

    const resolved = await assets.resolve('plantsfleshx');
    assert.equal(resolved.stage.origin, CUSTOM_SOURCE);
    assert.equal(resolved.stage.src, '/assets/phases/custom/plantsfleshx/stage.jpg');
    assert.equal(resolved.stage.fallback, false);
    assert.equal(resolved.music.origin, CUSTOM_SOURCE);
    assert.equal(resolved.music.fallback, false);

    // Sem custom, o original continua tocando como fallback.
    const sable = await assets.resolve('sable');
    assert.equal(sable.stage.origin, ORIGINAL_SOURCE);
    assert.equal(sable.stage.fallback, true);
    assert.equal(sable.stage.name, 'stage.jpg');
  });

  it('setSource troca a fonte, persiste e valida valores desconhecidos', () => {
    const values = new Map();
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    };
    const assets = new PhaseAssets({ store: new MemoryPhaseStore(), storage });

    assert.equal(assets.source, CUSTOM_SOURCE, 'padrão do módulo preserva o contrato antigo');
    assert.equal(assets.setSource(ORIGINAL_SOURCE), ORIGINAL_SOURCE);
    assert.equal(values.get(ASSET_SOURCE_KEY), ORIGINAL_SOURCE);
    assert.equal(readAssetSource(storage), ORIGINAL_SOURCE);
    assert.equal(assets.setSource('invalida'), CUSTOM_SOURCE, 'valor inválido volta ao padrão');
    assert.equal(isAssetSource('original'), true);
    assert.equal(isAssetSource('custom'), true);
    assert.equal(isAssetSource('outra'), false);

    writeAssetSource(storage, ORIGINAL_SOURCE);
    assert.equal(new PhaseAssets({ store: new MemoryPhaseStore(), storage }).source,
      ORIGINAL_SOURCE, 'nova instância lê a fonte salva');
  });

  it('música da pasta: HEAD 200/text-html (SPA fallback) não conta como áudio', async () => {
    // No dev server, caminho inexistente responde 200 com a index.html —
    // sem essa checagem, "music.mp3" falso positivo esconde o "music.wav".
    const originalFetch = globalThis.fetch;
    const seen = [];
    globalThis.fetch = async (url, options) => {
      seen.push([url, options?.method]);
      if (url.endsWith('music.mp3')) {
        return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' } };
      }
      return { ok: true, status: 200, headers: { get: () => 'audio/wav' } };
    };
    try {
      assert.equal(await defaultProbeAudio('/assets/phases/x/music.mp3'), null, 'HTML não é áudio');
      assert.equal(await defaultProbeAudio('/assets/phases/x/music.wav'), true, 'audio/wav existe');
      assert.ok(seen.every(([, method]) => method === 'HEAD'), 'prova barata por HEAD');
      assert.deepEqual(seen.map(([url]) => url), [
        '/assets/phases/x/music.mp3', '/assets/phases/x/music.wav',
      ]);

      // 404 (host estático sem fallback) também é "não encontrado".
      globalThis.fetch = async () => ({ ok: false, status: 404, headers: { get: () => null } });
      assert.equal(await defaultProbeAudio('/assets/phases/x/music.mp3'), null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('resolve pula o candidato com HEAD de HTML e acha o wav da pasta', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, { method } = {}) => {
      if (method !== 'HEAD') throw new Error('esperava HEAD');
      // Só o wav existe: mp3 volta SPA fallback (HTML), os outros, 404.
      if (url.endsWith('music.wav')) {
        return { ok: true, status: 200, headers: { get: () => 'audio/wav' } };
      }
      if (url.endsWith('music.mp3')) {
        return { ok: true, status: 200, headers: { get: () => 'text/html' } };
      }
      return { ok: false, status: 404, headers: { get: () => null } };
    };
    try {
      const assets = new PhaseAssets({
        store: new MemoryPhaseStore(),
        source: ORIGINAL_SOURCE,
        loadImage: async () => null,
        probeAudio: defaultProbeAudio,
      });
      const resolved = await assets.resolve('omega');
      assert.equal(resolved.music?.source, 'folder');
      assert.equal(resolved.music?.name, 'music.wav', 'wav vence o mp3 inexistente');
      assert.equal(resolved.music?.url, '/assets/phases/omega/music.wav');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

// ── Música ─────────────────────────────────────────────────────────────────

const MUSIC_BY_PHASE = {
  volt: { url: '/assets/phases/volt/music.mp3', source: 'folder', name: 'music.mp3' },
  sable: { url: 'blob:tema-sable.mp3', source: 'upload', name: 'tema-sable.mp3' },
  // sentinela: sem música.
};
const fakeAssets = { resolve: async (id) => ({ music: MUSIC_BY_PHASE[id] ?? null }) };

function audioEnv({ rejectPlay = false } = {}) {
  const instances = [];
  const createAudio = (url) => {
    const audio = {
      url,
      loop: false,
      volume: 1,
      muted: false,
      paused: true,
      playCalls: 0,
      pauseCalls: 0,
      play() {
        this.paused = false;
        this.playCalls += 1;
        return rejectPlay
          ? Promise.reject(new Error('NotAllowedError: autoplay bloqueado'))
          : Promise.resolve();
      },
      pause() {
        this.paused = true;
        this.pauseCalls += 1;
      },
    };
    instances.push(audio);
    return audio;
  };
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  return { instances, createAudio, storage, values };
}

describe('PhaseMusic — reprodução da música da fase', () => {
  it('toca em loop e não recria o áudio para a mesma fase', async () => {
    const { instances, createAudio, storage } = audioEnv();
    const music = new PhaseMusic({ assets: fakeAssets, createAudio, storage });

    await music.play('volt');
    assert.equal(instances.length, 1);
    assert.equal(instances[0].loop, true, 'música de fase é em loop');
    assert.equal(instances[0].volume, MUSIC_VOLUME);
    assert.equal(instances[0].paused, false);
    assert.equal(music.phaseId, 'volt');

    await music.play('volt');
    assert.equal(instances.length, 1, 'mesma fase → só retoma, sem reiniciar');
    assert.equal(instances[0].playCalls, 2);
  });

  it('pausa no menu e retoma de onde parou; stop apaga a intenção', async () => {
    const { instances, createAudio, storage } = audioEnv();
    const music = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    await music.play('volt');
    const audio = instances[0];

    music.pause();
    assert.equal(audio.paused, true, 'menu aberto → silêncio');
    music.resume();
    assert.equal(audio.paused, false, 'menu fechado → mesma faixa, sem reiniciar');
    assert.equal(instances.length, 1);

    music.stop();
    music.resume();
    assert.equal(audio.paused, true, 'sem fase ativa, resume não toca nada');
    assert.equal(music.phaseId, null);
    assert.equal(music.audio, null);
  });

  it('troca de fase troca a faixa e a anterior para', async () => {
    const { instances, createAudio, storage } = audioEnv();
    const music = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    await music.play('volt');
    await music.play('sable');
    assert.equal(instances.length, 2);
    assert.equal(instances[0].paused, true, 'faixa anterior parou');
    assert.equal(instances[1].url, 'blob:tema-sable.mp3');
    assert.equal(music.phaseId, 'sable');
  });

  it('fase sem música fica em silêncio e stop limpa a fase', async () => {
    const { instances, createAudio, storage } = audioEnv();
    const music = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    await music.play('volt');
    await music.play('sentinela');
    assert.equal(instances.length, 1, 'nenhum áudio criado para fase sem música');
    assert.equal(music.audio, null);
    assert.equal(music.phaseId, 'sentinela');

    await music.play(null);
    assert.equal(music.phaseId, null);
    assert.equal(music.audio, null);
    await music.stop();
    assert.equal(music.phaseId, null);
  });

  it('engole a recusa de autoplay sem rejeição não tratada', async () => {
    const { instances, createAudio, storage } = audioEnv({ rejectPlay: true });
    const music = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    await music.play('volt'); // não pode lançar
    assert.equal(music.phaseId, 'volt');
    assert.equal(instances.length, 1);
    assert.ok(music.audio, 'elemento mantido para o próximo gesto tentar de novo');
    music.resume(); // nova tentativa também sem lançar
    assert.equal(music.audio, instances[0]);
  });

  it('mudo afeta o áudio atual e persiste no storage', async () => {
    const { instances, createAudio, storage, values } = audioEnv();
    const music = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    await music.play('volt');

    assert.equal(music.toggleMuted(), true);
    assert.equal(instances[0].muted, true);
    assert.equal(values.get(MUSIC_MUTED_KEY), '1', 'mudo persistido');
    assert.equal(music.toggleMuted(), false);
    assert.equal(instances[0].muted, false);
    assert.equal(values.has(MUSIC_MUTED_KEY), false);

    const persisted = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    persisted.setMuted(true);
    const other = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    assert.equal(other.muted, true, 'novo jogo lê o mudo salvo');
    await other.play('volt');
    assert.equal(instances.at(-1).muted, true, 'mudo aplicado ao criar o áudio');
  });

  it('refresh reinicia a música da fase em uso (envio novo)', async () => {
    const { instances, createAudio, storage } = audioEnv();
    const music = new PhaseMusic({ assets: fakeAssets, createAudio, storage });
    await music.play('volt');
    assert.equal(instances.length, 1);

    await music.refresh('volt');
    assert.equal(instances.length, 2, 'elemento recriado com o arquivo novo');
    assert.equal(instances[0].paused, true);
    assert.equal(instances[1].paused, false, 'volta a tocar do início');
    assert.equal(music.phaseId, 'volt');

    await music.refresh('sable');
    assert.equal(instances.length, 2, 'fase fora de uso não mexe no que toca');
  });

  it('integração: a música resolve o arquivo da pasta do PhaseAssets', async () => {
    const { assets } = fakeEnv({ folder: ['/assets/phases/volt/music.mp3'] });
    const { instances, createAudio, storage } = audioEnv();
    const music = new PhaseMusic({ assets, createAudio, storage });
    await music.play('volt');
    assert.equal(instances.length, 1);
    assert.equal(instances[0].url, '/assets/phases/volt/music.mp3');
    assert.equal(instances[0].loop, true);
  });
});
