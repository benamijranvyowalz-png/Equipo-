import React, { useEffect, useState } from "react";
import { Check, Clock3, ShieldCheck, Users, X } from "lucide-react";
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
      supabase
        .from("registration_applications")
        .select("id, full_name, email, phone, sections, submitted_at")
        .eq("status", "pending")
        .order("submitted_at", { ascending: true }),
      supabase
        .from("sections")
        .select("id, name")
        .eq("active", true)
        .order("name")
    ]);

    if (applicationResult.error) {
      setError(applicationResult.error.message);
    } else {
      setApplications(applicationResult.data || []);
    }

    if (sectionResult.error) {
      setError(sectionResult.error.message);
    } else {
      setSections(sectionResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadApplications();
  }, []);

  async function reviewApplication(application, decision) {
    const note = (notes[application.id] || "").trim();

    if (decision !== "approved" && note.length < 3) {
      setError("Please enter a note of at least 3 characters for this decision.");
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

    if (reviewError) {
      setError(reviewError.message);
    } else {
      setApplications(current =>
        current.filter(item => item.id !== application.id)
      );

      const successText = {
        approved: "Application approved.",
        rejected: "Application rejected.",
        corrections_requested: "Correction request sent."
      };

      setMessage(successText[decision]);
    }

    setBusyId(null);
  }

  function sectionLabels(requestedSections) {
    if (!Array.isArray(requestedSections) || requestedSections.length === 0) {
      return ["No sections specified"];
    }

    return requestedSections.map(item => {
      const section = sections.find(section => section.id === item.sectionId);
      const sectionName = section?.name || "Unknown section";
      const position = item.position === "assistant" ? "Assistant" : "Main";
      return `${sectionName} · ${position}`;
    });
  }

  return (
    <div className="admin-panel">
      <div className="admin-welcome">
        <div className="admin-stat-icon">
          <ShieldCheck size={20} />
        </div>
        <h2>Admin Dashboard</h2>
        <p>Manage team registrations and review applications.</p>
      </div>

      <div className="admin-stats">
        <div className="admin-stat">
          <div className="admin-stat-icon"><Users size={19} /></div>
          <div>
            <strong>{applications.length}</strong>
            <small>Pending applications</small>
          </div>
        </div>

        <div className="admin-stat">
          <div className="admin-stat-icon"><Clock3 size={19} /></div>
          <div>
            <strong>{sections.length}</strong>
            <small>Active sections</small>
          </div>
        </div>
      </div>

      {error && <div className="admin-feedback admin-error">{error}</div>}
      {message && <div className="admin-feedback admin-success">{message}</div>}

      <div className="admin-section-heading">
        <h3>Registration applications</h3>
        <button className="admin-refresh" onClick={loadApplications} disabled={loading}>
          Refresh
        </button>
      </div>

      {loading ? (
        <p>Loading applications...</p>
      ) : applications.length === 0 ? (
        <div className="admin-next-step">
          <strong>You're all caught up.</strong>
          <p>There are no pending registration applications right now.</p>
        </div>
      ) : (
        <div className="admin-application-list">
          {applications.map(application => (
            <article className="admin-application" key={application.id}>
              <div className="admin-application-top">
                <span className="admin-pending-label">
                  <span /> Pending review
                </span>
                <small>
                  {application.submitted_at
                    ? new Date(application.submitted_at).toLocaleDateString()
                    : ""}
                </small>
              </div>

              <h3>{application.full_name}</h3>
              <p className="admin-contact">{application.email}</p>
              <p className="admin-contact">{application.phone || "No phone number provided"}</p>

              <div className="admin-requested-sections">
                {sectionLabels(application.sections).map((label, index) => (
                  <span key={`${label}-${index}`}>{label}</span>
                ))}
              </div>

              <label className="admin-note-label">
                Admin note <small>(required for rejection or corrections)</small>
              </label>

              <textarea
                value={notes[application.id] || ""}
                onChange={event =>
                  setNotes(current => ({
                    ...current,
                    [application.id]: event.target.value
                  }))
                }
                placeholder="Add a note or explain what needs to be corrected..."
                disabled={busyId === application.id}
              />

              <div className="admin-actions">
                <button
                  className="admin-action admin-approve"
                  onClick={() => reviewApplication(application, "approved")}
                  disabled={busyId === application.id}
                >
                  <Check size={15} /> Approve
                </button>

                <button
                  className="admin-action admin-corrections"
                  onClick={() => reviewApplication(application, "corrections_requested")}
                  disabled={busyId === application.id}
                >
                  <Clock3 size={15} /> Corrections
                </button>

                <button
                  className="admin-action admin-reject"
                  onClick={() => reviewApplication(application, "rejected")}
                  disabled={busyId === application.id}
                >
                  <X size={15} /> Reject
                </button>
              </div>

              {busyId === application.id && (
                <p className="admin-processing">Processing application...</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}