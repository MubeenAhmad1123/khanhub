'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RehabRole } from '@/types/rehab';

interface NavItem {
  label: string;
  href: string;
  roles: RehabRole[];
}

const navItems: NavItem[] = [
  { label: 'Family View', href: '/departments/rehab/dashboard/family', roles: ['family'] },
  { label: 'Staff Dashboard', href: '/departments/rehab/dashboard/staff', roles: ['staff'] },
  { label: 'Cashier Dashboard', href: '/departments/rehab/dashboard/cashier', roles: ['cashier', 'superadmin'] },
  { label: 'Admin Overview', href: '/departments/rehab/dashboard/admin', roles: ['admin', 'superadmin'] },
  { label: 'Patients', href: '/departments/rehab/dashboard/admin/patients', roles: ['admin', 'superadmin'] },
  { label: 'Staff Management', href: '/departments/rehab/dashboard/admin/staff', roles: ['admin', 'superadmin'] },
  { label: 'Finance', href: '/departments/rehab/dashboard/admin/finance', roles: ['admin', 'superadmin'] },
  { label: 'Reports', href: '/departments/rehab/dashboard/admin/reports', roles: ['admin', 'superadmin'] },
  { label: 'Approvals', href: '/departments/rehab/dashboard/superadmin/approvals', roles: ['superadmin'] },
];

export default function RehabSidebar({ role, patientId }: { role: RehabRole, patientId?: string }) {
  const pathname = usePathname();

  const filteredNav = navItems.filter(item => item.roles.includes(role));

  return (
    <aside className="w-64 bg-[#0B0B0B] text-white border-r border-white/10 flex-shrink-0 flex flex-col min-h-screen">
      <div className="p-6 border-b border-white/10 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-white border border-[#D4A017] p-1 flex items-center justify-center flex-shrink-0">
          <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
        </div>
        <span className="font-bold text-[#D4A017] text-lg">Rehab Portal</span>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {filteredNav.map((item) => {
          let href = item.href;
          if (item.label === 'Family View' && patientId) {
            href = `${item.href}/${patientId}`;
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
            localStorage.removeItem('rehab_session');
            window.location.href = '/departments/rehab/login';
          }}
          className="w-full text-left px-4 py-3 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 rounded-xl transition-colors font-medium cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
}
