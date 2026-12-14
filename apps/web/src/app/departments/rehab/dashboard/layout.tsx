// src/app/departments/rehab/dashboard/layout.tsx
'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft, ChevronRight, ExternalLink, Building2, GraduationCap, TrendingUp, Calculator, FileText, BarChart2, PhoneCall,
  LayoutDashboard, Heart, CalendarDays, User, UserCog, Shield, ArrowLeft, LogOut, Menu, X, CheckCircle, Users
} from 'lucide-react';
import { getDoc, doc, onSnapshot, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import StaffNotifications from '@/components/layout/StaffNotifications';


type RehabRole = 'admin' | 'staff' | 'family' | 'superadmin';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: RehabRole[];
}
const NAV_ITEMS: NavItem[] = [
  { label: 'Overview',      href: '/departments/rehab/dashboard/admin',          icon: <LayoutDashboard size={16}/>, roles: ['admin', 'superadmin'] },
  { label: 'Leads & CRM',   href: '/departments/rehab/dashboard/admin/leads',    icon: <PhoneCall size={16}/>,       roles: ['admin', 'superadmin'] },
  { label: 'Patients',      href: '/departments/rehab/dashboard/admin/patients', icon: <Heart size={16}/>,           roles: ['admin', 'superadmin'] },
  { label: 'Reports',       href: '/departments/rehab/dashboard/admin/reports',  icon: <BarChart2 size={16}/>,       roles: ['admin'] },
  { label: 'Reports',       href: '/departments/rehab/dashboard/superadmin/reports', icon: <BarChart2 size={16}/>, roles: ['superadmin'] },
  { label: 'Payroll & Fines', href: '/departments/rehab/dashboard/superadmin/payroll', icon: <Calculator size={16}/>, roles: ['superadmin'] },
  { label: 'Analytics',     href: '/departments/rehab/dashboard/superadmin/analytics', icon: <TrendingUp size={16}/>, roles: ['superadmin'] },
  { label: 'Dues Adjustment', href: '/departments/rehab/dashboard/superadmin/dues', icon: <Calculator size={16}/>, roles: ['superadmin'] },
  { label: 'My Attendance', href: '/departments/rehab/dashboard/staff',          icon: <CalendarDays size={16}/>,    roles: ['staff'] },
  { label: 'My Patient',    href: '/departments/rehab/dashboard/family',         icon: <User size={16}/>,            roles: ['family'] },
  { label: 'My Profile',    href: '/departments/rehab/dashboard/profile',        icon: <UserCog size={16}/>,         roles: ['admin', 'staff', 'family', 'superadmin'] },
];

const ROLE_COLORS: Record<RehabRole, string> = {
  admin:      'bg-blue-100 text-blue-700',
  staff:      'bg-teal-100 text-teal-700',
  family:     'bg-green-100 text-green-700',
  superadmin: 'bg-purple-100 text-purple-700',
};

const ROLE_LABELS: Record<RehabRole, string> = {
  admin:      'Admin',
  staff:      'Staff',
  family:     'Family',
  superadmin: 'HQ Admin',
};

