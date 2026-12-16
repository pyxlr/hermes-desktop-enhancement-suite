import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

// Exercise the generated artifact in the isolated React fixture only.
const url = process.argv[2];
if (!url || !/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url)) {
  throw new Error('Provide the isolated fixture URL: node tests/version-browser.mjs http://127.0.0.1:<port>');
}
const root = new URL('../', import.meta.url);
const { version } = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const commit = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
  cwd: root, encoding: 'utf8',
}).trim();
function run(...args) {
  const result = spawnSync('agent-browser', ['--session', 'hdes-version-tests', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}
try {
  run('open', url);
  run('wait', '--fn', 'window.ready === true');
  for (const width of [1280, 360]) {
    run('set', 'viewport', String(width), '900');
    console.log(run('eval', `(() => {
      const details = document.querySelector('[aria-label="Plugin version and build"]');
      details.scrollIntoView({block:'center'});
      const values = [...details.children].map(node => node.textContent);
      if (JSON.stringify(values) !== ${JSON.stringify(JSON.stringify(['Version', version, 'Build', commit]))}) throw Error('Version/build mismatch');
      const bounds = details.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > innerHeight) throw Error('Metadata not visible');
      if (bounds.right > innerWidth || details.scrollWidth > details.clientWidth) throw Error('Metadata overflows');
      const build = details.lastElementChild;
      if (getComputedStyle(build).overflowWrap !== 'anywhere') throw Error('Build cannot wrap');
      return {width:innerWidth, version:values[1], build:values[3], metadataWidth:bounds.width};
    })()`));
  }
  console.log('Version and build display passed at normal and narrow widths');
} finally {
  run('close');
}
