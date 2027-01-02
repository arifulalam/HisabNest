import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTags } from '../src/domain/tags.ts';

test('tags are trimmed and not repeated', () => {
  assert.deepEqual(parseTags(' Eid, #office trip,eid, ,'), ['Eid', 'office trip']);
  assert.deepEqual(parseTags(''), []);
});
