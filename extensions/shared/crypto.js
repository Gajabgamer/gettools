/* Pure Web Crypto AES-GCM 256-bit helpers matching gettools.tech/online-clipboard */
(function initClipCrypto(global) {
  function bytesToBase64Url(bytes) {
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

  function base64UrlToBytes(str) {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }

  async function generateClipKey() {
    const raw = new Uint8Array(32);
    crypto.getRandomValues(raw);
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [
      'encrypt',
      'decrypt'
    ]);
    return { key, keyString: bytesToBase64Url(raw) };
  }

  async function importClipKey(keyString) {
    const raw = base64UrlToBytes(String(keyString || '').trim());
    if (raw.byteLength !== 32) {
      throw new Error('Invalid encryption key in link.');
    }
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [
      'encrypt',
      'decrypt'
    ]);
  }

  async function encryptBytes(key, data) {
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const cipher = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data)
    );
    const combined = new Uint8Array(iv.byteLength + cipher.byteLength);
    combined.set(iv, 0);
    combined.set(cipher, iv.byteLength);
    return combined;
  }

  async function decryptBytes(key, combined) {
    if (combined.byteLength < 13) {
      throw new Error('Encrypted payload is corrupted.');
    }
    const iv = combined.subarray(0, 12);
    const cipher = combined.subarray(12);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipher
    );
    return new Uint8Array(plain);
  }

  async function encryptText(key, plainText) {
    const raw = new TextEncoder().encode(plainText);
    const combined = await encryptBytes(key, raw);
    return bytesToBase64Url(combined);
  }

  async function decryptText(key, encoded) {
    const combined = base64UrlToBytes(encoded);
    const raw = await decryptBytes(key, combined);
    return new TextDecoder().decode(raw);
  }

  global.ClipCrypto = {
    generateClipKey,
    importClipKey,
    encryptBytes,
    decryptBytes,
    encryptText,
    decryptText
  };
})(globalThis);
