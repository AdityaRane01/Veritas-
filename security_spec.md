# Veritas Truth Lab — Firestore Security Spec (Phase 0 TDD)

## Data Invariants
1. **Default Deny**: All unmatched paths are denied read and write.
2. **Owner Isolation**: Users can only read, list, create, update, or delete documents under `/users/{userId}` where `request.auth.uid == userId`, `request.auth.token.email_verified == true`, and `ownerId == request.auth.uid`.
3. **No PII Stored**: `UserProfile` stores only non-PII progress fields (`displayName`, `reportTitle`, `xp`, `streak`, `bestStreak`). No email, phone, or address fields are permitted.
4. **Master Gate**: Subcollection writes (`/history/{entryId}`, `/audits/{auditId}`) require the parent `/users/{userId}` document to exist and belong to `request.auth.uid`.
5. **Immutable Identity & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Schema & Bounds**: Exact key allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), valid enums, bounded integers, and bounded `.size()` on every string.
7. **Path Variable Hardening**: Single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## Dirty Dozen Attack Payloads (All MUST Return PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/alice`
2. **Cross-user read** by Bob on `/users/alice`
3. **Cross-user write** by Bob creating `/users/alice/history/h1`
4. **Unverified email write** (`email_verified: false`) creating `/users/alice`
5. **Identity spoofing** by Alice setting `ownerId: "bob"` inside `/users/alice`
6. **Shadow field injection** by Alice adding `isAdmin: true` to `/users/alice`
7. **PII injection** by Alice adding `email: "a@b.com"` to `/users/alice`
8. **ID poisoning** creating `/users/alice/history/${'x'.repeat(200)}`
9. **Value poisoning** updating `xp: -99999` or `verdict: "Definitely True"`
10. **Client-forged timestamp** setting `createdAt` to a past timestamp instead of `request.time`
11. **Orphaned subcollection write** creating `/users/alice/history/h1` when `/users/alice` does not exist
12. **Mutating immutable field** updating `ownerId` or `createdAt` on `/users/alice`
