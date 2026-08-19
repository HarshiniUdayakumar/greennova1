# agents/vision_stress_agent.py


def vision_stress_agent(data):

    temperature = data["air_temperature"]
    moisture = data["soil_moisture"]
    humidity = data["humidity"]

    stress_score = 0

    # Temperature stress
    if temperature > 35:
        stress_score += 35

    elif temperature > 30:
        stress_score += 15

    # Soil moisture stress
    if moisture < 25:
        stress_score += 40

    elif moisture < 35:
        stress_score += 25

    # Humidity stress
    if humidity < 40:
        stress_score += 20

    # Keep score between 0 and 100
    stress_score = min(stress_score, 100)

    # Determine crop status
    if stress_score >= 70:
        status = "HIGH_STRESS"

    elif stress_score >= 40:
        status = "MODERATE_STRESS"

    else:
        status = "HEALTHY"

    # Prototype disease risk
    if stress_score >= 70:
        disease_risk = 35

    elif stress_score >= 40:
        disease_risk = 15

    else:
        disease_risk = 5

    return {

        "agent": "Vision & Stress Agent",

        "stress_score": stress_score,

        "crop_status": status,

        "disease_risk": disease_risk,

        "model": "Lightweight Stress Classifier",

        "message": (
            "Crop is experiencing significant stress."
            if stress_score >= 40
            else
            "Crop appears healthy."
        )
    }