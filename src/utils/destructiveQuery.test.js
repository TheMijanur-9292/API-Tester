import test from 'node:test';
import assert from 'node:assert/strict';
import { findDestructiveOperations } from './destructiveQuery.js';

const warns = (provider, query, pattern = /./) => {
  const found = findDestructiveOperations(provider, query);
  assert.ok(found.some(text => pattern.test(text)), `expected a warning for: ${JSON.stringify(query)}, got ${JSON.stringify(found)}`);
};
const allows = (provider, query) =>
  assert.deepEqual(findDestructiveOperations(provider, query), [], `expected no warning for: ${JSON.stringify(query)}`);

const PG = ['postgres', 'supabase', 'neon'];
const MYSQL = ['mysql', 'planetscale'];

test('SQL: destructive statements warn on every SQL provider', () => {
  for (const provider of [...PG, ...MYSQL]) {
    warns(provider, 'DROP TABLE users;', /DROP TABLE/);
    warns(provider, 'drop database shop', /DROP DATABASE/);
    warns(provider, 'TRUNCATE users', /every row/);
    warns(provider, 'DELETE FROM users', /no WHERE/);
    warns(provider, 'DELETE FROM users WHERE id = 1', /matches/);
    warns(provider, 'DELETE FROM users -- WHERE id = 1', /no WHERE/);
    warns(provider, 'UPDATE users SET a = 1', /no WHERE/);
    warns(provider, 'UPDATE users SET a = (SELECT b FROM t WHERE id = 1)', /no WHERE/);
    warns(provider, 'ALTER TABLE users DROP COLUMN email', /DROP/);
    warns(provider, 'SELECT 1; /* hi */ DROP/**/TABLE users', /DROP TABLE/);
  }
});

test('SQL: safe statements do not warn', () => {
  for (const provider of [...PG, ...MYSQL]) {
    allows(provider, "SELECT * FROM logs WHERE action = 'DROP TABLE users; DELETE FROM x'");
    allows(provider, 'SELECT deleted_at, update_count, t.delete FROM t');
    allows(provider, 'SELECT 1 -- DROP TABLE users');
    allows(provider, 'SELECT * FROM t WHERE id = 1 FOR UPDATE');
    allows(provider, 'UPDATE users SET a = 1 WHERE id = 1');
    allows(provider, "INSERT INTO t VALUES ('it''s; DROP TABLE x')");
    allows(provider, 'CREATE TABLE a (b INT REFERENCES c(id) ON DELETE CASCADE ON UPDATE CASCADE)');
    allows(provider, 'EXPLAIN DELETE FROM users');
    allows(provider, 'GRANT SELECT, DELETE ON t TO bob');
    allows(provider, '  ');
  }
});

test('PostgreSQL syntax', () => {
  warns('postgres', "SELECT '\\'; DROP TABLE users; --'", /DROP TABLE/);
  warns('postgres', 'WITH d AS (DELETE FROM users RETURNING *) SELECT * FROM d WHERE id = 1', /no WHERE/);
  warns('postgres', 'EXPLAIN ANALYZE DELETE FROM users');
  warns('postgres', "DO $$ BEGIN EXECUTE 'DROP TABLE users'; END $$", /DROP TABLE/);
  warns('postgres', 'DO $x$ BEGIN DELETE FROM users; END $x$', /no WHERE/);
  warns('postgres', 'MERGE INTO t USING s ON t.id = s.id WHEN MATCHED THEN DELETE', /DELETE/);
  allows('postgres', 'SELECT $$DROP TABLE users$$');
  allows('postgres', "SELECT E'\\'; DROP TABLE users; --'");
  allows('postgres', 'SELECT 1 /* a /* b */ DROP TABLE users */');
  allows('postgres', 'INSERT INTO t VALUES (1) ON CONFLICT (id) DO UPDATE SET a = 2');
  allows('postgres', 'SELECT "drop" FROM t');
  allows('postgres', 'ALTER TABLE t ALTER COLUMN a DROP NOT NULL');
});

test('MySQL syntax', () => {
  warns('mysql', '/*!50000 DROP TABLE users */', /DROP TABLE/);
  warns('mysql', "PREPARE s FROM 'DROP TABLE users'", /DROP TABLE/);
  warns('mysql', 'DELETE a FROM a JOIN b ON a.id = b.id', /DELETE/);
  allows('mysql', "SELECT '\\'; DROP TABLE users; -- '");
  allows('mysql', 'SELECT TRUNCATE(1.234, 2)');
  allows('mysql', 'SELECT 1 # DROP TABLE users');
  allows('mysql', 'SELECT `drop`, "DELETE FROM t" FROM t');
  allows('mysql', 'INSERT INTO t VALUES (1) ON DUPLICATE KEY UPDATE a = 2');
});

test('Redis', () => {
  for (const provider of ['redis', 'upstash']) {
    warns(provider, 'FLUSHALL', /every key/);
    warns(provider, '  flushdb async', /FLUSHDB/);
    warns(provider, '"FLUSHALL"', /FLUSHALL/);
    warns(provider, 'DEL user:1');
    warns(provider, 'script flush', /SCRIPT FLUSH/);
    warns(provider, `EVAL "return redis.call('flushall')" 0`, /FLUSHALL/);
    allows(provider, 'KEYS *');
    allows(provider, 'GET FLUSHALL');
    allows(provider, 'SET note "DEL everything"');
    allows(provider, 'SCRIPT LOAD "return 1"');
    allows(provider, '');
  }
});

test('MongoDB and Firestore', () => {
  warns('mongodb', { collection: 'users', action: 'delete', filter: {} }, /every document in "users"\.$/);
  warns('mongodb', { collection: 'users', action: 'delete', filter: null }, /empty filter/);
  warns('mongodb', { collection: 'users', action: 'delete', filter: { a: 1 } }, /matches the filter/);
  allows('mongodb', { collection: 'users', action: 'find', filter: {} });
  allows('mongodb', { collection: 'users', action: 'insert', filter: { a: 1 } });
  allows('firestore', 'delete');
});
