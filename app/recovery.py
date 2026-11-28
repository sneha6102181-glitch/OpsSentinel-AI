
def request_recovery(incident):
    if not incident:
        return {
            "status": "rejected",
            "message": "No active incident found"
        }

    if incident["status"] != "open":
        return {
            "status": "rejected",
            "message": "Incident is not open"
        }

    return {
        "status": "approval_required",
        "incident_id": incident["incident_id"],
        "action": "restart_service",
        "message": "Human approval is required before recovery."
    }


def approve_recovery(incident_id, approved):
    if not approved:
        return {
            "status": "rejected",
            "incident_id": incident_id,
            "message": "Recovery was rejected by the operator."
        }

    return {
        "status": "approved",
        "incident_id": incident_id,
        "action": "restart_service",
        "message": "Recovery action approved."
    }
