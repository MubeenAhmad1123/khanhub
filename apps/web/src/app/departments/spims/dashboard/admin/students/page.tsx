// apps/web/src/app/departments/spims/dashboard/admin/students/page.tsx
'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Plus, Search, GraduationCap, ArrowRight } from 'lucide-react';
import { listUnifiedStudents } from '@/lib/spims/students';
import type { SpimsStudent } from '@/types/spims';
import { formatDateDMY } from '@/lib/utils';
import { LogoLoader } from '@/components/ui';

export default function SpimsStudentsListPage() {
  const router = useRouter();
  const [session, setSession] = useState<{ role: string } | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [selectedSession, setSelectedSession] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedActivity, setSelectedActivity] = useState('all');

  useEffect(() => {
    let sessionData = localStorage.getItem('spims_session');
    
    if (!sessionData) {
      const hqRaw = localStorage.getItem('hq_session');
      if (hqRaw) {
        const parsedHq = JSON.parse(hqRaw);
        if (parsedHq.role === 'superadmin') {
          sessionData = JSON.stringify({
            ...parsedHq,
            displayName: parsedHq.displayName || parsedHq.name,
            role: 'superadmin'
          });
        }
      }
    }

    if (!sessionData) {
      router.push('/departments/spims/login');
      return;
    }
    const parsed = JSON.parse(sessionData);
    if (parsed.role !== 'admin' && parsed.role !== 'superadmin') {
      router.push('/departments/spims/login');
      return;
    }
    setSession(parsed);
    void load();
  }, [router]);

  async function load() {
    try {
      setLoading(true);
      const list = await listUnifiedStudents();
      setStudents(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const allCourses = useMemo(() => Array.from(new Set(students.map(s => s.course))).sort(), [students]);
  const allSessions = useMemo(() => Array.from(new Set(students.map(s => s.session))).sort(), [students]);
  const allActivities = ['Active', 'Inactive'];
  const allStatuses = [
    'Pass',
    'Fail',
    '1st Year Supply',
    '2nd Year Supply',
    'First Year Pass',
    'Second Year Pass',
    'First Year Fail',
    'Second Year Fail',
    'First Year Supply',
    'Second Year Supply',
    'Overall Pass',
    'Overall Fail',
    'Left'
  ];

  const filtered = useMemo(() => {
    let list = students;

    // Filter by Course
    if (selectedCourse !== 'all') {
      list = list.filter(st => st.course === selectedCourse);
    }

    // Filter by Session
    if (selectedSession !== 'all') {
      list = list.filter(st => st.session === selectedSession);
    }

    // Filter by Activity
    if (selectedActivity !== 'all') {
      list = list.filter(st => (st.activity || 'Active') === selectedActivity);
    }

    // Filter by Status
    if (selectedStatus !== 'all') {
      list = list.filter(st => (st.status || '') === selectedStatus);
    }

    // Search Query
    const s = q.trim().toLowerCase();
    if (s) {
      const cleanS = s.replace(/[^0-9]/g, '');

      list = list.filter((st) => {
        const name = String(st.name || '').toLowerCase();
        const rollNo = String(st.rollNo || '').toLowerCase();
        const cnic = String(st.cnic || '').toLowerCase().replace(/[^0-9]/g, '');
        const course = String(st.course || '').toLowerCase();
        const session = String(st.session || '').toLowerCase();
        const fatherName = String(st.fatherName || '').toLowerCase();
        const studentId = String(st.studentId || '').toLowerCase();
        const id = String(st.id || '').toLowerCase();
        const contact = String(st.contact || (st as any).phone || '').toLowerCase().replace(/[^0-9]/g, '');

        const matchesName = name.includes(s);
        const matchesStudentId = studentId.includes(s);
        const matchesRoll = rollNo.includes(s);
        const matchesCourse = course.includes(s);
        const matchesSession = session.includes(s);
        const matchesFather = fatherName.includes(s);
        const matchesId = id.includes(s);

        // CNIC and Contact: match only if exact query or length of digits matched is >= 7
        const matchesCnic = cnic && (cnic === cleanS || (cleanS.length >= 7 && cnic.includes(cleanS)));
        const matchesContact = contact && (contact === cleanS || (cleanS.length >= 7 && contact.includes(cleanS)));

        return (
          matchesName ||
          matchesStudentId ||
          matchesRoll ||
          matchesCourse ||
          matchesSession ||
          matchesFather ||
          matchesId ||
          matchesCnic ||
          matchesContact
        );
      });

      // Prioritize sorting: Exact/Start matches on Student ID, Name, Roll No
      list = [...list].sort((a, b) => {
        const getScore = (st: any) => {
          const name = String(st.name || '').toLowerCase();
          const studentId = String(st.studentId || '').toLowerCase();
          const rollNo = String(st.rollNo || '').toLowerCase();

          let score = 0;

          // Student ID priority
          if (studentId === s) score += 1000;
          else if (studentId.startsWith(s)) score += 500;
          else if (studentId.includes(s)) score += 100;

          // Name priority
          if (name === s) score += 800;
          else if (name.startsWith(s)) score += 400;
          else if (name.includes(s)) score += 80;

          // Roll number priority
          if (rollNo === s) score += 600;
          else if (rollNo.startsWith(s)) score += 300;
          else if (rollNo.includes(s)) score += 60;

          return score;
        };

        return getScore(b) - getScore(a);
      });
    }

    return list;
  }, [students, q, selectedCourse, selectedSession, selectedStatus, selectedActivity]);

  if (!session || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LogoLoader size="lg" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-10 max-w-6xl mx-auto space-y-6 md:space-y-8 animate-in fade-in duration-500 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <GraduationCap className="text-[#8A6608]" size={32} /> Students
          </h1>
          <p className="text-gray-500 font-medium mt-1 text-sm">SPIMS college register</p>
        </div>
        <Link
          href="/departments/spims/dashboard/admin/students/new"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0B0B0B] text-white px-5 py-3 text-sm font-black shadow-lg shadow-black/10 hover:scale-[1.02] active:scale-[0.98] transition-all"
        >
          <Plus size={18} /> New admission
        </Link>
      </div>

      <div className="space-y-4">
        <div className="relative group">
          <div className="absolute inset-0 bg-[#F7F7F5] rounded-3xl blur-2xl group-focus-within:bg-[#F7F7F5] transition-all opacity-0 group-focus-within:opacity-100" />
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 transition-colors group-focus-within:text-[#8A6608]" />
            <input
              className="w-full rounded-2xl border border-gray-100 bg-white/80 backdrop-blur-xl pl-12 pr-4 py-4 text-sm font-semibold text-gray-900 shadow-sm focus:ring-2 focus:ring-[#D4A017]/30 focus:border-[#D4A017] outline-none transition-all"
              placeholder="Search name, roll, ID, CNIC, course…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
           <div className="relative">
              <select
                className="w-full appearance-none bg-white border border-gray-100 rounded-2xl px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-900 outline-none focus:border-[#D4A017] focus:ring-1 focus:ring-[#D4A017]/30 transition-all"
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
              >
                <option value="all">All Courses</option>
                {allCourses.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">▼</div>
           </div>

           <div className="relative">
              <select
                className="w-full appearance-none bg-white border border-gray-100 rounded-2xl px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-900 outline-none focus:border-[#D4A017] focus:ring-1 focus:ring-[#D4A017]/30 transition-all"
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
              >
                <option value="all">All Sessions</option>
                {allSessions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">▼</div>
           </div>

           <div className="relative">
              <select
                className="w-full appearance-none bg-white border border-gray-100 rounded-2xl px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-900 outline-none focus:border-[#D4A017] focus:ring-1 focus:ring-[#D4A017]/30 transition-all"
                value={selectedActivity}
                onChange={(e) => setSelectedActivity(e.target.value)}
              >
                <option value="all">All Activity</option>
                {allActivities.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">▼</div>
           </div>

           <div className="relative">
              <select
                className="w-full appearance-none bg-white border border-gray-100 rounded-2xl px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-900 outline-none focus:border-[#D4A017] focus:ring-1 focus:ring-[#D4A017]/30 transition-all"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="all">All Statuses</option>
                {allStatuses.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">▼</div>
           </div>
        </div>
      </div>

      {/* Responsive Content */}
      <div className="bg-gray-50/50 rounded-[2rem] md:rounded-[2.5rem] md:border border-gray-100">
        {/* Desktop Table View */}
        <div
          tabIndex={0}
          role="region"
          aria-label="SPIMS students directory"
          className="hidden lg:block overflow-x-auto rounded-[2.5rem]"
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white border-b border-gray-100">
                <th className="px-4 py-4 xl:px-6 xl:py-5 text-[10px] font-black uppercase tracking-widest text-gray-400 whitespace-nowrap">Roll No / Student ID</th>
                <th className="px-4 py-4 xl:px-6 xl:py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Student Name</th>
                <th className="px-4 py-4 xl:px-6 xl:py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Course</th>
                <th className="px-4 py-4 xl:px-6 xl:py-5 text-[10px] font-black uppercase tracking-widest text-gray-400 whitespace-nowrap">Session</th>
                <th className="sticky right-0 bg-white px-4 py-4 xl:px-6 xl:py-5 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center text-gray-400 font-bold uppercase text-[10px] tracking-widest">
                    No students found matching your search
                  </td>
                </tr>
              ) : (
                filtered.map((st) => (
                  <tr key={st.id} className="bg-white hover:bg-gray-50/80 transition-all group">
                    <td className="px-4 py-4 xl:px-6 xl:py-5 whitespace-nowrap">
                      <span className="inline-block text-[10px] font-black bg-[#F7F7F5] text-[#8A6608] px-3 py-1 rounded-lg whitespace-nowrap">
                        {st.rollNo || '—'} / {st.studentId || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-4 xl:px-6 xl:py-5 min-w-0">
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-black text-gray-900 leading-snug mb-1 flex items-center gap-2 flex-wrap">
                          <span className="break-words">{st.name}</span>
                          {st.isVirtual && (
                            <span className="text-[8px] bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded-md border border-amber-200 uppercase whitespace-nowrap">
                              Login Only
                            </span>
                          )}
                          <span className={`text-[8px] px-1.5 py-0.5 rounded-md border uppercase font-black whitespace-nowrap ${(st.activity || 'Active') === 'Active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                            {st.activity || 'Active'}
                          </span>
                          {st.status && st.status !== 'Active' && st.status !== 'Inactive' && (
                            <span className="text-[8px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-md border border-blue-200 uppercase font-black whitespace-nowrap">
                              {st.status}
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{st.contact || (st as any).phone || 'N/A'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 xl:px-6 xl:py-5">
                      <span className="text-[10px] font-black uppercase text-gray-500 tracking-tight break-words">{st.course}</span>
                    </td>
                    <td className="px-4 py-4 xl:px-6 xl:py-5 whitespace-nowrap">
                      <span className="text-[10px] font-black uppercase text-gray-400 tracking-wider font-mono whitespace-nowrap">{st.session}</span>
                    </td>
                    <td className="sticky right-0 bg-white group-hover:bg-gray-50/95 px-4 py-4 xl:px-6 xl:py-5 text-right whitespace-nowrap">
                      <Link
                        href={`/departments/spims/dashboard/admin/students/${st.id}`}
                        className="inline-flex items-center justify-center gap-1.5 bg-[#0B0B0B] text-white hover:bg-[#D4A017] hover:text-[#0B0B0B] px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap shrink-0 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                      >
                        <span>Profile</span>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile & Tablet Card View */}
        <div className="lg:hidden space-y-3 sm:space-y-4">
          {filtered.length === 0 ? (
             <div className="py-20 text-center bg-white rounded-[2rem] border border-dashed border-gray-200">
                <p className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">No students found</p>
             </div>
          ) : (
            filtered.map((st) => (
              <Link 
                href={`/departments/spims/dashboard/admin/students/${st.id}`}
                key={st.id} 
                className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-[2rem] border border-gray-100 shadow-sm active:scale-[0.98] transition-all flex items-center justify-between gap-3 sm:gap-4 group hover:border-[#D4A017]/50"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-[9px] font-black bg-[#F7F7F5] text-[#8A6608] px-2 py-0.5 rounded-md whitespace-nowrap">
                      {st.rollNo || '—'} / {st.studentId || '—'}
                    </span>
                    <span className="text-[9px] font-black uppercase text-gray-400 tracking-tight break-words">{st.course}</span>
                  </div>
                  <h3 className="text-sm font-black text-gray-900 truncate mb-1 flex items-center gap-2">
                    <span className="truncate">{st.name}</span>
                    {st.isVirtual && (
                      <span className="text-[7px] bg-amber-100 text-amber-600 px-1 py-0.5 rounded-md border border-amber-200 uppercase font-black shrink-0">
                        Login Only
                      </span>
                    )}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[9px] font-black uppercase text-gray-500 whitespace-nowrap">{st.session}</span>
                    <span className="w-0.5 h-0.5 rounded-full bg-gray-300" />
                    <span className="text-[9px] font-black text-gray-400 uppercase whitespace-nowrap">
                      {(st.activity || 'Active')} {st.status && st.status !== 'Active' && st.status !== 'Inactive' ? `• ${st.status}` : ''}
                    </span>
                    <span className="text-[9px] font-black text-gray-400 font-mono whitespace-nowrap">{st.contact || (st as any).phone || 'N/A'}</span>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B0B0B] text-white group-hover:bg-[#D4A017] group-hover:text-[#0B0B0B] text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-colors">
                  <span>Profile</span>
                  <ArrowRight size={13} />
                </span>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
