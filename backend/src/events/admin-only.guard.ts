import { CanActivate, Injectable } from '@nestjs/common';

@Injectable()
export class AdminOnlyGuard implements CanActivate {
  canActivate(): boolean {
    return true;
  }
}