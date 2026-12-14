// d:\Khan Hub\apps\web\src\app\departments\job-center\dashboard\layout.tsx
'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Users, CheckCircle, Heart, UserCog,
  Banknote, FileBarChart, CreditCard, CalendarDays,
  User, LogOut, ArrowLeft, Menu, X, Shield, Sun, Moon,
  ChevronLeft, ExternalLink, Building2, GraduationCap, TrendingUp, Calculator, FileText, BarChart2, Briefcase, Search
} from 'lucide-react';
import { getDoc, doc, onSnapshot, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { JobCenterRole } from '@/types/job-center';
import StaffNotifications from '@/components/layout/StaffNotifications';


interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: JobCenterRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview',      href: '/departments/job-center/dashboard/admin',          icon: <LayoutDashboard size={16}/>, roles: ['admin', 'superadmin'] },
  { label: 'Seekers',       href: '/departments/job-center/dashboard/admin/seekers',  icon: <User size={16}/>,            roles: ['admin', 'superadmin'] },
  { label: 'Employers',     href: '/departments/job-center/dashboard/admin/employers',icon: <Building2 size={16}/>,       roles: ['admin', 'superadmin'] },
  { label: 'Finance',       href: '/departments/job-center/dashboard/admin/finance',  icon: <Banknote size={16}/>,        roles: ['admin', 'superadmin'] },
  { label: 'Analytics',     href: '/departments/job-center/dashboard/superadmin/analytics', icon: <TrendingUp size={16}/>, roles: ['superadmin'] },
  { label: 'My Attendance', href: '/departments/job-center/dashboard/staff',          icon: <CalendarDays size={16}/>,    roles: ['staff'] },
  { label: 'My Profile',    href: '/departments/job-center/dashboard/profile',        icon: <UserCog size={16}/>,         roles: ['admin', 'staff', 'superadmin'] },
];

const ROLE_COLORS: Record<string, string> = {
  admin:      'bg-blue-100 text-blue-700',
  staff:      'bg-teal-100 text-teal-700',
  superadmin: 'bg-purple-100 text-purple-700',
  manager:    'bg-indigo-100 text-indigo-700',
  seeker:     'bg-green-100 text-green-700',
};

const ROLE_LABELS: Record<string, string> = {
  admin:      'Admin',
  staff:      'Staff',
  superadmin: 'HQ Admin',
  manager:    'Manager',
  seeker:     'Seeker',
};

const DEPT_INFO: Record<string, { label: string; adminUrl: string; color: string; icon: React.ReactNode }> = {
  'job-center': { label: 'Job Center', adminUrl: '/departments/job-center/dashboard/admin', color: 'text-orange-500', icon: <Briefcase size={16} /> },
  hq:           { label: 'HQ',         adminUrl: '/hq/dashboard/superadmin',                  color: 'text-indigo-500', icon: <Users size={16} /> },
};

const HQ_NAV_ITEMS = [
  { label: 'HQ Overview', href: '/hq/dashboard/superadmin', icon: <LayoutDashboard size={16} /> },
  { label: 'Analytics', href: '/hq/dashboard/superadmin/analytics', icon: <BarChart2 size={16} /> },
  { label: 'Approvals', href: '/hq/dashboard/superadmin/approvals', icon: <CheckCircle size={16} /> },
  { label: 'Finance', href: '/hq/dashboard/superadmin/finance', icon: <TrendingUp size={16} /> },
  { label: 'All Users', href: '/hq/dashboard/superadmin/users', icon: <Users size={16} /> },
  { label: 'Departments', href: '/hq/dashboard/superadmin/departments', icon: <Building2 size={16} /> },
  { label: 'Audit Log', href: '/hq/dashboard/superadmin/audit', icon: <FileText size={16} /> },
  { label: 'Reconciliation', href: '/hq/dashboard/superadmin/reconciliation', icon: <Calculator size={16} /> },
];

