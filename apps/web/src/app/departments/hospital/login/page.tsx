'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { loginUniversal } from '@/lib/hq/auth/universalAuth';

export default function HospitalLoginPage() {
  const [customId, setCustomId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const hospitalSessionStr = localStorage.getItem('hospital_session');
    if (hospitalSessionStr) {
      try {
        const hospitalSession = JSON.parse(hospitalSessionStr);
        if (hospitalSession && hospitalSession.role) {
          router.push('/departments/hospital/dashboard');
          return;
        }
      } catch (e) {}
    }

    const hqSessionStr = localStorage.getItem('hq_session');
    if (hqSessionStr) {
      try {
        const hqSession = JSON.parse(hqSessionStr);
        if (hqSession && hqSession.role === 'superadmin') {
          router.push('/departments/hospital/dashboard/admin');
        }
      } catch (e) {}
    }
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await loginUniversal(customId, password, 'hospital');
      
      if (!result.success) {
        setError(result.error || 'Authentication failed.');
        setLoading(false);
        return;
      }

      // If success, loginUniversal will handle redirection via window.location.href
    } catch (err: any) {
      console.error('[Hospital Login] Error:', err);
      setError('System authentication error. Try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(212,160,23,0.16),transparent_60%)]" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-lg bg-white p-6 sm:p-10 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl border-2 border-[#D4A017]/50 flex flex-col gap-7 sm:gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-white border-2 border-[#D4A017] p-1.5 mx-auto mb-4 shadow-md flex items-center justify-center">
            <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#0B0B0B] tracking-tight mb-2">Hospital Portal</h1>
          <p className="text-[#8A6508] font-black uppercase text-xs tracking-[0.3em]">Access Authentication</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 px-5 py-3.5 rounded-2xl text-sm font-bold border border-red-200 text-center animate-shake">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="hospital-custom-id" className="text-[10px] font-black text-neutral-600 uppercase tracking-widest ml-2">User Identity</label>
            <input 
              id="hospital-custom-id"
              type="text" 
              placeholder="e.g. HOS-ADM-001"
              required
              className="bg-neutral-100 border border-neutral-300 focus:border-[#0B0B0B] rounded-2xl px-6 py-4 text-[#0B0B0B] font-bold focus:ring-2 focus:ring-[#D4A017]/40 outline-none transition-all placeholder:text-neutral-500"
              value={customId}
              onChange={(e) => setCustomId(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="hospital-password" className="text-[10px] font-black text-neutral-600 uppercase tracking-widest ml-2">Secret Password</label>
            <input
              id="hospital-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="bg-neutral-100 border border-neutral-300 focus:border-[#0B0B0B] rounded-2xl px-6 py-4 text-[#0B0B0B] font-bold focus:ring-2 focus:ring-[#D4A017]/40 outline-none transition-all placeholder:text-neutral-500"
            />
          </div>

          <button 
            type="submit"
            disabled={loading}
            className="mt-2 bg-[#D4A017] hover:bg-[#B88912] text-[#0B0B0B] rounded-2xl py-4 font-black text-base sm:text-lg shadow-lg shadow-[#D4A017]/20 hover:scale-[1.01] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Authenticating...' : 'Enter Dashboard'}
          </button>
        </form>

        <p className="text-center text-neutral-600 text-xs font-bold uppercase tracking-widest leading-relaxed">
          Authorized personnel only.<br />Contact system administrator for access.
        </p>
      </div>
    </div>
  );
}
