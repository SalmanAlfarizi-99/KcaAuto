# KCA Studio Security Specification

## 1. Data Invariants
1. Every manufacturing line document (`/users/{userId}/lines/{lineId}`) strictly belongs to the authenticated user matching both path `{userId}` and `data.ownerId`.
2. Users cannot read, list, create, update, or delete another user's profile or manufacturing line documents.
3. No PII (`email`, `phone`, `address`) is stored in Firestore collections; authentication email remains in the Firebase Auth token only.
4. Timestamps (`createdAt`, `updatedAt`) MUST match `request.time` on creation, and `createdAt` + `ownerId` are strictly immutable on update.
5. All string fields and document IDs have explicit size bounds and regex validation to prevent ID poisoning and resource exhaustion.
6. All writes require verified authenticated users (`request.auth != null && request.auth.token.email_verified == true`).

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated read/write**: Request without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-tenant read**: User A reading `/users/userB/lines/line-1` -> `PERMISSION_DENIED`.
4. **Cross-tenant list**: User A querying `/users/userB/lines` -> `PERMISSION_DENIED`.
5. **Identity spoofing on create**: User A writing `ownerId: "userB"` inside `/users/userA/lines/line-1` -> `PERMISSION_DENIED`.
6. **Shadow/ghost field on create**: Adding `isAdmin: true` or `role: "superadmin"` -> `PERMISSION_DENIED` via `hasOnly()`.
7. **ID poisoning**: Document ID containing spaces, slashes, or 200+ characters -> `PERMISSION_DENIED` via `isValidId()`.
8. **String overflow**: `lineName` with 500 characters -> `PERMISSION_DENIED` via `.size() <= 120`.
9. **Immutable ownerId hijack on update**: Modifying `ownerId` from `userA` to `userB` -> `PERMISSION_DENIED`.
10. **Client-spoofed timestamp**: Setting `createdAt` or `updatedAt` to a past/future timestamp instead of `request.time` -> `PERMISSION_DENIED`.
11. **Value poisoning on update**: Changing `schemaVersion` from int to string/boolean -> `PERMISSION_DENIED` via `isValidKcaLineRecord()`.
12. **Blanket collection read**: Querying `/users` collection -> `PERMISSION_DENIED`.

## 3. Red Team Audit Results
- Default deny catch-all at top of `match /databases/{database}/documents`.
- Zero `incoming()` / `request.resource` usage in `allow read` or `allow delete`.
- Every `allow update` begins with `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)`.
- Evaluation order strictly follows: Auth -> Static Validation -> Relational Checks.
- All collections declared in `firebase-blueprint.json` have explicit match blocks.
