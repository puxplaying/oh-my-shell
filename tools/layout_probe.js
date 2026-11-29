// Layout probe for the shortcut window: builds the real UI, walks its pages, and reads the
// allocation of every accelerator label. Needs a display (the window maps briefly).
// Usage: EXT_DIR=<extension-dir> timeout 40 gjs -m tools/layout_probe.js
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

const dir = GLib.getenv('EXT_DIR');
if (!dir) throw new Error('EXT_DIR not set');

const { build_shortcuts_ui } = await import(`file://${dir}/shortcuts/window_ui.js`);
const { sections } = await import(`file://${dir}/shortcut_table.js`);

const settings = new Gio.Settings({ schema_id: 'org.gnome.shell.extensions.pop-shell' });
const all = sections(settings);

const application = new Adw.Application({ application_id: 'dev.geggo.popshell.layout_probe' });

/** Measures one page once its labels have an allocation; bounded to ~4 s per page. */
function measure_page(labels, rows, title, done) {
    let tries = 0;

    let previous = null;

    const tick = () => {
        tries++;
        const widths = labels.map((label) => label.get_width());
        const heights = labels.map((label) => label.get_height());

        // the page needs two identical snapshots, otherwise it is still relaying out
        if (widths.some((width) => width === 0)) return tries <= 40;
        if (previous !== null && previous.join(',') !== heights.join(',')) {
            previous = heights;
            return tries <= 40;
        }
        if (previous === null) {
            previous = heights;
            return tries <= 40;
        }

        const unit = Math.min(...heights.filter((height) => height > 0));

        done(
            rows.map((row, i) => {
                const label = labels[i];
                // the caps hide the text's own request: lift them, measure, put them back
                const min_chars = label.get_width_chars();
                const max_chars = label.get_max_width_chars();
                label.set_width_chars(-1);
                label.set_max_width_chars(-1);
                const needed_width = label.measure(Gtk.Orientation.HORIZONTAL, -1)[1];
                label.set_width_chars(min_chars);
                label.set_max_width_chars(max_chars);

                if (widths[i] === 0) return `FAIL ${title} row ${i}: never allocated`;
                if (widths[i] < needed_width)
                    return `FAIL ${title} row ${i}: ${widths[i]}px allocated, text needs ${needed_width}px`;
                if (label.get_text().includes('\n'))
                    return `FAIL ${title} row ${i}: the value spans several lines`;

                return `PASS ${title} row ${i}: 1 line, ${widths[i]}px of ${needed_width}px needed, ${heights[i]}px`;
            }),
        );

        return false;
    };

    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, tick);
}

application.connect('activate', () => {
    const ui = build_shortcuts_ui(application, settings);
    const results = [];

    let start = 0;
    const page_labels = all.map((section) => {
        const labels = ui.values.slice(start, start + section.rows.length);
        start += section.rows.length;
        return labels;
    });

    ui.window.present();

    const step = (index) => {
        if (index >= all.length) {
            const failed = results.filter((line) => line.startsWith('FAIL'));
            results.forEach((line) => print(line));
            print(
                failed.length === 0
                    ? `RESULT: PASS (${results.length} rows)`
                    : `RESULT: FAIL (${failed.length} of ${results.length})`,
            );
            application.quit();
            return;
        }

        ui.window.set_visible_page_name(all[index].title);
        measure_page(page_labels[index], all[index].rows, all[index].title, (lines) => {
            results.push(...lines);
            step(index + 1);
        });
    };

    step(0);
});

application.run(null);
