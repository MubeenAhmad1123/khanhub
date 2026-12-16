// src/lib/publicOrganogram.ts
// Server-only helper that projects ONLY safe public fields (name + designation)
// from Firestore staff/user collections into the interactive Organogram.
// Never exposes CNIC, phone, email, salary, address, or auth metadata.

import { unstable_cache } from 'next/cache';
import { getAdminDb } from '@/lib/firebaseAdmin';
import type {
  CentralDepartmentConfig,
  ExecutiveNodeConfig,
  OrganogramTierKey,
  ProjectUnitConfig,
  PublicStaffMember,
} from '@/data/leadership';

export interface PublicOrganogramData {
  executives: Record<ExecutiveNodeConfig['id'], PublicStaffMember[]>;
  projectUnits: Record<ProjectUnitConfig['key'], PublicStaffMember[]>;
  centralDepartments: Record<CentralDepartmentConfig['key'], PublicStaffMember[]>;
  totalActiveMembers: number;
  isLiveData: boolean;
}

const EXCLUDED_ROLES = new Set([
  'student',
  'patient',
  'family',
  'client',
  'child',
  'donor',
  'seeker',
  'user',
  'employer',
]);

const EXCLUDED_STATUSES = new Set([
  'inactive',
  'resigned',
  'terminated',
  'active_vacancy',
  'hide',
]);

interface SourceConfig {
  collection: string;
  unitKind: 'hq' | 'project' | 'central';
  defaultUnitKey: string;
}

const STAFF_SOURCES: SourceConfig[] = [
  // Primary staff profile collections (richer designation fields)
  { collection: 'rehab_staff', unitKind: 'project', defaultUnitKey: 'rehab' },
  { collection: 'hospital_staff', unitKind: 'project', defaultUnitKey: 'hospital' },
  { collection: 'spims_staff', unitKind: 'project', defaultUnitKey: 'spims' },
  { collection: 'jobcenter_staff', unitKind: 'project', defaultUnitKey: 'job-center' },
  { collection: 'sukoon_staff', unitKind: 'project', defaultUnitKey: 'sukoon' },
  { collection: 'welfare_staff', unitKind: 'project', defaultUnitKey: 'welfare' },
  { collection: 'it_staff', unitKind: 'central', defaultUnitKey: 'it-digital' },
  { collection: 'media_staff', unitKind: 'central', defaultUnitKey: 'marketing-comm' },
  { collection: 'hq_staff', unitKind: 'hq', defaultUnitKey: 'hr-admin' },
  // User account fallbacks (for staff without separate _staff docs)
  { collection: 'hq_users', unitKind: 'hq', defaultUnitKey: 'hr-admin' },
  { collection: 'rehab_users', unitKind: 'project', defaultUnitKey: 'rehab' },
  { collection: 'hospital_users', unitKind: 'project', defaultUnitKey: 'hospital' },
  { collection: 'spims_users', unitKind: 'project', defaultUnitKey: 'spims' },
  { collection: 'jobcenter_users', unitKind: 'project', defaultUnitKey: 'job-center' },
  { collection: 'sukoon_users', unitKind: 'project', defaultUnitKey: 'sukoon' },
  { collection: 'welfare_users', unitKind: 'project', defaultUnitKey: 'welfare' },
  { collection: 'it_users', unitKind: 'central', defaultUnitKey: 'it-digital' },
  { collection: 'media_users', unitKind: 'central', defaultUnitKey: 'marketing-comm' },
];

function createEmptyOrganogramData(isLiveData = false): PublicOrganogramData {
  return {
    executives: {
      ceo: [],
      md: [],
      ed: [],
      fd: [],
      gm: [],
    },
    projectUnits: {
      rehab: [],
      hospital: [],
      spims: [],
      'job-center': [],
      sukoon: [],
      welfare: [],
    },
    centralDepartments: {
      'hr-admin': [],
      'accounts-finance': [],
      'procurement-store': [],
      'planning-strategy': [],
      'quality-compliance': [],
      'marketing-comm': [],
      'it-digital': [],
      'transport-logistics': [],
      'maintenance-facility': [],
      'legal-affairs': [],
    },
    totalActiveMembers: 0,
    isLiveData,
  };
}

