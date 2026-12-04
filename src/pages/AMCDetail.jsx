import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, ShieldCheck, Calendar, Clock, DollarSign,
  Package, RefreshCw, MoreVertical, Pencil, Trash2,
  Loader2, AlertTriangle, Eye, Mail, Bell, Plus, X,
  Building2, MapPin, User, CheckCircle,
} from "lucide-react";
import axios from "axios";
import { useApp } from "../context/AppContext";
import {
  PageTransition, Badge, Button, Card, Input, Select,
  DatePicker, Modal, useToast, Toast,
} from "../components/ui";
import { PlantPicker, VisitStatusBadge, NATURES, natureFromVisitCount, fmtYmd } from "../components/visitShared";

const API_BASE_URL = "https://api.vdtil.com/api";

const STATUS_GRAD = {
  Active:          "from-blue-500 to-blue-700",
  "Expiring Soon": "from-orange-500 to-orange-700",
  Expired:         "from-gray-400 to-gray-600",
};

const STATUS_STYLES = {
  Active:          { dot: "bg-blue-500",   bg: "bg-blue-50 dark:bg-blue-900/20",     text: "text-blue-700 dark:text-blue-300" },
  "Expiring Soon": { dot: "bg-orange-500", bg: "bg-orange-50 dark:bg-orange-900/20", text: "text-orange-700 dark:text-orange-300" },
  Expired:         { dot: "bg-gray-400",   bg: "bg-gray-100 dark:bg-gray-700/50",    text: "text-gray-600 dark:text-gray-400" },
};

function formatDate(raw) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (isNaN(d)) return raw;
  return d.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
}

