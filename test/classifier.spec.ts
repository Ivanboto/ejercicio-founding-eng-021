import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ExtractedFields, FIELD, OUTCOME, REASON } from '../src/classifier/types';
import { USER_EMAIL_HEADER } from '../src/permissions/identity.guard';
import { AUDIT_ACTION, AuditLog } from '../src/shared/audit-log';
import { Outbox } from '../src/shared/outbox';
import { ContentStore, RequestRegistry } from '../src/shared/stores';
import { CHANNEL, REQUEST_TYPE, STAGE, WORK_TYPE } from '../src/shared/types';

const LAURA = 'laura.gomez@empresa.example';
const MARTIN = 'martin.ruiz@empresa.example';

const COUNTERPARTY = 'Initech S.R.L.';
const MESSAGE = 'Hola, necesito un acuerdo de confidencialidad con Initech para empezar a trabajar.';

const emptyFields: ExtractedFields = {
  requestType: null,
  counterparty: null,
  counterpartyCountry: null,
  counterpartyLegalAddress: null,
  amountUsd: null,
  subject: null,
  neededBy: null,
  counterpartySentOwnTemplate: null,
  clauseChangesRequested: null,
};

const completeNda: ExtractedFields = {
  ...emptyFields,
  requestType: REQUEST_TYPE.NDA,
  counterparty: COUNTERPARTY,
  counterpartyCountry: 'Argentina',
  counterpartyLegalAddress: 'Av. Santa Fe 900, CABA',
  neededBy: '2026-12-21',
};

const completeSupplierContract: ExtractedFields = {
  ...emptyFields,
  requestType: REQUEST_TYPE.SUPPLIER_CONTRACT,
  counterparty: COUNTERPARTY,
  counterpartyCountry: 'Argentina',
  amountUsd: 12_000,
  subject: 'Servicio de limpieza de oficinas',
  neededBy: '2026-12-21',
};

