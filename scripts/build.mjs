import { cp, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
const files = [
  'index.html', 'apply.html', 'login.html', 'portal.html', 'onboarding.html',
  'admin.html', 'not-approved.html', '404.html', 'styles.css', 'workspace.css', 'robots.txt', 'sitemap.xml',
  'src/index.html', 'src/apps', 'brand', 'circle.css',
];
await Promise.all(files.map(path => cp(path, 'dist/' + path, { recursive: true })));
await Promise.all([
  cp('brand/favicon.ico', 'dist/favicon.ico'),
  cp('brand/apple-touch-icon.png', 'dist/apple-touch-icon.png'),
  cp('brand/apple-touch-icon.png', 'dist/apple-touch-icon-precomposed.png'),
]);
await build({
  entryPoints: [
    'src/identity-callback.js', 'src/admin.js', 'src/not-approved.js', 'src/apply.js', 'src/login.js', 'src/circle.js', 'src/onboarding.js', 'src/app-loader.js',
    'src/apps/forum/script.js', 'src/apps/finance-os/script.js', 'src/apps/journal/script.js',
  ],
  bundle: true,
  splitting: true,
  format: 'esm',
  outbase: '.',
  outdir: 'dist',
  minify: true,
});
