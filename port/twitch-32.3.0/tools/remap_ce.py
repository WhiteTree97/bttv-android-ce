"""Carry the BTTV CE classes of 0.45.0-beta (Twitch 32.0.0) over to Twitch 32.3.0.

Input: apktool-decoded smali of the 0.45.0-beta APK and of the stock 32.3.0 base APK.
1. Select exactly the CE classes (bttv.*, Bttv32*, their lambdas).
2. Rewrite obfuscated Twitch class names, renamed members and changed resource IDs (one pass,
   simultaneous, so swapped names such as dki->vji / vji->oji cannot chain).
3. Apply structural rewrites for members that no longer exist (pjl.l setter -> field write).
4. Verify statically: every class, method and field CE references must exist in 32.3.0
   (searching superclasses and interfaces) or belong to the Android/Java platform.

Usage: remap_ce.py <old-decoded> <new-decoded> <remap.json> <resid-map.json> <out-dir> [known-unresolved.txt]
Exit status 1 if verification finds anything unresolved (other than exactly the known list, if given).
"""
import json
import os
import re
import sys
from pathlib import Path

CE_PREFIX = ('Lbttv/', 'LBttv32', 'L-$$Lambda$Bttv32')
PLATFORM = ('Landroid/', 'Ljava/', 'Ljavax/', 'Ldalvik/', 'Lorg/json/', 'Lorg/xml/', 'Lorg/w3c/',
            'Lsun/', 'Llibcore/', 'Lorg/xmlpull/', 'Lorg/apache/http/')
TYPE = re.compile(r'(?<![\w$/-])L[\w$/-]+;')
MREF = re.compile(r'(L[\w$/-]+;)->([\w$<>-]+)(\([^)]*\)\S+)')
FREF = re.compile(r'(L[\w$/-]+;)->([\w$-]+):(\S+)')
RESID = re.compile(r'0x7f[0-9a-f]{6}\b')
SETTER = re.compile(r'invoke-virtual \{(\w+), (\w+)\}, Lpjl;->l\(Lvox;\)V')


def is_ce(dex, name):
    # 0.45.0-beta layout: DEX7 and DEX8 are CE (CE classes, bundled OkHttp under com/bttv/badgehttp,
    # apksig for the updater), except the stock n56 that 32.0 relocated into DEX7. DEX3 holds the
    # picker still pipeline (Bttv32StillPipeline and its lambda) beside stock classes.
    if dex in ('smali_classes7', 'smali_classes8'):
        return name != 'Ln56;'
    return name.startswith(CE_PREFIX)


def smali_files(root):
    for d in sorted(Path(root).glob('smali*')):
        for p in d.rglob('*.smali'):
            yield d.name, p


def class_name(path_text):
    m = re.match(r'\.class[^\n]* (L[^;]+;)', path_text)
    return m.group(1) if m else None


def index(root):
    classes = {}
    for _, p in smali_files(root):
        text = p.read_text(errors='replace')
        name = class_name(text)
        if not name:
            continue
        sup = re.search(r'^\.super (L[^;]+;)', text, re.M)
        classes[name] = {
            'super': sup.group(1) if sup else None,
            'ifaces': re.findall(r'^\.implements (L[^;]+;)', text, re.M),
            'methods': set(re.findall(r'^\.method [^\n]*?([\w$<>-]+\([^)]*\)\S+)$', text, re.M)),
            'fields': set(re.findall(r'^\.field [^\n]*?([\w$-]+:\S+)(?: =.*)?$', text, re.M)),
        }
    return classes


def has(classes, owner, member, kind, seen=None):
    seen = seen or set()
    if owner in seen:
        return False
    seen.add(owner)
    c = classes.get(owner)
    if c is None:
        return owner.startswith(PLATFORM) or owner.startswith('Lkotlin/')  # platform: trust
    if member in c[kind]:
        return True
    for nxt in [c['super']] + c['ifaces']:
        if nxt and has(classes, nxt, member, kind, seen):
            return True
    return False


