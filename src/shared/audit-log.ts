import { Injectable, Logger } from '@nestjs/common';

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
 * codes, so the content of a contract cannot end up in this log. Each entry
 * is also written to the console, with the same fields and nothing else.
 */
@Injectable()
export class AuditLog {
  private readonly entries: AuditEntry[] = [];
  private readonly logger = new Logger(AuditLog.name);

  record(entry: Omit<AuditEntry, 'at' | 'codes'> & { codes?: readonly string[] }): void {
    const recorded: AuditEntry = { at: new Date().toISOString(), codes: [], ...entry };
    this.entries.push(recorded);
    this.logger.log(formatEntry(recorded));
  }

  all(): readonly AuditEntry[] {
    return this.entries;
  }
}

function formatEntry(entry: AuditEntry): string {
  const parts = [
    `user=${entry.userId}`,
    `action=${entry.action}`,
    `request=${entry.requestId}`,
    `outcome=${entry.outcome}`,
  ];
  if (entry.codes.length > 0) {
    parts.push(`codes=${entry.codes.join(',')}`);
  }
  return parts.join(' ');
}
