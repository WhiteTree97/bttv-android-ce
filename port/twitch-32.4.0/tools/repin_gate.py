"""Re-pin the CE bundle gate (bttv/port/TimestampAssets) from the Twitch 32.3.0 Hermes bundle
to the 32.4.0 one. The gate is not relaxed: it still requires the exact size and SHA-256.

Usage: repin_gate.py <TimestampAssets.smali> <stock 32.4.0 index.android.bundle>
Refuses unless the 32.3.0 pins occur exactly as expected (2 hash strings, 1 size constant).
"""
import hashlib
import os
import sys

OLD_SHA = '1986c8118e48c9e70c4824558773711e7c19ab46695b796a31dfd8b5a3e9672e'
OLD_SIZE = 31780176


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
