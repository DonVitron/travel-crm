import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

/**
 * Guard for validating X-Api-Key header against INTAKE_API_KEY environment variable.
 * Used for public intake endpoint (website flight request form).
 * Fails closed - any error results in 401 Unauthorized.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'] as string | undefined;

    const expectedKey = process.env.INTAKE_API_KEY;

    console.log('[ApiKeyGuard] Expected:', expectedKey?.substring(0, 10) + '...');
    console.log('[ApiKeyGuard] Received:', apiKey?.substring(0, 10) + '...');
    console.log('[ApiKeyGuard] All headers:', Object.keys(request.headers));

    if (!expectedKey) {
      // Fail closed: if env var not set, deny all requests
      throw new UnauthorizedException('API key validation not configured.');
    }

    if (!apiKey) {
      throw new UnauthorizedException('Missing X-Api-Key header.');
    }

    if (apiKey !== expectedKey) {
      throw new UnauthorizedException('Invalid API key.');
    }

    return true;
  }
}