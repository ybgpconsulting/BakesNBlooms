import { rmSync } from 'node:fs';

for (const path of ['dist', 'dist-server']) {
  rmSync(path, { force: true, recursive: true });
}