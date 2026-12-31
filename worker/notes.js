import { boardIndex, moveCard } from './note-link.mjs';
import { boardPath } from './board-route.mjs';
import { deskHeaders } from './desk-policy.mjs';
import { DurableObject } from 'cloudflare:workers';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from '@simplewebauthn/server';
import { boards, shared } from './note-boards.mjs';
import { fileAction } from './note-files.mjs';
import { DAY, library, sweep } from './note-library.mjs';
import { tasks, sweepTasks } from './task-library.mjs';
import { timerAction, nextTimer, finishTimer, dropPush } from './timer.mjs';
const TIMER = 'chrome-extension://aajanfncjccimdmljdkdnciicmiplpda';

const EXT = 'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj';
const TODO = 'chrome-extension://dncfopkafgdjhifbnmabcnkhdcgmcalb';
const site = 'https://toolso.me';
const cookieName = '__Host-desk';
const attempt = '__Host-desk-challenge';
const keyPattern = /^[A-Za-z0-9_-]{43}$/;
const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('/', '_')
    .replaceAll('+', '-')
    .replaceAll('=', '');
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (secret) =>
  encode(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
    )
  );
const cookie = (name, value, seconds) =>
  name +
  '=' +
  value +
  '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' +
  seconds;
const denied = { error: 401 };

export function privateDesk(response) {
  if (
    response.status !== 200 ||
    !response.headers.get('content-type')?.includes('text/html')
  )
    return response;
  const page =
    response.body === null
      ? new Response(null, response)
      : new HTMLRewriter()
          .on('script[src^="https:"]', {
            element(el) {
              el.remove();
            }
          })
          .on('link[href^="https://fonts."]', {
            element(el) {
              el.remove();
            }
          })
          .on('html', {
            element(el) {
              el.setAttribute('data-private-desk', 'yes');
            }
          })
          .transform(response);
  for (const [name, value] of Object.entries(deskHeaders))
    page.headers.set(name, value);
  return page;
}

function reply(result, cookies = []) {
  const headers = new Headers({
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    'x-robots-tag': 'noindex'
  });
  for (const item of cookies) headers.append('set-cookie', item);
  return Response.json(result, { status: result.error || 200, headers });
}

