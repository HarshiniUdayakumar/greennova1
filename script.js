// ============================================================
// AGRITWIN AI - LIVE FRONTEND
// ============================================================


// ============================================================
// WEBSOCKET
// ============================================================

const WS_URL = "ws://127.0.0.1:8000/ws";

let socket;


// ============================================================
// DOM ELEMENTS
// ============================================================

const statusDot =
    document.getElementById("statusDot");

const connectionStatus =
    document.getElementById("connectionStatus");

const socketInfo =
    document.getElementById("socketInfo");


// Farm

const farmId =
    document.getElementById("farmId");

const crop =
    document.getElementById("crop");

const lastUpdate =
    document.getElementById("lastUpdate");


// Sensors

const temperature =
    document.getElementById("temperature");

const humidity =
    document.getElementById("humidity");

const soilMoisture =
    document.getElementById("soilMoisture");

const light =
    document.getElementById("light");

const soilPh =
    document.getElementById("soilPh");

const pressure =
    document.getElementById("pressure");


// Agent

const soilStatus =
    document.getElementById("soilStatus");

const irrigationNeed =
    document.getElementById("irrigationNeed");

const temperatureRisk =
    document.getElementById("temperatureRisk");

const phStatus =
    document.getElementById("phStatus");

const overallRisk =
    document.getElementById("overallRisk");

const riskBadge =
    document.getElementById("riskBadge");

const warningsList =
    document.getElementById("warningsList");


// ============================================================
// CONNECT WEBSOCKET
// ============================================================

function connectWebSocket() {

    console.log(
        "Connecting to:",
        WS_URL
    );


    socket = new WebSocket(
        WS_URL
    );


    // ========================================================
    // CONNECTED
    // ========================================================

    socket.onopen = function () {

        console.log(
            "WebSocket connected"
        );


        connectionStatus.textContent =
            "LIVE";

        socketInfo.textContent =
            "WebSocket: Connected";


        statusDot.style.background =
            "#4ade80";

        statusDot.style.boxShadow =
            "0 0 12px #4ade80";


        // Keep connection alive

        socket.send(
            "frontend_connected"
        );
    };


    // ========================================================
    // RECEIVE DATA
    // ========================================================

    socket.onmessage = function (event) {

        console.log(
            "Received:",
            event.data
        );


        try {

            const response =
                JSON.parse(
                    event.data
                );


            updateDashboard(
                response
            );


        } catch (error) {

            console.error(
                "Invalid WebSocket data:",
                error
            );
        }
    };


    // ========================================================
    // ERROR
    // ========================================================

    socket.onerror = function (error) {

        console.error(
            "WebSocket error:",
            error
        );

        connectionStatus.textContent =
            "ERROR";

        socketInfo.textContent =
            "WebSocket: Error";


        statusDot.style.background =
            "#ef4444";

        statusDot.style.boxShadow =
            "0 0 12px #ef4444";
    };


    // ========================================================
    // DISCONNECTED
    // ========================================================

    socket.onclose = function () {

        console.log(
            "WebSocket disconnected"
        );


        connectionStatus.textContent =
            "OFFLINE";

        socketInfo.textContent =
            "WebSocket: Disconnected";


        statusDot.style.background =
            "#ef4444";

        statusDot.style.boxShadow =
            "0 0 12px #ef4444";


        // Reconnect after 3 seconds

        setTimeout(
            connectWebSocket,
            3000
        );
    };
}


// ============================================================
// UPDATE DASHBOARD
// ============================================================

