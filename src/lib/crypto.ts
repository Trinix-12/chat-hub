/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// --- HEX Utility Functions ---
export function bufferToHex(buf: ArrayBuffer): string {
  const arr = new Uint8Array(buf);
  return Array.from(arr)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexToBuffer(hex: string): ArrayBuffer {
  const len = hex.length;
  const view = new Uint8Array(len / 2);
  for (let i = 0; i < len; i += 2) {
    view[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return view.buffer;
}

// Helper to convert string to ArrayBuffer (UTF-8)
export function stringToBuffer(str: string): ArrayBuffer {
  return new TextEncoder().encode(str);
}

// Helper to convert ArrayBuffer to string (UTF-8)
export function bufferToString(buf: ArrayBuffer): string {
  return new TextDecoder().decode(buf);
}

// --- Key Derivation (PBKDF2) ---
// Derives a symmetric AES-256-GCM key from username & password to encrypt the user's private RSA key
export async function deriveAesKeyFromPassword(password: string, saltHex: string): Promise<CryptoKey> {
  const salt = hexToBuffer(saltHex);
  const pwBuf = stringToBuffer(password);

  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    pwBuf,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false, // Must not be exportable
    ['encrypt', 'decrypt']
  );
}

// --- RSA Key Generation, Export, and Import ---
export async function generateRsaKeyPair(): Promise<CryptoKeyPair> {
  return window.crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]), // 65537
      hash: 'SHA-256'
    },
    true, // Must be extractable so we can export
    ['encrypt', 'decrypt']
  );
}

export async function exportPublicKey(key: CryptoKey): Promise<string> {
  const exported = await window.crypto.subtle.exportKey('jwk', key);
  return JSON.stringify(exported);
}

export async function exportPrivateKey(key: CryptoKey): Promise<string> {
  const exported = await window.crypto.subtle.exportKey('jwk', key);
  return JSON.stringify(exported);
}

export async function importPublicKey(jwkString: string): Promise<CryptoKey> {
  const jwk = JSON.parse(jwkString);
  return window.crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['encrypt']
  );
}

export async function importPrivateKey(jwkString: string): Promise<CryptoKey> {
  const jwk = JSON.parse(jwkString);
  return window.crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['decrypt']
  );
}

// Wrapper specialized functions to encrypt/decrypt private keys using password-derived AES keys
export async function encryptPrivateKey(privateKeyJwk: string, aesKey: CryptoKey): Promise<{ encrypted: string; iv: string }> {
  return encryptSymmetric(privateKeyJwk, aesKey);
}

export async function decryptPrivateKey(encryptedJwk: string, ivHex: string, aesKey: CryptoKey): Promise<string> {
  return decryptSymmetric(encryptedJwk, ivHex, aesKey);
}

// --- Symmetric Cryptography (AES-GCM 256) for Rooms and Messages ---
export async function generateRoomSymmetricKey(): Promise<CryptoKey> {
  return window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true, // MUST be extractable to encrypt it for other members
    ['encrypt', 'decrypt']
  );
}

export async function exportRoomKey(key: CryptoKey): Promise<ArrayBuffer> {
  return window.crypto.subtle.exportKey('raw', key);
}

export async function importRoomKey(rawKey: ArrayBuffer): Promise<CryptoKey> {
  return window.crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'AES-GCM' },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSymmetric(text: string, key: CryptoKey): Promise<{ encrypted: string; iv: string }> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12)); // AES-GCM standard IV size is 12 bytes
  const textBuffer = stringToBuffer(text);
  
  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv },
    key,
    textBuffer
  );

  return {
    encrypted: bufferToHex(encryptedBuffer),
    iv: bufferToHex(iv)
  };
}

export async function decryptSymmetric(encryptedHex: string, ivHex: string, key: CryptoKey): Promise<string> {
  try {
    const encryptedBuffer = hexToBuffer(encryptedHex);
    const iv = hexToBuffer(ivHex);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv) },
      key,
      encryptedBuffer
    );

    return bufferToString(decryptedBuffer);
  } catch (error) {
    console.error('Failed to decrypt state symmetrically: ', error);
    return '🔐 [Failed to decrypt message - Key mismatch]';
  }
}

// --- Asymmetric Cryptography (RSA-OAEP) for sharing Room Keys ---
export async function encryptAsymmetric(rawSymmetricKey: ArrayBuffer, publicKey: CryptoKey): Promise<string> {
  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    publicKey,
    rawSymmetricKey
  );
  return bufferToHex(encryptedBuffer);
}

export async function decryptAsymmetric(encryptedKeyHex: string, privateKey: CryptoKey): Promise<ArrayBuffer> {
  const encryptedBuffer = hexToBuffer(encryptedKeyHex);
  return window.crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    encryptedBuffer
  );
}

// Helper to generate salt for password hash
export function generateSaltHex(): string {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  return bufferToHex(salt);
}
