import { REQUEST_TYPE, RequestType, WORK_TYPE } from '../shared/types';
import {
  AMOUNT_LIMIT_USD,
  HOME_COUNTRY,
  REQUIRED_FIELDS,
  TYPES_WITH_APPROVED_TEMPLATE,
} from './legal-rules';
import { Classification, ExtractedFields, FIELD, Field, OUTCOME, REASON, Reason } from './types';

/**
 * Applies the Legal rules to the fields the agent extracted. It is a pure
 * function: the same input always gives the same result.
 */
export function classify(fields: ExtractedFields, attachments: readonly string[]): Classification {
  if (!fields.requestType) {
    return missingInfo([FIELD.REQUEST_TYPE]);
  }

  const missingFields = findMissingFields(fields.requestType, fields, attachments);
  if (missingFields.length > 0) {
    // Nobody treats the request as standard while a field is missing, so
    // asking the requester costs the Legal team nothing.
    return missingInfo(missingFields);
  }

  const reasons = findNonStandardReasons(fields.requestType, fields);

  if (reasons.length > 0) {
    const workType =
      fields.requestType === REQUEST_TYPE.OTHER ? WORK_TYPE.DRAFTING : WORK_TYPE.REVIEW;
    return withClauseChanges(fields, {
      outcome: OUTCOME.NON_STANDARD,
      missingFields: [],
      reasons,
      workType,
    });
  }

  if (fields.clauseChangesRequested) {
    // No rule can tell whether a clause change is important. Treating a
    // request as standard when it was not is the costly mistake, so a Legal
    // member who reviews complex cases decides.
    return {
      outcome: OUTCOME.NEEDS_LEGAL_DECISION,
      missingFields: [],
      reasons: [REASON.CLAUSE_CHANGES_REQUESTED],
      workType: WORK_TYPE.REVIEW,
    };
  }

  return { outcome: OUTCOME.STANDARD, missingFields: [], reasons: [], workType: WORK_TYPE.TEMPLATES };
}

function missingInfo(missingFields: Field[]): Classification {
  return { outcome: OUTCOME.MISSING_INFO, missingFields, reasons: [], workType: null };
}

function findMissingFields(
  requestType: RequestType,
  fields: ExtractedFields,
  attachments: readonly string[],
): Field[] {
  return REQUIRED_FIELDS[requestType].filter((field) => {
    if (field === FIELD.ATTACHED_DOCUMENT) {
      return attachments.length === 0;
    }
    if (field === FIELD.REQUEST_TYPE) {
      return false;
    }
    const value = fields[field];
    return value === null || value === '';
  });
}

function findNonStandardReasons(requestType: RequestType, fields: ExtractedFields): Reason[] {
  const reasons: Reason[] = [];

  if (requestType === REQUEST_TYPE.OTHER) {
    reasons.push(REASON.DOES_NOT_FIT_A_TEMPLATE);
  } else if (!TYPES_WITH_APPROVED_TEMPLATE.includes(requestType)) {
    reasons.push(REASON.NO_TEMPLATE_FOR_TYPE);
  }
  if (fields.amountUsd !== null && fields.amountUsd > AMOUNT_LIMIT_USD) {
    reasons.push(REASON.AMOUNT_OVER_LIMIT);
  }
  if (fields.counterpartyCountry !== null && !isHomeCountry(fields.counterpartyCountry)) {
    reasons.push(REASON.FOREIGN_COUNTERPARTY);
  }
  if (fields.counterpartySentOwnTemplate) {
    reasons.push(REASON.COUNTERPARTY_OWN_TEMPLATE);
  }

  return reasons;
}

function withClauseChanges(fields: ExtractedFields, classification: Classification): Classification {
  if (!fields.clauseChangesRequested) {
    return classification;
  }
  return {
    ...classification,
    reasons: [...classification.reasons, REASON.CLAUSE_CHANGES_REQUESTED],
  };
}

function isHomeCountry(country: string): boolean {
  return country.trim().toLowerCase() === HOME_COUNTRY.toLowerCase();
}
