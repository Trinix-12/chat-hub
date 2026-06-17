/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  MessageSquare, 
  Users, 
  Search, 
  LogOut, 
  Database,
  Lock, 
  User, 
  ShieldAlert,
  FolderLock,
  Compass,
  CheckCircle2,
  Check
} from 'lucide-react';
import { 
  databaseSearchUsers, 
  databaseCreateRoom, 
  isFirebaseActive,
  fetchAndDecryptRoomKey
} from '../lib/firebase';
import { UserProfile, ChatRoom, LocalSession } from '../types';
import { decryptSymmetric } from '../lib/crypto';

interface SidebarProps {
  session: LocalSession;
  rooms: ChatRoom[];
  activeRoomId: string | null;
  onRoomSelect: (roomId: string) => void;
  onSignOut: () => void;
  decryptedRoomKeys: Record<string, CryptoKey>;
  onKeyDecrypted: (roomId: string, key: CryptoKey) => void;
}

export default function Sidebar({
  session,
  rooms,
  activeRoomId,
  onRoomSelect,
  onSignOut,
  decryptedRoomKeys,
  onKeyDecrypted
}: SidebarProps) {
  // Navigation / Tabs
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);

  // Group creation state
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<UserProfile[]>([]);

  // Room decryption state cache for names
  const [decryptedRoomNames, setDecryptedRoomNames] = useState<Record<string, string>>({});

  // Search profiles whenever search query changes
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      setLoadingSearch(true);
      try {
        const results = await databaseSearchUsers(searchQuery);
        // Exclude current user from search results
        setSearchResults(results.filter(r => r.uid !== session.uid));
      } catch (err) {
        console.error("Search failed: ", err);
      } finally {
        setLoadingSearch(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, session.uid]);

  // Symmetrically decrypt group names and cache them
  useEffect(() => {
    rooms.forEach(async (room) => {
      if (decryptedRoomNames[room.id]) return; // Already decrypted
      
      let key = decryptedRoomKeys[room.id];
      if (!key) {
        // Attempt to decrypt room key first
        try {
          key = await fetchAndDecryptRoomKey(room.id, session.uid, session.privateKey);
          onKeyDecrypted(room.id, key);
        } catch (err) {
          console.warn(`Key lookup pending for room ${room.id}: `, err);
          return;
        }
      }

      if (room.isGroup) {
        // Decrypt group room name with the symmetric room key
        if (room.nameEncrypted && room.nameIv) {
          const decName = await decryptSymmetric(room.nameEncrypted, room.nameIv, key);
          setDecryptedRoomNames(prev => ({ ...prev, [room.id]: decName }));
        }
      } else {
        // DM: The name in our user display is the username of the OTHER member!
        // Resolve other member ID
        const otherId = room.memberIds.find(id => id !== session.uid) || '';
        setDecryptedRoomNames(prev => ({ ...prev, [room.id]: 'Direct Message' }));
      }
    });
  }, [rooms, decryptedRoomKeys, session, onKeyDecrypted, decryptedRoomNames]);

  // Handle opening a 1-to-1 private chat
  const handleStartDM = async (otherUser: UserProfile) => {
    // Check if DM room already exists among active rooms
    const existingDm = rooms.find(r => !r.isGroup && r.memberIds.includes(otherUser.uid));
    if (existingDm) {
      onRoomSelect(existingDm.id);
      setSearchQuery('');
      setSearchResults([]);
      return;
    }

    // Otherwise establish a new 2-person DM room
    try {
      const currentProfile: UserProfile = {
        uid: session.uid,
        username: session.username,
        publicKeyJwk: await exportPublicKeyToProfile(),
        salt: '',
        createdAt: 0
      };

      const newRoomId = await databaseCreateRoom(
        false, // not a group
        `${session.username} & ${otherUser.username}`, // placeholder
        [currentProfile, otherUser],
        session.uid
      );
      
      setSearchQuery('');
      setSearchResults([]);
      onRoomSelect(newRoomId);
    } catch (err) {
      console.error("Failed to establish DM: ", err);
    }
  };

  const exportPublicKeyToProfile = async () => {
    const exported = await window.crypto.subtle.exportKey('jwk', session.publicKey);
    return JSON.stringify(exported);
  };

  // Toggle member selection in Group creator
  const toggleMemberSelection = (user: UserProfile) => {
    if (selectedMembers.some(m => m.uid === user.uid)) {
      setSelectedMembers(prev => prev.filter(m => m.uid !== user.uid));
    } else {
      setSelectedMembers(prev => [...prev, user]);
    }
  };

  // Establish a new Multi-User Private Group Chat room
  const handleCreateGroup = async () => {
    const cleanName = groupName.trim();
    if (!cleanName) return;
    if (selectedMembers.length === 0) return;

    try {
      const currentProfile: UserProfile = {
        uid: session.uid,
        username: session.username,
        publicKeyJwk: await exportPublicKeyToProfile(),
        salt: '',
        createdAt: 0
      };

      const membersList = [currentProfile, ...selectedMembers];
      const newRoomId = await databaseCreateRoom(
        true, // is active group
        cleanName,
        membersList,
        session.uid
      );

      // Clean creator state
      setGroupName('');
      setSelectedMembers([]);
      setIsCreatingGroup(false);
      setSearchQuery('');
      setSearchResults([]);
      onRoomSelect(newRoomId);
    } catch (err) {
      console.error("Group establishment failed: ", err);
    }
  };

  const getRoomDisplayName = (room: ChatRoom): string => {
    if (room.isGroup) {
      return decryptedRoomNames[room.id] || "👥 SECURE GROUP";
    } else {
      const otherId = room.memberIds.find(id => id !== session.uid) || '';
      return `@${otherId}`;
    }
  };

  return (
    <div className={`w-full md:w-80 h-full bg-[#0A0A0B] border-r border-zinc-900 flex flex-col z-20 ${activeRoomId ? 'hidden md:flex' : 'flex'}`}>
      {/* Brand Identity / Navigation Bar */}
      <div className="p-5 border-b border-zinc-900 flex items-center justify-between bg-[#0A0A0B]">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 bg-zinc-100 rounded-none flex items-center justify-center">
            <span className="text-black font-mono font-bold text-xs">T</span>
          </div>
          <span className="font-serif italic text-sm tracking-wide text-white">
            Trinix Chat Hub
          </span>
        </div>
        
        {/* Sign out button */}
        <button 
          onClick={onSignOut}
          className="p-1.5 px-2.5 bg-red-950/20 hover:bg-red-900/30 border border-red-900/40 hover:border-red-500/50 text-red-400 hover:text-red-200 transition-all cursor-pointer flex items-center gap-1.5 text-[10px] uppercase font-mono font-bold tracking-wider rounded-none"
          title="Disconnect securely"
          id="signout-button"
        >
          <LogOut className="w-3 h-3" />
          <span>Exit</span>
        </button>
      </div>

      {/* Signed-in User Identity */}
      <div className="p-4 bg-[#0D0D0F] border-b border-zinc-900 flex items-center gap-3">
        <div className="w-7 h-7 rounded-none bg-zinc-100 border border-[#0A0A0B] flex items-center justify-center text-black font-mono font-bold text-xs select-none">
          {session.username.substring(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest font-sans italic">Secure Node Signature</p>
          <p className="text-xs font-mono text-white truncate font-medium">@{session.username}</p>
        </div>
      </div>

      {/* Main Action buttons */}
      <div className="p-3 bg-[#0A0A0B] border-b border-zinc-900 flex gap-2">
        <button
          onClick={() => {
            setIsCreatingGroup(!isCreatingGroup);
            setSelectedMembers([]);
            setGroupName('');
          }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-[10px] font-bold uppercase tracking-widest rounded-none border transition-all cursor-pointer ${
            isCreatingGroup
              ? 'bg-zinc-100 text-black border-zinc-100'
              : 'bg-transparent text-zinc-300 border-zinc-800 hover:border-zinc-500 hover:text-white hover:bg-zinc-900/30'
          }`}
          id="toggle-group-creator"
        >
          {isCreatingGroup ? <MessageSquare className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{isCreatingGroup ? "Back to Rooms" : "Establish Group"}</span>
        </button>
      </div>

      {/* CREATE GROUP CONTAINER WIDGET */}
      {isCreatingGroup ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0D0D0F]" id="group-creator-panel">
          <div>
            <h3 className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-2 font-sans flex items-center gap-1.5 pb-1 border-b border-zinc-800">
              <FolderLock className="w-3.5 h-3.5" /> Group Key Agreement
            </h3>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Private Vault Name..."
              className="w-full bg-[#161618] border border-zinc-850 rounded-none px-3 py-2.5 text-white text-base md:text-xs outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-700 font-sans"
              required
            />
          </div>

          <div>
            <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-[0.15em] mb-2">
              Invite Peer Keys
            </label>
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Lookup handle..."
                className="w-full bg-[#161618] border border-zinc-850 focus:border-zinc-500 rounded-none pl-8 pr-3 py-2 text-white text-base md:text-xs outline-none transition-all placeholder:text-zinc-700 font-mono"
              />
            </div>

            {/* Selected members tags */}
            {selectedMembers.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {selectedMembers.map(member => (
                  <span 
                    key={member.uid}
                    onClick={() => toggleMemberSelection(member)}
                    className="inline-flex items-center gap-1.5 bg-[#161618] border border-zinc-800 text-zinc-300 px-2 py-1 rounded-none text-[9px] font-mono cursor-pointer hover:border-rose-900/40 hover:text-rose-400"
                  >
                    @{member.username} ✕
                  </span>
                ))}
              </div>
            )}

            {/* Search results for group inclusion */}
            <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
              {loadingSearch && <div className="text-center py-2 text-xs text-zinc-500 font-mono italic">Querying handshake logs...</div>}
              {searchResults.map(profile => {
                const isSelected = selectedMembers.some(m => m.uid === profile.uid);
                return (
                  <button
                    key={profile.uid}
                    onClick={() => toggleMemberSelection(profile)}
                    className={`w-full flex items-center justify-between p-2 rounded-none border text-left transition-all cursor-pointer ${
                      isSelected 
                        ? 'bg-zinc-100/10 border-zinc-500 text-white font-medium' 
                        : 'bg-[#161618] border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    <span className="text-xs font-mono">@{profile.username}</span>
                    <span className="text-[9px] uppercase tracking-wider rounded-none px-2 py-0.5 bg-zinc-900 border border-zinc-850 text-zinc-500 font-sans">
                      {isSelected ? 'Exclude' : 'Select'}
                    </span>
                  </button>
                );
              })}
              {!loadingSearch && searchQuery && searchResults.length === 0 && (
                <div className="text-center py-2 text-xs text-zinc-650 italic font-sans">No matching security keys found</div>
              )}
            </div>
          </div>

          <button
            onClick={handleCreateGroup}
            disabled={!groupName.trim() || selectedMembers.length === 0}
            className="w-full bg-zinc-100 hover:bg-white text-black disabled:bg-zinc-800/50 disabled:text-zinc-600 font-semibold py-3 rounded-none text-xs uppercase tracking-widest transition-all cursor-pointer select-none"
            id="submit-group-button"
          >
            <span>Agree Session Keys ({selectedMembers.length + 1})</span>
          </button>
        </div>
      ) : (
        /* STANDARD CHAT LIST CONTAINER */
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0A0A0B]">
          {/* User Search Bar to Start Conversations */}
          <div className="p-4 border-b border-zinc-900 bg-[#0A0A0B]">
            <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-[0.15em] mb-2 select-none">
              Initialize Secure Connection
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-650" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="alice, bob_coder..."
                className="w-full bg-[#161618] border border-zinc-850 focus:border-zinc-500 rounded-none pl-8 pr-12 py-2 text-white text-base md:text-xs outline-none transition-all placeholder:text-zinc-700 font-mono"
                id="sidebar-user-search"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] uppercase font-bold tracking-wider text-zinc-500 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            
            {/* Direct DM Search results list */}
            {searchQuery && (
              <div className="mt-2 bg-[#0D0D0F] border border-zinc-800 rounded-none max-h-48 overflow-y-auto p-1.5 space-y-1 shadow-xl absolute left-3 right-3 z-30">
                {loadingSearch && <div className="text-center py-2 text-xs text-zinc-500 font-mono italic">Querying security tokens...</div>}
                {searchResults.map(profile => (
                  <button
                    key={profile.uid}
                    onClick={() => handleStartDM(profile)}
                    className="w-full flex items-center justify-between p-2 rounded-none hover:bg-zinc-900/80 text-left border border-transparent hover:border-zinc-800 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-xs text-zinc-200">
                      <User className="w-3 h-3 text-zinc-400" />
                      <span>@{profile.username}</span>
                    </div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-white bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded-none hover:bg-zinc-100 hover:text-black">
                      Open DM
                    </span>
                  </button>
                ))}
                {!loadingSearch && searchQuery && searchResults.length === 0 && (
                  <div className="text-center py-2 text-xs text-zinc-650 italic">Node alias not registered</div>
                )}
              </div>
            )}
          </div>

          {/* Chats Feed header */}
          <div className="px-4 py-3 bg-[#0D0D0F] border-b border-zinc-900 flex items-center justify-between select-none">
            <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-[0.16em]">
              Secured Pipelines
            </span>
            <span className="text-[9px] font-mono bg-zinc-800 border border-zinc-750 text-zinc-300 px-1.5 py-0.5 rounded-none font-bold">
              {rooms.length} Total
            </span>
          </div>

          {/* ACTIVE LOGS LIST */}
          <div className="flex-1 space-y-1 p-2 overflow-y-auto mini-scrollbar bg-[#0A0A0B]">
            {rooms.length === 0 ? (
              <div className="text-center py-16 px-4 space-y-3">
                <div className="w-8 h-8 rounded-none bg-[#0D0D0F] border border-zinc-850 flex items-center justify-center text-zinc-600 mx-auto">
                  <ShieldAlert className="w-4 h-4 text-zinc-500" />
                </div>
                <p className="text-xs text-zinc-500 font-sans max-w-[190px] mx-auto italic">
                  Zero active vaults created. Start a safe direct pipeline by checking registered peer user formats.
                </p>
              </div>
            ) : (
              rooms.map(room => {
                const isActive = activeRoomId === room.id;
                const displayName = getRoomDisplayName(room);
                
                // Determine DM peer label cleanly
                const otherUid = room.memberIds.find(id => id !== session.uid) || 'User';

                return (
                  <button
                    key={room.id}
                    onClick={() => onRoomSelect(room.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-none border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#0D0D0F] border-zinc-500 text-white shadow-md'
                        : 'bg-[#0A0A0B] border-transparent hover:border-zinc-850 text-zinc-350 hover:bg-[#0D0D0F]'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-none flex items-center justify-center font-mono ${
                      isActive 
                        ? 'bg-zinc-100 text-black border border-zinc-100' 
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                    }`}>
                      {room.isGroup ? <Users className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                    </div>
                    
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between mb-0.5">
                        <p className={`text-xs font-semibold truncate tracking-tight font-sans text-white ${isActive ? 'text-white' : 'text-zinc-200'}`}>
                          {room.isGroup ? displayName : `@${otherUid}`}
                        </p>
                        <span className="text-[8px] uppercase tracking-wider font-semibold text-zinc-500">
                          {room.isGroup ? 'Group' : 'DM'}
                        </span>
                      </div>
                      
                      <p className="text-[10px] text-zinc-550 truncate font-mono">
                        {room.lastMessageText ? "🔐 TRANSMITTING_CIPHER" : "No active data packets"}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
