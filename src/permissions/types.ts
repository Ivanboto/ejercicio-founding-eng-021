export const ROLE = {
  LEGAL: 'legal',
  EMPLOYEE: 'employee',
} as const;

export type Role = (typeof ROLE)[keyof typeof ROLE];

export interface User {
  id: string;
  email: string;
  name: string;
  area: string;
  role: Role;
}

export const STAGE = {
  PENDING_INFO: 'pending_info',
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

export interface Access {
  status: boolean;
  content: boolean;
}

/** The only fields the status endpoint returns. */
export interface RequestStatusView {
  id: string;
  stage: Stage;
  assignee: string;
  dueDate: string;
  missingInfo: string[];
}
