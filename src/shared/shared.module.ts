import { Module } from '@nestjs/common';
import { AuditLog } from './audit-log';
import { Outbox } from './outbox';
import { ContentStore, RequestRegistry, UserStore } from './stores';

/**
 * The stores every piece works on: users, the request registry, the content
 * store, the audit log and the outbox. They are separate from the pieces that use them.
 */
@Module({
  providers: [UserStore, RequestRegistry, ContentStore, AuditLog, Outbox],
  exports: [UserStore, RequestRegistry, ContentStore, AuditLog, Outbox],
})
export class SharedModule {}
