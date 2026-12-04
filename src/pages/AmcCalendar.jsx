// ============================================================
// src/pages/AmcCalendar.jsx
// AMC Visit Calendar — client-wise / plant-wise view of every
// AMC visit in a year. Click a visit to change its date, status
// or technician; export the calendar to Excel.
// Route: /calendar
// ============================================================

import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronLeft, ChevronRight, Download, Loader2, RefreshCw, Building2, MapPin,
  CalendarDays, User, ShieldCheck,
} from "lucide-react";
import axios from "axios";
import { useApp } from "../context/AppContext";
import {
  PageTransition, Card, Button, Select, SectionHeader, EmptyState, useToast, Toast,
} from "../components/ui";
import {
  API_BASE_URL, VISIT_STATUSES, VISIT_STATUS_STYLES, VisitStatusBadge, VisitEditModal,
} from "../components/visitShared";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Month columns for a calendar year (Jan–Dec) or financial year (Apr–Mar)
const periodMonths = (year, fy) => Array.from({ length: 12 }, (_, i) => {
  const start = fy ? 3 : 0;
  const m = ((start + i) % 12) + 1;
  const y = year + (start + i >= 12 ? 1 : 0);
  return { y, m, label: `${MONTHS[m - 1]} ${String(y).slice(2)}` };
});
const currentFyStart = () => { const d = new Date(); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; };

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const fmt = (ymd) => (ymd ? ymd.split("-").reverse().join("/") : "—");

