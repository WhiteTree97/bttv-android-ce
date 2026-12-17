(function (root) {
    'use strict';
    var providers = {bttv: 1, ffz: 2, '7tv': 4};
    var controls = [
        ['Split Chat', 32], ['Show Deleted Messages', 64], ['Always Show Chat Timestamps', 128],
        ['Anonymous Chat (restart required)', 256], ['Auto-Claim Bonus Channel Points', 512]
    ];
    var listeners = new Set(), native;
    var value = 7 | 8 | 512 | 1024 | 2048;
    var staticCatalogs = new WeakMap();


    function read() {
        if (!native) return;
        var next;
        try { next = native.snapshot(); }
        catch (unavailable) { return; }
        if (!Number.isInteger(next) || next < 0 || next >= 4096 || value === next) return;
        var delta = value ^ next;
        value = next;
        listeners.forEach(function (listener) { listener(); });
    }

    function connect(rn) {
        if (native) return true;
        var candidate = rn.NativeModules && rn.NativeModules.BTTV32SettingsParity;
        if (!candidate || typeof candidate.snapshot !== 'function' ||
            typeof candidate.writeQuick !== 'function' || typeof candidate.openEditor !== 'function') return false;
        native = candidate;
        var appEvents = rn.AppState;
        observePreferences(rn, read);
        if (appEvents && typeof appEvents.addEventListener === 'function') {
            appEvents.addEventListener('change', function (status) { if (status === 'active') read(); });
            appEvents.addEventListener('focus', read);
        }
        read();
        return true;
    }

    function observePreferences(rn, listener) {
        var events = rn && rn.DeviceEventEmitter;
        return events && typeof events.addListener === 'function' ? events.addListener('BTTV32SettingsChanged', listener) :
            {remove: function () {}};
    }

    function enabled(provider) { return (value & providers[provider]) !== 0; }
    function mode() { return (value >> 3) & 3; }
    function permits(nativeMotion) { return mode() === 0 || (mode() === 1 && nativeMotion === true); }
    function eligible(item) { return enabled(item.provider) && (mode() !== 3 || !item.animated); }
    // Static mode drops animated emotes; with 7TV Zero-Width Emotes off, overlays stay plain text.
    var filteredCatalogs = [null, new WeakMap(), new WeakMap(), new WeakMap()];
    function catalog(items) {
        var kind = (mode() === 3 ? 1 : 0) | ((value & 1024) === 0 ? 2 : 0);
        if (!kind) return items;
        var filtered = filteredCatalogs[kind].get(items);
        if (!filtered) {
            filtered = new Map();
            items.forEach(function (item, code) {
                if (!item || (!((kind & 1) && item.animated) && !((kind & 2) && item.zeroWidth))) filtered.set(code, item);
            });
            filteredCatalogs[kind].set(items, filtered);
        }
        return filtered;
    }
    function subscribe(listener) {
        listeners.add(listener);
        return function () { listeners.delete(listener); };
    }

    function quickGroup(React, rn, design, timer, shown, press) {
        if (!connect(rn) || !rn.Switch || !design.CoreText || typeof design.useTheme !== 'function') return null;
        var el = React.createElement, colors = design.useTheme().colors;
        var state = React.useSyncExternalStore(subscribe, function () { return value; });
        React.useEffect(function () {
            read();
        }, []);
        function action(label, callback, key) {
            return el(design.Button, {key: key, variant: 'secondary', fullWidth: true,
                accessibilityLabel: label, onPress: callback}, label);
        }
        var rows = controls.map(function (entry) {
            var label = entry[0], bit = entry[1];
            return el(rn.View, {key: bit, style: {minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12}},
                el(rn.View, {style: {flex: 1}}, el(design.CoreText, {type: 'body'}, label)),
                el(rn.Switch, {value: (state & bit) !== 0, accessibilityLabel: label,
                    trackColor: {true: colors.backgroundAccent}, onValueChange: function (next) {
                        native.writeQuick(bit, next);
                    }}));
        });
        return el(rn.View, {style: {gap: 8, padding: 8}},
            el(design.CoreText, {type: 'body', accessibilityRole: 'header'}, 'BTTV CE Quick Settings'),
            shown && action('Sleep Timer', press, 'sleep'), rows,
            action('Highlight Keywords', function () { native.openEditor(false); }, 'highlight'),
            action('Chat Blacklist', function () { native.openEditor(true); }, 'blacklist'),
            action('Open All BTTV CE Settings', function () { timer.openSettings(); }, 'all'));
    }

    root.__bttv32SettingsParity = {connect: connect, observePreferences: observePreferences,
        subscribe: subscribe, get: function () { return value; },
        mode: mode, permits: permits, enabled: enabled, eligible: eligible, catalog: catalog, quickGroup: quickGroup};
}(globalThis));

/* Strictly picker-local admission. Animation eligibility is calculated separately. */
(function (root) {
    'use strict';

    function previewWindow(ordered, visibleRows, foreground) {
        var visible = new Set(), nearby = new Set();
        if (!foreground || !visibleRows.length) return {visible: visible, nearby: nearby};
        var first = ordered.rows.length, last = -1;
        // The caller reuses the ordered row positions until catalog/layout changes.
        for (var key of visibleRows) {
            var entry = ordered.get(key);
            if (!entry) continue;
            first = Math.min(first, entry.index);
            last = Math.max(last, entry.index);
            entry.row.tiles.forEach(function (item) { visible.add(item); });
        }
        if (last < 0) return {visible: visible, nearby: nearby};
        var rows = ordered.rows, ahead = rows[last + 1], behind = rows[first - 1];
        if (ahead) ahead.tiles.slice(0, 2).forEach(function (item) { nearby.add(item); });
        if (behind) behind.tiles.slice(-2).forEach(function (item) { nearby.add(item); });
        return {visible: visible, nearby: nearby};
    }

    function order(rows) {
        var ordered = new Map();
        ordered.rows = Array.from(rows.values());
        ordered.rows.forEach(function (row, index) { ordered.set(row.key, {row: row, index: index}); });
        return ordered;
    }

    root.__bttv32PreviewWindow = {calculate: previewWindow, order: order};
}(globalThis));

/* Local extension for the exact Stage 32B-pinned stock Hermes bundle. */
(function (global) {
    'use strict';
    if (global.__bttv32Timestamps || Object.getOwnPropertyDescriptor(global, '__d')) return;
    global.__bttv32Timestamps = true;

    var CHAT_ROW = 3665;
    var targets = {
        3665: [1, 17, 74, 5, 239, 3666, 523, 525, 1769, 1776, 3667, 3668, 3669, 3670, 3671, 3672, 3673, 3856, 3859, 3857, 3860, 3858, 3861, 2491, 3862, 3863, 3870, 3871, 3872, 3873, 3881, 3882, 3883, 3884, 3886, 3875, 3888, 3889]
    };
    var KEY = 'bttv_always_show_chat_timestamps';
    var preference;

    function getPreference(require) {
        if (preference) return preference;
        var bridge = require(3136);
        if (!bridge.isNativeSettingsAvailable()) return null;
        var settings = bridge.nativeSettingsModule();
        var listeners = new Set();
        var snapshot = {enabled: false, pending: false};
        var loaded = false;

        function publish(enabled, pending) {
            if (snapshot.enabled === enabled && snapshot.pending === pending) return;
            snapshot = {enabled: enabled, pending: pending};
            listeners.forEach(function (listener) { listener(); });
        }
        function read(pending) {
            var enabled = snapshot.enabled;
            try {
                var value = settings.getSetting(KEY);
                loaded = value === 'true' || value === 'false';
                if (loaded) enabled = value === 'true';
            } catch (unavailable) {
                loaded = false;
            }
            publish(enabled, pending);
        }
        function change(next) {
            if (snapshot.pending || typeof next !== 'boolean' || next === snapshot.enabled) return;
            publish(snapshot.enabled, true);
            function finish() { read(false); }
            try { Promise.resolve(settings.setSetting(KEY, String(next))).then(finish, finish); }
            catch (unavailable) { finish(); }
        }
        function subscribe(listener) {
            listeners.add(listener);
            return function () { listeners.delete(listener); };
        }

        read(false);
        global.__bttv32RefreshSettings(require(5), function () { read(false); });
        preference = {
            getSnapshot: function () { return snapshot; },
            getEnabled: function () { return snapshot.enabled; },
            subscribe: subscribe,
            subscribeSetting: function (listener) {
                var unsubscribe = subscribe(listener);
                if (!loaded && !snapshot.pending) read(false);
                return unsubscribe;
            },
            change: change
        };
        return preference;
    }

    function extendChatRow(exports, React, store) {
        var Original = exports.ChatMessageRow;
        if (!Original || Original.$$typeof !== Symbol.for('react.memo')) return;
        exports.ChatMessageRow = React.memo(function TimestampChatRow(props) {
            var enabled = React.useSyncExternalStore(store.subscribe, store.getEnabled);
            var timestamp = props.message && props.message.tmiSentTs;
            // Missing IRC times can be represented by zero. Only ask Twitch to
            // format real, valid millisecond values and preserve its hide rules.
            if (enabled && !props.showTimestamp && !props.hideTimestamp
                    && Number.isFinite(timestamp) && timestamp > 0 && timestamp <= 8640000000000000) {
                return React.createElement(Original, Object.assign({}, props, {showTimestamp: true}));
            }
            return React.createElement(Original, props);
        });
    }

    Object.defineProperty(global, '__d', {
        configurable: true,
        set: function (define) {
            var remaining = 1;
            Object.defineProperty(global, '__d', {configurable: true, writable: true, value: function (factory, id, deps) {
                if (id !== CHAT_ROW) return define.apply(this, arguments);
                var expected = targets[id];
                if (!expected) return define.apply(this, arguments);
                delete targets[id];
                if (--remaining === 0) global.__d = define;
                if (!deps || deps.length !== expected.length || expected.some(function (dep, i) { return deps[i] !== dep; })) {
                    return define.apply(this, arguments);
                }
                var args = Array.prototype.slice.call(arguments);
                args[0] = function (g, require, importDefault, importAll, module) {
                    factory.apply(this, arguments);
                    try {
                        var React = require(74);
                        if (typeof React.useSyncExternalStore !== 'function') return;
                        var store = getPreference(require);
                        if (!store) return;
                        extendChatRow(module.exports, React, store);
                    } catch (unavailable) { /* stock export remains usable */ }
                };
                return define.apply(this, args);
            }});
        }
    });
}(globalThis));

/* Public emote catalogs and immutable presentation-only ranges. No Twitch credentials. */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.__bttv32Static = factory();
}(globalThis, function () {
    'use strict';
    var API = 'https://api.betterttv.net/3/cached/';
    var CDN = 'https://cdn.betterttv.net/emote/';
    var EMPTY = new Map();
    var MAX_BYTES = 4 * 1024 * 1024;
    var TTL = 10 * 60 * 1000, RETRY = 60 * 1000, MAX_CHANNELS = 8;
    // BTTV's global overlay emotes (drawn on top of the emote before them).
    var BTTV_ZERO_WIDTH = ['SoSnowy', 'IceCold', 'SantaHat', 'TopHat', 'ReinDeer', 'CandyCane', 'cvMask', 'cvHazmat'];

    function channel(value) {
        if (typeof value === 'number' && !Number.isSafeInteger(value)) return '';
        return (typeof value === 'number' || typeof value === 'string') && /^[1-9][0-9]{0,19}$/.test(String(value))
            ? String(value) : '';
    }
    function validCode(code) {
        return typeof code === 'string' && code.length > 0 && code.length <= 64 &&
            !/[\s\u0000-\u001f\u007f\ud800-\udfff]/u.test(code);
    }
    function entry(provider, id, code, channelId, source, image, flags) {
        return Object.freeze({
            provider: provider, id: id, code: code, channelId: channelId || null,
            scope: channelId ? 'channel' : 'global', source: source, flags: flags || 0,
            url: image.url, format: image.format, width: image.width || null, height: image.height || null,
            animated: image.animated === true, fallback: image.fallback || null,
            pickerPreview: image.pickerPreview || null, zeroWidth: image.zeroWidth === true
        });
    }
    function parse(data, isChannel, channelId, allowAnimation) {
        var arrays = isChannel ? [data && data.channelEmotes, data && data.sharedEmotes] : [data];
        if (arrays.some(function (a) { return !Array.isArray(a); }) ||
                arrays.reduce(function (n, a) { return n + a.length; }, 0) > 5000) throw Error('catalog_shape');
        var map = new Map();
        arrays.forEach(function (a, index) {
            a.forEach(function (item) {
                if (!item || typeof item.id !== 'string' || !/^[a-f0-9]{24}$/.test(item.id) ||
                        !validCode(item.code)) return;
                var staticPNG = item.imageType === 'png' && (item.animated === false || item.animated === undefined);
                var animatedGIF = allowAnimation && item.imageType === 'gif' &&
                    (item.animated === true || item.animated === undefined);
                var source = isChannel ? (index === 1 ? 'sharedEmotes' : 'channelEmotes') : 'global';
                map.set(item.code, staticPNG || animatedGIF ? entry('bttv', item.id, item.code, channelId, source,
                    {url: CDN + item.id + (animatedGIF ? '/1x' : '/2x'),
                        format: animatedGIF ? 'gif' : 'png', animated: animatedGIF,
                        zeroWidth: !isChannel && BTTV_ZERO_WIDTH.indexOf(item.code) >= 0}) : null);
            });
        });
        return map;
    }
    function trie(map) {
        var head = {next: new Map()};
        map.forEach(function (item, code) {
            if (!item) return;
            var node = head;
            Array.from(code).forEach(function (c) {
                if (!node.next.has(c)) node.next.set(c, {next: new Map()});
                node = node.next.get(c);
            });
            node.item = item;
        });
        return head;
    }
    function combine(maps) {
        var result = new Map();
        maps.forEach(function (map) {
            map.forEach(function (item, code) { result.set(code, item); });
        });
        return result;
    }
    function snapshot(globalMap, localMap) {
        var map = combine([globalMap, localMap]);
        return Object.freeze({tree: trie(map)});
    }
    var EMPTY_SNAPSHOT = snapshot(EMPTY, EMPTY);

    function request(env, url, isChannel, parseResponse, done) {
        var xhr, ended = false;
        function clear(current) {
            current.onload = current.onerror = current.ontimeout = current.onabort = current.onprogress = null;
        }
        function finish(value, ok, reason, http) {
            if (ended) return;
            ended = true;
            if (xhr) clear(xhr);
            done(value, ok, reason, http);
        }
        function load(path, parser, followup) {
            try {
                var current = xhr = new env.XMLHttpRequest();
                function active() { return !ended && xhr === current; }
                current.open('GET', path, true);
                current.withCredentials = false;
                current.timeout = 15000;
                current.setRequestHeader('Accept', 'application/json');
                current.onprogress = function (event) {
                    if (active() && event.loaded > MAX_BYTES) { finish(EMPTY, false, 'oversize'); current.abort(); }
                };
                current.onerror = function () { if (active()) finish(EMPTY, false, 'transport'); };
                current.ontimeout = function () { if (active()) finish(EMPTY, false, 'timeout'); };
                current.onabort = function () { if (active()) finish(EMPTY, false, 'aborted'); };
                current.onload = function () {
                    if (!active()) return;
                    var status = current.status;
                    var http = Number.isInteger(status) && status >= 100 && status <= 599 ? status : undefined;
                    try {
                        if (current.responseURL && current.responseURL !== path) { finish(EMPTY, false, 'origin', http); return; }
                        if (isChannel && status === 404) { finish(EMPTY, true, 'absent', http); return; }
                        if (status !== 200) { finish(EMPTY, false, 'http', http); return; }
                        if (typeof current.responseText !== 'string') { finish(EMPTY, false, 'payload', http); return; }
                        if (current.responseText.length > MAX_BYTES) { finish(EMPTY, false, 'oversize', http); return; }
                        var result = parser(JSON.parse(current.responseText));
                        if (result instanceof Map) finish(result, true, 'response', http);
                        else if (!followup && result && typeof result.parse === 'function') {
                            // The provider constructs the one allowed linked-set URL from a validated set ID.
                            clear(current);
                            load(result.url, result.parse, true);
                        } else finish(EMPTY, false, 'payload', http);
                    } catch (unavailable) { finish(EMPTY, false, 'payload', http); }
                };
                current.send(null);
            } catch (unavailable) { finish(EMPTY, false, 'request'); }
        }
        load(url, parseResponse, false);
        return function () {
            if (ended) return;
            ended = true;
            if (xhr) {
                clear(xhr);
                xhr.abort();
            }
        };
    }

    function createCatalogs(env, otherProviders, allowAnimation) {
        // Lowest to highest within each scope, matching CE's canonical Source priority.
        var providers = (otherProviders || []).concat({
            name: 'bttv',
            globalUrl: API + 'emotes/global',
            channelUrl: function (id) { return API + 'users/twitch/' + id; },
            parse: function (data, id) { return parse(data, !!id, id, allowAnimation); }
        });
        var revision = 0;

        // The verified 31.2 live lookup uses provider-first and global-first per provider.
        var precedence = {'7tv': 0, bttv: 1, ffz: 2};
        var itemFields = ['provider', 'id', 'code', 'scope', 'channelId', 'source', 'flags', 'url',
            'format', 'width', 'height', 'animated', 'fallback', 'pickerPreview', 'zeroWidth'];
        function share(previous, incoming) {
            if (previous === incoming) return previous;
            var same = previous.size === incoming.size, keys = previous.keys();
            incoming.forEach(function (item, code) {
                if (same && keys.next().value !== code) same = false;
                var existing = previous.get(code);
                if (existing === item) return;
                if (existing && item && itemFields.every(function (field) { return existing[field] === item[field]; }))
                    incoming.set(code, existing);
                else same = false;
            });
            return same ? previous : incoming;
        }
        function resource(provider, id) {
            var url = id ? provider.channelUrl(id) : provider.globalUrl;
            var data = EMPTY, until = 0, generation = 0, cancel = null, timer = null;
            var state = pickerState('loading');
            var listeners = new Set();
            function pickerState(value) {
                return Object.freeze({provider: provider.name, scope: id ? 'channel' : 'global',
                    state: value});
            }
            function schedule() {
                if (timer !== null) env.clearTimeout(timer);
                timer = null;
                if (listeners.size && !cancel) timer = env.setTimeout(ensure, Math.max(1, until - env.now()));
            }
            function ensure() {
                if (!listeners.size || cancel) return;
                if (env.now() < until) { schedule(); return; }
                var ticket = ++generation;
                // Protect synchronous constructor/send failures as well as asynchronous completion.
                var complete = false;
                var abort = request(env, url, !!id, function (response) {
                    return provider.parse(response, id);
                }, function (next, ok, reason, http) {
                    complete = true;
                    if (ticket !== generation || !listeners.size) return;
                    cancel = null;
                    var transient = reason === 'transport' || reason === 'timeout' || reason === 'aborted' ||
                        reason === 'request' || (reason === 'http' && (http === 408 || http === 429 || http >= 500));
                    var priorData = data, priorState = state;
                    if (ok || !transient) data = share(data, next);
                    var value = ok ? (next.size ? 'ready' : 'empty') : 'failed';
                    if (state.state !== value) state = pickerState(value);
                    until = env.now() + (ok ? TTL : RETRY);
                    if (data !== priorData || state !== priorState) {
                        revision++;
                        listeners.forEach(function (fn) { fn(); });
                    }
                    schedule();
                });
                if (!complete) cancel = abort;
            }
            return {
                provider: provider.name,
                priority: precedence[provider.name] * 2 + (id ? 0 : 1),
                get: function () { return data; },
                pickerState: function () { return state; },
                subscribe: function (fn) {
                    listeners.add(fn);
                    ensure();
                    return function () {
                        listeners.delete(fn);
                        if (!listeners.size) {
                            ++generation;
                            if (cancel) cancel();
                            cancel = null;
                            if (timer !== null) env.clearTimeout(timer);
                            timer = null;
                        }
                    };
                }
            };
        }
        var globals = providers.map(function (provider) { return resource(provider, ''); });
        var scopes = new Map();
        function makeScope(id) {
            var local = id ? providers.map(function (provider) { return resource(provider, id); }) : [];
            var resources = globals.concat(local);
            var listeners = new Set(), preferenceSubscription, subscriptions = new Map();
            var config = globalThis.__bttv32SettingsParity;
            function activeResources() {
                return currentResources().filter(function (resource) { return config.enabled(resource.provider); });
            }
            function reconcile() {
                var active = activeResources();
                subscriptions.forEach(function (remove, resource) {
                    if (!active.includes(resource)) {
                        subscriptions.delete(resource);
                        remove();
                    }
                });
                active.forEach(function (resource) {
                    if (!subscriptions.has(resource)) subscriptions.set(resource, resource.subscribe(notify));
                });
            }
            var previous = [], current = EMPTY_SNAPSHOT, pickerSnapshot, lastResources;
            var readRevision = -1, preferenceKey = -1;
            function syncInputs() {
                var key = (config.get() & 7) | (config.mode() === 3 ? 8 : 0) | (config.get() & 3072);
                if (readRevision === revision && preferenceKey === key) return false;
                readRevision = revision;
                preferenceKey = key;
                lastResources = activeResources();
                return true;
            }
            function winners(maps) {
                var eligible = new Map();
                maps.forEach(function (map) {
                    map.forEach(function (item, code) { if (item) eligible.set(code, item); });
                });
                return eligible;
            }
            function currentResources() {
                // A concurrent render may still hold a scope evicted before subscription.
                return !id || scopes.get(id) === scope ? resources : globals;
            }
            function read() {
                if (!syncInputs()) return current;
                var maps = lastResources.slice().sort(function (a, b) { return a.priority - b.priority; })
                    .map(function (r) { return config.catalog(r.get()); });
                if (maps.length !== previous.length || maps.some(function (map, i) { return map !== previous[i]; })) {
                    previous = maps;
                    current = Object.freeze({tree: trie(winners(maps))});
                }
                return current;
            }
            function readPicker() {
                var catalog = read();
                var states = lastResources.map(function (r) { return r.pickerState(); });
                if (!pickerSnapshot || pickerSnapshot.catalog !== catalog || pickerSnapshot.states.length !== states.length ||
                        states.some(function (state, i) { return state !== pickerSnapshot.states[i]; })) {
                    pickerSnapshot = Object.freeze({catalog: catalog, states: Object.freeze(states)});
                }
                return pickerSnapshot;
            }
            var published;
            function notify() {
                var next = readPicker();
                if (published === next) return;
                published = next;
                listeners.forEach(function (fn) { fn(); });
            }
            var scope = {
                active: function () { return listeners.size !== 0; },
                getSnapshot: read,
                getPickerSnapshot: readPicker,
                subscribe: function (fn) {
                    listeners.add(fn);
                    if (listeners.size === 1) {
                        published = readPicker();
                        preferenceSubscription = config.subscribe(function () { reconcile(); notify(); });
                        reconcile();
                    }
                    return function () {
                        listeners.delete(fn);
                        if (!listeners.size && preferenceSubscription) {
                            preferenceSubscription();
                            preferenceSubscription = null;
                            subscriptions.forEach(function (remove) { remove(); });
                            subscriptions.clear();
                        }
                    };
                }
            };
            return scope;
        }
        var globalScope = makeScope('');
        return {
            scope: function (id) {
                id = channel(id);
                if (!id) return globalScope;
                if (scopes.has(id)) {
                    var existing = scopes.get(id); scopes.delete(id); scopes.set(id, existing); return existing;
                }
                if (scopes.size >= MAX_CHANNELS) {
                    var oldest;
                    scopes.forEach(function (s, key) { if (oldest === undefined && !s.active()) oldest = key; });
                    if (oldest === undefined) return globalScope;
                    scopes.delete(oldest);
                    revision++;
                }
                var created = makeScope(id); scopes.set(id, created); return created;
            }
        };
    }

    // Conservative token boundaries: Unicode letters/digits/combining marks, '_' and '@'
    // are not punctuation. No substring substitutions in words, usernames or URL segments.
    function boundary(c) { return c === undefined || /[\s.,!?;:'"()[\]{}<>\u2026\u2018\u2019\u201c\u201d]/u.test(c); }
    function augment(body, emotes, segments, catalog, personal) {
        var original = {emotes: emotes, images: EMPTY};
        if (typeof body !== 'string' || body.length > 16384 || !Array.isArray(emotes) || !Array.isArray(segments) ||
                segments.some(function (s) { return !s || typeof s.text !== 'string'; }) ||
                segments.map(function (s) { return s.text; }).join('') !== body) return original;
        var chars = Array.from(body), offset = 0, extra = [], items = [], images = new Map();
        // A sender's personal 7TV set wins over channel and global emotes.
        var trees = personal && personal.tree ? [personal.tree, catalog.tree] : [catalog.tree];
        segments.forEach(function (segment) {
            var length = Array.from(segment.text).length, end = offset + length;
            if (segment.kind === 'text' && !segment.moderated) {
                for (var i = offset; i < end && extra.length < 64; i++) {
                    if (!boundary(chars[i - 1])) continue;
                    var winner = null, stop = -1;
                    for (var t = 0; t < trees.length && !winner; t++) {
                        var node = trees[t];
                        for (var j = i; j < end && j - i < 64; j++) {
                            node = node.next.get(chars[j]);
                            if (!node) break;
                            if (node.item && boundary(chars[j + 1])) { winner = node.item; stop = j; }
                        }
                    }
                    if (!winner || emotes.some(function (e) { return e && e.start <= stop && e.end >= i; })) continue;
                    var namespace = winner.provider === 'bttv' ? 'bttv32:' : 'bttv32:' + winner.provider + ':';
                    var id = namespace + winner.id + ':' + encodeURIComponent(winner.code);
                    images.set(id, winner);
                    extra.push({id: id, start: i, end: stop});
                    items.push(winner);
                    i = stop;
                }
            }
            offset = end;
        });
        if (!extra.length) return original;
        return stack(chars, emotes, extra, items, images);
    }
    // Zero-width emotes: an overlay separated from the emote before it (Twitch or CE) by
    // whitespace only is drawn on top of that emote. The overlay's text and the whitespace
    // before it become one hidden range; the base range gets a stack id.
    function stack(chars, emotes, extra, items, images) {
        var list = [];
        emotes.forEach(function (e) {
            if (e && Number.isInteger(e.start) && Number.isInteger(e.end)) list.push({range: e, item: null});
        });
        extra.forEach(function (e, k) { list.push({range: e, item: items[k]}); });
        list.sort(function (a, b) { return a.range.start - b.range.start; });
        var anchor = null, anchors = [], hidden = [], removed = new Set();
        list.forEach(function (entry) {
            var range = entry.range;
            if (entry.item && entry.item.zeroWidth && anchor && range.start > anchor.end + 1 &&
                    anchor.overlays.length < 4 && /^\s+$/u.test(chars.slice(anchor.end + 1, range.start).join(''))) {
                anchor.overlays.push(entry.item);
                hidden.push({id: 'bttv32:-zw:' + hidden.length, start: anchor.end + 1, end: range.end});
                removed.add(range);
                anchor.end = range.end;
                return;
            }
            anchor = {entry: entry, end: range.end, overlays: []};
            anchors.push(anchor);
        });
        if (!hidden.length) return {emotes: emotes.concat(extra), images: images};
        var replaced = new Map();
        anchors.forEach(function (a, n) {
            if (!a.overlays.length) return;
            var range = a.entry.range, id = 'bttv32:stack:' + n;
            images.set(id, Object.freeze({stack: true, base: a.entry.item, baseId: range.id,
                overlays: Object.freeze(a.overlays.slice())}));
            replaced.set(range, Object.assign({}, range, {id: id}));
        });
        function swap(e) { return replaced.get(e) || e; }
        return {emotes: emotes.map(swap).concat(extra.filter(function (e) { return !removed.has(e); }).map(swap), hidden),
            images: images};
    }
    return {channel: channel, validCode: validCode, entry: entry, parse: parse,
        snapshot: snapshot, augment: augment, createCatalogs: createCatalogs};
}));

/* Playback eligibility for the stock Android image controller. */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.__bttv32Animation = factory();
}(globalThis, function () {
    'use strict';

    function visibility(appState, accessibility) {
        var listeners = new Set(), appSubscription, motionSubscription;
        var active = false, permitsMotion = false, allowed = false, epoch = 0, motionRevision = 0;

        function publish() {
            var value = active && permitsMotion;
            if (allowed === value) return;
            allowed = value;
            listeners.forEach(function (listener) { listener(); });
        }
        function start() {
            var session = ++epoch;
            active = appState && appState.currentState === 'active';
            permitsMotion = false;
            if (appState && typeof appState.addEventListener === 'function') {
                appSubscription = appState.addEventListener('change', function (state) {
                    if (session !== epoch) return;
                    active = state === 'active';
                    publish();
                });
            }
            if (accessibility && typeof accessibility.isReduceMotionEnabled === 'function' &&
                    typeof accessibility.addEventListener === 'function') {
                motionSubscription = accessibility.addEventListener('reduceMotionChanged', function (reduced) {
                    if (session !== epoch) return;
                    ++motionRevision;
                    permitsMotion = reduced === false;
                    publish();
                });
                var revision = motionRevision;
                Promise.resolve(accessibility.isReduceMotionEnabled()).then(function (reduced) {
                    if (session !== epoch || revision !== motionRevision) return;
                    permitsMotion = reduced === false;
                    publish();
                }, function () { /* Keep motion disabled until an explicit result. */ });
            }
            publish();
        }
        function stop() {
            ++epoch;
            if (appSubscription) appSubscription.remove();
            if (motionSubscription) motionSubscription.remove();
            appSubscription = motionSubscription = null;
            allowed = false;
        }
        return {
            getSnapshot: function () { return allowed; },
            subscribe: function (listener) {
                listeners.add(listener);
                if (listeners.size === 1) {
                    try { start(); } catch (unavailable) { stop(); }
                }
                return function () {
                    listeners.delete(listener);
                    if (!listeners.size) stop();
                };
            }
        };
    }

    function choose(item, enabled, failedURL) {
        return enabled && item.url && item.url !== failedURL ? item.url : item.fallback;
    }

    return {visibility: visibility, choose: choose};
}));

