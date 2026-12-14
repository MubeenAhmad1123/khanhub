'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Users, CheckCircle, Heart, UserCog,
  Banknote, User, LogOut, ArrowLeft, Menu, X, 
  Monitor, Bell, Search, GraduationCap, Building2, TrendingUp,
  FileText, Shield, ExternalLink, ChevronLeft, ChevronRight,
  CalendarDays, Laptop, BarChart2
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Spinner } from '@/components/ui';
import { ItRole } from '@/types/it';
import StaffNotifications from '@/components/layout/StaffNotifications';


interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: ItRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview',      href: '/departments/it/dashboard/admin',          icon: <LayoutDashboard size={16}/>, roles: ['admin', 'superadmin'] },
  { label: 'IT Students',   href: '/departments/it/dashboard/admin/students', icon: <GraduationCap size={16}/>,    roles: ['admin', 'superadmin'] },
  { label: 'Clients',       href: '/departments/it/dashboard/admin/clients',  icon: <Building2 size={16}/>,       roles: ['admin', 'superadmin'] },
  { label: 'Staff Team',    href: '/departments/it/dashboard/admin/staff',    icon: <Users size={16}/>,           roles: ['admin', 'superadmin'] },
  { label: 'Finance',       href: '/departments/it/dashboard/admin/finance',  icon: <Banknote size={16}/>,        roles: ['admin', 'superadmin'] },
  { label: 'Reports',       href: '/departments/it/dashboard/admin/reports',  icon: <BarChart2 size={16}/>,       roles: ['admin', 'superadmin'] },
  { label: 'My Attendance', href: '/departments/it/dashboard/staff',          icon: <CalendarDays size={16}/>,    roles: ['staff'] },
  { label: 'Student Portal', href: '/departments/it/dashboard/student',        icon: <Laptop size={16}/>,          roles: ['student'] },
  { label: 'Client Portal',  href: '/departments/it/dashboard/client',         icon: <Monitor size={16}/>,         roles: ['client'] },
  { label: 'My Profile',    href: '/departments/it/dashboard/profile',        icon: <UserCog size={16}/>,         roles: ['admin', 'staff', 'student', 'client', 'superadmin'] },
];

const ROLE_COLORS: Record<ItRole, string> = {
  admin:      'bg-indigo-100 text-indigo-700',
  staff:      'bg-teal-100 text-teal-700',
  student:    'bg-blue-100 text-blue-700',
  client:     'bg-purple-100 text-purple-700',
  superadmin: 'bg-zinc-100 text-zinc-700',
};

const ROLE_LABELS: Record<ItRole, string> = {
  admin:      'IT Manager',
  staff:      'IT Engineer',
  student:    'IT Intern/Student',
  client:     'Client',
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
  { label: 'Analytics', href: '/hq/dashboard/superadmin/analytics', icon: <BarChart2 size={16} /> },
  { label: 'Approvals', href: '/hq/dashboard/superadmin/approvals', icon: <CheckCircle size={16} /> },
  { label: 'Finance', href: '/hq/dashboard/superadmin/finance', icon: <TrendingUp size={16} /> },
  { label: 'All Users', href: '/hq/dashboard/superadmin/users', icon: <Users size={16} /> },
  { label: 'Audit Log', href: '/hq/dashboard/superadmin/audit', icon: <FileText size={16} /> },
];

