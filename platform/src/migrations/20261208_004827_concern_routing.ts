import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_service_requests_ward" AS ENUM('north', 'south', 'east', 'west');
  ALTER TYPE "public"."enum_service_requests_category" ADD VALUE 'dumping' BEFORE 'sidewalk';
  ALTER TYPE "public"."enum_service_requests_category" ADD VALUE 'property' BEFORE 'other';
  ALTER TYPE "public"."enum_service_requests_category" ADD VALUE 'construction' BEFORE 'other';
  ALTER TYPE "public"."enum_service_requests_category" ADD VALUE 'health' BEFORE 'other';
  ALTER TYPE "public"."enum_service_requests_category" ADD VALUE 'animal' BEFORE 'other';
  ALTER TYPE "public"."enum_service_requests_category" ADD VALUE 'vehicle' BEFORE 'other';
  ALTER TYPE "public"."enum_service_requests_category" ADD VALUE 'noise' BEFORE 'other';
  ALTER TABLE "service_requests" ADD COLUMN "ward" "enum_service_requests_ward";
  ALTER TABLE "outbox" ADD COLUMN "cc" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "service_requests" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_service_requests_category";
  CREATE TYPE "public"."enum_service_requests_category" AS ENUM('pothole', 'streetlight', 'trash', 'sidewalk', 'tree', 'other');
  ALTER TABLE "service_requests" ALTER COLUMN "category" SET DATA TYPE "public"."enum_service_requests_category" USING "category"::"public"."enum_service_requests_category";
  ALTER TABLE "service_requests" DROP COLUMN "ward";
  ALTER TABLE "outbox" DROP COLUMN "cc";
  DROP TYPE "public"."enum_service_requests_ward";`)
}
