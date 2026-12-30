# Security Specification: BLACK FAMQ Recruitment & Admin System

## 1. Data Invariants
1. **Visitor Isolation**: Unauthenticated visitors may ONLY create a new `applications/{applicationId}` document paired atomically with a `submission_locks/{lockKey}` document. They can never `get`, `list`, `update`, or `delete` any application or lock.
2. **Initial State Integrity**: Every newly created application MUST have `status == 'new'`, `adminComment == ''`, `lastUpdatedByUid == ''`, `lastUpdatedByEmail == ''`, and server-enforced timestamps (`createdAt == request.time`, `updatedAt == request.time`, `lastStatusChangeAt == request.time`).
3. **Anti-Duplicate Atomicity**: Creating `applications/{applicationId}` requires `existsAfter(/databases/$(database)/documents/submission_locks/$(incoming().lockKey))`, and creating `submission_locks/{lockKey}` requires `existsAfter(/databases/$(database)/documents/applications/$(incoming().applicationId))` and rejects any `update` (`allow update: if false`).
4. **Tiered RBAC & Email Verification**: All administrative operations require `request.auth != null && request.auth.token.email_verified == true`.
   - `admin`: Can read/list `applications`, `status_history`, `roles`, `settings`, read their own `admins/{email}` doc, update `applications` (`status`, `adminComment`, `updatedAt`, `lastStatusChangeAt`, `lastUpdatedByUid`, `lastUpdatedByEmail`), and create `status_history` entries. Cannot delete applications or manage `admins`/`roles`/`settings`.
   - `super_admin` (including bootstrapped `beseveckirill@gmail.com`): Full administrative privileges, including deleting spam applications + locks, managing `admins`, `roles`, and `settings`.
5. **Immutable Audit Trail**: `status_history` documents cannot be updated or deleted by anyone (append-only audit log), and `createdAt` on `applications` is immutable after creation.
6. **Public Game Leaderboards (Zero PII)**: `drift_records` and `aim_records` contain only display nicknames and gameplay metrics (zero emails, Discord handles, or personal data). Anyone may `get`/`list` or `create` a strictly schema-validated record with `createdAt == request.time`; updates are forbidden (`allow update: if false`), and only verified admins may `delete` spam entries.
7. **Tracked Streamers (Zero PII, Admin-Managed)**: `tracked_streamers` stores only public streaming platform names, validated channel handles (`^[a-zA-Z0-9._-]+$`), display names, optional promo codes, and active status. Anyone (including the backend stream monitor) may `get`/`list`; only verified admins may `create`, `update`, or `delete` entries with strict field and timestamp checks.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Pre-Accepted Application Creation**: Visitor submits `applications/app1` with `status: 'accepted'` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Visitor submits `applications/app1` with extra field `isVerified: true` -> `PERMISSION_DENIED` (`hasOnly` check).
3. **Unpaired Lock Bypass**: Visitor submits `applications/app1` without creating `submission_locks/{lockKey}` in the same batch -> `PERMISSION_DENIED` (`existsAfter` check).
4. **Duplicate Discord Resubmission**: Visitor submits second application with same `lockKey` -> `PERMISSION_DENIED` (`submission_locks` update forbidden).
5. **Visitor Reading Applications**: Unauthenticated or non-admin signed-in user attempts `get` or `list` on `/applications` -> `PERMISSION_DENIED`.
6. **Email Spoofing (`email_verified: false`)**: Attacker signs in with unverified token claiming `beseveckirill@gmail.com` -> `PERMISSION_DENIED`.
7. **Self-Promotion to Super Admin**: Standard `admin` attempts to create/update `admins/{theirEmail}` with `role: 'super_admin'` -> `PERMISSION_DENIED`.
8. **Admin Deleting Spam Application**: Standard `admin` (not `super_admin`) attempts `delete` on `/applications/{id}` -> `PERMISSION_DENIED`.
9. **Immutable Timestamp Tampering**: Client submits `createdAt` in the past/future instead of `serverTimestamp()` -> `PERMISSION_DENIED` (`request.time` check).
10. **Path ID Poisoning**: Client submits 1.5KB string as `{applicationId}` -> `PERMISSION_DENIED` (`isValidId` check).
11. **History Tampering**: Admin attempts to `update` or `delete` an existing `/status_history/{id}` audit record -> `PERMISSION_DENIED`.
12. **Value Poisoning / Oversized Payload**: Client submits 100KB `whyUs` string or negative `hoursInGame` -> `PERMISSION_DENIED` (type & `.size()` bounds).
