from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from PIL import Image
import tensorflow as tf
import numpy as np
import json
import io
from pathlib import Path

# ============================================================
# CONFIG
# ============================================================

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "AgriLoop_Agent2_MobileNetV2_fixed.keras"
CLASSES_PATH = BASE_DIR / "models" / "AgriLoop_Agent2_classes.json"

IMG_SIZE = (224, 224)


# ============================================================
# CLASS DEFINITIONS
# ============================================================

CROP_CLASSES = {
    "tomato": [
        "Tomato___Early_blight",
        "Tomato___Late_blight",
        "Tomato___healthy"
    ],

    "corn": [
        "Corn_(maize)___Common_rust_",
        "Corn_(maize)___Northern_Leaf_Blight",
        "Corn_(maize)___healthy"
    ],

    "maize": [
        "Corn_(maize)___Common_rust_",
        "Corn_(maize)___Northern_Leaf_Blight",
        "Corn_(maize)___healthy"
    ],

    "apple": [
        "Apple___Apple_scab",
        "Apple___Black_rot",
        "Apple___healthy"
    ]
}


# ============================================================
# LOAD MODEL
# ============================================================

print("\n========================================")
print("Loading Agent 2 MobileNetV2 model...")
print("========================================")

if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"Model not found: {MODEL_PATH}"
    )

if not CLASSES_PATH.exists():
    raise FileNotFoundError(
        f"Classes file not found: {CLASSES_PATH}"
    )


model = tf.keras.models.load_model(
    MODEL_PATH,
    compile=False
)


with open(CLASSES_PATH, "r") as f:
    classes = json.load(f)


print("✅ Agent 2 model loaded")
print("Number of classes:", len(classes))

for index, class_name in enumerate(classes):
    print(f"{index} -> {class_name}")


# ============================================================
# API ROUTER
# ============================================================

router = APIRouter(prefix="/agent2", tags=["Agent 2"])


# ============================================================
# IMAGE PREPROCESSING
# ============================================================

def preprocess_image(image_bytes):

    try:

        image = Image.open(
            io.BytesIO(image_bytes)
        ).convert("RGB")

    except Exception as e:

        raise HTTPException(
            status_code=400,
            detail=f"Invalid image file: {str(e)}"
        )


    print("\nIMAGE")
    print("========================")
    print("Original size:", image.size)
    print("Format:", image.format)


    # Resize exactly like training
    image = image.resize(
        IMG_SIZE,
        Image.Resampling.BILINEAR
    )


    # IMPORTANT
    # ---------------------------------------------------------
    # DO NOT call mobilenet_v2.preprocess_input() here.
    #
    # The trained model already contains:
    #
    # preprocess_input(x)
    #
    # inside its architecture.
    #
    # Therefore we send raw RGB [0,255] values.
    # ---------------------------------------------------------

    image_array = np.asarray(
        image,
        dtype=np.float32
    )


    image_array = np.expand_dims(
        image_array,
        axis=0
    )


    print("Model input shape:", image_array.shape)
    print(
        "Pixel range:",
        float(image_array.min()),
        "to",
        float(image_array.max())
    )


    return image_array


# ============================================================
# PREDICTION
# ============================================================

