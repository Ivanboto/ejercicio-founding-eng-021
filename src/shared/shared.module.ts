import { Module } from '@nestjs/common';
import { AuditLog } from './audit-log';
import { ContentStore, RequestRegistry, UserStore } from './stores';

/**
 * The stores every piece works on: users, the request registry, the content
 * store and the audit log. They are separate from the pieces that use them.
 */
@Module({
  providers: [UserStore, RequestRegistry, ContentStore, AuditLog],
  exports: [UserStore, RequestRegistry, ContentStore, AuditLog],
})
export class SharedModule {}
