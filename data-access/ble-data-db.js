// data-access/ble-data-db.js
// ES module version

export function openBleDataDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ble_data", 1);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Devices table
      if (!db.objectStoreNames.contains("devices")) {
        db.createObjectStore("devices", { keyPath: "id" });
      }

      // Services table
      if (!db.objectStoreNames.contains("services")) {
        const store = db.createObjectStore("services", { keyPath: "uuid" });
        store.createIndex("deviceId", "deviceId", { unique: false });
      }

      // Characteristics table
      if (!db.objectStoreNames.contains("characteristics")) {
        const store = db.createObjectStore("characteristics", { keyPath: "uuid" });
        store.createIndex("serviceUuid", "serviceUuid", { unique: false });
      }

      // Characteristic values table
      if (!db.objectStoreNames.contains("characteristic_values")) {
        const store = db.createObjectStore("characteristic_values", { keyPath: "id", autoIncrement: true });
        store.createIndex("characteristicUuid", "characteristicUuid", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }

      // Characteristic bytes table
      if (!db.objectStoreNames.contains("characteristic_bytes")) {
        const store = db.createObjectStore("characteristic_bytes", { keyPath: "id", autoIncrement: true });
        store.createIndex("valueId", "valueId", { unique: false });
        store.createIndex("byteIndex", "byteIndex", { unique: false });
      }

      // Commands table (for app -> BLE writes)
      if (!db.objectStoreNames.contains("commands")) {
        const store = db.createObjectStore("commands", { keyPath: "id", autoIncrement: true });
        store.createIndex("deviceId", "deviceId", { unique: false });
        store.createIndex("characteristicUuid", "characteristicUuid", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
    };

    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

// Generic helper to add a record
export async function addRecord(storeName, record) {
  const db = await openBleDataDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.add(record);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Get all records from a store
export async function getAllRecords(storeName) {
  const db = await openBleDataDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
