import './styles2d.css';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SproutSoil2DApp } from './game2d/app2d';
import { otaUpdater } from './systems/otaUpdater';

if (Capacitor.isNativePlatform()) {
  void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => undefined);
  void StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
}
void otaUpdater;

const uiRoot = document.getElementById('ui-root');
if (uiRoot) {
  new SproutSoil2DApp(uiRoot);
}
