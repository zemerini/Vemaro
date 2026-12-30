import { defineConfig } from 'vite';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpSync, existsSync, mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Copies runtime-only IONOS PHP endpoints, config templates, protected storage
 * directories, preserved brand assets, and Apache/PHP rules into dist/.
 * Never copies secrets (config.local.php), obsolete upload endpoints,
 * CLI utilities, dev files, docs, or skills.
 */
function copyIonosRuntime() {
  return {
    name: 'copy-ionos-runtime',
    closeBundle() {
      const outDir = resolve(__dirname, 'dist');

      const filesToCopy = [
        'handler/config.php',
        'handler/config.example.php',
        'handler/db.php',
        'handler/mail-helper.php',
        'handler/csrf-token.php',
        'handler/process-contact.php',
        'jobs.php',
        'jobs.json',
        'vemaro-admin-portal.php',
        'Bilder/Logo.png',
        'Bilder/LUANA.png',
        '.htaccess',
        '.user.ini',
        'storage/.htaccess',
        'storage/index.html',
        'storage/.ratelimit/.htaccess',
        'storage/.ratelimit/index.html',
        'storage/.emails/.htaccess',
        'storage/.emails/index.html',
        'uploads/.htaccess',
        'uploads/index.html',
      ];

      for (const rel of filesToCopy) {
        const src = resolve(__dirname, rel);
        const dest = resolve(outDir, rel);
        if (!existsSync(src)) {
          continue;
        }
        mkdirSync(dirname(dest), { recursive: true });
        cpSync(src, dest, { force: true });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyIonosRuntime()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 4096,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        leistungen: resolve(__dirname, 'leistungen.html'),
        'ueber-uns': resolve(__dirname, 'ueber-uns.html'),
        karriere: resolve(__dirname, 'karriere.html'),
        kontakt: resolve(__dirname, 'kontakt.html'),
        danke: resolve(__dirname, 'danke.html'),
        impressum: resolve(__dirname, 'impressum.html'),
        datenschutz: resolve(__dirname, 'datenschutz.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'vendor-three';
          }
          if (id.includes('node_modules/gsap')) {
            return 'vendor-gsap';
          }
          return undefined;
        },
      },
    },
  },
});
