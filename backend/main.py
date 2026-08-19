# main.py
from relief import relief_agent
import asyncio
import json
import threading

import paho.mqtt.client as mqtt

from fastapi import (
    FastAPI,
    WebSocket,
    WebSocketDisconnect
)
from fastapi.staticfiles import StaticFiles

from fastapi.middleware.cors import CORSMiddleware

from digital_twin import (
    get_farm_state,
    update_farm_state
)

from telemetry import get_sensor_data

from orchestrator import run_agents

from metrics import (
    get_metrics,
    calculate_metrics
)

from agents.soil_weather_agent import soil_weather_agent
from agent2.vision_agent import router as agent2_router
from agent4.action_agent import router as agent4_router
from relief import ReliefAgent
from pydantic import BaseModel
from typing import Optional





# ============================================================
# MQTT CONFIGURATION
# ============================================================

MQTT_BROKER = "broker.hivemq.com"

MQTT_PORT = 1883

MQTT_TOPIC = "gdg/agriculture/FARM001/telemetry"


# ============================================================
# FASTAPI
# ============================================================

app = FastAPI(

    title="AgriTwin AI",

    description=(
        "Autonomous Multi-Agent "
        "Precision Agriculture Digital Twin"
    ),

    version="2.0"
)

app.include_router(agent2_router)
app.include_router(agent4_router)

class ReliefChatRequest(BaseModel):
    message: str
    language: Optional[str] = "English"

relief_agent = ReliefAgent()


@app.get("/relief/schemes")
def get_relief_schemes():
    return relief_agent.schemes

@app.post("/relief/chat")
def post_relief_chat(req: ReliefChatRequest):
    try:
        return relief_agent.chat(req.message, req.language)
    except Exception as e:
        print(f"Relief chat endpoint error: {e}")
        return relief_agent.get_fallback_response(relief_agent.match_schemes(req.message), req.language)
app.mount("/ui", StaticFiles(directory=".."), name="ui")


# ============================================================
# CORS
# ============================================================

app.add_middleware(

    CORSMiddleware,

    allow_origins=["*"],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"]
)


# ============================================================
# WEBSOCKET CLIENTS
# ============================================================

connected_clients = []


# ============================================================
# EVENT LOOP
# ============================================================

main_loop = None


# ============================================================
# WEBSOCKET
# ============================================================

@app.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket
):

    await websocket.accept()

    connected_clients.append(websocket)

    print()
    print("========================================")
    print("   FRONTEND WEBSOCKET CONNECTED")
    print("========================================")
    print(
        "Connected clients:",
        len(connected_clients)
    )

    try:

        while True:

            await websocket.receive_text()

    except WebSocketDisconnect:

        if websocket in connected_clients:

            connected_clients.remove(websocket)

        print(
            "Frontend WebSocket disconnected"
        )

    except Exception as e:

        print(
            "WebSocket error:",
            e
        )

        if websocket in connected_clients:

            connected_clients.remove(websocket)


# ============================================================
# BROADCAST TO FRONTEND
# ============================================================

async def broadcast_to_frontend(
    data: dict
):

    disconnected = []

    for websocket in connected_clients:

        try:

            await websocket.send_json(data)

        except Exception as e:

            print(
                "WebSocket send error:",
                e
            )

            disconnected.append(
                websocket
            )

    for websocket in disconnected:

        if websocket in connected_clients:

            connected_clients.remove(
                websocket
            )


# ============================================================
# MQTT MESSAGE PROCESSING
# ============================================================

def process_mqtt_message(
    payload
):

    global main_loop

    try:

        # ----------------------------------------------------
        # JSON
        # ----------------------------------------------------

        data = json.loads(
            payload
        )

        print()
        print("========================================")
        print("          IoT DATA RECEIVED")
        print("========================================")

        print(
            "Farm ID       :",
            data.get("farm_id")
        )

        print(
            "Crop          :",
            data.get("crop")
        )

        print(
            "Temperature   :",
            data.get("air_temperature"),
            "C"
        )

        print(
            "Humidity      :",
            data.get("humidity"),
            "%"
        )

        print(
            "Soil Moisture :",
            data.get("soil_moisture"),
            "%"
        )

        print(
            "Light         :",
            data.get("light_level"),
            "%"
        )

        print(
            "Soil pH       :",
            data.get("soil_ph")
        )

        print(
            "Pressure      :",
            data.get("pressure"),
            "hPa"
        )


        # ----------------------------------------------------
        # SOIL & WEATHER AGENT
        # ----------------------------------------------------

        print()
        print(
            "Running Soil & Weather Agent..."
        )

        try:

            result = soil_weather_agent(
                data
            )

        except Exception as e:

            print(
                "Agent error:",
                e
            )

            result = {

                "soil_status": "UNKNOWN",

                "irrigation_need": "UNKNOWN",

                "temperature_risk": "UNKNOWN",

                "ph_status": "UNKNOWN",

                "overall_risk": "UNKNOWN",

                "warnings": [
                    "Agent processing failed"
                ]
            }


        # ----------------------------------------------------
        # DISPLAY AGENT
        # ----------------------------------------------------

        print()
        print("========================================")
        print("       SOIL & WEATHER AGENT")
        print("========================================")

        print(
            "Soil Status     :",
            result.get("soil_status")
        )

        print(
            "Irrigation Need :",
            result.get("irrigation_need")
        )

        print(
            "Temperature Risk:",
            result.get("temperature_risk")
        )

        print(
            "pH Status       :",
            result.get("ph_status")
        )

        print(
            "Overall Risk    :",
            result.get("overall_risk")
        )

        print(
            "Warnings        :",
            result.get("warnings")
        )

        print("========================================")


        # ----------------------------------------------------
        # DATA FOR FRONTEND
        # ----------------------------------------------------

        frontend_data = {

            "type":
                "farm_update",

            "sensor_data":
                data,

            "agent":
                result
        }


        # ----------------------------------------------------
        # SEND TO FRONTEND
        # ----------------------------------------------------

        if (
            main_loop is not None
            and main_loop.is_running()
        ):

            asyncio.run_coroutine_threadsafe(

                broadcast_to_frontend(
                    frontend_data
                ),

                main_loop
            )

            print(
                "✅ Data sent to frontend"
            )

        else:

            print(
                "⚠️ FastAPI event loop not available"
            )


    except json.JSONDecodeError:

        print(
            "❌ Invalid JSON received from MQTT"
        )

    except Exception as e:

        print(
            "❌ MQTT processing error:",
            e
        )