function humanizeDesignation(rawDesignation: unknown, rawRole: unknown): string {
  const d = String(rawDesignation || '').trim();
  if (d) return d;

  const r = String(rawRole || '').trim().toLowerCase();
  if (!r || r === 'other') return 'Team Member';
  if (r === 'admin') return 'Project Admin';
  if (r === 'manager') return 'Project Manager';
  if (r === 'cashier') return 'Accounts & Cashier';
  if (r === 'superadmin') return 'Executive';
  return r.charAt(0).toUpperCase() + r.slice(1);
}

function resolveTier(designation: string, role: string): OrganogramTierKey {
  const combined = `${designation} ${role}`.toLowerCase();
  if (
    combined.includes('project manager') ||
    combined.includes('manager') ||
    combined.includes('director') ||
    combined.includes('principal') ||
    combined.includes('incharge') ||
    combined.includes('in-charge') ||
    combined.includes('head of')
  ) {
    return 'manager';
  }
  if (
    combined.includes('admin') ||
    combined.includes('coordinator') ||
    combined.includes('supervisor') ||
    combined.includes('officer')
  ) {
    return 'admin';
  }
  return 'staff';
}

function matchExecutiveKey(
  designation: string,
  role: string
): ExecutiveNodeConfig['id'] | null {
  const combined = `${designation} ${role}`.toLowerCase();
  if (combined.includes('chief executive') || /\bceo\b/.test(combined)) return 'ceo';
  if (combined.includes('managing director') || /\bmd\b/.test(combined)) return 'md';
  if (combined.includes('executive director') || /\bed\b/.test(combined)) return 'ed';
  if (combined.includes('finance director') || combined.includes('director finance')) return 'fd';
  if (combined.includes('general manager') || /\bgm\b/.test(combined)) return 'gm';
  return null;
}

function matchCentralDepartmentKey(
  designation: string,
  role: string,
  deptField: string,
  fallbackKey: string
): CentralDepartmentConfig['key'] | null {
  const combined = `${designation} ${role} ${deptField}`.toLowerCase();

  if (/\bhr\b|human resource|hr & admin/.test(combined)) return 'hr-admin';
  if (/cashier|account|finance|billing|treasury/.test(combined)) return 'accounts-finance';
  if (/procure|store|inventory|supply|purchas/.test(combined)) return 'procurement-store';
  if (/planning|strategy/.test(combined)) return 'planning-strategy';
  if (/quality|compliance|audit|qa\b/.test(combined)) return 'quality-compliance';
  if (/market|media|social|design|video|content|public relations/.test(combined)) return 'marketing-comm';
  if (/\bit\b|developer|software|network|system|digital|cyber|tech/.test(combined)) return 'it-digital';
  if (/transport|driver|ambulance|fleet|logistics/.test(combined)) return 'transport-logistics';
  if (/maint|facility|security|guard|warden|clean|sweeper|peon|cook|electric/.test(combined)) {
    return 'maintenance-facility';
  }
  if (/legal|advocate|company affairs|secp|compliance law/.test(combined)) return 'legal-affairs';

  if (fallbackKey in createEmptyOrganogramData().centralDepartments) {
    return fallbackKey as CentralDepartmentConfig['key'];
  }
  return null;
}

function isExcludedAccount(raw: Record<string, unknown>): boolean {
  const name = String(raw.name || raw.displayName || '').trim();
  const role = String(raw.role || '').toLowerCase().trim();
  const status = String(raw.status || '').toLowerCase().trim();
  const lowerName = name.toLowerCase();

  if (!name) return true;
  if (raw.isActive === false) return true;
  if (EXCLUDED_STATUSES.has(status)) return true;
  if (EXCLUDED_ROLES.has(role)) return true;
  if (role === 'superadmin') return true;
  if (
    lowerName.includes('superadmin') ||
    lowerName.includes('super admin') ||
    lowerName.includes('network') ||
    lowerName === 'test' ||
    lowerName.startsWith('test ')
  ) {
    return true;
  }
  return false;
}

