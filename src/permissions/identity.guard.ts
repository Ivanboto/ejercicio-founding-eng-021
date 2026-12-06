import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { UserStore } from './stores';
import { User } from './types';

export const USER_HEADER = 'x-user-id';
const IDENTITY_REQUIRED_MESSAGE = 'Identity required';

/**
 * Simulated identity. In a real deployment the user comes from the session of
 * the company's login, never from something the caller writes in a message.
 * Here a header stands in for that session.
 */
@Injectable()
export class IdentityGuard implements CanActivate {
  constructor(private readonly users: UserStore) {}

  canActivate(context: ExecutionContext): boolean {
    const httpRequest = context.switchToHttp().getRequest();
    const userId = httpRequest.headers[USER_HEADER];
    const user = typeof userId === 'string' ? this.users.findById(userId) : undefined;

    if (!user) {
      throw new UnauthorizedException(IDENTITY_REQUIRED_MESSAGE);
    }

    httpRequest.user = user;
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User =>
    context.switchToHttp().getRequest().user,
);
