// src/components/layout/UserMenu.tsx (CREATE THIS FILE)
'use client';

import { useAuth } from '@/hooks/useAuth';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useRef, useEffect } from 'react';
import { canAccessHqPortal } from '@/lib/hqPortalAccess';

export default function UserMenu() {
    const { user, loading, signOut } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const showHqButton = canAccessHqPortal(user?.email);
    const dashboardHref = showHqButton ? '/hq/dashboard/superadmin/finance' : '/dashboard';

    // Close menu on outside click or Escape
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        function handleEsc(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEsc);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEsc);
        };
    }, []);

    // Loading state
    if (loading) {
        return <div className="w-10 h-10 rounded-full bg-white/15 animate-pulse" />;
    }

    // Not signed in
    if (!user) {
        return (
            <Link
                href="/auth/signin"
                prefetch={false}
                className="px-4 lg:px-5 py-2.5 bg-[#D4A017] hover:bg-[#B88912] text-[#0B0B0B] rounded-xl font-black shadow-md shadow-[#D4A017]/20 hover:scale-105 transition-all duration-300 inline-flex items-center gap-2 group whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
                <div className="w-6 h-6 rounded-lg bg-[#0B0B0B]/15 flex items-center justify-center group-hover:rotate-12 transition-transform">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                  </svg>
                </div>
                Portal Access
            </Link>
        );
    }

    // Signed in - show profile dropdown
    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                aria-expanded={isOpen}
                aria-haspopup="menu"
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/10 transition-all duration-300 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
            >
                <div className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-[#D4A017]/70 group-hover:border-[#D4A017] transition-all">
                    {user.photoURL ? (
                        <Image
                            src={user.photoURL}
                            alt={`${user.displayName || 'User'}'s Profile Picture`}
                            fill
                            className="object-cover"
                        />
                    ) : (
                        <div className="w-full h-full bg-[#D4A017] flex items-center justify-center text-[#0B0B0B] font-black">
                            {user.displayName?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase() || 'U'}
                        </div>
                    )}
                </div>
                <div className="hidden md:block text-left">
                    <p className="text-sm font-semibold text-white line-clamp-1">
                        {user.displayName || 'User'}
                    </p>
                    <p className="text-xs text-neutral-300 line-clamp-1">
                        {user.email}
                    </p>
                </div>
                <svg
                    className={`w-4 h-4 text-neutral-300 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border-2 border-neutral-200 overflow-hidden z-50"
                >
                    {/* User Info */}
                    <div className="p-4 bg-gradient-to-br from-[#FBF6E6] to-white border-b border-neutral-200">
                        <div className="flex items-center gap-3">
                            <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-[#D4A017] shadow-md">
                                {user.photoURL ? (
                                    <Image src={user.photoURL} alt={`${user.displayName || 'User'}'s Profile Picture`} fill className="object-cover" />
                                ) : (
                                    <div className="w-full h-full bg-[#0B0B0B] flex items-center justify-center text-[#D4A017] font-bold text-lg">
                                        {user.displayName?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase()}
                                    </div>
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-[#0B0B0B] truncate">{user.displayName || 'User'}</p>
                                <p className="text-xs text-neutral-600 truncate">{user.email}</p>
                            </div>
                        </div>
                    </div>

                    {/* Menu Items */}
                    <div className="py-2">
                        <Link href="/profile" role="menuitem" className="flex items-center gap-3 px-4 py-3 hover:bg-[#F7F7F5] transition-colors group" onClick={() => setIsOpen(false)}>
                            <svg className="w-5 h-5 text-neutral-500 group-hover:text-[#0B0B0B]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            <span className="text-sm font-medium text-neutral-700 group-hover:text-[#0B0B0B]">My Profile</span>
                        </Link>
                        <Link href={dashboardHref} prefetch={false} role="menuitem" className="flex items-center gap-3 px-4 py-3 hover:bg-[#F7F7F5] transition-colors group" onClick={() => setIsOpen(false)}>
                            <svg className="w-5 h-5 text-neutral-500 group-hover:text-[#0B0B0B]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                            </svg>
                            <span className="text-sm font-medium text-neutral-700 group-hover:text-[#0B0B0B]">Dashboard</span>
                        </Link>
                        <Link href="/organogram" prefetch={false} role="menuitem" className="flex items-center gap-3 px-4 py-3 hover:bg-[#F7F7F5] transition-colors group" onClick={() => setIsOpen(false)}>
                            <svg className="w-5 h-5 text-neutral-500 group-hover:text-[#0B0B0B]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
                            </svg>
                            <span className="text-sm font-medium text-neutral-700 group-hover:text-[#0B0B0B]">Organogram</span>
                        </Link>
                        {showHqButton && (
                            <Link href="/hq/login" role="menuitem" className="flex items-center gap-3 px-4 py-3 hover:bg-[#FBF6E6] transition-colors group" onClick={() => setIsOpen(false)}>
                                <svg className="w-5 h-5 text-[#8A6508] group-hover:text-[#0B0B0B]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 1.343-3 3v5h6v-5c0-1.657-1.343-3-3-3zm0 0V6a3 3 0 116 0v2m-6 0h6M5 11h2m10 0h2M7 19h10a2 2 0 002-2v-6a2 2 0 00-2-2H7a2 2 0 00-2 2v6a2 2 0 002 2z" />
                                </svg>
                                <span className="text-sm font-medium text-[#0B0B0B]">Login to HQ</span>
                            </Link>
                        )}
                    </div>

                    {/* Sign Out */}
                    <div className="border-t border-neutral-100 py-2">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                signOut();
                                setIsOpen(false);
                            }}
                            className="flex items-center gap-3 px-4 py-3 w-full hover:bg-red-50 transition-colors group cursor-pointer"
                        >
                            <svg className="w-5 h-5 text-neutral-500 group-hover:text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="text-sm font-medium text-neutral-700 group-hover:text-red-600">Sign Out</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
