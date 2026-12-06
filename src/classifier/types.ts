import { RequestType, WorkType } from '../shared/types';

/**
 * The contract between the intake agent and the classifier. The agent always
 * sends this same list of fields. It fills the ones it finds in the message
 * and leaves the rest as null. It never fills a field with a guess, and it
 * does not know which fields are required: that is decided here.
 */
export interface ExtractedFields {
  requestType: RequestType | null;
  counterparty: string | null;
  counterpartyCountry: string | null;
  counterpartyLegalAddress: string | null;
  amountUsd: number | null;
  subject: string | null;
  neededBy: string | null;
  /** True only when the message says so. Null means it was not mentioned. */
  counterpartySentOwnTemplate: boolean | null;
  /** True only when the message says so. Null means it was not mentioned. */
  clauseChangesRequested: boolean | null;
}

export const FIELD = {
  REQUEST_TYPE: 'requestType',
  COUNTERPARTY: 'counterparty',
  COUNTERPARTY_COUNTRY: 'counterpartyCountry',
  COUNTERPARTY_LEGAL_ADDRESS: 'counterpartyLegalAddress',
  AMOUNT_USD: 'amountUsd',
  SUBJECT: 'subject',
  NEEDED_BY: 'neededBy',
  ATTACHED_DOCUMENT: 'attachedDocument',
} as const;

export type Field = (typeof FIELD)[keyof typeof FIELD];

export const OUTCOME = {
  /** Something the requester can answer is missing. Nobody works on it yet. */
  MISSING_INFO: 'missing_info',
  STANDARD: 'standard',
  NON_STANDARD: 'non_standard',
  /** No rule can settle it, so a Legal member decides. */
  NEEDS_LEGAL_DECISION: 'needs_legal_decision',
} as const;

export type Outcome = (typeof OUTCOME)[keyof typeof OUTCOME];

export const REASON = {
  DOES_NOT_FIT_A_TEMPLATE: 'does_not_fit_a_template',
  NO_TEMPLATE_FOR_TYPE: 'no_template_for_type',
  AMOUNT_OVER_LIMIT: 'amount_over_limit',
  FOREIGN_COUNTERPARTY: 'foreign_counterparty',
  COUNTERPARTY_OWN_TEMPLATE: 'counterparty_own_template',
  CLAUSE_CHANGES_REQUESTED: 'clause_changes_requested',
} as const;

export type Reason = (typeof REASON)[keyof typeof REASON];

export interface Classification {
  outcome: Outcome;
  missingFields: Field[];
  /** Rule codes only. They can go to the audit log without exposing content. */
  reasons: Reason[];
  /** Which kind of Legal work the request needs. Null while info is missing. */
  workType: WorkType | null;
}
