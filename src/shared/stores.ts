import { Injectable } from '@nestjs/common';
import { CONTENTS, REQUESTS, USERS } from './fixtures';
import { RequestContent, RequestRecord, STAGE, User } from './types';

/** In-memory stand-ins for the real stores. No database is needed here. */

const REQUEST_ID_PREFIX = 'REQ-';
const FIRST_NEW_REQUEST_NUMBER = 1003;

@Injectable()
export class UserStore {
  findById(id: string): User | undefined {
    return USERS.find((user) => user.id === id);
  }

  findByEmail(email: string): User | undefined {
    return USERS.find((user) => user.email === email.toLowerCase());
  }

  findAll(): readonly User[] {
    return USERS;
  }
}

@Injectable()
export class RequestRegistry {
  // Each instance starts from its own copy of the fictional requests, so
  // what one run writes does not leak into another.
  private readonly requests: RequestRecord[] = REQUESTS.map((request) => ({ ...request }));
  private nextNumber = FIRST_NEW_REQUEST_NUMBER;

  findById(id: string): RequestRecord | undefined {
    return this.requests.find((request) => request.id === id);
  }

  findOpen(): readonly RequestRecord[] {
    return this.requests.filter((request) => request.stage !== STAGE.COMPLETED);
  }

  create(data: Omit<RequestRecord, 'id'>): RequestRecord {
    const request: RequestRecord = { id: `${REQUEST_ID_PREFIX}${this.nextNumber}`, ...data };
    this.nextNumber += 1;
    this.requests.push(request);
    return request;
  }

  update(id: string, changes: Partial<Omit<RequestRecord, 'id'>>): RequestRecord {
    const request = this.findById(id);
    if (!request) {
      throw new Error(`Request ${id} is not in the registry`);
    }
    Object.assign(request, changes);
    return request;
  }
}

/**
 * Contracts, attachments and messages. The status endpoint never reads from
 * here, so a bug in a status query cannot leak a contract.
 */
@Injectable()
export class ContentStore {
  private readonly contents: RequestContent[] = CONTENTS.map((content) => ({ ...content }));

  findByRequestId(requestId: string): RequestContent | undefined {
    return this.contents.find((content) => content.requestId === requestId);
  }

  save(content: RequestContent): void {
    const index = this.contents.findIndex((stored) => stored.requestId === content.requestId);
    if (index === -1) {
      this.contents.push(content);
      return;
    }
    this.contents[index] = content;
  }
}
