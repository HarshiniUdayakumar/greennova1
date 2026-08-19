from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from pathlib import Path
from math import radians, sin, cos, sqrt, atan2, ceil
import pandas as pd
import threading

router = APIRouter(
    prefix="/agent4",
    tags=["Agent 4 - Action & Actuator"]
)

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR.parent / "data"

WAREHOUSE_FILE = DATA_DIR / "warehouses.csv"
MARKET_FILE = DATA_DIR / "markets.csv"
TRANSPORT_FILE = DATA_DIR / "transport.csv"

lock = threading.Lock()

# --------------------------------------------------
# LOAD DATA
# --------------------------------------------------

def load_data():

    if not WAREHOUSE_FILE.exists():
        raise FileNotFoundError(f"Missing {WAREHOUSE_FILE}")

    if not MARKET_FILE.exists():
        raise FileNotFoundError(f"Missing {MARKET_FILE}")

    if not TRANSPORT_FILE.exists():
        raise FileNotFoundError(f"Missing {TRANSPORT_FILE}")

    warehouses = pd.read_csv(WAREHOUSE_FILE)
    markets = pd.read_csv(MARKET_FILE)
    transports = pd.read_csv(TRANSPORT_FILE)

    numeric_columns = [
        "latitude",
        "longitude",
        "total_capacity_kg",
        "current_stock_kg",
        "available_capacity_kg"
    ]

    for col in numeric_columns:
        if col in warehouses.columns:
            warehouses[col] = pd.to_numeric(
                warehouses[col], errors="coerce"
            )

    for col in [
        "latitude",
        "longitude",
        "daily_demand_kg",
        "available_demand_kg"
    ]:
        if col in markets.columns:
            markets[col] = pd.to_numeric(
                markets[col], errors="coerce"
            )

    for col in [
        "capacity_kg",
        "cost_per_km",
        "max_distance_km"
    ]:
        if col in transports.columns:
            transports[col] = pd.to_numeric(
                transports[col], errors="coerce"
            )

    warehouses = warehouses.fillna(0)
    markets = markets.fillna(0)
    transports = transports.fillna(0)

    return warehouses, markets, transports


warehouses, markets, transports = load_data()

# Keep original state for reset
original_warehouses = warehouses.copy(deep=True)
original_markets = markets.copy(deep=True)


# --------------------------------------------------
# REQUEST MODEL
# --------------------------------------------------

class AllocationRequest(BaseModel):

    farm_latitude: float = Field(..., ge=-90, le=90)

    farm_longitude: float = Field(..., ge=-180, le=180)

    expected_surplus_kg: float = Field(None, gt=0)

    surplus_kg: float = Field(None, gt=0)


# --------------------------------------------------
# HAVERSINE DISTANCE
# --------------------------------------------------

def haversine(lat1, lon1, lat2, lon2):

    R = 6371.0

    lat1 = radians(lat1)
    lon1 = radians(lon1)

    lat2 = radians(lat2)
    lon2 = radians(lon2)

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        sin(dlat / 2) ** 2
        +
        cos(lat1)
        * cos(lat2)
        * sin(dlon / 2) ** 2
    )

    c = 2 * atan2(sqrt(a), sqrt(1 - a))

    return R * c


# --------------------------------------------------
# TRANSPORT SELECTION
# --------------------------------------------------

def select_transport(quantity, distance):

    available = transports[
        transports["availability"]
        .astype(str)
        .str.lower()
        .isin(["available", "yes", "true", "1"])
    ].copy()

    if available.empty:
        return None

    # Vehicle must be able to travel the distance
    available = available[
        available["max_distance_km"] >= distance
    ]

    if available.empty:
        return None

    best_vehicle = None
    best_cost = float("inf")

    for _, vehicle in available.iterrows():

        capacity = float(vehicle["capacity_kg"])

        if capacity <= 0:
            continue

        trips = ceil(quantity / capacity)

        cost = (
            distance
            * float(vehicle["cost_per_km"])
            * trips
        )

        if cost < best_cost:

            best_cost = cost

            best_vehicle = {
                "transport_id": str(vehicle["transport_id"]),
                "vehicle_type": str(vehicle["vehicle_type"]),
                "capacity_kg": capacity,
                "cost_per_km": float(vehicle["cost_per_km"]),
                "trips_required": trips,
                "estimated_cost": round(cost, 2)
            }

    return best_vehicle


