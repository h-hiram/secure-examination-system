export const VIOLATION_EVENT_TYPES = new Set([
  "nearby_devices_detected",
  "multiple_faces_detected",
  "no_face_detected",
  "tab_switch",
  "copy_attempt",
  "paste_attempt",
  "context_menu",
  "window_blur",
]);

const labels: Record<string, string> = {
  tab_switch: "You switched to another tab or minimized the exam window. This counts as a violation.",
  window_blur: "The exam window lost focus. This counts as a violation.",
  copy_attempt: "You attempted to copy content during the exam. This counts as a violation.",
  paste_attempt: "You attempted to paste content during the exam. This counts as a violation.",
  context_menu: "You attempted to open the context menu (right-click). This counts as a violation.",
  multiple_faces_detected: "Multiple people were detected in camera view. This counts as a violation.",
  no_face_detected: "Your face was not detected in camera view. This counts as a violation.",
  nearby_devices_detected: "Nearby electronic devices were detected. This counts as a violation.",
  device_scan_unavailable: "Device scan was unavailable. Monitoring continues.",
  devtools_suspected: "Developer tools were detected. This event is logged for review.",
};

export function monitoringMessage(eventType: string): string {
  return labels[eventType] || eventType;
}

