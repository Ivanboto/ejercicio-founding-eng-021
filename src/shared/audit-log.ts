import { Injectable } from '@nestjs/common';

export const AUDIT_ACTION = {
  READ_STATUS: 'read_status',
} as const;

export const AUDIT_OUTCOME = {
  ALLOWED: 'allowed',
  DENIED: 'denied',
} as const;

export interface AuditEntry {
  at: string;
  userId: string;
  action: (typeof AUDIT_ACTION)[keyof typeof AUDIT_ACTION];
  requestId: string;
  outcome: (typeof AUDIT_OUTCOME)[keyof typeof AUDIT_OUTCOME];
}

/**
 * Records who did what and when. An entry only has identifiers, so the
 * content of a contract cannot end up in this log.
 */
@Injectable()
export class AuditLog {
  private readonly entries: AuditEntry[] = [];

  record(entry: Omit<AuditEntry, 'at'>): void {
    this.entries.push({ at: new Date().toISOString(), ...entry });
  }

  all(): readonly AuditEntry[] {
    return this.entries;
  }
}