/* Public FFZ and 7TV catalog contracts. Loaded before the shared chat adapter. */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) {
        var core = require('../stage32d/bttv-static');
        module.exports = factory(core, false);
        module.exports.withAnimation = function () { return factory(core, true); };
    } else if (root.__bttv32Static) {
        root.__bttv32Providers = factory(root.__bttv32Static, !!root.__bttv32Animation);
    }
}(globalThis, function (core, allowAnimation) {
    'use strict';
    var FFZ = 'https://api.frankerfacez.com/v1/';
    var FFZ_CDN = 'https://cdn.frankerfacez.com/emote/';
    var STV = 'https://api.7tv.app/v3/';
    var STV_CDN = 'https://cdn.7tv.app/emote/';
    var MAX_ENTRIES = 5000;
    var STV_ZERO_WIDTH_ENTRY = 1, STV_ZERO_WIDTH_EMOTE = 256;
    var STV_PRIVATE = 1, STV_TWITCH_DISALLOWED = 16777216, STV_PERSONAL_SET = 4;

    function https(value) {
        return typeof value === 'string' && value.slice(0, 2) === '//' ? 'https:' + value : value;
    }
    function boundedInt(value, maximum) {
        return Number.isInteger(value) && value > 0 && value <= maximum;
    }
    function bitfield(value) {
        return Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
    }
    function stvId(value) {
        return typeof value === 'string' && /^(?:[a-f0-9]{24}|[0-9A-HJKMNP-TV-Z]{26})$/.test(value);
    }

    function ffzVariant(item, variants, scales, animated) {
        if (!variants || typeof variants !== 'object') return null;
        for (var scale of scales) {
            var url = https(variants[scale]);
            var declared = FFZ_CDN + item.id + (animated ? '/animated/' : '/') + scale;
            if (url !== declared && !(animated && url === declared + '.webp')) continue;
            var width = boundedInt(item.width, 512) ? item.width * scale : null;
            var height = boundedInt(item.height, 512) ? item.height * scale : null;
            if (animated && (!boundedInt(width, 256) || !boundedInt(height, 128))) continue;
            return {url: animated ? 'https://cdn.betterttv.net/frankerfacez_emote/' + item.id +
                    '/animated/' + scale : url,
                format: animated ? 'animated-webp' : 'png', width: width, height: height};
        }
        return null;
    }
    function ffzImage(item) {
        if (item.modifier || item.modifier_flags) return null;
        if (item.animated && !allowAnimation) return null;
        var still = ffzVariant(item, item.urls, [2, 1, 4], false);
        if (!item.animated) return still;
        var motion = ffzVariant(item, item.animated, [2, 1], true);
        if (motion) return Object.assign(motion, {animated: true, fallback: still && still.url});
        return still && Object.assign(still, {animated: true, url: null, fallback: still.url});
    }
    function parseFFZ(data, channelId) {
        if (!data || !data.sets || typeof data.sets !== 'object' || Array.isArray(data.sets))
            throw Error('ffz_sets');
        if (channelId && (!data.room || core.channel(data.room.twitch_id) !== channelId))
            throw Error('ffz_room');
        var ids = channelId ? [data.room.set] : data.default_sets;
        if (!Array.isArray(ids) || ids.length > 64) throw Error('ffz_set_ids');
        var map = new Map(), count = 0;
        // Keep the first code from FFZ's ordered default sets. Unlisted sets can be subscriber sets.
        ids.forEach(function (id) {
            if (!boundedInt(id, Number.MAX_SAFE_INTEGER)) throw Error('ffz_set_id');
            var set = data.sets[id];
            if (!set || set.id !== id || !Array.isArray(set.emoticons) ||
                    (count += set.emoticons.length) > MAX_ENTRIES) throw Error('ffz_entries');
            set.emoticons.forEach(function (item) {
                // public controls reuse by other rooms. A selected default/room set may contain
                // public=false emotes that are valid in that scope.
                if (!item || item.hidden !== false || item.status !== 1) return;
                if (!boundedInt(item.id, Number.MAX_SAFE_INTEGER) || !core.validCode(item.name)) {
                    return;
                }
                if (map.has(item.name)) return;
                var image = ffzImage(item);
                map.set(item.name, image ? core.entry('ffz', String(item.id), item.name, channelId,
                    String(id), image) : null);
            });
        });
        return map;
    }

    function stvImage(item, data) {
        if (typeof data.animated !== 'boolean' || !data.host ||
                https(data.host.url) !== STV_CDN + item.id ||
                !Array.isArray(data.host.files) || data.host.files.length > 32) return null;
        var base = STV_CDN + item.id + '/';
        if (data.animated) {
            if (!allowAnimation) return null;
            var motion, still, preview;
            for (var scale of [2, 1]) {
                var gifName = scale + 'x.gif', webpName = scale + 'x.webp';
                var gif = data.host.files.find(function (file) {
                    return file && file.name === gifName && file.format === 'GIF' &&
                        boundedInt(file.width, 256) && boundedInt(file.height, 128) &&
                        // Stage 32V.5: long 7TV animations (31.2 had no frame limit); 2x still yields to 1x.
                        boundedInt(file.frame_count, 1000) && file.frame_count > 1 &&
                        boundedInt(file.size, 1048576) && file.width * file.height * file.frame_count <= 4000000;
                });
                var webp = data.host.files.find(function (file) {
                    return file && file.name === webpName && file.format === 'WEBP' &&
                        file.static_name === scale + 'x_static.webp' &&
                        boundedInt(file.width, 256) && boundedInt(file.height, 128);
                });
                if (!motion && gif) motion = gif;
                if (!still && webp) still = webp;
                if (scale === 1 && webp) preview = base + webp.static_name;
            }
            var size = motion || still;
            return size ? {url: motion ? base + motion.name : null,
                format: motion ? 'gif' : 'webp', animated: true,
                fallback: still ? base + still.static_name : null, pickerPreview: preview,
                width: size.width, height: size.height} : null;
        }
        function stillAt(scale) {
            return data.host.files.find(function (f) {
                return f && f.name === scale + 'x.webp' && f.format === 'WEBP' && f.frame_count === 1 &&
                    boundedInt(f.width, 512) && boundedInt(f.height, 256);
            });
        }
        var small = stillAt(1);
        for (var scale of [2, 1, 3, 4]) {
            var file = scale === 1 ? small : stillAt(scale);
            if (file) return {url: base + file.name, format: 'webp',
                width: file.width, height: file.height, pickerPreview: small ? base + small.name : null};
        }
        return null;
    }
    function parseSTVSet(set, channelId, personal) {
        if (!set || !stvId(set.id) || !bitfield(set.flags) ||
                !Array.isArray(set.emotes) || set.emotes.length > MAX_ENTRIES) throw Error('7tv_set');
        var map = new Map();
        if (!personal && (set.flags & STV_PERSONAL_SET)) return map;
        set.emotes.forEach(function (item) {
            var data = item && item.data;
            if (!data || !stvId(item.id) || data.id !== item.id || !core.validCode(item.name) ||
                    !bitfield(item.flags) || !bitfield(data.flags) || data.lifecycle !== 3 ||
                    data.listed !== true || (data.flags & (STV_PRIVATE | STV_TWITCH_DISALLOWED))) return;
            var image = stvImage(item, data);
            if (image && ((item.flags & STV_ZERO_WIDTH_ENTRY) || (data.flags & STV_ZERO_WIDTH_EMOTE)))
                image.zeroWidth = true;
            // The active set's name is the chat alias, which can differ from the asset name.
            map.set(item.name, image ? core.entry('7tv', item.id, item.name, channelId,
                set.id, image, item.flags) : null);
        });
        return map;
    }
    function parseSTV(data, channelId) {
        if (!channelId) return parseSTVSet(data, '');
        if (!data || core.channel(data.id) !== channelId || data.platform !== 'TWITCH')
            throw Error('7tv_channel');
        var set = data.emote_set, setId = data.emote_set_id;
        if (set === null && setId === null) return new Map();
        if (!stvId(setId) || (set && set.id !== setId)) throw Error('7tv_set_id');
        if (set && Array.isArray(set.emotes)) return parseSTVSet(set, channelId);
        return {url: STV + 'emote-sets/' + setId, parse: function (linked) {
            if (!linked || linked.id !== setId) throw Error('7tv_linked_set_id');
            return parseSTVSet(linked, channelId);
        }};
    }

    var list = [
        {name: '7tv', globalUrl: STV + 'emote-sets/global', channelUrl: function (id) { return STV + 'users/twitch/' + id; },
            parse: parseSTV},
        {name: 'ffz', globalUrl: FFZ + 'set/global', channelUrl: function (id) { return FFZ + 'room/id/' + id; },
            parse: parseFFZ}
    ];
    // A 7TV subscriber's personal set (flag 4), shown only on that chatter's own messages.
    list.personal = function (set) { return parseSTVSet(set, '', true); };
    list.stvId = stvId;
    return list;
}));

