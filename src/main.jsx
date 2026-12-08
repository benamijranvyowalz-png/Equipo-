
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Home, CalendarDays, Users, Library, ChevronRight,
CheckCircle2, Clock3, Sparkles, FileText, Search, LogOut, ShieldCheck,
ClipboardList
} from "lucide-react";
import { supabase } from "./lib/supabase";
import AdminDashboard from "./AdminDashboard";
import ServicePlans from "./ServicePlans";
import "./styles.css";
import Schedule from "./Schedule";
import Tasks from "./Tasks";

const DAILY_SCRIPTURES = [
  { verse: "Lamentations 3:22–23", text: "His mercies never come to an end; they are new every morning." },
  { verse: "Psalm 46:10", text: "Be still, and know that I am God." },
  { verse: "Proverbs 3:5–6", text: "Trust in the Lord with all your heart." },
  { verse: "Isaiah 40:31", text: "Those who hope in the Lord will renew their strength." },
  { verse: "John 15:5", text: "Whoever remains in me and I in them bears much fruit." },
  { verse: "Psalm 100:2", text: "Serve the Lord with gladness; come before him with joyful songs." },
  { verse: "Colossians 3:23", text: "Whatever you do, work at it with all your heart." }
];

function getDailyScripture() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const day = Math.floor((now - start) / 86400000);
  return DAILY_SCRIPTURES[day % DAILY_SCRIPTURES.length];
}

function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark" aria-label="Equipo logo">
        <span /><span /><span />
      </div>
      <strong>equipo</strong>
    </div>
  );
}

function EmptyContent({ icon: Icon = FileText, text }) {
  return (
    <div className="empty-state">
      <Icon size={25} />
      <p>{text}</p>
    </div>
  );
}

function WelcomeScreen({ onGetStarted, onSignIn }) {
  const scripture = getDailyScripture();

  return (
    <main className="welcome-screen">
      <div className="welcome-orbit welcome-orbit-one" />
      <div className="welcome-orbit welcome-orbit-two" />

      <div className="welcome-brand-wrap">
        <Brand />
        <span className="welcome-kicker">ONE TEAM · ONE PURPOSE</span>
      </div>

      <section className="welcome-copy">
        <div className="welcome-emblem"><span /><span /><span /></div>
        <p className="eyebrow">WELCOME TO EQUIPO</p>
        <h1>Serve together.<br /><span>Make it meaningful.</span></h1>
        <p className="welcome-description">
          A place for your team to plan, serve, and make every moment count.
        </p>

        <div className="daily-scripture">
          <div className="scripture-label">TODAY'S SCRIPTURE</div>
          <p>“{scripture.text}”</p>
          <span>{scripture.verse}</span>
        </div>

        <button className="welcome-cta" type="button" onClick={onGetStarted}>
          Get Started <ChevronRight size={19} />
        </button>

        <button className="welcome-signin" type="button" onClick={onSignIn}>
          Already part of Equipo? <strong>Sign in</strong>
        </button>
      </section>

      <div className="welcome-footer">PAG KOTIDO CITY CHURCH</div>
    </main>
  );
}

