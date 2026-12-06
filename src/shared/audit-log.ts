import { Injectable } from '@nestjs/common';

export const AUDIT_ACTION = {
  READ_STATUS: 'read_status',
  REQUEST_CREATED: 'request_created',
  INFORMATION_ADDED: 'information_added',
  REQUEST_RECLASSIFIED: 'request_reclassified',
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
  /** A fixed value: allowed or denied for a read, the result for a change. */
  outcome: string;
  /** Identifiers of the rules behind the outcome. Never free text. */
  codes: readonly string[];
}

/**
 * Records who did what and when. An entry only has identifiers and rule
 * codes, so the content of a contract cannot end up in this log.
 */
@Injectable()
export class AuditLog {
  private readonly entries: AuditEntry[] = [];

  record(entry: Omit<AuditEntry, 'at' | 'codes'> & { codes?: readonly string[] }): void {
    this.entries.push({ at: new Date().toISOString(), codes: [], ...entry });
  }

  all(): readonly AuditEntry[] {
    return this.entries;
  }
}
