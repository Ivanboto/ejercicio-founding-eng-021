import { Injectable } from '@nestjs/common';
import { CONTENTS, REQUESTS, USERS } from './fixtures';
import { RequestContent, RequestRecord, User } from './types';

/** In-memory stand-ins for the real stores. No database is needed here. */

@Injectable()
export class UserStore {
  findById(id: string): User | undefined {
    return USERS.find((user) => user.id === id);
  }

  findByEmail(email: string): User | undefined {
    return USERS.find((user) => user.email === email.toLowerCase());
  }
}

@Injectable()
export class RequestRegistry {
  findById(id: string): RequestRecord | undefined {
    return REQUESTS.find((request) => request.id === id);
  }
}

/**
 * Contracts, attachments and messages. The status endpoint never reads from
 * here, so a bug in a status query cannot leak a contract.
 */
@Injectable()
export class ContentStore {
  findByRequestId(requestId: string): RequestContent | undefined {
    return CONTENTS.find((content) => content.requestId === requestId);
  }
}
