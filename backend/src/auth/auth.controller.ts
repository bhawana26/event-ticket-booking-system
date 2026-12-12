import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService, LoginResult, StoredUser } from './auth.service';
import { LoginDto } from './login.dto';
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

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() input: LoginDto): Promise<LoginResult> {
    return this.authService.login(input);
  }
}