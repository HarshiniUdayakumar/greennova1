# agents/soil_weather_agent.py

import os
import joblib
import pandas as pd


# =========================================================
# LOAD TRAINED MODEL
# =========================================================

MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    "..",
    "models",
    "soil_weather_model.pkl"
)

MODEL_PATH = os.path.abspath(MODEL_PATH)


try:

    model_package = joblib.load(MODEL_PATH)

    model = model_package["model"]

    crop_encoder = model_package["crop_encoder"]

    print("✅ Soil & Weather ML model loaded successfully")

except Exception as e:

    model = None
    crop_encoder = None

    print("❌ Failed to load Soil & Weather model")
    print("Error:", e)


# =========================================================
# SOIL & WEATHER AGENT
# =========================================================

def soil_weather_agent(data):

    # -----------------------------------------------------
    # LIVE DIGITAL TWIN DATA
    # -----------------------------------------------------

    moisture = data.get(
        "soil_moisture",
        50
    )

    temperature = data.get(
        "air_temperature",
        28
    )

    humidity = data.get(
        "humidity",
        60
    )

    rainfall = data.get(
        "rainfall",
        0
    )

    ph = data.get(
        "soil_ph",
        6.5
    )

    wind_speed = data.get(
        "wind_speed",
        5
    )

    # -----------------------------------------------------
    # EXTRA FEATURES REQUIRED BY TRAINED MODEL
    # -----------------------------------------------------

    solar_radiation = data.get(
        "solar_radiation",
        18
    )

    nitrogen = data.get(
        "nitrogen",
        40
    )

    phosphorus = data.get(
        "phosphorus",
        30
    )

    potassium = data.get(
        "potassium",
        35
    )

    crop = data.get(
        "crop",
        "Tomato"
    )


    # =====================================================
    # BASIC ENVIRONMENT ANALYSIS
    # =====================================================

    warnings = []


    # -----------------------------------------------------
    # SOIL MOISTURE
    # -----------------------------------------------------

    if moisture < 30:

        soil_status = "DRY"

        moisture_risk = "HIGH"

        warnings.append(
            "Low soil moisture"
        )

    elif moisture < 50:

        soil_status = "MODERATELY_DRY"

        moisture_risk = "MEDIUM"

    else:

        soil_status = "OPTIMAL"

        moisture_risk = "LOW"


    # -----------------------------------------------------
    # TEMPERATURE
    # -----------------------------------------------------

    if temperature > 35:

        temperature_risk = "HIGH"

        warnings.append(
            "High temperature"
        )

    elif temperature > 30:

        temperature_risk = "MEDIUM"

    else:

        temperature_risk = "LOW"


    # -----------------------------------------------------
    # HUMIDITY
    # -----------------------------------------------------

    if humidity < 40:

        humidity_risk = "HIGH"

        warnings.append(
            "Low humidity"
        )

    elif humidity < 60:

        humidity_risk = "MEDIUM"

    else:

        humidity_risk = "LOW"


    # -----------------------------------------------------
    # RAINFALL
    # -----------------------------------------------------

    if rainfall > 5:

        rainfall_status = "RAIN_EXPECTED"

    else:

        rainfall_status = "NO_SIGNIFICANT_RAIN"


    # -----------------------------------------------------
    # SOIL PH
    # -----------------------------------------------------

    if 6.0 <= ph <= 7.5:

        ph_status = "OPTIMAL"

    else:

        ph_status = "NEEDS_ATTENTION"

        warnings.append(
            "Soil pH outside optimal range"
        )


    # =====================================================
    # ML PREDICTION
    # =====================================================

    ml_prediction = "UNKNOWN"

    ml_confidence = 0


    if model is not None:

        try:

            # ---------------------------------------------
            # Encode crop
            # ---------------------------------------------

            try:

                crop_encoded = crop_encoder.transform(
                    [crop]
                )[0]

            except ValueError:

                # Unknown crop → use first known class
                crop_encoded = 0


            # ---------------------------------------------
            # IMPORTANT:
            # Column names/order must match training
            # ---------------------------------------------

            model_input = pd.DataFrame([{

                "Crop_encoded":
                    crop_encoded,

                "Temperature_C":
                    temperature,

                "Humidity_%":
                    humidity,

                "pH":
                    ph,

                "Rainfall_mm":
                    rainfall,

                "Wind_Speed_m_s":
                    wind_speed,

                "Solar_Radiation_MJ_m2_day":
                    solar_radiation,

                "N_req_kg_per_ha":
                    nitrogen,

                "P_req_kg_per_ha":
                    phosphorus,

                "K_req_kg_per_ha":
                    potassium

            }])


            # ---------------------------------------------
            # Prediction
            # ---------------------------------------------

            prediction = model.predict(
                model_input
            )[0]

            ml_prediction = str(
                prediction
            )


            # ---------------------------------------------
            # Confidence
            # ---------------------------------------------

            if hasattr(
                model,
                "predict_proba"
            ):

                probabilities = (
                    model.predict_proba(
                        model_input
                    )[0]
                )

                ml_confidence = round(
                    float(
                        max(probabilities)
                    ) * 100,
                    2
                )


        except Exception as e:

            print(
                "⚠️ ML prediction failed:",
                e
            )

            ml_prediction = "UNKNOWN"


    # =====================================================
    # COMBINE ML + LIVE DIGITAL TWIN
    # =====================================================

    # We give priority to real-time soil moisture
    # because the trained Kaggle dataset does not contain
    # direct soil-moisture measurements.

    if moisture < 30:

        irrigation_need = "HIGH"

    elif moisture < 50:

        irrigation_need = "MEDIUM"

    else:

        irrigation_need = "LOW"


    # Rain can override irrigation requirement

    if rainfall > 5:

        irrigation_need = "LOW"

        warnings.append(
            "Rainfall detected - irrigation may be postponed"
        )


    # =====================================================
    # OVERALL RISK
    # =====================================================

    risk_score = 0


    if moisture_risk == "HIGH":
        risk_score += 3

    elif moisture_risk == "MEDIUM":
        risk_score += 1


    if temperature_risk == "HIGH":
        risk_score += 2

    elif temperature_risk == "MEDIUM":
        risk_score += 1


    if humidity_risk == "HIGH":
        risk_score += 2

    elif humidity_risk == "MEDIUM":
        risk_score += 1


    if ph_status == "NEEDS_ATTENTION":
        risk_score += 2


    if rainfall > 5:
        risk_score -= 2


    # Keep score positive

    risk_score = max(
        risk_score,
        0
    )


    if risk_score >= 5:

        overall_risk = "HIGH"

    elif risk_score >= 3:

        overall_risk = "MEDIUM"

    else:

        overall_risk = "LOW"


    # =====================================================
    # AGENT OUTPUT
    # =====================================================

    return {

        "agent":
            "Soil & Weather Agent",

        "model":
            "Random Forest",

        "model_status":
            "TRAINED",

        "soil_status":
            soil_status,

        "moisture_risk":
            moisture_risk,

        "temperature_risk":
            temperature_risk,

        "humidity_risk":
            humidity_risk,

        "rainfall_status":
            rainfall_status,

        "ph_status":
            ph_status,

        "irrigation_need":
            irrigation_need,

        "ml_prediction":
            ml_prediction,

        "ml_confidence":
            ml_confidence,

        "overall_risk":
            overall_risk,

        "risk_score":
            risk_score,

        "warnings":
            warnings
    }