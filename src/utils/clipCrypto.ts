/**
 * Pure Web Crypto API (AES-GCM 256-bit) helpers for optional end-to-end
 * encrypted Online Clipboard transfers. Keys stay in the URL #fragment and
 * are never sent to Cloudflare servers.
 */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function generateClipKey(): Promise<{
  key: CryptoKey;
  keyString: string;
}> {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [
    'encrypt',
    'decrypt'
  ]);
  return { key, keyString: bytesToBase64Url(raw) };
}

export async function importClipKey(keyString: string): Promise<CryptoKey> {
  const raw = base64UrlToBytes(keyString.trim());
  if (raw.byteLength !== 32) {
    throw new Error('Invalid encryption key in link.');
  }
  return crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, [
    'encrypt',
    'decrypt'
  ]);
}

export async function encryptBytes(
  key: CryptoKey,
  data: Uint8Array
): Promise<Uint8Array> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      data as BufferSource
    )
  );
  const combined = new Uint8Array(iv.byteLength + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(cipher, iv.byteLength);
  return combined;
}

export async function decryptBytes(
  key: CryptoKey,
  combined: Uint8Array
): Promise<Uint8Array> {
  if (combined.byteLength < 13) {
    throw new Error('Encrypted payload is corrupted.');
  }
  const iv = combined.subarray(0, 12);
  const cipher = combined.subarray(12);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    cipher as BufferSource
  );
  return new Uint8Array(plain);
}

export async function encryptText(
  key: CryptoKey,
  plainText: string
): Promise<string> {
  const raw = new TextEncoder().encode(plainText);
  const combined = await encryptBytes(key, raw);
  return bytesToBase64Url(combined);
}

export async function decryptText(
  key: CryptoKey,
  encoded: string
): Promise<string> {
  const combined = base64UrlToBytes(encoded);
  const raw = await decryptBytes(key, combined);
  return new TextDecoder().decode(raw);
}