def predict_crop(image_bytes, crop_type):

    image = preprocess_image(
        image_bytes
    )


    # ---------------------------------------------------------
    # MODEL PREDICTION
    # ---------------------------------------------------------

    predictions = model.predict(
        image,
        verbose=0
    )[0]


    # Make sure probabilities are valid
    predictions = np.asarray(
        predictions,
        dtype=np.float32
    )


    # ---------------------------------------------------------
    # CROP VALIDATION
    # ---------------------------------------------------------

    crop = crop_type.lower().strip()


    if crop not in CROP_CLASSES:

        raise HTTPException(
            status_code=400,
            detail=(
                "Unsupported crop type. "
                "Use tomato, corn, maize, or apple."
            )
        )


    allowed_classes = CROP_CLASSES[crop]


    # ---------------------------------------------------------
    # FIND VALID CLASS INDEXES
    # ---------------------------------------------------------

    allowed_indexes = [
        i
        for i, class_name in enumerate(classes)
        if class_name in allowed_classes
    ]


    if not allowed_indexes:

        raise HTTPException(
            status_code=500,
            detail=f"No model classes found for crop: {crop}"
        )


    # ---------------------------------------------------------
    # PRINT ALL MODEL PROBABILITIES
    # ---------------------------------------------------------

    print("\nMODEL PREDICTIONS")
    print("========================")

    for i, probability in enumerate(predictions):

        print(
            f"{i:2d} "
            f"{classes[i]:45s} "
            f"{float(probability):.6f}"
        )


    # ---------------------------------------------------------
    # CROP-SPECIFIC PREDICTION
    # ---------------------------------------------------------

    best_index = max(
        allowed_indexes,
        key=lambda i: float(predictions[i])
    )


    predicted_class = classes[best_index]

    raw_confidence = float(
        predictions[best_index]
    )


    # ---------------------------------------------------------
    # IMPORTANT:
    # Normalize confidence among the selected crop's classes.
    #
    # Example:
    #
    # Tomato:
    # Early = 0.01
    # Late  = 0.40
    # Healthy = 0.001
    #
    # Crop-specific confidence becomes:
    #
    # 0.40 / (0.01 + 0.40 + 0.001)
    #
    # This is more meaningful after crop filtering.
    # ---------------------------------------------------------

    crop_probability_sum = sum(
        float(predictions[i])
        for i in allowed_indexes
    )


    if crop_probability_sum > 0:

        confidence = (
            raw_confidence /
            crop_probability_sum
        )

    else:

        confidence = raw_confidence


    print("\nCROP-SPECIFIC PREDICTION")
    print("========================")
    print("Crop:", crop)
    print("Predicted:", predicted_class)
    print("Raw confidence:", raw_confidence)
    print("Crop confidence:", confidence)


    return (
        predicted_class,
        confidence,
        raw_confidence,
        predictions
    )


# ============================================================
# AGENT 2 ENDPOINT
# ============================================================

