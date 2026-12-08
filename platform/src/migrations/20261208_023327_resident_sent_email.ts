import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_service_requests_resident_email_opened_via" AS ENUM('mail_app', 'gmail', 'outlook', 'copied');
  ALTER TABLE "service_requests" ADD COLUMN "resident_email_to" varchar;
  ALTER TABLE "service_requests" ADD COLUMN "resident_email_cc" varchar;
  ALTER TABLE "service_requests" ADD COLUMN "resident_email_subject" varchar;
  ALTER TABLE "service_requests" ADD COLUMN "resident_email_body" varchar;
  ALTER TABLE "service_requests" ADD COLUMN "resident_email_opened_via" "enum_service_requests_resident_email_opened_via";
  ALTER TABLE "service_requests" ADD COLUMN "resident_email_reported_sent_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "service_requests" DROP COLUMN "resident_email_to";
  ALTER TABLE "service_requests" DROP COLUMN "resident_email_cc";
  ALTER TABLE "service_requests" DROP COLUMN "resident_email_subject";
  ALTER TABLE "service_requests" DROP COLUMN "resident_email_body";
  ALTER TABLE "service_requests" DROP COLUMN "resident_email_opened_via";
  ALTER TABLE "service_requests" DROP COLUMN "resident_email_reported_sent_at";
  DROP TYPE "public"."enum_service_requests_resident_email_opened_via";`)
}
