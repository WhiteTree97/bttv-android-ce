"""BTTV CE release identity and branding for the Twitch 32.5.0 binary manifest and resource table.

Same rules as the 0.45.0-beta identity; adds the BTTV CE launcher label
(application and ViewerLandingActivity android:label -> literal "BTTV CE") and
the adaptive launcher icon background (stock @color/twitch_purple -> #FF00FAFA, as in 0.45.0-beta).


Applies the identity of the published BTTV CE lineage (31.2-based 0.44.2-beta) to the 32.0 port:

* package tv.twitch.android.app -> tv.twitch.bttvandroid.app, together with every manifest value
  that Android keys on the package: provider authorities, the signature-level receiver permission
  and the Amazon login callback host (the same set as the 31.2 AndroidManifest.xml.patch, plus the
  32.0 CrossAppContextProvider authority). Component class names are left untouched.
* versionCode 3205006 -> 1208000380 and versionName 32.5.0 -> 0.48.0-beta (32.0 port: 3200006 -> 1208000350, 0.45.0-beta).
* one new uses-permission android.permission.REQUEST_INSTALL_PACKAGES (Android's installer prompt
  for the in-app updater; 31.2 declared the same permission).
* resources.arsc package name, as in the published 31.2 release (same length-fixed field).

Every other manifest element and attribute is checked to be unchanged.
"""
import struct
import sys

OLD = 'tv.twitch.android.app'
NEW = 'tv.twitch.bttvandroid.app'
STOCK_CODE = 3205006
STOCK_NAME = '32.5.0'
VERSION_CODE = 1208000380
VERSION_NAME = '0.48.0-beta'
LABEL = 'BTTV CE'
APP_NAME = 0x7F1500EE  # @string/app_name in 32.5.0 (32.4.0: 0x7F1500F6)
LANDING = 'tv.twitch.android.feature.viewer.landing.ViewerLandingActivity'
STOCK_BACKGROUND = 0x7F0606EA  # @color/twitch_purple in 32.5.0 and 32.4.0 (32.3.0 used @color/black)
BTTV_BACKGROUND = 0xFF00FAFA
# CE settings screen, declared exactly as in 0.45.0-beta (not exported).
CE_ACTIVITY = 'bttv.port.CeSettingsActivity'
INSTALL = 'android.permission.REQUEST_INSTALL_PACKAGES'
ANDROID = 'http://schemas.android.com/apk/res/android'
NO_INDEX = 0xFFFFFFFF
RENAMED = [OLD] + [OLD + '.' + s for s in (
    'DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION', 'firebaseinitprovider', 'provider', 'androidx-startup',
    'fileprovider', 'SentryInitProvider', 'SentryPerformanceProvider', 'SentryNdkPreloadProvider',
    'backgrounddetector')] + ['com.amazon.identity.auth.device.%s.%s' % (p, OLD)
                              for p in ('MapInfoProvider', 'CrossAppContextProvider')]


def require(ok, message):
    if not ok:
        raise SystemExit('identity_33d: ' + message)


def chunks(data, at):
    while at < len(data):
        kind, header, size = struct.unpack_from('<HHI', data, at)
        require(8 <= header <= size <= len(data) - at and size % 4 == 0, 'invalid AXML chunk')
        yield kind, header, at, size
        at += size


def read_pool(data):
    require(struct.unpack_from('<HHI', data) == (3, 8, len(data)), 'expected a complete binary XML file')
    kind, header, size = struct.unpack_from('<HHI', data, 8)
    require((kind, header) == (1, 28), 'expected the XML string pool first')
    pool = data[8:8 + size]
    count, styles, flags, start, style_start = struct.unpack_from('<IIIII', pool, 8)
    require(styles == 0 and style_start == 0 and flags & ~0x100 == 0, 'expected an unstyled, unsorted pool')
    utf8 = bool(flags & 0x100)
    strings = []
    for offset in struct.unpack_from('<%dI' % count, pool, 28):
        at = start + offset
        if utf8:
            def length(pos):
                return (((pool[pos] & 0x7F) << 8) | pool[pos + 1], pos + 2) if pool[pos] & 0x80 else (pool[pos], pos + 1)
            _, at = length(at)
            n, at = length(at)
            strings.append(pool[at:at + n].decode('utf-8'))
        else:
            n = struct.unpack_from('<H', pool, at)[0]
            require(n < 0x8000, 'long UTF-16 string')
            strings.append(pool[at + 2:at + 2 + 2 * n].decode('utf-16le'))
    return size, utf8, strings


