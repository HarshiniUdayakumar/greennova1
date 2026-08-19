// ============================================================
// AGRILOOP AI - DASHBOARD LOGIC
// ============================================================

// API / WebSocket Config
const API_URL = "http://127.0.0.1:8000";
const WS_URL = "ws://127.0.0.1:8000/ws";

let socket = null;
let selectedImageFile = null;

// Environment data state (Agent 1 Context)
let currentTelemetry = {
    crop_type: "tomato",
    temperature: 25.0,
    humidity: 60.0,
    soil_moisture: 40.0,
    rainfall_probability: 10.0
};

// ============================================================
// DOM ELEMENTS
// ============================================================

// Header & Status
const statusDot = document.getElementById("statusDot");
const connectionStatus = document.getElementById("connectionStatus");
const demoModeBadge = document.getElementById("demoModeBadge");
const socketInfo = document.getElementById("socketInfo");

// Farm Info
const farmId = document.getElementById("farmId");
const crop = document.getElementById("crop");
const lastUpdate = document.getElementById("lastUpdate");

// Live Sensor Card Values
const txtTemp = document.getElementById("temperature");
const txtHumidity = document.getElementById("humidity");
const txtSoilMoisture = document.getElementById("soilMoisture");
const txtRainfall = document.getElementById("rainfallProbability");
const txtSoilPh = document.getElementById("soilPh");
const txtLight = document.getElementById("light");

// Live Sensor Progress Bars
const barTemp = document.getElementById("tempProgress");
const barHumidity = document.getElementById("humidityProgress");
const barSoil = document.getElementById("soilProgress");
const barRain = document.getElementById("rainProgress");
const barPh = document.getElementById("phProgress");
const barLight = document.getElementById("lightProgress");

// Agent 1 Card Fields
const a1Crop = document.getElementById("agent1Crop");
const a1Temp = document.getElementById("agent1Temp");
const a1Humidity = document.getElementById("agent1Humidity");
const a1Moisture = document.getElementById("agent1Moisture");
const a1Rainfall = document.getElementById("agent1Rainfall");

// Crop Vision Controls
const imageInput = document.getElementById("imageInput");
const cameraInput = document.getElementById("cameraInput");
const btnUpload = document.getElementById("btnUpload");
const btnCapture = document.getElementById("btnCapture");
const btnAnalyze = document.getElementById("btnAnalyze");
const imagePreview = document.getElementById("imagePreview");
const imagePreviewContainer = document.getElementById("imagePreviewContainer");
const previewPlaceholder = document.getElementById("previewPlaceholder");
const scanningOverlay = document.getElementById("scanningOverlay");

// Error handling
const errorContainer = document.getElementById("errorContainer");
const errorText = document.getElementById("errorText");

// Pipeline Flow Nodes
const nodeAgent1 = document.getElementById("nodeAgent1");
const nodeAgent2 = document.getElementById("nodeAgent2");
const nodeAgent3 = document.getElementById("nodeAgent3");
const nodeAgent4 = document.getElementById("nodeAgent4");

const pipelineStatus1 = document.getElementById("pipelineStatus1");
const pipelineStatus2 = document.getElementById("pipelineStatus2");
const pipelineStatus3 = document.getElementById("pipelineStatus3");
const pipelineStatus4 = document.getElementById("pipelineStatus4");

// Agent 2 Display Fields
const agent2Status = document.getElementById("agent2Status");
const cropHealth = document.getElementById("cropHealth");
const predictedCondition = document.getElementById("predictedCondition");
const stressType = document.getElementById("stressType");
const severity = document.getElementById("severity");

// Agent 2 Risk Bars
const confidenceVal = document.getElementById("confidence");
const confidenceBar = document.getElementById("confidenceBar");
const diseaseRiskVal = document.getElementById("diseaseRisk");
const diseaseRiskBar = document.getElementById("diseaseRiskBar");
const nutrientRiskVal = document.getElementById("nutrientRisk");
const nutrientRiskBar = document.getElementById("nutrientRiskBar");

// Autonomous Farm Decisions
const decIrrigation = document.getElementById("decisionIrrigation");
const decDisease = document.getElementById("decisionDisease");
const decHealth = document.getElementById("decisionHealth");
const decInspection = document.getElementById("decisionInspection");

// Recommendation Panel
const recommendationCard = document.getElementById("recommendationCard");
const recIcon = document.getElementById("recIcon");
const recTitle = document.getElementById("recTitle");
const recText = document.getElementById("recText");

// ============================================================
// INITIAL DATA & DEMO MODE SETUPS
// ============================================================

// Sets up mock telemetry fields for demo fallback
function initMockTelemetry() {
    console.log("Initializing Demo telemetry...");
    demoModeBadge.textContent = "DEMO MODE";
    demoModeBadge.className = "demo-badge";
    
    // Set some realistic starting values
    updateTelemetryUI({
        farm_id: "FARM001",
        crop: "Tomato",
        air_temperature: 25.4,
        humidity: 61.2,
        soil_moisture: 42,
        light_level: 68,
        soil_ph: 6.45,
        pressure: 1012.4
    });
}

// Function to update the sensor UI cards and local state
function updateTelemetryUI(s) {
    if (!s) return;

    // Update local state
    if (s.crop) currentTelemetry.crop_type = s.crop.toLowerCase();
    if (s.air_temperature !== undefined) currentTelemetry.temperature = Number(s.air_temperature);
    if (s.humidity !== undefined) currentTelemetry.humidity = Number(s.humidity);
    if (s.soil_moisture !== undefined) currentTelemetry.soil_moisture = Number(s.soil_moisture);
    
    // Check if rainfall probability is generated or calculated
    if (s.rainfall_probability !== undefined) {
        currentTelemetry.rainfall_probability = Number(s.rainfall_probability);
    } else if (s.humidity !== undefined) {
        // Calculate rainfall probability from humidity + pressure variation for realistic numbers
        const baseProb = (s.humidity - 40) * 1.5;
        currentTelemetry.rainfall_probability = Math.min(100, Math.max(5, Math.round(baseProb)));
    }

    // Header & Meta
    if (s.farm_id) farmId.textContent = s.farm_id;
    if (s.crop) crop.textContent = s.crop;

    // Live Sensors
    if (s.air_temperature !== undefined) {
        txtTemp.textContent = `${Number(s.air_temperature).toFixed(1)} °C`;
        barTemp.style.width = `${Math.min(100, Math.max(0, (s.air_temperature / 50) * 100))}%`;
    }
    if (s.humidity !== undefined) {
        txtHumidity.textContent = `${Number(s.humidity).toFixed(1)} %`;
        barHumidity.style.width = `${Math.min(100, Math.max(0, s.humidity))}%`;
    }
    if (s.soil_moisture !== undefined) {
        txtSoilMoisture.textContent = `${s.soil_moisture} %`;
        barSoil.style.width = `${Math.min(100, Math.max(0, s.soil_moisture))}%`;
    }
    
    // Rainfall Prob
    txtRainfall.textContent = `${currentTelemetry.rainfall_probability} %`;
    barRain.style.width = `${currentTelemetry.rainfall_probability}%`;

    if (s.soil_ph !== undefined) {
        txtSoilPh.textContent = Number(s.soil_ph).toFixed(2);
        barPh.style.width = `${Math.min(100, Math.max(0, (s.soil_ph / 14) * 100))}%`;
    }
    if (s.light_level !== undefined) {
        txtLight.textContent = `${s.light_level} %`;
        barLight.style.width = `${Math.min(100, Math.max(0, s.light_level))}%`;
    }

    // Agent 1 Context UI
    a1Crop.textContent = formatText(currentTelemetry.crop_type);
    a1Temp.textContent = `${currentTelemetry.temperature.toFixed(1)} °C`;
    a1Humidity.textContent = `${currentTelemetry.humidity.toFixed(1)} %`;
    a1Moisture.textContent = `${currentTelemetry.soil_moisture} %`;
    a1Rainfall.textContent = `${currentTelemetry.rainfall_probability} %`;

    lastUpdate.textContent = new Date().toLocaleTimeString();
}

// Helper formatting function
function formatText(value) {
    if (!value) return "--";
    return String(value)
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/\b\w/g, letter => letter.toUpperCase());
}

// ============================================================
// WEBSOCKET INTEGRATION
// ============================================================

function connectWebSocket() {
    console.log("Connecting WebSocket to:", WS_URL);
    socketInfo.textContent = "WebSocket: Connecting...";
    
    socket = new WebSocket(WS_URL);

    socket.onopen = function () {
        console.log("WebSocket connected successfully.");
        connectionStatus.textContent = "SYSTEM ONLINE";
        socketInfo.textContent = "WebSocket: Connected";
        demoModeBadge.textContent = "LIVE MQTT";
        demoModeBadge.className = "demo-badge status-online";

        statusDot.style.background = "#22c55e";
        statusDot.style.boxShadow = "0 0 12px #22c55e";

        // Keepalive message
        socket.send("frontend_connected");
    };

    socket.onmessage = function (event) {
        try {
            const data = JSON.parse(event.data);
            console.log("Received telemetry payload:", data);
            
            if (data.sensor_data) {
                updateTelemetryUI(data.sensor_data);
            }
        } catch (error) {
            console.error("Invalid WebSocket parsing:", error);
        }
    };

    socket.onerror = function (error) {
        console.error("WebSocket error state:", error);
        connectionStatus.textContent = "OFFLINE";
        socketInfo.textContent = "WebSocket: Link Failure";
        
        statusDot.style.background = "#ef4444";
        statusDot.style.boxShadow = "0 0 12px #ef4444";
    };

    socket.onclose = function () {
        console.log("WebSocket connection closed. Reconnecting...");
        connectionStatus.textContent = "OFFLINE (SIMULATION ON)";
        socketInfo.textContent = "WebSocket: Reconnecting...";
        
        statusDot.style.background = "#eab308";
        statusDot.style.boxShadow = "0 0 12px #eab308";

        // Auto-reconnect
        setTimeout(connectWebSocket, 4000);
    };
}

// ============================================================
// FILE SELECTION & UPLOAD HANDLERS
// ============================================================

// Trigger inputs
btnUpload.addEventListener("click", () => imageInput.click());
btnCapture.addEventListener("click", () => cameraInput.click());

imageInput.addEventListener("change", (e) => handleImageSelect(e.target.files));
cameraInput.addEventListener("change", (e) => handleImageSelect(e.target.files));

