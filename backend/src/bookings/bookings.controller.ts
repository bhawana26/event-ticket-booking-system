import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BookingView } from './bookings.repository';
import { BookingsService } from './bookings.service';

interface AuthenticatedRequest {
  user: { sub: string };
}

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('me')
  findForCurrentUser(
    @Req() request: AuthenticatedRequest,
  ): Promise<BookingView[]> {
    return this.bookings.findForUser(request.user.sub);
  }

  @Post(':id/cancel')
  cancel(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<BookingView> {
    return this.bookings.cancel(id, request.user.sub);
  }
}
