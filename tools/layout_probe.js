// Layout probe for the shortcut window: builds the real UI, walks its pages, and reads the
// allocation of every label. Needs a display (the window maps briefly).
// Usage: EXT_DIR=<extension-dir> timeout 40 gjs -m tools/layout_probe.js
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';

const dir = GLib.getenv('EXT_DIR');
if (!dir) throw new Error('EXT_DIR not set');

const { build_shortcuts_ui, PAGE_ICONS, FALLBACK_ICON } = await import(`file://${dir}/shortcuts/window_ui.js`);
const { sections } = await import(`file://${dir}/shortcut_table.js`);

const settings = new Gio.Settings({ schema_id: 'org.gnome.shell.extensions.pop-shell' });
const all = sections(settings);

const application = new Adw.Application({ application_id: 'dev.geggo.popshell.layout_probe' });

/** What the text of a label needs on one line, with the width caps lifted. */
function needed_width(label) {
    const min_chars = label.get_width_chars();
    const max_chars = label.get_max_width_chars();
    label.set_width_chars(-1);
    label.set_max_width_chars(-1);
    const width = label.measure(Gtk.Orientation.HORIZONTAL, -1)[1];
    label.set_width_chars(min_chars);
    label.set_max_width_chars(max_chars);
    return width;
}

/** All Gtk.Label descendants of a widget, in tree order. */
function collect_labels(widget, found = []) {
    if (widget instanceof Gtk.Label) found.push(widget);
    if (widget.get_child) {
        const child = widget.get_child();
        if (child) collect_labels(child, found);
    } else if (widget.get_first_child) {
        for (let c = widget.get_first_child(); c !== null; c = c.get_next_sibling()) collect_labels(c, found);
    }
    return found;
}

/** Measures one page once its labels are allocated; bounded to ~4 s per page. */
function measure_page(window, labels, actions, rows, title, done) {
    let tries = 0;
    let previous = null;

    const tick = () => {
        tries++;
        const widths = labels.map((label) => label.get_width());

        if (widths.some((width) => width === 0)) return tries <= 40;
        if (previous === null) {
            previous = widths;
            return tries <= 40;
        }
        if (previous.join(',') !== widths.join(',')) {
            previous = widths;
            return tries <= 40;
        }

        // what the two texts need, measured with the font the window actually uses
        const needs = rows.map((row, i) => ({
            title: labels[i].create_pango_layout(row.label).get_pixel_size()[0],
            value: labels[i].create_pango_layout(row.value || 'not assigned').get_pixel_size()[0],
            title_label: collect_labels(actions[i]).find((l) => l.get_text() === row.label),
        }));
        const worst = Math.max(...needs.map((need) => need.title + need.value));
        const row_width = Math.max(...actions.map((action) => action.get_width()));

        const icon_name = PAGE_ICONS[title] ?? FALLBACK_ICON;
        const paintable = Gtk.IconTheme.get_for_display(Gdk.Display.get_default()).lookup_icon(
            icon_name,
            [],
            16,
            1,
            Gtk.TextDirection.LTR,
            Gtk.IconLookupFlags.FORCE_SYMBOLIC,
        );
        const icon_file = paintable?.get_file?.()?.get_path() ?? 'not a file icon';

        const lines = [
            icon_file.includes('image-missing')
                ? `FAIL ${title}: icon '${icon_name}' resolves to image-missing (${icon_file})`
                : `PASS ${title}: icon '${icon_name}' -> ${icon_file}`,
            `PASS ${title}: widest text pair ${worst}px, rows allocated ${row_width}px`,
        ];

        rows.forEach((row, i) => {
            const label = labels[i];
            const needed = needed_width(label);

            const need = needs[i];
            if (widths[i] === 0) lines.push(`FAIL ${title} row ${i}: never allocated`);
            else if (label.get_text().includes('\n'))
                lines.push(`FAIL ${title} row ${i}: the value spans several lines`);
            else if (!need.title_label) lines.push(`FAIL ${title} row ${i}: no title label found`);
            else if (need.title_label.get_width() < need.title)
                lines.push(
                    `FAIL ${title} row ${i}: title gets ${need.title_label.get_width()}px, needs ${need.title}px`,
                );
            else if (widths[i] < need.value)
                lines.push(`FAIL ${title} row ${i}: value gets ${widths[i]}px, needs ${need.value}px`);
            else
                lines.push(
                    `PASS ${title} row ${i}: title ${need.title_label.get_width()}px of ${need.title}px, value ${widths[i]}px of ${need.value}px`,
                );
        });

        done(lines);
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

    start = 0;
    const page_actions = all.map((section) => {
        const actions = ui.rows.slice(start, start + section.rows.length);
        start += section.rows.length;
        return actions;
    });

    ui.window.present();

    const step = (index) => {
        if (index >= all.length) {
            const failed = results.filter((line) => line.startsWith('FAIL'));
            results.forEach((line) => print(line));
            print(
                failed.length === 0
                    ? `RESULT: PASS (${results.length} checks)`
                    : `RESULT: FAIL (${failed.length} of ${results.length})`,
            );
            application.quit();
            return;
        }

        ui.window.set_visible_page_name(all[index].title);
        measure_page(ui.window, page_labels[index], page_actions[index], all[index].rows, all[index].title, (lines) => {
            results.push(...lines);
            step(index + 1);
        });
    };

    step(0);
});

application.run(null);
