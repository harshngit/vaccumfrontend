import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion"; // motion used as motion.div — ESLint false positive
import {
  Plus, Briefcase, ArrowRight, Calendar, User, X,
  CheckCircle, Loader2, Upload, MoreVertical, Eye,
  Camera, ShieldCheck, Download, Building2, MapPin, Search, UserCog, Trash2, AlertTriangle, XCircle,
  ChevronLeft, ChevronRight, Pencil, Phone,
} from "lucide-react";
import axios from "axios";
import { useApp } from "../context/AppContext";
import {
  PageTransition, Card, Badge, Button, Modal, Input,
  Select, DatePicker, Textarea, SectionHeader, EmptyState, useToast, Toast,
} from "../components/ui";
import {
  MultiTechPicker, PlantPicker, VisitStatusBadge, VisitEditModal, VISIT_STATUSES, PumpChecklist,
} from "../components/visitShared";

const API_BASE_URL = "https://api.vdtil.com/api";

const STATUSES   = ["Raised", "Assigned", "In Progress", "Closed", "Cancelled"];
const PRIORITIES = ["Low", "Medium", "High", "Critical"];
const CATEGORIES = ["Service", "AMC Visit", "Breakdown", "Installation & Commissioning", "Inspection", "Workshop", "Trial", "Office", "Office Visit", "Vendor Visit", "Trial Pump Installation"];

const STATUS_FLOW    = { Raised: "Assigned", Assigned: "In Progress", "In Progress": "Closed" };
const ITEMS_PER_PAGE = 15;

const STATUS_DOT = {
  Raised:        "bg-purple-500",
  Assigned:      "bg-blue-500",
  "In Progress": "bg-amber-500",
  Closed:        "bg-emerald-500",
  Cancelled:     "bg-gray-400",
};
const PRIORITY_COLORS = {
  Low:      "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  Medium:   "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  High:     "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
  Critical: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
};

const EMPTY_FORM = {
  title: "", client_id: "", technician_ids: [],
  priority: "Medium", category: "Service",
  description: "", date_mode: "single", scheduled_date: "", start_date: "", end_date: "", amount: "",
  amc_id: "",
  plant_id: "", plant_location: "", contact_person: "", contact_phone: "",
  visit_status: "Planned", remarks: "",
};