export default function AmcCalendar() {
  const navigate = useNavigate();
  const { currentUser } = useApp();
  const { toast, showToast } = useToast();

  const [fy, setFy]             = useState(true);   // financial year Apr–Mar, like the office AMC Calendar
  const [year, setYear]         = useState(currentFyStart());
  const [clientId, setClientId] = useState("");
  const [plantId, setPlantId]   = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [view, setView]         = useState("grid"); // grid | list

  const [clients, setClients] = useState([]);
  const [plants, setPlants]   = useState([]);
  const [data, setData]       = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [syncing, setSyncing]     = useState(false);

  const [editJob, setEditJob]       = useState(null);
  const [openingId, setOpeningId]   = useState(null);

  const isAdmin = currentUser?.role === "admin";
  const canExport = ["admin", "manager"].includes(currentUser?.role);

  useEffect(() => {
    (async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/clients`, { headers: authHeaders(), params: { limit: 500 } });
        if (res.data.success) setClients(res.data.data || []);
      } catch { /* filter list is best-effort */ }
    })();
  }, []);

  useEffect(() => {
    setPlantId("");
    if (!clientId) { setPlants([]); return; }
    (async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/plants`, { headers: authHeaders(), params: { client_id: clientId } });
        setPlants(res.data.data || []);
      } catch { setPlants([]); }
    })();
  }, [clientId]);

  useEffect(() => { fetchCalendar(); }, [year, fy, clientId, plantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const months = useMemo(() => periodMonths(year, fy), [year, fy]);
  const periodLabel = fy ? `FY ${String(year).slice(2)}-${String(year + 1).slice(2)}` : String(year);
  const switchPeriod = (toFy) => {
    if (toFy === fy) return;
    setFy(toFy);
    setYear(toFy ? currentFyStart() : new Date().getFullYear());
  };

  const fetchCalendar = async () => {
    setLoading(true);
    try {
      const params = { year, fy: fy ? 1 : 0 };
      if (clientId) params.client_id = clientId;
      if (plantId)  params.plant_id  = plantId;
      const res = await axios.get(`${API_BASE_URL}/amc/calendar`, { headers: authHeaders(), params });
      if (res.data.success) { setData(res.data.data || []); setSummary(res.data.summary); }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load AMC calendar", "error");
    } finally {
      setLoading(false);
    }
  };

  // Group contracts by client for the client-wise / plant-wise layout
  const groups = useMemo(() => {
    const map = new Map();
    for (const amc of data) {
      const visits = statusFilter ? amc.visits.filter(v => v.visit_status === statusFilter) : amc.visits;
      if (statusFilter && !visits.length) continue;
      const key = amc.client_id;
      if (!map.has(key)) map.set(key, { client_id: key, client_name: amc.client_name, amcs: [] });
      map.get(key).amcs.push({ ...amc, shownVisits: visits });
    }
    return [...map.values()];
  }, [data, statusFilter]);

  const listRows = useMemo(() => groups
    .flatMap(g => g.amcs.flatMap(a => a.shownVisits.map(v => ({ ...v, amc: a }))))
    .sort((x, y) => (x.visit_date < y.visit_date ? -1 : 1)), [groups]);

  const openVisit = async (visit) => {
    if (!visit.id) { navigate(`/amc/${visit.amc_id}`); return; }
    setOpeningId(visit.id);
    try {
      const res = await axios.get(`${API_BASE_URL}/jobs/${visit.id}`, { headers: authHeaders() });
      if (res.data.success) setEditJob(res.data.data);
    } catch {
      showToast("Could not open visit", "error");
    } finally {
      setOpeningId(null);
    }
  };

  // full = one workbook with every sheet (register, Calender, Visit Planner, Visit Schedule …)
  const handleExport = async (full = false) => {
    setExporting(full ? "full" : "excel");
    try {
      const params = { year, fy: fy ? 1 : 0 };
      if (clientId) params.client_id = clientId;
      if (plantId)  params.plant_id  = plantId;
      const res = await axios.get(`${API_BASE_URL}/amc/export/${full ? "full" : "excel"}`, { headers: authHeaders(), params, responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `AMC_Calendar_${periodLabel.replace(/\s+/g, "_")}${full ? "_Full" : ""}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      showToast("Excel downloaded!");
    } catch (err) {
      showToast(err.response?.data?.message || "Export failed", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/amc/sync-visits`, {}, { headers: authHeaders() });
      const d = res.data.data || {};
      showToast(`Calendar synced — ${d.created || 0} visit${d.created === 1 ? "" : "s"} added to Visit Schedule`);
      fetchCalendar();
    } catch (err) {
      showToast(err.response?.data?.message || "Sync failed", "error");
    } finally {
      setSyncing(false);
    }
  };

  const unsyncedCount = data.reduce((n, a) => n + a.visits.filter(v => v.unsynced).length, 0);

  const VisitChip = ({ v }) => (
    <button
      type="button"
      onClick={() => openVisit(v)}
      title={`${fmt(v.visit_date)} · ${v.visit_status}${v.technician_names ? ` · ${v.technician_names}` : ""}${v.unsynced ? " · not on Visit Schedule yet" : ""}`}
      className={`w-full text-left text-[11px] leading-tight px-1.5 py-1 rounded-md font-semibold transition hover:ring-2 hover:ring-blue-400/50 ${VISIT_STATUS_STYLES[v.visit_status] || "bg-gray-100 text-gray-600"} ${v.unsynced ? "border border-dashed border-current" : ""}`}
    >
      {openingId === v.id ? <Loader2 size={10} className="animate-spin inline" /> : v.visit_date.slice(8, 10)}
      <span className="font-normal opacity-80"> {v.technician_names ? v.technician_names.split(",")[0] : v.amc_visit_no ? `V${v.amc_visit_no}` : "Extra"}</span>
    </button>
  );

  return (
    <PageTransition>
      <div className="p-4 md:p-6 max-w-[1500px] mx-auto">
        <SectionHeader
          title="AMC Calendar"
          subtitle="Client-wise and plant-wise AMC visits for the year — click a visit to change its date"
          action={<div className="flex flex-wrap gap-2">
            {isAdmin && (
              <Button variant="secondary" onClick={handleSync} disabled={syncing}>
                {syncing ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Sync calendar
              </Button>
            )}
            {canExport && (
              <>
                <Button variant="secondary" onClick={() => handleExport(false)} disabled={!!exporting}>
                  {exporting === "excel" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Export Excel
                </Button>
                <Button onClick={() => handleExport(true)} disabled={!!exporting}>
                  {exporting === "full" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Full Export
                </Button>
              </>
            )}
          </div>}
        />

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-3 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Period</label>
            <div className="flex items-center gap-2">
            <div className="flex bg-gray-100 dark:bg-gray-700 rounded-xl p-0.5">
              {[{ v: true, label: "Financial Year" }, { v: false, label: "Calendar Year" }].map(o => (
                <button key={o.label} onClick={() => switchPeriod(o.v)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${fy === o.v
                    ? "bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm"
                    : "text-gray-500 dark:text-gray-400"}`}>
                  {o.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl px-1">
              <button onClick={() => setYear(y => y - 1)} className="p-1.5 text-gray-500 hover:text-blue-600" aria-label="Previous year"><ChevronLeft size={16} /></button>
              <span className="text-sm font-bold text-gray-900 dark:text-white w-20 text-center tabular-nums">{periodLabel}</span>
              <button onClick={() => setYear(y => y + 1)} className="p-1.5 text-gray-500 hover:text-blue-600" aria-label="Next year"><ChevronRight size={16} /></button>
            </div>
            </div>
          </div>
          <Select label="Client" value={clientId} onChange={e => setClientId(e.target.value ? String(e.target.value) : "")} searchable className="w-64"
            options={[{ value: "", label: "All Clients" }, ...clients.map(c => ({ value: String(c.id), label: c.name }))]} />
          <Select label="Plant" value={plantId} onChange={e => setPlantId(e.target.value ? String(e.target.value) : "")} className="w-56"
            placeholder={clientId ? "All Plants" : "Select a client first"}
            options={clientId ? [{ value: "", label: "All Plants" }, ...plants.map(p => ({ value: String(p.id), label: p.plant_name }))] : []} />
          <Select label="Visit Status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-44"
            options={[{ value: "", label: "All" }, ...VISIT_STATUSES.map(s => ({ value: s, label: s }))]} />
          <div className="flex bg-gray-100 dark:bg-gray-700 rounded-xl p-0.5 ml-auto">
            {[{ id: "grid", label: "Year Grid" }, { id: "list", label: "Visit List" }].map(m => (
              <button key={m.id} onClick={() => setView(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${view === m.id
                  ? "bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-gray-500 dark:text-gray-400"}`}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 mb-4">
            {[
              { label: "Clients", value: summary.clients },
              { label: "Plants", value: summary.plants },
              { label: "Contracts", value: summary.contracts },
              { label: "AMC Pumps", value: summary.pumps ?? 0 },
              { label: "Visits", value: summary.visits },
              ...VISIT_STATUSES.filter(s => s !== "Rescheduled" || summary.by_status?.Rescheduled).map(s => ({ label: s, value: summary.by_status?.[s] || 0, status: s })),
            ].map(t => (
              <div key={t.label} className={`rounded-xl px-3 py-2 ${t.status ? VISIT_STATUS_STYLES[t.status] : "bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-100"}`}>
                <p className="text-lg font-bold tabular-nums">{t.value}</p>
                <p className="text-[11px] opacity-80">{t.label}</p>
              </div>
            ))}
          </div>
        )}

        {isAdmin && unsyncedCount > 0 && (
          <div className="mb-4 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 rounded-xl px-3 py-2">
            {unsyncedCount} calendar date{unsyncedCount > 1 ? "s are" : " is"} not on the Visit Schedule yet (shown with a dashed border). Use <b>Sync calendar</b> to add the upcoming ones.
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-gray-400"><Loader2 size={18} className="animate-spin" /> Loading calendar…</div>
        ) : groups.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No AMC visits" description={`No AMC contracts running in ${periodLabel} for these filters.`} />
        ) : view === "grid" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[1100px]">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/80 text-xs text-gray-500 dark:text-gray-400">
                    <th className="sticky left-0 z-10 bg-gray-50 dark:bg-gray-800 text-left font-semibold px-3 py-2.5 w-64">Plant / AMC</th>
                    {months.map(m => <th key={m.label} className="font-semibold px-1.5 py-2.5 text-center whitespace-nowrap">{m.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {groups.map(g => (
                    <ClientGroup key={g.client_id} group={g} months={months} navigate={navigate} VisitChip={VisitChip} />
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/80 text-xs text-gray-500 dark:text-gray-400 text-left">
                    {["Visit Date", "Client", "Plant", "Location", "Client User Name", "Technician", "Visit", "Status"].map(h => (
                      <th key={h} className="font-semibold px-3 py-2.5 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {listRows.map((v, i) => (
                    <tr key={v.id || `${v.amc_id}-${v.amc_visit_no}-${i}`} onClick={() => openVisit(v)}
                      className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/30">
                      <td className="px-3 py-2.5 font-semibold text-gray-900 dark:text-white whitespace-nowrap">{fmt(v.visit_date)}</td>
                      <td className="px-3 py-2.5 text-gray-700 dark:text-gray-300">{v.amc.client_name}</td>
                      <td className="px-3 py-2.5 text-gray-700 dark:text-gray-300">{v.amc.plant_name || "—"}</td>
                      <td className="px-3 py-2.5 text-gray-500 dark:text-gray-400 max-w-[220px] truncate">{v.plant_location || v.amc.plant_location || "—"}</td>
                      <td className="px-3 py-2.5 text-gray-700 dark:text-gray-300">{v.contact_person || v.amc.contact_person || "—"}</td>
                      <td className="px-3 py-2.5 text-gray-700 dark:text-gray-300">{v.technician_names || <span className="text-gray-400">Not assigned</span>}</td>
                      <td className="px-3 py-2.5 text-gray-500 dark:text-gray-400 whitespace-nowrap">{v.amc_visit_no ? `${v.amc_visit_no} of ${v.amc.visit_count || v.amc.visits.length}` : "Extra"} · {v.amc.id}</td>
                      <td className="px-3 py-2.5"><VisitStatusBadge status={v.visit_status} />{v.unsynced && <span className="ml-1 text-[10px] text-gray-400">not scheduled</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2 mt-4 text-xs text-gray-500 dark:text-gray-400">
          <span>Legend:</span>
          {VISIT_STATUSES.map(s => <VisitStatusBadge key={s} status={s} />)}
          <span className="ml-2">Dashed = calendar date not yet on the Visit Schedule</span>
        </div>

        <VisitEditModal
          job={editJob}
          isOpen={!!editJob}
          onClose={() => setEditJob(null)}
          onSaved={() => { showToast("Visit updated"); fetchCalendar(); }}
        />

        {toast && <Toast {...toast} onClose={() => {}} />}
      </div>
    </PageTransition>
  );
}

// One client: a header row, then one row per AMC (plant) with Jan–Dec cells
function ClientGroup({ group, months, navigate, VisitChip }) {
  return (
    <>
      <tr className="bg-blue-50/60 dark:bg-blue-900/10 border-t border-gray-100 dark:border-gray-700">
        <td colSpan={13} className="sticky left-0 px-3 py-2 text-xs font-bold text-blue-700 dark:text-blue-300">
          <span className="inline-flex items-center gap-1.5"><Building2 size={13} /> {group.client_name}</span>
          <span className="font-normal text-blue-500 ml-2">{group.amcs.length} contract{group.amcs.length > 1 ? "s" : ""}</span>
        </td>
      </tr>
      {group.amcs.map(amc => {
        const byMonth = months.map(() => []);
        for (const v of amc.shownVisits) {
          const y = parseInt(v.visit_date.slice(0, 4));
          const m = parseInt(v.visit_date.slice(5, 7));
          const idx = months.findIndex(pm => pm.y === y && pm.m === m);
          if (idx >= 0) byMonth[idx].push(v);
        }
        return (
          <tr key={amc.id} className="border-t border-gray-100 dark:border-gray-700 align-top">
            <td className="sticky left-0 z-10 bg-white dark:bg-gray-800 px-3 py-2 w-64">
              <button onClick={() => navigate(`/amc/${amc.id}`)} className="text-left group">
                <p className="text-sm font-semibold text-gray-900 dark:text-white group-hover:text-blue-600">
                  {amc.plant_name || "No plant set"}
                </p>
                {amc.plant_location && <p className="text-[11px] text-gray-500 dark:text-gray-400 flex items-start gap-1"><MapPin size={10} className="mt-0.5 flex-shrink-0" /><span className="line-clamp-1">{amc.plant_location}{amc.region ? ` · ${amc.region}` : ""}</span></p>}
                {amc.contact_person && <p className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1"><User size={10} />{amc.contact_person}{amc.contact_phone ? ` · ${amc.contact_phone}` : ""}</p>}
                <p className="text-[11px] text-gray-400 flex items-center gap-1"><ShieldCheck size={10} />{amc.id} · {amc.pumps_count ?? 0} pump{amc.pumps_count === 1 ? "" : "s"}{amc.nature ? ` · ${amc.nature}` : ""}</p>
                <p className={`text-[11px] font-semibold ${amc.register_status === "Expired" ? "text-red-600" : amc.register_status === "About To Expire" ? "text-amber-600" : "text-emerald-600"}`}>
                  {amc.register_status}{amc.days_left != null ? ` · ${amc.days_left} days left` : ""}
                </p>
              </button>
            </td>
            {byMonth.map((list, m) => (
              <td key={m} className="px-1 py-1.5 border-l border-gray-50 dark:border-gray-700/50 min-w-[72px]">
                <div className="space-y-1">
                  {list.map((v, i) => <VisitChip key={v.id || `${m}-${i}`} v={v} />)}
                </div>
              </td>
            ))}
          </tr>
        );
      })}
    </>
  );
}
