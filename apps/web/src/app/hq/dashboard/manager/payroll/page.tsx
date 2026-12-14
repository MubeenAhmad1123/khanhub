'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { collection, getDocs, query, where, addDoc, deleteDoc, doc, Timestamp, setDoc, updateDoc, enableNetwork } from 'firebase/firestore';
import { useHqSession } from '@/hooks/hq/useHqSession';
import { getDeptPrefix, type StaffDept } from '@/lib/hq/superadmin/staff';
import { toDate, downloadElementAsPng } from '@/lib/utils';
import {
  UserCog, Printer, Calendar, DollarSign, Loader2, Download,
  Plus, X, Receipt, Trash2, Building2, Eye, CheckCircle2,
  SlidersHorizontal, PlusCircle, MinusCircle,
  Save, AlertTriangle, RefreshCw, FileText, Sun, CreditCard,
  CheckCheck, Check, ShieldAlert, WifiOff, HelpCircle, Info,
  RotateCcw, Search
} from 'lucide-react';
import { SalarySlipPrintable } from '@/components/hq/SalarySlipPrintable';
import { markStaffPayrollAsPaid, saveSalaryCustomizationAction, syncStaffProfileBalanceAction, clearStaffProfileDebtAction, deleteStaffFineAction, deleteStaffAdvanceAction, hideStaffFromPayrollAction, restoreStaffToPayrollAction } from '@/app/hq/actions/payroll';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const ALL_DEPTS: StaffDept[] = ['hq', 'rehab', 'spims', 'hospital', 'sukoon', 'welfare', 'job-center', 'social-media', 'it'];
const ALL_PREFIXES = ['hq', 'rehab', 'spims', 'hospital', 'sukoon', 'welfare', 'jobcenter', 'media', 'it', ''];

const DEPT_LABELS: Record<string, string> = {
  hq: 'HQ', rehab: 'Rehab', spims: 'SPIMS', hospital: 'Hospital',
  sukoon: 'Sukoon', welfare: 'Welfare', 'job-center': 'Job Center',
  'social-media': 'Social Media', it: 'IT',
};

const DEPT_COLORS: Record<string, string> = {
  hq: 'bg-[#F7F7F5] text-[#0B0B0B] border-[#D4A017]/30',
  rehab: 'bg-rose-100 text-rose-700 border-rose-200',
  spims: 'bg-teal-100 text-teal-700 border-teal-200',
  hospital: 'bg-blue-100 text-blue-700 border-blue-200',
  sukoon: 'bg-[#F7F7F5] text-[#0B0B0B] border-[#D4A017]/30',
  welfare: 'bg-amber-100 text-amber-700 border-amber-200',
  'job-center': 'bg-orange-100 text-orange-700 border-orange-200',
  'social-media': 'bg-pink-100 text-pink-700 border-pink-200',
  it: 'bg-slate-100 text-slate-700 border-slate-200',
};

function formatPKR(n: number) {
  const rounded = Math.round(n);
  if (rounded < 0) {
    return `-Rs. ${Math.abs(rounded).toLocaleString('en-PK')}`;
  }
  return `Rs. ${rounded.toLocaleString('en-PK')}`;
}

function formatDateString(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  try {
    const dObj = toDate(val);
    if (dObj) {
      const y = dObj.getFullYear();
      const m = String(dObj.getMonth() + 1).padStart(2, '0');
      const d = String(dObj.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  } catch (e) {}
  return String(val || '');
}

function getDaysInMonth(year: number, monthZeroIndexed: number): string[] {
  const date = new Date(year, monthZeroIndexed, 1);
  const days: string[] = [];
  while (date.getMonth() === monthZeroIndexed) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    days.push(`${y}-${m}-${d}`);
    date.setDate(date.getDate() + 1);
  }
  return days;
}

export interface HqHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  type?: 'holiday' | 'paid_leave';
  scope: 'all' | 'department' | 'staff';
  departments?: StaffDept[];
  staffIds?: string[];
  createdBy?: string;
  createdAt?: any;
}

function calculateStaffMonthPayroll(
  staff: any,
  dept: StaffDept,
  targetYear: number,
  targetMonthZeroIndexed: number,
  allStaffAttDocs: any[],
  allDeptFines: any[],
  allDeptAdjustments: any[],
  allDeptSalarySlips: any[],
  allHqHolidaysList: HqHoliday[],
  globalTxns: any[],
  currentDateObj: Date,
  isAdvanceTxInMonthFn: (tx: any, mStr: string) => boolean,
) {
  const tMonthStr = `${targetYear}-${String(targetMonthZeroIndexed + 1).padStart(2, '0')}`;
  const tMonthDays = getDaysInMonth(targetYear, targetMonthZeroIndexed);
  const tMonthHolidays = allHqHolidaysList.filter(h => h.date && h.date.startsWith(tMonthStr));

  const uid = staff.staffId || staff.id;
  const loginId = staff.loginUserId || staff.uid || staff.userId || '';

  const candidateIds = new Set<string>();
  const rawIds = [uid, loginId, staff.customId, staff.employeeId, staff.userId, staff.staffId].filter(Boolean);

  rawIds.forEach(idStr => {
    const id = String(idStr);
    candidateIds.add(id);
    const stripped = id.replace(/^(hq|rehab|spims|hospital|sukoon|welfare|jobcenter|media|it)_/, '');
    candidateIds.add(stripped);
    ALL_PREFIXES.forEach(p => {
      if (p) {
        candidateIds.add(`${p}_${stripped}`);
      }
    });
  });

  const staffNameLower = String(staff.name || staff.displayName || '').toLowerCase();

  // Find custom adjustment doc early to allow base salary override
  const customAdj = allDeptAdjustments.find((a: any) => {
    if (a.month !== tMonthStr) return false;
    if (candidateIds.has(String(a.staffId))) return true;
    if (a.staffName && String(a.staffName).toLowerCase() === staffNameLower) return true;
    return false;
  });

  const rawGross = Number(staff.monthlySalary || staff.salary || 0);
  const gross = (customAdj?.baseSalaryOverride !== undefined && customAdj?.baseSalaryOverride !== null && Number(customAdj.baseSalaryOverride) > 0)
    ? Number(customAdj.baseSalaryOverride)
    : (customAdj?.baseSalary !== undefined && customAdj?.baseSalary !== null && Number(customAdj.baseSalary) > 0)
    ? Number(customAdj.baseSalary)
    : rawGross;

  const dailyRate = gross / 30;

  const daysInThisTargetMonth = new Date(targetYear, targetMonthZeroIndexed + 1, 0).getDate();
  const targetMonthEndStr = `${tMonthStr}-${String(daysInThisTargetMonth).padStart(2, '0')}`;

  // Filter attendance docs for this staff member FIRST so we can check actual activity in the month
  const staffAtt = allStaffAttDocs.filter((a: any) => {
    let aStaffId = String(a.staffId || a.userId || a.customId || a.employeeId || '');
    if (!aStaffId && a.id) {
      const rawId = String(a.id).replace(/^[a-z_]+-/, '');
      if (rawId.includes('_') && a.date && rawId.endsWith(`_${a.date}`)) {
        aStaffId = rawId.slice(0, -(a.date.length + 1));
      }
    }
    if (aStaffId) {
      if (candidateIds.has(aStaffId)) return true;
      const strippedA = aStaffId.replace(/^(hq|rehab|spims|hospital|sukoon|welfare|jobcenter|media|it)_/, '');
      if (candidateIds.has(strippedA)) return true;
    }
    if (staffNameLower && a.staffName && String(a.staffName).toLowerCase() === staffNameLower) return true;
    return false;
  });

  const attDatesInMonth = staffAtt
    .map((a: any) => formatDateString(a.date))
    .filter((d: string) => Boolean(d && d.startsWith(tMonthStr)))
    .sort();

  const joiningRaw = staff.joiningDate || staff.startDate || staff.dateJoined || staff.createdAt;
  const joiningDateStr = formatDateString(joiningRaw);

  // If staff has actual attendance in this month earlier than joiningDate, respect the marked attendance!
  let effectiveJoiningDateStr = joiningDateStr;
  if (attDatesInMonth.length > 0) {
    const earliestAtt = attDatesInMonth[0];
    if (!effectiveJoiningDateStr || earliestAtt < effectiveJoiningDateStr || effectiveJoiningDateStr > targetMonthEndStr) {
      effectiveJoiningDateStr = earliestAtt;
    }
  }

  if (effectiveJoiningDateStr && effectiveJoiningDateStr > targetMonthEndStr) {
    return {
      gross: 0,
      effectiveGross: 0,
      dailyRate: 0,
      payableDays: 0,
      baseEarnedSalary: 0,
      totalAbsentDays: 0,
      totalAbsentDeduction: 0,
      totalFines: 0,
      actualAdvance: 0,
      totalCustomAdditions: 0,
      totalCustomDeductions: 0,
      totalEarningsWithAdditions: 0,
      totalDeductions: 0,
      netPayable: 0,
      staffAdvanceTxns: [],
      staffFines: [],
      absences: [],
      weeklyOffDaysCount: 0,
      holidayDaysCount: 0,
      remainingBalance: 0,
      bonus: 0,
      allowance: 0,
      securityFee: 0,
      customAdditionsList: [],
      customDeductionsList: [],
      customAdj: null,
      slip: null,
      candidateIds,
      staffNameLower,
      joiningDateStr: effectiveJoiningDateStr,
    };
  }

  let joiningDay = 1;
  let joinedMidMonth = false;

  if (effectiveJoiningDateStr && effectiveJoiningDateStr.startsWith(tMonthStr)) {
    joiningDay = parseInt(effectiveJoiningDateStr.substring(8, 10), 10) || 1;
    if (joiningDay > 1) {
      joinedMidMonth = true;
    }
  }

  let totalBaseDaysForStaff = 30;
  if (joinedMidMonth) {
    totalBaseDaysForStaff = Math.max(0, 30 - joiningDay + 1);
  }

  const currentMonthStr = `${currentDateObj.getFullYear()}-${String(currentDateObj.getMonth() + 1).padStart(2, '0')}`;
  const todayStr = `${currentMonthStr}-${String(currentDateObj.getDate()).padStart(2, '0')}`;

  let daysPassed = totalBaseDaysForStaff;
  if (tMonthStr === currentMonthStr) {
    const currentDay = currentDateObj.getDate();
    // Allow marked days in advance (e.g. 1-click whole month mark)
    let maxMarkedDay = currentDay;
    attDatesInMonth.forEach((dStr: string) => {
      const dNum = parseInt(dStr.substring(8, 10), 10);
      if (dNum > maxMarkedDay) maxMarkedDay = dNum;
    });
    const effectivePassedDay = Math.min(maxMarkedDay, 30);

    if (joinedMidMonth) {
      if (effectivePassedDay < joiningDay) {
        daysPassed = 0;
      } else {
        const elapsedDays = effectivePassedDay - joiningDay + 1;
        daysPassed = Math.min(elapsedDays, totalBaseDaysForStaff);
      }
    } else {
      daysPassed = Math.min(effectivePassedDay, 30);
    }
  } else if (tMonthStr > currentMonthStr) {
    daysPassed = 0;
  } else {
    daysPassed = totalBaseDaysForStaff;
  }

  const getAttPriority = (statusVal?: string) => {
    if (!statusVal) return 0;
    const s = String(statusVal).toLowerCase();
    if (s === 'present') return 4;
    if (s === 'late') return 3;
    if (s === 'leave' || s === 'paid_leave' || s === 'unpaid_leave') return 2;
    if (s === 'absent') return 1;
    return 0;
  };

  const attMapByDate: Record<string, any> = {};
  staffAtt.forEach((a: any) => {
    const dStr = formatDateString(a.date);
    if (dStr && dStr.startsWith(tMonthStr)) {
      const existing = attMapByDate[dStr];
      const existingPriority = getAttPriority(existing?.status || existing?.state);
      const currentPriority = getAttPriority(a.status || a.state);
      if (!existing || currentPriority >= existingPriority) {
        attMapByDate[dStr] = a;
      }
    }
  });

  const absences: Array<{ date: string; reason: string; isUnmarked: boolean }> = [];
  let absentDaysCount = 0;
  let unmarkedDaysCount = 0;
  let paidLeaveCount = 0;
  let unpaidLeaveCount = 0;
  let weeklyOffDaysCount = 0;
  let holidayDaysCount = 0;

  tMonthDays.forEach(dayStr => {
    if (effectiveJoiningDateStr && dayStr < effectiveJoiningDateStr) {
      return;
    }

    const dayOfWeekName = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(`${dayStr}T00:00:00`).getDay()];
    const isWeeklyOff = staff.weeklyOffDay && staff.weeklyOffDay !== 'none' && staff.weeklyOffDay === dayOfWeekName;

    const matchingHoliday = tMonthHolidays.find(h =>
      h.date === dayStr &&
      (h.scope === 'all' ||
       (h.scope === 'department' && h.departments?.includes(dept)) ||
       (h.scope === 'staff' && (
         h.staffIds?.includes(uid) ||
         (loginId && h.staffIds?.includes(loginId)) ||
         (staff.id && h.staffIds?.includes(staff.id)) ||
         (staff.employeeId && h.staffIds?.includes(staff.employeeId))
       )))
    );

    if (matchingHoliday) {
      holidayDaysCount++;
      return;
    }
    if (isWeeklyOff) {
      weeklyOffDaysCount++;
      return;
    }

    const att = attMapByDate[dayStr];
    const status = att ? String(att.status || att.state || '').toLowerCase() : 'unmarked';
    const isPast = dayStr < todayStr;

    if (status === 'absent') {
      absentDaysCount++;
      if (dayStr <= todayStr) {
        absences.push({
          date: dayStr,
          reason: att?.reason || `Absent from duty (Daily rate: ${formatPKR(dailyRate)})`,
          isUnmarked: false,
        });
      }
    } else if (status === 'unpaid_leave') {
      unpaidLeaveCount++;
      if (dayStr <= todayStr) {
        absences.push({
          date: dayStr,
          reason: att?.reason || `Unpaid Leave (Daily rate: ${formatPKR(dailyRate)})`,
          isUnmarked: false,
        });
      }
    } else if (status === 'leave') {
      if (paidLeaveCount < 2) {
        paidLeaveCount++;
      } else {
        unpaidLeaveCount++;
        if (dayStr <= todayStr) {
          absences.push({
            date: dayStr,
            reason: att?.reason || `Unpaid Leave (Daily rate: ${formatPKR(dailyRate)})`,
            isUnmarked: false,
          });
        }
      }
    } else if (status === 'paid_leave') {
      paidLeaveCount++;
    } else if (status === 'unmarked') {
      if (isPast) {
        unmarkedDaysCount++;
        absences.push({
          date: dayStr,
          reason: `Unmarked Attendance (Past Day) (Daily rate: ${formatPKR(dailyRate)})`,
          isUnmarked: true,
        });
      }
    }
  });

  const totalAbsentDays = absentDaysCount + unmarkedDaysCount + unpaidLeaveCount;
  const payableDays = Math.max(0, daysPassed - totalAbsentDays);

  const baseEarnedSalary = payableDays * dailyRate;
  const totalAbsentDeduction = totalAbsentDays * dailyRate;

  // Filter fines
  const staffFines = allDeptFines.filter((f: any) => {
    const fDateStr = formatDateString(f.date || f.month);
    if (!fDateStr || !fDateStr.startsWith(tMonthStr)) return false;

    if (candidateIds.has(String(f.staffId))) return true;
    if (f.staffName && String(f.staffName).toLowerCase() === staffNameLower) return true;
    return false;
  });
  const totalFines = staffFines.reduce((s: number, f: any) => s + (Number(f.amount) || 0), 0);

  // Advances from global transactions
  const staffAdvanceTxns = globalTxns.filter((tx: any) => {
    if (!isAdvanceTxInMonthFn(tx, tMonthStr)) return false;
    const txStaffId = String(tx.staffId || tx.patientId || tx.userId || tx.customId || tx.employeeId || tx.memberId || '');
    if (txStaffId && candidateIds.has(txStaffId)) return true;

    if (staffNameLower) {
      if (tx.staffName && String(tx.staffName).toLowerCase() === staffNameLower) return true;
      if (tx.userName && String(tx.userName).toLowerCase() === staffNameLower) return true;
      if (tx.name && String(tx.name).toLowerCase() === staffNameLower) return true;
      if (tx.description && String(tx.description).toLowerCase().includes(staffNameLower)) return true;
    }
    return false;
  });

  const approvedAdvancesForMonth = staffAdvanceTxns.reduce((s: number, t: any) => s + (Number(t.amount) || 0), 0);

  // Salary slip
  const slip = allDeptSalarySlips.find((s: any) => {
    if (s.month !== tMonthStr) return false;
    if (candidateIds.has(String(s.staffId))) return true;
    if (s.staffName && String(s.staffName).toLowerCase() === staffNameLower) return true;
    return false;
  });

  // Monthly advance only (NOT including previous debt which is computed separately)
  const actualAdvance = (customAdj?.advanceSalaryOverride !== undefined && customAdj?.advanceSalaryOverride !== null && customAdj?.advanceSalaryOverride !== '')
    ? Number(customAdj.advanceSalaryOverride)
    : (slip && slip.advance !== undefined && slip.advance !== null)
    ? Number(slip.advance)
    : approvedAdvancesForMonth;

  const remainingBalance = Number(customAdj?.remainingBalance || 0);
  const bonus = Number(customAdj?.bonus || 0);
  const allowance = Number(customAdj?.allowance || 0);
  const customAdditionsList: Array<{ label: string; amount: number }> = (customAdj?.customAdditions || []).map((ca: any) => ({
    label: ca.label || 'Custom Addition',
    amount: Number(ca.amount || 0)
  }));
  const totalCustomAdditions = remainingBalance + bonus + allowance + customAdditionsList.reduce((acc, c) => acc + c.amount, 0);

  const securityFee = Number(customAdj?.securityFee || 0);
  const customDeductionsList: Array<{ label: string; amount: number }> = (customAdj?.customDeductions || []).map((cd: any) => ({
    label: cd.label || 'Custom Deduction',
    amount: Number(cd.amount || 0)
  }));
  const totalCustomDeductions = securityFee + customDeductionsList.reduce((acc, c) => acc + c.amount, 0);

  // Prorate base salary when staff joined mid-month or fewer base days passed
  const effectiveGross = Math.round(daysPassed * dailyRate);
  const totalEarningsWithAdditions = effectiveGross + totalCustomAdditions;
  const totalDeductions = Math.round(totalAbsentDeduction + totalFines + actualAdvance + totalCustomDeductions);
  const netPayable = Math.floor(totalEarningsWithAdditions - totalDeductions);

  return {
    gross,
    effectiveGross,
    dailyRate: Math.round(dailyRate),
    payableDays,
    baseEarnedSalary: Math.round(baseEarnedSalary),
    totalAbsentDays,
    weeklyOffDaysCount,
    holidayDaysCount,
    absences,
    totalAbsentDeduction: Math.round(totalAbsentDeduction),
    staffFines,
    totalFines,
    actualAdvance,
    approvedAdvancesForMonth,
    staffAdvanceTxns,
    slip,
    isPaid: Boolean((slip && slip.status === 'paid') ||
      globalTxns.some((tx: any) => {
        if (tx.status === 'rejected') return false;
        const cat = String(tx.category || '').toLowerCase();
        const catName = String(tx.categoryName || '').toLowerCase();
        const desc = String(tx.description || '').toLowerCase();
        const isSalaryTx = cat === 'staff_salary' || cat === 'salary' || catName.includes('salary') || desc.includes('salary disbursement');
        if (!isSalaryTx) return false;
        const txStaffId = String(tx.staffId || tx.userId || tx.customId || tx.employeeId || '');
        const staffMatch = (txStaffId && candidateIds.has(txStaffId)) ||
          (staffNameLower && tx.staffName && String(tx.staffName).toLowerCase() === staffNameLower) ||
          (staffNameLower && desc.toLowerCase().includes(staffNameLower));
        if (!staffMatch) return false;
        if (tx.salaryMonth && tx.salaryMonth === tMonthStr) return true;
        if (tx.forMonth && tx.forMonth === tMonthStr) return true;
        if (tx.month && tx.month === tMonthStr) return true;
        const txDateStr = formatDateString(tx.transactionDate || tx.date || tx.createdAt);
        if (txDateStr && txDateStr.startsWith(tMonthStr)) return true;
        return false;
      }) ||
      (staff.lastPayrollMonth === tMonthStr && staff.lastSalaryPaid !== undefined && staff.lastSalaryPaid !== null)
    ),
    customAdj,
    customAdvanceVal: Number(customAdj?.previousAdvance || 0),
    remainingBalance,
    bonus,
    allowance,
    customAdditionsList,
    totalCustomAdditions,
    securityFee,
    customDeductionsList,
    totalCustomDeductions,
    totalEarningsWithAdditions,
    totalDeductions,
    netPayable,
    candidateIds,
    staffNameLower,
    joiningDateStr: effectiveJoiningDateStr || joiningDateStr,
  };
}

