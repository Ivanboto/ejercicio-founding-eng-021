import { ContentStore, RequestRegistry } from '../src/shared/stores';
import { RequestRecord, STAGE } from '../src/shared/types';

const newRequest: Omit<RequestRecord, 'id'> = {
  stage: STAGE.IN_PROGRESS,
  requesterId: 'laura',
  assigneeId: 'ana',
  dueDate: '2026-12-20',
  missingInfo: [],
  contentViewerIds: [],
};

describe('RequestRegistry', () => {
  it('creates a request with a new id and finds it afterwards', () => {
    const registry = new RequestRegistry();

    const created = registry.create(newRequest);

    expect(created.id).toBe('REQ-1003');
    expect(registry.findById(created.id)).toEqual({ id: 'REQ-1003', ...newRequest });
  });

  it('gives each new request a different id', () => {
    const registry = new RequestRegistry();

    const first = registry.create(newRequest);
    const second = registry.create(newRequest);

    expect(second.id).not.toBe(first.id);
  });

  it('updates the stage of an existing request', () => {
    const registry = new RequestRegistry();
    const created = registry.create(newRequest);

    registry.update(created.id, { stage: STAGE.PENDING_LEGAL_DECISION });

    expect(registry.findById(created.id)?.stage).toBe(STAGE.PENDING_LEGAL_DECISION);
  });

  it('fails when updating a request that does not exist', () => {
    const registry = new RequestRegistry();

    expect(() => registry.update('REQ-9999', { stage: STAGE.COMPLETED })).toThrow();
  });

  it('leaves completed requests out of the open ones', () => {
    const registry = new RequestRegistry();
    const created = registry.create(newRequest);

    registry.update(created.id, { stage: STAGE.COMPLETED });

    expect(registry.findOpen().map((request) => request.id)).not.toContain(created.id);
  });

  it('does not share what it writes with another registry', () => {
    const first = new RequestRegistry();
    const second = new RequestRegistry();

    const created = first.create(newRequest);

    expect(second.findById(created.id)).toBeUndefined();
  });
});

describe('ContentStore', () => {
  it('saves the content of a request and finds it afterwards', () => {
    const contents = new ContentStore();
    const content = {
      requestId: 'REQ-1003',
      counterparty: 'Initech S.R.L.',
      originalMessage: 'Necesito un acuerdo de confidencialidad con Initech.',
      documents: [],
    };

    contents.save(content);

    expect(contents.findByRequestId('REQ-1003')).toEqual(content);
  });

  it('replaces the content when the request already has one', () => {
    const contents = new ContentStore();
    const stored = contents.findByRequestId('REQ-1001');
    if (!stored) {
      throw new Error('No fictional content for REQ-1001');
    }

    contents.save({ ...stored, documents: [...stored.documents, 'nda-acme-v2.docx'] });

    expect(contents.findByRequestId('REQ-1001')?.documents).toHaveLength(2);
  });
});
