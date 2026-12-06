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
 * What the request registry stores. It holds the status of a request and who
 * is related to it, never the contract itself.
 */
export interface RequestRecord {
  id: string;
  stage: Stage;
  requesterId: string;
  assigneeId: string;
  dueDate: string;
  missingInfo: string[];
  /** People with an explicit grant to see the content of this request. */
  contentViewerIds: string[];
}

/** What the content store holds. It lives apart from the registry. */
export interface RequestContent {
  requestId: string;
  counterparty: string;
  originalMessage: string;
  documents: string[];
}
