'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { 
  Sun,
  Moon,
  PhoneCall,Search,
  LayoutDashboard, ShieldCheck, FileText, Activity, ClipboardList, UserCircle, Menu, X, LogOut, ChevronRight, GraduationCap, Heart, Building2, Shield, ArrowLeft, ExternalLink, Calculator, TrendingUp
} from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { HospitalRole } from '@/types/hospital';
import StaffNotifications from '@/components/layout/StaffNotifications';

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  roles: HospitalRole[];
}

const NAV_ITEMS: NavItem[] = [
  { title: 'Overview', href: '/departments/hospital/dashboard/admin', icon: LayoutDashboard, roles: ['admin', 'superadmin'] },
  { title: 'Leads & CRM', href: '/departments/hospital/dashboard/admin/leads', icon: PhoneCall, roles: ['staff', 'admin', 'superadmin'] },
  { title: 'Transactions', href: '/departments/hospital/dashboard/admin/patients', icon: FileText, roles: ['admin', 'superadmin'] },
  { title: 'Reports & Logs', href: '/departments/hospital/dashboard/admin/reports', icon: ClipboardList, roles: ['admin'] },
  { title: 'HQ Reports', href: '/departments/hospital/dashboard/superadmin/reports', icon: ClipboardList, roles: ['superadmin'] },
  { title: 'HQ Analytics', href: '/departments/hospital/dashboard/superadmin/analytics', icon: TrendingUp, roles: ['superadmin'] },
  { title: 'Daily Audit', href: '/hq/dashboard/manager/reports/daily', icon: ShieldCheck, roles: ['admin', 'superadmin'] },
  { title: 'My Duty', href: '/departments/hospital/dashboard/staff', icon: Activity, roles: ['staff'] },
  { title: 'Daily Report', href: '/departments/hospital/dashboard/staff/report', icon: ClipboardList, roles: ['staff'] },
  { title: 'My Profile', href: '/departments/hospital/dashboard/profile', icon: UserCircle, roles: ['admin', 'staff', 'superadmin'] },
  { title: 'My Hospital Profile', href: '/departments/hospital/dashboard/patient', icon: UserCircle, roles: ['family'] },
  { title: 'HQ Portal', href: '/hq/dashboard/superadmin', icon: ExternalLink, roles: ['superadmin'] },
];

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-emerald-500',
  staff: 'bg-blue-500',
  family: 'bg-purple-500',
  cashier: 'bg-orange-500',
  superadmin: 'bg-rose-500',
  worker: 'bg-indigo-500',
  receptionist: 'bg-indigo-500'
};

