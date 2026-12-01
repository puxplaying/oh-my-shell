import * as settings from './settings.js';

// simplified log4j levels
export enum LOG_LEVELS {
    OFF,
    ERROR,
    WARN,
    INFO,
    DEBUG,
}

let ext_settings: null | settings.ExtensionSettings = null;

/** Read on every call, so a level change applies without reloading the extension. */
function log_level(): number {
    if (!ext_settings) ext_settings = new settings.ExtensionSettings();
    return ext_settings.log_level();
}

function log(text: string) {
    console.log(`oh-my-shell: ${text}`);
}

export function error(text: string) {
    if (log_level() > LOG_LEVELS.OFF) log(`[ERROR] ${text}`);
}

export function warn(text: string) {
    if (log_level() > LOG_LEVELS.ERROR) log(`[WARN] ${text}`);
}

export function info(text: string) {
    if (log_level() > LOG_LEVELS.WARN) log(`[INFO] ${text}`);
}

export function debug(text: string) {
    if (log_level() > LOG_LEVELS.INFO) log(`[DEBUG] ${text}`);
}
