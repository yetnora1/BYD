// Publish the built site (dist/) to the gh-pages branch, which GitHub Pages serves.
// Run with: npm run deploy   (builds with the /BYD/ base path first)
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const remote = execSync('git remote get-url origin').toString().trim();
const format = execSync('git rev-parse --show-object-format').toString().trim(); // the BYD repo uses sha256
const dir = mkdtempSync(join(tmpdir(), 'byd-pages-'));
try {
  cpSync('dist', dir, { recursive: true });
  writeFileSync(join(dir, '.nojekyll'), ''); // serve files as they are, no Jekyll processing
  const run = (cmd) => execSync(cmd, { cwd: dir, stdio: 'inherit' });
  run(`git init -q -b gh-pages --object-format=${format}`);
  run('git add -A');
  run('git commit -q -m "Deploy site"');
  run(`git push -q -f "${remote}" gh-pages`); // the branch only ever holds the latest build
  console.log('Published to gh-pages');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
