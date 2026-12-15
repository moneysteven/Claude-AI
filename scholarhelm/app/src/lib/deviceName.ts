// Readable device names for "Devices signed in", made from the browser's
// own description of itself (its "user agent"). No internet address or
// place is ever used. Examples: "iPhone, Safari", "Android phone, Chrome",
// "Windows computer, Edge".

export function deviceName(ua: string | null | undefined): string {
  if (!ua) return 'Unknown device';
  const device = /iPhone/.test(ua) ? 'iPhone'
    : /iPad/.test(ua) ? 'iPad'
    : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet')
    : /CrOS/.test(ua) ? 'Chromebook'
    : /Windows/.test(ua) ? 'Windows computer'
    : /Macintosh|Mac OS X/.test(ua) ? 'Mac'
    : /Linux/.test(ua) ? 'Linux computer'
    : null;
  const browser = /EdgA?\/|EdgiOS\//.test(ua) ? 'Edge'
    : /SamsungBrowser\//.test(ua) ? 'Samsung Internet'
    : /OPR\/|OPiOS\//.test(ua) ? 'Opera'
    : /FxiOS\/|Firefox\//.test(ua) ? 'Firefox'
    : /CriOS\/|Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari'
    : null;
  if (device && browser) return `${device}, ${browser}`;
  return device ?? browser ?? 'Other device';
}
