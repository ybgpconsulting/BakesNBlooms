// Bundles server/ and worker/ into dist-server/server.mjs for a Node host. Packages stay external.
import { build } from 'esbuild';

await build({
  entryPoints: { server: 'server/index.ts' },
  outdir: 'dist-server',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  legalComments: 'none',
  logLevel: 'warning',
});
