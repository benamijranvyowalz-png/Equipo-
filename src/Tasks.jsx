
import React, { useEffect, useMemo, useState } from "react";
import {
  ClipboardList, Plus, CheckCircle2, Clock3, AlertCircle,
  Users, UserRound, CalendarDays, RefreshCw, X
} from "lucide-react";
import { supabase } from "./lib/supabase";

function Tasks({ profile }) {
  const isAdmin = profile?.role === "admin";

  const [tasks, setTasks] = useState([]);
  const [sections, setSections] = useState([]);
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignmentType, setAssignmentType] = useState("person");
  const [assignedTo, setAssignedTo] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [dueAt, setDueAt] = useState("");

  async function loadTasks() {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("tasks")
      .select("id, title, description, assigned_to, assigned_section_id, due_at, completed_at, created_at")
      .is("deleted_at", null)
      .order("due_at", { ascending: true });

    if (error) {
      setError(error.message);
    } else {
      setTasks(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    if (!isAdmin) return;

    async function loadAssignmentOptions() {
      const [sectionResult, memberResult] = await Promise.all([
        supabase
          .from("sections")
          .select("id, name")
          .eq("active", true)
          .is("deleted_at", null)
          .order("name"),
        supabase
          .from("profiles")
          .select("id, full_name")
          .eq("status", "active")
          .order("full_name")
      ]);

      if (!sectionResult.error) setSections(sectionResult.data || []);
      if (!memberResult.error) setMembers(memberResult.data || []);
    }

    loadAssignmentOptions();
  }, [isAdmin]);

  const now = new Date();

  const counts = useMemo(() => ({
    all: tasks.length,
    pending: tasks.filter(task => !task.completed_at).length,
    completed: tasks.filter(task => task.completed_at).length,
    overdue: tasks.filter(task =>
      !task.completed_at && new Date(task.due_at) < now
    ).length
  }), [tasks]);

  const visibleTasks = tasks.filter(task => {
    if (filter === "pending") return !task.completed_at;
    if (filter === "completed") return !!task.completed_at;
    if (filter === "overdue") {
      return !task.completed_at && new Date(task.due_at) < now;
    }
    return true;
  });

  async function createTask(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!title.trim() || !dueAt) {
      setError("Enter a task title and deadline.");
      return;
    }

    if (assignmentType === "person" && !assignedTo) {
      setError("Choose a team member.");
      return;
    }

    if (assignmentType === "section" && !sectionId) {
      setError("Choose a section.");
      return;
    }

    setSaving(true);

    const { error } = await supabase.from("tasks").insert({
      title: title.trim(),
      description: description.trim() || null,
      assigned_to: assignmentType === "person" ? assignedTo : null,
      assigned_section_id: assignmentType === "section" ? sectionId : null,
      required_position: null,
      due_at: new Date(dueAt).toISOString(),
      created_by: profile.id
    });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setTitle("");
    setDescription("");
    setAssignedTo("");
    setSectionId("");
    setDueAt("");
    setShowForm(false);
    setNotice("Task created successfully.");
    await loadTasks();
  }

  async function toggleTask(task) {
    setError("");
    setNotice("");

    const completedAt = task.completed_at
      ? null
      : new Date().toISOString();

    const { error } = await supabase
      .from("tasks")
      .update({ completed_at: completedAt })
      .eq("id", task.id);

    if (error) {
      setError(error.message);
      return;
    }

    setTasks(current => current.map(item =>
      item.id === task.id
        ? { ...item, completed_at: completedAt }
        : item
    ));
  }

  function assignmentLabel(task) {
    if (task.assigned_to) {
      if (task.assigned_to === profile?.id) return "Assigned to you";
      const member = members.find(item => item.id === task.assigned_to);
      return member?.full_name || "Individual assignment";
    }

    if (task.assigned_section_id) {
      const section = sections.find(item => item.id === task.assigned_section_id);
      return section?.name || "Section assignment";
    }

    return "Team task";
  }

  function deadlineLabel(task) {
    if (!task.due_at) return "No deadline";

    return new Date(task.due_at).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  return (
    <div className="tasks-page">
      <section className="tasks-heading">
        <div>
          <p className="eyebrow">PLAN · DO · COMPLETE</p>
          <h1>Tasks</h1>
          <p>Keep track of what needs to get done.</p>
        </div>

        {isAdmin && (
          <button
            className="tasks-add-button"
            onClick={() => {
              setShowForm(!showForm);
              setError("");
            }}
            type="button"
          >
            {showForm ? <X size={18} /> : <Plus size={18} />}
            {showForm ? "Close" : "New task"}
          </button>
        )}
      </section>

      <section className="tasks-stats">
        <div className="tasks-stat">
          <span>Total</span>
          <strong>{counts.all}</strong>
        </div>
        <div className="tasks-stat">
          <span>Pending</span>
          <strong>{counts.pending}</strong>
        </div>
        <div className="tasks-stat">
          <span>Completed</span>
          <strong>{counts.completed}</strong>
        </div>
        <div className="tasks-stat">
          <span>Overdue</span>
          <strong>{counts.overdue}</strong>
        </div>
      </section>

      {showForm && isAdmin && (
        <form className="tasks-form" onSubmit={createTask}>
          <div className="tasks-form-heading">
            <h2>Create a task</h2>
            <span>ADMIN</span>
          </div>

          <label>Task title</label>
          <input
            value={title}
            onChange={event => setTitle(event.target.value)}
            placeholder="e.g. Prepare Sunday slides"
            required
          />

          <label>Description</label>
          <textarea
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder="Add instructions or details..."
            rows={3}
          />

          <label>Assign to</label>
          <div className="tasks-assignment-switch">
            <button
              type="button"
              className={assignmentType === "person" ? "selected" : ""}
              onClick={() => setAssignmentType("person")}
            >
              <UserRound size={16} /> Individual
            </button>
            <button
              type="button"
              className={assignmentType === "section" ? "selected" : ""}
              onClick={() => setAssignmentType("section")}
            >
              <Users size={16} /> Section
            </button>
          </div>

          {assignmentType === "person" ? (
            <select
              value={assignedTo}
              onChange={event => setAssignedTo(event.target.value)}
              required
            >
              <option value="">Choose a member</option>
              {members.map(member => (
                <option key={member.id} value={member.id}>
                  {member.full_name}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={sectionId}
              onChange={event => setSectionId(event.target.value)}
              required
            >
              <option value="">Choose a section</option>
              {sections.map(section => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          )}

          <label>Deadline</label>
          <input
            type="datetime-local"
            value={dueAt}
            onChange={event => setDueAt(event.target.value)}
            required
          />

          {error && <p className="tasks-error">{error}</p>}

          <button
            className="tasks-submit"
            type="submit"
            disabled={saving}
          >
            {saving ? "Creating..." : "Create task"}
          </button>
        </form>
      )}

      {notice && <p className="tasks-notice">{notice}</p>}
      {error && !showForm && <p className="tasks-error">{error}</p>}

      <div className="tasks-filter">
        {[
          ["all", "All"],
          ["pending", "Pending"],
          ["completed", "Completed"],
          ["overdue", "Overdue"]
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={filter === value ? "active" : ""}
            onClick={() => setFilter(value)}
          >
            {label}
            <span>{counts[value]}</span>
          </button>
        ))}
      </div>

      <section className="tasks-list-section">
        <div className="tasks-list-heading">
          <h2>{filter === "all" ? "All tasks" : `${filter} tasks`}</h2>
          <button type="button" onClick={loadTasks} aria-label="Refresh tasks">
            <RefreshCw size={16} />
          </button>
        </div>

        {loading ? (
          <div className="tasks-empty">
            <RefreshCw size={22} />
            <p>Loading tasks...</p>
          </div>
        ) : visibleTasks.length ? (
          <div className="tasks-list">
            {visibleTasks.map(task => {
              const overdue = !task.completed_at &&
                new Date(task.due_at) < new Date();

              return (
                <article className="tasks-card" key={task.id}>
                  <button
                    type="button"
                    className={`tasks-check ${task.completed_at ? "checked" : ""}`}
                    onClick={() => toggleTask(task)}
                    aria-label={task.completed_at ? "Mark as pending" : "Mark as completed"}
                  >
                    {task.completed_at && <CheckCircle2 size={19} />}
                  </button>

                  <div className="tasks-card-content">
                    <h3 className={task.completed_at ? "completed" : ""}>
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className="tasks-description">{task.description}</p>
                    )}

                    <div className="tasks-meta">
                      <span>
                        {task.assigned_to
                          ? <UserRound size={13} />
                          : <Users size={13} />}
                        {assignmentLabel(task)}
                      </span>

                      <span className={overdue ? "overdue" : ""}>
                        {overdue
                          ? <AlertCircle size={13} />
                          : task.completed_at
                            ? <CheckCircle2 size={13} />
                            : <CalendarDays size={13} />}
                        {task.completed_at ? "Completed" : deadlineLabel(task)}
                      </span>
                    </div>
                  </div>

                  <span className={`tasks-status ${
                    task.completed_at ? "done" : overdue ? "late" : "waiting"
                  }`}>
                    {task.completed_at ? "Done" : overdue ? "Overdue" : "Pending"}
                  </span>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="tasks-empty">
            <ClipboardList size={26} />
            <p>
              {filter === "all"
                ? "No tasks have been created yet."
                : `No ${filter} tasks right now.`}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default Tasks;