const DEPT_INFO: Record<string, { label: string; adminUrl: string; color: string; icon: React.ReactNode }> = {
  rehab:        { label: 'Rehab',      adminUrl: '/departments/rehab/dashboard/admin',       color: 'text-rose-500',   icon: <Heart size={16} /> },
  hospital:     { label: 'Hospital',   adminUrl: '/departments/hospital/dashboard/admin',    color: 'text-blue-500',   icon: <Building2 size={16} /> },
  spims:        { label: 'SPIMS',      adminUrl: '/departments/spims/dashboard/admin',       color: 'text-teal-500',   icon: <GraduationCap size={16} /> },
  sukoon:       { label: 'Sukoon',     adminUrl: '/departments/sukoon/dashboard/admin',      color: 'text-purple-500', icon: <Heart size={16} /> },
  welfare:      { label: 'Welfare',    adminUrl: '/departments/welfare/dashboard/admin',     color: 'text-amber-500',  icon: <Heart size={16} /> },
  'job-center': { label: 'Job Center', adminUrl: '/departments/job-center/dashboard/admin',  color: 'text-orange-500', icon: <User size={16} /> },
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

export default function RehabDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  
  const [isChecking, setIsChecking] = useState(true);
  const [user, setUser] = useState<{ role: RehabRole; displayName: string; customId: string; uid: string; patientId?: string } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isHqAdmin, setIsHqAdmin] = useState(false);
  const [viewMode, setViewMode] = useState<'dept' | 'hq'>('dept');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleSignOut = useCallback(() => {
    console.log('[RehabLayout] Signing out and clearing session');
    localStorage.removeItem('rehab_session');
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
    router.push('/departments/rehab/login');
  }, [router]);

  useEffect(() => {
    setMounted(true);

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (!firebaseUser) {
        console.warn('[RehabLayout] No authenticated Firebase user, redirecting to login');
        handleSignOut();
        return;
      }
      let session = localStorage.getItem('rehab_session');
      const hqSessionStr = localStorage.getItem('hq_session');
      
      if (hqSessionStr) {
        try {
          const hqSession = JSON.parse(hqSessionStr);
          // Only sync HQ superadmin session if the Firebase Auth user IS the HQ superadmin.
          // This prevents the manager's stored hq_session from overwriting a rehab staff member's
          // freshly-set rehab_session when the manager tests staff login on the same browser.
          const firebaseUidMatchesHq = firebaseUser && firebaseUser.uid === hqSession.uid;
          if (hqSession?.role === 'superadmin' && firebaseUidMatchesHq) {
            console.log('[RehabLayout] Detected HQ Superadmin session, syncing to rehab...');
            const syncSession = {
              uid: hqSession.uid,
              customId: hqSession.customId || hqSession.email || 'HQ-USER',
              role: 'superadmin',
              displayName: hqSession.displayName || 'Superadmin',
            };
            localStorage.setItem('rehab_session', JSON.stringify(syncSession));
            localStorage.setItem('rehab_login_time', Date.now().toString());
            session = JSON.stringify(syncSession);
            setIsHqAdmin(true);
          }
        } catch (e) {}
      }

      if (!session) { 
        console.warn('[RehabLayout] No rehab_session found, redirecting to login');
        router.push('/departments/rehab/login'); 
        return; 
      }

      try {
        const parsed = JSON.parse(session);
        if (!parsed.uid || !parsed.role) {
          throw new Error('Invalid session');
        }
        setUser(parsed);
        setIsChecking(false);
      } catch (err) {
        console.error('[RehabLayout] Session parse failed:', err);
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
        let finalDocRef = doc(db, 'rehab_users', user.uid);
        const snap = await getDoc(finalDocRef);
        
        if (!snap.exists()) {
          const q = query(collection(db, 'rehab_staff'), where('loginUserId', '==', user.uid), limit(1));
          const fallbackSnap = await getDocs(q);
          if (!fallbackSnap.empty) {
            finalDocRef = doc(db, 'rehab_staff', fallbackSnap.docs[0].id);
          } else {
            console.warn('[RehabLayout] No profile document found in rehab_users or rehab_staff');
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

          // Normalize: worker / receptionist / contract* / internee* → 'staff'
          // so that DB and session roles always match even if one side normalizes
          const normalizeToStaff = (r: string) =>
            r === 'staff' || r === 'worker' || r === 'receptionist' ||
            r.includes('staff') || r.includes('contract') || r.includes('internee');

          const isDbStaff = normalizeToStaff(dbRole);
          const isSessionStaff = normalizeToStaff(sessionRole);
          
          const rolesMatch = dbRole === sessionRole || (isDbStaff && isSessionStaff);

          if (data?.isActive === false || !rolesMatch) {
            console.warn('[RehabLayout] Session validation failed. Active status or role mismatch:', { dbRole, sessionRole });
            handleSignOut();
            return;
          }
          if (data?.forceLogoutAt) {
            const logoutTime = new Date(data.forceLogoutAt).getTime();
            const loginTimeStr = localStorage.getItem('rehab_login_time');
            const loginTime = loginTimeStr ? parseInt(loginTimeStr) : 0;
            if (logoutTime > loginTime) {
              handleSignOut();
            }
          }
        }, (error) => {
          console.error('Rehab session listener error:', error);
        });
      } catch (err) {
        console.error('Error setting up snapshot listener:', err);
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
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-[#D4A017]/20 rounded-full" />
            <div className="absolute inset-0 border-4 border-[#D4A017] border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="space-y-2 text-center">
            <p className="text-[#D4A017] text-sm font-black uppercase tracking-[0.3em] animate-pulse">Initializing</p>
            <p className="text-neutral-400 text-[10px] font-medium uppercase tracking-widest">Rehab Protocol v3.0</p>
          </div>
        </div>
      </div>
    );
  }

  const role = user?.role as RehabRole;
  const rawRole = (user?.role || '').toLowerCase();
  const isStaff = rawRole === 'staff' || rawRole === 'worker' || rawRole === 'receptionist' || rawRole.includes('staff') || rawRole.includes('contract') || rawRole.includes('internee');
  const isFamily = rawRole === 'family' || rawRole.includes('family') || rawRole.includes('patient') || rawRole.includes('student') || rawRole.includes('seeker') || rawRole.includes('child');
  const isSuperadmin = rawRole === 'superadmin';
  const isAdmin = rawRole === 'admin' || rawRole === 'manager';
  const displayRole = user?.role || '';

  const navItems = viewMode === 'dept'
    ? NAV_ITEMS.filter(item => {
        if (!user) return false;
        return item.roles.some(r => {
          const lowerR = r.toLowerCase();
          if (lowerR === 'staff') return isStaff;
          if (lowerR === 'family') return isFamily;
          if (lowerR === 'superadmin') return isSuperadmin;
          if (lowerR === 'admin') return isAdmin;
          return lowerR === rawRole;
        });
      })
    : HQ_NAV_ITEMS;

  const SidebarContent = ({ collapsed }: { collapsed?: boolean }) => {
    const [portalOpen, setPortalOpen] = useState(false);

    return (
      <div className="flex flex-col h-full bg-[#0B0B0B] text-white border-r border-white/10">
        {/* Header */}
        <div className="p-6 lg:p-8">
          <Link 
            href={viewMode === 'hq' ? "/hq/dashboard/superadmin" : "/"} 
            className="flex items-center gap-2 text-neutral-300 hover:text-[#D4A017] text-[10px] font-bold mb-6 transition-all group uppercase tracking-widest"
          >
            <div className="w-6 h-6 rounded-full border border-white/15 flex items-center justify-center group-hover:border-[#D4A017] transition-colors bg-white/5">
              <ArrowLeft size={10} className="group-hover:-translate-x-0.5 transition-transform" />
            </div>
            {!collapsed && (viewMode === 'hq' ? 'Return to Nexus' : 'Main Hub')}
          </Link>

          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 flex-shrink-0 rounded-2xl bg-white border-2 border-[#D4A017] p-1 flex items-center justify-center shadow-lg shadow-[#D4A017]/15">
              <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-black text-xl leading-tight tracking-tight text-white truncate">
                  {viewMode === 'hq' ? 'HQ Admin' : 'Rehab'}
                </p>
                <p className="text-[#D4A017] text-[10px] font-black uppercase tracking-[0.2em] mt-0.5 truncate">
                  {viewMode === 'hq' ? 'System Core' : 'Care Grid'}
                </p>
              </div>
            )}
          </div>

          {/* Jump Portal */}
          {isHqAdmin && !collapsed && (
            <div className="relative mb-5">
              <button
                type="button"
                onClick={() => setPortalOpen(!portalOpen)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border border-white/15 hover:border-[#D4A017]/60 bg-white/5 hover:bg-white/10 transition-all group shadow-sm cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center">
                    <ExternalLink size={14} className="text-[#D4A017] group-hover:rotate-12 transition-transform" />
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-tight text-white">Switch Grid</span>
                </div>
                <ChevronLeft size={14} className={`text-neutral-300 transition-transform duration-300 ${portalOpen ? '-rotate-90' : ''}`} />
              </button>

              {portalOpen && (
                <div className="absolute top-full left-0 right-0 mt-3 z-50 rounded-3xl border border-white/15 bg-[#141414] shadow-2xl p-3 animate-in fade-in slide-in-from-top-2 duration-300">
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
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                          pathname.includes(key) ? 'bg-[#0B0B0B]/15 text-[#0B0B0B]' : 'bg-white/5 text-[#D4A017]'
                        }`}>
                          {React.cloneElement(info.icon as React.ReactElement, { size: 14, className: 'text-current' })}
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest">{info.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Nav Switcher */}
          {isHqAdmin && !collapsed && (
            <div className="flex p-1.5 bg-white/5 rounded-2xl border border-white/10 mb-6">
              <button
                type="button"
                onClick={() => setViewMode('dept')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  viewMode === 'dept' ? 'bg-[#D4A017] shadow-sm text-[#0B0B0B]' : 'text-neutral-300 hover:text-white'
                }`}
              >
                LOCAL
              </button>
              <button
                type="button"
                onClick={() => setViewMode('hq')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  viewMode === 'hq' ? 'bg-[#D4A017] shadow-sm text-[#0B0B0B]' : 'text-neutral-300 hover:text-white'
                }`}
              >
                CORE
              </button>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 lg:px-6 space-y-2 overflow-y-auto custom-scrollbar">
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
                <div className={`transition-all duration-300 group-hover:scale-110 flex-shrink-0 ${isActive ? 'text-[#0B0B0B]' : 'text-[#D4A017]'}`}>
                  {item.icon}
                </div>
                {!collapsed && <span className="flex-1 font-black uppercase tracking-[0.1em] text-[11px] truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User & Bottom */}
        <div className="p-6 lg:p-8 space-y-5 border-t border-white/10">
          {!collapsed && (
            <div className="flex items-center gap-4 px-3 py-3.5 rounded-2xl bg-white/5 border border-white/10">
              <div className="w-10 h-10 flex-shrink-0 rounded-xl bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-sm">
                {user?.displayName?.[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black truncate text-white uppercase tracking-tight">{user?.displayName}</p>
                <div className="flex items-center gap-2 mt-1">
                   <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                   <p className="text-[9px] font-bold text-neutral-400 truncate tracking-[0.15em] uppercase">{user?.customId}</p>
                </div>
              </div>
            </div>
          )}

          <button 
            type="button"
            onClick={handleSignOut} 
            className={`w-full flex items-center justify-center gap-3 px-6 py-3.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-[11px] font-black text-rose-300 hover:bg-rose-500 hover:text-white transition-all duration-300 group cursor-pointer ${collapsed ? 'px-0' : ''}`}
            title="Disconnect"
            aria-label="Disconnect"
          >
            <LogOut size={16} className="group-hover:-translate-x-1 transition-transform flex-shrink-0" />
            {!collapsed && 'DISCONNECT'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F7F7F5] text-[#0B0B0B] overflow-x-hidden transition-colors duration-300 font-sans">
      {/* Sidebar Desktop */}
      <aside className={`hidden lg:flex flex-col fixed left-0 top-0 h-screen z-30 transition-all duration-300 ${isCollapsed ? 'w-24' : 'w-72'}`}>
        <SidebarContent collapsed={isCollapsed} />
        <button 
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-24 w-6 h-6 bg-[#D4A017] border border-[#0B0B0B] rounded-full flex items-center justify-center text-[#0B0B0B] shadow-sm z-50 hover:bg-[#B88912] transition-transform cursor-pointer"
        >
          {isCollapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
        </button>
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-300" 
          onClick={() => setSidebarOpen(false)} 
        />
      )}

      <aside
        id="rehab-mobile-drawer"
        role="dialog"
        aria-modal={sidebarOpen || undefined}
        aria-hidden={!sidebarOpen}
        aria-label="Rehab navigation drawer"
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
      <div className={`flex-1 flex flex-col min-h-screen min-w-0 relative transition-all duration-300 overflow-x-hidden ${isCollapsed ? 'lg:ml-24' : 'lg:ml-72'}`}>
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-20 bg-[#0B0B0B] border-b border-white/10 px-4 py-3.5 flex items-center justify-between gap-2 text-white">
          <button 
            type="button"
            onClick={() => setSidebarOpen(true)} 
            aria-label="Open navigation menu"
            aria-expanded={sidebarOpen}
            aria-controls="rehab-mobile-drawer"
            className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white hover:border-[#D4A017] cursor-pointer flex-shrink-0"
          >
            <Menu size={20} />
          </button>
          <div className="flex flex-col items-center min-w-0">
            <span className="font-black text-[11px] uppercase tracking-[0.25em] text-white truncate">Rehab Grid</span>
            <span className="text-[8px] font-black text-[#D4A017] uppercase tracking-widest mt-0.5">Khan Hub</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {user?.uid && <StaffNotifications uid={user.uid} dept="rehab" />}
            <div className="w-9 h-9 rounded-xl bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] text-xs font-black shadow-sm">
              {user?.displayName?.[0]}
            </div>
          </div>
        </header>

        {/* Desktop Header */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-[#0B0B0B] border-b border-white/10 px-10 py-5 items-center justify-between text-white">
          <div className="flex flex-col">
            <h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-neutral-400">Khan Hub Network</h2>
            <p className="text-[11px] font-black text-[#D4A017] uppercase tracking-widest mt-1">Rehab Department Portal</p>
          </div>
          
          <div className="flex items-center gap-6">
             {user?.uid && <StaffNotifications uid={user.uid} dept="rehab" />}
             
             <div className="h-8 w-px bg-white/15" />

             <div className="flex items-center gap-4 pl-2">
                <div className="flex flex-col items-end">
                   <p className="text-xs font-black text-white uppercase tracking-tight">{user?.displayName}</p>
                   <span className="px-2.5 py-0.5 rounded-lg bg-[#D4A017] text-[#0B0B0B] text-[9px] font-black uppercase tracking-wider mt-1">
                      {(role && (ROLE_LABELS as any)[role]) || displayRole || 'Staff'}
                   </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#D4A017] border border-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-sm">
                   {user?.displayName?.[0]}
                </div>
             </div>
          </div>
        </header>

        <main className={`flex-1 p-4 sm:p-6 lg:p-10 transition-opacity duration-500 overflow-x-hidden ${mounted ? 'opacity-100' : 'opacity-0'}`}>
          <div className="max-w-7xl mx-auto relative w-full overflow-x-hidden">{children}</div>
        </main>
      </div>
    </div>
  );
}
