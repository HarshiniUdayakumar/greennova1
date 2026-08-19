# agents/action_actuator_agent.py

from digital_twin import update_farm_state


def action_actuator_agent(
    sensor_data,
    soil_result,
    vision_result,
    prediction_result
):

    moisture = sensor_data["soil_moisture"]

    rainfall = sensor_data["rainfall"]

    water_available = sensor_data.get(
        "water_available",
        5000
    )


    water_required = prediction_result[
        "water_required_liters"
    ]


    # -----------------------------------------
    # DECISION
    # -----------------------------------------

    if rainfall > 5:

        action = "WAIT"

        reason = (
            "Rainfall detected. "
            "Irrigation postponed."
        )

        pump_status = "OFF"

        actual_water = 0


    elif moisture >= 50:

        action = "NO_IRRIGATION"

        reason = (
            "Soil moisture is already optimal."
        )

        pump_status = "OFF"

        actual_water = 0


    elif water_available < water_required:

        action = "LIMITED_IRRIGATION"

        reason = (
            "Available water is insufficient."
        )

        pump_status = "ON"

        actual_water = water_available


    else:

        action = "IRRIGATE"

        reason = (
            "Soil moisture is low "
            "and irrigation is required."
        )

        pump_status = "ON"

        actual_water = water_required


    # -----------------------------------------
    # UPDATE DIGITAL TWIN
    # -----------------------------------------

    if actual_water > 0:

        # Simulate increase in soil moisture

        moisture_increase = (
            actual_water / 30
        )

        new_moisture = min(
            100,
            moisture + moisture_increase
        )

        new_water_level = max(
            0,
            water_available - actual_water
        )

    else:

        new_moisture = moisture

        new_water_level = water_available


    update_farm_state({

        "soil_moisture":
            round(new_moisture, 2),

        "water_available":
            round(new_water_level, 2),

        "pump_status":
            pump_status
    })


    return {

        "agent": "Action & Actuator Agent",

        "action": action,

        "reason": reason,

        "pump_status": pump_status,

        "water_used_liters":
            round(actual_water, 2),

        "soil_moisture_after":
            round(new_moisture, 2)
    }