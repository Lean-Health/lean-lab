"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { dueTone, isRole, type Role } from "@/core/domain/foundation";
import { DEFAULT_JARGON_EN, DEFAULT_JARGON_FR } from "@/lib/jargon";

type Section = "people" | "laboratory" | "activity" | "typing" | "delivery" | "quality" | "prices" | "alerts";

const ROLES: { id: Role; title: string; detail: string }[] = [
  { id: "secretary", title: "Secretary", detail: "Registers cases, types reports, and prepares invoices." },
  { id: "technician", title: "Technician", detail: "Describes specimens and prepares slides." },
  { id: "pathologist", title: "Pathologist", detail: "Reads the slides and signs the report." },
  { id: "resident", title: "Resident", detail: "Reads with a senior. A senior signs the final report." },
  { id: "coordinator", title: "Coordinator", detail: "Sees the queues and assigns the work." },
  { id: "admin", title: "Administrator", detail: "Adds people and sets the laboratory name." },
];

const DAILY: { id: Section; title: string; detail: string }[] = [
  { id: "typing", title: "Typing", detail: "The secretary types a report the pathologist dictated." },
  { id: "delivery", title: "Sending", detail: "The secretary prepares the signed report for the clinician." },
  { id: "quality", title: "Quality", detail: "The secretary or the coordinator records a problem with a specimen or an identity." },
  { id: "prices", title: "Prices", detail: "The administrator sets the fees. The secretary uses them on the next invoice. An invoice already made keeps its lines." },
  { id: "alerts", title: "Alerts", detail: "The coordinator and the administrator see warnings. A warning does not name the patient." },
];

type Person = { id: string; email: string; name: string; role: string; active: boolean };

export function OfficeDesk() {
  const [role, setRole] = useState<Role | null>(null);
  const [section, setSection] = useState<Section>("activity");
  const [data, setData] = useState<unknown>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const choseSection = useRef(false);
  const requestId = useRef(0);

  const admin = role === "admin";
  const nav: { id: Section; title: string }[] = [
    ...(admin ? [{ id: "people" as const, title: "People" }, { id: "laboratory" as const, title: "Laboratory" }] : []),
    { id: "activity", title: "Activity" },
    ...DAILY.map((item) => ({ id: item.id, title: item.title })),
  ];

  async function load(next = section) {
    const request = ++requestId.current;
    const view =
      next === "people" ? "people"
      : next === "laboratory" ? "profile"
      : next === "typing" ? "secretary"
      : next === "activity" ? "board"
      : next === "alerts" ? "notifications"
      : next;
    const response = await fetch(`/api/foundation?view=${view}`);
    const body = await response.json();
    if (request !== requestId.current) return;
    setData(body.data ?? null);
  }

  useEffect(() => {
    let ignore = false;
    fetch("/api/session")
      .then((response) => response.json())
      .then((body) => {
        if (ignore) return;
        const next = body.session?.role;
        const resolved = typeof next === "string" && isRole(next) ? next : null;
        setRole(resolved);
        if (resolved === "admin" && !choseSection.current) setSection("people");
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    setData(null);
    const timer = window.setInterval(() => void load(), 8000);
    void load();
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  async function act(body: Record<string, unknown>) {
    const response = await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    setMessage({ text: response.ok ? "Saved." : payload.error ?? "Could not save.", ok: response.ok });
    await load();
    return payload;
  }

  const daily = DAILY.find((item) => item.id === section);

  return (
    <div className="min-h-full bg-zinc-950 text-zinc-100">
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-8 lg:grid-cols-[220px_1fr]">
        <aside>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">Office</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">The laboratory</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            This desk runs the laboratory. An administrator adds the people and the name on the sign-in screen. A secretary registers, types, sends, and bills. A technician describes the specimen and prepares the slides. A pathologist reads and signs. A coordinator assigns the work.
          </p>
          <nav className="mt-6 flex flex-wrap gap-2 lg:flex-col" aria-label="Office sections">
            {nav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  choseSection.current = true;
                  setMessage(null);
                  setData(null);
                  setSection(item.id);
                }}
                className={`rounded-xl px-3 py-2 text-left text-sm ${section === item.id ? "bg-white text-zinc-950" : "text-zinc-300 hover:bg-zinc-900"}`}
              >
                {item.title}
              </button>
            ))}
          </nav>
        </aside>
        <div className="min-w-0">
          {role === null ? (
            <p className="text-sm text-zinc-500">Opening the office…</p>
          ) : (
          <>
          {message && (
            <p className={`mb-4 text-sm ${message.ok ? "text-emerald-300" : "text-red-300"}`}>{message.text}</p>
          )}
          {!admin && (
            <p className="mb-4 text-sm text-zinc-500">Only an administrator changes people and the laboratory name.</p>
          )}
          {section === "people" && admin && (Array.isArray(data) ? <People data={data} act={act} /> : <p className="text-sm text-zinc-500">Opening the office…</p>)}
          {section === "laboratory" && admin && (isProfile(data) ? <Laboratory data={data} act={act} /> : <p className="text-sm text-zinc-500">Opening the office…</p>)}
          {section === "activity" && (isBoard(data) ? <Activity data={data} /> : <p className="text-sm text-zinc-500">Opening the office…</p>)}
          {daily && (
            <section>
              <h2 className="text-xl font-semibold">{daily.title}</h2>
              <p className="mt-1 max-w-xl text-sm text-zinc-400">{daily.detail}</p>
              <div className="mt-6">
                {section === "typing" && <Typing data={data} act={act} />}
                {section === "delivery" && <Delivery data={data} act={act} />}
                {section === "quality" && <Quality data={data} act={act} />}
                {section === "prices" && <Prices data={data} act={act} />}
                {section === "alerts" && <Alerts data={data} />}
              </div>
            </section>
          )}
          </>
          )}
        </div>
      </div>
    </div>
  );
}

