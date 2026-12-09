"""APK packer: replace classes7.dex, add classes8.dex, raw-copy every other entry, align.

Every untouched entry keeps its exact name, method, CRC, timestamps and compressed bytes; only local
alignment padding and offsets may change. STORED entries are 4-byte aligned and STORED native
libraries 16 KiB aligned (equivalent of zipalign -P 16 4). The output is unsigned.
"""
import argparse
import hashlib
import struct
import zlib

LOCAL, CENTRAL, END = 0x04034b50, 0x02014b50, 0x06054b50
ALIGN_ID = 0xd935


def parse(data):
    end = data.rindex(struct.pack('<I', END))
    (_, disk, cd_disk, n_disk, n, cd_size, cd_off, comment_len) = struct.unpack_from('<IHHHHIIH', data, end)
    assert disk == cd_disk == 0 and n_disk == n and comment_len == 0 and end + 22 == len(data), 'single plain EOCD'
    assert cd_off + cd_size == end, 'central directory contiguous'
    entries, pos = [], cd_off
    for _ in range(n):
        f = struct.unpack_from('<IHHHHHHIIIHHHHHII', data, pos)
        assert f[0] == CENTRAL
        name_len, extra_len, comment = f[10], f[11], f[12]
        name = data[pos + 46:pos + 46 + name_len]
        central_extra = data[pos + 46 + name_len:pos + 46 + name_len + extra_len]
        assert comment == 0
        off = f[16]
        l = struct.unpack_from('<IHHHHHIIIHH', data, off)
        assert l[0] == LOCAL and data[off + 30:off + 30 + l[9]] == name, 'local header matches'
        flags, method, csize = l[2], l[3], f[8]
        assert not flags & 8 and not flags & 1, 'no data descriptors or encryption'
        assert (l[7], l[8], l[6]) == (f[8], f[9], f[7]), 'local sizes/CRC equal central'
        start = off + 30 + l[9] + l[10]
        entries.append({'name': name, 'version': l[1], 'flags': flags, 'method': method, 'time': l[4], 'date': l[5],
                        'crc': f[7], 'csize': csize, 'usize': f[9], 'local_extra': data[off + 30 + l[9]:start],
                        'central': f, 'central_extra': central_extra, 'payload': data[start:start + csize]})
        pos += 46 + name_len + extra_len
    return entries


def strip_alignment(extra):
    out, pos = b'', 0
    while pos + 4 <= len(extra):
        hid, size = struct.unpack_from('<HH', extra, pos)
        if pos + 4 + size > len(extra):
            break
        if hid != ALIGN_ID and hid != 0:
            out += extra[pos:pos + 4 + size]
        pos += 4 + size
    return out  # trailing zero padding from older zipalign is dropped


def deflate(data):
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    return c.compress(data) + c.flush()


def build(entries):
    out, central = bytearray(), bytearray()
    for e in entries:
        name = e['name']
        extra = e['local_extra']
        if e['method'] == 0:
            align = 16384 if name.startswith(b'lib/') and name.endswith(b'.so') else 4
            if (len(out) + 30 + len(name) + len(extra)) % align:
                # Only re-pad records that the shifted offset actually misaligns.
                extra = strip_alignment(extra)
                base = len(out) + 30 + len(name) + len(extra) + 6
                pad = (-base) % align
                extra += struct.pack('<HHH', ALIGN_ID, 2 + pad, align) + b'\0' * pad
        offset = len(out)
        out += struct.pack('<IHHHHHIIIHH', LOCAL, e['version'], e['flags'], e['method'], e['time'], e['date'],
                           e['crc'], e['csize'], e['usize'], len(name), len(extra)) + name + extra + e['payload']
        f = list(e['central'])
        f[7], f[8], f[9], f[10], f[11], f[16] = e['crc'], e['csize'], e['usize'], len(name), len(e['central_extra']), offset
        central += struct.pack('<IHHHHHHIIIHHHHHII', *f) + name + e['central_extra']
    cd_off = len(out)
    out += central
    out += struct.pack('<IHHHHIIH', END, 0, 0, len(entries), len(entries), len(central), cd_off, 0)
    return bytes(out)


def replace(entry, data):
    payload = deflate(data)
    e = dict(entry)
    e.update(method=8, crc=zlib.crc32(data) & 0xffffffff, csize=len(payload), usize=len(data), payload=payload)
    return e


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('base'); cli.add_argument('dex7'); cli.add_argument('dex8'); cli.add_argument('output')
    cli.add_argument('--base-sha256', required=True)
    cli.add_argument('--prelude', help='replacement assets/bttv32-timestamps.js ')
    a = cli.parse_args()
    data = open(a.base, 'rb').read()
    assert hashlib.sha256(data).hexdigest().upper() == a.base_sha256.upper(), 'unexpected base APK'
    entries = parse(data)
    names = [e['name'] for e in entries]
    assert len(set(names)) == len(names), 'duplicate base entries'
    assert b'classes8.dex' not in names, 'classes8.dex already present'
    i = names.index(b'classes7.dex')
    assert entries[i]['method'] == 8
    new7 = replace(entries[i], open(a.dex7, 'rb').read())
    new8 = replace(entries[i], open(a.dex8, 'rb').read())
    new8['name'] = b'classes8.dex'
    entries = entries[:i] + [new7, new8] + entries[i + 1:]
    if a.prelude:
        names = [e['name'] for e in entries]
        j = names.index(b'assets/bttv32-timestamps.js')
        assert entries[j]['method'] == 8
        entries[j] = replace(entries[j], open(a.prelude, 'rb').read())
    with open(a.output, 'xb') as f:
        f.write(build(entries))
    print('PASS packed', len(entries), 'entries')


if __name__ == '__main__':
    main()
