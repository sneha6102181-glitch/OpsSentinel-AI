import sqlite3
from pathlib import Path

DATABASE_PATH = Path(__file__).resolve().parent.parent / "ops_sentinel.db"


def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS incidents (
            incident_id INTEGER PRIMARY KEY AUTOINCREMENT,
            service TEXT NOT NULL,
            severity TEXT NOT NULL,
            status TEXT NOT NULL,
            description TEXT NOT NULL,
            created_at TEXT NOT NULL,
            resolved_at TEXT
        )
    """)

    connection.commit()
    connection.close()
def create_incident(service, severity, status, description, created_at):
    connection = get_connection()

    cursor = connection.execute(
        """
        INSERT INTO incidents
        (service, severity, status, description, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (service, severity, status, description, created_at)
    )

    connection.commit()
    incident_id = cursor.lastrowid
    connection.close()

    return incident_id


def get_active_incident():
    connection = get_connection()

    incident = connection.execute(
        "SELECT * FROM incidents WHERE status = 'open' LIMIT 1"
    ).fetchone()

    connection.close()

    return dict(incident) if incident else None


def update_incident(incident_id, severity, description):
    connection = get_connection()

    connection.execute(
        """
        UPDATE incidents
        SET severity = ?, description = ?
        WHERE incident_id = ?
        """,
        (severity, description, incident_id)
    )

    connection.commit()
    connection.close()


def resolve_incident(incident_id, resolved_at):
    connection = get_connection()

    connection.execute(
        """
        UPDATE incidents
        SET status = 'resolved', resolved_at = ?
        WHERE incident_id = ?
        """,
        (resolved_at, incident_id)
    )

    connection.commit()
    connection.close()


def get_all_incidents():
    connection = get_connection()

    incidents = connection.execute(
        "SELECT * FROM incidents ORDER BY incident_id"
    ).fetchall()

    connection.close()

    return [dict(incident) for incident in incidents]