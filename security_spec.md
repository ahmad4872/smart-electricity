# Security Specification — Smart Electricity Bill Predictor

## 1. Data Invariants
1. **Default-Deny Baseline**: Every path not explicitly matched is denied for both reads and writes.
2. **Role Isolation**: Normal users cannot set `role: "ADMIN"` on `/users/{uid}`, create `/admins/{uid}`, or elevate privileges. Only the verified primary admin (`rehanarshad2127@gmail.com` with `email_verified == true`) or an active `/admins/{uid}` document grants admin privileges.
3. **PII Isolation**: `/users/{uid}` documents (containing email, phone, address, meterNumber) can only be read by the document owner (`uid == request.auth.uid`) or an Admin.
4. **Private Bill Records**: `/bill_records/{billId}` documents can only be read, listed, created, or deleted by the owning user (`userId == request.auth.uid`) or an Admin. Deactivated users cannot create new bill records.
5. **Immutable Audit Trail**: `/activity_logs/{logId}` is append-only (`create` allowed for authenticated users with `actorUid == request.auth.uid`; `update` and `delete` forbidden for everyone).
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`, and `createdAt` / `uid` / `userId` ownership fields are immutable on update.
7. **Self-Lockout Prevention**: An Admin cannot delete their own `/admins/{uid}` record or deactivate their own account.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Role Self-Escalation**: Non-admin user tries `setDoc('/users/' + uid, { ..., role: 'ADMIN' })`.
2. **Direct Admin Table Injection**: Non-admin user tries `setDoc('/admins/' + uid, { uid, accessLevel: 'SUPER_ADMIN', status: 'active' })`.
3. **Spoofed Admin Email (Unverified)**: Attacker authenticates with `email: 'rehanarshad2127@gmail.com'` and `email_verified: false` and tries to list `/users`.
4. **Cross-User PII Read**: User A tries `getDoc('/users/' + userB_uid)`.
5. **Cross-User Bill Scraping (List)**: User A tries `getDocs(collection(db, 'bill_records'))` without `where('userId', '==', userA_uid)`.
6. **Bill Forgery for Another User**: User A tries `setDoc('/bill_records/bill1', { userId: userB_uid, ... })`.
7. **Shadow Field Injection on User Update**: User A tries `updateDoc('/users/' + userA_uid, { fullName: 'Ali', isVerified: true })`.
8. **Deactivated User Reactivation**: Deactivated User A tries `updateDoc('/users/' + userA_uid, { status: 'active' })`.
9. **Path Variable Poisoning**: Attacker tries `setDoc('/bill_records/' + 'a'.repeat(500), { ... })` or invalid characters in document ID.
10. **Rate Manipulation by Non-Admin**: Normal user tries `setDoc('/electricity_rates/r1', { perUnitRate: 1, ... })`.
11. **Timestamp Forgery**: User tries `setDoc('/bill_records/b1', { ..., createdAt: new Date('2020-01-01') })`.
12. **Audit Log Tampering**: Even an Admin tries `deleteDoc('/activity_logs/log1')` or `updateDoc('/activity_logs/log1', { action: 'tampered' })`.
