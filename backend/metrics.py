# metrics.py


metrics = {

    "water_saved_liters": 0,

    "fertilizer_reduction_percent": 0,

    "yield_gain_percent": 0,

    "irrigation_events": 0
}


def calculate_metrics(prediction, action):

    water_saved = prediction[
        "water_saved_liters"
    ]

    metrics[
        "water_saved_liters"
    ] += water_saved


    if action["action"] in [
        "IRRIGATE",
        "LIMITED_IRRIGATION"
    ]:

        metrics[
            "irrigation_events"
        ] += 1


    # Prototype assumptions
    metrics[
        "fertilizer_reduction_percent"
    ] = 18


    metrics[
        "yield_gain_percent"
    ] = 11


    return metrics.copy()


def get_metrics():

    return metrics.copy()