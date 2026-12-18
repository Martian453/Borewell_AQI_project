/************************************************************
   HELTEC WIFI LORA 32 V3
   FOUR FLOAT SENSOR LoRa RECEIVER (URBANRISE)

   Receives:
   Float 1 - Bottom stage
   Float 2 - Stage 2
   Float 3 - Stage 3
   Float 4 - Top stage

   Functions:
   1. Receive LoRa data
   2. Calculate/display water level
   3. Connect WiFi
   4. Send JSON to Render backend (/api/float/urbanrise)
   5. Display HTTP status on OLED
************************************************************/

#define HELTEC_POWER_BUTTON
#include <heltec_unofficial.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

/* ================= LORA ================= */

// MUST MATCH TRANSMITTER
#define LORA_FREQUENCY 866.5

/* ================= WIFI ================= */

const char* ssid = "POE URBAN";
const char* password = "Urbanrise$81";

/* ================= BACKEND ================= */

const char* serverURL =
  "https://fern-hyd-planet.onrender.com/api/float/urbanrise";
const char* deviceApiKey = ""; // Set if DEVICE_API_KEY is configured on Render

/* ================= GLOBAL VARIABLES ================= */

String float1 = "0";
String float2 = "0";
String float3 = "0";
String float4 = "0";

String waterLevel = "WAITING";
String waterVolume = "0";
String wellCapacity = "200000";

String deviceID = "TANK01";
String sequenceNumber = "0";

int lastRssi = 0;
int httpCode = 0;

bool wifiConnected = false;
bool packetReceived = false;

/* ================= GET VALUE ================= */

String getValue(String data, String key)
{
  String searchKey = key + ":";

  int start = data.indexOf(searchKey);

  if (start == -1)
    return "--";

  start += searchKey.length();

  int end = data.indexOf(",", start);

  if (end == -1)
    end = data.length();

  String val = data.substring(start, end);
  val.trim();
  return val;
}

/* ================= WIFI CONNECTION ================= */

void connectWiFi()
{
  if (WiFi.status() == WL_CONNECTED)
  {
    wifiConnected = true;
    return;
  }

  wifiConnected = false;

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  Serial.println();
  Serial.println("Connecting to WiFi...");

  display.clear();
  display.drawString(0, 0, "WELL LEVEL RX");
  display.drawString(0, 15, "Connecting WiFi");
  display.display();

  unsigned long startTime = millis();

  while (WiFi.status() != WL_CONNECTED &&
         millis() - startTime < 20000)
  {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED)
  {
    wifiConnected = true;

    Serial.println();
    Serial.println("WiFi Connected");

    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());

    display.clear();
    display.drawString(0, 0, "WiFi Connected");
    display.drawString(0, 15, WiFi.localIP().toString());
    display.display();

    delay(1000);
  }
  else
  {
    wifiConnected = false;

    Serial.println();
    Serial.println("WiFi Connection Failed");

    display.clear();
    display.drawString(0, 0, "WiFi Failed");
    display.drawString(0, 15, "Check Network");
    display.display();
  }
}

/* ================= UPDATE FLOAT VALUES ================= */

void readFloatPacket(String packet)
{
  packet.trim();

  deviceID = getValue(packet, "ID");
  sequenceNumber = getValue(packet, "SEQ");

  float1 = getValue(packet, "F1");
  float2 = getValue(packet, "F2");
  float3 = getValue(packet, "F3");
  float4 = getValue(packet, "F4");

  waterLevel = getValue(packet, "LEVEL");
  String vol = getValue(packet, "VOLUME");
  String cap = getValue(packet, "CAPACITY");
  if (vol != "--") waterVolume = vol;
  if (cap != "--") wellCapacity = cap;

  Serial.println();
  Serial.println("======= WELL STATUS =======");

  Serial.print("Float 1: ");
  Serial.println(float1);

  Serial.print("Float 2: ");
  Serial.println(float2);

  Serial.print("Float 3: ");
  Serial.println(float3);

  Serial.print("Float 4: ");
  Serial.println(float4);

  Serial.print("Water Level: ");
  Serial.println(waterLevel);

  Serial.print("Volume: ");
  Serial.println(waterVolume);

  Serial.print("Sequence: ");
  Serial.println(sequenceNumber);

  Serial.print("RSSI: ");
  Serial.println(lastRssi);

  Serial.println("============================");
}

/* ================= CREATE JSON ================= */

String createJSON()
{
  String json = "{";

  json += "\"device_id\":\"" + deviceID + "\",";
  json += "\"sequence\":" + String(sequenceNumber.toInt()) + ",";

  json += "\"float1\":" + String(float1.toInt()) + ",";
  json += "\"float2\":" + String(float2.toInt()) + ",";
  json += "\"float3\":" + String(float3.toInt()) + ",";
  json += "\"float4\":" + String(float4.toInt()) + ",";

  json += "\"water_level\":\"" + waterLevel + "\",";
  json += "\"volume\":" + String(waterVolume.toInt()) + ",";
  json += "\"capacity\":" + String(wellCapacity.toInt()) + ",";
  json += "\"rssi\":" + String(lastRssi);

  json += "}";

  return json;
}

