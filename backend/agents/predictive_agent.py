# agents/predictive_agent.py


def predictive_agent(sensor_data, soil_result, vision_result):

    moisture = sensor_data["soil_moisture"]
    temperature = sensor_data["air_temperature"]
    humidity = sensor_data["humidity"]

    stress = vision_result["stress_score"]


    # -----------------------------------------
    # WATER REQUIREMENT
    # -----------------------------------------

    base_water = 600

    moisture_factor = max(0, 50 - moisture)

    temperature_factor = max(0, temperature - 28) * 15

    stress_factor = stress * 2


    water_required = (
        base_water
        + (moisture_factor * 5)
        + temperature_factor
        + stress_factor
    )


    water_required = round(water_required, 2)


    # -----------------------------------------
    # YIELD PREDICTION
    # -----------------------------------------

    baseline_yield = 4.5

    yield_penalty = stress * 0.01

    temperature_penalty = max(
        0,
        temperature - 32
    ) * 0.05


    predicted_yield = (
        baseline_yield
        - yield_penalty
        - temperature_penalty
    )


    predicted_yield = max(
        predicted_yield,
        1.0
    )


    predicted_yield = round(
        predicted_yield,
        2
    )


    # -----------------------------------------
    # WATER SAVING
    # -----------------------------------------

    traditional_water = 800

    water_saved = max(
        0,
        traditional_water - water_required
    )


    return {

        "agent": "Predictive Engine Agent",

        "water_required_liters": water_required,

        "traditional_water_liters": traditional_water,

        "water_saved_liters": round(
            water_saved,
            2
        ),

        "predicted_yield_tons_per_acre":
            predicted_yield,

        "expected_surplus_kg": round(
            predicted_yield * 20000,
            2
        ),

        "crop_stress":
            stress,

        "prediction_model":
            "Rule-based prototype"
    }