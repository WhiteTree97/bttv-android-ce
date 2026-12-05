"""Add the BTTV CE maintainer to the in-app credits (remapped CE smali, before build_dex).

- bttv/port/CreditsData: WhiteTree97 (https://github.com/WhiteTree97) becomes the first contributor;
  the static initialiser is regenerated from the existing NAMES/PROFILES lists, order kept.
- bttv/port/SettingsParity: the Credits & Contributors text names the CE maintainer.
Idempotent: stops if the maintainer is already present. Every anchor must occur exactly once.

Usage: credits_33d.py <smali root, e.g. ce323/smali_classes7>
"""
import os
import re
import sys

NAME, PROFILE = 'WhiteTree97', 'https://github.com/WhiteTree97'
OLD_TEXT = ('BTTV CE is an unofficial community fork of BTTV Android, created by FoseFx and contributors. ')
NEW_TEXT = ('BTTV CE is an unofficial community fork of BTTV Android, created by FoseFx and contributors. '
            'BTTV CE is maintained by WhiteTree97. ')


def arrays(clinit):
    out = []
    for block in clinit.split('sput-object')[:2]:
        pairs = re.findall(r'const-string v(\d+), "((?:[^"\\]|\\.)*)"', block)
        values = [v for _, v in sorted(pairs, key=lambda p: int(p[0]))]
        regs = sorted(int(r) for r, _ in pairs)
        if regs != list(range(regs[0], regs[0] + len(pairs))):
            raise SystemExit('unexpected register layout in CreditsData')
        out.append(values)
    return out


def clinit(names, profiles):
    lines = ['.method static constructor <clinit>()V', '    .locals %d' % (max(len(names), len(profiles)) + 1), '']
    for field, values in (('NAMES', names), ('PROFILES', profiles)):
        for i, v in enumerate(values):
            lines += ['    const-string v%d, "%s"' % (i, v), '']
        lines += ['    filled-new-array/range {v0 .. v%d}, [Ljava/lang/String;' % (len(values) - 1), '',
                  '    move-result-object v0', '',
                  '    sput-object v0, Lbttv/port/CreditsData;->%s:[Ljava/lang/String;' % field, '']
    return '\n'.join(lines + ['    return-void', '.end method'])


def main(root):
    path = os.path.join(root, 'bttv/port/CreditsData.smali')
    s = open(path, encoding='utf-8').read()
    start = s.index('.method static constructor <clinit>()V')
    end = s.index('.end method', start) + len('.end method')
    names, profiles = arrays(s[start:end])
    if len(names) != len(profiles):
        raise SystemExit('NAMES/PROFILES length differ: %d/%d' % (len(names), len(profiles)))
    if NAME in names:
        raise SystemExit('maintainer already credited')
    names, profiles = [NAME] + names, [PROFILE] + profiles
    open(path, 'w', encoding='utf-8').write(s[:start] + clinit(names, profiles) + s[end:])

    path = os.path.join(root, 'bttv/port/SettingsParity.smali')
    s = open(path, encoding='utf-8').read()
    if s.count(OLD_TEXT) != 1:
        raise SystemExit('credits text anchor found %d times' % s.count(OLD_TEXT))
    open(path, 'w', encoding='utf-8').write(s.replace(OLD_TEXT, NEW_TEXT))
    print('credits: %d contributors, maintainer first' % len(names))


if __name__ == '__main__':
    main(sys.argv[1])