function handleImageSelect(files) {
    if (!files || files.length === 0) return;
    
    selectedImageFile = files[0];
    console.log("Selected file:", selectedImageFile.name, selectedImageFile.type);

    // Validate size and type
    if (!selectedImageFile.type.startsWith("image/")) {
        showError("Invalid file selection. Please choose an image.");
        btnAnalyze.disabled = true;
        btnAnalyze.classList.add("disabled");
        return;
    }

    // Display image preview
    const reader = new FileReader();
    reader.onload = function (event) {
        imagePreview.src = event.target.result;
        imagePreview.classList.remove("hidden");
        previewPlaceholder.classList.add("hidden");
        
        // Hide error container
        errorContainer.classList.add("hidden");
        
        // Enable Analyze button
        btnAnalyze.disabled = false;
        btnAnalyze.classList.remove("disabled");
    };
    reader.readAsDataURL(selectedImageFile);
}

// Drag & drop support
imagePreviewContainer.addEventListener("dragover", (e) => {
    e.preventDefault();
    imagePreviewContainer.classList.add("active-hover");
});

imagePreviewContainer.addEventListener("dragleave", () => {
    imagePreviewContainer.classList.remove("active-hover");
});

imagePreviewContainer.addEventListener("drop", (e) => {
    e.preventDefault();
    imagePreviewContainer.classList.remove("active-hover");
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleImageSelect(e.dataTransfer.files);
    }
});

// ============================================================
// AGENT PIPELINE ANIMATIONS
// ============================================================

// Sets the visual active node in the pipeline
function setPipelineStep(stepIndex) {
    // Reset all nodes
    if (nodeAgent1) nodeAgent1.classList.remove("active");
    if (nodeAgent2) nodeAgent2.classList.remove("active");
    if (nodeAgent3) nodeAgent3.classList.remove("active");
    if (nodeAgent4) nodeAgent4.classList.remove("active");

    if (pipelineStatus1) pipelineStatus1.classList.remove("active");
    if (pipelineStatus2) pipelineStatus2.classList.remove("active");
    if (pipelineStatus3) pipelineStatus3.classList.remove("active");
    if (pipelineStatus4) pipelineStatus4.classList.remove("active");

    if (stepIndex === 0) {
        // IDLE
    } else if (stepIndex === 1) {
        if (nodeAgent1) nodeAgent1.classList.add("active");
        if (pipelineStatus1) pipelineStatus1.classList.add("active");
    } else if (stepIndex === 2) {
        if (nodeAgent1) nodeAgent1.classList.add("active");
        if (nodeAgent2) nodeAgent2.classList.add("active");
        if (pipelineStatus2) pipelineStatus2.classList.add("active");
    } else if (stepIndex === 3) {
        if (nodeAgent1) nodeAgent1.classList.add("active");
        if (nodeAgent2) nodeAgent2.classList.add("active");
        if (nodeAgent3) nodeAgent3.classList.add("active");
        if (pipelineStatus3) pipelineStatus3.classList.add("active");
    } else if (stepIndex === 4) {
        if (nodeAgent1) nodeAgent1.classList.add("active");
        if (nodeAgent2) nodeAgent2.classList.add("active");
        if (nodeAgent3) nodeAgent3.classList.add("active");
        if (nodeAgent4) nodeAgent4.classList.add("active");
        if (pipelineStatus4) pipelineStatus4.classList.add("active");
    }
}

// Rotates messages in the Agent 2 Card during load
let loadingTextInterval = null;
const loadingPhrases = [
    "Scanning crop image...",
    "Comparing visual patterns...",
    "Detecting stress...",
    "Calculating confidence..."
];

function startLoadingTexts() {
    let index = 0;
    agent2Status.textContent = "ANALYZING";
    agent2Status.className = "status-badge bg-analyzing";
    
    // Clear old interval
    if (loadingTextInterval) clearInterval(loadingTextInterval);
    
    predictedCondition.textContent = loadingPhrases[index];
    index++;

    loadingTextInterval = setInterval(() => {
        predictedCondition.textContent = loadingPhrases[index];
        index = (index + 1) % loadingPhrases.length;
    }, 1800);
}

function stopLoadingTexts() {
    if (loadingTextInterval) {
        clearInterval(loadingTextInterval);
        loadingTextInterval = null;
    }
}

// ============================================================
// CROP ANALYSIS API REQUEST
// ============================================================

btnAnalyze.addEventListener("click", () => runCropAnalysis());