def remap_text(text, cmap, members, resids, notes):
    def setter(m):
        builder, value = m.groups()
        notes.append('pjl.l setter -> iput kjl.e')
        return 'iput-object %s, %s, Lpjl;->e:Lvox;' % (value, builder)
    text = SETTER.sub(setter, text)
    for old, new in members.items():
        text = text.replace(old, '\0' + new + '\0')   # protect from the class pass

    def cls(m):
        return cmap.get(m.group(0), m.group(0))
    parts = text.split('\0')
    for i in range(0, len(parts), 2):
        parts[i] = TYPE.sub(cls, parts[i])
    text = ''.join(parts)
    return RESID.sub(lambda m: resids.get(m.group(0), m.group(0)), text)


def main(old_root, new_root, remap_path, resid_path, out_dir, known=None):
    remap = json.load(open(remap_path))
    cmap, members = remap['classes'], remap['members']
    resids = {'0x' + k: '0x' + v['new'] for k, v in json.load(open(resid_path)).items() if v.get('new')}
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=False)
    selected, notes = {}, []
    for dex, p in smali_files(old_root):
        text = p.read_text(errors='replace')
        name = class_name(text)
        if name and is_ce(dex, name):
            new_text = remap_text(text, cmap, members, resids, notes)
            rel = Path(dex) / p.relative_to(Path(old_root) / dex)
            (out / rel).parent.mkdir(parents=True, exist_ok=True)
            (out / rel).write_text(new_text)
            selected[name] = (dex, new_text)
    print('CE classes rewritten:', len(selected), ' structural rewrites:', len(notes))

    classes = index(new_root)
    ce = {n: {'super': None, 'ifaces': [], 'methods': set(re.findall(r'^\.method [^\n]*?([\w$<>-]+\([^)]*\)\S+)$', t, re.M)),
              'fields': set(re.findall(r'^\.field [^\n]*?([\w$-]+:\S+)(?: =.*)?$', t, re.M))}
          for n, (_, t) in selected.items()}
    for n, (_, t) in selected.items():
        sup = re.search(r'^\.super (L[^;]+;)', t, re.M)
        ce[n]['super'] = sup.group(1) if sup else None
        ce[n]['ifaces'] = re.findall(r'^\.implements (L[^;]+;)', t, re.M)
    for n in sorted(set(selected) & set(classes)):
        problems_dup = 'duplicate: %s already exists in 32.3.0' % n
        print('DUPLICATE', n)
    duplicates = sorted(set(selected) & set(classes))
    universe = dict(classes)
    universe.update(ce)
    problems = {'duplicate class (exists in 32.3.0): ' + d for d in duplicates}
    for n, (_, t) in selected.items():
        for line in t.split('\n'):
            s = line.strip()
            if s.startswith(('.line', '.source', '#', '.param', '.local ', '.end local')) or s.startswith('const-string'):
                continue
            for owner, member, sig in MREF.findall(s):
                if not has(universe, owner, member + sig, 'methods'):
                    problems.add('%s: method %s->%s%s' % (n, owner, member, sig))
            for owner, member, typ in FREF.findall(s):
                if '(' in member:
                    continue
                if not has(universe, owner, member + ':' + typ, 'fields'):
                    problems.add('%s: field %s->%s:%s' % (n, owner, member, typ))
            for typ in TYPE.findall(s):
                if typ not in universe and not typ.startswith(PLATFORM) and not typ.startswith('Lkotlin/'):
                    problems.add('%s: type %s' % (n, typ))
    report = {'classes': len(selected), 'rewrites': notes, 'problems': sorted(problems)}
    (out / 'remap-report.json').write_text(json.dumps(report, indent=1))
    for p in sorted(problems):
        print('UNRESOLVED', p)
    if known:
        expected = set(open(known).read().split('\n')) - {''}
        found = set('UNRESOLVED %s' % p for p in problems)
        if found == expected:
            print('PASS', len(problems), 'unresolved references, all known (optional OkHttp/Okio platform classes)')
            return 0
        print('FAIL unresolved references differ from', known)
        return 1
    print('PASS' if not problems else 'FAIL', len(problems), 'unresolved references')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main(*sys.argv[1:7]))
