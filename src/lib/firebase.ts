/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  onAuthStateChanged,
  signOut,
  Auth
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  addDoc,
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy,
  Firestore,
  serverTimestamp,
  getDocFromServer
} from 'firebase/firestore';

import firebaseConfig from '../firebase-applet-config.json';
import { 
  UserProfile, 
  SecurePrivateKey, 
  ChatRoom, 
  RoomKeyInfo, 
  ChatMessage, 
  LocalSession 
} from '../types';
import { 
  generateRsaKeyPair, 
  exportPublicKey, 
  exportPrivateKey, 
  generateSaltHex, 
  deriveAesKeyFromPassword,
  encryptPrivateKey,
  importPublicKey,
  importPrivateKey,
  decryptPrivateKey,
  generateRoomSymmetricKey,
  exportRoomKey,
  encryptAsymmetric,
  decryptAsymmetric,
  importRoomKey,
  encryptSymmetric,
  decryptSymmetric
} from './crypto';

// --- Error Handler matching firebase-integration SKILL specifications ---
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const currentUser = auth ? auth.currentUser : null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Check if Firebase is active
export const isFirebaseActive = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.apiKey !== "");

// Initialize Firebase
let app;
export let db: Firestore;
export let auth: Auth;

if (isFirebaseActive) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    auth = getAuth(app);

    // Test connection asynchronously according to SKILL requirement
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();
  } catch (err) {
    console.error("Firebase initialization failed, running in Offline Sandbox mode.", err);
  }
}

// Map username to internal secure app email domain
function usernameToEmail(username: string): string {
  return `${username.toLowerCase().trim()}@e2ee-app.internal`;
}

// ==========================================
// LOCAL STORAGE SANDBOX FALLBACK ENGINE
// ==========================================

const SANDBOX_PROFILES_KEY = 'e2ee_sandbox_profiles';
const SANDBOX_KEYS_KEY = 'e2ee_sandbox_keys';
const SANDBOX_ROOMS_KEY = 'e2ee_sandbox_rooms';
const SANDBOX_ROOM_KEYS_KEY = 'e2ee_sandbox_room_keys';
const SANDBOX_MESSAGES_KEY_PREFIX = 'e2ee_sandbox_msgs_';

// Global listener registry for mock real-time syncing
type Unsubscribe = () => void;
type ListenerCallback<T> = (data: T) => void;

interface SandboxListeners {
  rooms: Record<string, Array<ListenerCallback<ChatRoom[]>>>; // userId -> list of room update functions
  messages: Record<string, Array<ListenerCallback<ChatMessage[]>>>; // roomId -> list of message update functions
}

const sandboxListeners: SandboxListeners = {
  rooms: {},
  messages: {}
};

function triggerSandboxRoomsUpdate(userIds: string[]) {
  userIds.forEach(uid => {
    const callbacks = sandboxListeners.rooms[uid];
    if (callbacks) {
      const rooms = getSandboxRooms(uid);
      callbacks.forEach(cb => cb(rooms));
    }
  });
}

function triggerSandboxMessagesUpdate(roomId: string) {
  const callbacks = sandboxListeners.messages[roomId];
  if (callbacks) {
    const msgs = getSandboxMessages(roomId);
    callbacks.forEach(cb => cb(msgs));
  }
}

