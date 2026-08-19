# orchestrator.py

from telemetry import get_sensor_data

from agents.soil_weather_agent import (
    soil_weather_agent
)

from agents.vision_stress_agent import (
    vision_stress_agent
)

from agents.predictive_agent import (
    predictive_agent
)

from agents.action_actuator_agent import (
    action_actuator_agent
)


def run_agents():

    # -----------------------------------------
    # GET CURRENT DIGITAL TWIN TELEMETRY
    # -----------------------------------------

    sensor_data = get_sensor_data()


    # -----------------------------------------
    # AGENT 1
    # -----------------------------------------

    soil_result = soil_weather_agent(
        sensor_data
    )


    # -----------------------------------------
    # AGENT 2
    # -----------------------------------------

    vision_result = vision_stress_agent(
        sensor_data
    )


    # -----------------------------------------
    # AGENT 3
    # -----------------------------------------

    prediction_result = predictive_agent(
        sensor_data,
        soil_result,
        vision_result
    )


    # -----------------------------------------
    # AGENT 4
    # -----------------------------------------

    action_result = action_actuator_agent(
        sensor_data,
        soil_result,
        vision_result,
        prediction_result
    )


    # -----------------------------------------
    # RETURN COMPLETE AGENT TRACE
    # -----------------------------------------

    return {

        "sensor_data": sensor_data,

        "agents": {

            "soil_weather": soil_result,

            "vision_stress": vision_result,

            "predictive_engine":
                prediction_result,

            "action_actuator":
                action_result
        }
    }