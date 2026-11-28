# OpsSentinel AI

An AI-assisted DevOps incident monitoring, investigation, and recovery platform.

## Overview

OpsSentinel AI is a DevOps/SRE monitoring project designed to simulate service failures, track incidents, analyze their possible causes, and support human-approved recovery.

## Features

- Incident simulation (Healthy, Degraded, Down)
- Incident creation and history using SQLite
- Automated rule-based incident investigation
- Human-approved recovery workflow
- JSON-based recovery audit logs
- Prometheus metrics collection
- Grafana monitoring dashboard
- Docker containerization
- Automated API testing with Pytest
- GitHub Actions CI pipeline
- Docker image vulnerability scanning using Trivy

## Architecture

```text
             User / Operator
                    |
                    v
             FastAPI Backend
                    |
       +------------+------------+
       |            |            |
       v            v            v
   Incident     Investigation  Recovery
   Management     Engine       Workflow
       |            |            |
       +------------+------------+
                    |
                    v
               SQLite DB
                    |
                    v
             Prometheus Metrics
                    |
                    v
                Grafana

       GitHub Actions CI + Trivy
## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| Database | SQLite |
| Monitoring | Prometheus |
| Dashboard | Grafana |
| Containers | Docker, Docker Compose |
| Testing | Pytest |
| Security | Trivy |
| CI/CD | GitHub Actions |

## Run Locally

Clone the repository:

```bash
git clone https://github.com/sneha6102181-glitch/OpsSentinel-AI.git
cd OpsSentinel-AI
Install dependencies:

pip install -r requirements.txt

Start the application:

uvicorn app.main:app --reload

API documentation: http://localhost:8000/docs

## Run with Docker

docker compose up --build -d

## Monitoring URLs

- FastAPI: http://localhost:8000
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3000

## Run Tests

python -m pytest -v

## Security

Trivy scans the Docker image for HIGH and CRITICAL vulnerabilities through GitHub Actions.

## Future Improvements

- LLM-powered incident analysis
- Real-time alert integration
- Authenticated operator approvals
- Controlled container recovery

## Author

Sneha Srivastav

GitHub: https://github.com/sneha6102181-glitch
