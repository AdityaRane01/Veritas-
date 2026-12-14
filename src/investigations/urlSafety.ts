function isPrivateIpv4Octets(a: number, b: number): boolean {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isBlockedLocalOrPrivateHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!host) return true;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map((n) => parseInt(n, 10));
    if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    return isPrivateIpv4Octets(octets[0], octets[1]);
  }

  if (host.includes(':')) {
    const noZone = host.split('%')[0];
    if (
      noZone === '::1' ||
      noZone === '::' ||
      /^(?:0+:){6,7}0*1$/.test(noZone) ||
      /^(?:0+:){6,7}0+$/.test(noZone)
    ) {
      return true;
    }
    if (/^(?:fc|fd)[0-9a-f]{2}:/.test(noZone) || /^(?:fc|fd)[0-9a-f]{0,2}$/.test(noZone)) return true;
    if (/^fe[89ab][0-9a-f]:/.test(noZone)) return true;
    if (/^ff[0-9a-f]{2}:/.test(noZone)) return true;

    const v4MappedDotted = noZone.match(/(?:^::ffff:|^(?:0+:){5}ffff:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (v4MappedDotted) {
      const octets = v4MappedDotted.slice(1).map((n) => parseInt(n, 10));
      if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
      return isPrivateIpv4Octets(octets[0], octets[1]);
    }

    const v4MappedHex = noZone.match(/(?:^::ffff:|^(?:0+:){5}ffff:)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (v4MappedHex) {
      const hi = parseInt(v4MappedHex[1], 16);
      return isPrivateIpv4Octets((hi >> 8) & 0xff, hi & 0xff);
    }
  }

  return false;
}

export function validatePublicPaperUrl(
  rawUrl: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a public article or paper URL (https://...) to audit.' };
  }
  if (trimmed.length > 2048) {
    return { ok: false, error: 'URL is too long. Please enter a standard public article or paper URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Please enter a valid public URL starting with https:// or http://.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only public http:// or https:// URLs are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not permitted.' };
  }
  if (isBlockedLocalOrPrivateHost(parsed.hostname)) {
    return {
      ok: false,
      error:
        'Private, loopback, and link-local network addresses (localhost, 127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16, ::1) are blocked.',
    };
  }
  return { ok: true, url: parsed.toString() };
}
