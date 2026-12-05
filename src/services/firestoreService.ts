import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from '../lib/firebase';
import {
  ActivityLog,
  AdminAccessRequest,
  AdminPermission,
  AdminRecord,
  ALL_ADMIN_PERMISSIONS,
  BillRecord,
  ContactInquiry,
  ElectricityRate,
  EnergySavingTip,
  NotificationItem,
  SystemSettings,
  UserProfile,
} from '../types';

export function makeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}_${Date.now()}_${rand}`;
}

export const DEFAULT_SYSTEM_SETTINGS: Omit<SystemSettings, 'updatedAt'> = {
  id: 'global',
  projectName: 'Smart Electricity Bill Predictor',
  currency: 'PKR',
  currencySymbol: 'Rs.',
  defaultTaxPercentage: 18,
  defaultFixedChargeResidential: 250,
  defaultFixedChargeCommercial: 1000,
  supportEmail: PRIMARY_ADMIN_EMAIL,
  customerHelpline: '+92 300 6900118',
  officeLocation:
    'MEPCO Circle & 11kV Feeder Operations Office, High Street, Farid Town, Sahiwal, Punjab, Pakistan',
  feederRegion: 'MEPCO Circle — Sahiwal 11kV Feeder',
  maintenanceMode: false,
  allowNewRegistrations: true,
  updatedBy: 'system',
};

export async function logActivity(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: 'USER' | 'ADMIN' | 'SYSTEM';
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const id = makeId('log');
  const path = `activity_logs/${id}`;
  try {
    await setDoc(doc(db, 'activity_logs', id), {
      id,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail.slice(0, 160),
      actorRole: params.actorRole,
      action: params.action.slice(0, 120),
      targetCollection: params.targetCollection.slice(0, 80),
      targetId: params.targetId.slice(0, 128),
      details: params.details.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function getSystemSettings(): Promise<SystemSettings> {
  const path = 'system_settings/global';
  try {
    const snap = await getDoc(doc(db, 'system_settings', 'global'));
    if (snap.exists()) {
      return snap.data() as SystemSettings;
    }
    return DEFAULT_SYSTEM_SETTINGS;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveSystemSettings(
  settings: Omit<SystemSettings, 'id' | 'currency' | 'currencySymbol' | 'updatedAt' | 'updatedBy'>,
  adminUid: string
): Promise<void> {
  const path = 'system_settings/global';
  try {
    await setDoc(doc(db, 'system_settings', 'global'), {
      id: 'global',
      projectName: settings.projectName.trim().slice(0, 120),
      currency: 'PKR',
      currencySymbol: 'Rs.',
      defaultTaxPercentage: Number(settings.defaultTaxPercentage) || 0,
      defaultFixedChargeResidential: Number(settings.defaultFixedChargeResidential) || 0,
      defaultFixedChargeCommercial: Number(settings.defaultFixedChargeCommercial) || 0,
      supportEmail: settings.supportEmail.trim().slice(0, 160),
      customerHelpline: settings.customerHelpline.trim().slice(0, 40),
      officeLocation: settings.officeLocation.trim().slice(0, 240),
      feederRegion: settings.feederRegion.trim().slice(0, 120),
      maintenanceMode: Boolean(settings.maintenanceMode),
      allowNewRegistrations: Boolean(settings.allowNewRegistrations),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------- USERS & ADMINS ----------

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function getAdminRecord(uid: string): Promise<AdminRecord | null> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() ? (snap.data() as AdminRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateUserStatusByAdmin(
  targetUid: string,
  status: 'active' | 'deactivated',
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: status === 'active' ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      targetCollection: 'users',
      targetId: targetUid,
      details: `Set user status to ${status}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listAdmins(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, 'admins'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitAdminAccessRequest(params: {
  uid: string;
  fullName: string;
  email: string;
  department: string;
  requestedScope?: string;
  reason: string;
  isResubmit?: boolean;
}): Promise<void> {
  const path = `admin_requests/${params.uid}`;
  const cleanScope = (params.requestedScope || '').trim().slice(0, 120);
  try {
    if (params.isResubmit) {
      await updateDoc(doc(db, 'admin_requests', params.uid), {
        department: params.department.trim().slice(0, 100),
        ...(cleanScope ? { requestedScope: cleanScope } : {}),
        reason: params.reason.trim().slice(0, 500),
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'admin_requests', params.uid), {
        id: params.uid,
        uid: params.uid,
        fullName: params.fullName.trim().slice(0, 100),
        email: params.email.trim().toLowerCase().slice(0, 160),
        department: params.department.trim().slice(0, 100),
        ...(cleanScope ? { requestedScope: cleanScope } : {}),
        reason: params.reason.trim().slice(0, 500),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logActivity({
      actorUid: params.uid,
      actorEmail: params.email,
      actorRole: 'USER',
      action: 'SUBMIT_ADMIN_REQUEST',
      targetCollection: 'admin_requests',
      targetId: params.uid,
      details: `Requested admin access (${cleanScope || params.department})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getUserAdminRequest(uid: string): Promise<AdminAccessRequest | null> {
  const path = `admin_requests/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admin_requests', uid));
    return snap.exists() ? (snap.data() as AdminAccessRequest) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listAdminRequests(): Promise<AdminAccessRequest[]> {
  const path = 'admin_requests';
  try {
    const q = query(collection(db, 'admin_requests'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminAccessRequest);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function approveAdminRequest(params: {
  targetUid: string;
  targetEmail: string;
  targetName: string;
  adminUid: string;
  adminEmail: string;
  permissions?: AdminPermission[];
  roleLabel?: string;
}): Promise<void> {
  const resolvedPermissions: AdminPermission[] =
    params.permissions && params.permissions.length > 0
      ? params.permissions
      : [...ALL_ADMIN_PERMISSIONS];
  const resolvedLabel = (params.roleLabel || 'Authorized Admin').trim().slice(0, 80);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', params.targetUid), {
      uid: params.targetUid,
      email: params.targetEmail.toLowerCase().slice(0, 160),
      fullName: params.targetName.slice(0, 100),
      accessLevel: 'ADMIN',
      permissions: resolvedPermissions,
      roleLabel: resolvedLabel,
      grantedBy: params.adminUid,
      grantedByEmail: params.adminEmail.toLowerCase().slice(0, 160),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', params.targetUid), {
      role: 'ADMIN',
      updatedAt: serverTimestamp(),
    });
    const reqRef = doc(db, 'admin_requests', params.targetUid);
    const reqSnap = await getDoc(reqRef);
    if (reqSnap.exists()) {
      batch.update(reqRef, {
        status: 'approved',
        grantedPermissions: resolvedPermissions,
        reviewedBy: params.adminUid,
        reviewedByEmail: params.adminEmail.toLowerCase().slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await logActivity({
      actorUid: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'ADMIN',
      action: 'APPROVE_ADMIN_ACCESS',
      targetCollection: 'admins',
      targetId: params.targetUid,
      details: `Granted ${resolvedLabel} (${resolvedPermissions.join(', ')}) to ${params.targetEmail}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${params.targetUid}`);
  }
}

export async function updateAdminPermissions(params: {
  targetUid: string;
  targetEmail: string;
  permissions: AdminPermission[];
  roleLabel: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const path = `admins/${params.targetUid}`;
  const cleanPerms: AdminPermission[] =
    params.permissions.length > 0 ? params.permissions : ['manage_rates'];
  const cleanLabel = params.roleLabel.trim().slice(0, 80) || 'Custom Admin';
  try {
    await updateDoc(doc(db, 'admins', params.targetUid), {
      permissions: cleanPerms,
      roleLabel: cleanLabel,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'ADMIN',
      action: 'UPDATE_ADMIN_PERMISSIONS',
      targetCollection: 'admins',
      targetId: params.targetUid,
      details: `Updated permissions for ${params.targetEmail}: ${cleanLabel} (${cleanPerms.join(', ')})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function rejectAdminRequest(params: {
  targetUid: string;
  targetEmail: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const path = `admin_requests/${params.targetUid}`;
  try {
    await updateDoc(doc(db, 'admin_requests', params.targetUid), {
      status: 'rejected',
      reviewedBy: params.adminUid,
      reviewedByEmail: params.adminEmail.toLowerCase().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'ADMIN',
      action: 'REJECT_ADMIN_REQUEST',
      targetCollection: 'admin_requests',
      targetId: params.targetUid,
      details: `Rejected admin request for ${params.targetEmail}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function revokeAdminAccess(params: {
  targetUid: string;
  targetEmail: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', params.targetUid));
    const userRef = doc(db, 'users', params.targetUid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      batch.update(userRef, {
        role: 'USER',
        updatedAt: serverTimestamp(),
      });
    }
    const reqRef = doc(db, 'admin_requests', params.targetUid);
    const reqSnap = await getDoc(reqRef);
    if (reqSnap.exists()) {
      batch.update(reqRef, {
        status: 'revoked',
        reviewedBy: params.adminUid,
        reviewedByEmail: params.adminEmail.toLowerCase().slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await logActivity({
      actorUid: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'ADMIN',
      action: 'REVOKE_ADMIN_ACCESS',
      targetCollection: 'admins',
      targetId: params.targetUid,
      details: `Revoked ADMIN access from ${params.targetEmail}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${params.targetUid}`);
  }
}

// ---------- ELECTRICITY RATES ----------

export async function listElectricityRates(activeOnly = false): Promise<ElectricityRate[]> {
  const path = 'electricity_rates';
  try {
    const q = activeOnly
      ? query(collection(db, 'electricity_rates'), where('isActive', '==', true))
      : query(collection(db, 'electricity_rates'), orderBy('category', 'asc'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ElectricityRate)
      .sort((a, b) => {
        if (a.category !== b.category) return a.category.localeCompare(b.category);
        return a.minUnits - b.minUnits;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveElectricityRate(
  rate: Omit<ElectricityRate, 'id' | 'currency' | 'createdAt' | 'updatedAt'>,
  existingId: string | undefined,
  adminUid: string,
  adminEmail: string
): Promise<string> {
  const id = existingId || makeId('rate');
  const path = `electricity_rates/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'electricity_rates', id), {
        category: rate.category,
        tierName: rate.tierName.trim().slice(0, 100),
        minUnits: Number(rate.minUnits),
        maxUnits: Number(rate.maxUnits),
        perUnitRate: Number(rate.perUnitRate),
        fixedCharge: Number(rate.fixedCharge),
        taxPercentage: Number(rate.taxPercentage),
        currency: 'PKR',
        description: (rate.description || '').trim().slice(0, 300),
        isActive: Boolean(rate.isActive),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'electricity_rates', id), {
        id,
        category: rate.category,
        tierName: rate.tierName.trim().slice(0, 100),
        minUnits: Number(rate.minUnits),
        maxUnits: Number(rate.maxUnits),
        perUnitRate: Number(rate.perUnitRate),
        fixedCharge: Number(rate.fixedCharge),
        taxPercentage: Number(rate.taxPercentage),
        currency: 'PKR',
        description: (rate.description || '').trim().slice(0, 300),
        isActive: Boolean(rate.isActive),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: existingId ? 'UPDATE_RATE' : 'ADD_RATE',
      targetCollection: 'electricity_rates',
      targetId: id,
      details: `${rate.category} — ${rate.tierName} @ Rs. ${rate.perUnitRate}/kWh`,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteElectricityRate(
  rateId: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `electricity_rates/${rateId}`;
  try {
    await deleteDoc(doc(db, 'electricity_rates', rateId));
    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: 'DELETE_RATE',
      targetCollection: 'electricity_rates',
      targetId: rateId,
      details: `Deleted tariff rate ${rateId}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- BILL RECORDS ----------

export async function createBillRecord(
  bill: Omit<BillRecord, 'id' | 'currency' | 'createdAt' | 'updatedAt'>
): Promise<BillRecord> {
  const id = makeId('bill');
  const path = `bill_records/${id}`;
  const cleanSummary = (bill.applianceSummary || '').trim().slice(0, 500);
  const hasBudget =
    typeof bill.monthlyBudget === 'number' &&
    Number.isFinite(bill.monthlyBudget) &&
    bill.monthlyBudget >= 0;
  const hasRemaining =
    typeof bill.budgetRemaining === 'number' && Number.isFinite(bill.budgetRemaining);

  try {
    const payload = {
      id,
      billRef: bill.billRef,
      userId: bill.userId,
      customerName: bill.customerName.trim().slice(0, 100),
      customerEmail: bill.customerEmail.trim().slice(0, 160),
      category: bill.category,
      billingDate: bill.billingDate,
      billingMonth: bill.billingMonth,
      units: Number(bill.units),
      perUnitRate: Number(bill.perUnitRate),
      rateSource: bill.rateSource,
      rateName: bill.rateName.trim().slice(0, 100),
      baseCharges: Number(bill.baseCharges),
      fixedCharges: Number(bill.fixedCharges),
      taxCharges: Number(bill.taxCharges),
      additionalCharges: Number(bill.additionalCharges),
      totalAmount: Number(bill.totalAmount),
      ...(hasBudget ? { monthlyBudget: Number(bill.monthlyBudget) } : {}),
      ...(hasRemaining ? { budgetRemaining: Number(bill.budgetRemaining) } : {}),
      ...(cleanSummary ? { applianceSummary: cleanSummary } : {}),
      currency: 'PKR' as const,
      notes: (bill.notes || '').trim().slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'bill_records', id), payload);
    await logActivity({
      actorUid: bill.userId,
      actorEmail: bill.customerEmail,
      actorRole: 'USER',
      action: 'CREATE_BILL_ESTIMATE',
      targetCollection: 'bill_records',
      targetId: id,
      details: `${bill.billRef}: ${bill.units} kWh (${bill.category}) = Rs. ${bill.totalAmount.toFixed(2)}`,
    });
    return { ...payload, createdAt: new Date(), updatedAt: new Date() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listUserBills(userId: string): Promise<BillRecord[]> {
  const path = 'bill_records';
  try {
    const q = query(collection(db, 'bill_records'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BillRecord)
      .sort((a, b) => b.billingDate.localeCompare(a.billingDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAllBills(): Promise<BillRecord[]> {
  const path = 'bill_records';
  try {
    const q = query(collection(db, 'bill_records'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BillRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteBillRecord(
  billId: string,
  actorUid: string,
  actorEmail: string,
  actorRole: 'USER' | 'ADMIN'
): Promise<void> {
  const path = `bill_records/${billId}`;
  try {
    await deleteDoc(doc(db, 'bill_records', billId));
    await logActivity({
      actorUid,
      actorEmail,
      actorRole,
      action: 'DELETE_BILL_RECORD',
      targetCollection: 'bill_records',
      targetId: billId,
      details: `Deleted bill record ${billId}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- NOTIFICATIONS ----------

export async function listUserNotifications(userId: string): Promise<NotificationItem[]> {
  const path = 'notifications';
  try {
    const q = query(
      collection(db, 'notifications'),
      where('targetUserId', 'in', [userId, 'ALL'])
    );
    const [notifSnap, readSnap] = await Promise.all([
      getDocs(q),
      getDocs(collection(db, 'users', userId, 'read_notifications')),
    ]);
    const readBroadcastIds = new Set(readSnap.docs.map((d) => d.id));
    return notifSnap.docs
      .map((d) => {
        const data = d.data() as NotificationItem;
        const isRead =
          data.targetUserId === 'ALL'
            ? readBroadcastIds.has(data.id)
            : Boolean(data.isRead);
        return { ...data, isRead };
      })
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function markNotificationAsRead(
  userId: string,
  notif: NotificationItem
): Promise<void> {
  try {
    if (notif.targetUserId === 'ALL') {
      await setDoc(doc(db, 'users', userId, 'read_notifications', notif.id), {
        notifId: notif.id,
        readAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'notifications', notif.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notif.id}`);
  }
}

export async function markAllNotificationsAsRead(
  userId: string,
  notifs: NotificationItem[]
): Promise<void> {
  const unread = notifs.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => {
      if (n.targetUserId === 'ALL') {
        batch.set(doc(db, 'users', userId, 'read_notifications', n.id), {
          notifId: n.id,
          readAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'notifications', n.id), {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
      }
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'notifications');
  }
}

export async function listAllNotificationsAdmin(): Promise<NotificationItem[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as NotificationItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createNotification(
  params: {
    targetUserId: string;
    title: string;
    message: string;
    type: 'info' | 'warning' | 'alert' | 'success';
  },
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const id = makeId('notif');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      targetUserId: params.targetUserId.trim(),
      title: params.title.trim().slice(0, 140),
      message: params.message.trim().slice(0, 1000),
      type: params.type,
      isRead: false,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: 'SEND_NOTIFICATION',
      targetCollection: 'notifications',
      targetId: id,
      details: `Target: ${params.targetUserId} — ${params.title}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteNotificationAdmin(
  notifId: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notifId));
    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: 'DELETE_NOTIFICATION',
      targetCollection: 'notifications',
      targetId: notifId,
      details: `Deleted notification ${notifId}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- ENERGY SAVING TIPS ----------

export async function listEnergySavingTips(activeOnly = false): Promise<EnergySavingTip[]> {
  const path = 'energy_saving_tips';
  try {
    const q = activeOnly
      ? query(collection(db, 'energy_saving_tips'), where('isActive', '==', true))
      : query(collection(db, 'energy_saving_tips'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as EnergySavingTip);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveEnergySavingTip(
  tip: Omit<EnergySavingTip, 'id' | 'createdAt' | 'updatedAt'>,
  existingId: string | undefined,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const id = existingId || makeId('tip');
  const path = `energy_saving_tips/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'energy_saving_tips', id), {
        title: tip.title.trim().slice(0, 140),
        category: tip.category,
        impactLevel: tip.impactLevel,
        estimatedSavingsPct: Number(tip.estimatedSavingsPct) || 0,
        description: tip.description.trim().slice(0, 1000),
        isActive: Boolean(tip.isActive),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'energy_saving_tips', id), {
        id,
        title: tip.title.trim().slice(0, 140),
        category: tip.category,
        impactLevel: tip.impactLevel,
        estimatedSavingsPct: Number(tip.estimatedSavingsPct) || 0,
        description: tip.description.trim().slice(0, 1000),
        isActive: Boolean(tip.isActive),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: existingId ? 'UPDATE_TIP' : 'ADD_TIP',
      targetCollection: 'energy_saving_tips',
      targetId: id,
      details: `${tip.category}: ${tip.title}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteEnergySavingTip(
  tipId: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `energy_saving_tips/${tipId}`;
  try {
    await deleteDoc(doc(db, 'energy_saving_tips', tipId));
    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: 'DELETE_TIP',
      targetCollection: 'energy_saving_tips',
      targetId: tipId,
      details: `Deleted energy tip ${tipId}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- CONTACT INQUIRIES & ACTIVITY LOGS ----------

export async function submitContactInquiry(params: {
  fullName: string;
  email: string;
  phone: string;
  feederTopic: string;
  subject: string;
  message: string;
}): Promise<string> {
  const id = makeId('inq');
  const path = `contact_inquiries/${id}`;
  try {
    await setDoc(doc(db, 'contact_inquiries', id), {
      id,
      fullName: params.fullName.trim().slice(0, 100),
      email: params.email.trim().slice(0, 160),
      phone: params.phone.trim().slice(0, 30),
      feederTopic: params.feederTopic.trim().slice(0, 100),
      subject: params.subject.trim().slice(0, 160),
      message: params.message.trim().slice(0, 1500),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listContactInquiries(): Promise<ContactInquiry[]> {
  const path = 'contact_inquiries';
  try {
    const q = query(collection(db, 'contact_inquiries'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ContactInquiry);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateContactInquiryStatus(
  inquiry: ContactInquiry,
  status: 'new' | 'reviewed' | 'resolved'
): Promise<void> {
  const path = `contact_inquiries/${inquiry.id}`;
  try {
    await updateDoc(doc(db, 'contact_inquiries', inquiry.id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listActivityLogs(maxLogs = 100): Promise<ActivityLog[]> {
  const path = 'activity_logs';
  try {
    const q = query(collection(db, 'activity_logs'), orderBy('createdAt', 'desc'), limit(maxLogs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---------- INITIALIZE PKR CATALOG ----------

export async function initializePKRCatalog(adminUid: string, adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);

    const starterRates: Array<Omit<ElectricityRate, 'createdAt' | 'updatedAt'>> = [
      {
        id: 'res_protected_100',
        category: 'Residential',
        tierName: 'Residential Lifeline / Protected (0–100 kWh)',
        minUnits: 0,
        maxUnits: 100,
        perUnitRate: 13.84,
        fixedCharge: 0,
        taxPercentage: 10,
        currency: 'PKR',
        description: 'Protected domestic single-phase slab for low-consumption households.',
        isActive: true,
      },
      {
        id: 'res_standard_200',
        category: 'Residential',
        tierName: 'Residential Standard Domestic (101–200 kWh)',
        minUnits: 101,
        maxUnits: 200,
        perUnitRate: 22.95,
        fixedCharge: 200,
        taxPercentage: 14,
        currency: 'PKR',
        description: 'Regular household consumption slab across Punjab/MEPCO feeders.',
        isActive: true,
      },
      {
        id: 'res_mid_300',
        category: 'Residential',
        tierName: 'Residential Mid-Tier Domestic (201–300 kWh)',
        minUnits: 201,
        maxUnits: 300,
        perUnitRate: 34.26,
        fixedCharge: 250,
        taxPercentage: 18,
        currency: 'PKR',
        description: 'Mid-tier domestic cooling and appliance usage schedule.',
        isActive: true,
      },
      {
        id: 'res_high_700',
        category: 'Residential',
        tierName: 'Residential High-Usage / Peak (301+ kWh)',
        minUnits: 301,
        maxUnits: 5000,
        perUnitRate: 47.2,
        fixedCharge: 500,
        taxPercentage: 18,
        currency: 'PKR',
        description: 'High domestic load with multiple air-conditioning units.',
        isActive: true,
      },
      {
        id: 'com_small_500',
        category: 'Commercial',
        tierName: 'Commercial A2 Single-Phase (0–500 kWh)',
        minUnits: 0,
        maxUnits: 500,
        perUnitRate: 46.5,
        fixedCharge: 1000,
        taxPercentage: 18,
        currency: 'PKR',
        description: 'Retail shops, offices, and small commercial feeders.',
        isActive: true,
      },
      {
        id: 'com_standard_2000',
        category: 'Commercial',
        tierName: 'Commercial Three-Phase Standard (501–2000 kWh)',
        minUnits: 501,
        maxUnits: 2000,
        perUnitRate: 58.9,
        fixedCharge: 2000,
        taxPercentage: 18,
        currency: 'PKR',
        description: 'Clinics, showrooms, and mid-size commercial establishments.',
        isActive: true,
      },
      {
        id: 'com_heavy_2001',
        category: 'Commercial',
        tierName: 'Commercial Peak / Heavy Load (2001+ kWh)',
        minUnits: 2001,
        maxUnits: 50000,
        perUnitRate: 66.4,
        fixedCharge: 3500,
        taxPercentage: 20,
        currency: 'PKR',
        description: 'Plazas, cold storages, and peak-hour commercial operations.',
        isActive: true,
      },
    ];

    starterRates.forEach((r) => {
      batch.set(doc(db, 'electricity_rates', r.id), {
        ...r,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const starterTips: Array<Omit<EnergySavingTip, 'createdAt' | 'updatedAt'>> = [
      {
        id: 'tip_inverter_ac_26',
        title: 'Run Inverter ACs at 26°C During Peak Evening Hours',
        category: 'Residential',
        impactLevel: 'High',
        estimatedSavingsPct: 22,
        description:
          'Setting inverter air conditioners to 26°C instead of 18°C between 6:00 PM and 10:00 PM lowers compressor draw and keeps households below higher PKR slab jumps.',
        isActive: true,
      },
      {
        id: 'tip_solar_daytime_shift',
        title: 'Shift Ironing & Water Pumping Outside Peak Tariff Windows',
        category: 'Residential',
        impactLevel: 'Medium',
        estimatedSavingsPct: 14,
        description:
          'Operate water motors, washing machines, and electric irons during off-peak morning hours to minimize TOU peak charges on three-phase domestic meters.',
        isActive: true,
      },
      {
        id: 'tip_commercial_pf',
        title: 'Maintain Power Factor Above 0.95 with Capacitor Banks',
        category: 'Commercial',
        impactLevel: 'High',
        estimatedSavingsPct: 18,
        description:
          'Commercial three-phase installations can eliminate low-power-factor penalties by servicing automatic capacitor banks quarterly.',
        isActive: true,
      },
      {
        id: 'tip_led_retrofit',
        title: 'Upgrade Retail & Office Fixtures to High-Lumen LED Tubes',
        category: 'All',
        impactLevel: 'Medium',
        estimatedSavingsPct: 15,
        description:
          'Replacing older fluorescent fixtures and magnetic ballasts with LED panels reduces lighting load by up to 50% while lowering indoor heat.',
        isActive: true,
      },
    ];

    starterTips.forEach((t) => {
      batch.set(doc(db, 'energy_saving_tips', t.id), {
        ...t,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.set(doc(db, 'system_settings', 'global'), {
      ...DEFAULT_SYSTEM_SETTINGS,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', 'notif_welcome_pkr'), {
      id: 'notif_welcome_pkr',
      targetUserId: 'ALL',
      title: 'PKR Tariff Catalog & Sahiwal Feeder Support Active',
      message:
        'Updated Residential and Commercial PKR tariff guidelines are live. Use the Electricity Calculator to test custom suggested rates and save printable bill slips.',
      type: 'info',
      isRead: false,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    await logActivity({
      actorUid: adminUid,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      action: 'INITIALIZE_PKR_CATALOG',
      targetCollection: 'electricity_rates',
      targetId: 'starter_pack',
      details: 'Initialized Residential & Commercial PKR rates, tips, and global settings.',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'electricity_rates');
  }
}
