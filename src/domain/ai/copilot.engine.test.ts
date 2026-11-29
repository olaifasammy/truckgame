import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGeminiFunctionDeclarations } from './copilot.engine';

test('Gemini function declarations are unique and omit empty parameters.properties (prevents HTTP 400)', () => {
  const decls = buildGeminiFunctionDeclarations();
  assert.ok(decls.length > 0);
  const seen = new Set<string>();
  for (const d of decls) {
    assert.equal(seen.has(d.name), false, `Duplicate Gemini function declaration: ${d.name}`);
    seen.add(d.name);
    if ('parameters' in d && d.parameters) {
      assert.ok(
        Object.keys(d.parameters.properties || {}).length > 0,
        `Tool ${d.name} must not send empty properties: {} to Gemini v1beta`
      );
    }
  }
});
