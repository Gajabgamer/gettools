import { publicContent } from './studio.js';
import { ownerAction } from './owner.js';
import { DurableObject } from 'cloudflare:workers';

const CHUNK_SIZE = 512 * 1024; // 512 KB chunks for SQLite BLOB storage
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file
const MAX_CLIP_BYTES = 10 * 1024 * 1024; // 10 MB total per clip
const MAX_FILES = 3;

function jsonRes(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function sanitizeFilename(name) {
  const base = String(name || 'file')
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .trim()
    .slice(0, 120);
  return base || 'file';
}

function concatChunks(chunks, totalLength) {
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    const view = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
    out.set(view, offset);
    offset += view.byteLength;
  }
  return out;
}

export class ClipStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS clip_meta (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        code TEXT NOT NULL,
        kind TEXT NOT NULL,
        text_content TEXT NOT NULL DEFAULT '',
        encrypted INTEGER NOT NULL DEFAULT 0,
        burn_after_read INTEGER NOT NULL DEFAULT 0,
        upload_token TEXT NOT NULL,
        expected_files INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        total_bytes INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS clip_files (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        chunk_count INTEGER NOT NULL,
        downloaded INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS clip_chunks (
        file_id TEXT NOT NULL,
        idx INTEGER NOT NULL,
        data BLOB NOT NULL,
        PRIMARY KEY (file_id, idx)
      );
      CREATE TABLE IF NOT EXISTS ext_stats (
        slug TEXT PRIMARY KEY,
        downloads INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
    `);
  }

  getMeta() {
    const rows = this.sql
      .exec('SELECT * FROM clip_meta WHERE id = 1')
      .toArray();
    return rows[0] || null;
  }

  async wipe() {
    try {
      this.sql.exec('DELETE FROM clip_chunks');
      this.sql.exec('DELETE FROM clip_files');
      this.sql.exec('DELETE FROM clip_meta');
      await this.ctx.storage.deleteAlarm();
    } catch {
      // Ignore cleanup errors
    }
  }

  async alarm() {
    await this.wipe();
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (
      url.pathname === '/internal/tables-budget' &&
      request.method === 'POST'
    ) {
      const day = new Date().toISOString().slice(0, 10);
      const limit = Number(this.env.TABLES_DAILY_LIMIT || 250);
      const allowed = await this.ctx.storage.transaction(async (store) => {
        const prior = await store.get('tablesQuota');
        const count = prior?.day === day ? prior.count : 0;
        if (!Number.isSafeInteger(limit) || count >= limit) return false;
        await store.put('tablesQuota', { day, count: count + 1 });
        return true;
      });
      return new Response(null, { status: allowed ? 204 : 429 });
    }
    const meta = this.getMeta();

    // Auto-purge if expired
    if (meta && Date.now() >= Number(meta.expires_at)) {
      await this.wipe();
      if (url.pathname !== '/internal/create') {
        return jsonRes(404, { error: 'This clipboard item has expired.' });
      }
    }

    // 1. Create a new clip (returns 409 if active PIN already exists)
    if (request.method === 'POST' && url.pathname === '/internal/create') {
      const current = this.getMeta();
      if (current && Date.now() < Number(current.expires_at)) {
        return jsonRes(409, { error: 'PIN collision' });
      }
      const body = await request.json();
      const now = Date.now();
      const expiresAt = Number(body.expiresAt);
      const textContent = String(body.textContent || '');
      const totalBytes = new TextEncoder().encode(textContent).byteLength;

      this.sql.exec(
        `INSERT OR REPLACE INTO clip_meta
          (id, code, kind, text_content, encrypted, burn_after_read, upload_token, expected_files, created_at, expires_at, total_bytes)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        body.code,
        body.kind,
        textContent,
        body.encrypted ? 1 : 0,
        body.burnAfterRead ? 1 : 0,
        body.uploadToken,
        Number(body.expectedFiles) || 0,
        now,
        expiresAt,
        totalBytes
      );

      await this.ctx.storage.setAlarm(expiresAt);

      return jsonRes(201, {
        code: body.code,
        kind: body.kind,
        encrypted: Boolean(body.encrypted),
        burnAfterRead: Boolean(body.burnAfterRead),
        createdAt: now,
        expiresAt,
        uploadToken: body.uploadToken
      });
    }

    // 2. Upload an image or file chunked into SQLite
    if (request.method === 'PUT' && url.pathname === '/internal/file') {
      const current = this.getMeta();
      if (!current) {
        return jsonRes(404, {
          error: 'Clipboard session not found or expired.'
        });
      }
      const token = request.headers.get('X-Upload-Token') || '';
      if (!token || token !== current.upload_token) {
        return jsonRes(403, { error: 'Invalid upload token.' });
      }

      const existingFiles = this.sql
        .exec(
          'SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS bytes FROM clip_files'
        )
        .toArray()[0];
      if (Number(existingFiles.cnt) >= MAX_FILES) {
        return jsonRes(400, {
          error: `Maximum ${MAX_FILES} files allowed per clip.`
        });
      }

      const fileName = sanitizeFilename(
        decodeURIComponent(request.headers.get('X-File-Name') || 'file')
      );
      const mimeType = String(
        request.headers.get('X-File-Mime') || 'application/octet-stream'
      ).slice(0, 120);

      const arrayBuf = await request.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);

      if (bytes.byteLength === 0) {
        return jsonRes(400, { error: 'File is empty.' });
      }
      // Encrypted files include a 12-byte IV and a 16-byte authentication tag.
      const overhead = current.encrypted ? 28 : 0;
      if (bytes.byteLength > MAX_FILE_BYTES + overhead) {
        return jsonRes(413, { error: 'Each file must be 5 MB or smaller.' });
      }
      if (Number(existingFiles.bytes) + bytes.byteLength > MAX_CLIP_BYTES + overhead * (Number(existingFiles.cnt) + 1)) {
        return jsonRes(413, { error: 'Total clip size exceeds 10 MB limit.' });
      }

      const fileId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      const chunkCount = Math.ceil(bytes.byteLength / CHUNK_SIZE);

      for (let i = 0; i < chunkCount; i += 1) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(bytes.byteLength, start + CHUNK_SIZE);
        this.sql.exec(
          'INSERT INTO clip_chunks (file_id, idx, data) VALUES (?, ?, ?)',
          fileId,
          i,
          bytes.slice(start, end)
        );
      }

      this.sql.exec(
        `INSERT INTO clip_files (id, name, mime_type, size_bytes, chunk_count, downloaded, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
        fileId,
        fileName,
        mimeType,
        bytes.byteLength,
        chunkCount,
        Date.now()
      );
      this.sql.exec(
        'UPDATE clip_meta SET total_bytes = total_bytes + ? WHERE id = 1',
        bytes.byteLength
      );

      return jsonRes(201, {
        id: fileId,
        name: fileName,
        mimeType,
        sizeBytes: bytes.byteLength
      });
    }

    // 3. Retrieve clip metadata + text (burns immediately for text-only burn clips)
    if (request.method === 'GET' && url.pathname === '/internal/get') {
      const current = this.getMeta();
      if (!current) {
        return jsonRes(404, { error: 'Code not found or expired.' });
      }
      const files = this.sql
        .exec(
          'SELECT id, name, mime_type, size_bytes, downloaded FROM clip_files ORDER BY created_at ASC'
        )
        .toArray()
        .map((f) => ({
          id: f.id,
          name: f.name,
          mimeType: f.mime_type,
          sizeBytes: Number(f.size_bytes),
          downloaded: Boolean(f.downloaded)
        }));

      const payload = {
        code: current.code,
        kind: current.kind,
        text: current.text_content,
        encrypted: Boolean(current.encrypted),
        burnAfterRead: Boolean(current.burn_after_read),
        createdAt: Number(current.created_at),
        expiresAt: Number(current.expires_at),
        files,
        burned: false
      };

      if (current.burn_after_read && files.length === 0) {
        payload.burned = true;
        await this.wipe();
      }

      return jsonRes(200, payload);
    }

    // 4. Download a file attachment (always attachment + nosniff)
    if (
      request.method === 'GET' &&
      url.pathname.startsWith('/internal/file/')
    ) {
      const current = this.getMeta();
      if (!current) {
        return jsonRes(404, { error: 'Code not found or expired.' });
      }
      const fileId = url.pathname.replace('/internal/file/', '').trim();
      const fileRow = this.sql
        .exec('SELECT * FROM clip_files WHERE id = ?', fileId)
        .toArray()[0];
      if (!fileRow) {
        return jsonRes(404, { error: 'File not found or already deleted.' });
      }

      const chunkRows = this.sql
        .exec(
          'SELECT data FROM clip_chunks WHERE file_id = ? ORDER BY idx ASC',
          fileId
        )
        .toArray();
      const totalBytes = chunkRows.reduce(
        (sum, r) =>
          sum +
          (r.data instanceof Uint8Array
            ? r.data.byteLength
            : r.data.byteLength),
        0
      );
      const assembled = concatChunks(
        chunkRows.map((r) => r.data),
        totalBytes
      );

      this.sql.exec(
        'UPDATE clip_files SET downloaded = 1 WHERE id = ?',
        fileId
      );

      // If burnAfterRead is enabled and all files have now been downloaded once, wipe everything
      let burned = false;
      if (current.burn_after_read) {
        const remaining = this.sql
          .exec('SELECT COUNT(*) AS cnt FROM clip_files WHERE downloaded = 0')
          .toArray()[0];
        if (Number(remaining.cnt) === 0) {
          burned = true;
          await this.wipe();
        }
      }

      const safeName = sanitizeFilename(fileRow.name).replace(/"/g, "'");
      return new Response(assembled, {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${safeName}"`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
          'X-Clip-Burned': burned ? '1' : '0',
          'X-File-Mime': fileRow.mime_type
        }
      });
    }

    // 5. Delete / burn immediately
    if (request.method === 'DELETE' && url.pathname === '/internal/delete') {
      await this.wipe();
      return jsonRes(200, { ok: true, deleted: true });
    }

    if (request.method === 'GET' && url.pathname === '/internal/journal')
      return publicContent(request, this.ctx.storage);
    if (request.method === 'POST' && url.pathname === '/internal/owner') {
      return ownerAction(request, this.ctx.storage, this.env);
    }

    if (request.method==='POST' && url.pathname==='/internal/stats/discovery'){
      const {slug,stage,via,country,source}=await request.json();
      this.sql.exec(`CREATE TABLE IF NOT EXISTS ext_discovery (
        day TEXT,slug TEXT,via TEXT,source TEXT,country TEXT,stage TEXT,events INTEGER,
        PRIMARY KEY(day,slug,via,source,country,stage)
      )`);
      this.sql.exec(`INSERT INTO ext_discovery VALUES(date('now'),?,?,?,?,?,1)
        ON CONFLICT(day,slug,via,source,country,stage)
        DO UPDATE SET events=events+1`,slug,via,source,country,stage);
      return new Response(null,{status:204});
    }

    // 6. Extension download stats (singleton stats:extensions DO; never expires)
    if (request.method === 'POST' && url.pathname === '/internal/stats/inc') {
      const body = await request.json().catch(() => ({}));
      const slug = String(body.slug || '')
        .trim()
        .toLowerCase();
      if (!/^[a-z0-9-]{2,40}$/.test(slug)) {
        return jsonRes(400, { error: 'Invalid slug' });
      }
      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      // Only create analytics tables on the stats singleton.
      this.sql.exec(`
        CREATE TABLE IF NOT EXISTS ext_recent (
          slug TEXT, click TEXT, expires INTEGER, PRIMARY KEY(slug, click)
        );
        CREATE INDEX IF NOT EXISTS ext_expiry ON ext_recent(expires);
        CREATE TABLE IF NOT EXISTS ext_sources (
          day TEXT, slug TEXT, source TEXT, via TEXT, country TEXT, downloads INTEGER,
          PRIMARY KEY(day, slug, source, via, country)
        );
      `);
      const counted = this.ctx.storage.transactionSync(() => {
        this.sql.exec('DELETE FROM ext_recent WHERE expires <= ?', now);
        const inserted = this.sql.exec(
          'INSERT OR IGNORE INTO ext_recent VALUES (?, ?, ?)',
          slug,
          body.click,
          now + 30 * 60_000
        );
        if (!inserted.rowsWritten) return false;
        this.sql.exec(
          `INSERT INTO ext_stats (slug, downloads, updated_at)
           VALUES (?, 1, ?)
           ON CONFLICT(slug) DO UPDATE SET downloads = downloads + 1, updated_at = excluded.updated_at`,
          slug,
          now
        );
        this.sql.exec(
          `INSERT INTO ext_sources VALUES (?, ?, ?, ?, ?, 1)
           ON CONFLICT DO UPDATE SET downloads = downloads + 1`,
          day,
          slug,
          body.source,
          body.via,
          body.country
        );
        return true;
      });
      return jsonRes(200, { counted });
    }

    if (request.method === 'GET' && url.pathname === '/internal/stats/get') {
      const rows = this.sql
        .exec('SELECT slug, downloads FROM ext_stats')
        .toArray();
      const counts = {};
      for (const r of rows) {
        counts[r.slug] = Number(r.downloads) || 0;
      }
      return jsonRes(200, { counts });
    }

    return jsonRes(404, { error: 'Unknown internal route.' });
  }
}
