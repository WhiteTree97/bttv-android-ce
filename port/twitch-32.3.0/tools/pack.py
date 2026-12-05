"""BTTV CE APK (unsigned) from Twitch 32.3.0.

base       APKEditor 1.4.9 merge of the 32.3.0 apkm (pinned by SHA-256)
identity   identity_33d.py outputs: AndroidManifest.xml, resources.arsc, ic_launcher.xml
dex        build.py DEX set: classes{,2..5}.dex replace stock, classes6.dex must equal stock,
           classes7.dex and classes8.dex are added
prelude    data/bttv32-timestamps.js (added as assets/bttv32-timestamps.js)
published  BTTV CE 0.45.0-beta APK (pinned): source of CE's non-code files, copied byte for byte with
           their original compression: com/bttv/** (bundled OkHttp resources),
           META-INF/bttv-badgehttp-components/**, assets/bttv/licenses/**, lib/<abi>/libglide-webp.so

Merge signature/stamp files (META-INF/*.SF/.RSA/.EC/.DSA/MANIFEST.MF, stamp-cert-sha256) are dropped:
the output is unsigned and you sign it. Every other stock entry is raw-copied. Alignment as zipalign
-P 16 4 (STORED entries 4 bytes, STORED native libraries 16 KiB).
"""
import argparse
import hashlib
import io
import re
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from apkzip import build, parse, replace  # noqa: E402

BASE_SHA = '694980C3644B13160B59577ABBA11419F5885D6359FA3D65CA38E98A7D0FE294'
PUBLISHED_SHA = '47F64B4FB33A44A31DA7D92E23F377E3F44954FE1191A385FB0D4A02E62176B3'
SIGNATURE = re.compile(rb'^(META-INF/[^/]+\.(SF|RSA|EC|DSA)|META-INF/MANIFEST\.MF|stamp-cert-sha256)$')
CE_FILES = (b'com/bttv/', b'META-INF/bttv-badgehttp-components/', b'assets/bttv/licenses/')
WEBP = (b'lib/arm64-v8a/libglide-webp.so', b'lib/armeabi-v7a/libglide-webp.so')


def sha(data):
    return hashlib.sha256(data).hexdigest().upper()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ('base', 'identity', 'dex', 'prelude', 'published', 'output'):
        cli.add_argument(name)
    a = cli.parse_args()
    base, published = open(a.base, 'rb').read(), open(a.published, 'rb').read()
    assert sha(base) == BASE_SHA, 'unexpected merged base'
    assert sha(published) == PUBLISHED_SHA, 'unexpected 0.45.0-beta APK'
    entries = parse(base)
    entries = [e for e in entries if not SIGNATURE.match(e['name'])]
    names = [e['name'] for e in entries]
    assert len(set(names)) == len(names), 'duplicate entries'
    ident, dex = Path(a.identity), Path(a.dex)

    def swap(name, body, method=8):
        i = names.index(name)
        if method == 0:
            e = dict(entries[i])
            assert e['method'] == 0 and len(body) == e['usize'], name
            import zlib
            e.update(crc=zlib.crc32(body) & 0xffffffff, csize=len(body), usize=len(body), payload=body)
            entries[i] = e
        else:
            entries[i] = replace(entries[i], body)

    swap(b'AndroidManifest.xml', (ident / 'AndroidManifest.xml').read_bytes())
    swap(b'resources.arsc', (ident / 'resources.arsc').read_bytes(), method=0)
    icon = b'res/mipmap-anydpi-v26/ic_launcher.xml'
    swap(icon, (ident / 'ic_launcher.xml').read_bytes(), method=entries[names.index(icon)]['method'])
    stock6 = zipfile.ZipFile(io.BytesIO(base)).read('classes6.dex')
    assert (dex / 'classes6.dex').read_bytes() == stock6, 'classes6.dex must be stock'
    for n in ('classes.dex', 'classes2.dex', 'classes3.dex', 'classes4.dex', 'classes5.dex'):
        swap(n.encode(), (dex / n).read_bytes())
    assert b'classes7.dex' not in names and b'classes8.dex' not in names
    at = names.index(b'classes6.dex') + 1
    added = []
    for n in ('classes7.dex', 'classes8.dex'):
        e = replace(entries[names.index(b'classes6.dex')], (dex / n).read_bytes())
        e['name'] = n.encode()
        added.append(e)
    prelude = replace(entries[names.index(b'classes6.dex')], open(a.prelude, 'rb').read())
    prelude['name'] = b'assets/bttv32-timestamps.js'
    entries[at:at] = added
    entries.append(prelude)

    source = parse(published)
    by_name = {e['name']: e for e in source}
    zipfile.ZipFile(io.BytesIO(published)).testzip()  # CRC-checks every published entry
    ce = [e for e in source if e['name'].startswith(CE_FILES)]
    assert ce and not any(e['name'] in names for e in ce), 'CE files missing or colliding'
    entries.extend(ce)
    for lib in WEBP:
        e = by_name[lib]
        assert e['method'] == 0 and e['payload'][:4] == b'\x7fELF' and lib not in names, lib
        prefix = lib.rsplit(b'/', 1)[0] + b'/'
        names = [x['name'] for x in entries]
        last = max(i for i, n in enumerate(names) if n.startswith(prefix))
        entries.insert(last + 1, e)
    names = [e['name'] for e in entries]
    assert len(set(names)) == len(names), 'duplicate output entries'
    with open(a.output, 'xb') as f:
        f.write(build(entries))
    print('PASS', len(entries), 'entries; CE files', len(ce), '+ 2 webp; dropped',
          len(parse(base)) - (len(entries) - len(ce) - 5), 'signature/stamp entries')


if __name__ == '__main__':
    main()
