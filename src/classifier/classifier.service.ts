import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { AUDIT_ACTION, AuditLog } from '../shared/audit-log';
import { Outbox, OutgoingMessage } from '../shared/outbox';
import { ContentStore, RequestRegistry, UserStore } from '../shared/stores';
import { RequestContent, RequestFields, RequestRecord, STAGE, Stage, User, WORK_TYPE } from '../shared/types';
import { pickAssignee } from './assignment';
import { classify } from './classify';
import { findPossibleDuplicate } from './duplicates';
import { FIELD_LABEL } from './field-labels';
import { buildChangeNoticeText, buildReplyText } from './reply';
import { Classification, ClassifierResult, IncomingMessage, OUTCOME } from './types';

const UNKNOWN_SENDER_MESSAGE = 'A new request must come from a known employee';
const REQUEST_NOT_FOUND_MESSAGE = 'Request not found';
const REQUEST_COMPLETED_MESSAGE = 'The request is already completed';

/** Who the audit log names when a message comes from outside the company. */
const EXTERNAL_SENDER = 'external';

@Injectable()
export class ClassifierService {
  constructor(
    private readonly users: UserStore,
    private readonly registry: RequestRegistry,
    private readonly contents: ContentStore,
    private readonly audit: AuditLog,
    private readonly outbox: Outbox,
  ) {}

  handleMessage(incoming: IncomingMessage): ClassifierResult {
    return incoming.requestId
      ? this.addInformation(incoming.requestId, incoming)
      : this.registerRequest(incoming);
  }

  private registerRequest(incoming: IncomingMessage): ClassifierResult {
    const requester = this.users.findByEmail(incoming.senderEmail);
    if (!requester) {
      throw new UnprocessableEntityException(UNKNOWN_SENDER_MESSAGE);
    }

    const classification = classify(incoming.fields, incoming.attachments);
    const openRequests = this.registry.findOpen();

    const possibleDuplicateOf = findPossibleDuplicate(
      {
        requesterId: requester.id,
        type: incoming.fields.requestType,
        counterparty: incoming.fields.counterparty,
      },
      openRequests,
      (requestId) => this.contents.findByRequestId(requestId)?.fields.counterparty ?? null,
    );

    const assignee = classification.workType
      ? pickAssignee(classification.workType, this.users.findAll(), openRequests)
      : null;

    // The registry gets the status. Everything that names the counterparty
    // or describes the contract goes to the content store.
    const request = this.registry.create({
      type: incoming.fields.requestType,
      stage: stageFor(classification, possibleDuplicateOf),
      workType: classification.workType,
      requesterId: requester.id,
      channel: incoming.channel,
      assigneeId: assignee?.id ?? null,
      dueDate: incoming.fields.neededBy,
      missingInfo: missingLabels(classification),
      possibleDuplicateOf,
      contentViewerIds: [],
    });

    this.contents.save({
      requestId: request.id,
      fields: incoming.fields,
      messages: [incoming.message],
      documents: incoming.attachments,
    });

    this.audit.record({
      userId: requester.id,
      action: AUDIT_ACTION.REQUEST_CREATED,
      requestId: request.id,
      outcome: classification.outcome,
      codes: classification.reasons,
    });

    const reply: OutgoingMessage = {
      channel: request.channel,
      to: requester.email,
      text: buildReplyText(this.replyDetails(request, classification)),
    };
    this.outbox.send(reply);

    return {
      ...this.resultFor(request, classification),
      created: true,
      changed: true,
      reply,
    };
  }

  /**
   * New information about a request that already exists: the requester
   * completes a field, or the counterparty answers. The same rules run again
   * on everything known so far, so a standard request stops being standard
   * as soon as a message brings a condition out of the ordinary.
   */
  private addInformation(requestId: string, incoming: IncomingMessage): ClassifierResult {
    const request = this.registry.findById(requestId);
    const stored = this.contents.findByRequestId(requestId);
    if (!request || !stored) {
      throw new NotFoundException(REQUEST_NOT_FOUND_MESSAGE);
    }
    if (request.stage === STAGE.COMPLETED) {
      throw new UnprocessableEntityException(REQUEST_COMPLETED_MESSAGE);
    }

    const updated: RequestContent = {
      requestId,
      fields: mergeFields(stored.fields, incoming.fields),
      messages: [...stored.messages, incoming.message],
      documents: [...stored.documents, ...incoming.attachments],
    };
    this.contents.save(updated);

    const before = classify(stored.fields, stored.documents);
    const after = classify(updated.fields, updated.documents);
    const changed = !sameClassification(before, after);

    if (changed) {
      this.reclassify(request, after, updated.fields);
    }

    const sender = this.users.findByEmail(incoming.senderEmail);
    this.audit.record({
      userId: sender?.id ?? EXTERNAL_SENDER,
      action: changed ? AUDIT_ACTION.REQUEST_RECLASSIFIED : AUDIT_ACTION.INFORMATION_ADDED,
      requestId,
      outcome: after.outcome,
      codes: after.reasons,
    });

    const reply = changed ? this.changeNotice(request, after) : null;
    if (reply) {
      this.outbox.send(reply);
    }

    return {
      ...this.resultFor(request, after),
      created: false,
      changed,
      reply,
    };
  }

