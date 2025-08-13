// background.js
import { openBleDataDb, addRecord } from './data-access/ble-data-db.js';

let devicesState = {};
let dbPromise = openBleDataDb();

// Helper: store device info in DB
async function storeDevice(device) {
  try {
    await addRecord("devices", device);
  } catch (err) {
    console.error("[BLE Logger] Failed to store device:", err);
  }
}

// Helper: store characteristic value + per-byte entries
async function storeCharacteristicValue(deviceId, characteristicUuid, valueArrayBuffer) {
  try {
    const timestamp = Date.now();
    const valueBytes = new Uint8Array(valueArrayBuffer);
    const valueRecord = {
      deviceId,
      characteristicUuid,
      timestamp,
      raw: Array.from(valueBytes)
    };

    const valueId = await addRecord("characteristic_values", valueRecord);

    // Store each byte separately
    for (let i = 0; i < valueBytes.length; i++) {
      await addRecord("characteristic_bytes", {
        valueId,
        byteIndex: i,
        byteValue: valueBytes[i]
      });
    }
  } catch (err) {
    console.error("[BLE Logger] Failed to store characteristic value:", err);
  }
}

// Helper: store a command (write to a characteristic)
async function storeCommand(deviceId, characteristicUuid, valueArrayBuffer) {
  try {
    const timestamp = Date.now();
    const bytes = new Uint8Array(valueArrayBuffer);
    const record = {
      deviceId,
      characteristicUuid,
      timestamp,
      value: Array.from(bytes) // store full command bytes
    };
    await addRecord("commands", record);
  } catch (err) {
    console.error("[BLE Logger] Failed to store command:", err);
  }
}

// Async handler function
async function handleMessage(message, sender) {
  const db = await dbPromise;
  console.log('handleMesasge', message.type)

  switch (message.type) {
    case "DEVICE_UPDATE":
      devicesState[message.device.id] = message.device;
      await storeDevice(message.device, db);
      break;

    case "DEVICE_DISCONNECTED":
      delete devicesState[message.deviceId];
      break;

    case "CHARACTERISTIC_VALUE":
      await storeCharacteristicValue(
        message.deviceId,
        message.characteristicUuid,
        message.value,
        db
      );
      break;

    case "COMMAND":
      await storeCommand(
        message.deviceId,
        message.characteristicUuid,
        message.value,
        db
      );
      break;

    case "GET_DEVICES":
      // For GET_DEVICES we can return a value, but sendResponse must still be called synchronously
      return { devices: devicesState };

    default:
      console.warn("[BLE Logger] Unknown message type:", message.type);
  }
}

// Listener calls the async handler
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then((result) => {
    sendResponse(result);
  }).catch((err) => {
    console.error("[BLE Logger] Error in handleMessage:", err);
  });

  return true; // Keep message channel open for async
});