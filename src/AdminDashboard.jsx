import React, { useEffect, useState } from "react";
import {
  Check, Clock3, ShieldCheck, Users, X, RefreshCw,
  ClipboardList, Layers3, Mail, Phone, CalendarDays, AlertCircle
} from "lucide-react";
import { supabase } from "./lib/supabase";

export default function AdminDashboard({ session }) {
  const [applications, setApplications] = useState([]);
  const [sections, setSections] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadApplications() {
    setLoading(true);
    setError("");
    const [applicationResult, sectionResult] = await Promise.all([
      supabase.from("registration_applications")
        .select("id, full_name, email, phone, sections, submitted_at")
        .eq("status", "pending").order("submitted_at", { ascending: true }),
      supabase.from("sections").select("id, name")
        .eq("active", true).order("name")
    ]);
    if (applicationResult.error) setError(applicationResult.error.message);
    else setApplications(applicationResult.data || []);
    if (sectionResult.error) setError(sectionResult.error.message);
    else setSections(sectionResult.data || []);
    setLoading(false);
  }

  useEffect(() => { loadApplications(); }, []);

  async function reviewApplication(application, decision) {
    const note = (notes[application.id] || "").trim();
    if (decision !== "approved" && note.length < 3) {
      setError("Add a short note before requesting corrections or rejecting this application.");
      return;
    }
    setBusyId(application.id);
    setError("");
    setMessage("");
    const { error: reviewError } = await supabase.rpc("review_registration", {
      p_application_id: application.id,
      p_decision: decision,
      p_note: note || null,
      p_admin_id: session.user.id
    });
    if (reviewError) setError(reviewError.message);
    else {
      setApplications(current => current.filter(item => item.id !== application.id));
      setNotes(current => {
        const next = { ...current };
        delete next[application.id];
        return next;
      });
      setMessage({
        approved: "Application approved successfully.",
        rejected: "Application rejected.",
        corrections_requested: "Correction request sent."
      }[decision]);
    }
    setBusyId(null);
  }

  function sectionLabels(requestedSections) {
    if (!Array.isArray(requestedSections) || requestedSections.length === 0) return ["No sections specified"];
    return requestedSections.map((item, index) => {
      const section = sections.find(entry => entry.id === item.sectionId);
      return {
        key: `${item.sectionId || "section"}-${index}`,
        name: section?.name || "Unknown section",
        position: item.position === "assistant" ? "Assistant" : "Main"
      };
    });
  }

  function formatDate(value) {
    if (!value) return "Date not provided";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Date not provided" :
      new Intl.DateTimeFormat("en-UG", { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  return (
    <main className="admin-panel">
      <header className="admin-hero">
        <div className="admin-hero-top">
          <div className="admin-breadcrumb"><span>WORKSPACE</span><b>›</b><strong>ADMINISTRATION</strong></div>
          <span className="admin-shield"><ShieldCheck size={21} /></span>
        </div>
        <div className="admin-hero-copy">
          <p className="admin-eyebrow">TEAM CONTROL CENTRE</p>
          <h1>Admin <span>Dashboard</span></h1>
          <p>Review registrations and keep the Equipo team organized.</p>
        </div>
        <div className="admin-hero-footer">
          <span className="admin-secure-label"><i /> Administrator access</span>
          <button className="admin-refresh" onClick={loadApplications} disabled={loading}>
            <RefreshCw size={14} className={loading ? "admin-spin" : ""} />
            {loading ? "Updating" : "Refresh"}
          </button>
        </div>
      </header>

      <section className="admin-overview">
        <div className="admin-overview-heading">
          <div><p className="admin-eyebrow">AT A GLANCE</p><h2>Overview</h2></div>
          <span className="admin-live-label">LIVE DATA</span>
        </div>
        <div className="admin-stats">
          <article className="admin-stat admin-stat-primary">
            <div className="admin-stat-top">
              <span className="admin-stat-icon"><ClipboardList size={18} /></span>
              <span className="admin-stat-indicator"><i /> Needs attention</span>
            </div>
            <strong>{loading ? "—" : applications.length}</strong>
            <small>Pending applications</small>
          </article>
          <article className="admin-stat">
            <div className="admin-stat-top"><span className="admin-stat-icon"><Layers3 size={18} /></span></div>
            <strong>{loading ? "—" : sections.length}</strong>
            <small>Active team sections</small>
          </article>
        </div>
      </section>

      {error && <div className="admin-feedback admin-error" role="alert"><AlertCircle size={16} /><span>{error}</span></div>}
      {message && <div className="admin-feedback admin-success" role="status"><Check size={16} /><span>{message}</span></div>}

      <section className="admin-review-section">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">MEMBERSHIP</p>
            <h2>Registration review</h2>
            <p className="admin-section-description">Check each applicant's details and requested team placement.</p>
          </div>
          <span className="admin-count-pill">{applications.length} pending</span>
        </div>

        {loading ? (
          <div className="admin-state-card"><span className="admin-loader" /><strong>Loading applications</strong><p>Getting the latest registration details.</p></div>
        ) : applications.length === 0 ? (
          <div className="admin-state-card admin-empty-state">
            <span className="admin-empty-icon"><Check size={22} /></span>
            <strong>All caught up</strong>
            <p>There are no pending registration applications at the moment.</p>
            <button className="admin-empty-refresh" onClick={loadApplications}>Check again <RefreshCw size={13} /></button>
          </div>
        ) : (
          <div className="admin-application-list">
            {applications.map((application, index) => {
              const requested = sectionLabels(application.sections);
              const isBusy = busyId === application.id;
              return (
                <article className="admin-application" key={application.id}>
                  <div className="admin-application-header">
                    <div className="admin-applicant-index">
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <div><span className="admin-pending-label"><i /> Awaiting review</span><small>Application #{String(index + 1).padStart(2, "0")}</small></div>
                    </div>
                    <span className="admin-date"><CalendarDays size={12} /> {formatDate(application.submitted_at)}</span>
                  </div>
                  <div className="admin-applicant">
                    <h3>{application.full_name || "Unnamed applicant"}</h3>
                    <div className="admin-contact-row"><Mail size={14} /><span>{application.email || "No email provided"}</span></div>
                    <div className="admin-contact-row"><Phone size={14} /><span>{application.phone || "No phone number provided"}</span></div>
                  </div>
                  <div className="admin-placement">
                    <div className="admin-subheading"><Users size={14} /><span>Requested team placement</span></div>
                    <div className="admin-requested-sections">
                      {requested.map(item => typeof item === "string" ?
                        <div className="admin-placement-chip" key={item}><strong>{item}</strong></div> :
                        <div className="admin-placement-chip" key={item.key}><strong>{item.name}</strong><span>{item.position}</span></div>
                      )}
                    </div>
                  </div>
                  <div className="admin-review-form">
                    <label className="admin-note-label" htmlFor={`admin-note-${application.id}`}>
                      Review note <span>Required for corrections or rejection</span>
                    </label>
                    <textarea id={`admin-note-${application.id}`} value={notes[application.id] || ""}
                      onChange={event => setNotes(current => ({ ...current, [application.id]: event.target.value }))}
                      placeholder="Write a note for the applicant, if needed..." disabled={isBusy} />
                    <div className="admin-actions">
                      <button className="admin-action admin-approve" onClick={() => reviewApplication(application, "approved")} disabled={isBusy}><Check size={15} /> Approve</button>
                      <button className="admin-action admin-corrections" onClick={() => reviewApplication(application, "corrections_requested")} disabled={isBusy}><Clock3 size={15} /> Request changes</button>
                      <button className="admin-action admin-reject" onClick={() => reviewApplication(application, "rejected")} disabled={isBusy}><X size={15} /> Reject</button>
                    </div>
                    {isBusy && <p className="admin-processing">Processing this application…</p>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
