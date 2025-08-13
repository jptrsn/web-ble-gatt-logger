// overlay.js
const overlays = {}; // deviceId -> overlay data

export function createBleOverlay(deviceInfo) {
  const { id: deviceId, name, services } = deviceInfo;

  if (overlays[deviceId]) {
    console.warn(`[Overlay] Overlay already exists for device ${deviceId}`);
    return;
  }

  // Main container
  const overlayContainer = document.createElement("div");
  overlayContainer.className = "ble-overlay"; // CSS styling

  const title = document.createElement("h4");
  title.className = "ble-overlay-title";
  title.textContent = `${name} (${deviceId})`;
  overlayContainer.appendChild(title);

  // Initialize overlay data structure
  overlays[deviceId] = {
    container: overlayContainer,
    services: {}
  };

  // Make overlay draggable (self-contained)
  (() => {
    let isDragging = false;
    let offsetX = 0;
    let offsetY = 0;

    overlayContainer.addEventListener("mousedown", e => {
      isDragging = true;
      const rect = overlayContainer.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      e.preventDefault();
    });

    document.addEventListener("mousemove", e => {
      if (!isDragging) return;

      // Constrain within viewport
      const maxX = window.innerWidth - overlayContainer.offsetWidth;
      const maxY = window.innerHeight - overlayContainer.offsetHeight;
      let left = e.clientX - offsetX;
      let top = e.clientY - offsetY;

      left = Math.max(0, Math.min(left, maxX));
      top = Math.max(0, Math.min(top, maxY));

      overlayContainer.style.left = `${left}px`;
      overlayContainer.style.top = `${top}px`;
    });

    document.addEventListener("mouseup", () => {
      isDragging = false;
    });
  })();

  // Append services and characteristics
  services.forEach(service => {
    const serviceDiv = document.createElement("div");
    serviceDiv.className = "ble-service";

    const serviceTitle = document.createElement("div");
    serviceTitle.className = "ble-service-title";
    serviceTitle.textContent = `Service: ${service.uuid}`;

    const charList = document.createElement("div");
    charList.className = "ble-characteristics collapsed";

    serviceTitle.addEventListener("click", () => {
      charList.classList.toggle("collapsed");
      charList.classList.toggle("expanded");
    });

    serviceDiv.appendChild(serviceTitle);
    serviceDiv.appendChild(charList);
    overlayContainer.appendChild(serviceDiv);

    overlays[deviceId].services[service.uuid] = {
      container: serviceDiv,
      characteristics: {}
    };

    service.characteristics.forEach(char => {
      const charDiv = document.createElement("div");
      charDiv.className = "ble-characteristic";

      // UUID line
      const uuidDiv = document.createElement("div");
      uuidDiv.className = "ble-characteristic-uuid";
      uuidDiv.textContent = `Characteristic: ${char.uuid} [${char.properties}]`;
      charDiv.appendChild(uuidDiv);

      // Value line underneath
      const valueDiv = document.createElement("div");
      valueDiv.className = "ble-characteristic-value";
      valueDiv.textContent = char.value || "(unreadable)";
      charDiv.appendChild(valueDiv);

      charList.appendChild(charDiv);

      overlays[deviceId].services[service.uuid].characteristics[char.uuid] = {
        ...char,
        element: valueDiv
      };
    });
  });

  // Initial position
  overlayContainer.style.top = "10px";
  overlayContainer.style.right = "10px";
  document.body.appendChild(overlayContainer);
}

export function updateBleOverlay(deviceId, serviceUuid, characteristicUuid, valueStr) {
  const deviceOverlay = overlays[deviceId];
  if (!deviceOverlay) return; // device overlay not yet created

  const serviceOverlay = deviceOverlay.services[serviceUuid];
  if (!serviceOverlay) return; // service not yet created

  const charOverlay = serviceOverlay.characteristics[characteristicUuid];
  if (!charOverlay) return; // characteristic not yet created

  // Update the current value display
  charOverlay.value = valueStr;

  if (charOverlay.element) {
    // Update the text content or UI element
    charOverlay.element.textContent = valueStr;
  } else {
    console.warn(
      `[Overlay] Element not found for characteristic ${characteristicUuid}`
    );
  }
}
