// src/app/departments/social-media/dashboard/layout.tsx
'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Users, CheckCircle, Heart, UserCog,
  Banknote, FileBarChart, CreditCard, CalendarDays, ClipboardCheck,
  User, LogOut, ArrowLeft, Menu, X, Shield, Sun, Moon,
  ChevronLeft, ExternalLink, Building2, GraduationCap, TrendingUp, Calculator, FileText, Monitor, Camera, Share2, Search
} from 'lucide-react';
import { getDoc, doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';
import StaffNotifications from '@/components/layout/StaffNotifications';
import NotificationRegister from '@/components/hq/NotificationRegister';

type MediaRole = 'admin' | 'staff' | 'manager' | 'superadmin';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: MediaRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '/departments/social-media/dashboard/admin', icon: <LayoutDashboard size={16} />, roles: ['admin', 'manager', 'superadmin'] },
  { label: 'Calendar & Tasks', href: '/departments/social-media/dashboard/admin/calendar', icon: <CalendarDays size={16} />, roles: ['admin', 'staff', 'manager', 'superadmin'] },
  { label: 'Media Library', href: '/departments/social-media/dashboard/admin/media', icon: <Camera size={16} />, roles: ['admin', 'staff', 'manager', 'superadmin'] },
  { label: 'Staff Management', href: '/departments/social-media/dashboard/admin/staff', icon: <Users size={16} />, roles: ['admin', 'manager', 'superadmin'] },
  { label: 'Campaigns', href: '/departments/social-media/dashboard/admin/campaigns', icon: <Share2 size={16} />, roles: ['admin', 'manager', 'superadmin'] },
  { label: 'Content Log', href: '/departments/social-media/dashboard/admin/content', icon: <Camera size={16} />, roles: ['admin', 'manager', 'superadmin'] },
  { label: 'My Profile', href: '/departments/social-media/dashboard/profile', icon: <UserCog size={16} />, roles: ['admin', 'staff', 'manager', 'superadmin'] },
];

const ROLE_COLORS: Record<MediaRole, string> = {
  admin: 'bg-indigo-100 text-indigo-700',
  staff: 'bg-blue-100 text-blue-700',
  manager: 'bg-purple-100 text-purple-700',
  superadmin: 'bg-zinc-100 text-zinc-700',
};

const ROLE_LABELS: Record<MediaRole, string> = {
  admin: 'Admin',
  staff: 'Social Media Staff',
  manager: 'Media Manager',
  superadmin: 'HQ Admin',
};

const DEPT_INFO: Record<string, { label: string; adminUrl: string; color: string; icon: React.ReactNode }> = {
  rehab:        { label: 'Rehab',      adminUrl: '/departments/rehab/dashboard/admin',       color: 'text-rose-500',   icon: <Heart size={16} /> },
  hospital:     { label: 'Hospital',   adminUrl: '/departments/hospital/dashboard/admin',    color: 'text-blue-500',   icon: <Building2 size={16} /> },
  spims:        { label: 'SPIMS',      adminUrl: '/departments/spims/dashboard/admin',       color: 'text-teal-500',   icon: <GraduationCap size={16} /> },
  it:           { label: 'IT Dept',    adminUrl: '/departments/it/dashboard/admin',          color: 'text-indigo-500', icon: <Monitor size={16} /> },
  sukoon:       { label: 'Sukoon',     adminUrl: '/departments/sukoon/dashboard/admin',      color: 'text-purple-500', icon: <Heart size={16} /> },
  welfare:      { label: 'Welfare',    adminUrl: '/departments/welfare/dashboard/admin',     color: 'text-amber-500',  icon: <Heart size={16} /> },
  'job-center': { label: 'Job Center', adminUrl: '/departments/job-center/dashboard/admin',  color: 'text-orange-500', icon: <User size={16} /> },
  'social-media': { label: 'Media',    adminUrl: '/departments/social-media/dashboard/admin', color: 'text-indigo-500', icon: <Monitor size={16} /> },
};

const HQ_NAV_ITEMS = [
  { label: 'HQ Overview', href: '/hq/dashboard/superadmin', icon: <LayoutDashboard size={16} /> },
  { label: 'Analytics', href: '/hq/dashboard/superadmin/analytics', icon: <TrendingUp size={16} /> },
  { label: 'Approvals', href: '/hq/dashboard/superadmin/approvals', icon: <CheckCircle size={16} /> },
  { label: 'Finance', href: '/hq/dashboard/superadmin/finance', icon: <TrendingUp size={16} /> },
  { label: 'All Users', href: '/hq/dashboard/superadmin/users', icon: <Users size={16} /> },
  { label: 'Departments', href: '/hq/dashboard/superadmin/departments', icon: <Building2 size={16} /> },
  { label: 'Audit Log', href: '/hq/dashboard/superadmin/audit', icon: <FileText size={16} /> },
];