function updateDashboard(data) {

    console.log(
        "Dashboard data:",
        data
    );


    // ========================================================
    // GET SENSOR DATA
    // ========================================================

    const sensor =
        data.sensor_data || {};


    // ========================================================
    // GET AGENT DATA
    // ========================================================

    const agent =
        data.agent || {};


    // ========================================================
    // FARM INFORMATION
    // ========================================================

    if (
        sensor.farm_id !== undefined
    ) {

        farmId.textContent =
            sensor.farm_id;
    }


    if (
        sensor.crop !== undefined
    ) {

        crop.textContent =
            sensor.crop;
    }


    // ========================================================
    // SENSOR VALUES
    // ========================================================

    if (
        sensor.air_temperature !== undefined
    ) {

        temperature.textContent =
            `${Number(
                sensor.air_temperature
            ).toFixed(1)} °C`;
    }


    if (
        sensor.humidity !== undefined
    ) {

        humidity.textContent =
            `${Number(
                sensor.humidity
            ).toFixed(1)} %`;
    }


    if (
        sensor.soil_moisture !== undefined
    ) {

        soilMoisture.textContent =
            `${sensor.soil_moisture} %`;
    }


    if (
        sensor.light_level !== undefined
    ) {

        light.textContent =
            `${sensor.light_level} %`;
    }


    if (
        sensor.soil_ph !== undefined
    ) {

        soilPh.textContent =
            Number(
                sensor.soil_ph
            ).toFixed(2);
    }


    if (
        sensor.pressure !== undefined
    ) {

        pressure.textContent =
            `${Number(
                sensor.pressure
            ).toFixed(1)} hPa`;
    }


    // ========================================================
    // AGENT RESULTS
    // ========================================================

    if (
        agent.soil_status !== undefined
    ) {

        soilStatus.textContent =
            formatText(
                agent.soil_status
            );
    }


    if (
        agent.irrigation_need !== undefined
    ) {

        irrigationNeed.textContent =
            formatText(
                agent.irrigation_need
            );
    }


    if (
        agent.temperature_risk !== undefined
    ) {

        temperatureRisk.textContent =
            formatText(
                agent.temperature_risk
            );
    }


    if (
        agent.ph_status !== undefined
    ) {

        phStatus.textContent =
            formatText(
                agent.ph_status
            );
    }


    if (
        agent.overall_risk !== undefined
    ) {

        overallRisk.textContent =
            formatText(
                agent.overall_risk
            );


        updateRiskBadge(
            agent.overall_risk
        );
    }


    // ========================================================
    // WARNINGS
    // ========================================================

    updateWarnings(
        agent.warnings
    );


    // ========================================================
    // LAST UPDATE
    // ========================================================

    lastUpdate.textContent =
        new Date().toLocaleTimeString();
}


// ============================================================
// FORMAT TEXT
// ============================================================

function formatText(value) {

    if (!value) {
        return "--";
    }


    return String(value)
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(
            /\b\w/g,
            letter =>
                letter.toUpperCase()
        );
}


// ============================================================
// RISK BADGE
// ============================================================

function updateRiskBadge(
    risk
) {

    const normalized =
        String(
            risk || ""
        ).toUpperCase();


    riskBadge.textContent =
        normalized;


    if (
        normalized === "HIGH"
    ) {

        riskBadge.style.background =
            "rgba(239,68,68,0.15)";

        riskBadge.style.color =
            "#ff7777";

        riskBadge.style.border =
            "1px solid rgba(239,68,68,0.3)";


    } else if (
        normalized === "MEDIUM"
    ) {

        riskBadge.style.background =
            "rgba(245,158,11,0.15)";

        riskBadge.style.color =
            "#fbbf24";

        riskBadge.style.border =
            "1px solid rgba(245,158,11,0.3)";


    } else if (
        normalized === "LOW"
    ) {

        riskBadge.style.background =
            "rgba(34,197,94,0.15)";

        riskBadge.style.color =
            "#4ade80";

        riskBadge.style.border =
            "1px solid rgba(34,197,94,0.3)";
    }
}


// ============================================================
// WARNINGS
// ============================================================

function updateWarnings(
    warnings
) {

    warningsList.innerHTML = "";


    if (
        !Array.isArray(warnings) ||
        warnings.length === 0
    ) {

        warningsList.innerHTML = `
            <p class="no-warning">
                ✅ No active warnings
            </p>
        `;

        return;
    }


    warnings.forEach(
        warning => {

            const element =
                document.createElement(
                    "div"
                );


            element.className =
                "warning-item";


            element.textContent =
                `⚠️ ${warning}`;


            warningsList.appendChild(
                element
            );
        }
    );
}


// ============================================================
// START
// ============================================================

connectWebSocket();