
def investigate_incident(incident):
    severity = incident["severity"]
    description = incident["description"].lower()

    if "down" in description:
        return {
            "root_cause": "The service is unavailable or has stopped responding.",
            "severity": severity,
            "impact": "Users may be unable to access the service.",
            "recommendation": "Check service logs, inspect the container, and restart the service after verification.",
            "recovery_action": "Restart the affected service after approval."
        }

    elif "degraded" in description:
        return {
            "root_cause": "The service is running but experiencing degraded performance.",
            "severity": severity,
            "impact": "Users may experience slow responses or intermittent failures.",
            "recommendation": "Inspect CPU, memory and application logs to identify resource bottlenecks.",
            "recovery_action": "Investigate resource usage and apply an approved remediation."
        }

    return {
        "root_cause": "The incident requires further investigation.",
        "severity": severity,
        "impact": "Unknown",
        "recommendation": "Review application logs and monitoring metrics.",
        "recovery_action": "Wait for investigation and human approval."
    }
