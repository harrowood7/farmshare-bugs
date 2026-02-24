"use client";
import { useState, useMemo, useEffect } from "react";

const ALL_STATUSES = ["Triage", "Todo", "Backlog", "In Progress", "In Review", "QA test", "QA  Test", "UAT", "Ready to Deploy", "Deployed", "Done", "Stale", "Duplicate", "Canceled"];
const priorityOrder = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
const statusOrder = { Triage: 0, Todo: 1, "In Progress": 2, "In Review": 3, Backlog: 4, "QA test": 5, "QA  Test": 5, UAT: 6, "Ready to Deploy": 7, Deployed: 8, Done: 8, Stale: 9, Duplicate: 10, Canceled: 11 };
const priorityColors = {
  Urgent: { text: "#dc2626", dot: "#dc2626" },
  High: { text: "#ea580c", dot: "#ea580c" },
  Medium: { text: "#ca8a04", dot: "#ca8a04" },
  Low: { text: "#16a34a", dot: "#16a34a" },
};
const statusColors = {
  Done: "#16a34a", Deployed: "#16a34a", "Ready to Deploy": "#22c55e",
  "QA test": "#8b5cf6", "QA  Test": "#8b5cf6", UAT: "#a78bfa",
  "In Review": "#c084fc", "In Progress": "#f59e0b",
  Todo: "#3b82f6", Backlog: "#94a3b8",
  Duplicate: "#6b7280", Canceled: "#6b7280",
  Stale: "#f97316", Triage: "#e879f9",
};
const personColors = { Chloe: "#f472b6", Henry: "#60a5fa", Shane: "#34d399", Gawo: "#c084fc", Patrick: "#fbbf24", Customer: "#f59e0b" };

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / (1000 * 60 * 60 * 24));
}

function getAge(bug, today) {
  return bug.completedAt ? daysBetween(bug.createdAt, bug.completedAt) : daysBetween(bug.createdAt, today);
}

function toDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return toDateStr(dt);
}

function getDateRange(period, today) {
  const [y, m, d] = today.split("-").map(Number);
  const t = new Date(y, m - 1, d); // local midnight — no UTC ambiguity
  const day = t.getDay();
  switch (period) {
    case "last_7": {
      return [addDays(today, -7), today];
    }
    case "this_week": {
      const monOff = (day + 6) % 7;
      return [addDays(today, -monOff), addDays(today, 6 - monOff)];
    }
    case "last_week": {
      const monOff = (day + 6) % 7;
      return [addDays(today, -monOff - 7), addDays(today, -monOff - 1)];
    }
    case "this_month":
      return [toDateStr(new Date(y, m - 1, 1)), toDateStr(new Date(y, m, 0))];
    case "last_month":
      return [toDateStr(new Date(y, m - 2, 1)), toDateStr(new Date(y, m - 1, 0))];
    case "this_quarter": {
      const qm = Math.floor((m - 1) / 3) * 3;
      return [toDateStr(new Date(y, qm, 1)), toDateStr(new Date(y, qm + 3, 0))];
    }
    case "last_quarter": {
      const qm = Math.floor((m - 1) / 3) * 3 - 3;
      const qy = qm < 0 ? y - 1 : y;
      const qm2 = ((qm % 12) + 12) % 12;
      return [toDateStr(new Date(qy, qm2, 1)), toDateStr(new Date(qy, qm2 + 3, 0))];
    }
    default: return [null, null];
  }
}