export default function JobCenterDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  
  const [isChecking, setIsChecking] = useState(true);
  const [user, setUser] = useState<{ role: JobCenterRole; displayName: string; customId: string; uid: string; seekerId?: string } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isHqAdmin, setIsHqAdmin] = useState(false);
  const [viewMode, setViewMode] = useState<'dept' | 'hq'>('dept');

  const handleSignOut = useCallback(() => {
    localStorage.removeItem('jobcenter_session');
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
    router.push('/departments/job-center/login');
  }, [router]);

  useEffect(() => {
    setMounted(true);

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      let session = localStorage.getItem('jobcenter_session');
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
            localStorage.setItem('jobcenter_session', JSON.stringify(syncSession));
            localStorage.setItem('jobcenter_login_time', Date.now().toString());
            session = JSON.stringify(syncSession);
            setIsHqAdmin(true);
          }
        } catch (e) {}
      }

      if (!session) { 
        router.push('/departments/job-center/login'); 
        return; 
      }

      try {
        const parsed = JSON.parse(session);
        if (!parsed.uid || !parsed.role) throw new Error('Invalid session');
        setUser(parsed);
        setIsChecking(false);
      } catch (err) {
        handleSignOut();
      }
    });

    return () => unsubscribeAuth();
  }, [router, handleSignOut]);

  useEffect(() => {
    if (!user || !user.uid) return;
    if (user.role === 'superadmin') return;

    let unsub: (() => void) | undefined;

    const setupListener = async () => {
      try {
        let finalDocRef = doc(db, 'jobcenter_users', user.uid);
        const snap = await getDoc(finalDocRef);
        
        if (!snap.exists()) {
          const q = query(collection(db, 'jobcenter_staff'), where('loginUserId', '==', user.uid), limit(1));
          const fallbackSnap = await getDocs(q);
          if (!fallbackSnap.empty) {
            finalDocRef = doc(db, 'jobcenter_staff', fallbackSnap.docs[0].id);
          } else {
            console.warn('[JobCenterLayout] No profile document found in jobcenter_users or jobcenter_staff');
            handleSignOut();
            return;
          }
        }

        unsub = onSnapshot(finalDocRef, (snap) => {
          if (!snap.exists()) {
            handleSignOut();
            return;
          }
          const data = snap.data();
          const dbRole = (data?.role || '').toLowerCase();
          const sessionRole = (user?.role || '').toLowerCase();
          const isDbStaff = dbRole === 'staff' || dbRole.includes('staff') || dbRole.includes('contract') || dbRole.includes('internee');
          const isSessionStaff = sessionRole === 'staff' || sessionRole.includes('staff') || sessionRole.includes('contract') || sessionRole.includes('internee');
          
          const rolesMatch = dbRole === sessionRole || (isDbStaff && isSessionStaff);

          if (data?.isActive === false || !rolesMatch) {
            handleSignOut();
            return;
          }
          if (data?.forceLogoutAt) {
            const logoutTime = new Date(data.forceLogoutAt).getTime();
            const loginTimeStr = localStorage.getItem('jobcenter_login_time');
            const loginTime = loginTimeStr ? parseInt(loginTimeStr) : 0;
            if (logoutTime > loginTime) {
              handleSignOut();
            }
          }
        }, (error) => {
          console.error('JobCenter session listener error:', error);
        });
      } catch (err) {
        console.error('Error setting up JobCenter snapshot listener:', err);
      }
    };

    setupListener();

    return () => {
      if (unsub) unsub();
    };
  }, [user, handleSignOut]);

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
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 border-2 border-[#D4A017]/20 rounded-full" />
            <div className="absolute inset-0 border-2 border-[#D4A017] border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-widest text-[#D4A017]">Initializing Grid</p>
        </div>
      </div>
    );
  }

  const role = user?.role as JobCenterRole;
  const rawRole = (user?.role || '').toLowerCase();
  const isStaff = rawRole === 'staff' || rawRole.includes('staff') || rawRole.includes('contract') || rawRole.includes('internee');
  const isSeeker = rawRole === 'seeker' || rawRole.includes('seeker') || rawRole.includes('family') || rawRole.includes('patient') || rawRole.includes('student') || rawRole.includes('child');
  const isSuperadmin = rawRole === 'superadmin';
  const isAdmin = rawRole === 'admin' || rawRole === 'manager';
  const displayRole = user?.role || '';

  const navItems = viewMode === 'dept'
    ? NAV_ITEMS.filter(item => {
        if (!user) return false;
        return item.roles.some(r => {
          const lowerR = r.toLowerCase();
          if (lowerR === 'staff') return isStaff;
          if (lowerR === 'seeker') return isSeeker;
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
        <div className="p-6 lg:p-8 flex-shrink-0">
          <Link
            href={viewMode === 'hq' ? "/hq/dashboard/superadmin" : "/"}
            className="flex items-center gap-2 text-neutral-300 hover:text-[#D4A017] text-[9px] font-black mb-6 transition-colors group uppercase tracking-[0.2em]"
          >
            <ArrowLeft size={12} className="group-hover:-translate-x-1 transition-transform" />
            {viewMode === 'hq' ? 'Back to HQ' : 'Exit Portal'}
          </Link>

          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 rounded-2xl bg-white border-2 border-[#D4A017] p-1 flex items-center justify-center shadow-lg shadow-[#D4A017]/15 flex-shrink-0">
              <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="font-black text-lg leading-tight tracking-tight text-white uppercase">
                {viewMode === 'hq' ? 'HQ Link' : 'Job Center'}
              </h1>
              <p className="text-[#D4A017] text-[10px] font-bold uppercase tracking-widest mt-0.5">
                {viewMode === 'hq' ? 'Nexus Central' : 'Workforce Node'}
              </p>
            </div>
          </div>

          {/* Portal Jumper */}
          {isHqAdmin && (
            <div className="relative mb-6">
              <button
                type="button"
                onClick={() => setPortalOpen(!portalOpen)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-white/5 border border-white/15 hover:border-[#D4A017]/60 hover:bg-white/10 transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <ExternalLink size={16} className="text-[#D4A017]" />
                  <span className="text-[11px] font-black uppercase tracking-tight text-white">Jump Portal</span>
                </div>
                <ChevronLeft size={16} className={`text-neutral-300 transition-transform duration-300 ${portalOpen ? '-rotate-90 text-[#D4A017]' : ''}`} />
              </button>

              {portalOpen && (
                <div className="absolute top-full left-0 right-0 mt-3 z-50 rounded-3xl border border-white/15 bg-[#141414] shadow-2xl p-3 animate-in fade-in zoom-in-95 overflow-hidden">
                  <div className="grid grid-cols-1 gap-1">
                    {Object.entries(DEPT_INFO).map(([key, info]) => (
                      <Link
                        key={key}
                        href={info.adminUrl}
                        onClick={() => setPortalOpen(false)}
                        className={`flex items-center gap-4 px-4 py-3 rounded-xl transition-all group ${
                          pathname.includes(key)
                            ? 'bg-[#D4A017] text-[#0B0B0B] font-black'
                            : 'hover:bg-white/10 text-neutral-200 hover:text-white'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                          pathname.includes(key) ? 'bg-[#0B0B0B]/15 text-[#0B0B0B]' : 'bg-white/5 text-[#D4A017]'
                        }`}>
                          {React.cloneElement(info.icon as React.ReactElement, { size: 14, className: 'text-current' })}
                        </div>
                        <span className="text-[11px] font-black uppercase tracking-tight">{info.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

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
                DEPARTMENT
              </button>
              <button
                type="button"
                onClick={() => setViewMode('hq')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  viewMode === 'hq' ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm' : 'text-neutral-300 hover:text-white'
                }`}
              >
                HEADQUARTERS
              </button>
            </div>
          )}
        </div>

        {/* Navigation Links */}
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

        {/* Footer User Section */}
        <div className="p-6 lg:p-8 space-y-5 flex-shrink-0 border-t border-white/10">
          <div className="flex items-center gap-4 px-2">
            <div className="w-10 h-10 rounded-2xl bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-md flex-shrink-0">
              {user?.displayName?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black truncate text-white uppercase tracking-tight">{user?.displayName}</p>
              <div className="flex items-center gap-2 mt-1">
                 <div className="w-1.5 h-1.5 rounded-full bg-[#D4A017]" />
                 <p className="text-[9px] font-bold text-neutral-400 truncate tracking-[0.1em] uppercase">{role} node</p>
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

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-300"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        id="jobcenter-mobile-drawer"
        role="dialog"
        aria-modal={sidebarOpen || undefined}
        aria-hidden={!sidebarOpen}
        aria-label="Job Center navigation drawer"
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
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-[#0B0B0B] border-b border-white/10 px-4 sm:px-6 lg:px-10 py-3.5 lg:py-5 flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
              aria-controls="jobcenter-mobile-drawer"
              className="lg:hidden w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white hover:border-[#D4A017] cursor-pointer flex-shrink-0"
            >
              <Menu size={20} />
            </button>
            <div className="flex flex-col min-w-0">
              <h2 className="text-[11px] sm:text-xs font-black uppercase tracking-[0.25em] sm:tracking-[0.35em] text-[#D4A017] leading-none truncate">Workforce Hub</h2>
              <p className="hidden sm:block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mt-1.5">Central Job Terminal</p>
            </div>

            <div className="hidden lg:block h-8 w-px bg-white/15" />

            <div className="relative group hidden md:block">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 group-focus-within:text-[#D4A017] transition-colors" />
              <input
                type="text"
                placeholder="Search workforce data..."
                className="bg-white/10 border border-white/15 focus:border-[#D4A017] rounded-2xl pl-12 pr-6 py-2.5 text-xs font-medium text-white placeholder:text-neutral-400 w-72 lg:w-80 outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 flex-shrink-0">
             {user?.uid && <StaffNotifications uid={user.uid} dept="job-center" />}

             <div className="hidden lg:block h-8 w-px bg-white/15" />

             <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col items-end">
                   <p className="text-xs font-black text-white uppercase tracking-tight">{user?.displayName}</p>
                   <span className="px-2 py-0.5 rounded-lg bg-[#D4A017] text-[#0B0B0B] text-[9px] font-black uppercase tracking-wider mt-1">
                      {role}
                   </span>
                </div>
                 <div className="w-10 h-10 rounded-xl bg-[#D4A017] border border-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-sm">
                   {user?.displayName?.[0]}
                </div>
             </div>
          </div>
        </header>

        {/* Page Content Container */}
        <main className={`flex-1 p-4 sm:p-6 lg:p-10 transition-opacity duration-500 ${mounted ? 'opacity-100' : 'opacity-0'}`}>
          <div className="max-w-7xl mx-auto relative w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

