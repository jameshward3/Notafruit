import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_service_requests_language" AS ENUM('en', 'es', 'ht');
  CREATE TYPE "public"."enum_outbox_channel" AS ENUM('email', 'sms');
  ALTER TABLE "service_requests" ADD COLUMN "notify_email" boolean DEFAULT false;
  ALTER TABLE "service_requests" ADD COLUMN "notify_sms" boolean DEFAULT false;
  ALTER TABLE "service_requests" ADD COLUMN "language" "enum_service_requests_language" DEFAULT 'en';
  ALTER TABLE "outbox" ADD COLUMN "channel" "enum_outbox_channel" DEFAULT 'email';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "service_requests" DROP COLUMN "notify_email";
  ALTER TABLE "service_requests" DROP COLUMN "notify_sms";
  ALTER TABLE "service_requests" DROP COLUMN "language";
  ALTER TABLE "outbox" DROP COLUMN "channel";
  DROP TYPE "public"."enum_service_requests_language";
  DROP TYPE "public"."enum_outbox_channel";`)
}