function isBoard(data: unknown): data is { ageing?: unknown } {
  return !!data && typeof data === "object" && !Array.isArray(data) && "ageing" in data;
}

function isProfile(data: unknown): data is { name?: string; logo?: string } {
  return !!data && typeof data === "object" && !Array.isArray(data) && "name" in data && !("ageing" in data);
}

function People({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const people = Array.isArray(data) ? (data as Person[]) : [];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("secretary");
  const [password, setPassword] = useState("");
  const chosen = ROLES.find((item) => item.id === role);

  return (
    <section>
      <h2 className="text-xl font-semibold">People</h2>
      <p className="mt-1 max-w-xl text-sm text-zinc-400">
        Each person has one role. The role decides which screens open. A pathologist and an administrator also use an authenticator.
      </p>
      <ul className="mt-6 divide-y divide-zinc-800 rounded-2xl border border-zinc-800">
        {people.map((person) => (
          <PersonRow key={person.id} person={person} act={act} />
        ))}
      </ul>
      <form
        className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void act({ action: "saveStaff", name, email, role, password, active: true });
          setName("");
          setEmail("");
          setPassword("");
        }}
      >
        <h3 className="text-sm font-medium">Add a person</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Name" value={name} onChange={setName} />
          <Field label="Email" value={email} onChange={setEmail} type="email" />
          <label className="text-sm text-zinc-400">
            Role
            <select
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100"
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
            >
              {ROLES.map((item) => (
                <option key={item.id} value={item.id}>{item.title}</option>
              ))}
            </select>
          </label>
          <Field label="Password" value={password} onChange={setPassword} type="password" />
        </div>
        {chosen && <p className="mt-3 text-sm text-zinc-400">{chosen.detail}</p>}
        <button type="submit" className="mt-4 rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950">
          Add person
        </button>
      </form>
    </section>
  );
}