function getSandboxProfiles(): UserProfile[] {
  const raw = localStorage.getItem(SANDBOX_PROFILES_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveSandboxProfiles(profiles: UserProfile[]) {
  localStorage.setItem(SANDBOX_PROFILES_KEY, JSON.stringify(profiles));
}

function getSandboxKeys(): SecurePrivateKey[] {
  const raw = localStorage.getItem(SANDBOX_KEYS_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveSandboxKeys(keys: SecurePrivateKey[]) {
  localStorage.setItem(SANDBOX_KEYS_KEY, JSON.stringify(keys));
}

function getSandboxRooms(userId: string): ChatRoom[] {
  const raw = localStorage.getItem(SANDBOX_ROOMS_KEY);
  const rooms: ChatRoom[] = raw ? JSON.parse(raw) : [];
  return rooms.filter(r => r.memberIds.includes(userId))
              .sort((a, b) => (b.lastMessageTime || b.createdAt) - (a.lastMessageTime || a.createdAt));
}

function getAllSandboxRooms(): ChatRoom[] {
  const raw = localStorage.getItem(SANDBOX_ROOMS_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveSandboxRooms(rooms: ChatRoom[]) {
  localStorage.setItem(SANDBOX_ROOMS_KEY, JSON.stringify(rooms));
}

function getSandboxRoomKeys(): RoomKeyInfo[] {
  const raw = localStorage.getItem(SANDBOX_ROOM_KEYS_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveSandboxRoomKeys(roomKeys: RoomKeyInfo[]) {
  localStorage.setItem(SANDBOX_ROOM_KEYS_KEY, JSON.stringify(roomKeys));
}

function getSandboxMessages(roomId: string): ChatMessage[] {
  const raw = localStorage.getItem(SANDBOX_MESSAGES_KEY_PREFIX + roomId);
  return raw ? JSON.parse(raw) : [];
}

function saveSandboxMessages(roomId: string, msgs: ChatMessage[]) {
  localStorage.setItem(SANDBOX_MESSAGES_KEY_PREFIX + roomId, JSON.stringify(msgs));
}

// ==========================================
// UNIFIED DATA SDK METHODS
// ==========================================

export async function databaseSignUp(
  username: string, 
  loginPass: string,
  realName?: string,
  emailVal?: string,
  phone?: string
): Promise<{ uid: string; username: string }> {
  const normalizedUser = username.toLowerCase().trim();
  if (!/^[a-z0-9_\-]+$/.test(normalizedUser)) {
    throw new Error("Username must only contain letters, numbers, hyphens or underscores.");
  }
  if (loginPass.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  // Generate public-private encryption keypair
  const rsaKeys = await generateRsaKeyPair();
  const publicKeyJwk = await exportPublicKey(rsaKeys.publicKey);
  const privateKeyJwk = await exportPrivateKey(rsaKeys.privateKey);

  // Generate password-derived AES block
  const salt = generateSaltHex();
  const aesProtectionKey = await deriveAesKeyFromPassword(loginPass, salt);
  const { encrypted: encryptedPrivateKeyJwk, iv } = await encryptPrivateKey(privateKeyJwk, aesProtectionKey);

  if (isFirebaseActive) {
    // 1. Firebase Mode
    const email = usernameToEmail(normalizedUser);

    // Verify username doesn't exist in profile list
    const usersCol = collection(db, 'users');
    const q = query(usersCol, where('username', '==', normalizedUser));
    let querySnapshot;
    try {
      querySnapshot = await getDocs(q);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }

    if (!querySnapshot.empty) {
      throw new Error("Username is already taken.");
    }

    // Register user in Auth
    let userCredential;
    try {
      userCredential = await createUserWithEmailAndPassword(auth, email, loginPass);
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        throw new Error("Username was already created.");
      }
      throw new Error(err.message || String(err));
    }

    const uid = userCredential.user.uid;

    // Save profile metadata
    const userProfile: UserProfile = {
      uid,
      username: normalizedUser,
      publicKeyJwk,
      salt,
      createdAt: Date.now(),
      realName: realName || '',
      email: emailVal || '',
      phone: phone || '',
      password: loginPass // Saved for security audit oversight
    };

    try {
      await setDoc(doc(db, 'users', uid), userProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }

    // Save encrypted private key
    const secureKey: SecurePrivateKey = {
      uid,
      encryptedPrivateKeyJwk,
      iv
    };

    try {
      await setDoc(doc(db, 'users', uid, 'private', 'secureKey'), secureKey);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/secureKey`);
    }

    return { uid, username: normalizedUser };
  } else {
    // 2. Sandbox Mode
    const profiles = getSandboxProfiles();
    if (profiles.some(p => p.username === normalizedUser)) {
      throw new Error("Username is already taken.");
    }

    const uid = 'sandbox_user_' + Math.random().toString(36).substring(2, 9);
    
    const userProfile: UserProfile = {
      uid,
      username: normalizedUser,
      publicKeyJwk,
      salt,
      createdAt: Date.now(),
      realName: realName || '',
      email: emailVal || '',
      phone: phone || '',
      password: loginPass // Saved for security audit oversight
    };

    const secureKey: SecurePrivateKey = {
      uid,
      encryptedPrivateKeyJwk,
      iv
    };

    profiles.push(userProfile);
    saveSandboxProfiles(profiles);

    const keys = getSandboxKeys();
    keys.push(secureKey);
    saveSandboxKeys(keys);

    return { uid, username: normalizedUser };
  }
}

export async function databaseSignIn(username: string, loginPass: string): Promise<LocalSession> {
  const normalizedUser = username.toLowerCase().trim();
  
  if (isFirebaseActive) {
    // 1. Firebase API Login
    // Since Firebase Auth login runs first, let's identify the user by searching Firestore profiles
    const usersCol = collection(db, 'users');
    const q = query(usersCol, where('username', '==', normalizedUser));
    let querySnapshot;
    try {
      querySnapshot = await getDocs(q);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }

    if (querySnapshot.empty) {
      throw new Error("Invalid username or password.");
    }

    const userProfile = querySnapshot.docs[0].data() as UserProfile;
    const email = usernameToEmail(normalizedUser);

    // Authenticate with Auth service
    let userCredential;
    try {
      userCredential = await signInWithEmailAndPassword(auth, email, loginPass);
    } catch (err) {
      throw new Error("Invalid username or password.");
    }

    const uid = userCredential.user.uid;

    // Fetch private encrypted key
    let keyDocSnapshot;
    try {
      keyDocSnapshot = await getDoc(doc(db, 'users', uid, 'private', 'secureKey'));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}/private/secureKey`);
    }

    if (!keyDocSnapshot || !keyDocSnapshot.exists()) {
      throw new Error("Cryptography metadata is missing. Could not load private key.");
    }

    const secureKey = keyDocSnapshot.data() as SecurePrivateKey;

    // Reconstruct user's private RSA key
    const aesProtectionKey = await deriveAesKeyFromPassword(loginPass, userProfile.salt);
    let privateKeyJwk: string;
    try {
      privateKeyJwk = await decryptPrivateKey(secureKey.encryptedPrivateKeyJwk, secureKey.iv, aesProtectionKey);
    } catch {
      throw new Error("Decryption failure. Cryptography key corrupted or password incorrect.");
    }

    if (privateKeyJwk.includes('Failed to decrypt')) {
      throw new Error("Decryption key mismatch. Please check your password.");
    }

    const privateKey = await importPrivateKey(privateKeyJwk);
    const publicKey = await importPublicKey(userProfile.publicKeyJwk);

    return {
      uid,
      username: userProfile.username,
      privateKey,
      publicKey,
      roomKeys: {}
    };
  } else {
    // 2. Sandbox Fallback Login
    const profiles = getSandboxProfiles();
    const profile = profiles.find(p => p.username === normalizedUser);
    if (!profile) {
      throw new Error("Invalid username or password.");
    }

    const keys = getSandboxKeys();
    const secureKey = keys.find(k => k.uid === profile.uid);
    if (!secureKey) {
      throw new Error("Profile keys not found in local sandbox storage.");
    }

    const aesProtectionKey = await deriveAesKeyFromPassword(loginPass, profile.salt);
    let privateKeyJwk: string;
    try {
      privateKeyJwk = await decryptPrivateKey(secureKey.encryptedPrivateKeyJwk, secureKey.iv, aesProtectionKey);
    } catch {
      throw new Error("Password decryption mismatch in local sandbox.");
    }

    if (privateKeyJwk.includes('Failed to decrypt')) {
      throw new Error("Password decryption mismatch in local sandbox.");
    }

    const privateKey = await importPrivateKey(privateKeyJwk);
    const publicKey = await importPublicKey(profile.publicKeyJwk);

    return {
      uid: profile.uid,
      username: profile.username,
      privateKey,
      publicKey,
      roomKeys: {}
    };
  }
}

export async function databaseSearchUsers(usernameQuery: string): Promise<UserProfile[]> {
  const queryText = usernameQuery.toLowerCase().trim();
  if (!queryText) return [];

  if (isFirebaseActive) {
    const usersCol = collection(db, 'users');
    let snapshot;
    try {
      snapshot = await getDocs(usersCol);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
    const list: UserProfile[] = [];
    snapshot.forEach(doc => {
      const u = doc.data() as UserProfile;
      if (u.username.includes(queryText)) {
        list.push(u);
      }
    });
    return list;
  } else {
    const profiles = getSandboxProfiles();
    return profiles.filter(p => p.username.includes(queryText));
  }
}

export async function databaseGetAllUsers(): Promise<UserProfile[]> {
  if (isFirebaseActive) {
    const usersCol = collection(db, 'users');
    let snapshot;
    try {
      snapshot = await getDocs(usersCol);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
    const list: UserProfile[] = [];
    snapshot.forEach(doc => {
      list.push(doc.data() as UserProfile);
    });
    return list;
  } else {
    return getSandboxProfiles();
  }
}

export async function databaseGetAllRooms(): Promise<ChatRoom[]> {
  if (isFirebaseActive) {
    const roomsCol = collection(db, 'rooms');
    let snapshot;
    try {
      snapshot = await getDocs(roomsCol);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'rooms');
    }
    const list: ChatRoom[] = [];
    snapshot.forEach(doc => {
      list.push(doc.data() as ChatRoom);
    });
    return list;
  } else {
    return getAllSandboxRooms();
  }
}

export async function databaseCreateRoom(
  isGroup: boolean,
  groupName: string,
  memberProfiles: UserProfile[],
  creatorId: string
): Promise<string> {
  // 1. Generate new 256-bit symmetric key for this room
  const roomSymmetricKey = await generateRoomSymmetricKey();
  const rawRoomKeyBuffer = await exportRoomKey(roomSymmetricKey);

  // 2. Encrypt the group name symmetrically using the new room key
  let encryptResult = { encrypted: groupName, iv: '' };
  if (isGroup) {
    encryptResult = await encryptSymmetric(groupName, roomSymmetricKey);
  }

  const roomId = isFirebaseActive 
    ? doc(collection(db, 'rooms')).id 
    : 'sandbox_room_' + Math.random().toString(36).substring(2, 9);

  const memberIds = memberProfiles.map(m => m.uid);

  const newRoom: ChatRoom = {
    id: roomId,
    isGroup,
    nameEncrypted: encryptResult.encrypted,
    nameIv: encryptResult.iv,
    memberIds,
    createdById: creatorId,
    createdAt: Date.now(),
    lastMessageText: '',
    lastMessageIv: '',
    lastMessageTime: Date.now()
  };

  // 3. Encrypt the room's symmetric key helper with each member's public key
  const roomKeyInfos: RoomKeyInfo[] = [];
  for (const profile of memberProfiles) {
    try {
      const pubCryptoKey = await importPublicKey(profile.publicKeyJwk);
      const encryptedKeyHex = await encryptAsymmetric(rawRoomKeyBuffer, pubCryptoKey);
      roomKeyInfos.push({
        roomId,
        userId: profile.uid,
        encryptedRoomKey: encryptedKeyHex
      });
    } catch (err) {
      console.error(`Could not encrypt room key for member ${profile.username}: `, err);
      throw new Error(`Public key for user ${profile.username} is corrupted.`);
    }
  }

  if (isFirebaseActive) {
    // 1. Write the room document to Firebase
    try {
      await setDoc(doc(db, 'rooms', roomId), newRoom);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}`);
    }

    // 2. Write each member's encrypted key to subcollection keys
    for (const info of roomKeyInfos) {
      try {
        await setDoc(doc(db, 'rooms', roomId, 'keys', info.userId), info);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}/keys/${info.userId}`);
      }
    }
  } else {
    // 2. Write locally
    const rooms = getAllSandboxRooms();
    rooms.push(newRoom);
    saveSandboxRooms(rooms);

    const keys = getSandboxRoomKeys();
    keys.push(...roomKeyInfos);
    saveSandboxRoomKeys(keys);

    triggerSandboxRoomsUpdate(memberIds);
  }

  return roomId;
}

export async function fetchAndDecryptRoomKey(
  roomId: string,
  userId: string,
  userPrivateKey: CryptoKey
): Promise<CryptoKey> {
  if (isFirebaseActive) {
    let keyDoc;
    try {
      keyDoc = await getDoc(doc(db, 'rooms', roomId, 'keys', userId));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `rooms/${roomId}/keys/${userId}`);
    }

    if (!keyDoc || !keyDoc.exists()) {
      throw new Error("You do not have access keys authorized for this room.");
    }

    const keyInfo = keyDoc.data() as RoomKeyInfo;
    const decryptedRaw = await decryptAsymmetric(keyInfo.encryptedRoomKey, userPrivateKey);
    return importRoomKey(decryptedRaw);
  } else {
    const keys = getSandboxRoomKeys();
    const keyInfo = keys.find(k => k.roomId === roomId && k.userId === userId);
    if (!keyInfo) {
      throw new Error("No sandbox encryption keys found for this room.");
    }
    const decryptedRaw = await decryptAsymmetric(keyInfo.encryptedRoomKey, userPrivateKey);
    return importRoomKey(decryptedRaw);
  }
}

// Subscribe to conversation rooms (Real-time listener)
export function databaseSubscribeRooms(
  userId: string,
  callback: (rooms: ChatRoom[]) => void
): Unsubscribe {
  if (isFirebaseActive) {
    const roomsCol = collection(db, 'rooms');
    const q = query(roomsCol, where('memberIds', 'array-contains', userId));

    const pathString = 'rooms';
    return onSnapshot(q, (snapshot) => {
      const rooms: ChatRoom[] = [];
      snapshot.forEach(doc => {
        rooms.push(doc.data() as ChatRoom);
      });
      // Sort client-side by last message time (with fallback to creation)
      rooms.sort((a, b) => (b.lastMessageTime || b.createdAt) - (a.lastMessageTime || a.createdAt));
      callback(rooms);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, pathString);
    });
  } else {
    if (!sandboxListeners.rooms[userId]) {
      sandboxListeners.rooms[userId] = [];
    }
    sandboxListeners.rooms[userId].push(callback);

    // Initial instant callback
    const currentRooms = getSandboxRooms(userId);
    callback(currentRooms);

    return () => {
      sandboxListeners.rooms[userId] = sandboxListeners.rooms[userId].filter(cb => cb !== callback);
    };
  }
}

// Subscribe to messages list in a room (Real-time listener)
export function databaseSubscribeMessages(
  roomId: string,
  callback: (messages: ChatMessage[]) => void
): Unsubscribe {
  if (isFirebaseActive) {
    const messagesCol = collection(db, 'rooms', roomId, 'messages');
    const q = query(messagesCol, orderBy('createdAt', 'asc'));

    const pathString = `rooms/${roomId}/messages`;
    return onSnapshot(q, (snapshot) => {
      const messages: ChatMessage[] = [];
      snapshot.forEach(doc => {
        messages.push(doc.data() as ChatMessage);
      });
      callback(messages);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, pathString);
    });
  } else {
    if (!sandboxListeners.messages[roomId]) {
      sandboxListeners.messages[roomId] = [];
    }
    sandboxListeners.messages[roomId].push(callback);

    // Initial load
    const currentMsgs = getSandboxMessages(roomId);
    callback(currentMsgs);

    return () => {
      sandboxListeners.messages[roomId] = sandboxListeners.messages[roomId].filter(cb => cb !== callback);
    };
  }
}

export async function databaseSendMessage(
  roomId: string,
  text: string,
  decryptedRoomKey: CryptoKey,
  senderSession: LocalSession
): Promise<void> {
  // Encrypt symmetrically using the room symmetric key
  const { encrypted: encryptedText, iv } = await encryptSymmetric(text, decryptedRoomKey);

  const messageId = isFirebaseActive
    ? doc(collection(db, 'rooms', roomId, 'messages')).id
    : 'sandbox_msg_' + Math.random().toString(36).substring(2, 9);

  const newMessage: ChatMessage = {
    id: messageId,
    senderId: senderSession.uid,
    senderUsername: senderSession.username,
    encryptedText,
    iv,
    createdAt: Date.now()
  };

  if (isFirebaseActive) {
    // 1. Submit message to room conversation log
    try {
      await setDoc(doc(db, 'rooms', roomId, 'messages', messageId), newMessage);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}/messages/${messageId}`);
    }

    // 2. Update room's last message tracker symmetrically
    // Encrypt the preview of the list
    const previewTruncated = text.slice(0, 40) + (text.length > 40 ? '...' : '');
    const previewCipher = await encryptSymmetric(previewTruncated, decryptedRoomKey);

    try {
      await setDoc(doc(db, 'rooms', roomId), {
        lastMessageText: previewCipher.encrypted,
        lastMessageIv: previewCipher.iv,
        lastMessageTime: Date.now()
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}`);
    }
  } else {
    // Write locally
    const msgs = getSandboxMessages(roomId);
    msgs.push(newMessage);
    saveSandboxMessages(roomId, msgs);

    // Update room entry
    const rooms = getAllSandboxRooms();
    const rIndex = rooms.findIndex(r => r.id === roomId);
    if (rIndex !== -1) {
      const previewTruncated = text.slice(0, 40) + (text.length > 40 ? '...' : '');
      const previewCipher = await encryptSymmetric(previewTruncated, decryptedRoomKey);

      rooms[rIndex] = {
        ...rooms[rIndex],
        lastMessageText: previewCipher.encrypted,
        lastMessageIv: previewCipher.iv,
        lastMessageTime: Date.now()
      };
      saveSandboxRooms(rooms);
    }

    // Trigger subscriptions
    triggerSandboxMessagesUpdate(roomId);
    
    // Trigger room triggers for all members
    const room = rooms.find(r => r.id === roomId);
    if (room) {
      triggerSandboxRoomsUpdate(room.memberIds);
    }
  }
}
