/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { 
  Send, 
  ShieldCheck, 
  Key, 
  Users, 
  ExternalLink, 
  AlertCircle,
  Clock, 
  Lock,
  ChevronDown,
  Sparkles,
  Info,
  ArrowLeft
} from 'lucide-react';
import { databaseSubscribeMessages, databaseSendMessage } from '../lib/firebase';
import { ChatRoom, ChatMessage, LocalSession } from '../types';
import { decryptSymmetric, exportRoomKey, bufferToHex } from '../lib/crypto';

interface ChatRoomProps {
  key?: string;
  session: LocalSession;
  activeRoomId: string;
  rooms: ChatRoom[];
  decryptedRoomKey: CryptoKey | null;
  onBack?: () => void;
}

export default function ChatRoomComponent({
  session,
  activeRoomId,
  rooms,
  decryptedRoomKey,
  onBack
}: ChatRoomProps) {
  const currentRoom = rooms.find(r => r.id === activeRoomId);

  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [decryptedMessages, setDecryptedMessages] = useState<Record<string, string>>({});
  
  // Security visual stats
  const [fingerprint, setFingerprint] = useState<string>('');
  const [showSecurityStats, setShowSecurityStats] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, decryptedMessages]);

  // Compute symmetric key SHA-256 SHA-Fingerprint for Safety Numbers
  useEffect(() => {
    if (!decryptedRoomKey) {
      setFingerprint('');
      return;
    }

    const computeFingerprint = async () => {
      try {
        const rawKey = await exportRoomKey(decryptedRoomKey);
        const digest = await window.crypto.subtle.digest('SHA-256', rawKey);
        const hex = bufferToHex(digest);
        // Format fingerprint as safety chunks
        const chunks = hex.toUpperCase().match(/.{1,4}/g) || [];
        setFingerprint(chunks.slice(0, 8).join(' - '));
      } catch (err) {
        console.error("Failed to digest key fingerprint: ", err);
      }
    };

    computeFingerprint();
  }, [decryptedRoomKey]);

  // Real-time messages listener
  useEffect(() => {
    setMessages([]);
    setDecryptedMessages({});

    const unsubscribe = databaseSubscribeMessages(activeRoomId, (incomingMsgs) => {
      setMessages(incomingMsgs);
    });

    return () => unsubscribe();
  }, [activeRoomId]);

  // Decrypt messages with symmetric room key
  useEffect(() => {
    if (!decryptedRoomKey) return;

    messages.forEach(async (msg) => {
      if (decryptedMessages[msg.id]) return; // Already decrypted
      
      try {
        const plainText = await decryptSymmetric(msg.encryptedText, msg.iv, decryptedRoomKey);
        setDecryptedMessages(prev => ({ ...prev, [msg.id]: plainText }));
      } catch (err) {
        console.error(`Decryption failed for msg ${msg.id}: `, err);
        setDecryptedMessages(prev => ({ ...prev, [msg.id]: "🔐 [Decryption failed - Mismatched cryptographic parameters]" }));
      }
    });
  }, [messages, decryptedRoomKey, decryptedMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = messageText.trim();
    if (!cleanText || !decryptedRoomKey) return;

    try {
      setMessageText('');
      await databaseSendMessage(activeRoomId, cleanText, decryptedRoomKey, session);
    } catch (err) {
      console.error("Message transmission failed: ", err);
    }
  };

  if (!currentRoom) {
    return (
      <div className="flex-1 bg-[#0A0A0B] flex flex-col items-center justify-center text-center p-6 border-l border-zinc-900">
        <div className="text-zinc-600 space-y-2">
          <AlertCircle className="w-8 h-8 opacity-40 mx-auto animate-pulse" />
          <p className="text-[11px] uppercase tracking-widest font-mono">Initializing handshake link...</p>
        </div>
      </div>
    );
  }

  // Find other participant for DM titles
  const otherMemberId = currentRoom.memberIds.find(uid => uid !== session.uid) || 'Channel';

  return (
    <div className="flex-1 bg-[#0D0D0F] flex flex-col min-w-0 h-full relative border-l border-zinc-900" id="chat-room-viewport">
      {/* Upper Context Header */}
      <div className="p-5 border-b border-zinc-900 bg-[#0A0A0B] flex items-center justify-between select-none">
        <div className="min-w-0 flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="md:hidden p-2 -ml-2 rounded-none hover:bg-zinc-900/60 text-zinc-400 hover:text-white border border-transparent hover:border-zinc-800 transition-all cursor-pointer flex items-center justify-center"
              title="Return to secure pipeline selection"
              id="back-to-channels"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 truncate">
              {currentRoom.isGroup ? (
                <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-zinc-400" /> Group Secure Vault</span>
              ) : (
                <span className="font-mono text-zinc-100">@{otherMemberId}</span>
              )}
              
              {decryptedRoomKey && (
                <span className="inline-flex items-center gap-1 text-[9px] text-zinc-400 bg-[#161618] border border-zinc-800 px-2 py-0.5 rounded-none font-mono uppercase tracking-wider font-semibold">
                  <ShieldCheck className="w-3 h-3 text-zinc-400" /> E2EE OK
                </span>
              )}
            </h2>
            <p className="text-[9px] text-zinc-500 uppercase tracking-[0.15em] font-sans mt-1">
              {currentRoom.isGroup ? 'Direct Multi-Client Encryption Tunnel' : '1-to-1 Symmetric Cipher Handshake'}
            </p>
          </div>
        </div>

        {/* Security Fingerprint Toggle */}
        <button
          onClick={() => setShowSecurityStats(!showSecurityStats)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-none border text-[10px] font-bold uppercase tracking-widest font-sans transition-all cursor-pointer ${
            showSecurityStats
              ? 'bg-zinc-100 text-black border-zinc-100'
              : 'bg-[#161618] text-zinc-300 border-zinc-800 hover:border-zinc-500 hover:text-white'
          }`}
          id="toggle-security-verification"
        >
          <Key className="w-3.5 h-3.5" />
          <span>Verify Handshake Keys</span>
        </button>
      </div>

      {/* SECURITY VERIFICATION INFO PANEL DROPDOWN */}
      {showSecurityStats && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#0A0A0B] border-b border-zinc-900 p-5 relative z-10 text-xs font-sans text-zinc-300 shadow-xl"
          id="security-stats-dropdown"
        >
          <div className="max-w-2xl mx-auto space-y-3.5">
            <div className="flex items-center gap-1.5 text-zinc-100 font-bold uppercase tracking-widest text-[10px] border-b border-zinc-900 pb-1.5">
              <ShieldCheck className="w-4 h-4 text-zinc-400" /> Cryptographic Handshake Trust Matrix
            </div>
            <p className="text-zinc-500 leading-relaxed text-[11px] font-sans">
              This workspace processes AES-GCM (256-bit) symmetric keys client-side. The intermediate host receives strictly encrypted hex signatures. Dynamic handshakes are exchanged asymmetrically using RSA-OAEP (2048-bit).
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="bg-[#161618] border border-zinc-850 rounded-none p-4">
                <span className="block text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500 mb-1.5">
                  Symmetric Fingerprint Digest
                </span>
                <span className="block font-mono text-[10px] text-zinc-200 select-all tracking-wider break-all bg-zinc-950 p-2.5 border border-zinc-900 leading-normal">
                  {fingerprint || "Awaiting symmetric handshake..."}
                </span>
                <span className="block text-[9.5px] text-zinc-550 font-sans mt-2.5 leading-relaxed italic">
                  Compare this signature with your peer's terminal screen. Exact matching symbols guarantee that no intermediary intercepts the cipher stream.
                </span>
              </div>

              <div className="bg-[#161618] border border-zinc-850 rounded-none p-4">
                <span className="block text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500 mb-1.5">
                  Cipher State Parameters
                </span>
                <div className="space-y-1.5 text-[10.5px] text-zinc-400">
                  <p className="flex justify-between border-b border-zinc-900 pb-1">
                    <span className="text-zinc-500 font-medium">Symmetric Cipher:</span> 
                    <span className="text-white font-mono font-medium">AES-GCM (256-bit)</span>
                  </p>
                  <p className="flex justify-between border-b border-zinc-900 pb-1">
                    <span className="text-zinc-500 font-medium">Exchange Cipher:</span> 
                    <span className="text-white font-mono font-medium">RSA-OAEP (2048-bit)</span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-zinc-500 font-medium">Local RSA Key:</span> 
                    <span className="text-emerald-400 font-mono font-medium lowercase">handshake active (RAM)</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* SECURE MESSAGES FEED AREA */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 flex flex-col min-h-0 bg-[#0D0D0F]">
        {/* Zero-Knowledge Handshake Warning notice */}
        <div className="mx-auto text-center py-2 px-5 bg-[#0A0A0B] border border-zinc-900 max-w-sm mb-2 rounded-none">
          <p className="text-[9px] text-zinc-500 font-mono tracking-widest uppercase flex items-center justify-center gap-2 select-none">
            <Lock className="w-3.5 h-3.5 text-zinc-500" />
            E2E CIPHERHANDSHAKE PROVISIONED
          </p>
        </div>

        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col justify-center items-center py-24 text-center select-none">
            <div className="p-4 bg-[#0A0A0B] border border-zinc-855 rounded-none text-zinc-650 mb-4">
              <ShieldCheck className="w-6 h-6 text-zinc-400" />
            </div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-white">Symmetric Channel Locked & Safe</h3>
            <p className="text-xs text-zinc-500 max-w-[240px] mx-auto mt-1.5 leading-relaxed">
              No previous plaintext exists. Write a message below to envelope and transmit a safe data packet.
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.senderId === session.uid;
            const decryptedBody = decryptedMessages[msg.id];
            
            const timeString = new Date(msg.createdAt).toLocaleTimeString([], { 
              hour: '2-digit', 
              minute: '2-digit' 
            });

            return (
              <div 
                key={msg.id}
                className={`flex flex-col max-w-[85%] ${isMe ? 'self-end items-end' : 'self-start items-start'}`}
              >
                {/* Username badge */}
                <span className="text-[9px] font-mono tracking-wider text-zinc-500 mb-1 px-0.5 select-none uppercase">
                  {isMe ? 'you' : `@${msg.senderUsername}`}
                </span>

                {/* Plaintext balloon */}
                <div 
                  className={`px-4.5 py-3 rounded-none text-sm break-all shadow-sm border ${
                    isMe 
                      ? 'bg-zinc-100 border-zinc-200 text-[#000000] font-sans font-medium' 
                      : 'bg-[#161618] border-zinc-850 text-zinc-200 font-sans'
                  }`}
                >
                  {decryptedBody === undefined ? (
                    <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono animate-pulse">
                      <Lock className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Decrypting ciphertext signature...</span>
                    </div>
                  ) : (
                    <span>{decryptedBody}</span>
                  )}
                </div>

                {/* Clock indicator */}
                <span className="text-[8px] tracking-wider text-zinc-600 mt-1.5 flex items-center gap-1 px-0.5 select-none font-mono uppercase">
                  <Clock className="w-2.5 h-2.5" />
                  {timeString}
                  {msg.iv && (
                    <span className="font-mono text-[8px] text-zinc-700">({msg.iv.slice(0, 6)}…)</span>
                  )}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* SECURE COMPOSER / TEXT WRITING AREA */}
      <div className="p-4 border-t border-zinc-900 bg-[#0A0A0B]">
        {!decryptedRoomKey ? (
          <div className="p-4 bg-amber-950/10 border border-amber-900/30 rounded-none text-amber-400 text-xs text-center flex items-center justify-center gap-2 select-none">
            <Lock className="w-4 h-4 animate-bounce text-amber-500" />
            <span className="font-mono uppercase tracking-wider text-[10px]">Awaiting signature key reconciliation: Symmetric tunnel is pending client verification.</span>
          </div>
        ) : (
          <form onSubmit={handleSend} className="flex gap-2.5" id="secure-message-form">
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Seal an end-to-end private packet..."
              className="flex-1 bg-[#161618] border border-zinc-855 focus:border-zinc-500 rounded-none px-4.5 py-3.5 text-white text-base md:text-sm outline-none transition-all placeholder:text-zinc-700 font-sans"
              required
              id="message-input-element"
            />
            
            <button
              type="submit"
              className="px-6 py-3.5 rounded-none bg-zinc-100 hover:bg-white text-black font-bold text-xs uppercase tracking-widest transition-all flex items-center justify-center cursor-pointer shadow-sm select-none"
              id="send-message-button"
              title="Seal and Send"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
