import { Timestamp } from 'firebase/firestore';

export type UserRole = 'USER' | 'ADMIN';
export type AccountStatus = 'active' | 'deactivated';
export type ConsumerCategory = 'Residential' | 'Commercial';
export type AdminAccessLevel = 'SUPER_ADMIN' | 'ADMIN';
export type AdminRequestStatus = 'pending' | 'approved' | 'revoked' | 'rejected';

export type AdminPermission =
  | 'manage_rates'
  | 'view_bills'
  | 'manage_users'
  | 'manage_admins'
  | 'manage_notifications'
  | 'manage_reports'
  | 'manage_tips'
  | 'manage_settings';

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'manage_rates',
  'view_bills',
  'manage_users',
  'manage_admins',
  'manage_notifications',
  'manage_reports',
  'manage_tips',
  'manage_settings',
];

export const ADMIN_PERMISSION_META: Record<
  AdminPermission,
  { label: string; description: string }
> = {
  manage_rates: {
    label: 'Electricity Rates',
    description: 'Add, edit, or delete Residential & Commercial PKR tariff rates.',
  },
  view_bills: {
    label: 'Bill History & Records',
    description: 'Inspect consumer bill histories, print slips, and manage bill records.',
  },
  manage_users: {
    label: 'Consumer Accounts',
    description: 'View registered users, check account details, and activate or deactivate users.',
  },
  manage_admins: {
    label: 'Admin Approvals & Roles',
    description: 'Approve or reject admin requests, configure permissions, and revoke admin access.',
  },
  manage_notifications: {
    label: 'Notifications & Alerts',
    description: 'Send targeted consumer notices and broadcast announcements.',
  },
  manage_reports: {
    label: 'Reports & Inquiries',
    description: 'Generate daily, monthly, and yearly reports and review feeder inquiries.',
  },
  manage_tips: {
    label: 'Saving Tips & Suggestions',
    description: 'Create, update, and manage energy-saving suggestions for consumers.',
  },
  manage_settings: {
    label: 'System Settings',
    description: 'Update global feeder info, default tax rates, and system configuration.',
  },
};

export interface AdminRolePreset {
  id: string;
  label: string;
  description: string;
  permissions: AdminPermission[];
}

export const ADMIN_ROLE_PRESETS: AdminRolePreset[] = [
  {
    id: 'rate_manager',
    label: 'Rate Manager Only',
    description: 'Can only add, edit, and delete electricity rates. Cannot view bills, users, or settings.',
    permissions: ['manage_rates'],
  },
  {
    id: 'history_reports',
    label: 'Consumer History & Reports',
    description: 'Can inspect consumer accounts, view customer bill histories, and generate usage reports.',
    permissions: ['view_bills', 'manage_users', 'manage_reports'],
  },
  {
    id: 'tips_alerts',
    label: 'Saving Tips & Suggestions',
    description: 'Can update energy-saving tips, conservation suggestions, and consumer notifications.',
    permissions: ['manage_tips', 'manage_notifications'],
  },
  {
    id: 'full_admin',
    label: 'Full Administrator',
    description: 'Unrestricted access across rates, consumer histories, tips, reports, users, and settings.',
    permissions: [...ALL_ADMIN_PERMISSIONS],
  },
];

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  address?: string;
  meterNumber?: string;
  preferredCategory?: ConsumerCategory;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface AdminRecord {
  uid: string;
  email: string;
  fullName: string;
  accessLevel: AdminAccessLevel;
  permissions?: AdminPermission[];
  roleLabel?: string;
  grantedBy: string;
  grantedByEmail: string;
  status: 'active';
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface AdminAccessRequest {
  id: string;
  uid: string;
  fullName: string;
  email: string;
  department: string;
  requestedScope?: string;
  reason: string;
  status: AdminRequestStatus;
  grantedPermissions?: AdminPermission[];
  reviewedBy?: string;
  reviewedByEmail?: string;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface ElectricityRate {
  id: string;
  category: ConsumerCategory;
  tierName: string;
  minUnits: number;
  maxUnits: number;
  perUnitRate: number;
  fixedCharge: number;
  taxPercentage: number;
  currency: 'PKR';
  description?: string;
  isActive: boolean;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface BillRecord {
  id: string;
  billRef: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  category: ConsumerCategory;
  billingDate: string; // YYYY-MM-DD
  billingMonth: string; // YYYY-MM
  units: number;
  perUnitRate: number;
  rateSource: 'Suggested Custom Rate' | 'Catalog Rate';
  rateName: string;
  baseCharges: number;
  fixedCharges: number;
  taxCharges: number;
  additionalCharges: number;
  totalAmount: number;
  monthlyBudget?: number;
  budgetRemaining?: number;
  applianceSummary?: string;
  currency: 'PKR';
  notes?: string;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface NotificationItem {
  id: string;
  targetUserId: string; // uid or 'ALL'
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  isRead: boolean;
  createdBy: string;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface EnergySavingTip {
  id: string;
  title: string;
  category: 'Residential' | 'Commercial' | 'All';
  impactLevel: 'High' | 'Medium' | 'Low';
  estimatedSavingsPct: number;
  description: string;
  isActive: boolean;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface SystemSettings {
  id: 'global';
  projectName: string;
  currency: 'PKR';
  currencySymbol: 'Rs.';
  defaultTaxPercentage: number;
  defaultFixedChargeResidential: number;
  defaultFixedChargeCommercial: number;
  supportEmail: string;
  customerHelpline: string;
  officeLocation: string;
  feederRegion: string;
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | Date;
}

export interface ContactInquiry {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  feederTopic: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'USER' | 'ADMIN' | 'SYSTEM';
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: Timestamp | Date;
}
