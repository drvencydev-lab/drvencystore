import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../../database/database.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('Auth & RBAC')
@Controller('api/v1/auth')
export class AuthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  @Post('login')
  async login(@Body() body: { email: string; password: string }) {
    if (!body?.email || !body?.password) {
      throw new BadRequestException('Email and password are required');
    }
    const { rows } = await this.db.query(
      `SELECT u.id, u.email, u.full_name, u.password_hash, u.is_active, u.max_discount_percent,
              COALESCE(array_agg(r.slug) FILTER (WHERE r.slug IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE LOWER(u.email) = LOWER($1)
       GROUP BY u.id`,
      [body.email.trim()],
    );
    const user = rows[0];
    if (!user || !user.is_active) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const valid = user.password_hash ? await bcrypt.compare(body.password, user.password_hash) : false;
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.db.query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);

    const payload = {
      sub: user.id,
      email: user.email,
      fullName: user.full_name,
      roles: user.roles,
      maxDiscountPercent: Number(user.max_discount_percent || 0),
    };
    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET || 'drvenkys-dev-jwt-secret-change-in-prod',
      expiresIn: '12h',
    });

    return { accessToken, user: payload };
  }

  @Post('register')
  async register(@Body() body: { email: string; phone?: string; fullName: string; password: string }) {
    if (!body?.email || !body?.password || !body?.fullName) {
      throw new BadRequestException('fullName, email and password are required');
    }
    if (body.password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }
    const cleanEmail = body.email.trim().toLowerCase();
    const cleanPhone = body.phone?.trim() || null;
    const hash = await bcrypt.hash(body.password, 10);
    return this.db.transaction(async (tx) => {
      const existing = await tx.query(`SELECT id FROM users WHERE LOWER(email) = LOWER($1)`, [cleanEmail]);
      if (existing.rows.length > 0) {
        throw new BadRequestException('Email already registered');
      }
      if (cleanPhone) {
        const existingPhone = await tx.query(`SELECT id FROM users WHERE phone = $1`, [cleanPhone]);
        if (existingPhone.rows.length > 0) {
          throw new BadRequestException('Phone number already registered');
        }
      }
      const uRes = await tx.query(
        `INSERT INTO users (email, phone, full_name, password_hash) VALUES ($1,$2,$3,$4) RETURNING id, email, full_name`,
        [cleanEmail, cleanPhone, body.fullName.trim(), hash],
      );
      const rRes = await tx.query(`SELECT id FROM roles WHERE slug = 'customer'`);
      if (rRes.rows[0]) {
        await tx.query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)`, [
          uRes.rows[0].id,
          rRes.rows[0].id,
        ]);
      }
      if (body.phone) {
        await tx.query(
          `INSERT INTO customers (user_id, full_name, phone, email) VALUES ($1,$2,$3,$4)
           ON CONFLICT (phone) DO UPDATE SET user_id = EXCLUDED.user_id, email = EXCLUDED.email`,
          [uRes.rows[0].id, body.fullName.trim(), body.phone, body.email.trim().toLowerCase()],
        );
      }
      const payload = {
        sub: uRes.rows[0].id,
        email: uRes.rows[0].email,
        fullName: uRes.rows[0].full_name,
        roles: ['customer'],
        maxDiscountPercent: 0,
      };
      const accessToken = this.jwtService.sign(payload, {
        secret: process.env.JWT_SECRET || 'drvenkys-dev-jwt-secret-change-in-prod',
        expiresIn: '12h',
      });
      return { accessToken, user: payload };
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: any) {
    return { user: req.user };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager')
  @Get('roles')
  async listRoles() {
    const { rows } = await this.db.query(`SELECT * FROM roles ORDER BY is_staff DESC, name ASC`);
    return { roles: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager')
  @Get('users')
  async listUsers() {
    const { rows } = await this.db.query(
      `SELECT u.id, u.email, u.phone, u.full_name, u.is_active, u.max_discount_percent, u.last_login_at, u.created_at,
              COALESCE(array_agg(r.slug) FILTER (WHERE r.slug IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       GROUP BY u.id
       ORDER BY u.created_at DESC`,
    );
    return { users: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner')
  @Post('users')
  async createStaffUser(
    @Req() req: any,
    @Body() body: { email: string; phone?: string; fullName: string; password: string; roleSlug: string; maxDiscountPercent?: number },
  ) {
    if (!body?.email || !body?.fullName || !body?.password || !body?.roleSlug) {
      throw new BadRequestException('fullName, email, password and roleSlug are required');
    }
    if (body.password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }
    const cleanEmail = body.email.trim().toLowerCase();
    const cleanPhone = body.phone?.trim() || null;
    const hash = await bcrypt.hash(body.password, 10);
    return this.db.transaction(async (tx) => {
      const existing = await tx.query(`SELECT id FROM users WHERE LOWER(email) = LOWER($1)`, [cleanEmail]);
      if (existing.rows.length > 0) {
        throw new BadRequestException('Email already registered');
      }
      if (cleanPhone) {
        const existingPhone = await tx.query(`SELECT id FROM users WHERE phone = $1`, [cleanPhone]);
        if (existingPhone.rows.length > 0) {
          throw new BadRequestException('Phone number already registered');
        }
      }
      const rRes = await tx.query(`SELECT id FROM roles WHERE slug = $1`, [body.roleSlug]);
      if (!rRes.rows[0]) throw new BadRequestException('Invalid roleSlug');
      const uRes = await tx.query(
        `INSERT INTO users (email, phone, full_name, password_hash, max_discount_percent)
         VALUES ($1,$2,$3,$4,$5) RETURNING id, email, full_name, max_discount_percent`,
        [cleanEmail, cleanPhone, body.fullName.trim(), hash, body.maxDiscountPercent ?? 0],
      );
      await tx.query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)`, [uRes.rows[0].id, rRes.rows[0].id]);
      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'create_user','user',$3,$4)`,
        [req.user.sub, req.user.roles[0], uRes.rows[0].id, JSON.stringify({ email: body.email, role: body.roleSlug })],
      );
      return { user: { ...uRes.rows[0], roles: [body.roleSlug] } };
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner')
  @Patch('users/:id/role')
  async updateUserRole(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { roleSlug: string; maxDiscountPercent?: number; isActive?: boolean },
  ) {
    return this.db.transaction(async (tx) => {
      const userCheck = await tx.query(`SELECT id FROM users WHERE id = $1`, [id]);
      if (!userCheck.rows[0]) throw new BadRequestException('User not found');
      const rRes = await tx.query(`SELECT id FROM roles WHERE slug = $1`, [body.roleSlug]);
      if (!rRes.rows[0]) throw new BadRequestException('Invalid roleSlug');
      await tx.query(`DELETE FROM user_roles WHERE user_id = $1`, [id]);
      await tx.query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)`, [id, rRes.rows[0].id]);
      if (body.maxDiscountPercent !== undefined || body.isActive !== undefined) {
        await tx.query(
          `UPDATE users SET
             max_discount_percent = COALESCE($2, max_discount_percent),
             is_active = COALESCE($3, is_active),
             updated_at = NOW()
           WHERE id = $1`,
          [id, body.maxDiscountPercent ?? null, body.isActive ?? null],
        );
      }
      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'update_role','user',$3,$4)`,
        [req.user.sub, req.user.roles[0], id, JSON.stringify(body)],
      );
      return { ok: true };
    });
  }
}
