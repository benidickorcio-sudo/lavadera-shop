// ============================================================
// LAVADERA SMARTSPIN - MACHINE 1 VIBRATION MONITOR
// ------------------------------------------------------------
// Reads one digital vibration sensor and reports the machine
// state (vibrating / quiet) to the lavadera.shop telemetry API.
//
// Requires secrets.h in the same folder as this sketch.
// ============================================================

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

#include "secrets.h"

// ========================================
// DEVICE CONFIGURATION
// ========================================

const uint8_t machineId = 1;
const uint8_t vibrationPin = 27;

// Active-low sensor module: LOW means vibration is present.
const bool vibrationIsLow = true;

// ========================================
// TIMING
// ========================================

const unsigned long debounceMs = 50;
const unsigned long vibrationStopMs = 140000UL;
const unsigned long telemetryEveryMs = 5000UL;
const unsigned long retryEveryMs = 5000UL;
const unsigned long wifiRetryMs = 10000UL;
const unsigned long wifiConnectTimeoutMs = 20000UL;
const unsigned long authRetryMs = 60000UL;
const unsigned long maxBackoffMs = 60000UL;

// ========================================
// SENSOR STATE
// ========================================

bool candidateActive = false;
bool stableActive = false;
bool machineInUse = false;
bool hasVibrated = false;

unsigned long candidateChangedMs = 0;
unsigned long lastVibrationMs = 0;

// ========================================
// WIFI STATE
// ========================================

enum WifiPhase { WIFI_IDLE, WIFI_CONNECTING, WIFI_CONNECTED };

WifiPhase wifiPhase = WIFI_IDLE;
unsigned long wifiPhaseSince = 0;
unsigned long wifiAttempts = 0;

// ========================================
// TELEMETRY STATE
// ========================================

unsigned long nextTelemetryAt = 0;
unsigned long backoffMs = 0;

bool telemetryEverSucceeded = false;
bool authRejected = false;
bool authWarningPrinted = false;

// ========================================
// SENSOR READING
// ========================================

bool readVibration() {
  int raw = digitalRead(vibrationPin);

  return vibrationIsLow ? raw == LOW : raw == HIGH;
}

// ========================================
// WIFI HELPERS
// ========================================

const char* wifiStatusText(wl_status_t status) {

  switch (status) {
    case WL_IDLE_STATUS:     return "IDLE";
    case WL_NO_SSID_AVAIL:   return "NO_SSID_AVAIL (SSID not visible)";
    case WL_SCAN_COMPLETED:  return "SCAN_COMPLETED";
    case WL_CONNECTED:       return "CONNECTED";
    case WL_CONNECT_FAILED:  return "CONNECT_FAILED (wrong password?)";
    case WL_CONNECTION_LOST: return "CONNECTION_LOST";
    case WL_DISCONNECTED:    return "DISCONNECTED";
    default:                 return "UNKNOWN";
  }
}

// The ESP32 radio is 2.4 GHz only. If the phone hotspot is set to
// 5 GHz the SSID will never appear here and the board can never join.
void scanNetworks() {

  Serial.println("[WiFi] Scanning 2.4 GHz networks...");

  int found = WiFi.scanNetworks();

  if (found <= 0) {
    Serial.println("[WiFi] No networks found.");
    return;
  }

  bool targetVisible = false;

  for (int i = 0; i < found; i++) {

    String ssid = WiFi.SSID(i);
    bool isTarget = (ssid == wifiSsid);

    if (isTarget) {
      targetVisible = true;
    }

    Serial.printf(
      "  %2d) %-32s rssi=%4d ch=%2d%s\n",
      i + 1,
      ssid.c_str(),
      WiFi.RSSI(i),
      WiFi.channel(i),
      isTarget ? "  <== target" : ""
    );
  }

  WiFi.scanDelete();

  if (!targetVisible) {
    Serial.println("[WiFi] WARNING: target SSID is NOT visible on 2.4 GHz.");
    Serial.println("[WiFi] Enable the 2.4 GHz band on the hotspot / router.");
  }
}

