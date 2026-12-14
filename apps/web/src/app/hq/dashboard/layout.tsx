'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Users, Shield, Eye, FileText,
  UserCog, CalendarCheck, CheckCircle, CreditCard, History,
  LogOut, Menu, X, ArrowLeft, Calculator, Tag, DollarSign, TrendingUp, BarChart2, User,
  Building2, GraduationCap, ChevronLeft, ExternalLink, Heart, KeyRound, Lock, Lightbulb, Search,
  GitFork
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import type { HqRole, HqSession } from '@/types/hq';
import { db, auth } from '@/lib/firebase';
import { HqNotificationBell } from '@/components/hq/HqNotificationBell';
import { HqSuperadminApprovalsNavBadge } from '@/components/hq/HqSuperadminApprovalsNavBadge';
import { HqManagerApprovalsNavBadge } from '@/components/hq/HqManagerApprovalsNavBadge';
import { useFcmNotifications } from '@/hooks/hq/useFcmNotifications';
import { HqNotificationPermissionBanner } from '@/components/hq/HqNotificationPermissionBanner';
import { Spinner } from '@/components/ui';
import VoiceAssistantProvider from '@/components/hq/VoiceAssistant/VoiceAssistantProvider';
import VoiceAssistantButton from '@/components/hq/VoiceAssistant/VoiceAssistantButton';
import VoiceCommandBar from '@/components/hq/VoiceAssistant/VoiceCommandBar';
import VoiceDisambiguationCard from '@/components/hq/VoiceAssistant/VoiceDisambiguationCard';
import HqGlobalSearch from '@/components/hq/HqGlobalSearch';

const SESSION_KEY = 'hq_session';
const SESSION_TIMEOUT = 604800000; // 7 days in milliseconds

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: HqRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '/hq/dashboard/superadmin', icon: <LayoutDashboard size={16} />, roles: ['superadmin'] },
  { label: 'Analytics', href: '/hq/dashboard/superadmin/analytics', icon: <BarChart2 size={16} />, roles: ['superadmin'] },
  { label: 'Approvals', href: '/hq/dashboard/superadmin/approvals', icon: <CheckCircle size={16} />, roles: ['superadmin'] },
  { label: 'Finance', href: '/hq/dashboard/superadmin/finance', icon: <TrendingUp size={16} />, roles: ['superadmin'] },
  { label: 'All Users', href: '/hq/dashboard/superadmin/users', icon: <Users size={16} />, roles: ['superadmin'] },
  { label: 'Departments', href: '/hq/dashboard/superadmin/departments', icon: <Building2 size={16} />, roles: ['superadmin'] },
  { label: 'SPIMS', href: '/hq/dashboard/superadmin/spims', icon: <GraduationCap size={16} />, roles: ['superadmin'] },
  { label: 'Staff', href: '/hq/dashboard/superadmin/staff', icon: <UserCog size={16} />, roles: ['superadmin'] },
  { label: 'Growth Ideas', href: '/hq/dashboard/superadmin/growth-ideas', icon: <Lightbulb size={16} />, roles: ['superadmin'] },
  { label: 'Audit Log', href: '/hq/dashboard/superadmin/audit', icon: <FileText size={16} />, roles: ['superadmin'] },
  { label: 'Reconciliation', href: '/hq/dashboard/superadmin/reconciliation', icon: <Calculator size={16} />, roles: ['superadmin'] },
  { label: 'Passwords', href: '/hq/dashboard/superadmin/passwords', icon: <KeyRound size={16} />, roles: ['superadmin'] },
  { label: 'Welfare Tree', href: '/hq/dashboard/superadmin/welfare/donor-tree', icon: <GitFork size={16} className="rotate-180" />, roles: ['superadmin'] },
  { label: 'Settings', href: '/hq/dashboard/superadmin/settings', icon: <User size={16} />, roles: ['superadmin'] },
  { label: 'Overview', href: '/hq/dashboard/manager', icon: <LayoutDashboard size={16} />, roles: ['manager'] },
  { label: 'Staff List', href: '/hq/dashboard/manager/staff', icon: <UserCog size={16} />, roles: ['manager'] },
  { label: 'Mark Attendance', href: '/hq/dashboard/manager/staff/attendance', icon: <CalendarCheck size={16} />, roles: ['manager'] },
  { label: 'Contributions', href: '/hq/dashboard/manager/approvals', icon: <CheckCircle size={16} />, roles: ['manager'] },
  { label: 'Growth Ideas', href: '/hq/dashboard/manager/growth-ideas', icon: <Lightbulb size={16} />, roles: ['manager'] },
  { label: 'Salary Slips', href: '/hq/dashboard/manager/salary', icon: <DollarSign size={16} />, roles: ['manager'] },
  { label: 'Payroll & Fines', href: '/hq/dashboard/manager/payroll', icon: <Calculator size={16} />, roles: ['manager'] },
  { label: 'Reports', href: '/hq/dashboard/manager/reports', icon: <BarChart2 size={16} />, roles: ['manager'] },
  { label: 'Profile', href: '/hq/dashboard/manager/profile', icon: <User size={16} />, roles: ['manager'] },
  { label: 'Create Users', href: '/hq/dashboard/manager/users', icon: <Users size={16} />, roles: ['manager'] },
  { label: 'Credentials', href: '/hq/dashboard/manager/passwords', icon: <Lock size={16} />, roles: ['manager'] },
  { label: 'My Profile', href: '/hq/dashboard/staff', icon: <User size={16} />, roles: ['staff' as HqRole] },
  { label: 'My Salary', href: '/hq/dashboard/staff/salary', icon: <DollarSign size={16} />, roles: ['staff' as HqRole] },
  { label: 'Home', href: '/hq/dashboard/cashier', icon: <CreditCard size={16} />, roles: ['cashier'] },
  { label: 'Daily Report', href: '/hq/dashboard/cashier/daily-report', icon: <FileText size={16} />, roles: ['superadmin', 'cashier'] },
  { label: 'End of Day', href: '/hq/dashboard/cashier/reconciliation', icon: <Calculator size={16} />, roles: ['cashier'] },
  { label: 'Transactions', href: '/hq/dashboard/cashier/history', icon: <History size={16} />, roles: ['cashier'] },
  { label: 'Profile', href: '/hq/dashboard/cashier/profile', icon: <User size={16} />, roles: ['cashier'] },
];

