import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { AUDIT_ACTION, AuditLog } from '../shared/audit-log';
import { ContentStore, RequestRegistry, UserStore } from '../shared/stores';
import { STAGE, Stage, User, WORK_TYPE } from '../shared/types';
import { pickAssignee } from './assignment';
import { classify } from './classify';
import { findPossibleDuplicate } from './duplicates';
import { FIELD_LABEL } from './field-labels';
import { buildReplyText } from './reply';
import { Classification, ClassifierResult, IncomingMessage, OUTCOME } from './types';

const UNKNOWN_SENDER_MESSAGE = 'A new request must come from a known employee';

@Injectable()
export class ClassifierService {
  constructor(
    private readonly users: UserStore,
    private readonly registry: RequestRegistry,
    private readonly contents: ContentStore,
    private readonly audit: AuditLog,
  ) {}

  handleMessage(incoming: IncomingMessage): ClassifierResult {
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
    const stage = stageFor(classification, possibleDuplicateOf);
    const missingLabels = classification.missingFields.map((field) => FIELD_LABEL[field]);

    // The registry gets the status. Everything that names the counterparty
    // or describes the contract goes to the content store.
    const request = this.registry.create({
      type: incoming.fields.requestType,
      stage,
      workType: classification.workType,
      requesterId: requester.id,
      assigneeId: assignee?.id ?? null,
      dueDate: incoming.fields.neededBy,
      missingInfo: missingLabels,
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

    return {
      requestId: request.id,
      outcome: classification.outcome,
      stage,
      reasons: classification.reasons,
      missingFields: classification.missingFields,
      workType: classification.workType,
      assignee: assignee?.name ?? null,
      possibleDuplicateOf,
      reply: {
        channel: incoming.channel,
        to: requester.email,
        text: buildReplyText({
          requestId: request.id,
          outcome: classification.outcome,
          missingLabels,
          assigneeName: assigneeName(assignee),
          dueDate: request.dueDate,
          possibleDuplicateOf,
        }),
      },
    };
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

function assigneeName(assignee: User | null): string | null {
  return assignee ? assignee.name : null;
}