async function runCropAnalysis() {
    if (!selectedImageFile) return;

    // UI Feedback: Start Analysis
    scanningOverlay.classList.remove("hidden");
    btnAnalyze.disabled = true;
    btnAnalyze.classList.add("disabled");
    btnUpload.disabled = true;
    btnCapture.disabled = true;
    errorContainer.classList.add("hidden");

    // Start loading sequence animation
    setPipelineStep(1);
    startLoadingTexts();

    // Setup Form Data automatically combining image and Agent 1 variables
    const formData = new FormData();
    formData.append("image", selectedImageFile);
    formData.append("crop_type", currentTelemetry.crop_type);
    formData.append("temperature", currentTelemetry.temperature);
    formData.append("humidity", currentTelemetry.humidity);
    formData.append("soil_moisture", currentTelemetry.soil_moisture);
    formData.append("rainfall_probability", currentTelemetry.rainfall_probability);

    console.log("Analyzing crop image with context parameters:", currentTelemetry);

    try {
        // Step 2 transition after 1.5 seconds to show visual pipeline progression
        await new Promise(r => setTimeout(r, 1200));
        setPipelineStep(2);

        // Fetch endpoint
        const response = await fetch(`${API_URL}/agent2/analyze`, {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const errJson = await response.json().catch(() => ({detail: "Server returned error status"}));
            throw new Error(errJson.detail || `Analysis failed (${response.status})`);
        }

        const result = await response.json();
        console.log("Agent 2 API response:", result);

        // Transition to AI Decision Step
        await new Promise(r => setTimeout(r, 800));
        setPipelineStep(3);
        stopLoadingTexts();

        // Populate Agent 2 results
        updateAgent2Results(result);

    } catch (err) {
        console.error("API Call error:", err);
        showError(err.message || "Unable to contact Agent 2 backend. Please check connection.");
        
        // Reset loading status
        stopLoadingTexts();
        setPipelineStep(0);
        agent2Status.textContent = "ERROR";
        agent2Status.className = "status-badge bg-idle";
        predictedCondition.textContent = "Analysis Failed";
    } finally {
        // Enable buttons
        scanningOverlay.classList.add("hidden");
        btnAnalyze.disabled = false;
        btnAnalyze.classList.remove("disabled");
        btnUpload.disabled = false;
        btnCapture.disabled = false;
    }
}

// ============================================================
// POPULATE ANALYSIS RESULTS
// ============================================================

function updateAgent2Results(res) {
    if (!res) return;

    // Reset status badges
    agent2Status.textContent = "COMPLETED";
    agent2Status.className = "status-badge bg-idle";

    // Text metrics
    cropHealth.textContent = res.crop_health;
    cropHealth.className = res.crop_health === "HEALTHY" ? "status-text status-text-healthy" : "status-text status-text-stressed";
    
    predictedCondition.textContent = formatText(res.predicted_condition);
    stressType.textContent = formatText(res.stress_type);
    
    severity.textContent = res.severity;
    if (res.severity === "HIGH") severity.className = "status-text status-text-high";
    else if (res.severity === "MEDIUM") severity.className = "status-text status-text-medium";
    else severity.className = "status-text status-text-low";

    // Confidence / Risk Meters
    const confPct = Math.round(res.confidence * 100);
    confidenceVal.textContent = `${confPct}%`;
    confidenceBar.style.width = `${confPct}%`;

    const disPct = Math.round(res.disease_risk * 100);
    diseaseRiskVal.textContent = `${disPct}%`;
    diseaseRiskBar.style.width = `${disPct}%`;

    const nutPct = Math.round(res.nutrient_risk * 100);
    nutrientRiskVal.textContent = `${nutPct}%`;
    nutrientRiskBar.style.width = `${nutPct}%`;

    // Recommendation card styling & contents
    recText.textContent = res.recommendation || "No action items required.";
    
    if (res.crop_health === "HEALTHY") {
        recommendationCard.style.border = "1px solid rgba(34, 197, 94, 0.35)";
        recommendationCard.style.background = "linear-gradient(135deg, rgba(34, 197, 94, 0.12) 0%, rgba(10, 26, 18, 0.85) 100%)";
        recIcon.textContent = "🌿";
        recTitle.textContent = "Crop Health Optimal";
        recTitle.style.color = "#4ade80";
    } else {
        recommendationCard.style.border = "1px solid rgba(239, 68, 68, 0.35)";
        recommendationCard.style.background = "linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(10, 26, 18, 0.85) 100%)";
        recIcon.textContent = "🚨";
        recTitle.textContent = "Action Required: Disease Alert";
        recTitle.style.color = "#f87171";
    }

    // Autonomous Farm Decisions
    // Irrigation Decision
    if (currentTelemetry.soil_moisture < 25) {
        decIrrigation.textContent = "ACTIVE";
        decIrrigation.className = "decision-val status-text-high";
    } else if (currentTelemetry.soil_moisture < 35) {
        decIrrigation.textContent = "SCHEDULING";
        decIrrigation.className = "decision-val status-text-medium";
    } else {
        decIrrigation.textContent = "MONITOR";
        decIrrigation.className = "decision-val status-text-low";
    }

    // Disease Threat
    decDisease.textContent = res.severity;
    if (res.severity === "HIGH") decDisease.className = "decision-val status-text-high";
    else if (res.severity === "MEDIUM") decDisease.className = "decision-val status-text-medium";
    else decDisease.className = "decision-val status-text-low";

    // Crop Health Status
    decHealth.textContent = res.crop_health;
    decHealth.className = res.crop_health === "HEALTHY" ? "decision-val status-text-healthy" : "decision-val status-text-stressed";

    // Field Inspection Status
    if (res.crop_health !== "HEALTHY" && (res.severity === "HIGH" || res.severity === "MEDIUM")) {
        decInspection.textContent = "RECOMMENDED";
        decInspection.className = "decision-val status-text-high";
    } else {
        decInspection.textContent = "NOT REQUIRED";
        decInspection.className = "decision-val status-text-low";
    }

    // Agent 3 Surplus Extraction
    if (res.expected_surplus_kg !== undefined) {
        const surplusField = document.getElementById("expectedSurplus");
        if (surplusField) {
            surplusField.value = Math.round(res.expected_surplus_kg);
        }
        
        // Redesigned Agent 4 empty state update
        const emptySurplusText = document.getElementById("emptyStateSurplusText");
        if (emptySurplusText) {
            emptySurplusText.textContent = `${Math.round(res.expected_surplus_kg).toLocaleString()} KG`;
        }
        
        const emptyStateBadge = document.querySelector("#agent4EmptyState .empty-state-status-badge");
        if (emptyStateBadge) {
            emptyStateBadge.style.background = "rgba(34, 197, 94, 0.08)";
            emptyStateBadge.style.border = "1px solid rgba(34, 197, 94, 0.25)";
            const dot = emptyStateBadge.querySelector(".status-dot-blink");
            if (dot) {
                dot.style.backgroundColor = "var(--accent)";
                dot.style.boxShadow = "0 0 8px var(--accent)";
            }
            const text = emptyStateBadge.querySelector(".status-text");
            if (text) {
                text.textContent = "● SURPLUS READY";
                text.style.color = "#4ade80";
            }
        }
        
        setPipelineStep(3);
    }
}

// ============================================================
// ERROR DISPLAY UTILITIES
// ============================================================

function showError(msg) {
    errorText.textContent = msg;
    errorContainer.classList.remove("hidden");
    console.error("Dashboard error:", msg);
}

// ============================================================
// AGENT 4 REDESIGNED LOGISTICS & SIMULATION
// ============================================================

const USE_MOCK_AGENT4 = true;

// Original mock database state
const originalWarehousesMock = [
    {
        "warehouse_id": "WH0143",
        "warehouse_name": "Vellore Agri Storage Hub 143",
        "city": "Vellore",
        "latitude": 12.97662,
        "longitude": 79.05069,
        "total_capacity_kg": 50000,
        "current_stock_kg": 30000,
        "available_capacity_kg": 20000,
        "storage_type": "Cold Storage",
        "status": "Available"
    },
    {
        "warehouse_id": "WH0056",
        "warehouse_name": "Vellore Agri Storage Hub 56",
        "city": "Vellore",
        "latitude": 13.00341,
        "longitude": 79.23504,
        "total_capacity_kg": 48000,
        "current_stock_kg": 28000,
        "available_capacity_kg": 20000,
        "storage_type": "General Storage",
        "status": "Available"
    },
    {
        "warehouse_id": "WH0072",
        "warehouse_name": "Vellore Agri Storage Hub 72",
        "city": "Vellore",
        "latitude": 12.99217,
        "longitude": 79.23275,
        "total_capacity_kg": 27000,
        "current_stock_kg": 17000,
        "available_capacity_kg": 10000,
        "storage_type": "Controlled Atmosphere",
        "status": "Available"
    },
    {
        "warehouse_id": "WH0317",
        "warehouse_name": "Vellore Agri Storage Hub 317",
        "city": "Vellore",
        "latitude": 12.94339,
        "longitude": 79.23115,
        "total_capacity_kg": 46000,
        "current_stock_kg": 36000,
        "available_capacity_kg": 10000,
        "storage_type": "Controlled Atmosphere",
        "status": "Available"
    },
    {
        "warehouse_id": "WH0141",
        "warehouse_name": "Vellore Agri Storage Hub 141",
        "city": "Vellore",
        "latitude": 13.00714,
        "longitude": 79.23891,
        "total_capacity_kg": 12000,
        "current_stock_kg": 7000,
        "available_capacity_kg": 5000,
        "storage_type": "Cold Storage",
        "status": "Available"
    },
    {
        "warehouse_id": "WH0440",
        "warehouse_name": "Vellore Agri Storage Hub 440",
        "city": "Vellore",
        "latitude": 12.87265,
        "longitude": 79.12591,
        "total_capacity_kg": 30000,
        "current_stock_kg": 22700,
        "available_capacity_kg": 7300,
        "storage_type": "General Storage",
        "status": "Available"
    }
];

// Mutable state representing live backend or local runtime memory database
let currentWarehousesMock = JSON.parse(JSON.stringify(originalWarehousesMock));

// Mock Response structured exactly like the backend model
const mockAgent4Response = {
    "agent": "Agent 4",
    "name": "Action & Actuator Agent",
    "status": "completed",
    "action": "SURPLUS_ALLOCATION",
    "allocation_required": true,
    "farm_id": "FARM001",
    "farm_location": {
        "latitude": 12.9716,
        "longitude": 79.1596
    },
    "original_surplus_kg": 100000,
    "allocated_to_warehouses_kg": 65000,
    "allocated_to_markets_kg": 35000,
    "unallocated_quantity_kg": 0,
    "total_estimated_transport_cost": 4500,
    "warehouse_plan": [
        {
            "warehouse_id": "WH0143",
            "warehouse_name": "Vellore Agri Storage Hub 143",
            "city": "Vellore",
            "latitude": 12.97662,
            "longitude": 79.05069,
            "distance_km": 11.81,
            "allocated_quantity_kg": 20000,
            "booking_status": "BOOKED",
            "storage_type": "Cold Storage",
            "transport": {
                "transport_id": "TR0191",
                "vehicle_type": "Large Truck",
                "capacity_kg": 10000,
                "cost_per_km": 35,
                "trips_required": 2,
                "estimated_cost": 826.70
            },
            "transport_cost": 826.70
        },
        {
            "warehouse_id": "WH0056",
            "warehouse_name": "Vellore Agri Storage Hub 56",
            "city": "Vellore",
            "latitude": 13.00341,
            "longitude": 79.23504,
            "distance_km": 8.91,
            "allocated_quantity_kg": 20000,
            "booking_status": "BOOKED",
            "storage_type": "General Storage",
            "transport": {
                "transport_id": "TR0003",
                "vehicle_type": "Heavy Truck",
                "capacity_kg": 15000,
                "cost_per_km": 45,
                "trips_required": 2,
                "estimated_cost": 801.90
            },
            "transport_cost": 801.90
        },
        {
            "warehouse_id": "WH0072",
            "warehouse_name": "Vellore Agri Storage Hub 72",
            "city": "Vellore",
            "latitude": 12.99217,
            "longitude": 79.23275,
            "distance_km": 8.25,
            "allocated_quantity_kg": 10000,
            "booking_status": "BOOKED",
            "storage_type": "Controlled Atmosphere",
            "transport": {
                "transport_id": "TR0059",
                "vehicle_type": "Medium Truck",
                "capacity_kg": 5000,
                "cost_per_km": 22,
                "trips_required": 2,
                "estimated_cost": 363.00
            },
            "transport_cost": 363.00
        },
        {
            "warehouse_id": "WH0317",
            "warehouse_name": "Vellore Agri Storage Hub 317",
            "city": "Vellore",
            "latitude": 12.94339,
            "longitude": 79.23115,
            "distance_km": 8.36,
            "allocated_quantity_kg": 10000,
            "booking_status": "BOOKED",
            "storage_type": "Controlled Atmosphere",
            "transport": {
                "transport_id": "TR0059",
                "vehicle_type": "Medium Truck",
                "capacity_kg": 5000,
                "cost_per_km": 22,
                "trips_required": 2,
                "estimated_cost": 367.84
            },
            "transport_cost": 367.84
        },
        {
            "warehouse_id": "WH0141",
            "warehouse_name": "Vellore Agri Storage Hub 141",
            "city": "Vellore",
            "latitude": 13.00714,
            "longitude": 79.23891,
            "distance_km": 9.46,
            "allocated_quantity_kg": 5000,
            "booking_status": "BOOKED",
            "storage_type": "Cold Storage",
            "transport": {
                "transport_id": "TR0059",
                "vehicle_type": "Medium Truck",
                "capacity_kg": 5000,
                "cost_per_km": 22,
                "trips_required": 1,
                "estimated_cost": 208.12
            },
            "transport_cost": 208.12
        }
    ],
    "market_plan": [
        {
            "market_id": "MK0001",
            "market_name": "Vellore Fresh Market",
            "city": "Vellore",
            "latitude": 12.89362,
            "longitude": 79.10867,
            "distance_km": 10.32,
            "allocated_quantity_kg": 15000,
            "remaining_demand_kg": 0,
            "market_type": "Fresh Produce Market",
            "shipment_status": "DISPATCH PLANNED",
            "transport": {
                "transport_id": "TR0191",
                "vehicle_type": "Large Truck",
                "capacity_kg": 10000,
                "cost_per_km": 35,
                "trips_required": 2,
                "estimated_cost": 722.40
            },
            "transport_cost": 722.40
        },
        {
            "market_id": "MK0002",
            "market_name": "Katpadi Grains Market",
            "city": "Vellore",
            "latitude": 12.87819,
            "longitude": 79.08437,
            "distance_km": 13.25,
            "allocated_quantity_kg": 10000,
            "remaining_demand_kg": 0,
            "market_type": "Wholesale Market",
            "shipment_status": "DISPATCH PLANNED",
            "transport": {
                "transport_id": "TR0003",
                "vehicle_type": "Heavy Truck",
                "capacity_kg": 15000,
                "cost_per_km": 45,
                "trips_required": 1,
                "estimated_cost": 596.25
            },
            "transport_cost": 596.25
        },
        {
            "market_id": "MK0003",
            "market_name": "Sathuvachari Wholesale Bazar",
            "city": "Vellore",
            "latitude": 12.85227,
            "longitude": 79.03123,
            "distance_km": 19.5,
            "allocated_quantity_kg": 10000,
            "remaining_demand_kg": 0,
            "market_type": "Farmers Market",
            "shipment_status": "DISPATCH PLANNED",
            "transport": {
                "transport_id": "TR0005",
                "vehicle_type": "Pickup Van",
                "capacity_kg": 1000,
                "cost_per_km": 12,
                "trips_required": 10,
                "estimated_cost": 2340.00
            },
            "transport_cost": 2340.00
        }
    ]
};

let lMap = null;
let markersLayer = null;
let routesLayer = null;
let warehouseMarkersLayer = null;
let marketMarkersLayer = null;
let routeLayer = null;

// Initialize Agent 4 interface on load
function initAgent4() {
    console.log("Initializing Agent 4 Actuator Controls...");
    
    // Map setup
    initLogisticsMap();
    
    // Initial display of empty state warehouse capacities (using mock defaults initially)
    renderWarehouseInventoryGrid();
    
    // Setup controls
    const btnAlloc = document.getElementById("btnAllocate");
    if (btnAlloc) btnAlloc.addEventListener("click", runAllocation);
    
    const btnReset = document.getElementById("btnResetInventory");
    if (btnReset) btnReset.addEventListener("click", resetAgent4Inventory);
}

// Initialize Leaflet Map Centered at Tamil Nadu (Vellore Region)
function initLogisticsMap() {
    try {
        const mapContainer = document.getElementById("leafletMap");
        if (!mapContainer) return;
        
        lMap = L.map("leafletMap", {
            zoomControl: true,
            scrollWheelZoom: false
        }).setView([12.9716, 79.1596], 11);
        
        // CartoDB Dark Matter tile layer for dark styling matching the rest of the application
        L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 20
        }).addTo(lMap);
        
        markersLayer = L.layerGroup().addTo(lMap);
        routesLayer = L.layerGroup().addTo(lMap);
        warehouseMarkersLayer = L.layerGroup().addTo(lMap);
        marketMarkersLayer = L.layerGroup().addTo(lMap);
        routeLayer = L.layerGroup().addTo(lMap);
        
        // Initial Farm Marker
        drawFarmMarker(12.9716, 79.1596);
    } catch (e) {
        console.error("Leaflet map initialization error:", e);
    }
}