# ============================================================
# MQTT CALLBACK
# ============================================================

def mqtt_on_connect(
    client,
    userdata,
    flags,
    reason_code,
    properties=None
):

    print()
    print("========================================")
    print("        MQTT BROKER CONNECTED")
    print("========================================")

    print(
        "Broker :",
        MQTT_BROKER
    )

    print(
        "Topic  :",
        MQTT_TOPIC
    )

    print(
        "Reason :",
        reason_code
    )

    if reason_code == 0:

        client.subscribe(
            MQTT_TOPIC
        )

        print(
            "✅ MQTT subscription successful"
        )

        print(
            "Waiting for IoT sensor data..."
        )

    else:

        print(
            "❌ MQTT connection failed"
        )


# ============================================================
# MQTT MESSAGE CALLBACK
# ============================================================

def mqtt_on_message(
    client,
    userdata,
    msg
):

    payload = msg.payload.decode(
        "utf-8"
    )

    process_mqtt_message(
        payload
    )


# ============================================================
# START MQTT
# ============================================================

def start_mqtt():

    print()
    print("========================================")
    print("       STARTING MQTT CLIENT")
    print("========================================")

    print(
        "Broker:",
        MQTT_BROKER
    )

    print(
        "Port:",
        MQTT_PORT
    )

    print(
        "Topic:",
        MQTT_TOPIC
    )


    client = mqtt.Client(
        mqtt.CallbackAPIVersion.VERSION2,
        client_id="GDG-FARM001-FASTAPI"
    )


    client.on_connect = (
        mqtt_on_connect
    )

    client.on_message = (
        mqtt_on_message
    )


    try:

        client.connect(
            MQTT_BROKER,
            MQTT_PORT,
            60
        )

        print(
            "✅ MQTT client connected"
        )

        client.loop_forever()

    except Exception as e:

        print(
            "❌ MQTT error:",
            e
        )


# ============================================================
# STARTUP
# ============================================================

@app.on_event("startup")
async def startup_event():

    global main_loop

    main_loop = asyncio.get_running_loop()

    print()
    print("========================================")
    print("        AGRITWIN AI STARTING")
    print("========================================")

    mqtt_thread = threading.Thread(
        target=start_mqtt,
        daemon=True
    )

    mqtt_thread.start()

    print(
        "✅ MQTT background thread started"
    )


# ============================================================
# HOME
# ============================================================

@app.get("/")
def home():

    return {

        "project":
            "AgriTwin AI",

        "message":
            "Autonomous Agriculture Digital Twin is running 🌱",

        "status":
            "online",

        "websocket":
            "/ws",

        "mqtt":
            MQTT_TOPIC
    }


# ============================================================
# FARM
# ============================================================

@app.get("/farm")
def get_farm():

    return {

        "success":
            True,

        "farm":
            get_farm_state()
    }


# ============================================================
# TELEMETRY
# ============================================================

@app.get("/telemetry")
def telemetry():

    return {

        "success":
            True,

        "telemetry":
            get_sensor_data()
    }


# ============================================================
# UPDATE FARM
# ============================================================

@app.post("/farm/update")
def update_farm(
    data: dict
):

    updated = update_farm_state(
        data
    )

    return {

        "success":
            True,

        "message":
            "Digital Twin updated",

        "farm":
            updated
    }


# ============================================================
# RUN AGENTS
# ============================================================

@app.post("/agents/run")
def execute_agents():

    result = run_agents()


    prediction = result[
        "agents"
    ][
        "predictive_engine"
    ]


    action = result[
        "agents"
    ][
        "action_actuator"
    ]


    impact = calculate_metrics(

        prediction,

        action
    )


    return {

        "success":
            True,

        "result":
            result,

        "impact_metrics":
            impact
    }


# ============================================================
# METRICS
# ============================================================

@app.get("/metrics")
def metrics():

    return {

        "success":
            True,

        "metrics":
            get_metrics()
    }


# ============================================================
# HEALTH
# ============================================================

@app.get("/health")
def health():

    return {

        "status":
            "healthy",

        "mqtt":
            "running",

        "websocket_clients":
            len(connected_clients)
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=True
    )