const ROLE_COLORS: Record<HqRole, string> = {
  superadmin: 'bg-[#D4A017] text-[#0B0B0B] border border-[#D4A017] font-black',
  manager: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold',
  cashier: 'bg-white/10 text-[#D4A017] border border-[#D4A017]/40 font-semibold',
  staff: 'bg-white/10 text-neutral-200 border border-white/15 font-semibold',
};

const ROLE_LABELS: Record<HqRole, string> = {
  superadmin: 'SYSTEM ARCHITECT',
  manager: 'MANAGER',
  cashier: 'CASHIER',
  staff: 'STAFF',
};

// Dept label map for sidebar shortcuts
const DEPT_INFO: Record<string, { label: string; adminUrl: string; color: string; icon: React.ReactNode }> = {
  rehab:        { label: 'Rehab',      adminUrl: '/departments/rehab/dashboard/admin',       color: 'text-[#D4A017]', icon: <Heart size={16} /> },
  spims:        { label: 'SPIMS',      adminUrl: '/departments/spims/dashboard/admin',       color: 'text-[#D4A017]', icon: <GraduationCap size={16} /> },
  it:           { label: 'IT',         adminUrl: '/departments/it/dashboard/admin',          color: 'text-[#D4A017]', icon: <Shield size={16} /> },
  'social-media': { label: 'Media',    adminUrl: '/departments/social-media/dashboard/admin', color: 'text-[#D4A017]', icon: <Eye size={16} /> },
  sukoon:       { label: 'Sukoon',     adminUrl: '/departments/sukoon/dashboard/admin',      color: 'text-[#D4A017]', icon: <Heart size={16} /> },
  welfare:      { label: 'Welfare',    adminUrl: '/departments/welfare/dashboard/admin',     color: 'text-[#D4A017]', icon: <Heart size={16} /> },
  hospital:     { label: 'Hospital',   adminUrl: '/departments/hospital/dashboard/admin',    color: 'text-[#D4A017]', icon: <Building2 size={16} /> },
  'job-center': { label: 'Job Center', adminUrl: '/departments/job-center/dashboard/admin',  color: 'text-[#D4A017]', icon: <User size={16} /> },
};

