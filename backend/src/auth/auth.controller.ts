import { Body, Controller, Post } from '@nestjs/common';
import { AuthService, StoredUser } from './auth.service';
import { RegisterDto } from './register.dto';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() input: RegisterDto,
  ): Promise<Omit<StoredUser, 'passwordHash'>> {
    const { passwordHash, ...user } = await this.authService.register(input);
    void passwordHash;
    return user;
  }
}