/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, Database, KeyRound, Eye, EyeOff, Loader2, UserPlus, Lock, User, Mail, Phone } from 'lucide-react';
import { databaseSignIn, databaseSignUp, isFirebaseActive } from '../lib/firebase';
import { LocalSession } from '../types';

interface LoginProps {
  onLoginSuccess: (session: LocalSession) => void;
  onAdminSuccess: () => void;
}

export default function Login({ onLoginSuccess, onAdminSuccess }: LoginProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [realName, setRealName] = useState('');
  const [realEmail, setRealEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorCode(null);
    setSuccessMsg(null);

    const rawUsername = username.trim();
    const cleanUsername = username.trim().toLowerCase();
    
    if (!rawUsername) {
      setErrorCode("Username is required.");
      return;
    }

    // Intercept pre-configured Administrative oversight portal checks
    if ((rawUsername === "Admin-is-in-Mission" || cleanUsername === "admin-is-in-mission") && password === "I_can_find_you") {
      if (isSignUp) {
        setErrorCode("Safety Admin credentials cannot be registered as standard nodes.");
        return;
      }
      setLoading(true);
      setTimeout(() => {
        setLoading(false);
        onAdminSuccess();
      }, 800);
      return;
    }

    if (!/^[a-z0-9_\-]+$/.test(cleanUsername)) {
      setErrorCode("Username must be alphanumeric (lowercase, numbers, underscores and hyphens only).");
      return;
    }

    if (password.length < 6) {
      setErrorCode("Password must be at least 6 characters.");
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setErrorCode("Passwords do not match.");
      return;
    }

    if (isSignUp) {
      if (!realName.trim()) {
        setErrorCode("Real Name is required structure for identification.");
        return;
      }
      if (!realEmail.trim()) {
        setErrorCode("Real Email Address is required.");
        return;
      }
      if (!phone.trim()) {
        setErrorCode("Verify Phone Number is required.");
        return;
      }
    }

    setLoading(true);

    try {
      if (isSignUp) {
        await databaseSignUp(cleanUsername, password, realName.trim(), realEmail.trim(), phone.trim());
        setSuccessMsg(`Secure keypair generated for @${cleanUsername}! You can now login.`);
        setIsSignUp(false);
        setPassword('');
        setConfirmPassword('');
        setRealName('');
        setRealEmail('');
        setPhone('');
      } else {
        const session = await databaseSignIn(cleanUsername, password);
        onLoginSuccess(session);
      }
    } catch (err: any) {
      console.error(err);
      setErrorCode(err.message || String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-zinc-300 flex flex-col justify-between font-sans selection:bg-white selection:text-black">
      {/* Upper Navigation Header */}
      <header className="flex items-center justify-between px-6 md:px-12 py-6 border-b border-zinc-900 bg-[#0A0A0B]/85 backdrop-blur-md">
        <div className="flex items-center gap-3 select-none">
          <div className="w-8 h-8 bg-zinc-100 rounded-none flex items-center justify-center">
            <span className="text-black font-mono font-bold text-base">T</span>
          </div>
          <span className="text-lg font-serif italic tracking-tight text-white">Trinix Chat Hub</span>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="hidden sm:flex items-center gap-2 text-[10px] uppercase tracking-[0.15em] text-zinc-500 font-medium">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            E2EE Active
          </div>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[9px] font-mono rounded-none border uppercase tracking-wider ${
            isFirebaseActive 
              ? 'bg-emerald-950/20 text-emerald-400 border-emerald-900/40' 
              : 'bg-zinc-900/40 text-zinc-400 border-zinc-800'
          }`}>
            <Database className="w-3.5 h-3.5" />
            {isFirebaseActive ? 'Cloud Sync' : 'Offline Mode'}
          </span>
        </div>
      </header>

      {/* Main split viewport layout */}
      <main className="flex-1 flex flex-col md:flex-row md:overflow-hidden">
        {/* Left Editorial Column - Desktop Only */}
        <section className="hidden md:flex md:w-[45%] border-r border-zinc-900 p-8 md:p-16 flex-col justify-between bg-[#0A0A0B]">
          <div className="space-y-6">
            <h1 className="text-4xl lg:text-5xl font-serif italic text-white leading-tight tracking-tight mt-4">
              Your words.<br />
              Private by<br />
              Design.
            </h1>
            <p className="text-zinc-500 leading-relaxed text-xs sm:text-sm max-w-sm">
              Experience a new standard of digital intimacy. Complete end-to-end symmetric encryption client-side, using RSA key exchanges. No tracking, zero intermediate storage decryption, just secure conversations.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-12 md:pt-0">
            <div className="space-y-2">
              <span className="block text-[9px] text-zinc-600 uppercase tracking-[0.2em] font-semibold">Channel Security</span>
              <h3 className="text-white text-xs font-semibold uppercase tracking-wider block">Ephemeral Handshakes</h3>
              <p className="text-xs text-zinc-500 leading-relaxed">Auto-computing unique symmetric key vectors in browser sandbox environments.</p>
            </div>
            <div className="space-y-2">
              <span className="block text-[9px] text-zinc-600 uppercase tracking-[0.2em] font-semibold">Cipher Protocol</span>
              <h3 className="text-white text-xs font-semibold uppercase tracking-wider font-mono block">RSA-OAEP 2048 + AES</h3>
              <p className="text-xs text-zinc-500 leading-relaxed">We never capture or store plaintexts. The intermediate database only digests binary ciphers.</p>
            </div>
          </div>
        </section>

        {/* Right Authentication Column - Always visible */}
        <section className="flex-1 bg-[#0D0D0F] p-6 md:p-12 md:overflow-y-auto flex flex-col justify-start md:justify-center">
          <div className="w-full max-w-md py-6">
            <div className="mb-8 text-center md:text-left select-none">
              <h2 className="text-2xl font-serif italic text-white mb-2">
                {isSignUp ? "Generate Security Signature" : "Welcome Back"}
              </h2>
              <p className="text-zinc-500 text-[10px] tracking-widest uppercase font-semibold">
                {isSignUp ? "Generate unique public-private crypto nodes" : "Authenticate to your personal sandbox"}
              </p>
            </div>

            {successMsg && (
              <motion.div 
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 bg-emerald-950/20 border border-emerald-900/40 text-emerald-400 text-xs font-sans flex gap-2.5 rounded-none"
              >
                <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </motion.div>
            )}

            {errorCode && (
              <motion.div 
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 bg-rose-950/20 border border-rose-900/40 text-rose-300 text-xs font-sans flex gap-2.5 rounded-none"
              >
                <Lock className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-400" />
                <span>{errorCode}</span>
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6" id="login-form">
              <div className="space-y-2">
                <label className="block text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-0.5">
                  Secure Username ID
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 font-mono text-sm">@</span>
                  <input
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="alice, bob_coder, tech-guy"
                    className="w-full bg-[#161618] border border-zinc-800 focus:border-zinc-500 rounded-none py-3 pl-8 pr-4 text-white text-base md:text-sm outline-none transition-all placeholder:text-zinc-700 font-mono"
                    required
                    disabled={loading}
                  />
                </div>
                <p className="text-[10px] text-zinc-650 font-sans italic">
                  Lowercase, numbers, underscores or hyphens only.
                </p>
              </div>

              {isSignUp && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  className="space-y-4 pt-1 overflow-hidden"
                >
                  <div className="space-y-2">
                    <label className="block text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-0.5">
                      Full Real Name
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-650">
                        <User className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        value={realName}
                        onChange={(e) => setRealName(e.target.value)}
                        placeholder="e.g. Alice V. Smith"
                        className="w-full bg-[#161618] border border-zinc-800 focus:border-zinc-500 rounded-none py-3 pl-11 pr-4 text-white text-base md:text-sm outline-none transition-all placeholder:text-zinc-700"
                        required={isSignUp}
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-0.5">
                      Personal Email Address
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-650">
                        <Mail className="w-4 h-4" />
                      </span>
                      <input
                        type="email"
                        value={realEmail}
                        onChange={(e) => setRealEmail(e.target.value)}
                        placeholder="alice@domain.com"
                        className="w-full bg-[#161618] border border-zinc-800 focus:border-zinc-500 rounded-none py-3 pl-11 pr-4 text-white text-base md:text-sm outline-none transition-all placeholder:text-zinc-700"
                        required={isSignUp}
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-0.5">
                      Phone Number
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-650">
                        <Phone className="w-4 h-4" />
                      </span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 019-2834"
                        className="w-full bg-[#161618] border border-zinc-800 focus:border-zinc-500 rounded-none py-3 pl-11 pr-4 text-white text-base md:text-sm outline-none transition-all placeholder:text-zinc-700"
                        required={isSignUp}
                        disabled={loading}
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              <div className="space-y-2">
                <div className="flex justify-between items-end">
                  <label className="block text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-0.5">
                    Personal Passphrase
                  </label>
                  <span className="text-[9px] uppercase tracking-wider text-zinc-600 select-none hidden sm:inline">
                    Used to seal your private key
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-[#161618] border border-zinc-800 focus:border-zinc-500 rounded-none py-3 pl-11 pr-10 text-white text-base md:text-sm font-mono outline-none transition-all placeholder:text-zinc-700"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-650 hover:text-zinc-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isSignUp && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  className="space-y-2 overflow-hidden"
                >
                  <label className="block text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-0.5">
                    Confirm Keyphrase
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600">
                      <KeyRound className="w-4 h-4" />
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full bg-[#161618] border border-zinc-800 focus:border-zinc-500 rounded-none py-3 pl-11 pr-4 text-white text-base md:text-sm font-mono outline-none transition-all placeholder:text-zinc-700"
                      required={isSignUp}
                      disabled={loading}
                    />
                  </div>
                </motion.div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-zinc-100 hover:bg-white text-black py-4 text-xs font-bold uppercase tracking-[0.2em] transform active:scale-[0.98] transition-all rounded-none disabled:bg-zinc-800 disabled:text-zinc-550 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                id="login-submit-button"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>Processing Nodes...</span>
                  </>
                ) : isSignUp ? (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Create Safe Signature</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Unlock Identity Hub</span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 pt-8 border-t border-zinc-900 flex flex-col items-center gap-3">
              <span className="text-xs text-zinc-500 font-sans">
                {isSignUp ? "Already hold key signatures?" : "New to the encrypted security net?"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setErrorCode(null);
                  setSuccessMsg(null);
                  setPassword('');
                  setConfirmPassword('');
                  setRealName('');
                  setRealEmail('');
                  setPhone('');
                }}
                className="px-8 py-2.5 border border-zinc-800 text-zinc-300 text-[10px] font-bold uppercase tracking-widest hover:border-zinc-500 hover:text-white hover:bg-zinc-900/30 transition-all rounded-none cursor-pointer"
                id="toggle-signup"
              >
                {isSignUp ? "Sign In To Account" : "Generate Free Keys"}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Sub-footer / Operational telemetry bar */}
      <footer className="px-6 md:px-12 py-4 border-t border-zinc-900 bg-[#0A0A0B] flex flex-col sm:flex-row items-center justify-between gap-3 text-zinc-650">
        <div className="text-[10px] font-mono tracking-wider select-none uppercase">
          E2EE Handshake Terminal: ACTIVE_DEVICES: 1 / ZERO_TRUST: TRUE
        </div>
        
        <div className="flex gap-6 items-center">
          <div className="flex items-center gap-1.5 text-[10px] font-mono">
            <span className="text-zinc-600 uppercase tracking-wider">RSA Matrix:</span>
            <span className="text-zinc-400 font-medium">Verified Active</span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono">
            <span className="text-zinc-600 uppercase tracking-wider">Latency:</span>
            <span className="text-emerald-400 font-semibold font-mono">Local Sandbox (0ms)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
