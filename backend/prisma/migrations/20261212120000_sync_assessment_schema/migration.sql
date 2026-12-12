-- AlterEnum
BEGIN;
CREATE TYPE "BookingStatus_new" AS ENUM ('CONFIRMED', 'CANCELLED');
ALTER TABLE "public"."bookings" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "bookings" ALTER COLUMN "status" TYPE "BookingStatus_new" USING ("status"::text::"BookingStatus_new");
ALTER TYPE "BookingStatus" RENAME TO "BookingStatus_old";
ALTER TYPE "BookingStatus_new" RENAME TO "BookingStatus";
DROP TYPE "public"."BookingStatus_old";
ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'CONFIRMED';
COMMIT;

-- AlterTable
ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'CONFIRMED';

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "available_seats" INTEGER NOT NULL,
ADD COLUMN     "category" TEXT NOT NULL,
ADD COLUMN     "ticket_price" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "updated_at" TIMESTAMPTZ(3) NOT NULL,
ADD COLUMN     "venue" VARCHAR(200) NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "password_hash" VARCHAR(255) NOT NULL;

-- AddCheckConstraint
ALTER TABLE "events" ADD CONSTRAINT "events_available_seats_check" CHECK ("available_seats" >= 0);

-- AddCheckConstraint
ALTER TABLE "events" ADD CONSTRAINT "events_ticket_price_check" CHECK ("ticket_price" >= 0);

-- AddCheckConstraint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_ticket_count_check" CHECK ("ticket_count" >= 1);
