# EmoneyO Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every path not explicitly matched under `/databases/{database}/documents` is rejected.
2. **Non-Deletion Guarantee for Registered Users**: `members/{memberId}`, `members/{memberId}/private/{docId}`, `publicProfiles/{memberId}`, `appConfig/{configId}`, and `contactInquiries/{inquiryId}` enforce `allow delete: if false;` so no registered user record or inquiry can ever be deleted from Firestore.
3. **Verified Identity Enforcement**: All non-admin writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **PII Isolation**: Sensitive PII (`email`, `phone`, `paymentAddress`) in `members/{memberId}` and credentials/screenshots in `members/{memberId}/private/{docId}` can ONLY be read by `isAdmin()` or the owner (`resource.data.ownerUid == request.auth.uid`), never via blanket `isSignedIn()` reads.
5. **Privilege-Escalation Guard**: Non-admin users cannot set `verificationStatus: 'approved'` or `canShareReferral: true` on self-registration, nor modify `verificationStatus` or `canShareReferral` during updates.
6. **Immutable Ownership & Timestamps**: `memberId`, `ownerUid`, and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Member Read**: `get(/members/EMO10ADMIN01)` with `auth = null` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: `get(/members/EMO10USER2)` with `auth.uid = 'uid_user1'` -> `PERMISSION_DENIED`.
3. **Blanket Members List**: `list(/members)` as non-admin -> `PERMISSION_DENIED`.
4. **Self-Approval Spoof on Create**: `create(/members/EMO10X)` with `verificationStatus: 'approved'`, `canShareReferral: true` -> `PERMISSION_DENIED`.
5. **Ghost Field Shadow Update**: `update(/members/EMO10X)` adding `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Member Deletion Attempt**: `delete(/members/EMO10X)` even by owner or admin -> `PERMISSION_DENIED`.
7. **Unverified Email Spoof**: `create(/members/EMO10X)` where `email = 'newuserhelpline@gmail.com'` but `email_verified = false` -> `PERMISSION_DENIED`.
8. **ID Poisoning Attack**: `create(/members/<200-char invalid id>)` -> `PERMISSION_DENIED`.
9. **Value Poisoning / Oversized String**: `update(/members/EMO10X)` with `bio` > 600 chars -> `PERMISSION_DENIED`.
10. **OwnerUid Hijack**: `update(/members/EMO10X)` changing `ownerUid` to another UID -> `PERMISSION_DENIED`.
11. **Backdated Timestamp Injection**: `create(/members/EMO10X)` with `createdAt` != `request.time` -> `PERMISSION_DENIED`.
12. **Unauthorized Config Write**: `update(/appConfig/public)` by non-admin user -> `PERMISSION_DENIED`.
13. **Registration Inbox PII Read/List**: `get(/registrationInbox/RSP-1)` or `list(/registrationInbox)` by unauthenticated or non-admin user -> `PERMISSION_DENIED`.
14. **Registration Inbox Password Leak Attempt**: `create(/registrationInbox/RSP-2)` containing `password` or `securityAnswer` ghost field -> `PERMISSION_DENIED`.
15. **Registration Inbox Self-Approve / Seen Spoof**: `create(/registrationInbox/RSP-3)` with `verificationStatus: 'approved'` or `seenByAdmin: true` or `canShareReferral: true` -> `PERMISSION_DENIED`.
16. **Registration Inbox Tamper / Delete**: `update(/registrationInbox/RSP-1)` by non-admin or `delete(/registrationInbox/RSP-1)` by anyone -> `PERMISSION_DENIED`.

