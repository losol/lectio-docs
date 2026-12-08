/** The languages the installer has its own texts in. */
export type InstallerLanguage = 'en' | 'nb';

/**
 * Everything the installer says. In braces, filled in where they apply:
 * `{device}` (the device's name), `{version}` (from the block), `{label}`
 * (what was connected) and `{error}` (what went wrong).
 */
export interface InstallerTexts {
  /** Shown in the page as built, until the installer has loaded. */
  placeholder: string;
  /** Heading, when the block names a version. */
  title: string;
  /** Heading, when it doesn't. */
  titleNoVersion: string;
  ready: string;
  connect: string;
  connecting: string;
  connectFailed: string;
  connected: string;
  install: string;
  downloading: string;
  installing: string;
  done: string;
  mismatch: string;
  failed: string;
  startOver: string;
  /** Asked before the reader leaves mid-install. */
  hold: string;
  insecure: string;
  download: string;
}

export const TEXTS: Record<InstallerLanguage, InstallerTexts> = {
  en: {
    placeholder: 'The installer appears here once the page has loaded. It needs JavaScript.',
    title: '{device} firmware {version}',
    titleNoVersion: '{device} firmware',
    ready: 'Connect {device} to this computer, then press the button.',
    connect: 'Connect {device}',
    connecting: 'Waiting for {device}…',
    connectFailed: 'Could not connect to {device}: {error}',
    connected: 'Connected to {label}.',
    install: 'Install',
    downloading: 'Downloading the firmware…',
    installing: 'Installing. Keep this page open and {device} connected until it is done.',
    done: 'Done. {device} has the new firmware.',
    mismatch: 'The downloaded file does not match its checksum, so nothing was sent to {device}.',
    failed: 'Installing stopped: {error}',
    startOver: 'Start over',
    hold: 'Installing firmware on {device}',
    insecure: 'Installing needs a secure page (https).',
    download: 'Download the file',
  },
  nb: {
    placeholder: 'Installeringen dukker opp her når siden er lastet. Den trenger JavaScript.',
    title: 'Fastvare {version} for {device}',
    titleNoVersion: 'Fastvare for {device}',
    ready: 'Koble {device} til datamaskinen, og trykk på knappen.',
    connect: 'Koble til {device}',
    connecting: 'Venter på {device} …',
    connectFailed: 'Fikk ikke koblet til {device}: {error}',
    connected: 'Koblet til {label}.',
    install: 'Installer',
    downloading: 'Laster ned fastvaren …',
    installing: 'Installerer. La siden være åpen og {device} tilkoblet til det er ferdig.',
    done: 'Ferdig. {device} har fått ny fastvare.',
    mismatch: 'Den nedlastede filen stemmer ikke med sjekksummen, så ingenting ble sendt til {device}.',
    failed: 'Installeringen stoppet: {error}',
    startOver: 'Start på nytt',
    hold: 'Installerer fastvare på {device}',
    insecure: 'Installering krever en sikker side (https).',
    download: 'Last ned filen',
  },
};

export const LANGUAGES = Object.keys(TEXTS) as InstallerLanguage[];
export const TEXT_KEYS = Object.keys(TEXTS.en) as Array<keyof InstallerTexts>;

/** `{name}` in `template` replaced by `values.name`; unknown names stay as written. */
export function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}
