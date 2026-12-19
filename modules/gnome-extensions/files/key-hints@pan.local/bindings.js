import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const CUSTOM = 'org.gnome.settings-daemon.plugins.media-keys.custom-keybinding';
const CUSTOM_PATH = '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings';
const MODS = {super: 'super', shift: 'shift', alt: 'alt', control: 'ctrl', ctrl: 'ctrl', primary: 'ctrl'};
const KEYS = {above_tab: '`', comma: ',', period: '.', slash: '/', return: 'enter', escape: 'esc'};

// '<Super><Shift>comma' -> {layer: 'shift+super', key: ','}
export function parse(accel) {
    const mods = [...accel.matchAll(/<(\w+)>/g)].map(m => MODS[m[1].toLowerCase()] ?? m[1]);
    const key = accel.replace(/<\w+>/g, '').toLowerCase();
    return {layer: layerName(mods), key: KEYS[key] ?? key};
}

export const layerName = mods => [...new Set(mods)].sort().join('+');

export function readActions(path) {
    const [, bytes] = GLib.file_get_contents(path);
    return new TextDecoder().decode(bytes).split('\n')
        .filter(line => line && !line.startsWith('#'))
        .flatMap(line => {
            const [, schema, key, flags, label] = line.split('\t');
            const action = {schema, key, label, needsWindow: flags.includes('w')};
            if (!key.endsWith('-N'))
                return [action];
            return [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                {...action, key: key.replace(/N$/, n), label: label.replace('N', n)}));
        })
        .filter(a => a.label && a.schema !== '-');
}

// Extensions keep their schemas in their own folder.
function settingsFor(schema, extensionsDir) {
    const base = Gio.SettingsSchemaSource.get_default();
    if (base.lookup(schema, true))
        return new Gio.Settings({schema_id: schema});
    const uuids = {'pop-shell': 'pop-shell@system76.com', 'clip-deck': 'clip-deck@pan.local'};
    const dir = `${extensionsDir}/${uuids[schema.split('.').pop()]}/schemas`;
    if (!GLib.file_test(`${dir}/gschemas.compiled`, GLib.FileTest.EXISTS))
        return null;
    const found = Gio.SettingsSchemaSource.new_from_directory(dir, base, false).lookup(schema, true);
    return found ? new Gio.Settings({settings_schema: found}) : null;
}

// Map of layer -> Map of key -> action, as bound right now. First action wins.
export function readLayers(actions, extensionsDir) {
    const open = new Map(), layers = new Map();
    for (const a of actions) {
        let accels;
        if (a.schema === CUSTOM) {
            const path = `${CUSTOM_PATH}/${a.key}/`;
            const registered = new Gio.Settings({schema_id: CUSTOM.replace(/\.[^.]+$/, '')})
                .get_strv('custom-keybindings').includes(path);
            accels = registered ? [new Gio.Settings({schema_id: CUSTOM, path}).get_string('binding')] : [];
        } else {
            if (!open.has(a.schema))
                open.set(a.schema, settingsFor(a.schema, extensionsDir));
            const settings = open.get(a.schema);
            accels = settings?.settings_schema.has_key(a.key) ? settings.get_strv(a.key) : [];
        }
        for (const accel of accels.filter(Boolean)) {
            const {layer, key} = parse(accel);
            if (!layers.has(layer))
                layers.set(layer, new Map());
            if (!layers.get(layer).has(key))
                layers.get(layer).set(key, a);
        }
    }
    return layers;
}
