'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { loginUniversal } from '@/lib/hq/auth/universalAuth';
import { Eye, EyeOff, Lock, User, Terminal, Sparkles } from 'lucide-react';

export default function SocialMediaLoginPage() {
  const [customId, setCustomId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const hqSessionStr = localStorage.getItem('hq_session');
    if (hqSessionStr) {
      try {
        const hqSession = JSON.parse(hqSessionStr);
        if (hqSession && (hqSession.role === 'superadmin' || hqSession.role === 'manager')) {
          router.push('/departments/social-media/dashboard/admin');
        }
      } catch (e) {}
    }
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await loginUniversal(customId, password);
      if (!result.success) {
        setError(result.error || 'Identity verification failed.');
        setLoading(false);
        return;
      }
      // Redirection to dashboard handled by loginUniversal
    } catch (err: any) {
      console.error('[Media Login] Error:', err);
      setError('System authentication error. Try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-[#0B0B0B] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(212,160,23,0.16),transparent_60%)]" aria-hidden="true" />

      <div className="w-full max-w-lg bg-white p-6 sm:p-10 rounded-[2rem] sm:rounded-[2.5rem] border-2 border-[#D4A017]/50 shadow-2xl flex flex-col gap-7 sm:gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">
        
        {/* Top Logo Section */}
        <div className="text-center relative">
          <div className="w-16 h-16 bg-white border-2 border-[#D4A017] p-1.5 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-md">
            <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#0B0B0B] tracking-tight uppercase">Media Gateway</h1>
          <p className="text-[#8A6508] font-black uppercase text-[10px] tracking-[0.35em] mt-2 flex items-center justify-center gap-1.5">
            <Sparkles size={11} className="animate-pulse" aria-hidden="true" />
            Access Authentication
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 px-5 py-3.5 rounded-2xl text-sm font-bold border border-red-200 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          
          {/* Identity ID */}
          <div className="flex flex-col gap-2">
            <label htmlFor="media-custom-id" className="text-[10px] font-black text-neutral-600 uppercase tracking-widest ml-2">User Credentials ID</label>
            <div className="relative">
              <input 
                id="media-custom-id"
                type="text" 
                placeholder="e.g. MEDIA-ADM-001"
                required
                className="w-full bg-neutral-100 border border-neutral-300 focus:border-[#0B0B0B] focus:ring-2 focus:ring-[#D4A017]/40 rounded-2xl px-6 py-4 pl-14 text-[#0B0B0B] font-bold outline-none transition-all placeholder:text-neutral-500 text-sm"
                value={customId}
                onChange={(e) => setCustomId(e.target.value)}
              />
              <User size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
            </div>
          </div>

          {/* Password */}
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-neutral-600 uppercase tracking-widest ml-2">Secret Security Key</label>
            <div className="relative">
              <EyePasswordInput
                value={password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                required
                className="w-full bg-neutral-100 border border-neutral-300 focus:border-[#0B0B0B] focus:ring-2 focus:ring-[#D4A017]/40 rounded-2xl px-6 py-4 pl-14 pr-14 text-[#0B0B0B] font-bold outline-none transition-all placeholder:text-neutral-500 text-sm"
              />
              <Lock size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
            </div>
          </div>

          {/* Authenticate Button */}
          <button 
            type="submit"
            disabled={loading}
            className="mt-2 w-full bg-[#D4A017] hover:bg-[#B88912] text-[#0B0B0B] rounded-2xl py-4 font-black text-base shadow-lg shadow-[#D4A017]/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Verifying Credentials...' : 'Authenticate & Enter'}
          </button>
        </form>

        <p className="text-center text-neutral-600 text-xs font-bold uppercase tracking-widest leading-relaxed">
          Authorized personnel only.<br />
          Contact system administrator for access.
        </p>
      </div>

      <style jsx global>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-in-from-bottom-8 { from { transform: translateY(2rem); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .animate-in { animation: fade-in 0.6s ease-out, slide-in-from-bottom-8 0.6s ease-out; }
      `}</style>
    </div>
  );
}

// Local, self-contained interactive eye-password input to prevent module lookup errors
function EyePasswordInput({ value, onChange, placeholder = '••••••••••••', required = true, className = '' }: any) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative w-full">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className={className}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-[#0B0B0B] transition-colors cursor-pointer"
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