void startWifiAttempt(unsigned long now) {

  // Calling WiFi.begin() while the station is still connecting raises
  // "sta is connecting, cannot set config". Stop the old attempt first.
  WiFi.disconnect(false, false);
  delay(20);

  wifiAttempts++;

  Serial.printf("[WiFi] Attempt #%lu for \"%s\"...\n", wifiAttempts, wifiSsid);

  WiFi.begin(wifiSsid, wifiPassword);

  wifiPhase = WIFI_CONNECTING;
  wifiPhaseSince = now;
}

void serviceWifi(unsigned long now) {

  wl_status_t status = WiFi.status();

  if (status == WL_CONNECTED) {

    if (wifiPhase != WIFI_CONNECTED) {

      wifiPhase = WIFI_CONNECTED;

      Serial.printf(
        "[WiFi] CONNECTED  ip=%s  rssi=%d dBm  ch=%d\n",
        WiFi.localIP().toString().c_str(),
        WiFi.RSSI(),
        WiFi.channel()
      );

      // Send the current state as soon as we have a link.
      nextTelemetryAt = 0;
    }

    return;
  }

  if (wifiPhase == WIFI_CONNECTED) {
    Serial.println("[WiFi] DISCONNECTED");
    wifiPhase = WIFI_IDLE;
    wifiPhaseSince = now;
  }

  if (wifiPhase == WIFI_CONNECTING) {

    // A rejected join or a missing SSID will not fix itself by waiting.
    bool failedFast =
      status == WL_CONNECT_FAILED ||
      status == WL_NO_SSID_AVAIL;

    if (!failedFast && now - wifiPhaseSince < wifiConnectTimeoutMs) {
      return;
    }

    if (failedFast) {
      Serial.printf(
        "[WiFi] Attempt #%lu failed: %s\n",
        wifiAttempts,
        wifiStatusText(status)
      );
    } else {
      Serial.printf(
        "[WiFi] Attempt #%lu timed out (%lus, status=%s)\n",
        wifiAttempts,
        wifiConnectTimeoutMs / 1000,
        wifiStatusText(status)
      );
    }

    WiFi.disconnect(false, false);

    wifiPhase = WIFI_IDLE;
    wifiPhaseSince = now;
  }

  if (wifiPhase == WIFI_IDLE && now - wifiPhaseSince >= wifiRetryMs) {
    startWifiAttempt(now);
  }
}

// ========================================
// HTTPS TELEMETRY
// ========================================

void printKeyFingerprint() {

  size_t len = strlen(deviceApiKey);

  if (len == 0) {
    Serial.println("[Auth] deviceApiKey is EMPTY in secrets.h");
    return;
  }

  String key = String(deviceApiKey);

  Serial.printf(
    "[Auth] key length=%u  fingerprint=%s...%s\n",
    (unsigned)len,
    key.substring(0, 4).c_str(),
    key.substring(len - 4).c_str()
  );
}

bool sendTelemetry(bool active, int& responseCode) {

  WiFiClientSecure client;
  HTTPClient http;

  // Development shortcut: skip certificate validation.
  // Replace with client.setCACert(...) or setFingerprint(...) for production.
  client.setInsecure();

  if (!http.begin(client, telemetryUrl)) {
    responseCode = -1000;
    return false;
  }

  http.setConnectTimeout(6000);
  http.setTimeout(6000);
  http.setReuse(false);

  http.addHeader("Content-Type", "application/json");
  http.addHeader("Accept", "application/json");
  http.addHeader("X-Device-Key", deviceApiKey);
  http.addHeader("Connection", "close");

  String body = String("{\"machine_id\":")
    + String((int)machineId)
    + ",\"vibration_active\":"
    + (active ? "true" : "false")
    + "}";

  responseCode = http.POST((uint8_t*)body.c_str(), body.length());

  bool success = responseCode >= 200 && responseCode < 300;

  if (!success) {

    if (responseCode > 0) {

      Serial.printf("Telemetry: FAILED (HTTP %d)\n", responseCode);

      if (responseCode == 301 || responseCode == 302 ||
          responseCode == 307 || responseCode == 308) {
        Serial.printf(
          "Telemetry: redirect -> %s\n",
          http.header("Location").c_str()
        );
        Serial.println("Telemetry: use the final URL in secrets.h");
      }

      if (responseCode == 401 || responseCode == 403) {
        Serial.println("Telemetry: device key rejected by server.");
      }

      String payload = http.getString();

      if (payload.length() > 160) {
        payload = payload.substring(0, 160) + "...";
      }

      if (payload.length() > 0) {
        Serial.printf("Telemetry: server said %s\n", payload.c_str());
      }

    } else {

      Serial.printf("Telemetry: CONNECTION FAILED (%d)\n", responseCode);
    }
  }

  http.end();

  return success;
}

