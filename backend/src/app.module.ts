import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AuthController } from './auth/auth.controller';
import { BookingsController } from './bookings/bookings.controller';
import { BOOKINGS_REPOSITORY } from './bookings/bookings.repository';
import { BookingsService } from './bookings/bookings.service';
import { PrismaBookingsRepository } from './bookings/prisma-bookings.repository';
import { BcryptPasswordHasher } from './auth/bcrypt-password.hasher';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { JwtTokenService } from './auth/jwt-token.service';
import { AdminOnlyGuard } from './events/admin-only.guard';
import { EventsController } from './events/events.controller';
import { EventsService } from './events/events.service';
import { EVENT_REPOSITORY } from './events/events.repository';
import { PrismaEventsRepository } from './events/prisma-events.repository';
import { PrismaUserRepository } from './auth/prisma-user.repository';
import {
  AuthService,
  PASSWORD_HASHER,
  USER_REPOSITORY,
} from './auth/auth.service';
import { PrismaService } from './prisma/prisma.service';

@Module({
	controllers: [AuthController, BookingsController, EventsController],
	providers: [
		AuthService,
		{ provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
		JwtTokenService,
		JwtAuthGuard,
		AdminOnlyGuard,
		EventsService,
		BookingsService,
		PrismaEventsRepository,
		PrismaBookingsRepository,
		{ provide: EVENT_REPOSITORY, useExisting: PrismaEventsRepository },
		{ provide: BOOKINGS_REPOSITORY, useExisting: PrismaBookingsRepository },
		PrismaService,
		PrismaUserRepository,
		{ provide: USER_REPOSITORY, useExisting: PrismaUserRepository },
		{
			provide: APP_PIPE,
			useFactory: () => new ValidationPipe({ transform: true, whitelist: true }),
		},
	],
	exports: [JwtAuthGuard, JwtTokenService],
})
export class AppModule {}