function fmtDateStr(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function BugDashboard() {
  const [bugs, setBugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);

  const [timePeriod, setTimePeriod] = useState("all");
  const [hiddenStatuses, setHiddenStatuses] = useState(new Set());
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [reporterFilter, setReporterFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [sortCol, setSortCol] = useState("severity");
  const [sortDir, setSortDir] = useState("asc");

  const TODAY = useMemo(() => toDateStr(new Date()), []);

  useEffect(() => {
    async function fetchBugs() {
      try {
        setLoading(true);
        const res = await fetch("/api/bugs");
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        setBugs(data.bugs);
        setFetchedAt(data.fetchedAt);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchBugs();
  }, []);

  function toggleStatus(s) {
    setHiddenStatuses(prev => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  }

  function handleSort(col) {
    if (sortCol === col) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  }

  const periodBugs = useMemo(() => {
    if (timePeriod === "all") return bugs;
    const [start, end] = getDateRange(timePeriod, TODAY);
    if (!start) return bugs;
    return bugs.filter(b => b.createdAt >= start && b.createdAt <= end);
  }, [timePeriod, bugs, TODAY]);

  const filtered = useMemo(() => {
    return periodBugs
      .filter(b => !hiddenStatuses.has(b.status))
      .filter(b => priorityFilter === "all" || b.priority === priorityFilter)
      .filter(b => reporterFilter === "all" || b.createdBy === reporterFilter)
      .filter(b => {
        if (assigneeFilter === "all") return true;
        if (assigneeFilter === "unassigned") return !b.assignee;
        return b.assignee === assigneeFilter;
      });
  }, [periodBugs, hiddenStatuses, priorityFilter, reporterFilter, assigneeFilter]);

  const sorted = useMemo(() => {
    const mult = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortCol) {
        case "severity":
          return mult * ((priorityOrder[a.priority] ?? 5) - (priorityOrder[b.priority] ?? 5));
        case "status":
          return mult * ((statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));
        case "reporter":
          return mult * (a.createdBy || "").localeCompare(b.createdBy || "");
        case "assignee":
          return mult * ((a.assignee || "zzz").localeCompare(b.assignee || "zzz"));
        case "age":
          return mult * (getAge(a, TODAY) - getAge(b, TODAY));
        default:
          return 0;
      }
    });
  }, [filtered, sortCol, sortDir, TODAY]);

  const closedStatuses = ["Done", "Deployed", "Ready to Deploy", "Canceled", "Duplicate"];
  const resolvedStatuses = ["Done", "Deployed", "Ready to Deploy"];
  const openBugs = periodBugs.filter(b => !closedStatuses.includes(b.status));
  const resolvedBugs = periodBugs.filter(b => resolvedStatuses.includes(b.status));

  const resolutionTimes = resolvedBugs.filter(b => b.completedAt).map(b => daysBetween(b.createdAt, b.completedAt));
  const avgRes = resolutionTimes.length ? Math.round(resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length) : "\u2014";
  const sortedTimes = [...resolutionTimes].sort((a, b) => a - b);
  const medRes = sortedTimes.length ? sortedTimes[Math.floor(sortedTimes.length / 2)] : "\u2014";

  const openAges = openBugs.map(b => daysBetween(b.createdAt, TODAY));
  const avgOpenAge = openAges.length ? Math.round(openAges.reduce((a, b) => a + b, 0) / openAges.length) : "\u2014";

  const byPriority = { Urgent: 0, High: 0, Medium: 0, Low: 0 };
  const byPriorityOpen = { Urgent: 0, High: 0, Medium: 0, Low: 0 };
  periodBugs.forEach(b => {
    if (b.priority && byPriority[b.priority] !== undefined) byPriority[b.priority]++;
    if (b.priority && !closedStatuses.includes(b.status)) byPriorityOpen[b.priority]++;
  });

  const reporters = {};
  periodBugs.forEach(b => { reporters[b.createdBy] = (reporters[b.createdBy] || 0) + 1; });
  const sortedReporters = Object.entries(reporters).sort((a, b) => b[1] - a[1]);

  const assigneesMap = {};
  periodBugs.forEach(b => {
    const a = b.assignee || "Unassigned";
    assigneesMap[a] = (assigneesMap[a] || 0) + 1;
  });
  const sortedAssignees = Object.entries(assigneesMap).sort((a, b) => b[1] - a[1]);

  const maxPriority = Math.max(...Object.values(byPriority), 1);
  const maxReporter = Math.max(...Object.values(reporters), 1);
  const maxAssignee = Math.max(...Object.values(assigneesMap), 1);

  const [rangeStart, rangeEnd] = timePeriod !== "all" ? getDateRange(timePeriod, TODAY) : [null, null];
  const periodLabel = timePeriod === "all" ? "All Time" : rangeStart ? `${fmtDateStr(rangeStart)} \u2013 ${fmtDateStr(rangeEnd)}` : "";

  const periods = [
    ["all", "All Time"], ["last_7", "Last 7 Days"], ["this_week", "This Week"],
    ["last_week", "Last Week"], ["this_month", "This Month"], ["last_month", "Last Month"],
    ["this_quarter", "This Quarter"], ["last_quarter", "Last Quarter"],
  ];

  const preStatusFiltered = useMemo(() => {
    return periodBugs
      .filter(b => priorityFilter === "all" || b.priority === priorityFilter)
      .filter(b => reporterFilter === "all" || b.createdBy === reporterFilter)
      .filter(b => {
        if (assigneeFilter === "all") return true;
        if (assigneeFilter === "unassigned") return !b.assignee;
        return b.assignee === assigneeFilter;
      });
  }, [periodBugs, priorityFilter, reporterFilter, assigneeFilter]);

  const presentStatuses = [...new Set(preStatusFiltered.map(b => b.status))];
  const orderedStatuses = ALL_STATUSES.filter(s => presentStatuses.includes(s));

  const sortArrow = (col) => {
    if (sortCol !== col) return <span style={{ color: "#333", marginLeft: 4 }}>{"\u21C5"}</span>;
    return <span style={{ marginLeft: 4 }}>{sortDir === "asc" ? "\u2191" : "\u2193"}</span>;
  };

  const thSortable = (col) => ({
    padding: "12px 14px", textAlign: "left", color: sortCol === col ? "#e2e8f0" : "#64748b",
    fontWeight: 600, fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2,
    fontFamily: "'JetBrains Mono', monospace", whiteSpace: "nowrap", cursor: "pointer",
    userSelect: "none", transition: "color 0.15s",
  });

  const thPlain = {
    padding: "12px 14px", textAlign: "left", color: "#64748b", fontWeight: 600, fontSize: 10,
    textTransform: "uppercase", letterSpacing: 1.2, fontFamily: "'JetBrains Mono', monospace", whiteSpace: "nowrap",
  };

  if (loading) {
    return (
      <div style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: "#0f1117", color: "#e2e8f0", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 16 }}>{"\uD83D\uDC1B"}</div>
          <div style={{ fontSize: 14, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>Loading bugs from Linear...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: "#0f1117", color: "#e2e8f0", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
        <div style={{ textAlign: "center", maxWidth: 400 }}>
          <div style={{ fontSize: 32, marginBottom: 16 }}>{"\u26A0\uFE0F"}</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>Failed to load bugs</div>
          <div style={{ fontSize: 13, color: "#f87171", fontFamily: "'JetBrains Mono', monospace", marginBottom: 16 }}>{error}</div>
          <button onClick={() => window.location.reload()} style={{ padding: "8px 20px", borderRadius: 6, background: "#3b82f622", border: "1px solid #3b82f666", color: "#3b82f6", cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: "#0f1117", color: "#e2e8f0", minHeight: "100vh", padding: "32px 24px" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />

      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 20, display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <span style={{ fontSize: 13, fontFamily: "'JetBrains Mono', monospace", color: "#94a3b8", letterSpacing: 1.5, textTransform: "uppercase" }}>Farmshare</span>
              <span style={{ width: 4, height: 4, borderRadius: "50%", background: "#475569", display: "inline-block" }}></span>
              <span style={{ fontSize: 13, fontFamily: "'JetBrains Mono', monospace", color: "#64748b", letterSpacing: 1 }}>Linear</span>
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, color: "#f1f5f9", letterSpacing: -0.5 }}>Bug Tracker</h1>
          </div>
          <div style={{ fontSize: 12, color: "#64748b", fontFamily: "'JetBrains Mono', monospace", display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#16a34a", display: "inline-block" }}></span>
            Live {"\u00B7"} {fetchedAt ? new Date(fetchedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""}
          </div>
        </div>

        {/* Time Period */}
        <div style={{ display: "flex", gap: 4, marginBottom: 24, flexWrap: "wrap", alignItems: "center" }}>
          {periods.map(([val, label]) => (
            <button key={val} onClick={() => setTimePeriod(val)} style={{
              padding: "6px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer",
              fontFamily: "'JetBrains Mono', monospace", border: "1px solid",
              background: timePeriod === val ? "#3b82f622" : "transparent",
              borderColor: timePeriod === val ? "#3b82f666" : "#262a36",
              color: timePeriod === val ? "#3b82f6" : "#64748b",
              transition: "all 0.15s ease",
            }}>{label}</button>
          ))}
          {timePeriod !== "all" && (
            <span style={{ marginLeft: 8, fontSize: 12, color: "#475569", fontFamily: "'JetBrains Mono', monospace" }}>{periodLabel}</span>
          )}
        </div>

        {/* KPI Cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(148px, 1fr))", gap: 12, marginBottom: 28 }}>
          {[
            { label: "Total Bugs", value: periodBugs.length, color: "#e2e8f0" },
            { label: "Open", value: openBugs.length, color: "#f59e0b" },
            { label: "Resolved", value: resolvedBugs.length, color: "#16a34a" },
            { label: "Avg Resolution", value: avgRes === "\u2014" ? "\u2014" : `${avgRes}d`, color: "#3b82f6" },
            { label: "Med Resolution", value: medRes === "\u2014" ? "\u2014" : `${medRes}d`, color: "#8b5cf6" },
            { label: "Avg Open Age", value: avgOpenAge === "\u2014" ? "\u2014" : `${avgOpenAge}d`, color: "#f97316" },
          ].map(kpi => (
            <div key={kpi.label} style={{ background: "#1a1d27", borderRadius: 10, border: "1px solid #262a36", padding: "16px 18px" }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 6, fontFamily: "'JetBrains Mono', monospace" }}>{kpi.label}</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: kpi.color, fontFamily: "'JetBrains Mono', monospace" }}>{kpi.value}</div>
            </div>
          ))}
        </div>

        {/* Charts Row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 28 }}>
          {/* By Severity */}
          <div style={{ background: "#1a1d27", borderRadius: 10, border: "1px solid #262a36", padding: "20px" }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, textTransform: "uppercase", letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace" }}>By Severity</div>
            {["Urgent", "High", "Medium", "Low"].map(p => (
              <div key={p} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <span style={{ width: 56, fontSize: 11, color: priorityColors[p].text, fontWeight: 600, fontFamily: "'JetBrains Mono', monospace" }}>{p}</span>
                <div style={{ flex: 1, height: 14, background: "#262a36", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ width: `${(byPriority[p] / maxPriority) * 100}%`, height: "100%", background: priorityColors[p].dot + "aa", borderRadius: 4, position: "relative" }}>
                    {byPriorityOpen[p] > 0 && (
                      <div style={{ width: `${(byPriorityOpen[p] / byPriority[p]) * 100}%`, height: "100%", background: priorityColors[p].dot, borderRadius: 4, position: "absolute", top: 0, left: 0 }} />
                    )}
                  </div>
                </div>
                <span style={{ fontSize: 11, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace", minWidth: 32, textAlign: "right" }}>{byPriorityOpen[p]}/{byPriority[p]}</span>
              </div>
            ))}
            <div style={{ fontSize: 9, color: "#475569", marginTop: 8, fontFamily: "'JetBrains Mono', monospace" }}>solid = open {"\u00B7"} faded = total</div>
          </div>

          {/* Reported By */}
          <div style={{ background: "#1a1d27", borderRadius: 10, border: "1px solid #262a36", padding: "20px" }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, textTransform: "uppercase", letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace" }}>Reported By</div>
            {sortedReporters.map(([name, count]) => (
              <div key={name} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <span style={{ width: 70, fontSize: 11, color: personColors[name] || "#94a3b8", fontWeight: 600, fontFamily: "'JetBrains Mono', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                <div style={{ flex: 1, height: 14, background: "#262a36", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ width: `${(count / maxReporter) * 100}%`, height: "100%", background: (personColors[name] || "#94a3b8") + "88", borderRadius: 4 }} />
                </div>
                <span style={{ fontSize: 11, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace", minWidth: 20, textAlign: "right" }}>{count}</span>
              </div>
            ))}
          </div>

          {/* Assigned To */}
          <div style={{ background: "#1a1d27", borderRadius: 10, border: "1px solid #262a36", padding: "20px" }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, textTransform: "uppercase", letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace" }}>Assigned To</div>
            {sortedAssignees.map(([name, count]) => (
              <div key={name} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <span style={{ width: 70, fontSize: 11, color: name === "Unassigned" ? "#475569" : (personColors[name] || "#94a3b8"), fontWeight: 600, fontFamily: "'JetBrains Mono', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                <div style={{ flex: 1, height: 14, background: "#262a36", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ width: `${(count / maxAssignee) * 100}%`, height: "100%", background: (name === "Unassigned" ? "#475569" : (personColors[name] || "#94a3b8")) + "88", borderRadius: 4 }} />
                </div>
                <span style={{ fontSize: 11, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace", minWidth: 20, textAlign: "right" }}>{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Filter Row */}
        <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
          {[["all", "All Severity"], ["Urgent", "Urgent"], ["High", "High"], ["Medium", "Medium"], ["Low", "Low"]].map(([v, l]) => (
            <button key={v} onClick={() => setPriorityFilter(v)} style={{
              padding: "5px 12px", borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: "pointer",
              fontFamily: "'JetBrains Mono', monospace", border: "1px solid",
              background: priorityFilter === v ? "#ffffff11" : "transparent",
              borderColor: priorityFilter === v ? "#ffffff22" : "#262a36",
              color: priorityFilter === v ? "#e2e8f0" : "#64748b",
            }}>{l}</button>
          ))}
          <select value={reporterFilter} onChange={e => setReporterFilter(e.target.value)} style={{
            padding: "5px 12px", borderRadius: 5, fontSize: 11, fontWeight: 600,
            fontFamily: "'JetBrains Mono', monospace", border: "1px solid #262a36",
            background: "#1a1d27", color: reporterFilter === "all" ? "#64748b" : "#e2e8f0", cursor: "pointer",
          }}>
            <option value="all">All Reporters</option>
            {sortedReporters.map(([name]) => <option key={name} value={name}>{name}</option>)}
          </select>
          <select value={assigneeFilter} onChange={e => setAssigneeFilter(e.target.value)} style={{
            padding: "5px 12px", borderRadius: 5, fontSize: 11, fontWeight: 600,
            fontFamily: "'JetBrains Mono', monospace", border: "1px solid #262a36",
            background: "#1a1d27", color: assigneeFilter === "all" ? "#64748b" : "#e2e8f0", cursor: "pointer",
          }}>
            <option value="all">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {sortedAssignees.filter(([n]) => n !== "Unassigned").map(([name]) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>

        {/* Status Toggle Chips */}
        <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap" }}>
          {orderedStatuses.map(s => {
            const c = statusColors[s] || "#64748b";
            const count = preStatusFiltered.filter(b => b.status === s).length;
            return (
              <button key={s} onClick={() => toggleStatus(s)} style={{
                padding: "4px 12px", borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: "pointer",
                fontFamily: "'JetBrains Mono', monospace", border: "1px solid",
                display: "flex", alignItems: "center", gap: 6,
                background: hiddenStatuses.has(s) ? "transparent" : c + "15",
                borderColor: hiddenStatuses.has(s) ? "#262a36" : c + "44",
                color: hiddenStatuses.has(s) ? "#475569" : c,
                textDecoration: hiddenStatuses.has(s) ? "line-through" : "none",
                opacity: hiddenStatuses.has(s) ? 0.5 : 1,
                transition: "all 0.15s ease",
              }}>
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: hiddenStatuses.has(s) ? "#475569" : c }}></span>
                {s} <span style={{ opacity: 0.6 }}>({count})</span>
              </button>
            );
          })}
        </div>

        {/* Table */}
        <div style={{ background: "#1a1d27", borderRadius: 10, border: "1px solid #262a36", overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #262a36" }}>
                  <th style={thPlain}>ID</th>
                  <th style={thPlain}>Title</th>
                  <th style={thSortable("severity")} onClick={() => handleSort("severity")}>Severity {sortArrow("severity")}</th>
                  <th style={thSortable("status")} onClick={() => handleSort("status")}>Status {sortArrow("status")}</th>
                  <th style={thSortable("assignee")} onClick={() => handleSort("assignee")}>Assignee {sortArrow("assignee")}</th>
                  <th style={thSortable("reporter")} onClick={() => handleSort("reporter")}>Reported By {sortArrow("reporter")}</th>
                  <th style={thSortable("age")} onClick={() => handleSort("age")}>Age {sortArrow("age")}</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(bug => {
                  const age = getAge(bug, TODAY);
                  const pc = bug.priority ? priorityColors[bug.priority] : { text: "#64748b", dot: "#64748b" };
                  const sc = statusColors[bug.status] || "#64748b";
                  const ac = bug.assignee ? (personColors[bug.assignee] || "#94a3b8") : "#475569";
                  return (
                    <tr key={bug.id} style={{ borderBottom: "1px solid #1e2230" }}>
                      <td style={{ padding: "10px 14px", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 500, whiteSpace: "nowrap" }}>
                        <a href={`https://linear.app/farmshare/issue/${bug.id}`} target="_blank" rel="noopener noreferrer" style={{ color: "#8b5cf6", textDecoration: "none", borderBottom: "1px solid transparent", transition: "border-color 0.15s" }} onMouseEnter={e => e.target.style.borderBottomColor = "#8b5cf6"} onMouseLeave={e => e.target.style.borderBottomColor = "transparent"}>{bug.id}</a>
                      </td>
                      <td style={{ padding: "10px 14px", color: "#cbd5e1", maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{bug.title}</td>
                      <td style={{ padding: "10px 14px" }}>
                        {bug.priority ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 4, fontSize: 11, fontWeight: 600, background: pc.text + "18", color: pc.text, fontFamily: "'JetBrains Mono', monospace" }}>
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: pc.dot }}></span>
                            {bug.priority}
                          </span>
                        ) : <span style={{ color: "#475569", fontSize: 11 }}>{"\u2014"}</span>}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 500, color: sc, fontFamily: "'JetBrains Mono', monospace" }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: sc }}></span>
                          {bug.status}
                        </span>
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: 12, color: ac, fontWeight: 500, fontFamily: "'JetBrains Mono', monospace" }}>
                        {bug.assignee || "\u2014"}
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: 12, color: personColors[bug.createdBy] || "#94a3b8", fontWeight: 500 }}>{bug.createdBy}</td>
                      <td style={{ padding: "10px 14px", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: age > 60 ? "#f97316" : age > 30 ? "#eab308" : "#64748b" }}>
                        {age}d
                        {!bug.completedAt && !["Canceled", "Duplicate"].includes(bug.status) && <span style={{ color: "#475569" }}> {"\u23F3"}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
