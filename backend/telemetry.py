# telemetry.py

from digital_twin import get_farm_state


def get_sensor_data():

    farm = get_farm_state()

    return {
        "soil_moisture": farm["soil_moisture"],
        "soil_temperature": farm["soil_temperature"],
        "soil_ph": farm["soil_ph"],

        "nitrogen": farm["nitrogen"],
        "phosphorus": farm["phosphorus"],
        "potassium": farm["potassium"],

        "air_temperature": farm["air_temperature"],
        "humidity": farm["humidity"],
        "rainfall": farm["rainfall"],
        "wind_speed": farm["wind_speed"]
    }