import pandas as pd
import joblib
import os

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score


# ==========================================
# 1. LOAD DATASET
# ==========================================

DATA_PATH = "C:/Users/haris/OneDrive/Desktop/Unsaid/GDG Report/Custom_Crops_yield_Historical_Dataset.csv"
df = pd.read_csv(DATA_PATH)

print("Dataset loaded")
print("Shape:", df.shape)


# ==========================================
# 2. SELECT FEATURES
# ==========================================

features = [
    "Crop",
    "Temperature_C",
    "Humidity_%",
    "pH",
    "Rainfall_mm",
    "Wind_Speed_m_s",
    "Solar_Radiation_MJ_m2_day",
    "N_req_kg_per_ha",
    "P_req_kg_per_ha",
    "K_req_kg_per_ha"
]


# ==========================================
# 3. CREATE IRRIGATION RISK
# ==========================================

def calculate_risk(row):

    score = 0

    # Low rainfall → higher irrigation need
    if row["Rainfall_mm"] < 500:
        score += 3
    elif row["Rainfall_mm"] < 1000:
        score += 1

    # High temperature
    if row["Temperature_C"] > 32:
        score += 2
    elif row["Temperature_C"] > 28:
        score += 1

    # Low humidity
    if row["Humidity_%"] < 40:
        score += 2
    elif row["Humidity_%"] < 60:
        score += 1

    # High solar radiation
    if row["Solar_Radiation_MJ_m2_day"] > 22:
        score += 1

    # Class
    if score >= 5:
        return "HIGH"

    elif score >= 3:
        return "MEDIUM"

    else:
        return "LOW"


df["irrigation_risk"] = df.apply(
    calculate_risk,
    axis=1
)


# ==========================================
# 4. ENCODE CROP
# ==========================================

crop_encoder = LabelEncoder()

df["Crop_encoded"] = crop_encoder.fit_transform(
    df["Crop"]
)


features_encoded = [
    "Crop_encoded",
    "Temperature_C",
    "Humidity_%",
    "pH",
    "Rainfall_mm",
    "Wind_Speed_m_s",
    "Solar_Radiation_MJ_m2_day",
    "N_req_kg_per_ha",
    "P_req_kg_per_ha",
    "K_req_kg_per_ha"
]


X = df[features_encoded]

y = df["irrigation_risk"]


# ==========================================
# 5. TRAIN / TEST SPLIT
# ==========================================

X_train, X_test, y_train, y_test = train_test_split(

    X,
    y,

    test_size=0.2,

    random_state=42,

    stratify=y
)


# ==========================================
# 6. TRAIN MODEL
# ==========================================

model = RandomForestClassifier(

    n_estimators=200,

    random_state=42,

    class_weight="balanced"
)


print("\nTraining model...")

model.fit(
    X_train,
    y_train
)


# ==========================================
# 7. EVALUATE
# ==========================================

predictions = model.predict(X_test)

accuracy = accuracy_score(
    y_test,
    predictions
)

print("\nModel Accuracy:")
print(f"{accuracy * 100:.2f}%")


# ==========================================
# 8. SAVE MODEL
# ==========================================

os.makedirs(
    "../models",
    exist_ok=True
)


model_package = {

    "model": model,

    "crop_encoder": crop_encoder,

    "features": features_encoded
}


joblib.dump(

    model_package,

    "../models/soil_weather_model.pkl"

)


print("\n================================")
print("MODEL SAVED SUCCESSFULLY")
print("================================")

print(
    "../models/soil_weather_model.pkl"
)