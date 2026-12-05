"""Set the CE updater version (UpdateIdentity.CE_VERSION and its one inlined copy in
UpdateVerifier) in the remapped CE smali. Refuses unless the old version occurs exactly twice."""
import sys
from pathlib import Path

root, old, new = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
files = [root / 'smali_classes8/bttv/updater/UpdateIdentity.smali', root / 'smali_classes8/bttv/updater/UpdateVerifier.smali']
needle = '"%s"' % old
hits = sum(f.read_text().count(needle) for f in files)
others = [p for p in root.rglob('*.smali') if p not in files and needle in p.read_text()]
if hits != 2 or others:
    raise SystemExit('unexpected CE version occurrences: %d %s' % (hits, others))
for f in files:
    f.write_text(f.read_text().replace(needle, '"%s"' % new))
print('CE_VERSION', old, '->', new)
