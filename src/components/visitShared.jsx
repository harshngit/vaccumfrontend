// ============================================================
// src/components/visitShared.jsx
// Shared pieces for visits (jobs) and client plants:
//   VisitStatusBadge, MultiTechPicker, PlantPicker, PlantForm,
//   VisitEditModal
// ============================================================

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Search, Loader2, UserCog, Plus, MapPin, User, Phone } from "lucide-react";
import axios from "axios";
import { Button, Modal, Input, Select, DatePicker, Textarea } from "./ui";

export const API_BASE_URL = "https://api.vdtil.com/api";

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

export const VISIT_STATUSES = ["Planned", "Completed", "Pending", "Rescheduled"];

// AMC service frequency
export const NATURES = ["Monthly", "Bimonthly", "Quarterly", "Semester", "Annually"];
export const natureFromVisitCount = (count) => {
  const n = parseInt(count);
  if (!n) return "";
  if (n >= 12) return "Monthly";
  if (n >= 6)  return "Bimonthly";
  if (n >= 3)  return "Quarterly";
  if (n === 2) return "Semester";
  return "Annually";
};

export const fmtYmd = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "—");

export const VISIT_TYPES = [
  "AMC Visit", "Service", "Breakdown", "Installation & Commissioning", "Inspection",
  "Workshop", "Trial", "Office", "Office Visit", "Vendor Visit", "Trial Pump Installation",
];

export const VISIT_STATUS_STYLES = {
  Planned:     "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  Completed:   "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  Pending:     "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  Rescheduled: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
};

export function VisitStatusBadge({ status, className = "" }) {
  if (!status) return null;
  return (
    <span className={`inline-flex items-center text-[11px] px-2 py-0.5 rounded-full font-semibold ${VISIT_STATUS_STYLES[status] || "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"} ${className}`}>
      {status}
    </span>
  );
}

