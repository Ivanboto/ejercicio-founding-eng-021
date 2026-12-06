import { Module } from '@nestjs/common';
import { IdentityGuard } from './identity.guard';
import { RequestStatusService } from './request-status.service';
import { RequestsController } from './requests.controller';
import { SharedModule } from '../shared/shared.module';

@Module({
  imports: [SharedModule],
  controllers: [RequestsController],
  providers: [IdentityGuard, RequestStatusService],
})
export class PermissionsModule {}
