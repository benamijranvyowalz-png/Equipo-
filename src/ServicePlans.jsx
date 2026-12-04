import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays, Clock3, Plus, ChevronDown, ChevronUp, FileText,
  RefreshCw, WifiOff, CheckCircle2, ListChecks, MapPin, X
} from "lucide-react";
import { supabase } from "./lib/supabase";

const CACHE_KEY = "equipo-service-plans-v1";
const CATEGORIES = ["Worship", "Opening", "Prayer", "Scripture", "Announcements", "Media", "Offering", "Message", "Closing", "Other"];

function localDate(value) {
  if (!value) return "Date to be confirmed";
  return new Intl.DateTimeFormat("en-UG", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit"
  }).format(new Date(value));
}

export default function ServicePlans({ profile }) {
  const isAdmin = profile?.role === "admin";
  const [plans, setPlans] = useState([]);
  const [sections, setSections] = useState([]);
  const [members, setMembers] = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showItem, setShowItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [offline, setOffline] = useState(!navigator.onLine);

const [planForm, setPlanForm] = useState({
    title: "Sunday Service", theme: "", date: "", start: "09:00",
    end: "12:00", venue: "Main Church", notes: ""
  });
  const [itemForm, setItemForm] = useState({
    title: "", category: "Other", duration: 5, section: "", owner: "", notes: ""
  });

  useEffect(() => {
    const online = () => setOffline(false);
    const offlineNow = () => setOffline(true);
    window.addEventListener("online", online);
    window.addEventListener("offline", offlineNow);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offlineNow);
    };
  }, []);

 async function loadPlans() {
    setError("");
    const { data, error: loadError } = await supabase
      .from("service_plans")
      .select(`
        id, title, theme, status, leader_id, notes, created_at,
        event:events(id, title, type, starts_at, ends_at, venue),
        items:service_plan_items(
          id, "order", title, category, owner_id, owner_section_id,
          duration_minutes, notes, done_at, deleted_at
        )
      `)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (loadError) {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        try { setPlans(JSON.parse(cached)); }
        catch { setError(loadError.message); }
      } else setError(loadError.message);
    } else {
      const clean = (data || []).map(plan => ({
        ...plan,
        items: (plan.items || []).filter(item => !item.deleted_at)
          .sort((a, b) => a.order - b.order)
      }));
      setPlans(clean);
      localStorage.setItem(CACHE_KEY, JSON.stringify(clean));
    }
    setLoading(false);
  }

  useEffect(() => {
    loadPlans();
    Promise.all([
      supabase.from("sections").select("id, name").eq("active", true).is("deleted_at", null).order("name"),
      supabase.from("team_directory_entries").select("id, full_name").order("full_name")
    ]).then(([sectionResult, memberResult]) => {
      if (!sectionResult.error) setSections(sectionResult.data || []);
      if (!memberResult.error) setMembers(memberResult.data || []);
    });
  }, []);

 const totals = useMemo(() => {
    const items = plans.flatMap(plan => plan.items || []);
    return {
      plans: plans.length,
      items: items.length,
      minutes: items.reduce((sum, item) => sum + Number(item.duration_minutes || 0), 0)
    };
  }, [plans]);

  function updatePlanForm(key, value) {
    setPlanForm(current => ({ ...current, [key]: value }));
  }

  function updateItemForm(key, value) {
    setItemForm(current => ({ ...current, [key]: value }));
  }

  async function createPlan(event) {
    event.preventDefault();
    if (!isAdmin) return;
     setSaving(true); setError(""); setMessage("");
    try {
      const startsAt = new Date(`${planForm.date}T${planForm.start}`).toISOString();
      const endsAt = new Date(`${planForm.date}T${planForm.end}`).toISOString();
      if (new Date(endsAt) <= new Date(startsAt)) throw new Error("The end time must be after the start time.");

      const { data: eventData, error: eventError } = await supabase
        .from("events")
        .insert({
          title: planForm.title.trim(), type: "service",
          starts_at: startsAt, ends_at: endsAt,
          venue: planForm.venue.trim(), notes: planForm.notes.trim() || null,
          created_by: profile.id
        })
        .select("id").single();
      if (eventError) throw eventError;

      const { error: planError } = await supabase
        .from("service_plans")
        .insert({
          event_id: eventData.id, title: planForm.title.trim(),
          theme: planForm.theme.trim(), status: "draft",
          leader_id: profile.id, notes: planForm.notes.trim() || null
        });
      if (planError) {
        await supabase.from("events").update({ deleted_at: new Date().toISOString() }).eq("id", eventData.id);
        throw planError;
      }

      setShowCreate(false);
      setPlanForm({ title: "Sunday Service", theme: "", date: "", start: "09:00", end: "12:00", venue: "Main Church", notes: "" });
      setMessage("Service plan created.");
      await loadPlans();
    } catch (err) {
      setError(err.message || "Could not create the service plan.");
    } finally { setSaving(false); }
  }

  async function addItem(event) {
    event.preventDefault();
    if (!isAdmin || !showItem) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const plan = plans.find(item => item.id === showItem);
      const nextOrder = (plan?.items || []).reduce((max, item) => Math.max(max, item.order || 0), 0) + 1;
      const { error: insertError } = await supabase.from("service_plan_items").insert({
        plan_id: showItem, order: nextOrder, title: itemForm.title.trim(),
        category: itemForm.category, owner_id: itemForm.owner || null,
        owner_section_id: itemForm.section || null,
        duration_minutes: Math.max(1, Number(itemForm.duration) || 5),
        notes: itemForm.notes.trim() || null
      });
      if (insertError) throw insertError;
      setItemForm({ title: "", category: "Other", duration: 5, section: "", owner: "", notes: "" });
      setShowItem(null);
      setMessage("Programme item added.");
      await loadPlans();
    } catch (err) {
      setError(err.message || "Could not add this item.");
    } finally { setSaving(false); }
  }

  async function changeStatus(plan, status) {
    if (!isAdmin) return;
    setSaving(true); setError(""); setMessage("");
    const { error: updateError } = await supabase.from("service_plans")
      .update({ status }).eq("id", plan.id);
    if (updateError) setError(updateError.message);
    else { setMessage("Plan status updated."); await loadPlans(); }
     setSaving(false);
  }

  async function removeItem(planId, itemId) {
    if (!isAdmin || !window.confirm("Remove this programme item?")) return;
    const { error: removeError } = await supabase.from("service_plan_items")
      .update({ deleted_at: new Date().toISOString() }).eq("id", itemId);
    if (removeError) setError(removeError.message);
    else { setMessage("Item removed."); await loadPlans(); }
  }

  return (
    <div className="minimal-page service-plans-page">
      <section className="minimal-greeting">
        <p className="eyebrow">WORSHIP & PRODUCTION</p>
        <h1>Service plans</h1>
        <p className="service-intro">The order of service, in one place.</p>
      </section>

      <div className="service-summary">
        <div><strong>{totals.plans}</strong><span>Plans</span></div>
        <div><strong>{totals.items}</strong><span>Programme items</span></div>
        <div><strong>{totals.minutes}</strong><span>Total minutes</span></div>
      </div>

      {offline && <div className="service-offline"><WifiOff size={15} /> Offline view · showing the latest saved run sheets</div>}
      {error && <div className="service-feedback service-error">{error}</div>}
      {message && <div className="service-feedback">{message}</div>}

      <div className="service-list-heading">
        <h2>Run sheets</h2>
        <div className="service-heading-actions">
          <button className="service-icon-button" onClick={loadPlans} aria-label="Refresh plans"><RefreshCw size={16} /></button>
          {isAdmin && <button className="service-add-button" onClick={() => setShowCreate(true)}><Plus size={16} /> New plan</button>}
        </div>
      </div>

        {loading ? (
        <div className="service-empty"><span className="service-spinner" />Loading service plans…</div>
      ) : plans.length === 0 ? (
        <div className="service-empty"><ListChecks size={27} /><strong>No service plans yet</strong><span>{isAdmin ? "Create the first run sheet for an upcoming service." : "Your team administrator has not published a run sheet yet."}</span></div>
      ) : (
        <div className="service-plan-list">
          {plans.map(plan => {
            const open = expanded === plan.id;
            const event = plan.event || {};
            const items = plan.items || [];
            const duration = items.reduce((sum, item) => sum + Number(item.duration_minutes || 0), 0);
            return (
              <article className={`service-plan-card ${open ? "is-open" : ""}`} key={plan.id}>
                <button className="service-plan-head" onClick={() => setExpanded(open ? null : plan.id)}>
                  <span className="service-plan-date"><CalendarDays size={15} />{localDate(event.starts_at)}</span>
                  <span className={`service-plan-status status-${plan.status}`}>{plan.status}</span>
                  <strong>{plan.title}</strong>
                  <span className="service-plan-theme">{plan.theme || "Service programme"}</span>
                  <span className="service-plan-meta">
                    <span><ListChecks size={13} />{items.length} items</span>
                    <span><Clock3 size={13} />{duration} min</span>
                    {event.venue && <span><MapPin size={13} />{event.venue}</span>}
                  </span>
                   {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>

                {open && (
                  <div className="service-run-sheet">
                    {plan.notes && <p className="service-plan-notes">{plan.notes}</p>}
                    {items.length ? items.map((item, index) => {
                      const owner = members.find(member => member.id === item.owner_id);
                      const section = sections.find(entry => entry.id === item.owner_section_id);
                      return (
                        <div className={`service-run-item ${item.done_at ? "is-done" : ""}`} key={item.id}>
                          <span className="service-run-number">{String(index + 1).padStart(2, "0")}</span>
                          <div className="service-run-copy">
                            <strong>{item.title}</strong>
                            <span>{item.category} · {item.duration_minutes} min</span>
                            {(owner || section) && <small>{owner?.full_name || section?.name}</small>}
                            {item.notes && <p>{item.notes}</p>}
                          </div>
                          {item.done_at && <CheckCircle2 size={17} className="service-done-icon" />}
                          {isAdmin && <button className="service-remove-item" onClick={() => removeItem(plan.id, item.id)} aria-label="Remove item"><X size={14} /></button>}
                        </div>
                          );
                    }) : <div className="service-no-items">No programme items added yet.</div>}

                    {isAdmin && (
                      <div className="service-plan-controls">
                        <button className="service-outline-button" onClick={() => setShowItem(plan.id)}><Plus size={15} /> Add item</button>
                        <select value={plan.status} onChange={e => changeStatus(plan, e.target.value)} disabled={saving} aria-label="Plan status">
                          <option value="draft">Draft</option><option value="ready">Ready</option><option value="complete">Complete</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      
      {showCreate && (
        <div className="service-modal-backdrop" onClick={() => setShowCreate(false)}>
          <form className="service-modal" onSubmit={createPlan} onClick={e => e.stopPropagation()}>
            <div className="service-modal-heading">
              <div>
                <span>NEW RUN SHEET</span>
                <h2>Create service plan</h2>
              </div>
              <button type="button" onClick={() => setShowCreate(false)}><X size={18} /></button>
            </div>

            <label>Service title
              <input value={planForm.title} onChange={e => updatePlanForm("title", e.target.value)} required />
            </label>
            <label>Theme
              <input value={planForm.theme} onChange={e => updatePlanForm("theme", e.target.value)} placeholder="Service theme" />
            </label>
            <label>Service date
              <input type="date" value={planForm.date} onChange={e => updatePlanForm("date", e.target.value)} required />
            </label>
            <div className="service-form-row">
              <label>Start time
                <input type="time" value={planForm.start} onChange={e => updatePlanForm("start", e.target.value)} required />
              </label>
              <label>End time
                <input type="time" value={planForm.end} onChange={e => updatePlanForm("end", e.target.value)} required />
              </label>
            </div>
            <label>Venue
              <input value={planForm.venue} onChange={e => updatePlanForm("venue", e.target.value)} />
            </label>
            <label>Notes
              <textarea rows="3" value={planForm.notes} onChange={e => updatePlanForm("notes", e.target.value)} />
            </label>
            <button className="service-submit-button" type="submit" disabled={saving}>
              {saving ? "Creating…" : "Create service plan"}
            </button>
          </form>
        </div>
      )}

      {showItem && (
        <div className="service-modal-backdrop" onClick={() => setShowItem(null)}>
          <form className="service-modal" onSubmit={addItem} onClick={e => e.stopPropagation()}>
            <div className="service-modal-heading">
              <div>
                <span>RUN SHEET</span>
                <h2>Add programme item</h2>
              </div>
              <button type="button" onClick={() => setShowItem(null)}><X size={18} /></button>
            </div>

            <label>Item title
              <input value={itemForm.title} onChange={e => updateItemForm("title", e.target.value)} required />
            </label>
            <div className="service-form-row">
              <label>Category
                <select value={itemForm.category} onChange={e => updateItemForm("category", e.target.value)}>
                  {CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label>Duration (minutes)
                <input type="number" min="1" value={itemForm.duration} onChange={e => updateItemForm("duration", e.target.value)} required />
              </label>
            </div>
            <label>Assigned section
              <select value={itemForm.section} onChange={e => updateItemForm("section", e.target.value)}>
                <option value="">No section assigned</option>
                {sections.map(section => <option key={section.id} value={section.id}>{section.name}</option>)}
              </select>
            </label>
            <label>Assigned member
              <select value={itemForm.owner} onChange={e => updateItemForm("owner", e.target.value)}>
                <option value="">No member assigned</option>
                {members.map(member => <option key={member.id} value={member.id}>{member.full_name}</option>)}
              </select>
            </label>
            <label>Notes
              <textarea rows="3" value={itemForm.notes} onChange={e => updateItemForm("notes", e.target.value)} />
            </label>
            <button className="service-submit-button" type="submit" disabled={saving}>
              {saving ? "Adding…" : "Add programme item"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

