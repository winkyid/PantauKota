/**
 * Security Rules Specification Verification Matrix
 * Maps each "Dirty Dozen" adversarial payload to expected PERMISSION_DENIED enforcement
 * in firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  targetPath: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  invariant: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01-identity-spoofing',
    targetPath: '/complaints/rep_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'incoming().authorUid == request.auth.uid',
  },
  {
    id: 'DD-02-counter-inflation',
    targetPath: '/complaints/rep_002',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'validationCount == 0 && disputeCount == 0 && status == "reported" (unless admin)',
  },
  {
    id: 'DD-03-shadow-field-injection',
    targetPath: '/complaints/rep_003',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'keys().hasOnly([...allowedKeys])',
  },
  {
    id: 'DD-04-tag-array-overflow',
    targetPath: '/complaints/rep_004',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'tags is list && tags.size() <= 6',
  },
  {
    id: 'DD-05-tag-type-poisoning',
    targetPath: '/complaints/rep_005',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'tags.size() == 0 || (tags[0] is string && tags[0].size() <= 32)',
  },
  {
    id: 'DD-06-id-poisoning',
    targetPath: '/complaints/invalid$id!with*badchars',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'isValidId(complaintId)',
  },
  {
    id: 'DD-07-timestamp-forgery',
    targetPath: '/complaints/rep_007',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'createdAt == request.time && updatedAt == request.time',
  },
  {
    id: 'DD-08-coordinate-out-of-bounds',
    targetPath: '/complaints/rep_008',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180',
  },
  {
    id: 'DD-09-orphan-counter-mutation',
    targetPath: '/complaints/rep_009',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    invariant: 'existsAfter(/complaints/{id}/validations/{uid}) required for counter increment',
  },
  {
    id: 'DD-10-vote-uid-spoofing',
    targetPath: '/complaints/rep_001/validations/other_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'userId == request.auth.uid && incoming().userId == request.auth.uid',
  },
  {
    id: 'DD-11-archived-state-mutation',
    targetPath: '/complaints/rep_archived',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    invariant: 'existing().status != "archived" || isAdmin()',
  },
  {
    id: 'DD-12-self-admin-escalation',
    targetPath: '/admins/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'allow read, write: if false on /admins',
  },
];
