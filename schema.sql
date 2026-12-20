CREATE TABLE IF NOT EXISTS hs_users (id TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE, name TEXT NOT NULL, key_hash TEXT NOT NULL, created INTEGER NOT NULL, disabled INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS hs_sessions (token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hs_sessions_uid ON hs_sessions(uid);
CREATE TABLE IF NOT EXISTS hs_listings (id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, title TEXT NOT NULL, country TEXT NOT NULL, city TEXT NOT NULL, kind TEXT NOT NULL, guests INTEGER NOT NULL, bedrooms INTEGER NOT NULL, from_date TEXT NOT NULL, to_date TEXT NOT NULL, wants TEXT NOT NULL, description TEXT NOT NULL, photo_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hs_listing_search ON hs_listings(status,country,updated);
CREATE INDEX IF NOT EXISTS hs_listing_owner ON hs_listings(uid);
CREATE TABLE IF NOT EXISTS hs_photos (listing_id TEXT NOT NULL REFERENCES hs_listings(id) ON DELETE CASCADE, slot INTEGER NOT NULL, jpeg TEXT NOT NULL, PRIMARY KEY(listing_id,slot));
CREATE TABLE IF NOT EXISTS hs_threads (id TEXT PRIMARY KEY, listing_id TEXT NOT NULL REFERENCES hs_listings(id) ON DELETE CASCADE, requester TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, owner TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, from_date TEXT NOT NULL, to_date TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'requested', created INTEGER NOT NULL, UNIQUE(listing_id,requester,from_date,to_date));
CREATE INDEX IF NOT EXISTS hs_threads_requester ON hs_threads(requester,created);
CREATE INDEX IF NOT EXISTS hs_threads_owner ON hs_threads(owner,created);
CREATE TABLE IF NOT EXISTS hs_messages (id TEXT PRIMARY KEY, tid TEXT NOT NULL REFERENCES hs_threads(id) ON DELETE CASCADE, sender TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, body TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hs_messages_thread ON hs_messages(tid,created);
CREATE TABLE IF NOT EXISTS hs_reports (id TEXT PRIMARY KEY, reporter TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, listing_id TEXT NOT NULL REFERENCES hs_listings(id) ON DELETE CASCADE, reason TEXT NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', UNIQUE(reporter,listing_id));
CREATE TABLE IF NOT EXISTS hs_buckets (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hs_buckets_expiry ON hs_buckets(expires);

-- v1.2 additive migration: safe to apply on the existing D1 pilot.
CREATE TABLE IF NOT EXISTS hs_identities (uid TEXT PRIMARY KEY REFERENCES hs_users(id) ON DELETE CASCADE, provider_uid TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS hs_profiles (uid TEXT PRIMARY KEY REFERENCES hs_users(id) ON DELETE CASCADE, avatar TEXT, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hs_verification_requests (uid TEXT PRIMARY KEY REFERENCES hs_users(id) ON DELETE CASCADE, status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','withdrawn')), created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hs_agreements (tid TEXT PRIMARY KEY REFERENCES hs_threads(id) ON DELETE CASCADE, version INTEGER NOT NULL, terms_version TEXT NOT NULL, checkout_time TEXT NOT NULL, timezone TEXT NOT NULL, inventory TEXT NOT NULL, rules TEXT NOT NULL, proposed INTEGER NOT NULL, owner_accepted INTEGER NOT NULL, guest_accepted INTEGER);
CREATE TABLE IF NOT EXISTS hs_cases (id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, tid TEXT REFERENCES hs_threads(id) ON DELETE SET NULL, category TEXT NOT NULL, description TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'submitted', created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hs_cases_uid ON hs_cases(uid,created);
CREATE TABLE IF NOT EXISTS hs_selfie_reviews (uid TEXT PRIMARY KEY REFERENCES hs_users(id) ON DELETE CASCADE, status TEXT NOT NULL CHECK(status IN ('issued','pending','checked','rejected')), challenge TEXT, jpeg TEXT, created INTEGER NOT NULL, expires INTEGER NOT NULL, decided INTEGER, CHECK((status='pending' AND jpeg IS NOT NULL AND challenge IS NOT NULL) OR (status='issued' AND jpeg IS NULL AND challenge IS NOT NULL) OR (status IN ('checked','rejected') AND jpeg IS NULL AND challenge IS NULL)));
CREATE INDEX IF NOT EXISTS hs_selfie_expiry ON hs_selfie_reviews(status,expires);