// ── MultiTechPicker ────────────────────────────────────────────
// value: array of technician id strings; initialTechs: [{ id, name }]
export function MultiTechPicker({ value, onChange, initialTechs = [], label = "Assign Technicians" }) {
  const [query, setQuery]               = useState("");
  const [debouncedQuery, setDebouncedQ] = useState("");
  const [results, setResults]           = useState([]);
  const [fetching, setFetching]         = useState(false);
  const [open, setOpen]                 = useState(false);
  const [selectedTechs, setSelectedTechs] = useState(initialTechs);
  const containerRef = useRef();
  const inputRef = useRef();

  useEffect(() => {
    const handler = (e) => { if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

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
        const params = { limit: 25 };
        if (debouncedQuery.trim()) params.search = debouncedQuery.trim();
        const res = await axios.get(`${API_BASE_URL}/technicians`, { headers: authHeaders(), params });
        if (!cancelled) setResults(res.data.data || res.data.technicians || []);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setFetching(false);
      }
    })();
    return () => { cancelled = true; };
  }, [debouncedQuery, open]);

  const selectedIds = value.map(String);
  const filtered = results.filter(t => !selectedIds.includes(String(t.id)));

  const add = (t) => {
    onChange([...value, String(t.id)]);
    setSelectedTechs(prev => [...prev.filter(s => String(s.id) !== String(t.id)), t]);
    setQuery("");
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };
  const remove = (id) => {
    onChange(value.filter(v => String(v) !== String(id)));
    setSelectedTechs(prev => prev.filter(s => String(s.id) !== String(id)));
  };

  const selectedDisplay = selectedTechs.filter(t => selectedIds.includes(String(t.id)));

  return (
    <div className="relative col-span-full min-w-0" ref={containerRef}>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label}</label>

      {selectedDisplay.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-1.5">
          {selectedDisplay.map(t => (
            <span key={t.id} className="inline-flex items-center gap-1 text-xs bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2.5 py-1 rounded-full font-medium">
              {t.name}
              <button type="button" onMouseDown={e => { e.preventDefault(); remove(t.id); }} className="hover:text-blue-900 dark:hover:text-blue-100 ml-0.5">
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className={`relative flex items-center rounded-xl border transition-all ${
        open ? "border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-gray-800"
             : "border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700"
      }`}>
        <Search size={14} className="absolute left-3 text-gray-400 pointer-events-none shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          autoComplete="off"
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={value.length > 0 ? "Add more technicians…" : "Search and select technicians…"}
          className="w-full pl-9 pr-8 py-2 bg-transparent text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none"
        />
        {fetching && <Loader2 size={13} className="absolute right-3 text-blue-400 animate-spin shrink-0" />}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.1 }}
            className="absolute z-[100] left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="max-h-52 overflow-y-auto py-1">
              {fetching && filtered.length === 0 ? (
                <div className="px-4 py-6 text-sm text-gray-400 text-center flex items-center justify-center gap-2"><Loader2 size={14} className="animate-spin" /> Searching…</div>
              ) : filtered.length === 0 ? (
                <p className="px-4 py-3 text-sm text-gray-400 text-center">
                  {query.trim() ? `No technicians match "${query}"` : "No technicians found"}
                </p>
              ) : (
                filtered.map(t => (
                  <div
                    key={t.id}
                    onMouseDown={e => { e.preventDefault(); add(t); }}
                    className="px-4 py-2.5 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 flex items-center gap-2.5 transition-colors"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                      <UserCog size={13} className="text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{t.name}</p>
                      {t.specialization && <p className="text-xs text-gray-400 truncate">{t.specialization}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── PlantForm ──────────────────────────────────────────────────
// Add / edit one plant. plant = existing plant to edit, or null to add.
export const EMPTY_PLANT = { plant_name: "", location: "", region: "", contact_person: "", contact_phone: "", contact_email: "" };

export function PlantForm({ clientId, plant, onSaved, onCancel, compact = false }) {
  const [form, setForm]     = useState(plant ? { ...EMPTY_PLANT, ...plant } : EMPTY_PLANT);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");
  const f = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const save = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (!form.plant_name.trim() || !form.location.trim() || !form.contact_person.trim()) {
      setError("Plant name, location and contact person are required.");
      return;
    }
    setSaving(true); setError("");
    try {
      const body = {
        plant_name: form.plant_name.trim(), location: form.location.trim(), region: form.region?.trim() || "",
        contact_person: form.contact_person.trim(),
        contact_phone: form.contact_phone?.trim() || "", contact_email: form.contact_email?.trim() || "",
      };
      const res = plant?.id
        ? await axios.put(`${API_BASE_URL}/plants/${plant.id}`, body, { headers: authHeaders() })
        : await axios.post(`${API_BASE_URL}/plants`, { ...body, client_id: clientId }, { headers: authHeaders() });
      onSaved(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not save plant");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`rounded-xl border border-blue-100 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10 ${compact ? "p-3" : "p-4"} space-y-3`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Plant Name" value={form.plant_name} onChange={f("plant_name")} required placeholder="e.g. Pune Plant / Unit 2" />
        <Input label="Contact Person (Client User Name)" value={form.contact_person} onChange={f("contact_person")} required />
        <Input label="Plant Location / Address" value={form.location} onChange={f("location")} required placeholder="Plot no., area, city" />
        <Input label="Region" value={form.region || ""} onChange={f("region")} placeholder="e.g. Pune, Mumbai, Gujrat" />
        <Input label="Contact Number" value={form.contact_phone || ""} onChange={f("contact_phone")} />
        <Input label="Email ID" type="email" value={form.contact_email || ""} onChange={f("contact_email")} />
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? <><Loader2 size={13} className="animate-spin" /> Saving…</> : plant?.id ? "Save Plant" : "Add Plant"}
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </div>
  );
}

// ── PlantPicker ────────────────────────────────────────────────
// Select one of a client's plants, or add a new one inline.
// onChange receives the full plant object (or null).
export function PlantPicker({ clientId, value, onChange, required = false, allowAdd = true, label = "Plant", className = "" }) {
  const [plants, setPlants]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding]   = useState(false);

  useEffect(() => {
    if (!clientId) { setPlants([]); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/plants`, { headers: authHeaders(), params: { client_id: clientId } });
        if (!cancelled) setPlants(res.data.data || []);
      } catch {
        if (!cancelled) setPlants([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clientId]);

  const options = [
    { value: "", label: required ? "Select plant…" : "— No plant —" },
    ...plants.map(p => ({ value: String(p.id), label: `${p.plant_name}${p.location ? ` — ${p.location}` : ""}` })),
  ];

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-end gap-2">
        <Select
          label={label}
          required={required}
          className="flex-1"
          value={value ? String(value) : ""}
          placeholder={!clientId ? "Select a client first" : loading ? "Loading plants…" : "Select plant…"}
          onChange={e => onChange(plants.find(p => String(p.id) === String(e.target.value)) || null)}
          options={clientId ? options : []}
          searchable={plants.length > 6}
        />
        {allowAdd && clientId && !adding && (
          <button type="button" onClick={() => setAdding(true)}
            className="mb-0.5 flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-semibold hover:text-blue-700 px-2 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition whitespace-nowrap">
            <Plus size={13} /> New plant
          </button>
        )}
      </div>
      {clientId && !loading && plants.length === 0 && !adding && (
        <p className="text-xs text-gray-400 pl-1">This client has no plants yet — add one to record its location and contact person.</p>
      )}
      {adding && (
        <PlantForm
          compact
          clientId={clientId}
          plant={null}
          onCancel={() => setAdding(false)}
          onSaved={(p) => { setPlants(prev => [...prev, p]); setAdding(false); onChange(p); }}
        />
      )}
    </div>
  );
}

// ── PumpChecklist ──────────────────────────────────────────────
// Tick the AMC pumps serviced on a visit. value: array of pump ids.
export function PumpChecklist({ pumps = [], value = [], onChange, title = "Pumps serviced on this visit" }) {
  if (!pumps.length) return null;
  const ids = value.map(Number);
  const toggle = (id) => onChange(ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]);
  const all = ids.length === pumps.length;
  return (
    <div className="rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{title}</p>
        <button type="button" onClick={() => onChange(all ? [] : pumps.map(p => p.id))}
          className="text-xs text-blue-600 dark:text-blue-400 font-semibold">{all ? "Clear all" : "Select all"}</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {pumps.map(p => (
          <label key={p.id} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 cursor-pointer text-sm transition ${ids.includes(p.id) ? "bg-blue-50 dark:bg-blue-900/20" : "bg-gray-50 dark:bg-gray-700/40"}`}>
            <input type="checkbox" checked={ids.includes(p.id)} onChange={() => toggle(p.id)} className="accent-blue-600" />
            <span className="font-mono text-xs font-bold text-gray-800 dark:text-gray-100">{p.serial_number}</span>
            <span className="text-xs text-gray-500 dark:text-gray-400 truncate">{p.model_number}</span>
          </label>
        ))}
      </div>
      <p className="text-[11px] text-gray-400">{ids.length} of {pumps.length} pumps — builds each pump's own service history in the AMC Calender.</p>
    </div>
  );
}

// ── PlantSummary ───────────────────────────────────────────────
export function PlantSummary({ location, region, contactPerson, contactPhone, contactEmail }) {
  if (!location && !contactPerson) return null;
  return (
    <div className="rounded-xl bg-gray-50 dark:bg-gray-700/40 px-3 py-2.5 text-xs text-gray-600 dark:text-gray-300 space-y-1">
      {location && <p className="flex items-start gap-1.5"><MapPin size={12} className="mt-0.5 flex-shrink-0 text-gray-400" />{location}{region ? <span className="text-gray-400"> · {region}</span> : null}</p>}
      {contactPerson && (
        <p className="flex items-center gap-1.5 flex-wrap">
          <User size={12} className="text-gray-400" />{contactPerson}
          {contactPhone && <span className="inline-flex items-center gap-1 text-gray-400"><Phone size={11} />{contactPhone}</span>}
          {contactEmail && <span className="text-gray-400">· {contactEmail}</span>}
        </p>
      )}
    </div>
  );
}

// ── VisitEditModal ─────────────────────────────────────────────
// Edit an existing visit: date (typed or picked), technicians, type,
// status, plant, location, contact person, remarks.
export function VisitEditModal({ job, isOpen, onClose, onSaved }) {
  const [form, setForm]     = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");

  useEffect(() => {
    if (!job || !isOpen) return;
    setError("");
    setForm({
      date_mode:      job.start_date ? "range" : "single",
      scheduled_date: job.scheduled_date?.slice(0, 10) || "",
      start_date:     job.start_date?.slice(0, 10) || "",
      end_date:       job.end_date?.slice(0, 10) || "",
      technician_ids: (job.technicians || []).map(t => String(t.id)),
      category:       job.category || "Service",
      visit_status:   job.visit_status_set || job.visit_status || "Planned",
      plant_id:       job.plant_id ? String(job.plant_id) : "",
      plant_location: job.plant_location || "",
      contact_person: job.contact_person || "",
      contact_phone:  job.contact_phone || "",
      remarks:        job.remarks || "",
    });
  }, [job, isOpen]);

  // The parent clears `job` on close — bail out rather than read from null
  if (!form || !job) return null;
  const f = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));
  const closed = ["Closed", "Cancelled"].includes(job.status);

  const save = async (e) => {
    e.preventDefault();
    if (!form.plant_location.trim() || !form.contact_person.trim()) {
      setError("Plant location and client user name are required."); return;
    }
    if (form.date_mode === "range" && (!form.start_date || !form.end_date)) {
      setError("Select both start and end date."); return;
    }
    setSaving(true); setError("");
    try {
      const payload = {
        category: form.category,
        visit_status: form.visit_status,
        plant_id: form.plant_id ? parseInt(form.plant_id) : null,
        plant_location: form.plant_location.trim(),
        contact_person: form.contact_person.trim(),
        contact_phone: form.contact_phone.trim(),
        remarks: form.remarks.trim(),
      };
      if (!closed) {
        const before = (job.technicians || []).map(t => String(t.id)).sort().join(",");
        if ([...form.technician_ids].sort().join(",") !== before) payload.technician_ids = form.technician_ids.map(Number);
        if (form.date_mode === "single") payload.scheduled_date = form.scheduled_date || null;
        else { payload.start_date = form.start_date; payload.end_date = form.end_date; }
      }
      const res = await axios.put(`${API_BASE_URL}/jobs/${job.id}`, payload, { headers: authHeaders() });
      onSaved?.(res.data.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update visit");
    } finally {
      setSaving(false);
    }
  };

  const originalDate = job?.original_visit_date?.slice(0, 10);

  return (
    <Modal isOpen={isOpen} onClose={() => !saving && onClose()} title={`Edit Visit — ${job?.id || ""}`} size="lg">
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:min-w-0">
          {form.date_mode === "single" ? (
            <div>
              <DatePicker label="Visit Date" value={form.scheduled_date} onChange={f("scheduled_date")} />
              {originalDate && originalDate !== form.scheduled_date && (
                <p className="text-xs text-amber-600 mt-1 pl-1">Originally planned for {originalDate.split("-").reverse().join("/")}</p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <DatePicker label="Start Date" value={form.start_date} onChange={f("start_date")} />
              <DatePicker label="End Date" value={form.end_date} onChange={f("end_date")} />
            </div>
          )}
          <Select label="Visit Status" value={form.visit_status} onChange={f("visit_status")}
            options={VISIT_STATUSES.map(s => ({ value: s, label: s }))} />
          <Select label="Visit Type" value={form.category} onChange={f("category")}
            options={VISIT_TYPES.map(c => ({ value: c, label: c }))} />
          <PlantPicker
            clientId={job.client_id}
            value={form.plant_id}
            onChange={(p) => setForm(prev => ({
              ...prev,
              plant_id: p ? String(p.id) : "",
              plant_location: p?.location || prev.plant_location,
              contact_person: p?.contact_person || prev.contact_person,
              contact_phone:  p?.contact_phone  || prev.contact_phone,
            }))}
          />
          <Input label="Plant Location / Address" value={form.plant_location} onChange={f("plant_location")} required className="sm:col-span-2" />
          <Input label="Client User Name" value={form.contact_person} onChange={f("contact_person")} required />
          <Input label="Contact Number" value={form.contact_phone} onChange={f("contact_phone")} />
          {!closed && (
            <MultiTechPicker
              key={job.id}
              value={form.technician_ids}
              initialTechs={job.technicians || []}
              onChange={(ids) => setForm(p => ({ ...p, technician_ids: ids }))}
            />
          )}
          <Textarea label="Remarks" value={form.remarks} onChange={f("remarks")} className="sm:col-span-2" rows={2} />
        </div>
        {job?.amc_visit_no && (
          <p className="text-xs text-blue-600 dark:text-blue-400">
            This is visit {job.amc_visit_no} of AMC {job.amc_id} — changing the date also updates the AMC calendar.
          </p>
        )}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
          <Button type="submit" className="flex-1" disabled={saving}>
            {saving ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : "Save Visit"}
          </Button>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}
