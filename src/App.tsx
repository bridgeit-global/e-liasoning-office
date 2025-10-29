import React, { useEffect, useMemo, useRef, useState } from "react";

const LS_KEY = "mla_eoffice_rbac_dms_v4";
const MODULES = ["dashboard","inward","outward","projects","minutes","circulation","calendar","admin","settings"] as const;
type ModuleId = typeof MODULES[number];
type Perm = { read: boolean; write: boolean; del: boolean };
type RolePerms = Record<ModuleId, Perm>;
const R: Perm = { read: true, write: false, del: false };
const RW: Perm = { read: true, write: true, del: false };
const RWD: Perm = { read: true, write: true, del: true };
const uid = (p = "id") => `${p}_${Math.random().toString(36).slice(2, 10)}`;
const iso = (d: Date | string) => new Date(d).toISOString().slice(0, 10);
const fmtDate = (d?: string) => { if (!d) return ""; const x = new Date(d); return Number.isNaN(+x) ? (d as string) : x.toLocaleDateString(); };
const escapeHTML = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function rolePreset(role: string): RolePerms {
  switch (role) {
    case "Admin":
      // Full access to all modules including admin functions
      return Object.fromEntries(MODULES.map((m) => [m, { ...RWD }])) as RolePerms;
    case "MLA":
      // MLA has full access to most modules, read-only for admin
      return { 
        dashboard: R, 
        inward: RWD, 
        outward: RWD, 
        projects: RW, 
        minutes: RW, 
        circulation: RW, 
        calendar: RWD, 
        admin: R, 
        settings: R 
      } as RolePerms;
    case "PA":
      // Personal Assistant has similar access to MLA but more limited project management
      return { 
        dashboard: R, 
        inward: RWD, 
        outward: RWD, 
        projects: R, 
        minutes: RW, 
        circulation: RW, 
        calendar: RWD, 
        admin: R, 
        settings: R 
      } as RolePerms;
    case "Clerk":
      // Clerk has basic access to core functions, limited project and admin access
      return { 
        dashboard: R, 
        inward: RW, 
        outward: RW, 
        projects: R, 
        minutes: R, 
        circulation: RW, 
        calendar: RW, 
        admin: R, 
        settings: R 
      } as RolePerms;
    case "Viewer":
      // Read-only access for external users or observers
      return Object.fromEntries(MODULES.map((m) => [m, { ...R }])) as RolePerms;
    default:
      // Default to read-only access
      return Object.fromEntries(MODULES.map((m) => [m, { ...R }])) as RolePerms;
  }
}

function defaultDB() {
  return {
    users: [
      { id: "u1", name: "Sana Malik (MLA)", role: "MLA", username: "mla", password: "mla", perms: rolePreset("MLA") },
      { id: "u2", name: "Personal Assistant", role: "PA", username: "pa", password: "pa", perms: rolePreset("PA") },
      { id: "u3", name: "Clerk", role: "Clerk", username: "clerk", password: "clerk", perms: rolePreset("Clerk") },
      { id: "u4", name: "Administrator", role: "Admin", username: "admin", password: "admin", perms: rolePreset("Admin") },
      { id: "u5", name: "External Viewer", role: "Viewer", username: "viewer", password: "viewer", perms: rolePreset("Viewer") },
    ],
    session: { userId: "u4" as string },
    inward: [] as any[],
    outward: [] as any[],
    projects: [] as any[],
    minutes: [] as any[],
    circulations: [] as any[],
    events: [
      { id: uid("evt"), title: "Constituency visit", date: iso(new Date()), startTime: "10:00", endTime: "12:00", venue: "Ward 7", department: "Field" },
    ],
    ui: { theme: "dark" as "dark" | "light" },
  };
}
function loadDB() { try { const raw = localStorage.getItem(LS_KEY); if (!raw) return defaultDB(); const parsed = JSON.parse(raw); return { ...defaultDB(), ...parsed }; } catch { return defaultDB(); } }
function saveDB(db: any) { localStorage.setItem(LS_KEY, JSON.stringify(db)); }

function currentUser(db: any) { return db.users.find((u: any) => u.id === db.session?.userId) || db.users[0]; }
function can(user: any, moduleId: ModuleId, action: keyof Perm) { 
  if (!user || !user.perms) return false;
  return Boolean(user.perms[moduleId]?.[action]); 
}

function Guard({ allow, children }: any) { 
  return allow ? children : null; 
}

function PermissionButton({ user, moduleId, action, children, className, onClick, ...props }: any) {
  const hasPermission = can(user, moduleId, action);
  return (
    <button 
      {...props}
      disabled={!hasPermission}
      onClick={hasPermission ? onClick : undefined}
      className={`${className} ${!hasPermission ? 'opacity-50 cursor-not-allowed' : ''}`}
      title={!hasPermission ? `No ${action} permission for ${moduleId}` : ''}
    >
      {children}
    </button>
  );
}

