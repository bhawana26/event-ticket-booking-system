import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class CreateBookingDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tickets!: number;
}

export class AddSeatsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seats!: number;
}