@router.post("/analyze")
async def analyze_crop(

    image: UploadFile = File(...),

    crop_type: str = Form(...),

    temperature: float = Form(...),

    humidity: float = Form(...),

    soil_moisture: float = Form(...),

    rainfall_probability: float = Form(...)

):

    # --------------------------------------------------------
    # VALIDATE IMAGE
    # --------------------------------------------------------

    if not image.content_type:

        raise HTTPException(
            status_code=400,
            detail="Image content type is missing."
        )


    if not image.content_type.startswith("image/"):

        raise HTTPException(
            status_code=400,
            detail="Uploaded file must be an image."
        )


    # --------------------------------------------------------
    # READ IMAGE
    # --------------------------------------------------------

    image_bytes = await image.read()


    if len(image_bytes) == 0:

        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty."
        )


    # --------------------------------------------------------
    # RUN MODEL
    # --------------------------------------------------------

    (
        predicted_class,
        confidence,
        raw_confidence,
        predictions

    ) = predict_crop(
        image_bytes,
        crop_type
    )


    # --------------------------------------------------------
    # DETERMINE HEALTH
    # --------------------------------------------------------

    if "healthy" in predicted_class.lower():

        crop_health = "HEALTHY"

        stress_type = "NONE"

        severity = "LOW"

        disease_risk = 0.0

        nutrient_risk = 0.0


    else:

        crop_health = "STRESSED"

        stress_type = (
            predicted_class
            .split("___")[-1]
            .rstrip("_")
        )


        disease_risk = round(
            confidence,
            3
        )


        # ----------------------------------------------------
        # SEVERITY
        # ----------------------------------------------------

        if confidence >= 0.85:

            severity = "HIGH"

        elif confidence >= 0.60:

            severity = "MEDIUM"

        else:

            severity = "LOW"


        nutrient_risk = 0.0


    # --------------------------------------------------------
    # RECOMMENDATION
    # --------------------------------------------------------

    recommendation = generate_recommendation(

        crop_health,

        stress_type,

        severity,

        soil_moisture,

        rainfall_probability

    )


    # --------------------------------------------------------
    # RESULT
    # --------------------------------------------------------

    result = {

        "agent": "Agent 2",

        "status": "completed",

        "input_context": {

            "crop_type": crop_type,

            "temperature": temperature,

            "humidity": humidity,

            "soil_moisture": soil_moisture,

            "rainfall_probability": rainfall_probability

        },

        "crop_health": crop_health,

        "stress_type": stress_type,

        "severity": severity,

        "disease_risk": disease_risk,

        "nutrient_risk": nutrient_risk,

        "confidence": round(
            confidence,
            3
        ),

        "raw_model_confidence": round(
            raw_confidence,
            3
        ),

        "predicted_condition": predicted_class,

        "recommendation": recommendation

    }

    # --------------------------------------------------------
    # RUN PREDICTIVE AGENT (AGENT 3)
    # --------------------------------------------------------
    try:
        from agents.soil_weather_agent import soil_weather_agent
        from agents.predictive_agent import predictive_agent

        sensor_data = {
            "crop": crop_type,
            "air_temperature": temperature,
            "humidity": humidity,
            "soil_moisture": soil_moisture,
            "rainfall": rainfall_probability,
            "soil_ph": 6.5,
            "soil_temperature": temperature,
            "wind_speed": 10.0,
            "nitrogen": 50,
            "phosphorus": 50,
            "potassium": 50
        }

        soil_res = soil_weather_agent(sensor_data)
        
        stress_score = 0.0 if crop_health == "HEALTHY" else float(confidence * 100)
        vision_res = {
            "stress_score": stress_score,
            "crop_status": crop_health,
            "disease_risk": disease_risk * 100
        }
        
        prediction_res = predictive_agent(sensor_data, soil_res, vision_res)
        result["prediction"] = prediction_res
        result["expected_surplus_kg"] = prediction_res.get("expected_surplus_kg", 100000.0)
    except Exception as e:
        print("Error running Agent 3 in Agent 2 analyze:", e)
        result["prediction"] = {
            "expected_surplus_kg": 100000.0,
            "predicted_yield_tons_per_acre": 4.5
        }
        result["expected_surplus_kg"] = 100000.0


    # --------------------------------------------------------
    # TERMINAL OUTPUT
    # --------------------------------------------------------

    print("\n========================================")
    print("       AGENT 2 - VISION RESULT")
    print("========================================")

    print("Crop Type       :", crop_type)

    print("Crop Health     :", crop_health)

    print("Condition       :", predicted_class)

    print("Stress Type     :", stress_type)

    print("Severity        :", severity)

    print("Disease Risk    :", disease_risk)

    print("Confidence      :", round(confidence, 3))

    print(
        "Raw Confidence  :",
        round(raw_confidence, 3)
    )

    print(
        "Recommendation  :",
        recommendation
    )

    print("========================================\n")


    return result


# ============================================================
# RECOMMENDATION
# ============================================================

def generate_recommendation(

    crop_health,

    stress_type,

    severity,

    soil_moisture,

    rainfall_probability

):

    if crop_health == "HEALTHY":

        if (
            soil_moisture < 25
            and rainfall_probability < 30
        ):

            return (
                "Crop appears healthy, but soil moisture "
                "is low. Consider irrigation."
            )


        return (
            "Crop appears healthy. "
            "Continue monitoring."
        )


    if severity == "HIGH":

        return (
            f"High crop stress detected "
            f"({stress_type}). "
            f"Prioritize field inspection and intervention."
        )


    if severity == "MEDIUM":

        return (
            f"Moderate crop stress detected "
            f"({stress_type}). "
            f"Increase monitoring and consider corrective action."
        )


    return (
        f"Early crop stress detected "
        f"({stress_type}). "
        f"Continue monitoring."
    )
