/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UserProfile {
  uid: string;
  username: string;
  publicKeyJwk: string; // Public RSA key in JWK string format
  salt: string; // Password salt for PBKDF2 key derivation
  createdAt: number;
  realName?: string;
  email?: string;
  phone?: string;
  password?: string;
}

export interface SecurePrivateKey {
  uid: string;
  encryptedPrivateKeyJwk: string; // Private RSA key JWK, encrypted with PBKDF2-derived AES key
  iv: string; // Initialization vector for private key decryption (hex)
}

export interface ChatRoom {
  id: string;
  isGroup: boolean;
  nameEncrypted: string; // Room name encrypted with room symmetric key (or raw for DMs, but encrypted for groups)
  nameIv?: string; // IV for group name decryption
  memberIds: string[];
  createdById: string;
  createdAt: number;
  lastMessageText?: string; // Encrypted last message (for preview in list)
  lastMessageIv?: string;
  lastMessageTime?: number;
}

export interface RoomKeyInfo {
  roomId: string;
  userId: string;
  encryptedRoomKey: string; // Symmetric AES-GCM room key encrypted with the user's RSA-OAEP public key (hex)
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderUsername: string;
  encryptedText: string; // Message encrypted with room AES-GCM symmetric key (hex)
  iv: string; // AES-GCM IV (hex)
  createdAt: number;
}

export interface LocalSession {
  uid: string;
  username: string;
  privateKey: CryptoKey; // Decrypted private RSA key in-memory
  publicKey: CryptoKey; // Public RSA key in-memory
  roomKeys: Record<string, CryptoKey>; // roomId -> decrypted symmetric CryptoKey
}
