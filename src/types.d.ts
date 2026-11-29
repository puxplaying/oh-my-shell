/** Rectangle shape returned by the mutter geometry calls. */
type Rectangular = {
    x: number;
    y: number;
    width: number;
    height: number;
};

/** Handler id of a GObject signal connection. */
type SignalID = number;

/** Signal connection for objects whose signal names GNOME Shell does not declare. */
interface SignalSource {
    connect(signal: string, callback: (...args: any) => boolean | void): SignalID;
    disconnect(id: SignalID): void;
}

/** The ID of a monitor in the display server. */
type MonitorID = number;

/** The ID of a workspace in GNOME Shell */
type WorkspaceID = number;
