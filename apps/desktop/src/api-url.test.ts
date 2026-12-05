import { describe, expect, it } from 'vitest';
import { DEV_API_URL, resolveApiUrl } from './api-url';

const pkg = (body: object) => () => JSON.stringify({ name: '@erp/desktop', ...body });

describe('resolveApiUrl', () => {
  it('uses ERP_API_URL first, without a trailing slash', () => {
    expect(
      resolveApiUrl({
        env: { ERP_API_URL: 'http://localhost:3070/' },
        packaged: true,
        appPath: 'x',
        read: pkg({ erpApiUrl: 'https://api.example.test' }),
      }),
    ).toBe('http://localhost:3070');
  });

  it('an installer uses the address it was built for', () => {
    expect(
      resolveApiUrl({
        env: {},
        packaged: true,
        appPath: 'C:/app/resources/app.asar',
        read: pkg({ erpApiUrl: 'https://erp-api-staging.up.railway.app/' }),
      }),
    ).toBe('https://erp-api-staging.up.railway.app');
  });

  it('falls back to the local API in development or when the package has no usable address', () => {
    const read = pkg({ erpApiUrl: 'https://api.example.test' });
    expect(resolveApiUrl({ env: {}, packaged: false, appPath: 'x', read })).toBe(DEV_API_URL);
    for (const erpApiUrl of [undefined, '', 'ftp://x', 'not a url', 42]) {
      expect(
        resolveApiUrl({ env: {}, packaged: true, appPath: 'x', read: pkg({ erpApiUrl }) }),
      ).toBe(DEV_API_URL);
    }
    const broken = () => {
      throw new Error('ENOENT');
    };
    expect(resolveApiUrl({ env: {}, packaged: true, appPath: 'x', read: broken })).toBe(
      DEV_API_URL,
    );
  });

  it('in development uses the API the web app uses: VITE_API_BASE in the workspace .env', () => {
    const files: Record<string, string> = {};
    const read = (path: string) => {
      const found = files[path.replace(/\\/g, '/')];
      if (found === undefined) throw new Error('ENOENT');
      return found;
    };
    files['/repo/.env'] = '# local\r\nVITE_API_BASE="http://localhost:3070/api/v1"\r\nOTHER=1\r\n';
    expect(resolveApiUrl({ env: {}, packaged: false, appPath: '/repo/apps/desktop', read })).toBe(
      'http://localhost:3070',
    );
    files['/repo/.env'] = 'VITE_API_BASE=not-a-url\n';
    expect(resolveApiUrl({ env: {}, packaged: false, appPath: '/repo/apps/desktop', read })).toBe(
      DEV_API_URL,
    );
    // ERP_API_URL still comes first.
    expect(
      resolveApiUrl({
        env: { ERP_API_URL: 'http://localhost:4000' },
        packaged: false,
        appPath: '/repo/apps/desktop',
        read,
      }),
    ).toBe('http://localhost:4000');
  });
});