function PersonRow({ person, act }: { person: Person; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const [role, setRole] = useState(person.role);
  const [active, setActive] = useState(person.active);
  const dirty = role !== person.role || active !== person.active;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="font-medium">{person.name}</p>
        <p className="truncate text-sm text-zinc-500">{person.email}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`Role for ${person.name}`}
          className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm"
          value={role}
          onChange={(event) => setRole(event.target.value)}
        >
          {ROLES.map((item) => (
            <option key={item.id} value={item.id}>{item.title}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setActive((value) => !value)}
          className={`rounded-xl px-3 py-2 text-sm ${active ? "bg-emerald-500/15 text-emerald-200" : "bg-zinc-800 text-zinc-400"}`}
        >
          {active ? "Active" : "Paused"}
        </button>
        {dirty && (
          <button
            type="button"
            className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-zinc-950"
            onClick={() => void act({ action: "saveStaff", email: person.email, name: person.name, role, active })}
          >
            Save
          </button>
        )}
      </div>
    </li>
  );
}

function Laboratory({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const profile = (data ?? {}) as { name?: string; logo?: string; speechLang?: string; jargon?: string };
  return (
    <LaboratoryForm
      key={`${profile.name ?? ""}|${profile.speechLang ?? ""}|${profile.jargon?.length ?? 0}`}
      name={profile.name ?? ""}
      logo={profile.logo ?? ""}
      speechLang={profile.speechLang === "fr" ? "fr" : "en"}
      jargon={profile.jargon ?? DEFAULT_JARGON_EN}
      act={act}
    />
  );
}

function LaboratoryForm({
  name: savedName,
  logo: savedLogo,
  speechLang: savedSpeech,
  jargon: savedJargon,
  act,
}: {
  name: string;
  logo: string;
  speechLang: "fr" | "en";
  jargon: string;
  act: (body: Record<string, unknown>) => Promise<unknown>;
}) {
  const [name, setName] = useState(savedName);
  const [logo, setLogo] = useState(savedLogo);
  const [speechLang, setSpeechLang] = useState<"fr" | "en">(savedSpeech);
  const [jargon, setJargon] = useState(savedJargon);

  function chooseLanguage(next: "fr" | "en") {
    const currentDefault = speechLang === "fr" ? DEFAULT_JARGON_FR : DEFAULT_JARGON_EN;
    const nextDefault = next === "fr" ? DEFAULT_JARGON_FR : DEFAULT_JARGON_EN;
    if (jargon.trim() === currentDefault.trim()) setJargon(nextDefault);
    setSpeechLang(next);
  }

  return (
    <section>
      <h2 className="text-xl font-semibold">Laboratory</h2>
      <p className="mt-1 max-w-xl text-sm text-zinc-400">
        The name and the mark appear on the sign-in screen. They do not appear on a patient report.
      </p>
      <form
        className="mt-6 max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void act({ action: "saveLab", name, logo, speechLang, jargon });
        }}
      >
        <div className="flex items-center gap-4">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="h-16 w-16 rounded-2xl object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-sm font-semibold text-zinc-950">
              {(name || "LL").slice(0, 2).toUpperCase()}
            </div>
          )}
          <label className="text-sm text-zinc-400">
            Mark
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="mt-1 block text-sm text-zinc-300"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 200_000) {
                  window.alert("Use an image under 200 KB.");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => setLogo(typeof reader.result === "string" ? reader.result : "");
                reader.readAsDataURL(file);
              }}
            />
          </label>
        </div>
        <div className="mt-4">
          <Field label="Laboratory name" value={name} onChange={setName} />
        </div>
        <div className="mt-4">
          <p className="text-sm text-zinc-400">Dictation language</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              aria-pressed={speechLang === "fr"}
              onClick={() => chooseLanguage("fr")}
              className={`rounded-full px-4 py-2 text-sm ${speechLang === "fr" ? "bg-white text-zinc-950" : "text-zinc-300 hover:bg-zinc-800"}`}
            >
              Français
            </button>
            <button
              type="button"
              aria-pressed={speechLang === "en"}
              onClick={() => chooseLanguage("en")}
              className={`rounded-full px-4 py-2 text-sm ${speechLang === "en" ? "bg-white text-zinc-950" : "text-zinc-300 hover:bg-zinc-800"}`}
            >
              English
            </button>
          </div>
        </div>
        <label className="mt-4 block text-sm text-zinc-400">
          Jargon, one word per line
          <textarea
            value={jargon}
            onChange={(event) => setJargon(event.target.value)}
            rows={8}
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-zinc-100"
          />
        </label>
        <div className="mt-4 flex gap-2">
          <button type="submit" className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950">Save</button>
          {logo && (
            <button type="button" className="rounded-xl px-4 py-2 text-sm text-zinc-400" onClick={() => setLogo("")}>
              Remove mark
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function Activity({ data }: { data: unknown }) {
  const board = (data ?? {}) as {
    trend?: [string, { received: number; signed: number }][];
    ageing?: { id: string; status: string; dueAt: string | null }[];
    load?: { id: string; name: string; openWeight: number; maxLoad: number }[];
    medians?: { station: string; medianMinutes: number | null }[];
  };
  const days = useMemo(() => {
    const map = new Map(board.trend ?? []);
    const list: { label: string; received: number; signed: number }[] = [];
    const today = new Date();
    for (let offset = 13; offset >= 0; offset -= 1) {
      const date = new Date(today);
      date.setDate(today.getDate() - offset);
      const key = date.toISOString().slice(0, 10);
      const value = map.get(key) ?? { received: 0, signed: 0 };
      list.push({ label: `${date.getDate()}/${date.getMonth() + 1}`, received: value.received, signed: value.signed });
    }
    return list;
  }, [board.trend]);
  const peak = Math.max(1, ...days.map((day) => Math.max(day.received, day.signed)));
  const open = board.ageing ?? [];
  const late = open.filter((row) => typeof row.dueAt === "string" && dueTone(row.dueAt, new Date()) !== "ok").length;
  const received = days.reduce((sum, day) => sum + day.received, 0);
  const signed = days.reduce((sum, day) => sum + day.signed, 0);

  return (
    <section>
      <h2 className="text-xl font-semibold">Activity</h2>
      <p className="mt-1 max-w-xl text-sm text-zinc-400">The last 14 days. Received cases against reports that were signed.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        <Stat label="Open" value={String(open.length)} />
        <Stat label="Late" value={String(late)} tone={late > 0 ? "late" : "ok"} />
        <Stat label="Received" value={String(received)} />
        <Stat label="Signed" value={String(signed)} />
      </div>
      <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
        <div className="mb-4 flex gap-4 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-sky-400" /> Received</span>
          <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-emerald-400" /> Signed</span>
        </div>
        <div className="flex h-44 items-end gap-2">
          {days.map((day) => (
            <div key={day.label} className="flex h-full flex-1 flex-col justify-end">
              <div className="flex h-full items-end justify-center gap-0.5">
                <div className="w-2 rounded-t bg-sky-400/90" style={{ height: `${(day.received / peak) * 100}%` }} />
                <div className="w-2 rounded-t bg-emerald-400/90" style={{ height: `${(day.signed / peak) * 100}%` }} />
              </div>
              <p className="mt-2 text-center text-[10px] text-zinc-500">{day.label}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-zinc-800 p-5">
          <h3 className="text-sm font-medium">Reading load</h3>
          <ul className="mt-4 space-y-3">
            {(board.load ?? []).map((person) => (
              <li key={person.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{person.name}</span>
                  <span className="text-zinc-500">{person.openWeight}/{person.maxLoad}</span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800">
                  <div
                    className="h-2 rounded-full bg-white"
                    style={{ width: `${Math.min(100, (person.openWeight / Math.max(1, person.maxLoad)) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
            {(board.load ?? []).length === 0 && <li className="text-sm text-zinc-500">No readers yet.</li>}
          </ul>
        </article>
        <article className="rounded-2xl border border-zinc-800 p-5">
          <h3 className="text-sm font-medium">Time in each step</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {(board.medians ?? []).map((item) => (
              <li key={item.station} className="flex justify-between gap-4">
                <span className="text-zinc-400">{item.station}</span>
                <span>{item.medianMinutes == null ? "—" : `${Math.round(item.medianMinutes)} min`}</span>
              </li>
            ))}
            {(board.medians ?? []).length === 0 && <li className="text-zinc-500">No timed steps yet.</li>}
          </ul>
        </article>
      </div>
    </section>
  );
}

function Stat({ label, value, tone = "ok" }: { label: string; value: string; tone?: "ok" | "late" }) {
  return (
    <article className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-4">
      <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
      <p className={`mt-2 text-3xl font-semibold tracking-tight ${tone === "late" ? "text-amber-200" : ""}`}>{value}</p>
    </article>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <label className="text-sm text-zinc-400">
      {label}
      <input
        type={type}
        className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Alerts({ data }: { data: unknown }) {
  const rows = Array.isArray(data) ? data as { id: string; text: string }[] : [];
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="rounded-2xl border border-zinc-800 px-4 py-3 text-sm">{row.text}</li>
      ))}
      {rows.length === 0 && <Empty>No alerts.</Empty>}
    </ul>
  );
}

function Typing({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const rows = Array.isArray(data) ? data as { id: string; case_id: string; status: string; draft_text?: string }[] : [];
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.id} className="rounded-2xl border border-zinc-800 p-4 text-sm">
          <p className="font-mono text-zinc-300">{row.case_id}</p>
          <p className="mt-2 text-zinc-400">{row.draft_text || "No draft yet."}</p>
          {row.status === "dictated" && (
            <button className="mt-3 rounded-xl bg-white px-3 py-2 text-sm font-medium text-zinc-950" onClick={() => act({ action: "typeReport", caseId: row.case_id, text: row.draft_text ?? "" })}>
              Mark typed
            </button>
          )}
        </li>
      ))}
      {rows.length === 0 && <Empty>Nothing is waiting to be typed.</Empty>}
    </ul>
  );
}

function Delivery({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const rows = Array.isArray(data) ? data as { id: string; case_id: string; recipient: string; received_at: string | null }[] : [];
  const [caseId, setCaseId] = useState("");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2" value={caseId} onChange={(event) => setCaseId(event.target.value)} placeholder="Case number" />
        <button
          className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950"
          onClick={async () => {
            const payload = await act({ action: "deliver", caseId, channel: "secure_link", recipient: "Referring clinician" }) as { link?: string };
            if (payload?.link) window.prompt("Secure link, shown once", payload.link);
          }}
        >
          Prepare link
        </button>
      </div>
      <ul className="space-y-2 text-sm text-zinc-300">
        {rows.map((row) => (
          <li key={row.id}>{row.case_id} · {row.recipient} · {row.received_at ? "received" : "not confirmed"}</li>
        ))}
      </ul>
    </div>
  );
}

function Quality({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const [openedAt] = useState(() => Date.now());
  const [caseId, setCaseId] = useState("");
  const [reason, setReason] = useState("unlabelled");
  const rows = (Array.isArray(data) ? data as { id: string; case_id: string; reason: string; at: string }[] : [])
    .filter((row) => openedAt - new Date(row.at).getTime() <= 31 * 24 * 60 * 60 * 1000);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2" value={caseId} onChange={(event) => setCaseId(event.target.value)} placeholder="Case number" />
        <select className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2" value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="unlabelled">Unlabelled</option>
          <option value="mismatch">Identity mismatch</option>
          <option value="damaged">Damaged</option>
          <option value="incomplete request">Incomplete request</option>
        </select>
        <button className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950" onClick={() => act({ action: "nonconformity", caseId, reason, sender: "Referring practice" })}>
          Record
        </button>
      </div>
      <ul className="space-y-1 text-sm text-zinc-300">
        {rows.map((row) => (
          <li key={row.id}>{row.at.slice(0, 10)} · {row.reason} · {row.case_id}</li>
        ))}
      </ul>
    </div>
  );
}

function Prices({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const rows = Array.isArray(data) ? data as { code: string; label: string; price: number }[] : [];
  const [code, setCode] = useState("IHC");
  const [price, setPrice] = useState("85");
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-zinc-800 rounded-2xl border border-zinc-800">
        {rows.map((row) => (
          <li key={row.code} className="flex justify-between gap-4 px-4 py-3 text-sm">
            <span>{row.label}</span>
            <span className="text-zinc-400">€{row.price}</span>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2" value={code} onChange={(event) => setCode(event.target.value)} aria-label="Price code" />
        <input className="w-24 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2" value={price} onChange={(event) => setPrice(event.target.value)} aria-label="Price" />
        <button className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950" onClick={() => act({ action: "setPrice", code, price: Number(price) })}>
          Update
        </button>
      </div>
    </div>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="text-sm text-zinc-500">{children}</p>;
}