// ========================================
// MACHINE STATUS
// ========================================

void updateMachineStatus(unsigned long now) {

  bool rawActive = readVibration();

  if (rawActive != candidateActive) {
    candidateActive = rawActive;
    candidateChangedMs = now;
  }

  if (candidateActive != stableActive && now - candidateChangedMs >= debounceMs) {

    stableActive = candidateActive;

    if (stableActive) {
      lastVibrationMs = now;
      hasVibrated = true;
    }
  }

  bool newMachineStatus =
    stableActive ||
    (
      hasVibrated &&
      now - lastVibrationMs < vibrationStopMs
    );

  if (newMachineStatus != machineInUse) {

    machineInUse = newMachineStatus;

    // Push the change immediately, unless the key was just rejected.
    if (!authRejected) {
      nextTelemetryAt = 0;
    }

    Serial.println();

    if (machineInUse) {
      Serial.println("Machine 1: IN USE");
    } else {
      Serial.println("Machine 1: AVAILABLE");
    }

    Serial.println();
  }
}

// ========================================
// TELEMETRY PROCESSING
// ========================================

void processTelemetry(unsigned long now) {

  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  // Signed comparison keeps this correct across the millis() rollover.
  if ((long)(now - nextTelemetryAt) < 0) {
    return;
  }

  int responseCode = 0;

  bool success = sendTelemetry(machineInUse, responseCode);

  if (success) {

    backoffMs = 0;
    authRejected = false;
    nextTelemetryAt = now + telemetryEveryMs;

    if (!telemetryEverSucceeded) {
      Serial.println("Telemetry: CONNECTED - OK");
      telemetryEverSucceeded = true;
    }

    return;
  }

  if (responseCode == 401 || responseCode == 403) {

    authRejected = true;
    backoffMs = authRetryMs;

    if (!authWarningPrinted) {
      Serial.println("Telemetry: check that SENSOR_API_KEY on the server");
      Serial.println("Telemetry: matches deviceApiKey in secrets.h exactly.");
      authWarningPrinted = true;
    }

  } else {

    backoffMs = (backoffMs == 0) ? retryEveryMs : backoffMs * 2;

    if (backoffMs > maxBackoffMs) {
      backoffMs = maxBackoffMs;
    }
  }

  nextTelemetryAt = now + backoffMs;
}

// ========================================
// SETUP
// ========================================

void setup() {

  Serial.begin(115200);
  delay(500);

  pinMode(vibrationPin, INPUT_PULLUP);

  candidateActive = readVibration();
  stableActive = false;

  candidateChangedMs = millis();

  Serial.println();
  Serial.println("LAVADERA SMARTSPIN");
  Serial.println("Machine 1 Monitoring Started");
  Serial.println();

  printKeyFingerprint();
  Serial.printf("[Auth] endpoint: %s\n", telemetryUrl);
  Serial.println();

  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(true);

  scanNetworks();

  startWifiAttempt(millis());
}

// ========================================
// MAIN LOOP
// ========================================

void loop() {

  unsigned long now = millis();

  serviceWifi(now);

  updateMachineStatus(now);

  processTelemetry(now);

  delay(5);
}