/* Live-only additions to the pinned Twitch category strip and SectionList. */
(function (global) {
    'use strict';
    global.__bttv32NativePicker = function (ui, require, channel, getCatalogs, index, nativeCodes, mediaRuntime) {
        var React = ui.React, Native = ui.Native, el = ui.element;
        var CoreImage = require(2967).CoreImage, displayToken = require(3673).emoteDisplayToken;
        if (!Native.SectionList || !Native.ScrollView || !Native.TextInput || typeof displayToken !== 'function') return null;
        var Tray = React.createContext(null), Motion = React.createContext(null);
        var windowing = global.__bttv32PreviewWindow, usage = global.__bttv32FrequentlyUsed;
        var appState = Native.AppState;
        function subscribeForeground(listener) {
            if (!appState || typeof appState.addEventListener !== 'function') return function () {};
            var subscription = appState.addEventListener('change', listener);
            return function () { subscription.remove(); };
        }
        function foreground() { return !appState || appState.currentState === 'active'; }
        var title = 'BTTV / FFZ / 7TV', prefix = 'bttv32-picker', groups = ['bttv', 'ffz', '7tv'];
        var labels = {bttv: 'BTTV', ffz: 'FFZ', '7tv': '7TV'};
        var imageStyle = {width: 36, height: 36};
        var posterLayer = {position: 'absolute', top: 0, left: 0, width: 36, height: 36};
        var posterSerial = 0, Poster;
        try {
            if (Native.UIManager && typeof Native.requireNativeComponent === 'function' &&
                    Native.UIManager.getViewManagerConfig('BTTV32PickerPoster'))
                Poster = Native.requireNativeComponent('BTTV32PickerPoster');
        } catch (unavailable) { /* Preserve the existing code fallback. */ }
        var tileStyle = {width: 48, height: 48, flexShrink: 0, overflow: 'hidden',
            alignItems: 'center', justifyContent: 'center', borderRadius: 6};
        var layer = {position: 'absolute', left: 0, top: 0, right: 0, bottom: 0,
            alignItems: 'center', justifyContent: 'center'};
        var ripple = {color: 'rgba(127,127,127,0.24)', borderless: false};
        var empty = new Set();
        var motionOff = {subscribe: function () { return function () {}; }, getSnapshot: function () { return false; }};


        function assetKey(item) {
            return [item.provider, item.id, item.code, item.scope, item.channelId, item.url,
                item.format, item.fallback, item.pickerPreview].join('|');
        }


        function bttvPickerStill(item) {
            if (item.provider !== 'bttv' || !item.animated || item.format !== 'gif' ||
                    !/^[a-f0-9]{24}$/.test(item.id)) return null;
            var base = 'https://cdn.betterttv.net/emote/' + item.id;
            return item.url === base + '/1x' ? base : null;
        }

        function ImageRequest(props) {
            var step = React.useState(0), attempt = step[0];
            var retry = React.useRef({priority: props.priority, used: false});
            React.useLayoutEffect(function () {
                var state = retry.current;
                var reentered = state.priority < 2 && props.priority === 2;
                state.priority = props.priority;
                if (props.bttvStill && !props.animated && !state.used && reentered && attempt === 2) {
                    state.used = true;
                    step[1](0);
                }
            }, [props.priority, props.bttvStill, props.animated, attempt]);
            var url = attempt === 0 ? props.primary : attempt === 1 ? props.alternate : null;
            var isMotion = attempt === 0 && url && props.animated;
            var nativeMotion = isMotion && props.item.format === 'animated-webp';
            var bind = React.useMemo(function () { return {active: false, failed: false}; }, [url, attempt]);
            React.useLayoutEffect(function () {
                bind.active = true;
                return function () {
                    bind.active = false;
                };
            }, [bind, isMotion]);
            function loaded() {
                if (bind.active && !bind.failed && props.onReady) props.onReady(true);
            }
            function failed() {
                if (!bind.active || bind.failed) return;
                bind.failed = true;
                step[1](attempt === 0 && props.alternate ? 1 : 2);
                if (isMotion) {
                    if (props.onReady) props.onReady(false);
                    props.rejectMotion(props.item);
                }
            }
            if (nativeMotion) {
                var webp = {key: url, sourceUrl: url, style: imageStyle, onBttvError: failed,
                    onBttvLoad: props.onReady ? loaded : undefined};
                return el(props.WebPView, webp);
            }
            if (url) {
                var image = {key: url, src: url, alt: '', resizeMode: 'contain',
                    fadeDuration: 0, style: imageStyle, onError: failed, onLoad: props.onReady ? loaded : undefined};
                if (props.posterSlot) {
                    var tag = props.posterSlot;
                    image.testID = tag;
                }
                return el(CoreImage, image);
            }
            if (props.posterSlot || props.overlay) return null;
            if (props.bttv) return el(Native.Text, {accessible: false, numberOfLines: 2,
                maxFontSizeMultiplier: 1.35, style: {maxWidth: 46, fontSize: 10, textAlign: 'center',
                    color: props.color}}, props.item.code);
            return el(Native.View, {accessibilityLabel: 'Preview unavailable',
                style: {width: 20, height: 20, opacity: 0.38, borderWidth: 1,
                    borderRadius: 4, borderColor: props.color}});
        }

        function Thumbnail(props) {
            var item = props.item, bttv = item.provider === 'bttv';
            var admitted = React.useRef(null);
            var binding = props.primary + '|' + props.alternate;
            var eligible = props.foreground && (props.priority > 0 || admitted.current === binding);
            React.useLayoutEffect(function () {
                if (props.priority > 0 && props.foreground && props.primary) admitted.current = binding;
            }, [binding, props.priority, props.primary, props.foreground]);
            var posterSlot = React.useState(function () { return 'bttv32poster-p' + (++posterSerial); })[0];
            var usePoster = Poster && bttv && !props.bttvStill && item.animated && item.format === 'gif' && !item.pickerPreview &&
                !item.fallback && typeof item.url === 'string' &&
                /^https:\/\/cdn\.betterttv\.net\/emote\/[a-f0-9]{24}\/1x$/.test(item.url);
            var source = Object.assign({}, props, {
                key: usePoster ? (props.animated ? item.url : 'poster') :
                    (eligible ? binding : 'idle'), bttv: bttv,
                primary: eligible ? props.primary : null,
                alternate: eligible ? props.alternate : null,
                posterSlot: usePoster ? posterSlot : null
            });
            var retained = React.useRef(null);
            var still = props.stillPrimary;
            var keepStill = !!still && item.animated && !usePoster;
            var playbackKey = keepStill && props.animated && eligible ? binding : null;
            var ready = React.useState(null);
            React.useLayoutEffect(function () {
                if (keepStill && props.foreground && !props.animated && eligible) retained.current = still;
                if (!playbackKey && ready[0] !== null) ready[1](null);
            }, [keepStill, props.foreground, props.animated, eligible, still, playbackKey, ready[0]]);
            if (keepStill) {
                var mountedStill = props.foreground && (!props.animated ? eligible : retained.current === still);
                var standby = Object.assign({}, source, {primary: still, alternate: props.stillAlternate, animated: false});
                var motion = playbackKey && Object.assign({}, source, {alternate: null, overlay: true,
                    onReady: function (loaded) { ready[1](loaded ? playbackKey : null); }});
                return el(Native.View, {style: imageStyle},
                    mountedStill && el(Native.View, {key: 'still:' + still, style: [layer, {opacity:
                        playbackKey && ready[0] === playbackKey ? 0 : 1}]}, el(ImageRequest, standby)),
                    motion && el(Native.View, {key: 'motion:' + playbackKey, style: layer}, el(ImageRequest, motion)));
            }
            if (!usePoster) return el(ImageRequest, source);
            var poster = {key: 'poster', style: posterLayer, posterSlot: posterSlot,
                posterSource: item.url, posterCode: item.code, posterColor: props.color, posterMotion: props.animated,
                posterNeed: !props.foreground ? 'off' : props.priority === 2 ? 'visible' :
                    props.priority === 1 ? 'near' : 'off'};
            return el(Native.View, {style: imageStyle}, el(Poster, poster), el(ImageRequest, source));
        }

        function PickerRow(props) {
            var row = props.row, motion = React.useContext(Motion), colors = ui.useTheme().colors;
            if (!row.tiles) return el(Native.View, {style: {height: 52, paddingHorizontal: 8, justifyContent: 'center'}},
                el(Native.Text, {accessibilityLiveRegion: 'polite', style: {color: colors.textBase}}, row.message));
            return el(Native.View, {style: {height: 52, flexDirection: 'row', paddingHorizontal: 8,
                paddingVertical: 2, gap: props.gap}}, row.tiles.map(function (item) {
                var animated = motion.allowed.has(item) &&
                    motion.animationRows.get(assetKey(item)) === row.key;
                var bttvStill = bttvPickerStill(item);
                var still = item.animated ? item.fallback : item.url;
                var stillPrimary = item.pickerPreview || still;
                var stillAlternate = stillPrimary === still ? null : still;
                if (bttvStill) {
                    // BetterTTV documents these two independent first-frame formats.
                    stillPrimary = bttvStill + '/1x.png';
                    stillAlternate = bttvStill + '/static/1x.webp';
                }
                var thumbnail = {item: item, animated: animated, rejectMotion: motion.reject, bttvStill: !!bttvStill,
                    foreground: motion.foreground,
                    priority: motion.previews.visible.has(item) ? 2 : motion.previews.nearby.has(item) ? 1 : 0,
                    WebPView: motion.WebPView, color: colors.textBase};
                thumbnail.primary = animated ? item.url : stillPrimary;
                thumbnail.alternate = animated ? still : stillAlternate;
                thumbnail.stillPrimary = stillPrimary;
                thumbnail.stillAlternate = stillAlternate;
                return el(Native.Pressable, {key: assetKey(item), style: tileStyle, android_ripple: ripple,
                    accessibilityRole: 'button', accessibilityLabel: item.code + ', ' + labels[item.provider],
                    onPress: function () { props.select(item); }},
                el(Thumbnail, thumbnail));
            }));
        }

        function Navigation(props) {
            var context = React.useContext(Tray), colors = ui.useTheme().colors;
            if (!context) return el(Native.ScrollView, props.stock);
            var stock = props.stock;
            var button = el(Native.Pressable, {key: prefix,
                accessibilityRole: 'tab', accessibilityLabel: title, accessibilityState: {selected: context.active},
                android_ripple: ripple, onPress: function () { if (context.jump.current) context.jump.current(); },
                style: {minHeight: 34, minWidth: 116, paddingHorizontal: 6, justifyContent: 'center', borderTopWidth: 2,
                    borderTopColor: context.active ? colors.textLink : 'transparent'}},
            el(Native.Text, {style: {alignSelf: 'stretch', color: context.active ? colors.textLink : colors.textBase, fontSize: 12,
                fontWeight: '600', textAlign: 'center'}}, title));
            return el(Native.ScrollView, Object.assign({}, stock), React.Children.toArray(stock.children).concat(button));
        }

        function PinnedGuard(props) {
            var context = React.useContext(Tray);
            return context && context.active ? null : props.render();
        }

        function PickerGrid(props) {
            var context = React.useContext(Tray), stock = props.stock;
            return context && Array.isArray(stock.sections) && stock.ref && typeof stock.ref === 'object' &&
                typeof stock.getItemLayout === 'function' && typeof props.getLayout() === 'function' ?
                el(ProviderGrid, {stock: stock, context: context, layout: props.getLayout(), listType: props.listType}) :
                el(props.listType || Native.SectionList, stock);
        }

        function ProviderGrid(props) {
            var stock = props.stock, context = props.context, scope = context.scope, tray = context.tray;
            var colors = ui.useTheme().colors, media = context.media;
            var visibility = media && media.visibility || motionOff;
            var policy = global.__bttv32SettingsParity;
            policy.connect(Native);
            React.useSyncExternalStore(policy.subscribe, policy.get);
            var permitted = React.useSyncExternalStore(visibility.subscribe, visibility.getSnapshot);
            var front = React.useSyncExternalStore(subscribeForeground, foreground);
            var history = usage.usePicker(React, context.id);
            var view = React.useSyncExternalStore(scope.subscribe, scope.getPickerSnapshot);
            var query = React.useState(''), width = React.useState(0), viewable = React.useState([]);
            var rejection = React.useState(0), previousSlots = React.useRef(empty);
            var usable = Math.max(0, width[0] - 16);
            var columns = usable ? Math.max(1, Math.floor((usable + 4) / 52)) : 6;
            var gap = usable && columns > 1 ? Math.max(4, Math.floor((usable - columns * 48) / (columns - 1))) : 4;
            var failed = React.useMemo(function () { return new WeakSet(); }, [view.catalog]);
            var existingCodes = React.useMemo(function () {
                var codes = nativeCodes(tray.recents, displayToken);
                (tray.sections || []).forEach(function (entry) {
                    nativeCodes(entry && entry.emotes, displayToken).forEach(function (code) { codes.add(code); });
                });
                return codes;
            }, [tray.recents, tray.sections]);
            var catalog = React.useMemo(function () {
                return index(view.catalog).filter(function (entry) { return !existingCodes.has(entry.folded); });
            }, [view.catalog, existingCodes]);
            var picked = React.useMemo(function () {
                var byGroup = new Map(), items = new Set(), seen = new Map();
                var needle = query[0].trim().toLowerCase();
                catalog.forEach(function (entry) {
                    var item = entry.item;
                    if (!entry.folded.includes(needle) || (item.channelId && item.channelId !== context.id)) return;
                    var key = item.scope + ':' + item.provider;
                    var list = byGroup.get(key);
                    if (!list) byGroup.set(key, list = []);
                    list.push(item);
                    items.add(item);
                });
                var headings = [{key: prefix, title: title, data: []}];
                var saved = usage.resolve(history, catalog, context.id, needle);
                if (saved.length) {
                    var sectionKey = prefix + ':frequently-used', rows = [];
                    for (var i = 0; i < saved.length; i += columns) {
                        var row = {key: sectionKey + ':' + assetKey(saved[i]), tiles: saved.slice(i, i + columns)};
                        seen.set(row.key, row);
                        rows.push(row);
                    }
                    headings.push({key: sectionKey, title: 'Frequently Used', data: rows});
                }
                ['channel', 'global'].forEach(function (where) {
                    groups.forEach(function (provider) {
                        var key = where + ':' + provider, list = byGroup.get(key);
                        if (!list) return;
                        var rows = [];
                        for (var i = 0; i < list.length; i += columns) {
                            var row = {key: prefix + ':' + key + ':' + list[i].code, tiles: list.slice(i, i + columns)};
                            seen.set(row.key, row);
                            rows.push(row);
                        }
                        headings.push({key: prefix + ':' + key, title: labels[provider] + ' · ' +
                            (where === 'channel' ? 'Channel' : 'Global'), data: rows});
                    });
                });
                return {sections: headings, allItems: items, rows: seen, order: windowing.order(seen)};
            }, [catalog, query[0], columns, context.id, history]);

            var previews = React.useMemo(function () {
                return windowing.calculate(picked.order, viewable[0], front);
            }, [picked, viewable[0], front]);
            var blocked = !policy.permits(tray.emoteAnimationsEnabled) ? 'disabled' :
                !permitted || !front ? 'motion_blocked' : null;
            var allocation = React.useMemo(function () {
                var eligible = new Map(), live = new Set(), slots = new Set(), animationRows = new Map();
                var gif = 0, webp = 0;
                viewable[0].forEach(function (key) {
                    var row = picked.rows.get(key);
                    if (!row) return;
                    row.tiles.forEach(function (item) {
                        var key = assetKey(item);
                        if (!blocked && item.animated && item.url && !failed.has(item) && !eligible.has(key) &&
                                (item.format === 'gif' || (item.format === 'animated-webp' && media && media.WebPView)))
                            eligible.set(key, {item: item, row: row.key});
                    });
                });
                function allocate(candidate, key) {
                    if (!candidate || slots.has(key)) return;
                    var item = candidate.item;
                    if (item.format === 'gif') {
                        if (gif === 12) return;
                        gif++;
                    } else {
                        if (webp === 2) return;
                        webp++;
                    }
                    slots.add(key);
                    live.add(item);
                    animationRows.set(key, candidate.row);
                }
                previousSlots.current.forEach(function (key) { allocate(eligible.get(key), key); });
                eligible.forEach(allocate);
                var currentAllocation = {allowed: live, slots: slots, animationRows: animationRows, gif: gif, webp: webp};
                return currentAllocation;
            }, [blocked, picked, viewable[0], failed, rejection[0], media]);
            React.useLayoutEffect(function () { previousSlots.current = allocation.slots; }, [allocation]);
            React.useLayoutEffect(function () {
                return front ? global.__bttv32ChatDetails.track(allocation.gif, allocation.webp) : undefined;
            }, [front, allocation.gif, allocation.webp]);
            var current = React.useRef(null), callback = React.useRef(null), jumping = React.useRef(false);
            var observe = React.useMemo(function () {
                return function (event) {
                    var state = callback.current;
                    if (!state) return;
                    if (typeof state.original === 'function') {
                        var stockOnly = function (tokens) {
                            return Array.isArray(tokens) ? tokens.filter(function (token) {
                                return !token || !token.section || !String(token.section.key).startsWith(prefix);
                            }) : tokens;
                        };
                        state.original(Object.assign({}, event, {viewableItems: stockOnly(event.viewableItems),
                            changed: stockOnly(event.changed)}));
                    }
                    var viewableItems = event.viewableItems || [];
                    var first = viewableItems.find(function (token) { return token.isViewable && token.section; });
                    state.active(!!first && String(first.section.key).startsWith(prefix));
                    var rows = viewableItems.filter(function (token) {
                        return token.isViewable && token.item && token.item.tiles;
                    }).map(function (token) { return token.item.key; });
                    viewable[1](function (old) {
                        return old.length === rows.length && old.every(function (key, i) { return key === rows[i]; }) ?
                            old : rows;
                    });
                };
            }, []);
            React.useLayoutEffect(function () {
                current.current = picked;
                callback.current = {original: stock.onViewableItemsChanged, active: context.setActive};
                context.jump.current = function () {
                    var list = stock.ref.current;
                    if (!list || typeof list.scrollToLocation !== 'function') return;
                    if (typeof tray.onCategoryJump === 'function') tray.onCategoryJump();
                    jumping.current = true;
                    list.scrollToLocation({sectionIndex: stock.sections.length, itemIndex: 0,
                        viewOffset: Math.max(0, tray.contentInsetTop || 0), animated: false});
                    context.setActive(true);
                };
                return function () { current.current = callback.current = context.jump.current = null; };
            }, [picked, stock, context.jump, context.setActive, tray]);
            var sections = React.useMemo(function () {
                if (picked.sections.length > 1) return stock.sections.concat(picked.sections);
                var message = view.states.some(function (state) { return state.state === 'loading'; }) ? 'Loading emotes…' :
                    query[0].trim() ? 'No matching emotes' :
                    view.states.some(function (state) { return state.state === 'failed'; }) ? 'Some emote services are unavailable' :
                    'No emotes available for this channel';
                return stock.sections.concat({key: prefix, title: title,
                    data: [{key: prefix + ':status', message: message}]});
            }, [stock.sections, picked, view.states, query[0]]);
            function renderItem(info) {
                if (!String(info.section.key).startsWith(prefix)) return stock.renderItem(info);
                return el(PickerRow, {row: info.item, gap: gap, select: function (item) {
                    if (current.current === picked && picked.allItems.has(item) && scope.getSnapshot() === view.catalog)
                        tray.onSelectEmote(item.code);
                }});
            }
            function renderHeader(info) {
                if (info.section.key !== prefix) return stock.renderSectionHeader(info);
                var headerHeight = props.layout([{data: []}], 0, 0).length;
                return el(Native.View, {style: {height: headerHeight > 0 ? headerHeight : 28, flexDirection: 'row',
                    alignItems: 'center', gap: 8,
                    paddingHorizontal: 8, backgroundColor: colors.backgroundBase}},
                el(Native.Text, {accessibilityRole: 'header', style: {color: colors.textBase, fontSize: 12,
                    fontWeight: '600'}}, title),
                el(Native.TextInput, {value: query[0], onChangeText: query[1], maxLength: 64, autoCapitalize: 'none',
                    autoCorrect: false, placeholder: 'Search emotes', accessibilityLabel: 'Search ' + title,
                    placeholderTextColor: colors.textBase, style: {flex: 1, minWidth: 0, paddingVertical: 0,
                        color: colors.textBase, fontSize: 13}}));
            }
            var overrides = {sections: sections, renderItem: renderItem, renderSectionHeader: renderHeader,
                onViewableItemsChanged: observe, onLayout: function (event) {
                    if (typeof stock.onLayout === 'function') stock.onLayout(event);
                    width[1](event.nativeEvent.layout.width);
                }, onScrollBeginDrag: function (event) {
                    jumping.current = false;
                    if (typeof stock.onScrollBeginDrag === 'function') stock.onScrollBeginDrag(event);
                }, getItemLayout: function (data, i) {
                    return props.layout(sections, i, stock.getItemLayout(stock.sections, 0).offset);
                }};
            if (typeof stock.onScroll === 'function') overrides.onScroll = function (event) {
                var pinned = jumping.current;
                jumping.current = false;
                if (pinned && typeof tray.onProgrammaticScroll === 'function') tray.onProgrammaticScroll(event);
                else stock.onScroll(event);
            };
            var motion = React.useMemo(function () {
                var state = {allowed: allocation.allowed, animationRows: allocation.animationRows,
                    previews: previews, foreground: front,
                    WebPView: media && media.WebPView, reject: function (item) {
                        if (current.current && !failed.has(item) && scope.getSnapshot() === view.catalog) {
                            failed.add(item);
                            rejection[1](function (revision) { return revision + 1; });
                        }
                    }};
                return state;
            }, [allocation, blocked, failed, media, scope, view.catalog, previews, front]);
            return el(Motion.Provider, {value: motion}, el(props.listType || Native.SectionList, Object.assign({}, stock, overrides)));
        }

        function Scope(props) {
            var active = React.useState(false), jump = React.useRef(null);
            var scope = React.useMemo(function () { return getCatalogs().scope(props.id); }, [props.id]);
            var context = React.useMemo(function () {
                var value = {id: props.id, tray: props.tray, scope: scope, jump: jump, active: active[0],
                    setActive: active[1], media: mediaRuntime(require)};
                return value;
            }, [props.id, props.tray, scope, active[0]]);
            return el(Tray.Provider, {value: context}, el(props.original, props.tray));
        }

        return {
            tray: function (original) {
                return function LiveTray(props) {
                    var id = channel(props.channelID);
                    return id && typeof props.onSelectEmote === 'function' ?
                        el(Scope, {key: id, id: id, tray: props, original: original}) : el(original, props);
                };
            },
            jsx: function (runtime, getLayout) {
                return Object.create(runtime, {jsx: {value: function (type, props, key) {
                    if (props && type === Native.ScrollView && props.testID === 'emote-nav-tablist')
                        return el(Navigation, {key: key, stock: props});
                    if (props && props.testID === 'emote-grid-list' && (type === Native.SectionList ||
                            (Native.Animated && type === Native.Animated.SectionList)))
                        return el(PickerGrid, {key: key, stock: props, getLayout: getLayout, listType: type});
                    if (props && type === Native.View && props.testID === 'emote-grid-pinned-headers') {
                        var self = this, args = arguments;
                        return el(PinnedGuard, {key: key, render: function () { return runtime.jsx.apply(self, args); }});
                    }
                    return runtime.jsx.apply(this, arguments);
                }}});
            }
        };
    };
}(globalThis));

/* Twitch 32.0 live composer and emote tray, behind the pinned Hermes gate. */
(function (global) {
    'use strict';
    var composerAnimation = global.__bttv32Animation; // Stage 32V.3
    var nativePicker = global.__bttv32NativePicker;
    delete global.__bttv32NativePicker;
    global.__bttv32Composer = function (channel, getCatalogs, mediaRuntime) {
        var parent = Object.getOwnPropertyDescriptor(global, '__d');
        if (!parent || typeof parent.set !== 'function') return;
        var expected = {
            5185: [1, 17, 74, 3498, 525, 4926, 523, 1769, 1776, 5186, 5187, 3637, 1726, 5188, 3672, 5132, 5158, 4934, 5189, 5190, 5191, 5165, 5192, 5193, 3673],
            4931: [1, 17, 74, 5, 239, 3875, 3637, 523, 4932, 1776],
            5226: [1, 74, 239, 523, 5227, 5074, 4243],
            5227: [1, 17, 74, 5, 2537, 239, 3653, 525, 523, 3428, 1776, 5228, 3654, 5229, 5231, 4081, 5245, 2457, 1769, 1779]
        };
        if (nativePicker) {
            delete expected[5227];
            expected[4360] = [1, 17, 74, 5, 239, 1779, 3447, 1790, 523, 1776, 3673, 4361, 4363, 3055, 1769, 4187, 4278, 4366, 525, 1726, 4367, 4153, 4368, 4369, 4370, 4371, 4373, 4374, 4375, 4372];
        }
        var labels = {bttv: 'BTTV', ffz: 'FFZ', '7tv': '7TV'};
        var seen = new Set(), valid = new Set();
        var indexes = new WeakMap(), sources = new WeakMap(), tickets = new WeakMap();
        var idle = {subscribe: function () { return function () {}; }, getSnapshot: function () { return null; }};

        function lower(code) { return code.toLowerCase(); }
        function index(snapshot) {
            if (!snapshot) return [];
            if (indexes.has(snapshot)) return indexes.get(snapshot);
            var items = [];
            function visit(node) {
                if (node.item && node.item.code.charAt(0) !== '/' && labels[node.item.provider])
                    items.push({item: node.item, folded: lower(node.item.code)});
                node.next.forEach(visit);
            }
            visit(snapshot.tree);
            items.sort(function (a, b) {
                return a.folded < b.folded ? -1 : a.folded > b.folded ? 1 :
                    Number(!!b.item.channelId) - Number(!!a.item.channelId);
            });
            indexes.set(snapshot, items);
            return items;
        }

        function nativeCodes(items, displayToken) {
            var result = new Set();
            if (Array.isArray(items)) items.forEach(function (item) {
                if (!item || typeof item.token !== 'string') return;
                var text = displayToken(item.token);
                if (typeof text === 'string') result.add(lower(text));
            });
            return result;
        }

        function visuals(require) {
            var React = require(74), Native = require(5), useTheme = require(1776).useTheme;
            global.__bttv32SettingsParity.connect(Native);
            var CoreImage = require(2967).CoreImage;
            if (typeof useTheme !== 'function' || typeof CoreImage !== 'function' || !Native.Pressable ||
                    typeof React.useSyncExternalStore !== 'function') return null;
            var element = React.createElement;
            // Stage 32V.3: same foreground and Reduce Motion gate as the chat row (31.2 GifPolicy parity).
            var motionOff = {subscribe: function () { return function () {}; }, getSnapshot: function () { return false; }};
            var visibility = motionOff;
            try {
                if (composerAnimation && typeof composerAnimation.visibility === 'function')
                    visibility = composerAnimation.visibility(Native.AppState, Native.AccessibilityInfo) || motionOff;
            } catch (unavailable) { visibility = motionOff; }
            function Preview(props) {
                var item = props.item, size = props.size;
                var policy = global.__bttv32SettingsParity;
                React.useSyncExternalStore(policy.subscribe, policy.get);
                var foreground = React.useSyncExternalStore(visibility.subscribe, visibility.getSnapshot);
                var failed = React.useState(null), failedURL = failed[0], setFailed = failed[1];
                var permits = policy.permits(props.motion);
                var animate = !!(item.animated && item.format === 'gif' && item.url && item.url !== failedURL &&
                    foreground === true && permits);
                var url = animate ? item.url : item.animated ? item.fallback || item.pickerPreview ||
                    (permits && item.format === 'gif' && item.url !== failedURL ? item.url : null) : item.url;
                var playback = animate && url === item.url;
                React.useLayoutEffect(function () {
                    var details = global.__bttv32ChatDetails;
                    return playback && details && typeof details.track === 'function' && details.track(1, 0) || undefined;
                }, [playback]);
                if (!policy.eligible(item)) return null;
                return url ? element(CoreImage, {key: url, src: url, alt: '', resizeMode: 'contain',
                    fadeDuration: 0, style: {width: size, height: size},
                    onError: playback ? function () { setFailed(item.url); } : undefined}) : null;
            }
            function Suggestion(props) {
                var colors = useTheme().colors, item = props.item;
                return element(Native.View, {style: {flexDirection: 'row', alignItems: 'center', gap: 8}},
                    element(Preview, {item: item, size: 28, motion: props.motion}),
                    element(Native.Text, {style: {color: colors.textBase}}, item.code + ' · ' + labels[item.provider]));
            }
            return {React: React, Native: Native, element: element, useTheme: useTheme,
                Preview: Preview, Suggestion: Suggestion};
        }

        function extendComposer(exports, require) {
            var original = exports.useChatComposer;
            if (typeof original !== 'function') return;
            var React = require(74), emoteDisplayToken = require(3673).emoteDisplayToken;
            if (typeof emoteDisplayToken !== 'function') return;
            exports.useChatComposer = function useBTTVChatComposer(options) {
                var result = original.apply(this, arguments);
                var id = channel(options.channelID);
                var motion = result.chatSettings && result.chatSettings.emoteAnimationsEnabled === true;
                var scope = React.useMemo(function () { return id ? getCatalogs().scope(id) : idle; }, [id]);
                global.__bttv32FrequentlyUsed.useComposer(React, id, scope, options, nativeCodes, emoteDisplayToken);
                var providers = React.useMemo(function () {
                    if (!id || !Array.isArray(result.providers)) return result.providers;
                    var scoped = result.providers.slice();
                    sources.set(scoped, {scope: scope, id: id, motion: motion,
                        native: nativeCodes(options.emoteSuggestions, emoteDisplayToken)});
                    return scoped;
                }, [id, scope, result.providers, options.emoteSuggestions, motion]);
                return providers === result.providers ? result : Object.assign({}, result, {providers: providers});
            };
        }

        function augmentMatches(original, term, source, snapshot, ticket, type, Suggestion, element) {
            if (typeof term !== 'string' || term.charAt(0) !== ':' || term.length < 2 || term.length > 65 ||
                    (original != null && !Array.isArray(original))) return original;
            var prefix = lower(term.slice(1)), indexed = index(snapshot), left = 0, right = indexed.length;
            while (left < right) {
                var middle = (left + right) >>> 1;
                if (indexed[middle].folded < prefix) left = middle + 1;
                else right = middle;
            }
            var extra = [], added = new Set();
            for (var i = left; i < indexed.length && extra.length < 25; i++) {
                var entry = indexed[i], item = entry.item;
                if (!entry.folded.startsWith(prefix)) break;
                if (source.native.has(entry.folded) || added.has(entry.folded) ||
                        (item.channelId && item.channelId !== source.id)) continue;
                var match = {type: type, current: term, replacement: item.code,
                    renderElement: (function (emote) {
                        return function () { return element(Suggestion, {item: emote, motion: source.motion}); };
                    }(item))};
                tickets.set(match, ticket);
                extra.push(match);
                added.add(entry.folded);
            }
            if (!extra.length) return original;
            if (!original || !original.length) return extra;
            var merged = [], j = 0;
            for (var k = 0; k < original.length; k++) {
                var name = original[k] && typeof original[k].replacement === 'string' ? lower(original[k].replacement) : null;
                while (name !== null && j < extra.length && lower(extra[j].replacement) < name) merged.push(extra[j++]);
                merged.push(original[k]);
            }
            while (j < extra.length) merged.push(extra[j++]);
            return merged;
        }

        function extendAutocomplete(exports, require) {
            var original = exports.useAutocomplete, ui = visuals(require);
            var types = require(4930).AutocompleteType;
            if (typeof original !== 'function' || !ui || !types || types.Emote == null) return;
            var React = ui.React, emoteType = types.Emote;
            exports.useAutocomplete = function useBTTVAutocomplete(draft, setDraft, providers, completed) {
                var source = sources.get(providers), scope = source ? source.scope : idle;
                var snapshot = React.useSyncExternalStore(scope.subscribe, scope.getSnapshot);
                var session = React.useRef({ticket: null, current: null}).current;
                var combined = React.useMemo(function () {
                    if (!source) return providers;
                    return providers.map(function (provider) {
                        if (provider.autocompleteType !== emoteType || typeof provider.getMatches !== 'function') return provider;
                        return Object.assign({}, provider, {getMatches: function (term) {
                            var stock = provider.getMatches.apply(provider, arguments);
                            var ticket = session.ticket;
                            if (!ticket || ticket.source !== source || !ticket.dispatching) return stock;
                            return augmentMatches(stock, term, source, ticket.snapshot, ticket,
                                emoteType, ui.Suggestion, ui.element);
                        }});
                    });
                }, [providers, source, session]);
                var forwarded = Array.prototype.slice.call(arguments);
                forwarded[2] = combined;
                var result = original.apply(this, forwarded);
                React.useLayoutEffect(function () {
                    session.current = {source: source, draft: draft, snapshot: snapshot};
                    return function () { session.current = null; };
                }, [session, source, draft, snapshot]);
                function current(ticket, state) {
                    return state && ticket === session.ticket && state.source &&
                        ticket.source.scope === state.source.scope &&
                        ticket.snapshot === state.snapshot &&
                        ticket.snapshot === ticket.source.scope.getSnapshot();
                }
                var matches = result.matches;
                if (Array.isArray(matches) && matches.some(function (match) { return tickets.has(match); })) {
                    matches = matches.filter(function (match) {
                        var ticket = tickets.get(match);
                        return !ticket || current(ticket, {source: source, draft: draft, snapshot: snapshot});
                    });
                    if (!matches.length) matches = null;
                }
                if (!source && matches === result.matches) return result;
                return Object.assign({}, result, {
                    matches: matches,
                    onChange: function (next) {
                        if (!source || typeof next !== 'string' || next === draft ||
                                (session.ticket && session.ticket.draft === next && session.ticket.source === source))
                            return result.onChange.apply(this, arguments);
                        var ticket = {source: source, draft: next, snapshot: scope.getSnapshot(), dispatching: true};
                        session.ticket = ticket;
                        try { return result.onChange.apply(this, arguments); }
                        finally { ticket.dispatching = false; }
                    },
                    onMatchSelect: function (match) {
                        var ticket = tickets.get(match);
                        if (ticket && (!current(ticket, session.current) || ticket.snapshot !== scope.getSnapshot())) return;
                        session.ticket = null;
                        return result.onMatchSelect.apply(this, arguments);
                    },
                    reset: function () { session.ticket = null; return result.reset.apply(this, arguments); }
                });
            };
        }

        var pickerUI;
        function pickerIntegration(require) {
            if (pickerUI) return pickerUI;
            var ui = visuals(require), displayToken = require(3673).emoteDisplayToken;
            if (nativePicker) {
                if (!ui || typeof mediaRuntime !== 'function') return null;
                pickerUI = nativePicker(ui, require, channel, getCatalogs, index, nativeCodes, mediaRuntime);
                return pickerUI;
            }
            return null;
        }

        Object.defineProperty(global, '__d', {
            configurable: true,
            set: function (define) {
                function composerDefine(factory, id, deps) {
                    if (!expected[id] || seen.has(id)) return define.apply(this, arguments);
                    seen.add(id);
                    var contract = expected[id], args = Array.prototype.slice.call(arguments);
                    if (deps && deps.length === contract.length && contract.every(function (v, i) { return v === deps[i]; })) {
                        valid.add(id);
                        args[0] = function (g, require, d, a, module) {
                            if (!valid.has(5185) || !valid.has(4931) || !valid.has(5226)) return factory.apply(this, arguments);
                            if (nativePicker && (id === 4360 || id === 5226)) {
                                if (!valid.has(4360)) return factory.apply(this, arguments);
                                var scoped = Array.prototype.slice.call(arguments), localFacade;
                                scoped[1] = function (dependency) {
                                    var original = require.apply(this, arguments);
                                    if (!((id === 4360 && dependency === 239) || (id === 5226 && dependency === 4243)))
                                        return original;
                                    if (localFacade) return localFacade;
                                    try {
                                        var picker = pickerIntegration(require);
                                        if (!picker || !original) return original;
                                        if (id === 4360 && typeof original.jsx === 'function')
                                            localFacade = picker.jsx(original, function () { return module.exports.gridGetItemLayout; });
                                        if (id === 5226 && typeof original.EmotePickerTray === 'function')
                                            localFacade = Object.create(original, {EmotePickerTray: {
                                                value: picker.tray(original.EmotePickerTray), enumerable: true}});
                                    } catch (unavailable) { /* Stock dependency. */ }
                                    return localFacade || original;
                                };
                                return factory.apply(this, scoped);
                            }
                            if (id === 5226 || id === 5227) {
                                if (!valid.has(5227)) return factory.apply(this, arguments);
                                var input = Array.prototype.slice.call(arguments), facades = new Map();
                                input[1] = function (dependency) {
                                    var value = require.apply(this, arguments);
                                    var name = id === 5226 && dependency === 4243 ? 'EmotePickerTray' :
                                        id === 5226 && dependency === 5227 ? 'EmotePalette' :
                                        id === 5227 && dependency === 5229 ? 'CollapsingPickerChrome' : null;
                                    if (!name || !value || typeof value[name] !== 'function') return value;
                                    if (facades.has(dependency)) return facades.get(dependency);
                                    var facade = value;
                                    try {
                                        var integration = pickerIntegration(require);
                                        if (integration) facade = Object.create(value, {[name]: {enumerable: true,
                                            value: integration[name](value[name])}});
                                    } catch (unavailable) { /* Stock export. */ }
                                    facades.set(dependency, facade);
                                    return facade;
                                };
                                return factory.apply(this, input);
                            }
                            factory.apply(this, arguments);
                            try {
                                if (id === 5185) extendComposer(module.exports, require);
                                else extendAutocomplete(module.exports, require);
                            } catch (unavailable) { /* Use stock exports. */ }
                        };
                    }
                    if (seen.size === 4 && global.__d === composerDefine) global.__d = define;
                    return define.apply(this, args);
                }
                parent.set.call(global, composerDefine);
            }
        });
    };
}(globalThis));