export default function SocialMediaDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  
  const [isChecking, setIsChecking] = useState(true);
  const [user, setUser] = useState<{
    role: MediaRole;
    displayName: string;
    customId: string;
    uid: string;
  } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isHqAdmin, setIsHqAdmin] = useState(false);
  const [viewMode, setViewMode] = useState<'dept' | 'hq'>('dept');

  const handleSignOut = useCallback(async () => {
    localStorage.removeItem('media_session');
    localStorage.removeItem('media_login_time');
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Error signing out:', err);
    }
    const hqSessionStr = localStorage.getItem('hq_session');
    if (hqSessionStr) {
      try {
        const hqSession = JSON.parse(hqSessionStr);
        if (hqSession?.role === 'superadmin') {
          router.push('/hq/dashboard/superadmin');
          return;
        }
        if (hqSession?.role === 'manager') {
          router.push('/hq/dashboard/manager');
          return;
        }
      } catch (e) {}
    }
    router.push('/departments/social-media/login');
  }, [router]);

  useEffect(() => {
    setMounted(true);
    let session = localStorage.getItem('media_session');
    const hqSessionStr = localStorage.getItem('hq_session');
    
    if (hqSessionStr) {
      try {
        const hqSession = JSON.parse(hqSessionStr);
        if (hqSession?.role === 'superadmin' || hqSession?.role === 'manager') {
          const syncSession = {
            uid: hqSession.uid,
            customId: hqSession.customId || hqSession.email || 'HQ-USER',
            role: hqSession.role,
            displayName: hqSession.displayName || (hqSession.role === 'superadmin' ? 'Superadmin' : 'Manager'),
            loginTime: hqSession.loginTime || Number(localStorage.getItem('hq_login_time')) || Date.now()
          };
          localStorage.setItem('media_session', JSON.stringify(syncSession));
          localStorage.setItem('media_login_time', (syncSession.loginTime).toString());
          session = JSON.stringify(syncSession);
          setIsHqAdmin(true);
        }
      } catch (e) {}
    } else {
      if (session) {
        try {
          const parsed = JSON.parse(session);
          if (parsed.role === 'superadmin' || parsed.role === 'manager') {
            localStorage.removeItem('media_session');
            localStorage.removeItem('media_login_time');
            router.push('/departments/social-media/login');
            return;
          }
        } catch (e) {}
      }
    }

    if (!session) { 
      // check if it's the public media page, if so don't redirect
      if (pathname === '/media') return;
      router.push('/departments/social-media/login'); 
      return; 
    }

    try {
      const parsed = JSON.parse(session);
      setUser(parsed);
      setIsChecking(false);
    } catch (err) {
      handleSignOut();
    }
  }, [router, handleSignOut, pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [sidebarOpen]);

  if (isChecking) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-[#D4A017]/20 rounded-full" />
            <div className="absolute inset-0 border-4 border-[#D4A017] border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-[#D4A017] text-xs font-black uppercase tracking-[0.3em] animate-pulse">Broadcasting Node...</p>
        </div>
      </div>
    );
  }

  const rawRole = (user?.role || '').toLowerCase();
  const isStaff = rawRole === 'staff' || rawRole.includes('staff') || rawRole.includes('contract') || rawRole.includes('internee') || rawRole.includes('uploader');
  const isManager = rawRole === 'manager';
  const isSuperadmin = rawRole === 'superadmin';
  const isAdmin = rawRole === 'admin';
  const displayRole = user?.role || '';

  const navItems = viewMode === 'dept'
    ? NAV_ITEMS.filter(item => {
        if (!user) return false;
        return item.roles.some(r => {
          if (r === 'staff') return isStaff;
          if (r === 'manager') return isManager;
          if (r === 'superadmin') return isSuperadmin;
          if (r === 'admin') return isAdmin;
          return false;
        });
      })
    : HQ_NAV_ITEMS;

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B0B0B] text-white border-r border-white/10">
      {/* Header */}
      <div className="p-6 lg:p-8">
        <Link href="/" className="flex items-center gap-2 text-neutral-300 hover:text-[#D4A017] text-[9px] font-black mb-6 transition-colors group uppercase tracking-[0.2em]">
          <ArrowLeft size={12} className="group-hover:-translate-x-1 transition-transform" />
          Home System
        </Link>

        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-white border-2 border-[#D4A017] p-1 flex items-center justify-center shadow-lg shadow-[#D4A017]/15 flex-shrink-0">
            <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="font-black text-lg leading-tight tracking-tight text-white uppercase">
              {viewMode === 'hq' ? 'HQ Link' : 'Media'}
            </h1>
            <p className="text-[#D4A017] text-[10px] font-bold uppercase tracking-widest mt-0.5">
              {viewMode === 'hq' ? 'Nexus Central' : 'Broadcast Node'}
            </p>
          </div>
        </div>

        {/* Navigation Mode Switcher */}
        {isHqAdmin && (
          <div className="flex p-1.5 bg-white/5 border border-white/10 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => setViewMode('dept')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                viewMode === 'dept' ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm' : 'text-neutral-300 hover:text-white'
              }`}
            >
              DEPT
            </button>
            <button
              type="button"
              onClick={() => setViewMode('hq')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                viewMode === 'hq' ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm' : 'text-neutral-300 hover:text-white'
              }`}
            >
              HQ
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="space-y-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl text-sm transition-all relative group overflow-hidden ${
                  isActive
                    ? 'bg-[#D4A017] text-[#0B0B0B] font-black shadow-lg shadow-[#D4A017]/20'
                    : 'text-neutral-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <div className={`transition-transform duration-300 group-hover:scale-110 ${isActive ? 'text-[#0B0B0B]' : 'text-[#D4A017]'}`}>
                  {item.icon}
                </div>
                <span className="flex-1 font-black uppercase tracking-tight text-[11px]">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User Card */}
      <div className="mt-auto p-6 lg:p-8 space-y-5 border-t border-white/10">
        <div className="flex items-center gap-4 px-2">
          <div className="w-10 h-10 rounded-2xl bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-md flex-shrink-0">
            {user?.displayName?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-black truncate text-white uppercase tracking-tight">{user?.displayName}</p>
            <div className="flex items-center gap-2 mt-1">
               <div className="w-1.5 h-1.5 rounded-full bg-[#D4A017]" />
               <p className="text-[9px] font-bold text-neutral-400 truncate tracking-[0.1em] uppercase">{displayRole} node</p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-3 px-6 py-3.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-[11px] font-black text-rose-300 hover:bg-rose-500 hover:text-white transition-all group cursor-pointer"
        >
          <LogOut size={16} className="group-hover:-translate-x-1 transition-transform" />
          DISCONNECT
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F7F5] text-[#0B0B0B] overflow-x-hidden font-sans">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex flex-col w-72 fixed left-0 top-0 h-screen z-30 print:hidden">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-300 print:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        id="media-mobile-drawer"
        role="dialog"
        aria-modal={sidebarOpen || undefined}
        aria-hidden={!sidebarOpen}
        aria-label="Social Media navigation drawer"
        {...(!sidebarOpen ? ({ inert: '' } as Record<string, string>) : {})}
        className={`fixed left-0 top-0 h-screen w-72 sm:w-80 z-50 lg:hidden print:hidden transform transition-transform duration-300 ease-out ${
          sidebarOpen ? 'translate-x-0 visible shadow-2xl' : '-translate-x-full invisible pointer-events-none shadow-none'
        } bg-[#0B0B0B] border-r border-white/10`}
      >
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:border-[#D4A017] hover:text-[#D4A017] z-50 transition-all cursor-pointer"
        >
          <X size={18} />
        </button>
        <SidebarContent />
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:ml-72 flex flex-col min-h-screen min-w-0 relative overflow-x-hidden print:ml-0 print:min-h-0 print:p-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-[#0B0B0B] border-b border-white/10 px-4 sm:px-6 lg:px-10 py-3.5 lg:py-5 flex items-center justify-between gap-2 text-white print:hidden">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
              aria-controls="media-mobile-drawer"
              className="lg:hidden w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white hover:border-[#D4A017] cursor-pointer flex-shrink-0"
            >
              <Menu size={20} />
            </button>
            <div className="flex flex-col min-w-0">
              <h2 className="text-[11px] sm:text-xs font-black uppercase tracking-[0.25em] sm:tracking-[0.35em] text-[#D4A017] leading-none truncate">Broadcast Grid</h2>
              <p className="hidden sm:block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mt-1.5">Central Media Terminal</p>
            </div>

            <div className="hidden lg:block h-8 w-px bg-white/15" />

            <div className="relative group hidden md:block">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 group-focus-within:text-[#D4A017] transition-colors" />
              <input
                type="text"
                placeholder="Search campaigns & content..."
                className="bg-white/10 border border-white/15 focus:border-[#D4A017] rounded-2xl pl-12 pr-6 py-2.5 text-xs font-medium text-white placeholder:text-neutral-400 w-72 lg:w-80 outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 flex-shrink-0">
             {user?.uid && <StaffNotifications uid={user.uid} dept="social-media" />}

             <div className="hidden lg:block h-8 w-px bg-white/15" />

             <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col items-end">
                   <p className="text-xs font-black uppercase tracking-tight text-white">{user?.displayName}</p>
                   <span className="px-2 py-0.5 rounded-lg bg-[#D4A017] text-[#0B0B0B] text-[9px] font-black uppercase tracking-wider mt-1">
                      {displayRole}
                   </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#D4A017] border border-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-sm">
                   {user?.displayName?.[0]}
                </div>
             </div>
          </div>
        </header>

        {/* Page Content Container */}
        <main className={`flex-1 p-4 sm:p-6 lg:p-10 transition-opacity duration-500 print:p-0 print:m-0 ${mounted ? 'opacity-100' : 'opacity-0'}`}>
          <div className="max-w-7xl mx-auto relative w-full">
            {children}
          </div>
          {user?.uid && <NotificationRegister userId={user.uid} userName={user.displayName} />}
        </main>
      </div>
    </div>
  );
}
