import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater, type BundleInfo } from '@capgo/capacitor-updater';

// Self-hosted OTA endpoint derived from this repository's GitHub Pages deployment.
// Override via VITE_OTA_URL in env if forking/moving the repo.
export const OTA_REPO_OWNER = 'sanskarirahul82-star';
export const OTA_REPO_NAME = 'Sprout-Soil';
export const OTA_VERSION_URL =
  import.meta.env.VITE_OTA_URL ||
  `https://${OTA_REPO_OWNER}.github.io/${OTA_REPO_NAME}/ota/version.json`;

export interface RemoteVersionManifest {
  version: string;
  url: string;
  sha256?: string;
  releasedAt?: string;
  notes?: string;
}

export type OtaStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'web'
  | 'error';

export interface OtaSnapshot {
  status: OtaStatus;
  currentVersion: string;
  remoteVersion: string | null;
  notes: string | null;
  message: string;
}

type OtaListener = (snap: OtaSnapshot) => void;

function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

/**
 * Self-hosted Over-The-Air update manager powered by @capgo/capacitor-updater.
 * Always operates in manual mode (autoUpdate: false) with automatic rollback safety
 * via notifyAppReady() on successful boot.
 */
class OtaUpdaterManager {
  private currentVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
  private pendingManifest: RemoteVersionManifest | null = null;
  private downloadedBundle: BundleInfo | null = null;
  private listeners = new Set<OtaListener>();

  public snapshot: OtaSnapshot = {
    status: 'idle',
    currentVersion: this.currentVersion,
    remoteVersion: null,
    notes: null,
    message: 'Ready to check for updates.',
  };

  public subscribe(listener: OtaListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  private emit(partial: Partial<OtaSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...partial };
    for (const l of this.listeners) l(this.snapshot);
  }

  /**
   * Call immediately once the app boots cleanly so Capacitor confirms the bundle
   * and will NOT roll back to a previous version.
   */
  public async initOnBoot(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      this.emit({
        status: 'web',
        currentVersion: this.currentVersion,
        message: 'Running in browser preview. OTA updates activate inside the Android app.',
      });
      return;
    }

    try {
      await CapacitorUpdater.notifyAppReady();
      const current = await CapacitorUpdater.current();
      if (current?.bundle?.version && current.bundle.version !== 'builtin') {
        this.currentVersion = current.bundle.version;
        this.emit({ currentVersion: this.currentVersion });
      }
    } catch {
      // Keep running safely
    }

    // Perform a gentle non-blocking background update check
    void this.checkForUpdates(true);
  }

  public async checkForUpdates(silent = false): Promise<boolean> {
    if (!silent) {
      this.emit({ status: 'checking', message: 'Checking for garden updates...' });
    }

    try {
      const cacheBust = `${OTA_VERSION_URL}${OTA_VERSION_URL.includes('?') ? '&' : '?'}t=${Date.now()}`;
      const res = await fetch(cacheBust, { cache: 'no-store' });
      if (!res.ok) {
        if (!silent) {
          this.emit({
            status: 'error',
            message: `Could not reach update server (HTTP ${res.status}).`,
          });
        }
        return false;
      }

      const manifest = (await res.json()) as RemoteVersionManifest;
      if (!manifest?.version || !manifest?.url) {
        if (!silent) {
          this.emit({ status: 'error', message: 'Update manifest is missing version info.' });
        }
        return false;
      }

      if (compareVersions(manifest.version, this.currentVersion) > 0) {
        this.pendingManifest = manifest;
        this.emit({
          status: 'available',
          remoteVersion: manifest.version,
          notes: manifest.notes ?? 'New garden content and improvements available!',
          message: `Version ${manifest.version} is available!`,
        });
        return true;
      }

      this.pendingManifest = null;
      this.emit({
        status: Capacitor.isNativePlatform() ? 'up-to-date' : 'web',
        remoteVersion: manifest.version,
        notes: null,
        message: `You are on the latest version (v${this.currentVersion}).`,
      });
      return false;
    } catch {
      if (!silent) {
        this.emit({
          status: 'error',
          message: 'Offline or GitHub Pages OTA endpoint not yet published.',
        });
      }
      return false;
    }
  }

  public async downloadAndApply(applyImmediately = true): Promise<boolean> {
    if (!this.pendingManifest) return false;
    if (!Capacitor.isNativePlatform()) {
      this.emit({
        status: 'web',
        message: `v${this.pendingManifest.version} is ready on GitHub Pages — refresh browser to load.`,
      });
      return false;
    }

    try {
      this.emit({
        status: 'downloading',
        message: `Downloading v${this.pendingManifest.version}...`,
      });

      const bundle = await CapacitorUpdater.download({
        url: this.pendingManifest.url,
        version: this.pendingManifest.version,
        checksum: this.pendingManifest.sha256,
      });

      this.downloadedBundle = bundle;

      if (applyImmediately) {
        this.emit({
          status: 'ready',
          message: `Applying v${this.pendingManifest.version}...`,
        });
        await CapacitorUpdater.set({ id: bundle.id });
      } else {
        await CapacitorUpdater.next({ id: bundle.id });
        this.emit({
          status: 'ready',
          message: `v${this.pendingManifest.version} downloaded! It will apply on next restart.`,
        });
      }
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download failed.';
      this.emit({
        status: 'error',
        message: `Update failed: ${msg}`,
      });
      return false;
    }
  }

  public async applyDownloadedNow(): Promise<void> {
    if (!this.downloadedBundle || !Capacitor.isNativePlatform()) return;
    await CapacitorUpdater.set({ id: this.downloadedBundle.id });
  }
}

export const otaUpdater = new OtaUpdaterManager();