# --------------------------------------------------
# AGENT 4 ALLOCATION
# --------------------------------------------------

@router.post("/allocate")
def allocate_surplus(request: AllocationRequest):

    global warehouses
    global markets

    with lock:
        surplus = request.expected_surplus_kg if request.expected_surplus_kg is not None else request.surplus_kg
        if surplus is None or surplus <= 0:
            raise HTTPException(status_code=400, detail="Expected surplus (expected_surplus_kg) must be provided and greater than 0")

        remaining = float(surplus)

        warehouse_plan = []
        market_plan = []

        warehouse_total = 0
        market_total = 0
        transport_total = 0

        # ==========================================
        # FIND WAREHOUSES
        # ==========================================
        warehouse_candidates = []

        for index, warehouse in warehouses.iterrows():
            status = str(warehouse["status"]).lower()
            available_capacity = float(warehouse["available_capacity_kg"])

            if (
                status in ["active", "available", "open", "booked"]
                and available_capacity > 0
            ):
                distance = haversine(
                    request.farm_latitude,
                    request.farm_longitude,
                    float(warehouse["latitude"]),
                    float(warehouse["longitude"])
                )
                warehouse_candidates.append(
                    (
                        distance,
                        index,
                        warehouse
                    )
                )

        warehouse_candidates.sort(key=lambda x: x[0])

        # ==========================================
        # ALLOCATE TO WAREHOUSES
        # ==========================================
        for distance, index, warehouse in warehouse_candidates:
            if remaining <= 0:
                break

            available_capacity = float(warehouse["available_capacity_kg"])
            quantity = min(remaining, available_capacity)

            if quantity <= 0:
                continue

            transport = select_transport(quantity, distance)
            if transport is None:
                continue

            stock_before = float(warehouse["current_stock_kg"])
            capacity_before = available_capacity

            # UPDATE INVENTORY
            warehouses.loc[index, "current_stock_kg"] = stock_before + quantity
            warehouses.loc[index, "available_capacity_kg"] = capacity_before - quantity
            warehouses.loc[index, "status"] = "BOOKED"

            stock_after = stock_before + quantity
            capacity_after = capacity_before - quantity

            warehouse_plan.append({
                "warehouse_id": str(warehouse["warehouse_id"]),
                "warehouse_name": str(warehouse["warehouse_name"]),
                "city": str(warehouse["city"]),
                "latitude": float(warehouse["latitude"]),
                "longitude": float(warehouse["longitude"]),
                "distance_km": round(distance, 2),
                "allocated_quantity_kg": round(quantity, 2),
                "booking_status": "BOOKED",
                "remaining_capacity_kg": round(capacity_after, 2),
                "storage_type": str(warehouse.get("storage_type", "Dry Storage")),
                "transport": {
                    "transport_id": transport["transport_id"],
                    "vehicle_type": transport["vehicle_type"],
                    "capacity_kg": transport["capacity_kg"],
                    "cost_per_km": transport["cost_per_km"],
                    "trips_required": transport["trips_required"],
                    "estimated_cost": transport["estimated_cost"]
                },
                "transport_cost": transport["estimated_cost"]
            })

            remaining -= quantity
            warehouse_total += quantity
            transport_total += transport["estimated_cost"]

        # ==========================================
        # ALLOCATE REMAINING TO MARKETS
        # ==========================================
        if remaining > 0:
            market_candidates = []

            for index, market in markets.iterrows():
                status = str(market["status"]).lower()
                demand = float(market["available_demand_kg"])

                if (
                    status in ["active", "available", "open"]
                    and demand > 0
                ):
                    distance = haversine(
                        request.farm_latitude,
                        request.farm_longitude,
                        float(market["latitude"]),
                        float(market["longitude"])
                    )
                    market_candidates.append(
                        (
                            distance,
                            index,
                            market
                        )
                    )

            market_candidates.sort(key=lambda x: x[0])

            for distance, index, market in market_candidates:
                if remaining <= 0:
                    break

                demand_before = float(market["available_demand_kg"])
                quantity = min(remaining, demand_before)

                if quantity <= 0:
                    continue

                transport = select_transport(quantity, distance)
                if transport is None:
                    continue

                # UPDATE MARKET DEMAND
                markets.loc[index, "available_demand_kg"] = demand_before - quantity
                demand_after = demand_before - quantity

                market_plan.append({
                    "market_id": str(market["market_id"]),
                    "market_name": str(market["market_name"]),
                    "city": str(market["city"]),
                    "latitude": float(market["latitude"]),
                    "longitude": float(market["longitude"]),
                    "distance_km": round(distance, 2),
                    "allocated_quantity_kg": round(quantity, 2),
                    "remaining_demand_kg": round(demand_after, 2),
                    "market_type": str(market.get("market_type", "APMC Market")),
                    "transport": {
                        "transport_id": transport["transport_id"],
                        "vehicle_type": transport["vehicle_type"],
                        "capacity_kg": transport["capacity_kg"],
                        "cost_per_km": transport["cost_per_km"],
                        "trips_required": transport["trips_required"],
                        "estimated_cost": transport["estimated_cost"]
                    },
                    "transport_cost": transport["estimated_cost"]
                })

                remaining -= quantity
                market_total += quantity
                transport_total += transport["estimated_cost"]

        # ==========================================
        # FINAL RESPONSE
        # ==========================================
        return {
            "agent": "Agent 4",
            "name": "Action & Actuator Agent",
            "status": "completed",
            "action": "SURPLUS_ALLOCATION",
            "allocation_required": True,
            "farm_id": "FARM001",
            "farm_location": {
                "latitude": request.farm_latitude,
                "longitude": request.farm_longitude
            },
            "original_surplus_kg": round(surplus, 2),
            "allocated_to_warehouses_kg": round(warehouse_total, 2),
            "allocated_to_markets_kg": round(market_total, 2),
            "unallocated_quantity_kg": round(remaining, 2),
            "total_estimated_transport_cost": round(transport_total, 2),
            "warehouse_plan": warehouse_plan,
            "market_plan": market_plan,
            "message": (
                "Surplus allocation completed successfully."
                if remaining == 0
                else
                "Partial allocation completed. Some surplus remains unallocated."
            )
        }


# --------------------------------------------------
# VIEW CURRENT INVENTORY
# --------------------------------------------------

@router.get("/warehouses")
def get_warehouses():

    return warehouses.to_dict(orient="records")


# --------------------------------------------------
# VIEW MARKETS
# --------------------------------------------------

@router.get("/markets")
def get_markets():

    return markets.to_dict(orient="records")


# --------------------------------------------------
# VIEW TRANSPORT
# --------------------------------------------------

@router.get("/transports")
def get_transports():

    return transports.to_dict(orient="records")


# --------------------------------------------------
# RESET INVENTORY
# --------------------------------------------------

@router.post("/reset-inventory")
@router.post("/reset")
def reset_inventory():

    global warehouses
    global markets

    with lock:

        warehouses = (
            original_warehouses.copy(
                deep=True
            )
        )

        markets = (
            original_markets.copy(
                deep=True
            )
        )

    return {
        "status": "reset",
        "message":
            "Warehouse inventory and market demand reset successfully."
    }