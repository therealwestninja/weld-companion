const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const V3 = require('../src/skills-v3-pack.js');

assert.equal(V3.skillSlugs.length, 51, '51 V3 skill slugs');
assert.equal(V3.fileCount, 178, '178 V3 files in pack');
assert.equal(V3.normalizeSlug('ss-perchance-chat-app'), 'perchance-chat-app');
assert.equal(V3.normalizeSlug('ssd-perchance-chat-app'), 'perchance-chat-app');
assert.equal(V3.normalizeSlug('not-a-skill'), null);

const allFiles = V3.listFiles('skills');
assert.equal(allFiles.length, 178);
assert.ok(allFiles.some(f => f.path === 'skills/SKILL.md'));
assert.ok(allFiles.some(f => f.path === 'skills/skills/perchance-chat-app/SKILL.md'));
assert.ok(allFiles.some(f => f.path === 'skills/skills/perchance-project-audit/scripts/audit.mjs'));

const oneSkill = V3.listFiles('skills', 'ss-perchance-chat-app');
assert.ok(oneSkill.length >= 5 && oneSkill.length < 15, 'single-skill install is scoped');
assert.ok(oneSkill.every(f => f.path.startsWith('skills/')));
assert.throws(() => V3.listFiles('../escape'), /Invalid \/src/);

const ptrAll = V3.buildHelperPointerPrompt('my-gen');
assert.ok(ptrAll.includes('src/skills/SKILL.md') && ptrAll.includes('my-gen') && ptrAll.length < 700);
const ptrOne = V3.buildHelperPointerPrompt('my-gen', 'ssd-perchance-chat-app');
assert.ok(ptrOne.includes('src/skills/skills/perchance-chat-app/SKILL.md'));

(async () => {
  // Fail-soft when /src unavailable or read-only
  await assert.rejects(() => V3.installToSrc({ available: () => false }), /editor/);
  await assert.rejects(() => V3.installToSrc({ available: () => true }), /write API/);

  // Install + idempotent skip-unchanged against mock /src store
  const store = new Map();
  const mockSrc = {
    available: () => true,
    read: async p => store.has(p) ? store.get(p) : null,
    write: async (p, content) => { store.set(p, content); }
  };
  const r1 = await V3.installToSrc(mockSrc, { prefix: 'skills', onlySlug: 'ss-perchance-chat-app' });
  assert.equal(r1.written, oneSkill.length);
  assert.equal(r1.skipped, 0);
  const r2 = await V3.installToSrc(mockSrc, { prefix: 'skills', onlySlug: 'ss-perchance-chat-app' });
  assert.equal(r2.written, 0);
  assert.equal(r2.skipped, oneSkill.length);

  // Verify dependency-free ZIP builder with Python zipfile
  const zipBytes = V3.buildZipBytes('skills');
  const tmp = path.join(os.tmpdir(), 'weld-v3-pack-test.zip');
  fs.writeFileSync(tmp, zipBytes);
  const py = spawnSync('python3', ['-c', `
import zipfile, sys
with zipfile.ZipFile(sys.argv[1], 'r') as z:
    assert z.testzip() is None, 'CRC check failed'
    names = z.namelist()
    assert len(names) == 178, f'expected 178, got {len(names)}'
    assert 'skills/SKILL.md' in names
    assert 'skills/skills/perchance-chat-app/SKILL.md' in names
`, tmp], { encoding: 'utf8' });
  fs.unlinkSync(tmp);
  assert.equal(py.status, 0, 'python3 zipfile check failed: ' + py.stderr);
  console.log('Skills V3 /src installer and zip pack tests passed');
})();
