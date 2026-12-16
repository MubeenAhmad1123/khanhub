'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Network,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  ArrowUpRight,
} from 'lucide-react';
import {
  CENTRAL_DEPARTMENTS,
  EXECUTIVE_CHAIN,
  PROJECT_UNITS,
  type CentralDepartmentConfig,
  type ExecutiveNodeConfig,
  type ProjectUnitConfig,
  type PublicStaffMember,
} from '@/data/leadership';
import type { PublicOrganogramData } from '@/lib/publicOrganogram';
import { cn } from '@/lib/utils';

type SelectionTarget =
  | { kind: 'executive'; item: ExecutiveNodeConfig }
  | { kind: 'project'; item: ProjectUnitConfig }
  | { kind: 'central'; item: CentralDepartmentConfig };

interface OrganogramSectionProps {
  data: PublicOrganogramData;
  variant?: 'homepage' | 'fullpage';
}

export function OrganogramSection({
  data,
  variant = 'homepage',
}: OrganogramSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [selection, setSelection] = useState<SelectionTarget>({
    kind: 'project',
    item: PROJECT_UNITS[0],
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const allExpanded = useMemo(
    () => PROJECT_UNITS.every((u) => Boolean(expandedUnits[u.key])),
    [expandedUnits]
  );

  const handleToggleAll = () => {
    const nextState = !allExpanded;
    const updated: Record<string, boolean> = {};
    PROJECT_UNITS.forEach((u) => {
      updated[u.key] = nextState;
    });
    setExpandedUnits(updated);
  };

  const toggleUnitExpanded = (key: string) => {
    setExpandedUnits((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Flat public directory entries matching search query (name / designation / unit only)
  const searchMatches = useMemo(() => {
    if (!normalizedQuery) return [];
    const results: Array<PublicStaffMember & { unitLabel: string }> = [];

    PROJECT_UNITS.forEach((unit) => {
      (data.projectUnits[unit.key] || []).forEach((member) => {
        if (
          member.name.toLowerCase().includes(normalizedQuery) ||
          member.designation.toLowerCase().includes(normalizedQuery) ||
          unit.name.toLowerCase().includes(normalizedQuery)
        ) {
          results.push({ ...member, unitLabel: unit.shortName });
        }
      });
    });

    CENTRAL_DEPARTMENTS.forEach((dept) => {
      (data.centralDepartments[dept.key] || []).forEach((member) => {
        if (
          member.name.toLowerCase().includes(normalizedQuery) ||
          member.designation.toLowerCase().includes(normalizedQuery) ||
          dept.name.toLowerCase().includes(normalizedQuery)
        ) {
          results.push({ ...member, unitLabel: dept.shortName });
        }
      });
    });

    EXECUTIVE_CHAIN.forEach((exec) => {
      const execMembers = data.executives[exec.id] || [];
      if (execMembers.length > 0) {
        execMembers.forEach((member) => {
          if (
            member.name.toLowerCase().includes(normalizedQuery) ||
            member.designation.toLowerCase().includes(normalizedQuery) ||
            exec.title.toLowerCase().includes(normalizedQuery)
          ) {
            results.push({ ...member, unitLabel: exec.subtitle });
          }
        });
      } else if (
        exec.holderName.toLowerCase().includes(normalizedQuery) ||
        exec.title.toLowerCase().includes(normalizedQuery) ||
        exec.subtitle.toLowerCase().includes(normalizedQuery)
      ) {
        results.push({
          id: `exec-fallback-${exec.id}`,
          name: exec.holderName,
          designation: exec.holderDesignation,
          tier: 'manager',
          unitKey: exec.id,
          unitLabel: exec.subtitle,
        });
      }
    });

    return results.slice(0, 24);
  }, [data, normalizedQuery]);

  const selectedMembers = useMemo((): PublicStaffMember[] => {
    if (selection.kind === 'executive') {
      const live = data.executives[selection.item.id] || [];
      if (live.length > 0) return live;
      return [
        {
          id: `static-${selection.item.id}`,
          name: selection.item.holderName,
          designation: selection.item.holderDesignation,
          tier: 'manager',
          unitKey: selection.item.id,
        },
      ];
    }
    if (selection.kind === 'project') {
      return data.projectUnits[selection.item.key] || [];
    }
    return data.centralDepartments[selection.item.key] || [];
  }, [data, selection]);

  const ceoNode = EXECUTIVE_CHAIN[0];
  const mdNode = EXECUTIVE_CHAIN[1];
  const edNode = EXECUTIVE_CHAIN[2];
  const fdNode = EXECUTIVE_CHAIN[3];
  const gmNode = EXECUTIVE_CHAIN[4];

  return (
    <section
      id="organogram"
      aria-labelledby="organogram-heading"
      className={cn(
        'relative overflow-hidden bg-[#F7F7F5] border-y border-neutral-200 px-4',
        variant === 'homepage' ? 'py-14 sm:py-20 lg:py-24' : 'py-10 sm:py-16'
      )}
    >
      {/* Subtle Ambient Gold Glow */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[38rem] h-56 rounded-full bg-[#D4A017]/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto relative z-10 space-y-8 sm:space-y-10">
        {/* Top Institutional Banner */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-neutral-200">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white border-2 border-[#D4A017] p-0.5 flex-shrink-0 overflow-hidden shadow-md">
              <Image
                src="/logo-circle.webp"
                alt="Khan Hub Group of Companies"
                width={64}
                height={64}
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B0B0B] border border-[#D4A017]/50 mb-2">
                <Network className="w-3.5 h-3.5 text-[#D4A017]" aria-hidden="true" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4A017] font-display">
                  Organizational Structure
                </span>
              </div>
              <h2
                id="organogram-heading"
                className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-[#0B0B0B] leading-tight"
              >
                Khan Hub Group of Companies
              </h2>
              <p className="text-sm sm:text-base font-medium text-[#8A6508] mt-1">
                Dreams into Reality &mdash; Interactive Governance &amp; Team Tree
              </p>
            </div>
          </div>

          {/* Search & Expand Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search
                className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find employee or designation..."
                aria-label="Search employee name, designation, or department"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-neutral-300 text-sm text-[#0B0B0B] placeholder:text-neutral-500 focus:outline-none focus:border-[#0B0B0B] focus:ring-2 focus:ring-[#D4A017]/40 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear organogram search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-[#0B0B0B]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleAll}
              aria-expanded={allExpanded}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B0B0B] text-[#D4A017] border border-[#D4A017]/50 hover:bg-[#D4A017] hover:text-[#0B0B0B] text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              {allExpanded ? (
                <>
                  <ChevronsDownUp className="w-4 h-4" aria-hidden="true" />
                  Collapse Units
                </>
              ) : (
                <>
                  <ChevronsUpDown className="w-4 h-4" aria-hidden="true" />
                  Expand All Units
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Search Filter Results Banner (Name + Designation + Unit ONLY) */}
        {normalizedQuery && (
          <div
            className="bg-white rounded-2xl border-2 border-[#D4A017]/60 p-4 sm:p-5 shadow-md"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="font-display font-bold text-sm sm:text-base text-[#0B0B0B]">
                Matching Team Directory ({searchMatches.length})
              </h3>
              <span className="text-xs text-neutral-600">
                Showing public name &amp; designation only
              </span>
            </div>
            {searchMatches.length === 0 ? (
              <p className="text-sm text-neutral-600">
                No public staff records matched &ldquo;{searchQuery}&rdquo;. Try searching a role
                such as Manager, Doctor, Teacher, Admin, or Counselor.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {searchMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-neutral-200"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#0B0B0B] truncate">{m.name}</p>
                      <p className="text-xs font-medium text-[#8A6508] truncate">
                        {m.designation}
                      </p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-md bg-white border border-neutral-200 text-[10px] font-bold uppercase tracking-wider text-neutral-700">
                      {m.unitLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Main Organogram Tree + Interactive Inspector Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT / MAIN: Visual Interactive Organization Tree */}
          <div className="xl:col-span-8 space-y-6">
            {/* Level 1-4: Executive Reporting Chain */}
            <div className="bg-white rounded-3xl border border-neutral-200 p-5 sm:p-7 shadow-sm">
              <div className="flex flex-col items-center">
                {/* CEO */}
                <button
                  type="button"
                  onClick={() => setSelection({ kind: 'executive', item: ceoNode })}
                  className={cn(
                    'w-full max-w-sm rounded-2xl bg-[#0B0B0B] text-white px-5 py-3.5 text-center border-2 transition-all cursor-pointer shadow-md',
                    selection.kind === 'executive' && selection.item.id === 'ceo'
                      ? 'border-[#D4A017] ring-4 ring-[#D4A017]/25'
                      : 'border-[#D4A017]/50 hover:border-[#D4A017]'
                  )}
                >
                  <span className="block text-base sm:text-lg font-display font-bold text-[#D4A017]">
                    {ceoNode.title}
                  </span>
                  <span className="block text-xs text-neutral-200">
                    ({ceoNode.subtitle}) &middot; {ceoNode.holderName}
                  </span>
                </button>

                {/* Vertical Connector */}
                <div className="w-0.5 h-5 bg-[#D4A017]" aria-hidden="true" />

                {/* MD */}
                <button
                  type="button"
                  onClick={() => setSelection({ kind: 'executive', item: mdNode })}
                  className={cn(
                    'w-full max-w-sm rounded-2xl bg-[#0B0B0B] text-white px-5 py-3.5 text-center border-2 transition-all cursor-pointer shadow-md',
                    selection.kind === 'executive' && selection.item.id === 'md'
                      ? 'border-[#D4A017] ring-4 ring-[#D4A017]/25'
                      : 'border-[#D4A017]/50 hover:border-[#D4A017]'
                  )}
                >
                  <span className="block text-base sm:text-lg font-display font-bold text-[#D4A017]">
                    {mdNode.title}
                  </span>
                  <span className="block text-xs text-neutral-200">
                    ({mdNode.subtitle}) &middot; {mdNode.holderName}
                  </span>
                </button>

                {/* Split Connector to ED & Finance Director */}
                <div className="w-0.5 h-4 bg-[#0B0B0B]" aria-hidden="true" />
                <div className="hidden sm:block w-2/3 h-0.5 bg-[#0B0B0B]" aria-hidden="true" />

                {/* Executive Director + Finance Director */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 w-full max-w-2xl mt-3 sm:mt-0">
                  {[edNode, fdNode].map((dir) => {
                    const isSelected =
                      selection.kind === 'executive' && selection.item.id === dir.id;
                    return (
                      <div key={dir.id} className="flex flex-col items-center">
                        <div className="hidden sm:block w-0.5 h-4 bg-[#0B0B0B]" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => setSelection({ kind: 'executive', item: dir })}
                          className={cn(
                            'w-full rounded-2xl bg-[#FBF6E6] text-[#0B0B0B] px-4 py-3 text-center border-2 transition-all cursor-pointer shadow-xs',
                            isSelected
                              ? 'border-[#0B0B0B] ring-4 ring-[#D4A017]/30'
                              : 'border-[#D4A017]/60 hover:border-[#0B0B0B]'
                          )}
                        >
                          <span className="block text-sm sm:text-base font-display font-bold">
                            {dir.title}
                          </span>
                          <span className="block text-xs font-medium text-[#8A6508]">
                            ({dir.subtitle})
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Merge Connector to GM */}
                <div className="hidden sm:block w-2/3 h-0.5 bg-[#0B0B0B] mt-3" aria-hidden="true" />
                <div className="w-0.5 h-4 bg-[#0B0B0B]" aria-hidden="true" />

                {/* GM */}
                <button
                  type="button"
                  onClick={() => setSelection({ kind: 'executive', item: gmNode })}
                  className={cn(
                    'w-full max-w-xs rounded-2xl bg-[#0B0B0B] text-white px-5 py-3 text-center border-2 transition-all cursor-pointer shadow-md',
                    selection.kind === 'executive' && selection.item.id === 'gm'
                      ? 'border-[#D4A017] ring-4 ring-[#D4A017]/25'
                      : 'border-[#D4A017]/50 hover:border-[#D4A017]'
                  )}
                >
                  <span className="block text-base font-display font-bold text-[#D4A017]">
                    {gmNode.title}
                  </span>
                  <span className="block text-xs text-neutral-200">({gmNode.subtitle})</span>
                </button>

                <div className="w-0.5 h-5 bg-[#D4A017]" aria-hidden="true" />
              </div>

              {/* Level 5: 6 Operational Project Units under GM */}
              <div className="border-t-2 border-[#D4A017]/60 pt-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-display font-bold text-xs sm:text-sm uppercase tracking-widest text-[#0B0B0B]">
                    Operational Project Units (6)
                  </h3>
                  <span className="text-xs font-semibold text-[#8A6508]">
                    Click any unit to inspect team &amp; designations
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {PROJECT_UNITS.map((unit) => {
                    const members = data.projectUnits[unit.key] || [];
                    const isOpen = Boolean(expandedUnits[unit.key]);
                    const isSelected =
                      selection.kind === 'project' && selection.item.key === unit.key;
                    const managers = members.filter((m) => m.tier === 'manager');
                    const admins = members.filter((m) => m.tier === 'admin');
                    const staff = members.filter((m) => m.tier === 'staff');

                    const hasSearchMatch =
                      normalizedQuery.length > 0 &&
                      (unit.name.toLowerCase().includes(normalizedQuery) ||
                        members.some(
                          (m) =>
                            m.name.toLowerCase().includes(normalizedQuery) ||
                            m.designation.toLowerCase().includes(normalizedQuery)
                        ));

                    return (
                      <article
                        key={unit.key}
                        className={cn(
                          'rounded-2xl bg-[#F7F7F5] border-2 transition-all overflow-hidden flex flex-col',
                          isSelected
                            ? 'border-[#0B0B0B] ring-2 ring-[#D4A017]/50 shadow-md'
                            : hasSearchMatch
                              ? 'border-[#D4A017] shadow-sm'
                              : 'border-neutral-200 hover:border-[#D4A017]'
                        )}
                      >
                        {/* Unit Header Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setSelection({ kind: 'project', item: unit });
                            toggleUnitExpanded(unit.key);
                          }}
                          aria-expanded={isOpen}
                          className="w-full bg-[#0B0B0B] text-white px-4 py-3 text-left flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="block font-display font-bold text-xs sm:text-sm text-white leading-snug">
                              {unit.name}
                            </span>
                            <span className="block text-[11px] font-semibold text-[#D4A017] mt-0.5">
                              {members.length > 0
                                ? `${members.length} Active Staff`
                                : '3-Tier Operations Line'}
                            </span>
                          </div>
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-[#D4A017] shrink-0" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#D4A017] shrink-0" aria-hidden="true" />
                          )}
                        </button>

                        {/* 3-Tier Line Summary / Expanded Preview */}
                        <div className="p-3.5 space-y-2 text-xs">
                          {[
                            { label: 'Project Manager', items: managers },
                            { label: 'Project Admin', items: admins },
                            { label: 'Project Staff', items: staff },
                          ].map((tier, tIdx) => (
                            <div
                              key={tier.label}
                              className="rounded-xl bg-white border border-neutral-200 px-3 py-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#0B0B0B]">
                                  {tIdx > 0 && (
                                    <span className="text-[#8A6508] mr-1" aria-hidden="true">
                                      &darr;
                                    </span>
                                  )}
                                  {tier.label}
                                </span>
                                {tier.items.length > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#FBF6E6] text-[#8A6508] text-[10px] font-bold">
                                    {tier.items.length}
                                  </span>
                                )}
                              </div>

                              {isOpen && (
                                <div className="mt-2 pt-2 border-t border-neutral-100 space-y-1">
                                  {tier.items.length === 0 ? (
                                    <p className="text-[11px] text-neutral-500">
                                      Unit {tier.label.toLowerCase()} line
                                    </p>
                                  ) : (
                                    tier.items.slice(0, 6).map((person) => (
                                      <div
                                        key={person.id}
                                        className="flex items-center justify-between gap-2 text-[11px]"
                                      >
                                        <span className="font-semibold text-[#0B0B0B] truncate">
                                          {person.name}
                                        </span>
                                        <span className="text-[#8A6508] shrink-0 truncate max-w-[48%]">
                                          {person.designation}
                                        </span>
                                      </div>
                                    ))
                                  )}
                                  {tier.items.length > 6 && (
                                    <button
                                      type="button"
                                      onClick={() => setSelection({ kind: 'project', item: unit })}
                                      className="text-[11px] font-bold text-[#8A6508] hover:text-[#0B0B0B] underline cursor-pointer"
                                    >
                                      +{tier.items.length - 6} more in inspector
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Level 6: Support & Central Departments (10) */}
            <div className="bg-white rounded-3xl border border-neutral-200 p-5 sm:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-lg bg-[#0B0B0B] text-[#D4A017] text-[11px] font-bold uppercase tracking-widest">
                    Support &amp; Central Departments
                  </span>
                </div>
                <span className="text-xs font-medium text-neutral-600">
                  Select a department to view team roles
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {CENTRAL_DEPARTMENTS.map((dept) => {
                  const members = data.centralDepartments[dept.key] || [];
                  const isSelected =
                    selection.kind === 'central' && selection.item.key === dept.key;
                  return (
                    <button
                      key={dept.key}
                      type="button"
                      onClick={() => setSelection({ kind: 'central', item: dept })}
                      className={cn(
                        'p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[76px]',
                        isSelected
                          ? 'bg-[#0B0B0B] text-white border-[#D4A017] ring-2 ring-[#D4A017]/40'
                          : 'bg-[#F7F7F5] text-[#0B0B0B] border-neutral-200 hover:border-[#D4A017] hover:bg-[#FBF6E6]'
                      )}
                    >
                      <span className="text-xs font-bold leading-snug block">{dept.name}</span>
                      <span
                        className={cn(
                          'text-[10px] font-semibold mt-1.5',
                          isSelected ? 'text-[#D4A017]' : 'text-[#8A6508]'
                        )}
                      >
                        {members.length > 0 ? `${members.length} Member${members.length > 1 ? 's' : ''}` : 'Central Unit'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR: Interactive Unit / Team Designation Inspector */}
          <aside className="xl:col-span-4 xl:sticky xl:top-24 bg-white rounded-3xl border-2 border-[#0B0B0B] shadow-lg overflow-hidden">
            <div className="bg-[#0B0B0B] text-white p-5 sm:p-6 border-b-2 border-[#D4A017]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="px-2.5 py-1 rounded-full bg-[#D4A017] text-[#0B0B0B] text-[10px] font-black uppercase tracking-widest">
                  {selection.kind === 'executive'
                    ? 'Executive Office'
                    : selection.kind === 'project'
                      ? 'Project Unit'
                      : 'Central Support'}
                </span>
                <ShieldCheck className="w-5 h-5 text-[#D4A017]" aria-hidden="true" />
              </div>

              <h3 className="font-display font-bold text-lg sm:text-xl text-white">
                {selection.kind === 'executive'
                  ? `${selection.item.title} (${selection.item.subtitle})`
                  : selection.item.name}
              </h3>

              <p className="text-xs sm:text-sm text-neutral-300 mt-1.5 leading-relaxed">
                {selection.kind === 'executive'
                  ? selection.item.scope
                  : selection.item.focus}
              </p>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Public Roster (Name + Designation ONLY) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="font-display font-bold text-sm text-[#0B0B0B] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#8A6508]" aria-hidden="true" />
                    Personnel &amp; Designations
                  </h4>
                  <span className="text-xs font-bold text-[#8A6508]">
                    {selectedMembers.length} listed
                  </span>
                </div>

                {selectedMembers.length === 0 ? (
                  <div className="rounded-2xl bg-[#F7F7F5] border border-neutral-200 p-4 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                    {selection.kind === 'project' ? (
                      <>
                        Reporting Structure: <strong>Project Manager</strong> &rarr;{' '}
                        <strong>Project Admin</strong> &rarr; <strong>Project Staff</strong>.
                        {!data.isLiveData && (
                          <span className="block text-xs text-neutral-500 mt-2">
                            Live employee names &amp; designations sync automatically from production
                            records.
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        Part of Khan Hub&apos;s Central Support &amp; Governance Division serving all
                        six operational units.
                      </>
                    )}
                  </div>
                ) : (
                  <ul className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {selectedMembers.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-neutral-200"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#0B0B0B] text-[#D4A017] flex items-center justify-center text-xs font-bold shrink-0">
                            <UserCheck className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#0B0B0B] truncate">
                              {member.name}
                            </p>
                            <p className="text-xs font-medium text-[#8A6508] truncate">
                              {member.designation}
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Unit Links */}
              <div className="pt-4 border-t border-neutral-200 flex flex-col gap-2.5">
                {selection.kind !== 'executive' && selection.item.deptSlug && (
                  <Link
                    href={`/departments/${selection.item.deptSlug}`}
                    className="inline-flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl bg-[#D4A017] text-[#0B0B0B] hover:bg-[#E2BE4C] font-bold text-sm transition-colors"
                  >
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                    Explore {selection.item.shortName}
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                )}

                {variant === 'homepage' && (
                  <Link
                    href="/organogram"
                    className="inline-flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl bg-[#0B0B0B] text-white hover:bg-[#171717] border border-[#D4A017]/50 font-bold text-sm transition-colors"
                  >
                    Open Full Organogram Page
                    <ArrowUpRight className="w-4 h-4 text-[#D4A017]" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
