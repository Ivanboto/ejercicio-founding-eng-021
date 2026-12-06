import { Injectable, NotFoundException } from '@nestjs/common';
import { decideAccess, NO_ACCESS } from './access-policy';
import { AUDIT_ACTION, AUDIT_OUTCOME, AuditLog } from '../shared/audit-log';
import { RequestRegistry, UserStore } from '../shared/stores';
import { User } from '../shared/types';
import { RequestStatusView } from './types';

const REQUEST_NOT_FOUND_MESSAGE = 'Request not found';
const UNASSIGNED_LABEL = 'Sin asignar';

@Injectable()
export class RequestStatusService {
  constructor(
    private readonly registry: RequestRegistry,
    private readonly users: UserStore,
    private readonly audit: AuditLog,
  ) {}

  getStatus(user: User, requestId: string): RequestStatusView {
    const request = this.registry.findById(requestId);
    const access = request ? decideAccess(user, request) : NO_ACCESS;

    if (!request || !access.status) {
      this.audit.record({
        userId: user.id,
        action: AUDIT_ACTION.READ_STATUS,
        requestId,
        outcome: AUDIT_OUTCOME.DENIED,
      });
      // A request the user cannot see and a request that does not exist get
      // the same answer. A "forbidden" would confirm that the request exists.
      throw new NotFoundException(REQUEST_NOT_FOUND_MESSAGE);
    }

    this.audit.record({
      userId: user.id,
      action: AUDIT_ACTION.READ_STATUS,
      requestId,
      outcome: AUDIT_OUTCOME.ALLOWED,
    });

    // The view is built field by field. Returning the stored record would
    // also expose who made the request and who has a content grant.
    return {
      id: request.id,
      stage: request.stage,
      assignee: this.assigneeName(request.assigneeId),
      dueDate: request.dueDate,
      missingInfo: request.missingInfo,
    };
  }

  private assigneeName(assigneeId: string | null): string {
    if (!assigneeId) {
      return UNASSIGNED_LABEL;
    }
    return this.users.findById(assigneeId)?.name ?? UNASSIGNED_LABEL;
  }
}