/* Appended after the UNCHANGED Stage 32C prelude, behind its native bundle hash gate. */
(function (global) {
    'use strict';
    var timestampLoader = Object.getOwnPropertyDescriptor(global, '__d');
    var core = global.__bttv32Static;
    var providers = global.__bttv32Providers;
    var animation = global.__bttv32Animation;
    var installComposer = global.__bttv32Composer;
    delete global.__bttv32Static;
    delete global.__bttv32Providers;
    delete global.__bttv32Animation;
    delete global.__bttv32Composer;
    if (!core || !timestampLoader || typeof timestampLoader.set !== 'function' || global.__bttv32Emotes) return;
    global.__bttv32Emotes = true;
    var expected = {
        3665: [1, 17, 74, 5, 239, 3666, 523, 525, 1769, 1776, 3667, 3668, 3669, 3670, 3671, 3672, 3673, 3856, 3859, 3857, 3860, 3858, 3861, 2491, 3862, 3863, 3870, 3871, 3872, 3873, 3881, 3882, 3883, 3884, 3886, 3875, 3888, 3889],
        3875: [1, 74, 5, 239, 523, 3671, 3876, 3666, 3866],
        3873: [1, 74, 5, 239, 523, 1776, 3874, 3857, 3875, 3877, 3878, 3880]
    };
    var seen = new Set(), valid = new Set(), runtime, catalogs;
    var INLINE_HEIGHT = 24, INLINE_WIDTH = 48;

    function inlineSize(width, height) {
        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
            return {width: INLINE_HEIGHT, height: INLINE_HEIGHT};
        var scale = Math.min(INLINE_HEIGHT / height, INLINE_WIDTH / width);
        return {width: width * scale, height: height * scale};
    }

    function getCatalogs() {
        if (!catalogs) catalogs = core.createCatalogs({XMLHttpRequest: global.XMLHttpRequest,
            setTimeout: global.setTimeout, clearTimeout: global.clearTimeout, now: Date.now}, providers, !!animation);
        return catalogs;
    }

    var personal = (function () {
        var EVENTS = 'wss://events.7tv.io/v3', SETS = 'https://api.7tv.app/v3/emote-sets/';
        var users = new Map(), sets = new Map(), loading = new Map(), failed = new Map(), refreshing = new Map();
        var channels = new Map(), listeners = new Set(), cache = new Map();
        var socket = null, ready = false, interval = 25000, watchdog = null, retry = null, idle = null, attempt = 0;
        var revision = 0, diag = global.__bttv32Diag || function () {};
        function config() { return global.__bttv32SettingsParity; }
        function allowed() { var c = config(); return !!c && c.enabled('7tv') && (c.get() & 2048) !== 0; }
        function validSet(id) { return !!providers && typeof providers.stvId === 'function' && providers.stvId(id); }
        function changed() { revision++; cache.clear(); listeners.forEach(function (fn) { fn(); }); }
        function store(id, data) {
            var map;
            try { map = providers.personal(data); } catch (unavailable) { map = null; }
            if (!(map instanceof Map)) return;
            if (!sets.has(id) && sets.size >= 512) sets.delete(sets.keys().next().value);
            sets.set(id, map);
            diag('7tv personal set', id, map.size);
            changed();
        }
        function load(id) {
            if (loading.has(id) || (failed.has(id) && Date.now() - failed.get(id) < 60000) ||
                    loading.size >= 8 || typeof global.XMLHttpRequest !== 'function') return;
            var xhr;
            try {
                xhr = new global.XMLHttpRequest();
                loading.set(id, xhr);
                xhr.open('GET', SETS + id, true);
                xhr.withCredentials = false;
                xhr.timeout = 15000;
                xhr.setRequestHeader('Accept', 'application/json');
                xhr.onload = function () {
                    loading.delete(id);
                    var data = null;
                    try {
                        if (xhr.status === 200 && typeof xhr.responseText === 'string' &&
                                xhr.responseText.length <= 4 * 1024 * 1024) data = JSON.parse(xhr.responseText);
                    } catch (unavailable) { data = null; }
                    if (data && data.id === id) { failed.delete(id); store(id, data); }
                    else failed.set(id, Date.now());
                };
                xhr.onerror = xhr.ontimeout = xhr.onabort = function () { loading.delete(id); failed.set(id, Date.now()); };
                xhr.send(null);
            } catch (unavailable) { loading.delete(id); failed.set(id, Date.now()); }
        }
        function refresh(id) {
            if (refreshing.has(id)) return;
            refreshing.set(id, global.setTimeout(function () { refreshing.delete(id); failed.delete(id); load(id); }, 2000));
        }
        function twitchUser(user) {
            var list = user && Array.isArray(user.connections) ? user.connections : [];
            for (var i = 0; i < list.length && i < 16; i++) {
                if (list[i] && list[i].platform === 'TWITCH') return core.channel(list[i].id);
            }
            return '';
        }
        function dispatch(type, body) {
            var object = body && body.object;
            if (type === 'entitlement.create' || type === 'entitlement.delete') {
                if (!object || object.kind !== 'EMOTE_SET' || !validSet(object.ref_id)) return;
                var uid = twitchUser(object.user), owned = users.get(uid) || [];
                diag('7tv entitlement', type, uid, object.ref_id);
                if (!uid) return;
                if (type === 'entitlement.create') {
                    if (owned.indexOf(object.ref_id) < 0) {
                        users.delete(uid);
                        users.set(uid, owned.concat(object.ref_id).slice(-4));
                        if (users.size > 5000) users.delete(users.keys().next().value);
                        changed();
                    }
                    if (!sets.has(object.ref_id)) load(object.ref_id);
                } else if (owned.indexOf(object.ref_id) >= 0) {
                    var rest = owned.filter(function (id) { return id !== object.ref_id; });
                    if (rest.length) users.set(uid, rest); else users.delete(uid);
                    changed();
                }
            } else if (type === 'emote_set.update' && body && sets.has(body.id)) {
                refresh(body.id);
            }
        }
        function send(op, d) {
            try { socket.send(JSON.stringify({op: op, d: d})); } catch (unavailable) { /* reconnect handles it */ }
        }
        function subscribe(id, op) {
            ['entitlement.*', 'emote_set.*'].forEach(function (type) {
                send(op, {type: type, condition: {ctx: 'channel', platform: 'TWITCH', id: id}});
            });
        }
        function arm() {
            if (watchdog !== null) global.clearTimeout(watchdog);
            watchdog = global.setTimeout(function () { watchdog = null; close(true); }, Math.max(interval, 5000) * 3);
        }
        function close(again) {
            var ws = socket;
            socket = null; ready = false;
            if (watchdog !== null) global.clearTimeout(watchdog);
            watchdog = null;
            if (ws) {
                ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
                try { ws.close(); } catch (unavailable) { /* already closed */ }
            }
            if (again && channels.size && retry === null) {
                var delay = Math.min(300000, 2000 * Math.pow(2, Math.min(attempt++, 8))) + Math.floor(Math.random() * 1000);
                retry = global.setTimeout(function () { retry = null; open(); }, delay);
            }
        }
        function open() {
            if (socket || retry !== null || !channels.size || !allowed() || typeof global.WebSocket !== 'function') return;
            var ws;
            try { ws = new global.WebSocket(EVENTS); } catch (unavailable) { close(true); return; }
            socket = ws;
            arm();
            ws.onmessage = function (event) {
                if (socket !== ws) return;
                var message;
                try { message = typeof event.data === 'string' && event.data.length < 1048576 ? JSON.parse(event.data) : null; }
                catch (unavailable) { message = null; }
                if (!message || typeof message.op !== 'number') return;
                arm();
                if (message.op === 1) {
                    var d = message.d || {};
                    interval = Number.isFinite(d.heartbeat_interval) && d.heartbeat_interval >= 1000 ? d.heartbeat_interval : 25000;
                    ready = true; attempt = 0;
                    diag('7tv events hello', channels.size);
                    channels.forEach(function (count, id) { subscribe(id, 35); });
                    arm();
                } else if (message.op === 0 && message.d) {
                    dispatch(message.d.type, message.d.body);
                } else if (message.op === 4 || message.op === 7) {
                    close(true);
                }
            };
            ws.onclose = ws.onerror = function () { if (socket === ws) { diag('7tv events closed'); close(true); } };
        }
        function watch(id) {
            if (!id) return function () {};
            if (idle !== null) { global.clearTimeout(idle); idle = null; }
            var count = channels.get(id) || 0;
            channels.set(id, count + 1);
            if (!count && socket && ready) subscribe(id, 35);
            open();
            return function () {
                var left = (channels.get(id) || 1) - 1;
                if (left > 0) { channels.set(id, left); return; }
                channels.delete(id);
                if (socket && ready) subscribe(id, 36);
                if (!channels.size) idle = global.setTimeout(function () {
                    idle = null;
                    if (!channels.size) { close(false); if (retry !== null) { global.clearTimeout(retry); retry = null; } }
                }, 30000);
            };
        }
        function catalog(uid) {
            var owned = uid && users.get(uid);
            if (!owned || !allowed()) return null;
            var c = config(), key = uid + '|' + c.get();
            if (cache.has(key)) return cache.get(key);
            var merged = new Map();
            owned.forEach(function (id) {
                var map = sets.get(id);
                if (map) map.forEach(function (item, code) { if (item && !merged.has(code)) merged.set(code, item); });
            });
            var filtered = c.catalog(merged);
            var result = filtered.size ? core.snapshot(new Map(), filtered) : null;
            cache.set(key, result);
            return result;
        }
        return {
            watch: watch, catalog: catalog,
            subscribe: function (fn) { listeners.add(fn); return function () { listeners.delete(fn); }; },
            revision: function () { return revision; }
        };
    }());

    function initialize(require) {
        if (runtime) return runtime;
        if (valid.size !== 3) return null;
        var React = require(74), Native = require(5);
        global.__bttv32SettingsParity.connect(Native);
        var segment = require(3857).segmentMessageBody;
        var useCheermotes = require(3874).useChatCheermoteLookup;
        var useShift = require(3666).useInlineAttachmentCenterShift;
        var CoreImage = require(2967).CoreImage;
        if (!React.createContext || !React.useSyncExternalStore || typeof segment !== 'function' ||
                typeof useCheermotes !== 'function' || typeof useShift !== 'function' ||
                typeof CoreImage !== 'function') return null;
        var Channel = React.createContext(''), Images = React.createContext(new Map()), Sender = React.createContext('');
        // These are the same two contexts read by the original EmotePart.
        var useDisplaySettings = animation && require(3671).useChatDisplaySettings;
        var useRowAnimates = animation && require(3876).useChatRowAnimates;
        var visibility = animation && animation.visibility(Native.AppState, Native.AccessibilityInfo);
        var WebPView;
        if (animation && Native.UIManager && typeof Native.requireNativeComponent === 'function') {
            try {
                if (Native.UIManager.getViewManagerConfig('BTTV32AnimatedWebP'))
                    WebPView = Native.requireNativeComponent('BTTV32AnimatedWebP');
            } catch (unavailable) { /* Verified static fallback remains available. */ }
        }

        var InlinePoster;
        if (Native.UIManager && typeof Native.requireNativeComponent === 'function') {
            try {
                if (Native.UIManager.getViewManagerConfig('BTTV32PickerPoster'))
                    InlinePoster = Native.requireNativeComponent('BTTV32PickerPoster');
            } catch (unavailable) {
                // The readable code fallback remains available.
            }
        }

        function StaticImage(props) {
            var item = props.item;
            var url = props.assetUrl || item.url;
            var state = React.useState(function () { return inlineSize(item.width, item.height); }),
                value = state[0], set = state[1];
            var alive = React.useRef(true), timer = React.useRef(null), settled = React.useRef(null);
            var details = global.__bttv32ChatDetails;
            var tap = details.useTap(React, item, props.detailsMotion, detailsMedia);
            var shift = useShift(INLINE_HEIGHT, {textFontSize: props.textFontSize, overhang: props.overhang});
            function cancelTimer() { if (timer.current !== null) global.clearTimeout(timer.current); timer.current = null; }
            function fail() {
                // The FFZ native view clears its drawable on detach and can
                // report a fresh load error after an earlier successful load.
                if (alive.current && (!settled.current || (props.platformWebP && settled.current === 'loaded'))) {
                    settled.current = 'failed'; cancelTimer(); set({failed: true});
                    if (props.onFailure) props.onFailure(url);
                }
            }
            React.useEffect(function () {
                alive.current = true;
                if (!props.fallbackOnly && !settled.current) timer.current = global.setTimeout(function () {
                    if (!settled.current) fail();
                }, 15000);
                return function () { alive.current = false; cancelTimer(); };
            }, []);
            var codeFallback = value.failed || props.fallbackOnly;
            function loaded(event) {
                if (!alive.current || settled.current) return;
                settled.current = 'loaded';
                cancelTimer();
                if (props.fixed) return;
                var s = event && event.nativeEvent && event.nativeEvent.source;
                if (!s || !Number.isFinite(s.width) || !Number.isFinite(s.height) || s.width <= 0 || s.height <= 0) return;
                var size = inlineSize(s.width, s.height);
                set(function (previous) {
                    return size.width === previous.width && size.height === previous.height ? previous : size;
                });
            }
            var imageStyle = {width: value.width, height: value.height};
            var hasPoster = props.poster && InlinePoster;
            var poster = hasPoster && React.createElement(InlinePoster, {
                posterSource: item.url, posterCode: item.code, posterColor: '#808080',
                posterNeed: props.posterNeed, posterMotion: false, style: imageStyle
            });
            var image = codeFallback ? poster : props.platformWebP ? React.createElement(WebPView, {
                sourceUrl: url, style: imageStyle, onBttvLoad: loaded, onBttvError: fail
            }) : React.createElement(CoreImage, {key: url, src: url, alt: '', resizeMode: 'contain',
                fadeDuration: 0, style: imageStyle, onLoad: loaded, onError: fail});
            var artwork = codeFallback && !hasPoster ? item.code : React.createElement(Native.View, {
                style: [{width: value.width, height: INLINE_HEIGHT, justifyContent: 'center'}, shift],
                accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants'
            }, image);
            return tap ? React.createElement(Native.Text, {
                accessibilityRole: 'button', accessibilityLabel: item.code, suppressHighlighting: true,
                onPress: function (event) {
                    if (!alive.current || (!codeFallback && settled.current !== 'loaded')) {
                        return;
                    }
                    if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
                    tap();
                }
            }, artwork) : codeFallback ? React.createElement(Native.Text, null, artwork) : artwork;
        }

        var detailsMedia = {visibility: visibility, WebPView: WebPView};
        function AnimatedImage(props) {
            var item = props.item;
            var foreground = React.useSyncExternalStore(visibility.subscribe, visibility.getSnapshot);
            var settings = typeof useDisplaySettings === 'function' ? useDisplaySettings() : null;
            var visible = typeof useRowAnimates === 'function' && useRowAnimates() === true;
            var failed = React.useState(null), failedURL = failed[0], setFailed = failed[1];
            var policy = global.__bttv32SettingsParity;
            React.useSyncExternalStore(policy.subscribe, policy.get);
            var modeAllows = policy.permits(!!settings && settings.emoteAnimationsEnabled === true);
            var enabled = foreground && visible && (policy.mode() === 0 || !props.forceStatic) && modeAllows;
            if (item.format === 'animated-webp' && !WebPView) enabled = false;
            var url = animation.choose(item, enabled, failedURL) || item.pickerPreview;
            var poster = !url && policy.mode() === 2 && item.provider === 'bttv' && item.format === 'gif' &&
                !!InlinePoster;
            var playback = !!(enabled && url && url === item.url);
            React.useLayoutEffect(function () {
                return playback && global.__bttv32ChatDetails.track(item.format === 'gif' ? 1 : 0,
                    item.format === 'animated-webp' ? 1 : 0) || undefined;
            }, [playback, item.format]);
            return React.createElement(StaticImage, {
                key: url || (poster ? 'poster' : 'code'), item: item, assetUrl: url, fallbackOnly: !url, fixed: true,
                platformWebP: item.format === 'animated-webp' && url === item.url,
                poster: poster, posterNeed: foreground && visible ? 'visible' : 'off',
                detailsMotion: playback,
                textFontSize: props.textFontSize, overhang: props.overhang,
                onFailure: url && url === item.url ? setFailed : null
            });
        }

        runtime = {React: React, Native: Native, Channel: Channel, Images: Images, Sender: Sender, catalogs: getCatalogs(),
            segment: segment, useCheermotes: useCheermotes, StaticImage: StaticImage, AnimatedImage: AnimatedImage,
            visibility: visibility, WebPView: WebPView};
        return runtime;
    }
    function extend(id, exports, require) {
        var r = initialize(require);
        if (!r) return;
        var React = r.React;
        if (id === 3665) {
            var OriginalRow = exports.ChatMessageRow;
            if (!OriginalRow || OriginalRow.$$typeof !== Symbol.for('react.memo')) return;
            exports.ChatMessageRow = React.memo(function ChannelRow(props) {
                var source = props.message && props.message.sourceRoomID;
                var id = core.channel(source || props.channelID);
                var sender = core.channel(props.message && props.message.userId);
                var policy = global.__bttv32SettingsParity;
                var stv = React.useSyncExternalStore(policy.subscribe, function () {
                    return policy.enabled('7tv') && (policy.get() & 2048) !== 0;
                });
                React.useEffect(function () { return stv ? personal.watch(id) : undefined; }, [id, stv]);
                // A context provider adds no native view and preserves the entire stock row.
                return React.createElement(r.Channel.Provider, {value: id}, React.createElement(r.Sender.Provider,
                    {value: sender}, React.createElement(OriginalRow, props)));
            });
        } else if (id === 3873) {
            var OriginalBody = exports.MessageBody;
            if (typeof OriginalBody !== 'function') return;
            exports.MessageBody = function BTTVBody(props) {
                var channel = React.useContext(r.Channel);
                var scope = React.useMemo(function () { return r.catalogs.scope(channel); }, [channel]);
                var catalog = React.useSyncExternalStore(scope.subscribe, scope.getSnapshot);
                var lookup = r.useCheermotes();
                var sender = React.useContext(r.Sender);
                var personalRevision = React.useSyncExternalStore(personal.subscribe, personal.revision);
                var own = React.useMemo(function () { return personal.catalog(sender); },
                    [sender, personalRevision, catalog]);
                var plan = React.useMemo(function () {
                    var stock = {emotes: props.emotes, images: new Map()};
                    if (typeof props.body !== 'string' || !Array.isArray(props.emotes) ||
                            props.strikethrough || (props.maskedRanges && props.maskedRanges.length) ||
                            (props.moderatedRanges && props.moderatedRanges.length)) return stock;
                    try {
                        var segments = r.segment(props.body, props.emotes, props.mentionContext,
                            {lookup: lookup, hasBits: props.hasBits}, props.moderatedRanges, props.maskedRanges);
                        return core.augment(props.body, props.emotes, segments, catalog, own);
                    } catch (unavailable) { return stock; }
                }, [props.body, props.emotes, props.mentionContext, props.hasBits, props.moderatedRanges,
                    props.maskedRanges, props.strikethrough, lookup, catalog, own]);
                var press = props.onPressEmote;
                var guarded = React.useMemo(function () {
                    if (typeof press !== 'function') return press;
                    return function (id) {
                        if (typeof id === 'string' && id.startsWith('bttv32:')) {
                            // A Twitch emote with an overlay keeps Twitch's emote card.
                            var stacked = plan.images.get(id);
                            if (stacked && stacked.stack && !stacked.base) {
                                var args = Array.prototype.slice.call(arguments);
                                args[0] = stacked.baseId;
                                return press.apply(this, args);
                            }
                            return;
                        }
                        return press.apply(this, arguments);
                    };
                }, [press, plan.images
                ]);
                var next = plan.emotes === props.emotes ? props :
                    Object.assign({}, props, {emotes: plan.emotes, onPressEmote: guarded});
                return React.createElement(r.Images.Provider, {value: plan.images}, React.createElement(OriginalBody, next));
            };
        } else {
            var OriginalEmote = exports.EmotePart;
            if (typeof OriginalEmote !== 'function') return;
            exports.EmotePart = function BTTVEmote(props) {
                var images = React.useContext(r.Images), item = images.get(props.emoteId);
                if (!item) {
                    if (typeof props.emoteId === 'string' && props.emoteId.startsWith('bttv32:')) {
                        return null;
                    }
                    return React.createElement(OriginalEmote, props);
                }
                if (item.stack) {
                    var Native = r.Native, width = 0, layers = [];
                    if (item.base) {
                        width = inlineSize(item.base.width, item.base.height).width;
                        layers.push(React.createElement(item.base.animated ? r.AnimatedImage : r.StaticImage, {
                            key: 'base|' + item.base.url, item: item.base, forceStatic: props.forceStatic,
                            textFontSize: props.textFontSize, overhang: props.overhang}));
                    } else {
                        layers.push(React.createElement(OriginalEmote, Object.assign({}, props, {key: 'base', emoteId: item.baseId})));
                    }
                    item.overlays.forEach(function (overlay, n) {
                        width = Math.max(width, inlineSize(overlay.width, overlay.height).width);
                        layers.push(React.createElement(Native.View, {key: 'zw' + n + '|' + overlay.url, pointerEvents: 'none',
                            style: {position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
                                alignItems: 'center', justifyContent: 'center'}},
                            React.createElement(overlay.animated ? r.AnimatedImage : r.StaticImage, {item: overlay,
                                forceStatic: props.forceStatic, textFontSize: props.textFontSize, overhang: props.overhang})));
                    });
                    return React.createElement(Native.View, {style: {minWidth: width, alignItems: 'center',
                        justifyContent: 'center'}}, layers);
                }
                // Synthetic artwork handles its own tap without invoking Twitch's emote callback.
                var View = item.animated ? r.AnimatedImage : r.StaticImage;
                var key = [props.emoteId, item.scope, item.channelId, item.url, item.fallback].join('|');
                return React.createElement(View, {key: key, item: item, forceStatic: props.forceStatic,
                    textFontSize: props.textFontSize, overhang: props.overhang});
            };
        }
    }
    Object.defineProperty(global, '__d', {
        configurable: true,
        set: function (define) {
            function emoteDefine(factory, id, deps) {
                if (!expected[id] || seen.has(id)) return define.apply(this, arguments);
                seen.add(id);
                var contract = expected[id];
                var args = Array.prototype.slice.call(arguments);
                if (deps && deps.length === contract.length && contract.every(function (v, i) { return v === deps[i]; })) {
                    valid.add(id);
                    args[0] = function (g, require, d, a, module) {
                        factory.apply(this, arguments);
                        try { extend(id, module.exports, require); } catch (unavailable) { /* stock exports */ }
                    };
                }
                if (seen.size === 3 && global.__d === emoteDefine) global.__d = define;
                return define.apply(this, args);
            }
            // C still owns its settings/timestamp wrappers. Its restoration hands
            // registration to this wrapper until the later MessageBody is registered.
            timestampLoader.set.call(global, emoteDefine);
        }
    });
    if (typeof installComposer === 'function') {
        try { installComposer(core.channel, getCatalogs, initialize); } catch (unavailable) { /* Keep chat hooks. */ }
    }
}(globalThis));

