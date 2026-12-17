"""Re-pin the CE bundle gate (bttv/port/TimestampAssets) carried over from the 0.47.0-beta APK
(Twitch 32.4.0 Hermes bundle) to the Twitch 32.5.0 bundle. The gate is not relaxed: it still requires the exact size and SHA-256.

Usage: repin_gate.py <TimestampAssets.smali> <stock 32.5.0 index.android.bundle>
Refuses unless the 32.4.0 pins occur exactly as expected (2 hash strings, 1 size constant).
"""
import hashlib
import os
import sys

OLD_SHA = '5af83456a314329adf219e2e308b1a94c9891f16cd40af0fba3dcbd6851b3408'
OLD_SIZE = 33604172


def main(smali, bundle):
    data = open(bundle, 'rb').read()
    new_sha, new_size = hashlib.sha256(data).hexdigest(), len(data)
    text = open(smali).read()
    size_line = 'const-wide/32 v5, %s' % hex(OLD_SIZE)
    if text.count(OLD_SHA) != 2 or text.count(size_line) != 1:
        raise SystemExit('unexpected gate shape: %d hash, %d size' % (text.count(OLD_SHA), text.count(size_line)))
    if new_size >= 2 ** 31:
        raise SystemExit('size does not fit const-wide/32')
    text = text.replace(OLD_SHA, new_sha).replace(size_line, 'const-wide/32 v5, %s' % hex(new_size))
    open(smali, 'w').write(text)
    print('gate pinned to', new_sha, new_size, 'bytes')


if __name__ == '__main__':
    main(*sys.argv[1:3])
