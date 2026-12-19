CREATE TABLE shared_schools (
 id TEXT PRIMARY KEY NOT NULL,
 name TEXT NOT NULL,
 city TEXT NOT NULL,
 state TEXT NOT NULL,
 county TEXT NOT NULL,
 sector TEXT NOT NULL,
 search_name TEXT NOT NULL,
 city_key TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 UNIQUE (state, search_name, city_key, sector)
);
CREATE INDEX shared_schools_state_search ON shared_schools(state, search_name);