function bytes(n: number) { if (!n && n !== 0) return ""; const u = ["B","KB","MB","GB"]; let i=0; let x=n; while(x>1024 && i<u.length-1){x/=1024;i++} return `${x.toFixed(1)} ${u[i]}`; }
async function fileToDataURL(file: File): Promise<string> { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); }); }
function AttachmentUploader({ value, onChange }: { value: any[]; onChange: (files: any[]) => void }) {
  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const list: any[] = [];
    for (const f of Array.from(files)) {
      const dataUrl = await fileToDataURL(f);
      list.push({ id: uid("file"), name: f.name, size: f.size, type: f.type, dataUrl, uploadedAt: new Date().toISOString() });
    }
    onChange([...(value || []), ...list]);
  };
  return (
    <div className="text-sm">
      <input type="file" multiple onChange={(e) => onFiles(e.target.files)} className="mb-2" />
      {(value || []).length === 0 && <div className="opacity-70">No files attached</div>}
      <div className="space-y-1">
        {(value || []).map((f) => (
          <div key={f.id} className="flex items-center justify-between rounded-xl border border-slate-800/50 px-3 py-2">
            <div className="truncate">
              <div className="font-medium truncate">{f.name}</div>
              <div className="text-xs opacity-70">{bytes(f.size)} • {f.type || ""}</div>
            </div>
            <div className="flex items-center gap-2">
              <a href={f.dataUrl} download={f.name} className="px-2 py-1 rounded-lg bg-slate-700 text-xs">Download</a>
              <a href={f.dataUrl} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-slate-700 text-xs">View</a>
              <button onClick={() => onChange((value || []).filter((x) => x.id !== f.id))} className="px-2 py-1 rounded-lg bg-rose-600 text-xs">Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function openHTMLInNewTab(html: string, fallbackName = "document.html") {
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank");
  if (!w) {
    const a = document.createElement("a");
    a.href = url;
    a.download = fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

function printRecord(title: string, body: string) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${escapeHTML(title)}</title><style>@page{margin:24mm 18mm}body{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto;margin:0;padding:16px;color:#0f172a}.h{font-weight:700;font-size:18px;margin-bottom:8px}.r{margin-bottom:6px}.k{width:160px;display:inline-block;color:#334155}.v{font-weight:600}.box{border:1px solid #cbd5e1;border-radius:8px;padding:12px}</style></head><body><div class="h">${escapeHTML(title)}</div>${body}</body></html>`;
  openHTMLInNewTab(html, `${title.replace(/\s+/g, "_")}.html`);
}

function buildKV(obj: Record<string,string | undefined>) {
  return Object.entries(obj).map(([k,v])=>`<div class="r"><span class="k">${escapeHTML(k)}</span><span class="v">${escapeHTML(v||"")}</span></div>`).join("");
}

function buildRecordHTML(_type: string, it: any) {
  const kv = buildKV(it);
  return `<div class="box">${kv}</div>`;
}

export default function App() {
  const [db, setDb] = useState(loadDB());
  useEffect(() => saveDB(db), [db]);
  useEffect(() => { try { runSelfTests(db); } catch (e) { console.error(e); } }, [db]);
  const user = currentUser(db);
  const [route, setRoute] = useState<ModuleId>("dashboard");
  const [query, setQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className={"min-h-screen " + (db.ui.theme === "dark" ? "bg-slate-900 text-slate-100" : "bg-white text-slate-900") }>
      <TopBar user={user} query={query} setQuery={setQuery} theme={db.ui.theme} setTheme={(t: any) => setDb((p: any) => ({ ...p, ui: { ...p.ui, theme: t } }))} onMenuClick={() => setSidebarOpen(true)} />
      <div className="flex">
        <SideNav route={route} setRoute={setRoute} user={user} sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
        <main className="flex-1 p-2 sm:p-4 lg:p-6">
          {route === "dashboard" && <Dashboard db={db} query={query} setRoute={setRoute} user={user} />}
          <Guard allow={can(user, "inward", "read")}>{route === "inward" && <InwardModule db={db} setDb={setDb} user={user} />}</Guard>
          <Guard allow={can(user, "outward", "read")}>{route === "outward" && <OutwardModule db={db} setDb={setDb} user={user} />}</Guard>
          <Guard allow={can(user, "projects", "read")}>{route === "projects" && <ProjectsModule db={db} setDb={setDb} user={user} />}</Guard>
          <Guard allow={can(user, "minutes", "read")}>{route === "minutes" && <MinutesModule db={db} setDb={setDb} user={user} />}</Guard>
          <Guard allow={can(user, "circulation", "read")}>{route === "circulation" && <CirculationModule db={db} setDb={setDb} user={user} />}</Guard>
          <Guard allow={can(user, "calendar", "read")}>{route === "calendar" && <CalendarModule db={db} setDb={setDb} user={user} />}</Guard>
          <Guard allow={can(user, "admin", "read")}>{route === "admin" && <AdminModule db={db} setDb={setDb} user={user} />}</Guard>
          <Guard allow={can(user, "settings", "read")}>{route === "settings" && <Settings db={db} setDb={setDb} user={user} />}</Guard>
        </main>
      </div>
    </div>
  );
}

function TopBar({ user, query, setQuery, theme, setTheme, onMenuClick }: any) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/50 backdrop-blur supports-[backdrop-filter]:bg-slate-900/80 bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-7xl px-2 sm:px-4 py-2 sm:py-3 flex items-center gap-2 sm:gap-3">
        {/* Mobile menu button */}
        <button 
          onClick={onMenuClick} 
          className="md:hidden p-2 rounded-lg bg-slate-800 hover:bg-slate-700"
          aria-label="Open menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        
        <div className="font-semibold tracking-wide text-sm sm:text-base">MLA e‑Office</div>
        <span className="opacity-60 hidden sm:inline">•</span>
        <div className="text-xs sm:text-sm opacity-80 hidden lg:block">Inward / Outward / Projects / Minutes / Circulation / Calendar / Admin</div>
        
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <input 
            value={query} 
            onChange={(e) => setQuery(e.target.value)} 
            placeholder="Search…" 
            className="rounded-xl bg-slate-800 px-2 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm w-20 sm:w-auto min-w-0" 
          />
          <button 
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")} 
            className="rounded-xl bg-slate-800 px-2 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? "☀️" : "🌙"}
            <span className="hidden sm:inline ml-1">{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
          <div className="text-xs sm:text-sm hidden sm:block">
            <span className="font-medium">{user.name}</span>
            <span className="ml-1 px-2 py-0.5 rounded-full bg-slate-700 text-xs">
              {user.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

function SideNav({ route, setRoute, user, sidebarOpen, setSidebarOpen }: any) {
  const items = [
    { id: "dashboard", label: "Dashboard" },
    { id: "inward", label: "Inward" },
    { id: "outward", label: "Outward" },
    { id: "projects", label: "Projects" },
    { id: "minutes", label: "Minutes" },
    { id: "circulation", label: "Circulation" },
    { id: "calendar", label: "Calendar" },
    { id: "admin", label: "Admin" },
    { id: "settings", label: "Settings" },
  ].filter((x) => can(user, x.id as ModuleId, "read"));

  const handleItemClick = (itemId: string) => {
    setRoute(itemId);
    setSidebarOpen(false); // Close mobile sidebar when item is selected
  };

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-50 bg-black/50 md:hidden" 
          onClick={() => setSidebarOpen(false)}
        />
      )}
      
      {/* Desktop sidebar */}
      <aside className="w-56 border-r border-slate-800/50 p-3 hidden md:block">
        <nav className="space-y-1">
          {items.map((it: any) => (
            <button 
              key={it.id} 
              onClick={() => handleItemClick(it.id)} 
              className={"w-full text-left px-3 py-2 rounded-xl text-sm " + (route === it.id ? "bg-emerald-600 text-white" : "hover:bg-slate-800/60")}
            >
              {it.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Mobile sidebar */}
      <aside className={`fixed top-0 left-0 z-50 h-full w-64 bg-slate-900 border-r border-slate-800/50 transform transition-transform duration-300 ease-in-out md:hidden ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="font-semibold text-lg">MLA e‑Office</div>
            <button 
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700"
              aria-label="Close menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="mb-4 p-2 rounded-lg bg-slate-800/50">
            <div className="text-sm font-medium">{user.name}</div>
            <div className="text-xs opacity-70">Role: {user.role}</div>
          </div>
          <nav className="space-y-1">
            {items.map((it: any) => (
              <button 
                key={it.id} 
                onClick={() => handleItemClick(it.id)} 
                className={"w-full text-left px-3 py-3 rounded-xl text-sm " + (route === it.id ? "bg-emerald-600 text-white" : "hover:bg-slate-800/60")}
              >
                {it.label}
              </button>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
}

function HeaderBar({ title, actions }: any) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
      <h2 className="text-lg sm:text-xl font-semibold">{title}</h2>
      <div className="flex items-center gap-2">{actions}</div>
    </div>
  );
}
function Card({ children }: any) { 
  return (
    <div className="rounded-2xl border border-slate-800/50 p-3 sm:p-4 bg-slate-900/40">
      {children}
    </div>
  ); 
}
function Text({ label, value, onChange, placeholder, required }: any) {
  return (
    <label className="text-sm block">
      <div className="mb-1 opacity-80">{label}{required && <span className="text-rose-500"> *</span>}</div>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || ""} className="w-full rounded-xl bg-slate-800 px-3 py-2" />
    </label>
  );
}
function Textarea({ label, value, onChange, required }: any) {
  return (
    <label className="text-sm block">
      <div className="mb-1 opacity-80">{label}{required && <span className="text-rose-500"> *</span>}</div>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl bg-slate-800 px-3 py-2 min-h-[96px]"></textarea>
    </label>
  );
}
function Select({ label, value, onChange, options, required }: any) {
  return (
    <label className="text-sm block">
      <div className="mb-1 opacity-80">{label}{required && <span className="text-rose-500"> *</span>}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl bg-slate-800 px-3 py-2">
        {options.map((o: string) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
function DateInput({ label, value, onChange, required }: any) {
  return (
    <label className="text-sm block">
      <div className="mb-1 opacity-80">{label}{required && <span className="text-rose-500"> *</span>}</div>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl bg-slate-800 px-3 py-2" />
    </label>
  );
}
function ProjectPicker({ db, value, onChange, required }: any) {
  return (
    <label className="text-sm block">
      <div className="mb-1 opacity-80">Linked Project{required && <span className="text-rose-500"> *</span>}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl bg-slate-800 px-3 py-2">
        <option value="">— None —</option>
        {db.projects.map((p: any) => (
          <option key={p.id} value={p.id}>{p.projectName}</option>
        ))}
      </select>
    </label>
  );
}

function Dashboard({ db, query, setRoute, user }: any) {
  const stats = useMemo(() => ({ inward: db.inward.length, outward: db.outward.length, dueSoon: db.inward.filter((x: any) => x.dueDate && new Date(x.dueDate) <= new Date(Date.now() + 3 * 86400000)).length, projects: db.projects.length }), [db]);
  const results = useMemo(() => {
    if (!query) return [] as any[];
    const q = query.toLowerCase();
    const pack = [
      ...db.inward.map((x: any) => ({ ...x, _type: "Inward" })),
      ...db.outward.map((x: any) => ({ ...x, _type: "Outward" })),
      ...db.projects.map((x: any) => ({ ...x, _type: "Project" })),
      ...db.minutes.map((x: any) => ({ ...x, _type: "Minutes" })),
      ...db.circulations.map((x: any) => ({ ...x, _type: "Circulation" })),
      ...db.events.map((x: any) => ({ ...x, _type: "Event" })),
    ];
    return pack.filter((x: any) => JSON.stringify(x).toLowerCase().includes(q)).slice(0, 25);
  }, [db, query]);
  
  const accessibleModules = useMemo(() => {
    return MODULES.filter(module => can(user, module, "read"));
  }, [user]);
  
  return (
    <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <StatCard title="Inward" value={stats.inward} onClick={() => setRoute("inward")} />
        <StatCard title="Outward" value={stats.outward} onClick={() => setRoute("outward")} />
        <StatCard title="Due Soon" value={stats.dueSoon} onClick={() => setRoute("inward")} />
        <StatCard title="Projects" value={stats.projects} onClick={() => setRoute("projects")} />
      </div>
      
      <Card>
        <div className="font-semibold mb-2 text-sm sm:text-base">Accessible Modules</div>
        <div className="text-xs sm:text-sm opacity-70 mb-3">
          You have access to: {accessibleModules.join(", ")}
        </div>
        <div className="flex flex-wrap gap-1">
          {accessibleModules.map((module) => (
            <span key={module} className="px-2 py-1 rounded-lg bg-slate-800 text-xs">
              {module}
            </span>
          ))}
        </div>
      </Card>
      
      <Card>
        <div className="font-semibold mb-2 text-sm sm:text-base">Quick Results</div>
        {results.length === 0 && <div className="opacity-70 text-xs sm:text-sm">Type above to search everything…</div>}
        <div className="divide-y divide-slate-800/50">
          {results.map((r: any, idx: number) => (
            <div key={idx} className="py-2 text-xs sm:text-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{r._type}: {r.subject || r.title || r.projectName || r.minutesNo || r.circNo}</div>
                  <div className="opacity-70 truncate">{r.department || r.to || r.from || r.projectOwner || r.venue || ""}</div>
                </div>
                <div className="opacity-60 text-xs">{fmtDate(r.date) || fmtDate(r.letterDate) || fmtDate(r.meetingDate)}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
function StatCard({ title, value, onClick }: any) { 
  return (
    <button 
      onClick={onClick} 
      className="rounded-2xl border border-slate-800/50 p-3 sm:p-4 bg-slate-900/40 hover:bg-slate-900/60 text-left w-full"
    >
      <div className="text-xs sm:text-sm opacity-80">{title}</div>
      <div className="text-xl sm:text-3xl font-semibold">{value}</div>
    </button>
  ); 
}

function ListTable({ items, columns, onDelete, onView, onEdit, onPrint, docsAccessor }: any) {
  const [q, setQ] = useState("");
  const [docsFor, setDocsFor] = useState<any | null>(null);
  const filtered = useMemo(() => { const s = q.toLowerCase(); return (items || []).filter((it: any) => JSON.stringify(it).toLowerCase().includes(s)); }, [q, items]);
  const docs = (row:any) => (docsAccessor ? docsAccessor(row) : (row.attachments || []));
  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
        <input 
          value={q} 
          onChange={(e) => setQ(e.target.value)} 
          placeholder="Filter…" 
          className="rounded-xl bg-slate-800 px-3 py-1.5 text-sm flex-1" 
        />
        <div className="text-xs opacity-70">{filtered.length} result(s)</div>
      </div>
      <div className="overflow-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead className="text-left opacity-70">
            <tr>
              {columns.map((c: any) => (<th key={c.key} className="py-1 px-1 sm:px-2 whitespace-nowrap">{c.label}</th>))}
              <th className="py-1 px-1 sm:px-2">Docs</th>
              <th className="py-1 px-1 sm:px-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {filtered.map((it: any) => (
              <tr key={it.id}>
                {columns.map((c: any) => (
                  <td key={c.key} className="py-2 px-1 sm:px-2 whitespace-nowrap">
                    {c.render ? c.render(it[c.key], it) : it[c.key] || ""}
                  </td>
                ))}
                <td className="py-2 px-1 sm:px-2">
                  <button 
                    onClick={()=>setDocsFor(it)} 
                    className="px-1 sm:px-2 py-1 rounded-lg bg-slate-700 text-xs"
                  >
                    Docs ({docs(it).length})
                  </button>
                </td>
                <td className="py-2 px-1 sm:px-2">
                  <div className="flex flex-wrap gap-1">
                    {onView && <button onClick={() => onView(it)} className="px-1 sm:px-2 py-1 rounded-lg bg-slate-700 text-xs">View</button>}
                    {onEdit && <button onClick={() => onEdit(it)} className="px-1 sm:px-2 py-1 rounded-lg bg-slate-700 text-xs">Edit</button>}
                    {onPrint && <button onClick={() => onPrint(it)} className="px-1 sm:px-2 py-1 rounded-lg bg-slate-700 text-xs">Print</button>}
                    {onDelete && <button onClick={() => onDelete(it.id)} className="px-1 sm:px-2 py-1 rounded-lg bg-rose-600 text-xs">Del</button>}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (<tr><td colSpan={columns.length + 2} className="py-4 text-center opacity-70">No records</td></tr>)}
          </tbody>
        </table>
      </div>
      {docsFor && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={()=>setDocsFor(null)}></div>
          <div className="absolute inset-2 sm:inset-6 rounded-2xl border border-slate-800/50 bg-slate-900 p-3 sm:p-4 overflow-auto">
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold text-sm sm:text-base">Documents</div>
              <button className="px-3 py-1.5 rounded-lg bg-slate-800 text-sm" onClick={()=>setDocsFor(null)}>Close</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
              {docs(docsFor).length===0 && <div className="opacity-70 text-sm">No files</div>}
              {docs(docsFor).map((f:any)=>(
                <div key={f.id} className="rounded-xl border border-slate-800/50 p-2 sm:p-3">
                  <div className="font-medium text-xs sm:text-sm truncate mb-1">{f.name}</div>
                  <div className="text-xs opacity-70 mb-2">{bytes(f.size)} • {f.type || ""}</div>
                  <div className="flex gap-1 sm:gap-2">
                    <a href={f.dataUrl} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-slate-700 text-xs">View</a>
                    <a href={f.dataUrl} download={f.name} className="px-2 py-1 rounded-lg bg-slate-700 text-xs">Download</a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

function InwardModule({ db, setDb, user }: any) {
  const empty = { id: "", seq: "", subject: "", from: "", department: "", inwardNo: "", date: iso(new Date()), mode: "", priority: "Normal", dueDate: "", toDesk: "", linkedProjectId: "", notes: "", attachments: [] as any[] };
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  function validate() { const f = form; const req = [f.seq,f.subject,f.from,f.department,f.inwardNo,f.date,f.priority,f.dueDate,f.toDesk]; return !req.some((x)=>!String(x||"").trim()); }
  function add() { if (!can(user, "inward", "write")) return; if (!validate()) { setErr("All fields marked * are required"); return; } if (editingId) { setDb((p:any)=>({...p,inward:p.inward.map((x:any)=>x.id===editingId?{...form,id:editingId}:x)})); setEditingId(null); } else { setDb((p:any)=>({...p,inward:[{...form,id:uid("inw")} ,...p.inward]})); } setForm(empty); setErr(""); }
  function remove(id: string) { if (!can(user, "inward", "del")) return; if (!confirm("Delete this inward record?")) return; setDb((p: any) => ({ ...p, inward: p.inward.filter((x: any) => x.id !== id) })); }
  function view(it:any){ const body = buildRecordHTML("Inward", it); printRecord("Inward", body); }
  function edit(it:any){ setForm(it); setEditingId(it.id); }
  function print(it:any){ const body = buildRecordHTML("Inward", it); printRecord("Inward", body); }
  return (
    <section className="mx-auto max-w-7xl space-y-3 sm:space-y-4">
      <HeaderBar title="Inward Registry" actions={<></>} />
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          <Text label="Seq" value={form.seq} onChange={(v: any) => setForm({ ...form, seq: v })} required />
          <Text label="Subject" value={form.subject} onChange={(v: any) => setForm({ ...form, subject: v })} required />
          <Text label="From" value={form.from} onChange={(v: any) => setForm({ ...form, from: v })} required />
          <Text label="Department" value={form.department} onChange={(v: any) => setForm({ ...form, department: v })} required />
          <Text label="Inward No." value={form.inwardNo} onChange={(v: any) => setForm({ ...form, inwardNo: v })} required />
          <DateInput label="Date" value={form.date} onChange={(v: any) => setForm({ ...form, date: v })} required />
          <Select label="Priority" value={form.priority} onChange={(v: any) => setForm({ ...form, priority: v })} options={["Low","Normal","High"]} required />
          <DateInput label="Due Date" value={form.dueDate} onChange={(v: any) => setForm({ ...form, dueDate: v })} required />
          <Text label="To Desk" value={form.toDesk} onChange={(v: any) => setForm({ ...form, toDesk: v })} required />
          <ProjectPicker db={db} value={form.linkedProjectId} onChange={(v: any) => setForm({ ...form, linkedProjectId: v })} required />
          <Textarea label="Notes" value={form.notes} onChange={(v: any) => setForm({ ...form, notes: v })} required />
          <AttachmentUploader value={form.attachments} onChange={(files: any[]) => setForm({ ...form, attachments: files })} />
        </div>
        {err && <div className="text-rose-400 text-sm mt-2">{err}</div>}
        <div className="flex flex-col sm:flex-row gap-2 justify-end mt-3">
          <PermissionButton 
            user={user} 
            moduleId="inward" 
            action="write" 
            onClick={add} 
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm sm:text-base"
          >
            {editingId?"Save Changes":"Add Inward"}
          </PermissionButton>
          {editingId && <button onClick={()=>{setForm(empty);setEditingId(null);}} className="rounded-xl bg-slate-800 px-4 py-2 text-sm sm:text-base">Cancel</button>}
        </div>
      </Card>
      <ListTable
        items={db.inward}
        columns={[{ key: "seq", label: "Seq" },{ key: "subject", label: "Subject" },{ key: "from", label: "From" },{ key: "department", label: "Dept" },{ key: "inwardNo", label: "Inward No" },{ key: "date", label: "Date", render: (v: any) => fmtDate(v) },{ key: "priority", label: "Priority" },{ key: "dueDate", label: "Due", render: (v: any) => fmtDate(v) },{ key: "toDesk", label: "Desk" }]}
        onDelete={can(user,"inward","del")? (id: string)=>remove(id): undefined}
        onView={(it:any)=>view(it)}
        onEdit={(it:any)=>edit(it)}
        onPrint={(it:any)=>print(it)}
      />
    </section>
  );
}

function nextSeq(outward: any[]) { const nums = outward.map((x) => parseInt(String(x.seq||"0"),10)).filter((n)=>!Number.isNaN(n)); const max = nums.length? Math.max(...nums): 0; return String(max+1).padStart(4,"0"); }

function OutwardModule({ db, setDb, user }: any) {
  const [seqAuto, setSeqAuto] = useState(nextSeq(db.outward));
  const empty = { id: "", seq: seqAuto, subject: "", to: "", department: "", outwardNo: "", letterDate: iso(new Date()), category: "सामान्य", priority: "Normal", linkedProjectId: "", notes: "", attachments: [] as any[] };
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  useEffect(()=>{ const n = nextSeq(db.outward); setSeqAuto(n); if(!editingId) setForm((f:any)=>({ ...f, seq: n })); }, [db.outward.length]);
  function validate() { const f=form; const req=[f.seq,f.subject,f.to,f.department,f.outwardNo,f.letterDate,f.category,f.priority]; return !req.some((x)=>!String(x||"").trim()); }
  function add() { if(!can(user,"outward","write")) return; if(!validate()){ setErr("All fields marked * are required"); return;} if(editingId){ setDb((p:any)=>({...p,outward:p.outward.map((x:any)=>x.id===editingId?{...form,id:editingId}:x)})); setEditingId(null); } else { setDb((p:any)=>({...p,outward:[{...form,id:uid("out")} ,...p.outward]})); } setErr(""); const n = nextSeq(db.outward.concat([{seq: form.seq}])); setForm({ ...empty, seq: n, letterDate: iso(new Date()) }); setSeqAuto(n); }
  function remove(id: string) { if(!can(user,"outward","del")) return; if(!confirm("Delete this outward record?")) return; setDb((p:any)=>({...p,outward:p.outward.filter((x:any)=>x.id!==id)})); }
  function view(it:any){ const body = buildRecordHTML("Outward", it); printRecord("Outward", body); }
  function edit(it:any){ setForm(it); setEditingId(it.id); }
  function print(it:any){ const body = buildRecordHTML("Outward", it); printRecord("Outward", body); }
  return (
    <section className="mx-auto max-w-7xl space-y-3 sm:space-y-4">
      <HeaderBar title="Outward Registry" actions={<div className="text-xs sm:text-sm">Next Seq: <span className="font-semibold">{seqAuto}</span></div>} />
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          <Text label="Seq (auto)" value={form.seq} onChange={() => {}} required />
          <Text label="Subject" value={form.subject} onChange={(v: any) => setForm({ ...form, subject: v })} required />
          <Text label="To" value={form.to} onChange={(v: any) => setForm({ ...form, to: v })} required />
          <Text label="Department" value={form.department} onChange={(v: any) => setForm({ ...form, department: v })} required />
          <Text label="Outward No." value={form.outwardNo} onChange={(v: any) => setForm({ ...form, outwardNo: v })} required />
          <DateInput label="Letter Date" value={form.letterDate} onChange={(v: any) => setForm({ ...form, letterDate: v })} required />
          <Select label="Category" value={form.category} onChange={(v: any) => setForm({ ...form, category: v })} options={["व्हीआयपी","विभागीय","सामान्य"]} required />
          <Select label="Priority" value={form.priority} onChange={(v: any) => setForm({ ...form, priority: v })} options={["Low","Normal","High"]} required />
          <ProjectPicker db={db} value={form.linkedProjectId} onChange={(v: any) => setForm({ ...form, linkedProjectId: v })} required />
          <Textarea label="Notes" value={form.notes} onChange={(v: any) => setForm({ ...form, notes: v })} required />
          <AttachmentUploader value={form.attachments} onChange={(files: any[]) => setForm({ ...form, attachments: files })} />
        </div>
        {err && <div className="text-rose-400 text-sm mt-2">{err}</div>}
        <div className="flex flex-col sm:flex-row gap-2 justify-end mt-3">
          <button disabled={!can(user,"outward","write")} onClick={add} className="rounded-xl bg-emerald-600 px-4 py-2 disabled:opacity-60 text-sm sm:text-base">{editingId?"Save Changes":"Add Outward"}</button>
          {editingId && <button onClick={()=>{setForm({ ...empty, seq: seqAuto }); setEditingId(null);}} className="rounded-xl bg-slate-800 px-4 py-2 text-sm sm:text-base">Cancel</button>}
        </div>
      </Card>
      <ListTable
        items={db.outward}
        columns={[{ key: "seq", label: "Seq" },{ key: "subject", label: "Subject" },{ key: "to", label: "To" },{ key: "department", label: "Dept" },{ key: "outwardNo", label: "Outward No" },{ key: "letterDate", label: "Date", render: (v: any) => fmtDate(v) },{ key: "category", label: "Category" },{ key: "priority", label: "Priority" }]}
        onDelete={can(user,"outward","del")?(id:string)=>remove(id):undefined}
        onView={(it:any)=>view(it)}
        onEdit={(it:any)=>edit(it)}
        onPrint={(it:any)=>print(it)}
      />
    </section>
  );
}

function ProjectsModule({ db, setDb, user }: any) {
  const empty = { id: "", projectName: "", projectOwner: "", startDate: iso(new Date()) };
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  function validate(){ const f=form; const req=[f.projectName,f.projectOwner,f.startDate]; return !req.some((x)=>!String(x||"").trim()); }
  function add() { if(!can(user,"projects","write")) return; if(!validate()){ setErr("All fields marked * are required"); return;} if(editingId){ setDb((p:any)=>({...p,projects:p.projects.map((x:any)=>x.id===editingId?{...form,id:editingId}:x)})); setEditingId(null);} else { setDb((p:any)=>({...p,projects:[{...form,id:uid("prj")} ,...p.projects]})); } setForm(empty); setErr(""); }
  function remove(id: string) { if(!can(user,"projects","del")) return; if(!confirm("Delete project?")) return; setDb((p:any)=>({...p,projects:p.projects.filter((x:any)=>x.id!==id)})); }
  function view(it:any){ const body = buildRecordHTML("Project", it); printRecord("Project", body); }
  function edit(it:any){ setForm(it); setEditingId(it.id); }
  function print(it:any){ const body = buildRecordHTML("Project", it); printRecord("Project", body); }
  return (
    <section className="mx-auto max-w-7xl space-y-3 sm:space-y-4">
      <HeaderBar title="Projects" actions={<></>} />
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          <Text label="Project Name" value={form.projectName} onChange={(v: any) => setForm({ ...form, projectName: v })} required />
          <Text label="Owner" value={form.projectOwner} onChange={(v: any) => setForm({ ...form, projectOwner: v })} required />
          <DateInput label="Start Date" value={form.startDate} onChange={(v: any) => setForm({ ...form, startDate: v })} required />
        </div>
        {err && <div className="text-rose-400 text-sm mt-2">{err}</div>}
        <div className="flex flex-col sm:flex-row gap-2 justify-end mt-3">
          <button disabled={!can(user,"projects","write")} onClick={add} className="rounded-xl bg-emerald-600 px-4 py-2 disabled:opacity-60 text-sm sm:text-base">{editingId?"Save Changes":"Add Project"}</button>
          {editingId && <button onClick={()=>{setForm(empty);setEditingId(null);}} className="rounded-xl bg-slate-800 px-4 py-2 text-sm sm:text-base">Cancel</button>}
        </div>
      </Card>
      <Card>
        {db.projects.length === 0 && <div className="opacity-70 text-sm">No projects</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          {db.projects.map((p: any) => (
            <div key={p.id} className="rounded-xl border border-slate-800/50 p-3 bg-slate-900/60">
              <div className="font-medium text-sm sm:text-base">{p.projectName}</div>
              <div className="text-xs opacity-70">Owner: {p.projectOwner || ""}</div>
              <div className="text-xs opacity-70">Start: {fmtDate(p.startDate)}</div>
              <div className="mt-2 flex flex-wrap gap-1 sm:gap-2">
                <button onClick={()=>view(p)} className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-800 text-xs sm:text-sm">View</button>
                <button onClick={()=>edit(p)} className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-800 text-xs sm:text-sm">Edit</button>
                <button onClick={()=>print(p)} className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-800 text-xs sm:text-sm">Print</button>
                <button disabled={!can(user,"projects","del") } onClick={() => remove(p.id)} className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-rose-600 text-xs sm:text-sm disabled:opacity-60">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </section>
  );
}

function MinutesModule({ db, setDb, user }: any) {
  const empty = { id: "", seq: "", minutesNo: "", meetingDate: iso(new Date()), venue: "", chair: "", attendees: "", agenda: "", decisions: "", actionItems: "", linkedProjectId: "" };
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  function validate(){ const f=form; const req=[f.seq,f.minutesNo,f.meetingDate,f.venue,f.chair]; return !req.some((x)=>!String(x||"").trim()); }
  function add(){ if(!can(user,"minutes","write")) return; if(!validate()){ setErr("All fields marked * are required"); return;} if(editingId){ setDb((p:any)=>({...p,minutes:p.minutes.map((x:any)=>x.id===editingId?{...form,id:editingId}:x)})); setEditingId(null);} else { setDb((p:any)=>({...p,minutes:[{...form,id:uid("min")},...p.minutes]})); } setForm(empty); setErr(""); }
  function remove(id: string){ if(!can(user,"minutes","del")) return; if(!confirm("Delete minutes?")) return; setDb((p:any)=>({...p,minutes:p.minutes.filter((x:any)=>x.id!==id)})); }
  function view(it:any){ const body = buildRecordHTML("Minutes", it); printRecord("Minutes", body); }
  function edit(it:any){ setForm(it); setEditingId(it.id); }
  function print(it:any){ const body = buildRecordHTML("Minutes", it); printRecord("Minutes", body); }
  return (
    <section className="mx-auto max-w-7xl space-y-3 sm:space-y-4">
      <HeaderBar title="Minutes of Meetings" actions={<></>} />
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          <Text label="Seq" value={form.seq} onChange={(v:any)=>setForm({...form,seq:v})} required />
          <Text label="Minutes No" value={form.minutesNo} onChange={(v:any)=>setForm({...form,minutesNo:v})} required />
          <DateInput label="Meeting Date" value={form.meetingDate} onChange={(v:any)=>setForm({...form,meetingDate:v})} required />
          <Text label="Venue" value={form.venue} onChange={(v:any)=>setForm({...form,venue:v})} required />
          <Text label="Chair" value={form.chair} onChange={(v:any)=>setForm({...form,chair:v})} required />
          <Text label="Attendees" value={form.attendees} onChange={(v:any)=>setForm({...form,attendees:v})} required />
          <ProjectPicker db={db} value={form.linkedProjectId} onChange={(v:any)=>setForm({...form,linkedProjectId:v})} required />
        </div>
        <Textarea label="Agenda" value={form.agenda} onChange={(v:any)=>setForm({...form,agenda:v})} required />
        <Textarea label="Decisions" value={form.decisions} onChange={(v:any)=>setForm({...form,decisions:v})} required />
        <Textarea label="Action Items" value={form.actionItems} onChange={(v:any)=>setForm({...form,actionItems:v})} required />
        {err && <div className="text-rose-400 text-sm mt-2">{err}</div>}
        <div className="flex flex-col sm:flex-row gap-2 justify-end mt-3">
          <button disabled={!can(user,"minutes","write")} onClick={add} className="rounded-xl bg-emerald-600 px-4 py-2 disabled:opacity-60 text-sm sm:text-base">{editingId?"Save Changes":"Add Minutes"}</button>
          {editingId && <button onClick={()=>{setForm(empty);setEditingId(null);}} className="rounded-xl bg-slate-800 px-4 py-2 text-sm sm:text-base">Cancel</button>}
        </div>
      </Card>
      <ListTable
        items={db.minutes}
        columns={[{ key: "seq", label: "Seq" },{ key: "minutesNo", label: "No." },{ key: "meetingDate", label: "Date", render: (v:any)=>fmtDate(v) },{ key: "venue", label: "Venue" },{ key: "chair", label: "Chair" }]}
        onDelete={can(user,"minutes","del")?(id:string)=>remove(id):undefined}
        onView={(it:any)=>view(it)}
        onEdit={(it:any)=>edit(it)}
        onPrint={(it:any)=>print(it)}
      />
    </section>
  );
}

function CirculationModule({ db, setDb, user }: any) {
  const empty = { id: "", seq: "", circNo: "", date: iso(new Date()), subject: "", departments: "", instructions: "", linkedProjectId: "" };
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  function validate(){ const f=form; const req=[f.seq,f.circNo,f.date,f.subject,f.departments]; return !req.some((x)=>!String(x||"").trim()); }
  function add(){ if(!can(user,"circulation","write")) return; if(!validate()){ setErr("All fields marked * are required"); return;} if(editingId){ setDb((p:any)=>({...p,circulations:p.circulations.map((x:any)=>x.id===editingId?{...form,id:editingId}:x)})); setEditingId(null);} else { setDb((p:any)=>({...p,circulations:[{...form,id:uid("circ")},...p.circulations]})); } setForm(empty); setErr(""); }
  function remove(id: string){ if(!can(user,"circulation","del")) return; if(!confirm("Delete circulation?")) return; setDb((p:any)=>({...p,circulations:p.circulations.filter((x:any)=>x.id!==id)})); }
  function view(it:any){ const body = buildRecordHTML("Circulation", it); printRecord("Circulation", body); }
  function edit(it:any){ setForm(it); setEditingId(it.id); }
  function print(it:any){ const body = buildRecordHTML("Circulation", it); printRecord("Circulation", body); }
  return (
    <section className="mx-auto max-w-7xl space-y-3 sm:space-y-4">
      <HeaderBar title="Inter‑Departmental Circulation" actions={<></>} />
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          <Text label="Seq" value={form.seq} onChange={(v:any)=>setForm({...form,seq:v})} required />
          <Text label="Circulation No" value={form.circNo} onChange={(v:any)=>setForm({...form,circNo:v})} required />
          <DateInput label="Date" value={form.date} onChange={(v:any)=>setForm({...form,date:v})} required />
          <Text label="Subject" value={form.subject} onChange={(v:any)=>setForm({...form,subject:v})} required />
          <Text label="Departments" value={form.departments} onChange={(v:any)=>setForm({...form,departments:v})} required />
          <ProjectPicker db={db} value={form.linkedProjectId} onChange={(v:any)=>setForm({...form,linkedProjectId:v})} required />
        </div>
        <Textarea label="Instructions" value={form.instructions} onChange={(v:any)=>setForm({...form,instructions:v})} required />
        {err && <div className="text-rose-400 text-sm mt-2">{err}</div>}
        <div className="flex flex-col sm:flex-row gap-2 justify-end mt-3">
          <button disabled={!can(user,"circulation","write")} onClick={add} className="rounded-xl bg-emerald-600 px-4 py-2 disabled:opacity-60 text-sm sm:text-base">{editingId?"Save Changes":"Add Circulation"}</button>
          {editingId && <button onClick={()=>{setForm(empty);setEditingId(null);}} className="rounded-xl bg-slate-800 px-4 py-2 text-sm sm:text-base">Cancel</button>}
        </div>
      </Card>
      <ListTable
        items={db.circulations}
        columns={[{ key: "seq", label: "Seq" },{ key: "circNo", label: "No." },{ key: "date", label: "Date", render: (v:any)=>fmtDate(v) },{ key: "subject", label: "Subject" },{ key: "departments", label: "Departments" }]}
        onDelete={can(user,"circulation","del")?(id:string)=>remove(id):undefined}
        onView={(it:any)=>view(it)}
        onEdit={(it:any)=>edit(it)}
        onPrint={(it:any)=>print(it)}
      />
    </section>
  );
}

function CalendarModule({ db, setDb, user }: any) {
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [modalDate, setModalDate] = useState<string | null>(null);
  const startOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const startWeekDay = (startOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(startOfMonth); gridStart.setDate(startOfMonth.getDate() - startWeekDay);
  const days = Array.from({ length: 42 }, (_, i) => { const x = new Date(gridStart); x.setDate(gridStart.getDate() + i); return x; });
  const eventsByDate = useMemo(() => { const m = new Map<string, any[]>(); for (const e of db.events as any[]) { const k = e.date; if (!m.has(k)) m.set(k, []); m.get(k)!.push(e); } return m; }, [db.events]);
  function addEvent(e: any) { if(!can(user,"calendar","write")) return; setDb((p:any)=>({...p,events:[e,...p.events]})); }
  function removeEvent(id: string) { if(!can(user,"calendar","del")) return; setDb((p:any)=>({...p,events:p.events.filter((x:any)=>x.id!==id)})); }
  return (
    <section className="mx-auto max-w-7xl space-y-3 sm:space-y-4">
      <HeaderBar title="Calendar" actions={<></>} />
      <Card>
        <div className="flex flex-col sm:flex-row items-center justify-between mb-2 gap-2">
          <div className="font-semibold text-sm sm:text-base">{cursor.toLocaleString(undefined, { month: "long", year: "numeric" })}</div>
          <div className="flex items-center gap-1 sm:gap-2">
            <button className="px-2 py-1 rounded-lg bg-slate-800 text-xs sm:text-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>Prev</button>
            <button className="px-2 py-1 rounded-lg bg-slate-800 text-xs sm:text-sm" onClick={() => setCursor(new Date())}>Today</button>
            <button className="px-2 py-1 rounded-lg bg-slate-800 text-xs sm:text-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>Next</button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-xs opacity-70 mb-2">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((d)=>(<div key={d}>{d}</div>))}</div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {days.map((d, i) => { const key = iso(d); const isCur = d.getMonth() === cursor.getMonth(); const evs = eventsByDate.get(key) || []; return (
            <button key={i} onClick={() => setModalDate(key)} className={"rounded-xl border p-1 sm:p-2 text-left min-h-[60px] sm:min-h-[96px] "+(isCur?"border-slate-800/50 bg-slate-900/40":"border-slate-800/20 bg-slate-900/20 opacity-70") }>
              <div className="text-xs opacity-70">{d.getDate()}</div>
              <div className="mt-1 space-y-0.5">{evs.slice(0,2).map((e:any)=>(<div key={e.id} className="truncate text-[10px] sm:text-[11px]">{(e.startTime||"").slice(0,5)} {e.title}</div>))}{evs.length>2 && <div className="text-[10px] sm:text-[11px] opacity-60">+{evs.length-2} more…</div>}</div>
            </button>
          ); })}
        </div>
      </Card>
      {modalDate && <DayModal date={modalDate} events={(db.events as any[]).filter((e)=>e.date===modalDate)} onClose={()=>setModalDate(null)} onAdd={(draft:any)=>addEvent(draft)} onDelete={(id:string)=>removeEvent(id)} />}
    </section>
  );
}

function DayModal({ date, events, onClose, onAdd, onDelete }: any) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const HOURS_START = 6, HOURS_END = 22, HOUR_HEIGHT = 48;
  const parseTime = (t?: string) => { if (!t) return 0; const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
  const fmt = (mins: number) => { const h = Math.floor(mins / 60), m = mins % 60; const pad = (n: number) => String(n).padStart(2, "0"); return `${pad(h)}:${pad(m)}`; };
  const heightPx = (HOURS_END - HOURS_START) * HOUR_HEIGHT;
  const hours = Array.from({ length: HOURS_END - HOURS_START + 1 }, (_, i) => HOURS_START + i);
  const onGridClick = (e: React.MouseEvent) => { if (!containerRef.current) return; const rect = containerRef.current.getBoundingClientRect(); const y = e.clientY - rect.top; const mins = Math.round(((y / heightPx) * ((HOURS_END - HOURS_START) * 60) + HOURS_START * 60) / 15) * 15; const start = Math.max(HOURS_START*60, Math.min(HOURS_END*60, mins)); const end = Math.min(HOURS_END*60, start + 60); onAdd?.({ id: uid("evt"), title: "New Event", date, startTime: fmt(start), endTime: fmt(end) }); };
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60" onClick={onClose}></div>
      <div className="absolute inset-2 sm:inset-4 rounded-2xl border border-slate-800/50 bg-slate-900 p-3 sm:p-4 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold text-sm sm:text-lg">Schedule — {date}</div>
          <div className="flex items-center gap-2"><button onClick={onClose} className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-slate-800 text-xs sm:text-sm">Close</button></div>
        </div>
        <div ref={containerRef} onClick={onGridClick} className="relative flex-1 overflow-auto">
          <div className="relative" style={{ height: heightPx }}>
            {hours.map((h, i) => (<div key={h} className="absolute left-0 right-0 border-t border-slate-800/50" style={{ top: i * HOUR_HEIGHT }}><div className="absolute -left-1 sm:-left-2 -translate-x-full text-xs opacity-60" style={{ top: -8 }}>{String(h).padStart(2, "0")}:00</div></div>))}
            {hours.slice(0, -1).map((h, i) => (<div key={`q-${h}`} className="absolute left-0 right-0 border-t border-slate-800/30" style={{ top: i * HOUR_HEIGHT + HOUR_HEIGHT / 2 }}></div>))}
            {events.map((ev: any) => { const startMin = parseTime(ev.startTime||"09:00"); const endMin = parseTime(ev.endTime||"10:00"); const top = ((startMin - HOURS_START*60)/((HOURS_END-HOURS_START)*60))*heightPx; const height = Math.max(28, ((endMin - HOURS_START*60)/((HOURS_END-HOURS_START)*60))*heightPx - top); return (
              <div key={ev.id} className="absolute left-16 sm:left-20 right-2 sm:right-4 rounded-lg bg-slate-800/90 border border-slate-700 p-1 sm:p-2" style={{ top, height }}>
                <div className="text-[10px] sm:text-[11px] opacity-70">{(ev.startTime||"").slice(0,5)}{ev.endTime?`–${(ev.endTime||"").slice(0,5)}`:""}</div>
                <div className="text-xs sm:text-sm font-medium truncate">{ev.title}</div>
                <div className="text-[10px] sm:text-[11px] opacity-70 truncate">{ev.venue || ""} {ev.department ? `• ${ev.department}` : ""}</div>
                <div className="mt-1 sm:mt-2 flex gap-1 sm:gap-2"><button className="px-1 sm:px-2 py-0.5 rounded bg-rose-700 text-[10px] sm:text-[11px]" onClick={() => onDelete?.(ev.id)}>Delete</button></div>
              </div>
            ); })}
          </div>
        </div>
        <div className="mt-3 text-xs opacity-70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1"><div>Click a time slot to create a new event.</div><div>{events.length} event(s)</div></div>
      </div>
    </div>
  );
}

function AdminModule({ db, setDb, user }: any) {
  if (user.role !== "Admin") return <div className="text-sm">No access</div>;
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Clerk");
  const [perms, setPerms] = useState<RolePerms>(rolePreset("Clerk"));
  function addUser(){ if(!name||!username||!password) return; if(db.users.some((u:any)=>u.username===username)) return; const u = { id: uid("u"), name, role, username, password, perms }; setDb((p:any)=>({...p,users:[...p.users,u]})); setName(""); setUsername(""); setPassword(""); setRole("Clerk"); setPerms(rolePreset("Clerk")); }
  function delUser(id: string){ if(db.session.userId===id) return; setDb((p:any)=>({...p,users:p.users.filter((u:any)=>u.id!==id)})); }
  function wipe(moduleId: ModuleId){ if(!confirm("Delete all records in module?")) return; const map:any = { inward:[], outward:[], projects:[], minutes:[], circulation:[], events:[] }; if(moduleId in map){ setDb((p:any)=>({...p,[moduleId==="circulation"?"circulations":moduleId]: map[moduleId] })); } }
  return (
    <section className="mx-auto max-w-7xl space-y-3 sm:space-y-4">
      <HeaderBar title="Admin" actions={<></>} />
      <Card>
        <div className="font-medium mb-2 text-sm sm:text-base">Create User</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          <Text label="Name" value={name} onChange={setName} required />
          <Text label="Username" value={username} onChange={setUsername} required />
          <Text label="Password" value={password} onChange={setPassword} required />
          <Select label="Role" value={role} onChange={(v:any)=>{ setRole(v); setPerms(rolePreset(v)); }} options={["Admin","MLA","PA","Clerk","Viewer"]} required />
        </div>
        <div className="mt-3 text-sm">
          <div className="mb-2 font-medium">Module Access</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {MODULES.map((m)=> (
              <div key={m} className="rounded-xl border border-slate-800/50 p-2 sm:p-3">
                <div className="font-medium mb-1 text-xs sm:text-sm">{m}</div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-xs sm:text-sm">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={perms[m].read} onChange={(e)=>setPerms((p:any)=>({...p,[m]:{...p[m],read:e.target.checked}}))} /> Read</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={perms[m].write} onChange={(e)=>setPerms((p:any)=>({...p,[m]:{...p[m],write:e.target.checked}}))} /> Write</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={perms[m].del} onChange={(e)=>setPerms((p:any)=>({...p,[m]:{...p[m],del:e.target.checked}}))} /> Delete</label>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-end mt-3"><button onClick={addUser} className="px-3 sm:px-4 py-2 rounded-xl bg-emerald-600 text-sm sm:text-base">Create User</button></div>
      </Card>
      <Card>
        <div className="font-medium mb-2 text-sm sm:text-base">Users</div>
        <div className="divide-y divide-slate-800/50">
          {db.users.map((u:any)=> (
            <div key={u.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between text-xs sm:text-sm gap-1">
              <div>{u.name} <span className="opacity-60">({u.role})</span> • {u.username}</div>
              <div className="flex items-center gap-2">
                <button disabled={db.session.userId===u.id} onClick={()=>delUser(u.id)} className="px-2 sm:px-3 py-1 rounded-lg bg-rose-600 disabled:opacity-60 text-xs sm:text-sm">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <div className="font-medium mb-2 text-sm sm:text-base">Data Management</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs sm:text-sm">
          {["inward","outward","projects","minutes","circulation","events"].map((m:any)=> (
            <div key={m} className="rounded-xl border border-slate-800/50 p-2 sm:p-3 flex items-center justify-between">
              <div>{m}</div>
              <button onClick={()=>wipe(m)} className="px-2 sm:px-3 py-1 rounded-lg bg-rose-600 text-xs sm:text-sm">Delete All</button>
            </div>
          ))}
        </div>
      </Card>
    </section>
  );
}

function Settings({ setDb }: any) {
  return (
    <section className="mx-auto max-w-3xl space-y-3 sm:space-y-4">
      <HeaderBar title="Settings" actions={null} />
      <Card>
        <div className="text-sm sm:text-base">Theme
          <div className="mt-2 flex gap-2">
            <button onClick={() => setDb((p: any) => ({ ...p, ui: { ...p.ui, theme: "dark" } }))} className="px-3 py-1.5 rounded-xl bg-slate-800 text-sm">Dark</button>
            <button onClick={() => setDb((p: any) => ({ ...p, ui: { ...p.ui, theme: "light" } }))} className="px-3 py-1.5 rounded-xl bg-slate-800 text-sm">Light</button>
          </div>
        </div>
      </Card>
    </section>
  );
}

function runSelfTests(db: any) {
  const d = new Date(); const som = new Date(d.getFullYear(), d.getMonth(), 1); const swd = (som.getDay() + 6) % 7; const gs = new Date(som); gs.setDate(som.getDate() - swd); const cells = Array.from({ length: 42 }, (_, i) => { const x = new Date(gs); x.setDate(gs.getDate() + i); return x; }); console.assert(cells.length === 42, "Calendar grid must have 42 cells");
  const nums = db.outward.map((x: any) => parseInt(String(x.seq||"0"),10)).filter((n:number)=>!Number.isNaN(n)); const max = nums.length? Math.max(...nums): 0; console.assert(String(max+1).length>=1, "nextSeq should compute a number");
  console.assert(Array.isArray(db.events || []), "db.events should be an array");
  const h = buildRecordHTML("X", { a: "<b>", b: "&" }); console.assert(h.includes("&lt;b&gt;") && h.includes("&amp;"), "escapeHTML applies");
  const n0 = nextSeq([]); console.assert(n0 === "0001", "nextSeq starts at 0001 when empty");
  const n1 = nextSeq([{seq:"0002"}]); console.assert(n1 === "0003", "nextSeq increments from existing max");
}
