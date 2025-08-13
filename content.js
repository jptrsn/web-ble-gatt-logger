window.addEventListener("message", (event) => {
  if (event.source !== window) return; // Only accept messages from the page itself
  const msg = event.data;

  if (msg.type === "BLE_DEVICE_UPDATE") {
    chrome.runtime.sendMessage({ type: "DEVICE_UPDATE", device: msg.device });
  } else if (msg.type === "BLE_DEVICE_DISCONNECTED") {
    chrome.runtime.sendMessage({ type: "DEVICE_DISCONNECTED", deviceId: msg.deviceId });
  }
});
