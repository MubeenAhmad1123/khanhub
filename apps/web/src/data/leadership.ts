// src/data/leadership.ts

export interface LeaderMessage {
  id: string;
  sectionTitle: string;
  badgeLabel: string;
  name: string;
  role: string;
  organization: string;
  motto: string;
  imageSrc: string;
  imageAlt: string;
  imageFit: 'contain' | 'cover';
  glimpse: string;
  paragraphs: string[];
  closingStatement: string;
}

export const LEADERS: LeaderMessage[] = [
  {
    id: 'ceo-message',
    sectionTitle: "CEO's Message",
    badgeLabel: 'Chief Executive Officer',
    name: 'Muhammad Khan',
    role: 'Chief Executive Officer',
    organization: 'Khan Hub Private Limited',
    motto: 'Dreams into Reality.',
    imageSrc: '/images/leadership/ceo.webp',
    imageAlt: 'Muhammad Khan — Chief Executive Officer, Khan Hub Private Limited',
    imageFit: 'cover',
    glimpse:
      'Success is not just about building an organization; it is about creating opportunities, transforming lives, and turning vision into real community impact.',
    paragraphs: [
      'At Khan Hub, we believe that success is not just about building an organization; it is about creating opportunities, transforming lives, and making a positive difference in society. Our journey is driven by vision, dedication, teamwork, and a commitment to excellence.',
      'Our goal is to provide quality services across multiple sectors, empower individuals, and build a platform where dreams turn into reality. I believe that with honesty, hard work, innovation, and strong leadership, we can achieve remarkable milestones together.',
    ],
    closingStatement: 'Together, we grow. Together, we serve. Together, we succeed.',
  },
  {
    id: 'executive-director-message',
    sectionTitle: "Executive Director's Message",
    badgeLabel: 'Executive Director',
    name: 'Ahmad Shaban',
    role: 'Executive Director (Operations & Projects)',
    organization: 'Khan Hub Group of Companies',
    motto: 'Dreams into Reality.',
    imageSrc: '/images/leadership/ED.webp',
    imageAlt: 'Ahmad Shaban — Executive Director, Khan Hub Group of Companies',
    imageFit: 'cover',
    glimpse:
      'True success is measured by the positive impact we create in lives through accountable operations, teamwork, and unwavering standards across all projects.',
    paragraphs: [
      "At Khan Hub, we believe that true success is not merely measured by achievements, but by the positive impact we create in people's lives.",
      'Our vision is to build an organization that stands for excellence, professionalism, innovation, integrity, and service to humanity. We are committed to providing quality education, healthcare, rehabilitation, and professional opportunities while continuously raising our standards.',
      'As Executive Director, my commitment is to ensure effective leadership, organizational development, operational excellence, and a culture of accountability and teamwork across all our projects.',
      'I believe that every milestone is the result of collective efforts, dedication, and a shared vision. Together, we will continue to overcome challenges, embrace opportunities, and transform dreams into reality.',
    ],
    closingStatement:
      'Our journey is not just about building an organization; it is about building a legacy of trust, service, and excellence.',
  },
  {
    id: 'managing-director-message',
    sectionTitle: "Managing Director's Message",
    badgeLabel: 'Managing Director',
    name: 'Shazma Malik',
    role: 'Managing Director',
    organization: 'Khan Hub Private Limited',
    motto: 'Dreams into Reality.',
    imageSrc: '/images/leadership/shazma-malik.webp',
    imageAlt: 'Shazma Malik — Managing Director, Khan Hub Private Limited',
    imageFit: 'cover',
    glimpse:
      "An organization's true strength lies in its people, teamwork, discipline, and dedication to turning ideas into lasting sustainable growth.",
    paragraphs: [
      "At Khan Hub, my vision is to turn ideas into action, challenges into opportunities, and dreams into achievements. I strongly believe that an organization's true strength lies in its people, teamwork, discipline, and commitment to excellence.",
      'As Managing Director, I am dedicated to maintaining professional standards, encouraging innovation, strengthening every department, and ensuring that all our projects move towards sustainable growth and success.',
    ],
    closingStatement:
      'Together, we are not just building an organization; we are building a legacy of trust, service, and excellence.',
  },
];