const DEPARTMENT_NAV: Record<string, NavItem[]> = {
  rehab: [
    { label: 'Rehab Overview', href: '/departments/rehab/dashboard/admin', icon: <LayoutDashboard size={16}/>, roles: ['superadmin'] },
    { label: 'Patients', href: '/departments/rehab/dashboard/admin/patients', icon: <Heart size={16}/>, roles: ['superadmin'] },
    { label: 'Staff', href: '/departments/rehab/dashboard/admin/staff', icon: <UserCog size={16}/>, roles: ['superadmin'] },
    { label: 'Finance', href: '/departments/rehab/dashboard/admin/finance', icon: <TrendingUp size={16}/>, roles: ['superadmin'] },
    { label: 'Credentials', href: '/departments/rehab/dashboard/admin/passwords', icon: <Shield size={16}/>, roles: ['superadmin'] },
  ],
  spims: [
    { label: 'SPIMS Overview', href: '/departments/spims/dashboard/admin', icon: <LayoutDashboard size={16} />, roles: ['superadmin'] },
    { label: 'Students', href: '/departments/spims/dashboard/admin/students', icon: <GraduationCap size={16} />, roles: ['superadmin'] },
    { label: 'Staff', href: '/departments/spims/dashboard/admin/staff', icon: <UserCog size={16} />, roles: ['superadmin'] },
    { label: 'Finance', href: '/departments/spims/dashboard/admin/finance', icon: <TrendingUp size={16} />, roles: ['superadmin'] },
    { label: 'Attendance', href: '/departments/spims/dashboard/admin/attendance', icon: <CalendarCheck size={16} />, roles: ['superadmin'] },
    { label: 'Tests', href: '/departments/spims/dashboard/admin/tests', icon: <FileText size={16} />, roles: ['superadmin'] },
    { label: 'Credentials', href: '/departments/spims/dashboard/admin/passwords', icon: <Shield size={16} />, roles: ['superadmin'] },
  ],
  sukoon: [
    { label: 'Sukoon Overview', href: '/departments/sukoon/dashboard/admin', icon: <LayoutDashboard size={16}/>, roles: ['superadmin'] },
    { label: 'Clients', href: '/departments/sukoon/dashboard/admin/clients', icon: <Users size={16}/>, roles: ['superadmin'] },
    { label: 'Staff', href: '/departments/sukoon/dashboard/admin/staff', icon: <UserCog size={16}/>, roles: ['superadmin'] },
    { label: 'Finance', href: '/departments/sukoon/dashboard/admin/finance', icon: <TrendingUp size={16}/>, roles: ['superadmin'] },
    { label: 'Credentials', href: '/departments/sukoon/dashboard/admin/passwords', icon: <Shield size={16}/>, roles: ['superadmin'] },
  ],
  welfare: [
    { label: 'Welfare Overview', href: '/departments/welfare/dashboard/admin', icon: <LayoutDashboard size={16}/>, roles: ['superadmin'] },
    { label: 'Children', href: '/departments/welfare/dashboard/admin/children', icon: <Users size={16}/>, roles: ['superadmin'] },
    { label: 'Donors', href: '/departments/welfare/dashboard/admin/donors', icon: <CreditCard size={16}/>, roles: ['superadmin'] },
    { label: 'Donor Tree', href: '/departments/welfare/dashboard/admin/donor-tree', icon: <GitFork size={16}/>, roles: ['superadmin'] },
    { label: 'Staff', href: '/departments/welfare/dashboard/admin/staff', icon: <UserCog size={16}/>, roles: ['superadmin'] },
    { label: 'Finance', href: '/departments/welfare/dashboard/admin/finance', icon: <TrendingUp size={16}/>, roles: ['superadmin'] },
    { label: 'Credentials', href: '/departments/welfare/dashboard/admin/passwords', icon: <Shield size={16}/>, roles: ['superadmin'] },
  ],
  hospital: [
    { label: 'Hospital Overview', href: '/departments/hospital/dashboard/admin', icon: <LayoutDashboard size={16}/>, roles: ['superadmin'] },
    { label: 'Patients', href: '/departments/hospital/dashboard/admin/patients', icon: <Heart size={16}/>, roles: ['superadmin'] },
    { label: 'Staff', href: '/departments/hospital/dashboard/admin/staff', icon: <UserCog size={16}/>, roles: ['superadmin'] },
    { label: 'Finance', href: '/departments/hospital/dashboard/admin/finance', icon: <TrendingUp size={16}/>, roles: ['superadmin'] },
    { label: 'Credentials', href: '/departments/hospital/dashboard/admin/passwords', icon: <Shield size={16}/>, roles: ['superadmin'] },
  ],
  'job-center': [
    { label: 'Job Center Overv.', href: '/departments/job-center/dashboard/admin', icon: <LayoutDashboard size={16}/>, roles: ['superadmin'] },
    { label: 'Seekers', href: '/departments/job-center/dashboard/admin/seekers', icon: <Users size={16}/>, roles: ['superadmin'] },
    { label: 'Staff', href: '/departments/job-center/dashboard/admin/staff', icon: <UserCog size={16}/>, roles: ['superadmin'] },
    { label: 'Finance', href: '/departments/job-center/dashboard/admin/finance', icon: <TrendingUp size={16}/>, roles: ['superadmin'] },
    { label: 'Credentials', href: '/departments/job-center/dashboard/admin/passwords', icon: <Shield size={16}/>, roles: ['superadmin'] },
  ],
};

