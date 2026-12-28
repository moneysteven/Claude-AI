// Checkpoint 8: the iPhone and Android app settings.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_OAUTH_RETURN, APP_SCHEME, appLinkToPath, isNativeApp, oauthRedirectTo, publicSiteOrigin } from './native';

const APP = path.resolve(__dirname, '../..');
const read = (f: string) => readFileSync(path.join(APP, f), 'utf8');

describe('the app id and the sign-in return address', () => {
  it('is the same in every place it is written', () => {
    expect(read('capacitor.config.ts')).toContain(`const APP_ID = '${APP_SCHEME}';`);
    const plist = read('ios/App/App/Info.plist');
    expect(plist).toMatch(new RegExp(`<key>CFBundleURLSchemes</key>\\s*<array>\\s*<string>${APP_SCHEME.replace(/\./g, '\\.')}</string>`));
    expect(read('ios/App/App.xcodeproj/project.pbxproj')).toContain(`PRODUCT_BUNDLE_IDENTIFIER = ${APP_SCHEME};`);
    const strings = read('android/app/src/main/res/values/strings.xml');
    expect(strings).toContain(`<string name="custom_url_scheme">${APP_SCHEME}</string>`);
    expect(strings).toContain(`<string name="package_name">${APP_SCHEME}</string>`);
    expect(read('android/app/build.gradle')).toContain(`applicationId "${APP_SCHEME}"`);
    expect(read('android/app/src/main/AndroidManifest.xml')).toContain('<data android:scheme="@string/custom_url_scheme" />');
    expect(APP_OAUTH_RETURN).toBe('jm.scholarhelm.app://sign-in');
  });

  it('sends Google and Apple back to the app inside the app, and to /sign-in on the web', () => {
    expect(oauthRedirectTo(true, 'capacitor://localhost')).toBe('jm.scholarhelm.app://sign-in');
    expect(oauthRedirectTo(false, 'https://school.example')).toBe('https://school.example/sign-in');
  });

  it('opens only the sign-in page from a link into the app', () => {
    expect(appLinkToPath('jm.scholarhelm.app://sign-in?code=abc')).toBe('/sign-in?code=abc');
    expect(appLinkToPath('jm.scholarhelm.app://sign-in#error=access_denied&error_code=signup_disabled')).toBe('/sign-in#error=access_denied&error_code=signup_disabled');
    expect(appLinkToPath('jm.scholarhelm.app://sign-in/')).toBe('/sign-in');
    expect(appLinkToPath('jm.scholarhelm.app://settings?x=1')).toBeNull();
    expect(appLinkToPath('jm.scholarhelm.app://evil.example/sign-in')).toBeNull();
    expect(appLinkToPath('https://evil.example/sign-in?code=1')).toBeNull();
    expect(appLinkToPath('')).toBeNull();
  });

  it('is a web browser in the tests', () => {
    expect(isNativeApp()).toBe(false);
  });
});

describe('the address on set-up slips', () => {
  it('uses the hosted site when it is set, and the page itself on the web', () => {
    expect(publicSiteOrigin(true, 'https://app.example.jm/', 'capacitor://localhost')).toBe('https://app.example.jm');
    expect(publicSiteOrigin(false, '', 'https://school.example')).toBe('https://school.example');
    expect(publicSiteOrigin(true, '', 'capacitor://localhost')).toBe('');
  });
});

describe('what the app asks the phone for', () => {
  it('asks for the camera in plain words, and never for location', () => {
    const plist = read('ios/App/App/Info.plist');
    expect(plist).toContain("<key>NSCameraUsageDescription</key>\n\t<string>ScholarHelm uses the camera only to scan a child's link code.</string>");
    expect(plist).not.toMatch(/NSLocation/);
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    const perms = [...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map((m) => m[1]).sort();
    expect(perms).toEqual(['android.permission.CAMERA', 'android.permission.INTERNET']);
    expect(manifest).toContain('android:allowBackup="false"');
  });

  it('asks for the phone location nowhere in the app code', () => {
    // If the app ever asks for location, the iPhone and Android permission words must be added first.
    const src = path.join(APP, 'src');
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) files.push(p);
      }
    };
    walk(src);
    const asks = files.filter((f) => /navigator\.geolocation|GeolocateControl/.test(readFileSync(f, 'utf8')));
    expect(asks).toEqual([]);
  });
});
