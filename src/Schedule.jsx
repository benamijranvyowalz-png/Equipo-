import React, { useEffect, useState } from "react";
import { CalendarDays, Clock3, Plus, Users, MapPin, RefreshCw } from "lucide-react";
import { supabase } from "./lib/supabase";

const inputStyle = { width: "100%", marginTop: 6 };
const emptyEvent = { title: "", type: "service", starts_at: "", ends_at: "", venue: "", notes: "" };

export default function Schedule({ profile }) {
  const isAdmin = profile?.role === "admin";
  const [events, setEvents] = useState([]);
  const [slots, setSlots] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [eventForm, setEventForm] = useState(emptyEvent);
  const [slotForm, setSlotForm] = useState({ event_id: "", role: "", assigned_member_id: "", venue: "" });
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true); setError("");
    const [eventRes, slotRes, memberRes] = await Promise.all([
      supabase.from("events").select("id,title,type,starts_at,ends_at,venue,status,notes").neq("status", "cancelled").order("starts_at", { ascending: true }).limit(50),
      supabase.from("schedule_slots").select("id,event_id,starts_at,ends_at,role,venue,assigned_member_id,section_id").is("deleted_at", null).order("starts_at", { ascending: true }).limit(100),
      isAdmin ? supabase.from("profiles").select("id,full_name").eq("status", "active").order("full_name") : Promise.resolve({ data: [], error: null })
    ]);
    const firstError = eventRes.error || slotRes.error || memberRes.error;
    if (firstError) setError(firstError.message);
    setEvents(eventRes.data || []); setSlots(slotRes.data || []); setMembers(memberRes.data || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, [profile?.id]);

  async function createEvent(e) {
    e.preventDefault(); setSaving(true); setError("");
    const payload = { ...eventForm, starts_at: new Date(eventForm.starts_at).toISOString(), ends_at: eventForm.ends_at ? new Date(eventForm.ends_at).toISOString() : null, created_by: profile.id, status: "scheduled" };
    const { error: insertError } = await supabase.from("events").insert(payload);
    if (insertError) setError(insertError.message);
    else { setEventForm(emptyEvent); await load(); }
    setSaving(false);
  }

  async function addAssignment(e) {
    e.preventDefault(); setSaving(true); setError("");
    const event = events.find(x => x.id === slotForm.event_id);
    if (!event) { setError("Choose an event first."); setSaving(false); return; }
    const payload = { event_id: event.id, starts_at: event.starts_at, ends_at: event.ends_at, role: slotForm.role.trim(), venue: slotForm.venue || event.venue || null, assigned_member_id: slotForm.assigned_member_id || null, created_by: profile.id };
    const { error: insertError } = await supabase.from("schedule_slots").insert(payload);
    if (insertError) setError(insertError.message);
    else { setSlotForm({ event_id: "", role: "", assigned_member_id: "", venue: "" }); await load(); }
    setSaving(false);
  }

  async function cancelEvent(id) {
    if (!window.confirm("Cancel this event?")) return;
    const { error: updateError } = await supabase.from("events").update({ status: "cancelled" }).eq("id", id);
    if (updateError) setError(updateError.message); else await load();
  }

  const dateLabel = value => value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Time to be confirmed";
  const memberName = id => members.find(m => m.id === id)?.full_name || "Assigned team member";
  const eventSlots = eventId => slots.filter(s => s.event_id === eventId);

  return <div className="minimal-page">
    <section className="minimal-greeting">
      <p className="eyebrow">PLAN AHEAD</p>
      <h1>Schedule</h1>
      <p className="muted">Events, service dates and team assignments.</p>
    </section>

    {error && <p className="error">{error}</p>}
    <button className="secondary-button" type="button" onClick={load}><RefreshCw size={16}/> Refresh schedule</button>

    {isAdmin && <section className="minimal-section">
      <div className="minimal-section-heading"><h2>Create event</h2><Plus size={18}/></div>
      <form onSubmit={createEvent} className="service-form">
        <label>Event title</label><input style={inputStyle} required value={eventForm.title} onChange={e=>setEventForm({...eventForm,title:e.target.value})} placeholder="Sunday service"/>
        <label>Type</label><select style={inputStyle} value={eventForm.type} onChange={e=>setEventForm({...eventForm,type:e.target.value})}><option value="service">Service</option><option value="meeting">Meeting</option><option value="training">Training</option><option value="outreach">Outreach</option><option value="other">Other</option></select>
        <label>Starts</label><input style={inputStyle} type="datetime-local" required value={eventForm.starts_at} onChange={e=>setEventForm({...eventForm,starts_at:e.target.value})}/>
        <label>Ends (optional)</label><input style={inputStyle} type="datetime-local" value={eventForm.ends_at} onChange={e=>setEventForm({...eventForm,ends_at:e.target.value})}/>
        <label>Venue</label><input style={inputStyle} value={eventForm.venue} onChange={e=>setEventForm({...eventForm,venue:e.target.value})} placeholder="Church / venue"/>
        <label>Notes</label><textarea style={inputStyle} rows="3" value={eventForm.notes} onChange={e=>setEventForm({...eventForm,notes:e.target.value})}/>
        <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Create event"}</button>
      </form>
    </section>}

    {isAdmin && events.length > 0 && <section className="minimal-section">
      <div className="minimal-section-heading"><h2>Add assignment</h2><Users size={18}/></div>
      <form onSubmit={addAssignment} className="service-form">
        <label>Event</label><select style={inputStyle} required value={slotForm.event_id} onChange={e=>setSlotForm({...slotForm,event_id:e.target.value})}><option value="">Choose event</option>{events.map(ev=><option key={ev.id} value={ev.id}>{ev.title} — {dateLabel(ev.starts_at)}</option>)}</select>
        <label>Role / assignment</label><input style={inputStyle} required value={slotForm.role} onChange={e=>setSlotForm({...slotForm,role:e.target.value})} placeholder="Camera 1, lyrics, sound…"/>
        <label>Assign member (optional)</label><select style={inputStyle} value={slotForm.assigned_member_id} onChange={e=>setSlotForm({...slotForm,assigned_member_id:e.target.value})}><option value="">Unassigned</option>{members.map(m=><option key={m.id} value={m.id}>{m.full_name}</option>)}</select>
        <label>Venue override (optional)</label><input style={inputStyle} value={slotForm.venue} onChange={e=>setSlotForm({...slotForm,venue:e.target.value})}/>
        <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Add assignment"}</button>
      </form>
    </section>}

    <section className="minimal-section">
      <div className="minimal-section-heading"><h2>Upcoming events</h2><span>{events.length}</span></div>
      {loading ? <p className="muted">Loading schedule…</p> : events.length ? <div className="task-list">
        {events.map(ev=><article className="task-row schedule-event" key={ev.id}>
          <CalendarDays size={21}/>
          <span><strong>{ev.title}</strong><small>{dateLabel(ev.starts_at)}{ev.ends_at ? ` – ${new Date(ev.ends_at).toLocaleTimeString([], {timeStyle:"short"})}` : ""}</small><small>{ev.type}{ev.venue ? ` · ${ev.venue}` : ""}</small>
            {ev.notes && <small>{ev.notes}</small>}
            {eventSlots(ev.id).map(s=><small key={s.id}>• {s.role}{s.assigned_member_id ? ` — ${memberName(s.assigned_member_id)}` : " — Unassigned"}</small>)}
          </span>
          {isAdmin && <button className="icon-button" title="Cancel event" type="button" onClick={()=>cancelEvent(ev.id)}>×</button>}
        </article>)}
      </div> : <p className="muted">No upcoming events scheduled.</p>}
    </section>
  </div>;
}
