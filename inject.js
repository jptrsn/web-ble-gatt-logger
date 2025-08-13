// Dynamically inject CSS into the page
(function injectOverlayCss() {
  if (document.getElementById("ble-logger-overlay-css")) return;
  const link = document.createElement("link");
  link.id = "ble-logger-overlay-css";
  link.rel = "stylesheet";
  link.href = chrome.runtime.getURL("css/overlay.css"); // Adjust path if needed
  document.head.appendChild(link);
})();
(async () => {
  // Dynamically import overlay.js as a module
  const { createBleOverlay, updateBleOverlay } = await import(chrome.runtime.getURL("overlay.js"));

  console.log("[BLE Logger] Overlay module loaded.");

  async function captureDeviceInfo(device) {
    try {
      if (!device.gatt) {
        console.warn("[BLE Logger] Device has no GATT server:", device);
        return null;
      }

      const services = await device.gatt.getPrimaryServices();
      console.log(`[BLE Logger] Found ${services.length} primary services`);

      const serviceData = [];

      for (const service of services) {
        const characteristics = await service.getCharacteristics();
        const charDataList = [];

        for (const characteristic of characteristics) {
          const propertyNames = [
            "broadcast",
            "read",
            "writeWithoutResponse",
            "write",
            "notify",
            "indicate",
            "authenticatedSignedWrites",
            "reliableWrite",
            "writableAuxiliaries"
          ];

          const props = propertyNames
            .filter(p => characteristic.properties[p])
            .join(", ") || "none";

          let valueStr = "(unreadable)";
          let rawValue = null;

          // Read initial value if readable
          if (characteristic.properties.read) {
            try {
              const value = await characteristic.readValue();
              rawValue = new Uint8Array(value.buffer);
              valueStr = Array.from(rawValue)
                .map(b => b.toString(16).padStart(2, "0"))
                .join(" ");
            } catch (readErr) {
              valueStr = "(read error)";
            }
          }

          // Subscribe to notifications
          if (characteristic.properties.notify) {
            characteristic.addEventListener("characteristicvaluechanged", event => {
              const val = event.target.value;
              const valArr = new Uint8Array(val.buffer);
              const valStr = Array.from(valArr)
                .map(b => b.toString(16).padStart(2, "0"))
                .join(" ");
              // console.log(`[BLE Logger] Notification ${characteristic.uuid}:`, valStr);

              // Send updated value to service worker
              chrome.runtime.sendMessage({
                type: "CHARACTERISTIC_VALUE",
                deviceId: device.id,
                characteristicUuid: characteristic.uuid,
                value: Array.from(valArr)
              });

              // Update overlay
              updateBleOverlay(device.id, service.uuid, characteristic.uuid, valStr);
            });
            characteristic.startNotifications().catch(err =>
              console.warn("[BLE Logger] Failed to start notifications:", err)
            );
          }

          // Patch writable characteristics to capture commands
          if (characteristic.properties.write || characteristic.properties.writeWithoutResponse) {
            const originalWrite = characteristic.writeValue.bind(characteristic);
            characteristic.writeValue = async function(value) {
              try {
                const valArr = value.buffer ? Array.from(new Uint8Array(value.buffer)) : Array.from(value);
                console.log(`[BLE Logger] Command sent to ${characteristic.uuid}:`, valArr);

                chrome.runtime.sendMessage({
                  type: "COMMAND",
                  deviceId: device.id,
                  characteristicUuid: characteristic.uuid,
                  value: valArr
                });
              } catch (err) {
                console.error("[BLE Logger] Failed to send command message:", err);
              }
              return originalWrite(value);
            };
          }

          // Send initial value to service worker
          if (rawValue) {
            chrome.runtime.sendMessage({
              type: "CHARACTERISTIC_VALUE",
              deviceId: device.id,
              characteristicUuid: characteristic.uuid,
              value: Array.from(rawValue)
            });
          }

          charDataList.push({
            uuid: characteristic.uuid,
            properties: props,
            value: valueStr,
            rawValue: rawValue ? Array.from(rawValue) : null,
            _instance: characteristic // attach instance for write patching
          });
        }

        serviceData.push({
          uuid: service.uuid,
          characteristics: charDataList
        });
      }

      const deviceInfo = {
        name: device.name || "Unknown",
        id: device.id,
        services: serviceData
      };

      // Create overlay if first time
      createBleOverlay(deviceInfo);

      // Send device info to background/service worker
      chrome.runtime.sendMessage({
        type: "DEVICE_UPDATE",
        device: {
          id: device.id,
          name: device.name || "Unknown",
          services: serviceData
        }
      });

      // Optionally also post a message to the page if you want the overlay to update
      window.postMessage({
        type: "BLE_DEVICE_INFO",
        device: {
          id: device.id,
          name: device.name || "Unknown"
        }
      }, "*");

      console.log(`[BLE Logger] Device info captured: ${device.name || "Unknown"} (${device.id})`);

      return deviceInfo;
    } catch (err) {
      console.error("[BLE Logger] Error capturing device info:", err);
      return null;
    }
  }


  // Patch a single characteristic's writeValue method if writable
  function patchCharacteristicWrite(char) {
    if (!char.properties.write && !char.properties.writeWithoutResponse) return;

    const origWrite = char.writeValue.bind(char);
    char.writeValue = async function (val) {
      try {
        const buffer = val.buffer ? val.buffer.slice(0) : val;
        window.postMessage({
          type: "BLE_COMMAND",
          deviceId: char.service.device.id,
          characteristicUuid: char.uuid,
          value: buffer
        }, "*");
        console.log(`[BLE Logger] Command sent to ${char.uuid}:`, buffer);
      } catch (err) {
        console.error("[BLE Logger] Failed to record command:", err);
      }
      return origWrite(val);
    };
  }


  // Example: create the overlay on first device detection
  async function pollForConnectedDevices(timeoutMs = 30000, intervalMs = 1000) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      try {
        const devices = await navigator.bluetooth.getDevices();
        const connected = devices.filter(d => d.gatt && d.gatt.connected);
        if (connected.length > 0) {
          for (const device of connected) {
            console.log(`[BLE Logger] Detected connected device: ${device.name || "Unknown"} (${device.id})`);

            // Capture device info
            const deviceInfo = await captureDeviceInfo(device);

            // Create overlay for this device if not already created
            createBleOverlay(deviceInfo);

            // Patch writable characteristics to capture commands
            for (const service of deviceInfo.services) {
              for (const charData of service.characteristics) {
                const char = charData._instance;
                if (!char) continue;
                patchCharacteristicWrite(char);
              }
            }
          }
          return; // stop polling once a device is found
        }
      } catch (err) {
        console.error("[BLE Logger] Error polling devices:", err);
      }
      await new Promise(r => setTimeout(r, intervalMs));
    }
    console.log("[BLE Logger] No connected devices found after polling period.");
  }

  // Start polling
  pollForConnectedDevices();
})();
