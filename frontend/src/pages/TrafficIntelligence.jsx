import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { LuInfo } from "react-icons/lu";

const COLORS = ["#00C8FF", "#FFB020", "#7C6BFF", "#20D6A1", "#FF3B4F"];

export default function TrafficIntelligence({ analytics, loading, error }) {
  if (loading && !analytics) {
    return (
      <div className="rg-grid-2">
        <div className="rg-skeleton" style={{ height: 220 }} />
        <div className="rg-skeleton" style={{ height: 220 }} />
      </div>
    );
  }
  if (error && !analytics) {
    return (
      <div className="rg-card" style={{ borderColor: "var(--red-border)" }}>
        <strong>Traffic Intelligence Unavailable:</strong> {error}
      </div>
    );
  }
  const summary = analytics?.summary || {};
  const vehicleDist = analytics?.vehicle_distribution || [];
  const daily = analytics?.daily_timeline || [];
  const statusBreak = analytics?.status_breakdown || [];
  const confDist = analytics?.confidence_distribution || [];

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Traffic Intelligence</h1>
          <p className="rg-page-desc">
            Historical detection analytics, vehicle category appearances, and incident trends derived directly from SQLite records.
          </p>
        </div>
        <span className="rg-badge cyan">
          <LuInfo size={13} />
          Frame-level category appearances (no unverified tracking/speed claims)
        </span>
      </div>

      <div className="rg-grid-4" style={{ marginBottom: 16 }}>
        <div className="rg-card">
          <div className="rg-tel-k">Total Analyzed Runs</div>
          <div className="rg-kpi-val" style={{ marginTop: 6 }}>{summary.total_records ?? 0}</div>
          <div className="rg-kpi-sub">{summary.unique_files_count ?? 0} distinct filenames</div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Accident Detection Rate</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--red)" }}>
            {summary.accident_rate_pct ?? 0}%
          </div>
          <div className="rg-kpi-sub">{summary.accidents_detected ?? 0} accident / {summary.clear_records ?? 0} clear</div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Vehicle Appearances</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--cyan)" }}>
            {summary.total_vehicle_appearances ?? 0}
          </div>
          <div className="rg-kpi-sub">Across captured evidence frames</div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Avg. Non-Zero Confidence</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--green)" }}>
            {summary.avg_confidence ?? 0}%
          </div>
          <div className="rg-kpi-sub">Accident avg: {summary.avg_accident_confidence ?? 0}%</div>
        </div>
      </div>

      <div className="rg-grid-2" style={{ marginBottom: 16 }}>
        <div className="rg-card">
          <div className="rg-card-head">
            <div>
              <div className="rg-card-title">Daily Analysis &amp; Incident Activity</div>
              <div className="rg-card-sub">Grouped by recorded date in accidents.db</div>
            </div>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="tiTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00C8FF" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#00C8FF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="tiAcc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF3B4F" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#FF3B4F" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
                <YAxis tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
                <Tooltip contentStyle={{ background: "#0F1724", border: "1px solid rgba(0,200,255,0.3)", borderRadius: 8 }} />
                <Legend />
                <Area type="monotone" dataKey="total" name="Videos Analyzed" stroke="#00C8FF" fill="url(#tiTotal)" strokeWidth={2} />
                <Area type="monotone" dataKey="accidents" name="Accidents Detected" stroke="#FF3B4F" fill="url(#tiAcc)" strokeWidth={2} />
                <Area type="monotone" dataKey="alerts" name="Alerts Sent" stroke="#20D6A1" fill="none" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rg-card">
          <div className="rg-card-head">
            <div>
              <div className="rg-card-title">Vehicle Category Appearances</div>
              <div className="rg-card-sub">YOLOv8n COCO classes captured in incident frames</div>
            </div>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vehicleDist} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#8492A6", fontSize: 12 }} stroke="transparent" />
                <YAxis tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
                <Tooltip contentStyle={{ background: "#0F1724", border: "1px solid rgba(0,200,255,0.3)", borderRadius: 8 }} />
                <Bar dataKey="count" name="Frame Appearances" radius={[6, 6, 0, 0]}>
                  {vehicleDist.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rg-grid-2">
        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">Recorded Confidence Distribution</div>
          </div>
          <div style={{ height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={confDist} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="range" tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
                <YAxis tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
                <Tooltip contentStyle={{ background: "#0F1724", border: "1px solid rgba(0,200,255,0.3)", borderRadius: 8 }} />
                <Bar dataKey="count" name="Records" fill="#7C6BFF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">Detection Outcome Breakdown</div>
          </div>
          <div style={{ height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusBreak}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={4}
                  stroke="none"
                >
                  <Cell fill="#FF3B4F" />
                  <Cell fill="#20D6A1" />
                </Pie>
                <Tooltip contentStyle={{ background: "#0F1724", border: "1px solid rgba(0,200,255,0.3)", borderRadius: 8 }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

