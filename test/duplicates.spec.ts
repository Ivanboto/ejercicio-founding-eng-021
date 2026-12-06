import { findPossibleDuplicate } from '../src/classifier/duplicates';
import { CHANNEL, REQUEST_TYPE, RequestRecord, STAGE, WORK_TYPE } from '../src/shared/types';

const openRequest: RequestRecord = {
  id: 'REQ-1',
  type: REQUEST_TYPE.NDA,
  stage: STAGE.IN_PROGRESS,
  workType: WORK_TYPE.TEMPLATES,
  requesterId: 'laura',
  channel: CHANNEL.MAILBOX,
  assigneeId: 'ana',
  dueDate: '2026-12-14',
  missingInfo: [],
  possibleDuplicateOf: null,
  contentViewerIds: [],
};

const COUNTERPARTIES: Record<string, string> = { 'REQ-1': 'Acme S.A.' };
const counterpartyOf = (requestId: string): string | null => COUNTERPARTIES[requestId] ?? null;

const sameAsOpenRequest = {
  requesterId: 'laura',
  channel: CHANNEL.MAILBOX,
  type: REQUEST_TYPE.NDA,
  counterparty: 'Acme S.A.',
};

describe('findPossibleDuplicate', () => {
  it('reports an open request with the same requester, type and counterparty', () => {
    expect(findPossibleDuplicate(sameAsOpenRequest, [openRequest], counterpartyOf)).toBe('REQ-1');
  });

  it('ignores case and spaces in the counterparty', () => {
    const candidate = { ...sameAsOpenRequest, counterparty: '  acme  s.a. ' };

    expect(findPossibleDuplicate(candidate, [openRequest], counterpartyOf)).toBe('REQ-1');
  });

  it('does not report a request from another requester', () => {
    const candidate = { ...sameAsOpenRequest, requesterId: 'martin' };

    expect(findPossibleDuplicate(candidate, [openRequest], counterpartyOf)).toBeNull();
  });

  it('does not report a request of another type', () => {
    const candidate = { ...sameAsOpenRequest, type: REQUEST_TYPE.SUPPLIER_CONTRACT };

    expect(findPossibleDuplicate(candidate, [openRequest], counterpartyOf)).toBeNull();
  });

  it('does not report a request with another counterparty', () => {
    const candidate = { ...sameAsOpenRequest, counterparty: 'Globex Corp.' };

    expect(findPossibleDuplicate(candidate, [openRequest], counterpartyOf)).toBeNull();
  });

  it('does not report anything when the type or the counterparty is unknown', () => {
    const withoutType = { ...sameAsOpenRequest, type: null };
    const withoutCounterparty = { ...sameAsOpenRequest, counterparty: null };

    expect(findPossibleDuplicate(withoutType, [openRequest], counterpartyOf)).toBeNull();
    expect(findPossibleDuplicate(withoutCounterparty, [openRequest], counterpartyOf)).toBeNull();
  });
});
