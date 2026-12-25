// Supabase Edge Function: SSRF-Safe Metadata Fetcher
// Deploy with: supabase functions deploy fetch-metadata

const BLOCKED_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1']);

function isPrivateIpOrHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(h) || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function validatePublicUrl(raw: string): URL {
  const parsed = new URL(raw);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https protocols are allowed');
  }
  if (isPrivateIpOrHost(parsed.hostname)) {
    throw new Error('Private or internal destinations are blocked');
  }
  return parsed;
}

function extractMeta(html: string, pattern: RegExp): string {
  const match = html.match(pattern);
  return match?.[1]?.trim() || '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  try {
    const { url } = await req.json();
    let current = validatePublicUrl(String(url || ''));

    // Follow up to 3 redirects, revalidating each target against SSRF rules
    let res: Response | null = null;
    for (let i = 0; i < 4; i++) {
      res = await fetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'LINKSPACE-MetadataBot/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) break;
        current = validatePublicUrl(new URL(location, current).toString());
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      return new Response(JSON.stringify({ error: 'Unable to fetch URL' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const html = (await res.text()).slice(0, 150_000);
    const title =
      extractMeta(html, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      extractMeta(html, /<title[^>]*>([^<]+)<\/title>/i) ||
      current.hostname;
    const description =
      extractMeta(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
      extractMeta(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
    const rawImage = extractMeta(html, /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    const thumbnail = rawImage ? new URL(rawImage, current).toString() : '';
    const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(current.hostname)}&sz=64`;

    return new Response(
      JSON.stringify({
        url: current.toString(),
        domain: current.hostname.replace(/^www\./i, ''),
        title,
        description,
        thumbnail,
        favicon,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Invalid request' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      }
    );
  }
});
