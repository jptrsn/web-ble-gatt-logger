document.addEventListener("DOMContentLoaded", () => {
  // IDs now match your HTML exactly
  const injectBtn   = document.getElementById("inject");
  const noDevice    = document.getElementById("no-device");
  const deviceInfo  = document.getElementById("device-info");
  const devName     = document.getElementById("dev-name");
  const devId       = document.getElementById("dev-id");
  const serviceList = document.getElementById("service-list");

  function renderState(devices) {
    const ids = devices ? Object.keys(devices) : [];
    if (!ids.length) {
      // No devices: show inject section
      noDevice.style.display   = "block";
      deviceInfo.style.display = "none";
      injectBtn.style.display  = "inline-block";
      return;
    }

    // Show the first device (keeps background multi-device support intact)
    const id = ids[0];
    const device = devices[id];

    noDevice.style.display   = "none";
    deviceInfo.style.display = "block";
    injectBtn.style.display  = "none";

    devName.textContent = device.name || "Unknown";
    devId.textContent   = id;

    serviceList.innerHTML = "";
    device.services.forEach(svc => {
      const li = document.createElement("li");
      li.innerHTML = `
        <strong>Service:</strong> ${svc.uuid}
        <ul>${svc.characteristics.map(c => `<li>${c}</li>`).join("")}</ul>
      `;
      serviceList.appendChild(li);
    });
  }

  // Load persisted state from the background service worker
  chrome.runtime.sendMessage({ type: "GET_DEVICES" }, (response) => {
    if (chrome.runtime.lastError) {
      console.warn("GET_DEVICES error:", chrome.runtime.lastError.message);
      return;
    }
    renderState(response?.devices || {});
  });

  // Inject content script on button click (MV3)
  injectBtn.addEventListener("click", () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs?.[0]?.id;
      if (!tabId) return;

      chrome.scripting.executeScript(
        { target: { tabId }, files: ["inject.js"] },
        () => {
          if (chrome.runtime.lastError) {
            console.warn("executeScript error:", chrome.runtime.lastError.message);
          }
          // Hide the inject button
          injectBtn.style.display = "none";
          // Refresh UI after injection (content.js will push updates if connected)
          chrome.runtime.sendMessage({ type: "GET_DEVICES" }, (response) => {
            renderState(response?.devices || {});
          });
        }
      );
    });
  });

  // Live updates while the popup stays open (no feature removal)
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "DEVICE_UPDATE" || msg.type === "DEVICE_DISCONNECTED") {
      chrome.runtime.sendMessage({ type: "GET_DEVICES" }, (response) => {
        renderState(response?.devices || {});
      });
    }
  });
});
