import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../common/authenticated-request.js';

/** Must run after JwtAuthGuard, which sets request.user. */
@Injectable()
export class AdminOrManagerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      throw new ForbiddenException('Authentication required.');
    }

    const isAdmin = request.user.role === 'admin';
    const isManager = request.user.role === 'agent' && request.user.isManager === true;

    if (!isAdmin && !isManager) {
      throw new ForbiddenException('You do not have access to this action.');
    }

    return true;
  }
}