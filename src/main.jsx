
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Home, CalendarDays, Users, Library, Bell, ChevronRight,
  CheckCircle2, Clock3, Sparkles, FileText, Search
} from "lucide-react";
import { supabase } from "./lib/supabase";
import "./styles.css";

function App() {
  const [tab, setTab] = useState("Home");
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [authMode, setAuthMode] = useState("signin");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [position, setPosition] = useState("main");
  const [sections, setSections] = useState([]);
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [tasks, setTasks] = useState([]);
  const [scheduleSlots, setScheduleSlots] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [assets, setAssets] = useState([]);
  const [librarySearch, setLibrarySearch] = useState("");

  useEffect(() => {
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js").catch(console.error);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange(
      (_event, newSession) => setSession(newSession)
    );

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase) return;

    async function loadSections() {
      const { data, error } = await supabase
        .from("sections")
        .select("id, name")
        .eq("active", true)
        .is("deleted_at", null)
        .order("name");

      if (!error && data) {
        setSections(data);
        if (data.length) setSectionId(data[0].id);
      }
    }

    loadSections();
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      setProfile(null);
      setTasks([]);
      setScheduleSlots([]);
      setTeamMembers([]);
      setAssets([]);
      return;
    }

    async function loadProfile() {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, role, status")
        .eq("id", session.user.id)
        .single();

      if (error || !data) {
        setProfile(null);
        return;
      }

      setProfile(data);

      if (data.status !== "active") return;

      const { data: taskData, error: taskError } = await supabase
        .from("tasks")
        .select("id, title, due_at, completed_at")
        .order("due_at", { ascending: true })
        .limit(10);

      if (!taskError) setTasks(taskData || []);

      const { data: slotData, error: slotError } = await supabase
        .from("schedule_slots")
        .select("id, starts_at, ends_at, role, venue")
        .order("starts_at", { ascending: true })
        .limit(20);

      if (!slotError) setScheduleSlots(slotData || []);

      const { data: memberData, error: memberError } = await supabase
        .from("team_directory_entries")
        .select("id, full_name, app_role")
        .order("full_name", { ascending: true });

      if (!memberError) setTeamMembers(memberData || []);

      const { data: assetData, error: assetError } = await supabase
        .from("assets")
        .select("id, name, type, size_bytes, tags, created_at")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(50);

      if (!assetError) setAssets(assetData || []);
    }

    loadProfile();
  }, [session]);

  async function signIn(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password
    });

    if (error) setError(error.message);
  }

  async function signUp(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    if (!sectionId) {
      setError("Please select your team section.");
      return;
    }

    if (fullName.trim().length < 2 || phone.trim().length < 6) {
      setError("Enter your full name and a valid phone number.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            section_id: sectionId,
            position
          }
        }
      });

      if (error) throw error;

      if (data.session) {
        await supabase.auth.signOut();
      }

      setPassword("");
      setAuthMode("signin");

      setSuccess(
        data.session
          ? "Your application has been submitted. Please wait for administrator approval."
          : "Registration received. Check your email to verify your address, then wait for administrator approval."
      );
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleTask(task) {
    const completed = task.completed_at
      ? null
      : new Date().toISOString();

    const { error } = await supabase
      .from("tasks")
      .update({ completed_at: completed })
      .eq("id", task.id);

    if (!error) {
      setTasks(current =>
        current.map(item =>
          item.id === task.id
            ? { ...item, completed_at: completed }
            : item
        )
      );
    }
  }

  async function signOut() {
    await supabase?.auth.signOut();
  }

  const filteredAssets = assets.filter(asset => {
    const query = librarySearch.trim().toLowerCase();

    if (!query) return true;

    const tags = Array.isArray(asset.tags)
      ? asset.tags
      : [asset.tags || ""];

    return [
      asset.name || "",
      asset.type || "",
      ...tags
    ].join(" ").toLowerCase().includes(query);
  });

  if (loading) {
    return <div className="loading">Loading Equipo...</div>;
  }

  if (!session) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <Brand />

          <p className="eyebrow">YOUR TEAM. ONE PURPOSE.</p>

          <h1>
            {authMode === "signin"
              ? "Welcome back."
              : "Join your team."}
          </h1>

          <p className="muted">
            {authMode === "signin"
              ? "Sign in to continue to your team workspace."
              : "Create your account and request to join the media team."}
          </p>

          <form onSubmit={authMode === "signin" ? signIn : signUp}>
            {authMode === "signup" && (
              <>
                <label>Full name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                />

                <label>Phone number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="Your phone number"
                  autoComplete="tel"
                  required
                />

                <label>Team section</label>
                <select
                  value={sectionId}
                  onChange={e => setSectionId(e.target.value)}
                  required
                  disabled={!sections.length}
                >
                  {!sections.length && (
                    <option value="">Loading sections...</option>
                  )}

                  {sections.map(section => (
                    <option key={section.id} value={section.id}>
                      {section.name}
                    </option>
                  ))}
                </select>

                <label>Position</label>
                <select
                  value={position}
                  onChange={e => setPosition(e.target.value)}
                >
                  <option value="main">Main</option>
                  <option value="assistant">Assistant</option>
                </select>
              </>
            )}

            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={
                authMode === "signup"
                  ? "At least 8 characters"
                  : "Your password"
              }
              autoComplete={
                authMode === "signup"
                  ? "new-password"
                  : "current-password"
              }
              minLength={authMode === "signup" ? 8 : 1}
              required
            />

            {error && <p className="error">{error}</p>}
            {success && (
              <p className="success-message">{success}</p>
            )}

            <button
              className="primary-button"
              type="submit"
              disabled={
                submitting ||
                (authMode === "signup" && !sections.length)
              }
            >
              {submitting
                ? "Please wait..."
                : authMode === "signin"
                  ? "Sign in"
                  : "Create account"}

              <ChevronRight size={18} />
            </button>
          </form>

          <button
            className="auth-switch"
            type="button"
            onClick={() => {
              setAuthMode(current =>
                current === "signin" ? "signup" : "signin"
              );
              setError("");
              setSuccess("");
            }}
          >
            {authMode === "signin"
              ? "New to Equipo? Create an account"
              : "Already registered? Sign in"}
          </button>

          <p className="muted small">
            New registrations require administrator approval
            before team access.
          </p>
        </div>
      </main>
    );
  }

  if (!profile || profile.status !== "active") {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <Brand />
          <h1>Account pending</h1>
          <p className="muted">
            Your account is not yet approved for team access.
            Please contact your team administrator.
          </p>
          <button className="secondary-button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Brand />
        <button className="icon-button" aria-label="Notifications">
          <Bell size={19} />
        </button>
      </header>

      <main className="content">
        {tab === "Home" && (
          <>
            <section className="welcome">
              <p className="eyebrow">PAG KOTIDO CITY CHURCH</p>
              <h1>
                Good day, {profile.full_name?.split(" ")[0] || "there"}.
              </h1>
              <p className="muted">
                Let's make every moment count.
              </p>
            </section>

            <section className="hero-card">
              <div className="hero-glow" />
              <div className="hero-top">
                <span className="eyebrow">YOUR NEXT SERVICE</span>
                <span className="live-dot">UPCOMING</span>
              </div>
              <h2>Your next assignment<br />starts here.</h2>
              <p className="muted">
                Your upcoming service details will appear here.
              </p>
              <button
                className="hero-footer"
                onClick={() => setTab("Schedule")}
              >
                <span>
                  <CalendarDays size={16} /> Schedule
                </span>
                <ChevronRight size={18} />
              </button>
            </section>

            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR WORKSPACE</p>
                <h2>This week</h2>
              </div>
              <span className="muted small">
                {tasks.length} tasks
              </span>
            </div>

            <section className="task-list">
              {tasks.length ? (
                tasks.map(task => (
                  <button
                    className="task-row"
                    key={task.id}
                    onClick={() => toggleTask(task)}
                  >
                    <CheckCircle2
                      size={21}
                      className={task.completed_at ? "done" : ""}
                    />
                    <span className={task.completed_at ? "task-done" : ""}>
                      {task.title}
                      <small>
                        {task.due_at
                          ? new Date(task.due_at).toLocaleDateString()
                          : "No due date"}
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))
              ) : (
                <EmptyContent
                  icon={CheckCircle2}
                  text="No tasks to show yet. Your assigned tasks will appear here."
                />
              )}
            </section>

            <section className="quick-card">
              <div className="quick-icon">
                <Sparkles size={20} />
              </div>
              <div>
                <strong>Stay connected</strong>
                <p className="muted small">
                  Keep your schedule and team updates close.
                </p>
              </div>
              <ChevronRight size={18} />
            </section>
          </>
        )}

        {tab === "Schedule" && (
          <>
            <section className="welcome">
              <p className="eyebrow">PLAN AHEAD</p>
              <h1>Your schedule</h1>
              <p className="muted">
                Your upcoming services and assignments.
              </p>
            </section>

            <div className="section-heading">
              <h2>Upcoming assignments</h2>
              <span className="muted small">
                {scheduleSlots.length} scheduled
              </span>
            </div>

            {scheduleSlots.length ? (
              <section className="task-list">
                {scheduleSlots.map(slot => (
                  <article className="task-row" key={slot.id}>
                    <CalendarDays size={22} />
                    <span>
                      {slot.role || "Service assignment"}
                      <small>
                        {new Date(slot.starts_at).toLocaleString()}
                        {slot.venue ? ` · ${slot.venue}` : ""}
                      </small>
                    </span>
                    <Clock3 size={18} />
                  </article>
                ))}
              </section>
            ) : (
              <EmptyContent
                icon={CalendarDays}
                text="No upcoming assignments are available yet."
              />
            )}
          </>
        )}

        {tab === "Team" && (
          <>
            <section className="welcome">
              <p className="eyebrow">PEOPLE & PURPOSE</p>
              <h1>Your team</h1>
              <p className="muted">
                The people you serve alongside.
              </p>
            </section>

            <div className="section-heading">
              <h2>Team directory</h2>
              <span className="muted small">
                {teamMembers.length} members
              </span>
            </div>

            {teamMembers.length ? (
              <section className="task-list">
                {teamMembers.map(member => (
                  <article className="task-row" key={member.id}>
                    <Users size={21} />
                    <span>
                      {member.full_name}
                      <small>
                        {member.app_role === "admin"
                          ? "Administrator"
                          : member.app_role === "leader"
                            ? "Team leader"
                            : "Team member"}
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </article>
                ))}
              </section>
            ) : (
              <EmptyContent
                icon={Users}
                text="No team members are available yet."
              />
            )}
          </>
        )}

        {tab === "Library" && (
          <>
            <section className="welcome">
              <p className="eyebrow">YOUR RESOURCES</p>
              <h1>Media library</h1>
              <p className="muted">
                Files and resources for your next service.
              </p>
            </section>

            <div className="library-search">
              <Search size={19} />
              <input
                type="search"
                placeholder="Search files, types or tags..."
                value={librarySearch}
                onChange={event => setLibrarySearch(event.target.value)}
              />
            </div>

            <div className="section-heading">
              <h2>Recent assets</h2>
              <span className="muted small">
                {filteredAssets.length} files
              </span>
            </div>

            {filteredAssets.length ? (
              <section className="task-list">
                {filteredAssets.map(asset => (
                  <article className="task-row" key={asset.id}>
                    <FileText size={21} />
                    <span>
                      {asset.name}
                      <small>
                        {asset.type || "Media file"}
                        {asset.size_bytes
                          ? ` · ${(asset.size_bytes / 1048576).toFixed(1)} MB`
                          : ""}
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </article>
                ))}
              </section>
            ) : (
              <EmptyContent
                icon={FileText}
                text={librarySearch
                  ? "No assets match your search."
                  : "No library assets are available yet."}
              />
            )}
          </>
        )}
      </main>

      <nav className="bottom-nav">
        {[
          { name: "Home", icon: Home },
          { name: "Schedule", icon: CalendarDays },
          { name: "Team", icon: Users },
          { name: "Library", icon: Library }
        
].map(({ name, icon: Icon }) => (
          <button
            key={name}
            type="button"
            className={`nav-item ${tab === name ? "active" : ""}`}
            onClick={() => setTab(name)}
          >
            <Icon size={21} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark">
        <span />
        <span />
        <span />
      </div>
      <span>Equipo</span>
    </div>
  );
}

function EmptyContent({ icon: Icon, text }) {
  return (
    <div className="empty-state">
      <Icon size={25} />
      <p>{text}</p>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
