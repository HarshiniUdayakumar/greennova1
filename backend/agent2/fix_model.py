import zipfile
import json
import os
import shutil

MODEL = "models/AgriLoop_Agent2_MobileNetV2.keras"
FIXED = "models/AgriLoop_Agent2_MobileNetV2_fixed.keras"

print("Reading model...")

with zipfile.ZipFile(MODEL, "r") as zin:
    config = json.loads(zin.read("config.json"))

    def remove_quantization(obj):
        if isinstance(obj, dict):
            obj.pop("quantization_config", None)

            for value in obj.values():
                remove_quantization(value)

        elif isinstance(obj, list):
            for item in obj:
                remove_quantization(item)

    remove_quantization(config)

    with zipfile.ZipFile(FIXED, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():

            if item.filename == "config.json":
                zout.writestr(
                    "config.json",
                    json.dumps(config)
                )
            else:
                zout.writestr(
                    item,
                    zin.read(item.filename)
                )

print("✅ Fixed model created:")
print(FIXED)