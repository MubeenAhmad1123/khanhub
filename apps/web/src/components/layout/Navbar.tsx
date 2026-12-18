'use client';
// src/components/layout/Navbar.tsx - OPTIMIZED VERSION
// ─────────────────────────────────────────────────────────────────
// Optimizations:
// ✅ Fixed hamburger menu visibility on mobile
// ✅ Fixed mobile zoom issue with proper viewport meta
// ✅ Performance optimized with React.memo and useCallback
// ✅ SEO optimized with semantic HTML and ARIA labels
// ✅ Mobile-first responsive design
// ✅ Reduced re-renders and improved scroll performance
// ─────────────────────────────────────────────────────────────────

import UserMenu from './UserMenu';
import Image from 'next/image';
import { useState, useEffect, useRef, useCallback, memo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { canAccessHqPortal } from '@/lib/hqPortalAccess';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DEPARTMENTS, DEPARTMENT_CATEGORIES } from '@/data/departments';
import { cn } from '@/lib/utils';
import { Menu, X, ChevronDown, Facebook, Instagram, Youtube, Search } from 'lucide-react';
import { SiTiktok, SiWhatsapp } from 'react-icons/si';
import { CgLogIn } from 'react-icons/cg';
import { SITE } from '@/data/site';
import GlobalSearch from './GlobalSearch';

import { useDashboardPath } from '@/hooks/useDashboardPath';

// Navigation links - memoized constant
const NAV_LINKS = [
  { label: 'Home', href: '/', icon: '🏠' },
  { label: 'Departments', href: '/departments', icon: '🏢' },
  { label: 'Blog', href: '/blog', icon: '📝' },
  { label: 'Media', href: '/media', icon: '📸' },
  { label: 'Contact', href: '/contact', icon: '📞' },
  { label: 'Certificates', href: '/certificates', icon: '🏆' },
  { label: 'Affiliate Program', href: '/affiliate', icon: '🤝', mobileOnly: true },
  { label: 'Success Stories', href: '/success-stories', icon: '🌟', mobileOnly: true },
  { label: 'Organogram', href: '/organogram', icon: '🏛️', mobileOnly: true },
  { label: 'Leadership', href: '/leadership', icon: '👔', mobileOnly: true },
  { label: 'About', href: '/about', icon: 'ℹ️' },
] as const;

// Memoized Logo Component
const Logo = memo(function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group flex-shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] rounded-xl" aria-label="KhanHub Home">
      <div className="relative w-9 h-9 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-lg sm:rounded-xl bg-white border-2 border-[#D4A017] p-0.5 flex items-center justify-center shadow-lg shadow-[#D4A017]/20 transition-all duration-300 group-hover:scale-105">
        <Image
          src="/logo.webp"
          alt={`${SITE.name} Foundation Logo`}
          width={44}
          height={44}
          className="w-full h-full object-contain rounded-md sm:rounded-lg"
          priority
          loading="eager"
        />
      </div>
      <span className="font-display font-bold text-sm sm:text-lg lg:text-xl text-white transition-colors duration-300">
        Khan<span className="text-[#D4A017]">Hub</span>
      </span>
    </Link>
  );
});

