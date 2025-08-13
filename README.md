# Web Bluetooth GATT Logger — Extension

## Installation (Developer / Unpacked)

1. Create a new folder, e.g. `web-bluetooth-gatt-logger/`.
2. Place these files into the folder exactly as named: `manifest.json`, `popup.html`, `popup.js`, `content.js`, and an `icons/` directory with `icon16.png`, `icon48.png`, `icon128.png`.
3. In Chrome (or Edge): `chrome://extensions/` → Enable *Developer mode* → *Load unpacked* → select the folder.
4. The extension will appear in the toolbar. Open the page that uses `navigator.bluetooth`, click the extension button, then click **Inject Logger**.
5. Open Developer Tools Console on the page and either call `wrapBluetoothDevice(device)` (where `device` is your `BluetoothDevice` object) or call `wrapAllDiscoveredDevices()` to wrap devices returned by `navigator.bluetooth.getDevices()`.

## Notes
- This script logs GATT-level browser API usage (connect, discover, reads/writes, notifications). It does not capture OS-level BLE packets (HCI).
- If you prefer the popup to auto-inject on every page load, I can convert this to an automatically injected content script with a toggle in the popup.