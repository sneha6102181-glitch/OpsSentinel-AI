
from prometheus_fastapi_instrumentator import Instrumentator
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.database import (
    initialize_database,
    create_incident,
    get_active_incident,
    update_incident,
    resolve_incident,
    get_all_incidents
)

from app.logger import log_event, log_recovery
from app.investigator import investigate_incident
from app.recovery import request_recovery, approve_recovery


app = FastAPI(title="OpsSentinel AI")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
Instrumentator().instrument(app).expose(app)

service_state = "healthy"

# Initialize SQLite database
initialize_database()


@app.get("/")
def home():
    return {
        "project": "OpsSentinel AI",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": service_state
    }


@app.get("/service/status")
def service_status():
    return {
        "service": "OpsSentinel Demo Service",
        "status": service_state
    }


@app.post("/simulate/{state}")
def simulate_failure(state: str) -> dict[str, str]:
    global service_state

    allowed_states = ["healthy", "degraded", "down"]

    if state not in allowed_states:
        raise HTTPException(
            status_code=400,
            detail="Invalid service state"
        )

    service_state = state

    active_incident = get_active_incident()

    if state == "healthy":

        if active_incident:
            resolve_incident(
                active_incident["incident_id"],
                datetime.now(timezone.utc).isoformat()
            )

            log_event(
                "INCIDENT_RESOLVED",
                "OpsSentinel Demo Service",
                "resolved",
                "Service recovered successfully"
            )

    else:
        severity = "high" if state == "down" else "medium"
        description = f"Service is currently {state}"

        if active_incident:
            update_incident(
                active_incident["incident_id"],
                severity,
                description
            )

            log_event(
                "INCIDENT_UPDATED",
                "OpsSentinel Demo Service",
                severity,
                description
            )

        else:
            create_incident(
                "OpsSentinel Demo Service",
                severity,
                "open",
                description,
                datetime.now(timezone.utc).isoformat()
            )

            log_event(
                "INCIDENT_CREATED",
                "OpsSentinel Demo Service",
                severity,
                description
            )

    return {
        "message": "Service state changed",
        "status": service_state
    }


@app.get("/incidents")
def get_incidents():
    all_incidents = get_all_incidents()

    return {
        "total_incidents": len(all_incidents),
        "incidents": all_incidents
    }


@app.get("/investigate")
def investigate():
    active_incident = get_active_incident()

    if not active_incident:
        return {
            "message": "No active incidents to investigate"
        }

    analysis = investigate_incident(active_incident)

    return {
        "incident_id": active_incident["incident_id"],
        "service": active_incident["service"],
        "analysis": analysis
    }


@app.post("/recovery/request")
def recovery_request():
    active_incident = get_active_incident()

    result = request_recovery(active_incident)

    return result


@app.post("/recovery/approve/{incident_id}")
def recovery_approve(
    incident_id: int,
    approved: bool,
    approved_by: str
):
    global service_state

    incident = get_active_incident()

    if not incident or incident["incident_id"] != incident_id:
        raise HTTPException(
            status_code=404,
            detail="Active incident not found"
        )

    result = approve_recovery(incident_id, approved)

    if result["status"] != "approved":
        return result

    # Controlled simulated recovery
    service_state = "healthy"

    resolve_incident(
        incident_id,
        datetime.now(timezone.utc).isoformat()
    )

    log_event(
        "RECOVERY_EXECUTED",
        incident["service"],
        "approved",
        "Service recovered after human approval"
    )

    log_recovery(
        incident_id,
        approved_by,
        "restart_service",
        "completed"
    )

    result["recovery_status"] = "completed"
    result["service_status"] = service_state

    return result