describe('POST /classifier/messages', () => {
  let app: INestApplication;
  let audit: AuditLog;
  let contents: ContentStore;
  let outbox: Outbox;
  let registry: RequestRegistry;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    // The audit log also writes to the console. Tests keep it quiet.
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    audit = app.get(AuditLog);
    contents = app.get(ContentStore);
    outbox = app.get(Outbox);
    registry = app.get(RequestRegistry);
  });

  afterEach(async () => {
    await app.close();
  });

  const send = (fields: ExtractedFields, overrides: Record<string, unknown> = {}) =>
    request(app.getHttpServer())
      .post('/classifier/messages')
      .send({ channel: CHANNEL.MAILBOX, senderEmail: LAURA, message: MESSAGE, fields, ...overrides });

  const getStatus = (requestId: string, email: string) =>
    request(app.getHttpServer()).get(`/requests/${requestId}/status`).set(USER_EMAIL_HEADER, email);

  describe('a standard request', () => {
    it('is registered and assigned to the templates member with the fewest open requests', async () => {
      const response = await send(completeNda);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        requestId: 'REQ-1003',
        outcome: OUTCOME.STANDARD,
        stage: STAGE.IN_PROGRESS,
        reasons: [],
        missingFields: [],
        workType: WORK_TYPE.TEMPLATES,
        // Ana already has an open request, so it goes to Diego.
        assignee: 'Diego Castro',
        possibleDuplicateOf: null,
      });
    });

    it('answers the requester through the channel they used, with the id, the assignee and the due date', async () => {
      const response = await send(completeNda, { channel: CHANNEL.BOT });

      expect(response.body.reply).toEqual({
        channel: CHANNEL.BOT,
        to: LAURA,
        text: [
          'Tu pedido quedó registrado con el número REQ-1003.',
          'Lo tiene Diego Castro.',
          'Fecha límite: 2026-12-21.',
        ].join('\n'),
      });
      // The confirmation is sent, not only returned to the caller.
      expect(outbox.all()).toEqual([response.body.reply]);
    });
  });

  describe('a request with missing information', () => {
    const incomplete = { ...completeNda, counterpartyLegalAddress: null, neededBy: null };

    it('is registered anyway, without an assignee, and lists what is missing', async () => {
      const response = await send(incomplete);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        requestId: 'REQ-1003',
        outcome: OUTCOME.MISSING_INFO,
        stage: STAGE.PENDING_INFO,
        missingFields: [FIELD.COUNTERPARTY_LEGAL_ADDRESS, FIELD.NEEDED_BY],
        workType: null,
        assignee: null,
      });
    });

    it('asks the requester for the missing fields', async () => {
      const response = await send(incomplete);

      expect(response.body.reply.text).toBe(
        [
          'Tu pedido quedó registrado con el número REQ-1003.',
          'Para poder empezar necesitamos estos datos:',
          '- Domicilio legal de la contraparte',
          '- Fecha en que se necesita',
          'Respondé este mensaje con esa información.',
        ].join('\n'),
      );
    });
  });

  describe('a non-standard request', () => {
    it('goes to review when the amount is over the limit', async () => {
      const response = await send({ ...completeSupplierContract, amountUsd: 80_000 });

      expect(response.body).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        stage: STAGE.IN_REVIEW,
        reasons: [REASON.AMOUNT_OVER_LIMIT],
        workType: WORK_TYPE.REVIEW,
        assignee: 'Pedro Sosa',
      });
    });

    it('goes to drafting from scratch when it fits no model', async () => {
      const response = await send({
        ...emptyFields,
        requestType: REQUEST_TYPE.OTHER,
        counterparty: COUNTERPARTY,
        subject: 'Acuerdo de desarrollo conjunto',
        neededBy: '2027-01-15',
      });

      expect(response.body).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        stage: STAGE.IN_PROGRESS,
        reasons: [REASON.DOES_NOT_FIT_A_TEMPLATE],
        workType: WORK_TYPE.DRAFTING,
        assignee: 'Sofía Díaz',
      });
    });
  });

  describe('a request no rule can decide', () => {
    it('waits for the decision of a Legal member who reviews complex cases', async () => {
      const response = await send({ ...completeNda, clauseChangesRequested: true });

      expect(response.body).toMatchObject({
        outcome: OUTCOME.NEEDS_LEGAL_DECISION,
        stage: STAGE.PENDING_LEGAL_DECISION,
        reasons: [REASON.CLAUSE_CHANGES_REQUESTED],
        assignee: 'Pedro Sosa',
      });
      expect(response.body.reply.text).toContain('Legales lo va a revisar antes de avanzar.');
    });
  });

  describe('a possible duplicate', () => {
    // REQ-1001 is an open NDA that Laura requested with this same counterparty.
    const sameAsOpenRequest = { ...completeNda, counterparty: 'Acme S.A.' };

    it('is registered as a new request and waits for a Legal member to decide', async () => {
      const response = await send(sameAsOpenRequest);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        requestId: 'REQ-1003',
        outcome: OUTCOME.STANDARD,
        stage: STAGE.PENDING_LEGAL_DECISION,
        possibleDuplicateOf: 'REQ-1001',
      });
      expect(registry.findById('REQ-1001')).toBeDefined();
      expect(registry.findById('REQ-1003')).toBeDefined();
    });

    it('is not flagged when another person makes the same request', async () => {
      const response = await send(sameAsOpenRequest, { senderEmail: MARTIN });

      expect(response.body.possibleDuplicateOf).toBeNull();
    });
  });

  describe('privacy', () => {
    it('keeps the counterparty and the message out of the registry and in the content store', async () => {
      const response = await send(completeNda, { attachments: ['borrador.docx'] });
      const requestId: string = response.body.requestId;

      const registered = JSON.stringify(registry.findById(requestId));
      expect(registered).not.toContain(COUNTERPARTY);
      expect(registered).not.toContain(MESSAGE);

      expect(contents.findByRequestId(requestId)).toEqual({
        requestId,
        fields: completeNda,
        messages: [MESSAGE],
        documents: ['borrador.docx'],
      });
    });

    it('does not name the counterparty in the reply to the requester', async () => {
      const response = await send(completeNda);

      expect(response.body.reply.text).not.toContain(COUNTERPARTY);
      expect(response.body.reply.text).not.toContain('Initech');
    });

    it('records who made the request and the rule codes, without any content', async () => {
      await send({ ...completeSupplierContract, amountUsd: 80_000 });

      const entries = audit.all();
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({
        userId: 'laura',
        action: AUDIT_ACTION.REQUEST_CREATED,
        requestId: 'REQ-1003',
        outcome: OUTCOME.NON_STANDARD,
        codes: [REASON.AMOUNT_OVER_LIMIT],
      });

      const raw = JSON.stringify(entries);
      expect(raw).not.toContain(COUNTERPARTY);
      expect(raw).not.toContain(MESSAGE);
    });
  });

  describe('together with the permissions API', () => {
    it('lets the requester see the status of the new request, and nobody unrelated', async () => {
      const created = await send({ ...completeNda, neededBy: null });
      const requestId: string = created.body.requestId;

      const asRequester = await getStatus(requestId, LAURA);
      const asUnrelated = await getStatus(requestId, MARTIN);

      expect(asRequester.status).toBe(200);
      expect(asRequester.body).toEqual({
        id: requestId,
        stage: STAGE.PENDING_INFO,
        assignee: 'Sin asignar',
        dueDate: null,
        missingInfo: ['Fecha en que se necesita'],
      });
      expect(asUnrelated.status).toBe(404);
    });
  });

  describe('invalid input', () => {
    it('does not create a request when the sender is not a known employee', async () => {
      const response = await send(completeNda, { senderEmail: 'alguien@otra-empresa.example' });

      expect(response.status).toBe(422);
      expect(registry.findById('REQ-1003')).toBeUndefined();
      expect(audit.all()).toHaveLength(0);
    });

    it('rejects a body that does not follow the contract with the agent', async () => {
      const unknownChannel = await send(completeNda, { channel: 'fax' });
      const unknownType = await send(completeNda, {
        fields: { ...completeNda, requestType: 'lease' },
      });
      const withoutFields = await request(app.getHttpServer())
        .post('/classifier/messages')
        .send({ channel: CHANNEL.MAILBOX, senderEmail: LAURA, message: MESSAGE });

      expect(unknownChannel.status).toBe(400);
      expect(unknownType.status).toBe(400);
      expect(withoutFields.status).toBe(400);
    });

    it('treats a field the agent left out as not found', async () => {
      const response = await send(emptyFields, {
        fields: { requestType: REQUEST_TYPE.NDA, counterparty: COUNTERPARTY },
      });

      expect(response.body.outcome).toBe(OUTCOME.MISSING_INFO);
      expect(response.body.missingFields).toEqual([
        FIELD.COUNTERPARTY_COUNTRY,
        FIELD.COUNTERPARTY_LEGAL_ADDRESS,
        FIELD.NEEDED_BY,
      ]);
    });
  });
});