export default function ManagerPayrollPage() {
  const router = useRouter();
  const { session, loading: sessionLoading } = useHqSession();

  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());

  const today = useMemo(() => new Date(), []);
  const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const [tab, setTab] = useState<'salary' | 'fines' | 'holidays'>('salary');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [fineStaffFilter, setFineStaffFilter] = useState<string>('all');
  const [fineDeptFilter, setFineDeptFilter] = useState<string>('all');

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);

  // Staff breakdown modal state
  const [selectedStaffModal, setSelectedStaffModal] = useState<any | null>(null);

  // Single staff printable slip modal state
  const [slipStaffModal, setSlipStaffModal] = useState<any | null>(null);
  const [slipPaidDate, setSlipPaidDate] = useState<string>(todayStr);

  // Staff customization modal state
  const [customizeModalStaff, setCustomizeModalStaff] = useState<any | null>(null);
  const [customizeForm, setCustomizeForm] = useState({
    baseSalary: '',
    remainingBalance: '',
    bonus: '',
    allowance: '',
    securityFee: '',
    previousAdvance: '',
    overridePreviousAdvance: false,
    advanceSalaryOverride: '',
    clearProfileDebt: false,
    notes: '',
    customAdditions: [] as Array<{ id: string; label: string; amount: string }>,
    customDeductions: [] as Array<{ id: string; label: string; amount: string }>,
  });
  const [savingCustomization, setSavingCustomization] = useState(false);
  const [syncingProfileId, setSyncingProfileId] = useState<string | null>(null);

  // Holiday / Paid Leave modal state
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [holidayForm, setHolidayForm] = useState<{
    date: string;
    label: string;
    type: 'holiday' | 'paid_leave';
    scope: 'all' | 'department' | 'staff';
    departments: StaffDept[];
    staffIds: string[];
  }>({
    date: todayStr,
    label: '',
    type: 'paid_leave',
    scope: 'all',
    departments: [],
    staffIds: [],
  });
  const [savingHoliday, setSavingHoliday] = useState(false);
  const [deletingHolidayId, setDeletingHolidayId] = useState<string | null>(null);
  const [updatingOffDayId, setUpdatingOffDayId] = useState<string | null>(null);
  const [markingPaidLeaveDate, setMarkingPaidLeaveDate] = useState<string | null>(null);

  // Fine form
  const [showFineForm, setShowFineForm] = useState(false);
  const [fineForm, setFineForm] = useState({ dept: '', staffId: '', amount: '', reason: '', date: '' });
  const [savingFine, setSavingFine] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingAdvanceId, setDeletingAdvanceId] = useState<string | null>(null);

  // Mark as Paid states
  const [markingPaidStaffId, setMarkingPaidStaffId] = useState<string | null>(null);
  const [showMarkPaidModal, setShowMarkPaidModal] = useState<any | null>(null);
  const [markPaidDate, setMarkPaidDate] = useState<string>(todayStr);
  const [showBulkMarkPaidModal, setShowBulkMarkPaidModal] = useState(false);
  const [bulkPaidDate, setBulkPaidDate] = useState<string>(todayStr);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number; staffName: string; step: string } | null>(null);
  const [captureStaff, setCaptureStaff] = useState<any | null>(null);

  // Row deletion / temporary hide / hidden profiles restore states
  const [tempRemovedKeys, setTempRemovedKeys] = useState<string[]>([]);
  const [deleteRowTarget, setDeleteRowTarget] = useState<any | null>(null);
  const [permanentlyDeletingRow, setPermanentlyDeletingRow] = useState(false);
  const [deleteRowError, setDeleteRowError] = useState<string | null>(null);
  const [showHiddenProfilesModal, setShowHiddenProfilesModal] = useState(false);
  const [hiddenSearch, setHiddenSearch] = useState('');
  const [hiddenDeptFilter, setHiddenDeptFilter] = useState<string>('all');
  const [restoringRowKey, setRestoringRowKey] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [lastPermanentlyHidden, setLastPermanentlyHidden] = useState<{
    dept: StaffDept;
    id: string;
    name: string;
  } | null>(null);

  const openMarkPaidModal = (staffRow: any) => {
    let defaultDate = todayStr;
    if (!todayStr.startsWith(monthStr)) {
      defaultDate = `${monthStr}-10`;
    }
    setMarkPaidDate(defaultDate);
    setShowMarkPaidModal(staffRow);
  };

  const openBulkMarkPaidModal = () => {
    let defaultDate = todayStr;
    if (!todayStr.startsWith(monthStr)) {
      defaultDate = `${monthStr}-10`;
    }
    setBulkPaidDate(defaultDate);
    setShowBulkMarkPaidModal(true);
  };

  // Security & Network guidance states
  const [permissionErrors, setPermissionErrors] = useState<string[]>([]);
  const [offlineDetected, setOfflineDetected] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failedDepts, setFailedDepts] = useState<string[]>([]);
  const [refreshingSession, setRefreshingSession] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);
  const inFlightLoadKeyRef = useRef<string | null>(null);

  const generateAndUploadSalarySlip = async (staffRow: any): Promise<string | null> => {
    try {
      setCaptureStaff(staffRow);
      // Wait for DOM to render the capture target
      await new Promise(resolve => setTimeout(resolve, 400));

      const el = document.getElementById('salary-slip-capture-target');
      if (!el) {
        console.warn('Salary slip capture target element not found in DOM');
        return null;
      }

      let dataUrl: string | null = null;
      try {
        const html2canvas = (await import('html2canvas')).default;
        const canvas = await html2canvas(el, {
          scale: 2.2,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
        });
        dataUrl = canvas.toDataURL('image/png');
      } catch (h2cErr) {
        console.warn('html2canvas fallback to html-to-image:', h2cErr);
        const { toPng } = await import('html-to-image');
        dataUrl = await toPng(el, {
          quality: 0.95,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
        });
      }

      if (!dataUrl) return null;

      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const safeName = (staffRow.name || 'employee').replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = `salary_slip_${safeName}_${monthStr}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      const prefix = getDeptPrefix(staffRow.dept as StaffDept);
      const folder = `khanhub/staff/${prefix}/salaries/slips`;
      try {
        const uploadedUrl = await uploadToCloudinary(file, folder, undefined, 'image');
        return uploadedUrl;
      } catch (uploadErr) {
        console.warn('Cloudinary upload warning for salary slip:', uploadErr);
        // Fallback to dataUrl so the image is never lost
        return dataUrl;
      }
    } catch (err) {
      console.error('Failed to generate or upload salary slip image:', err);
      return null;
    }
  };

  const handleConfirmMarkAsPaid = async (staffRow: any) => {
    try {
      setMarkingPaidStaffId(staffRow.id);
      const chosenPaidDate = markPaidDate || todayStr;

      // 1. Generate slip image and upload to Cloudinary with selected paid date
      const slipImageUrl = await generateAndUploadSalarySlip({ ...staffRow, paidDate: chosenPaidDate });

      // 2. Call server action to disburse and update all profile/cashier/fines records
      const result = await markStaffPayrollAsPaid({
        staffId: staffRow.id,
        dept: staffRow.dept as StaffDept,
        month: monthStr,
        monthLabel: data?.monthLabel || monthStr,
        paidDate: chosenPaidDate,
        gross: Number(staffRow.effectiveGross ?? staffRow.gross) || 0,
        dailyRate: Number(staffRow.dailyRate) || 0,
        payableDays: Number(staffRow.payableDays) || 0,
        absentDays: Number(staffRow.absentDays) || 0,
        absentDeduction: Number(staffRow.totalAbsentDeduction) || 0,
        totalFines: Number(staffRow.totalFines) || 0,
        totalAdvance: Number(staffRow.totalAdvance) || 0,
        totalCustomAdditions: Number(staffRow.totalCustomAdditions) || 0,
        totalCustomDeductions: Number(staffRow.totalCustomDeductions) || 0,
        previousMonthDebt: Number(staffRow.previousMonthDebt) || 0,
        netPayable: Number(staffRow.netPayable) || 0,
        staffName: staffRow.name || 'Staff Member',
        designation: staffRow.designation || '',
        employeeCode: staffRow.employeeCode || staffRow.id,
        slipImageUrl: slipImageUrl || undefined,
        paidBy: session?.displayName || session?.name || 'Super Admin',
        finesList: (staffRow.staffFines || []).map((f: any) => ({
          id: f.id,
          amount: f.amount,
          reason: f.reason,
          date: f.date,
        })),
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to disburse salary');
      }

      alert(`✅ Successfully marked ${staffRow.name}'s salary as PAID!\n\n• Cashier expense transaction recorded on ${chosenPaidDate} (Approved)\n• Salary slip picture saved to profile Documents Vault\n• Logged fines deducted\n• Ledger updated for ${data?.monthLabel || monthStr}`);
      setShowMarkPaidModal(null);
      await handleLoad();
    } catch (err: any) {
      alert('Failed to mark as paid: ' + err.message);
    } finally {
      setMarkingPaidStaffId(null);
      setCaptureStaff(null);
    }
  };

  const handleBulkMarkAsPaid = async (eligibleStaff: any[]) => {
    if (!eligibleStaff || eligibleStaff.length === 0) {
      alert('No unpaid staff found for the selected department/filter.');
      return;
    }
    const chosenBulkDate = bulkPaidDate || todayStr;
    setBulkProcessing(true);
    let successCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < eligibleStaff.length; i++) {
      const staffRow = eligibleStaff[i];
      setBulkProgress({
        current: i + 1,
        total: eligibleStaff.length,
        staffName: staffRow.name,
        step: 'Generating SECP salary slip image & uploading to Cloudinary...'
      });

      try {
        const slipImageUrl = await generateAndUploadSalarySlip({ ...staffRow, paidDate: chosenBulkDate });

        setBulkProgress({
          current: i + 1,
          total: eligibleStaff.length,
          staffName: staffRow.name,
          step: 'Authorizing cashier transaction & syncing profile documents...'
        });

        const result = await markStaffPayrollAsPaid({
          staffId: staffRow.id,
          dept: staffRow.dept as StaffDept,
          month: monthStr,
          monthLabel: data?.monthLabel || monthStr,
          paidDate: chosenBulkDate,
          gross: Number(staffRow.effectiveGross ?? staffRow.gross) || 0,
          dailyRate: Number(staffRow.dailyRate) || 0,
          payableDays: Number(staffRow.payableDays) || 0,
          absentDays: Number(staffRow.absentDays) || 0,
          absentDeduction: Number(staffRow.totalAbsentDeduction) || 0,
          totalFines: Number(staffRow.totalFines) || 0,
          totalAdvance: Number(staffRow.totalAdvance) || 0,
          totalCustomAdditions: Number(staffRow.totalCustomAdditions) || 0,
          totalCustomDeductions: Number(staffRow.totalCustomDeductions) || 0,
          previousMonthDebt: Number(staffRow.previousMonthDebt) || 0,
          netPayable: Number(staffRow.netPayable) || 0,
          staffName: staffRow.name || 'Staff Member',
          designation: staffRow.designation || '',
          employeeCode: staffRow.employeeCode || staffRow.id,
          slipImageUrl: slipImageUrl || undefined,
          paidBy: session?.displayName || session?.name || 'Super Admin',
          finesList: (staffRow.staffFines || []).map((f: any) => ({
            id: f.id,
            amount: f.amount,
            reason: f.reason,
            date: f.date,
          })),
        });

        if (result.success) {
          successCount++;
        } else {
          errors.push(`${staffRow.name}: ${result.error}`);
        }
      } catch (err: any) {
        errors.push(`${staffRow.name}: ${err.message}`);
      }
    }

    setBulkProcessing(false);
    setBulkProgress(null);
    setShowBulkMarkPaidModal(false);
    setCaptureStaff(null);

    let summaryMsg = `🎉 Disbursement Complete!\nSuccessfully marked ${successCount} of ${eligibleStaff.length} staff salaries as PAID with slip pictures attached to profiles.`;
    if (errors.length > 0) {
      summaryMsg += `\n\nWarnings/Errors:\n${errors.join('\n')}`;
    }
    alert(summaryMsg);
    await handleLoad();
  };

  const monthStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const prevDate = new Date(selectedYear, selectedMonth - 1, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonth = prevDate.getMonth();
  const prevMonthStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}`;

  const fetchGlobalTransactionsForMonth = async (permCollector?: string[]) => {
    const txMap = new Map<string, any>();

    await Promise.all(ALL_PREFIXES.map(async (p) => {
      const txCol = p ? `${p}_transactions` : 'transactions';
      const advCol = p ? `${p}_advances` : 'advances';

      for (const colName of [txCol, advCol]) {
        try {
          const snap = await getDocs(collection(db, colName));
          snap.docs.forEach((d: any) => {
            if (d && d.id) {
              txMap.set(`${colName}-${d.id}`, { id: d.id, _collection: colName, ...d.data() });
            }
          });
        } catch (e: any) {
          const msg = String(e?.message || e || '').toLowerCase();
          if (e?.code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
            if (permCollector) permCollector.push(colName);
          } else if (msg.includes('offline') || msg.includes('backend') || msg.includes('reach')) {
            setOfflineDetected(true);
          }
        }
      }
    }));

    return Array.from(txMap.values());
  };

  const isAdvanceTxInSelectedMonth = (tx: any, targetMonthStr: string) => {
    if (tx.status === 'rejected') return false;
    const cat = String(tx.category || '').toLowerCase();
    const catName = String(tx.categoryName || '').toLowerCase();
    const desc = String(tx.description || '').toLowerCase();
    const col = String(tx._collection || '').toLowerCase();

    const isAdvanceCat =
      cat === 'advance_salary' ||
      cat === 'advance' ||
      cat === 'staff_advance' ||
      cat === 'salary_advance' ||
      cat === 'advance_payment' ||
      catName.includes('advance') ||
      desc.includes('advance') ||
      col.includes('advances');

    if (!isAdvanceCat) return false;
    const txDate = tx.transactionDate || tx.date || tx.createdAt;
    if (!txDate) {
      if (tx.month) return String(tx.month) === targetMonthStr;
      return false;
    }
    const parsedStr = formatDateString(txDate);
    if (parsedStr && parsedStr.startsWith(targetMonthStr)) {
      return true;
    }
    if (tx.month) {
      return String(tx.month) === targetMonthStr;
    }
    return false;
  };

  const syncStaffProfileBalance = async (staffRow: any) => {
    try {
      setSyncingProfileId(staffRow.id);
      const res = await syncStaffProfileBalanceAction({
        staffId: staffRow.id,
        dept: staffRow.dept as StaffDept,
        netPayable: staffRow.netPayable,
        month: monthStr,
        syncedBy: session?.displayName || session?.name || session?.customId || 'Super Admin',
      });

      if (!res.success) {
        alert('Failed to sync balance to profile: ' + res.error);
        return;
      }

      alert(`Successfully saved balance (${formatPKR(staffRow.netPayable)}) to ${staffRow.name}'s profile!`);
      await handleLoad();
    } catch (err: any) {
      alert('Failed to sync balance to profile: ' + err.message);
    } finally {
      setSyncingProfileId(null);
    }
  };

  const handleClearStaffProfileDebt = async (staffRow: any) => {
    if (!confirm(`Are you sure you want to clear/reset all advance and negative salary debt for ${staffRow.name}? This will set profile debt to Rs. 0 and waive previous carryovers.`)) return;
    try {
      setSyncingProfileId(staffRow.id);
      const res = await clearStaffProfileDebtAction({
        staffId: staffRow.id,
        staffName: staffRow.name,
        dept: staffRow.dept as StaffDept,
        month: monthStr,
        clearedBy: session?.displayName || session?.name || session?.customId || 'Super Admin',
      });

      if (!res.success) {
        alert('Failed to clear debt: ' + res.error);
        return;
      }

      alert(`✅ Successfully cleared debt balance for ${staffRow.name}!`);
      if (selectedStaffModal && selectedStaffModal.id === staffRow.id) {
        setSelectedStaffModal(null);
      }
      await handleLoad();
    } catch (err: any) {
      alert('Failed to clear debt: ' + err.message);
    } finally {
      setSyncingProfileId(null);
    }
  };

  const handleLoad = useCallback(async () => {
    const loadKey = `${selectedYear}-${selectedMonth}`;
    if (inFlightLoadKeyRef.current === loadKey) return;
    inFlightLoadKeyRef.current = loadKey;
    const permCollector: string[] = [];
    const failedCollector: string[] = [];
    try {
      setLoading(true);
      setLoadError(null);
      setTempRemovedKeys([]);

      const [globalTxns, holidaysSnap, ...attSnaps] = await Promise.all([
        fetchGlobalTransactionsForMonth(permCollector),
        getDocs(collection(db, 'hq_holidays')).catch((e) => {
          const msg = String(e?.message || e || '').toLowerCase();
          if (e?.code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
            permCollector.push('hq_holidays');
          }
          return { docs: [] } as any;
        }),
        ...ALL_PREFIXES.map(async (p) => {
          const attColName = p ? `${p}_attendance` : 'attendance';
          try {
            const [currSnap, prevSnap] = await Promise.all([
              getDocs(query(
                collection(db, attColName),
                where('date', '>=', `${monthStr}-01`),
                where('date', '<=', `${monthStr}-31`)
              )),
              getDocs(query(
                collection(db, attColName),
                where('date', '>=', `${prevMonthStr}-01`),
                where('date', '<=', `${prevMonthStr}-31`)
              )),
            ]);
            return { attColName, currDocs: currSnap.docs, prevDocs: prevSnap.docs };
          } catch (e: any) {
            const msg = String(e?.message || e || '').toLowerCase();
            if (e?.code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
              permCollector.push(attColName);
            }
            return { attColName, currDocs: [], prevDocs: [] };
          }
        }),
      ]);

      const allHolidaysList: HqHoliday[] = holidaysSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const monthHolidays = allHolidaysList.filter((h) => h.date && h.date.startsWith(monthStr));

      // Build unified attendance map once
      const attMapDocs = new Map<string, any>();
      attSnaps.forEach((res: any) => {
        if (res) {
          (res.currDocs || []).forEach((d: any) => {
            if (d && d.id) attMapDocs.set(`${res.attColName}-${d.id}`, { id: d.id, _collection: res.attColName, ...d.data() });
          });
          (res.prevDocs || []).forEach((d: any) => {
            if (d && d.id) attMapDocs.set(`${res.attColName}-${d.id}`, { id: d.id, _collection: res.attColName, ...d.data() });
          });
        }
      });
      const allAttDocs = Array.from(attMapDocs.values());

      const results = await Promise.all(ALL_DEPTS.map(async (dept) => {
        const prefix = getDeptPrefix(dept);
        try {
          const staffCol = dept === 'hq' ? 'hq_users'
            : dept === 'job-center' ? 'jobcenter_users'
            : dept === 'social-media' ? 'media_users'
            : `${prefix}_users`;

          const STAFF_ROLES = new Set([
            'admin', 'staff', 'cashier', 'superadmin', 'manager',
            'doctor', 'nurse', 'counselor', 'personnel', 'other',
          ]);

          const daysInThisCalendarMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
          const monthEndStr = `${monthStr}-${String(daysInThisCalendarMonth).padStart(2, '0')}`;

          let staffSnap;
          try {
            staffSnap = await getDocs(collection(db, staffCol));
          } catch (staffErr: any) {
            const msg = String(staffErr?.message || staffErr || '').toLowerCase();
            if (staffErr?.code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
              permCollector.push(staffCol);
            }
            throw staffErr;
          }
          const eligibleActiveStaff = staffSnap.docs
            .map(d => ({ id: d.id, ...d.data() as any, dept }))
            .filter((s: any) => {
              const name = String(s.name || s.displayName || '').toLowerCase();
              const email = String(s.email || '').toLowerCase();
              if (name.includes('super') || name.includes('network') || email.includes('super') || email.includes('network')) return false;

              const role = String(s.role || '').toLowerCase();
              if (['student', 'patient', 'family', 'visitor'].includes(role)) return false;

              const hasSalaryField = s.monthlySalary !== undefined || s.salary !== undefined;
              if (role && !STAFF_ROLES.has(role) && !hasSalaryField) return false;

              // Exclude if staff joined after selected month (unless attendance exists in month)
              const joiningRaw = s.joiningDate || s.startDate || s.dateJoined || s.createdAt;
              const joiningStr = formatDateString(joiningRaw);
              if (joiningStr && joiningStr > monthEndStr) {
                const sUid = s.staffId || s.id;
                const sCustomId = s.customId || '';
                const sEmpId = s.employeeId || '';
                const sNameLower = String(s.name || s.displayName || '').toLowerCase();
                const hasAttInScope = allAttDocs.some((a: any) => {
                  const aDate = formatDateString(a.date);
                  if (!aDate || (!aDate.startsWith(monthStr) && !aDate.startsWith(prevMonthStr))) return false;
                  const aSid = String(a.staffId || a.userId || a.customId || a.employeeId || '');
                  if (aSid && (aSid === sUid || aSid === s.id || aSid === sCustomId || aSid === sEmpId)) return true;
                  if (sNameLower && a.staffName && String(a.staffName).toLowerCase() === sNameLower) return true;
                  return false;
                });
                if (!hasAttInScope) {
                  return false;
                }
              }

              const statusStr = String(s.status || '').toLowerCase();
              return s.isActive !== false && !['inactive', 'resigned', 'terminated', 'executive', 'hide'].includes(statusStr);
            })
            .sort((a: any, b: any) => (a.name || a.displayName || '').localeCompare(b.name || b.displayName || ''));

          const hiddenPayrollStaff = eligibleActiveStaff
            .filter((s: any) => s.payrollHidden === true)
            .map((s: any) => ({
              id: s.id,
              dept,
              name: s.name || s.displayName || s.id,
              designation: s.designation || '',
              employeeCode: s.employeeId || s.customId || s.id,
              payrollHiddenBy: s.payrollHiddenBy || '',
              payrollHiddenAt: formatDateString(s.payrollHiddenAt),
            }));

          const allStaff = eligibleActiveStaff.filter((s: any) => s.payrollHidden !== true);

          if (allStaff.length === 0) return { dept, salaryRows: [], allFines: [], allStaff: [], hiddenPayrollStaff };

          // Fines
          const finesCol = `${prefix}_fines`;
          const finesSnap = await getDocs(collection(db, finesCol)).catch(() => ({ docs: [] } as any));
          const allFines = finesSnap.docs.map((d: any) => ({ id: d.id, dept, ...d.data() }));

          // Custom Salary Adjustments
          const adjCol = `${prefix}_salary_adjustments`;
          const adjSnap = await getDocs(collection(db, adjCol)).catch(() => ({ docs: [] } as any));
          const allAdjustments = adjSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

          // Salary Slips
          const salarySnap = await getDocs(collection(db, `${prefix}_salary_records`)).catch(() => ({ docs: [] } as any));
          const allSalarySlips = salarySnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

          const staffMap = Object.fromEntries(allStaff.map((s: any) => [s.id, s.name || s.displayName || s.id]));

          // Build salary rows
          const salaryRows = allStaff.map((staff: any) => {
            // 1. Calculate previous month payroll dynamically
            const prevCalc = calculateStaffMonthPayroll(
              staff,
              dept,
              prevYear,
              prevMonth,
              allAttDocs,
              allFines,
              allAdjustments,
              allSalarySlips,
              allHolidaysList,
              globalTxns,
              today,
              isAdvanceTxInSelectedMonth
            );

            // Determine if previous month ended with negative salary / deficit
            const prevManualAdvance = Number(prevCalc.customAdj?.previousAdvance || 0);
            const prevMonthTotalDeductions = Math.round(
              prevCalc.totalAbsentDeduction +
              prevCalc.totalFines +
              prevCalc.actualAdvance +
              prevCalc.totalCustomDeductions +
              prevManualAdvance
            );
            const prevMonthNetPayable = Math.floor(prevCalc.totalEarningsWithAdditions - prevMonthTotalDeductions);

            let calculatedPrevDebt = 0;
            if (prevMonthNetPayable < 0) {
              calculatedPrevDebt = Math.abs(prevMonthNetPayable);
            }
            if (prevCalc.netPayable < 0) {
              calculatedPrevDebt = Math.max(calculatedPrevDebt, Math.abs(prevCalc.netPayable));
            }
            if (prevCalc.slip) {
              const slipNet = Number(prevCalc.slip.netSalary ?? prevCalc.slip.netPayable ?? prevCalc.slip.net ?? prevCalc.slip.netAmount);
              if (!isNaN(slipNet) && slipNet < 0) {
                calculatedPrevDebt = Math.max(calculatedPrevDebt, Math.abs(slipNet));
              }
            }
            if (Number(staff.outstandingBalance) > 0) {
              calculatedPrevDebt = Math.max(calculatedPrevDebt, Number(staff.outstandingBalance));
            }
            if (Number(staff.salaryBalance) < 0) {
              calculatedPrevDebt = Math.max(calculatedPrevDebt, Math.abs(Number(staff.salaryBalance)));
            }

            // 2. Calculate current month payroll
            const currCalc = calculateStaffMonthPayroll(
              staff,
              dept,
              selectedYear,
              selectedMonth,
              allAttDocs,
              allFines,
              allAdjustments,
              allSalarySlips,
              allHolidaysList,
              globalTxns,
              today,
              isAdvanceTxInSelectedMonth
            );

            // Check if manager explicitly entered custom previousAdvance in current month
            const hasManualPrev = currCalc.customAdj?.overridePreviousAdvance === true ||
              (currCalc.customAdj?.previousAdvance !== undefined &&
               currCalc.customAdj?.previousAdvance !== null &&
               currCalc.customAdj?.previousAdvance !== '');

            const manualPrevAdvance = hasManualPrev ? (Number(currCalc.customAdj.previousAdvance) || 0) : 0;
            const previousMonthDebt = hasManualPrev ? manualPrevAdvance : calculatedPrevDebt;

            const totalAdvance = currCalc.actualAdvance;
            const totalDeductions = Math.round(
              currCalc.totalAbsentDeduction +
              currCalc.totalFines +
              totalAdvance +
              previousMonthDebt +
              currCalc.totalCustomDeductions
            );
            const netPayable = Math.floor(currCalc.totalEarningsWithAdditions - totalDeductions);

            // Itemized date-wise deduction & addition breakdown
            const breakdownItems: Array<{
              id: string;
              date: string;
              category: 'addition' | 'deduction' | 'exempt';
              type: 'absent' | 'fine' | 'advance' | 'security' | 'remaining' | 'bonus' | 'allowance' | 'custom_add' | 'custom_ded' | 'holiday' | 'paid_leave';
              amount: number;
              reason: string;
              recordedBy?: string;
              isExempt?: boolean;
            }> = [];

            // Additions
            if (currCalc.remainingBalance > 0) {
              breakdownItems.push({
                id: `rem-${staff.id}`,
                date: monthStr,
                category: 'addition',
                type: 'remaining',
                amount: currCalc.remainingBalance,
                reason: 'Remaining Salary / Previous Arrears Added',
                recordedBy: currCalc.customAdj?.updatedBy || 'Manager',
              });
            }
            if (currCalc.bonus > 0) {
              breakdownItems.push({
                id: `bonus-${staff.id}`,
                date: monthStr,
                category: 'addition',
                type: 'bonus',
                amount: currCalc.bonus,
                reason: 'Performance Bonus / Reward',
                recordedBy: currCalc.customAdj?.updatedBy || 'Manager',
              });
            }
            if (currCalc.allowance > 0) {
              breakdownItems.push({
                id: `allow-${staff.id}`,
                date: monthStr,
                category: 'addition',
                type: 'allowance',
                amount: currCalc.allowance,
                reason: 'Overtime / Special Allowance',
                recordedBy: currCalc.customAdj?.updatedBy || 'Manager',
              });
            }
            currCalc.customAdditionsList.forEach((ca, idx) => {
              breakdownItems.push({
                id: `cadd-${staff.id}-${idx}`,
                date: monthStr,
                category: 'addition',
                type: 'custom_add',
                amount: ca.amount,
                reason: ca.label || 'Custom Salary Addition',
                recordedBy: currCalc.customAdj?.updatedBy || 'Manager',
              });
            });

            // Deductions
            currCalc.absences.forEach((a: any, idx: number) => {
              breakdownItems.push({
                id: `absent-${a.date}-${idx}`,
                date: String(a.date),
                category: 'deduction',
                type: 'absent',
                amount: Math.round(currCalc.dailyRate),
                reason: a.reason,
              });
            });

            currCalc.staffFines.forEach((f: any) => {
              const dStr = formatDateString(f.date || f.month) || '—';
              breakdownItems.push({
                id: f.id || `fine-${dStr}`,
                date: dStr,
                category: 'deduction',
                type: 'fine',
                amount: Number(f.amount || 0),
                reason: f.reason || 'Fine imposed',
                recordedBy: f.recordedBy || 'Manager',
              });
            });

            currCalc.staffAdvanceTxns.forEach((tx: any) => {
              const dateStr = formatDateString(tx.transactionDate || tx.date || tx.createdAt) || String(tx.month || monthStr);
              breakdownItems.push({
                id: tx.id || `adv-${dateStr}`,
                date: dateStr,
                category: 'deduction',
                type: 'advance',
                amount: Number(tx.amount || 0),
                reason: tx.description || tx.categoryName || 'Advance Salary taken',
                recordedBy: tx.recordedBy || tx.cashierName || 'Cashier / Manager',
              });
            });

            if (currCalc.staffAdvanceTxns.length === 0 && totalAdvance > 0) {
              breakdownItems.push({
                id: `doc-adv-${staff.id}`,
                date: monthStr,
                category: 'deduction',
                type: 'advance',
                amount: totalAdvance,
                reason: 'Monthly Advance Salary Record',
                recordedBy: currCalc.customAdj?.updatedBy || 'System Record',
              });
            }

            // Previous Month Negative Salary Cut Item
            if (previousMonthDebt > 0) {
              breakdownItems.push({
                id: `prev-debt-${staff.id}`,
                date: `${prevMonthStr}`,
                category: 'deduction',
                type: 'advance',
                amount: previousMonthDebt,
                reason: `Previous Month (${MONTHS[prevMonth]} ${prevYear}) Negative Salary Cut / Deficit`,
                recordedBy: 'Automatic Payroll Carryover',
              });
            }

            if (currCalc.securityFee > 0) {
              breakdownItems.push({
                id: `sec-${staff.id}`,
                date: monthStr,
                category: 'deduction',
                type: 'security',
                amount: currCalc.securityFee,
                reason: 'Security Fee Deduction',
                recordedBy: currCalc.customAdj?.updatedBy || 'Manager',
              });
            }

            currCalc.customDeductionsList.forEach((cd, idx) => {
              breakdownItems.push({
                id: `cded-${staff.id}-${idx}`,
                date: monthStr,
                category: 'deduction',
                type: 'custom_ded',
                amount: cd.amount,
                reason: cd.label || 'Custom Salary Deduction',
                recordedBy: currCalc.customAdj?.updatedBy || 'Manager',
              });
            });

            breakdownItems.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

            return {
              id: staff.id,
              staffId: staff.staffId || staff.id,
              name: staff.name || staff.displayName || '—',
              designation: staff.designation || staff.role || '—',
              employeeCode: staff.employeeId || staff.customId || staff.id,
              joiningDate: currCalc.joiningDateStr,
              dept,
              weeklyOffDay: staff.weeklyOffDay || 'none',
              gross: currCalc.gross,
              effectiveGross: currCalc.effectiveGross,
              dailyRate: currCalc.dailyRate,
              payableDays: currCalc.payableDays,
              earnings: currCalc.baseEarnedSalary,
              absentDays: currCalc.totalAbsentDays,
              weeklyOffDaysCount: currCalc.weeklyOffDaysCount,
              holidayDaysCount: currCalc.holidayDaysCount,
              absences: currCalc.absences,
              totalAbsentDeduction: currCalc.totalAbsentDeduction,
              staffFines: currCalc.staffFines,
              totalFines: currCalc.totalFines,
              totalAdvance,
              previousMonthDebt,
              previousMonthLabel: `${MONTHS[prevMonth]} ${prevYear}`,
              staffAdvanceTxns: currCalc.staffAdvanceTxns,
              customAdj: currCalc.customAdj,
              remainingBalance: currCalc.remainingBalance,
              bonus: currCalc.bonus,
              allowance: currCalc.allowance,
              customAdditionsList: currCalc.customAdditionsList,
              totalCustomAdditions: currCalc.totalCustomAdditions,
              securityFee: currCalc.securityFee,
              customDeductionsList: currCalc.customDeductionsList,
              totalCustomDeductions: currCalc.totalCustomDeductions,
              notes: currCalc.customAdj?.notes || '',
              deductions: totalDeductions,
              netPayable,
              breakdownItems,
              isPaid: currCalc.isPaid,
              slip: currCalc.slip,
            };
          });

          const monthFinesFiltered = allFines.filter((f: any) => {
            const fDateStr = formatDateString(f.date || f.month);
            return fDateStr.startsWith(monthStr);
          }).map((f: any) => ({
            ...f,
            date: formatDateString(f.date || f.month),
            staffName: staffMap[f.staffId] || f.staffId
          }));

          return { dept, salaryRows, allFines: monthFinesFiltered, allStaff, hiddenPayrollStaff };
        } catch (e: any) {
          console.error(`Error loading dept ${dept}:`, e);
          const msg = String(e?.message || e || '').toLowerCase();
          if (e?.code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
            permCollector.push(`${dept}_users`);
          }
          failedCollector.push(dept);
          return { dept, salaryRows: [], allFines: [], allStaff: [], hiddenPayrollStaff: [] };
        }
      }));

      const allSalaryRows = results.flatMap(r => r.salaryRows);
      const allFines = results.flatMap(r => r.allFines);
      const allStaff = results.flatMap(r => r.allStaff);
      const hiddenPayrollStaff = results.flatMap(r => r.hiddenPayrollStaff || []);

      setData({
        byDept: Object.fromEntries(results.map(r => [r.dept, r])),
        allSalaryRows,
        allFines,
        allStaff,
        hiddenPayrollStaff,
        allHolidays: monthHolidays,
        totalGross: allSalaryRows.reduce((s, r) => s + r.gross, 0),
        totalNet: allSalaryRows.reduce((s, r) => s + r.netPayable, 0),
        totalAdditions: allSalaryRows.reduce((s, r) => s + r.totalCustomAdditions, 0),
        totalSecurityFees: allSalaryRows.reduce((s, r) => s + r.securityFee, 0),
        totalDeductions: allSalaryRows.reduce((s, r) => s + r.deductions, 0),
        totalAbsentDeductions: allSalaryRows.reduce((s, r) => s + r.totalAbsentDeduction, 0),
        totalFinesAmount: allFines.reduce((s: number, f: any) => s + Number(f.amount || 0), 0),
        totalAdvancesAmount: allSalaryRows.reduce((s, r) => s + r.totalAdvance, 0),
        totalPreviousDebtAmount: allSalaryRows.reduce((s, r) => s + (r.previousMonthDebt || 0), 0),
        monthLabel: `${MONTHS[selectedMonth]} ${selectedYear}`,
      });

      // If a staff modal is open, refresh its data in place
      setSelectedStaffModal((prevModal: any) => {
        if (!prevModal) return null;
        const updated = allSalaryRows.find(r => r.id === prevModal.id && r.dept === prevModal.dept);
        return updated || prevModal;
      });

    } catch (err: any) {
      console.error('Payroll load error:', err);
      const msg = String(err?.message || err || '');
      setLoadError(msg);
      if (err?.code === 'permission-denied' || msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        permCollector.push('core_collections');
      }
      if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('backend') || msg.toLowerCase().includes('reach')) {
        setOfflineDetected(true);
      }
    } finally {
      if (inFlightLoadKeyRef.current === loadKey) {
        inFlightLoadKeyRef.current = null;
      }
      setPermissionErrors(Array.from(new Set(permCollector)));
      setFailedDepts(Array.from(new Set(failedCollector)));
      setLoading(false);
    }
  }, [monthStr, prevMonthStr, prevMonth, prevYear, selectedMonth, selectedYear, today]);

  // Session & Network Recovery Handlers for UX guidance
  const handleRefreshSession = async () => {
    try {
      setRefreshingSession(true);
      if (auth.currentUser) {
        await auth.currentUser.getIdToken(true);
      }
      await handleLoad();
    } catch (err: any) {
      console.error('Failed to refresh session:', err);
      await handleLoad();
    } finally {
      setRefreshingSession(false);
    }
  };

  const handleReconnectNetwork = async () => {
    try {
      setLoading(true);
      await enableNetwork(db);
      setOfflineDetected(false);
      await handleLoad();
    } catch (err: any) {
      console.error('Failed to enable network:', err);
      await handleLoad();
    } finally {
      setLoading(false);
    }
  };

  const handleReLogin = () => {
    localStorage.removeItem('hq_session');
    router.push('/hq/login');
  };

  const sessionUid = session?.uid;
  const sessionRole = session?.role;

  // Auto-load on mount & month/year change
  useEffect(() => {
    if (sessionLoading) return;
    if (!sessionUid || !sessionRole || !['manager', 'superadmin'].includes(sessionRole)) {
      router.push('/hq/login');
      return;
    }
    handleLoad();
  }, [sessionUid, sessionRole, sessionLoading, router, handleLoad]);

  // Customization Form Handler
  const openCustomizeModal = (staffRow: any) => {
    const adj = staffRow.customAdj || {};
    const hasExplicitPrevAdv = adj.overridePreviousAdvance === true || (adj.previousAdvance !== undefined && adj.previousAdvance !== null && adj.previousAdvance !== '');
    const prevAdvValue = hasExplicitPrevAdv
      ? String(adj.previousAdvance ?? 0)
      : (staffRow.previousMonthDebt !== undefined && staffRow.previousMonthDebt !== null && staffRow.previousMonthDebt > 0 ? String(staffRow.previousMonthDebt) : '');

    setCustomizeModalStaff(staffRow);
    setCustomizeForm({
      baseSalary: String(adj.baseSalaryOverride ?? adj.baseSalary ?? staffRow.gross ?? ''),
      remainingBalance: adj.remainingBalance !== undefined && adj.remainingBalance !== null && adj.remainingBalance !== 0 ? String(adj.remainingBalance) : '',
      bonus: adj.bonus !== undefined && adj.bonus !== null && adj.bonus !== 0 ? String(adj.bonus) : '',
      allowance: adj.allowance !== undefined && adj.allowance !== null && adj.allowance !== 0 ? String(adj.allowance) : '',
      securityFee: adj.securityFee !== undefined && adj.securityFee !== null && adj.securityFee !== 0 ? String(adj.securityFee) : '',
      previousAdvance: prevAdvValue,
      overridePreviousAdvance: hasExplicitPrevAdv,
      advanceSalaryOverride: adj.advanceSalaryOverride !== undefined && adj.advanceSalaryOverride !== null && adj.advanceSalaryOverride !== '' ? String(adj.advanceSalaryOverride) : '',
      clearProfileDebt: false,
      notes: adj.notes || '',
      customAdditions: adj.customAdditions ? adj.customAdditions.map((ca: any) => ({
        id: ca.id || String(Math.random()),
        label: ca.label || '',
        amount: String(ca.amount || '')
      })) : [],
      customDeductions: adj.customDeductions ? adj.customDeductions.map((cd: any) => ({
        id: cd.id || String(Math.random()),
        label: cd.label || '',
        amount: String(cd.amount || '')
      })) : [],
    });
  };

  const handleSaveCustomization = async () => {
    if (!customizeModalStaff) return;
    try {
      setSavingCustomization(true);
      const parsedAdditions = customizeForm.customAdditions
        .filter(ca => ca.label.trim() && Number(ca.amount) > 0)
        .map(ca => ({ id: ca.id, label: ca.label.trim(), amount: Number(ca.amount) }));

      const parsedDeductions = customizeForm.customDeductions
        .filter(cd => cd.label.trim() && Number(cd.amount) > 0)
        .map(cd => ({ id: cd.id, label: cd.label.trim(), amount: Number(cd.amount) }));

      const baseSalaryNum = customizeForm.baseSalary !== '' ? Number(customizeForm.baseSalary) : undefined;
      const remainingBalNum = Number(customizeForm.remainingBalance) || 0;
      const bonusNum = Number(customizeForm.bonus) || 0;
      const allowanceNum = Number(customizeForm.allowance) || 0;
      const secFeeNum = Number(customizeForm.securityFee) || 0;
      const prevAdvNum = customizeForm.previousAdvance !== '' ? Number(customizeForm.previousAdvance) : 0;
      const overridePrev = customizeForm.overridePreviousAdvance || customizeForm.previousAdvance !== '';
      const advanceOverrideNum = customizeForm.advanceSalaryOverride !== '' ? Number(customizeForm.advanceSalaryOverride) : null;

      // Calculate net payable
      const effectiveGross = baseSalaryNum !== undefined && baseSalaryNum > 0 ? baseSalaryNum : (customizeModalStaff.gross || 0);
      const dailyRate = effectiveGross / 30;
      const earnedBase = Math.round((customizeModalStaff.payableDays || 0) * dailyRate);
      const totalCustomAdd = remainingBalNum + bonusNum + allowanceNum + parsedAdditions.reduce((s, a) => s + a.amount, 0);
      const totalCustomDed = secFeeNum + parsedDeductions.reduce((s, d) => s + d.amount, 0);
      const monthlyAdvance = advanceOverrideNum !== null ? advanceOverrideNum : (customizeModalStaff.actualAdvance || 0);
      const appliedPrevDebt = overridePrev ? prevAdvNum : (customizeModalStaff.previousMonthDebt || 0);
      const totalDed = Math.round((customizeModalStaff.totalAbsentDeduction || 0) + (customizeModalStaff.totalFines || 0) + monthlyAdvance + appliedPrevDebt + totalCustomDed);
      const calcNetPayable = Math.floor((earnedBase + totalCustomAdd) - totalDed);

      const res = await saveSalaryCustomizationAction({
        staffId: customizeModalStaff.id,
        staffName: customizeModalStaff.name,
        dept: customizeModalStaff.dept as StaffDept,
        month: monthStr,
        baseSalary: baseSalaryNum,
        remainingBalance: remainingBalNum,
        bonus: bonusNum,
        allowance: allowanceNum,
        securityFee: secFeeNum,
        previousAdvance: prevAdvNum,
        overridePreviousAdvance: overridePrev,
        advanceSalaryOverride: advanceOverrideNum,
        clearProfileDebt: customizeForm.clearProfileDebt || (overridePrev && prevAdvNum === 0),
        customAdditions: parsedAdditions,
        customDeductions: parsedDeductions,
        notes: customizeForm.notes.trim(),
        updatedBy: session?.displayName || session?.name || session?.customId || 'Super Admin',
        calcNetPayable,
      });

      if (!res.success) {
        alert('Failed to save salary customization: ' + res.error);
        return;
      }

      setCustomizeModalStaff(null);
      await handleLoad();
      alert(`✅ Salary customized and successfully saved to ${customizeModalStaff.name}'s profile!`);
    } catch (err: any) {
      alert('Failed to save salary customization: ' + err.message);
    } finally {
      setSavingCustomization(false);
    }
  };

  const handleAddFine = async () => {
    if (!fineForm.dept || !fineForm.staffId || !fineForm.amount || !fineForm.reason) {
      alert('Department, staff, amount and reason are all required.');
      return;
    }
    try {
      setSavingFine(true);
      const prefix = getDeptPrefix(fineForm.dept as StaffDept);
      await addDoc(collection(db, `${prefix}_fines`), {
        staffId: fineForm.staffId,
        amount: Number(fineForm.amount),
        reason: fineForm.reason.trim(),
        date: fineForm.date || monthStr,
        month: fineForm.date ? fineForm.date.substring(0, 7) : monthStr,
        recordedBy: session?.name || session?.customId || 'Manager',
        createdAt: Timestamp.now(),
      });
      setFineForm({ dept: '', staffId: '', amount: '', reason: '', date: '' });
      setShowFineForm(false);
      await handleLoad();
    } catch (err: any) {
      alert('Failed to save fine: ' + err.message);
    } finally {
      setSavingFine(false);
    }
  };

  const handleDeleteFine = async (fine: any, optionalStaffRow?: any) => {
    if (!fine || !fine.id) return;
    const fineAmt = Number(fine.amount || 0);
    const fineDate = fine.date || fine.month || '';
    const fineReason = fine.reason || 'Disciplinary Fine';
    const staffName = fine.staffName || optionalStaffRow?.name || 'Staff Member';

    if (!confirm(`Delete this fine of ${formatPKR(fineAmt)} on ${fineDate} (${fineReason}) for ${staffName}?\n\nThis will completely remove it from payroll deductions, finance records, and the staff profile documents.`)) {
      return;
    }

    try {
      setDeletingId(fine.id);

      const res = await deleteStaffFineAction({
        fineId: fine.id,
        staffId: fine.staffId || optionalStaffRow?.id,
        dept: fine.dept || optionalStaffRow?.dept,
        date: fineDate,
        amount: fineAmt,
        reason: fineReason,
        letterUrl: fine.letterUrl,
        referenceNumber: fine.referenceNumber,
        deletedBy: session?.displayName || session?.name || 'Manager',
      });

      if (!res.success) {
        throw new Error(res.error || 'Failed to delete fine');
      }

      // Optimistically update selectedStaffModal if open
      if (selectedStaffModal) {
        setSelectedStaffModal((prev: any) => {
          if (!prev) return null;
          const updatedFines = (prev.staffFines || []).filter((f: any) => f.id !== fine.id);
          const newTotalFines = updatedFines.reduce((s: number, f: any) => s + (Number(f.amount) || 0), 0);
          const updatedBreakdown = (prev.breakdownItems || []).filter((item: any) => {
            if (item.id === fine.id) return false;
            if (item.type === 'fine' && item.date === fineDate && Number(item.amount) === fineAmt) return false;
            return true;
          });
          const newTotalDeductions = Math.round((prev.totalAbsentDeduction || 0) + newTotalFines + (prev.totalAdvance || 0) + (prev.previousMonthDebt || 0) + (prev.totalCustomDeductions || 0));
          const newNetPayable = Math.floor(((prev.earnings || 0) + (prev.totalCustomAdditions || 0)) - newTotalDeductions);

          return {
            ...prev,
            staffFines: updatedFines,
            totalFines: newTotalFines,
            breakdownItems: updatedBreakdown,
            deductions: newTotalDeductions,
            netPayable: newNetPayable,
          };
        });
      }

      // Optimistically update customizeModalStaff if open
      if (customizeModalStaff) {
        setCustomizeModalStaff((prev: any) => {
          if (!prev) return null;
          const updatedFines = (prev.staffFines || []).filter((f: any) => f.id !== fine.id);
          const newTotalFines = updatedFines.reduce((s: number, f: any) => s + (Number(f.amount) || 0), 0);
          return {
            ...prev,
            staffFines: updatedFines,
            totalFines: newTotalFines,
          };
        });
      }

      await handleLoad();
    } catch (err: any) {
      alert('Failed to delete fine: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteAdvance = async (advance: any, optionalStaffRow?: any) => {
    if (!advance) return;
    const advAmt = Number(advance.amount || 0);
    const advDate = advance.date || advance.month || monthStr;
    const advReason = advance.reason || advance.description || 'Advance Salary';
    const staffName = advance.staffName || optionalStaffRow?.name || 'Staff Member';
    const staffId = advance.staffId || optionalStaffRow?.id || optionalStaffRow?.staffId;
    const dept = advance.dept || optionalStaffRow?.dept;
    const txId = advance._collection ? advance.id : advance.id?.startsWith('adv-') || advance.id?.startsWith('doc-') ? undefined : advance.id;
    const collectionName = advance._collection || undefined;

    if (!confirm(`Delete this advance of ${formatPKR(advAmt)} on ${advDate} (${advReason}) for ${staffName}?\n\nThis will completely remove it from payroll advance deductions, transaction records, and reset the advance salary on staff records.`)) {
      return;
    }

    try {
      setDeletingAdvanceId(advance.id || 'adv');

      const res = await deleteStaffAdvanceAction({
        txId,
        collectionName,
        staffId,
        dept,
        amount: advAmt,
        date: advDate,
        month: monthStr,
        reason: advReason,
        deletedBy: session?.displayName || session?.name || 'Manager',
      });

      if (!res.success) {
        throw new Error(res.error || 'Failed to delete advance');
      }

      // Optimistically update selectedStaffModal if open
      if (selectedStaffModal) {
        setSelectedStaffModal((prev: any) => {
          if (!prev) return null;
          const updatedTxns = (prev.staffAdvanceTxns || []).filter((t: any) => {
            if (txId && t.id === txId) return false;
            if (advance.id && t.id === advance.id) return false;
            if (Number(t.amount) === advAmt && (t.date === advDate || t.transactionDate === advDate)) return false;
            return true;
          });
          const newTotalAdvance = Math.max(0, (prev.totalAdvance || 0) - advAmt);
          const updatedBreakdown = (prev.breakdownItems || []).filter((item: any) => {
            if (item.id === advance.id) return false;
            if (item.type === 'advance' && Number(item.amount) === advAmt && item.date === advDate) return false;
            return true;
          });
          const newTotalDeductions = Math.round((prev.totalAbsentDeduction || 0) + (prev.totalFines || 0) + newTotalAdvance + (prev.previousMonthDebt || 0) + (prev.totalCustomDeductions || 0));
          const newNetPayable = Math.floor(((prev.earnings || 0) + (prev.totalCustomAdditions || 0)) - newTotalDeductions);

          return {
            ...prev,
            staffAdvanceTxns: updatedTxns,
            totalAdvance: newTotalAdvance,
            breakdownItems: updatedBreakdown,
            deductions: newTotalDeductions,
            netPayable: newNetPayable,
          };
        });
      }

      // Optimistically update customizeModalStaff if open
      if (customizeModalStaff) {
        setCustomizeModalStaff((prev: any) => {
          if (!prev) return null;
          const updatedTxns = (prev.staffAdvanceTxns || []).filter((t: any) => {
            if (txId && t.id === txId) return false;
            if (advance.id && t.id === advance.id) return false;
            if (Number(t.amount) === advAmt) return false;
            return true;
          });
          const newTotalAdvance = Math.max(0, (prev.actualAdvance || prev.totalAdvance || 0) - advAmt);
          return {
            ...prev,
            staffAdvanceTxns: updatedTxns,
            actualAdvance: newTotalAdvance,
            totalAdvance: newTotalAdvance,
          };
        });
        setCustomizeForm((p: any) => ({
          ...p,
          advanceSalaryOverride: '0',
        }));
      }

      await handleLoad();
    } catch (err: any) {
      alert('Failed to delete advance: ' + err.message);
    } finally {
      setDeletingAdvanceId(null);
    }
  };

  const openHolidayModalWithParams = (params?: { date?: string; scope?: 'all' | 'department' | 'staff'; dept?: StaffDept; staffId?: string; staffName?: string; type?: 'holiday' | 'paid_leave' }) => {
    setHolidayForm({
      date: params?.date || todayStr,
      label: params?.type === 'holiday' ? 'Official Holiday' : (params?.staffName ? `Paid Leave for ${params.staffName}` : 'Approved Paid Leave'),
      type: params?.type || (params?.staffId ? 'paid_leave' : 'holiday'),
      scope: params?.scope || (params?.staffId ? 'staff' : (params?.dept ? 'department' : 'all')),
      departments: params?.dept ? [params.dept] : [],
      staffIds: params?.staffId ? [params.staffId] : [],
    });
    setShowHolidayModal(true);
  };

  const handleSaveHolidayOrPaidLeave = async () => {
    if (!holidayForm.date || !holidayForm.label.trim()) {
      alert('Please provide date and title / reason for the leave/holiday.');
      return;
    }
    if (holidayForm.scope === 'department' && (!holidayForm.departments || holidayForm.departments.length === 0)) {
      alert('Please select at least one department.');
      return;
    }
    if (holidayForm.scope === 'staff' && (!holidayForm.staffIds || holidayForm.staffIds.length === 0)) {
      alert('Please select at least one staff member.');
      return;
    }
    setSavingHoliday(true);
    try {
      await addDoc(collection(db, 'hq_holidays'), {
        date: holidayForm.date,
        label: holidayForm.label.trim(),
        type: holidayForm.type || 'paid_leave',
        scope: holidayForm.scope,
        departments: holidayForm.departments || [],
        staffIds: holidayForm.staffIds || [],
        createdBy: session?.name || session?.customId || 'Manager',
        createdAt: Timestamp.now(),
      });

      if (holidayForm.scope === 'staff' && holidayForm.staffIds?.length > 0) {
        await Promise.all(holidayForm.staffIds.map(async (sId) => {
          const staffObj = (data?.allStaff || []).find((s: any) => s.id === sId || s.staffId === sId);
          if (staffObj) {
            const prefix = getDeptPrefix(staffObj.dept as StaffDept);
            const attId = `${holidayForm.date}_${staffObj.id}`;
            await setDoc(doc(db, `${prefix}_attendance`, attId), {
              staffId: staffObj.id,
              date: holidayForm.date,
              status: 'paid_leave',
              reason: holidayForm.label.trim(),
              markedByName: session?.name || 'Manager',
              updatedAt: Timestamp.now(),
            }, { merge: true }).catch(() => {});
          }
        }));
      }

      alert(`✅ Successfully saved "${holidayForm.label}" on ${holidayForm.date}! This day is 100% paid and salary will NOT be cut.`);
      setShowHolidayModal(false);
      await handleLoad();
    } catch (err: any) {
      alert('Failed to save paid leave / holiday: ' + err.message);
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleInstantMakePaidLeave = async (staffRow: any, dateStr: string) => {
    if (!confirm(`Mark ${dateStr} as Paid Leave for ${staffRow.name}? This will remove the absence deduction and restore full daily salary.`)) return;
    try {
      setMarkingPaidLeaveDate(dateStr);
      const leaveLabel = `Approved Paid Leave (${staffRow.name})`;

      await addDoc(collection(db, 'hq_holidays'), {
        date: dateStr,
        label: leaveLabel,
        type: 'paid_leave',
        scope: 'staff',
        departments: [staffRow.dept],
        staffIds: [staffRow.id, staffRow.staffId, staffRow.employeeCode].filter(Boolean),
        createdBy: session?.name || session?.customId || 'Manager',
        createdAt: Timestamp.now(),
      });

      const prefix = getDeptPrefix(staffRow.dept as StaffDept);
      const attId = `${dateStr}_${staffRow.id}`;
      await setDoc(doc(db, `${prefix}_attendance`, attId), {
        staffId: staffRow.id,
        date: dateStr,
        status: 'paid_leave',
        reason: leaveLabel,
        markedByName: session?.name || 'Manager',
        updatedAt: Timestamp.now(),
      }, { merge: true }).catch(() => {});

      await handleLoad();
    } catch (err: any) {
      alert('Failed to mark paid leave: ' + err.message);
    } finally {
      setMarkingPaidLeaveDate(null);
    }
  };

  const handleDeleteHoliday = async (holiday: HqHoliday) => {
    if (!confirm(`Delete "${holiday.label}" on ${holiday.date}? Absences on this date may be deducted again.`)) return;
    try {
      setDeletingHolidayId(holiday.id);
      await deleteDoc(doc(db, 'hq_holidays', holiday.id));
      await handleLoad();
    } catch (err: any) {
      alert('Failed to delete: ' + err.message);
    } finally {
      setDeletingHolidayId(null);
    }
  };

  const handleUpdateStaffWeeklyOff = async (staffRow: any, newOffDay: string) => {
    try {
      setUpdatingOffDayId(staffRow.id);
      const prefix = getDeptPrefix(staffRow.dept as StaffDept);
      const dept = staffRow.dept as StaffDept;
      const staffCol = dept === 'hq' ? 'hq_users'
        : dept === 'job-center' ? 'jobcenter_users'
        : dept === 'social-media' ? 'media_users'
        : `${prefix}_users`;

      await updateDoc(doc(db, staffCol, staffRow.id), {
        weeklyOffDay: newOffDay,
        updatedAt: Timestamp.now(),
      });
      await handleLoad();
    } catch (err: any) {
      alert('Failed to update weekly off day: ' + err.message);
    } finally {
      setUpdatingOffDayId(null);
    }
  };

  const handlePrint = () => {
    const styleId = 'payroll-sheet-main-print-style';
    let style = document.getElementById(styleId);
    if (!style) {
      style = document.createElement('style');
      style.id = styleId;
      document.head.appendChild(style);
    }
    style.innerHTML = `
      @media print {
        @page {
          size: A4 landscape;
          margin: 8mm 6mm;
        }
        html, body {
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          color: #0f172a !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body * {
          visibility: hidden !important;
        }
        #hq-payroll-print, #hq-payroll-print * {
          visibility: visible !important;
        }
        #hq-payroll-print {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          overflow: visible !important;
        }
        .no-print, .no-print *, .no-print-col, button, select, input {
          display: none !important;
          visibility: hidden !important;
        }
        #hq-payroll-print table {
          width: 100% !important;
          min-width: 100% !important;
          max-width: 100% !important;
          table-layout: fixed !important;
          border-collapse: collapse !important;
          font-size: 9px !important;
          border: 1.5px solid #0f172a !important;
          margin-top: 6px !important;
        }
        #hq-payroll-print thead {
          display: table-header-group !important;
        }
        #hq-payroll-print thead th {
          background-color: #064e3b !important;
          color: #ffffff !important;
          border: 1px solid #042f2e !important;
          padding: 5px 3px !important;
          font-size: 9px !important;
          font-weight: 800 !important;
          text-transform: uppercase !important;
          letter-spacing: 0.02em !important;
          text-align: center !important;
          word-break: break-word !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        #hq-payroll-print tbody tr {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          border-bottom: 1px solid #cbd5e1 !important;
        }
        #hq-payroll-print tbody tr:nth-child(even) {
          background-color: #f8fafc !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        #hq-payroll-print tbody td {
          border: 1px solid #cbd5e1 !important;
          padding: 4px 3px !important;
          font-size: 9px !important;
          vertical-align: middle !important;
        }
        #hq-payroll-print tr.print-total-row td {
          background-color: #ecfdf5 !important;
          border-top: 2px solid #0f172a !important;
          border-bottom: 2px solid #0f172a !important;
          padding: 5px 3px !important;
          font-weight: 900 !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        #hq-payroll-print .print-header-box {
          border: 2px solid #0f172a !important;
          border-radius: 6px !important;
          padding: 8px 12px !important;
          margin-bottom: 8px !important;
          background: #ffffff !important;
        }
        #hq-payroll-print .print-signatures {
          display: grid !important;
          grid-template-columns: repeat(3, 1fr) !important;
          gap: 20px !important;
          margin-top: 25px !important;
          padding-top: 15px !important;
          border-top: 1.5px solid #0f172a !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
      }
    `;
    document.body.classList.add('printing-payroll-sheet');

    const cleanup = () => {
      document.body.classList.remove('printing-payroll-sheet');
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);
    window.print();
  };
  const handleDownload = async () => {
    if (!printRef.current) return;
    await downloadElementAsPng(printRef.current, `hq-payroll-all-depts-${monthStr}.png`, {
      scale: 2, backgroundColor: '#ffffff', style: { width: '1400px', maxWidth: 'none' }
    });
  };

  const handlePrintSingleSlip = () => {
    const style = document.createElement('style');
    style.id = 'single-slip-print-style';
    style.innerHTML = `
      @media print {
        @page { size: auto; margin: 10mm; }
        body * { display: none !important; }
        #salary-slip-modal-print-container, #salary-slip-modal-print-container * { display: block !important; }
        #salary-slip-modal-print-container { position: fixed !important; left: 0 !important; top: 0 !important; width: 100% !important; margin: 0 !important; padding: 0 !important; background: white !important; }
        #salary-slip-modal-print-container .no-print-modal { display: none !important; }
      }
    `;
    document.head.appendChild(style);
    document.body.classList.add('printing-single-slip');

    const cleanup = () => {
      document.body.classList.remove('printing-single-slip');
      const el = document.getElementById('single-slip-print-style');
      if (el) el.remove();
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  const handleDownloadSingleSlip = async () => {
    if (!slipStaffModal) return;
    const el = document.getElementById('salary-slip-print-root');
    if (!el) return;
    const safeName = (slipStaffModal.name || 'employee').replace(/\s+/g, '-');
    await downloadElementAsPng(el, `salary-slip-${safeName}-${monthStr}.png`, { scale: 2, backgroundColor: '#ffffff' });
  };

  const getPayrollRowKey = (r: { dept: string; id: string }) => `${r.dept}::${r.id}`;

  const handleRemoveRowForNow = () => {
    if (!deleteRowTarget) return;
    const key = getPayrollRowKey(deleteRowTarget);
    setTempRemovedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setDeleteRowTarget(null);
    setDeleteRowError(null);
  };

  const handlePermanentlyDeleteRow = async () => {
    if (!deleteRowTarget || permanentlyDeletingRow) return;
    setPermanentlyDeletingRow(true);
    setDeleteRowError(null);
    try {
      const res = await hideStaffFromPayrollAction({
        staffId: deleteRowTarget.id,
        staffName: deleteRowTarget.name,
        dept: deleteRowTarget.dept as StaffDept,
        hiddenBy: session?.displayName || session?.name || session?.customId || 'HQ Manager',
      });
      if (!res.success) {
        setDeleteRowError(res.error || 'Could not permanently delete this row.');
        return;
      }

      const targetKey = getPayrollRowKey(deleteRowTarget);
      const hiddenEntry = {
        id: deleteRowTarget.id,
        dept: deleteRowTarget.dept,
        name: deleteRowTarget.name || deleteRowTarget.id,
        designation: deleteRowTarget.designation || '',
        employeeCode: deleteRowTarget.employeeCode || deleteRowTarget.id,
        payrollHiddenBy: session?.displayName || session?.name || session?.customId || 'HQ Manager',
        payrollHiddenAt: todayStr,
      };
      setTempRemovedKeys((prev) => prev.filter((k) => k !== targetKey));
      setData((prev: any) => {
        if (!prev?.allSalaryRows) return prev;
        const remainingRows = prev.allSalaryRows.filter((r: any) => getPayrollRowKey(r) !== targetKey);
        const existingHidden = (prev.hiddenPayrollStaff || []).filter((h: any) => getPayrollRowKey(h) !== targetKey);
        return {
          ...prev,
          allSalaryRows: remainingRows,
          hiddenPayrollStaff: [...existingHidden, hiddenEntry],
          totalGross: remainingRows.reduce((s: number, r: any) => s + r.gross, 0),
          totalNet: remainingRows.reduce((s: number, r: any) => s + r.netPayable, 0),
          totalAdditions: remainingRows.reduce((s: number, r: any) => s + r.totalCustomAdditions, 0),
          totalSecurityFees: remainingRows.reduce((s: number, r: any) => s + r.securityFee, 0),
          totalDeductions: remainingRows.reduce((s: number, r: any) => s + r.deductions, 0),
          totalAbsentDeductions: remainingRows.reduce((s: number, r: any) => s + r.totalAbsentDeduction, 0),
          totalAdvancesAmount: remainingRows.reduce((s: number, r: any) => s + r.totalAdvance, 0),
          totalPreviousDebtAmount: remainingRows.reduce((s: number, r: any) => s + (r.previousMonthDebt || 0), 0),
        };
      });
      setLastPermanentlyHidden({
        dept: deleteRowTarget.dept as StaffDept,
        id: deleteRowTarget.id,
        name: deleteRowTarget.name || deleteRowTarget.id,
      });
      setDeleteRowTarget(null);
    } catch (err: any) {
      setDeleteRowError(err?.message || 'Unexpected error removing row permanently.');
    } finally {
      setPermanentlyDeletingRow(false);
    }
  };

  const handleRestoreHiddenStaff = async (hiddenStaff: { id: string; dept: StaffDept; name?: string }) => {
    const targetKey = getPayrollRowKey(hiddenStaff);
    if (restoringRowKey === targetKey) return;
    setRestoringRowKey(targetKey);
    setRestoreError(null);
    try {
      const res = await restoreStaffToPayrollAction({
        staffId: hiddenStaff.id,
        staffName: hiddenStaff.name,
        dept: hiddenStaff.dept,
        restoredBy: session?.displayName || session?.name || session?.customId || 'HQ Manager',
      });
      if (!res.success) {
        setRestoreError(res.error || 'Failed to restore profile to payroll.');
        return;
      }
      if (lastPermanentlyHidden && getPayrollRowKey(lastPermanentlyHidden) === targetKey) {
        setLastPermanentlyHidden(null);
      }
      await handleLoad();
    } catch (err: any) {
      setRestoreError(err?.message || 'Unexpected error restoring staff to payroll.');
    } finally {
      setRestoringRowKey(null);
    }
  };

  useEffect(() => {
    if (!deleteRowTarget && !showHiddenProfilesModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteRowTarget && !permanentlyDeletingRow) {
        setDeleteRowTarget(null);
        setDeleteRowError(null);
      } else if (showHiddenProfilesModal && !restoringRowKey) {
        setShowHiddenProfilesModal(false);
        setRestoreError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteRowTarget, permanentlyDeletingRow, showHiddenProfilesModal, restoringRowKey]);

  // Visible salary rows (excluding session-temporary removals)
  const visibleAllSalaryRows = data?.allSalaryRows?.filter(
    (r: any) => !tempRemovedKeys.includes(getPayrollRowKey(r))
  ) || [];

  const visibleTotalGross = visibleAllSalaryRows.reduce((s: number, r: any) => s + r.gross, 0);
  const visibleTotalNet = visibleAllSalaryRows.reduce((s: number, r: any) => s + r.netPayable, 0);
  const visibleTotalAdditions = visibleAllSalaryRows.reduce((s: number, r: any) => s + r.totalCustomAdditions, 0);
  const visibleTotalDeductions = visibleAllSalaryRows.reduce((s: number, r: any) => s + r.deductions, 0);
  const visibleTotalAdvances = visibleAllSalaryRows.reduce((s: number, r: any) => s + r.totalAdvance, 0);
  const visibleTotalPreviousDebt = visibleAllSalaryRows.reduce((s: number, r: any) => s + (r.previousMonthDebt || 0), 0);

  // Filtered salary rows
  const salaryRows = visibleAllSalaryRows.filter((r: any) =>
    deptFilter === 'all' || r.dept === deptFilter
  );

  const filteredTotalGross = salaryRows.reduce((s: number, r: any) => s + r.gross, 0);
  const filteredTotalNet = salaryRows.reduce((s: number, r: any) => s + r.netPayable, 0);
  const filteredTotalAdditions = salaryRows.reduce((s: number, r: any) => s + r.totalCustomAdditions, 0);
  const filteredTotalDeductions = salaryRows.reduce((s: number, r: any) => s + r.deductions, 0);
  const filteredTotalAdvances = salaryRows.reduce((s: number, r: any) => s + r.totalAdvance, 0);
  const filteredTotalPreviousDebt = salaryRows.reduce((s: number, r: any) => s + (r.previousMonthDebt || 0), 0);

  // Filtered fines
  const filteredFines = data?.allFines?.filter((f: any) => {
    if (fineDeptFilter !== 'all' && f.dept !== fineDeptFilter) return false;
    if (fineStaffFilter !== 'all' && f.staffId !== fineStaffFilter) return false;
    return true;
  }) || [];
  const filteredFinesTotal = filteredFines.reduce((s: number, f: any) => s + Number(f.amount || 0), 0);

  const staffForFineDept = fineForm.dept
    ? (data?.allStaff?.filter((s: any) => s.dept === fineForm.dept) || [])
    : [];

  const availableFineDepts = Array.from(new Set((data?.allStaff || []).map((s: any) => s.dept))).filter(Boolean) as string[];

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <UserCog className="w-6 h-6 text-emerald-600" /> All-Department Payroll & Salary Management
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Automated carryover of previous month deficit/negative salary, paid leave salary protection, and multi-department ledger
            </p>
          </div>
          {data && (
            <div className="flex gap-2 flex-wrap items-center">
              <button
                onClick={openBulkMarkPaidModal}
                className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-black hover:from-emerald-700 hover:to-teal-800 transition-all shadow-md transform hover:scale-[1.02] cursor-pointer"
                title="Disburse salaries for all eligible staff in one click, deduct fines, and save slip pictures to profiles"
              >
                <CheckCheck className="w-4 h-4 text-emerald-200" />
                Mark All as Paid
              </button>
              <button
                onClick={() => openHolidayModalWithParams({ type: 'paid_leave' })}
                className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-4 py-2.5 rounded-xl text-sm font-black hover:from-emerald-700 hover:to-teal-700 transition-all shadow-md transform hover:scale-[1.02] cursor-pointer"
                title="Mark any specific date as Paid Leave or Holiday so staff salary will NOT be cut"
              >
                <Sun className="w-4 h-4 text-amber-300" />
                + Mark Paid Leave / Holiday
              </button>
              <button onClick={handleDownload} className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-emerald-700 transition-all shadow-md cursor-pointer">
                <Download className="w-4 h-4" /> Download Image
              </button>
              <button onClick={handlePrint} className="flex items-center gap-2 bg-gray-900 hover:bg-black text-white px-5 py-2.5 rounded-xl text-sm font-black tracking-wide shadow-lg shadow-gray-900/20 transition-all transform hover:scale-[1.02] border border-gray-800 cursor-pointer">
                <Printer className="w-4 h-4 text-emerald-400" /> Print Payroll Sheet
              </button>
            </div>
          )}
        </div>

        {/* ── SECURITY PERMISSIONS & NETWORK GUIDANCE BANNER ── */}
        {(permissionErrors.length > 0 || offlineDetected || loadError || failedDepts.length > 0) && (
          <div className="bg-amber-50/90 border-2 border-amber-300 rounded-3xl p-5 shadow-sm space-y-4 no-print animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-amber-500 text-white rounded-2xl shrink-0 mt-0.5 shadow-sm">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold text-amber-950">
                      {permissionErrors.length > 0 
                        ? 'Security Permissions Guidance' 
                        : offlineDetected 
                          ? 'Offline / Connection Status' 
                          : 'Payroll Data Notice'}
                    </h3>
                    {permissionErrors.length > 0 && (
                      <span className="bg-rose-100 text-rose-800 text-[10px] font-black px-2 py-0.5 rounded-full border border-rose-200">
                        Permission Issue Detected
                      </span>
                    )}
                    {offlineDetected && (
                      <span className="bg-orange-100 text-orange-800 text-[10px] font-black px-2 py-0.5 rounded-full border border-orange-200">
                        Operating in Offline Mode
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                    {permissionErrors.length > 0 ? (
                      <>
                        Your current session encountered insufficient permissions while loading certain department ledgers. 
                        Security rules have been updated in the cloud. Click <strong>Refresh Security Session</strong> to sync your credentials, or log back in.
                      </>
                    ) : offlineDetected ? (
                      <>
                        Cloud Firestore could not reach the backend within 10 seconds. You are operating in offline cache mode.
                      </>
                    ) : (
                      <>
                        {loadError || 'Some department ledgers could not be retrieved.'}
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Quick Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                <button
                  onClick={handleRefreshSession}
                  disabled={refreshingSession || loading}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  title="Force-refresh Firebase Auth Token and re-sync custom claims"
                >
                  {refreshingSession ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Refresh Session
                </button>

                {offlineDetected && (
                  <button
                    onClick={handleReconnectNetwork}
                    disabled={loading}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer"
                  >
                    <WifiOff className="w-3.5 h-3.5" />
                    Reconnect Network
                  </button>
                )}

                <button
                  onClick={handleReLogin}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                  title="Log out and re-authenticate to obtain completely fresh security credentials"
                >
                  Re-Login to HQ
                </button>

                <button
                  onClick={() => setShowDiagnostics(!showDiagnostics)}
                  className="flex items-center justify-center p-2 rounded-xl border border-amber-300 text-amber-900 bg-amber-100 hover:bg-amber-200 text-xs transition-colors cursor-pointer"
                  title="Show technical diagnostics"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Diagnostic Info Drawer */}
            {showDiagnostics && (
              <div className="bg-white rounded-2xl p-3 border border-amber-200 text-xs space-y-1.5 font-mono text-gray-700">
                <div className="flex justify-between border-b pb-1">
                  <span className="font-bold text-gray-500">Firebase User UID:</span>
                  <span className="text-gray-900">{auth.currentUser?.uid || session?.uid || 'Not signed in'}</span>
                </div>
                <div className="flex justify-between border-b pb-1">
                  <span className="font-bold text-gray-500">Session Role:</span>
                  <span className="text-emerald-700 font-bold">{session?.role || 'None'}</span>
                </div>
                {failedDepts.length > 0 && (
                  <div className="flex justify-between border-b pb-1">
                    <span className="font-bold text-gray-500">Restricted Departments:</span>
                    <span className="text-rose-700 font-bold">{failedDepts.map(d => DEPT_LABELS[d] || d).join(', ')}</span>
                  </div>
                )}
                {permissionErrors.length > 0 && (
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-gray-500">Affected Collections:</span>
                    <span className="text-rose-600 break-all">{permissionErrors.join(', ')}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4 no-print">
          <h2 className="font-bold text-gray-800 flex items-center gap-2"><Calendar className="w-5 h-5 text-emerald-500" /> Select Month</h2>
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 w-full">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Month</label>
              <select
                value={selectedMonth}
                onChange={e => setSelectedMonth(Number(e.target.value))}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
              >
                {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
            </div>
            <div className="flex-1 w-full">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Year</label>
              <input
                type="number" value={selectedYear}
                onChange={e => setSelectedYear(Number(e.target.value))}
                min={2020} max={2100}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
              >
              </input>
            </div>
            <button
              onClick={handleLoad} disabled={loading}
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-2.5 rounded-xl font-medium text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <DollarSign className="w-4 h-4" />}
              Refresh Payroll
            </button>
          </div>
        </div>

        {/* Loading state indicator */}
        {loading && !data && (
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-12 text-center shadow-sm space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
            <h3 className="font-extrabold text-base text-gray-900">Synchronizing All-Department Payroll</h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Connecting to Firestore, aggregating staff profiles, attendance logs, advance payments, and ledger records across all 9 departments...
            </p>
          </div>
        )}

        {/* Empty / Error fallback state */}
        {!loading && !data && (
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-10 text-center shadow-sm space-y-4">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h3 className="font-extrabold text-lg text-gray-900">No Payroll Data Loaded</h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Unable to display payroll records for {MONTHS[selectedMonth]} {selectedYear}. Please check your connection and security credentials above.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={handleLoad}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md cursor-pointer flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" /> Try Again
              </button>
              <button
                onClick={handleRefreshSession}
                className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black shadow-md cursor-pointer flex items-center gap-2"
              >
                <ShieldAlert className="w-4 h-4" /> Refresh Security Session
              </button>
            </div>
          </div>
        )}

        {/* Report Area */}
        {data && (
          <div id="hq-payroll-print" ref={printRef} className="space-y-6">

            {/* Print Header Box */}
            <div className="bg-white rounded-2xl border-2 border-slate-900 p-6 text-center shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-4">
                <div className="text-left">
                  <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">KHAN HUB PLATFORM</h2>
                  <p className="text-xs font-extrabold text-emerald-700 uppercase tracking-widest">Official Executive Payroll & Salary Statement</p>
                </div>
                <div className="text-right">
                  <span className="inline-block bg-slate-900 text-white px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider">
                    {data.monthLabel}
                  </span>
                  <p className="text-[10px] font-bold text-slate-500 mt-1">Generated: {new Date().toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                </div>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-700">
                <span>{deptFilter === 'all' ? 'All Departments Included' : `Department: ${DEPT_LABELS[deptFilter] || deptFilter}`}</span> • <span>Verified Record</span> • <span>KhanHub HQ System</span>
              </div>
            </div>

            {/* Grand Summary */}
            <div className={`grid grid-cols-2 sm:grid-cols-6 gap-3 ${deptFilter !== 'all' ? 'print:hidden' : ''}`}>
              <div className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Total Staff</div>
                <div className="text-2xl font-black text-gray-900">{visibleAllSalaryRows.length}</div>
              </div>
              <div className="bg-teal-50 border border-teal-100 p-4 rounded-2xl text-center shadow-sm">
                <div className="text-[10px] font-bold text-teal-600 uppercase tracking-wider mb-1">Gross Base</div>
                <div className="text-sm font-black text-teal-800">{formatPKR(visibleTotalGross)}</div>
              </div>
              <div className="bg-green-50 border border-green-100 p-4 rounded-2xl text-center shadow-sm">
                <div className="text-[10px] font-bold text-green-700 uppercase tracking-wider mb-1">Additions (Rem/Bonus)</div>
                <div className="text-sm font-black text-green-800">+{formatPKR(visibleTotalAdditions)}</div>
              </div>
              <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl text-center shadow-sm">
                <div className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1">Advances & Prev Due</div>
                <div className="text-sm font-black text-amber-800">{formatPKR(visibleTotalAdvances + visibleTotalPreviousDebt)}</div>
                {visibleTotalPreviousDebt > 0 && (
                  <div className="text-[9px] text-rose-600 font-bold mt-0.5">Prev Due: {formatPKR(visibleTotalPreviousDebt)}</div>
                )}
              </div>
              <div className="bg-red-50 border border-red-100 p-4 rounded-2xl text-center shadow-sm">
                <div className="text-[10px] font-bold text-red-500 uppercase tracking-wider mb-1">Total Deductions</div>
                <div className="text-sm font-black text-red-700">{formatPKR(visibleTotalDeductions)}</div>
              </div>
              <div className={`p-4 rounded-2xl text-center shadow-sm col-span-2 sm:col-span-1 border ${visibleTotalNet < 0 ? 'bg-rose-100 border-rose-300' : 'bg-emerald-50 border-emerald-200'}`}>
                <div className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${visibleTotalNet < 0 ? 'text-rose-800' : 'text-emerald-700'}`}>Total Net Payout</div>
                <div className={`text-base font-black ${visibleTotalNet < 0 ? 'text-rose-900 font-extrabold' : 'text-emerald-900'}`}>{formatPKR(visibleTotalNet)}</div>
              </div>
            </div>

            {/* Quick Paid Leave Announcement Banner */}
            <div className="bg-gradient-to-r from-teal-900 via-emerald-800 to-neutral-950 text-white rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm no-print">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-white/10 rounded-xl backdrop-blur-sm shrink-0">
                  <Sun className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm flex items-center gap-2">
                    Paid Leave & Negative Salary Carryover Protection Active
                    <span className="text-[10px] bg-emerald-400 text-emerald-950 font-black px-2 py-0.5 rounded-full uppercase">Automatic Balance</span>
                  </h4>
                  <p className="text-xs text-white/80 mt-0.5">
                    Negative salaries from {MONTHS[prevMonth]} {prevYear} are automatically cut from this month. Approved Paid Leaves remain 100% deduction-free.
                  </p>
                </div>
              </div>
              <button
                onClick={() => openHolidayModalWithParams({ type: 'paid_leave' })}
                className="bg-white text-emerald-900 hover:bg-emerald-50 px-4 py-2 rounded-xl text-xs font-black transition-all shadow shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-emerald-600" /> Mark Any Date Paid Leave
              </button>
            </div>

            {/* Tabs */}
            <div className="flex bg-white rounded-2xl border border-gray-100 p-1 w-full no-print">
              <button onClick={() => setTab('salary')} className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${tab === 'salary' ? 'bg-emerald-600 text-white shadow' : 'text-gray-500 hover:text-gray-800'}`}>
                Salary Sheet ({visibleAllSalaryRows.length} staff)
              </button>
              <button onClick={() => setTab('holidays')} className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${tab === 'holidays' ? 'bg-emerald-600 text-white shadow' : 'text-gray-500 hover:text-gray-800'}`}>
                Paid Leaves & Holidays ({data.allHolidays?.length || 0} days)
              </button>
              <button onClick={() => setTab('fines')} className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${tab === 'fines' ? 'bg-emerald-600 text-white shadow' : 'text-gray-500 hover:text-gray-800'}`}>
                Fines Ledger ({data.allFines.length} fines)
              </button>
            </div>

            {/* ── SALARY SHEET ── */}
            {tab === 'salary' && (
              <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">

                {/* Permanent removal quick undo notice */}
                {lastPermanentlyHidden && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 text-xs no-print">
                    <span className="font-semibold text-rose-900">
                      Permanently removed <strong>{lastPermanentlyHidden.name}</strong> from Payroll. Need to bring them back?
                    </span>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => handleRestoreHiddenStaff(lastPermanentlyHidden)}
                        disabled={restoringRowKey === getPayrollRowKey(lastPermanentlyHidden)}
                        className="px-3 py-1 bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                      >
                        {restoringRowKey === getPayrollRowKey(lastPermanentlyHidden) ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        Undo / Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setLastPermanentlyHidden(null)}
                        className="p-1 text-rose-500 hover:text-rose-800 cursor-pointer"
                        aria-label="Dismiss undo notice"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Temporary removal restore notice */}
                {tempRemovedKeys.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs no-print">
                    <span className="font-semibold text-amber-900">
                      {tempRemovedKeys.length} row{tempRemovedKeys.length > 1 ? 's' : ''} hidden temporarily for this session (refreshing the page will restore {tempRemovedKeys.length > 1 ? 'them' : 'it'}).
                    </span>
                    <button
                      type="button"
                      onClick={() => setTempRemovedKeys([])}
                      className="self-start sm:self-auto px-3 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-bold transition-colors cursor-pointer"
                    >
                      Restore Temporary Rows
                    </button>
                  </div>
                )}

                {/* Dept filter & print action row */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="w-4 h-4 text-gray-400" />
                    <span className="text-xs font-bold text-gray-500 uppercase">Filter by Dept:</span>
                    {['all', ...availableFineDepts].map(d => (
                      <button
                        key={d}
                        onClick={() => setDeptFilter(d)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${deptFilter === d ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                      >
                        {d === 'all' ? 'All Departments' : DEPT_LABELS[d] || d}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setRestoreError(null);
                        setShowHiddenProfilesModal(true);
                      }}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        (data?.hiddenPayrollStaff?.length || 0) > 0
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 shadow-xs'
                          : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-200'
                      }`}
                      title="Find permanently hidden staff profiles and restore them back to Payroll"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Hidden Profiles ({data?.hiddenPayrollStaff?.length || 0})
                    </button>
                    <button
                      onClick={handlePrint}
                      className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-xl text-xs font-black tracking-wider uppercase shadow-md transition-all transform hover:scale-105 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-emerald-300" /> Print Out Sheet
                    </button>
                  </div>
                </div>

                {/* Filtered summary */}
                {deptFilter !== 'all' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 print:grid print:grid-cols-5 print:gap-2 print:mb-4">
                    <div className="bg-teal-50 border border-teal-100 p-3 rounded-xl text-center print:border-slate-300 print:bg-slate-50 print:p-2">
                      <div className="text-[10px] font-bold text-teal-600 mb-0.5 print:text-[9px]">Gross Base</div>
                      <div className="text-sm font-black text-teal-800 print:text-xs">{formatPKR(filteredTotalGross)}</div>
                    </div>
                    <div className="bg-green-50 border border-green-100 p-3 rounded-xl text-center print:border-slate-300 print:bg-slate-50 print:p-2">
                      <div className="text-[10px] font-bold text-green-600 mb-0.5 print:text-[9px]">Total Additions</div>
                      <div className="text-sm font-black text-green-800 print:text-xs">+{formatPKR(filteredTotalAdditions)}</div>
                    </div>
                    <div className="bg-amber-50 border border-amber-100 p-3 rounded-xl text-center print:border-slate-300 print:bg-slate-50 print:p-2">
                      <div className="text-[10px] font-bold text-amber-600 mb-0.5 print:text-[9px]">Advances & Prev Due</div>
                      <div className="text-sm font-black text-amber-800 print:text-xs">{formatPKR(filteredTotalAdvances + filteredTotalPreviousDebt)}</div>
                      {filteredTotalPreviousDebt > 0 && (
                        <div className="text-[9px] text-rose-600 font-bold mt-0.5">Prev Due: {formatPKR(filteredTotalPreviousDebt)}</div>
                      )}
                    </div>
                    <div className="bg-red-50 border border-red-100 p-3 rounded-xl text-center print:border-slate-300 print:bg-slate-50 print:p-2">
                      <div className="text-[10px] font-bold text-red-500 mb-0.5 print:text-[9px]">Total Deductions</div>
                      <div className="text-sm font-black text-red-700 print:text-xs">{formatPKR(filteredTotalDeductions)}</div>
                    </div>
                    <div className={`p-3 rounded-xl text-center border print:border-slate-300 print:p-2 ${filteredTotalNet < 0 ? 'bg-rose-100 border-rose-300' : 'bg-emerald-50 border-emerald-200'}`}>
                      <div className={`text-[10px] font-bold mb-0.5 print:text-[9px] ${filteredTotalNet < 0 ? 'text-rose-800' : 'text-emerald-700'}`}>Net Salary to Pay</div>
                      <div className={`text-sm font-black print:text-xs ${filteredTotalNet < 0 ? 'text-rose-900' : 'text-emerald-900'}`}>{formatPKR(filteredTotalNet)}</div>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-gray-200 print:border-none print:overflow-visible">
                  <table className="w-full text-sm border-collapse min-w-[1100px] print:min-w-0 print:w-full print:table-fixed">
                    <colgroup>
                      <col className="w-[3%] print:w-[3%]" />
                      <col className="w-[17%] print:w-[17%]" />
                      <col className="w-[6%] print:w-[6%]" />
                      <col className="w-[9%] print:w-[9%]" />
                      <col className="w-[9%] print:w-[9%]" />
                      <col className="w-[8%] print:w-[8%]" />
                      <col className="w-[8%] print:w-[8%]" />
                      <col className="w-[7%] print:w-[7%]" />
                      <col className="w-[11%] print:w-[11%]" />
                      <col className="w-[9%] print:w-[9%]" />
                      <col className="w-[13%] print:w-[13%]" />
                      <col className="w-[0%] no-print no-print-col hidden print:hidden" />
                    </colgroup>
                    <thead className="bg-emerald-50">
                      <tr>
                        <th className="px-2 py-2.5 text-center font-bold text-emerald-900 border-b border-gray-200 print:text-center print:text-[9px] print:px-1 print:py-1.5">#</th>
                        <th className="px-2 py-2.5 text-left font-bold text-emerald-900 border-b border-gray-200 print:text-left print:text-[9px] print:px-1 print:py-1.5">Staff Member</th>
                        <th className="px-2 py-2.5 text-center font-bold text-emerald-900 border-b border-gray-200 print:text-center print:text-[9px] print:px-1 print:py-1.5">Dept</th>
                        <th className="px-2 py-2.5 text-right font-bold text-emerald-900 border-b border-gray-200 print:text-right print:text-[9px] print:px-1 print:py-1.5">Gross Salary</th>
                        <th className="px-2 py-2.5 text-center font-bold text-emerald-900 border-b border-gray-200 print:text-center print:text-[9px] print:px-1 print:py-1.5">Earned Days</th>
                        <th className="px-2 py-2.5 text-right font-bold text-green-800 border-b border-gray-200 bg-green-50/80 print:text-right print:text-[9px] print:px-1 print:py-1.5">Additions (+)</th>
                        <th className="px-2 py-2.5 text-right font-bold text-emerald-900 border-b border-gray-200 print:text-right print:text-[9px] print:px-1 print:py-1.5">Absent Ded.</th>
                        <th className="px-2 py-2.5 text-right font-bold text-emerald-900 border-b border-gray-200 print:text-right print:text-[9px] print:px-1 print:py-1.5">Fine Ded.</th>
                        <th className="px-2 py-2.5 text-right font-bold text-amber-800 border-b border-gray-200 bg-amber-50/70 print:text-right print:text-[9px] print:px-1 print:py-1.5">Advance & Prev</th>
                        <th className="px-2 py-2.5 text-right font-bold text-rose-800 border-b border-gray-200 bg-rose-50/70 print:text-right print:text-[9px] print:px-1 print:py-1.5">Custom Ded.</th>
                        <th className="px-2 py-2.5 text-right font-bold text-emerald-900 border-b border-gray-200 bg-emerald-100/70 print:text-right print:text-[9px] print:px-1 print:py-1.5">Net Salary</th>
                        <th className="px-2 py-2.5 text-center font-bold text-emerald-900 border-b border-gray-200 no-print no-print-col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {salaryRows.length === 0 ? (
                        <tr><td colSpan={12} className="px-4 py-10 text-center text-gray-400">No staff found for selected department.</td></tr>
                      ) : salaryRows.map((r: any, i: number) => (
                        <tr
                          key={`${r.dept}-${r.id}`}
                          onClick={() => setSelectedStaffModal(r)}
                          className="hover:bg-emerald-50/60 transition-colors border-b border-gray-100 cursor-pointer group"
                        >
                          <td className="px-3 py-3.5 text-gray-400 font-mono text-xs">{i + 1}</td>
                          <td className="px-3 py-3.5 font-bold text-gray-900 group-hover:text-emerald-700 transition-colors">
                            <div>{r.name}</div>
                            <div className="text-[10px] text-gray-400 font-normal">{r.designation}</div>
                            <div className="flex items-center gap-1.5 mt-1 no-print">
                              <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Off:</span>
                              <select
                                value={r.weeklyOffDay || 'none'}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => handleUpdateStaffWeeklyOff(r, e.target.value)}
                                disabled={updatingOffDayId === r.id}
                                className="text-[9px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200 rounded px-1.5 py-0.5 outline-none hover:bg-emerald-100 transition-all cursor-pointer"
                                title="Set weekly paid off day"
                              >
                                <option value="none">None</option>
                                <option value="sunday">Sun</option>
                                <option value="monday">Mon</option>
                                <option value="tuesday">Tue</option>
                                <option value="wednesday">Wed</option>
                                <option value="thursday">Thu</option>
                                <option value="friday">Fri</option>
                                <option value="saturday">Sat</option>
                              </select>
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${DEPT_COLORS[r.dept] || 'bg-gray-100 text-gray-600'}`}>
                              {DEPT_LABELS[r.dept] || r.dept}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-right font-medium text-gray-700">{formatPKR(r.gross)}</td>
                          <td className="px-3 py-3.5 text-center">
                            <span className="font-bold text-xs px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100 block">
                              {r.payableDays} Days ({formatPKR(r.earnings)})
                            </span>
                            {(r.weeklyOffDaysCount > 0 || r.holidayDaysCount > 0) && (
                              <div className="flex items-center justify-center gap-1 mt-1 text-[9px] font-extrabold">
                                {r.weeklyOffDaysCount > 0 && (
                                  <span className="bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.2 rounded" title="Paid weekly off days">
                                    Off: {r.weeklyOffDaysCount}d
                                  </span>
                                )}
                                {r.holidayDaysCount > 0 && (
                                  <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-1.5 py-0.2 rounded" title="Paid official holidays & leaves">
                                    Paid Leave/Hol: {r.holidayDaysCount}d
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Custom Additions Column */}
                          <td className="px-3 py-3.5 text-right font-bold text-green-700 text-xs bg-green-50/40">
                            {r.totalCustomAdditions > 0 ? (
                              <div className="space-y-0.5">
                                <span className="inline-block bg-green-100 text-green-800 px-2 py-0.5 rounded border border-green-200">
                                  +{formatPKR(r.totalCustomAdditions)}
                                </span>
                                {r.remainingBalance > 0 && (
                                  <div className="text-[9px] text-green-600">Arrears: {formatPKR(r.remainingBalance)}</div>
                                )}
                              </div>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>

                          <td className="px-3 py-3.5 text-right text-orange-600 font-medium text-xs">
                            {r.totalAbsentDeduction > 0 ? `${formatPKR(r.totalAbsentDeduction)} (${r.absentDays}d)` : '—'}
                          </td>
                          <td className="px-3 py-3.5 text-right text-red-600 font-medium text-xs">
                            {r.totalFines > 0 ? formatPKR(r.totalFines) : '—'}
                          </td>

                          {/* Advance & Previous Month Deficit Column */}
                          <td className="px-3 py-3.5 text-right font-bold text-xs bg-amber-50/40">
                            {r.totalAdvance > 0 || (r.previousMonthDebt || 0) > 0 ? (
                              <div className="space-y-0.5">
                                <span className="inline-block bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-200">
                                  -{formatPKR(r.totalAdvance + (r.previousMonthDebt || 0))}
                                </span>
                                {r.previousMonthDebt > 0 && (
                                  <div className="text-[9px] text-rose-600 font-black">
                                    Prev Due: -{formatPKR(r.previousMonthDebt)}
                                  </div>
                                )}
                                {r.totalAdvance > 0 && r.previousMonthDebt > 0 && (
                                  <div className="text-[9px] text-amber-700">
                                    This Month: {formatPKR(r.totalAdvance)}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>

                          {/* Security & Custom Deductions Column */}
                          <td className="px-3 py-3.5 text-right text-rose-700 font-bold text-xs bg-rose-50/40">
                            {r.totalCustomDeductions > 0 ? (
                              <div className="space-y-0.5">
                                <span className="inline-block bg-rose-100 text-rose-800 px-2 py-0.5 rounded border border-rose-200">
                                  -{formatPKR(r.totalCustomDeductions)}
                                </span>
                                {r.securityFee > 0 && (
                                  <div className="text-[9px] text-rose-600">Security: {formatPKR(r.securityFee)}</div>
                                )}
                              </div>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>

                          {/* Net Salary To Pay Column */}
                          <td className="px-3 py-3.5 text-right font-black transition-colors">
                            <span className={`inline-block px-2.5 py-1 rounded-lg border ${
                              r.netPayable < 0
                                ? 'bg-rose-100 text-rose-900 border-rose-300 font-black animate-pulse'
                                : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            }`}>
                              {formatPKR(r.netPayable)}
                            </span>
                            {r.netPayable < 0 && (
                              <div className="text-[9px] text-rose-600 font-bold mt-0.5">Advance Debt</div>
                            )}
                          </td>

                          <td className="px-2 py-2 text-center no-print no-print-col">
                            <div className="flex items-center justify-center gap-1 flex-wrap">
                              {/* Mark as Paid Action Button / Paid Badge */}
                              {r.isPaid || r.slip?.status === 'paid' ? (
                                <span
                                  className="p-1.5 bg-emerald-100 border border-emerald-300 rounded-lg text-emerald-800 flex items-center gap-1 text-xs font-black px-2 py-1 shadow-xs"
                                  title={`Paid: Salary recorded & disbursed for ${data?.monthLabel || monthStr}`}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Paid
                                </span>
                              ) : (
                                <button
                                  onClick={(e) => { e.stopPropagation(); openMarkPaidModal(r); }}
                                  disabled={markingPaidStaffId === r.id}
                                  className="p-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg transition-all flex items-center gap-1 text-xs font-black px-2.5 py-1 cursor-pointer shadow-md disabled:opacity-50 transform hover:scale-[1.02]"
                                  title="Mark as Paid: Disburse salary from Cashier, deduct fines, and save SECP slip to staff profile documents"
                                >
                                  {markingPaidStaffId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <DollarSign className="w-3.5 h-3.5 text-emerald-200" />}
                                  Mark Paid
                                </button>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openHolidayModalWithParams({
                                    scope: 'staff',
                                    dept: r.dept,
                                    staffId: r.id,
                                    staffName: r.name,
                                    type: 'paid_leave'
                                  });
                                }}
                                className="p-1.5 bg-teal-50 hover:bg-teal-600 hover:text-white rounded-lg text-teal-700 transition-colors flex items-center gap-1 text-xs font-bold px-2 py-1 cursor-pointer border border-teal-200"
                                title="Add Paid Leave for this staff member (No deduction)"
                              >
                                <Sun className="w-3.5 h-3.5" /> +Leave
                              </button>

                              <button
                                onClick={(e) => { e.stopPropagation(); openCustomizeModal(r); }}
                                className="p-1.5 bg-emerald-100 hover:bg-emerald-600 hover:text-white rounded-lg text-emerald-700 transition-colors flex items-center gap-1 text-xs font-bold px-2 py-1 cursor-pointer"
                                title="Customize salary (Add remaining balance, security fee, previous debt cut, etc.)"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" /> Edit
                              </button>

                              {r.netPayable < 0 && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); syncStaffProfileBalance(r); }}
                                  disabled={syncingProfileId === r.id}
                                  className="p-1.5 bg-rose-100 hover:bg-rose-600 hover:text-white rounded-lg text-rose-700 transition-colors flex items-center gap-1 text-xs font-bold px-2 py-1 disabled:opacity-50 cursor-pointer"
                                  title="Sync negative advance debt to staff profile document in Firestore"
                                >
                                  {syncingProfileId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                                  Sync Profile
                                </button>
                              )}

                              <button
                                onClick={(e) => { e.stopPropagation(); setSlipPaidDate(todayStr); setSlipStaffModal(r); }}
                                className="p-1.5 bg-[#F7F7F5] hover:bg-neutral-800 hover:text-white rounded-lg text-[#0B0B0B] transition-colors flex items-center gap-1 text-xs font-bold px-2 py-1 cursor-pointer"
                                title="View / Print Official SECP Letterhead Salary Slip"
                              >
                                <FileText className="w-3.5 h-3.5" /> Slip
                              </button>

                              <button
                                onClick={(e) => { e.stopPropagation(); setSelectedStaffModal(r); }}
                                className="p-1.5 bg-gray-100 hover:bg-gray-700 hover:text-white rounded-lg text-gray-500 transition-colors cursor-pointer"
                                title="Click to view date-wise deduction breakdown and mark paid leaves"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteRowError(null);
                                  setDeleteRowTarget(r);
                                }}
                                className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold px-2 py-1 cursor-pointer"
                                title="Remove this row now or permanently delete from Payroll"
                                aria-label={`Remove ${r.name} from payroll`}
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {salaryRows.length > 0 && (
                        <tr className="bg-emerald-50 font-black text-xs print-total-row">
                          <td colSpan={3} className="px-3 py-3 text-emerald-900 uppercase tracking-wider print:px-1.5 print:py-1.5 print:text-[9px]">
                            TOTAL ({salaryRows.length} STAFF MEMBERS)
                          </td>
                          <td className="px-3 py-3 text-right text-emerald-900 print:px-1.5 print:py-1.5 print:text-[9px]">{formatPKR(filteredTotalGross)}</td>
                          <td className="px-3 py-3 text-center text-emerald-900 print:px-1.5 print:py-1.5 print:text-[9px]">
                            {salaryRows.reduce((s: number, r: any) => s + (r.payableDays || 0), 0)} Days
                          </td>
                          <td className="px-3 py-3 text-right text-green-800 bg-green-100/60 print:px-1.5 print:py-1.5 print:text-[9px]">+{formatPKR(filteredTotalAdditions)}</td>
                          <td className="px-3 py-3 text-right text-orange-700 print:px-1.5 print:py-1.5 print:text-[9px]">
                            {formatPKR(salaryRows.reduce((s: number, r: any) => s + (r.totalAbsentDeduction || 0), 0))}
                          </td>
                          <td className="px-3 py-3 text-right text-red-700 print:px-1.5 print:py-1.5 print:text-[9px]">
                            {formatPKR(salaryRows.reduce((s: number, r: any) => s + (r.totalFines || 0), 0))}
                          </td>
                          <td className="px-3 py-3 text-right text-amber-800 bg-amber-100/60 print:px-1.5 print:py-1.5 print:text-[9px]">
                            {formatPKR(filteredTotalAdvances + filteredTotalPreviousDebt)}
                            {filteredTotalPreviousDebt > 0 && (
                              <div className="text-[9px] text-rose-600 font-bold">Prev: {formatPKR(filteredTotalPreviousDebt)}</div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right text-rose-700 print:px-1.5 print:py-1.5 print:text-[9px]">
                            {formatPKR(salaryRows.reduce((s: number, r: any) => s + (r.totalCustomDeductions || 0), 0))}
                          </td>
                          <td className={`px-3 py-3 text-right font-black text-sm print:px-1.5 print:py-1.5 print:text-[10px] ${filteredTotalNet < 0 ? 'text-rose-900 bg-rose-100' : 'text-emerald-950 bg-emerald-100/90'}`}>
                            {formatPKR(filteredTotalNet)}
                          </td>
                          <td className="no-print no-print-col hidden print:hidden" />
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Print-Only Official Signature Footer Box */}
                <div className="hidden print:grid grid-cols-3 gap-6 pt-10 mt-8 border-t-2 border-slate-900 text-center text-xs font-bold text-slate-800 print-signatures">
                  <div className="space-y-8">
                    <div className="border-b-2 border-slate-400 pb-1 uppercase tracking-wider">PREPARED BY (HR / MANAGER)</div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase">Signature & Date: ___________________</div>
                  </div>
                  <div className="space-y-8">
                    <div className="border-b-2 border-slate-400 pb-1 uppercase tracking-wider">CHECKED BY (CASHIER / FINANCE)</div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase">Signature & Date: ___________________</div>
                  </div>
                  <div className="space-y-8">
                    <div className="border-b-2 border-slate-400 pb-1 uppercase tracking-wider">APPROVED BY (SUPER ADMIN / CEO)</div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase">Official Stamp & Signature</div>
                  </div>
                </div>

              </div>
            )}

            {/* ── PAID LEAVES & HOLIDAYS TAB ── */}
            {tab === 'holidays' && (
              <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-5">

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
                  <div>
                    <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                      <Sun className="w-5 h-5 text-emerald-600" /> Paid Leaves & Official Holidays Calendar
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Days marked here are <span className="font-bold text-emerald-700">100% Fully Paid</span> for staff. No daily rate is deducted from their salary.
                    </p>
                  </div>
                  <button
                    onClick={() => openHolidayModalWithParams({ type: 'paid_leave' })}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Add Paid Leave / Holiday
                  </button>
                </div>

                {/* Holidays & Paid Leaves Table */}
                {(data?.allHolidays || []).length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed border-gray-100 rounded-2xl text-gray-400 font-medium space-y-2">
                    <Sun className="w-8 h-8 text-gray-300 mx-auto" />
                    <div>No paid leaves or holidays registered for {data?.monthLabel}.</div>
                    <button
                      onClick={() => openHolidayModalWithParams({ type: 'paid_leave' })}
                      className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                    >
                      + Click here to add a paid leave or holiday for any date
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full text-sm border-collapse">
                      <thead className="bg-emerald-50">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-bold text-emerald-900">#</th>
                          <th className="px-4 py-2.5 text-left font-bold text-emerald-900">Date</th>
                          <th className="px-4 py-2.5 text-left font-bold text-emerald-900">Type</th>
                          <th className="px-4 py-2.5 text-left font-bold text-emerald-900">Title / Reason</th>
                          <th className="px-4 py-2.5 text-left font-bold text-emerald-900">Scope</th>
                          <th className="px-4 py-2.5 text-left font-bold text-emerald-900">Target Coverage</th>
                          <th className="px-4 py-2.5 text-left font-bold text-emerald-900">Recorded By</th>
                          <th className="px-4 py-2.5 text-center font-bold text-emerald-900 no-print">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(data?.allHolidays || []).map((h: HqHoliday, idx: number) => {
                          const isPaidLeave = h.type === 'paid_leave' || h.label.toLowerCase().includes('leave');
                          return (
                            <tr key={h.id} className="hover:bg-gray-50/70 transition-colors">
                              <td className="px-4 py-3 text-gray-400 font-mono text-xs">{idx + 1}</td>
                              <td className="px-4 py-3 font-mono font-bold text-gray-900">{h.date}</td>
                              <td className="px-4 py-3">
                                <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                                  isPaidLeave
                                    ? 'bg-teal-50 text-teal-800 border-teal-200'
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}>
                                  {isPaidLeave ? '🌿 Paid Leave (No Cut)' : '🎉 Official Holiday'}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-bold text-gray-900">{h.label}</td>
                              <td className="px-4 py-3">
                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                  h.scope === 'all'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : h.scope === 'department'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : 'bg-[#F7F7F5] text-[#0B0B0B] border-[#D4A017]/30'
                                }`}>
                                  {h.scope === 'all' ? 'All Staff (Org)' : h.scope === 'department' ? 'Department(s)' : 'Specific Staff'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs text-gray-600">
                                {h.scope === 'all' && <span className="font-bold text-emerald-700">All 9 Departments (Entire Organization)</span>}
                                {h.scope === 'department' && (
                                  <div className="flex flex-wrap gap-1">
                                    {(h.departments || []).map(d => (
                                      <span key={d} className="bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                        {DEPT_LABELS[d] || d}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {h.scope === 'staff' && (
                                  <span className="font-bold text-[#0B0B0B]">{h.staffIds?.length || 0} Staff Member(s)</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs text-gray-500">{h.createdBy || 'Manager'}</td>
                              <td className="px-4 py-3 text-center no-print">
                                <button
                                  onClick={() => handleDeleteHoliday(h)}
                                  disabled={deletingHolidayId === h.id}
                                  className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                  title="Delete holiday / paid leave"
                                >
                                  {deletingHolidayId === h.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

              </div>
            )}

            {/* ── FINES LEDGER ── */}
            {tab === 'fines' && (
              <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-5">

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={fineDeptFilter}
                      onChange={e => { setFineDeptFilter(e.target.value); setFineStaffFilter('all'); }}
                      className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                    >
                      <option value="all">All Departments</option>
                      {availableFineDepts.map(d => <option key={d} value={d}>{DEPT_LABELS[d] || d}</option>)}
                    </select>
                    <select
                      value={fineStaffFilter}
                      onChange={e => setFineStaffFilter(e.target.value)}
                      className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                    >
                      <option value="all">All Staff</option>
                      {(fineDeptFilter === 'all' ? data.allStaff : data.byDept[fineDeptFilter]?.allStaff || []).map((s: any) => (
                        <option key={s.id} value={s.id}>{s.name || s.displayName}</option>
                      ))}
                    </select>
                    <div className="bg-red-50 border border-red-100 px-4 py-2 rounded-xl text-sm font-bold text-red-700">
                      Total: {formatPKR(filteredFinesTotal)} ({filteredFines.length} fines)
                    </div>
                  </div>
                  <button
                    onClick={() => setShowFineForm(v => !v)}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Fine
                  </button>
                </div>

                {/* Add Fine Form */}
                {showFineForm && (
                  <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 space-y-4 no-print">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-emerald-800 flex items-center gap-2"><Receipt className="w-4 h-4" /> Add New Fine</h3>
                      <button onClick={() => setShowFineForm(false)} className="text-gray-400 hover:text-gray-700 cursor-pointer"><X className="w-4 h-4" /></button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Department *</label>
                        <select
                          value={fineForm.dept}
                          onChange={e => setFineForm(p => ({ ...p, dept: e.target.value, staffId: '' }))}
                          className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                        >
                          <option value="">Select dept...</option>
                          {availableFineDepts.map(d => <option key={d} value={d}>{DEPT_LABELS[d] || d}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Staff Member *</label>
                        <select
                          value={fineForm.staffId}
                          onChange={e => setFineForm(p => ({ ...p, staffId: e.target.value }))}
                          disabled={!fineForm.dept}
                          className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold disabled:opacity-50"
                        >
                          <option value="">Select staff...</option>
                          {staffForFineDept.map((s: any) => (
                            <option key={s.id} value={s.id}>{s.name || s.displayName}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Amount (PKR) *</label>
                        <input
                          type="number" value={fineForm.amount}
                          onChange={e => setFineForm(p => ({ ...p, amount: e.target.value }))}
                          placeholder="e.g. 500"
                          className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Date</label>
                        <input
                          type="date" value={fineForm.date}
                          onChange={e => setFineForm(p => ({ ...p, date: e.target.value }))}
                          className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Reason *</label>
                        <input
                          type="text" value={fineForm.reason}
                          onChange={e => setFineForm(p => ({ ...p, reason: e.target.value }))}
                          placeholder="e.g. Late arrival, misconduct, uniform violation..."
                          className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                        />
                      </div>
                    </div>
                    <button
                      onClick={handleAddFine} disabled={savingFine}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition-colors disabled:opacity-60 flex items-center gap-2 cursor-pointer"
                    >
                      {savingFine ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      Save Fine
                    </button>
                  </div>
                )}

                {/* Fines Table */}
                {filteredFines.length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed border-gray-100 rounded-2xl text-gray-400 font-medium">
                    No fines recorded for {data.monthLabel}.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full text-sm border-collapse min-w-[700px]">
                      <thead className="bg-red-50">
                        <tr>
                          <th className="px-4 py-3 text-left font-bold text-red-800 border-b border-gray-200">#</th>
                          <th className="px-4 py-3 text-left font-bold text-red-800 border-b border-gray-200">Staff Member</th>
                          <th className="px-4 py-3 text-left font-bold text-red-800 border-b border-gray-200">Dept</th>
                          <th className="px-4 py-3 text-left font-bold text-red-800 border-b border-gray-200">Date</th>
                          <th className="px-4 py-3 text-left font-bold text-red-800 border-b border-gray-200">Reason</th>
                          <th className="px-4 py-3 text-right font-bold text-red-800 border-b border-gray-200">Amount</th>
                          <th className="px-4 py-3 text-left font-bold text-red-800 border-b border-gray-200">Recorded By</th>
                          <th className="px-4 py-3 border-b border-gray-200 no-print" />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredFines.map((f: any, i: number) => (
                          <tr key={f.id} className="hover:bg-gray-50 border-b border-gray-100">
                            <td className="px-4 py-3 text-gray-400 font-mono text-xs">{i + 1}</td>
                            <td className="px-4 py-3 font-bold text-gray-900">{f.staffName}</td>
                            <td className="px-4 py-3">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${DEPT_COLORS[f.dept] || 'bg-gray-100 text-gray-600'}`}>
                                {DEPT_LABELS[f.dept] || f.dept}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{f.date || f.month || '—'}</td>
                            <td className="px-4 py-3 text-gray-700 max-w-[180px]">{f.reason || '—'}</td>
                            <td className="px-4 py-3 text-right font-black text-red-700">{formatPKR(Number(f.amount || 0))}</td>
                            <td className="px-4 py-3 text-gray-400 text-xs font-mono">{f.recordedBy || '—'}</td>
                            <td className="px-4 py-3 no-print">
                              <button
                                onClick={() => handleDeleteFine(f)}
                                disabled={deletingId === f.id}
                                className="text-red-400 hover:text-red-700 transition-colors disabled:opacity-40 cursor-pointer"
                                title="Delete fine"
                              >
                                {deletingId === f.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                              </button>
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-red-50 font-black">
                          <td colSpan={5} className="px-4 py-3 text-red-800">Total Fines ({filteredFines.length})</td>
                          <td className="px-4 py-3 text-right text-red-800">{formatPKR(filteredFinesTotal)}</td>
                          <td colSpan={2} />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MARK ANY DATE AS PAID LEAVE / HOLIDAY MODAL ── */}
      {showHolidayModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border border-gray-100 overflow-hidden my-8 transform transition-all animate-in fade-in duration-200">

            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-6 relative">
              <button
                onClick={() => setShowHolidayModal(false)}
                className="absolute top-5 right-5 text-emerald-200 hover:text-white bg-black/20 p-2 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 mb-1">
                <Sun className="w-5 h-5 text-amber-300" />
                <span className="text-xs text-emerald-200 uppercase tracking-wider font-bold">Salary Protection / Leave Manager</span>
              </div>
              <h2 className="text-2xl font-black tracking-tight">Mark Date as Paid Leave or Holiday</h2>
              <p className="text-xs text-emerald-200 mt-1">
                Select any day to make it 100% paid for all staff, a specific department, or an individual employee with zero salary deduction.
              </p>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">

              {/* Informative Guarantee Banner */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-center gap-3 text-xs text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-extrabold">Zero Salary Deduction Guarantee: </span>
                  Marking this date ensures staff are fully paid their daily wage and not marked absent or unpaid.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Select Date *</label>
                  <input
                    type="date"
                    value={holidayForm.date}
                    onChange={e => setHolidayForm(p => ({ ...p, date: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Type *</label>
                  <select
                    value={holidayForm.type}
                    onChange={e => setHolidayForm(p => ({ ...p, type: e.target.value as any }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                  >
                    <option value="paid_leave">🌿 Approved Paid Leave (Medical / Emergency / Special)</option>
                    <option value="holiday">🎉 Official Organization Holiday (Public / Eid / Rain)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Reason / Title *</label>
                  <input
                    type="text"
                    value={holidayForm.label}
                    onChange={e => setHolidayForm(p => ({ ...p, label: e.target.value }))}
                    placeholder="e.g. Approved Medical Leave, Pakistan Day, Eid Holiday, Weather Alert..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Who does this apply to? *</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setHolidayForm(p => ({ ...p, scope: 'all' }))}
                      className={`p-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                        holidayForm.scope === 'all'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      All Staff (All 9 Depts)
                    </button>
                    <button
                      type="button"
                      onClick={() => setHolidayForm(p => ({ ...p, scope: 'department' }))}
                      className={`p-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                        holidayForm.scope === 'department'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      Specific Department(s)
                    </button>
                    <button
                      type="button"
                      onClick={() => setHolidayForm(p => ({ ...p, scope: 'staff' }))}
                      className={`p-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                        holidayForm.scope === 'staff'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      Specific Staff Member(s)
                    </button>
                  </div>
                </div>

                {holidayForm.scope === 'department' && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Select Department(s) *</label>
                    <div className="flex flex-wrap gap-2">
                      {ALL_DEPTS.map(dept => {
                        const isSelected = holidayForm.departments.includes(dept);
                        return (
                          <button
                            key={dept}
                            type="button"
                            onClick={() => {
                              setHolidayForm(p => ({
                                ...p,
                                departments: isSelected
                                  ? p.departments.filter(d => d !== dept)
                                  : [...p.departments, dept]
                              }));
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            {DEPT_LABELS[dept] || dept}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {holidayForm.scope === 'staff' && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Select Staff Member(s) *</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 bg-gray-50 rounded-xl border border-gray-200">
                      {(data?.allStaff || []).map((s: any) => {
                        const isSelected = holidayForm.staffIds.includes(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setHolidayForm(p => ({
                                ...p,
                                staffIds: isSelected
                                  ? p.staffIds.filter(id => id !== s.id)
                                  : [...p.staffIds, s.id]
                              }));
                            }}
                            className={`p-2 rounded-lg text-left text-xs font-bold border transition-all truncate cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            <div className="truncate">{s.name || s.displayName}</div>
                            <div className="text-[9px] opacity-75">{DEPT_LABELS[s.dept] || s.dept}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>

            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 border-t border-gray-100 px-6 py-4 flex items-center justify-between">
              <button
                onClick={() => setShowHolidayModal(false)}
                className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveHolidayOrPaidLeave}
                disabled={savingHoliday}
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors disabled:opacity-60 cursor-pointer shadow-md"
              >
                {savingHoliday ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sun className="w-4 h-4" />}
                Confirm & Apply Paid Leave / Holiday
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ── SALARY CUSTOMIZATION MODAL ── */}
      {customizeModalStaff && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border border-gray-100 overflow-hidden my-8 transform transition-all">

            {/* Modal Header */}
            <div className="bg-emerald-800 text-white p-6 relative">
              <button
                onClick={() => setCustomizeModalStaff(null)}
                className="absolute top-5 right-5 text-emerald-200 hover:text-white bg-emerald-900/50 p-2 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 mb-1">
                <SlidersHorizontal className="w-4 h-4 text-emerald-300" />
                <span className="text-xs text-emerald-200 uppercase tracking-wider font-bold">Salary Customization</span>
              </div>
              <h2 className="text-2xl font-black tracking-tight">{customizeModalStaff.name}</h2>
              <p className="text-xs text-emerald-200 mt-0.5">
                {customizeModalStaff.designation} • Dept: {DEPT_LABELS[customizeModalStaff.dept] || customizeModalStaff.dept} ({data?.monthLabel})
              </p>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">

              {/* Base Salary Reference & Edit Banner */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <label className="text-[11px] font-bold text-gray-700 uppercase tracking-wider block mb-1">
                      Gross Contract Base Salary (Rs.)
                    </label>
                    <input
                      type="number"
                      value={customizeForm.baseSalary}
                      onChange={e => setCustomizeForm(p => ({ ...p, baseSalary: e.target.value }))}
                      placeholder="e.g. 35000"
                      className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-sm font-black text-black outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <span className="text-[10px] text-gray-500 mt-0.5 block">
                      Edit contract base salary (Saves to staff profile & recalculates daily wage)
                    </span>
                  </div>
                  <div className="bg-white/80 border border-emerald-100 rounded-xl p-3 shrink-0 text-right">
                    <div className="text-gray-500 font-bold text-[10px]">Base Days Earned</div>
                    <div className="font-black text-emerald-800 text-sm">
                      {customizeModalStaff.payableDays} Days
                    </div>
                    <div className="text-[10px] text-gray-500 mt-0.5">
                      Earned: {formatPKR(Math.round(((Number(customizeForm.baseSalary) || customizeModalStaff.gross || 0) / 30) * customizeModalStaff.payableDays))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 1: Additions (+) */}
              <div className="space-y-3 bg-green-50/50 border border-green-100 rounded-2xl p-4">
                <h3 className="font-bold text-green-900 text-sm flex items-center gap-2">
                  <PlusCircle className="w-4 h-4 text-green-600" /> Custom Salary Additions (+)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-1">
                      Remaining Balance / Arrears
                    </label>
                    <input
                      type="number"
                      value={customizeForm.remainingBalance}
                      onChange={e => setCustomizeForm(p => ({ ...p, remainingBalance: e.target.value }))}
                      placeholder="e.g. 2500"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500 font-bold text-black"
                    />
                    <span className="text-[10px] text-gray-400 mt-0.5 block">Previous unpaid balance</span>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-1">
                      Performance Bonus
                    </label>
                    <input
                      type="number"
                      value={customizeForm.bonus}
                      onChange={e => setCustomizeForm(p => ({ ...p, bonus: e.target.value }))}
                      placeholder="e.g. 1000"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500 font-bold text-black"
                    />
                    <span className="text-[10px] text-gray-400 mt-0.5 block">Reward / Incentive</span>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-1">
                      Allowance / Overtime
                    </label>
                    <input
                      type="number"
                      value={customizeForm.allowance}
                      onChange={e => setCustomizeForm(p => ({ ...p, allowance: e.target.value }))}
                      placeholder="e.g. 1500"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500 font-bold text-black"
                    />
                    <span className="text-[10px] text-gray-400 mt-0.5 block">Special allowance</span>
                  </div>
                </div>

                {customizeForm.customAdditions.map((item, idx) => (
                  <div key={item.id} className="flex gap-2 items-center bg-white p-2 rounded-xl border border-gray-200">
                    <input
                      type="text"
                      placeholder="Reason / Label (e.g. Mobile Allowance)"
                      value={item.label}
                      onChange={e => {
                        const val = e.target.value;
                        setCustomizeForm(p => ({
                          ...p,
                          customAdditions: p.customAdditions.map((ca, i) => i === idx ? { ...ca, label: val } : ca)
                        }));
                      }}
                      className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-bold outline-none text-black"
                    />
                    <input
                      type="number"
                      placeholder="Amount"
                      value={item.amount}
                      onChange={e => {
                        const val = e.target.value;
                        setCustomizeForm(p => ({
                          ...p,
                          customAdditions: p.customAdditions.map((ca, i) => i === idx ? { ...ca, amount: val } : ca)
                        }));
                      }}
                      className="w-28 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-bold outline-none text-black"
                    />
                    <button
                      onClick={() => setCustomizeForm(p => ({
                        ...p,
                        customAdditions: p.customAdditions.filter((_, i) => i !== idx)
                      }))}
                      className="text-red-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setCustomizeForm(p => ({
                    ...p,
                    customAdditions: [...p.customAdditions, { id: String(Math.random()), label: '', amount: '' }]
                  }))}
                  className="text-xs font-bold text-green-700 hover:text-green-900 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Extra Addition Item
                </button>
              </div>

              {/* Section 2: Deductions (-) */}
              <div className="space-y-3 bg-rose-50/50 border border-rose-100 rounded-2xl p-4">
                <h3 className="font-bold text-rose-900 text-sm flex items-center gap-2">
                  <MinusCircle className="w-4 h-4 text-rose-600" /> Custom Salary Deductions & Advance Overrides (-)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-1">
                      Security Fee Deduction
                    </label>
                    <input
                      type="number"
                      value={customizeForm.securityFee}
                      onChange={e => setCustomizeForm(p => ({ ...p, securityFee: e.target.value }))}
                      placeholder="e.g. 1000"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-500 font-bold text-black"
                    />
                    <span className="text-[10px] text-gray-400 mt-0.5 block">Staff security deposit fee</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block">
                        Monthly Advance Override
                      </label>
                      {(Number(customizeModalStaff.actualAdvance || 0) > 0 || Number(customizeForm.advanceSalaryOverride) > 0) && (
                        <button
                          type="button"
                          onClick={() => setCustomizeForm(p => ({ ...p, advanceSalaryOverride: '0' }))}
                          className="text-[10px] font-bold text-rose-700 hover:text-rose-900 bg-rose-100 hover:bg-rose-200 px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
                          title="Override advance deduction to 0"
                        >
                          Clear (Set Rs. 0)
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      value={customizeForm.advanceSalaryOverride}
                      onChange={e => setCustomizeForm(p => ({ ...p, advanceSalaryOverride: e.target.value }))}
                      placeholder={`Recorded: ${formatPKR(customizeModalStaff.actualAdvance)}`}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-500 font-bold text-black"
                    />
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      Recorded: {formatPKR(customizeModalStaff.actualAdvance)} (Enter value to override)
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block">
                        Prev Deficit / Debt Cut
                      </label>
                      <button
                        type="button"
                        onClick={() => setCustomizeForm(p => ({ ...p, previousAdvance: '0', overridePreviousAdvance: true, clearProfileDebt: true }))}
                        className="text-[10px] font-bold text-rose-700 hover:text-rose-900 bg-rose-100 hover:bg-rose-200 px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
                        title="Set previous deficit cut to 0"
                      >
                        Waive (Set Rs. 0)
                      </button>
                    </div>
                    <input
                      type="number"
                      value={customizeForm.previousAdvance}
                      onChange={e => setCustomizeForm(p => ({ ...p, previousAdvance: e.target.value, overridePreviousAdvance: true }))}
                      placeholder="0"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-500 font-bold text-black"
                    />
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      Auto-deficit: {formatPKR(customizeModalStaff.previousMonthDebt || 0)} (Set 0 to remove)
                    </span>
                  </div>
                </div>

                {customizeForm.customDeductions.map((item, idx) => (
                  <div key={item.id} className="flex gap-2 items-center bg-white p-2 rounded-xl border border-gray-200">
                    <input
                      type="text"
                      placeholder="Reason / Label (e.g. Equipment Damage, Uniform)"
                      value={item.label}
                      onChange={e => {
                        const val = e.target.value;
                        setCustomizeForm(p => ({
                          ...p,
                          customDeductions: p.customDeductions.map((cd, i) => i === idx ? { ...cd, label: val } : cd)
                        }));
                      }}
                      className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-bold outline-none text-black"
                    />
                    <input
                      type="number"
                      placeholder="Amount"
                      value={item.amount}
                      onChange={e => {
                        const val = e.target.value;
                        setCustomizeForm(p => ({
                          ...p,
                          customDeductions: p.customDeductions.map((cd, i) => i === idx ? { ...cd, amount: val } : cd)
                        }));
                      }}
                      className="w-28 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-bold outline-none text-black"
                    />
                    <button
                      onClick={() => setCustomizeForm(p => ({
                        ...p,
                        customDeductions: p.customDeductions.filter((_, i) => i !== idx)
                      }))}
                      className="text-red-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setCustomizeForm(p => ({
                    ...p,
                    customDeductions: [...p.customDeductions, { id: String(Math.random()), label: '', amount: '' }]
                  }))}
                  className="text-xs font-bold text-rose-700 hover:text-rose-900 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Extra Deduction Item
                </button>
              </div>

              {/* Section 2.5: Enforced Fines This Month */}
              <div className="space-y-3 bg-red-50/60 border border-red-200 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-red-900 text-sm flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-red-600" />
                    Enforced Fines This Month ({customizeModalStaff.staffFines?.length || 0})
                  </h3>
                  <span className="text-xs font-black text-red-700">
                    Total: {formatPKR(customizeModalStaff.totalFines || 0)}
                  </span>
                </div>

                {(!customizeModalStaff.staffFines || customizeModalStaff.staffFines.length === 0) ? (
                  <p className="text-xs text-gray-500 italic py-1">No fines recorded for this staff member in {data?.monthLabel}.</p>
                ) : (
                  <div className="space-y-2">
                    {customizeModalStaff.staffFines.map((fineItem: any) => (
                      <div
                        key={fineItem.id}
                        className="flex items-center justify-between p-3 bg-white rounded-xl border border-red-100 shadow-sm"
                      >
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-gray-700">
                              {fineItem.date || fineItem.month || '—'}
                            </span>
                            <span className="font-bold text-xs text-gray-900">
                              {fineItem.reason || 'Fine Penalty'}
                            </span>
                          </div>
                          {fineItem.recordedBy && (
                            <span className="text-[10px] text-gray-400 mt-0.5">Recorded by: {fineItem.recordedBy}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-red-600 text-sm">
                            -{formatPKR(Number(fineItem.amount || 0))}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteFine(fineItem, customizeModalStaff)}
                            disabled={deletingId === fineItem.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                            title="Delete this fine from payroll and profile"
                          >
                            {deletingId === fineItem.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Delete Fine
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 2.6: Monthly Advance Records & Transactions */}
              {((customizeModalStaff.staffAdvanceTxns && customizeModalStaff.staffAdvanceTxns.length > 0) || Number(customizeModalStaff.actualAdvance || 0) > 0) && (
                <div className="space-y-3 bg-amber-50/60 border border-amber-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-amber-900 text-sm flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-amber-600" />
                      Recorded Advance Salaries ({customizeModalStaff.staffAdvanceTxns?.length || (Number(customizeModalStaff.actualAdvance || 0) > 0 ? 1 : 0)})
                    </h3>
                    <span className="text-xs font-black text-amber-800">
                      Total: {formatPKR(customizeModalStaff.actualAdvance || 0)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {customizeModalStaff.staffAdvanceTxns && customizeModalStaff.staffAdvanceTxns.length > 0 ? (
                      customizeModalStaff.staffAdvanceTxns.map((advItem: any) => {
                        const dateStr = formatDateString(advItem.transactionDate || advItem.date || advItem.createdAt) || String(advItem.month || monthStr);
                        const advAmount = Number(advItem.amount || 0);
                        const isDeleting = deletingAdvanceId === advItem.id;
                        return (
                          <div
                            key={advItem.id || `adv-${dateStr}-${advAmount}`}
                            className="flex items-center justify-between p-3 bg-white rounded-xl border border-amber-100 shadow-sm"
                          >
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] font-bold text-gray-700">
                                  {dateStr}
                                </span>
                                <span className="font-bold text-xs text-gray-900">
                                  {advItem.description || advItem.categoryName || 'Advance Salary taken'}
                                </span>
                              </div>
                              {(advItem.recordedBy || advItem.cashierName) && (
                                <span className="text-[10px] text-gray-400 mt-0.5">
                                  Recorded by: {advItem.recordedBy || advItem.cashierName}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-black text-amber-700 text-sm">
                                -{formatPKR(advAmount)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteAdvance(advItem, customizeModalStaff)}
                                disabled={isDeleting}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                                title="Delete this advance from payroll and financial records"
                              >
                                {isDeleting ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                                Delete Advance
                              </button>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-amber-100 shadow-sm">
                        <div className="flex flex-col">
                          <span className="font-bold text-xs text-gray-900">
                            Monthly Advance Record
                          </span>
                          <span className="text-[10px] text-gray-400 mt-0.5">
                            From staff profile or monthly adjustment
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-amber-700 text-sm">
                            -{formatPKR(Number(customizeModalStaff.actualAdvance || 0))}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteAdvance({
                              id: `adv-${customizeModalStaff.id}`,
                              amount: customizeModalStaff.actualAdvance,
                              staffId: customizeModalStaff.id,
                              dept: customizeModalStaff.dept,
                              staffName: customizeModalStaff.name,
                              month: monthStr,
                              date: monthStr,
                            }, customizeModalStaff)}
                            disabled={deletingAdvanceId === `adv-${customizeModalStaff.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                            title="Delete this advance from payroll and reset advance salary"
                          >
                            {deletingAdvanceId === `adv-${customizeModalStaff.id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Delete Advance
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}


              {/* Debt Reset Checkbox Option */}
              <label className="flex items-center gap-2.5 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={customizeForm.clearProfileDebt}
                  onChange={e => setCustomizeForm(p => ({ ...p, clearProfileDebt: e.target.checked }))}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-amber-950 block">
                    Clear / Reset Staff Profile Debt Balance to Rs. 0
                  </span>
                  <span className="text-[11px] text-amber-800 block">
                    Removes outstanding advance debt and negative balance from the profile document so it won't carry over.
                  </span>
                </div>
              </label>

              {/* Live Preview of Calculated Net Payout */}
              {(() => {
                const liveBase = Number(customizeForm.baseSalary) || customizeModalStaff.gross || 0;
                const liveDaily = liveBase / 30;
                const liveEarned = Math.round((customizeModalStaff.payableDays || 0) * liveDaily);
                const liveCustomAdd = (Number(customizeForm.remainingBalance) || 0) +
                  (Number(customizeForm.bonus) || 0) +
                  (Number(customizeForm.allowance) || 0) +
                  customizeForm.customAdditions.reduce((s, a) => s + (Number(a.amount) || 0), 0);
                const liveTotalAdd = liveCustomAdd;
                const liveAdv = customizeForm.advanceSalaryOverride !== ''
                  ? Number(customizeForm.advanceSalaryOverride) || 0
                  : (customizeModalStaff.actualAdvance || 0);
                const livePrev = customizeForm.overridePreviousAdvance || customizeForm.previousAdvance !== ''
                  ? Number(customizeForm.previousAdvance) || 0
                  : (customizeModalStaff.previousMonthDebt || 0);
                const liveCustomDed = (Number(customizeForm.securityFee) || 0) +
                  customizeForm.customDeductions.reduce((s, d) => s + (Number(d.amount) || 0), 0);
                const liveTotalDed = Math.round((customizeModalStaff.totalAbsentDeduction || 0) + (customizeModalStaff.totalFines || 0) + liveAdv + livePrev + liveCustomDed);
                const liveNet = Math.floor((liveEarned + liveTotalAdd) - liveTotalDed);

                return (
                  <div className={`p-4 rounded-2xl flex items-center justify-between text-white ${liveNet < 0 ? 'bg-rose-950 border border-rose-800' : 'bg-emerald-950 border border-emerald-800'}`}>
                    <div>
                      <div className="text-[11px] font-bold text-white/80 uppercase tracking-wider">
                        {liveNet < 0 ? 'Estimated Outstanding Advance / Debt' : 'Estimated Net Money To Pay'}
                      </div>
                      <div className="text-xs text-white/70 mt-0.5">
                        Earned: {formatPKR(liveEarned)} | Total Ded: -{formatPKR(liveTotalDed)} {livePrev > 0 ? `(inc. Prev Deficit: -${formatPKR(livePrev)})` : ''}
                      </div>
                    </div>
                    <div className="text-2xl font-black text-white">
                      {formatPKR(liveNet)}
                    </div>
                  </div>
                );
              })()}

              {/* Notes */}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Customization Notes / Reason
                </label>
                <textarea
                  rows={2}
                  value={customizeForm.notes}
                  onChange={e => setCustomizeForm(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Notes explaining why salary additions/deductions were customized for this staff member..."
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-emerald-500 text-black font-bold"
                />
              </div>

            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 border-t border-gray-100 px-6 py-4 flex items-center justify-between">
              <button
                onClick={() => setCustomizeModalStaff(null)}
                className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCustomization}
                disabled={savingCustomization}
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors disabled:opacity-60 cursor-pointer shadow-md"
              >
                {savingCustomization ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save & Sync to Profile
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ── STAFF DEDUCTION & PAYOUT BREAKDOWN MODAL ── */}
      {selectedStaffModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full border border-gray-100 overflow-hidden my-8 transform transition-all">

            {/* Modal Header */}
            <div className={`p-6 relative text-white ${selectedStaffModal.netPayable < 0 ? 'bg-rose-900' : 'bg-emerald-800'}`}>
              <button
                onClick={() => setSelectedStaffModal(null)}
                className="absolute top-5 right-5 text-emerald-200 hover:text-white bg-black/30 p-2 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-3 mb-1">
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-white/10 text-white border-white/20`}>
                  {DEPT_LABELS[selectedStaffModal.dept] || selectedStaffModal.dept}
                </span>
                <span className="text-xs text-white/80">{data?.monthLabel}</span>
              </div>
              <h2 className="text-2xl font-black tracking-tight">{selectedStaffModal.name}</h2>
              <p className="text-xs text-white/80 mt-0.5">{selectedStaffModal.designation}</p>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">

              {/* Negative Salary Warning Alert Banner if netPayable < 0 */}
              {selectedStaffModal.netPayable < 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-rose-900">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0" />
                    <div>
                      <div className="font-extrabold text-sm">Negative Net Salary ({formatPKR(selectedStaffModal.netPayable)})</div>
                      <div className="text-xs text-rose-700">Total advances and deductions exceed earned salary by {formatPKR(Math.abs(selectedStaffModal.netPayable))}.</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => syncStaffProfileBalance(selectedStaffModal)}
                      disabled={syncingProfileId === selectedStaffModal.id}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      title="Sync current net negative balance to staff profile as debt"
                    >
                      {syncingProfileId === selectedStaffModal.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      Sync Debt to Profile
                    </button>
                    <button
                      onClick={() => handleClearStaffProfileDebt(selectedStaffModal)}
                      disabled={syncingProfileId === selectedStaffModal.id}
                      className="bg-slate-800 hover:bg-black text-white font-bold px-3.5 py-2 rounded-xl text-xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      title="Reset and clear debt on staff profile to Rs. 0"
                    >
                      Clear Debt (Rs. 0)
                    </button>
                  </div>
                </div>
              )}

              {/* Previous Month Deficit Alert if carried over */}
              {selectedStaffModal.previousMonthDebt > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-5 h-5 text-amber-600 shrink-0" />
                    <div className="text-xs">
                      <span className="font-extrabold">Carried-over Deficit Cut: </span>
                      {formatPKR(selectedStaffModal.previousMonthDebt)} was automatically cut from {selectedStaffModal.previousMonthLabel || 'previous month'} negative salary balance.
                    </div>
                  </div>
                  <button
                    onClick={() => handleClearStaffProfileDebt(selectedStaffModal)}
                    disabled={syncingProfileId === selectedStaffModal.id}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-3 py-1.5 rounded-xl text-xs transition-colors shrink-0 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Waive carried over deficit and set profile debt to 0"
                  >
                    Waive Deficit (Rs. 0)
                  </button>
                </div>
              )}

              {/* Salary Summary Cards matching Staff Profile */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                <div className="bg-gray-50 border border-gray-100 p-2.5 rounded-2xl text-center">
                  <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Base Salary</div>
                  <div className="text-xs font-black text-gray-900">{formatPKR(selectedStaffModal.gross)}</div>
                  <div className="text-[9px] text-gray-400 mt-0.5">
                    {selectedStaffModal.effectiveGross && selectedStaffModal.effectiveGross !== selectedStaffModal.gross
                      ? `Prorated: ${formatPKR(selectedStaffModal.effectiveGross)}`
                      : `Daily: ${formatPKR(selectedStaffModal.dailyRate)}`}
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-100 p-2.5 rounded-2xl text-center">
                  <div className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5">Earned Days</div>
                  <div className="text-xs font-black text-emerald-800">{selectedStaffModal.payableDays} Days</div>
                  <div className="text-[9px] text-emerald-700 font-bold mt-0.5">
                    Earned: {formatPKR(selectedStaffModal.earnings)}
                  </div>
                </div>

                <div className="bg-green-50 border border-green-100 p-2.5 rounded-2xl text-center">
                  <div className="text-[9px] font-bold text-green-700 uppercase tracking-wider mb-0.5">Additions</div>
                  <div className="text-xs font-black text-green-800">+{formatPKR(selectedStaffModal.totalCustomAdditions)}</div>
                  <div className="text-[9px] text-green-600 mt-0.5">Rem / Bonus</div>
                </div>

                <div className="bg-red-50 border border-red-100 p-2.5 rounded-2xl text-center">
                  <div className="text-[9px] font-bold text-red-600 uppercase tracking-wider mb-0.5">Fines Ded.</div>
                  <div className="text-xs font-black text-red-700">{formatPKR(selectedStaffModal.totalFines)}</div>
                  <div className="text-[9px] text-red-500 mt-0.5">{selectedStaffModal.staffFines?.length || 0} fines</div>
                </div>

                <div className="bg-amber-50 border border-amber-100 p-2.5 rounded-2xl text-center">
                  <div className="text-[9px] font-bold text-amber-700 uppercase tracking-wider mb-0.5">Advance & Prev</div>
                  <div className="text-xs font-black text-amber-800">{formatPKR(selectedStaffModal.totalAdvance + (selectedStaffModal.previousMonthDebt || 0))}</div>
                  {selectedStaffModal.previousMonthDebt > 0 && (
                    <div className="text-[9px] text-rose-600 font-bold mt-0.5">Prev: -{formatPKR(selectedStaffModal.previousMonthDebt)}</div>
                  )}
                </div>

                <div className={`p-2.5 rounded-2xl text-center col-span-2 sm:col-span-1 border ${selectedStaffModal.netPayable < 0 ? 'bg-rose-100 border-rose-300' : 'bg-emerald-50 border-emerald-200'}`}>
                  <div className={`text-[9px] font-bold uppercase tracking-wider mb-0.5 ${selectedStaffModal.netPayable < 0 ? 'text-rose-800' : 'text-emerald-700'}`}>Net To Pay</div>
                  <div className={`text-xs font-black ${selectedStaffModal.netPayable < 0 ? 'text-rose-900 font-extrabold' : 'text-emerald-900'}`}>{formatPKR(selectedStaffModal.netPayable)}</div>
                  <div className={`text-[9px] font-bold mt-0.5 ${selectedStaffModal.netPayable < 0 ? 'text-rose-700' : 'text-emerald-600'}`}>{selectedStaffModal.netPayable < 0 ? 'Advance Debt' : 'Final Payout'}</div>
                </div>
              </div>

              {/* Quick Add Paid Leave Bar inside Modal */}
              <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Sun className="w-5 h-5 text-teal-600 shrink-0" />
                  <div>
                    <div className="font-bold text-xs text-teal-900">Add Paid Leave for {selectedStaffModal.name}</div>
                    <div className="text-[11px] text-teal-700">Excuse any absence date to restore full salary with no deduction.</div>
                  </div>
                </div>
                <button
                  onClick={() => openHolidayModalWithParams({
                    scope: 'staff',
                    dept: selectedStaffModal.dept,
                    staffId: selectedStaffModal.id,
                    staffName: selectedStaffModal.name,
                    type: 'paid_leave'
                  })}
                  className="bg-teal-600 hover:bg-teal-700 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" /> Mark Date as Paid Leave
                </button>
              </div>

              {/* Customization Notes if any */}
              {selectedStaffModal.notes && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                  <span className="font-bold">Manager Customization Note: </span>
                  {selectedStaffModal.notes}
                </div>
              )}

              {/* Date-wise Itemized Deduction & Addition Log */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    Itemized Salary Breakdown & Daily Status
                  </h3>
                  <span className="text-xs font-bold text-gray-400">
                    {selectedStaffModal.breakdownItems.length} total items
                  </span>
                </div>

                {selectedStaffModal.breakdownItems.length === 0 ? (
                  <div className="bg-green-50 border border-green-100 rounded-2xl p-6 text-center text-emerald-800 space-y-1">
                    <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" />
                    <p className="font-bold text-sm">Standard Full Payout!</p>
                    <p className="text-xs text-emerald-600">
                      This staff member has zero unexcused absences, zero fines, and zero advance salary taken for {data?.monthLabel}. Full base salary of {formatPKR(selectedStaffModal.gross)} will be paid.
                    </p>
                  </div>
                ) : (
                  <div tabIndex={0} role="region" aria-label="Itemized salary breakdown table" className="border border-gray-200 rounded-2xl table-responsive">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-3.5 py-2.5 font-bold text-gray-600">Date</th>
                          <th className="px-3.5 py-2.5 font-bold text-gray-600">Item Type</th>
                          <th className="px-3.5 py-2.5 font-bold text-gray-600">Reason / Description</th>
                          <th className="px-3.5 py-2.5 font-bold text-gray-600 text-right">Amount</th>
                          <th className="px-3.5 py-2.5 font-bold text-gray-600 text-center">Quick Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {/* Base Earned Salary Row */}
                        <tr className="bg-emerald-50/50 font-bold border-b border-emerald-100">
                          <td className="px-3.5 py-3 font-mono text-gray-500 whitespace-nowrap text-[11px]">
                            {selectedStaffModal.joiningDate || monthStr}
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold text-[10px]">
                              Base Earned Salary
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-gray-700">
                            <div>
                              {selectedStaffModal.payableDays} Earned Days ({formatPKR(selectedStaffModal.dailyRate)}/day)
                              {selectedStaffModal.gross !== selectedStaffModal.earnings && (
                                <span className="text-gray-400 font-normal text-[10px] ml-1.5">(Base: {formatPKR(selectedStaffModal.gross)})</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 text-right font-bold text-emerald-800 whitespace-nowrap">
                            +{formatPKR(selectedStaffModal.earnings)}
                          </td>
                          <td className="px-3.5 py-3 text-center text-gray-300 text-[10px] whitespace-nowrap">—</td>
                        </tr>
                        {selectedStaffModal.breakdownItems.map((item: any) => (
                          <tr key={item.id} className="hover:bg-gray-50/80">
                            <td className="px-3.5 py-3 font-mono font-bold text-gray-800 whitespace-nowrap">
                              {item.date}
                            </td>
                            <td className="px-3.5 py-3">
                              {item.category === 'addition' ? (
                                <span className="inline-flex items-center gap-1 bg-green-100 text-green-800 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                  + Addition ({item.type})
                                </span>
                              ) : item.type === 'absent' ? (
                                <span className="inline-flex items-center gap-1 bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                  Absent Deduction
                                </span>
                              ) : item.type === 'fine' ? (
                                <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                  Fine Deduction
                                </span>
                              ) : item.type === 'security' ? (
                                <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                  Security Fee
                                </span>
                              ) : item.reason?.includes('Previous Month') ? (
                                <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-900 px-2 py-0.5 rounded-full font-bold text-[10px] border border-rose-200">
                                  <CreditCard className="w-3 h-3 text-rose-700" /> Prev Deficit Cut
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                  <CreditCard className="w-3 h-3" /> Advance Salary
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 text-gray-700">
                              <div>{item.reason}</div>
                              {item.recordedBy && (
                                <div className="text-[10px] text-gray-400 mt-0.5">By: {item.recordedBy}</div>
                              )}
                            </td>
                            <td className={`px-3.5 py-3 text-right font-bold whitespace-nowrap ${item.category === 'addition' ? 'text-green-700' : 'text-red-600'}`}>
                              {item.category === 'addition' ? '+' : '-'}{formatPKR(item.amount)}
                            </td>
                            <td className="px-3.5 py-3 text-center whitespace-nowrap">
                              {item.type === 'absent' ? (
                                <button
                                  onClick={() => handleInstantMakePaidLeave(selectedStaffModal, item.date)}
                                  disabled={markingPaidLeaveDate === item.date}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer disabled:opacity-50"
                                  title="Excuse this date and make it a Paid Leave (Removes deduction immediately)"
                                >
                                  {markingPaidLeaveDate === item.date ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Sun className="w-3 h-3 text-amber-300" />
                                  )}
                                  Make Paid Leave
                                </button>
                              ) : item.reason?.includes('Previous Month') ? (
                                <button
                                  onClick={() => handleClearStaffProfileDebt(selectedStaffModal)}
                                  disabled={syncingProfileId === selectedStaffModal.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer disabled:opacity-50"
                                  title="Waive and clear previous month deficit cut"
                                >
                                  Waive Deficit
                                </button>
                              ) : item.type === 'advance' ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    onClick={() => { const s = selectedStaffModal; setSelectedStaffModal(null); openCustomizeModal(s); }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                                    title="Edit or override advance in Customize Salary"
                                  >
                                    Edit Advance
                                  </button>
                                  <button
                                    onClick={() => {
                                      const advObj = (selectedStaffModal.staffAdvanceTxns || []).find((t: any) => t.id === item.id) ||
                                        (selectedStaffModal.staffAdvanceTxns || []).find((t: any) => Number(t.amount) === Number(item.amount)) ||
                                        {
                                          id: item.id,
                                          amount: item.amount,
                                          date: item.date,
                                          reason: item.reason,
                                          staffId: selectedStaffModal.id,
                                          dept: selectedStaffModal.dept,
                                          staffName: selectedStaffModal.name,
                                        };
                                      handleDeleteAdvance(advObj, selectedStaffModal);
                                    }}
                                    disabled={deletingAdvanceId === item.id}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer disabled:opacity-50"
                                    title="Delete this advance completely from payroll and financial records"
                                  >
                                    {deletingAdvanceId === item.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Trash2 className="w-3 h-3" />
                                    )}
                                    Delete Advance
                                  </button>
                                </div>
                              ) : item.type === 'fine' ? (
                                <button
                                  onClick={() => {
                                    const fineObj = selectedStaffModal.staffFines?.find((f: any) => f.id === item.id) ||
                                      selectedStaffModal.staffFines?.find((f: any) => f.date === item.date && Number(f.amount) === Number(item.amount)) ||
                                      {
                                        id: item.id,
                                        amount: item.amount,
                                        date: item.date,
                                        reason: item.reason,
                                        staffId: selectedStaffModal.id,
                                        dept: selectedStaffModal.dept,
                                        staffName: selectedStaffModal.name,
                                      };
                                    handleDeleteFine(fineObj, selectedStaffModal);
                                  }}
                                  disabled={deletingId === item.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer disabled:opacity-50"
                                  title="Delete this fine from payroll, finance records, and staff profile"
                                >
                                  {deletingId === item.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3 h-3" />
                                  )}
                                  Delete Fine
                                </button>
                              ) : (
                                <span className="text-gray-300 text-[10px]">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        <tr className={`font-black ${selectedStaffModal.netPayable < 0 ? 'bg-rose-50' : 'bg-emerald-50/60'}`}>
                          <td colSpan={3} className={`px-3.5 py-2.5 ${selectedStaffModal.netPayable < 0 ? 'text-rose-900' : 'text-emerald-950'}`}>NET PAYOUT AFTER ALL DEDUCTIONS & ADDITIONS</td>
                          <td className={`px-3.5 py-2.5 text-right ${selectedStaffModal.netPayable < 0 ? 'text-rose-900 font-black' : 'text-emerald-900'}`}>{formatPKR(selectedStaffModal.netPayable)}</td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Net Payout Summary Banner in Modal */}
              <div className={`rounded-2xl p-4 flex items-center justify-between text-white ${selectedStaffModal.netPayable < 0 ? 'bg-rose-900' : 'bg-emerald-900'}`}>
                <div>
                  <div className="text-[11px] font-medium text-white/80">
                    {selectedStaffModal.netPayable < 0 ? 'Outstanding Advance Balance (Staff Owes Hub)' : 'Final Money To Pay Staff'}
                  </div>
                  <div className="text-xs text-white/70">(Earned Base Salary + Additions) - Total Deductions (inc. Prev Deficit)</div>
                </div>
                <div className="text-2xl font-black text-white">
                  {formatPKR(selectedStaffModal.netPayable)}
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 border-t border-gray-100 px-6 py-4 flex items-center justify-between">
              <button
                onClick={() => setSelectedStaffModal(null)}
                className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => { const s = selectedStaffModal; setSelectedStaffModal(null); openCustomizeModal(s); }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-100 text-emerald-800 hover:bg-emerald-200 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Customize Salary
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Statement
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ── INDIVIDUAL PRINTABLE SALARY SLIP MODAL ── */}
      {slipStaffModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full border border-gray-100 overflow-hidden my-8 transform transition-all">

            {/* Modal Control Header */}
            <div className="bg-slate-900 text-white p-5 flex flex-col sm:flex-row items-center justify-between gap-4 no-print-modal">
              <div className="flex items-center gap-3">
                <FileText className="w-6 h-6 text-emerald-400" />
                <div>
                  <h3 className="font-bold text-lg text-white">Official Letterhead Salary Slip</h3>
                  <p className="text-xs text-gray-400 font-medium">{slipStaffModal.name} — {data?.monthLabel}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                  <label className="text-xs font-bold text-gray-300">Paid Date:</label>
                  <input
                    type="date"
                    value={slipPaidDate}
                    onChange={(e) => setSlipPaidDate(e.target.value)}
                    className="bg-slate-900 text-white border border-slate-600 rounded-lg px-2.5 py-1 text-xs font-bold outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                <button
                  onClick={handleDownloadSingleSlip}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download PNG
                </button>

                <button
                  onClick={handlePrintSingleSlip}
                  className="flex items-center gap-1.5 bg-[#0B0B0B] hover:bg-neutral-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Print Slip
                </button>

                {!slipStaffModal.isPaid && slipStaffModal.slip?.status !== 'paid' && (
                  <button
                    onClick={() => {
                      const target = slipStaffModal;
                      setSlipStaffModal(null);
                      openMarkPaidModal(target);
                    }}
                    className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                    title="Mark this staff salary as Paid"
                  >
                    <DollarSign className="w-4 h-4" /> Mark as Paid
                  </button>
                )}

                <button
                  onClick={() => setSlipStaffModal(null)}
                  className="text-gray-400 hover:text-white bg-slate-800 p-2 rounded-full transition-colors ml-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Printable Content */}
            <div id="salary-slip-modal-print-container" className="p-6 overflow-y-auto max-h-[80vh] bg-slate-100 flex justify-center">
              <SalarySlipPrintable
                row={slipStaffModal}
                monthLabel={data?.monthLabel}
                selectedMonth={monthStr}
                selectedYear={selectedYear}
                paidDate={slipPaidDate}
              />
            </div>

          </div>
        </div>
      )}

      {/* ── SINGLE STAFF MARK AS PAID CONFIRMATION MODAL ── */}
      {showMarkPaidModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full border border-gray-100 overflow-hidden transform transition-all animate-in zoom-in-95 duration-200 my-8">
            <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-6 relative">
              <button
                onClick={() => setShowMarkPaidModal(null)}
                disabled={markingPaidStaffId === showMarkPaidModal.id}
                className="absolute top-5 right-5 text-emerald-200 hover:text-white bg-black/30 p-2 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-emerald-200 border border-emerald-400/30 uppercase">
                  {DEPT_LABELS[showMarkPaidModal.dept] || showMarkPaidModal.dept}
                </span>
                <span className="text-xs text-emerald-200 font-medium">{data?.monthLabel}</span>
              </div>
              <h3 className="text-xl font-black">{showMarkPaidModal.name}</h3>
              <p className="text-xs text-emerald-100 mt-0.5">{showMarkPaidModal.designation || 'Staff Member'}</p>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-emerald-700 font-bold uppercase tracking-wider">Net Amount To Disburse</div>
                  <div className="text-2xl font-black text-emerald-950 mt-0.5">{formatPKR(showMarkPaidModal.netPayable)}</div>
                </div>
                <div className="w-12 h-12 bg-emerald-600 text-white rounded-2xl flex items-center justify-center shadow-md">
                  <CreditCard className="w-6 h-6" />
                </div>
              </div>

              {/* Disbursement Date Selector for Cashier Ledger */}
              <div className="bg-emerald-50/50 border-2 border-emerald-400 rounded-2xl p-4 space-y-2 shadow-xs">
                <label className="block text-xs font-black text-emerald-950 uppercase tracking-wide flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-emerald-700" /> Disbursement Date (Cashier Expense Date)
                  </span>
                  <span className="text-[10px] text-emerald-800 font-extrabold bg-emerald-200/70 px-2 py-0.5 rounded-full border border-emerald-300">
                    Ledger Date
                  </span>
                </label>
                <input
                  type="date"
                  value={markPaidDate}
                  onChange={(e) => setMarkPaidDate(e.target.value)}
                  className="w-full text-sm font-bold border-2 border-emerald-500 rounded-xl px-3.5 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white shadow-xs"
                  required
                />
                <p className="text-[11px] text-emerald-900 leading-snug">
                  Cashier expense transaction will be recorded on <strong>{markPaidDate || todayStr}</strong> (not today's date). This places the expense in the selected date's accounts ledger.
                </p>
              </div>

              {/* Breakdown Grid */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Base Salary</span>
                  <span className="font-black text-gray-800">{formatPKR(showMarkPaidModal.gross)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Payable Days</span>
                  <span className="font-black text-emerald-700">{showMarkPaidModal.payableDays} Days</span>
                </div>
                <div className="p-2.5 rounded-xl bg-green-50/50 border border-green-100">
                  <span className="text-green-600 block text-[10px] uppercase font-bold">Custom Additions</span>
                  <span className="font-black text-green-800">+{formatPKR(showMarkPaidModal.totalCustomAdditions)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-red-50/50 border border-red-100">
                  <span className="text-red-500 block text-[10px] uppercase font-bold">Fines Deducted</span>
                  <span className="font-black text-red-700">-{formatPKR(showMarkPaidModal.totalFines)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-orange-50/50 border border-orange-100">
                  <span className="text-orange-500 block text-[10px] uppercase font-bold">Absent Cut</span>
                  <span className="font-black text-orange-700">-{formatPKR(showMarkPaidModal.totalAbsentDeduction)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-100">
                  <span className="text-amber-600 block text-[10px] uppercase font-bold">Advance & Prev</span>
                  <span className="font-black text-amber-800">-{formatPKR(showMarkPaidModal.totalAdvance + (showMarkPaidModal.previousMonthDebt || 0))}</span>
                </div>
              </div>

              {/* What this does checklist */}
              <div className="rounded-2xl border border-gray-200 p-3.5 bg-gray-50 space-y-2 text-xs text-gray-700">
                <div className="font-bold text-gray-900 text-xs flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" /> Automated Actions on Confirmation:
                </div>
                <ul className="space-y-1.5 pl-5 list-disc text-[11px] text-gray-600">
                  <li>Creates an <strong>Approved Expense Transaction</strong> in the Cashier Ledger.</li>
                  <li>Deducts all logged fines for <strong>{data?.monthLabel}</strong> and marks them as paid.</li>
                  <li>Generates high-resolution <strong>SECP Letterhead Salary Slip</strong> image.</li>
                  <li>Saves salary slip picture directly into <strong>{showMarkPaidModal.name}'s Profile Documents Vault</strong>.</li>
                </ul>
              </div>
            </div>

            <div className="bg-gray-50 border-t border-gray-100 px-6 py-4 flex items-center justify-between">
              <button
                onClick={() => setShowMarkPaidModal(null)}
                disabled={markingPaidStaffId === showMarkPaidModal.id}
                className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirmMarkAsPaid(showMarkPaidModal)}
                disabled={markingPaidStaffId === showMarkPaidModal.id}
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors disabled:opacity-60 cursor-pointer shadow-md"
              >
                {markingPaidStaffId === showMarkPaidModal.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating Slip & Paying...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                    Confirm & Mark as Paid
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── BULK MARK ALL AS PAID MODAL ── */}
      {showBulkMarkPaidModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full border border-gray-100 overflow-hidden transform transition-all animate-in zoom-in-95 duration-200 my-8">
            <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-6 relative">
              {!bulkProcessing && (
                <button
                  onClick={() => setShowBulkMarkPaidModal(false)}
                  className="absolute top-5 right-5 text-emerald-200 hover:text-white bg-black/30 p-2 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
              <h3 className="text-xl font-black flex items-center gap-2">
                <CheckCheck className="w-6 h-6 text-emerald-300" /> Disburse & Mark All as Paid
              </h3>
              <p className="text-xs text-emerald-100 mt-1">
                Batch salary disbursement for {data?.monthLabel} ({deptFilter === 'all' ? 'All Departments' : DEPT_LABELS[deptFilter] || deptFilter})
              </p>
            </div>

            <div className="p-6 space-y-4">
              {bulkProcessing && bulkProgress ? (
                <div className="py-6 space-y-4 text-center">
                  <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mx-auto" />
                  <div>
                    <div className="font-extrabold text-base text-gray-900">
                      Processing {bulkProgress.current} of {bulkProgress.total}
                    </div>
                    <div className="text-sm font-bold text-emerald-700 mt-0.5">{bulkProgress.staffName}</div>
                    <div className="text-xs text-gray-500 mt-1">{bulkProgress.step}</div>
                  </div>
                  {/* Progress Bar */}
                  <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-emerald-600 h-2.5 rounded-full transition-all duration-300"
                      style={{ width: `${Math.round((bulkProgress.current / bulkProgress.total) * 100)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-gray-400 italic">Please keep this window open while slips are generated and uploaded.</p>
                </div>
              ) : (
                <>
                  {(() => {
                    const unpaidList = salaryRows.filter((r: any) => !r.isPaid && r.slip?.status !== 'paid');
                    const totalUnpaidNet = unpaidList.reduce((acc: number, r: any) => acc + (Number(r.netPayable) || 0), 0);
                    const alreadyPaidCount = salaryRows.length - unpaidList.length;

                    return (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                            <div className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider">Unpaid Staff</div>
                            <div className="text-2xl font-black text-emerald-950 mt-1">{unpaidList.length} Staff</div>
                            {alreadyPaidCount > 0 && (
                              <div className="text-[10px] text-emerald-600 mt-0.5">{alreadyPaidCount} already marked as paid</div>
                            )}
                          </div>
                          <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4">
                            <div className="text-[10px] text-teal-700 font-bold uppercase tracking-wider">Total Net Disbursement</div>
                            <div className="text-xl font-black text-teal-950 mt-1">{formatPKR(totalUnpaidNet)}</div>
                            <div className="text-[10px] text-teal-600 mt-0.5">Cashier expense total</div>
                          </div>
                        </div>

                        {/* Bulk Disbursement Date Picker */}
                        <div className="bg-emerald-50/50 border-2 border-emerald-400 rounded-2xl p-4 space-y-2 shadow-xs">
                          <label className="block text-xs font-black text-emerald-950 uppercase tracking-wide flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-emerald-700" /> Disbursement Date for All Staff
                            </span>
                            <span className="text-[10px] text-emerald-800 font-extrabold bg-emerald-200/70 px-2 py-0.5 rounded-full border border-emerald-300">
                              Ledger Date
                            </span>
                          </label>
                          <input
                            type="date"
                            value={bulkPaidDate}
                            onChange={(e) => setBulkPaidDate(e.target.value)}
                            className="w-full text-sm font-bold border-2 border-emerald-500 rounded-xl px-3.5 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white shadow-xs"
                            required
                          />
                          <p className="text-[11px] text-emerald-900 leading-snug">
                            All cashier expense entries will be recorded under <strong>{bulkPaidDate || todayStr}</strong> (not today's date). This places the expenses in the selected date's accounts ledger.
                          </p>
                        </div>

                        <div className="rounded-2xl border border-gray-200 p-4 bg-gray-50 space-y-2 text-xs text-gray-700">
                          <div className="font-bold text-gray-900 flex items-center gap-1.5">
                            <Check className="w-4 h-4 text-emerald-600 shrink-0" /> One-Click Process Details:
                          </div>
                          <p className="text-[11px] text-gray-600 leading-relaxed">
                            Clicking proceed will sequentially generate official salary slips for all <strong>{unpaidList.length}</strong> staff members, upload each slip to Cloudinary, record the approved cashier disbursements on <strong>{bulkPaidDate || todayStr}</strong>, and attach each slip picture directly into the staff member's profile Documents Vault.
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>

            {!bulkProcessing && (
              <div className="bg-gray-50 border-t border-gray-100 px-6 py-4 flex items-center justify-between">
                <button
                  onClick={() => setShowBulkMarkPaidModal(false)}
                  className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                {(() => {
                  const unpaidList = salaryRows.filter((r: any) => !r.isPaid && r.slip?.status !== 'paid');
                  return (
                    <button
                      onClick={() => handleBulkMarkAsPaid(unpaidList)}
                      disabled={unpaidList.length === 0}
                      className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors disabled:opacity-50 cursor-pointer shadow-md"
                    >
                      <CheckCheck className="w-4 h-4 text-emerald-200" />
                      Disburse All ({unpaidList.length} Staff)
                    </button>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── REMOVE / DELETE PAYROLL ROW CONFIRMATION MODAL ── */}
      {deleteRowTarget && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-payroll-row-title"
          onClick={() => {
            if (!permanentlyDeletingRow) {
              setDeleteRowTarget(null);
              setDeleteRowError(null);
            }
          }}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-gray-200 overflow-hidden animate-in zoom-in-95 duration-200 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gray-950 text-white p-5 relative flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-amber-300 border border-amber-400/30 uppercase">
                    {DEPT_LABELS[deleteRowTarget.dept] || deleteRowTarget.dept}
                  </span>
                  <span className="text-xs text-gray-300 font-medium">{data?.monthLabel || monthStr}</span>
                </div>
                <h3 id="delete-payroll-row-title" className="text-lg font-black flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-rose-400 shrink-0" />
                  Remove Row from Payroll?
                </h3>
                <p className="text-xs text-gray-300 mt-1">
                  {deleteRowTarget.name} {deleteRowTarget.designation ? `(${deleteRowTarget.designation})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!permanentlyDeletingRow) {
                    setDeleteRowTarget(null);
                    setDeleteRowError(null);
                  }
                }}
                disabled={permanentlyDeletingRow}
                className="text-gray-300 hover:text-white bg-white/10 p-2 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-gray-700">
              <p className="leading-relaxed">
                Choose whether to remove <strong>{deleteRowTarget.name}</strong> only for this session or permanently from the Payroll sheet:
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleRemoveRowForNow}
                  disabled={permanentlyDeletingRow}
                  className="w-full text-left p-3.5 rounded-2xl border-2 border-amber-200 bg-amber-50 hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="font-black text-amber-950 text-sm">
                    Remove for Only This Time
                  </div>
                  <div className="text-[11px] text-amber-900 mt-0.5">
                    Hides this row right now (and updates totals & printout). When you refresh the page, it will appear again.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handlePermanentlyDeleteRow}
                  disabled={permanentlyDeletingRow}
                  className="w-full text-left p-3.5 rounded-2xl border-2 border-rose-300 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-60 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="font-black text-rose-900 text-sm flex items-center gap-2">
                      {permanentlyDeletingRow && <Loader2 className="w-4 h-4 animate-spin text-rose-700 shrink-0" />}
                      Permanently Delete Row from Payroll
                    </div>
                    <div className="text-[11px] text-rose-800 mt-0.5">
                      Saves to database so even after refreshing, this row will NOT appear on Payroll. Their login, attendance, and staff profile remain safe.
                    </div>
                  </div>
                </button>
              </div>

              {deleteRowError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
                  {deleteRowError}
                </div>
              )}

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteRowTarget(null);
                    setDeleteRowError(null);
                  }}
                  disabled={permanentlyDeletingRow}
                  className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── HIDDEN PAYROLL PROFILES (FIND & RESTORE) MODAL ── */}
      {showHiddenProfilesModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hidden-payroll-profiles-title"
          onClick={() => {
            if (!restoringRowKey) {
              setShowHiddenProfilesModal(false);
              setRestoreError(null);
            }
          }}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border border-gray-200 overflow-hidden animate-in zoom-in-95 duration-200 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gray-950 text-white p-5 flex items-start justify-between gap-3">
              <div>
                <h3 id="hidden-payroll-profiles-title" className="text-lg font-black flex items-center gap-2">
                  <RotateCcw className="w-5 h-5 text-amber-400 shrink-0" />
                  Hidden Payroll Profiles ({data?.hiddenPayrollStaff?.length || 0})
                </h3>
                <p className="text-xs text-gray-300 mt-1">
                  Search staff removed permanently from the Payroll sheet and restore them back anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!restoringRowKey) {
                    setShowHiddenProfilesModal(false);
                    setRestoreError(null);
                  }
                }}
                disabled={Boolean(restoringRowKey)}
                className="text-gray-300 hover:text-white bg-white/10 p-2 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Close hidden profiles modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Search & Dept Filter */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={hiddenSearch}
                    onChange={(e) => setHiddenSearch(e.target.value)}
                    placeholder="Search by name, designation, or ID..."
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium bg-gray-50 border border-gray-200 rounded-xl text-gray-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <select
                  value={hiddenDeptFilter}
                  onChange={(e) => setHiddenDeptFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-bold bg-gray-50 border border-gray-200 rounded-xl text-gray-800 outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="all">All Departments</option>
                  {ALL_DEPTS.map((d) => (
                    <option key={d} value={d}>{DEPT_LABELS[d] || d}</option>
                  ))}
                </select>
              </div>

              {restoreError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {restoreError}
                </div>
              )}

              {/* Hidden Staff List */}
              {(() => {
                const q = hiddenSearch.trim().toLowerCase();
                const filteredHidden = (data?.hiddenPayrollStaff || []).filter((h: any) => {
                  if (hiddenDeptFilter !== 'all' && h.dept !== hiddenDeptFilter) return false;
                  if (!q) return true;
                  return (
                    String(h.name || '').toLowerCase().includes(q) ||
                    String(h.designation || '').toLowerCase().includes(q) ||
                    String(h.employeeCode || '').toLowerCase().includes(q) ||
                    String(h.id || '').toLowerCase().includes(q) ||
                    String(DEPT_LABELS[h.dept] || h.dept).toLowerCase().includes(q)
                  );
                });

                if (filteredHidden.length === 0) {
                  return (
                    <div className="py-10 text-center border-2 border-dashed border-gray-200 rounded-2xl text-gray-500 text-xs space-y-1">
                      <div className="font-bold text-gray-700">
                        {(data?.hiddenPayrollStaff?.length || 0) === 0
                          ? 'No hidden staff profiles on Payroll right now.'
                          : 'No hidden profiles match your search filter.'}
                      </div>
                      <div>Staff permanently removed from Payroll will appear here so you can bring them back.</div>
                    </div>
                  );
                }

                return (
                  <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-2xl">
                    {filteredHidden.map((h: any) => {
                      const rowKey = getPayrollRowKey(h);
                      const isRestoring = restoringRowKey === rowKey;
                      return (
                        <div key={rowKey} className="p-3.5 flex items-center justify-between gap-3 hover:bg-gray-50">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-gray-900 truncate">{h.name}</span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${DEPT_COLORS[h.dept] || 'bg-gray-100 text-gray-600'}`}>
                                {DEPT_LABELS[h.dept] || h.dept}
                              </span>
                            </div>
                            <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
                              {h.designation && <span>{h.designation}</span>}
                              {h.employeeCode && <span>• ID: {h.employeeCode}</span>}
                              {h.payrollHiddenBy && <span>• Hidden by: {h.payrollHiddenBy}</span>}
                              {h.payrollHiddenAt && <span>({h.payrollHiddenAt})</span>}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRestoreHiddenStaff(h)}
                            disabled={Boolean(restoringRowKey)}
                            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                          >
                            {isRestoring ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3.5 h-3.5" />
                            )}
                            Restore to Payroll
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowHiddenProfilesModal(false);
                    setRestoreError(null);
                  }}
                  disabled={Boolean(restoringRowKey)}
                  className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Offscreen DOM capture container for generating high-res salary slip images */}
      <div
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: '800px',
          zIndex: -100,
          pointerEvents: 'none',
          opacity: 1,
          backgroundColor: '#ffffff',
        }}
        aria-hidden="true"
      >
        {captureStaff && (
          <SalarySlipPrintable
            row={captureStaff}
            monthLabel={data?.monthLabel}
            selectedMonth={monthStr}
            selectedYear={selectedYear}
            paidDate={captureStaff.paidDate || bulkPaidDate || markPaidDate || todayStr}
            containerId="salary-slip-capture-target"
          />
        )}
      </div>

    </div>
  );
}