export async function notesRoute(request, env, allow) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const product =
    url.pathname === '/api/timer'
      ? 'timer'
      : url.pathname === '/api/tasks'
        ? 'tasks'
        : 'notes';
  const ext =
    origin === (product === 'timer' ? TIMER : product === 'tasks' ? TODO : EXT);
  if (
    (url.origin !== site &&
      !(url.hostname === 'localhost' && url.protocol === 'http:')) ||
    request.method !== 'POST' ||
    (!ext && origin !== url.origin) ||
    request.headers.get('X-Desk') !== '1' ||
    request.headers.get('Content-Type') !== 'application/json'
  )
    return reply({ error: 403 });
  const referringPage = request.headers.get('Referer')?.split('?')[0];
  if (
    !ext &&
    referringPage !== url.origin + '/extensions/desk' &&
    referringPage !== url.origin + '/desk/app' &&
    !(
      referringPage?.startsWith(url.origin + '/') &&
      boardPath.test(referringPage.slice(url.origin.length))
    )
  )
    return reply({ error: 403 });
  const length = Number(request.headers.get('content-length'));
  const files = url.pathname === '/api/notes/files';
  if (
    !length ||
    length > (files ? 11200000 : !ext && product === 'notes' ? 250000 : 85000)
  )
    return reply({ error: 413 });
  const data = await request.json().catch(() => null);
  if (!data || typeof data.action !== 'string') return reply({ error: 400 });
  const { action } = data;
  if (
    files !== ['fileList', 'filePut', 'fileGet', 'fileDelete'].includes(action)
  )
    return reply({ error: 400 });
  if (
    product === 'timer' &&
    ![
      'connect',
      'exchange',
      'refresh',
      'logout',
      'command',
      'pull',
      'subscribe',
      'unsubscribe'
    ].includes(action)
  )
    return reply({ error: 400 });
  if (
    product === 'tasks' &&
    ![
      'connect',
      'exchange',
      'refresh',
      'logout',
      'pull',
      'save',
      'purge'
    ].includes(action)
  )
    return reply({ error: 400 });
  if (!allow(['begin', 'finish', 'exchange'].includes(action)))
    return reply({ error: 429 });
  const getCookie = (name) =>
    request.headers
      .get('Cookie')
      ?.split(/;\s*/)
      .find((s) => s.startsWith(name + '='))
      ?.slice(name.length + 1);
  const object = (name) => env.NOTE_BOOKS.get(env.NOTE_BOOKS.idFromName(name));
  const account = (id) => object('account:' + id);
  try {
    if (!ext && action === 'begin') {
      const ticket = random();
      const create = data.create === true;
      const opts = create
        ? await generateRegistrationOptions({
            rpID: url.hostname,
            rpName: 'Toolso.me',
            userName: 'Desk ' + ticket.slice(0, 6),
            authenticatorSelection: {
              residentKey: 'required',
              userVerification: 'required'
            },
            supportedAlgorithmIDs: [-7, -257]
          })
        : await generateAuthenticationOptions({
            rpID: url.hostname,
            userVerification: 'required'
          });
      if (create)
        opts.user.name = opts.user.displayName =
          'Desk ' + opts.user.id.slice(0, 6);
      await object('login:' + ticket).start({
        create,
        challenge: opts.challenge,
        handle: opts.user?.id,
        origin,
        expires: Date.now() + 180000
      });
      return reply({ options: opts }, [cookie(attempt, ticket, 180)]);
    }
    if (!ext && action === 'finish') {
      const ticket = getCookie(attempt);
      if (!keyPattern.test(ticket)) return reply(denied);
      const login = await object('login:' + ticket).consume();
      if (!login || login.origin !== origin) return reply(denied);
      const handle = login.create
        ? login.handle
        : data.credential?.response?.userHandle;
      if (!keyPattern.test(handle)) return reply(denied);
      const result = await account(handle).signIn(
        login,
        data.credential,
        handle
      );
      if (result.error) return reply(denied);
      return reply({ account: handle }, [
        cookie(attempt, '', 0),
        cookie(cookieName, result.token, 14 * 86400)
      ]);
    }
    if (action === 'boardPublic') {
      if (
        ext ||
        product !== 'notes' ||
        !keyPattern.test(data.owner) ||
        !keyPattern.test(data.code)
      )
        return reply(denied);
      return reply(
        await account(data.owner).visit(null, {
          action,
          grant: data.grant,
          secretHash: await hash(data.code)
        })
      );
    }
    const token = ext
      ? request.headers.get('Authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1]
      : getCookie(cookieName);
    const parts = token?.split('.');
    if (parts?.length !== 3 || !parts.every((k) => keyPattern.test(k)))
      return reply(denied);
    const [handle, id, secret] = parts;
    // Never apply edits from a tab that belongs to a previous signed-in account.
    if (!ext && action !== 'session' && data.account !== handle)
      return reply(denied);
    const invite =
      action === 'boardInvite' && !ext && product === 'notes' ? random() : null;
    if (invite) data.secretHash = await hash(invite);
    if (action === 'boardJoin') data.secretHash = await hash(String(data.code));
    const result = await account(handle).act(
      handle,
      id,
      await hash(secret),
      ext,
      data,
      product
    );
    return reply(
      invite && result.id
        ? { code: [handle, result.id, invite].join('.') }
        : result,
      !ext && action === 'logout' && !result.error
        ? [cookie(cookieName, '', 0)]
        : []
    );
  } catch {
    return reply({ error: 503 });
  }
}

