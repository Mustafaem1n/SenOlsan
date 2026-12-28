import { createReadStream } from 'node:fs';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { claimCode, createCode, userForToken, type User } from './auth.ts';
import { buildCollage, collagePath } from './collage.ts';
import { getSetting, setSetting, type Db } from './db.ts';
import { RuleError, type RuleCode } from './errors.ts';
import {
  album, canSeePhoto, deleteFrame, months, react, submitFrame, today, viewMeet, type Camera, type Kind,
} from './meets.ts';
import { photoPath, prepareDirs, removePhoto, savePhoto } from './photos.ts';
import { ensureSchedule, monthOf } from './time.ts';

const MAX_UPLOAD = 12 * 1024 * 1024;
const STATUS: Record<RuleCode, number> = {
  'kamera-kilitli': 409, 'sure-doldu': 409, 'zaten-attin': 409, 'henuz-degil': 409,
  bulunamadi: 404, kilitli: 403, gecersiz: 400, 'kod-gecersiz': 401,
};
const PUBLIC = new Set(['/health', '/auth/claim']);

export type AppOptions = { db: Db; dataDir: string; now?: () => number; logger?: boolean };

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const object = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;

function parseId(raw: string): number {
  if (!/^\d{1,15}$/.test(raw)) throw new RuleError('gecersiz', 'Geçersiz istek.');
  return Number(raw);
}

function parseMonth(raw: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) throw new RuleError('gecersiz', 'Geçersiz ay.');
  return raw;
}

function parseTarget(raw: string): Kind | number {
  return raw === 'ilk' || raw === 'gunluk' || raw === 'ekstra' ? raw : parseId(raw);
}

