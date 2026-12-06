import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { UserStore } from '../shared/stores';
import { User } from '../shared/types';

export const USER_EMAIL_HEADER = 'x-user-email';
const IDENTITY_REQUIRED_MESSAGE = 'Identity required';

/**
 * Simulated identity. In a real deployment the email comes from the session of
 * the company's login, never from something the caller writes in a message.
 * Here a header stands in for that session.
 *
 * The email only identifies the caller. Requests and audit entries point to
 * the internal user id, so a change of email does not break those links.
 */
@Injectable()
export class IdentityGuard implements CanActivate {
  constructor(private readonly users: UserStore) {}

  canActivate(context: ExecutionContext): boolean {
    const httpRequest = context.switchToHttp().getRequest();
    const email = httpRequest.headers[USER_EMAIL_HEADER];
    const user = typeof email === 'string' ? this.users.findByEmail(email) : undefined;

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