def encode_pool(strings, utf8):
    offsets, body = [], bytearray()
    for s in strings:
        offsets.append(len(body))
        if utf8:
            raw = s.encode('utf-8')
            for n in (len(s), len(raw)):
                require(n < 0x8000, 'long UTF-8 string')
                body += bytes([0x80 | (n >> 8), n & 0xFF]) if n > 0x7F else bytes([n])
            body += raw + b'\0'
        else:
            require(len(s) < 0x8000, 'long UTF-16 string')
            body += struct.pack('<H', len(s)) + s.encode('utf-16le') + b'\0\0'
    body += b'\0' * (-len(body) % 4)
    start = 28 + 4 * len(strings)
    header = struct.pack('<HHIIIIII', 1, 28, start + len(body), len(strings), 0, 0x100 if utf8 else 0, start, 0)
    return header + struct.pack('<%dI' % len(strings), *offsets) + bytes(body)


def elements(data, strings):
    for kind, header, at, size in chunks(data, 8 + struct.unpack_from('<I', data, 12)[0]):
        if kind != 0x0102:
            continue
        _, name, start, width, count = struct.unpack_from('<IIHHH', data, at + header)
        require(start == 20 and width == 20, 'unexpected attribute layout')
        attrs = []
        for i in range(count):
            pos = at + header + start + width * i
            ns, key, raw, value_len, zero, typ, value = struct.unpack_from('<IIIHBBI', data, pos)
            require(value_len == 8 and zero == 0, 'invalid typed attribute')
            attrs.append((pos, strings[key], raw, typ, value))
        yield at, strings[name], attrs


def manifest(data):
    data = bytes(data)
    old_size, utf8, strings = read_pool(data)
    for s in strings:
        if OLD in s and s not in RENAMED:
            # Fully qualified component class names under tv.twitch.android.app.* stay as they are.
            require(s.startswith(OLD + '.') and any(part[:1].isupper() for part in s.split('.')),
                    'unexpected package-bearing manifest value ' + s)
    missing = [s for s in RENAMED if s not in strings]
    require(not missing, 'expected manifest values missing: %s' % missing)
    renamed = [s.replace(OLD, NEW) if s in RENAMED else s for s in strings]
    require(VERSION_NAME not in strings and INSTALL not in strings and LABEL not in strings and
            CE_ACTIVITY not in strings, 'identity strings already present')
    name_index, install_index, label_index = len(renamed), len(renamed) + 1, len(renamed) + 2
    activity_index = len(renamed) + 3
    renamed += [VERSION_NAME, INSTALL, LABEL, CE_ACTIVITY]
    pool = encode_pool(renamed, utf8)
    out = bytearray(data[:8] + pool + data[8 + old_size:])

    ns = strings.index(ANDROID)
    tag_uses, attr_name = strings.index('uses-permission'), strings.index('name')
    edits = {'versionCode': 0, 'versionName': 0, 'label': 0}
    first_permission = None
    for at, tag, attrs in elements(bytes(out), renamed):
        for pos, key, raw, typ, value in attrs:
            if tag == 'manifest' and key == 'versionCode':
                require(typ == 0x10 and value == STOCK_CODE, 'unexpected versionCode')
                struct.pack_into('<I', out, pos + 16, VERSION_CODE)
                edits['versionCode'] += 1
            elif tag == 'manifest' and key == 'versionName':
                require(typ == 0x03 and renamed[value] == STOCK_NAME, 'unexpected versionName')
                struct.pack_into('<I', out, pos + 8, name_index)
                struct.pack_into('<I', out, pos + 16, name_index)
                edits['versionName'] += 1
        if tag == 'application' or (tag == 'activity' and any(
                key == 'name' and typ == 0x03 and renamed[value] == LANDING for _, key, _, typ, value in attrs)):
            for pos, key, raw, typ, value in attrs:
                if key == 'label':
                    require(typ == 0x01 and value == APP_NAME, 'unexpected label on ' + tag)
                    struct.pack_into('<IHBBI', out, pos + 8, label_index, 8, 0, 0x03, label_index)
                    edits['label'] += 1
        if tag == 'uses-permission' and first_permission is None:
            first_permission = at
    require(edits == {'versionCode': 1, 'versionName': 1, 'label': 2} and first_permission,
            'manifest attributes not found: %s' % edits)

    start = struct.pack('<HHIIIIIHHHHHH', 0x0102, 16, 56, 0, NO_INDEX, NO_INDEX, tag_uses, 20, 20, 1, 0, 0, 0)
    start += struct.pack('<IIIHBBI', ns, attr_name, install_index, 8, 0, 0x03, install_index)
    end = struct.pack('<HHIIIII', 0x0103, 16, 24, 0, NO_INDEX, NO_INDEX, tag_uses)
    out[first_permission:first_permission] = start + end
    struct.pack_into('<I', out, 4, len(out))

    # CE settings activity, inserted as the last child of <application>.
    tag_activity, attr_exported = renamed.index('activity'), renamed.index('exported')
    app_end = [at for kind, header, at, size in chunks(bytes(out), 8 + struct.unpack_from('<I', out, 12)[0])
               if kind == 0x0103 and renamed[struct.unpack_from('<I', out, at + 20)[0]] == 'application']
    require(len(app_end) == 1, 'expected one </application>')
    start = struct.pack('<HHIIIIIHHHHHH', 0x0102, 16, 76, 0, NO_INDEX, NO_INDEX, tag_activity, 20, 20, 2, 0, 0, 0)
    start += struct.pack('<IIIHBBI', ns, attr_name, activity_index, 8, 0, 0x03, activity_index)
    start += struct.pack('<IIIHBBI', ns, attr_exported, NO_INDEX, 8, 0, 0x12, 0)
    end = struct.pack('<HHIIIII', 0x0103, 16, 24, 0, NO_INDEX, NO_INDEX, tag_activity)
    out[app_end[0]:app_end[0]] = start + end
    struct.pack_into('<I', out, 4, len(out))

    # Everything else is unchanged: same elements in the same order with the same attribute values.
    def view(blob):
        _, _, pool_strings = read_pool(blob)
        return [(tag, [(key, typ, pool_strings[value] if typ == 0x03 else value) for _, key, _, typ, value in attrs])
                for _, tag, attrs in elements(blob, pool_strings)]
    before, after = view(data), view(bytes(out))
    inserted = ('uses-permission', [('name', 0x03, INSTALL)])
    require(after.count(inserted) == 1, 'install permission not inserted once')
    after.remove(inserted)
    activity = ('activity', [('name', 0x03, CE_ACTIVITY), ('exported', 0x12, 0)])
    require(after.count(activity) == 1, 'CE settings activity not inserted once')
    after.remove(activity)
    def expected(item):
        tag, attrs = item
        new = []
        for key, typ, value in attrs:
            if typ == 0x03 and value in RENAMED:
                value = value.replace(OLD, NEW)
            if tag == 'manifest' and key == 'versionCode':
                value = VERSION_CODE
            if tag == 'manifest' and key == 'versionName':
                value = VERSION_NAME
            if key == 'label' and typ == 0x01 and value == APP_NAME and (tag == 'application' or (
                    tag == 'activity' and ('name', 0x03, LANDING) in attrs)):
                typ, value = 0x03, LABEL
            new.append((key, typ, value))
        return tag, new
    require([expected(item) for item in before] == after, 'unintended manifest change')
    return bytes(out)


