import { Body, Controller, Post } from '@nestjs/common';
import { AuthService, RegisterInput, StoredUser } from './auth.service';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() input: RegisterInput): Promise<StoredUser> {
    return this.authService.register(input);
  }
}