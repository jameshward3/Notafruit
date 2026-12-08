-- Resident concern photos. Private: never served publicly; staff view them through
-- /311/photos/:id (signed-in staff only) and they are attached to the routed email.
-- Stored re-encoded as JPEG (max 1600 px) with all metadata (EXIF, GPS) removed.
CREATE TABLE civic.concern_photos (
  id          serial PRIMARY KEY,
  reference   text NOT NULL,             -- service-requests.reference
  mime        text NOT NULL,
  bytes       bytea NOT NULL,
  size        integer NOT NULL,
  width       integer,
  height      integer,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX concern_photos_reference_idx ON civic.concern_photos (reference);