export type OrganogramTierKey = 'manager' | 'admin' | 'staff';

export interface PublicStaffMember {
  id: string;
  name: string;
  designation: string;
  tier: OrganogramTierKey;
  unitKey: string;
}

export interface ExecutiveNodeConfig {
  id: 'ceo' | 'md' | 'ed' | 'fd' | 'gm';
  title: string;
  subtitle: string;
  holderName: string;
  holderDesignation: string;
  scope: string;
  reportsTo?: string;
}

export interface ProjectUnitConfig {
  key: 'rehab' | 'hospital' | 'spims' | 'job-center' | 'sukoon' | 'welfare';
  name: string;
  shortName: string;
  deptSlug: string;
  focus: string;
  tiers: {
    key: OrganogramTierKey;
    label: string;
    description: string;
  }[];
}

export interface CentralDepartmentConfig {
  key:
    | 'hr-admin'
    | 'accounts-finance'
    | 'procurement-store'
    | 'planning-strategy'
    | 'quality-compliance'
    | 'marketing-comm'
    | 'it-digital'
    | 'transport-logistics'
    | 'maintenance-facility'
    | 'legal-affairs';
  name: string;
  shortName: string;
  focus: string;
  deptSlug?: string;
}

export const EXECUTIVE_CHAIN: ExecutiveNodeConfig[] = [
  {
    id: 'ceo',
    title: 'CEO',
    subtitle: 'Chief Executive Officer',
    holderName: 'Muhammad Khan',
    holderDesignation: 'Chief Executive Officer',
    scope: 'Strategic vision, group governance, institutional partnerships, and social impact mission.',
  },
  {
    id: 'md',
    title: 'MD',
    subtitle: 'Managing Director',
    holderName: 'Shazma Malik',
    holderDesignation: 'Managing Director',
    scope: 'Executive policy execution, inter-departmental alignment, quality benchmarks, and growth.',
    reportsTo: 'CEO',
  },
  {
    id: 'ed',
    title: 'Executive Director',
    subtitle: 'Operations & Projects',
    holderName: 'Ahmad Shaban',
    holderDesignation: 'Executive Director — Operations & Projects',
    scope: 'Multi-unit project delivery, operational accountability, service quality, and field teams.',
    reportsTo: 'MD',
  },
  {
    id: 'fd',
    title: 'Finance Director',
    subtitle: 'Finance, Accounts & Compliance',
    holderName: 'Finance Directorate',
    holderDesignation: 'Finance, Accounts & Compliance',
    scope: 'Financial governance, treasury oversight, transparent donor & payroll audits, and regulatory compliance.',
    reportsTo: 'MD',
  },
  {
    id: 'gm',
    title: 'GM',
    subtitle: 'General Manager',
    holderName: 'General Management Office',
    holderDesignation: 'General Manager',
    scope: 'Day-to-day coordination across all six operational project units and ten central support departments.',
    reportsTo: 'Executive Director & Finance Director',
  },
];

const STANDARD_UNIT_TIERS: ProjectUnitConfig['tiers'] = [
  {
    key: 'manager',
    label: 'Project Manager',
    description: 'Unit leadership, targets, and operational oversight',
  },
  {
    key: 'admin',
    label: 'Project Admin',
    description: 'Daily coordination, schedules, records, and compliance',
  },
  {
    key: 'staff',
    label: 'Project Staff',
    description: 'Frontline specialists, practitioners, and field team',
  },
];

