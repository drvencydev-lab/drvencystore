import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'drvenkys-dev-jwt-secret-change-in-prod',
      signOptions: { expiresIn: '12h' },
    }),
  ],
  controllers: [AuthController],
})
export class AuthModule {}
