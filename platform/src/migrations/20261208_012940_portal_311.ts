import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_service_requests_history_status" AS ENUM('received', 'routed', 'in_progress', 'resolved', 'closed');
  CREATE TYPE "public"."enum_city_services_sweeping_days" AS ENUM('sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat');
  CREATE TYPE "public"."enum_city_services_holidays_trash" AS ENUM('on_schedule', 'delayed', 'no_collection');
  CREATE TYPE "public"."enum_city_services_holidays_sweeping" AS ENUM('in_effect', 'suspended');
  CREATE TYPE "public"."enum_city_services_holidays_schools" AS ENUM('open', 'closed');
  CREATE TYPE "public"."enum_city_services_overrides_service" AS ENUM('trash', 'sweeping', 'schools');
  CREATE TYPE "public"."enum_city_services_overrides_status" AS ENUM('on_schedule', 'delayed', 'no_collection', 'in_effect', 'not_scheduled', 'suspended', 'see_signs', 'open', 'closed', 'delayed_opening', 'early_dismissal', 'unknown');
  CREATE TABLE "service_requests_history" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"status" "enum_service_requests_history_status",
  	"at" timestamp(3) with time zone,
  	"note" varchar
  );
  
  CREATE TABLE "city_services_trash_schedule" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"area" varchar NOT NULL,
  	"garbage" varchar,
  	"recycling" varchar,
  	"notes" varchar
  );
  
  CREATE TABLE "city_services_sweeping_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_city_services_sweeping_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "city_services_holidays" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"name" varchar NOT NULL,
  	"trash" "enum_city_services_holidays_trash" DEFAULT 'delayed',
  	"sweeping" "enum_city_services_holidays_sweeping" DEFAULT 'suspended',
  	"schools" "enum_city_services_holidays_schools" DEFAULT 'closed'
  );
  
  CREATE TABLE "city_services_overrides" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"service" "enum_city_services_overrides_service" NOT NULL,
  	"status" "enum_city_services_overrides_status" NOT NULL,
  	"from" timestamp(3) with time zone NOT NULL,
  	"until" timestamp(3) with time zone NOT NULL,
  	"message" varchar
  );
  
  CREATE TABLE "city_services" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"published" boolean DEFAULT false,
  	"trash_info" varchar,
  	"sweeping_info" varchar,
  	"school_year_start" timestamp(3) with time zone,
  	"school_year_end" timestamp(3) with time zone,
  	"schools_info" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "service_requests" ADD COLUMN "contact_phone_digits" varchar;
  ALTER TABLE "service_requests" ADD COLUMN "status_note" varchar;
  ALTER TABLE "service_requests" ADD COLUMN "closed_at" timestamp(3) with time zone;
  ALTER TABLE "service_requests" ADD COLUMN "public_location" varchar;
  ALTER TABLE "service_requests" ADD COLUMN "lng" numeric;
  ALTER TABLE "service_requests" ADD COLUMN "lat" numeric;
  ALTER TABLE "outbox" ADD COLUMN "attachments" jsonb;
  ALTER TABLE "service_requests_history" ADD CONSTRAINT "service_requests_history_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."service_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "city_services_trash_schedule" ADD CONSTRAINT "city_services_trash_schedule_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."city_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "city_services_sweeping_days" ADD CONSTRAINT "city_services_sweeping_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."city_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "city_services_holidays" ADD CONSTRAINT "city_services_holidays_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."city_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "city_services_overrides" ADD CONSTRAINT "city_services_overrides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."city_services"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "service_requests_history_order_idx" ON "service_requests_history" USING btree ("_order");
  CREATE INDEX "service_requests_history_parent_id_idx" ON "service_requests_history" USING btree ("_parent_id");
  CREATE INDEX "city_services_trash_schedule_order_idx" ON "city_services_trash_schedule" USING btree ("_order");
  CREATE INDEX "city_services_trash_schedule_parent_id_idx" ON "city_services_trash_schedule" USING btree ("_parent_id");
  CREATE INDEX "city_services_sweeping_days_order_idx" ON "city_services_sweeping_days" USING btree ("order");
  CREATE INDEX "city_services_sweeping_days_parent_idx" ON "city_services_sweeping_days" USING btree ("parent_id");
  CREATE INDEX "city_services_holidays_order_idx" ON "city_services_holidays" USING btree ("_order");
  CREATE INDEX "city_services_holidays_parent_id_idx" ON "city_services_holidays" USING btree ("_parent_id");
  CREATE INDEX "city_services_overrides_order_idx" ON "city_services_overrides" USING btree ("_order");
  CREATE INDEX "city_services_overrides_parent_id_idx" ON "city_services_overrides" USING btree ("_parent_id");
  CREATE INDEX "service_requests_contact_phone_digits_idx" ON "service_requests" USING btree ("contact_phone_digits");
  CREATE INDEX "service_requests_status_idx" ON "service_requests" USING btree ("status");
  CREATE INDEX "service_requests_closed_at_idx" ON "service_requests" USING btree ("closed_at");
  CREATE INDEX "service_requests_ward_idx" ON "service_requests" USING btree ("ward");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "service_requests_history" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "city_services_trash_schedule" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "city_services_sweeping_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "city_services_holidays" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "city_services_overrides" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "city_services" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "service_requests_history" CASCADE;
  DROP TABLE "city_services_trash_schedule" CASCADE;
  DROP TABLE "city_services_sweeping_days" CASCADE;
  DROP TABLE "city_services_holidays" CASCADE;
  DROP TABLE "city_services_overrides" CASCADE;
  DROP TABLE "city_services" CASCADE;
  DROP INDEX "service_requests_contact_phone_digits_idx";
  DROP INDEX "service_requests_status_idx";
  DROP INDEX "service_requests_closed_at_idx";
  DROP INDEX "service_requests_ward_idx";
  ALTER TABLE "service_requests" DROP COLUMN "contact_phone_digits";
  ALTER TABLE "service_requests" DROP COLUMN "status_note";
  ALTER TABLE "service_requests" DROP COLUMN "closed_at";
  ALTER TABLE "service_requests" DROP COLUMN "public_location";
  ALTER TABLE "service_requests" DROP COLUMN "lng";
  ALTER TABLE "service_requests" DROP COLUMN "lat";
  ALTER TABLE "outbox" DROP COLUMN "attachments";
  DROP TYPE "public"."enum_service_requests_history_status";
  DROP TYPE "public"."enum_city_services_sweeping_days";
  DROP TYPE "public"."enum_city_services_holidays_trash";
  DROP TYPE "public"."enum_city_services_holidays_sweeping";
  DROP TYPE "public"."enum_city_services_holidays_schools";
  DROP TYPE "public"."enum_city_services_overrides_service";
  DROP TYPE "public"."enum_city_services_overrides_status";`)
}
