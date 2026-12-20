-- v1.2 additive migration: safe to apply on the existing D1 pilot.
CREATE TABLE IF NOT EXISTS hs_identities (uid TEXT PRIMARY KEY REFERENCES hs_users(id) ON DELETE CASCADE, provider_uid TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS hs_profiles (uid TEXT PRIMARY KEY REFERENCES hs_users(id) ON DELETE CASCADE, avatar TEXT, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hs_verification_requests (uid TEXT PRIMARY KEY REFERENCES hs_users(id) ON DELETE CASCADE, status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','withdrawn')), created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hs_agreements (tid TEXT PRIMARY KEY REFERENCES hs_threads(id) ON DELETE CASCADE, version INTEGER NOT NULL, terms_version TEXT NOT NULL, checkout_time TEXT NOT NULL, timezone TEXT NOT NULL, inventory TEXT NOT NULL, rules TEXT NOT NULL, proposed INTEGER NOT NULL, owner_accepted INTEGER NOT NULL, guest_accepted INTEGER);
CREATE TABLE IF NOT EXISTS hs_cases (id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES hs_users(id) ON DELETE CASCADE, tid TEXT REFERENCES hs_threads(id) ON DELETE SET NULL, category TEXT NOT NULL, description TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'submitted', created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hs_cases_uid ON hs_cases(uid,created);
