import { Timestamp } from 'firebase/firestore';

export type UserRole = 'USER' | 'ADMIN';
export type AccountStatus = 'active' | 'deactivated';
export type ConsumerCategory = 'Residential' | 'Commercial';
export type AdminAccessLevel = 'SUPER_ADMIN' | 'ADMIN';
export type AdminRequestStatus = 'pending' | 'approved' | 'revoked' | 'rejected';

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
  reason: string;
  status: AdminRequestStatus;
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
