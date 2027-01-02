import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthUser {
  sub: string;
  email: string;
  fullName: string;
  roles: string[];
  maxDiscountPercent: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @Optional() private readonly db?: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }
    const token = authHeader.slice(7);
    let payload: AuthUser;
    try {
      payload = this.jwtService.verify<AuthUser>(token, {
        secret: process.env.JWT_SECRET || 'drvenkys-dev-jwt-secret-change-in-prod',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Reconcile JWT user ID against the active database instance (prevents FK 500s
    // after serverless cold starts where embedded PGlite re-seeds UUIDs).
    if (this.db) {
      const { rows } = await this.db.query<{ id: string; is_active: boolean }>(
        `SELECT id, is_active FROM users
         WHERE id::text = $1 OR ($2 <> '' AND LOWER(email) = LOWER($2))
         ORDER BY CASE WHEN id::text = $1 THEN 0 ELSE 1 END
         LIMIT 1`,
        [payload.sub || '', payload.email || ''],
      );
      if (!rows[0]) {
        throw new UnauthorizedException('Session expired. Please sign in again.');
      }
      if (!rows[0].is_active) {
        throw new UnauthorizedException('Account is inactive');
      }
      payload = { ...payload, sub: rows[0].id };
    }

    req.user = payload;
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = context.switchToHttp().getRequest();
    const user: AuthUser | undefined = req.user;
    if (!user) throw new UnauthorizedException();

    if (user.roles.includes('super_admin') || user.roles.includes('business_owner')) {
      return true;
    }
    const hasRole = requiredRoles.some((r) => user.roles.includes(r));
    if (!hasRole) {
      throw new ForbiddenException(`Requires one of roles: ${requiredRoles.join(', ')}`);
    }
    return true;
  }
}
