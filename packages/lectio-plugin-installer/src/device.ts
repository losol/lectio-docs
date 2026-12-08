/**
 * A device the installer can install on. The installer does everything
 * devices share; this is the part that is each device's own: how to reach it
 * and how to send it a file. It lives with the device's project, under that
 * project's license, and is handed to `installerClient`.
 */
export interface InstallerDevice {
  /** What the reader calls it: `'FM-1'`, `'micro:bit'`. */
  name: string;

  /**
   * Whether this browser can reach the device: `true`, or a sentence for the
   * reader saying what is missing — `'Installing needs Web MIDI: use Chrome or
   * Edge on a computer.'` Leave it out if any browser will do.
   */
  supported?: () => true | string;

  /**
   * Find the device and open it. Runs on the reader's click, which browsers
   * require before they show a device picker. Throw if the reader cancels or
   * the device doesn't answer; the message is shown to the reader.
   */
  connect: () => Promise<DeviceConnection>;

  /**
   * Offer the file as a download where installing from the page isn't
   * possible — for a device that takes it another way too, like a micro:bit
   * as a USB drive. Off by default.
   */
  download?: boolean;
}

/** An open device, from `InstallerDevice.connect`. */
export interface DeviceConnection {
  /** What was connected, for the reader: `'FM-1 (firmware 2.8.4)'`. Defaults to the device's name. */
  label?: string;

  /**
   * Send the firmware. Called once it has been downloaded and has matched its
   * checksum. Throw if it fails; the message is shown to the reader.
   */
  install: (job: InstallJob) => Promise<void>;

  /** Let go of the device: close ports, release interfaces. Called once, whatever happened. */
  close?: () => void | Promise<void>;
}

/** What `DeviceConnection.install` is given. */
export interface InstallJob {
  /** The firmware, byte for byte as published, checked against its SHA-256. */
  data: Uint8Array;

  /**
   * The block's lines as `key: value`, keys in lower case: `firmware`,
   * `version` and `sha256`, and anything else the device reads — a slot to
   * install into, say.
   */
  settings: Readonly<Record<string, string>>;

  /** Report how far the transfer has come, from 0 to 1. */
  progress: (fraction: number) => void;

  /**
   * Aborted when the block goes away mid-install, which only happens after
   * the reader has been asked and chose to leave. Stop sending when it does.
   */
  signal: AbortSignal;
}
