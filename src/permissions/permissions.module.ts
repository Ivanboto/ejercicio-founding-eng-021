import { Module } from '@nestjs/common';
import { AuditLog } from './audit-log';
import { IdentityGuard } from './identity.guard';
import { RequestStatusService } from './request-status.service';
import { RequestsController } from './requests.controller';
import { ContentStore, RequestRegistry, UserStore } from './stores';

@Module({
  controllers: [RequestsController],
  providers: [
    UserStore,
    RequestRegistry,
    ContentStore,
    AuditLog,
    IdentityGuard,
    RequestStatusService,
  ],
  exports: [AuditLog, ContentStore],
})
export class PermissionsModule {}
