import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { CurrentUser, IdentityGuard } from './identity.guard';
import { RequestStatusService } from './request-status.service';
import type { User } from '../shared/types';
import type { RequestStatusView } from './types';

@Controller('requests')
@UseGuards(IdentityGuard)
export class RequestsController {
  constructor(private readonly statusService: RequestStatusService) {}

  @Get(':id/status')
  getStatus(@Param('id') id: string, @CurrentUser() user: User): RequestStatusView {
    return this.statusService.getStatus(user, id);
  }
}
