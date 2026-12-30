import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildClientSchema, parse, validate } from 'graphql';
import { PROFILE, reposQuery } from '../lib/queries';

const schema = buildClientSchema(JSON.parse(readFileSync('node_modules/@octokit/graphql-schema/schema.json', 'utf8')));
const check = (q: string) => assert.deepEqual(validate(schema, parse(q)).map((e) => e.message), []);
test("the profile query matches GitHub's schema", () => check(PROFILE));
test("the repos query matches GitHub's schema for 1 to 4 repos", () => [1, 2, 3, 4].forEach((n) => check(reposQuery(n))));
