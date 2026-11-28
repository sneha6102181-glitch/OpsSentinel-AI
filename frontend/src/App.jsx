
import { useEffect, useState } from "react";
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import {
  Activity, LayoutDashboard, AlertTriangle, Search, ShieldCheck,
  Server, RefreshCw, Clock, Cpu, MemoryStick, CheckCircle2,
  CircleAlert, Zap
} from "lucide-react";
import "./App.css";

const API = "http://localhost:8000";
const PROMETHEUS = "http://localhost:9090";

function App() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [health, setHealth] = useState("Checking");
  const [incidents, setIncidents] = useState([]);
  const [cpuData, setCpuData] = useState([]);
  const [memoryData, setMemoryData] = useState([]);
  const [metricsStatus, setMetricsStatus] = useState("Loading");
  const [lastUpdated, setLastUpdated] = useState("--:--");
  const [loading, setLoading] = useState(false);

  const [investigation, setInvestigation] = useState(null);
  const [investigationError, setInvestigationError] = useState("");
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  async function loadMetrics() {
    try {
      const end = Math.floor(Date.now() / 1000);
      const start = end - 900;

      async function queryPrometheus(query) {
        const params = new URLSearchParams({
          query,
          start: String(start),
          end: String(end),
          step: "15"
        });

        const response = await fetch(
          `${PROMETHEUS}/api/v1/query_range?${params}`
        );

        if (!response.ok) throw new Error("Prometheus request failed");

        const json = await response.json();
        return json.data?.result?.[0]?.values || [];
      }

      const [cpu, memory] = await Promise.all([
        queryPrometheus('rate(process_cpu_seconds_total[1m]) * 100'),
        queryPrometheus('process_resident_memory_bytes / 1024 / 1024')
      ]);

      setCpuData(cpu.map(([time, value]) => ({
        time: new Date(Number(time) * 1000).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        }),
        value: Number(value)
      })));

      setMemoryData(memory.map(([time, value]) => ({
        time: new Date(Number(time) * 1000).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        }),
        value: Number(value)
      })));

      setMetricsStatus(cpu.length || memory.length ? "Connected" : "No data");
    } catch (error) {
      console.error("Prometheus connection:", error);
      setMetricsStatus("Unavailable");
    }
  }

  async function loadData() {
    setLoading(true);

    try {
      const [healthRes, incidentRes] = await Promise.all([
        fetch(`${API}/health`),
        fetch(`${API}/incidents`)
      ]);

      if (!healthRes.ok || !incidentRes.ok) {
        throw new Error("Backend request failed");
      }

      const healthData = await healthRes.json();
      const incidentData = await incidentRes.json();

      setHealth(healthData.status);
      setIncidents(incidentData.incidents || []);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (error) {
      console.error("Backend connection:", error);
      setHealth("Offline");
    }

    await loadMetrics();
    setLoading(false);
  }

  async function loadInvestigation() {
    setInvestigation(null);
    setInvestigationError("");

    try {
      const response = await fetch(`${API}/investigate`);

      if (!response.ok) {
        throw new Error("Investigation request failed");
      }

      const data = await response.json();
      setInvestigation(data);
    } catch (error) {
      setInvestigationError(error.message);
    }
  }

  async function requestRecovery() {
    setRecoveryLoading(true);
    setRecoveryMessage("");

    try {
      const response = await fetch(`${API}/recovery/request`, {
        method: "POST"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Recovery request failed");
      }

      setRecoveryMessage(
        data.message || data.status || "Recovery request submitted."
      );
    } catch (error) {
      setRecoveryMessage(error.message);
    }

    setRecoveryLoading(false);
  }

  async function approveRecovery(incidentId) {
    setRecoveryLoading(true);
    setRecoveryMessage("");

    try {
      const params = new URLSearchParams({
        approved: "true",
        approved_by: "dashboard-user"
      });

      const response = await fetch(
        `${API}/recovery/approve/${incidentId}?${params}`,
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Recovery approval failed");
      }

      setRecoveryMessage(
        data.message || data.recovery_status || "Recovery completed."
      );

      await loadData();
    } catch (error) {
      setRecoveryMessage(error.message);
    }

    setRecoveryLoading(false);
  }

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 15000);
    return () => clearInterval(timer);
  }, []);

  const activeCount = incidents.filter(
    (item) => item.status !== "resolved"
  ).length;

  const resolvedCount = incidents.filter(
    (item) => item.status === "resolved"
  ).length;

  const averageMemory = memoryData.length
    ? memoryData[memoryData.length - 1].value.toFixed(1)
    : "--";

  const averageCpu = cpuData.length
    ? cpuData[cpuData.length - 1].value.toFixed(2)
    : "--";

  const latestActiveIncident = incidents.find(
    (item) => item.status !== "resolved"
  );

  const incidentTrend = (() => {
    const days = {};

    incidents.forEach((incident) => {
      const date = incident.created_at
        ? new Date(incident.created_at).toLocaleDateString([], {
            month: "short",
            day: "numeric"
          })
        : "Unknown";

      days[date] = (days[date] || 0) + 1;
    });

    return Object.entries(days).map(([date, count]) => ({
      date,
      incidents: count
    }));
  })();

  const navigation = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Incidents", icon: AlertTriangle },
    { name: "Investigation", icon: Search },
    { name: "Recovery", icon: ShieldCheck }
  ];

  function navigate(name) {
    setActiveTab(name);

    if (name === "Investigation") {
      loadInvestigation();
    }

    if (name === "Recovery") {
      setRecoveryMessage("");
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Zap size={23} /></div>
          <div>
            <h2>OpsSentinel<span> AI</span></h2>
            <small>INTELLIGENT OPERATIONS</small>
          </div>
        </div>

        <div className="nav-caption">WORKSPACE</div>

        <nav className="nav-list">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-link ${activeTab === name ? "active" : ""}`}
              onClick={() => navigate(name)}
            >
              <Icon size={19} />
              <span>{name}</span>
              {name === "Incidents" && activeCount > 0 && (
                <b className="nav-badge">{activeCount}</b>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="environment-card">
            <span className="pulse-dot" />
            <div>
              <strong>Demo environment</strong>
              <small>Local infrastructure</small>
            </div>
          </div>
          <p className="version-text">OPSSENTINEL · VERSION 1.0</p>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <div className="breadcrumb">Workspace / {activeTab}</div>
            <h1>{activeTab}</h1>
          </div>

          <div className="top-actions">
            <div className={`api-pill ${health === "healthy" ? "online" : "offline"}`}>
              <span className="pulse-dot" />
              API {health}
            </div>
            <button className="refresh-btn" onClick={loadData} disabled={loading}>
              <RefreshCw size={16} className={loading ? "spin" : ""} />
              Refresh
            </button>
            <div className="user-avatar">S</div>
          </div>
        </header>

        {activeTab === "Overview" && (
          <div className="page-content">
            <section className="welcome-row">
              <div>
                <h2>Infrastructure overview <span>✦</span></h2>
                <p>Monitor services, investigate incidents and track system health.</p>
              </div>
              <div className="live-tag"><span className="pulse-dot" /> LIVE MONITORING</div>
            </section>

            <section className="stats-grid">
              <div className="stat-card">
                <div className="stat-heading">
                  <span>Service health</span>
                  <div className="stat-icon blue"><Activity size={19} /></div>
                </div>
                <h2 className={health === "healthy" ? "green" : "red"}>
                  {health === "healthy" ? "Healthy" : health}
                </h2>
                <p>FastAPI backend status</p>
                <div className="stat-foot"><CheckCircle2 size={14} /> Live health check</div>
              </div>

              <div className="stat-card">
                <div className="stat-heading">
                  <span>Active incidents</span>
                  <div className="stat-icon orange"><AlertTriangle size={19} /></div>
                </div>
                <h2>{activeCount}</h2>
                <p>Unresolved incidents</p>
                <div className="stat-foot"><CircleAlert size={14} /> Live database records</div>
              </div>

              <div className="stat-card">
                <div className="stat-heading">
                  <span>CPU usage</span>
                  <div className="stat-icon purple"><Cpu size={19} /></div>
                </div>
                <h2>{averageCpu}<small> %</small></h2>
                <p>Latest Prometheus sample</p>
                <div className="stat-foot"><Activity size={14} /> {metricsStatus}</div>
              </div>

              <div className="stat-card">
                <div className="stat-heading">
                  <span>Memory usage</span>
                  <div className="stat-icon green"><MemoryStick size={19} /></div>
                </div>
                <h2>{averageMemory}<small> MB</small></h2>
                <p>Latest process memory</p>
                <div className="stat-foot"><Activity size={14} /> {metricsStatus}</div>
              </div>
            </section>

            <section className="charts-grid">
              <div className="panel chart-panel">
                <div className="panel-heading">
                  <div>
                    <h3>CPU utilization</h3>
                    <p>Prometheus · Last 15 minutes</p>
                  </div>
                  <span className="chart-unit">PERCENT</span>
                </div>
                {cpuData.length ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <AreaChart data={cpuData}>
                      <defs>
                        <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5b9cff" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#5b9cff" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#263449" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="time" stroke="#8290a5" tickLine={false} axisLine={false} />
                      <YAxis stroke="#8290a5" tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ background: "#111d2e", border: "1px solid #34445c", borderRadius: 10 }} />
                      <Area type="monotone" dataKey="value" stroke="#5b9cff" strokeWidth={2.5} fill="url(#cpuGradient)" isAnimationActive />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="chart-empty">
                    <Activity size={28} />
                    <strong>{metricsStatus === "Unavailable" ? "Prometheus unavailable" : "Waiting for CPU metrics"}</strong>
                    <span>Real CPU samples will appear here when Prometheus is connected.</span>
                  </div>
                )}
              </div>

              <div className="panel chart-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Memory utilization</h3>
                    <p>Prometheus · Last 15 minutes</p>
                  </div>
                  <span className="chart-unit">MB</span>
                </div>
                {memoryData.length ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <LineChart data={memoryData}>
                      <CartesianGrid stroke="#263449" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="time" stroke="#8290a5" tickLine={false} axisLine={false} />
                      <YAxis stroke="#8290a5" tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ background: "#111d2e", border: "1px solid #34445c", borderRadius: 10 }} />
                      <Line type="monotone" dataKey="value" stroke="#39d6a0" strokeWidth={2.5} dot={false} isAnimationActive />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="chart-empty">
                    <MemoryStick size={28} />
                    <strong>{metricsStatus === "Unavailable" ? "Prometheus unavailable" : "Waiting for memory metrics"}</strong>
                    <span>Real memory samples will appear here when Prometheus is connected.</span>
                  </div>
                )}
              </div>
            </section>

            <section className="lower-grid">
              <div className="panel">
                <div className="panel-heading">
                  <div>
                    <h3>Incident activity</h3>
                    <p>Recorded incidents by date</p>
                  </div>
                  <span className="chart-unit">DATABASE</span>
                </div>
                {incidentTrend.length ? (
                  <ResponsiveContainer width="100%" height={190}>
                    <BarChart data={incidentTrend}>
                      <CartesianGrid stroke="#263449" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="date" stroke="#8290a5" tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} stroke="#8290a5" tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ background: "#111d2e", border: "1px solid #34445c", borderRadius: 10 }} />
                      <Bar dataKey="incidents" fill="#a78bfa" radius={[5, 5, 0, 0]} isAnimationActive />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="chart-empty compact">
                    <AlertTriangle size={25} />
                    <strong>No incident activity yet</strong>
                    <span>Simulated incidents will appear here.</span>
                  </div>
                )}
              </div>

              <div className="panel services-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Infrastructure services</h3>
                    <p>Local service components</p>
                  </div>
                  <span className="chart-unit">STATUS</span>
                </div>

                <div className="service-row">
                  <div className="service-logo api-logo"><Server size={18} /></div>
                  <div className="service-details"><strong>OpsSentinel API</strong><small>FastAPI · Port 8000</small></div>
                  <span className={`service-status ${health === "healthy" ? "good" : "bad"}`}>{health}</span>
                </div>
                <div className="service-row">
                  <div className="service-logo prometheus-logo">P</div>
                  <div className="service-details"><strong>Prometheus</strong><small>Metrics · Port 9090</small></div>
                  <span className={`service-status ${metricsStatus === "Connected" ? "good" : "bad"}`}>{metricsStatus}</span>
                </div>
                <div className="service-row">
                  <div className="service-logo grafana-logo">G</div>
                  <div className="service-details"><strong>Grafana</strong><small>Visualization · Port 3000</small></div>
                  <span className="service-status good">Running*</span>
                </div>
                <p className="service-note">* Grafana status is based on the configured local service, not a live health check.</p>
              </div>
            </section>

            <section className="panel incidents-panel">
              <div className="panel-heading">
                <div>
                  <h3>Recent incidents</h3>
                  <p>Latest events from the incident database</p>
                </div>
                <button className="view-all" onClick={() => navigate("Incidents")}>View all →</button>
              </div>

              {incidents.length === 0 ? (
                <div className="empty-state">No incidents recorded yet.</div>
              ) : (
                <div className="table-wrap">
                  <div className="table-header">
                    <span>INCIDENT</span><span>SERVICE</span><span>SEVERITY</span><span>STATUS</span>
                  </div>
                  {incidents.slice(0, 5).map((incident) => (
                    <div className="table-row" key={incident.incident_id}>
                      <strong>INC-{String(incident.incident_id).padStart(3, "0")}</strong>
                      <span>{incident.service}</span>
                      <span className={`severity ${incident.severity}`}>{incident.severity}</span>
                      <span className={`incident-status ${incident.status}`}>{incident.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="last-updated"><Clock size={13} /> Last updated: {lastUpdated} · Auto-refresh every 15 seconds</div>
          </div>
        )}

        {activeTab === "Incidents" && (
          <div className="page-content">
            <section className="panel page-panel">
              <div className="panel-heading">
                <div><h3>Incident management</h3><p>All incidents from the backend database.</p></div>
                <span className="chart-unit">{incidents.length} RECORDS</span>
              </div>
              {incidents.length === 0 ? <div className="empty-state">No incidents recorded.</div> :
                incidents.map((incident) => (
                  <div className="incident-detail" key={incident.incident_id}>
                    <div>
                      <strong>INC-{String(incident.incident_id).padStart(3, "0")}</strong>
                      <p>{incident.description}</p>
                      <small>{incident.service} · {incident.created_at}</small>
                    </div>
                    <span className={`incident-status ${incident.status}`}>{incident.status}</span>
                  </div>
                ))}
            </section>
          </div>
        )}

        {activeTab === "Investigation" && (
          <div className="page-content">
            <section className="panel page-panel">
              <div className="panel-heading">
                <div>
                  <h3>Incident investigation</h3>
                  <p>Root cause analysis and recommended actions.</p>
                </div>
                <span className="chart-unit">RULE-BASED ANALYSIS</span>
              </div>

              {investigationError && (
                <div className="empty-state">{investigationError}</div>
              )}

              {!investigation && !investigationError && (
                <div className="empty-state">Loading investigation...</div>
              )}

              {investigation && (
                <>
                  <div className="incident-detail">
                    <div>
                      <strong>INC-{String(investigation.incident_id).padStart(3, "0")}</strong>
                      <p>{investigation.service}</p>
                    </div>
                    <span className={`severity ${investigation.analysis.severity}`}>
                      {investigation.analysis.severity}
                    </span>
                  </div>

                  <div className="investigation-grid">
                    <div className="investigation-card">
                      <h3>Root cause</h3>
                      <p>{investigation.analysis.root_cause}</p>
                    </div>

                    <div className="investigation-card">
                      <h3>Business impact</h3>
                      <p>{investigation.analysis.impact}</p>
                    </div>

                    <div className="investigation-card">
                      <h3>Recommended action</h3>
                      <p>{investigation.analysis.recommendation}</p>
                    </div>

                    <div className="investigation-card">
                      <h3>Recovery action</h3>
                      <p>{investigation.analysis.recovery_action}</p>
                    </div>
                  </div>

                  <button className="refresh-btn" onClick={loadInvestigation}>
                    <RefreshCw size={15} /> Re-run investigation
                  </button>
                </>
              )}
            </section>
          </div>
        )}

        {activeTab === "Recovery" && (
          <div className="page-content">
            <section className="panel page-panel">
              <div className="panel-heading">
                <div>
                  <h3>Recovery center</h3>
                  <p>Human-approved incident recovery workflow.</p>
                </div>
                <span className="chart-unit">APPROVAL REQUIRED</span>
              </div>

              {latestActiveIncident ? (
                <>
                  <div className="incident-detail">
                    <div>
                      <strong>INC-{String(latestActiveIncident.incident_id).padStart(3, "0")}</strong>
                      <p>{latestActiveIncident.service}</p>
                      <small>{latestActiveIncident.description}</small>
                    </div>
                    <span className={`severity ${latestActiveIncident.severity}`}>
                      {latestActiveIncident.severity}
                    </span>
                  </div>

                  <div className="investigation-card recovery-card">
                    <h3>Recovery procedure</h3>
                    <p>
                      A recovery action can be requested and approved for this incident.
                      Review the incident before proceeding.
                    </p>

                    <div className="recovery-actions">
                      <button
                        className="refresh-btn"
                        onClick={requestRecovery}
                        disabled={recoveryLoading}
                      >
                        <ShieldCheck size={16} />
                        Request recovery
                      </button>

                      <button
                        className="approve-btn"
                        onClick={() => approveRecovery(latestActiveIncident.incident_id)}
                        disabled={recoveryLoading}
                      >
                        <CheckCircle2 size={16} />
                        Approve recovery
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  No active incidents require recovery.
                </div>
              )}

              {recoveryLoading && (
                <div className="empty-state">Processing recovery request...</div>
              )}

              {recoveryMessage && (
                <div className="recovery-message">{recoveryMessage}</div>
              )}

              <p className="service-note">
                Demo environment: recovery is simulated and does not restart a real Docker container.
                Approval is not authenticated in this demo.
              </p>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