export default function HospitalDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isSidebarOpen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSidebarOpen(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [isSidebarOpen]);

  const handleSignOut = useCallback(async () => {
    try {
      await auth.signOut();
      localStorage.removeItem('hospital_session');
      localStorage.removeItem('hospital_login_time');
      router.push('/departments/hospital/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  }, [router]);

  useEffect(() => {
    const checkSession = async () => {
      try {
        let sessionData = localStorage.getItem('hospital_session');
        const hqSession = localStorage.getItem('hq_session');

        if (hqSession) {
          try {
            const parsedHq = JSON.parse(hqSession);
            if (parsedHq?.role === 'superadmin') {
              let alreadySynced = false;
              if (sessionData) {
                try {
                  const parsedHospital = JSON.parse(sessionData);
                  if (parsedHospital.role === 'superadmin' && parsedHospital.uid === parsedHq.uid) {
                    alreadySynced = true;
                  }
                } catch (e) {}
              }
              if (!alreadySynced) {
                console.log('[HospitalLayout] Detected HQ Superadmin session, syncing to hospital...');
                const syncSession = {
                  uid: parsedHq.uid,
                  customId: parsedHq.customId || parsedHq.email || 'HQ-USER',
                  role: 'superadmin',
                  displayName: parsedHq.displayName || 'Superadmin',
                };
                localStorage.setItem('hospital_session', JSON.stringify(syncSession));
                localStorage.setItem('hospital_login_time', Date.now().toString());
                sessionData = JSON.stringify(syncSession);
              }
            } else if (parsedHq.departmentCode === 'hospital') {
              if (!sessionData) {
                const userDoc = await getDoc(doc(db, 'hospital_users', parsedHq.uid));
                if (userDoc.exists()) {
                  const hospitalUser = {
                    uid: parsedHq.uid,
                    ...userDoc.data(),
                    role: userDoc.data().role as HospitalRole
                  };
                  localStorage.setItem('hospital_session', JSON.stringify(hospitalUser));
                  sessionData = JSON.stringify(hospitalUser);
                }
              }
            }
          } catch (e) {
            console.error('HQ session sync error:', e);
          }
        }

        if (!sessionData) {
          router.push('/departments/hospital/login');
          return;
        }

        const parsed = JSON.parse(sessionData);
        setUser(parsed);
      } catch (error) {
        console.error('Session check error:', error);
        router.push('/departments/hospital/login');
      } finally {
        setLoading(false);
      }
    };

    checkSession();
  }, [router, handleSignOut]);

  useEffect(() => {
    if (!user || !user.uid || !user.role) return;
    if (user.role === 'superadmin') return;

    const unsub = onSnapshot(doc(db, 'hospital_users', user.uid), (snap) => {
      if (!snap.exists()) {
        handleSignOut();
        return;
      }
      const data = snap.data();
      const dbRole = (data?.role || '').toLowerCase();
      const sRole = (user?.role || '').toLowerCase();
      if (data?.isActive === false || (dbRole && sRole && dbRole !== sRole)) {
        handleSignOut();
        return;
      }
      if (data?.forceLogoutAt) {
        const logoutTime = new Date(data.forceLogoutAt).getTime();
        const loginTimeStr = localStorage.getItem('hospital_login_time');
        const loginTime = loginTimeStr ? parseInt(loginTimeStr) : 0;
        if (loginTime > 0 && logoutTime > loginTime) {
          handleSignOut();
        }
      }
    }, (error) => {
      console.error('Hospital session listener error:', error);
    });
    return () => unsub();
  }, [user, handleSignOut]);

  const userRole = (user?.role || '').toLowerCase();
  const filteredNavItems = NAV_ITEMS.filter(item => {
    if (!user) return false;
    const itemRoles = item.roles.map(r => r.toLowerCase());
    
    // For this specific lady staff, hide redundant 'Daily Report' sidebar link to only show 'Daily Audit'
    if (item.title === 'Daily Report' && user.uid === '5mHY2l3o6NhGDji4CysY') {
      return false;
    }

    // Explicitly allow Daily Audit for user '5mHY2l3o6NhGDji4CysY'
    if (item.title === 'Daily Audit' && user.uid === '5mHY2l3o6NhGDji4CysY') {
      return true;
    }

    const isStaff = userRole === 'staff' || userRole.includes('staff') || userRole.includes('contract') || userRole.includes('internee') || userRole === 'worker' || userRole === 'receptionist';
    
    // Exact match:
    if (itemRoles.includes(userRole)) return true;

    // Special fallback mappings for staff roles
    if (isStaff) {
      if (itemRoles.includes('staff')) return true;
      if (userRole === 'worker' || userRole === 'receptionist') {
        if (item.title === 'Leads & CRM') return true;
      }
    }
    return false;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-[#D4A017]/20 rounded-full" />
            <div className="absolute inset-0 border-4 border-[#D4A017] border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-[#D4A017] text-xs font-black uppercase tracking-[0.3em] animate-pulse">Syncing Medical Node...</p>
        </div>
      </div>
    );
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B0B0B] text-white border-r border-white/10">
      {/* Header */}
      <div className="p-6 lg:p-8">
        <div className="flex items-center gap-4 mb-10">
          <div className="w-12 h-12 rounded-2xl bg-white border-2 border-[#D4A017] p-1 flex items-center justify-center shadow-lg shadow-[#D4A017]/15 flex-shrink-0">
            <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="font-black text-lg leading-tight tracking-tight text-white uppercase">Hospital</h1>
            <p className="text-[#D4A017] text-[10px] font-bold uppercase tracking-widest mt-0.5">Nexus Healthcare</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-2">
          {filteredNavItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsSidebarOpen(false)}
                className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl text-sm transition-all relative group overflow-hidden ${
                  isActive 
                    ? 'bg-[#D4A017] text-[#0B0B0B] font-black shadow-lg shadow-[#D4A017]/20' 
                    : 'text-neutral-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <div className={`transition-transform duration-300 group-hover:scale-110 ${isActive ? 'text-[#0B0B0B]' : 'text-[#D4A017]'}`}>
                  <item.icon size={20} />
                </div>
                <span className="flex-1 font-black uppercase tracking-tight text-[11px]">{item.title}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto p-6 lg:p-8 space-y-5 border-t border-white/10">
        {/* User Card */}
        <div className="flex items-center gap-4 px-2">
          <div className="w-10 h-10 rounded-2xl bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-md flex-shrink-0">
            {user?.displayName?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-black truncate text-white uppercase tracking-tight">{user?.displayName}</p>
            <div className="flex items-center gap-2 mt-1">
               <div className="w-1.5 h-1.5 rounded-full bg-[#D4A017]" />
               <p className="text-[9px] font-bold text-neutral-400 truncate tracking-[0.1em] uppercase">{user?.role} node</p>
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
    <div className="min-h-screen flex bg-[#F7F7F5] text-[#0B0B0B] overflow-x-hidden transition-colors duration-300 font-sans">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex flex-col w-72 fixed left-0 top-0 h-screen z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-300" 
          onClick={() => setIsSidebarOpen(false)} 
        />
      )}

      <aside
        id="hospital-mobile-drawer"
        role="dialog"
        aria-modal={isSidebarOpen || undefined}
        aria-hidden={!isSidebarOpen}
        aria-label="Hospital navigation drawer"
        {...(!isSidebarOpen ? ({ inert: '' } as Record<string, string>) : {})}
        className={`fixed left-0 top-0 h-screen w-72 sm:w-80 z-50 lg:hidden transform transition-transform duration-300 ease-out ${
          isSidebarOpen ? 'translate-x-0 visible shadow-2xl' : '-translate-x-full invisible pointer-events-none shadow-none'
        } bg-[#0B0B0B] border-r border-white/10`}
      >
        <button 
          type="button"
          onClick={() => setIsSidebarOpen(false)} 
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
              onClick={() => setIsSidebarOpen(true)} 
              aria-label="Open navigation menu"
              aria-expanded={isSidebarOpen}
              aria-controls="hospital-mobile-drawer"
              className="lg:hidden w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white hover:border-[#D4A017] cursor-pointer flex-shrink-0"
            >
              <Menu size={20} />
            </button>
            <div className="flex flex-col min-w-0">
              <h2 className="text-[11px] sm:text-xs font-black uppercase tracking-[0.25em] sm:tracking-[0.35em] text-[#D4A017] leading-none truncate">Medical Grid</h2>
              <p className="hidden sm:block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mt-1.5">Central Hospital Terminal</p>
            </div>
            
            <div className="hidden lg:block h-8 w-px bg-white/15" />

            <div className="relative group hidden md:block">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 group-focus-within:text-[#D4A017] transition-colors" />
              <input 
                type="text" 
                placeholder="Search patient records..." 
                className="bg-white/10 border border-white/15 focus:border-[#D4A017] rounded-2xl pl-12 pr-6 py-2.5 text-xs font-medium text-white placeholder:text-neutral-400 w-72 lg:w-80 outline-none transition-all"
              />
            </div>
          </div>
          
          <div className="flex items-center gap-3 sm:gap-5 flex-shrink-0">
             {user?.uid && <StaffNotifications uid={user.uid} dept="hospital" />}
             
             <div className="hidden lg:block h-8 w-px bg-white/15" />

             <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col items-end">
                   <p className="text-xs font-black text-white uppercase tracking-tight">{user?.displayName}</p>
                   <span className="px-2 py-0.5 rounded-lg bg-[#D4A017] text-[#0B0B0B] text-[9px] font-black uppercase tracking-wider mt-1">
                      {user?.role}
                   </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#D4A017] border border-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-sm">
                   {user?.displayName?.[0]}
                </div>
             </div>
          </div>
        </header>

        {/* Page Content */}
        <main className={`flex-1 p-4 sm:p-6 lg:p-10 transition-opacity duration-500 ${mounted ? 'opacity-100' : 'opacity-0'}`}>
          <div className="max-w-7xl mx-auto relative w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