export default function ITDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  
  const [isChecking, setIsChecking] = useState(true);
  const [user, setUser] = useState<{ role: ItRole; displayName: string; customId: string; uid: string } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isHqAdmin, setIsHqAdmin] = useState(false);
  const [viewMode, setViewMode] = useState<'dept' | 'hq'>('dept');

  const handleSignOut = useCallback(() => {
    localStorage.removeItem('it_session');
    const hqSessionStr = localStorage.getItem('hq_session');
    if (hqSessionStr) {
      try {
        const hqSession = JSON.parse(hqSessionStr);
        if (hqSession?.role === 'superadmin') {
           router.push('/hq/dashboard/superadmin');
           return;
        }
      } catch(e) {}
    }
    router.push('/departments/it/login');
  }, [router]);

  useEffect(() => {
    setMounted(true);
    let session = localStorage.getItem('it_session');
    const hqSessionStr = localStorage.getItem('hq_session');
    
    if (hqSessionStr) {
      try {
        const hqSession = JSON.parse(hqSessionStr);
        if (hqSession?.role === 'superadmin') {
          const syncSession = {
            uid: hqSession.uid,
            customId: hqSession.customId || hqSession.email || 'HQ-USER',
            role: 'superadmin',
            displayName: hqSession.displayName || 'Superadmin',
          };
          localStorage.setItem('it_session', JSON.stringify(syncSession));
          localStorage.setItem('it_login_time', Date.now().toString());
          session = JSON.stringify(syncSession);
          setIsHqAdmin(true);
        }
      } catch (e) {}
    }

    if (!session) { router.push('/departments/it/login'); return; }

    try {
      const parsed = JSON.parse(session);
      setUser(parsed);
      setIsChecking(false);
    } catch (err) {
      handleSignOut();
    }
  }, [router, handleSignOut]);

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
          <div className="space-y-2 text-center">
            <p className="text-[#D4A017] text-sm font-black uppercase tracking-[0.3em] animate-pulse">Initializing</p>
            <p className="text-neutral-400 text-[10px] font-medium uppercase tracking-widest">IT Node v4.0.2</p>
          </div>
        </div>
      </div>
    );
  }

  const role = user?.role as ItRole;
  const rawRole = (user?.role || '').toLowerCase();
  const isStaff = rawRole === 'staff' || rawRole.includes('staff') || rawRole.includes('contract') || rawRole.includes('internee');
  const isStudent = rawRole === 'student' || rawRole.includes('student') || rawRole.includes('family') || rawRole.includes('patient') || rawRole.includes('seeker') || rawRole.includes('child') || rawRole.includes('client');
  const isSuperadmin = rawRole === 'superadmin';
  const isAdmin = rawRole === 'admin' || rawRole === 'manager';
  const displayRole = user?.role || '';

  const navItems = viewMode === 'dept'
    ? NAV_ITEMS.filter(item => {
        if (!user) return false;
        return item.roles.some(r => {
          const lowerR = r.toLowerCase();
          if (lowerR === 'staff') return isStaff;
          if (lowerR === 'student' || lowerR === 'client') return isStudent;
          if (lowerR === 'superadmin') return isSuperadmin;
          if (lowerR === 'admin') return isAdmin;
          return lowerR === rawRole;
        });
      })
    : HQ_NAV_ITEMS;

  const SidebarContent = () => {
    const [portalOpen, setPortalOpen] = useState(false);

    return (
      <div className="flex flex-col h-full bg-[#0B0B0B] text-white border-r border-white/10">
        {/* Header */}
        <div className="p-6 lg:p-8">
          <Link 
            href={viewMode === 'hq' ? "/hq/dashboard/superadmin" : "/"} 
            className="flex items-center gap-2 text-neutral-300 hover:text-[#D4A017] text-[10px] font-bold mb-6 transition-all group uppercase tracking-widest"
          >
            <div className="w-6 h-6 rounded-full border border-white/15 flex items-center justify-center group-hover:border-[#D4A017] transition-colors">
              <ArrowLeft size={10} className="group-hover:-translate-x-0.5 transition-transform" />
            </div>
            {viewMode === 'hq' ? 'Return to Nexus' : 'Main Hub'}
          </Link>

          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 rounded-2xl bg-white border-2 border-[#D4A017] p-1 flex items-center justify-center shadow-lg shadow-[#D4A017]/15 flex-shrink-0">
              <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
            </div>
            <div>
              <p className="font-black text-lg leading-tight tracking-tight text-white">
                {viewMode === 'hq' ? 'HQ Admin' : 'IT Dept'}
              </p>
              <p className="text-[#D4A017] text-[10px] font-bold uppercase tracking-widest mt-0.5">
                {viewMode === 'hq' ? 'System Core' : 'Network Grid'}
              </p>
            </div>
          </div>

          {/* Jump Portal */}
          {isHqAdmin && (
            <div className="relative mb-6">
              <button
                type="button"
                onClick={() => setPortalOpen(!portalOpen)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl border border-white/15 hover:border-[#D4A017]/60 bg-white/5 hover:bg-white/10 transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <ExternalLink size={14} className="text-[#D4A017] group-hover:rotate-12 transition-transform" />
                  <span className="text-[11px] font-black uppercase tracking-tight text-white">Switch Grid</span>
                </div>
                <ChevronLeft size={14} className={`text-neutral-300 transition-transform duration-300 ${portalOpen ? '-rotate-90' : ''}`} />
              </button>

              {portalOpen && (
                <div className="absolute top-full left-0 right-0 mt-3 z-50 rounded-3xl border border-white/15 bg-[#141414] shadow-2xl p-3 animate-in fade-in slide-in-from-top-2 duration-300 overflow-hidden">
                  <div className="space-y-1.5">
                    {Object.entries(DEPT_INFO).map(([key, info]) => (
                      <Link
                        key={key}
                        href={info.adminUrl}
                        onClick={() => setPortalOpen(false)}
                        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all group ${
                          pathname.includes(key)
                            ? 'bg-[#D4A017] text-[#0B0B0B] font-black shadow-sm'
                            : 'hover:bg-white/10 text-neutral-200 hover:text-white'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                          pathname.includes(key) ? 'bg-[#0B0B0B]/15 text-[#0B0B0B]' : 'bg-white/5 text-[#D4A017]'
                        }`}>
                          {React.cloneElement(info.icon as React.ReactElement, { size: 14, className: 'text-current' })}
                        </div>
                        <span className="text-xs font-black uppercase tracking-tight">{info.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Nav Switcher */}
          {isHqAdmin && (
            <div className="flex p-1.5 bg-white/5 rounded-2xl border border-white/10 mb-6">
              <button
                type="button"
                onClick={() => setViewMode('dept')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  viewMode === 'dept' ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm' : 'text-neutral-300 hover:text-white'
                }`}
              >
                LOCAL
              </button>
              <button
                type="button"
                onClick={() => setViewMode('hq')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  viewMode === 'hq' ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm' : 'text-neutral-300 hover:text-white'
                }`}
              >
                CORE
              </button>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-6 space-y-2 overflow-y-auto custom-scrollbar">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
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

        {/* User & Bottom */}
        <div className="p-6 lg:p-8 space-y-5 border-t border-white/10">
          <div className="flex items-center gap-4 px-2">
            <div className="w-10 h-10 rounded-2xl bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-md flex-shrink-0">
              {user?.displayName?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black truncate text-white uppercase tracking-tight">{user?.displayName}</p>
              <div className="flex items-center gap-2 mt-1">
                 <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                 <p className="text-[9px] font-bold text-neutral-400 truncate tracking-[0.1em] uppercase">{user?.customId}</p>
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
  };

  return (
    <div className="min-h-screen flex bg-[#F7F7F5] text-[#0B0B0B] overflow-x-hidden transition-colors duration-300 font-sans">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex flex-col w-72 fixed left-0 top-0 h-screen z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-300" 
          onClick={() => setSidebarOpen(false)} 
        />
      )}

      <aside
        id="it-mobile-drawer"
        role="dialog"
        aria-modal={sidebarOpen || undefined}
        aria-hidden={!sidebarOpen}
        aria-label="IT portal navigation drawer"
        {...(!sidebarOpen ? ({ inert: '' } as Record<string, string>) : {})}
        className={`fixed left-0 top-0 h-screen w-72 sm:w-80 z-50 lg:hidden transform transition-transform duration-300 ease-out ${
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
      <div className="flex-1 lg:ml-72 flex flex-col min-h-screen min-w-0 relative overflow-x-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-20 bg-[#0B0B0B] border-b border-white/10 px-4 py-3.5 flex items-center justify-between gap-2 text-white">
          <button 
            type="button"
            onClick={() => setSidebarOpen(true)} 
            aria-label="Open navigation menu"
            aria-expanded={sidebarOpen}
            aria-controls="it-mobile-drawer"
            className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white hover:border-[#D4A017] cursor-pointer flex-shrink-0"
          >
            <Menu size={20} />
          </button>
          <div className="flex flex-col items-center min-w-0">
            <span className="font-black text-xs uppercase tracking-[0.2em] text-white truncate">IT Node</span>
            <span className="text-[8px] font-bold text-[#D4A017] uppercase tracking-widest mt-0.5">Khan Hub</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {user?.uid && <StaffNotifications uid={user.uid} dept="it" />}
            <div className="w-9 h-9 rounded-xl bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] text-xs font-black shadow-sm">
              {user?.displayName?.[0]}
            </div>
          </div>
        </header>

        {/* Desktop Header */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-[#0B0B0B] border-b border-white/10 px-10 py-5 items-center justify-between text-white">
          <div className="flex items-center gap-6">
            <div className="flex flex-col">
              <h2 className="text-xs font-black uppercase tracking-[0.35em] text-neutral-400">Khan Hub Network</h2>
              <p className="text-[10px] font-bold text-[#D4A017] uppercase tracking-widest mt-1">IT Department Portal</p>
            </div>
            
            <div className="h-8 w-px bg-white/15" />

            <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 group-focus-within:text-[#D4A017] transition-colors" />
              <input 
                type="text" 
                placeholder="Search resources..." 
                className="bg-white/10 border border-white/15 focus:border-[#D4A017] rounded-2xl pl-12 pr-6 py-2.5 text-xs font-medium text-white placeholder:text-neutral-400 w-80 outline-none transition-all"
              />
            </div>
          </div>
          
          <div className="flex items-center gap-6">
             {user?.uid && <StaffNotifications uid={user.uid} dept="it" />}
             
             <div className="h-8 w-px bg-white/15" />

             <div className="flex items-center gap-4 pl-2">
                <div className="flex flex-col items-end">
                   <p className="text-xs font-black text-white uppercase tracking-tight">{user?.displayName}</p>
                   <span className="px-2 py-0.5 rounded-lg bg-[#D4A017] text-[#0B0B0B] text-[9px] font-black uppercase tracking-wider mt-1">
                       {(role && (ROLE_LABELS as any)[role]) || displayRole || 'Staff'}
                   </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#D4A017] border border-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-sm">
                   {user?.displayName?.[0]}
                </div>
             </div>
          </div>
        </header>

        <main className={`flex-1 p-4 sm:p-6 lg:p-10 transition-opacity duration-500 ${mounted ? 'opacity-100' : 'opacity-0'}`}>
          <div className="max-w-7xl mx-auto relative w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
