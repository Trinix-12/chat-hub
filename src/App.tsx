/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, ShieldCheck, HelpCircle, Lock } from 'lucide-react';
import { LocalSession, ChatRoom } from './types';
import { databaseSubscribeRooms, isFirebaseActive } from './lib/firebase';
import Login from './components/Login';
import Sidebar from './components/Sidebar';
import ChatRoomComponent from './components/ChatRoom';
import AdminSafetyDashboard from './components/AdminSafetyDashboard';

export default function App() {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    return sessionStorage.getItem('e2ee_admin_session_active') === 'true';
  });

  const [session, setSession] = useState<LocalSession | null>(() => {
    // Attempt local session restoring from safety in-memory or tab-scope
    const cached = sessionStorage.getItem('e2ee_active_session_claim');
    if (cached) {
      try {
        // Note: RSA crypto keys themselves cannot be formatted directly as string JSON
        // So we allow users to quickly login to recreate the decryption context.
        return null;
      } catch {
        return null;
      }
    }
    return null;
  });

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [decryptedRoomKeys, setDecryptedRoomKeys] = useState<Record<string, CryptoKey>>({});

  // Active rooms subscriber
  useEffect(() => {
    if (!session || isAdmin) {
      setRooms([]);
      setActiveRoomId(null);
      setDecryptedRoomKeys({});
      return;
    }

    // Bind real-time snapshot listeners
    const unsubscribe = databaseSubscribeRooms(session.uid, (synchronizedRooms) => {
      setRooms(synchronizedRooms);
    });

    return () => unsubscribe();
  }, [session, isAdmin]);

  const handleLoginSuccess = (userSession: LocalSession) => {
    setSession(userSession);
    sessionStorage.setItem('e2ee_active_session_claim', JSON.stringify({
      uid: userSession.uid,
      username: userSession.username
    }));
  };

  const handleAdminSuccess = () => {
    setIsAdmin(true);
    sessionStorage.setItem('e2ee_admin_session_active', 'true');
  };

  const handleAdminSignOut = () => {
    setIsAdmin(false);
    sessionStorage.removeItem('e2ee_admin_session_active');
  };

  const handleSignOut = () => {
    sessionStorage.removeItem('e2ee_active_session_claim');
    setSession(null);
  };

  const handleKeyDecrypted = (roomId: string, key: CryptoKey) => {
    setDecryptedRoomKeys(prev => {
      if (prev[roomId]) return prev; // Avoid unnecessary re-render triggers
      return { ...prev, [roomId]: key };
    });
  };

  return (
    <div className="w-full min-h-screen md:h-screen md:overflow-hidden bg-[#0A0A0B] text-zinc-200 flex flex-col font-sans select-none selection:bg-white selection:text-black">
      <AnimatePresence mode="wait">
        {isAdmin ? (
          <motion.div
            key="admin_dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full h-full flex flex-col"
          >
            <AdminSafetyDashboard onSignOut={handleAdminSignOut} />
          </motion.div>
        ) : !session ? (
          <motion.div
            key="login"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full min-h-screen flex flex-col"
          >
            <Login onLoginSuccess={handleLoginSuccess} onAdminSuccess={handleAdminSuccess} />
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full h-full flex flex-col md:flex-row bg-[#0A0A0B]"
            id="workspace-container"
          >
            {/* Left sidebar: Rooms explorer and friend search */}
            <Sidebar
              session={session}
              rooms={rooms}
              activeRoomId={activeRoomId}
              onRoomSelect={setActiveRoomId}
              onSignOut={handleSignOut}
              decryptedRoomKeys={decryptedRoomKeys}
              onKeyDecrypted={handleKeyDecrypted}
            />

            {/* Right main panel: Active room messaging stream */}
            <div className={`flex-1 h-full min-w-0 flex flex-col bg-[#0D0D0F] ${activeRoomId ? 'flex' : 'hidden md:flex'}`}>
              {activeRoomId ? (
                <ChatRoomComponent
                  key={activeRoomId}
                  session={session}
                  activeRoomId={activeRoomId}
                  rooms={rooms}
                  decryptedRoomKey={decryptedRoomKeys[activeRoomId] || null}
                  onBack={() => setActiveRoomId(null)}
                />
              ) : (
                /* Active Room Selection Placeholder Screen */
                <div className="flex-1 flex flex-col justify-center items-center text-center p-8 bg-[#0D0D0F] border-l border-zinc-900 select-none" id="dashboard-placeholder">
                  <div className="max-w-md space-y-8">
                    {/* Security Shield Animation Icon */}
                    <div className="relative inline-flex">
                      <div className="w-20 h-20 rounded-none bg-[#0A0A0B] border border-zinc-800 text-zinc-100 flex items-center justify-center shadow-lg">
                        <Lock className="w-8 h-8 animate-pulse text-zinc-400" />
                      </div>
                      <div className="absolute -right-2 -bottom-2 w-6 h-6 rounded-none bg-zinc-100 border border-[#0A0A0B] text-black flex items-center justify-center font-bold text-[10px]">
                        ✓
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h2 className="text-3xl font-serif italic tracking-tight text-white">
                        Workspace Established
                      </h2>
                      <p className="text-zinc-500 text-xs tracking-wide uppercase font-semibold">
                        Symmetric key vaults are primed for transmission
                      </p>
                      <p className="text-xs text-zinc-400 font-sans leading-relaxed max-w-sm mx-auto">
                        Your generated identity keys are active in memory. Select an existing channel or start a secure direct handshake to exchange encryptions.
                      </p>
                    </div>

                    {/* Quick Start Guide */}
                    <div className="bg-[#0A0A0B]/80 border border-zinc-900 rounded-none p-6 text-left text-xs text-zinc-400 max-w-sm mx-auto space-y-4 font-sans">
                      <p className="font-bold text-white uppercase tracking-[0.15em] text-[10px] flex items-center gap-2 border-b border-zinc-900 pb-2">
                        <ShieldCheck className="w-4 h-4 text-zinc-300" /> Security Protocol Manifest
                      </p>
                      <div className="space-y-3 text-zinc-400 leading-relaxed">
                        <p>
                          <strong className="text-white">01. Look Up Peers</strong> — Initiate direct search queries in the side console by entering verified user handles.
                        </p>
                        <p>
                          <strong className="text-white">02. Auto-key Agreement</strong> — Opening newly generated private tunnels automatically triggers a secure public-private exchange of asymmetric keys.
                        </p>
                        <p>
                          <strong className="text-white">03. Handshake Review</strong> — Inspect the symmetric safety fingerprints to verify absolute security parameters.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