/* ================= SEND DATA TO BACKEND ================= */

void sendJSON()
{
  if (WiFi.status() != WL_CONNECTED)
  {
    connectWiFi();
  }

  if (WiFi.status() != WL_CONNECTED)
  {
    Serial.println("Backend upload skipped: WiFi unavailable");
    httpCode = -1;
    return;
  }

  String json = createJSON();

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  http.setTimeout(10000);

  if (!http.begin(client, serverURL))
  {
    Serial.println("HTTP initialization failed");
    httpCode = -1;
    return;
  }

  http.addHeader("Content-Type", "application/json");
  if (strlen(deviceApiKey) > 0)
  {
    http.addHeader("x-api-key", deviceApiKey);
  }

  Serial.println();
  Serial.println("Sending JSON to Backend:");

  Serial.println(json);

  httpCode = http.POST(json);

  Serial.print("HTTP Response Code: ");
  Serial.println(httpCode);

  if (httpCode >= 200 && httpCode < 300)
  {
    Serial.println("Backend Upload SUCCESS");
  }
  else
  {
    Serial.println("Backend Upload FAILED");

    if (httpCode > 0)
    {
      Serial.println(http.getString());
    }
  }

  http.end();
}

/* ================= OLED DISPLAY ================= */

void showDisplay()
{
  display.clear();

  display.drawString(0, 0, "WELL LEVEL RX");

  // Float 1 and Float 2
  display.drawString(
    0, 11,
    "F1:" + float1 + "  F2:" + float2
  );

  // Float 3 and Float 4
  display.drawString(
    0, 21,
    "F3:" + float3 + "  F4:" + float4
  );

  // Water level
  display.drawString(
    0, 31,
    "LVL:" + waterLevel
  );

  // WiFi status
  display.drawString(
    0, 42,
    WiFi.status() == WL_CONNECTED ?
    "WiFi:OK" : "WiFi:OFF"
  );

  // Backend status (fits inside 64px OLED height)
  if (httpCode >= 200 && httpCode < 300)
  {
    display.drawString(0, 53, "HTTP:SUCCESS");
  }
  else if (httpCode == -1)
  {
    display.drawString(0, 53, "HTTP:NO WIFI");
  }
  else
  {
    display.drawString(0, 53, "HTTP:ERR " + String(httpCode));
  }

  display.display();
}

/* ================= SETUP ================= */

void setup()
{
  Serial.begin(115200);

  delay(1000);

  // Initialize Heltec board
  heltec_setup();

  // Enable VEXT
  pinMode(VEXT, OUTPUT);
  digitalWrite(VEXT, LOW);

  delay(500);

  display.clear();
  display.drawString(0, 0, "WELL LEVEL RX");
  display.drawString(0, 15, "Starting...");
  display.display();

  // Connect WiFi
  connectWiFi();

  // Initialize LoRa
  Serial.println("Initializing LoRa Receiver...");

  int state = radio.begin();

  if (state != RADIOLIB_ERR_NONE)
  {
    Serial.print("LoRa Initialization Failed: ");
    Serial.println(state);

    display.clear();
    display.drawString(0, 0, "LoRa Failed");
    display.drawString(0, 15, String(state));
    display.display();

    while (true)
    {
      heltec_loop();
      delay(100);
    }
  }

  // Set same frequency as transmitter
  state = radio.setFrequency(LORA_FREQUENCY);

  if (state != RADIOLIB_ERR_NONE)
  {
    Serial.print("Frequency Error: ");
    Serial.println(state);

    display.clear();
    display.drawString(0, 0, "Frequency Error");
    display.display();

    while (true)
    {
      heltec_loop();
      delay(100);
    }
  }

  Serial.println();
  Serial.println("LoRa Receiver Ready");
  Serial.println("Waiting for Float Sensor Data...");

  display.clear();
  display.drawString(0, 0, "LoRa RX READY");
  display.drawString(0, 15, "Waiting Data...");
  display.display();
}

/* ================= MAIN LOOP ================= */

void loop()
{
  heltec_loop();

  String packet;

  // Receive LoRa packet
  int state = radio.receive(packet);

  if (state == RADIOLIB_ERR_NONE)
  {
    lastRssi = (int)round(radio.getRSSI());

    Serial.println();
    Serial.println("--------------------------------");
    Serial.println("LoRa Packet Received:");
    Serial.println(packet);

    // Decode four float sensors
    readFloatPacket(packet);

    packetReceived = true;

    // Upload received values
    sendJSON();

    // Update OLED
    showDisplay();

    Serial.println("--------------------------------");
  }

  else if (state == RADIOLIB_ERR_RX_TIMEOUT)
  {
    // No packet received
  }

  else
  {
    Serial.print("LoRa Receive Error: ");
    Serial.println(state);
  }

  // Reconnect WiFi if disconnected
  if (WiFi.status() != WL_CONNECTED)
  {
    connectWiFi();
  }
}
