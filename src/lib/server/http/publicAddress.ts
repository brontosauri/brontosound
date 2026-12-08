import { lookup } from 'dns/promises';
import { lookup as lookupEach, type LookupAddress, type LookupAllOptions } from 'dns';
import { get } from 'https';
import { BlockList, isIP, type LookupFunction } from 'net';
import { error } from '@sveltejs/kit';

// Servers others name (a band's WebDAV, an app's metadata document) are reached from this server: unless the herd
// allows it, never one on the herd's own network, which would let them reach what only the server can

const LOCAL = new BlockList();
for (const [network, prefix] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16]] as const) {
    LOCAL.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10]] as const) {
    LOCAL.addSubnet(network, prefix, 'ipv6');
}

function isLocal(address: string): boolean {
    const mappedIpv4 = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
    if (mappedIpv4) return LOCAL.check(mappedIpv4, 'ipv4');
    const family = isIP(address) == 6 ? 'ipv6' : 'ipv4';
    return LOCAL.check(address, family);
}

/** Refuses a server address that isn't http(s), or (unless `allowLocal`) that resolves to the herd's own network */
export async function checkServerAddress(url: string, allowLocal: boolean): Promise<void> {
    const parsed = URL.canParse(url) ? new URL(url) : null;
    if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) error(400, 'The server address starts with https://');
    if (allowLocal) return;
    const host = parsed.hostname.replace(/^\[|\]$/g, '');
    let addresses = [host];
    if (!isIP(host)) {
        const found = await lookup(host, { all: true }).catch(() => error(400, `Can't find the server ${host}`));
        addresses = found.map(({ address }) => address);
    }
    if (addresses.some(isLocal)) error(400, "This server is on the herd's own network: use one on the internet");
}

/** Limits on what `fetchPublicJson` reads */
export interface FetchLimits {
    timeoutMs: number;
    maxBytes: number;
}

/**
 * JSON from an https address on the internet, read within `limits`, else an Error that says why. The address is checked
 * when connecting (`publicLookup`), so a name can't turn local between a check and the request; redirects aren't followed
 */
export function fetchPublicJson(url: URL, limits: FetchLimits): Promise<unknown> {
    if (url.protocol != 'https:') return Promise.reject(new Error('it isn\'t https'));
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (isIP(host) && isLocal(host)) return Promise.reject(new Error("it is on the herd's own network"));
    return new Promise((resolve, reject) => {
        const request = get(url, { lookup: publicLookup, signal: AbortSignal.timeout(limits.timeoutMs), headers: { accept: 'application/json' } }, response => {
            if (response.statusCode != 200) {
                response.destroy();
                reject(new Error(`it answered ${response.statusCode}`));
                return;
            }
            const chunks: Buffer[] = [];
            let size = 0;
            response.on('data', (chunk: Buffer) => {
                size += chunk.length;
                if (size > limits.maxBytes) response.destroy(new Error(`it is over ${limits.maxBytes} bytes`));
                else chunks.push(chunk);
            });
            response.on('error', reject);
            response.on('end', () => {
                try {
                    resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
                } catch {
                    reject(new Error("it isn't JSON"));
                }
            });
        });
        request.on('error', reject);
    });
}

/** Resolves names only to addresses on the internet */
const publicLookup: LookupFunction = (hostname, options, callback) => {
    lookupEach(hostname, { ...options, all: true } as LookupAllOptions, (failure, addresses: LookupAddress[]) => {
        if (failure) return callback(failure, '');
        if (addresses.some(({ address }) => isLocal(address))) return callback(new Error("it is on the herd's own network"), '');
        if (options.all) return callback(null, addresses);
        callback(null, addresses[0].address, addresses[0].family);
    });
};
