import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Where the main process sends sign-in calls. A test run sets ERP_API_URL; an installer carries
// the address it was built for in its package.json (`erpApiUrl`, written by the installers
// workflow); development uses the local API the web app uses (VITE_API_BASE in the workspace
// .env), else port 3000.

export const DEV_API_URL = 'http://localhost:3000';

const HTTP_URL = /^https?:\/\/[^\s]+$/;

export function resolveApiUrl(options: {
  env: NodeJS.ProcessEnv;
  packaged: boolean;
  /** The app's folder (app.getAppPath()): the asar archive of an installed build. */
  appPath: string;
  read?: (path: string) => string;
}): string {
  const fromEnv = options.env.ERP_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const read = options.read ?? ((path: string) => readFileSync(path, 'utf8'));
  if (!options.packaged) {
    // apps/desktop → the workspace .env that Vite reads for the web app, so both use one API.
    try {
      const line = read(join(options.appPath, '..', '..', '.env'))
        .split(/\r?\n/)
        .find((l) => /^\s*VITE_API_BASE\s*=/.test(l));
      const value = line
        ?.slice(line.indexOf('=') + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '');
      if (value && HTTP_URL.test(value)) return new URL(value).origin;
    } catch {
      // No workspace .env: the default local API.
    }
    return DEV_API_URL;
  }
  try {
    const pkg = JSON.parse(read(join(options.appPath, 'package.json'))) as {
      erpApiUrl?: unknown;
    };
    if (typeof pkg.erpApiUrl === 'string' && HTTP_URL.test(pkg.erpApiUrl)) {
      return pkg.erpApiUrl.replace(/\/+$/, '');
    }
  } catch {
    // No readable address in the package: fall back to the local API.
  }
  return DEV_API_URL;
}