  private reclassify(request: RequestRecord, classification: Classification, fields: RequestFields): void {
    const keepsAssignee = request.assigneeId !== null && request.workType === classification.workType;
    const openRequests = this.registry.findOpen().filter((open) => open.id !== request.id);
    const assignee =
      classification.workType && !keepsAssignee
        ? pickAssignee(classification.workType, this.users.findAll(), openRequests)
        : null;

    this.registry.update(request.id, {
      type: fields.requestType,
      stage: stageFor(classification, request.possibleDuplicateOf),
      workType: classification.workType,
      assigneeId: keepsAssignee ? request.assigneeId : (assignee?.id ?? null),
      dueDate: fields.neededBy,
      missingInfo: missingLabels(classification),
    });
  }

  /** The notice goes to whoever made the request, not to whoever wrote now. */
  private changeNotice(request: RequestRecord, classification: Classification): OutgoingMessage | null {
    const requester = this.users.findById(request.requesterId);
    if (!requester) {
      return null;
    }
    return {
      channel: request.channel,
      to: requester.email,
      text: buildChangeNoticeText(this.replyDetails(request, classification)),
    };
  }

  private replyDetails(request: RequestRecord, classification: Classification) {
    return {
      requestId: request.id,
      outcome: classification.outcome,
      missingLabels: request.missingInfo,
      assigneeName: this.assigneeName(request),
      dueDate: request.dueDate,
      possibleDuplicateOf: request.possibleDuplicateOf,
    };
  }

  private resultFor(request: RequestRecord, classification: Classification) {
    return {
      requestId: request.id,
      outcome: classification.outcome,
      stage: request.stage,
      reasons: classification.reasons,
      missingFields: classification.missingFields,
      workType: classification.workType,
      assignee: this.assigneeName(request),
      possibleDuplicateOf: request.possibleDuplicateOf,
    };
  }

  private assigneeName(request: RequestRecord): string | null {
    const assignee: User | undefined = request.assigneeId
      ? this.users.findById(request.assigneeId)
      : undefined;
    return assignee ? assignee.name : null;
  }
}

function stageFor(classification: Classification, possibleDuplicateOf: string | null): Stage {
  if (classification.outcome === OUTCOME.MISSING_INFO) {
    return STAGE.PENDING_INFO;
  }
  // A doubt or a possible duplicate stops the request until a Legal member
  // decides. The classifier never settles either on its own.
  if (classification.outcome === OUTCOME.NEEDS_LEGAL_DECISION || possibleDuplicateOf) {
    return STAGE.PENDING_LEGAL_DECISION;
  }
  if (classification.workType === WORK_TYPE.REVIEW) {
    return STAGE.IN_REVIEW;
  }
  return STAGE.IN_PROGRESS;
}

function missingLabels(classification: Classification): string[] {
  return classification.missingFields.map((field) => FIELD_LABEL[field]);
}

/** A field the new message did not have keeps the value already known. */
function mergeFields(known: RequestFields, incoming: RequestFields): RequestFields {
  return {
    requestType: incoming.requestType ?? known.requestType,
    counterparty: incoming.counterparty ?? known.counterparty,
    counterpartyCountry: incoming.counterpartyCountry ?? known.counterpartyCountry,
    counterpartyLegalAddress: incoming.counterpartyLegalAddress ?? known.counterpartyLegalAddress,
    amountUsd: incoming.amountUsd ?? known.amountUsd,
    subject: incoming.subject ?? known.subject,
    neededBy: incoming.neededBy ?? known.neededBy,
    counterpartySentOwnTemplate:
      incoming.counterpartySentOwnTemplate ?? known.counterpartySentOwnTemplate,
    clauseChangesRequested: incoming.clauseChangesRequested ?? known.clauseChangesRequested,
  };
}

function sameClassification(before: Classification, after: Classification): boolean {
  return (
    before.outcome === after.outcome &&
    before.workType === after.workType &&
    before.missingFields.join() === after.missingFields.join() &&
    before.reasons.join() === after.reasons.join()
  );
}