const TIER_ORDER: Record<OrganogramTierKey, number> = {
  manager: 0,
  admin: 1,
  staff: 2,
};

function sortMembers(list: PublicStaffMember[]): PublicStaffMember[] {
  return [...list].sort((a, b) => {
    const tierDiff = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
    if (tierDiff !== 0) return tierDiff;
    return a.name.localeCompare(b.name);
  });
}

async function fetchPublicOrganogramUncached(): Promise<PublicOrganogramData> {
  try {
    const adminDb = getAdminDb();
    const result = createEmptyOrganogramData(true);
    const seenKeys = new Set<string>();

    const snapshots = await Promise.all(
      STAFF_SOURCES.map(async (source) => {
        try {
          const snap = await adminDb.collection(source.collection).limit(250).get();
          return { source, docs: snap.docs };
        } catch {
          return { source, docs: [] };
        }
      })
    );

    for (const { source, docs } of snapshots) {
      for (const docSnap of docs) {
        const raw = docSnap.data() as Record<string, unknown>;
        if (isExcludedAccount(raw)) continue;

        const name = String(raw.name || raw.displayName || '').trim();
        const role = String(raw.role || '').trim();
        const designation = humanizeDesignation(raw.designation || raw.post || raw.title, role);
        const deptField = String(raw.department || raw.dept || '').trim();
        const tier = resolveTier(designation, role);

        // 1. Check executive tier match first
        const execKey = matchExecutiveKey(designation, role);
        if (execKey) {
          const dedupKey = `exec:${execKey}:${name.toLowerCase()}`;
          if (!seenKeys.has(dedupKey)) {
            seenKeys.add(dedupKey);
            result.executives[execKey].push({
              id: `${source.collection}_${docSnap.id}`,
              name,
              designation,
              tier: 'manager',
              unitKey: execKey,
            });
          }
          continue;
        }

        // 2. Central / Support Department roles
        if (source.unitKind === 'hq' || source.unitKind === 'central') {
          const centralKey =
            matchCentralDepartmentKey(designation, role, deptField, source.defaultUnitKey) ||
            (source.defaultUnitKey as CentralDepartmentConfig['key']);
          const dedupKey = `central:${centralKey}:${name.toLowerCase()}`;
          if (!seenKeys.has(dedupKey)) {
            seenKeys.add(dedupKey);
            result.centralDepartments[centralKey].push({
              id: `${source.collection}_${docSnap.id}`,
              name,
              designation,
              tier,
              unitKey: centralKey,
            });
          }
          continue;
        }

        // 3. Project Unit member — also check if central support role inside HQ-shared structure
        const unitKey = source.defaultUnitKey as ProjectUnitConfig['key'];
        const dedupKey = `project:${unitKey}:${name.toLowerCase()}`;
        if (!seenKeys.has(dedupKey)) {
          seenKeys.add(dedupKey);
          result.projectUnits[unitKey].push({
            id: `${source.collection}_${docSnap.id}`,
            name,
            designation,
            tier,
            unitKey,
          });
        }
      }
    }

    (Object.keys(result.projectUnits) as ProjectUnitConfig['key'][]).forEach((k) => {
      result.projectUnits[k] = sortMembers(result.projectUnits[k]);
    });
    (Object.keys(result.centralDepartments) as CentralDepartmentConfig['key'][]).forEach((k) => {
      result.centralDepartments[k] = sortMembers(result.centralDepartments[k]);
    });

    result.totalActiveMembers = seenKeys.size;
    return result;
  } catch {
    // Graceful static structural fallback when Firebase Admin credentials are not configured locally
    return createEmptyOrganogramData(false);
  }
}

export const getPublicOrganogramData = unstable_cache(
  fetchPublicOrganogramUncached,
  ['khan-hub-public-organogram-v1'],
  { revalidate: 3600 }
);
