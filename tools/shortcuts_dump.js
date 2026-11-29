// Prints the shortcut table of a built extension; arg 1 is the extension directory.
globalThis._ = (s) => s;
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const dir = GLib.getenv('EXT_DIR');
const mod = await import(`file://${dir}/shortcuts_window.js`);
const settings = new Gio.Settings({ schema_id: 'org.gnome.shell.extensions.pop-shell' });
print(mod.print_shortcuts(settings));