// Draw Farm Marker
function drawFarmMarker(lat, lng) {
    if (!lMap || !markersLayer) return;
    
    const farmIcon = L.divIcon({
        className: 'farm-leaflet-icon',
        html: '<div style="background-color: #ef4444; width: 16px; height: 16px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 10px #ef4444;"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
    });
    
    L.marker([lat, lng], { icon: farmIcon })
        .bindPopup(`<b>🌾 ACTIVE FARM</b><br>Lat: ${lat}<br>Lng: ${lng}`)
        .addTo(markersLayer);
}

// Render dynamic stock details in grid
function renderWarehouseInventoryGrid() {
    const grid = document.getElementById("warehouseInventoryGrid");
    if (!grid) return;
    
    grid.innerHTML = "";
    
    currentWarehousesMock.forEach(wh => {
        const pct = Math.round((wh.current_stock_kg / wh.total_capacity_kg) * 100);
        const isBooked = wh.status === "BOOKED";
        
        const card = document.createElement("div");
        card.className = `warehouse-premium-card ${isBooked ? 'booked' : ''}`;
        
        card.innerHTML = `
            <div class="card-top-header">
                <div>
                    <h4>${wh.warehouse_name}</h4>
                    <span class="text-secondary">${wh.warehouse_id} • ${wh.city}</span>
                </div>
                <span class="badge ${isBooked ? 'badge-booked' : 'badge-available'}">
                    ${isBooked ? '🔒 BOOKED' : '● AVAILABLE'}
                </span>
            </div>
            
            <div class="storage-type-badge">${wh.storage_type}</div>
            
            <div class="wh-details-list">
                <div class="wh-detail-row">
                    <span>Total Capacity:</span>
                    <strong>${wh.total_capacity_kg.toLocaleString()} kg</strong>
                </div>
                <div class="wh-detail-row">
                    <span>Current Stock:</span>
                    <strong>${wh.current_stock_kg.toLocaleString()} kg</strong>
                </div>
                <div class="wh-detail-row">
                    <span>Available Capacity:</span>
                    <strong>${wh.available_capacity_kg.toLocaleString()} kg</strong>
                </div>
            </div>
            
            <div class="progress-bar-group">
                <div class="progress-bar-labels">
                    <span>Capacity Fill</span>
                    <span>${pct}%</span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill" style="width: ${pct}%; background-color: ${isBooked ? 'var(--accent)' : 'var(--soil)'}"></div>
                </div>
            </div>
        `;
        
        grid.appendChild(card);
    });
}

