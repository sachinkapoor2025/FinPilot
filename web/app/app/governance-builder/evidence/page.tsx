"use client";

import { useState, type FormEvent } from "react";
import { RecordForm, buttonClass, lineStyle, options, type FieldSpec } from "@/components/RecordForm";
import { PageTitle, RecordTable } from "@/components/RecordTable";
import { API_BASE, getSession } from "@/lib/api";
import { GB, send, useResource } from "@/lib/governance";

type Evidence = {
  id: string; title: string; description: string | null; evidenceDate: string | null; status: string;
  controlIds: string[]; currentVersion: number; files: { version: number; fileName: string }[];
};
type Control = { id: string; code: string; name: string };

const auth = () => ({ authorization: `Bearer ${getSession()?.token ?? ""}` });

async function upload(path: string, file: File, meta?: unknown) {
  const body = new FormData();
  body.set("file", file);
  if (meta) body.set("meta", JSON.stringify(meta));
  const res = await fetch(`${API_BASE}${GB}${path}`, { method: "POST", headers: auth(), body });
  const json = await res.json().catch(() => ({}));
  return res.ok ? null : (json.error?.message ?? "Upload failed");
}

async function download(id: string, version: number, fileName: string) {
  const res = await fetch(`${API_BASE}${GB}/evidence/${id}/files/${version}`, { headers: auth() });
  if (!res.ok) return;
  const url = URL.createObjectURL(await res.blob());
  const link = Object.assign(document.createElement("a"), { href: url, download: fileName });
  link.click();
  URL.revokeObjectURL(url);
}

export default function EvidencePage() {
  const evidence = useResource<{ items: Evidence[] }>("/evidence");
  const controls = useResource<{ items: Control[] }>("/controls");
  const [editing, setEditing] = useState<Evidence | "new" | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const controlCode = (id: string) => controls.data?.items.find((c) => c.id === id)?.code ?? "?";

  const fields: FieldSpec[] = [
    { name: "title", label: "Title", required: true },
    { name: "evidenceDate", label: "Evidence date", kind: "date" },
    { name: "description", label: "Description", kind: "area" },
    { name: "controlIds", label: "Controls it supports", kind: "multi", options: (controls.data?.items ?? []).map((c) => ({ value: c.id, label: `${c.code} ${c.name}` })) },
    ...(editing && editing !== "new"
      ? [{ name: "status", label: "Review decision", kind: "select" as const, options: options(["submitted", "accepted", "rejected"]) }]
      : []),
  ];

  async function newVersion(event: FormEvent) {
    event.preventDefault();
    if (!file || !editing || editing === "new") return;
    const error = await upload(`/evidence/${editing.id}/files`, file);
    setMessage(error ?? "New version uploaded. It needs review again.");
    if (!error) setEditing(null);
    evidence.reload();
  }

  const picker = (
    <label className="block text-sm">
      File (pdf, png, jpg, txt, md, csv, docx, xlsx; max 5 MB)
      <input type="file" className="mt-1 block text-sm" accept=".pdf,.png,.jpg,.jpeg,.txt,.md,.csv,.docx,.xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
    </label>
  );

  return (
    <div className="space-y-6">
      <PageTitle title="Evidence" hint="Uploading a file does not prove a control works. Someone must review and accept it." />
      <button type="button" className={buttonClass} style={lineStyle} onClick={() => { setFile(null); setEditing(editing ? null : "new"); }}>
        {editing ? "Close" : "Upload evidence"}
      </button>
      {message && <p className="text-sm text-teal-200">{message}</p>}
      {editing === "new" && picker}
      {editing && (
        <RecordForm
          key={editing === "new" ? "new" : editing.id}
          fields={fields}
          initial={editing === "new" ? undefined : editing}
          submitLabel={editing === "new" ? "Upload" : "Save"}
          onSubmit={async (values) => {
            if (editing === "new" && !file) return "Choose a file first";
            const error = editing === "new"
              ? await upload("/evidence", file!, values)
              : await send(`/evidence/${editing.id}`, "PATCH", values);
            if (!error) {
              setEditing(null);
              setMessage(null);
              evidence.reload();
            }
            return error;
          }}
        />
      )}
      {editing && editing !== "new" && (
        <form onSubmit={newVersion} className="space-y-2 rounded-xl border p-4" style={lineStyle}>
          {picker}
          <button type="submit" disabled={!file} className={buttonClass} style={lineStyle}>Upload new version</button>
        </form>
      )}
      <RecordTable
        items={evidence.data?.items ?? null}
        error={evidence.error}
        empty="No evidence uploaded yet."
        columns={[
          { head: "Evidence", cell: (e: Evidence) => <button type="button" className="underline" onClick={() => { setFile(null); setEditing(e); }}>{e.title}</button> },
          { head: "Status", cell: (e: Evidence) => e.status },
          { head: "Controls", cell: (e: Evidence) => e.controlIds.map(controlCode).join(", ") || "—" },
          { head: "Files", cell: (e: Evidence) => e.files.map((f) => (
            <button key={f.version} type="button" className="block underline" onClick={() => download(e.id, f.version, f.fileName)}>
              v{f.version} {f.fileName}
            </button>
          )) },
        ]}
      />
    </div>
  );
}