// Memoized Department Category Component
const DepartmentCategory = memo(function DepartmentCategory({
  cat,
  onClose
}: {
  cat: typeof DEPARTMENT_CATEGORIES[0],
  onClose: () => void
}) {
  const categoryDepts = DEPARTMENTS.filter((d) => d.category === cat.key);
  if (categoryDepts.length === 0) return null;

  return (
    <div className="mb-5 lg:mb-6 last:mb-0">
      <div className="flex items-center gap-2 mb-3 px-1">
        <span className="text-sm lg:text-base" aria-hidden="true">{cat.icon}</span>
        <span className="text-xs lg:text-sm font-bold text-neutral-700 uppercase tracking-wider">
          {cat.label}
        </span>
        <span className="text-xs text-neutral-500">({categoryDepts.length})</span>
        <div className="flex-1 h-px bg-gradient-to-r from-neutral-300/50 to-transparent ml-2" />
      </div>
      <nav className="grid grid-cols-2 lg:grid-cols-3 gap-1.5" role="none">
        {categoryDepts.map((dept) => (
          <Link
            key={dept.slug}
            href={`/departments/${dept.slug}`}
            onClick={onClose}
            className="flex items-center gap-2.5 px-3 lg:px-3.5 py-2.5 lg:py-3 rounded-xl hover:bg-primary-50/70 hover:scale-105 transition-all duration-300 group/item border border-transparent hover:border-primary-200/50 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
            aria-label={`View ${dept.name} department`}
            role="menuitem"
          >
            <span className="text-sm lg:text-base flex-shrink-0 group-hover/item:scale-110 transition-transform" aria-hidden="true">
              {dept.icon}
            </span>
            <span className="text-xs lg:text-sm text-neutral-700 group-hover/item:text-primary-700 transition-colors font-semibold leading-tight">
              {dept.name}
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
});

export default function Navbar() {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [deptOpen, setDeptOpen] = useState(false);
  const [mobileDeptOpen, setMobileDeptOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pathname = usePathname();

  // ── Smart dashboard redirect ──────────────────────────────────────────────
  const dashboardHref = useDashboardPath();


  // Optimized scroll listener with RAF throttling
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 20);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
    setMobileDeptOpen(false);
  }, [pathname]);

  // Keyboard shortcut for search + Escape to close dropdown/mobile drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setDeptOpen(false);
        setMobileOpen(false);
        setMobileDeptOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDeptOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    } else {
      document.body.style.overflow = 'unset';
      document.body.style.touchAction = 'auto';
    }
    return () => {
      document.body.style.overflow = 'unset';
      document.body.style.touchAction = 'auto';
    };
  }, [mobileOpen]);

  // Memoized callbacks
  const handleDeptMouseEnter = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    setDeptOpen(true);
  }, []);

  const handleDeptMouseLeave = useCallback(() => {
    hoverTimeoutRef.current = setTimeout(() => {
      setDeptOpen(false);
    }, 300);
  }, []);

  const handleDeptClick = useCallback(() => {
    setDeptOpen((prev) => !prev);
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
  }, []);

  const closeDeptDropdown = useCallback(() => {
    setDeptOpen(false);
  }, []);

  const toggleMobileMenu = useCallback(() => {
    setMobileOpen((prev) => !prev);
  }, []);

  const toggleMobileDept = useCallback(() => {
    setMobileDeptOpen((prev) => !prev);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setMobileOpen(false);
    setMobileDeptOpen(false);
  }, []);

  return (
    <>
      {/* SEO: Semantic header element */}
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300 ease-out bg-[#0B0B0B]/95 backdrop-blur-2xl text-white',
          scrolled
            ? 'shadow-xl shadow-black/40 border-b border-[#D4A017]/40 py-2 sm:py-2.5 lg:py-2'
            : 'border-b border-[#262626] py-2.5 sm:py-3 lg:py-4'
        )}
        role="banner"
      >
        <div className="relative w-full max-w-[1400px] mx-auto px-3 sm:px-4 md:px-6 lg:px-8">
          <nav className="flex items-center justify-between gap-2 sm:gap-4" aria-label="Main navigation">
            {/* Logo */}
            <Logo />

            {/* Desktop/Tablet Nav */}
            <div className="hidden md:flex items-center gap-0.5 lg:gap-1 flex-1 justify-center max-w-2xl">
              {NAV_LINKS.filter(link => !(link as any).mobileOnly).map((link) =>
                link.label === 'Departments' ? (
                  // Departments dropdown
                  <div key={link.label} className="relative" ref={dropdownRef}>
                    <button
                      type="button"
                      onMouseEnter={handleDeptMouseEnter}
                      onMouseLeave={handleDeptMouseLeave}
                      onClick={handleDeptClick}
                      className={cn(
                        'flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 lg:px-4 py-1.5 sm:py-2 rounded-lg text-neutral-200 hover:text-[#D4A017] hover:bg-white/10 transition-all duration-200 text-xs sm:text-sm lg:text-base font-semibold group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]',
                        pathname?.startsWith('/departments') && 'text-[#D4A017] bg-white/10 border border-[#D4A017]/30'
                      )}
                      aria-expanded={deptOpen}
                      aria-haspopup="true"
                      aria-label="Departments menu"
                    >
                      {link.label}
                      <ChevronDown
                        className={cn(
                          'w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform duration-300',
                          deptOpen && 'rotate-180'
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    {/* Premium Dropdown */}
                    {deptOpen && (
                      <div
                        onMouseEnter={handleDeptMouseEnter}
                        onMouseLeave={handleDeptMouseLeave}
                        className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[90vw] max-w-[720px] lg:max-w-[820px] bg-white border-2 border-[#D4A017]/40 rounded-2xl shadow-2xl shadow-black/30 p-5 lg:p-7 animate-dropdown-in overflow-hidden text-[#0B0B0B]"
                        role="menu"
                      >
                        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0B0B0B] via-[#D4A017] to-[#0B0B0B]" aria-hidden="true" />

                        <div className="relative z-10">
                          <div className="grid grid-cols-2 gap-x-10 gap-y-2">
                            {/* Left Column - First 8 Departments */}
                            <div className="space-y-1">
                              <div className="px-3 mb-3 flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-[#D4A017]" />
                                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-neutral-600">Core Services</span>
                              </div>
                              {DEPARTMENTS.slice(0, 8).map((dept) => (
                                <Link
                                  key={dept.slug}
                                  href={`/departments/${dept.slug}`}
                                  onClick={closeDeptDropdown}
                                  role="menuitem"
                                  className="group flex items-center gap-4 px-3.5 py-2.5 rounded-2xl hover:bg-[#FBF6E6] transition-all duration-200 border border-transparent hover:border-[#D4A017]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0B]"
                                >
                                  <div className="w-10 h-10 rounded-xl bg-neutral-100 group-hover:bg-white flex items-center justify-center text-xl shadow-xs transition-transform group-hover:scale-105">
                                    {dept.icon}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-black text-[#0B0B0B] truncate">
                                      {dept.name}
                                    </div>
                                    <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest mt-0.5">
                                      {Array.isArray(dept.category) ? dept.category[0].replace('-', ' ') : dept.category.replace('-', ' ')}
                                    </div>
                                  </div>
                                  <ChevronDown className="w-4 h-4 text-neutral-400 -rotate-90 opacity-0 group-hover:opacity-100 transition-all" aria-hidden="true" />
                                </Link>
                              ))}
                            </div>

                            {/* Right Column - Remaining 8 Departments */}
                            <div className="space-y-1">
                              <div className="px-3 mb-3 flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-[#0B0B0B]" />
                                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-neutral-600">Community & Growth</span>
                              </div>
                              {DEPARTMENTS.slice(8, 16).map((dept) => (
                                <Link
                                  key={dept.slug}
                                  href={`/departments/${dept.slug}`}
                                  onClick={closeDeptDropdown}
                                  role="menuitem"
                                  className="group flex items-center gap-4 px-3.5 py-2.5 rounded-2xl hover:bg-[#FBF6E6] transition-all duration-200 border border-transparent hover:border-[#D4A017]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0B]"
                                >
                                  <div className="w-10 h-10 rounded-xl bg-neutral-100 group-hover:bg-white flex items-center justify-center text-xl shadow-xs transition-transform group-hover:scale-105">
                                    {dept.icon}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-black text-[#0B0B0B] truncate">
                                      {dept.name}
                                    </div>
                                    <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest mt-0.5">
                                      {Array.isArray(dept.category) ? dept.category[0].replace('-', ' ') : dept.category.replace('-', ' ')}
                                    </div>
                                  </div>
                                  <ChevronDown className="w-4 h-4 text-neutral-400 -rotate-90 opacity-0 group-hover:opacity-100 transition-all" aria-hidden="true" />
                                </Link>
                              ))}
                            </div>
                          </div>

                          <div className="mt-6 pt-5 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 px-2">
                            <div className="flex flex-wrap items-center gap-3">
                              {user && (
                                <>
                                  <Link
                                    href="/organogram"
                                    onClick={closeDeptDropdown}
                                    className="text-xs font-bold text-[#0B0B0B] hover:text-[#8A6508] underline underline-offset-4 transition-colors"
                                  >
                                    Organogram Tree
                                  </Link>
                                  <span className="text-neutral-300" aria-hidden="true">&middot;</span>
                                </>
                              )}
                              <Link
                                href="/leadership"
                                onClick={closeDeptDropdown}
                                className="text-xs font-bold text-[#0B0B0B] hover:text-[#8A6508] underline underline-offset-4 transition-colors"
                              >
                                Executive Leadership
                              </Link>
                            </div>
                            <Link
                              href="/departments"
                              onClick={closeDeptDropdown}
                              className="text-xs font-black bg-[#0B0B0B] text-[#D4A017] hover:bg-[#D4A017] hover:text-[#0B0B0B] px-4 py-2 rounded-xl transition-all flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0B]"
                            >
                              Explore All Departments
                              <Search className="w-3.5 h-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={link.label}
                    href={link.href}
                    className={cn(
                      'px-2.5 sm:px-3 lg:px-4 py-1.5 sm:py-2 rounded-lg text-neutral-200 hover:text-[#D4A017] hover:bg-white/10 transition-all duration-200 text-xs sm:text-sm lg:text-base font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]',
                      pathname === link.href && 'text-[#D4A017] bg-white/10 border border-[#D4A017]/30'
                    )}
                    aria-current={pathname === link.href ? 'page' : undefined}
                  >
                    {link.label}
                  </Link>
                )
              )}
            </div>

            {/* Search Button (Desktop/Tablet) */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl text-neutral-200 hover:text-[#D4A017] hover:bg-white/10 border border-white/15 transition-all group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
              aria-label="Open Search"
            >
              <Search className="w-4 h-4 group-hover:scale-110 transition-transform" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-widest hidden lg:inline">Search</span>
              <kbd className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/10 border border-white/20 rounded text-[10px] text-neutral-300 font-sans ml-1">
                ⌘K
              </kbd>
            </button>

            {/* Desktop/Tablet CTAs */}
            <div className="hidden md:flex items-center gap-1.5 lg:gap-2.5 flex-shrink-0">
              {user && (
                <Link
                  href={dashboardHref}
                  prefetch={false}
                  className="flex items-center gap-1.5 px-3 sm:px-3.5 lg:px-4 py-1.5 lg:py-2 rounded-lg text-xs sm:text-sm font-bold text-[#D4A017] bg-white/10 border border-[#D4A017]/50 hover:bg-[#D4A017] hover:text-[#0B0B0B] transition-all duration-200 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span aria-hidden="true">🎯</span>
                  Dashboard
                </Link>
              )}
              <Link
                href="/emergency"
                className="flex items-center gap-1.5 px-3 sm:px-3.5 lg:px-4 py-1.5 lg:py-2 rounded-lg text-xs sm:text-sm font-bold text-white bg-[#D32F2F] hover:bg-[#B71C1C] border border-red-400/50 transition-all duration-200 whitespace-nowrap shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                aria-label="Emergency Services"
              >
                <span className="animate-pulse-slow" aria-hidden="true">🚨</span>
                <span className="hidden lg:inline">Emergency</span>
              </Link>
              <Link
                href="/donate"
                prefetch={false}
                className="flex items-center gap-2 px-3 sm:px-4 lg:px-5 py-1.5 sm:py-2 lg:py-2.5 rounded-lg text-xs sm:text-sm font-black text-[#0B0B0B] bg-[#D4A017] hover:bg-[#B88912] shadow-lg shadow-[#D4A017]/20 hover:scale-105 transition-all duration-200 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span className="hidden sm:inline" aria-hidden="true">💝</span>Donate
              </Link>
              <UserMenu />
              <Link
                href="/download-app"
                className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white bg-white/10 border border-white/20 hover:border-[#D4A017] hover:text-[#D4A017] transition-all duration-200 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
                aria-label="Download Mobile App"
              >
                <Image src="/app-download.webp" alt="App" width={18} height={18} className="rounded-md" />
                <span>Download App</span>
              </Link>
            </div>

            {/* Mobile Actions Row - Clean, spacious 40px+ targets for 375px screens */}
            <div className="md:hidden flex items-center gap-1.5 flex-1 justify-end">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="min-w-[44px] min-h-[44px] px-2 rounded-xl text-neutral-200 hover:text-[#D4A017] hover:bg-white/10 transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
                aria-label="Open Search"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span className="text-[9px] font-bold uppercase tracking-tight leading-none">Search</span>
              </button>

              <Link
                href={dashboardHref}
                prefetch={false}
                className="min-w-[44px] min-h-[44px] px-2 rounded-xl text-[#D4A017] hover:bg-white/10 transition-colors flex flex-col items-center justify-center gap-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                aria-label={user ? "My Dashboard" : "Login to Portal"}
              >
                <CgLogIn className="w-4 h-4 rotate-90" aria-hidden="true" />
                <span className="text-[9px] font-bold uppercase tracking-tight leading-none whitespace-nowrap">
                  {user ? "Dash" : "Login"}
                </span>
              </Link>

              <Link
                href="/download-app"
                className="min-w-[44px] min-h-[44px] px-2 rounded-xl text-neutral-200 hover:text-[#D4A017] hover:bg-white/10 transition-colors flex flex-col items-center justify-center gap-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
                aria-label="Download Mobile App"
              >
                <Image
                  src="/app-download.webp"
                  alt="App"
                  width={15}
                  height={15}
                  className="rounded-sm"
                  priority
                />
                <span className="text-[9px] font-bold uppercase tracking-tight leading-none whitespace-nowrap">App</span>
              </Link>
            </div>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={toggleMobileMenu}
              className="md:hidden flex items-center justify-center p-2 rounded-xl group relative z-[60] text-white hover:bg-white/10 transition-all duration-200 touch-manipulation min-w-[44px] min-h-[44px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
            >
              {mobileOpen ? (
                <X className="w-6 h-6 text-[#D4A017]" aria-hidden="true" />
              ) : (
                <Menu className="w-6 h-6 text-white group-hover:text-[#D4A017]" aria-hidden="true" />
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 animate-fade-in"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      {/* Mobile Menu */}
      <nav
        id="mobile-menu"
        aria-hidden={!mobileOpen}
        className={cn(
          'md:hidden fixed top-[60px] sm:top-[64px] left-0 right-0 bottom-0 z-[45] transition-all duration-300 ease-out',
          mobileOpen ? 'translate-y-0 opacity-100 visible' : '-translate-y-full opacity-0 pointer-events-none invisible'
        )}
        aria-label="Mobile navigation"
      >
        <div className="h-full overflow-y-auto bg-[#0B0B0B] text-white border-t border-[#262626] shadow-2xl overscroll-contain">
          <div className="relative px-4 py-6 space-y-1.5">
            {NAV_LINKS.filter((link) => link.href !== '/organogram' || Boolean(user)).map((link) =>
              link.label === 'Departments' ? (
                <div key={link.label}>
                  <button
                    type="button"
                    onClick={toggleMobileDept}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl text-neutral-200 hover:bg-white/10 hover:text-[#D4A017] transition-all duration-200 group border border-transparent hover:border-[#D4A017]/30 touch-manipulation min-h-[44px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
                    aria-expanded={mobileDeptOpen}
                    aria-controls="mobile-departments"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg" aria-hidden="true">{link.icon}</span>
                      <span className="font-bold text-sm">{link.label}</span>
                    </div>
                    <ChevronDown
                      className={cn(
                        'w-4 h-4 transition-transform duration-300 text-neutral-400 group-hover:text-[#D4A017]',
                        mobileDeptOpen && 'rotate-180'
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {/* Mobile Departments Submenu - Simplified List */}
                  {mobileDeptOpen && (
                    <div id="mobile-departments" className="mt-2 ml-4 pl-4 border-l-2 border-[#D4A017]/50 space-y-1 animate-fade-in">
                      <div className="grid grid-cols-1 gap-1">
                        {DEPARTMENTS.map((dept) => (
                          <Link
                            key={dept.slug}
                            href={`/departments/${dept.slug}`}
                            onClick={closeMobileMenu}
                            className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/10 transition-all duration-200 group/dept border border-transparent hover:border-[#D4A017]/30 touch-manipulation min-h-[44px]"
                          >
                            <span className="text-xl flex-shrink-0" aria-hidden="true">
                              {dept.icon}
                            </span>
                            <div className="flex-1">
                              <span className="text-sm text-white group-hover/dept:text-[#D4A017] transition-colors font-bold leading-tight block">
                                {dept.name}
                              </span>
                              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block">
                                {Array.isArray(dept.category) ? dept.category[0].replace('-', ' ') : dept.category.replace('-', ' ')}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                      <Link
                        href="/departments"
                        onClick={closeMobileMenu}
                        className="flex items-center gap-2 px-3 py-3 rounded-xl text-[#D4A017] hover:bg-white/10 transition-all duration-200 text-sm font-bold mt-2 border border-[#D4A017]/40 touch-manipulation min-h-[44px]"
                      >
                        View All Departments
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                        </svg>
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={closeMobileMenu}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3.5 rounded-xl text-neutral-200 hover:bg-white/10 hover:text-[#D4A017] transition-all duration-200 group border border-transparent hover:border-[#D4A017]/30 touch-manipulation min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]',
                    pathname === link.href && 'bg-[#D4A017] text-[#0B0B0B] border-[#D4A017]'
                  )}
                  aria-current={pathname === link.href ? 'page' : undefined}
                >
                  <span className="text-lg" aria-hidden="true">{link.icon}</span>
                  <span className="font-bold text-sm">{link.label}</span>
                </Link>
              )
            )}

            {/* Mobile CTAs */}
            <div className="pt-4 mt-4 border-t border-[#262626] space-y-2.5">
              {user && (
                <Link
                  href={dashboardHref}
                  prefetch={false}
                  onClick={closeMobileMenu}
                  className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl bg-white/10 border border-[#D4A017]/50 text-[#D4A017] hover:bg-[#D4A017] hover:text-[#0B0B0B] text-sm font-bold transition-all duration-200 touch-manipulation min-h-[48px]"
                >
                  <span aria-hidden="true">🎯</span>
                  My Dashboard
                </Link>
              )}
              <Link
                href="/emergency"
                onClick={closeMobileMenu}
                className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl bg-[#D32F2F] hover:bg-[#B71C1C] text-white border border-red-400/50 text-sm font-bold transition-all duration-200 touch-manipulation min-h-[44px]"
              >
                <span className="animate-pulse-slow text-lg" aria-hidden="true">🚨</span>
                <span>Emergency Services</span>
              </Link>
              <Link
                href="/donate"
                prefetch={false}
                onClick={closeMobileMenu}
                className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-black text-[#0B0B0B] bg-[#D4A017] hover:bg-[#B88912] shadow-lg shadow-[#D4A017]/20 transition-all duration-200 touch-manipulation min-h-[44px]"
              >
                <span aria-hidden="true">💝</span> Donate Now
              </Link>
              <Link
                href="/download-app"
                onClick={closeMobileMenu}
                className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl bg-[#171717] border border-[#262626] text-white hover:border-[#D4A017] hover:text-[#D4A017] text-sm font-bold transition-all duration-200 touch-manipulation min-h-[44px]"
              >
                <Image src="/app-download.webp" alt="App" width={20} height={20} className="rounded-md" />
                Download Mobile App
              </Link>

              <div className="flex flex-col items-center gap-4 pt-4 border-t border-[#262626]">
                <UserMenu />
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {Object.entries(SITE.social).map(([platform, url]) => {
                    if (!url) return null;
                    const Icon = platform === 'facebook' ? Facebook :
                      platform === 'instagram' ? Instagram :
                        platform === 'youtube' ? Youtube :
                          platform === 'tiktok' ? SiTiktok :
                            platform === 'whatsapp' ? SiWhatsapp : null;
                    if (!Icon) return null;
                    return (
                      <a
                        key={platform}
                        href={url || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 rounded-full bg-[#171717] text-neutral-200 hover:bg-[#D4A017] hover:text-[#0B0B0B] transition-colors border border-[#262626] flex items-center justify-center"
                        aria-label={platform}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </a>
                    );
                  })}
                  <a
                    href="/download-app"
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white text-[#0B0B0B] border border-[#D4A017]/60 flex-shrink-0 font-bold text-xs min-h-[40px]"
                    aria-label="Download Mobile App"
                  >
                    <Image src="/app-download.webp" alt="Download App" width={16} height={16} className="rounded-sm" />
                    <span>App</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Global Search Overlay */}
      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Custom animations */}
      <style jsx global>{`
        @keyframes dropdown-in {
          from {
            opacity: 0;
            transform: translateY(-10px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .animate-dropdown-in {
          animation: dropdown-in 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes pulse-slow {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.6;
          }
        }

        .animate-pulse-slow {
          animation: pulse-slow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .animate-dropdown-in,
          .animate-pulse-slow {
            animation: none;
          }
        }

        /* Improve touch target sizes on mobile */
        @media (max-width: 768px) {
          .touch-manipulation {
            touch-action: manipulation;
            -webkit-tap-highlight-color: transparent;
          }
          input, select, textarea {
            font-size: 16px;
          }
        }
      `}</style>
    </>
  );
}
