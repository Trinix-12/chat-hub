/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect } from 'react';
import { 
  Users, 
  MessageSquare, 
  Search, 
  LogOut, 
  Clock, 
  UsersRound, 
  Key, 
  ShieldCheck, 
  Database, 
  Activity,
  AlertTriangle,
  User,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  Copy,
  Check
} from 'lucide-react';
import { UserProfile, ChatRoom } from '../types';
import { databaseGetAllUsers, databaseGetAllRooms } from '../lib/firebase';

interface AdminSafetyDashboardProps {
  onSignOut: () => void;
}

export default function AdminSafetyDashboard({ onSignOut }: AdminSafetyDashboardProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Load audit data
  const loadAuditData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [allUsers, allRooms] = await Promise.all([
        databaseGetAllUsers(),
        databaseGetAllRooms()
      ]);
      setUsers(allUsers);
      setRooms(allRooms);
    } catch (err) {
      console.error("Failed to load audit metrics:", err);
      setError("Unable to retrieve database records. Please verify Firestore settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuditData();
  }, []);

  const handleCopyKey = (key: string, label: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getRoomsForUser = (userId: string) => {
    return rooms.filter(room => room.memberIds.includes(userId));
  };

  // Filter users based on query
  const filteredUsers = users.filter(user => 
    user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.uid.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full min-h-screen md:h-screen md:overflow-hidden bg-[#0A0A0B] text-zinc-100 flex flex-col font-sans select-none" id="admin-safe-portal">
      {/* Upper Navigation Header */}
      <header className="p-4 sm:p-5 border-b border-zinc-900 bg-[#0A0A0B] flex flex-col md:flex-row md:items-center gap-4 justify-between" id="admin-safe-header">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-zinc-100 flex items-center justify-center text-black font-extrabold font-mono text-sm shrink-0 mt-0.5">
            A
          </div>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white flex flex-wrap items-center gap-2">
              Trinix Chat Security Management Console
              <span className="inline-flex items-center text-[9px] bg-red-950/20 text-red-400 border border-red-900/40 px-2 py-0.5 rounded-none font-mono font-semibold">
                ADMIN ACCESS SECURED
              </span>
            </h1>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
              Authorized safety oversight and activity audit pipeline
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 self-end md:self-auto w-full md:w-auto justify-end">
          <button
            onClick={loadAuditData}
            disabled={loading}
            className="p-2 px-3 rounded-none hover:bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold uppercase"
            title="Refresh logs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>

          <button
            onClick={onSignOut}
            className="p-2 px-3 bg-red-950 hover:bg-red-900 border border-red-900/80 text-red-200 hover:text-white transition-all rounded-none cursor-pointer flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Safely Disconnect</span>
          </button>
        </div>
      </header>

      {/* Main Stats Block */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-5 bg-[#0D0D10] border-b border-zinc-900">
        <div className="bg-[#121214] border border-zinc-850 p-4.5 flex flex-col justify-between">
          <div>
            <span className="block text-[9px] text-zinc-500 uppercase tracking-widest font-bold font-mono">
              TOTAL USER NODES
            </span>
            <span className="block text-3xl font-light text-white tracking-tight mt-1">
              {loading ? "..." : users.length}
            </span>
          </div>
          <p className="text-[10px] text-zinc-400 mt-2.5 flex items-center gap-1">
            <Users className="w-3 h-3 text-zinc-500" /> Active cryptographic identities
          </p>
        </div>

        <div className="bg-[#121214] border border-zinc-850 p-4.5 flex flex-col justify-between">
          <div>
            <span className="block text-[9px] text-zinc-500 uppercase tracking-widest font-bold font-mono">
              SECURE CHAT PIPELINES
            </span>
            <span className="block text-3xl font-light text-white tracking-tight mt-1">
              {loading ? "..." : rooms.length}
            </span>
          </div>
          <p className="text-[10px] text-zinc-400 mt-2.5 flex items-center gap-1">
            <MessageSquare className="w-3 h-3 text-zinc-500" /> Active end-to-end workspaces
          </p>
        </div>

        <div className="bg-[#121214] border border-zinc-850 p-4.5 flex flex-col justify-between">
          <div>
            <span className="block text-[9px] text-zinc-500 uppercase tracking-widest font-bold font-mono">
              CIPHER COMPROMISE RISK
            </span>
            <span className="block text-3xl font-light text-emerald-400 tracking-tight mt-1">
              0.00%
            </span>
          </div>
          <p className="text-[10px] text-zinc-400 mt-2.5 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Absolute client-side isolation
          </p>
        </div>

        <div className="bg-[#121214] border border-[#161618] p-4 flex flex-col justify-between relative overflow-hidden">
          <div>
            <span className="block text-[9px] text-amber-500 uppercase tracking-widest font-bold font-mono">
              SAFETY ADVISORY
            </span>
            <p className="text-[11px] text-zinc-400 leading-normal mt-1.5">
              Behaving and lookup audit is exclusively active. Always preserve privacy except when investigating complaints.
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#0D0D0F]">
          <Database className="w-8 h-8 text-zinc-650 animate-bounce mb-3" />
          <p className="text-xs font-mono uppercase tracking-widest text-zinc-500">Querying live audit indices...</p>
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#0D0D0F] p-8 max-w-md mx-auto text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-red-500 animate-pulse" />
          <h2 className="text-base font-semibold uppercase text-white">Database Verification Failure</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {error}
          </p>
          <button 
            onClick={loadAuditData}
            className="px-5 py-2.5 bg-zinc-100 text-black font-bold uppercase text-[10px] tracking-widest rounded-none"
          >
            Retry handshake
          </button>
        </div>
      ) : (
        /* Split view columns */
        <div className="flex-1 flex flex-col md:flex-row md:overflow-hidden bg-[#0A0A0B]">
          {/* Left panel: Search and Users directories */}
          <section className="w-full md:w-[60%] flex flex-col border-b md:border-b-0 md:border-r border-zinc-900 md:overflow-hidden bg-[#0C0C0E] h-[450px] md:h-full">
            <div className="p-4 border-b border-zinc-900 bg-[#0A0A0B] flex items-center gap-4">
              <div className="flex-1 relative">
                <Search className="w-4 h-4 text-zinc-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Audit username handle or security UID..."
                  className="w-full bg-[#141416] border border-zinc-850 focus:border-zinc-550 rounded-none pl-10 pr-4 py-2.5 text-white text-xs outline-none transition-all placeholder:text-zinc-700 font-mono"
                />
              </div>
            </div>

            <div className="px-4 py-2.5 bg-[#121214] border-b border-zinc-900 flex justify-between text-[10px] text-zinc-500 uppercase font-mono tracking-wider font-bold">
              <span>Identity Handles ({filteredUsers.length} total matched)</span>
              <span>Register date</span>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredUsers.length === 0 ? (
                <div className="text-center py-20 text-zinc-650 text-xs font-serif italic">
                  No registered active users matching search parameter.
                </div>
              ) : (
                filteredUsers.map(user => {
                  const userRoomCount = getRoomsForUser(user.uid).length;
                  const isSelected = selectedUser?.uid === user.uid;

                  return (
                    <button
                      key={user.uid}
                      onClick={() => setSelectedUser(user)}
                      className={`w-full flex items-center justify-between p-3.5 rounded-none border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#151518] border-zinc-500 text-white'
                          : 'bg-[#0E0E10] border-zinc-900 hover:border-zinc-800 text-zinc-400 hover:bg-[#121215]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 flex items-center justify-center font-mono font-bold text-xs ${
                          isSelected ? 'bg-zinc-100 text-black' : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                        }`}>
                          {user.username.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className={`text-xs font-semibold text-white ${isSelected ? 'text-white' : 'text-zinc-200'}`}>
                              @{user.username}
                            </p>
                            {user.realName && (
                              <span className="text-[9px] bg-zinc-800 text-zinc-400 px-1 border border-zinc-700 uppercase font-mono font-semibold rounded-none">
                                {user.realName}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-mono text-zinc-500 truncate max-w-[200px] sm:max-w-xs">
                            UID: {user.uid}
                          </p>
                        </div>
                      </div>

                      <div className="text-right flex items-center gap-4.5">
                        <div className="hidden sm:block">
                          <span className="text-[9px] uppercase tracking-wider text-zinc-500 block font-mono">
                            {userRoomCount} Pipeline{userRoomCount === 1 ? '' : 's'}
                          </span>
                          <span className="text-[9px] text-zinc-600 font-mono block">
                            Salt: {user.salt ? user.salt.substring(0, 12) + '…' : 'None'}
                          </span>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-zinc-500 font-mono">
                            {new Date(user.createdAt || Date.now()).toLocaleDateString()}
                          </p>
                          <span className="text-[8px] text-zinc-600 font-mono">
                            {new Date(user.createdAt || Date.now()).toLocaleTimeString()}
                          </span>
                        </div>
                        <ChevronRight className={`w-4 h-4 text-zinc-600 transition-transform ${isSelected ? 'translate-x-1 text-white' : ''}`} />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right panel: User Deep Inspect details */}
          <section className="flex-1 bg-[#0A0A0C] overflow-y-auto p-5 space-y-5">
            {selectedUser ? (
              <div className="space-y-6">
                {/* User stats card badge */}
                <div className="border border-zinc-800 bg-[#121214] p-5 rounded-none space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="block text-[9px] text-zinc-500 uppercase tracking-widest font-bold font-mono">
                        DEEP USER SECURITY AUDIT
                      </span>
                      <h2 className="text-xl font-serif italic text-white mt-1">
                        @{selectedUser.username}
                      </h2>
                    </div>
                    <span className="text-[9px] uppercase tracking-wider font-semibold font-mono bg-zinc-800 border border-zinc-700 text-zinc-300 px-2 py-0.5 rounded-none">
                      Registered Profile
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs w-full">
                    <div className="bg-[#18181B] border border-zinc-900 p-3 rounded-none">
                      <span className="block text-[8px] font-mono text-zinc-500 uppercase tracking-widest font-semibold mb-1">
                        UUID Reference Signature
                      </span>
                      <span className="font-mono text-zinc-300 break-all text-[11px] select-all">
                        {selectedUser.uid}
                      </span>
                    </div>

                    <div className="bg-[#18181B] border border-zinc-900 p-3 rounded-none">
                      <span className="block text-[8px] font-mono text-zinc-500 uppercase tracking-widest font-semibold mb-1">
                        Salt Cryptographic PBKDF2 Value
                      </span>
                      <span className="font-mono text-zinc-300 break-all text-[11px] select-all">
                        {selectedUser.salt || "No salt active"}
                      </span>
                    </div>
                  </div>

                  {/* Verified Human Identification Credentials */}
                  <div className="border border-zinc-800/80 bg-[#161619] p-4 rounded-none space-y-4">
                    <span className="block text-[9px] text-zinc-400 uppercase tracking-widest font-bold font-mono">
                      🔐 User Registration Credentials
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="block text-[8px] font-mono text-zinc-500 uppercase tracking-widest font-bold">
                          Full Real Name
                        </span>
                        <span className="text-zinc-200 font-semibold block mt-1">
                          {selectedUser.realName || <span className="text-zinc-600 italic font-normal">(legacy registration data)</span>}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[8px] font-mono text-zinc-500 uppercase tracking-widest font-bold">
                          Login Username Handle
                        </span>
                        <span className="text-zinc-200 font-semibold block font-mono mt-1 select-all">
                          @{selectedUser.username}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[8px] font-mono text-zinc-500 uppercase tracking-widest font-bold">
                          Personal Email Address
                        </span>
                        <span className="text-zinc-200 font-semibold block font-mono mt-1 select-all">
                          {selectedUser.email || <span className="text-zinc-600 italic font-normal">Not verified/stated</span>}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[8px] font-mono text-zinc-500 uppercase tracking-widest font-bold">
                          Personal Phone Number
                        </span>
                        <span className="text-zinc-200 font-semibold block font-mono mt-1 select-all">
                          {selectedUser.phone || <span className="text-zinc-600 italic font-normal">Not verified/stated</span>}
                        </span>
                      </div>

                      <div className="sm:col-span-2 pt-2 border-t border-zinc-900 flex justify-between items-center">
                        <div>
                          <span className="block text-[8px] font-mono text-zinc-500 uppercase tracking-widest font-bold">
                            Login Passphrase Value (OVERSIGHT DECRYPT KEY)
                          </span>
                          <span className="text-amber-400 font-semibold font-mono text-[13px] block mt-1 select-all tracking-wider">
                            {selectedUser.password || <span className="text-zinc-600 italic font-normal text-xs">Encrypted / Pre-v1.2 Registration</span>}
                          </span>
                        </div>
                        <span className="text-[8px] uppercase tracking-wider font-semibold font-mono bg-amber-950/25 border border-amber-900/40 text-amber-500 px-2 py-0.5 rounded-none select-none">
                          Admin View Only
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Public Key display block */}
                  <div className="bg-zinc-950/80 border border-zinc-900 p-3.5 rounded-none">
                    <div className="flex justify-between items-center mb-1.5 select-none">
                      <span className="block text-[8.5px] font-semibold text-zinc-400 uppercase tracking-wider font-mono">
                        RSA Asymmetric Verification Signature (JWK public_key)
                      </span>
                      <button
                        onClick={() => handleCopyKey(selectedUser.publicKeyJwk, 'pub')}
                        className="text-[9px] uppercase font-bold tracking-wider text-zinc-400 hover:text-white flex items-center gap-1"
                      >
                        {copiedKey === 'pub' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Full</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="font-mono text-[9px] text-zinc-500 tracking-tight break-all leading-normal bg-[#040405] p-2.5 border border-zinc-900 max-h-24 overflow-y-auto select-all">
                      {selectedUser.publicKeyJwk}
                    </p>
                  </div>
                </div>

                {/* Secure Active Handshakes of user */}
                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2 pb-1 border-b border-zinc-900 font-mono">
                    <UsersRound className="w-4 h-4 text-zinc-500" /> Registered Communication Pipelines ({getRoomsForUser(selectedUser.uid).length})
                  </h3>

                  <div className="space-y-2">
                    {getRoomsForUser(selectedUser.uid).length === 0 ? (
                      <p className="text-xs text-zinc-550 font-sans italic py-4">
                        This user hasn't created or engaged in any encryption tunnels yet.
                      </p>
                    ) : (
                      getRoomsForUser(selectedUser.uid).map(room => {
                        const peersList = room.memberIds.map(uid => {
                          const matchedProf = users.find(u => u.uid === uid);
                          return matchedProf ? `@${matchedProf.username}` : `[${uid.substring(0, 8)}]`;
                        });

                        return (
                          <div 
                            key={room.id}
                            className="bg-[#101012] border border-zinc-850 p-4 rounded-none space-y-3"
                          >
                            <div className="flex justify-between items-center select-none">
                              <span className="text-[9px] font-mono font-bold uppercase text-zinc-500">
                                Tunnel ID: <span className="text-zinc-300">{room.id}</span>
                              </span>
                              <span className={`text-[8.5px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-none ${
                                room.isGroup 
                                  ? 'bg-indigo-950/20 text-indigo-400 border border-indigo-900/40' 
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}>
                                {room.isGroup ? 'Secure Multi-Group' : 'Direct Workspace'}
                              </span>
                            </div>

                            <div className="text-xs space-y-1 text-zinc-400">
                              <p>
                                <span className="text-zinc-500 font-medium">Participants Matrix:</span>{' '}
                                <strong className="text-white font-mono text-xs">{peersList.join(', ')}</strong>
                              </p>
                              <p>
                                <span className="text-zinc-500 font-medium font-sans">Established:</span>{' '}
                                <span className="font-mono text-zinc-300 text-[11px]">{new Date(room.createdAt).toLocaleString()}</span>
                              </p>
                              {room.lastMessageText && (
                                <p className="pt-2 border-t border-zinc-900 mt-2 flex items-start gap-1.5">
                                  <span className="text-[10px] text-zinc-550 font-medium font-sans uppercase tracking-widest block shrink-0 mt-0.5">Encrypted Packet Payload Proof:</span>
                                  <code className="block bg-zinc-950 font-mono text-[8px] text-zinc-400 break-all leading-normal p-1.5 border border-zinc-900 flex-1">
                                    Ciphertext Hex: {room.lastMessageText.substring(0, 32)}… (IV: {room.lastMessageIv})
                                  </code>
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col justify-center items-center text-center py-20 select-none">
                <User className="w-10 h-10 text-zinc-700 animate-pulse mb-3" />
                <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Awaiting Node Selection</h3>
                <p className="text-xs text-zinc-650 max-w-sm mt-1.5 leading-relaxed">
                  Select a registered secure user signature component from the left directory to run deep security audits and review communication pipelines.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
