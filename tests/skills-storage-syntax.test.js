const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const ctx = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
for (const name of ['skills-storage', 'skills-core', 'skills-v3-pack']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'src', name + '.js'), 'utf8'), ctx, { filename: name, timeout: 1000 });
}
const core = ctx.WeldSkillsCore;
const pack = ctx.WeldSkillsV3Pack;
function listSyntax(prompt) {
  assert.ok(prompt.includes('[nestedList]'));
  assert.ok(prompt.includes('{import:x}'));
  assert.ok(!prompt.includes('{nestedList}'));
}
function escapeSyntax(prompt) {
  const literal = '\\' + 'u003c';
  assert.ok(prompt.includes('write ' + '\x60<\x60 as \x60' + literal + '\x60'));
  assert.ok(!prompt.includes('write \x60<\x60 as \x60<\x60'));
}
const files = pack.listFiles('skills');
assert.equal(files.length, 178);
const checks = [
  ['Workflow DSL prompt', () => listSyntax(core.buildPrompt('ss-perchance-dsl'))],
  ['Direct DSL prompt', () => listSyntax(core.buildPrompt('ssd-perchance-dsl'))],
  ['Direct generator prompt', () => escapeSyntax(core.buildPrompt('ssd-perchance-generator'))],
  ['Installer DSL reference', () => listSyntax(files.find(f => f.path.endsWith('perchance-dsl/references/load-bearing-rules.md')).content)],
  ['Installer generator reference', () => escapeSyntax(files.find(f => f.path.endsWith('perchance-generator/references/overview.md')).content)],
];
for (const [label, check] of checks) {
  try { check(); console.log('PASS ' + label); }
  catch (e) { process.exitCode = 1; console.error('FAIL ' + label + ': ' + e.message.split('\n')[0]); }
}