export default function HqDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const [isChecking, setIsChecking] = useState(true);
  const [user, setUser] = useState<HqSession | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeDepts, setActiveDepts] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'hq' | string>('hq');
  const [activeRole, setActiveRole] = useState<HqRole | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  // Global search keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || e.key === '/') {
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.getAttribute('contenteditable') === 'true')) {
          return;
        }
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [sidebarOpen]);

  // FCM push notifications
  const { permission, isRequesting, requestPermission } = useFcmNotifications(user);
  const [bannerDismissed, setBannerDismissed] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const dismissed = localStorage.getItem('hq_fcm_banner_dismissed');
      if (!dismissed) setBannerDismissed(false);
    }
  }, []);

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    localStorage.setItem('hq_fcm_banner_dismissed', 'true');
  };

  const showNotifBanner = mounted && !bannerDismissed && permission === 'default' && !!user;

  const normalizeRole = (role: unknown): HqRole | null => {
    const r = String(role || '').trim().toLowerCase();
    if (r === 'superadmin' || r === 'manager' || r === 'cashier') return r as HqRole;
    return 'staff';
  };

  useEffect(() => {
    // Whitelist bypass for hospital supervisor on the daily report page:
    const isDailyAuditRoute = pathname === '/hq/dashboard/manager/reports/daily' || 
                              pathname.startsWith('/hq/dashboard/manager/reports/daily/');
                              
    if (isDailyAuditRoute && !localStorage.getItem(SESSION_KEY)) {
      const hospitalSession = localStorage.getItem('hospital_session');
      if (hospitalSession) {
        try {
          const parsed = JSON.parse(hospitalSession);
          if (parsed && parsed.uid) {
            const synthSession = {
              uid: parsed.uid,
              customId: parsed.customId || parsed.uid,
              name: parsed.name || parsed.displayName || 'Hospital Staff',
              role: 'manager',
              loginTime: Date.now(),
              isEditOnly: true
            };
            localStorage.setItem(SESSION_KEY, JSON.stringify(synthSession));
            localStorage.setItem('hq_login_time', Date.now().toString());
            console.log('[HQ Layout] Synthesized temporary HQ session for staff profile view.');
          }
        } catch (e) {}
      }
    }

    // 1. Session check
    const session = localStorage.getItem(SESSION_KEY);
    if (!session) { router.push('/hq/login'); return; }

    try {
      const parsed: HqSession = JSON.parse(session);
      const elapsed = Date.now() - parsed.loginTime;
      if (elapsed > SESSION_TIMEOUT) {
        localStorage.removeItem(SESSION_KEY);
        router.push('/hq/login');
        return;
      }
      setUser(parsed);
      
      // Detect any active dept sessions (from impersonation)
      const depts = Object.keys(DEPT_INFO).filter(d => {
        try { return !!localStorage.getItem(`${d}_session`); } catch { return false; }
      });
      setActiveDepts(depts);
    } catch {
      localStorage.removeItem(SESSION_KEY);
      router.push('/hq/login');
      return;
    }

    // 2. Auth initialization check
    let authTimeout: NodeJS.Timeout | null = null;
    const unsubAuth = auth.onAuthStateChanged((firebaseUser) => {
      setAuthInitialized(true);
      if (firebaseUser) {
        if (authTimeout) clearTimeout(authTimeout);
        setIsChecking(false);
        setTimeout(() => setMounted(true), 50);
      } else {
        const localSession = localStorage.getItem(SESSION_KEY);
        const isDailyAuditRoute = pathname === '/hq/dashboard/manager/reports/daily' || 
                                  pathname.startsWith('/hq/dashboard/manager/reports/daily/');
        const hospitalSession = localStorage.getItem('hospital_session');

        if (isDailyAuditRoute && hospitalSession) {
          setIsChecking(false);
          setTimeout(() => setMounted(true), 50);
        } else {
          console.warn('[HQ Layout] Firebase Auth user is null, checking for redirection...');
          authTimeout = setTimeout(() => {
            if (!auth.currentUser) {
              console.warn('[HQ Layout] No Firebase user. Redirecting to login...');
              localStorage.removeItem(SESSION_KEY);
              setUser(null);
              router.push('/hq/login');
            }
          }, 8000);
        }
      }
    });

    return () => {
      unsubAuth();
      if (authTimeout) clearTimeout(authTimeout);
    };
  }, [router, pathname]);

  useEffect(() => {
    if (!user || !user.uid) return;

    const unsub = onSnapshot(doc(db, 'hq_users', user.uid), (snap) => {
      const data = snap.data();
      if (data?.forceLogoutAt) {
        const logoutTime = new Date(data.forceLogoutAt).getTime();
        if (logoutTime > user.loginTime) {
          handleSignOut();
        }
      }
    }, (err) => {
      console.warn("Real-time session listener permission issue (likely session expired):", err);
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (user?.role === 'superadmin') {
      if (pathname.startsWith('/hq/dashboard/manager')) {
        setActiveRole('manager');
      } else if (pathname.startsWith('/hq/dashboard/cashier')) {
        setActiveRole('cashier');
      } else if (pathname.startsWith('/hq/dashboard/superadmin')) {
        setActiveRole('superadmin');
      }
    }
  }, [pathname, user]);

  if (isChecking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0B0B0B]">
        <div className="w-8 h-8 border-4 border-[#D4A017] border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-[#D4A017] text-xs font-bold uppercase tracking-widest animate-pulse">Loading HQ Portal...</p>
      </div>
    );
  }

  const role = normalizeRole(user?.role) || 'cashier';
  const currentRole = role === 'superadmin' ? (activeRole || 'superadmin') : role;
  const canUseVoice = user && ['superadmin', 'manager', 'cashier'].includes(user.role);
  
  // Dynamic Nav Items based on viewMode
  let navItems = viewMode === 'hq' 
    ? NAV_ITEMS.filter(item => user && item.roles.includes(currentRole))
    : DEPARTMENT_NAV[viewMode] || [];

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('[Logout] Auth signout error:', err);
    }
    localStorage.removeItem(SESSION_KEY);
    router.push('/hq/login');
  };

  const SidebarContent = () => {
    const [portalOpen, setPortalOpen] = useState(false);
    
    return (
      <div className="flex flex-col h-full bg-[#0B0B0B] text-white border-r border-white/10">
        {/* Header / Branding */}
        <div className="px-4 lg:px-6 pt-7 pb-6 border-b border-white/10 bg-[#0B0B0B]">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-white border-2 border-[#D4A017] p-1 shadow-lg shadow-[#D4A017]/15 flex-shrink-0">
              <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
            </div>
            <div className="flex-1 min-w-0 md:hidden md:group-hover/sidebar:block lg:block transition-all duration-200 truncate">
              <p className="font-black tracking-tight text-base leading-none text-white">
                {viewMode === 'hq' ? 'Khan Hub HQ' : DEPT_INFO[viewMode]?.label}
              </p>
              <p className="text-[10px] font-black uppercase tracking-widest mt-1.5 text-[#D4A017]">
                {viewMode === 'hq' ? 'Central Console' : 'Management'}
              </p>
            </div>
          </div>

          {/* Jump to Portal Dropdown - Only for Superadmins */}
          {role === 'superadmin' && (
            <div className="relative md:hidden md:group-hover/sidebar:block lg:block transition-all duration-200">
              <button
                type="button"
                onClick={() => setPortalOpen(!portalOpen)}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 border border-white/15 hover:border-[#D4A017]/60 text-xs font-black transition-all bg-white/5 hover:bg-white/10 text-white shadow-sm rounded-xl active:scale-[0.98] cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <ExternalLink size={14} className="text-[#D4A017]" />
                  <span className="uppercase tracking-tight">Jump to Portal</span>
                </div>
                <ChevronLeft size={14} className={`transition-transform duration-200 text-neutral-300 ${portalOpen ? '-rotate-90' : 'rotate-0'}`} />
              </button>

              {portalOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 p-2 border border-white/15 shadow-2xl rounded-2xl z-50 animate-in fade-in slide-in-from-top-2 bg-[#141414] max-h-[220px] overflow-y-auto scrollbar-thin">
                  {Object.keys(DEPT_INFO).map(dept => {
                    const info = DEPT_INFO[dept];
                    return (
                      <Link
                        key={dept}
                        href={info.adminUrl}
                        onClick={() => setPortalOpen(false)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent hover:border-[#D4A017]/40 hover:bg-white/10 text-xs font-bold transition-all text-neutral-200 hover:text-white uppercase tracking-tight"
                      >
                        <div className="p-1.5 rounded-lg border border-white/10 bg-white/5">
                          {React.cloneElement(info.icon as React.ReactElement, { size: 12, className: info.color })}
                        </div>
                        <span>{info.label} Dashboard</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Console Switcher for HQ Superadmin */}
        {role === 'superadmin' && viewMode === 'hq' && (
          <div className="px-4 pt-4 pb-1 bg-[#0B0B0B] md:hidden md:group-hover/sidebar:block lg:block transition-all duration-200">
            <p className="px-4 text-[9px] font-black uppercase tracking-[0.2em] mb-2 text-neutral-400">
              Active Console
            </p>
            <div className="p-1 rounded-2xl bg-white/5 border border-white/10 flex gap-1">
              <button
                type="button"
                onClick={() => setActiveRole('superadmin')}
                className={`flex-1 py-2 rounded-xl text-[9px] font-black transition-all cursor-pointer ${
                  currentRole === 'superadmin'
                    ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                SUPER
              </button>
              <button
                type="button"
                onClick={() => setActiveRole('manager')}
                className={`flex-1 py-2 rounded-xl text-[9px] font-black transition-all cursor-pointer ${
                  currentRole === 'manager'
                    ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                MANAGER
              </button>
              <button
                type="button"
                onClick={() => setActiveRole('cashier')}
                className={`flex-1 py-2 rounded-xl text-[9px] font-black transition-all cursor-pointer ${
                  currentRole === 'cashier'
                    ? 'bg-[#D4A017] text-[#0B0B0B] shadow-sm'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                CASHIER
              </button>
            </div>
          </div>
        )}

        <nav className="flex-1 px-2 lg:px-4 py-4 space-y-2 overflow-y-auto scrollbar-hide">
          {navItems.map((item, i) => {
            const matches = navItems
              .filter(ni => pathname.startsWith(ni.href))
              .sort((a, b) => b.href.length - a.href.length);
            const isActive = matches[0]?.href === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-start md:justify-center md:group-hover/sidebar:justify-start lg:justify-start gap-4 px-4 py-3.5 border text-xs font-black transition-all group uppercase tracking-widest rounded-2xl ${
                  isActive
                    ? 'bg-[#D4A017] text-[#0B0B0B] border-[#D4A017] shadow-lg shadow-[#D4A017]/20'
                    : 'text-neutral-300 border-transparent hover:border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className={`p-1 transition-colors flex-shrink-0 ${isActive ? 'text-[#0B0B0B]' : 'text-[#D4A017]'}`}>
                  {React.cloneElement(item.icon as React.ReactElement, { size: 18, strokeWidth: isActive ? 3 : 2 })}
                </div>
                <span className="flex-1 md:hidden md:group-hover/sidebar:block lg:block truncate">{item.label}</span>
                <div className="md:hidden md:group-hover/sidebar:block lg:block flex-shrink-0">
                  {item.label === 'Approvals' && viewMode === 'hq' && currentRole === 'superadmin' && (
                    <HqSuperadminApprovalsNavBadge />
                  )}
                  {item.label === 'Contributions' && viewMode === 'hq' && currentRole === 'manager' && (
                    <HqManagerApprovalsNavBadge />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Section: Profile & Logout */}
        <div className="px-4 py-6 mt-auto border-t border-white/10 bg-[#0B0B0B]">
          <div className="mb-4 p-4 border border-white/10 flex items-center justify-start md:justify-center md:group-hover/sidebar:justify-start lg:justify-start gap-4 bg-white/5 shadow-sm rounded-2xl overflow-hidden">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm bg-[#D4A017] text-[#0B0B0B] border border-[#D4A017] flex-shrink-0">
              {user?.name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0 md:hidden md:group-hover/sidebar:block lg:block truncate">
              <p className="text-xs font-black truncate text-white uppercase">{user?.name}</p>
              <p className="text-[9px] font-black uppercase tracking-widest text-[#D4A017] truncate">{ROLE_LABELS[currentRole]}</p>
            </div>
            <button 
              type="button"
              onClick={handleSignOut}
              className="p-2 rounded-lg border border-transparent hover:border-rose-500/30 transition-all text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 md:hidden md:group-hover/sidebar:block lg:block flex-shrink-0 cursor-pointer"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={16} />
            </button>
          </div>

          <div className="flex gap-2">
            <Link 
              href="/"
              className="w-full flex items-center justify-center gap-3 py-3 border border-white/15 text-[10px] font-black uppercase tracking-[0.2em] transition-all bg-white/5 text-neutral-300 hover:text-[#D4A017] hover:border-[#D4A017]/50 shadow-sm rounded-xl active:scale-[0.98]"
            >
              <ArrowLeft size={14} className="flex-shrink-0" />
              <span className="md:hidden md:group-hover/sidebar:inline lg:inline">Go Back</span>
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <VoiceAssistantProvider>
      <div className="min-h-screen flex overflow-x-hidden bg-[#F7F7F5] text-[#0B0B0B] print:overflow-visible print:bg-white">
      <aside className="hidden md:flex flex-col w-20 lg:w-64 hover:w-64 fixed left-0 top-0 h-screen z-30 bg-[#0B0B0B] border-r border-white/10 transition-all duration-300 group/sidebar print:hidden">
        <SidebarContent />
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 md:hidden transition-opacity print:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        id="hq-mobile-drawer"
        role="dialog"
        aria-modal={sidebarOpen || undefined}
        aria-hidden={!sidebarOpen}
        aria-label="HQ navigation drawer"
        {...(!sidebarOpen ? ({ inert: '' } as Record<string, string>) : {})}
        className={`fixed left-0 top-0 h-screen w-72 z-50 md:hidden transform transition-transform duration-300 ease-out ${
          sidebarOpen ? 'translate-x-0 visible shadow-2xl' : '-translate-x-full invisible pointer-events-none shadow-none'
        } bg-[#0B0B0B] border-r border-white/10 print:hidden`}
      >
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="absolute top-4 right-4 p-2.5 rounded-xl border border-white/15 text-neutral-300 bg-white/10 shadow-sm hover:text-[#D4A017] hover:border-[#D4A017]/50 transition-all z-50 active:scale-95 cursor-pointer print:hidden"
        >
          <X size={18} />
        </button>
        <SidebarContent />
      </aside>

      <div className="flex-1 md:ml-20 lg:ml-64 flex flex-col min-h-screen min-w-0 overflow-x-hidden print:ml-0 print:m-0 print:p-0 print:w-full print:max-w-none print:overflow-visible">
        <header className="md:hidden sticky top-0 z-30 bg-[#0B0B0B] border-b border-white/10 px-3 py-3 flex items-center justify-between gap-2 text-white print:hidden">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
              aria-controls="hq-mobile-drawer"
              className="p-2 rounded-xl border border-white/15 bg-white/10 text-white hover:border-[#D4A017] active:scale-95 transition-all cursor-pointer"
            >
              <Menu size={18} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => router.back()}
              className="p-2 rounded-xl border border-white/15 bg-white/10 text-neutral-300 hover:text-white active:scale-95 transition-all cursor-pointer"
              title="Go back"
              aria-label="Go back"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </button>
          </div>
          
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 bg-white border border-[#D4A017] p-1 flex items-center justify-center rounded-xl shadow-sm flex-shrink-0">
              <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="p-2 rounded-xl border border-white/15 bg-white/10 text-white hover:border-[#D4A017] active:scale-95 transition-all cursor-pointer"
              title="Search (⌘K)"
              aria-label="Search HQ portal"
            >
              <Search size={16} />
            </button>
            {user ? <HqNotificationBell session={user} /> : null}
            {canUseVoice && <VoiceAssistantButton />}
            <div className="w-8 h-8 rounded-xl border border-[#D4A017] bg-[#D4A017] flex items-center justify-center text-xs font-black text-[#0B0B0B] shadow-sm">
              {user?.name?.[0]?.toUpperCase()}
            </div>
          </div>
        </header>

        <header className="hidden md:flex sticky top-0 z-20 bg-[#0B0B0B] border-b border-white/10 px-6 lg:px-8 py-4 items-center justify-between text-white print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="flex items-center gap-2 px-4 py-2 border border-white/15 bg-white/5 text-[10px] font-bold transition-all text-neutral-300 hover:text-white hover:border-[#D4A017]/60 shadow-sm rounded-xl active:scale-[0.98] cursor-pointer"
              title="Go back"
            >
              <ChevronLeft size={15} />
              BACK
            </button>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4A017]">
              Khan Hub HQ Portal
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-4 py-2 border border-white/15 bg-white/5 text-neutral-200 hover:text-white hover:border-[#D4A017]/60 shadow-sm rounded-xl active:scale-[0.98] cursor-pointer"
              title="Search HQ Portal (⌘K or /)"
            >
              <Search size={15} />
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-300 hidden xl:inline">Search</span>
            </button>
            <div className="w-px h-6 bg-white/15 mx-1" />
            {user ? <HqNotificationBell session={user} /> : null}
            {canUseVoice && <VoiceAssistantButton />}
            <span className={`px-3 py-1.5 rounded-xl text-[10px] uppercase tracking-widest ${ROLE_COLORS[currentRole]} shadow-sm`}>
              {ROLE_LABELS[currentRole]}
            </span>
            <div className="w-10 h-10 rounded-xl border border-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black text-sm shadow-sm bg-[#D4A017]">
              {user?.name?.[0]?.toUpperCase() || '?'}
            </div>
            <span className="text-white text-sm font-bold hidden xl:inline uppercase tracking-tight">{user?.name}</span>
          </div>
        </header>

        <main className={`flex-1 overflow-x-hidden bg-[#F7F7F5] transition-opacity duration-300 print:bg-white print:m-0 print:p-0 print:overflow-visible ${mounted ? 'opacity-100' : 'opacity-0'}`}>
          {/* Notification permission banner — only when permission not yet decided */}
          {showNotifBanner && (
            <HqNotificationPermissionBanner
              isRequesting={isRequesting}
              onAllow={requestPermission}
              onDismiss={handleDismissBanner}
            />
          )}
          <div className="p-4 lg:p-8 print:p-0 print:m-0">
            <div className="max-w-6xl mx-auto w-full print:max-w-none print:w-full print:m-0 print:p-0">
              {children}
            </div>
          </div>
        </main>
      </div>
      </div>
      <div className="print:hidden">
        <VoiceCommandBar />
        <VoiceDisambiguationCard />
        <HqGlobalSearch userRole={currentRole} isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      </div>
    </VoiceAssistantProvider>
  );
}
