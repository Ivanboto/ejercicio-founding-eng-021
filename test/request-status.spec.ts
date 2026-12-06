import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AUDIT_ACTION, AUDIT_OUTCOME, AuditLog } from '../src/shared/audit-log';
import { USER_EMAIL_HEADER } from '../src/permissions/identity.guard';
import { ContentStore } from '../src/shared/stores';
import { RequestContent, STAGE } from '../src/shared/types';

const EXISTING_REQUEST = 'REQ-1001'; // requested by laura, assigned to ana
const MISSING_REQUEST = 'REQ-9999';

const LAURA = 'laura.gomez@empresa.example';
const MARTIN = 'martin.ruiz@empresa.example';
const ANA = 'ana.perez@empresa.example';
const PEDRO = 'pedro.sosa@empresa.example';
const UNKNOWN_EMAIL = 'nobody@empresa.example';

describe('GET /requests/:id/status', () => {
  let app: INestApplication;
  let audit: AuditLog;
  let contents: ContentStore;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    // The audit log also writes to the console. Tests keep it quiet.
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    audit = app.get(AuditLog);
    contents = app.get(ContentStore);
  });

  afterEach(async () => {
    await app.close();
  });

  const contentOf = (requestId: string): RequestContent => {
    const content = contents.findByRequestId(requestId);
    if (!content) {
      throw new Error(`No fictional content for ${requestId}`);
    }
    return content;
  };

  const counterpartyOf = (requestId: string): string => {
    const counterparty = contentOf(requestId).fields.counterparty;
    if (!counterparty) {
      throw new Error(`No fictional counterparty for ${requestId}`);
    }
    return counterparty;
  };

  const getStatus = (requestId: string, email?: string) => {
    const call = request(app.getHttpServer()).get(`/requests/${requestId}/status`);
    return email ? call.set(USER_EMAIL_HEADER, email) : call;
  };

  it('returns only the status to the person who made the request', async () => {
    const response = await getStatus(EXISTING_REQUEST, LAURA);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: 'REQ-1001',
      stage: STAGE.IN_PROGRESS,
      assignee: 'Ana Pérez',
      dueDate: '2026-12-14',
      missingInfo: [],
    });

    const content = contentOf(EXISTING_REQUEST);
    const raw = JSON.stringify(response.body);
    expect(raw).not.toContain(counterpartyOf(EXISTING_REQUEST));
    for (const message of content.messages) {
      expect(raw).not.toContain(message);
    }
    for (const document of content.documents) {
      expect(raw).not.toContain(document);
    }
  });

  it('returns the status to the Legal member who has the request assigned', async () => {
    const response = await getStatus(EXISTING_REQUEST, ANA);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: EXISTING_REQUEST, stage: STAGE.IN_PROGRESS });
  });

  it('returns the status, and no content, to a Legal member without the request assigned', async () => {
    const response = await getStatus(EXISTING_REQUEST, PEDRO);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: EXISTING_REQUEST, stage: STAGE.IN_PROGRESS });
    expect(JSON.stringify(response.body)).not.toContain(counterpartyOf(EXISTING_REQUEST));
  });

  it('does not reveal the status, the content or the existence of a request to an unauthorized user', async () => {
    const unauthorized = await getStatus(EXISTING_REQUEST, MARTIN);
    const nonexistent = await getStatus(MISSING_REQUEST, MARTIN);

    expect(unauthorized.status).toBe(404);
    expect(unauthorized.body).toEqual(nonexistent.body);
    expect(unauthorized.status).toBe(nonexistent.status);

    const raw = JSON.stringify(unauthorized.body);
    expect(raw).not.toContain(STAGE.IN_PROGRESS);
    expect(raw).not.toContain('Ana');
    expect(raw).not.toContain(counterpartyOf(EXISTING_REQUEST));
  });

  it('does not let a requester see the status of a request made by someone else', async () => {
    const response = await getStatus('REQ-1002', LAURA);

    expect(response.status).toBe(404);
  });

  it('rejects a call without a known identity', async () => {
    const anonymous = await getStatus(EXISTING_REQUEST);
    const unknownUser = await getStatus(EXISTING_REQUEST, UNKNOWN_EMAIL);

    expect(anonymous.status).toBe(401);
    expect(unknownUser.status).toBe(401);
  });

  it('records who asked, for which request and the outcome, without any content', async () => {
    await getStatus(EXISTING_REQUEST, LAURA);
    await getStatus(EXISTING_REQUEST, MARTIN);

    const entries = audit.all();
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      userId: 'laura',
      action: AUDIT_ACTION.READ_STATUS,
      requestId: EXISTING_REQUEST,
      outcome: AUDIT_OUTCOME.ALLOWED,
    });
    expect(entries[1]).toMatchObject({
      userId: 'martin',
      action: AUDIT_ACTION.READ_STATUS,
      requestId: EXISTING_REQUEST,
      outcome: AUDIT_OUTCOME.DENIED,
    });
    expect(Number.isNaN(Date.parse(entries[0].at))).toBe(false);

    const raw = JSON.stringify(entries);
    expect(raw).not.toContain(counterpartyOf(EXISTING_REQUEST));
  });
});
