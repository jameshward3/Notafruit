import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_city_services_code_references_match" AS ENUM('pothole', 'pothole.size.small', 'pothole.size.medium', 'pothole.size.large', 'pothole.where.travel_lane', 'pothole.where.crosswalk', 'pothole.where.parking_lane', 'pothole.where.shoulder', 'streetlight', 'streetlight.problem.out', 'streetlight.problem.flickering', 'streetlight.problem.on_daytime', 'streetlight.problem.damaged_pole', 'trash', 'trash.what.garbage', 'trash.what.recycling', 'trash.what.bulk', 'trash.what.yard_waste', 'trash.when.today', 'trash.when.yesterday', 'trash.when.earlier', 'dumping', 'dumping.what.furniture', 'dumping.what.mattress', 'dumping.what.tires', 'dumping.what.debris', 'dumping.what.bags', 'dumping.what.other', 'dumping.where.sidewalk', 'dumping.where.street', 'dumping.where.vacant_lot', 'dumping.where.park', 'sidewalk', 'sidewalk.problem.cracked', 'sidewalk.problem.raised', 'sidewalk.problem.missing', 'sidewalk.problem.blocked', 'sidewalk.problem.snow_ice', 'tree', 'tree.problem.fallen', 'tree.problem.hanging_limb', 'tree.problem.dead', 'tree.problem.roots', 'tree.problem.blocking_sign', 'tree.blocking.road', 'tree.blocking.sidewalk', 'tree.blocking.no', 'property', 'property.problem.overgrown', 'property.problem.trash_yard', 'property.problem.vacant_open', 'property.problem.unsafe', 'property.problem.graffiti', 'property.occupied.occupied', 'property.occupied.vacant', 'property.occupied.unsure', 'construction', 'construction.what.building', 'construction.what.demolition', 'construction.what.roofing', 'construction.what.fence_deck', 'construction.what.other', 'construction.when.now', 'construction.when.recently', 'construction.when.after_hours', 'health', 'health.problem.rodents', 'health.problem.food_business', 'health.problem.sanitation', 'health.problem.standing_water', 'animal', 'animal.kind.dog', 'animal.kind.cat', 'animal.kind.wildlife', 'animal.kind.dead', 'animal.behavior.aggressive', 'animal.behavior.injured', 'animal.behavior.calm', 'vehicle', 'vehicle.problem.abandoned', 'vehicle.problem.blocking_driveway', 'vehicle.problem.illegal_parking', 'vehicle.problem.no_plates', 'noise', 'noise.source.music_party', 'noise.source.construction', 'noise.source.business', 'noise.source.alarm', 'noise.source.other', 'noise.when.now', 'noise.when.nights', 'noise.when.days', 'other');
  CREATE TABLE "service_requests_details" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar
  );
  
  CREATE TABLE "city_services_code_references" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"match" "enum_city_services_code_references_match" NOT NULL,
  	"citation" varchar NOT NULL,
  	"url" varchar
  );
  
  ALTER TABLE "service_requests" ADD COLUMN "code_reference" varchar;
  ALTER TABLE "service_requests_details" ADD CONSTRAINT "service_requests_details_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."service_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "city_services_code_references" ADD CONSTRAINT "city_services_code_references_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."city_services"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "service_requests_details_order_idx" ON "service_requests_details" USING btree ("_order");
  CREATE INDEX "service_requests_details_parent_id_idx" ON "service_requests_details" USING btree ("_parent_id");
  CREATE INDEX "city_services_code_references_order_idx" ON "city_services_code_references" USING btree ("_order");
  CREATE INDEX "city_services_code_references_parent_id_idx" ON "city_services_code_references" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "service_requests_details" CASCADE;
  DROP TABLE "city_services_code_references" CASCADE;
  ALTER TABLE "service_requests" DROP COLUMN "code_reference";
  DROP TYPE "public"."enum_city_services_code_references_match";`)
}