function App() {
  const [tab, setTab] = useState("Home");
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [authMode, setAuthMode] = useState("signup");
  const [showWelcome, setShowWelcome] = useState(true);
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirmPassword, setRecoveryConfirmPassword] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [position, setPosition] = useState("main");
  const [sections, setSections] = useState([]);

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

    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);

      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setForgotPasswordMode(false);
        setShowWelcome(false);
        setError("");
        setSuccess("");
      }
    });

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

  async function requestPasswordReset(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Enter your email address first.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin
      });

      if (error) throw error;

      setSuccess(
        "Password reset email sent. Open the latest email and follow its link to choose a new password."
      );
    } catch (err) {
      setError(err.message || "Could not send the password reset email.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateRecoveredPassword(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (recoveryPassword.length < 8) {
      setError("Your new password must contain at least 8 characters.");
      return;
    }

    if (recoveryPassword !== recoveryConfirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: recoveryPassword
      });

      if (error) throw error;

      await supabase.auth.signOut();
      setRecoveryMode(false);
      setRecoveryPassword("");
      setRecoveryConfirmPassword("");
      setPassword("");
      setAuthMode("signin");
      setForgotPasswordMode(false);
      setShowWelcome(false);
      setSuccess("Your password has been updated. Sign in with your new password.");
    } catch (err) {
      setError(
        err.message || "Could not update your password. Request a fresh reset link and try again."
      );
    } finally {
      setSubmitting(false);
    }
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
      if (data.session) await supabase.auth.signOut();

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
    if (!supabase) return;

    const completed = task.completed_at ? null : new Date().toISOString();
    const { error } = await supabase
      .from("tasks")
      .update({ completed_at: completed })
      .eq("id", task.id);

    if (!error) {
      setTasks(current =>
        current.map(item =>
          item.id === task.id ? { ...item, completed_at: completed } : item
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

    const tags = Array.isArray(asset.tags) ? asset.tags : [asset.tags || ""];
    return [asset.name || "", asset.type || "", ...tags]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  if (loading) {
    return <div className="loading">Loading Equipo...</div>;
  }

  if (recoveryMode) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">ACCOUNT SECURITY</p>
          <h1>Choose a new password.</h1>
          <p className="muted">
            Set a new password for your Equipo account. Use at least 8 characters.
          </p>

          <form onSubmit={updateRecoveredPassword}>
            <label>New password</label>
            <input
              type="password"
              value={recoveryPassword}
              onChange={e => setRecoveryPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              minLength={8}
              required
            />

            <label>Confirm new password</label>
            <input
              type="password"
              value={recoveryConfirmPassword}
              onChange={e => setRecoveryConfirmPassword(e.target.value)}
              placeholder="Enter the new password again"
              autoComplete="new-password"
              minLength={8}
              required
            />

            {error && <p className="error">{error}</p>}

            <button className="primary-button" type="submit" disabled={submitting}>
              {submitting ? "Updating..." : "Update password"}
              <ChevronRight size={18} />
            </button>
          </form>
        </div>
      </main>
    );
  }

  if (!session && showWelcome) {
    return (
      <WelcomeScreen
        onGetStarted={() => {
          setAuthMode("signup");
          setShowWelcome(false);
        }}
        onSignIn={() => {
          setAuthMode("signin");
          setShowWelcome(false);
        }}
      />
    );
  }

  if (!session) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">YOUR TEAM. ONE PURPOSE.</p>

          {forgotPasswordMode ? (
            <>
              <h1>Reset your password.</h1>
              <p className="muted">
                Enter the email address linked to your Equipo account. We'll send you a secure reset link.
              </p>

              <form onSubmit={requestPasswordReset}>
                <label>Email address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />

                {error && <p className="error">{error}</p>}
                {success && <p className="success-message">{success}</p>}

                <button className="primary-button" type="submit" disabled={submitting}>
                  {submitting ? "Sending..." : "Send reset link"}
                  <ChevronRight size={18} />
                </button>
              </form>

              <button
                className="auth-switch"
                type="button"
                onClick={() => {
                  setForgotPasswordMode(false);
                  setError("");
                  setSuccess("");
                }}
              >
                Back to sign in
              </button>
            </>
          ) : (
            <>
              <h1>{authMode === "signin" ? "Welcome back." : "Join your team."}</h1>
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
                      {!sections.length && <option value="">Loading sections...</option>}
                      {sections.map(section => (
                        <option key={section.id} value={section.id}>{section.name}</option>
                      ))}
                    </select>

                    <label>Position</label>
                    <select value={position} onChange={e => setPosition(e.target.value)}>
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
                  placeholder={authMode === "signup" ? "At least 8 characters" : "Your password"}
                  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                  minLength={authMode === "signup" ? 8 : 1}
                  required
                />

                {error && <p className="error">{error}</p>}
                {success && <p className="success-message">{success}</p>}

                <button
                  className="primary-button"
                  type="submit"
                  disabled={submitting || (authMode === "signup" && !sections.length)}
                >
                  {submitting
                    ? "Please wait..."
                    : authMode === "signin" ? "Sign in" : "Create account"}
                  <ChevronRight size={18} />
                </button>
              </form>

              {authMode === "signin" && (
                <button
                  className="auth-switch"
                  type="button"
                  onClick={() => {
                    setForgotPasswordMode(true);
                    setError("");
                    setSuccess("");
                  }}
                >
                  Forgot your password?
                </button>
              )}

              <button
                className="auth-switch"
                type="button"
                onClick={() => {
                  setAuthMode(current => current === "signin" ? "signup" : "signin");
                  setError("");
                  setSuccess("");
                }}
              >
                {authMode === "signin"
                  ? "New to Equipo? Create an account"
                  : "Already registered? Sign in"}
              </button>

              <p className="muted small">
                New registrations require administrator approval before team access.
              </p>

              <button className="welcome-signin" type="button" onClick={() => setShowWelcome(true)}>
                Back to welcome screen
              </button>
            </>
          )}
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
            Your account is not yet approved for team access. Please contact your team administrator.
          </p>
          <button className="secondary-button" onClick={signOut}>Sign out</button>
        </div>
      </main>
    );
  }

    return (
    <div className="app-shell">
      <header className="topbar">
        <Brand />
        <button className="icon-button" aria-label="Sign out" onClick={signOut}>
          <LogOut size={19} />
        </button>
      </header>

      <main className="content">
        {tab === "Service" && <ServicePlans profile={profile} />}
        {tab === "Home" && (
          <div className="minimal-page">
            <section className="minimal-greeting">
              <p className="eyebrow">PAG KOTIDO CITY CHURCH</p>
              <h1>Hello, {profile.full_name?.split(" ")[0] || "there"}.</h1>
            </section>

            <section className="minimal-hero">
              <div className="minimal-hero-top">
                <span className="eyebrow">NEXT SERVICE</span>
                <span className="minimal-status">UPCOMING</span>
              </div>
              <h2>Ready to serve.</h2>
              <p>Your next assignment starts here.</p>
              <button onClick={() => setTab("Schedule")}>
                View schedule <ChevronRight size={17} />
              </button>
            </section>

            <section className="minimal-section">
              <div className="minimal-section-heading">
                <h2>My tasks</h2>
                <span>{tasks.length}</span>
              </div>

              <div className="task-list">
                {tasks.length ? tasks.map(task => (
                  <button className="task-row" key={task.id} onClick={() => toggleTask(task)}>
                    <CheckCircle2 size={20} className={task.completed_at ? "done" : ""} />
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
                )) : (
                  <EmptyContent icon={CheckCircle2} text="No tasks yet." />
                )}
              </div>
            </section>

            <button className="minimal-quick-link" onClick={() => setTab("Team")}>
              <span className="minimal-quick-icon"><Users size={19} /></span>
              <span>My team</span>
              <ChevronRight size={18} />
            </button>
          </div>
        )}

              {tab === "Schedule" && <Schedule profile={profile} />}
        {tab === "Tasks" && <Tasks profile={profile} />}

        {tab === "Team" && (
          <div className="minimal-page">
            <section className="minimal-greeting">
              <p className="eyebrow">PLAN AHEAD</p>
              <h1>Schedule</h1>
            </section>

            <section className="minimal-section">
              <div className="minimal-section-heading">
                <h2>Upcoming</h2>
                <span>{scheduleSlots.length}</span>
              </div>

              {scheduleSlots.length ? (
                <div className="task-list">
                  {scheduleSlots.map(slot => (
                    <article className="task-row" key={slot.id}>
                      <CalendarDays size={20} />
                      <span>
                        {slot.role || "Service assignment"}
                        <small>
                          {slot.starts_at
                            ? new Date(slot.starts_at).toLocaleString([], {
                                dateStyle: "medium",
                                timeStyle: "short"
                              })
                            : "Date to be confirmed"}
                        </small>
                      </span>
                      <Clock3 size={17} />
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyContent icon={CalendarDays} text="No upcoming assignments." />
              )}
            </section>
          </div>
        )}

        {tab === "Team" && (
          <div className="minimal-page">
            <section className="minimal-greeting">
              <p className="eyebrow">PEOPLE & PURPOSE</p>
              <h1>Team</h1>
            </section>

            <section className="minimal-section">
              <div className="minimal-section-heading">
                <h2>Members</h2>
                <span>{teamMembers.length}</span>
              </div>

              {teamMembers.length ? (
                <div className="task-list">
                  {teamMembers.map(member => (
                    <article className="task-row" key={member.id}>
                      <Users size={20} />
                      <span>
                        {member.full_name}
                        <small>
                          {member.app_role === "admin" ? "Administrator"
                            : member.app_role === "leader" ? "Team leader"
                            : "Team member"}
                        </small>
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyContent icon={Users} text="No team members to display." />
              )}
            </section>
          </div>
        )}

        {tab === "Library" && (
          <div className="minimal-page">
            <section className="minimal-greeting">
              <p className="eyebrow">TEAM RESOURCES</p>
              <h1>Library</h1>
            </section>

            <div className="library-search">
              <Search size={18} />
              <input
                type="search"
                value={librarySearch}
                onChange={e => setLibrarySearch(e.target.value)}
                placeholder="Search resources"
                aria-label="Search library"
              />
            </div>

            <section className="minimal-section">
              <div className="minimal-section-heading">
                <h2>Shared files</h2>
                <span>{filteredAssets.length}</span>
              </div>

              {filteredAssets.length ? (
                <div className="task-list">
                  {filteredAssets.map(asset => (
                    <article className="task-row" key={asset.id}>
                      <FileText size={20} />
                      <span>
                        {asset.name}
                        <small>
                          {asset.type || "Shared file"}
                          {asset.size_bytes
                            ? ` · ${(asset.size_bytes / 1024 / 1024).toFixed(1)} MB`
                            : ""}
                        </small>
                      </span>
                      <ChevronRight size={17} />
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyContent
                  icon={Library}
                  text={librarySearch ? "No matching resources." : "No shared files yet."}
                />
              )}
            </section>
          </div>
        )}

        {tab === "Admin" && profile.role === "admin" && (
          <AdminDashboard session={session} />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {[
          { name: "Home", icon: Home },
          { name: "Schedule", icon: CalendarDays },
      { name: "Tasks", icon: CheckCircle2 },
      { name: "Service", icon: ClipboardList },
          { name: "Team", icon: Users },
          { name: "Library", icon: Library },
          ...(profile.role === "admin" ? [{ name: "Admin", icon: ShieldCheck }] : [])
        ].map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.name}
              className={`nav-item ${tab === item.name ? "active" : ""}`}
              onClick={() => setTab(item.name)}
              type="button"
            >
              <Icon size={20} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
