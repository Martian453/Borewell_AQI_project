/*****************************************************************
 * HELTEC WIFI LORA 32 V3 / V3.2 — URBANRISE 4-FLOAT RECEIVER
 *
 * Receives LoRa packets from the 4-stage Float Level Transmitter
 * (supports BOTH Sketch 1 CSV format and Sketch 2 JSON format),
 * attaches LoRa RSSI, and forwards to Planet Insights backend:
 *   POST https://fern-hyd-planet.onrender.com/api/float/urbanrise
 *
 * Radio settings match Transmitter (SX1262 @ 866.5 MHz, BW 125, SF 7).
 *****************************************************************/

#include <Arduino.h>
#include <SPI.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <RadioLib.h>

// =====================================================
// WIFI & BACKEND CONFIGURATION (FILL THESE BEFORE FLASH)
// =====================================================
const char* WIFI_SSID       = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD   = "YOUR_WIFI_PASSWORD";
const char* BACKEND_URL     = "https://fern-hyd-planet.onrender.com/api/float/urbanrise";
const char* DEVICE_API_KEY  = "YOUR_DEVICE_API_KEY"; // Leave empty if DEVICE_API_KEY not enforced

// =====================================================
// HELTEC WIFI LORA 32 V3 / V3.2 - SX1262 PIN CONFIG
// =====================================================
#define LORA_CS       8
#define LORA_DIO1     14
#define LORA_RST      12
#define LORA_BUSY     13

#define LORA_SCK      9
#define LORA_MISO     11
#define LORA_MOSI     10

// =====================================================
// LORA CONFIGURATION (MUST MATCH TRANSMITTER)
// =====================================================
#define LORA_FREQ       866.5
#define LORA_BW         125.0
#define LORA_SF         7
#define LORA_CR         5
#define LORA_SYNC       0x12
#define LORA_POWER      10
#define LORA_PREAMBLE   8
#define LORA_TCXO       1.8

SX1262 radio = new Module(LORA_CS, LORA_DIO1, LORA_RST, LORA_BUSY);

volatile bool rxFlag = false;
bool radioReady = false;

#if defined(ESP8266) || defined(ESP32)
ICACHE_RAM_ATTR
#endif
void onLoRaReceive() {
  rxFlag = true;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("Connecting to WiFi: ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 15000) {
    delay(300);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi Connected! IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("WiFi connection timed out. Will retry before next upload.");
  }
}

// Escape quotes/backslashes safely when wrapping raw LoRa packet in JSON
String escapeJsonString(const String& input) {
  String out = "";
  out.reserve(input.length() + 8);
  for (size_t i = 0; i < input.length(); i++) {
    char c = input[i];
    if (c == '"' || c == '\\') {
      out += '\\';
    }
    if (c >= 32) {
      out += c;
    }
  }
  return out;
}

void postFloatToBackend(const String& rawPacket, int rssi) {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("ERROR: Cannot POST — WiFi offline.");
      return;
    }
  }

  WiFiClientSecure client;
  client.setInsecure(); // Render HTTPS endpoint

  HTTPClient http;
  if (!http.begin(client, BACKEND_URL)) {
    Serial.println("ERROR: HTTP begin failed.");
    return;
  }

  http.addHeader("Content-Type", "application/json");
  if (strlen(DEVICE_API_KEY) > 0) {
    http.addHeader("x-api-key", DEVICE_API_KEY);
  }
  http.setTimeout(10000);

  // Send raw LoRa packet (CSV or JSON) + RSSI; backend normalizer parses both formats automatically
  String body = "{\"raw\":\"" + escapeJsonString(rawPacket) + "\",\"rssi\":" + String(rssi) + "}";

  Serial.print("POST -> ");
  Serial.println(body);

  int httpCode = http.POST(body);
  String response = http.getString();
  http.end();

  Serial.print("HTTP Status: ");
  Serial.println(httpCode);
  Serial.print("Response: ");
  Serial.println(response);
}

void setupLoRa() {
  Serial.println("Initializing SX1262 LoRa Receiver...");
  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_CS);
  delay(100);

  int state = radio.begin(
    LORA_FREQ,
    LORA_BW,
    LORA_SF,
    LORA_CR,
    LORA_SYNC,
    LORA_POWER,
    LORA_PREAMBLE,
    LORA_TCXO,
    false
  );

  if (state != RADIOLIB_ERR_NONE) {
    Serial.print("ERROR: SX1262 init failed: ");
    Serial.println(state);
    return;
  }

  state = radio.setDio2AsRfSwitch(true);
  if (state != RADIOLIB_ERR_NONE) {
    Serial.print("ERROR: RF switch init failed: ");
    Serial.println(state);
    return;
  }

  radio.setDio1Action(onLoRaReceive);
  state = radio.startReceive();
  if (state != RADIOLIB_ERR_NONE) {
    Serial.print("ERROR: startReceive failed: ");
    Serial.println(state);
    return;
  }

  radioReady = true;
  Serial.println("LoRa Receiver READY and listening on 866.5 MHz...");
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println("=== URBANRISE 4-FLOAT LORA RECEIVER ===");
  connectWiFi();
  setupLoRa();
}

void loop() {
  if (!radioReady) {
    delay(1000);
    return;
  }

  if (rxFlag) {
    rxFlag = false;

    String incoming;
    int state = radio.readData(incoming);

    if (state == RADIOLIB_ERR_NONE) {
      incoming.trim();
      int rssi = (int)round(radio.getRSSI());
      Serial.println("--------------------------------");
      Serial.print("LoRa RX [RSSI ");
      Serial.print(rssi);
      Serial.print(" dBm]: ");
      Serial.println(incoming);

      if (incoming.length() > 0) {
        postFloatToBackend(incoming, rssi);
      }
    } else if (state == RADIOLIB_ERR_CRC_MISMATCH) {
      Serial.println("WARN: LoRa CRC mismatch — packet corrupted.");
    } else {
      Serial.print("WARN: LoRa read error: ");
      Serial.println(state);
    }

    radio.startReceive();
  }

  delay(10);
}