export const PROJECT_UNITS: ProjectUnitConfig[] = [
  {
    key: 'rehab',
    name: 'Khan Hub Rehabilitation Center',
    shortName: 'Rehabilitation Center',
    deptSlug: 'rehabilitation',
    focus: 'Addiction recovery, clinical therapy, family counseling, and structured residential care.',
    tiers: STANDARD_UNIT_TIERS,
  },
  {
    key: 'hospital',
    name: 'Khan Hub Medical Center & Maternity Home',
    shortName: 'Medical Center & Maternity',
    deptSlug: 'medical-center',
    focus: 'OPD consultations, emergency response, diagnostics, maternal health, and inpatient wards.',
    tiers: STANDARD_UNIT_TIERS,
  },
  {
    key: 'spims',
    name: 'Khan Hub Educational Complex',
    shortName: 'Educational Complex',
    deptSlug: 'institute-health-sciences',
    focus: 'Allied health diplomas, medical sciences education, practical labs, and academic mentoring.',
    tiers: STANDARD_UNIT_TIERS,
  },
  {
    key: 'job-center',
    name: 'Khan Hub Job Center',
    shortName: 'Job Center',
    deptSlug: 'job-placement',
    focus: 'Career counseling, verified employer matching, technical skills linkage, and job placement.',
    tiers: STANDARD_UNIT_TIERS,
  },
  {
    key: 'sukoon',
    name: 'Khan Hub Sukoon Center',
    shortName: 'Sukoon Center',
    deptSlug: 'sukoon-center',
    focus: 'Mental wellness counseling, stress therapy, elder support, and confidential behavioral care.',
    tiers: STANDARD_UNIT_TIERS,
  },
  {
    key: 'welfare',
    name: 'Khan Hub Welfare Foundation',
    shortName: 'Welfare Foundation',
    deptSlug: 'social-welfare',
    focus: 'Orphan sponsorship, ration assistance, community aid drives, and vulnerable family protection.',
    tiers: STANDARD_UNIT_TIERS,
  },
];

export const CENTRAL_DEPARTMENTS: CentralDepartmentConfig[] = [
  {
    key: 'hr-admin',
    name: 'HR & Administration',
    shortName: 'HR & Admin',
    focus: 'Recruitment, staff onboarding, duty rosters, attendance standards, and workplace discipline.',
  },
  {
    key: 'accounts-finance',
    name: 'Accounts & Finance',
    shortName: 'Accounts & Finance',
    focus: 'Cashier reconciliation, payroll processing, budgets, financial vouchers, and audit trails.',
  },
  {
    key: 'procurement-store',
    name: 'Procurement & Store',
    shortName: 'Procurement & Store',
    focus: 'Vendor sourcing, medical & educational supplies, inventory controls, and asset issuance.',
  },
  {
    key: 'planning-strategy',
    name: 'Planning & Strategy',
    shortName: 'Planning & Strategy',
    focus: 'Expansion roadmaps, KPI monitoring, resource planning, and multi-campus project design.',
  },
  {
    key: 'quality-compliance',
    name: 'Quality & Compliance',
    shortName: 'Quality & Compliance',
    focus: 'SOP adherence, service audits, safety standards, and institutional accreditation checks.',
  },
  {
    key: 'marketing-comm',
    name: 'Marketing & Communications',
    shortName: 'Marketing & Media',
    focus: 'Public outreach, digital storytelling, awareness campaigns, and community media publishing.',
    deptSlug: 'marketing',
  },
  {
    key: 'it-digital',
    name: 'IT & Digital Support',
    shortName: 'IT & Digital',
    focus: 'Software platforms, cloud databases, networks, biometric/CCTV infrastructure, and support.',
    deptSlug: 'it',
  },
  {
    key: 'transport-logistics',
    name: 'Transport & Logistics',
    shortName: 'Transport & Logistics',
    focus: 'Ambulance dispatch, fleet scheduling, campus logistics, and field movement support.',
    deptSlug: 'transport',
  },
  {
    key: 'maintenance-facility',
    name: 'Maintenance & Facility',
    shortName: 'Maintenance & Facility',
    focus: 'Campus utilities, repairs, security operations, hygiene, and facility readiness.',
  },
  {
    key: 'legal-affairs',
    name: 'Legal & Company Affairs',
    shortName: 'Legal & Affairs',
    focus: 'SECP governance, statutory filings, contracts, organizational licensing, and legal advisory.',
  },
];