// eslint-disable-next-line no-unused-vars
function AutocompleteInput({ items, value, onChange, label, required, placeholder, icon: Icon, subField, className = "" }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const containerRef = useRef();
  const inputRef = useRef();

  useEffect(() => {
    const handler = (e) => { if (containerRef.current && !containerRef.current.contains(e.target)) setFocused(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selected = items.find(c => c.id === value || String(c.id) === String(value));
  const q = query.toLowerCase();
  const filtered = q
    ? items.filter(c => c.name?.toLowerCase().includes(q) || (subField && c[subField]?.toLowerCase().includes(q)) || c.phone?.includes(query))
    : items;

  const handleSelect = (c) => { onChange(c.id); setQuery(c.name); setFocused(false); };
  const handleClear = () => { onChange(""); setQuery(""); inputRef.current?.focus(); };
  const displayQuery = focused ? query : (selected ? selected.name : query);

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}{required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={displayQuery}
          onChange={(e) => { setQuery(e.target.value); setFocused(true); if (value) onChange(""); }}
          onFocus={() => setFocused(true)}
          placeholder={placeholder || `Search ${label?.toLowerCase()}...`}
          className={`w-full pl-9 pr-9 py-2 rounded-xl border text-sm transition-all ${
            focused ? "border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-gray-800" : "border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700"
          } text-gray-900 dark:text-gray-100 focus:outline-none`}
        />
        {(query || value) && (
          <button type="button" onClick={handleClear} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <X size={14} />
          </button>
        )}
      </div>
      <AnimatePresence>
        {focused && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.1 }}
            className="absolute z-[100] left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="max-h-64 overflow-y-auto py-1 custom-scrollbar">
              {filtered.length === 0 ? (
                <div className="px-4 py-4 text-sm text-gray-400 text-center">No results found</div>
              ) : (
                filtered.map((c) => {
                  const isSelected = String(c.id) === String(value);
                  return (
                    <div key={c.id} onClick={() => handleSelect(c)}
                      className={`px-4 py-3 cursor-pointer transition-colors ${isSelected ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-gray-50 dark:hover:bg-gray-700/50"}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                            <Icon size={14} className="text-blue-600 dark:text-blue-400" />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-sm font-medium truncate ${isSelected ? "text-blue-600 dark:text-blue-400" : "text-gray-900 dark:text-gray-100"}`}>{c.name}</p>
                            {subField && c[subField] && (
                              <p className="text-xs text-gray-400 truncate flex items-center gap-1 mt-0.5">
                                <MapPin size={10} className="flex-shrink-0" /> {c[subField]}
                              </p>
                            )}
                          </div>
                        </div>
                        {isSelected && <CheckCircle size={14} className="text-blue-500 flex-shrink-0" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ActionMenu({ items, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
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
      className="absolute right-0 top-full mt-1 z-50 w-44 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl py-1 overflow-hidden"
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
          <item.icon size={14} />
          {item.label}
        </button>
      ))}
    </motion.div>
  );
}

function ClientSearch({ value, onChange, required }) {
  const [query, setQuery]               = useState("");
  const [results, setResults]           = useState([]);
  const [fetching, setFetching]         = useState(false);
  const [open, setOpen]                 = useState(false);
  const [debouncedQuery, setDebouncedQ] = useState("");
  const ref      = useRef();
  const inputRef = useRef();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(query), 350);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setFetching(true);
      try {
        const token = localStorage.getItem("token");
        const params = { limit: 25 };
        if (debouncedQuery.trim()) params.search = debouncedQuery.trim();
        const res = await axios.get(`${API_BASE_URL}/clients`, {
          headers: { Authorization: `Bearer ${token}` }, params,
        });
        if (!cancelled && res.data.success) setResults(res.data.data || []);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setFetching(false);
      }
    })();
    return () => { cancelled = true; };
  }, [debouncedQuery, open]);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = (c) => { onChange(c); setQuery(c.name); setOpen(false); };
  const handleClear = (e) => {
    e.preventDefault(); e.stopPropagation();
    onChange(null); setQuery(""); setResults([]); setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  return (
    <div className="relative" ref={ref}>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        Client{required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <div className={`relative flex items-center rounded-xl border transition-all ${
        open ? "border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-gray-800"
             : "border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700"
      }`}>
        <Search size={14} className="absolute left-3 text-gray-400 pointer-events-none shrink-0" />
        <input ref={inputRef} type="text" value={query} autoComplete="off"
          onChange={e => { setQuery(e.target.value); setOpen(true); if (!e.target.value) onChange(null); }}
          onFocus={() => setOpen(true)}
          placeholder="Search clients…"
          className="w-full pl-9 pr-8 py-2 bg-transparent text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none"
        />
        {fetching
          ? <Loader2 size={13} className="absolute right-3 text-blue-400 animate-spin shrink-0" />
          : (value || query)
          ? <button type="button" onMouseDown={handleClear} className="absolute right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={14} /></button>
          : null
        }
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }} transition={{ duration: 0.12 }}
            className="absolute z-[100] left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="max-h-60 overflow-y-auto">
              {fetching && results.length === 0
                ? <div className="px-4 py-6 text-sm text-gray-400 text-center flex items-center justify-center gap-2"><Loader2 size={14} className="animate-spin" /> Searching…</div>
                : results.length === 0
                ? <div className="px-4 py-5 text-sm text-gray-400 text-center">{query.trim() ? `No clients match "${query}"` : "No clients found"}</div>
                : results.map(c => {
                    const isSelected = String(c.id) === String(value);
                    return (
                      <div key={c.id} onMouseDown={() => handleSelect(c)}
                        className={`px-4 py-3 cursor-pointer transition-colors ${isSelected ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-gray-50 dark:hover:bg-gray-700/50"}`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
                            <Building2 size={14} className="text-blue-600 dark:text-blue-400" />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-sm font-medium truncate ${isSelected ? "text-blue-600 dark:text-blue-400" : "text-gray-900 dark:text-gray-100"}`}>{c.name}</p>
                            {c.address && <p className="text-xs text-gray-400 truncate flex items-center gap-1 mt-0.5"><MapPin size={10} className="shrink-0" /> {c.address}</p>}
                          </div>
                        </div>
                      </div>
                    );
                  })
              }
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAY_NAMES   = ["Su","Mo","Tu","We","Th","Fr","Sa"];

function DateRangePicker({ startDate, endDate, onStartChange, onEndChange }) {
  const now = new Date();
  const [view, setView]   = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [open, setOpen]   = useState(false);
  const [phase, setPhase] = useState("start");
  const [hover, setHover] = useState(null);
  const containerRef = useRef();

  useEffect(() => {
    const handler = (e) => { if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const openAs = (p) => {
    setPhase(p);
    if (p === "start" && startDate) { const d = new Date(startDate); setView({ year: d.getFullYear(), month: d.getMonth() }); }
    else if (p === "end" && (endDate || startDate)) { const d = new Date(endDate || startDate); setView({ year: d.getFullYear(), month: d.getMonth() }); }
    setOpen(true);
  };

  const { year, month } = view;
  const toISO = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const handleDay = (d) => {
    const iso = toISO(year, month, d);
    if (phase === "start") {
      onStartChange(iso); onEndChange(""); setPhase("end");
    } else {
      if (iso < startDate) { onStartChange(iso); onEndChange(startDate); }
      else { onEndChange(iso); }
      setOpen(false); setPhase("start"); setHover(null);
    }
  };

  const clear = (e) => { e.stopPropagation(); onStartChange(""); onEndChange(""); setPhase("start"); setHover(null); setOpen(false); };
  const prevMonth = () => setView(v => v.month === 0 ? { year: v.year - 1, month: 11 } : { ...v, month: v.month - 1 });
  const nextMonth = () => setView(v => v.month === 11 ? { year: v.year + 1, month: 0  } : { ...v, month: v.month + 1 });

  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  return (
    <div className="relative" ref={containerRef}>
      {/* START / END trigger fields */}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => openAs("start")}
          className={`flex-1 px-3 py-2.5 rounded-xl border text-left transition-all ${open && phase === "start" ? "border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-gray-800" : "border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700"}`}>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide block">Start</span>
          <span className={`text-sm ${startDate ? "text-gray-900 dark:text-white font-medium" : "text-gray-400"}`}>{startDate || "Pick date"}</span>
        </button>
        <ArrowRight size={13} className="text-gray-300 dark:text-gray-600 flex-shrink-0" />
        <button type="button" onClick={() => openAs("end")}
          className={`flex-1 px-3 py-2.5 rounded-xl border text-left transition-all ${open && phase === "end" ? "border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-gray-800" : "border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700"}`}>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide block">End</span>
          <span className={`text-sm ${endDate ? "text-gray-900 dark:text-white font-medium" : "text-gray-400"}`}>{endDate || "Pick date"}</span>
        </button>
        {(startDate || endDate) && (
          <button type="button" onClick={clear} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition flex-shrink-0">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Popup calendar */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute z-[110] left-0 right-0 mt-1.5 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl shadow-2xl p-4"
          >
            <p className="text-xs text-center font-semibold text-blue-500 dark:text-blue-400 mb-3">
              {phase === "start" ? "Select start date" : "Now select end date"}
            </p>

            <div className="flex items-center justify-between mb-2">
              <button type="button" onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition">
                <ChevronLeft size={15} />
              </button>
              <span className="text-sm font-bold text-gray-800 dark:text-white">{MONTH_NAMES[month]} {year}</span>
              <button type="button" onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition">
                <ChevronRight size={15} />
              </button>
            </div>

            <div className="grid grid-cols-7 mb-1">
              {DAY_NAMES.map(n => <div key={n} className="text-center text-[10px] font-bold text-gray-400 py-1">{n}</div>)}
            </div>

            <div className="grid grid-cols-7">
              {cells.map((d, i) => {
                if (!d) return <div key={`e${i}`} />;
                const iso     = toISO(year, month, d);
                const isStart = iso === startDate;
                const isEnd   = iso === endDate;
                const eff     = endDate || (phase === "end" && hover ? hover : null);
                const lo      = startDate && eff ? Math.min(startDate, eff) : null;
                const hi      = startDate && eff ? Math.max(startDate, eff) : null;
                const inRange = lo && hi && iso > lo && iso < hi;
                return (
                  <button key={d} type="button"
                    onClick={() => handleDay(d)}
                    onMouseEnter={() => phase === "end" && startDate && setHover(iso)}
                    onMouseLeave={() => setHover(null)}
                    className={`h-8 w-full text-xs font-medium transition-all ${
                      isStart || isEnd
                        ? "bg-blue-600 text-white font-bold rounded-lg"
                        : inRange
                        ? "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300"
                        : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                    }`}
                  >{d}</button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Jobs() {
  const { currentUser } = useApp();
  const navigate = useNavigate();
  const { toast, showToast } = useToast();

  const [jobs, setJobs]               = useState([]);
  const [clients, setClients]         = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [amcContracts, setAmcContracts] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [filter, setFilter]           = useState("All");
  const [menuOpen, setMenuOpen]       = useState(null);

  const [modalOpen, setModalOpen]   = useState(false);
  const [form, setForm]             = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [closeModal, setCloseModal]     = useState(false);
  const [closingJob, setClosingJob]     = useState(null);
  const [verifyImages, setVerifyImages] = useState([]);
  const [closing, setClosing]           = useState(false);
  const [closePumps, setClosePumps]     = useState([]);
  const [closePumpIds, setClosePumpIds] = useState([]);
  const fileRef = useRef();

  const [deleteJob, setDeleteJob]   = useState(null);
  const [deleting, setDeleting]     = useState(false);
  const [cancelModal, setCancelModal] = useState(false);
  const [cancelJob, setCancelJob]   = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [page, setPage]             = useState(1);

  const [availability, setAvailability]   = useState(null);
  const [checkingAvail, setCheckingAvail] = useState(false);

  // Export
  const [exportOpen, setExportOpen]       = useState(false);
  const [exporting, setExporting]         = useState(false);
  const now = new Date();
  const [exportMonth, setExportMonth]     = useState(now.getMonth() + 1);
  const [exportYear, setExportYear]       = useState(now.getFullYear());
  const [exportTechId, setExportTechId]   = useState("");
  const [exportStatus, setExportStatus]   = useState("");
  const [exportCategory, setExportCategory] = useState("");
  const [exportDay, setExportDay]         = useState("");
  const [exportMode, setExportMode]       = useState("month"); // month | range
  const [exportFrom, setExportFrom]       = useState("");
  const [exportTo, setExportTo]           = useState("");
  const [exportVisitStatus, setExportVisitStatus] = useState("");
  const [exportClientId, setExportClientId] = useState("");

  const [visitFilter, setVisitFilter] = useState("All");
  const [editJob, setEditJob]         = useState(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchJobs(); fetchClients(); fetchTechnicians(); fetchAmcContracts(); }, []);

  // Reset to page 1 whenever the active tab changes
  useEffect(() => { setPage(1); }, [filter, visitFilter]);

  // Derive stable primitive keys — effect only re-runs when content actually changes
  const _techIdsKey = form.technician_ids.join(",");
  const _dateKey    = form.scheduled_date || form.start_date || "";

  // Technician availability check
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!modalOpen || !_techIdsKey || !_dateKey) { setAvailability(null); return; }
    let cancelled = false;
    setCheckingAvail(true);
    const timer = setTimeout(async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(`${API_BASE_URL}/jobs/technician-availability`, {
          headers: { Authorization: `Bearer ${token}` },
          params: { technician_ids: _techIdsKey, date: _dateKey },
        });
        if (!cancelled) setAvailability(res.data.success ? (res.data.technicians || []) : null);
      } catch {
        if (!cancelled) setAvailability(null);
      } finally {
        if (!cancelled) setCheckingAvail(false);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [_techIdsKey, _dateKey, modalOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      // Always fetch all jobs so every tab's count is correct; filtering is done client-side
      const url = (currentUser?.role === "technician" && currentUser?.id)
        ? `${API_BASE_URL}/jobs/by-user/${currentUser.id}`
        : `${API_BASE_URL}/jobs`;
      const res = await axios.get(url, { headers: { Authorization: `Bearer ${token}` }, params: { limit: 500 } });
      if (res.data.success) setJobs(res.data.data || []);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to fetch jobs", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchClients = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE_URL}/clients`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.data.success) setClients(res.data.data || []);
    } catch { /* ignore */ }
  };

  const fetchTechnicians = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE_URL}/technicians`, { headers: { Authorization: `Bearer ${token}` }, params: { limit: 200 } });
      if (res.data.success) setTechnicians(res.data.data || []);
    } catch { /* ignore */ }
  };

  const fetchAmcContracts = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE_URL}/amc`, { headers: { Authorization: `Bearer ${token}` }, params: { limit: 200 } });
      if (res.data.success) setAmcContracts(res.data.data || []);
    } catch { /* ignore */ }
  };

  const f = (field) => (e) => setForm(p => ({ ...p, [field]: e.target.value }));

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.date_mode === "range" && form.start_date && !form.end_date) {
      showToast("End date is required when using a date range", "error"); return;
    }
    if (!form.plant_location.trim() || !form.contact_person.trim()) {
      showToast("Plant location and client user name are required", "error"); return;
    }
    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const payload = { title: form.title.trim(), client_id: parseInt(form.client_id), priority: form.priority, category: form.category };
      if (form.technician_ids.length > 0) payload.technician_ids = form.technician_ids.map(Number);
      if (form.description) payload.description = form.description.trim();
      if (form.amount)      payload.amount      = parseFloat(form.amount);
      if (form.amc_id)      payload.amc_id      = form.amc_id;
      if (form.plant_id)    payload.plant_id    = parseInt(form.plant_id);
      payload.plant_location = form.plant_location.trim();
      payload.contact_person = form.contact_person.trim();
      if (form.contact_phone.trim()) payload.contact_phone = form.contact_phone.trim();
      if (form.remarks.trim())       payload.remarks       = form.remarks.trim();
      payload.visit_status = form.visit_status;
      if (form.date_mode === "single") {
        if (form.scheduled_date) payload.scheduled_date = form.scheduled_date;
      } else {
        if (form.start_date) payload.start_date = form.start_date;
        if (form.end_date)   payload.end_date   = form.end_date;
      }

      await axios.post(`${API_BASE_URL}/jobs`, payload, { headers: { Authorization: `Bearer ${token}` } });
      showToast("Visit scheduled!");
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setAvailability(null);
      fetchJobs();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to raise job", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const advanceStatus = (job) => {
    setMenuOpen(null);
    const next = STATUS_FLOW[job.status];
    if (!next) return;
    if (job.status === "In Progress") {
      setClosingJob(job);
      setVerifyImages([]);
      setClosePumps([]);
      setClosePumpIds([]);
      setCloseModal(true);
      // AMC visit: load the contract's pumps so the serviced ones can be ticked
      if (job.amc_id) {
        const token = localStorage.getItem("token");
        axios.get(`${API_BASE_URL}/jobs/${job.id}`, { headers: { Authorization: `Bearer ${token}` } })
          .then(res => {
            const pumps = res.data?.data?.amc_pumps || [];
            setClosePumps(pumps);
            setClosePumpIds(pumps.map(p => p.id));
          })
          .catch(() => {});
      }
      return;
    }
    doAdvance(job, next);
  };

  const doAdvance = async (job, next) => {
    try {
      const token = localStorage.getItem("token");
      await axios.patch(`${API_BASE_URL}/jobs/${job.id}/status`, { status: next }, { headers: { Authorization: `Bearer ${token}` } });
      showToast(`Job moved to ${next}`);
      fetchJobs();
    } catch (err) {
      showToast(err.response?.data?.message || "Status update failed", "error");
    }
  };

  const handleVerifyImageSelect = async (e) => {
    const rawFiles = Array.from(e.target.files);
    if (!rawFiles.length) return;
    const files = await Promise.all(
      rawFiles.map(async f => {
        const buf = await f.arrayBuffer();
        return new File([buf], f.name, { type: f.type || "image/jpeg" });
      })
    );
    e.target.value = "";
    setVerifyImages(p => [...p, ...files.map(file => ({ file, preview: URL.createObjectURL(file), uploading: false, uploaded_url: null, error: null }))]);
  };

  const removeVerifyImage = (idx) => setVerifyImages(p => p.filter((_, i) => i !== idx));

  const uploadVerifyImage = async (imgObj, idx) => {
    setVerifyImages(p => p.map((im, i) => i === idx ? { ...im, uploading: true, error: null } : im));
    try {
      const token = localStorage.getItem("token");
      const fd = new FormData();
      fd.append("images", imgObj.file);
      const uploadRes = await axios.post(`${API_BASE_URL}/upload?entity_type=job&entity_id=${closingJob.id}`, fd, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const uploaded = uploadRes.data.data?.[0];
      if (!uploaded) throw new Error("Upload response empty");
      await axios.post(`${API_BASE_URL}/jobs/${closingJob.id}/images`, {
        file_name: uploaded.original_name, file_url: uploaded.file_url,
        mime_type: uploaded.mime_type || "image/jpeg", file_size_bytes: uploaded.file_size_bytes,
      }, { headers: { Authorization: `Bearer ${token}` } });
      setVerifyImages(p => p.map((im, i) => i === idx ? { ...im, uploading: false, uploaded_url: uploaded.file_url } : im));
    } catch {
      setVerifyImages(p => p.map((im, i) => i === idx ? { ...im, uploading: false, error: "Upload failed" } : im));
    }
  };

  const handleCloseJob = async () => {
    if (!closingJob) return;
    setClosing(true);
    const pending = verifyImages.map((im, idx) => ({ im, idx })).filter(x => !x.im.uploaded_url && !x.im.uploading);
    await Promise.all(pending.map(({ im, idx }) => uploadVerifyImage(im, idx)));
    if (verifyImages.some(im => im.error)) { showToast("Some images failed. Please retry.", "error"); setClosing(false); return; }
    try {
      const token = localStorage.getItem("token");
      await axios.patch(`${API_BASE_URL}/jobs/${closingJob.id}/status`,
        { status: "Closed", ...(closePumps.length ? { pump_ids: closePumpIds } : {}) },
        { headers: { Authorization: `Bearer ${token}` } });
      showToast(`Job ${closingJob.id} closed!`);
      setCloseModal(false); setClosingJob(null); setVerifyImages([]);
      fetchJobs();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to close job", "error");
    } finally {
      setClosing(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const token = localStorage.getItem("token");
      // Visit Planner: technicians × days
      if (exportMode === "planner") {
        const params = {};
        if (exportFrom)   params.from_date     = exportFrom;
        if (exportTo)     params.to_date       = exportTo;
        if (exportTechId) params.technician_id = exportTechId;
        const res = await axios.get(`${API_BASE_URL}/reports/visit-planner/excel`, {
          headers: { Authorization: `Bearer ${token}` }, params, responseType: "blob",
        });
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const a = document.createElement("a");
        a.href = url;
        a.download = `visit-planner-${exportFrom || "this-week"}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);
        showToast("Visit Planner downloaded!");
        setExportOpen(false);
        return;
      }
      const params = exportMode === "range"
        ? { from_date: exportFrom || undefined, to_date: exportTo || undefined }
        : { month: exportMonth, year: exportYear };
      if (exportMode === "range" && !exportFrom && !exportTo) {
        showToast("Pick a from or to date", "error"); setExporting(false); return;
      }
      if (exportMode === "month" && exportDay) params.day = exportDay;
      if (exportVisitStatus) params.visit_status = exportVisitStatus;
      if (exportClientId)    params.client_id    = exportClientId;
      if (exportTechId)   params.technician_id = exportTechId;
      if (exportStatus)   params.status        = exportStatus;
      if (exportCategory) params.category      = exportCategory;

      const res = await axios.get(`${API_BASE_URL}/reports/visit-schedule/excel`, {
        headers: { Authorization: `Bearer ${token}` },
        params,
        responseType: "blob",
      });

      const url  = window.URL.createObjectURL(new Blob([res.data]));
      const a    = document.createElement("a");
      a.href     = url;
      a.download = exportMode === "range"
        ? `visit-schedule-${exportFrom || "start"}-to-${exportTo || "end"}.xlsx`
        : `visit-schedule-${exportYear}-${String(exportMonth).padStart(2, "0")}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      showToast("Excel downloaded!");
      setExportOpen(false);
    } catch (err) {
      showToast(err.response?.data?.message || "Export failed", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleCancelJob = async () => {
    if (!cancelJob) return;
    setCancelling(true);
    try {
      const token = localStorage.getItem("token");
      const body = { status: "Cancelled" };
      if (cancelReason.trim()) body.cancel_reason = cancelReason.trim();
      await axios.patch(`${API_BASE_URL}/jobs/${cancelJob.id}/status`, body, { headers: { Authorization: `Bearer ${token}` } });
      showToast("Job cancelled");
      setCancelModal(false); setCancelJob(null); setCancelReason("");
      fetchJobs();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to cancel job", "error");
    } finally {
      setCancelling(false);
    }
  };

  const canRaise  = !["technician", "labour"].includes(currentUser?.role);
  const isAdmin   = currentUser?.role?.toLowerCase() === "admin";
  const canCancel = ["admin", "manager"].includes(currentUser?.role?.toLowerCase());

  const handleDelete = (job) => {
    setMenuOpen(null);
    setDeleteJob(job);
  };

  const confirmDelete = async () => {
    if (!deleteJob) return;
    setDeleting(true);
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${API_BASE_URL}/jobs/${deleteJob.id}`, { headers: { Authorization: `Bearer ${token}` } });
      showToast("Job deleted");
      setDeleteJob(null);
      fetchJobs();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete job", "error");
    } finally {
      setDeleting(false);
    }
  };

  const activeCount    = jobs.filter(j => j.status !== "Closed").length;
  const filtered       = jobs
    .filter(j => filter === "All" || j.status === filter)
    .filter(j => visitFilter === "All" || (j.status !== "Cancelled" && j.visit_status === visitFilter));
  const totalPages     = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginatedJobs  = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const statusCounts = {};
  STATUSES.forEach(s => { statusCounts[s] = jobs.filter(j => j.status === s).length; });

  return (
    <PageTransition>
      <div className="p-4 md:p-6 max-w-7xl mx-auto">
        <SectionHeader
          title="Visit Scheduled"
          subtitle={`${activeCount} active of ${jobs.length} total`}
          action={<div className="flex gap-2">
            <Button variant="secondary" onClick={() => setExportOpen(true)}><Download size={15} /> Export</Button>
            {canRaise && <Button onClick={() => setModalOpen(true)}><Plus size={16} /> Raise Job</Button>}
          </div>}
        />

        {/* Status tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-700 mb-5 overflow-x-auto">
          {["All", ...STATUSES].map(s => {
            const count = s === "All" ? jobs.length : statusCounts[s];
            return (
              <button key={s} onClick={() => setFilter(s)}
                className={`relative flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  filter === s
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
              >
                {s !== "All" && <span className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[s]}`} />}
                {s}
                <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-medium tabular-nums min-w-[18px] text-center ${
                  filter === s
                    ? "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
                    : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400"
                }`}>{loading ? "·" : count}</span>
                {filter === s && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-t-sm" />}
              </button>
            );
          })}
        </div>

        {/* Visit status filter */}
        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          <span className="text-xs text-gray-400 mr-1">Visit status:</span>
          {["All", ...VISIT_STATUSES].map(v => {
            const count = v === "All" ? null : jobs.filter(j => j.status !== "Cancelled" && j.visit_status === v).length;
            return (
              <button key={v} onClick={() => setVisitFilter(v)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${visitFilter === v
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"}`}>
                {v}{count !== null && !loading ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 animate-pulse flex items-center gap-3">
                <div className="w-1 h-14 bg-gray-200 dark:bg-gray-700 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="flex gap-2 items-center">
                    <div className="h-3 w-14 bg-gray-200 dark:bg-gray-700 rounded" />
                    <div className="h-3 w-10 bg-gray-200 dark:bg-gray-700 rounded" />
                  </div>
                  <div className="h-4 w-2/3 bg-gray-200 dark:bg-gray-700 rounded" />
                  <div className="h-3 w-1/2 bg-gray-100 dark:bg-gray-800 rounded" />
                </div>
                <div className="h-5 w-20 bg-gray-200 dark:bg-gray-700 rounded-full flex-shrink-0" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Briefcase} title="No jobs found" description={filter === "All" ? "Raise a new job to get started." : `No jobs with status "${filter}".`} />
        ) : (
          <div className="space-y-2">
            {paginatedJobs.map((job, i) => (
              <motion.div key={job.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }}>
                <Card hover className="p-4 cursor-pointer" onClick={() => navigate(`/jobs/${job.id}`)}>
                  <div className="flex items-center gap-3">
                    {/* Status bar */}
                    <div className={`w-1 self-stretch rounded-full flex-shrink-0 ${STATUS_DOT[job.status]}`} />

                    {/* Main content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-0.5">
                            <span className="font-mono text-xs text-blue-500 dark:text-blue-400 font-bold">{job.id}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${PRIORITY_COLORS[job.priority] || PRIORITY_COLORS.Medium}`}>{job.priority}</span>
                            {job.category && (
                              <span className="hidden sm:inline text-[10px] px-2 py-0.5 rounded-full font-medium bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{job.category}</span>
                            )}
                          </div>
                          <p className="font-semibold text-gray-900 dark:text-white text-sm truncate">{job.title}</p>
                        </div>

                        {/* Right side */}
                        <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                          {job.status !== "Cancelled" && <VisitStatusBadge status={job.visit_status} className="hidden sm:inline-flex" />}
                          <Badge label={job.status} />
                          {job.amount > 0 && (
                            <span className="text-sm font-bold text-gray-900 dark:text-white hidden sm:block">₹{Number(job.amount).toLocaleString()}</span>
                          )}
                          {canRaise && (
                            <div className="relative">
                              <button
                                onClick={() => setMenuOpen(menuOpen === job.id ? null : job.id)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
                              >
                                <MoreVertical size={15} />
                              </button>
                              <AnimatePresence>
                                {menuOpen === job.id && (
                                  <ActionMenu onClose={() => setMenuOpen(null)} items={[
                                    { label: "View Details", icon: Eye, onClick: () => { setMenuOpen(null); navigate(`/jobs/${job.id}`); } },
                                    ...(job.status !== "Cancelled" ? [{ label: "Edit Visit", icon: Pencil, onClick: () => { setMenuOpen(null); setEditJob(job); } }] : []),
                                    ...(STATUS_FLOW[job.status] ? [{
                                      label: job.status === "In Progress" ? "Close Job" : `Move to ${STATUS_FLOW[job.status]}`,
                                      icon: job.status === "In Progress" ? Camera : ArrowRight,
                                      onClick: () => advanceStatus(job),
                                    }] : []),
                                    ...(canCancel && ["Raised", "Assigned"].includes(job.status) ? [{
                                      label: "Cancel Job", icon: XCircle, danger: true,
                                      onClick: () => { setMenuOpen(null); setCancelJob(job); setCancelReason(""); setCancelModal(true); },
                                    }] : []),
                                    ...(isAdmin && job.status !== "In Progress" ? [{
                                      label: "Delete", icon: Trash2, danger: true,
                                      onClick: () => handleDelete(job),
                                    }] : []),
                                  ]} />
                                )}
                              </AnimatePresence>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Meta row */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                        {job.client_name && <span className="flex items-center gap-1.5"><Building2 size={11} className="flex-shrink-0" />{job.client_name}{job.plant_name ? ` · ${job.plant_name}` : ""}</span>}
                        {job.plant_location && <span className="flex items-center gap-1.5 max-w-[16rem] truncate"><MapPin size={11} className="flex-shrink-0" /><span className="truncate">{job.plant_location}</span></span>}
                        {job.contact_person && <span className="flex items-center gap-1.5"><Phone size={11} className="flex-shrink-0" />{job.contact_person}{job.contact_phone ? ` (${job.contact_phone})` : ""}</span>}
                        {(job.technicians?.length > 0 || job.technician_name) && (
                          <span className="flex items-center gap-1.5">
                            <User size={11} className="text-blue-400 flex-shrink-0" />
                            {job.technicians?.length > 0 ? job.technicians.map(t => t.name).join(", ") : job.technician_name}
                          </span>
                        )}
                        {(job.scheduled_date || job.start_date) && (
                          <span className="flex items-center gap-1.5">
                            <Calendar size={11} className="flex-shrink-0" />
                            {job.start_date
                              ? `${job.start_date.slice(0, 10)} → ${job.end_date?.slice(0, 10) ?? ""}`
                              : job.scheduled_date.slice(0, 10)}
                          </span>
                        )}
                        {job.amc_id && (
                          <span className="flex items-center gap-1.5 text-purple-500 font-medium">
                            <ShieldCheck size={11} className="flex-shrink-0" />{job.amc_title || "AMC"}{job.amc_plant_name ? ` · ${job.amc_plant_name}` : ""}
                          </span>
                        )}
                        {job.amount > 0 && (
                          <span className="sm:hidden font-bold text-gray-900 dark:text-white">₹{Number(job.amount).toLocaleString()}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && filtered.length > ITEMS_PER_PAGE && (
          <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing{" "}
              <span className="font-semibold text-gray-900 dark:text-white">{(page - 1) * ITEMS_PER_PAGE + 1}</span>
              {" – "}
              <span className="font-semibold text-gray-900 dark:text-white">{Math.min(page * ITEMS_PER_PAGE, filtered.length)}</span>
              {" of "}
              <span className="font-semibold text-gray-900 dark:text-white">{filtered.length}</span>
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg text-sm font-medium border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                ← Prev
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(pg => pg === 1 || pg === totalPages || Math.abs(pg - page) <= 1)
                .reduce((acc, pg, idx, arr) => {
                  if (idx > 0 && pg - arr[idx - 1] > 1) acc.push("…");
                  acc.push(pg);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === "…" ? (
                    <span key={`ellipsis-${idx}`} className="w-8 text-center text-gray-400 text-sm">…</span>
                  ) : (
                    <button
                      key={item}
                      onClick={() => setPage(item)}
                      className={`w-8 h-8 rounded-lg text-sm font-medium transition-all ${
                        page === item
                          ? "bg-blue-600 text-white"
                          : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 rounded-lg text-sm font-medium border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Next →
              </button>
            </div>
          </div>
        )}

        {/* Raise Job Modal */}
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Schedule New Visit" size="lg">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Job Title" value={form.title} onChange={f("title")} required className="col-span-full" />
              <ClientSearch
                value={form.client_id}
                onChange={client => setForm(p => ({
                  ...p,
                  client_id: client ? String(client.id) : "",
                  amc_id: "", plant_id: "",
                  // Start from the client's own address / contact; a plant overrides these
                  plant_location: client?.address || "",
                  contact_person: client?.contact_person || "",
                  contact_phone:  client?.phone || "",
                }))}
                required
              />
              <PlantPicker
                clientId={form.client_id}
                value={form.plant_id}
                label="Plant Name"
                onChange={plant => setForm(p => ({
                  ...p,
                  plant_id: plant ? String(plant.id) : "",
                  plant_location: plant?.location || p.plant_location,
                  contact_person: plant?.contact_person || p.contact_person,
                  contact_phone:  plant?.contact_phone  || p.contact_phone,
                }))}
              />
              <Input label="Plant Location / Address" value={form.plant_location} onChange={f("plant_location")} required className="col-span-full" placeholder="Where the visit takes place" />
              <Input label="Client User Name" value={form.contact_person} onChange={f("contact_person")} required placeholder="Contact person at site" />
              <Input label="Contact Number" value={form.contact_phone} onChange={f("contact_phone")} />
              <MultiTechPicker
                value={form.technician_ids}
                onChange={(ids) => setForm(p => ({ ...p, technician_ids: ids }))}
              />

              {/* Availability banner */}
              {(checkingAvail || (availability && availability.length > 0)) && (
                <div className="col-span-2 space-y-1.5">
                  {checkingAvail ? (
                    <div className="flex items-center gap-2 text-xs text-gray-400 px-1">
                      <Loader2 size={12} className="animate-spin" /> Checking availability for selected date…
                    </div>
                  ) : availability.map(t => (
                    <div key={t.technician_id} className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 border ${
                      t.is_available
                        ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800/30"
                        : "bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800/30"
                    }`}>
                      <div className={`mt-0.5 shrink-0 ${t.is_available ? "text-emerald-500" : "text-red-500"}`}>
                        {t.is_available ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-semibold ${t.is_available ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
                          {t.technician_name} — {t.is_available ? "Available" : "Already assigned on this date"}
                        </p>
                        {t.conflicting_jobs.map(j => (
                          <p key={j.job_id} className="text-[11px] text-red-500 dark:text-red-400 mt-0.5">
                            {j.job_id}: {j.title} · {j.client_name} · {j.status}
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Select label="Priority" value={form.priority} onChange={f("priority")} options={PRIORITIES} />
              <Select label="Visit Type" value={form.category} onChange={f("category")} options={CATEGORIES} />
              <Select label="Visit Status" value={form.visit_status} onChange={f("visit_status")} options={VISIT_STATUSES} />

              {/* Date mode toggle */}
              <div className="col-span-2 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Date</label>
                  <div className="flex bg-gray-100 dark:bg-gray-700 rounded-xl p-0.5">
                    {[{ id: "single", label: "Single" }, { id: "range", label: "Date Range" }].map(m => (
                      <button key={m.id} type="button"
                        onClick={() => setForm(p => ({ ...p, date_mode: m.id, scheduled_date: "", start_date: "", end_date: "" }))}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                          form.date_mode === m.id
                            ? "bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm"
                            : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                {form.date_mode === "single" ? (
                  <DatePicker label="Scheduled Date" value={form.scheduled_date} onChange={f("scheduled_date")} />
                ) : (
                  <DateRangePicker
                    startDate={form.start_date}
                    endDate={form.end_date}
                    onStartChange={(d) => setForm(p => ({ ...p, start_date: d }))}
                    onEndChange={(d) => setForm(p => ({ ...p, end_date: d }))}
                  />
                )}
              </div>

              <Input label="Amount (₹)" type="number" value={form.amount} onChange={f("amount")} />
              <div className="col-span-full">
                <Select label="Linked AMC Contract" placeholder="— Not linked —" value={form.amc_id}
                  onChange={e => {
                    const amc = amcContracts.find(a => a.id === e.target.value);
                    setForm(p => ({
                      ...p,
                      amc_id: e.target.value,
                      // Linking an AMC brings its plant along
                      ...(amc?.plant_id ? {
                        plant_id: String(amc.plant_id),
                        plant_location: amc.plant_location || p.plant_location,
                        contact_person: amc.contact_person || p.contact_person,
                        contact_phone:  amc.contact_phone  || p.contact_phone,
                      } : {}),
                    }));
                  }} searchable
                  options={amcContracts.filter(a => !form.client_id || String(a.client_id) === String(form.client_id)).map(a => ({ value: a.id, label: `${a.id} — ${a.client_name || ""}${a.plant_name ? ` (${a.plant_name})` : ""} — ${a.title}` }))} />
                {form.amc_id && (() => {
                  const sel = amcContracts.find(a => a.id === form.amc_id);
                  if (!sel) return null;
                  return (
                    <div className="mt-2 flex flex-wrap gap-2 items-center">
                      {sel.client_name && <span className="inline-flex items-center gap-1 text-xs bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-full font-medium">Client: {sel.client_name}</span>}
                      {sel.plant_name && <span className="inline-flex items-center gap-1 text-xs bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 px-2.5 py-1 rounded-full font-medium">Plant: {sel.plant_name}</span>}
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${sel.status === "Active" ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600" : sel.status === "Expiring Soon" ? "bg-amber-50 dark:bg-amber-900/20 text-amber-600" : "bg-gray-100 dark:bg-gray-700 text-gray-500"}`}>{sel.status}</span>
                      {sel.end_date && <span className="text-xs text-gray-400">Expires: {sel.end_date.slice(0, 10)}</span>}
                      {form.category === "AMC Visit" && (
                        <span className="w-full text-xs text-blue-600 dark:text-blue-400">
                          This AMC's calendar visits are already on the schedule — edit those to assign a technician; use this form only for an extra visit.
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
              <Textarea label="Remarks" value={form.remarks} onChange={f("remarks")} className="col-span-full" rows={2} placeholder="Notes for this visit" />
              <Textarea label="Description" value={form.description} onChange={f("description")} className="col-span-full" />
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" className="flex-1" disabled={submitting}>{submitting ? "Raising…" : "Schedule Visit"}</Button>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            </div>
          </form>
        </Modal>

        {/* Close Job Verification Modal */}
        <Modal isOpen={closeModal} onClose={() => { if (!closing) { setCloseModal(false); setClosingJob(null); setVerifyImages([]); } }} title="Close Job — Verification Photos" size="lg">
          <div className="space-y-5">
            <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl px-4 py-3">
              <Camera size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">Upload completion photos before closing</p>
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">You can close without photos if needed.</p>
              </div>
            </div>
            {closePumps.length > 0 && (
              <PumpChecklist pumps={closePumps} value={closePumpIds} onChange={setClosePumpIds} />
            )}

            {closingJob && (
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl px-4 py-3">
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                  <Briefcase size={16} className="text-blue-600" />
                </div>
                <div>
                  <p className="font-mono text-xs text-blue-500">{closingJob.id}</p>
                  <p className="text-sm font-semibold text-gray-800 dark:text-white">{closingJob.title}</p>
                </div>
              </div>
            )}

            <div>
              <div onClick={() => fileRef.current?.click()} className="border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-xl p-6 text-center cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition group">
                <Upload size={28} className="mx-auto text-gray-300 dark:text-gray-500 mb-2 group-hover:text-blue-400 transition" />
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Click to add photos</p>
                <p className="text-xs text-gray-400 mt-1">JPEG, PNG, WebP — max 10 MB each</p>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={handleVerifyImageSelect} />
              </div>

              {verifyImages.length > 0 && (
                <div className="grid grid-cols-3 gap-3 mt-4">
                  {verifyImages.map((img, idx) => (
                    <div key={idx} className="relative group">
                      <div className="aspect-square rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-700">
                        <img src={img.preview} alt="" className="w-full h-full object-cover" />
                      </div>
                      {img.uploading && <div className="absolute inset-0 rounded-xl bg-black/40 flex items-center justify-center"><Loader2 size={20} className="animate-spin text-white" /></div>}
                      {img.uploaded_url && <div className="absolute inset-0 rounded-xl bg-emerald-500/20 flex items-center justify-center"><CheckCircle size={20} className="text-emerald-500" /></div>}
                      {img.error && <div className="absolute inset-0 rounded-xl bg-red-500/20 flex items-center justify-center"><p className="text-xs text-red-500 font-bold px-1 text-center">{img.error}</p></div>}
                      {!img.uploading && !img.uploaded_url && (
                        <button type="button" onClick={() => removeVerifyImage(idx)} className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs shadow opacity-0 group-hover:opacity-100 transition">
                          <X size={10} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="secondary" className="flex-1" onClick={() => { setCloseModal(false); setClosingJob(null); setVerifyImages([]); }} disabled={closing}>Cancel</Button>
              <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleCloseJob} disabled={closing}>
                {closing ? <><Loader2 size={15} className="animate-spin" /> Closing…</> : <><CheckCircle size={15} /> Close Job</>}
              </Button>
            </div>
          </div>
        </Modal>

        {/* Export Excel Modal */}
        <Modal isOpen={exportOpen} onClose={() => setExportOpen(false)} title="Export Visit Schedule" size="sm">
          <div className="space-y-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Columns: Sr. No., Visit Date, Client Name, Plant Location, Visit Type, Technician Name, Client User Name — plus plant, contact no., visit status and remarks.
            </p>
            <div className="flex bg-gray-100 dark:bg-gray-700 rounded-xl p-0.5 w-fit">
              {[{ id: "month", label: "Month" }, { id: "range", label: "Date Range" }, { id: "planner", label: "Visit Planner" }].map(m => (
                <button key={m.id} type="button" onClick={() => setExportMode(m.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${exportMode === m.id
                    ? "bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm"
                    : "text-gray-500 dark:text-gray-400"}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {exportMode === "planner" ? (<>
                <p className="col-span-2 text-xs text-gray-500 dark:text-gray-400">
                  Technicians down the side, one column per day, each cell showing the site / Office / Workshop. Leave dates empty for this week + 6 weeks (max 93 days).
                </p>
                <DatePicker label="From" value={exportFrom} onChange={e => setExportFrom(e.target.value)} />
                <DatePicker label="To" value={exportTo} onChange={e => setExportTo(e.target.value)} />
                <Select label="Technician" value={exportTechId} onChange={e => setExportTechId(e.target.value)} searchable className="col-span-full"
                  options={[{ value: "", label: "All Technicians" }, ...technicians.map(t => ({ value: t.id, label: t.name }))]} />
              </>) : exportMode === "month" ? (<>
                <Select label="Month" value={exportMonth} onChange={e => setExportMonth(Number(e.target.value))}
                  options={[
                    { value: 1, label: "January" }, { value: 2, label: "February" }, { value: 3, label: "March" },
                    { value: 4, label: "April" }, { value: 5, label: "May" }, { value: 6, label: "June" },
                    { value: 7, label: "July" }, { value: 8, label: "August" }, { value: 9, label: "September" },
                    { value: 10, label: "October" }, { value: 11, label: "November" }, { value: 12, label: "December" },
                  ]} />
                <Select label="Year" value={exportYear} onChange={e => setExportYear(Number(e.target.value))}
                  options={[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(y => ({ value: y, label: String(y) }))} />
                <Select label="Day (optional)" value={exportDay} onChange={e => setExportDay(e.target.value)} className="col-span-full"
                  options={[{ value: "", label: "All Days (full month)" }, ...Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: `Day ${i + 1}` }))]} />
              </>) : (<>
                <DatePicker label="From" value={exportFrom} onChange={e => setExportFrom(e.target.value)} />
                <DatePicker label="To" value={exportTo} onChange={e => setExportTo(e.target.value)} />
              </>)}
              {exportMode !== "planner" && (<>
                <Select label="Client" value={exportClientId} onChange={e => setExportClientId(e.target.value)} searchable className="col-span-full"
                  options={[{ value: "", label: "All Clients" }, ...clients.map(c => ({ value: c.id, label: c.name }))]} />
                <Select label="Technician" value={exportTechId} onChange={e => setExportTechId(e.target.value)} searchable
                  options={[{ value: "", label: "All Technicians" }, ...technicians.map(t => ({ value: t.id, label: t.name }))]} />
                <Select label="Visit Status" value={exportVisitStatus} onChange={e => setExportVisitStatus(e.target.value)}
                  options={[{ value: "", label: "All" }, ...VISIT_STATUSES.map(v => ({ value: v, label: v }))]} />
                <Select label="Job Status" value={exportStatus} onChange={e => setExportStatus(e.target.value)}
                  options={[{ value: "", label: "All Status" }, ...STATUSES.map(s => ({ value: s, label: s }))]} />
                <Select label="Visit Type" value={exportCategory} onChange={e => setExportCategory(e.target.value)}
                  options={[{ value: "", label: "All Types" }, ...CATEGORIES.map(c => ({ value: c, label: c }))]} />
              </>)}
            </div>
            <div className="flex gap-3 pt-2">
              <Button className="flex-1" onClick={handleExport} disabled={exporting}>
                {exporting ? <><Loader2 size={15} className="animate-spin" /> Exporting…</> : <><Download size={15} /> Download Excel</>}
              </Button>
              <Button variant="secondary" onClick={() => setExportOpen(false)}>Cancel</Button>
            </div>
          </div>
        </Modal>

        {/* Edit Visit Modal */}
        <VisitEditModal
          job={editJob}
          isOpen={!!editJob}
          onClose={() => setEditJob(null)}
          onSaved={() => { showToast("Visit updated"); fetchJobs(); }}
        />

        {/* Cancel Job Modal */}
        <Modal isOpen={cancelModal} onClose={() => { if (!cancelling) { setCancelModal(false); setCancelJob(null); setCancelReason(""); } }} title="Cancel Job" size="sm">
          <div className="space-y-4">
            <div className="flex items-start gap-3 bg-orange-50 dark:bg-orange-900/20 rounded-xl px-4 py-3">
              <XCircle size={18} className="text-orange-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-orange-700 dark:text-orange-300">Job will be marked as Cancelled</p>
                <p className="text-xs text-orange-600 dark:text-orange-400 mt-0.5">Allowed from Raised or Assigned status only.</p>
              </div>
            </div>
            {cancelJob && (
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl px-4 py-3">
                <div className="w-9 h-9 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0">
                  <Briefcase size={16} className="text-orange-500" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-xs text-blue-500">{cancelJob.id}</p>
                  <p className="text-sm font-semibold text-gray-800 dark:text-white truncate">{cancelJob.title}</p>
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Cancel Reason <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <textarea
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="e.g. Client rescheduled to next month"
                rows={3}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 transition"
              />
            </div>
            <div className="flex gap-3 pt-1">
              <Button variant="secondary" className="flex-1" onClick={() => { setCancelModal(false); setCancelJob(null); setCancelReason(""); }} disabled={cancelling}>Keep Job</Button>
              <Button
                className="flex-1 bg-orange-600 hover:bg-orange-700 text-white border-orange-600"
                onClick={handleCancelJob}
                disabled={cancelling}
              >
                {cancelling ? <><Loader2 size={15} className="animate-spin" /> Cancelling…</> : <><XCircle size={15} /> Confirm Cancel</>}
              </Button>
            </div>
          </div>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal isOpen={!!deleteJob} onClose={() => !deleting && setDeleteJob(null)} title="Delete Job" size="sm">
          <div className="space-y-4">
            <div className="flex items-start gap-3 bg-red-50 dark:bg-red-900/20 rounded-xl px-4 py-3">
              <AlertTriangle size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-700 dark:text-red-300">This action cannot be undone</p>
                <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">The job will be permanently deleted.</p>
              </div>
            </div>
            {deleteJob && (
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl px-4 py-3">
                <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                  <Trash2 size={16} className="text-red-500" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-xs text-blue-500">{deleteJob.id}</p>
                  <p className="text-sm font-semibold text-gray-800 dark:text-white truncate">{deleteJob.title}</p>
                </div>
              </div>
            )}
            <div className="flex gap-3 pt-1">
              <Button variant="secondary" className="flex-1" onClick={() => setDeleteJob(null)} disabled={deleting}>Cancel</Button>
              <Button
                className="flex-1 bg-red-600 hover:bg-red-700 text-white border-red-600"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? <><Loader2 size={15} className="animate-spin" /> Deleting…</> : <><Trash2 size={15} /> Delete Job</>}
              </Button>
            </div>
          </div>
        </Modal>

        {toast && <Toast {...toast} onClose={() => {}} />}
      </div>
    </PageTransition>
  );
}
