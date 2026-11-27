
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException

from app.database import (
    initialize_database,
    create_incident,
    get_active_incident,
    update_incident,
    resolve_incident,
    get_all_incidents
)

from app.logger import log_event


app = FastAPI(title="OpsSentinel AI")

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
        "status": "healthy"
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

    # Handle service recovery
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

    # Handle service failure
    else:
        severity = "high" if state == "down" else "medium"

        description = f"Service is currently {state}"

        # Update existing incident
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

        # Create new incident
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