export async function buildApp({ db, dataDir, now = Date.now, logger = false }: AppOptions): Promise<FastifyInstance> {
  prepareDirs(dataDir);
  // Tailscale yerelden bağlanır; gerçek adres onun eklediği başlıktan okunur.
  const app = Fastify({ logger, trustProxy: 'loopback', bodyLimit: 64 * 1024 });
  await app.register(rateLimit, { global: false });
  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD, files: 1, fields: 8, fieldSize: 4096 } });

  const users = new WeakMap<FastifyRequest, User>();
  const me = (req: FastifyRequest) => users.get(req)!;

  app.addHook('onRequest', async (req, reply) => {
    if (PUBLIC.has(req.routeOptions.url ?? '')) return;
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
    const user = token ? userForToken(db, token) : null;
    if (!user) return reply.code(401).send({ error: 'oturum-yok', message: 'Yeniden giriş yapman gerekiyor.' });
    users.set(req, user);
  });

  app.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    if (err instanceof RuleError) return reply.code(STATUS[err.code]).send({ error: err.code, message: err.message });
    const status = err.statusCode ?? 500;
    if (status === 413) return reply.code(413).send({ error: 'cok-buyuk', message: 'Fotoğraf çok büyük.' });
    if (status === 429) return reply.code(429).send({ error: 'cok-deneme', message: 'Çok fazla deneme oldu, biraz bekle.' });
    if (status < 500) return reply.code(status).send({ error: 'gecersiz', message: 'Geçersiz istek.' });
    req.log.error(err);
    return reply.code(500).send({ error: 'sunucu', message: 'Sunucuda bir sorun oldu.' });
  });

  app.get('/health', async () => ({ ok: true }));

  app.post('/auth/claim', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (req) => {
    const body = object(req.body);
    return claimCode(db, text(body.code), text(body.name), now());
  });

  app.get('/me', async (req) => {
    const user = me(req);
    const all = db.prepare('SELECT id, name FROM users ORDER BY id').all() as User[];
    const first = db.prepare("SELECT opened_at FROM meets WHERE kind = 'ilk'").get() as { opened_at: number | null } | undefined;
    return {
      user, partner: all.find((u) => u.id !== user.id) ?? null, owner: all[0]!.id === user.id,
      surprise: getSetting(db, 'surprise'), first: !first ? 'yok' : first.opened_at === null ? 'kilitli' : 'acik',
    };
  });

  app.put('/surprise', async (req) => {
    const owner = db.prepare('SELECT min(id) AS id FROM users').get() as { id: number };
    if (owner.id !== me(req).id) throw new RuleError('kilitli', 'Bu mesajı yalnız hazırlayan değiştirebilir.');
    const message = text(object(req.body).message).trim();
    if (!message || message.length > 1000) throw new RuleError('gecersiz', 'Mesaj 1-1000 karakter olmalı.');
    setSetting(db, 'surprise', message);
    return { ok: true };
  });

  app.post('/codes', async (req) => {
    const kind = object(req.body).kind;
    if (kind !== 'invite' && kind !== 'login') throw new RuleError('gecersiz', 'Geçersiz istek.');
    return { code: createCode(db, kind, me(req).id, now()) };
  });

  app.get('/schedule', async () => ensureSchedule(db, now()));
  app.get('/today', async (req) => {
    ensureSchedule(db, now());
    return today(db, me(req).id, now());
  });
  app.get('/months', async () => months(db));
  app.get<{ Params: { month: string } }>('/album/:month', async (req) =>
    album(db, me(req).id, parseMonth(req.params.month), now()));

  app.post('/frames', async (req) => {
    if (!req.isMultipart()) throw new RuleError('gecersiz', 'Fotoğraf eksik.');
    const fields: Record<string, string> = {};
    let photo: Buffer | null = null;
    for await (const part of req.parts()) {
      if (part.type === 'file') photo = await part.toBuffer();
      else fields[part.fieldname] = text(part.value);
    }
    const target = parseTarget(fields.target ?? '');
    const { camera, clientId = '' } = fields;
    if (camera !== 'front' && camera !== 'back') throw new RuleError('gecersiz', 'Kamera belirtilmedi.');
    if (!clientId || clientId.length > 64) throw new RuleError('gecersiz', 'Geçersiz istek.');
    if (!photo) throw new RuleError('gecersiz', 'Fotoğraf eksik.');

    const file = await savePhoto(dataDir, photo);
    try {
      const at = now();
      const result = submitFrame(db, {
        userId: me(req).id, target, day: fields.day, camera: camera as Camera,
        note: fields.note ?? '', file, clientId, now: at,
      });
      if (result.duplicate) await removePhoto(dataDir, file);
      return { ...result, meet: viewMeet(db, result.meetId, me(req).id, at) };
    } catch (e) {
      await removePhoto(dataDir, file);
      throw e;
    }
  });

  app.delete<{ Params: { id: string } }>('/frames/:id', async (req) => {
    const id = parseId(req.params.id);
    const row = db.prepare('SELECT substr(m.day, 1, 7) AS month FROM frames f JOIN meets m ON m.id = f.meet_id WHERE f.id = ?')
      .get(id) as { month: string } | undefined;
    const file = deleteFrame(db, me(req).id, id);
    if (file) {
      await removePhoto(dataDir, file);
      // Silinen kare hazır kolajda da kalmasın.
      if (row && row.month < monthOf(now())) await buildCollage(db, dataDir, row.month);
    }
    return { ok: true };
  });

  app.put<{ Params: { id: string } }>('/frames/:id/reaction', async (req) => {
    const { emoji } = object(req.body);
    react(db, me(req).id, parseId(req.params.id), emoji === null ? null : text(emoji));
    return { ok: true };
  });

  app.get<{ Params: { id: string } }>('/photos/:id', async (req, reply) => {
    const id = parseId(req.params.id);
    const row = db.prepare('SELECT file FROM frames WHERE id = ? AND deleted_at IS NULL').get(id) as { file: string } | undefined;
    if (!row) throw new RuleError('bulunamadi', 'Bu kare artık yok.');
    if (!canSeePhoto(db, me(req).id, id)) throw new RuleError('kilitli', 'Bu kare henüz açılmadı.');
    return reply.type('image/jpeg').header('cache-control', 'private, max-age=31536000, immutable')
      .send(createReadStream(photoPath(dataDir, row.file)));
  });

  app.get<{ Params: { month: string } }>('/collages/:month', async (req, reply) => {
    const row = db.prepare('SELECT collage FROM months WHERE month = ?').get(parseMonth(req.params.month)) as { collage: string | null } | undefined;
    if (!row?.collage) throw new RuleError('bulunamadi', 'Bu ayın kolajı henüz hazır değil.');
    return reply.type('image/jpeg').header('cache-control', 'private, no-cache')
      .send(createReadStream(collagePath(dataDir, row.collage)));
  });

  return app;
}
