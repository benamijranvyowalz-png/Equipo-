
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Home, CalendarDays, Users, Library, Bell,
  ChevronRight, CheckCircle2, Clock3, Music2,
  Menu, LogOut, Search, Plus, Sparkles
  import {
  FileText,
  Users,
  ChevronRight
} from "lucide-react";
import { supabase } from "./lib/supabase";
import "./styles.css";

function App() {
  
  useEffect(() => {
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js")
        .catch(error => {
          console.error("Equipo service worker registration failed:", error);
        });
    }
  }, []);
  
  const [tab, setTab] = useState("Home");
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [scheduleSlots, setScheduleSlots] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [assets, setAssets] = useState([]);
  const [librarySearch, setLibrarySearch] = useState("");
  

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
    if (!session || !supabase) {
      setProfile(null);
      return;
    }

    async function loadProfile() {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, role, status")
        .eq("id", session.user.id)
        .single();

      setProfile(data);

      if (data?.status === "active") {
        const { data: memberData, error: memberError } = await supabase
  .from("team_directory_entries")
  .select("id, full_name, app_role")
  .order("full_name", { ascending: true });

if (!memberError) {
  setTeamMembers(memberData || []);
}
        const { data: assetData, error: assetError } = await supabase
  .from("assets")
  .select("id, name, type, size_bytes, tags, created_at")
  .is("deleted_at", null)
  .order("created_at", { ascending: false })
  .limit(50);

if (!assetError) {
  setAssets(assetData || []);
}
        const { data: taskData } = await supabase
          .from("tasks")
          .select("id, title, due_at, completed_at")
          .order("due_at", { ascending: true })
          .limit(10);

        setTasks(taskData || []);
        const { data: slotData, error: slotError } = await supabase
  .from("schedule_slots")
  .select("id, starts_at, ends_at, role, venue")
  .order("starts_at", { ascending: true })
  .limit(20);

if (!slotError) {
  setScheduleSlots(slotData || []);
}
      }
    }

    loadProfile();
  }, [session]);

  async function signIn(event) {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError("Supabase credentials have not been configured.");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) setError(error.message);
  }

  async function toggleTask(task) {
    const completed = task.completed_at ? null : new Date().toISOString();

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

  if (loading) {
    return <div className="loading">Loading Equipo...</div>;
  }

  if (!session) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">YOUR TEAM. ONE PURPOSE.</p>
          <h1>Welcome back.</h1>
          <p className="muted">Sign in to continue to your team workspace.</p>

          <form onSubmit={signIn}>
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Your password"
              required
            />

            {error && <p className="error">{error}</p>}
            <button className="primary-button" type="submit">
              Sign in <ChevronRight size={18} />
            </button>
          </form>
          <p className="muted small">Access is available to approved team members.</p>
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
              <h1>Good day, {profile.full_name?.split(" ")[0] || "there"}.</h1>
              <p className="muted">Let's make every moment count.</p>
            </section>

            <section className="hero-card">
              <div className="hero-glow" />
              <div className="hero-top">
                <span className="eyebrow">YOUR NEXT SERVICE</span>
                <span className="live-dot">UPCOMING</span>
              </div>
              <h2>Your next assignment<br />starts here.</h2>
              <p className="muted">Your upcoming service details will appear here.</p>
              <div className="hero-footer">
                <span><CalendarDays size={16} /> Schedule</span>
                <ChevronRight size={18} />
              </div>
            </section>

            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR WORKSPACE</p>
                <h2>This week</h2>
              </div>
              <span className="muted small">{tasks.length} tasks</span>
            </div>

            <section className="task-list">
              {tasks.length ? tasks.map(task => (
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
                    <small>{task.due_at
                      ? new Date(task.due_at).toLocaleDateString()
                      : "No due date"}
                    </small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              )) : (
                <div className="empty-state">
                  <CheckCircle2 size={24} />
                  <p>No tasks to show yet.</p>
                  <small>Your assigned tasks will appear here.</small>
                </div>
              )}
            </section>

            <section className="quick-card">
              <div className="quick-icon"><Sparkles size={20} /></div>
              <div>
                <strong>Stay connected</strong>
                <p className="muted small">Keep your schedule and team updates close.</p>
              </div>
              <ChevronRight size={18} />
            </section>
          </>
        )}

        {tab === "Schedule" && (
          <PageHeading
            eyebrow="PLAN AHEAD"
            title="Your schedule"
            description="Services, assignments and commitments."
          >
            <EmptyContent icon={CalendarDays} text="Your upcoming assignments will appear here." />
          </PageHeading>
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

    {teamMembers.length > 0 ? (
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

    {scheduleSlots.length > 0 ? (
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
        
          <PageHeading
            eyebrow="TEAM RESOURCES"
            title="Library"
            description="Find the files and resources your team needs."
          >
            <EmptyContent icon={Library} text="Your shared resources will appear here." />
          </PageHeading>
        )}
      </main>

      <nav className="bottom-nav">
        {[
          { name: "Home", icon: Home },
          { name: "Schedule", icon: CalendarDays },
          { name: "Team", icon: Users },
          { name: "Library", icon: Library }
        ].map(item => (
          <button
            key={item.name}
            className={tab === item.name ? "nav-item active" : "nav-item"}
            onClick={() => setTab(item.name)}
          >
            <item.icon size={21} />
            <span>{item.name}</span>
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
        <span /><span /><span />
      </div>
      <span>equipo</span>
    </div>
  );
}

function PageHeading({ eyebrow, title, description, children }) {
  return (
    <>
      <section className="welcome">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="muted">{description}</p>
      </section>
      {children}
    </>
  );
}

function EmptyContent({ icon: Icon, text }) {
  return (
    <div className="empty-state page-empty">
      <Icon size={28} />
      <p>{text}</p>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode><App /></React.StrictMode>
);
      
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Home, CalendarDays, Users, Library, Bell,
  ChevronRight, CheckCircle2, Clock3, Music2,
  Menu, LogOut, Search, Plus, Sparkles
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
  const [tasks, setTasks] = useState([]);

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
    if (!session || !supabase) {
      setProfile(null);
      return;
    }

    async function loadProfile() {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, role, status")
        .eq("id", session.user.id)
        .single();

      setProfile(data);

      if (data?.status === "active") {
        const { data: taskData } = await supabase
          .from("tasks")
          .select("id, title, due_at, completed_at")
          .order("due_at", { ascending: true })
          .limit(10);

        setTasks(taskData || []);
      }
    }

    loadProfile();
  }, [session]);

  async function signIn(event) {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError("Supabase credentials have not been configured.");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) setError(error.message);
  }

  async function toggleTask(task) {
    const completed = task.completed_at ? null : new Date().toISOString();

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

  if (loading) {
    return <div className="loading">Loading Equipo...</div>;
  }

  if (!session) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">YOUR TEAM. ONE PURPOSE.</p>
          <h1>Welcome back.</h1>
          <p className="muted">Sign in to continue to your team workspace.</p>

          <form onSubmit={signIn}>
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Your password"
              required
            />

            {error && <p className="error">{error}</p>}
            <button className="primary-button" type="submit">
              Sign in <ChevronRight size={18} />
            </button>
          </form>
          <p className="muted small">Access is available to approved team members.</p>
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
              <h1>Good day, {profile.full_name?.split(" ")[0] || "there"}.</h1>
              <p className="muted">Let's make every moment count.</p>
            </section>

            <section className="hero-card">
              <div className="hero-glow" />
              <div className="hero-top">
                <span className="eyebrow">YOUR NEXT SERVICE</span>
                <span className="live-dot">UPCOMING</span>
              </div>
              <h2>Your next assignment<br />starts here.</h2>
              <p className="muted">Your upcoming service details will appear here.</p>
              <div className="hero-footer">
                <span><CalendarDays size={16} /> Schedule</span>
                <ChevronRight size={18} />
              </div>
            </section>

            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR WORKSPACE</p>
                <h2>This week</h2>
              </div>
              <span className="muted small">{tasks.length} tasks</span>
            </div>

            <section className="task-list">
              {tasks.length ? tasks.map(task => (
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
                    <small>{task.due_at
                      ? new Date(task.due_at).toLocaleDateString()
                      : "No due date"}
                    </small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              )) : (
                <div className="empty-state">
                  <CheckCircle2 size={24} />
                  <p>No tasks to show yet.</p>
                  <small>Your assigned tasks will appear here.</small>
                </div>
              )}
            </section>

            <section className="quick-card">
              <div className="quick-icon"><Sparkles size={20} /></div>
              <div>
                <strong>Stay connected</strong>
                <p className="muted small">Keep your schedule and team updates close.</p>
              </div>
              <ChevronRight size={18} />
            </section>
          </>
        )}

        {tab === "Schedule" && (
          <PageHeading
            eyebrow="PLAN AHEAD"
            title="Your schedule"
            description="Services, assignments and commitments."
          >
            <EmptyContent icon={CalendarDays} text="Your upcoming assignments will appear here." />
          </PageHeading>
        )}

        {tab === "Team" && (
          <PageHeading
            eyebrow="PEOPLE & PURPOSE"
            title="Your team"
            description="Stay connected with the people you serve alongside."
          >
            <EmptyContent icon={Users} text="Your team directory will appear here." />
          </PageHeading>
        )}

        {tab === "Library" && (
          <PageHeading
            eyebrow="TEAM RESOURCES"
            title="Library"
            description="Find the files and resources your team needs."
          >
            <EmptyContent icon={Library} text="Your shared resources will appear here." />
          </PageHeading>
        )}
      </main>

      <nav className="bottom-nav">
        {[
          { name: "Home", icon: Home },
          { name: "Schedule", icon: CalendarDays },
          { name: "Team", icon: Users },
          { name: "Library", icon: Library }
        ].map(item => (
          <button
            key={item.name}
            className={tab === item.name ? "nav-item active" : "nav-item"}
            onClick={() => setTab(item.name)}
          >
            <item.icon size={21} />
            <span>{item.name}</span>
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
        <span /><span /><span />
      </div>
      <span>equipo</span>
    </div>
  );
}

function PageHeading({ eyebrow, title, description, children }) {
  return (
    <>
      <section className="welcome">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="muted">{description}</p>
      </section>
      {children}
    </>
  );
}

function EmptyContent({ icon: Icon, text }) {
  return (
    <div className="empty-state page-empty">
      <Icon size={28} />
      <p>{text}</p>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode><App /></React.StrictMode>
);