function ActionMenu({ items, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.95, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -4 }}
      transition={{ duration: 0.1 }}
      className="fixed z-[999] w-44 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl py-1 overflow-hidden"
      style={{ position: "absolute", right: 0, top: "100%", marginTop: 4 }}
    >
      {items.map((item) => (
        <button
          key={item.label}
          onClick={item.onClick}
          className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
            item.danger
              ? "text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
              : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50"
          }`}
        >
          <item.icon size={15} />
          {item.label}
        </button>
      ))}
    </motion.div>
  );
}

export default function AMCDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useApp();
  const { toast, showToast } = useToast();

  const [amc, setAmc] = useState(null);
  const [loading, setLoading] = useState(true);

  const [menuOpen, setMenuOpen] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editSaving, setEditSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);

  const [visits, setVisits] = useState([]);

  useEffect(() => {
    fetchAmc();
    fetchVisits();
  }, [id]);

  // Visits on the Visit Schedule that belong to this AMC
  const fetchVisits = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE_URL}/jobs`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { amc_id: id, limit: 100 },
      });
      if (res.data.success) setVisits(res.data.data || []);
    } catch { setVisits([]); }
  };

  const fetchAmc = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE_URL}/amc/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        setAmc(res.data.data);
      } else {
        showToast("Contract not found", "error");
      }
    } catch {
      showToast("Failed to load contract", "error");
    } finally {
      setLoading(false);
    }
  };

  const openEdit = () => {
    setMenuOpen(false);
    setEditForm({
      title: amc.title || "",
      plant_id: amc.plant_id ? String(amc.plant_id) : "",
      end_date: amc.end_date?.slice(0, 10) || "",
      last_service_date: amc.last_service_date?.slice(0, 10) || "",
      next_service_date: amc.next_service_date?.slice(0, 10) || "",
      renewal_reminder_days: amc.renewal_reminder_days || 30,
      services_raw: (amc.services || []).join(", "),
      visit_count: amc.visit_count || "",
      ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(i => [`service_date_${i}`, amc[`service_date_${i}`]?.slice(0, 10) || ""])),
      nature: amc.nature || natureFromVisitCount(amc.visit_count),
      po_number: amc.po_number || "",
      pumps_count: amc.pumps_count || "",
      per_pump_price: amc.per_pump_price || "",
      total_price: amc.total_price || "",
      gst_percent: amc.gst_percent || "",
      value: amc.value || "",
      pumps: (amc.pumps || []).map(p => ({ id: p.id, serial_number: p.serial_number || "", model_number: p.model_number || "" })),
    });
    setEditOpen(true);
  };

  const ef = (field) => (e) => {
    const value = e.target.value;
    setEditForm((prev) => {
      const updated = { ...prev, [field]: value };

      if (field === "pumps_count" || field === "per_pump_price") {
        const pumps = parseFloat(updated.pumps_count) || 0;
        const perPump = parseFloat(updated.per_pump_price) || 0;
        updated.total_price = pumps * perPump;
      }

      if (
        field === "total_price" ||
        field === "gst_percent" ||
        field === "pumps_count" ||
        field === "per_pump_price"
      ) {
        const total = parseFloat(updated.total_price) || 0;
        const gst = parseFloat(updated.gst_percent) || 0;
        const gstAmount = total * (gst / 100);
        updated.value = total + gstAmount;
      }

      return updated;
    });
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    setEditSaving(true);
    try {
      const token = localStorage.getItem("token");
      const services = editForm.services_raw
        ? editForm.services_raw.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      const payload = {
        title: editForm.title.trim(),
        value: parseFloat(editForm.value),
        renewal_reminder_days: parseInt(editForm.renewal_reminder_days),
        services,
        plant_id: editForm.plant_id ? parseInt(editForm.plant_id) : null,
        visit_count: editForm.visit_count ? parseInt(editForm.visit_count) : undefined,
        nature: editForm.nature || undefined,
        po_number: editForm.po_number?.trim() || "",
        pumps_count: editForm.pumps_count ? parseInt(editForm.pumps_count) : undefined,
        per_pump_price: editForm.per_pump_price ? parseFloat(editForm.per_pump_price) : undefined,
        total_price: editForm.total_price ? parseFloat(editForm.total_price) : undefined,
        gst_percent: editForm.gst_percent ? parseFloat(editForm.gst_percent) : undefined,
        pumps: (editForm.pumps || [])
          .filter(p => p.serial_number.trim() || p.model_number.trim())
          .map(p => ({ ...(p.id ? { id: p.id } : {}), serial_number: p.serial_number.trim(), model_number: p.model_number.trim() })),
      };

      if (editForm.end_date) payload.end_date = editForm.end_date;
      if (editForm.last_service_date) payload.last_service_date = editForm.last_service_date;
      if (editForm.next_service_date) payload.next_service_date = editForm.next_service_date;
      for (let i = 1; i <= 8; i++) {
        payload[`service_date_${i}`] = editForm[`service_date_${i}`] || null;
      }

      await axios.put(`${API_BASE_URL}/amc/${id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      showToast("AMC contract updated!");
      setEditOpen(false);
      fetchAmc();
      fetchVisits();
    } catch (err) {
      showToast(err.response?.data?.message || "Update failed", "error");
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${API_BASE_URL}/amc/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      showToast("AMC contract deleted");
      navigate("/amc");
    } catch (err) {
      showToast(err.response?.data?.message || "Delete failed", "error");
      setDeleteOpen(false);
    }
  };

  const canEdit = !["technician", "labour"].includes(currentUser?.role);

  // ── Loading skeleton ────────────────────────────────────────
  if (loading) {
    return (
      <PageTransition>
        <div className="p-4 md:p-8 max-w-6xl mx-auto">
          <div className="animate-pulse space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-xl" />
              <div className="h-7 w-48 bg-gray-200 dark:bg-gray-700 rounded-xl" />
            </div>
            <div className="h-40 bg-gray-100 dark:bg-gray-800 rounded-2xl" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-24 bg-gray-100 dark:bg-gray-800 rounded-2xl" />
              ))}
            </div>
            <div className="h-64 bg-gray-100 dark:bg-gray-800 rounded-2xl" />
          </div>
        </div>
      </PageTransition>
    );
  }

  // ── Not found ───────────────────────────────────────────────
  if (!amc) {
    return (
      <PageTransition>
        <div className="p-8 text-center text-gray-400">
          <ShieldCheck size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Contract not found</p>
          <Button className="mt-4" onClick={() => navigate("/amc")}>
            Back to AMC
          </Button>
        </div>
      </PageTransition>
    );
  }

  const ss = STATUS_STYLES[amc.status] || STATUS_STYLES.Active;
  const daysLeft = amc.days_left ?? Math.ceil((new Date(amc.end_date) - new Date()) / 86400000);

  // Scheduled visits from the AMC calendar (service_date_1..N)
  // AMC calendar dates joined with their visits on the Visit Schedule
  const todayStr = new Date().toISOString().slice(0, 10);
  const liveVisits = visits.filter((j) => j.status !== "Cancelled");
  const visitSchedule = [
    ...[1, 2, 3, 4, 5, 6, 7, 8]
      .slice(0, amc.visit_count || 8)
      .map((no) => {
        const job = liveVisits.find((j) => j.amc_visit_no === no);
        const date = (job?.scheduled_date || job?.start_date || amc[`service_date_${no}`])?.slice(0, 10);
        return { no, date, job };
      })
      .filter((v) => v.date),
    // Extra visits raised against this AMC outside its calendar
    ...liveVisits
      .filter((j) => !j.amc_visit_no)
      .map((j) => ({ no: null, date: (j.scheduled_date || j.start_date)?.slice(0, 10), job: j }))
      .filter((v) => v.date),
  ]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((v) => ({
      ...v,
      status: v.job?.visit_status || (v.date < todayStr ? "Pending" : "Planned"),
      isPast: v.date < todayStr,
    }));
  const nextVisit = visitSchedule.find((v) => !v.isPast && v.status !== "Completed");
  if (nextVisit) nextVisit.isNext = true;

  return (
    <PageTransition>
      <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-5">
        {/* Top gradient bar */}
        <div className={`h-1.5 rounded-full bg-gradient-to-r ${STATUS_GRAD[amc.status] || STATUS_GRAD.Expired}`} />

        {/* Header */}
        <div className="flex items-start gap-3">
          <button
            onClick={() => navigate("/amc")}
            className="mt-1 p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition flex-shrink-0"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs text-blue-500 font-bold">{amc.id}</p>
                <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white leading-tight truncate">
                  {amc.title}
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {amc.client_name}{amc.plant_name ? ` · ${amc.plant_name}` : ""}{amc.plant_location ? ` · ${amc.plant_location}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs md:text-sm font-semibold ${ss.bg} ${ss.text}`}
                >
                  <span className={`w-2 h-2 rounded-full ${ss.dot}`} />
                  {amc.status}
                </div>
                {canEdit && (
                  <div className="relative">
                    <button
                      onClick={() => setMenuOpen(!menuOpen)}
                      className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                    >
                      <MoreVertical size={20} />
                    </button>
                    <AnimatePresence>
                      {menuOpen && (
                        <ActionMenu
                          onClose={() => setMenuOpen(false)}
                          items={[
                            { label: "Edit", icon: Pencil, onClick: openEdit },
                            {
                              label: "Delete",
                              icon: Trash2,
                              danger: true,
                              onClick: () => {
                                setMenuOpen(false);
                                setDeleteOpen(true);
                              },
                            },
                          ]}
                        />
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Info cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                <DollarSign size={16} className="text-blue-500" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-gray-400 font-medium">Contract Value</p>
                <p className="text-xs md:text-sm font-semibold text-blue-600 dark:text-blue-400 truncate">
                  ₹{Number(amc.value || 0).toLocaleString()}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 md:w-10 md:h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  daysLeft <= 0
                    ? "bg-red-50 dark:bg-red-900/20"
                    : daysLeft < 60
                    ? "bg-orange-50 dark:bg-orange-900/20"
                    : "bg-emerald-50 dark:bg-emerald-900/20"
                }`}
              >
                <Clock
                  size={16}
                  className={
                    daysLeft <= 0
                      ? "text-red-500"
                      : daysLeft < 60
                      ? "text-orange-500"
                      : "text-emerald-500"
                  }
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-gray-400 font-medium">Days Left</p>
                <p
                  className={`text-xs md:text-sm font-semibold ${
                    daysLeft <= 0
                      ? "text-red-500"
                      : daysLeft < 60
                      ? "text-orange-600"
                      : "text-gray-800 dark:text-gray-200"
                  }`}
                >
                  {daysLeft > 0 ? daysLeft : "Expired"}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center flex-shrink-0">
                <Eye size={16} className="text-purple-500" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-gray-400 font-medium">Visit Count</p>
                <p className="text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200">
                  {amc.visit_count ?? "—"}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center flex-shrink-0">
                <Package size={16} className="text-amber-500" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-gray-400 font-medium">Pumps Count</p>
                <p className="text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200">
                  {amc.pumps_count ?? "—"}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Contract Details */}
        <Card className="overflow-hidden">
          <div className="px-5 py-3 bg-gray-50 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-700">
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
              Contract Details
            </p>
          </div>
          <div className="p-5 space-y-3">
            {[
              {
                label: "Client Name",
                value: (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 size={13} className="text-blue-500" /> {amc.client_name || "—"}
                  </span>
                ),
              },
              {
                label: "Plant Name",
                value: amc.plant_name ? (
                  <span className="inline-flex items-center gap-1 text-xs bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 px-2.5 py-1 rounded-full font-medium">
                    <Building2 size={11} /> {amc.plant_name}
                  </span>
                ) : (
                  "—"
                ),
              },
              {
                label: "Plant Location / Address",
                value: amc.plant_location ? (
                  <span className="inline-flex items-start gap-1.5 text-right max-w-xs">
                    <MapPin size={13} className="text-gray-400 mt-0.5 flex-shrink-0" /> {amc.plant_location}
                  </span>
                ) : "—",
              },
              { label: "Client User Name / Contact Person", value: amc.contact_person || "—" },
              { label: "Contact Number", value: amc.contact_phone || "—" },
              { label: "Region", value: amc.region || "—" },
              { label: "Nature", value: amc.nature ? `${amc.nature}${amc.visit_count ? ` · ${amc.visit_count} services` : ""}` : "—" },
              { label: "Email ID", value: amc.contact_email || "—" },
              {
                label: "Created By",
                value: (
                  <span className="inline-flex items-center gap-1.5">
                    <User size={13} className="text-gray-400" /> {amc.created_by_name || "—"}
                  </span>
                ),
              },
              { label: "Start Date", value: formatDate(amc.start_date) },
              { label: "End Date", value: formatDate(amc.end_date) },
              { label: "Last Service Date", value: formatDate(amc.last_service_date) },
              { label: "Next Service Date", value: formatDate(amc.next_service_date) },
              {
                label: "Renewal Alert",
                value: amc.renewal_reminder_days
                  ? `${amc.renewal_reminder_days} days before expiry`
                  : "—",
              },
              {
                label: "Per Pump Price",
                value:
                  amc.per_pump_price != null
                    ? `₹${Number(amc.per_pump_price).toLocaleString()}`
                    : "—",
              },
              {
                label: "Total Price",
                value:
                  amc.total_price != null
                    ? `₹${Number(amc.total_price).toLocaleString()}`
                    : "—",
              },
              {
                label: "GST Percent",
                value: amc.gst_percent != null ? `${amc.gst_percent}%` : "—",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-4 py-1.5 border-b border-gray-50 dark:border-gray-800 last:border-0"
              >
                <span className="text-sm text-gray-500 dark:text-gray-400">{item.label}</span>
                <span className="text-sm font-semibold text-gray-800 dark:text-white">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Visit Schedule (AMC calendar) */}
        {visitSchedule.length > 0 && (
          <Card className="overflow-hidden">
            <div className="px-5 py-3 bg-gray-50 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                Visit Schedule
              </p>
              <span className="text-xs text-gray-400">
                {visitSchedule.filter(v => v.status === "Completed").length} of {visitSchedule.length} completed
              </span>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visitSchedule.map((v) => (
                <button
                  type="button"
                  key={v.job?.id || `cal-${v.no}`}
                  onClick={() => v.job && navigate(`/jobs/${v.job.id}`)}
                  disabled={!v.job}
                  className={`text-left flex items-center gap-3 rounded-xl px-4 py-3 border transition ${
                    v.isNext
                      ? "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800"
                      : "bg-gray-50 dark:bg-gray-700/40 border-transparent"
                  } ${v.job ? "hover:border-blue-300 dark:hover:border-blue-700 cursor-pointer" : "cursor-default"}`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    v.status === "Completed" ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-blue-100 dark:bg-blue-900/30"
                  }`}>
                    {v.status === "Completed"
                      ? <CheckCircle size={14} className="text-emerald-600 dark:text-emerald-400" />
                      : <Calendar size={14} className="text-blue-600 dark:text-blue-400" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-gray-400">
                      {v.no ? `Visit ${v.no}` : "Extra visit"}{v.job ? ` · ${v.job.id}` : " · not on schedule"}{v.isNext ? " · Next" : ""}
                    </p>
                    <p className="text-sm font-semibold text-gray-800 dark:text-white">{formatDate(v.date)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {v.job?.technicians?.length ? v.job.technicians.map(t => t.name).join(", ") : "No technician yet"}
                    </p>
                  </div>
                  <VisitStatusBadge status={v.status} />
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Services */}
        {amc.services?.length > 0 && (
          <Card className="overflow-hidden">
            <div className="px-5 py-3 bg-gray-50 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-700">
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                Services Covered
              </p>
            </div>
            <div className="p-5">
              <div className="flex flex-wrap gap-2">
                {amc.services.map((s) => (
                  <span
                    key={s}
                    className="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs px-3 py-1.5 rounded-full font-medium"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* Pumps */}
        {amc.pumps?.length > 0 && (
          <Card className="overflow-hidden">
            <div className="px-5 py-3 bg-gray-50 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-700">
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                Pumps ({amc.pumps.length})
              </p>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {amc.pumps.map((pump, i) => {
                  const overdue = pump.next_service && pump.next_service <= new Date().toISOString().slice(0, 10);
                  return (
                    <div key={pump.id ?? i} className="bg-gray-50 dark:bg-gray-700/40 rounded-xl px-4 py-3 space-y-2">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                          <Package size={14} className="text-blue-600 dark:text-blue-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-mono font-bold text-gray-700 dark:text-gray-200 truncate">{pump.serial_number || "—"}</p>
                          <p className="text-xs text-gray-400 truncate">{pump.model_number || "—"}</p>
                        </div>
                        {pump.next_service && (
                          <div className="text-right flex-shrink-0">
                            <p className="text-[10px] text-gray-400 uppercase">Next service</p>
                            <p className={`text-xs font-bold ${overdue ? "text-red-600" : "text-blue-600 dark:text-blue-400"}`}>{fmtYmd(pump.next_service)}</p>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(pump.service_dates || []).length === 0 ? (
                          <span className="text-[11px] text-gray-400">No service recorded yet</span>
                        ) : pump.service_dates.map((d, k) => (
                          <span key={k} className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 font-medium">
                            {["1st", "2nd", "3rd"][k] || `${k + 1}th`}: {fmtYmd(d)}
                          </span>
                        ))}
                        {(pump.breakdown_dates || []).map((d, k) => (
                          <span key={`b${k}`} className="text-[11px] px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 font-medium">
                            Breakdown: {fmtYmd(d)}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        )}

        {/* Email reminders info */}
        <div className="bg-blue-50 dark:bg-blue-900/10 rounded-2xl border border-blue-100 dark:border-blue-900/30 p-4 space-y-2">
          <p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wide">
            Auto Email Reminders
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
            <Mail size={14} className="text-blue-500 flex-shrink-0" />
            Creation confirmation sent to client
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
            <AlertTriangle size={14} className="text-orange-500 flex-shrink-0" />
            Renewal reminder {amc.renewal_reminder_days || 30} days before expiry
          </p>
          {amc.next_service_date && (
            <p className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
              <Bell size={14} className="text-amber-500 flex-shrink-0" />
              Service reminder before {formatDate(amc.next_service_date)}
            </p>
          )}
        </div>

        {/* Edit Modal */}
        <Modal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          title="Edit AMC Contract"
          size="lg"
        >
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Contract Title"
                value={editForm.title}
                onChange={ef("title")}
                required
                className="col-span-full"
              />
              <PlantPicker
                clientId={amc.client_id}
                value={editForm.plant_id}
                label="Plant Name"
                className="col-span-full"
                onChange={(plant) => setEditForm(p => ({ ...p, plant_id: plant ? String(plant.id) : "" }))}
              />
              <DatePicker
                label="End Date"
                value={editForm.end_date}
                onChange={ef("end_date")}
              />
              <DatePicker
                label="Last Service Date"
                value={editForm.last_service_date}
                onChange={ef("last_service_date")}
              />
              <DatePicker
                label="Next Service Date"
                value={editForm.next_service_date}
                onChange={ef("next_service_date")}
              />
              <Select
                label="Nature"
                value={editForm.nature || ""}
                onChange={ef("nature")}
                options={[{ value: "", label: "Select" }, ...NATURES.map(n => ({ value: n, label: n }))]}
              />
              <Input
                label="PO No. (AMC Register Excel only)"
                value={editForm.po_number || ""}
                onChange={ef("po_number")}
              />
              <Select
                label="Renewal Reminder"
                value={editForm.renewal_reminder_days}
                onChange={ef("renewal_reminder_days")}
                options={[
                  { value: 15, label: "15 days" },
                  { value: 30, label: "30 days" },
                  { value: 60, label: "60 days" },
                  { value: 90, label: "90 days" },
                ]}
              />
              <div className="col-span-full">
                <Input
                  label="Services Covered (comma-separated)"
                  value={editForm.services_raw}
                  onChange={ef("services_raw")}
                  placeholder="HVAC Servicing, Filter Replacement, Emergency Support"
                />
              </div>
              {/* Pumps editor */}
              <div className="col-span-full rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Pumps</p>
                  <button type="button"
                    onClick={() => setEditForm(p => ({ ...p, pumps: [...(p.pumps || []), { serial_number: "", model_number: "" }] }))}
                    className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-semibold hover:text-blue-700 transition">
                    <Plus size={13} /> Add Pump
                  </button>
                </div>
                {!editForm.pumps?.length ? (
                  <p className="text-xs text-gray-400 text-center py-1">No pumps — click Add Pump to register one</p>
                ) : (
                  <div className="space-y-2">
                    {editForm.pumps.map((pump, i) => (
                      <div key={i} className="flex gap-2 items-end">
                        <Input
                          label={i === 0 ? "Serial Number" : ""}
                          value={pump.serial_number}
                          placeholder="VVD/5530"
                          className="flex-1"
                          onChange={e => setEditForm(p => ({ ...p, pumps: p.pumps.map((pu, j) => j === i ? { ...pu, serial_number: e.target.value } : pu) }))}
                        />
                        <Input
                          label={i === 0 ? "Model" : ""}
                          value={pump.model_number}
                          placeholder="CRI 5HP"
                          className="flex-1"
                          onChange={e => setEditForm(p => ({ ...p, pumps: p.pumps.map((pu, j) => j === i ? { ...pu, model_number: e.target.value } : pu) }))}
                        />
                        <button type="button"
                          onClick={() => setEditForm(p => ({ ...p, pumps: p.pumps.filter((_, j) => j !== i) }))}
                          className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition flex-shrink-0">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <Input
                label="Visit Count"
                type="number"
                min={0}
                max={8}
                value={editForm.visit_count}
                onChange={ef("visit_count")}
              />
              {/* Visit schedule editor — one date per visit */}
              {parseInt(editForm.visit_count) > 0 && (
                <div className="col-span-full rounded-xl border border-blue-100 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10 p-3 space-y-2">
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                    <Calendar size={12} /> Visit Schedule
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: Math.min(parseInt(editForm.visit_count) || 0, 8) }).map((_, i) => (
                      <DatePicker
                        key={i + 1}
                        label={`Visit ${i + 1}`}
                        value={editForm[`service_date_${i + 1}`]}
                        onChange={ef(`service_date_${i + 1}`)}
                      />
                    ))}
                  </div>
                </div>
              )}
              <Input
                label="Pumps Count"
                type="number"
                value={editForm.pumps_count}
                onChange={ef("pumps_count")}
              />
              <Input
                label="Per Pump Price (₹)"
                type="number"
                value={editForm.per_pump_price}
                onChange={ef("per_pump_price")}
              />
              <Input
                label="Total Price (₹)"
                type="number"
                value={editForm.total_price}
                readOnly
              />
              <Input
                label="GST Percent"
                type="number"
                value={editForm.gst_percent}
                onChange={ef("gst_percent")}
              />
              <Input
                label="Contract Value (₹)"
                type="number"
                value={editForm.value}
                readOnly
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" className="flex-1" disabled={editSaving}>
                {editSaving ? "Saving…" : "Update AMC"}
              </Button>
              <Button variant="secondary" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Modal>

        {/* Delete confirmation */}
        <Modal
          isOpen={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          title="Confirm Delete"
          size="sm"
        >
          <p className="text-gray-600 dark:text-gray-300 text-sm mb-5">
            Delete this AMC contract permanently? This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <Button variant="danger" onClick={handleDelete} className="flex-1">
              Delete
            </Button>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
          </div>
        </Modal>

        {toast && <Toast {...toast} onClose={() => {}} />}
      </div>
    </PageTransition>
  );
}