// Login challenges live in separate, short-lived objects. All note operations
// and session checks for one account share the same SQLite transaction boundary.
export class NoteBook extends DurableObject {
  get kv() {
    return this.ctx.storage.kv;
  }
  async start(login) {
    this.kv.put('login', login);
    await this.ctx.storage.setAlarm(login.expires);
  }
  consume() {
    const login = this.kv.get('login');
    this.kv.delete('login');
    return login?.expires > Date.now() ? login : null;
  }
  async alarm() {
    this.kv.delete('login');
    await finishTimer(this.kv, this.env, Date.now());
    const next = Math.min(
      nextTimer(this.kv),
      sweep(this.kv, Date.now()),
      sweepTasks(this.kv, Date.now())
    );
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
  }
  async signIn(login, response, handle) {
    const opts = {
      response,
      expectedChallenge: login.challenge,
      expectedOrigin: login.origin,
      expectedRPID: new URL(login.origin).hostname,
      requireUserVerification: true
    };
    try {
      const credential = this.kv.get('credential');
      if (login.create) {
        if (credential) return denied;
        const check = await verifyRegistrationResponse({
          ...opts,
          supportedAlgorithmIDs: [-7, -257]
        });
        if (!check.verified || this.kv.get('credential')) return denied;
        this.kv.put('credential', check.registrationInfo.credential);
      } else {
        if (!credential || credential.id !== response.id) return denied;
        const check = await verifyAuthenticationResponse({
          ...opts,
          credential
        });
        if (!check.verified) return denied;
        const counter = check.authenticationInfo.newCounter;
        if (counter && counter <= this.kv.get('credential').counter)
          return denied;
        this.kv.put('credential', { ...credential, counter });
      }
    } catch {
      return denied;
    }
    return this.issue(handle, false);
  }
  sessions() {
    const result = [];
    for (const [key, s] of this.kv.list({ prefix: 's:' })) {
      if (s.expires <= Date.now()) {
        this.kv.delete(key);
        dropPush(this.kv, key.slice(2));
      } else result.push({ id: key.slice(2), ...s });
    }
    return result;
  }
  async issue(handle, ext, rotate, product = 'notes') {
    const id = rotate?.id || random();
    const secret = random(),
      refresh = random();
    const access = await hash(secret);
    const renewal = ext ? await hash(refresh) : null;
    const now = Date.now();
    if (rotate && this.kv.get('s:' + id)?.renewal !== rotate.renewal)
      return denied;
    const expiry = rotate?.expires || now + (ext ? 30 : 14) * DAY;
    const active = this.sessions();
    if (!rotate && active.length >= 20) {
      const oldest = active.sort((a, b) => a.last - b.last)[0].id;
      this.kv.delete('s:' + oldest);
      dropPush(this.kv, oldest);
    }
    this.kv.put('s:' + id, {
      access,
      renewal,
      ext,
      product,
      expires: expiry,
      last: now,
      until: ext ? now + 900000 : expiry
    });
    const prefix = handle + '.' + id + '.';
    return {
      token: prefix + secret,
      ...(ext ? { refresh: prefix + refresh, account: handle } : {})
    };
  }
  visit(member, d) {
    return this.ctx.storage.transactionSync(() =>
      shared(this.kv, member, d, Date.now())
    );
  }
  async act(handle, id, proof, ext, data, product = 'notes') {
    const pairingKey = product === 'notes' ? 'pair' : 'pair:' + product;
    const { action } = data;
    const now = Date.now();
    if (ext && action === 'exchange') {
      if (!keyPattern.test(data.verifier)) return denied;
      const challenge = await hash(data.verifier);
      const pair = this.kv.get(pairingKey);
      if (
        !pair ||
        pair.id !== id ||
        pair.proof !== proof ||
        pair.challenge !== challenge ||
        pair.expires <= now ||
        !(this.kv.get('s:' + pair.web)?.expires > now)
      )
        return denied;
      this.kv.delete(pairingKey);
      return this.issue(handle, true, undefined, product);
    }
    const s = this.kv.get('s:' + id);
    if (!s || s.ext !== ext || s.expires <= now) return denied;
    // Pre-existing extension sessions only have access to Sticky Notes.
    if (ext && (s.product ?? 'notes') !== product) return denied;
    if (ext && action === 'refresh') {
      if (proof !== s.renewal) return denied;
      return this.issue(handle, true, { ...s, id }, product);
    }
    if (proof !== s.access || s.until <= now) return denied;
    if (now - s.last > 60000) this.kv.put('s:' + id, { ...s, last: now });
    if (action === 'logout') {
      this.kv.delete('s:' + id);
      dropPush(this.kv, id);
      return { ok: true };
    }
    if (!ext && action === 'connect' && keyPattern.test(data.challenge)) {
      const code = random(),
        pairId = random();
      this.kv.put(pairingKey, {
        web: id,
        id: pairId,
        proof: await hash(code),
        challenge: data.challenge,
        expires: now + 60000
      });
      return { code: handle + '.' + pairId + '.' + code };
    }
    if (
      !ext &&
      action === 'revoke' &&
      data.id !== id &&
      keyPattern.test(data.id)
    ) {
      this.kv.delete('s:' + data.id);
      dropPush(this.kv, data.id);
    }
    if (!ext && ['session', 'revoke'].includes(action)) {
      return {
        account: handle,
        devices: this.sessions().map((a) => ({
          id: a.id,
          current: id === a.id,
          extension: a.ext,
          product: a.ext ? a.product ?? 'notes' : 'web',
          last: a.last
        }))
      };
    }
    if (product === 'notes' && action.startsWith('board')) {
      if (ext && action === 'boardIndex') return boardIndex(this.kv);
      if (ext && action === 'boardMove')
        return this.ctx.storage.transactionSync(() =>
          moveCard(this.kv, data, now)
        );
      if (ext) return denied;
      if (
        ['boardJoin', 'boardVisit', 'boardEdit', 'boardMedia'].includes(action)
      ) {
        const joining = action === 'boardJoin';
        const owner = joining
          ? data.owner
          : this.kv.get('joined:' + data.grant)?.owner;
        if (!keyPattern.test(owner) || owner === handle || (!joining && !owner))
          return { error: 403 };
        if (joining && this.kv.list({ prefix: 'joined:' }).size >= 50)
          return { error: 422 };
        const peer = this.env.NOTE_BOOKS.get(
          this.env.NOTE_BOOKS.idFromName('account:' + owner)
        );
        const result = await peer.visit(handle, data);
        if (joining && result.id)
          this.kv.put('joined:' + result.id, { ...result, owner });
        return result;
      }
      return this.ctx.storage.transactionSync(() => boards(this.kv, data, now));
    }
    if (product === 'timer') {
      const result = this.ctx.storage.transactionSync(() =>
        timerAction(this.kv, data, now, id, ext, this.env)
      );
      const next = nextTimer(this.kv);
      if (Number.isFinite(next)) {
        const alarm = await this.ctx.storage.getAlarm();
        if (!alarm || next < alarm) await this.ctx.storage.setAlarm(next);
      }
      return result;
    }
    const result = this.ctx.storage.transactionSync(() =>
      product === 'tasks'
        ? tasks(this.kv, data, now)
        : ['fileList', 'filePut', 'fileGet', 'fileDelete'].includes(action)
          ? fileAction(this.kv, data)
          : library(this.kv, data, now)
    );
    if ((result.note?.deleted || result.task?.deleted) && !result.error) {
      const next = now + 30 * DAY;
      const alarm = await this.ctx.storage.getAlarm();
      if (!alarm || alarm > next) await this.ctx.storage.setAlarm(next);
    }
    return result;
  }
}