/* Twitch 32.0 ordinary-message highlight, integrated at the Stage I row boundary. */
(function (root) {
    'use strict';
    var KEY = 'bttv_highlight_set', MAX_ITEMS = 256, MAX_WORD = 128, MAX_BODY = 8192;
    var TITLE = 'Highlight Keywords';
    var SONIC = {backgroundColor: '#0014a5'}, SONIC_LIGHT = {backgroundColor: '#d6d9f1'};


    function stored(settings) {
        try {
            var raw = settings.getSetting(KEY);
            if (typeof raw !== 'string' || raw.length > 200000) return null;
            var list = JSON.parse(raw);
            if (!Array.isArray(list) || list.length > MAX_ITEMS) return null;
            var words = new Set();
            for (var word of list) {
                if (typeof word !== 'string' || word.length > MAX_WORD || word.includes(' ') || !word.trim())
                    return null;
                words.add(word.toLowerCase());
            }
            return words;
        } catch (unavailable) { return null; }
    }

    function matchText(text, words) {
        if (typeof text !== 'string' || text.length > MAX_BODY) return false;
        for (var begin = 0; begin < text.length;) {
            var end = text.indexOf(' ', begin);
            if (end < 0) end = text.length;
            if (begin < end && text[begin] !== '<' && text[end - 1] !== '>' &&
                    end - begin <= MAX_WORD && words.has(text.slice(begin, end).toLowerCase())) return true;
            begin = end + 1;
        }
        return false;
    }

    function stockLine(element, line) {
        // RenderItem #44088 can place a tap target, fade, error boundary and animation gate around ChatLine.
        for (var depth = 0; element && depth < 7; depth++) {
            var props = element.props;
            if (!props) return null;
            if (Object.prototype.hasOwnProperty.call(props, 'line')) return props.line === line ? props : null;
            element = props.children;
        }
        return null;
    }

    function makeKeywords(React, Native, theme, settings, segment) {
        var loaded = stored(settings), words = loaded || new Set(), matches = new WeakMap();
        var state = {words: Array.from(words).sort(), pending: false, error: loaded ? null : 'Settings unavailable'};
        var listeners = new Set(), working = false;
        var stylePairs = new Map();

        function publish(next, pending, error) {
            words = next;
            state = {words: Array.from(words).sort(), pending: pending, error: error};
            listeners.forEach(function (listen) { listen(); });
        }

        root.__bttv32RefreshSettings(Native, function () {
            var saved = stored(settings);
            if (saved) publish(saved, false, null);
        });

        function save(next) {
            if (working) return false;
            if (next.size > MAX_ITEMS) {
                publish(words, false, 'Keyword limit reached');
                return false;
            }
            working = true;
            publish(words, true, null);
            function finish() {
                var saved = stored(settings);
                var applied = saved && saved.size === next.size && Array.from(next).every(function (key) {
                    return saved.has(key);
                });
                working = false;
                publish(saved || words, false, applied ? null : 'Could not save keywords');
            }
            try { Promise.resolve(settings.setSetting(KEY, JSON.stringify(Array.from(next)))).then(finish, finish); }
            catch (unavailable) { finish(); }
            return true;
        }

        function detect(line) {
            var prior = matches.get(line);
            if (prior && prior.body === line.body && prior.emotes === line.emotes &&
                    prior.user === line.user && prior.displayName === line.displayName) return prior.value;
            var value = false;
            if (words.size) {
                function isSender(name) {
                    return typeof name === 'string' && name.length <= MAX_WORD &&
                        words.has('<' + name.toLowerCase() + '>');
                }
                value = isSender(line.user) || isSender(line.displayName);
                if (!value && typeof line.body === 'string' && line.body.length <= MAX_BODY &&
                        Array.isArray(line.emotes) && line.emotes.length <= 128) {
                    if (!line.emotes.length) value = matchText(line.body, words);
                    else if (typeof segment === 'function') {
                        try {
                            var parts = segment(line.body, line.emotes, undefined, {lookup: null, hasBits: false});
                            value = Array.isArray(parts) && parts.some(function (token) {
                                return token && token.kind === 'text' && !token.moderated && matchText(token.text, words);
                            });
                        } catch (unavailable) {
                        }
                    }
                }
            }
            matches.set(line, {body: line.body, emotes: line.emotes, user: line.user,
                displayName: line.displayName, value: value});
            return value;
        }

        function shade(line, matched, child, appearance, stripe) {
            if (!line || line.type !== 'chat' || line.deleted || line.hidden || line.isUnpublished ||
                    line.highlighted || line.hasMessageEffect) return null;
            var presentation = matched && stockLine(child, line);
            if (!presentation) {
                return null;
            }
            if (presentation.maskedRanges && presentation.maskedRanges.length) return null;
            if (!detect(line)) return null;
            var color = appearance === 'dark' ? SONIC : appearance === 'light' ? SONIC_LIGHT : null;
            if (!color) {
                return null;
            }
            var key = appearance + (stripe ? '_striped' : '');
            if (!stylePairs.has(key)) stylePairs.set(key, {keyword: color, stripe: stripe});
            return stylePairs.get(key);
        }

        function isKeywordStyle(value) { return value && (value.keyword === SONIC || value.keyword === SONIC_LIGHT); }

        function applyStyle(style, tint) {
            try {
                var flattened = Native.StyleSheet.flatten(style);
                if (typeof style !== 'function' && (!flattened || flattened.backgroundColor == null ||
                        flattened.backgroundColor === 'transparent' || flattened.backgroundColor === 0))
                    return [style, tint.keyword];
            } catch (unavailable) {}
            return tint.stripe && typeof style !== 'function' ? [tint.stripe, style] : style;
        }

        function subscribe(listener) {
            listeners.add(listener);
            return function () { listeners.delete(listener); };
        }

        function snapshot() { return state; }

        function Editor() {
            var status = React.useSyncExternalStore(subscribe, snapshot);
            var show = React.useState(false), input = React.useState('');
            var colors = theme().colors, el = React.createElement;
            var text = {color: colors.textBase, fontSize: 16};
            var button = {minHeight: 48, paddingHorizontal: 12, justifyContent: 'center'};
            function action(label, press, disabled, caption) {
                return el(Native.Pressable, {accessibilityRole: 'button', accessibilityLabel: label,
                    accessibilityState: {disabled: !!disabled}, disabled: !!disabled, onPress: press, style: button},
                el(Native.Text, {style: text}, caption || label));
            }
            function add() {
                var next = new Set(words);
                for (var item of input[0].split(' ')) {
                    if (!item.trim()) continue;
                    if (item.length > MAX_WORD) {
                        publish(words, false, 'A keyword can contain up to 128 characters');
                        return;
                    }
                    next.add(item.toLowerCase());
                }
                if (next.size !== words.size && save(next)) input[1]('');
            }
            function remove(item) {
                var next = new Set(words);
                next.delete(item);
                save(next);
            }
            var done = function () { show[1](false); };
            return el(Native.View, null, action(TITLE, function () { show[1](true); }),
                show[0] ? el(Native.Modal, {visible: true, onRequestClose: done},
                    el(Native.SafeAreaView || Native.View, {style: {flex: 1, padding: 16,
                        backgroundColor: colors.backgroundBase}},
                    el(Native.Text, {style: text, accessibilityRole: 'header'}, TITLE),
                    el(Native.Text, {style: text}, 'Add whole words or enter <username> to highlight a sender.'),
                    el(Native.View, {style: {flexDirection: 'row', alignItems: 'center'}},
                        el(Native.TextInput, {accessibilityLabel: 'Keyword', value: input[0], onChangeText: input[1],
                            onSubmitEditing: add, editable: !status.pending, returnKeyType: 'done', maxLength: 4096,
                            autoCorrect: false, autoCapitalize: 'none', style: [text, {flex: 1, minHeight: 48}]}),
                        action('Add', add, status.pending)),
                    status.error ? el(Native.Text, {style: text, accessibilityLiveRegion: 'polite'}, status.error) : null,
                    el(Native.FlatList, {data: status.words, keyExtractor: function (word) { return word; },
                        keyboardShouldPersistTaps: 'handled', ListEmptyComponent: el(Native.Text, {style: text},
                            'Highlighting is off. Add a keyword to turn it on.'),
                        renderItem: function (entry) {
                            return el(Native.View, {style: {flexDirection: 'row', alignItems: 'center'}},
                                el(Native.Text, {style: [text, {flex: 1}]}, entry.item),
                                action('Remove ' + entry.item, function () { remove(entry.item); }, status.pending, 'Remove'));
                        }}), action('Done', done))) : null);
        }

        return {shade: shade, isKeywordStyle: isKeywordStyle, applyStyle: applyStyle, Editor: Editor
        };
    }

    root.__bttv32Keywords = makeKeywords;
}(globalThis));

/* Live transcript decoration for the pinned Twitch 32.0.0 Hermes bundle. */
(function (global) {
    'use strict';
    var loader = Object.getOwnPropertyDescriptor(global, '__d');
    if (!loader || typeof loader.set !== 'function') return;
    var createKeywords = global.__bttv32Keywords;
    delete global.__bttv32Keywords;
    var LIST = 4936, ROW = 3665, LOW_TRUST = 4941;
    var depsById = {
        4941: [1, 74, 239, 523, 4942, 1769, 4943, 4944, 4945],
        3665: [1, 17, 74, 5, 239, 3666, 523, 525, 1769, 1776, 3667, 3668, 3669, 3670, 3671, 3672, 3673, 3856, 3859, 3857, 3860, 3858, 3861, 2491, 3862, 3863, 3870, 3871, 3872, 3873, 3881, 3882, 3883, 3884, 3886, 3875, 3888, 3889],
        4936: [1, 71, 17, 74, 5, 239, 4937, 523, 1776, 1769, 3673, 525, 5036, 5037, 5041, 5042, 5043, 3672, 5046, 5047, 5048, 3637, 1790, 3045, 3670, 3669, 5040, 5049, 5052, 4069, 5055]
    };
    var KEY = 'enable_split_chat', runtime;
    var DARK = {backgroundColor: '#212121'}, LIGHT = {backgroundColor: '#e0e0e0'};
    var MAX_ROWS = 4096;


    function preference(settings, Native) {
        var state = {enabled: false, pending: false}, listeners = new Set();
        function publish(enabled, pending) {
            if (state.enabled === enabled && state.pending === pending) return;
            state = {enabled: enabled, pending: pending};
            listeners.forEach(function (listener) { listener(); });
        }
        function read() {
            try {
                var value = settings.getSetting(KEY);
                if (value === 'true' || value === 'false') return value === 'true';
            } catch (unavailable) {}
            return null;
        }
        var initial = read();
        publish(initial === true, false);
        global.__bttv32RefreshSettings(Native, function () {
            var saved = read();
            if (saved !== null) publish(saved, false);
        });
        return {
            get: function () { return state; },
            enabled: function () { return state.enabled; },
            subscribe: function (listener) {
                listeners.add(listener);
                return function () { listeners.delete(listener); };
            },
            change: function (enabled) {
                if (state.pending || typeof enabled !== 'boolean' || state.enabled === enabled) return;
                publish(state.enabled, true);
                function finish() {
                    var saved = read();
                    publish(saved === null ? state.enabled : saved, false);
                }
                try { Promise.resolve(settings.setSetting(KEY, String(enabled))).then(finish, finish); }
                catch (unavailable) { finish(); }
            }
        };
    }

    // Preserve surviving keys when the head is trimmed or a row in the middle is removed.
    // A new run alternates from the first surviving neighbor, or starts even in a new transcript.
    function stripes(rows, previous) {
        if (!Array.isArray(rows) || rows.length > MAX_ROWS) return null;
        var parity = 0, result = new Map();
        if (previous) {
            for (var i = 0; i < rows.length; i++) {
                var anchor = rows[i] && previous.get(rows[i].key);
                if (anchor !== undefined) { parity = anchor ^ (i & 1); break; }
            }
        }
        for (var row of rows) {
            if (!row || typeof row.key !== 'string' || !row.key || result.has(row.key)) return null;
            if (previous && previous.has(row.key)) parity = previous.get(row.key);
            result.set(row.key, parity);
            parity ^= 1;
        }
        return result;
    }

    function jsxProxy(original, visit) {
        var proxy = Object.create(original);
        ['jsx', 'jsxs'].forEach(function (name) {
            if (typeof original[name] !== 'function') return;
            Object.defineProperty(proxy, name, {value: function (type, props, key) {
                return visit(original[name], type, props, key);
            }});
        });
        return proxy;
    }

    function initialize(require) {
        if (runtime) return runtime;
        var React = require(74), Native = require(5), theme = require(1776).useTheme, bridge = require(3136);
        if (typeof React.forwardRef !== 'function' || typeof React.useSyncExternalStore !== 'function' ||
                typeof theme !== 'function' || !bridge.isNativeSettingsAvailable()) return null;
        var nativeSettings = bridge.nativeSettingsModule();
        var settings = preference(nativeSettings, Native), Shade = React.createContext(false);
        var keywords;
        try {
            if (typeof createKeywords === 'function')
                keywords = createKeywords(React, Native, theme, nativeSettings, require(3857).segmentMessageBody);
        } catch (unavailable) {
        }
        var listTypes = new Map(), rowTypes = new Map();
        var AUTOSCROLL_TRIGGER_ZONE = 24;

        // Twitch pauses live chat when the offset moves up with no finger on the list. LegendList also
        // moves it up for layout (head rows trimmed, rows above resized), so report a non-decreasing
        // offset for those events. Drags, momentum and the list end always pass real values.
        function useFollowGuard(props) {
            var state = React.useRef(null);
            if (!state.current) state.current = {touch: false, momentum: false, shown: null};
            var onScroll = props.onScroll, beginDrag = props.onScrollBeginDrag, endDrag = props.onScrollEndDrag,
                beginMomentum = props.onMomentumScrollBegin, endMomentum = props.onMomentumScrollEnd;
            return React.useMemo(function () {
                var s = state.current;
                function pass(original, flag, value) {
                    return function () {
                        s[flag] = value;
                        s.shown = null;
                        if (typeof original === 'function') return original.apply(this, arguments);
                    };
                }
                var guarded = {onScrollBeginDrag: pass(beginDrag, 'touch', true), onScrollEndDrag: pass(endDrag, 'touch', false),
                    onMomentumScrollBegin: pass(beginMomentum, 'momentum', true),
                    onMomentumScrollEnd: pass(endMomentum, 'momentum', false)};
                if (typeof onScroll === 'function') guarded.onScroll = function (event) {
                    var n = event && event.nativeEvent, offset = n && n.contentOffset;
                    if (!offset || typeof offset.y !== 'number' || !n.contentSize || !n.layoutMeasurement)
                        return onScroll.apply(this, arguments);
                    var y = offset.y, fromEnd = n.contentSize.height - n.layoutMeasurement.height - y;
                    if (s.touch || s.momentum || fromEnd <= AUTOSCROLL_TRIGGER_ZONE || s.shown === null || y >= s.shown) {
                        s.shown = s.touch || s.momentum ? null : y;
                        return onScroll.apply(this, arguments);
                    }
                    var shifted = Object.assign({}, n, {contentOffset: Object.assign({}, offset, {y: s.shown})});
                    return onScroll.call(this, Object.assign({}, event, {nativeEvent: shifted}));
                };
                return guarded;
            }, [onScroll, beginDrag, endDrag, beginMomentum, endMomentum]);
        }

        function listType(type) {
            if (listTypes.has(type)) return listTypes.get(type);
            var Wrapper = React.forwardRef(function SplitTranscript(props, ref) {
                var enabled = React.useSyncExternalStore(settings.subscribe, settings.enabled);
                var committed = React.useRef(null);
                var activeTheme = theme();
                var color = activeTheme && activeTheme.appearance;
                var tint = color === 'dark' ? DARK : color === 'light' ? LIGHT : null;
                var rows = props.data;
                var map = React.useMemo(function () { return stripes(rows, committed.current); }, [rows]);
                React.useLayoutEffect(function () {
                    committed.current = map;
                }, [map]);
                var original = props.renderItem;
                var render = React.useMemo(function () {
                    return function (info) {
                        var child = original.apply(this, arguments);
                        var item = info && info.item;
                        var eligible = !!(item && item.line && item.line.type === 'chat' &&
                            !item.line.hidden && !item.line.isUnpublished);
                        var matched = !!(map && item && map.has(item.key) &&
                            (!Number.isInteger(info.index) || (rows[info.index] && rows[info.index].key === item.key &&
                                rows[info.index].line === item.line)));
                        // Keep the same provider and child component types through toggle and recycling.
                        var stripe = enabled && eligible && matched && map.get(item.key) === 1 ? tint || false : false;
                        var atIndex = eligible && Number.isInteger(info.index) && Array.isArray(rows) ? rows[info.index] : null;
                        var keyword = keywords && eligible && keywords.shade(item.line,
                            !!(atIndex && typeof item.key === 'string' && atIndex.key === item.key &&
                                atIndex.line === item.line), child, color, stripe);
                        return React.createElement(Shade.Provider, {value: keyword || stripe}, child);
                    };
                }, [original, rows, map, enabled, tint, color]);
                var guarded = useFollowGuard(props);
                return React.createElement(type, Object.assign({}, props, guarded, {ref: ref, renderItem: render}));
            });
            listTypes.set(type, Wrapper);
            return Wrapper;
        }

        function rowType(type) {
            if (rowTypes.has(type)) return rowTypes.get(type);
            var Wrapper = React.forwardRef(function SplitRowRoot(props, ref) {
                var shade = React.useContext(Shade);
                var style = React.useMemo(function () {
                    // A preexisting stock background takes precedence. The stock
                    // body, reply content and moderation/highlight overlays stay intact.
                    if (keywords && keywords.isKeywordStyle(shade)) return keywords.applyStyle(props.style, shade);
                    return shade && typeof props.style !== 'function' ? [shade, props.style] : props.style;
                }, [shade, props.style]);
                return React.createElement(type, Object.assign({}, props, {ref: ref, style: style}));
            });
            rowTypes.set(type, Wrapper);
            return Wrapper;
        }

        function PreserveLowTrust(props) {
            var tint = React.useContext(Shade);
            if (keywords.isKeywordStyle(tint)) {
                tint = tint.stripe;
            }
            return React.createElement(Shade.Provider, {value: tint}, props.children);
        }

        runtime = {React: React, Native: Native, theme: theme, settings: settings, keywords: keywords,
            visit: function (target) {
                return function (jsx, type, props, key) {
                    if (keywords && props && target === LOW_TRUST &&
                            Object.prototype.hasOwnProperty.call(props, 'Icon') &&
                            type === require(4945).LowTrustMonitoringLine) {
                        props = Object.assign({}, props, {children: React.createElement(PreserveLowTrust, null, props.children)});
                    }
                    if (props && target === LIST && props.testID === 'chat-message-list' &&
                            typeof props.renderItem === 'function') type = listType(type);
                    if (props && target === ROW && props.testID === 'chat-message-row' &&
                            (type === Native.View || type === Native.Pressable)) type = rowType(type);
                    return jsx(type, props, key);
                };
            }};
        return runtime;
    }

    var pending = new Set([LIST, ROW, LOW_TRUST]);
    Object.defineProperty(global, '__d', {configurable: true, set: function (define) {
        function register(factory, id, deps) {
            if (!pending.delete(id)) return define.apply(this, arguments);
            var args = Array.prototype.slice.call(arguments), wanted = depsById[id];
            if (deps && deps.length === wanted.length && wanted.every(function (v, i) { return deps[i] === v; })) {
                args[0] = function (g, require, d, a, module) {
                    var r;
                    try { r = initialize(require); } catch (unavailable) {}
                    if (!r) return factory.apply(this, arguments);
                    var invocation = Array.prototype.slice.call(arguments);
                    var jsx;
                    invocation[1] = function (dependency) {
                        var original = require(dependency);
                        if (dependency !== 239) return original;
                        return jsx || (jsx = jsxProxy(original, r.visit(id)));
                    };
                    return factory.apply(this, invocation);
                };
            }
            if (!pending.size && global.__d === register) global.__d = define;
            return define.apply(this, args);
        }
        loader.set.call(global, register);
    }});
}(globalThis));

