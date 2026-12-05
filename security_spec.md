# Security Specification — Shluchim Office - Total Elad

## 1. Data Invariants
1. **Guest Read-Only Access**: Unauthenticated visitors may read (`get`/`list`) documents marked `isPublicViewable == true` in `shluchim`, `calls`, `notes`, and `reminders`, and may never create, update, or delete any document.
2. **Unlimited Shluchim Registration**: Any user who creates an account registers their `/shluchim/{uid}` profile matching `request.auth.uid`.
3. **Registered Shaliach Gate**: Every write to `calls`, `notes`, and `reminders` requires an authenticated user who owns an existing `/shluchim/{uid}` profile (or verified Admin).
4. **Identity & Immutability**: Authors cannot spoof another Shaliach's `uid` (`shaliachUid`, `authorUid`, `createdByUid`) on creation, nor mutate `createdAt`, `studentId`, or original author UID on updates.
5. **PII Isolation**: No email addresses, phone numbers, or passwords are stored in any Firestore document.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.
