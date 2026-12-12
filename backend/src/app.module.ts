import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AuthController } from './auth/auth.controller';
import { BcryptPasswordHasher } from './auth/bcrypt-password.hasher';
import { PrismaUserRepository } from './auth/prisma-user.repository';
import {
	AuthService,
	PASSWORD_HASHER,
	USER_REPOSITORY,
} from './auth/auth.service';
import { PrismaService } from './prisma/prisma.service';

@Module({
	controllers: [AuthController],
	providers: [
		AuthService,
		{ provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
		PrismaService,
		PrismaUserRepository,
		{ provide: USER_REPOSITORY, useExisting: PrismaUserRepository },
		{
			provide: APP_PIPE,
			useFactory: () => new ValidationPipe({ transform: true, whitelist: true }),
		},
	],
})
export class AppModule {}