/* Filter only incoming transcript lines owned by the pinned live-chat store. */
(function (root) {
    'use strict';
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!descriptor || typeof descriptor.set !== 'function') return;
    var STORE = 3685, TRANSPORT = 3688, KEY = 'bttv_blacklist_set';
    var deps = [1, 17, 74, 3674, 3055, 3686, TRANSPORT, 3684, 3679, 523];


    function refreshOnResume(Native, read) {
        root.__bttv32SettingsParity.observePreferences(Native, read);
        if (Native && Native.AppState && typeof Native.AppState.addEventListener === 'function') {
            Native.AppState.addEventListener('change', function (state) {
                if (state === 'active') read();
            });
        }
    }
    root.__bttv32RefreshSettings = refreshOnResume;

    function loadWords(settings) {
        var raw = settings.getSetting(KEY);
        if (typeof raw !== 'string' || raw.length > 200000) return null;
        try {
            var entries = JSON.parse(raw);
            if (!Array.isArray(entries) || entries.length > 256) return null;
            var words = new Set();
            for (var word of entries) {
                if (typeof word !== 'string' || word.length > 128 || word.includes(' ') || !word.trim()) return null;
                words.add(word.toLowerCase());
            }
            return words;
        } catch (invalid) { return null; }
    }

    function matches(text, words) {
        for (var start = 0; start < text.length;) {
            var space = text.indexOf(' ', start), end = space < 0 ? text.length : space;
            if (end > start && end - start <= 128 && words.has(text.slice(start, end).toLowerCase())) return true;
            start = end + 1;
        }
        return false;
    }

    function configure(transport, require) {
        var Stock = transport.LibraryTmiClient, bridge = require(3136);
        var tokenizer = require(3857);
        var segment = tokenizer.segmentMessageBody;
        if (typeof Stock !== 'function' || typeof Stock.prototype.onLine !== 'function' ||
                !bridge.isNativeSettingsAvailable() || typeof segment !== 'function') return transport;
        var settings = bridge.nativeSettingsModule(), words = new Set();
        function read() {
            var next;
            try { next = loadWords(settings); } catch (unavailable) { next = null; }
            if (next) words = next;
        }
        read();
        refreshOnResume(require(5), read);

        function drops(line) {
            if (!words.size) return false;
            if (!line || (line.type !== 'chat' && line.type !== 'firstchatter') ||
                    line.hidden || line.deleted || line.isUnpublished || typeof line.body !== 'string' ||
                    line.body.length > 8192 || !Array.isArray(line.emotes) || line.emotes.length > 128) {
                return false;
            }
            try {
                var body = line.body, emotes = line.emotes;
                if (line.gif) {
                    var withoutGif = tokenizer.stripGifPlaceholder(body, emotes, line.gif);
                    body = withoutGif.body;
                    emotes = withoutGif.emotes;
                }
                var parts = segment(body, emotes, undefined, {lookup: null, hasBits: false});
                for (var part of parts) {
                    if (part.kind === 'text' && typeof part.text === 'string' && matches(part.text, words)) {
                        return true;
                    }
                }
            } catch (unavailable) {
            }
            return false;
        }

        class TranscriptClient extends Stock {
            onLine(listener) {
                return super.onLine(function (line) {
                    if (!drops(line)) return listener.apply(this, arguments);
                });
            }
        }
        var replacement = Object.create(transport);
        Object.defineProperty(replacement, 'LibraryTmiClient', {value: TranscriptClient});
        return replacement;
    }

    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        function register(factory, id, actual) {
            if (id !== STORE) return define.apply(this, arguments);
            if (root.__d === register) root.__d = define;
            if (!actual || actual.length !== deps.length || deps.some(function (dep, i) { return actual[i] !== dep; })) {
                return define.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = function (g, require) {
                var replacement;
                var parameters = Array.prototype.slice.call(arguments);
                parameters[1] = function (name) {
                    var original = require.apply(this, arguments);
                    if (name !== TRANSPORT) return original;
                    if (!replacement) {
                        try { replacement = configure(original, require); }
                        catch (unavailable) { replacement = original; }
                    }
                    return replacement;
                };
                return factory.apply(this, parameters);
            };
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Keep the legacy section order and omit the 32.0-only rewards shortcut from this sheet. */
(function (root) {
    'use strict';
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!descriptor || typeof descriptor.set !== 'function') return;
    var SHEET = 5291;
    var deps = [1, 17, 74, 5, 239, 1790, 1776, 3129, 1769, 523, 3066, 525, 3458, 5292, 3099, 3100, 5321, 5322, 5098, 5196, 5323, 3063, 3064, 5345];
    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        function register(factory, id, actual) {
            if (id !== SHEET) return define.apply(this, arguments);
            if (root.__d === register) root.__d = define;
            if (!actual || actual.length !== deps.length || deps.some(function (dep, i) { return actual[i] !== dep; }))
                return define.apply(this, arguments);
            var args = Array.prototype.slice.call(arguments);
            args[0] = function (g, require, importDefault, importAll, module) {
                factory.apply(this, arguments);
                var React = require(74), Sheet = module.exports.ChatSettingsSheet;
                if (typeof Sheet !== 'function' || typeof React.createElement !== 'function') return;
                module.exports.ChatSettingsSheet = function ChatSettingsSheet(props) {
                    return React.createElement(Sheet, Object.assign({}, props, {
                        channelModesFirst: true,
                        onOpenDrops: undefined
                    }));
                };
            };
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Additive global badges at the stock ChatMessageRow presentation boundary. */
(function (root) {
    'use strict';
    var ROW = 3665;
    var deps = [1, 17, 74, 5, 239, 3666, 523, 525, 1769, 1776, 3667, 3668, 3669, 3670, 3671, 3672, 3673, 3856, 3859, 3857, 3860, 3858, 3861, 2491, 3862, 3863, 3870, 3871, 3872, 3873, 3881, 3882, 3883, 3884, 3886, 3875, 3888, 3889];
    var providers = ['BTTV', 'FFZ', 'CHATTERINO'];
    var version = 'ce';
    var prefix = 'bttv-ce-badge-';
    var empty = Object.freeze([]);
    var TTL = 24 * 60 * 60 * 1000;
    var BACKOFF = [30000, 120000];


    function author(value) {
        if (typeof value === 'number' && Number.isSafeInteger(value)) value = String(value);
        return typeof value === 'string' && /^[0-9]{1,20}$/.test(value) ? value.replace(/^0+/, '') : '';
    }

    function catalog(provider, payload) {
        if (typeof payload !== 'string' || payload.length > 3500000) throw new Error('badge catalog');
        var data = JSON.parse(payload);
        if (!data || !Array.isArray(data.badges) || data.badges.length > 16 ||
                typeof data.incomplete !== 'boolean') throw new Error('badge catalog');
        var order = data.badges.slice().sort(function (left, right) {
            var a = left[0], b = right[0];
            return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
        });
        var authors = new Map(), seen = new Set(), assignments = 0;
        order.forEach(function (row) {
            if (!Array.isArray(row) || row.length !== 4 || typeof row[0] !== 'string' ||
                    !/^[a-z0-9]{1,16}$/.test(row[0]) || seen.has(row[0]) || typeof row[1] !== 'string' ||
                    typeof row[2] !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(row[2]) ||
                    row[2].length > 43720 || !Array.isArray(row[3])) throw new Error('badge definition');
            assignments += row[3].length;
            if (assignments > 100000) throw new Error('badge assignment limit');
            seen.add(row[0]);
            var asset = {title: row[1], image1x: row[2], image2x: row[2], image4x: row[2]};
            var badge = {set: prefix + provider.toLowerCase() + '-' + row[0], asset: asset};
            row[3].forEach(function (id) {
                if (typeof id !== 'string' || !/^[1-9][0-9]{0,19}$/.test(id)) throw new Error('badge assignment');
                var badges = authors.get(id);
                if (!badges) authors.set(id, badges = []);
                if (badges.length < 8 && badges[badges.length - 1] !== badge) badges.push(badge);
            });
        });
        return {authors: authors, incomplete: data.incomplete};
    }

    function store(native) {
        var slots = providers.map(function (name) {
            return {name: name, authors: new Map(), pending: false, expires: 0, attempts: 0, timer: null};
        });
        var listeners = new Set();

        function ensure(slot) {
            if (slot.pending || slot.timer !== null || Date.now() < slot.expires) return;
            if (!slot.attempts) {
            }
            slot.pending = true;
            Promise.resolve().then(function () { return native.getCatalog(slot.name); }).then(function (payload) {
                var data = catalog(slot.name, payload);
                if (!data.incomplete || !slot.authors.size) {
                    slot.authors = data.authors;
                    listeners.forEach(function (listener) { listener(); });
                }
                return !data.incomplete;
            }, function () { return false; }).catch(function () { return false; }).then(function (complete) {
                slot.pending = false;
                if (complete) {
                    slot.attempts = 0;
                    slot.expires = Date.now() + TTL;
                    return;
                }
                if (slot.attempts === BACKOFF.length) {
                    slot.attempts = 0;
                    slot.expires = Date.now() + TTL;
                    return;
                }
                slot.expires = Date.now() + BACKOFF[slot.attempts++];
                schedule(slot);
            });
        }

        function schedule(slot) {
            if (!listeners.size || slot.timer !== null || !slot.attempts) return;
            slot.timer = root.setTimeout(function () {
                slot.timer = null;
                if (listeners.size) ensure(slot);
            }, Math.max(0, slot.expires - Date.now()));
        }

        function subscribe(listener) {
            listeners.add(listener);
            slots.forEach(function (slot) {
                if (slot.expires > Date.now()) {
                    schedule(slot);
                } else {
                    ensure(slot);
                }
            });
            return function () {
                listeners.delete(listener);
                if (!listeners.size) slots.forEach(function (slot) {
                    if (slot.timer !== null) root.clearTimeout(slot.timer);
                    slot.timer = null;
                });
            };
        }

        function lookup(id) {
            var current = empty, lists = empty;
            return function () {
                if (!id) return empty;
                var next = slots.map(function (slot) { return slot.authors.get(id) || empty; });
                if (next.some(function (value, i) { return value !== lists[i]; })) {
                    lists = next;
                    current = next.some(function (value) { return value.length > 0; }) ?
                        next[0].concat(next[1], next[2]).slice(0, 8) : empty;
                }
                return current;
            };
        }
        return {subscribe: subscribe, lookup: lookup};
    }

    function decorate(props, additions) {
        var model = props.message, registry = props.badgeRegistry;
        if (!additions.length || !model || !registry || typeof registry !== 'object' ||
                model.deleted || model.hidden || (model.badges != null &&
                (typeof model.badges !== 'object' || Array.isArray(model.badges)))) return props;
        var badges, assets;
        additions.forEach(function (badge) {
            if ((model.badges && Object.prototype.hasOwnProperty.call(model.badges, badge.set)) ||
                    badge.set + '/' + version in registry) {
                return;
            }
            if (!badges) {
                badges = Object.assign(Object.create(null), model.badges);
                // Stock image and accessibility resolution use indexed lookups.
                assets = Object.create(registry);
            }
            badges[badge.set] = version;
            assets[badge.set + '/' + version] = badge.asset;
        });
        return badges ? Object.assign({}, props, {message: Object.assign({}, model, {badges: badges}),
            badgeRegistry: assets}) : props;
    }

    function install(exports, require) {
        var React = require(74), native = require(5).NativeModules;
        native = native && native.BTTV32Badges;
        var Stock = exports.ChatMessageRow;
        if (!native || typeof native.getCatalog !== 'function' || typeof React.useSyncExternalStore !== 'function' ||
                !Stock || Stock.$$typeof !== Symbol.for('react.memo')) return false;
        var catalogs = store(native);
        function inactive() { return function () {}; }
        exports.ChatMessageRow = React.memo(function BadgeRow(props) {
            var model = props.message;
            var id = model && !model.deleted && !model.hidden ? author(model.userId) : '';
            var snapshot = React.useMemo(function () { return catalogs.lookup(id); }, [id]);
            var additions = React.useSyncExternalStore(id ? catalogs.subscribe : inactive, snapshot);
            var next = React.useMemo(function () { return decorate(props, additions); }, [props, additions]);
            return React.createElement(Stock, next);
        });
        return true;
    }

    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!descriptor || typeof descriptor.set !== 'function') return;
    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var pending = true;
        function register(factory, id, actual) {
            if ((!pending || id === ROW) && root.__d === register) root.__d = define;
            if (!pending || id !== ROW) return define.apply(this, arguments);
            pending = false;
            if (!actual || actual.length !== deps.length || deps.some(function (dep, index) {
                return actual[index] !== dep;
            })) return define.apply(this, arguments);
            var args = Array.prototype.slice.call(arguments);
            args[0] = function (g, require, d, a, module) {
                factory.apply(this, arguments);
                try {
                    var installed = install(module.exports, require);
                } catch (failure) {
                }
            };
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Stage 32L: observe authenticated forwarding, then project ranked history into the existing picker. */
(function (root) {
    'use strict';
    var contract = {"id":4925,"factory":4929,"deps":[1, 3672, 17, 74, 5, 239, 4926, 1755, 1779, 523, 3151, 4936, 1776, 5056, 1769, 525, 4242, 3513, 5057, 5067, 3673, 5069, 5043, 3663, 5071, 5075, 5078, 5079, 5081, 5083, 5084, 4835, 3904, 5085, 3447, 4166, 4304, 5086, 5089, 5090, 5092, 5093, 5094, 5095, 5096, 5099, 5076, 5100, 5101, 5102, 5117, 5119, 5120, 5163, 5174, 5175, 5176, 5177, 3651, 3637, 5178, 1690, 5112, 5183, 5185, 5194, 5197, 3154, 5198, 5201, 5203, 4389, 5204, 4243, 5205, 4880, 3655, 2457, 5206, 5207, 5208, 5209, 1726, 4194, 4195, 4197, 4227, 4191, 5210, 4184, 5213, 5214, 5215, 1740, 1739, 1741, 5199, 3178, 4943, 5216, 5217, 5218, 5219, 5221, 5224, 4937, 3668, 5225, 3892, 5226, 5246, 5248, 4541, 5249, 5250, 5251, 4651, 4536, 4540, 5253, 4964, 5254, 5260, 5261, 5262, 5263, 5265, 5267, 4359, 5268, 5278, 4080, 5279, 5281, 5285, 4829, 3075, 5286, 5289, 5290, 3889, 5291, 3532, 5346, 5351, 5352, 5040, 4158, 3859, 3874, 3868, 3671, 5353, 5354, 4657, 5038]};
    var blank = Object.freeze([]);
    var noSubscription = function () { return function () {}; };
    var idle = {subscribe: noSubscription, get: function () { return blank; }};
    var providers = {bttv: 'BTTV', ffz: 'FFZ', '7tv': 'STV'};
    var edge = /[.,!?;:'"()[\]{}<>\-…‘’“”]/;
    try { edge = new RegExp('[\\p{Pd}\\p{Ps}\\p{Pe}\\p{Po}\\p{Pi}\\p{Pf}]', 'u'); }
    catch (unavailable) { /* Use the existing picker's punctuation on older engines. */ }
    var context, history, indexes = new WeakMap();

    function viewerContext(React) {
        if (!context) context = React.createContext(null);
        return context;
    }


    function number(value) {
        return (typeof value === 'string' || (typeof value === 'number' && Number.isSafeInteger(value))) &&
            /^[1-9][0-9]{0,18}$/.test(String(value)) ? String(value) : '';
    }

    function binding(item) { return [providers[item.provider], item.id, item.channelId || '0', item.code]; }
    function key(row) { return JSON.stringify(row); }

    function matches(text, snapshot, native, room) {
        if (typeof text !== 'string' || !text || text.length > 4096 || text.trimStart().startsWith('/') ||
                !snapshot || !snapshot.tree || !native) return blank;
        var occurrences = new Map();
        text.split(/\s+/u).forEach(function (run) {
            if (!run || run.startsWith('@') || run.includes('://') || run.startsWith('www.')) return;
            var letters = Array.from(run), end = letters.length;
            while (end && edge.test(letters[end - 1])) end--;
            var winner = null, length = 0;
            for (var i = 0; i < letters.length; i++) {
                var node = snapshot.tree, code = '';
                for (var j = i; j < letters.length && j - i < 64; j++) {
                    code += letters[j];
                    node = node && node.next.get(letters[j]);
                    if (j + 1 < end) continue;
                    if (native.has(code.toLowerCase())) return;
                    if (node && node.item && j + 1 - i > length) {
                        winner = node.item;
                        length = j + 1 - i;
                    }
                }
                if (!edge.test(letters[i])) break;
            }
            if (!winner || !providers[winner.provider] ||
                    (winner.channelId && winner.channelId !== room)) return;
            var row = binding(winner), id = key(row), old = occurrences.get(id);
            if (old) old[4]++;
            else occurrences.set(id, row.concat(1));
        });
        return Array.from(occurrences.values());
    }

    function createStore(native) {
        var accounts = new Map();
        function store(viewer) {
            var existing = accounts.get(viewer);
            if (existing) {
                accounts.delete(viewer);
                accounts.set(viewer, existing);
                return existing;
            }
            if (accounts.size === 4) accounts.delete(accounts.keys().next().value);
            var listeners = new Set(), uses = blank, loaded = false, pending = false, requested = 0, applied = 0;
            function request(batch) {
                var ticket = ++requested;
                Promise.resolve().then(function () {
                    return batch ? native.recordUsage(viewer, JSON.stringify(batch)) : native.readHistory(viewer);
                }).then(function (payload) {
                    var result = typeof payload === 'string' ? JSON.parse(payload) : null;
                    if (ticket < applied || accounts.get(viewer) !== entry) {
                        return;
                    }
                    if (!result || !Array.isArray(result.uses) || result.uses.length > 50)
                        throw new Error('history unavailable');
                    applied = ticket;
                    loaded = true;
                    uses = result.uses;
                    listeners.forEach(function (listener) { listener(); });
                }).catch(function () {
                }).then(function () { if (!batch) pending = false; });
            }
            var entry = {
                get: function () { return uses; },
                subscribe: function (listener) {
                    listeners.add(listener);
                    if (!loaded && !pending) { pending = true; request(null); }
                    return function () { listeners.delete(listener); };
                },
                record: request
            };
            accounts.set(viewer, entry);
            return entry;
        }
        return {store: store};
    }

    function useComposer(React, id, scope, options, nativeCodes, displayToken) {
        var session = React.useContext(viewerContext(React));
        var suggestions = options.emoteSuggestions;
        var stock = React.useMemo(function () {
            return Array.isArray(suggestions) ? nativeCodes(suggestions, displayToken) : null;
        }, [suggestions]);
        React.useLayoutEffect(function () {
            if (!session || session.room !== id || !stock) return;
            var registration = {scope: scope, native: stock};
            session.source = registration;
            return function () { if (session.source === registration) session.source = null; };
        }, [session, id, scope, stock]);
    }

    function usePicker(React, room) {
        var session = React.useContext(viewerContext(React));
        var store = React.useMemo(function () {
            return session && session.room === room ? session.store : idle;
        }, [session, room]);
        return React.useSyncExternalStore(store.subscribe, store.get);
    }

    function resolve(uses, catalog, room, needle) {
        if (!uses.length) return blank;
        var byIdentity = indexes.get(catalog);
        if (!byIdentity) {
            byIdentity = new Map();
            catalog.forEach(function (entry) { byIdentity.set(key(binding(entry.item)), entry); });
            indexes.set(catalog, byIdentity);
        }
        var result = [];
        for (var i = 0; i < uses.length && result.length < 24; i++) {
            var entry = byIdentity.get(key(uses[i]));
            if (entry && (!entry.item.channelId || entry.item.channelId === room) && entry.folded.includes(needle))
                result.push(entry.item);
        }
        return result;
    }

    function selector(React, original) {
        return function useUsageSelector(store, select) {
            var selected = original.apply(this, arguments);
            var session = React.useContext(context);
            if (!session || typeof selected !== 'function' || !store || typeof store.getState !== 'function')
                return selected;
            try { if (store.getState().send !== selected) return selected; }
            catch (unavailable) { return selected; }
            var existing = session.sends.get(selected);
            if (existing) return existing;
            function recordForwarded(text) {
                var admitted = false, source = session.source;
                try {
                    var state = store.getState(), transport = state && state._tmiClient;
                    admitted = !!(session.active && source && state.send === selected && transport &&
                        typeof transport.login === 'string' && transport.login.toLowerCase() === session.login &&
                        number(transport.channelID) === session.room);
                } catch (unavailable) { /* Keep original send behavior. */ }
                var result = selected.apply(this, arguments);
                if (admitted) {
                    try {
                        var batch = matches(text, source.scope.getSnapshot(), source.native, session.room);
                        if (batch.length) {
                            session.store.record(batch);
                        }
                    } catch (unavailable) {
                    }
                }
                return result;
            }
            session.sends.set(selected, recordForwarded);
            return recordForwarded;
        };
    }

    function wrapArea(React, stock) {
        return function HistoryChatArea(props) {
            var login = typeof props.userLogin === 'string' ? props.userLogin.toLowerCase() : '';
            var viewer = login ? number(props.currentUserID) : '', room = number(props.channelID);
            var session = React.useMemo(function () {
                return viewer && room ? {room: room, login: login, store: history.store(viewer),
                    sends: new WeakMap(), active: false} : null;
            }, [viewer, room, login]);
            React.useLayoutEffect(function () {
                if (!session) return;
                session.active = true;
                return function () { session.active = false; };
            }, [session]);
            return React.createElement(context.Provider, {value: session}, React.createElement(stock, props));
        };
    }

    root.__bttv32FrequentlyUsed = {useComposer: useComposer, usePicker: usePicker, resolve: resolve
    };
    var preceding = Object.getOwnPropertyDescriptor(root, '__d');
    if (!contract || !preceding || typeof preceding.set !== 'function') return;
    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var pending = true;
        function register(factory, id, deps) {
            if ((!pending || id === contract.id) && root.__d === register) root.__d = define;
            if (!pending || id !== contract.id) return define.apply(this, arguments);
            pending = false;
            if (!deps || deps.length !== contract.deps.length ||
                    contract.deps.some(function (dep, i) { return deps[i] !== dep; })) {
                return define.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = function (g, require, d, a, module) {
                var invocation = Array.prototype.slice.call(arguments), React, dependencies, enabled = false;
                try {
                    React = require(74);
                    var Native = require(5).NativeModules, native = Native && Native.BTTV32EmoteUsage;
                    if (native && typeof native.readHistory === 'function' && typeof native.recordUsage === 'function' &&
                            React && typeof React.createContext === 'function') {
                        viewerContext(React);
                        history = createStore(native);
                        invocation[1] = function (dependency) {
                            var stock = require.apply(this, arguments);
                            if (dependency !== 3673 || typeof stock.useChatSelector !== 'function') return stock;
                            return dependencies || (dependencies = Object.create(stock,
                                {useChatSelector: {value: selector(React, stock.useChatSelector)}}));
                        };
                        enabled = true;
                    }
                } catch (unavailable) { /* Leave the stock module call intact. */ }
                var result = factory.apply(this, invocation);
                if (enabled && typeof module.exports.ChatArea === 'function') {
                    module.exports.ChatArea = wrapArea(React, module.exports.ChatArea);
                }
                return result;
            };
            return define.apply(this, args);
        }
        preceding.set.call(root, register);
    }});
}(globalThis));

(function (root) {
    'use strict';
    var contracts = {"3685":{"factory":3689,"deps":[1, 17, 74, 3674, 3055, 3686, 3688, 3684, 3679, 523]},"4925":{"factory":4929,"deps":[1, 3672, 17, 74, 5, 239, 4926, 1755, 1779, 523, 3151, 4936, 1776, 5056, 1769, 525, 4242, 3513, 5057, 5067, 3673, 5069, 5043, 3663, 5071, 5075, 5078, 5079, 5081, 5083, 5084, 4835, 3904, 5085, 3447, 4166, 4304, 5086, 5089, 5090, 5092, 5093, 5094, 5095, 5096, 5099, 5076, 5100, 5101, 5102, 5117, 5119, 5120, 5163, 5174, 5175, 5176, 5177, 3651, 3637, 5178, 1690, 5112, 5183, 5185, 5194, 5197, 3154, 5198, 5201, 5203, 4389, 5204, 4243, 5205, 4880, 3655, 2457, 5206, 5207, 5208, 5209, 1726, 4194, 4195, 4197, 4227, 4191, 5210, 4184, 5213, 5214, 5215, 1740, 1739, 1741, 5199, 3178, 4943, 5216, 5217, 5218, 5219, 5221, 5224, 4937, 3668, 5225, 3892, 5226, 5246, 5248, 4541, 5249, 5250, 5251, 4651, 4536, 4540, 5253, 4964, 5254, 5260, 5261, 5262, 5263, 5265, 5267, 4359, 5268, 5278, 4080, 5279, 5281, 5285, 4829, 3075, 5286, 5289, 5290, 3889, 5291, 3532, 5346, 5351, 5352, 5040, 4158, 3859, 3874, 3868, 3671, 5353, 5354, 4657, 5038]},"5067":{"factory":5071,"deps":[74, 523, 525, 3673, 5068]}};
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!contracts || !descriptor || typeof descriptor.set !== 'function') {
        throw new Error('Anon Chat registration is unavailable.');
    }

    var account = 0, guest = 1, unavailable = 2, mode;
    var supported = true;
    function activeMode(require) {
        if (mode === undefined) {
            mode = unavailable;
            try {
                var bridge = require(5).NativeModules.BTTV32AnonChat;
                var active = bridge.getActiveMode();
                if (active === account || active === guest) mode = active;
            } catch (error) { /* Prevent a chat connection when the active preference is unknown. */ }
        }
        return supported || mode === account ? mode : unavailable;
    }


    function rejectContract() {
        supported = false;
    }

    function installStore(exports, require) {
        var names = ['useChatStore', 'acquireChatStore', 'getOrCreateChatStore', 'peekChatStore', 'releaseChatStore'];
        if (names.some(function (name) { return typeof exports[name] !== 'function'; }) ||
                typeof exports.chatAuthOptions !== 'function') {
            rejectContract();
        }
        var cache = new WeakMap();
        names.forEach(function (name) {
            var stock = exports[name];
            exports[name] = function (channel, options) {
                var selected = activeMode(require);
                if (selected === account) return stock.apply(this, arguments);
                if (selected !== guest && !(name === 'releaseChatStore' && mode === guest))
                    throw new Error('Chat identity is unavailable.');
                // Preserve stock cache and lifecycle options. Use the same absent fields as chatAuthOptions.
                if (options && ('login' in options || 'token' in options)) {
                    var normalized = cache.get(options);
                    if (!normalized) {
                        normalized = Object.assign({}, options);
                        delete normalized.login;
                        delete normalized.token;
                        cache.set(options, normalized);
                    }
                    options = normalized;
                }
                return stock.call(this, channel, options);
            };
        });
        var stockAuthOptions = exports.chatAuthOptions;
        exports.chatAuthOptions = function () {
            if (activeMode(require) === account) return stockAuthOptions.apply(this, arguments);
            return stockAuthOptions();
        };
    }

    function override(stock, name, value) {
        return Object.create(stock, {[name]: {value: value}});
    }

    function withoutIdentity(stock) {
        return function () {
            stock.apply(this, arguments);
            return {isLoggedIn: false, token: undefined};
        };
    }

    function withoutInput(props) {
        return Object.assign({}, props, {
            userLogin: undefined, currentUserID: undefined,
            initialTray: undefined, initialReply: undefined, initialFocus: false,
            onProvideOpenTray: undefined, onProvideAppendChatText: undefined
        });
    }

    function hideInput() {
        return null;
    }

    function blockInput() {
    }

    // Exact dependency imports of ChatArea and useTheatreChatStore. The module exports stay scoped.
    var areaHooks = {
        525: ['useAuth', withoutIdentity],
        5174: ['useReplyDraft', function (stock) {
            return function () {
                var state = stock.apply(this, arguments);
                return Object.assign({}, state, {startReply: blockInput});
            };
        }],
        4080: ['ComposerLift', function () { return hideInput; }],
        5218: ['ChatAutocompleteTray', function () { return hideInput; }]
    };
    var theatreHooks = {525: ['useAuthOptional', withoutIdentity]};

    function installScope(factory, invocation, module, require, contractsMatch, hooks, area) {
        var cache = new Map();
        invocation[1] = function (id) {
            var stock = require.apply(this, arguments);
            var hook = hooks[id];
            if (!hook || activeMode(require) === account) return stock;
            if (cache.has(id)) return cache.get(id);
            var value = stock && stock[hook[0]];
            if (!(typeof value === 'function' || (value && typeof value === 'object'))) {
                rejectContract();
                throw new Error('An Anon Chat dependency is unavailable.');
            }
            var scoped = override(stock, hook[0], hook[1](value));
            cache.set(id, scoped);
            return scoped;
        };
        var result = factory.apply(this, invocation);
        if (!area) return result;
        if (activeMode(require) === account) {
            return result;
        }
        var render = module.exports.ChatArea;
        if (typeof render !== 'function') rejectContract();
        module.exports.ChatArea = function AnonymousChatArea(props) {
            var selected = activeMode(require);
            var React = require(74);
            if (selected === account) return React.createElement(render, props);
            if (!contractsMatch() || selected !== guest) return null;
            return React.createElement(render, withoutInput(props));
        };
        return result;
    }

    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var remaining = new Set(Object.keys(contracts).map(Number));
        function register(factory, id, deps) {
            if (remaining.size === 0 && root.__d === register) root.__d = define;
            if (!remaining.delete(id)) return define.apply(this, arguments);
            var args = Array.prototype.slice.call(arguments);
            var pinned = contracts[id].deps;
            if (!deps || deps.length !== pinned.length || pinned.some(function (dep, i) { return deps[i] !== dep; })) {
                rejectContract();
            }
            args[0] = function (g, require, d, a, module) {
                if (id === 3685) {
                    var result = factory.apply(this, arguments);
                    installStore(module.exports, require);
                    return result;
                }
                return installScope.call(this, factory, Array.prototype.slice.call(arguments), module, require,
                    function () { return supported && remaining.size === 0; },
                    id === 4925 ? areaHooks : theatreHooks, id === 4925);
            };
            if (remaining.size === 0 && root.__d === register) root.__d = define;
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

(function (root) {
    'use strict';
    var expected = [1, 3672, 17, 74, 5, 239, 4926, 1755, 1779, 523, 3151, 4936, 1776, 5056, 1769, 525, 4242, 3513, 5057, 5067, 3673, 5069, 5043, 3663, 5071, 5075, 5078, 5079, 5081, 5083, 5084, 4835, 3904, 5085, 3447, 4166, 4304, 5086, 5089, 5090, 5092, 5093, 5094, 5095, 5096, 5099, 5076, 5100, 5101, 5102, 5117, 5119, 5120, 5163, 5174, 5175, 5176, 5177, 3651, 3637, 5178, 1690, 5112, 5183, 5185, 5194, 5197, 3154, 5198, 5201, 5203, 4389, 5204, 4243, 5205, 4880, 3655, 2457, 5206, 5207, 5208, 5209, 1726, 4194, 4195, 4197, 4227, 4191, 5210, 4184, 5213, 5214, 5215, 1740, 1739, 1741, 5199, 3178, 4943, 5216, 5217, 5218, 5219, 5221, 5224, 4937, 3668, 5225, 3892, 5226, 5246, 5248, 4541, 5249, 5250, 5251, 4651, 4536, 4540, 5253, 4964, 5254, 5260, 5261, 5262, 5263, 5265, 5267, 4359, 5268, 5278, 4080, 5279, 5281, 5285, 4829, 3075, 5286, 5289, 5290, 3889, 5291, 3532, 5346, 5351, 5352, 5040, 4158, 3859, 3874, 3868, 3671, 5353, 5354, 4657, 5038];
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!expected || !descriptor || typeof descriptor.set !== 'function') return;

    var providers = {bttv: 'BetterTTV', ffz: 'FrankerFaceZ', '7tv': '7TV'};
    var gif = 0, webp = 0, listeners = new Set(), owner, context, serial = 900000000000;
    function available() {
        return (gif < 12 ? 1 : 0) | (webp < 2 ? 2 : 0);
    }
    function track(gifs, webps) {
        if (!gifs && !webps) return;
        function update(delta) {
            var before = available();
            gif += gifs * delta;
            webp += webps * delta;
            if (available() !== before) listeners.forEach(function (listen) { listen(); });
        }
        update(1);
        return function () { update(-1); };
    }
    function subscribe(listener) {
        listeners.add(listener);
        return function () { listeners.delete(listener); };
    }


    function detailsContext(React) {
        if (!context) context = React.createContext(null);
        return context;
    }
    function isBound(item) {
        return item && Object.prototype.hasOwnProperty.call(providers, item.provider) &&
            typeof item.id === 'string' && item.id.length > 0 &&
            typeof item.code === 'string' && item.code.length > 0 &&
            (item.scope === 'global' || item.scope === 'channel');
    }
    function useTap(React, item, motion, media) {
        var session = React.useContext(detailsContext(React));
        var bound = isBound(item);
        var binding = React.useMemo(function () {
            return {active: false, item: item, motion: motion, media: media};
        }, [session, item, motion, media]);
        React.useLayoutEffect(function () {
            binding.active = true;
            return function () { binding.active = false; };
        }, [binding, bound, session]);
        if (!session || !bound) return null;
        return function () {
            if (!binding.active) {
                return false;
            }
            return session.open(binding);
        };
    }

    function createSession() {
        var listeners = new Set(), selection = null, onScreen = false;
        function set(next) {
            selection = next;
            listeners.forEach(function (listen) { listen(); });
        }
        return {
            subscribe: function (listen) {
                listeners.add(listen);
                return function () { listeners.delete(listen); };
            },
            getSnapshot: function () { return selection; },
            setOnScreen: function (visible) { onScreen = visible; },
            open: function (binding) {
                if (!onScreen || owner || !isBound(binding.item)) {
                    return false;
                }
                owner = this;
                set({binding: binding, ticket: {}, visible: true});
                return true;
            },
            close: function (ticket) {
                if (!selection || selection.ticket !== ticket || !selection.visible) return;
                set({...selection, visible: false});
            },
            closed: function (ticket) {
                if (!selection || selection.ticket !== ticket || selection.visible) return;
                this.clear();
            },
            failed: function (ticket) {
                if (!selection || selection.ticket !== ticket) return;
                this.clear();
            },
            clear: function () {
                if (owner === this) owner = null;
                if (selection) set(null);
            }
        };
    }

    var motionOff = {subscribe: function () { return function () {}; }, getSnapshot: function () { return false; }};
    function elementType(value) {
        return typeof value === 'function' || !!(value &&
            (value.$$typeof === Symbol.for('react.forward_ref') || value.$$typeof === Symbol.for('react.memo')));
    }
    function components(require) {
        var React = require(74), Native = require(5);
        var design = require(1776), image = require(2967);
        function resolve(namespace, name, validate, phase) {
            var result;
            try { result = namespace[name]; } catch (unavailable) {
                return null;
            }
            if (validate(result)) return result;
            return null;
        }
        function callable(value) { return typeof value === 'function'; }
        var BottomSheet = resolve(design, 'BottomSheet', elementType, 'bottom_sheet');
        var CoreText = resolve(design, 'CoreText', elementType, 'core_text');
        var CoreImage = resolve(image, 'CoreImage', elementType, 'core_image');
        var useTheme = resolve(design, 'useTheme', callable, 'theme');
        var useWindowDimensions = resolve(Native, 'useWindowDimensions', callable, 'window');
        var Component = resolve(React, 'Component', callable, 'error_boundary');
        var Fragment = resolve(React, 'Fragment', function (value) { return value === Symbol.for('react.fragment'); },
            'fragment');
        if (!BottomSheet || !CoreText || !CoreImage || !useTheme || !useWindowDimensions || !Component || !Fragment)
            return null;
        var el = React.createElement, Context = detailsContext(React), Poster;
        try {
            if (Native.UIManager.getViewManagerConfig('BTTV32PickerPoster'))
                Poster = Native.requireNativeComponent('BTTV32PickerPoster');
        } catch (unavailable) {}

        function ImageBinding(props) {
            var alive = React.useRef(false), settled = React.useRef(false), timer = React.useRef(null);
            var state = React.useState(false);
            React.useLayoutEffect(function () {
                alive.current = true;
                timer.current = root.setTimeout(function () { finish(false); }, 15000);
                return function () { alive.current = false; root.clearTimeout(timer.current); };
            }, []);
            function finish(ok) {
                if (!alive.current) {
                    return;
                }
                if (settled.current) return;
                settled.current = true;
                root.clearTimeout(timer.current);
                if (ok) state[1](true);
                else props.onError();
            }
            var style = {position: 'absolute', width: props.size, height: props.size, opacity: state[0] ? 1 : 0};
            if (props.WebP) return el(React.Fragment, null, !state[0] && props.placeholder,
                el(props.WebP, {style: style, sourceUrl: props.url,
                    onBttvLoad: function () { finish(true); }, onBttvError: function () { finish(false); }}));
            return el(React.Fragment, null, !state[0] && props.placeholder,
                el(CoreImage, {src: props.url, alt: '', style: style, resizeMode: 'contain', fadeDuration: 0,
                    testID: props.posterSlot, onLoad: function () { finish(true); }, onError: function () { finish(false); }}));
        }

        function Preview(props) {
            var binding = props.binding, item = binding.item, size = props.size;
            var media = binding.media, visibility = media.visibility || motionOff;
            var motion = React.useSyncExternalStore(visibility.subscribe, visibility.getSnapshot);
            var capacity = React.useSyncExternalStore(subscribe, available);
            var fail = React.useState(function () { return new Set(); });
            var slot = React.useState(function () { return 'bttv32poster-p' + (++serial); })[0];
            var canUseMotion = item.format === 'gif' ? capacity & 1 :
                item.format === 'animated-webp' && media.WebPView ? capacity & 2 : false;
            var policy = root.__bttv32SettingsParity;
            React.useSyncExternalStore(policy.subscribe, policy.get);
            var animate = !!(item.animated && policy.permits(binding.motion) && motion && canUseMotion &&
                item.url && !fail[0].has(item.url));
            var poster = Poster && item.provider === 'bttv' && item.format === 'gif' &&
                /^https:\/\/cdn\.betterttv\.net\/emote\/[a-f0-9]{24}\/1x$/.test(item.url);
            var candidates = item.animated ? [item.fallback, item.pickerPreview] : [item.url];
            var url = animate ? item.url : candidates.find(function (still) { return still && !fail[0].has(still); });
            if (!policy.eligible(item)) return el(CoreText, {type: 'caption', color: 'alt-2'}, 'Preview unavailable');
            return el(Native.View, {style: {width: size, height: size, alignItems: 'center',
                justifyContent: 'center'}, importantForAccessibility: 'no-hide-descendants'},
            !poster ? (!url && el(CoreText, {type: 'caption', color: 'alt-2'}, 'Preview unavailable')) :
                el(Poster, {posterSource: item.url, posterCode: item.code, posterSlot: slot, posterColor: props.color,
                    posterNeed: 'visible', posterMotion: animate, style: {position: 'absolute', width: size, height: size}}),
            url && el(ImageBinding, {key: url, url: url, provider: item.provider, size: size,
                animated: animate, WebP: animate && item.format === 'animated-webp' ? media.WebPView : null,
                posterSlot: poster && animate ? slot : undefined,
                placeholder: !poster && el(CoreText, {type: 'caption', color: 'alt-2'}, item.code),
                onError: function () { fail[1](function (old) { return new Set(old).add(url); }); }}));
        }

        class SheetBoundary extends Component {
            constructor(props) {
                super(props);
                this.state = {failed: false};
            }
            static getDerivedStateFromError() { return {failed: true}; }
            componentDidCatch() { this.props.onFailure(); }
            render() { return this.state.failed ? null : this.props.children; }
        }


        function DetailsOutlet(props) {
            var session = React.useContext(Context), stock = props.stock, card = props.card;
            var details = React.useSyncExternalStore(session.subscribe, session.getSnapshot);
            var colors = useTheme().colors, window = useWindowDimensions();
            var allowed = !card.suppressed && !card.openCard;
            React.useLayoutEffect(function () {
                session.setOnScreen(allowed);
                if (!allowed) session.clear();
                return function () { session.setOnScreen(false); };
            }, [session, allowed]);
            var original = el(stock, card);
            if (!details || !allowed) return el(React.Fragment, null, original, null);
            var item = details.binding.item;
            var size = Math.max(48, Math.min(144, window.width - 48, Math.floor(window.height * 0.36)));
            var content = Native.View, contentProps = {style: {alignItems: 'center', paddingHorizontal: 24,
                paddingBottom: 24, gap: 12}};
            return el(React.Fragment, null, original,
            el(SheetBoundary, {onFailure: function () { session.failed(details.ticket); }},
            el(BottomSheet, {
                visible: details.visible, initialDetent: false, disableBodyInlinePadding: true,
                accessibilityLabel: 'Emote Details', onClose: function () { session.close(details.ticket); },
                onClosed: function () { session.closed(details.ticket); }
            }, el(content, contentProps,
                details.visible && el(Preview, {binding: details.binding, size: size, color: colors.textBase}),
                el(CoreText, {bold: true, accessibilityRole: 'header', style: {textAlign: 'center'}}, item.code),
                el(CoreText, {type: 'caption', color: 'alt-2'},
                    providers[item.provider] + ' · ' + (item.scope === 'channel' ? 'Channel' : 'Global') +
                    ' · ' + (item.animated ? 'Animated' : 'Static')),
                el(Native.Pressable, {accessibilityRole: 'button', onPress: function () { session.close(details.ticket); },
                    android_ripple: {color: colors.textLink}, style: {minHeight: 48,
                        paddingHorizontal: 20, borderRadius: 6, justifyContent: 'center'}},
                el(CoreText, {bold: true}, 'Close'))))));
        }

        return {
            host: function (stock) {
                return function EmoteDetailsHost(props) { return el(DetailsOutlet, {stock: stock, card: props}); };
            },
            area: function (stock) {
                return function EmoteDetailsArea(props) {
                    var session = React.useMemo(createSession, [props.channelID, props.channelLogin]);
                    React.useLayoutEffect(function () {
                        return function () { session.setOnScreen(false); session.clear(); };
                    }, [session]);
                    return el(Context.Provider, {value: session}, el(stock, props));
                };
            }
        };
    }

    root.__bttv32ChatDetails = {useTap: useTap, track: track
    };
    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var pending = true;
        function register(factory, id, deps) {
            if ((!pending || id === 4925) && root.__d === register) root.__d = define;
            if (!pending || id !== 4925) return define.apply(this, arguments);
            pending = false;
            if (!deps || deps.length !== expected.length || expected.some(function (d, i) { return d !== deps[i]; })) {
                return define.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = function (g, require, d, a, module) {
                var ui;
                try { ui = components(require); } catch (unavailable) {
                }
                if (!ui) {
                    return factory.apply(this, arguments);
                }
                var invocation = Array.prototype.slice.call(arguments), host;
                invocation[1] = function (dependency) {
                    var stock = require.apply(this, arguments);
                    if (dependency !== 3889) return stock;
                    if (typeof stock.ChatCardHost !== 'function') {
                        return stock;
                    }
                    return host || (host = Object.create(stock,
                        {ChatCardHost: {value: ui.host(stock.ChatCardHost)}}));
                };
                var result = factory.apply(this, invocation);
                if (typeof module.exports.ChatArea === 'function') {
                    module.exports.ChatArea = ui.area(module.exports.ChatArea);
                }
                return result;
            };
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Official web checkout links on Twitch's own unavailable-product surfaces. */
(function (root) {
    'use strict';
    var contracts = {"5346":[1, 365, 17, 74, 5, 239, 523, 862, 525, 1769, 5056, 3507, 4246, 1690, 4249, 4264, 5347, 5348, 5349, 4271, 4265, 4272, 4247, 1776, 5350, 1790],"5866":[1, 365, 17, 74, 5, 239, 523, 862, 1776, 1769, 525, 5867, 3528, 1690, 3389, 5869, 5870, 5297, 5295, 5296, 5871, 5872, 3529, 5873, 5875, 5876, 4187, 5877, 5376, 3526, 5879, 3151, 3448, 3447, 5883, 5309, 5310, 5885, 5886, 5887, 5888, 5889, 5890, 5891, 5892, 5895, 5896, 5897, 5898, 5900, 5904, 5906, 5907, 5908, 5909, 5921, 5934, 5935, 5944, 5919, 5945, 5949, 5956, 5967, 5971, 5319, 5378, 5910],"5935":[1, 365, 17, 74, 5, 239, 523, 1769, 525, 5635, 5936, 5937, 1776, 5350, 5938],"5956":[1, 17, 74, 5, 239, 523, 1769, 5635, 525, 5937, 1776, 5350, 5957, 5966],"6010":[1, 365, 17, 74, 5, 239, 523, 862, 1769, 1776, 525, 6011, 6016, 6018, 6019, 6020, 5939, 6021, 6022, 6006, 1790, 5921, 5906, 5945, 6023, 5967, 5319, 5937, 1793, 6024]};
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!descriptor || typeof descriptor.set !== 'function') return;
    var scope;
    var labels = {
        subscribe: 'Subscribe on Twitch Website', gift: 'Gift on Twitch Website',
        recipient: 'Choose Gift Recipient on Twitch Website', bits: 'Buy Bits on Twitch Website'
    };
    var scopes = {5866: 'SupportPanel', 6010: 'SingleGiftPanel', 5346: 'BuyBitsCard'};
    var surfaces = {5935: 'subscribe', 5956: 'gift', 6010: 'recipient', 5346: 'bits'};


    // Stage 32V.1: original preferences bttv_web_subscriptions (bit 1, Subscribe/Gift/Recipient) and
    // bttv_web_bits_purchases (bit 2, Bits). Both default OFF; OFF renders the stock surface unchanged.
    var purchaseBits = {subscribe: 1, gift: 1, recipient: 1, bits: 2};
    function permitted(rn, kind) {
        try {
            var settings = rn && rn.NativeModules && rn.NativeModules.BTTV32SettingsParity;
            var mask = settings && typeof settings.webPurchases === 'function' ? settings.webPurchases() : 0;
            return typeof mask === 'number' && (mask & (purchaseBits[kind] || 0)) !== 0;
        } catch (unavailable) {
            return false;
        }
    }
    function usePermitted(React, rn, kind) {
        var state = React.useState(permitted(rn, kind)), value = state[0], setValue = state[1];
        React.useLayoutEffect(function () {
            function refresh() { setValue(permitted(rn, kind)); }
            refresh();
            var settings = root.__bttv32SettingsParity, app = rn && rn.AppState;
            var prefs = settings && typeof settings.observePreferences === 'function' ?
                settings.observePreferences(rn, refresh) : null;
            var active = app && typeof app.addEventListener === 'function' &&
                app.addEventListener('change', function (next) { if (next === 'active') refresh(); });
            return function () {
                if (prefs && typeof prefs.remove === 'function') prefs.remove();
                if (active && typeof active.remove === 'function') active.remove();
            };
        }, [kind]);
        return value;
    }

    function action(require, React, Context, bits) {
        var rn = require(5), design = require(1776), Button = design.Button, CoreText = design.CoreText;
        var bridge = rn.NativeModules && rn.NativeModules.BTTV32CreatorSupport;
        if (!Button || !CoreText || !rn.View) return null;
        if (bits ? !renderable(Button) || !renderable(CoreText) :
            !bridge || typeof bridge.openCheckout !== 'function') return null;

        function Checkout(props) {
            var context = React.useContext(Context), kind = props.kind;
            var current = kind === 'bits' ? props.binding : context;
            var pending = React.useRef(null), active = React.useRef(null);
            var state = React.useState(false), failed = state[0], setFailed = state[1];
            var disabled = kind === 'bits' && (!bridge || typeof bridge.openCheckout !== 'function');
            var allowed = usePermitted(React, rn, kind);
            var binding = React.useMemo(function () { return current; }, [kind,
                current && current.channel, current && current.room, current && current.viewer,
                current && current.open, props.refresh]);
            React.useLayoutEffect(function () {
                active.current = binding;
                setFailed(false);
                var subscription = rn.AppState && typeof rn.AppState.addEventListener === 'function' &&
                    rn.AppState.addEventListener('change', function (next) {
                    var ticket = pending.current;
                    if (!ticket) return;
                    if (next === 'background' || next === 'inactive') ticket.left = true;
                    if (next === 'active' && ticket.left) {
                        ticket.returned = true;
                        finishReturn(ticket);
                    }
                });
                return function () {
                    active.current = null;
                    pending.current = null;
                    if (subscription) subscription.remove();
                };
            }, [binding]);

            function finishReturn(ticket) {
                if (pending.current !== ticket || !ticket.launched || !ticket.returned) return;
                pending.current = null;
                if (props.refresh) props.refresh();
            }

            function press() {
                var previous = pending.current, now = Date.now();
                if (!permitted(rn, kind)) return; // Switched OFF since the last render: no navigation.
                if (!binding || active.current !== binding || !binding.open ||
                    (previous && (!previous.launched || now - previous.started < 1500))) {
                    return;
                }
                if (kind === 'bits' && (!bridge || typeof bridge.openCheckout !== 'function')) {
                    setFailed(true);
                    return;
                }
                var ticket = {started: now, left: false, returned: false, launched: false};
                pending.current = ticket;
                setFailed(false);
                function complete(result) {
                    if (pending.current !== ticket) return;
                    if (result === 'disabled') { pending.current = null; return; }
                    ticket.launched = result === 'custom_tab' || result === 'browser';
                    if (ticket.launched) finishReturn(ticket);
                    else {
                        pending.current = null;
                        setFailed(true);
                    }
                }
                try {
                    var request = bridge.openCheckout(kind, kind === 'bits' ? '' : binding.channel);
                    request.then(complete, function () { complete('launch_failed'); });
                } catch (failure) { complete('launch_failed'); }
            }

            if (!current || !current.open || !allowed) return null;
            var view = {style: {marginTop: 12, gap: 8}};
            var button = {variant: 'secondary', onPress: press, accessibilityLabel: labels[kind]};
            if (kind === 'bits') {
                view.style.alignSelf = 'stretch';
                button.fullWidth = true;
                button.disabled = disabled;
                button.testID = 'bttv32-buy-bits-web';
            }
            return React.createElement(rn.View, view,
                React.createElement(Button, button, labels[kind]),
                failed ? React.createElement(CoreText, {accessibilityLiveRegion: 'polite'},
                    'Could not open a web browser.') : null);
        }

        return function CheckoutAction(props) {
            return React.createElement(Checkout, props);
        };
    }

    function renderable(type) {
        return typeof type === 'function' || !!(type &&
            (type.$$typeof === Symbol.for('react.forward_ref') || type.$$typeof === Symbol.for('react.memo')));
    }

    function bitsSheet(require, React, Context, Checkout) {
        var design = require(1776), rn = require(5), View = rn.View;
        if (!renderable(design.BottomSheet) || typeof React.cloneElement !== 'function') return null;
        var apollo = React.createContext(null), query;
        try {
            apollo = require(1703).getApolloContext() || apollo;
            query = require(3557).BITS_BALANCE_QUERY;
        } catch (unavailable) {
            // The official checkout link does not depend on the optional balance read.
        }
        function hasMissingProducts(element) {
            return element && element.type === design.CoreText && element.props &&
                typeof element.props.testID === 'string' && element.props.testID.endsWith('-products-missing');
        }
        return function BitsSheet(props) {
            var current = React.useContext(Context), clientContext = React.useContext(apollo);
            var client = clientContext && clientContext.client;
            var viewer = current && current.viewer, room = current && current.room;
            var stock = props.stock, sheet = stock.props, pair = sheet.children;
            var body = Array.isArray(pair) && pair.length === 2 && pair[1];
            var content = body && body.type === View && body.props && body.props.children;
            // #25278 passes [header, View([CoreText(-products-missing), XarthEmptyStoreNotice])].
            var hasEmptyBody = Array.isArray(content) && content.length === 2 && hasMissingProducts(content[0]);
            var allowed = usePermitted(React, rn, 'bits');
            var show = !!(hasEmptyBody && sheet.visible && allowed);
            var refresh = React.useCallback(function () {
                if (!viewer || !query || !client || typeof client.query !== 'function') return;
                function failed() {
                }
                try {
                    client.query({query: query, fetchPolicy: 'network-only'}).then(function (result) {
                    }, failed);
                } catch (failure) { failed(); }
            }, [client, query, viewer, room]);

            if (!show) return stock;
            var checkout = React.createElement(Checkout, {kind: 'bits', binding: {open: true, viewer: viewer, room: room},
                refresh: refresh});
            return React.cloneElement(stock, null, pair[0],
                React.cloneElement(body, null, content[0], content[1], checkout));
        };
    }

    function patchFactory(factory, id) {
        return function (g, require, d, a, module) {
            var kind = surfaces[id], component = scopes[id], result, React, Context, CheckoutAction, design, BitsSheet;
            try {
                React = require(74);
                Context = scope || (scope = React.createContext(null));
                if (kind) {
                    design = require(1776);
                    CheckoutAction = action(require, React, Context, kind === 'bits');
                    if (kind === 'bits' && CheckoutAction) BitsSheet = bitsSheet(require, React, Context, CheckoutAction);
                }
            } catch (unavailable) {
                return factory.apply(this, arguments);
            }

            var args = Array.prototype.slice.call(arguments), decorated;
            function decorate(make) {
                return function (type, props) {
                    var stock = make.apply(this, arguments);
                    if (!props) return stock;
                    var name = props.testID;
                    if (kind === 'bits') {
                        return BitsSheet && type === design.BottomSheet ? React.createElement(BitsSheet, {stock: stock}) : stock;
                    }
                    var empty = (kind === 'subscribe' && name === 'subscription-grid-empty') ||
                        (kind === 'gift' && name === 'gift-bundle-grid-empty');
                    if (!empty && props.error && props.error.type === 'BILLING_UNAVAILABLE') {
                        var errors = require(5937);
                        empty = !!errors.ErrorState && type === errors.ErrorState;
                    }
                    if (!empty) return stock;
                    return React.createElement(React.Fragment, null, stock,
                        React.createElement(CheckoutAction, {kind: kind}));
                };
            }
            if (CheckoutAction) args[1] = function (dependency) {
                var stock = require.apply(this, arguments);
                if (dependency !== 239 || !stock || typeof stock.jsx !== 'function' || typeof stock.jsxs !== 'function') return stock;
                return decorated || (decorated = Object.create(stock, {
                    jsx: {value: decorate(stock.jsx)}, jsxs: {value: decorate(stock.jsxs)}
                }));
            };
            result = factory.apply(this, args);
            if (component && typeof module.exports[component] === 'function') {
                var Original = module.exports[component];
                module.exports[component] = function (props) {
                    var context = {channel: typeof props.channelLogin === 'string' ? props.channelLogin : '',
                        room: props.channelId || props.channelID || props.knownChannelID,
                        viewer: props.userId || props.currentUserID,
                        open: kind !== 'bits' || props.isStoreOpen === true};
                    return React.createElement(Context.Provider, {value: context}, React.createElement(Original, props));
                };
            }
            return result;
        };
    }

    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var remaining = new Set(Object.keys(contracts).map(Number));
        function register(factory, id, deps) {
            if (remaining.size === 0 && root.__d === register) root.__d = define;
            if (!remaining.delete(id)) return define.apply(this, arguments);
            if (remaining.size === 0 && root.__d === register) root.__d = define;
            var pinned = contracts[id];
            if (!deps || deps.length !== pinned.length || pinned.some(function (dep, i) { return dep !== deps[i]; })) {
                return define.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = patchFactory(factory, id);
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Extend only the verified player toolbar and playback settings body. */
(function (root) {
    'use strict';
    var contracts = {"3065":[1, 17, 74, 5, 239, 3044, 523, 1769, 525, 1776, 3066, 3067, 3061, 3068, 3070, 3072, 3063, 3073, 3074, 3075, 3098, 3130, 3131, 3062, 1790, 3064, 3134, 1779],"5632":[1, 17, 74, 5, 239, 5633, 523, 622, 1776, 1769, 3069, 2457, 5476, 1790, 5635, 5582, 3380, 5544, 4184, 5636, 5585, 5579, 5608, 5637, 5638, 5601, 5566, 3585, 2491]};
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!descriptor || typeof descriptor.set !== 'function') return;


    function integration(require, toolbar) {
        var rn = require(5), React = require(74), design = require(1776);
        var native = rn.NativeModules && rn.NativeModules.BTTV32SleepTimer;
        if (!native || typeof native.showSleepTimer !== 'function' || typeof native.open !== 'function' ||
            typeof native.checkDeadline !== 'function') return null;
        var IconTimer = toolbar && require(2374).IconTimer;
        if (toolbar ? !IconTimer || !design.IconButton : !design.Button || !rn.View ||
            !rn.Animated || !rn.Animated.View || typeof native.openSettings !== 'function') return null;

        function enabled() {
            try { return native.showSleepTimer() === true; }
            catch (unavailable) { return false; }
        }
        function press() {
            native.open();
        }
        function Entry(props) {
            var state = React.useState(enabled), shown = state[0], update = state[1];
            React.useEffect(function () {
                if (!rn.AppState || typeof rn.AppState.addEventListener !== 'function') return;
                function refresh() {
                    update(enabled());
                    native.checkDeadline();
                }
                var change = rn.AppState.addEventListener('change', function (next) {
                    if (next === 'active') refresh();
                });
                var focus = rn.AppState.addEventListener('focus', refresh);
                var settings = root.__bttv32SettingsParity.observePreferences(rn, refresh);
                refresh();
                return function () { change.remove(); focus.remove(); settings.remove(); };
            }, []);
            if (toolbar) {
                return shown ? React.createElement(design.IconButton, {
                    icon: React.createElement(IconTimer, {size: 24, fillColor: '#ffffff'}),
                    variant: 'overlay', size: 'large', accessibilityLabel: 'Sleep Timer',
                    testID: 'bttv32-player-sleep-timer', onPress: press, disabled: props.disabled
                }) : null;
            }
            var group = root.__bttv32SettingsParity.quickGroup(React, rn, design, native, shown, press);
            if (group) return group;
            return React.createElement(rn.View, {style: {gap: 8, padding: 8}},
                shown ? React.createElement(design.Button, {
                    variant: 'secondary', fullWidth: true, accessibilityLabel: 'Sleep Timer',
                    testID: 'bttv32-options-sleep-timer', onPress: press
                }, 'Sleep Timer') : null,
                React.createElement(design.Button, {
                    variant: 'secondary', fullWidth: true, accessibilityLabel: 'Open All BTTV CE Settings',
                    testID: 'bttv32-options-settings', onPress: function () { native.openSettings(); }
                }, 'Open All BTTV CE Settings'));
        }

        return function (make) {
            return function (type, props) {
                var stock = make.apply(this, arguments);
                if (!props) return stock;
                if (toolbar && type === design.IconButton && props.testID === 'player-controls-settings') {
                    return React.createElement(React.Fragment, null,
                        React.createElement(Entry, {disabled: props.disabled}), stock);
                }
                if (!toolbar && type === rn.Animated.View && props.testID === 'playback-settings-sheet' &&
                    Array.isArray(props.children) && props.children.length === 4) {
                    return React.cloneElement(stock, null,
                        props.children.concat(React.createElement(Entry, {key: 'bttv32-player-options'})));
                }
                return stock;
            };
        };
    }

    function wrap(factory, id) {
        return function (g, require) {
            var decorate;
            try { decorate = integration(require, id === 5632); }
            catch (unavailable) { decorate = null; }
            if (!decorate) {
                return factory.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments), jsx;
            args[1] = function (dep) {
                var stock = require.apply(this, arguments);
                if (dep !== 239 || !stock) return stock;
                if (typeof stock.jsx !== 'function' || typeof stock.jsxs !== 'function') {
                    return stock;
                }
                return jsx || (jsx = Object.create(stock, {
                    jsx: {value: decorate(stock.jsx)}, jsxs: {value: decorate(stock.jsxs)}
                }));
            };
            var result = factory.apply(this, args);
            return result;
        };
    }

    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var remaining = new Set(Object.keys(contracts).map(Number));
        function register(factory, id, deps) {
            if (!remaining.size && root.__d === register) root.__d = define;
            if (!remaining.delete(id)) return define.apply(this, arguments);
            if (!remaining.size && root.__d === register) root.__d = define;
            var expected = contracts[id];
            if (!deps || deps.length !== expected.length || expected.some(function (dep, i) { return dep !== deps[i]; })) {
                return define.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = wrap(factory, id);
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Invoke Twitch's existing free-bonus callback on committed eligible live chat. */
(function (root) {
    'use strict';
    var contracts = {"4925":[1, 3672, 17, 74, 5, 239, 4926, 1755, 1779, 523, 3151, 4936, 1776, 5056, 1769, 525, 4242, 3513, 5057, 5067, 3673, 5069, 5043, 3663, 5071, 5075, 5078, 5079, 5081, 5083, 5084, 4835, 3904, 5085, 3447, 4166, 4304, 5086, 5089, 5090, 5092, 5093, 5094, 5095, 5096, 5099, 5076, 5100, 5101, 5102, 5117, 5119, 5120, 5163, 5174, 5175, 5176, 5177, 3651, 3637, 5178, 1690, 5112, 5183, 5185, 5194, 5197, 3154, 5198, 5201, 5203, 4389, 5204, 4243, 5205, 4880, 3655, 2457, 5206, 5207, 5208, 5209, 1726, 4194, 4195, 4197, 4227, 4191, 5210, 4184, 5213, 5214, 5215, 1740, 1739, 1741, 5199, 3178, 4943, 5216, 5217, 5218, 5219, 5221, 5224, 4937, 3668, 5225, 3892, 5226, 5246, 5248, 4541, 5249, 5250, 5251, 4651, 4536, 4540, 5253, 4964, 5254, 5260, 5261, 5262, 5263, 5265, 5267, 4359, 5268, 5278, 4080, 5279, 5281, 5285, 4829, 3075, 5286, 5289, 5290, 3889, 5291, 3532, 5346, 5351, 5352, 5040, 4158, 3859, 3874, 3868, 3671, 5353, 5354, 4657, 5038],"5066":[1, 17, 74, 1769, 523, 1690, 525, 4290, 3178, 4287]};
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!descriptor || typeof descriptor.set !== 'function') return;

    var scope, rendering;
    var subscribers = new Set(), subscriptions;
    function subscribe(rn, app, callback) {
        subscribers.add(callback);
        if (!subscriptions) {
            var refresh = function () { subscribers.forEach(function (notify) { notify(); }); };
            subscriptions = [app.addEventListener('change', refresh), app.addEventListener('focus', refresh),
                root.__bttv32SettingsParity.observePreferences(rn, refresh)];
        }
        return function () {
            subscribers.delete(callback);
            if (!subscribers.size && subscriptions) {
                subscriptions.forEach(function (subscription) { subscription.remove(); });
                subscriptions = null;
            }
        };
    }


    function observeMutation(stock, document) {
        if (!document || typeof stock.useMutation !== 'function') return stock;
        return Object.create(stock, {useMutation: {value: function (query) {
            var tuple = stock.useMutation.apply(this, arguments);
            var owner = rendering;
            if (!owner || query !== document || !Array.isArray(tuple) || typeof tuple[0] !== 'function') return tuple;
            var mutate = tuple[0], decorated = tuple.slice();
            if (owner.mutate !== mutate || owner.boundViewer !== owner.viewer) {
                owner.mutate = mutate;
                var viewer = owner.boundViewer = owner.viewer;
                owner.submit = function (options) {
                    var input = options && options.variables && options.variables.input;
                    var pending = mutate.apply(this, arguments);
                    if (!pending || typeof pending.then !== 'function') return pending;
                    if (typeof viewer === 'string' && input && typeof input.channelID === 'string' &&
                            typeof input.claimID === 'string') {
                        try { owner.native.recordStockBonus(viewer, input.channelID, input.claimID); }
                        catch (unavailable) { /* Leave the stock request and its result intact. */ }
                    }
                    owner.pending++;
                    function settled() {
                        owner.pending--;
                        // Run after Twitch's own Promise continuation releases its in-flight reference.
                        Promise.resolve().then(function () { if (owner.notify) owner.notify(); });
                    }
                    Promise.resolve(pending).then(settled, settled);
                    return pending;
                };
            }
            owner.ready = true;
            decorated[0] = owner.submit;
            return decorated;
        }}});
    }

    function installBonus(React, rn, stock) {
        var native = rn.NativeModules && rn.NativeModules.BTTV32ChannelPoints;
        var anon = rn.NativeModules && rn.NativeModules.BTTV32AnonChat;
        var app = rn.AppState;
        if (!native || typeof native.reserveBonus !== 'function' || typeof native.autoClaimEnabled !== 'function' ||
            typeof native.recordStockBonus !== 'function' ||
            !anon || typeof anon.getActiveMode !== 'function' || !app || typeof app.addEventListener !== 'function') {
            return stock;
        }
        return function (bonus) {
            var owner = React.useRef(null);
            if (!owner.current) owner.current = {pending: 0, native: native};
            var state = owner.current;
            state.viewer = bonus.currentUserID;
            state.ready = false;
            var previous = rendering, result;
            rendering = state;
            try { result = stock.apply(this, arguments); }
            finally { rendering = previous; }
            var liveChannel = React.useContext(scope);
            var revision = React.useState(0), refresh = revision[1];
            React.useEffect(function () {
                if (!liveChannel) return;
                var update = function () { refresh(function (value) { return value + 1; }); };
                state.notify = update;
                var unsubscribe = subscribe(rn, app, update);
                return function () {
                    state.notify = null;
                    unsubscribe();
                };
            }, [!!liveChannel]);

            var viewer = bonus.currentUserID, channel = bonus.channelId, claim = bonus.availableClaimID;
            var claimBonus = result && result.claimBonus, failure = result && result.claimError;
            var eligible = !!liveChannel && liveChannel === channel && bonus.hasChannel &&
                typeof viewer === 'string' && !!viewer && typeof claim === 'string' && !!claim &&
                typeof claimBonus === 'function' && !failure && state.ready;
            React.useEffect(function () {
                if (app.currentState !== 'active' || state.pending) return;
                try {
                    var enabled = native.autoClaimEnabled() === true;
                    if (!enabled || !eligible || anon.getActiveMode() !== 0) return;
                    var reservation = native.reserveBonus(viewer, channel, claim);
                    if (reservation !== 1) {
                        return;
                    }
                    claimBonus();
                } catch (unavailable) {
                }
            }, [eligible, viewer, channel, claim, claimBonus, revision[0]]);
            return result;
        };
    }

    function wrap(factory, id) {
        return function (g, require, d, a, module) {
            var invocation = Array.prototype.slice.call(arguments);
            if (id === 5066) {
                var facade;
                invocation[1] = function (dependency) {
                    var stock = require.apply(this, arguments);
                    if (dependency !== 1690 || !stock) return stock;
                    var documents = require(4287);
                    return facade || (facade = observeMutation(stock, documents && documents.CLAIM_COMMUNITY_POINTS_MUTATION));
                };
            }
            var returned = factory.apply(this, invocation), React = require(74);
            scope = scope || React.createContext(null);
            if (id === 4925) {
                var ChatArea = module.exports.ChatArea;
                if (typeof ChatArea === 'function') module.exports.ChatArea = function (props) {
                    var channel = props.isLive === true && props.streamId && props.channelID || null;
                    return React.createElement(scope.Provider, {value: channel}, React.createElement(ChatArea, props));
                };
            } else {
                var useBonus = module.exports.useClaimableBonus;
                if (typeof useBonus === 'function') {
                    module.exports.useClaimableBonus = installBonus(React, require(5), useBonus);
                }
            }
            return returned;
        };
    }

    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var remaining = new Set(Object.keys(contracts).map(Number));
        function register(factory, id, deps) {
            if (!remaining.size && root.__d === register) root.__d = define;
            if (!remaining.delete(id)) return define.apply(this, arguments);
            if (!remaining.size && root.__d === register) root.__d = define;
            var expected = contracts[id];
            if (!deps || deps.length !== expected.length || expected.some(function (dep, i) { return dep !== deps[i]; })) {
                return define.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = wrap(factory, id);
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Extend only the ordinary deleted-body placeholder in the stock live-chat row. */
(function (root) {
    'use strict';
    var contracts = {"3665":[1, 17, 74, 5, 239, 3666, 523, 525, 1769, 1776, 3667, 3668, 3669, 3670, 3671, 3672, 3673, 3856, 3859, 3857, 3860, 3858, 3861, 2491, 3862, 3863, 3870, 3871, 3872, 3873, 3881, 3882, 3883, 3884, 3886, 3875, 3888, 3889],"4937":[1, 74, 5, 239, 523, 4402, 4938, 3672, 3665, 4941, 4946, 4947, 4949, 4956, 4968, 4971, 4972, 4976, 4977, 4979, 4986, 4987, 4988, 4989, 4990, 4991, 4992, 4993, 4995, 4996, 4997, 4998, 4999, 5000, 5001, 5002, 5003, 5005, 5006, 5007, 5008, 5009, 5010, 5011, 5012, 5013, 5014, 5015, 5016, 5018, 5019, 5020, 5021, 5022, 5024, 5025, 5029, 5030, 5031, 5032, 3664, 5033, 5034, 5035, 3460],"4947":[1, 74, 5, 239, 3875, 3042, 523, 1776, 1769, 3666, 4948, 3665, 3672, 1790, 4281]};
    var descriptor = Object.getOwnPropertyDescriptor(root, '__d');
    if (!descriptor || typeof descriptor.set !== 'function') return;

    var ROW = 3665, LINE = 4937, REWARD = 4947, JSX = 239;
    var evidence = new WeakSet();


    function emptyRanges(ranges) {
        return ranges == null || (Array.isArray(ranges) && ranges.length === 0);
    }

    function unrestricted(message) {
        return !message.hidden && !message.isUnpublished && !message.sourceOnly && !message.isHistorical &&
            (message.contentFlags == null || message.contentFlags.size === 0) &&
            emptyRanges(message.contentFlagRanges) && emptyRanges(message.maskedRanges);
    }

    function classify(source, row, reward) {
        var model = row.message;
        if (!source || source.deleted !== true || !model || model.deleted !== true ||
                !unrestricted(source) || !unrestricted(model) || !emptyRanges(row.maskedRanges) ||
                typeof source.id !== 'string' || !source.id || !source.displayName ||
                typeof source.body !== 'string' || !source.body.trim() || source.body !== model.body ||
                !Array.isArray(source.emotes) || model.emotes !== source.emotes ||
                source.displayName !== model.displayName || source.tmiSentTs !== model.tmiSentTs) return null;
        if (reward ? source.type !== 'channelpointsreward' :
                source.type !== 'chat' && source.type !== 'firstchatter') return null;
        if (!reward && model.id != null && model.id !== source.id) return null;
        var path = reward ? (reward.isHighlighted ? 'highlighted' : 'reward') :
            source.reply ? 'reply' : source.sourceRoomID ? 'shared' :
            source.type === 'firstchatter' ? 'firstchatter' : 'ordinary';
        var proof = {path: path};
        evidence.add(proof);
        return proof;
    }

    function scopedParents(id, runtime, require) {
        var parent, lineComponent, wrappedLine;
        function inParent(stock) {
            return function (props) {
                var previous = parent;
                parent = props;
                try { return stock.apply(this, arguments); }
                finally { parent = previous; }
            };
        }
        function wrapJsx(original) {
            return function (type, props, key) {
                // #24380 creates #24377 with a copy of the original line props.
                if (id === LINE && typeof type === 'function' && type.name === 'ChatLineComponent' &&
                        props && props.line) {
                    if (!wrappedLine) {
                        lineComponent = type;
                        wrappedLine = inParent(type);
                    }
                    if (lineComponent === type) return original.call(this, wrappedLine, props, key);
                }
                var source = parent && (id === LINE ? parent.line : parent.event);
                if (!source || source.deleted !== true || !props || !props.message ||
                        type !== require(ROW).ChatMessageRow) return original.apply(this, arguments);
                var reward = id === REWARD && parent.rewardsById && parent.rewardsById[source.rewardId];
                var proof = id === LINE || reward ? classify(source, props, reward) : null;
                return proof ? original.call(this, type, Object.assign({}, props, {bttvDeletedProof: proof}), key) :
                    original.apply(this, arguments);
            };
        }
        return {
            runtime: Object.create(runtime, {jsx: {value: wrapJsx(runtime.jsx)},
                jsxs: {value: wrapJsx(runtime.jsxs)}}),
            wrapReward: inParent
        };
    }

    function preferenceStore(rn) {
        var native = rn.NativeModules && rn.NativeModules.BTTV32DeletedMessages, app = rn.AppState;
        if (!native || typeof native.showDeletedMessagesEnabled !== 'function' ||
                !app || typeof app.addEventListener !== 'function') return null;
        var listeners = new Set(), subscriptions, enabled = read();
        function read() {
            try { return native.showDeletedMessagesEnabled() === true; }
            catch (unavailable) { return false; }
        }
        function refresh() {
            var next = read();
            if (next === enabled) return;
            enabled = next;
            listeners.forEach(function (listener) { listener(); });
        }
        return {
            get: function () { return enabled; },
            subscribe: function (listener) {
                listeners.add(listener);
                if (!subscriptions) {
                    subscriptions = [app.addEventListener('change', function (state) {
                        if (state === 'active') refresh();
                    }), app.addEventListener('focus', refresh),
                        root.__bttv32SettingsParity.observePreferences(rn, refresh)];
                }
                refresh();
                return function () {
                    listeners.delete(listener);
                    if (listeners.size === 0 && subscriptions) {
                        subscriptions.forEach(function (subscription) { subscription.remove(); });
                        subscriptions = null;
                    }
                };
            }
        };
    }

    function rowBridge(React, rn, runtime, require) {
        var store = preferenceStore(rn);
        if (!store || typeof React.useSyncExternalStore !== 'function') return null;
        var context = React.createContext(null);
        var labels = new WeakMap(), intlFacades = new WeakMap();

        function DeletedBody(presentation) {
            var row = React.useContext(context);
            var enabled = React.useSyncExternalStore(store.subscribe, store.get);
            var proof = row && row.bttvDeletedProof;
            var path = proof && evidence.has(proof) ? proof.path : 'other';
            if (!enabled || path === 'other' || !row.message || row.message.deleted !== true ||
                    !unrestricted(row.message) || !emptyRanges(row.maskedRanges)) {
                return presentation.placeholder;
            }
            var MessageBody = require(3873).MessageBody;
            if (typeof MessageBody !== 'function') return presentation.placeholder;
            var message = row.message;
            return runtime.jsxs(runtime.Fragment, {children: [
                runtime.jsx(MessageBody, {body: message.body, emotes: message.emotes,
                    openURL: row.openURL, onPressEmote: row.onPressEmote, action: message.isAction === true,
                    hasBits: typeof message.bits === 'number' && message.bits > 0}),
                ' ',
                presentation.placeholder
            ]});
        }

        return {
            intl: function (original) {
                return Object.create(original, {useIntl: {value: function () {
                    var intl = original.useIntl.apply(this, arguments);
                    var facade = intlFacades.get(intl);
                    if (facade) return facade;
                    facade = Object.create(intl, {formatMessage: {value: function (message) {
                        var label = intl.formatMessage.apply(intl, arguments);
                        // #20745 +0x1c2e feeds this descriptor directly to the body Text.
                        if (!message || message.id !== 'fJiqu2' || typeof label !== 'string') return label;
                        var token = {};
                        labels.set(token, label);
                        return token;
                    }}});
                    intlFacades.set(intl, facade);
                    return facade;
                }}});
            },
            runtime: Object.create(runtime, {jsx: {value: function (type, props, key) {
                if (!props || !labels.has(props.children)) return runtime.jsx.apply(this, arguments);
                var placeholder = runtime.jsx(type, Object.assign({}, props, {children: labels.get(props.children)}));
                return runtime.jsx(DeletedBody, {placeholder: placeholder}, key);
            }}}),
            wrap: function (Stock) {
                return React.memo(function DeletedMessageRow(props) {
                    var retained = props.bttvDeletedProof ? props : null;
                    return React.createElement(context.Provider, {value: retained}, React.createElement(Stock, props));
                });
            }
        };
    }

    function wrap(factory, id) {
        return function (global, require, d, a, module) {
            var invocation = Array.prototype.slice.call(arguments);
            var runtime = require(JSX), parents, row, intl = new Map();
            if (id === ROW) row = rowBridge(require(74), require(5), runtime, require);
            else parents = scopedParents(id, runtime, require);
            invocation[1] = function (dependency) {
                if (dependency === JSX) return row ? row.runtime : parents ? parents.runtime : runtime;
                var original = require.apply(this, arguments);
                // Module 530 supplies the row's Intl hook. Other callers see stock.
                if (row && (dependency === 523 || dependency === 1769) && original && typeof original.useIntl === 'function')
                    return intl.get(dependency) || (intl.set(dependency, row.intl(original)), intl.get(dependency));
                return original;
            };
            var result = factory.apply(this, invocation);
            if (row && module.exports.ChatMessageRow) {
                module.exports.ChatMessageRow = row.wrap(module.exports.ChatMessageRow);
            }
            if (id === REWARD && typeof module.exports.ChannelPointsRewardLine === 'function') {
                module.exports.ChannelPointsRewardLine = parents.wrapReward(module.exports.ChannelPointsRewardLine);
            }
            return result;
        };
    }

    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var remaining = new Set(Object.keys(contracts).map(Number));
        function register(factory, id, deps) {
            if (!remaining.size && root.__d === register) root.__d = define;
            if (!remaining.delete(id)) return define.apply(this, arguments);
            if (!remaining.size && root.__d === register) root.__d = define;
            var expected = contracts[id];
            if (!deps || deps.length !== expected.length || expected.some(function (dep, i) { return dep !== deps[i]; })) {
                return define.apply(this, arguments);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = wrap(factory, id);
            return define.apply(this, args);
        }
        descriptor.set.call(root, register);
    }});
}(globalThis));

/* Twitch 32.0 Live feed RecapsShelfHeader. The sibling FollowedChannelsHeader stays stock. */
(function (root) {
    'use strict';
    var loader = Object.getOwnPropertyDescriptor(root, '__d');
    if (!loader || typeof loader.set !== 'function') return;
    var deps = [1, 17, 74, 5, 239, 523, 7096, 7101, 7104, 7106, 7107, 7098, 7119, 7120, 525, 7114];


    function install(exports, require) {
        var Original = exports.RecapsShelfHeader;
        if (typeof Original !== 'function') return;
        var React = require(74), rn = require(5);
        var native = rn.NativeModules && rn.NativeModules.BTTV32SettingsParity;
        var settings = root.__bttv32SettingsParity;
        if (!native || typeof native.hideStories !== 'function' || !settings || typeof settings.observePreferences !== 'function' ||
                typeof React.useSyncExternalStore !== 'function') return;

        function snapshot() {
            try {
                var value = native.hideStories();

                return value === true;
            } catch (unavailable) {

                return false;
            }
        }
        function subscribe(notify) {
            var prefs = settings.observePreferences(rn, notify), app = rn.AppState;
            var foreground = app && typeof app.addEventListener === 'function';
            var active = foreground && app.addEventListener('change', function (state) {
                if (state === 'active') notify();
            });
            var focus = foreground && app.addEventListener('focus', notify);
            return function () {
                prefs.remove();
                if (active) active.remove();
                if (focus) focus.remove();
            };
        }
        exports.RecapsShelfHeader = function LiveStoriesHeader(props) {
            var hidden = React.useSyncExternalStore(subscribe, snapshot);

            return hidden ? null : React.createElement(Original, props);
        };

    }

    Object.defineProperty(root, '__d', {configurable: true, set: function (define) {
        var registered = false;
        function register(factory, id, dependencyMap) {
            var args = arguments;
            if (!registered && id === 7095) {
                registered = true;
                if (typeof factory === 'function' && Array.isArray(dependencyMap) &&
                        dependencyMap.length === deps.length && deps.every(function (dep, i) { return dep === dependencyMap[i]; })) {
                    args = Array.prototype.slice.call(arguments);
                    args[0] = function (g, require, importDefault, importAll, module) {
                        var result = factory.apply(this, arguments);
                        install(module.exports, require);
                        return result;
                    };
                }
            }
            if (registered && root.__d === register) root.__d = define;
            return define.apply(this, args);
        }
        loader.set.call(root, register);
    }});
}(globalThis));
