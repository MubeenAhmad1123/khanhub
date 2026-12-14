'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { WelfareRole } from '@/types/welfare';

interface NavItem {
  label: string;
  href: string;
  roles: WelfareRole[];
}

const navItems: NavItem[] = [
  { label: 'Family View', href: '/departments/welfare/dashboard/family', roles: ['family'] },
  { label: 'Staff Dashboard', href: '/departments/welfare/dashboard/staff', roles: ['staff'] },
  { label: 'Cashier Dashboard', href: '/departments/welfare/dashboard/cashier', roles: ['cashier', 'superadmin'] },
  { label: 'Admin Overview', href: '/departments/welfare/dashboard/admin', roles: ['admin', 'superadmin'] },
  { label: 'Children', href: '/departments/welfare/dashboard/admin/children', roles: ['admin', 'superadmin'] },
  { label: 'Donors', href: '/departments/welfare/dashboard/admin/donors', roles: ['admin', 'superadmin'] },
  { label: 'Donor Tree', href: '/departments/welfare/dashboard/admin/donor-tree', roles: ['admin', 'superadmin'] },
  { label: 'Staff Management', href: '/departments/welfare/dashboard/admin/staff', roles: ['admin', 'superadmin'] },
  { label: 'Finance', href: '/departments/welfare/dashboard/admin/finance', roles: ['admin', 'superadmin'] },
  { label: 'Reports', href: '/departments/welfare/dashboard/admin/reports', roles: ['admin', 'superadmin'] },
  { label: 'Approvals', href: '/departments/welfare/dashboard/superadmin/approvals', roles: ['superadmin'] },
];

export default function WelfareSidebar({ role, childId }: { role: WelfareRole, childId?: string }) {
  const pathname = usePathname();

  const filteredNav = navItems.filter(item => item.roles.includes(role));

  return (
    <aside className="w-64 bg-[#0B0B0B] text-white border-r border-white/10 flex-shrink-0 flex flex-col min-h-screen">
      <div className="p-6 border-b border-white/10 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-white border border-[#D4A017] p-1 flex items-center justify-center flex-shrink-0">
          <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
        </div>
        <span className="font-bold text-[#D4A017] text-lg">Welfare Portal</span>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {filteredNav.map((item) => {
          let href = item.href;
          if (item.label === 'Family View' && childId) {
            href = `${item.href}/${childId}`;
          }
          const isActive = pathname === href;
          return (
            <Link
              key={item.href}
              href={href}
              className={`flex items-center px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive 
                  ? 'bg-[#D4A017] text-[#0B0B0B] font-bold shadow-sm' 
                  : 'text-neutral-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 mt-auto border-t border-white/10">
        <button 
          type="button"
          onClick={() => {
            localStorage.removeItem('welfare_session');
            window.location.href = '/departments/welfare/login';
          }}
          className="w-full text-left px-4 py-3 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 rounded-xl transition-colors font-medium cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
}
