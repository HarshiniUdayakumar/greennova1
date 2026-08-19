# digital_twin.py

farm_state = {
    "farm_id": "FARM_001",

    "crop": "Tomato",

    "soil_moisture": 58.0,
    "soil_temperature": 27.0,
    "soil_ph": 6.5,

    "nitrogen": 42.0,
    "phosphorus": 31.0,
    "potassium": 38.0,

    "air_temperature": 29.0,
    "humidity": 68.0,
    "rainfall": 0.0,
    "wind_speed": 8.0,

    "crop_stress": 12.0,
    "disease_risk": 5.0,

    "water_available": 5000.0,

    "pump_status": "OFF"
}


def get_farm_state():
    return farm_state.copy()


def update_farm_state(data):

    for key, value in data.items():

        if key in farm_state:
            farm_state[key] = value

    return farm_state.copy()