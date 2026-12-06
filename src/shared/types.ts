export const ROLE = {
  LEGAL: 'legal',
  EMPLOYEE: 'employee',
} as const;

export type Role = (typeof ROLE)[keyof typeof ROLE];

/** The three kinds of work the Legal team does. */
export const WORK_TYPE = {
  TEMPLATES: 'templates',
  DRAFTING: 'drafting',
  REVIEW: 'review',
} as const;

export type WorkType = (typeof WORK_TYPE)[keyof typeof WORK_TYPE];

export interface User {
  id: string;
  email: string;
  name: string;
  area: string;
  role: Role;
  /** Only Legal members have one. */
  workType?: WorkType;
}

export const REQUEST_TYPE = {
  NDA: 'nda',
  SUPPLIER_CONTRACT: 'supplier_contract',
  DOCUMENT_REVIEW: 'document_review',
  /** A request that does not fit any existing model. */
  OTHER: 'other',
} as const;

export type RequestType = (typeof REQUEST_TYPE)[keyof typeof REQUEST_TYPE];

/** Where a request came in. Answers and notices go out the same way. */
export const CHANNEL = {
  MAILBOX: 'mailbox',
  BOT: 'bot',
} as const;

export type Channel = (typeof CHANNEL)[keyof typeof CHANNEL];

export const STAGE = {
  PENDING_INFO: 'pending_info',
  PENDING_LEGAL_DECISION: 'pending_legal_decision',
  IN_PROGRESS: 'in_progress',
  IN_REVIEW: 'in_review',
  WAITING_COUNTERPARTY: 'waiting_counterparty',
  COMPLETED: 'completed',
} as const;

export type Stage = (typeof STAGE)[keyof typeof STAGE];

/**
 * The details of a request, as found in the messages about it. A field is
 * null when no message had it. They are content: they name the counterparty
 * and describe the contract.
 */
export interface RequestFields {
  requestType: RequestType | null;
  counterparty: string | null;
  counterpartyCountry: string | null;
  counterpartyLegalAddress: string | null;
  amountUsd: number | null;
  subject: string | null;
  neededBy: string | null;
  /** True only when a message says so. Null means it was not mentioned. */
  counterpartySentOwnTemplate: boolean | null;
  /** True only when a message says so. Null means it was not mentioned. */
  clauseChangesRequested: boolean | null;
}

/**
 * What the request registry stores. It holds the status of a request and who
 * is related to it, never the contract itself.
 */
export interface RequestRecord {
  id: string;
  /** Null until the requester says what kind of request it is. */
  type: RequestType | null;
  stage: Stage;
  /** Which kind of Legal work it needs. Null while information is missing. */
  workType: WorkType | null;
  requesterId: string;
  channel: Channel;
  /** Null while information is missing: nobody works on it yet. */
  assigneeId: string | null;
  dueDate: string | null;
  missingInfo: string[];
  /** Set when an open request looks like the same one. A Legal member decides. */
  possibleDuplicateOf: string | null;
  /** People with an explicit grant to see the content of this request. */
  contentViewerIds: string[];
}

/** What the content store holds. It lives apart from the registry. */
export interface RequestContent {
  requestId: string;
  fields: RequestFields;
  /** Every message about the request, oldest first. */
  messages: string[];
  documents: string[];
}
