# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Authorship Integrity**: A `ComplaintReport` cannot be created with `authorUid != request.auth.uid`, nor can `authorUid` or `createdAt` ever be mutated after creation.
2. **Valid Status Initialization**: On create, a `ComplaintReport` must start with `status == 'reported'`, `validationCount == 0`, and `disputeCount == 0` (except during atomic one-time reference seeding guarded by `meta/seed_status`).
3. **Coordinate & Boundary Integrity**: `latitude` must be within `[-90, 90]`, `longitude` within `[-180, 180]`, `tags` bounded to `<= 6` items, and every string constrained by `maxLength`.
4. **Atomic Community Validation**: A `ComplaintValidation` at `/complaints/{complaintId}/validations/{userId}` can only be created when `userId == request.auth.uid`, the parent complaint exists, and the parent complaint's `validationCount` or `disputeCount` is incremented atomically in the same batch (`getAfter()`).
5. **Terminal State Lock**: Once a complaint reaches `status == 'archived'`, only an admin can mutate it; regular users cannot resurrect or alter archived records.
6. **PII Isolation**: No email addresses, phone numbers, or private home addresses are stored in `complaints` or `users/{userId}`.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Create**: `authorUid: "other_user_uid"` when signed in as `user_a`.
2. **Initial Counter Inflation**: Creating a complaint with `validationCount: 999` or `status: "community_verified"`.
3. **Shadow Field Injection**: Creating a complaint with an extra ghost key `{ isOfficial: true }`.
4. **Tag Array Overflow**: Creating a complaint with `tags: ["a","b","c","d","e","f","g"]` (7 items > max 6).
5. **Non-String Tag Element**: Creating a complaint with `tags: [12345]`.
6. **Document ID Poisoning**: Creating `/complaints/${'x'.repeat(200)}` (ID > 128 chars or invalid chars).
7. **Timestamp Forgery**: Creating a complaint with `createdAt: Timestamp(2020-01-01)` != `request.time`.
8. **Coordinate Out-of-Bounds**: `latitude: 125.0` (> 90).
9. **Unauthorized Counter Manipulation**: Updating `validationCount` on `/complaints/{id}` directly without creating a matching `/validations/{uid}` document in the same batch.
10. **Double-Vote Spoofing**: Creating `/complaints/{id}/validations/someone_else` as `user_a`.
11. **Mutating Archived Report**: Attempting to edit `title` or `status` when `existing().status == 'archived'` as a non-admin.
12. **Self-Admin Escalation**: Writing directly to `/admins/{uid}` as a non-admin user.