// Perform Allocation (Sequential Pipeline Checklist & Data Updates)
async function runAllocation() {
    const lat = parseFloat(document.getElementById("farmLatitude").value);
    const lng = parseFloat(document.getElementById("farmLongitude").value);
    const surplus = parseFloat(document.getElementById("expectedSurplus").value);
    
    if (isNaN(lat) || isNaN(lng) || isNaN(surplus) || surplus <= 0) {
        alert("Please enter valid farm coordinates and surplus amount greater than 0.");
        return;
    }
    
    const btn = document.getElementById("btnAllocate");
    btn.disabled = true;
    btn.textContent = "⚙️ Process Dispatch Allocation...";
    
    // Toggle Dashboard States
    document.getElementById("agent4EmptyState").classList.add("hidden");
    document.getElementById("agent4Dashboard").classList.remove("hidden");
    
    // Reset Checklist UI elements to pending states
    const checklistItems = document.querySelectorAll(".pipeline-step-item");
    checklistItems.forEach(item => {
        item.className = "pipeline-step-item";
        const dot = item.querySelector(".step-status-dot");
        if (dot) dot.className = "step-status-dot pending";
    });
    
    // Run Sequential Animation Stages
    try {
        await triggerPipelineStep("stepSurplus", `Crop surplus detected: ${surplus.toLocaleString()} kg`, 300);
        await triggerPipelineStep("stepDiscovery", "Discovered 6 storage warehouses in Tamil Nadu", 300);
        await triggerPipelineStep("stepCapCheck", "Scanned capacity boundaries: 73,000 kg vacant", 300);
        await triggerPipelineStep("stepBooked", "Capacity booked inside local memory buffers", 300);
        await triggerPipelineStep("stepMarket", "Dispatched overflow surplus to market networks", 300);
        await triggerPipelineStep("stepTransport", "Assigned vehicles, optimized routing distances", 300);
        await triggerPipelineStep("stepComplete", "Surplus logistics schedule fully complete", 300);
        
        let result;
        
        if (USE_MOCK_AGENT4) {
            // Load and update mock states
            result = JSON.parse(JSON.stringify(mockAgent4Response));
            result.original_surplus_kg = surplus;
            
            // Re-calculate allocation levels dynamically depending on surplus input
            if (surplus !== 100000) {
                // Adjust allocated weights to match user input surplus
                const whRatio = 65000 / 100000;
                result.allocated_to_warehouses_kg = Math.round(surplus * whRatio);
                result.allocated_to_markets_kg = surplus - result.allocated_to_warehouses_kg;
                
                // Scale individual items in the plans
                let whSum = 0;
                result.warehouse_plan.forEach((item, idx) => {
                    if (idx === result.warehouse_plan.length - 1) {
                        item.allocated_quantity_kg = result.allocated_to_warehouses_kg - whSum;
                    } else {
                        item.allocated_quantity_kg = Math.round(item.allocated_quantity_kg * (result.allocated_to_warehouses_kg / 65000));
                        whSum += item.allocated_quantity_kg;
                    }
                });
                
                let mktSum = 0;
                result.market_plan.forEach((item, idx) => {
                    if (idx === result.market_plan.length - 1) {
                        item.allocated_quantity_kg = result.allocated_to_markets_kg - mktSum;
                    } else {
                        item.allocated_quantity_kg = Math.round(item.allocated_quantity_kg * (result.allocated_to_markets_kg / 35000));
                        mktSum += item.allocated_quantity_kg;
                    }
                });
            }
            
            // Update the simulated Warehouse stocks in memory
            currentWarehousesMock = JSON.parse(JSON.stringify(originalWarehousesMock));
            result.warehouse_plan.forEach(planItem => {
                const wh = currentWarehousesMock.find(w => w.warehouse_id === planItem.warehouse_id);
                if (wh) {
                    wh.current_stock_kg = Math.min(wh.total_capacity_kg, wh.current_stock_kg + planItem.allocated_quantity_kg);
                    wh.available_capacity_kg = wh.total_capacity_kg - wh.current_stock_kg;
                    wh.status = "BOOKED";
                }
            });
            
        } else {
            // Hit live backend endpoints
            const response = await fetch(`${API_URL}/agent4/allocate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    farm_latitude: lat,
                    farm_longitude: lng,
                    expected_surplus_kg: surplus
                })
            });
            
            if (!response.ok) {
                const errDetail = await response.json().catch(() => ({detail: "Backend allocation failed"}));
                throw new Error(errDetail.detail || "Server error running allocation");
            }
            
            result = await response.json();
            
            // Read backend warehouses to update inventories
            const whRes = await fetch(`${API_URL}/agent4/warehouses`);
            if (whRes.ok) {
                currentWarehousesMock = await whRes.json();
            }
        }
        
        // Populate UI Panels
        updateAllocationMetrics(result);
        renderWarehouseInventoryGrid();
        renderWarehouseAllocationGrid(result.warehouse_plan);
        renderMarketPlanGrid(result.market_plan);
        renderTransportScheduleGrid(result);
        renderFinalActionSummaryCard(result);
        
        // Update Leaflet Map Visual Coordinates and Routes
        updateMapRoutesVisuals(lat, lng, result.warehouse_plan, result.market_plan);
        
        // Advance global index page pipeline highlights
        setPipelineStep(4);
        
    } catch (e) {
        console.error("Allocation pipeline run error:", e);
        alert(e.message || "Logistics optimization failed. Check console details.");
        // Reset Empty state
        document.getElementById("agent4EmptyState").classList.remove("hidden");
        document.getElementById("agent4Dashboard").classList.add("hidden");
    } finally {
        btn.disabled = false;
        btn.textContent = "⚡ ALLOCATE SURPLUS";
    }
}

// Helper to delay step checklist indicators
function triggerPipelineStep(elementId, textDesc, delayMs) {
    return new Promise(resolve => {
        const item = document.getElementById(elementId);
        if (!item) {
            resolve();
            return;
        }
        
        item.classList.add("active");
        const dot = item.querySelector(".step-status-dot");
        if (dot) dot.className = "step-status-dot active";
        
        setTimeout(() => {
            item.classList.remove("active");
            item.classList.add("completed");
            if (dot) dot.className = "step-status-dot completed";
            
            const desc = item.querySelector(".step-desc");
            if (desc && textDesc) desc.textContent = textDesc;
            
            resolve();
        }, delayMs);
    });
}

// Populate Metrics Box Cards
function updateAllocationMetrics(res) {
    document.getElementById("valOriginalSurplus").textContent = `${res.original_surplus_kg.toLocaleString()} kg`;
    document.getElementById("valWarehouseAlloc").textContent = `${res.allocated_to_warehouses_kg.toLocaleString()} kg`;
    document.getElementById("valMarketAlloc").textContent = `${res.allocated_to_markets_kg.toLocaleString()} kg`;
    document.getElementById("valUnallocated").textContent = `${res.unallocated_quantity_kg.toLocaleString()} kg`;
    
    const costText = res.total_estimated_transport_cost > 0 
        ? `₹ ${res.total_estimated_transport_cost.toLocaleString()}` 
        : "₹ 0.00";
    document.getElementById("valTransportCost").textContent = costText;
}

// Render Booked Warehouse grid details
function renderWarehouseAllocationGrid(plan) {
    const list = document.getElementById("warehousePlanGrid");
    if (!list) return;
    
    list.innerHTML = "";
    
    if (!plan || plan.length === 0) {
        list.innerHTML = '<div class="plan-empty">No warehouses allocated.</div>';
        return;
    }
    
    plan.forEach(item => {
        const t = item.transport;
        const card = document.createElement("div");
        card.className = "warehouse-premium-card booked";
        
        card.innerHTML = `
            <div class="card-top-header">
                <div>
                    <h4>${item.warehouse_name}</h4>
                    <span class="text-secondary">${item.warehouse_id} • ${item.city}</span>
                </div>
                <span class="badge badge-booked">🔒 ${item.booking_status}</span>
            </div>
            
            <div class="storage-type-badge">${item.storage_type || "Dry Storage"}</div>
            
            <div class="wh-details-list">
                <div class="wh-detail-row">
                    <span>Distance:</span>
                    <strong>${item.distance_km.toFixed(2)} km</strong>
                </div>
                <div class="wh-detail-row">
                    <span>Remaining Capacity:</span>
                    <strong>${item.remaining_capacity_kg ? item.remaining_capacity_kg.toLocaleString() : "0"} kg</strong>
                </div>
            </div>
            
            <div class="wh-allocated-box">
                <span>Allocated Surplus:</span>
                <strong>${item.allocated_quantity_kg.toLocaleString()} kg</strong>
            </div>
            
            <div class="wh-transport-subbox">
                <div class="wh-transport-header">
                    <span>🚚 ${t.vehicle_type}</span>
                    <strong>ID: ${t.transport_id}</strong>
                </div>
                <div class="wh-transport-details">
                    <span>Trips: ${t.trips_required}</span>
                    <span>Cost: ₹ ${t.estimated_cost.toLocaleString()}</span>
                </div>
            </div>
        `;
        list.appendChild(card);
    });
}

// Render Market Shipment grid details
function renderMarketPlanGrid(plan) {
    const list = document.getElementById("marketPlanGrid");
    if (!list) return;
    
    list.innerHTML = "";
    
    if (!plan || plan.length === 0) {
        list.innerHTML = '<div class="plan-empty">No market demand shipments allocated.</div>';
        return;
    }
    
    plan.forEach(item => {
        const card = document.createElement("div");
        card.className = "market-premium-card dispatched";
        
        card.innerHTML = `
            <div class="market-header-group">
                <div>
                    <h4>${item.market_name}</h4>
                    <span class="text-secondary">${item.market_id} • ${item.city}</span>
                </div>
                <span class="badge badge-dispatch">${item.shipment_status || "DISPATCH PLANNED"}</span>
            </div>
            
            <div class="market-detail-grid">
                <div class="market-detail-item">
                    <span>Market Type:</span>
                    <strong>${item.market_type || "APMC Market"}</strong>
                </div>
                <div class="market-detail-item">
                    <span>Distance:</span>
                    <strong>${item.distance_km.toFixed(2)} km</strong>
                </div>
            </div>
            
            <div class="market-allocated-alert">
                <span>Shipment Cargo:</span>
                <strong>${item.allocated_quantity_kg.toLocaleString()} kg</strong>
            </div>
        `;
        list.appendChild(card);
    });
}

// Render Transport Grid details
function renderTransportScheduleGrid(res) {
    const list = document.getElementById("transportPlanGrid");
    if (!list) return;
    
    list.innerHTML = "";
    
    // Extract unique transport dispatches from both plans
    const dispatches = [];
    
    res.warehouse_plan.forEach(item => {
        const t = item.transport;
        if (!dispatches.some(d => d.transport_id === t.transport_id)) {
            dispatches.push({
                transport_id: t.transport_id,
                vehicle_type: t.vehicle_type,
                capacity_kg: t.capacity_kg,
                cost_per_km: t.cost_per_km,
                trips: t.trips_required,
                distance_km: item.distance_km,
                cost: t.estimated_cost
            });
        }
    });
    
    res.market_plan.forEach(item => {
        const t = item.transport;
        if (!dispatches.some(d => d.transport_id === t.transport_id)) {
            dispatches.push({
                transport_id: t.transport_id,
                vehicle_type: t.vehicle_type,
                capacity_kg: t.capacity_kg,
                cost_per_km: t.cost_per_km,
                trips: t.trips_required,
                distance_km: item.distance_km,
                cost: t.estimated_cost
            });
        }
    });
    
    if (dispatches.length === 0) {
        list.innerHTML = '<div class="plan-empty">No transport dispatches assigned yet.</div>';
        return;
    }
    
    dispatches.forEach(item => {
        const card = document.createElement("div");
        card.className = "transport-premium-card";
        
        card.innerHTML = `
            <div class="transport-header">
                <span>🚚 ${item.vehicle_type}</span>
                <span class="text-secondary">${item.transport_id}</span>
            </div>
            
            <div class="transport-detail-grid">
                <div class="transport-detail-item">
                    <span>Capacity:</span>
                    <strong>${item.capacity_kg.toLocaleString()} kg</strong>
                </div>
                <div class="transport-detail-item">
                    <span>Distance:</span>
                    <strong>${item.distance_km.toFixed(2)} km</strong>
                </div>
                <div class="transport-detail-item">
                    <span>Trips Req:</span>
                    <strong>${item.trips}</strong>
                </div>
            </div>
            
            <div class="transport-cost-alert">
                <span>Freight Rate (${item.cost_per_km}/km):</span>
                <strong>₹ ${item.cost.toLocaleString()}</strong>
            </div>
        `;
        list.appendChild(card);
    });
}

// Render Final Summary Action Banner
function renderFinalActionSummaryCard(res) {
    const container = document.getElementById("finalActionCard");
    if (!container) return;
    
    const isFull = res.unallocated_quantity_kg === 0;
    
    container.className = `glass-card final-action-summary-card ${isFull ? '' : 'partial'}`;
    
    const tripsCount = res.warehouse_plan.reduce((sum, item) => sum + item.transport.trips_required, 0) + 
                       res.market_plan.reduce((sum, item) => sum + item.transport.trips_required, 0);
    
    container.innerHTML = `
        <div class="summary-header">
            <div class="summary-icon-check">${isFull ? '✓' : '⚠'}</div>
            <div>
                <h3>${isFull ? 'SURPLUS FULLY ALLOCATED' : 'PARTIAL LOGISTICS ALLOCATION'}</h3>
                <p class="text-secondary">${res.original_surplus_kg.toLocaleString()} kg crop surplus dispatch schedule finalized.</p>
            </div>
        </div>
        
        <div class="summary-grid">
            <div class="summary-item">
                <span>Storage Booked:</span>
                <strong>${res.allocated_to_warehouses_kg.toLocaleString()} kg</strong>
            </div>
            <div class="summary-item">
                <span>Market Dispatches:</span>
                <strong>${res.allocated_to_markets_kg.toLocaleString()} kg</strong>
            </div>
            <div class="summary-item">
                <span>Total Trucks Trips:</span>
                <strong>${tripsCount} trips</strong>
            </div>
            <div class="summary-item">
                <span>Freight Expense:</span>
                <strong>₹ ${res.total_estimated_transport_cost.toLocaleString()}</strong>
            </div>
        </div>
        
        <div class="summary-message">
            ${res.message || "Surplus allocation completed successfully."}
        </div>
    `;
}

// Fetch road route coordinates from public OSRM endpoint
async function getRoadRoute(startLat, startLng, endLat, endLng) {
    // Coordinate validation
    if (startLat < -90 || startLat > 90 || endLat < -90 || endLat > 90 ||
        startLng < -180 || startLng > 180 || endLng < -180 || endLng > 180) {
        console.error("Invalid coordinates for routing:", { startLat, startLng, endLat, endLng });
        return null;
    }
    
    // OSRM expects: longitude,latitude;longitude,latitude
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`OSRM HTTP error: ${response.status}`);
        }
        const data = await response.json();
        if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
            throw new Error(`OSRM routing code: ${data.code}`);
        }
        
        const coords = data.routes[0].geometry.coordinates; // Array of [longitude, latitude]
        // Convert [longitude, latitude] to [latitude, longitude] for Leaflet
        const leafletCoords = coords.map(c => [c[1], c[0]]);
        
        const routeDistanceKm = data.routes[0].distance / 1000;
        const routeDurationMins = data.routes[0].duration / 60;
        
        return {
            coordinates: leafletCoords,
            distance_km: routeDistanceKm,
            duration_mins: routeDurationMins
        };
    } catch (error) {
        console.warn("OSRM routing failed, route will not be drawn:", error);
        return null;
    }
}

// Clear map coordinates and draw new ones using actual road routes
async function updateMapRoutesVisuals(farmLat, farmLng, whPlan, mktPlan) {
    if (!lMap || !warehouseMarkersLayer || !marketMarkersLayer || !routeLayer) return;
    
    if (markersLayer) markersLayer.clearLayers();
    warehouseMarkersLayer.clearLayers();
    marketMarkersLayer.clearLayers();
    routeLayer.clearLayers();
    
    // Validate farm coordinates
    if (farmLat < -90 || farmLat > 90 || farmLng < -180 || farmLng > 180) {
        console.error("Invalid Farm coordinates:", farmLat, farmLng);
        return;
    }
    
    // Drop farm marker
    drawFarmMarker(farmLat, farmLng);
    
    const bounds = [[farmLat, farmLng]];
    
    // Warehouse route dispatches (Only for booked/allocated destinations)
    const whRoutingPromises = whPlan.map(async item => {
        if (item.latitude && item.longitude) {
            const whLatLng = [item.latitude, item.longitude];
            
            // Validate warehouse coordinates
            if (item.latitude < -90 || item.latitude > 90 || item.longitude < -180 || item.longitude > 180) {
                console.warn("Skipping warehouse due to invalid coordinates:", item);
                return;
            }
            
            bounds.push(whLatLng);
            
            const whIcon = L.divIcon({
                className: 'wh-leaflet-icon',
                html: '<div style="background-color: #22c55e; width: 14px; height: 14px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 10px #22c55e;"></div>',
                iconSize: [14, 14],
                iconAnchor: [7, 7]
            });
            
            // Fetch OSRM road geometry
            const routeInfo = await getRoadRoute(farmLat, farmLng, item.latitude, item.longitude);
            
            let popupContent = `
                <b>${item.warehouse_id}</b><br>
                ${item.warehouse_name}<br><br>
                Allocated:<br>
                <b>${item.allocated_quantity_kg.toLocaleString()} kg</b><br><br>
                Distance:<br>
                <b>${item.distance_km.toFixed(2)} km</b><br><br>
                Status:<br>
                <b>BOOKED</b>
            `;
            
            if (routeInfo) {
                popupContent += `<br><br>Road Distance: <b>${routeInfo.distance_km.toFixed(2)} km</b><br>Est. Travel Time: <b>${Math.round(routeInfo.duration_mins)} mins</b>`;
                
                // Draw green road-following geometry route
                L.polyline(routeInfo.coordinates, {
                    color: '#22c55e',
                    weight: 4,
                    opacity: 0.85,
                    dashArray: '5, 8'
                }).addTo(routeLayer);
            } else {
                popupContent += `<br><br><span style="color:#ef4444;font-size:10px;font-weight:700;">Road route unavailable</span>`;
            }
            
            L.marker(whLatLng, { icon: whIcon })
                .bindPopup(popupContent)
                .addTo(warehouseMarkersLayer);
        }
    });
    
    // Market route dispatches (Only for allocated destinations)
    const mktRoutingPromises = mktPlan.map(async item => {
        if (item.latitude && item.longitude) {
            const mktLatLng = [item.latitude, item.longitude];
            
            // Validate market coordinates
            if (item.latitude < -90 || item.latitude > 90 || item.longitude < -180 || item.longitude > 180) {
                console.warn("Skipping market due to invalid coordinates:", item);
                return;
            }
            
            bounds.push(mktLatLng);
            
            const mktIcon = L.divIcon({
                className: 'mkt-leaflet-icon',
                html: '<div style="background-color: #3b82f6; width: 14px; height: 14px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 10px #3b82f6;"></div>',
                iconSize: [14, 14],
                iconAnchor: [7, 7]
            });
            
            // Fetch OSRM road geometry
            const routeInfo = await getRoadRoute(farmLat, farmLng, item.latitude, item.longitude);
            
            let popupContent = `
                <b>${item.market_id}</b><br>
                ${item.market_name}<br><br>
                Allocated:<br>
                <b>${item.allocated_quantity_kg.toLocaleString()} kg</b><br><br>
                Demand:<br>
                <b>${(item.allocated_quantity_kg + (item.remaining_demand_kg || 0)).toLocaleString()} kg</b><br><br>
                Status:<br>
                <b>DISPATCH PLANNED</b>
            `;
            
            if (routeInfo) {
                popupContent += `<br><br>Road Distance: <b>${routeInfo.distance_km.toFixed(2)} km</b><br>Est. Travel Time: <b>${Math.round(routeInfo.duration_mins)} mins</b>`;
                
                // Draw blue/purple road-following geometry route
                L.polyline(routeInfo.coordinates, {
                    color: '#3b82f6',
                    weight: 4,
                    opacity: 0.85,
                    dashArray: '2, 6'
                }).addTo(routeLayer);
            } else {
                popupContent += `<br><br><span style="color:#ef4444;font-size:10px;font-weight:700;">Road route unavailable</span>`;
            }
            
            L.marker(mktLatLng, { icon: mktIcon })
                .bindPopup(popupContent)
                .addTo(marketMarkersLayer);
        }
    });
    
    // Fetch OSRM routing in parallel
    await Promise.all([...whRoutingPromises, ...mktRoutingPromises]);
    
    // Resize map boundary containing markers
    if (bounds.length > 1 && lMap) {
        lMap.fitBounds(bounds, { padding: [40, 40] });
    }
}

// Reset Local and Database state
async function resetAgent4Inventory() {
    if (!confirm("Are you sure you want to reset the warehouse inventories to their original state?")) {
        return;
    }
    
    // Toggle Empty state view back on
    document.getElementById("agent4EmptyState").classList.remove("hidden");
    document.getElementById("agent4Dashboard").classList.add("hidden");
    
    // Reset values in empty state panel
    document.getElementById("emptyStateSurplusText").textContent = "Waiting for Agent 3...";
    
    // Reset Empty State Status Badge to Yellow/Pending
    const badge = document.querySelector("#agent4EmptyState .empty-state-status-badge");
    if (badge) {
        badge.style.background = "rgba(234, 179, 8, 0.08)";
        badge.style.border = "1px solid rgba(234, 179, 8, 0.25)";
        const dot = badge.querySelector(".status-dot-blink");
        if (dot) {
            dot.style.backgroundColor = "var(--ph)";
            dot.style.boxShadow = "0 0 8px var(--ph)";
        }
        const text = badge.querySelector(".status-text");
        if (text) {
            text.textContent = "● READY";
            text.style.color = "#facc15";
        }
    }
    
    // Reset expected surplus inputs
    document.getElementById("expectedSurplus").value = 100000;
    
    // Clear Map Layers (except initial farm marker)
    if (markersLayer) markersLayer.clearLayers();
    if (routesLayer) routesLayer.clearLayers();
    if (warehouseMarkersLayer) warehouseMarkersLayer.clearLayers();
    if (marketMarkersLayer) marketMarkersLayer.clearLayers();
    if (routeLayer) routeLayer.clearLayers();
    drawFarmMarker(12.9716, 79.1596);
    if (lMap) lMap.setView([12.9716, 79.1596], 11);
    
    // Reset local database state
    currentWarehousesMock = JSON.parse(JSON.stringify(originalWarehousesMock));
    renderWarehouseInventoryGrid();
    
    if (!USE_MOCK_AGENT4) {
        try {
            await fetch(`${API_URL}/agent4/reset-inventory`, { method: "POST" });
        } catch (e) {
            console.error("Backend reset call failed:", e);
        }
    }
    
    // Reset pipeline display highlight (keep completion step at Agent 3 prediction complete)
    setPipelineStep(3);
}

// ============================================================
// AUTHENTICATION LOGIC & INTERFACE ACTIONS
// ============================================================

const DEFAULT_FARMER_PROFILE = {
    name: "Demo Farmer",
    email: "farmer@example.com",
    mobile: "9876543210",
    farmerId: "FARM001",
    farmArea: 5,
    crop: "Tomato",
    kycType: "Farmer ID",
    verificationReference: "FARM-KYC-4821",
    password: "password123"
};

// Switch visible auth cards
window.showCard = function(cardId) {
    document.querySelectorAll(".auth-card").forEach(card => card.classList.add("hidden"));
    const targetCard = document.getElementById(cardId);
    if (targetCard) targetCard.classList.remove("hidden");
    
    // Reset forms error tags on swap
    document.querySelectorAll(".error-feedback").forEach(err => err.textContent = "");
    
    // Reset Forgot Steps back to Step 1
    if (cardId === 'forgotCard') {
        document.getElementById("forgotStep1").classList.remove("hidden");
        document.getElementById("forgotStep2").classList.add("hidden");
        document.getElementById("forgotStep3").classList.add("hidden");
        document.getElementById("forgotIdentifier").value = "";
        document.getElementById("forgotOtp").value = "";
    }
};

// Clear error fields helper
function clearFormErrors() {
    document.querySelectorAll(".error-feedback").forEach(err => err.textContent = "");
}

// Handle login submissions
window.handleLogin = function() {
    clearFormErrors();
    const identifier = document.getElementById("loginIdentifier").value.trim();
    const password = document.getElementById("loginPassword").value;
    
    const profiles = JSON.parse(localStorage.getItem("farmerProfiles") || "[]");
    
    const matchedFarmer = profiles.find(p => p.email === identifier || p.mobile === identifier);
    
    if (!matchedFarmer) {
        document.getElementById("errLoginIdentifier").textContent = "Farmer account not found with this email/mobile.";
        return;
    }
    
    if (matchedFarmer.password !== password) {
        document.getElementById("errLoginPassword").textContent = "Incorrect password. Please try again.";
        return;
    }
    
    // Success - establish login session
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("currentFarmer", JSON.stringify(matchedFarmer));
    
    checkAuthSession();
};

// Validate email format helper
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Handle Sign Up registration
window.handleSignUp = function() {
    clearFormErrors();
    
    const name = document.getElementById("signUpName").value.trim();
    const mobile = document.getElementById("signUpMobile").value.trim();
    const email = document.getElementById("signUpEmail").value.trim();
    const password = document.getElementById("signUpPassword").value;
    const confirmPassword = document.getElementById("signUpConfirmPassword").value;
    
    const farmerId = document.getElementById("signUpFarmerId").value.trim();
    const crop = document.getElementById("signUpCrop").value.trim();
    const location = document.getElementById("signUpFarmLocation").value.trim();
    const area = parseFloat(document.getElementById("signUpFarmArea").value);
    
    const kycType = document.getElementById("signUpKycType").value;
    const kycRef = document.getElementById("signUpKycRef").value.trim();
    
    let hasErrors = false;
    
    if (!name) {
        document.getElementById("errSignUpName").textContent = "Full name is required.";
        hasErrors = true;
    }
    if (!mobile) {
        document.getElementById("errSignUpMobile").textContent = "Mobile number is required.";
        hasErrors = true;
    }
    if (!email || !isValidEmail(email)) {
        document.getElementById("errSignUpEmail").textContent = "Please enter a valid email address.";
        hasErrors = true;
    }
    if (password.length < 8) {
        document.getElementById("errSignUpPassword").textContent = "Password must be at least 8 characters.";
        hasErrors = true;
    }
    if (password !== confirmPassword) {
        document.getElementById("errSignUpConfirmPassword").textContent = "Passwords do not match.";
        hasErrors = true;
    }
    if (!farmerId) {
        document.getElementById("errSignUpFarmerId").textContent = "Farmer ID is required.";
        hasErrors = true;
    }
    if (isNaN(area) || area <= 0) {
        document.getElementById("errSignUpFarmArea").textContent = "Farm area must be greater than 0.";
        hasErrors = true;
    }
    if (!crop) {
        document.getElementById("errSignUpCrop").textContent = "Primary crop is required.";
        hasErrors = true;
    }
    if (!kycRef) {
        document.getElementById("errSignUpKycRef").textContent = "Verification reference is required.";
        hasErrors = true;
    }
    
    if (hasErrors) return;
    
    const profiles = JSON.parse(localStorage.getItem("farmerProfiles") || "[]");
    
    // Check duplication
    if (profiles.some(p => p.email === email || p.mobile === mobile)) {
        alert("Farmer account with this email/mobile already exists!");
        return;
    }
    
    // Save profile details
    const newFarmer = {
        name,
        email,
        mobile,
        farmerId,
        crop,
        location,
        farmArea: area,
        kycType,
        verificationReference: kycRef,
        password
    };
    
    profiles.push(newFarmer);
    localStorage.setItem("farmerProfiles", JSON.stringify(profiles));
    
    alert("✓ Farmer account created successfully");
    showCard("loginCard");
};

// Forgot Password Flow vars
let activeForgotEmailMobile = "";

window.sendMockOTP = function() {
    const identifier = document.getElementById("forgotIdentifier").value.trim();
    if (!identifier) return;
    
    const profiles = JSON.parse(localStorage.getItem("farmerProfiles") || "[]");
    const found = profiles.find(p => p.email === identifier || p.mobile === identifier);
    
    if (!found) {
        alert("Account not found. Please register first.");
        return;
    }
    
    activeForgotEmailMobile = identifier;
    document.getElementById("forgotStep1").classList.add("hidden");
    document.getElementById("forgotStep2").classList.remove("hidden");
};

window.verifyMockOTP = function() {
    const otp = document.getElementById("forgotOtp").value.trim();
    if (otp === "123456") {
        document.getElementById("forgotStep2").classList.add("hidden");
        document.getElementById("forgotStep3").classList.remove("hidden");
    } else {
        document.getElementById("errForgotOtp").textContent = "Incorrect OTP. Use demo code 123456";
    }
};

window.resetForgotPwd = function() {
    const password = document.getElementById("forgotNewPassword").value;
    const confirm = document.getElementById("forgotConfirmPassword").value;
    
    if (password.length < 8) {
        document.getElementById("errForgotNewPassword").textContent = "Password must be at least 8 characters.";
        return;
    }
    if (password !== confirm) {
        document.getElementById("errForgotConfirmPassword").textContent = "Passwords do not match.";
        return;
    }
    
    const profiles = JSON.parse(localStorage.getItem("farmerProfiles") || "[]");
    const idx = profiles.findIndex(p => p.email === activeForgotEmailMobile || p.mobile === activeForgotEmailMobile);
    
    if (idx !== -1) {
        profiles[idx].password = password;
        localStorage.setItem("farmerProfiles", JSON.stringify(profiles));
        alert("Password reset successfully!");
        showCard("loginCard");
    }
};

// Logout Function
window.handleLogout = function() {
    localStorage.setItem("isLoggedIn", "false");
    localStorage.removeItem("currentFarmer");
    
    // Re-check session state to toggle viewports
    checkAuthSession();
};

// Close dropdown and toggle profile details modal
window.showProfileModal = function(type) {
    document.getElementById("profileDropdownMenu").classList.add("hidden");
    const modal = document.getElementById("infoModal");
    const title = document.getElementById("modalTitle");
    const body = document.getElementById("modalBodyContent");
    
    const farmer = JSON.parse(localStorage.getItem("currentFarmer") || "{}");
    
    if (type === "profile") {
        title.textContent = "Farmer Profile Details";
        body.innerHTML = `
            <div class="modal-info-list">
                <div class="modal-info-item">
                    <span>Full Name:</span>
                    <strong>${farmer.name || 'Demo Farmer'}</strong>
                </div>
                <div class="modal-info-item">
                    <span>Email Address:</span>
                    <strong>${farmer.email || 'farmer@example.com'}</strong>
                </div>
                <div class="modal-info-item">
                    <span>Mobile Number:</span>
                    <strong>${farmer.mobile || '9876543210'}</strong>
                </div>
                <div class="modal-info-item">
                    <span>KYC Type:</span>
                    <strong>${farmer.kycType || 'Farmer ID'}</strong>
                </div>
                <div class="modal-info-item">
                    <span>Reference ID:</span>
                    <strong>${farmer.verificationReference || 'FARM-KYC-4821'}</strong>
                </div>
            </div>
        `;
    } else if (type === "farm") {
        title.textContent = "Farm Details";
        body.innerHTML = `
            <div class="modal-info-list">
                <div class="modal-info-item">
                    <span>Farmer / Farm ID:</span>
                    <strong>${farmer.farmerId || 'FARM001'}</strong>
                </div>
                <div class="modal-info-item">
                    <span>Farm Location (City):</span>
                    <strong>${farmer.location || 'Vellore'}</strong>
                </div>
                <div class="modal-info-item">
                    <span>Total Farm Area:</span>
                    <strong>${farmer.farmArea || 5} acres</strong>
                </div>
                <div class="modal-info-item">
                    <span>Primary Crop:</span>
                    <strong>${farmer.crop || 'Tomato'}</strong>
                </div>
            </div>
        `;
    }
    modal.classList.remove("hidden");
};

window.closeInfoModal = function() {
    document.getElementById("infoModal").classList.add("hidden");
};

// Profile dropmenu click trigger
document.addEventListener("click", function(event) {
    const trigger = document.getElementById("profileMenuTrigger");
    const menu = document.getElementById("profileDropdownMenu");
    
    if (trigger && menu) {
        if (trigger.contains(event.target)) {
            menu.classList.toggle("hidden");
        } else if (!menu.contains(event.target)) {
            menu.classList.add("hidden");
        }
    }
});

// Update profile details dynamically in header and stats bar
function updateDashboardFarmerHeader(farmer) {
    const fIdEl = document.getElementById("farmId");
    if (fIdEl) fIdEl.textContent = farmer.farmerId;
    
    const cropEl = document.getElementById("crop");
    if (cropEl) cropEl.textContent = farmer.crop;
    
    const nameEl = document.getElementById("headerFarmerName");
    if (nameEl) nameEl.textContent = farmer.name;
    
    const idEl = document.getElementById("headerFarmId");
    if (idEl) idEl.textContent = "Farm ID: " + farmer.farmerId;
    
    const dropdownName = document.getElementById("dropdownFarmerName");
    if (dropdownName) dropdownName.textContent = farmer.name;
    
    const dropdownEmail = document.getElementById("dropdownFarmerEmail");
    if (dropdownEmail) dropdownEmail.textContent = farmer.email;
}

// Session authentication gate check on load
let appInitialized = false;

function checkAuthSession() {
    // Establish demo default profiles in localstorage if empty
    if (!localStorage.getItem("farmerProfiles")) {
        localStorage.setItem("farmerProfiles", JSON.stringify([DEFAULT_FARMER_PROFILE]));
    }
    
    const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";
    
    if (isLoggedIn) {
        let currentFarmer = null;
        try {
            currentFarmer = JSON.parse(localStorage.getItem("currentFarmer"));
        } catch (e) {}
        
        if (!currentFarmer) {
            currentFarmer = DEFAULT_FARMER_PROFILE;
            localStorage.setItem("currentFarmer", JSON.stringify(currentFarmer));
        }
        
        // Update UI details
        updateDashboardFarmerHeader(currentFarmer);
        
        // Display dashboard
        document.getElementById("authContainer").classList.add("hidden");
        document.getElementById("dashboardContainer").classList.remove("hidden");
        
        // Run full system initialization
        if (!appInitialized) {
            initMockTelemetry();
            connectWebSocket();
            initAgent4();
            appInitialized = true;
        }
    } else {
        // Display Login panel
        document.getElementById("authContainer").classList.remove("hidden");
        document.getElementById("dashboardContainer").classList.add("hidden");
    }
}

// Start Session check on load
checkAuthSession();

// ============================================================
// GOVERNMENT RELIEF CHATBOT LOGIC
// ============================================================

const USE_MOCK_RELIEF = false;

let reliefLanguage = "English";

// Select Language Toggle
window.setReliefLanguage = function(lang) {
    reliefLanguage = lang;
    document.querySelectorAll(".lang-toggle-group .btn-lang").forEach(btn => {
        if (btn.getAttribute("data-lang") === lang) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });
};

// Insert starter prompts
window.insertPromptKeyword = function(keyword) {
    const input = document.getElementById("reliefMessageInput");
    if (!input) return;
    
    let text = "";
    if (keyword === "Flood Damage") {
        text = "My crop was damaged due to flooding and heavy rain in Tamil Nadu. What government relief schemes may be relevant?";
    } else if (keyword === "Drought") {
        text = "My rice crop is affected by drought in Tamil Nadu. What government assistance may be relevant?";
    } else if (keyword === "Pest / Disease") {
        text = "My crop is affected by pests and disease. What government support schemes may be relevant?";
    } else if (keyword === "Crop Loss") {
        text = "I suffered significant crop loss due to a natural disaster in Tamil Nadu. What relief schemes may be relevant?";
    } else if (keyword === "Financial Support") {
        text = "I am a farmer in Tamil Nadu looking for government financial assistance. What schemes may be relevant?";
    }
    
    input.value = text;
    // Auto-send for quick action
    sendReliefMessage();
};

// Set demo scenarios
window.useDemoPrompt = function(promptText) {
    const input = document.getElementById("reliefMessageInput");
    if (input) {
        input.value = promptText;
        sendReliefMessage();
    }
};

// Append message bubbles helper
function appendChatMessage(senderName, messageText, isUser, schemes = []) {
    const chatArea = document.getElementById("reliefChatArea");
    if (!chatArea) return;
    
    const msgDiv = document.createElement("div");
    msgDiv.className = `chat-message ${isUser ? 'user-message' : 'bot-message'}`;
    
    let senderHtml = `<div class="message-sender">${isUser ? '👤 Farmer' : '🤖 GreenNova Assistant'}</div>`;
    let bubbleHtml = `<div class="message-bubble">${messageText}</div>`;
    
    // Render Matched Schemes cards under the bot bubble if they exist
    let schemesHtml = "";
    if (!isUser && schemes && schemes.length > 0) {
        schemesHtml += `<div class="matched-schemes-wrapper">`;
        schemes.forEach(s => {
            const level = s.level || "Central / State";
            const score = s.relevance_score ? `Relevance Score: ${s.relevance_score}` : "Relevant Match";
            const docsList = s.documents.map(d => `<li>• ${d}</li>`).join("");
            
            schemesHtml += `
                <div class="scheme-card-item">
                    <h4>🏛️ ${s.scheme_name}</h4>
                    <div class="scheme-badge-row">
                        <span class="scheme-badge-item">${s.category}</span>
                        <span class="scheme-badge-item">${level}</span>
                        <span class="scheme-badge-item" style="color: #34d399;">✓ ${score}</span>
                    </div>
                    
                    <div class="scheme-detail-block">
                        <span>Description:</span>
                        <p>${s.description}</p>
                    </div>
                    <div class="scheme-detail-block">
                        <span>💰 Assistance:</span>
                        <p>${s.assistance}</p>
                    </div>
                    <div class="scheme-detail-block">
                        <span>📄 Required Documents:</span>
                        <ul class="scheme-docs-list">
                            ${docsList}
                        </ul>
                    </div>
                    <div class="scheme-detail-block">
                        <span>📝 How to Apply:</span>
                        <p>${s.application_method}</p>
                    </div>
                    
                    ${s.official_source ? `
                        <a href="${s.official_source}" target="_blank" class="btn-scheme-link">
                            🔗 Verify Official Information
                        </a>
                    ` : ""}
                </div>
            `;
        });
        schemesHtml += `</div>`;
    }
    
    msgDiv.innerHTML = senderHtml + bubbleHtml + schemesHtml;
    chatArea.appendChild(msgDiv);
    
    // Auto-scroll chat area
    chatArea.scrollTop = chatArea.scrollHeight;
}

// Send relief request to server / mock handler
window.sendReliefMessage = async function() {
    const input = document.getElementById("reliefMessageInput");
    const sendBtn = document.getElementById("btnSendRelief");
    if (!input || !sendBtn) return;
    
    const message = input.value.trim();
    if (!message) return;
    
    // Disable inputs
    input.disabled = true;
    sendBtn.disabled = true;
    
    // 1. Append User Message Bubble
    appendChatMessage("Farmer", message, true);
    input.value = "";
    
    // 2. Append Loading Status Bubble
    const chatArea = document.getElementById("reliefChatArea");
    const loadingDiv = document.createElement("div");
    loadingDiv.className = "chat-message bot-message relief-loading-indicator";
    loadingDiv.innerHTML = `
        <div class="message-sender">🤖 GreenNova Assistant</div>
        <div class="relief-loading-bubble">
            <span>🌾 Analyzing your situation...</span>
            <div class="loading-dots">
                <div class="loading-dot"></div>
                <div class="loading-dot"></div>
                <div class="loading-dot"></div>
            </div>
        </div>
    `;
    chatArea.appendChild(loadingDiv);
    chatArea.scrollTop = chatArea.scrollHeight;
    
    // Wait slightly for natural flow feel
    await new Promise(r => setTimeout(r, 800));
    
    let responseText = "";
    let matchedSchemes = [];
    let isFallback = false;
    
    if (USE_MOCK_RELIEF) {
        // Run Client-Side local mock matcher
        const mockResult = getClientSideMockRelief(message, reliefLanguage);
        responseText = mockResult.message;
        matchedSchemes = mockResult.matched_schemes;
        isFallback = true;
    } else {
        try {
            const res = await fetch(`${API_URL}/relief/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: message, language: reliefLanguage })
            });
            
            if (!res.ok) {
                throw new Error("Relief assistant server responded with HTTP error code " + res.status);
            }
            
            const data = await res.json();
            responseText = data.message;
            matchedSchemes = data.matched_schemes || [];
            isFallback = data.fallback || false;
            
        } catch (e) {
            console.error("FastAPI chatbot service failed, using client-side fallback:", e);
            // Fallback response inside browser context
            const mockResult = getClientSideMockRelief(message, reliefLanguage);
            responseText = `⚠️ Government Relief Assistant is currently offline. Showing local demo information:\n\n${mockResult.message}`;
            matchedSchemes = mockResult.matched_schemes;
            isFallback = true;
        }
    }
    
    // 3. Remove Loading Indicator
    const loader = document.querySelector(".relief-loading-indicator");
    if (loader) loader.remove();
    
    // 4. Append Bot Message Bubble & Scheme Cards
    appendChatMessage("Assistant", responseText, false, matchedSchemes);
    
    // Re-enable inputs
    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
};

