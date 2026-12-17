#!/usr/bin/env python3
"""Build BTTV Android CE 0.48.1-beta from Twitch 32.5.0 (unsigned APK).

Inputs (pinned by SHA-256 in inputs.json; nothing is downloaded):
  * a Twitch 32.5.0 (3205006) bundle (.apkm or any ZIP) whose base, arm64-v8a, armeabi-v7a, xxhdpi
    and xxxhdpi APKs match the pinned split hashes;
  * the published BTTV Android CE 0.47.0-beta APK, the source of the BTTV CE classes and bundled
    non-code files carried over to 32.5.0;
  * Apktool 2.9.3 and APKEditor 1.4.9 JARs.

Steps: merge the splits (APKEditor), decode the merged APK and the 0.47.0-beta APK (Apktool, no
resources), carry the CE classes over to 32.5.0 (data/ce-remap, data/resid-map), pin the CE bundle
gate to the 32.5.0 Hermes bundle, set the CE version, apply
the Twitch hooks (data/hooks-32.5.0.json), assemble the DEX set, apply the BTTV CE identity to the
binary manifest and resource table, and pack the unsigned, aligned APK with the CE prelude
(data/bttv32-timestamps.js).
The result is checked against the expected SHA-256 in inputs.json.

Usage:
  python3 build.py --apkm tv.twitch.android.app_32.5.0-3205006.apkm \
      --ce047 BTTV-Android-CE-v0.47.0-beta.apk --apktool apktool_2.9.3.jar \
      --apkeditor APKEditor-1.4.9.jar --work build-work --output BTTV-Android-CE-unsigned.apk

Requires Python 3.11+ and a Java 11+ JDK (java and javac). Sign the result with sign.ps1 or apksigner.
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOOLS, DATA = HERE / 'tools', HERE / 'data'
SPLITS = ('base.apk', 'split_config.arm64_v8a.apk', 'split_config.armeabi_v7a.apk',
          'split_config.xxhdpi.apk', 'split_config.xxxhdpi.apk')
RELOCATED_FROM = ('smali', 'smali_classes5')  # stock DEX at the 64K limit; hooked classes go to DEX7


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest().upper()


def check(path, expected, what):
    actual = sha(path)
    if actual != expected.upper():
        raise SystemExit('%s: SHA-256 %s, expected %s (%s)' % (what, actual, expected.upper(), path))


def run(*cmd, cwd=None):
    print('+', ' '.join(str(c) for c in cmd), flush=True)
    subprocess.run([str(c) for c in cmd], check=True, cwd=cwd)


def py(tool, *args):
    run(sys.executable, '-I', TOOLS / tool, *args)


def by_path(paths):
    return sorted(paths, key=lambda p: str(p).encode())


def assemble(java_cp, sources, out):
    # DEX class order follows this list; keep it exactly as given
    listing = out.with_suffix('.list')
    listing.write_text(''.join(str(s) + '\n' for s in sources))
    run('java', '-Xmx5g', '-cp', java_cp, 'Twitch32Assemble', listing, out)


def build_dex(java_cp, new, hooked, ce, out):
    out.mkdir()
    relocated = []
    for i, d in enumerate(('smali', 'smali_classes2', 'smali_classes3', 'smali_classes4', 'smali_classes5')):
        name = 'classes.dex' if i == 0 else 'classes%d.dex' % (i + 1)
        sources = []
        for f in sorted((new / d).rglob('*.smali'), key=lambda p: str(p.relative_to(new / d)).encode()):
            patched = hooked / d / f.relative_to(new / d)
            if patched.is_file():
                (relocated if d in RELOCATED_FROM else sources).append(patched.resolve())
            else:
                sources.append(f.resolve())
        assemble(java_cp, sources, out / name)
    seven = [p.resolve() for d in ('smali_classes7', 'smali_classes3') for p in (ce / d).rglob('*.smali')]
    assemble(java_cp, by_path(seven + relocated), out / 'classes7.dex')
    assemble(java_cp, by_path(p.resolve() for p in (ce / 'smali_classes8').rglob('*.smali')), out / 'classes8.dex')
    for f in out.glob('*.list'):
        f.unlink()


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ('apkm', 'ce047', 'apktool', 'apkeditor', 'work', 'output'):
        cli.add_argument('--' + name, required=True)
    a = cli.parse_args()
    pins = json.loads((HERE / 'inputs.json').read_text())
    work, output = Path(a.work).resolve(), Path(a.output).resolve()
    if work.exists() or output.exists():
        raise SystemExit('work directory and output must not exist yet')
    for f, key in ((a.ce047, 'ce047Apk'), (a.apktool, 'apktool'), (a.apkeditor, 'apkeditor')):
        check(f, pins[key], key)
    for f in sorted(p for p in DATA.rglob('*') if p.is_file()):
        name = f.relative_to(DATA).as_posix()
        check(f, pins['data'][name], 'data/' + name)
    work.mkdir(parents=True)
    output.parent.mkdir(parents=True, exist_ok=True)

    # 1. splits and merge
    splits = work / 'splits'
    splits.mkdir()
    with zipfile.ZipFile(a.apkm) as z:
        for name in SPLITS:
            (splits / name).write_bytes(z.read(name))
            check(splits / name, pins['splits'][name], name)
    merged = work / 'twitch-32.5.0-merged.apk'
    run('java', '-jar', Path(a.apkeditor).resolve(), 'm', '-i', splits, '-o', merged)
    check(merged, pins['mergedBase'], 'merged Twitch 32.5.0')

    # 2. decode (code only)
    new, old = work / 'twitch', work / 'ce047'
    run('java', '-jar', Path(a.apktool).resolve(), 'd', '-r', '-f', '-o', new, merged)
    run('java', '-jar', Path(a.apktool).resolve(), 'd', '-r', '-f', '-o', old, Path(a.ce047).resolve())

    # 3. BTTV CE classes for 32.5.0
    ce, hooked = work / 'ce', work / 'hooked'
    py('remap_ce.py', old, new, DATA / 'ce-remap-32.4.0-to-32.5.0.json', DATA / 'resid-map-32.4.0-to-32.5.0.json', ce,
       DATA / 'stock-in-ce047-dex7.txt', DATA / 'known-unresolved.txt')
    with zipfile.ZipFile(merged) as z:
        (work / 'index.android.bundle').write_bytes(z.read('assets/index.android.bundle'))
    py('repin_gate.py', ce / 'smali_classes7/bttv/port/TimestampAssets.smali', work / 'index.android.bundle')
    py('set_ce_version.py', ce, pins['previousVersion'], pins['version'])
    py('settings_0481.py', ce)
    py('apply_hooks.py', DATA / 'hooks-32.5.0.json', new, hooked)

    # 4. DEX
    classes = work / 'asm'
    classes.mkdir()
    apktool = str(Path(a.apktool).resolve())
    run('javac', '-cp', apktool, '-d', classes, TOOLS / 'Twitch32Assemble.java')
    dex = work / 'dex'
    build_dex(apktool + os.pathsep + str(classes), new, hooked, ce, dex)
    with zipfile.ZipFile(merged) as z:
        (dex / 'classes6.dex').write_bytes(z.read('classes6.dex'))

    # 5. identity
    stock, ident = work / 'stock-identity', work / 'identity'
    stock.mkdir()
    ident.mkdir()
    with zipfile.ZipFile(merged) as z:
        for name, out in (('AndroidManifest.xml', 'AndroidManifest.xml'), ('resources.arsc', 'resources.arsc'),
                          ('res/mipmap-anydpi-v21/ic_launcher.xml', 'ic_launcher.xml')):
            (stock / out).write_bytes(z.read(name))
    py('identity.py', 'manifest', stock / 'AndroidManifest.xml', ident / 'AndroidManifest.xml')
    py('identity.py', 'arsc', stock / 'resources.arsc', ident / 'resources.arsc')
    py('identity.py', 'adaptive', stock / 'ic_launcher.xml', ident / 'ic_launcher.xml')

    # 6. pack
    py('pack.py', merged, ident, dex, DATA / 'bttv32-timestamps.js', Path(a.ce047).resolve(), output)
    actual = sha(output)
    print('output', output, actual)
    if actual != pins['expectedUnsigned'].upper():
        raise SystemExit('output differs from the expected build (expected %s)' % pins['expectedUnsigned'])
    print('PASS: identical to the published unsigned build. Sign it with sign.ps1 or apksigner.')


if __name__ == '__main__':
    main()
