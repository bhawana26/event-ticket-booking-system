import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller';
import {
	AuthService,
	PASSWORD_HASHER,
	USER_REPOSITORY,
} from './auth/auth.service';

@Module({
	controllers: [AuthController],
	providers: [
		AuthService,
		{ provide: USER_REPOSITORY, useValue: {} },
		{ provide: PASSWORD_HASHER, useValue: {} },
	],
})
export class AppModule {}
