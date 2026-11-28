
import logging
import json
from datetime import datetime, timezone

logger = logging.getLogger("OpsSentinel")
logger.setLevel(logging.INFO)

file_handler = logging.FileHandler("ops_sentinel.log")
file_handler.setLevel(logging.INFO)

formatter = logging.Formatter("%(message)s")
file_handler.setFormatter(formatter)

logger.addHandler(file_handler)


def log_event(event, service, severity, description):
    log_data = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "event": event,
        "service": service,
        "severity": severity,
        "description": description
    }

    logger.info(json.dumps(log_data))
def log_recovery(incident_id, approved_by, action, status):
    log_data = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "event": "RECOVERY_AUDIT",
        "incident_id": incident_id,
        "approved_by": approved_by,
        "action": action,
        "status": status
    }

    logger.info(json.dumps(log_data))