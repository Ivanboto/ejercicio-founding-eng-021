import { REQUEST_TYPE, RequestType } from '../shared/types';
import { FIELD, Field } from './types';

/**
 * The rules the Legal team defines. They are data, apart from the code that
 * applies them, so Legal can change a rule without touching the classifier
 * or the intake agent. The values here are assumptions to validate with them.
 */

export const REQUIRED_FIELDS: Record<RequestType, readonly Field[]> = {
  [REQUEST_TYPE.NDA]: [
    FIELD.COUNTERPARTY,
    FIELD.COUNTERPARTY_COUNTRY,
    FIELD.COUNTERPARTY_LEGAL_ADDRESS,
    FIELD.NEEDED_BY,
  ],
  [REQUEST_TYPE.SUPPLIER_CONTRACT]: [
    FIELD.COUNTERPARTY,
    FIELD.COUNTERPARTY_COUNTRY,
    FIELD.AMOUNT_USD,
    FIELD.SUBJECT,
    FIELD.NEEDED_BY,
  ],
  [REQUEST_TYPE.DOCUMENT_REVIEW]: [FIELD.COUNTERPARTY, FIELD.NEEDED_BY, FIELD.ATTACHED_DOCUMENT],
  [REQUEST_TYPE.OTHER]: [FIELD.COUNTERPARTY, FIELD.SUBJECT, FIELD.NEEDED_BY],
};

export const TYPES_WITH_APPROVED_TEMPLATE: readonly RequestType[] = [
  REQUEST_TYPE.NDA,
  REQUEST_TYPE.SUPPLIER_CONTRACT,
];

export const AMOUNT_LIMIT_USD = 50_000;

export const HOME_COUNTRY = 'Argentina';
