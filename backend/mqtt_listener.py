import json
import paho.mqtt.client as mqtt

from agents.soil_weather_agent import soil_weather_agent


# ============================================================
# MQTT CONFIGURATION
# ============================================================

BROKER = "broker.hivemq.com"
PORT = 1883

TOPIC = "gdg/agriculture/FARM001/telemetry"


# ============================================================
# MQTT CONNECT CALLBACK
# ============================================================

def on_connect(client, userdata, flags, reason_code, properties=None):

    print()
    print("========================================")
    print("        MQTT BROKER CONNECTION")
    print("========================================")

    if reason_code == 0:

        print("Status : CONNECTED")
        print("Broker :", BROKER)
        print("Port   :", PORT)
        print("Topic  :", TOPIC)

        # Subscribe to farm telemetry
        client.subscribe(TOPIC)

        print()
        print("Waiting for IoT sensor data...")
        print()

    else:

        print("MQTT connection failed")
        print("Reason code:", reason_code)


# ============================================================
# MQTT MESSAGE CALLBACK
# ============================================================

def on_message(client, userdata, msg):

    print()
    print("========================================")
    print("          IoT DATA RECEIVED")
    print("========================================")

    print("Topic :", msg.topic)

    try:

        # ====================================================
        # DECODE MQTT PAYLOAD
        # ====================================================

        payload = msg.payload.decode("utf-8")

        print()
        print("Raw MQTT Payload:")
        print(payload)


        # ====================================================
        # JSON → PYTHON DICTIONARY
        # ====================================================

        data = json.loads(payload)


        # ====================================================
        # DISPLAY SENSOR DATA
        # ====================================================

        print()
        print("Sensor Data")
        print("----------------------------------------")

        print(
            "Farm ID        :",
            data.get("farm_id")
        )

        print(
            "Crop           :",
            data.get("crop")
        )

        print(
            "Soil Moisture  :",
            data.get("soil_moisture"),
            "%"
        )

        print(
            "Air Temperature:",
            data.get("air_temperature"),
            "C"
        )

        print(
            "Humidity       :",
            data.get("humidity"),
            "%"
        )

        print(
            "Light Level    :",
            data.get("light_level"),
            "%"
        )

        print(
            "Soil pH        :",
            data.get("soil_ph")
        )

        print(
            "Pressure       :",
            data.get("pressure"),
            "hPa"
        )

        print(
            "BMP180 Temp    :",
            data.get("bmp_temperature"),
            "C"
        )

        print("----------------------------------------")


        # ====================================================
        # SEND DATA TO SOIL & WEATHER AGENT
        # ====================================================

        print()
        print("Running Soil & Weather Agent...")

        result = soil_weather_agent(data)


        # ====================================================
        # DISPLAY AGENT DECISION
        # ====================================================

        print()
        print("========================================")
        print("       SOIL & WEATHER AGENT")
        print("========================================")

        print(
            "Soil Status      :",
            result.get("soil_status")
        )

        print(
            "Irrigation Need  :",
            result.get("irrigation_need")
        )

        print(
            "Temperature Risk :",
            result.get("temperature_risk")
        )

        print(
            "Rainfall Status  :",
            result.get("rainfall_status")
        )

        print(
            "pH Status        :",
            result.get("ph_status")
        )

        print(
            "Overall Risk     :",
            result.get("overall_risk")
        )

        print(
            "Warnings         :",
            result.get("warnings")
        )

        print("========================================")
        print()


    # ========================================================
    # INVALID JSON
    # ========================================================

    except json.JSONDecodeError:

        print()
        print(
            "ERROR: Received payload is not valid JSON"
        )
        print()


    # ========================================================
    # OTHER PROCESSING ERROR
    # ========================================================

    except Exception as e:

        print()
        print("ERROR WHILE PROCESSING IoT DATA")
        print("----------------------------------------")
        print("Error:", e)
        print()


# ============================================================
# CREATE MQTT CLIENT
# ============================================================

client = mqtt.Client(
    mqtt.CallbackAPIVersion.VERSION2,
    client_id="GDG-FARM001-BACKEND"
)


# ============================================================
# CALLBACKS
# ============================================================

client.on_connect = on_connect
client.on_message = on_message


# ============================================================
# CONNECT TO MQTT BROKER
# ============================================================

print()
print("========================================")
print("       AGRICULTURE MQTT LISTENER")
print("========================================")

print()
print("Connecting to MQTT broker...")
print(
    f"{BROKER}:{PORT}"
)


try:

    client.connect(
        BROKER,
        PORT,
        60
    )

except Exception as e:

    print()
    print("MQTT CONNECTION ERROR")
    print("----------------------------------------")
    print(e)
    print()

    raise SystemExit(1)


# ============================================================
# START MQTT LOOP
# ============================================================

print()
print("MQTT listener started...")
print("Waiting for Cirkit IoT data...")
print()


client.loop_forever()