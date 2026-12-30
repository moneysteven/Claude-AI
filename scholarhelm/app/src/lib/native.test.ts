// Checkpoint 8: the iPhone and Android app settings.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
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
  it('asks for the camera and, for the gate pin only, location while in use, in plain words', () => {
    const plist = read('ios/App/App/Info.plist');
    expect(plist).toContain("<key>NSCameraUsageDescription</key>\n\t<string>ScholarHelm uses the camera only to scan a child's link code.</string>");
    // Decision 338 (owner, 30 December 2026: "Add location button"): only "when in use", never always.
    expect(plist).toContain('<key>NSLocationWhenInUseUsageDescription</key>\n\t<string>ScholarHelm uses your location only when a school admin taps Use my location to set the school gate pin.</string>');
    expect([...plist.matchAll(/<key>(NSLocation\w*)<\/key>/g)].map((m) => m[1])).toEqual(['NSLocationWhenInUseUsageDescription']);
    expect(plist).not.toMatch(/UIBackgroundModes|<string>location<\/string>/);
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    const perms = [...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map((m) => m[1]).sort();
    expect(perms).toEqual(['android.permission.ACCESS_COARSE_LOCATION', 'android.permission.ACCESS_FINE_LOCATION', 'android.permission.CAMERA', 'android.permission.INTERNET']);
    expect(manifest).not.toMatch(/ACCESS_BACKGROUND_LOCATION|FOREGROUND_SERVICE/);
    expect(manifest).toContain('android:allowBackup="false"');
  });

  // Decision 287 said the app never reads the phone's location; decision 338 makes one exception:
  // "Use my location" on the school gate pin screen. The location may be read only in
  // src/lib/myLocation.ts, which only GatePin.tsx uses, and only from the button's tap.
  const src = path.join(APP, 'src');
  const appFiles = () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) files.push(p);
      }
    };
    walk(src);
    return files;
  };
  const rel = (f: string) => path.relative(src, f).split(path.sep).join('/');

  it('reads the phone location only in the gate pin helper', () => {
    const asks = appFiles().filter((f) => /navigator\.geolocation|\bgeolocation\b|GeolocateControl|@capacitor\/geolocation|watchPosition|getCurrentPosition/i.test(readFileSync(f, 'utf8')));
    expect(asks.map(rel)).toEqual(['lib/myLocation.ts']);
    const helper = readFileSync(path.join(src, 'lib/myLocation.ts'), 'utf8');
    // One reading at a time, never followed.
    expect(helper).not.toMatch(/watchPosition|setInterval|localStorage|sessionStorage|indexedDB|supabase|fetch\(/);
    expect(helper.match(/getCurrentPosition\(/g)).toHaveLength(1);
  });

  it('uses the helper only on the gate pin screen, and only from the button', () => {
    const users = appFiles().filter((f) => !f.endsWith(`${path.sep}myLocation.ts`) && /myLocation|readMyLocationOnce/.test(readFileSync(f, 'utf8')));
    expect(users.map(rel)).toEqual(['screens/account/GatePin.tsx']);
    const file = path.join(src, 'screens/account/GatePin.tsx');
    const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const fnName = (n: ts.Node): string | null => {
      if (ts.isFunctionDeclaration(n) && n.name) return n.name.text;
      if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && ts.isVariableDeclaration(n.parent) && ts.isIdentifier(n.parent.name)) return n.parent.name.text;
      return null;
    };
    const enclosing = (n: ts.Node): string[] => {
      const out: string[] = [];
      for (let p: ts.Node | undefined = n.parent; p; p = p.parent) { const nm = fnName(p); if (nm) out.push(nm); }
      return out;
    };
    const calls: string[][] = [];
    const handlerRefs: ts.Node[] = [];
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'readMyLocationOnce') calls.push(enclosing(n));
      if (ts.isIdentifier(n) && n.text === 'locateMe' && !(ts.isFunctionDeclaration(n.parent) && n.parent.name === n)) handlerRefs.push(n);
      ts.forEachChild(n, visit);
    };
    visit(sf);
    // Called once, directly inside locateMe (not in an effect or on load).
    expect(calls).toEqual([['locateMe', 'GatePinForm']]);
    // locateMe is used only by a button's onClick.
    expect(handlerRefs.length).toBe(1);
    for (const r of handlerRefs) {
      let p: ts.Node | undefined = r.parent;
      while (p && !ts.isJsxAttribute(p)) p = p.parent;
      expect(p && ts.isJsxAttribute(p) ? p.name.getText(sf) : null).toBe('onClick');
    }
  });
});
