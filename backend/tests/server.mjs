import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { readFileSync } from 'node:fs'

const db = await PGlite.create()
await db.exec(`
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users(id uuid primary key);
  insert into auth.users values ('00000000-0000-0000-0000-000000000001'),
                                ('00000000-0000-0000-0000-000000000002');
  create function auth.uid() returns uuid language sql stable as
    'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
`)
await db.exec(readFileSync(new URL('../sql/setup.sql', import.meta.url), 'utf8'))
const server = new PGLiteSocketServer({db, host:'127.0.0.1', port:55472})
await server.start()
console.log('ready')
process.stdin.resume()
process.stdin.on('end', () => process.exit(0))
