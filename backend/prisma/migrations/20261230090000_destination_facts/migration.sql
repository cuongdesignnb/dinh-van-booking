-- AlterTable
ALTER TABLE "destinations" ADD COLUMN     "coordinates_exact" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "longitude" DECIMAL(9,6),
ADD COLUMN     "opening_hours" TEXT,
ADD COLUMN     "safety_notes" TEXT,
ADD COLUMN     "season_notes" TEXT,
ADD COLUMN     "source_note" TEXT,
ADD COLUMN     "ticket_info" TEXT,
ADD COLUMN     "verified_at" DATE;
