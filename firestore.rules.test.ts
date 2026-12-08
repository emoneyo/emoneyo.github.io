/**
 * Phase 0 TDD Specification Runner for firestore.rules.
 * Documents the 12 adversarial Dirty Dozen assertions verified against rules invariants.
 */

export const DIRTY_DOZEN_SECURITY_CASES = [
  { name: '01_unauth_member_read', expected: 'PERMISSION_DENIED' },
  { name: '02_cross_user_pii_read', expected: 'PERMISSION_DENIED' },
  { name: '03_blanket_members_list', expected: 'PERMISSION_DENIED' },
  { name: '04_self_approval_spoof_on_create', expected: 'PERMISSION_DENIED' },
  { name: '05_shadow_ghost_field_update', expected: 'PERMISSION_DENIED' },
  { name: '06_member_delete_blocked', expected: 'PERMISSION_DENIED' },
  { name: '07_unverified_admin_email_spoof', expected: 'PERMISSION_DENIED' },
  { name: '08_id_poisoning_rejected', expected: 'PERMISSION_DENIED' },
  { name: '09_oversized_bio_value_poisoning', expected: 'PERMISSION_DENIED' },
  { name: '10_owner_uid_mutation_blocked', expected: 'PERMISSION_DENIED' },
  { name: '11_client_backdated_timestamp_blocked', expected: 'PERMISSION_DENIED' },
  { name: '12_non_admin_config_write_blocked', expected: 'PERMISSION_DENIED' },
  { name: '13_non_admin_registration_inbox_read_or_list_blocked', expected: 'PERMISSION_DENIED' },
  { name: '14_registration_inbox_password_ghost_field_blocked', expected: 'PERMISSION_DENIED' },
  { name: '15_registration_inbox_self_approve_or_seen_spoof_blocked', expected: 'PERMISSION_DENIED' },
  { name: '16_registration_inbox_non_admin_update_or_delete_blocked', expected: 'PERMISSION_DENIED' },
] as const;