// Client Side Mock matching logic helper
function getClientSideMockRelief(query, lang) {
    const text_lower = query.toLowerCase();
    
    let matched_schemes = [];
    let message = "";
    
    // Local schemes matching criteria
    const hasRain = text_lower.includes("rain") || text_lower.includes("flood") || text_lower.includes("vella");
    const hasDrought = text_lower.includes("drought") || text_lower.includes("varatchi") || text_lower.includes("dry") || text_lower.includes("water");
    const hasPests = text_lower.includes("pest") || text_lower.includes("disease") || text_lower.includes("insect") || text_lower.includes("blight");
    const hasFinancial = text_lower.includes("financial") || text_lower.includes("money") || text_lower.includes("loan") || text_lower.includes("pension") || text_lower.includes("kisan");

    // Standard central/state schemes copies for client offline usage
    const pmfby = {
        scheme_id: "SC001",
        scheme_name: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
        category: "Crop Insurance",
        level: "Central",
        assistance: "Financial compensation for estimated crop yield loss. Premium contribution is capped at 1.5% to 2% of sum insured.",
        eligibility: ["Farmers who have sown notified crops in notified areas during the designated crop season."],
        documents: ["Aadhaar Card", "Land Adangal/Chitta", "Sowing Certificate", "Bank Passbook"],
        application_method: "Apply online through the National Crop Insurance Portal or cooperative PACS.",
        description: "Yield-based crop insurance covering crop failure due to natural calamities.",
        official_source: "https://pmfby.gov.in/"
    };
    
    const sdrf = {
        scheme_id: "SC003",
        scheme_name: "Tamil Nadu State Disaster Response Fund (SDRF) Crop Damage Relief",
        category: "Disaster Relief",
        level: "Tamil Nadu",
        assistance: "Relief assistance is subject to official damage assessment and applicable State disaster relief norms.",
        eligibility: ["Crop damage must be 33% and above due to flood, drought, cyclone."],
        documents: ["Land Adangal record certified by VAO", "VAO loss report", "Aadhaar Card copy", "Bank passbook photocopy"],
        application_method: "Submit details to local VAO for joint field verification.",
        description: "Immediate state input subsidy designed to support farmers during crop failure.",
        official_source: "https://www.tn.gov.in/department/1"
    };

    const pmksy = {
        scheme_id: "SC005",
        scheme_name: "Pradhan Mantri Krishi Sinchayee Yojana (PMKSY) - Micro Irrigation",
        category: "Irrigation",
        level: "Central",
        assistance: "Drip system subsidies. In Tamil Nadu, up to 100% subsidy is provided for small/marginal farmers.",
        eligibility: ["Farmers having cultivable land with irrigation source."],
        documents: ["Aadhaar Card", "Land Chitta/Patta document", "Well/Borewell certificate"],
        application_method: "Register through the Hortinet portal or block agricultural engineering extension.",
        description: "Drip and sprinkler irrigation subsidy.",
        official_source: "https://pmksy.gov.in/"
    };

    const pmkisan = {
        scheme_id: "SC002",
        scheme_name: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
        category: "Financial Support",
        level: "Central",
        assistance: "Direct income support of ₹ 6,000 per year, paid in three equal installments.",
        eligibility: ["Farmer families with cultivable landholdings in their names."],
        documents: ["Aadhaar Card", "Land Patta Documents", "Bank Account details"],
        application_method: "Self-register on PM-Kisan portal.",
        description: "Direct financial assistance helping small and marginal farmers meet input expenses.",
        official_source: "https://pmkisan.gov.in/"
    };

    // Determine matched items
    if (hasRain) {
        matched_schemes = [pmfby, sdrf];
        if (lang === "Tamil") {
            message = "உங்கள் பகுதியில் பெய்த கனமழை மற்றும் வெள்ளத்தால் ஏற்பட்ட தக்காளி பயிர் சேதத்திற்கு, நீங்கள் SDRF இழப்பீடு அல்லது PMFBY பயிர் காப்பீடு பெற தகுதி பெறலாம். தகுதி சரிபார்ப்புக்கு கிராம நிர்வாக அலுவலரை (VAO) தொடர்பு கொள்ளவும்.";
        } else if (lang === "Tanglish") {
            message = "Heavy rain matrum flood nala unga tomato crop damage aayirundha, neenga SDRF support or PMFBY crop insurance apply panna mudiyum. Blocks Agri extension office verify panni steps follow pannunga.";
        } else {
            message = "Based on your crop loss due to heavy rainfall and flood, you may be eligible for inputs relief under the State Disaster Response Fund (SDRF) or PMFBY crop insurance. Contact your Village Administrative Officer (VAO) to begin verification.";
        }
    } else if (hasDrought) {
        matched_schemes = [pmfby, pmksy];
        if (lang === "Tamil") {
            message = "வறட்சி காரணமாக ஏற்பட்ட நெல் பயிர் பாதிப்பிற்கு, நீங்கள் PMFBY காப்பீடு பெறலாம். மேலும் சொட்டு நீர் பாசன முறைகளை அமைக்க PMKSY மூலம் 100% வரை மானியம் பெறலாம்.";
        } else if (lang === "Tanglish") {
            message = "Varatchi nala unga rice cultivation dry aayirundha PMFBY insurance help panna mudiyum. Irrigation system drip set panna PMKSY subsidy match pannungaa.";
        } else {
            message = "For drought conditions affecting rice cultivation, crop insurance under PMFBY covers potential yield loss. Additionally, you can apply for drip irrigation subsidies under PMKSY to optimize water resources.";
        }
    } else if (hasPests) {
        matched_schemes = [pmfby];
        if (lang === "Tamil") {
            message = "பூச்சி மற்றும் நோய் தாக்குதலால் ஏற்படும் பயிர் இழப்பிற்கு PMFBY காப்பீடு வரம்பிற்குள் நிவாரணம் கோரலாம். விரிவான தகவல்களுக்கு வேளாண் விரிவாக்க மையத்தை அணுகவும்.";
        } else if (lang === "Tanglish") {
            message = "Pest attack and blight disease attack kaga local insurance PMFBY apply panna mudiyum. Extension centers consult panni pest inputs claim verify panni follow pannunga.";
        } else {
            message = "Localized crop damage due to severe pest infestations or plant blight is covered under PMFBY localized risk clauses. Reach out to the block agricultural officer for expert pest management inspections.";
        }
    } else if (hasFinancial) {
        matched_schemes = [pmkisan];
        if (lang === "Tamil") {
            message = "விபாயிகளின் நிதித் தேவைகளுக்காக PM-KISAN திட்டம் மூலம் ஆண்டிற்கு ₹6,000 நேரடி உதவித் தொகை வழங்கப்படுகிறது. தகுதியான நில உரிமையாளர்கள் இதற்கு விண்ணப்பிக்கலாம்.";
        } else if (lang === "Tanglish") {
            message = "Farmers inputs finance support-kaga PM-KISAN direct bank transfer ₹6000 balance kudukudhu. Self register panna CSC extension check pannikonga.";
        } else {
            message = "Direct financial support of ₹6,000 per year is distributed under the PM-KISAN scheme to landholding farmer families. You can self-register using Aadhaar and Land documents.";
        }
    } else {
        matched_schemes = [pmkisan];
        if (lang === "Tamil") {
            message = "உங்கள் கேள்விக்கு குறிப்பிட்ட நிவாரணத் திட்டங்கள் எதுவும் பொருந்தவில்லை. எனினும், விவசாயிகளுக்கு பொதுவாக வழங்கப்படும் பிரதம மந்திரி கிசான் உதவித் திட்டத்தின் விபரங்கள் கீழே தரப்பட்டுள்ளன.";
        } else if (lang === "Tanglish") {
            message = "Sariyaana schemes unga keywords ku match aagala. Direct help general finance schemes direct details keezha clear-ah display pannirukken.";
        } else {
            message = "No specific natural disaster relief schemes matched your terms. Below are details for PM-KISAN, which offers direct agricultural input support to verified landholding farmers.";
        }
    }
    
    return {
        message: message,
        matched_schemes: matched_schemes
    };
}

// Bind text area keydown listener
document.addEventListener("DOMContentLoaded", function() {
    const inputEl = document.getElementById("reliefMessageInput");
    if (inputEl) {
        inputEl.addEventListener("keydown", function(event) {
            if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                sendReliefMessage();
            }
        });
    }
});