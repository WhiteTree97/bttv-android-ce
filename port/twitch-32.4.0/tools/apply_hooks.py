"""Apply hooks-32.4.0.json to stock Twitch 32.4.0 smali.

  apply_hooks.py --pin   <spec.json> <new-decoded>              record stock SHA-256 of each touched
                                                               method and class file into the spec
  apply_hooks.py         <spec.json> <new-decoded> <out-dir>    write patched copies of the touched
                                                               smali files (same relative paths)

Rules enforced: the stock method text must match its pin; each anchor must occur at least
`occurrence` times; labels in snippets either start with :bttv_ (defined exactly once in the
snippets of that method) or already exist in the stock method; the class-level addition requires a
pinned stock class file and refuses an existing method of the same name.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

LABEL = re.compile(r':[\w$]+')


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest().upper()


def locate(root, cls):
    rel = cls[1:-1] + '.smali'
    hits = [d / rel for d in sorted(Path(root).glob('smali*')) if (d / rel).exists()]
    if len(hits) != 1:
        raise SystemExit('class %s found %d times' % (cls, len(hits)))
    return hits[0]


def span(text, sig):
    hits = [m.start() for m in re.finditer(r'^\.method [^\n]*? ' + re.escape(sig) + r'$', text, re.M)]
    if len(hits) != 1:
        raise SystemExit('method %s found %d times' % (sig, len(hits)))
    s = hits[0]
    e = text.index('.end method', s) + len('.end method')
    return s, e


def patch_method(body, entry):
    lines = body.split('\n')
    stock_labels = {l.strip() for l in lines if re.fullmatch(r'\s*:[\w$]+', l)}
    if 'locals' in entry:
        idx = [i for i, l in enumerate(lines) if l.strip().startswith('.locals ')]
        if len(idx) != 1:
            raise SystemExit('locals line not unique')
        lines[idx[0]] = '    .locals %d' % entry['locals']
    own = []
    for op in entry['ops']:
        own += [l for l in op['lines'] if re.fullmatch(r':[\w$]+', l)]
    for label in set(own):
        if not label.startswith(':bttv_') or own.count(label) != 1 or label in stock_labels:
            raise SystemExit('bad CE label %s' % label)
    for op in entry['ops']:
        for l in op['lines']:
            for label in LABEL.findall(l.split(',')[-1] if ', :' in l else ''):
                if not label.startswith(':bttv_') and label not in stock_labels:
                    raise SystemExit('snippet uses missing stock label ' + label)
    # apply ops from the bottom up so earlier indices stay valid
    resolved = []
    for op in entry['ops']:
        positions = [i for i, l in enumerate(lines) if l.strip() == op['anchor']]
        if len(positions) < op['occurrence']:
            raise SystemExit('anchor missing: ' + op['anchor'])
        i = positions[op['occurrence'] - 1]
        if op['where'] == 'after':
            j, skipped = i + 1, 0
            while skipped < op.get('skip', 0):  # skip N following code lines (debug lines don't count)
                s = lines[j].strip()
                if s and not s.startswith(('.line', '.local', '.end local')):
                    skipped += 1
                j += 1
            insert_at = j
        else:
            insert_at = i
        resolved.append((insert_at, op))
    for insert_at, op in sorted(resolved, key=lambda x: -x[0]):
        block = ['', '    # BTTV CE: ' + entry['feature']] + ['    ' + l for l in op['lines']] + ['']
        lines[insert_at:insert_at] = block
    return '\n'.join(lines)


def main(argv):
    pin = argv[0] == '--pin'
    if pin:
        argv = argv[1:]
    spec_path, root = Path(argv[0]), Path(argv[1])
    spec = json.loads(spec_path.read_text())
    files = {}
    for entry in spec['methods']:
        path = locate(root, entry['class'])
        files.setdefault(path, path.read_text())
        text = files[path]
        s, e = span(text, entry['method'])
        if pin:
            entry['stockSha256'] = sha(text[s:e])
            continue
        if sha(text[s:e]) != entry['stockSha256']:
            raise SystemExit('stock method changed: %s %s' % (entry['class'], entry['method']))
        files[path] = text[:s] + patch_method(text[s:e], entry) + text[e:]
    for entry in spec['classes']:
        path = locate(root, entry['class'])
        if pin:
            entry['stockSha256'] = sha(path.read_text())
            continue
        if sha(path.read_text()) != entry['stockSha256']:
            raise SystemExit('stock class changed: ' + entry['class'])
        text = files.get(path, path.read_text())
        name = entry['method'][0].split()[-1].split('(')[0]
        if re.search(r'^\.method [^\n]* ' + re.escape(name) + r'\(', text, re.M):
            raise SystemExit('method already exists: ' + name)
        super_line = re.search(r'^\.super [^\n]*\n', text, re.M)
        text = text[:super_line.end()] + '.implements %s\n' % entry['implements'] + text[super_line.end():]
        files[path] = text.rstrip('\n') + '\n\n# BTTV CE: ' + entry['feature'] + '\n' + '\n'.join(entry['method']) + '\n'
    if pin:
        spec_path.write_text(json.dumps(spec, indent=1) + '\n')
        print('pinned', len(spec['methods']), 'methods and', len(spec['classes']), 'classes')
        return
    out = Path(argv[2])
    for path, text in files.items():
        target = out / path.relative_to(root)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text)
        print('patched', path.relative_to(root))


if __name__ == '__main__':
    main(sys.argv[1:])
