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
const COUNTERPARTY_CONTACT = 'contratos@initech.example';

const COUNTERPARTY = 'Initech S.R.L.';
const FIRST_MESSAGE = 'Hola, necesito un acuerdo de confidencialidad con Initech.';
const COUNTERPARTY_MESSAGE = 'Queremos cambiar la cláusula de plazo del acuerdo.';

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

describe('POST /classifier/messages with new information about a request', () => {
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

  const send = (body: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/classifier/messages').send(body);

  const openRequest = async (fields: ExtractedFields, channel: string = CHANNEL.MAILBOX) => {
    const response = await send({ channel, senderEmail: LAURA, message: FIRST_MESSAGE, fields });
    return response.body.requestId as string;
  };

  const addInformation = (
    requestId: string,
    fields: Partial<ExtractedFields>,
    overrides: Record<string, unknown> = {},
  ) =>
    send({
      channel: CHANNEL.MAILBOX,
      senderEmail: LAURA,
      message: 'Va la información que faltaba.',
      requestId,
      fields,
      ...overrides,
    });

  describe('when the requester completes what was missing', () => {
    it('classifies the request and assigns it', async () => {
      const requestId = await openRequest({ ...completeNda, counterpartyLegalAddress: null });

      const response = await addInformation(requestId, {
        counterpartyLegalAddress: 'Av. Santa Fe 900, CABA',
      });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        requestId,
        created: false,
        changed: true,
        outcome: OUTCOME.STANDARD,
        stage: STAGE.IN_PROGRESS,
        missingFields: [],
        workType: WORK_TYPE.TEMPLATES,
        assignee: 'Diego Castro',
      });
      expect(response.body.reply.text).toBe(
        [
          `Tu pedido ${requestId} cambió de estado.`,
          'Lo tiene Diego Castro.',
          'Fecha límite: 2026-12-21.',
        ].join('\n'),
      );
    });

    it('asks again for what is still missing', async () => {
      const requestId = await openRequest({
        ...completeNda,
        counterpartyLegalAddress: null,
        neededBy: null,
      });

      const response = await addInformation(requestId, { neededBy: '2026-12-21' });

      expect(response.body).toMatchObject({
        changed: true,
        outcome: OUTCOME.MISSING_INFO,
        stage: STAGE.PENDING_INFO,
        missingFields: [FIELD.COUNTERPARTY_LEGAL_ADDRESS],
        assignee: null,
      });
      expect(response.body.reply.text).toBe(
        [
          `Recibimos la información del pedido ${requestId}.`,
          'Todavía faltan estos datos:',
          '- Domicilio legal de la contraparte',
          'Respondé este mensaje con esa información.',
        ].join('\n'),
      );
    });

    it('keeps what was already known when the new message does not have it', async () => {
      const requestId = await openRequest({ ...completeNda, neededBy: null });

      await addInformation(requestId, { neededBy: '2026-12-21' });

      expect(contents.findByRequestId(requestId)?.fields).toEqual(completeNda);
    });

    it('accepts the document a review was waiting for', async () => {
      const requestId = await openRequest({
        ...emptyFields,
        requestType: REQUEST_TYPE.DOCUMENT_REVIEW,
        counterparty: COUNTERPARTY,
        neededBy: '2026-12-21',
      });

      const response = await addInformation(requestId, {}, { attachments: ['contrato-initech.pdf'] });

      expect(response.body).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        stage: STAGE.IN_REVIEW,
        assignee: 'Pedro Sosa',
      });
      expect(contents.findByRequestId(requestId)?.documents).toEqual(['contrato-initech.pdf']);
    });
  });

  describe('when a standard request stops being standard', () => {
    it('waits for a Legal decision when the counterparty asks for clause changes', async () => {
      const requestId = await openRequest(completeNda);

      const response = await addInformation(
        requestId,
        { clauseChangesRequested: true },
        { senderEmail: COUNTERPARTY_CONTACT, message: COUNTERPARTY_MESSAGE },
      );

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        changed: true,
        outcome: OUTCOME.NEEDS_LEGAL_DECISION,
        stage: STAGE.PENDING_LEGAL_DECISION,
        reasons: [REASON.CLAUSE_CHANGES_REQUESTED],
        workType: WORK_TYPE.REVIEW,
        assignee: 'Pedro Sosa',
      });
    });

    it('goes to review when the counterparty sends its own template', async () => {
      const requestId = await openRequest(completeNda);

      const response = await addInformation(
        requestId,
        { counterpartySentOwnTemplate: true },
        { senderEmail: COUNTERPARTY_CONTACT, attachments: ['modelo-initech.docx'] },
      );

      expect(response.body).toMatchObject({
        changed: true,
        outcome: OUTCOME.NON_STANDARD,
        stage: STAGE.IN_REVIEW,
        reasons: [REASON.COUNTERPARTY_OWN_TEMPLATE],
        assignee: 'Pedro Sosa',
      });
    });

    it('tells the requester, not the sender, through the channel the request came in', async () => {
      const requestId = await openRequest(completeNda, CHANNEL.BOT);

      const response = await addInformation(
        requestId,
        { clauseChangesRequested: true },
        { senderEmail: COUNTERPARTY_CONTACT, message: COUNTERPARTY_MESSAGE },
      );

      expect(response.body.reply).toEqual({
        channel: CHANNEL.BOT,
        to: LAURA,
        text: [
          `Tu pedido ${requestId} cambió de estado.`,
          'Lo tiene Pedro Sosa.',
          'Fecha límite: 2026-12-21.',
          'Legales lo va a revisar antes de avanzar.',
        ].join('\n'),
      });
      // The outbox has the first confirmation and then this notice.
      expect(outbox.all()).toHaveLength(2);
      expect(outbox.all()[1]).toEqual(response.body.reply);
    });

    it('shows the new status to the requester through the permissions API', async () => {
      const requestId = await openRequest(completeNda);

      await addInformation(
        requestId,
        { clauseChangesRequested: true },
        { senderEmail: COUNTERPARTY_CONTACT },
      );

      const status = await request(app.getHttpServer())
        .get(`/requests/${requestId}/status`)
        .set(USER_EMAIL_HEADER, LAURA);
      expect(status.body).toMatchObject({
        stage: STAGE.PENDING_LEGAL_DECISION,
        assignee: 'Pedro Sosa',
      });
    });

    it('records the change with the rule codes, without the sender or any content', async () => {
      const requestId = await openRequest(completeNda);

      await addInformation(
        requestId,
        { clauseChangesRequested: true },
        { senderEmail: COUNTERPARTY_CONTACT, message: COUNTERPARTY_MESSAGE },
      );

      const entries = audit.all();
      expect(entries).toHaveLength(2);
      expect(entries[1]).toMatchObject({
        userId: 'external',
        action: AUDIT_ACTION.REQUEST_RECLASSIFIED,
        requestId,
        outcome: OUTCOME.NEEDS_LEGAL_DECISION,
        codes: [REASON.CLAUSE_CHANGES_REQUESTED],
      });

      const raw = JSON.stringify(entries);
      expect(raw).not.toContain(COUNTERPARTY);
      expect(raw).not.toContain(COUNTERPARTY_CONTACT);
      expect(raw).not.toContain(COUNTERPARTY_MESSAGE);
    });
  });

  describe('when the new information changes nothing', () => {
    it('keeps the message and the status, and sends no notice', async () => {
      const requestId = await openRequest(completeNda);
      const before = { ...registry.findById(requestId) };

      const response = await addInformation(requestId, {}, { message: 'Gracias, quedo atenta.' });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ changed: false, reply: null });
      // Only the first confirmation went out.
      expect(outbox.all()).toHaveLength(1);
      expect(registry.findById(requestId)).toEqual(before);
      expect(contents.findByRequestId(requestId)?.messages).toEqual([
        FIRST_MESSAGE,
        'Gracias, quedo atenta.',
      ]);
      expect(audit.all()[1]).toMatchObject({ action: AUDIT_ACTION.INFORMATION_ADDED });
    });
  });

  describe('invalid input', () => {
    it('does not create a request when the id is not in the registry', async () => {
      const response = await addInformation('REQ-9999', { clauseChangesRequested: true });

      expect(response.status).toBe(404);
      expect(registry.findById('REQ-9999')).toBeUndefined();
      expect(registry.findById('REQ-1003')).toBeUndefined();
    });

    it('rejects new information about a completed request', async () => {
      const requestId = await openRequest(completeNda);
      registry.update(requestId, { stage: STAGE.COMPLETED });

      const response = await addInformation(requestId, { clauseChangesRequested: true });

      expect(response.status).toBe(422);
      expect(registry.findById(requestId)?.stage).toBe(STAGE.COMPLETED);
    });
  });
});