def resources(data):
    data = bytearray(data)
    require(struct.unpack_from('<HHI', data)[:2] == (2, 12), 'expected a resource table')
    _, _, size = struct.unpack_from('<HHI', data, 12)
    pos = 12 + size
    kind, header, _, pid = struct.unpack_from('<HHII', data, pos)
    require(kind == 0x0200 and pid == 0x7F, 'expected the app package chunk')
    field = data[pos + 12:pos + 12 + 256]
    require(field.decode('utf-16le').rstrip('\0') == OLD, 'unexpected resource package name')
    data[pos + 12:pos + 12 + 256] = NEW.encode('utf-16le').ljust(256, b'\0')
    require(bytes(data).count(OLD.encode('utf-16le')) == 0, 'other resource package references remain')
    return bytes(data)


def adaptive(data):
    data = bytes(data)
    _, _, strings = read_pool(data)
    out = bytearray(data)
    found = 0
    for at, tag, attrs in elements(data, strings):
        if tag != 'background':
            continue
        for pos, key, raw, typ, value in attrs:
            if key == 'drawable':
                require(typ == 0x01 and value == STOCK_BACKGROUND, 'adaptive icon background differs')
                struct.pack_into('<IHBBI', out, pos + 8, NO_INDEX, 8, 0, 0x1C, BTTV_BACKGROUND)
                found += 1
    require(found == 1, 'expected one adaptive icon background')
    return bytes(out)


if __name__ == '__main__':
    kind, source, target = sys.argv[1:4]
    raw = open(source, 'rb').read()
    open(target, 'xb').write({'manifest': manifest, 'arsc': resources, 'adaptive': adaptive}[kind](raw))
    print('PASS', kind, target)
