"use client";

import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import {
  api,
  getToken,
  login,
  setToken,
  type AidProgram,
  type College,
  type Quota,
  type AlertReport,
  type DonorReport,
  type Me,
  type Medicine,
  type Overview,
  type Professional,
} from "@/lib/api";

const card: CSSProperties = {
  background: "#FFFFFF",
  border: "1px solid #DCE5E6",
  borderRadius: 16,
  padding: 20,
  marginBottom: 20,
};
const button: CSSProperties = {
  background: "#00736F",
  color: "#FFFFFF",
  border: "none",
  borderRadius: 12,
  padding: "10px 16px",
  cursor: "pointer",
  fontSize: 15,
};
const ghost: CSSProperties = { ...button, background: "#E0F4F2", color: "#00736F" };
const danger: CSSProperties = { ...button, background: "#C62F32" };
const input: CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  marginBottom: 12,
  border: "1px solid #DCE5E6",
  borderRadius: 12,
  fontSize: 15,
};

const PAGE_SIZE = 20;

function usePagedSearch<T>(items: T[], text: (item: T) => string) {
  const [query, setQueryState] = useState("");
  const [page, setPage] = useState(1);
  const needle = query.trim().toLowerCase();
  const filtered = needle ? items.filter((item) => text(item).toLowerCase().includes(needle)) : items;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const setQuery = (value: string) => {
    setQueryState(value);
    setPage(1);
  };
  return { query, setQuery, page: currentPage, setPage, filtered, pageItems, totalPages };
}

function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      {label}
      <input
        style={input}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 12 }}>
      <button style={ghost} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span style={{ color: "#526463" }}>
        Page {page} of {totalPages} · {total} {total === 1 ? "result" : "results"}
      </span>
      <button style={ghost} disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((header) => header.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((value) => value.trim());
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
  });
}

export default function AdminPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [reports, setReports] = useState<AlertReport[]>([]);
  const [aid, setAid] = useState<AidProgram[]>([]);
  const [editingAidId, setEditingAidId] = useState<string | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [editingMedicineId, setEditingMedicineId] = useState<string | null>(null);
  const [medicineForm, setMedicineForm] = useState({ brand_name: "", salt: "", strength: "", form: "", source: "", verified_on: "" });
  const [donorReports, setDonorReports] = useState<DonorReport[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [editingCollegeId, setEditingCollegeId] = useState<string | null>(null);
  const [collegeForm, setCollegeForm] = useState({ name: "", city: "", verified: false });
  const [quotas, setQuotas] = useState<Quota[]>([]);
  const [editingQuotaId, setEditingQuotaId] = useState<string | null>(null);
  const [quotaForm, setQuotaForm] = useState({ college_id: "", year: "1", department: "", procedure: "", required_count: "1" });
  const [csv, setCsv] = useState("product,batch,manufacturer,reason,source_url,alert_date\n");
  const [notice, setNotice] = useState<string | null>(null);
  const [aidForm, setAidForm] = useState({
    name: "",
    city: "",
    eligibility: "",
    documents: "",
    contact: "",
    source_url: "",
    verified_on: "",
  });

  const professionalList = usePagedSearch(
    professionals,
    (professional) =>
      `${professional.type} ${professional.registration_no} ${professional.council} ${professional.status} ${professional.id} ${professional.user_id} ${professional.created_at}`,
  );
  const reportList = usePagedSearch(
    reports,
    (report) => `${report.product} ${report.batch} ${report.city ?? ""} ${report.note ?? ""} ${report.status} ${report.id}`,
  );
  const aidList = usePagedSearch(
    aid,
    (program) =>
      `${program.name} ${program.city ?? ""} ${program.eligibility} ${program.documents} ${program.contact} ${program.source_url} ${program.verified_on}`,
  );
  const medicineList = usePagedSearch(
    medicines,
    (medicine) =>
      `${medicine.brand_name} ${medicine.salt} ${medicine.strength ?? ""} ${medicine.form ?? ""} ${medicine.source} ${medicine.source_name ?? ""} ${medicine.verified_on ?? ""}`,
  );
  const donorReportList = usePagedSearch(
    donorReports,
    (report) => `${report.status} ${report.reason} ${report.created_at} ${report.id} ${report.donor_user_id} ${report.reporter_user_id}`,
  );
  const collegeList = usePagedSearch(
    colleges,
    (college) => `${college.name} ${college.city ?? ""} ${college.verified ? "verified" : "not verified"}`,
  );
  const quotaList = usePagedSearch(
    quotas,
    (quota) =>
      `${quota.department} ${quota.procedure} year ${quota.year} required ${quota.required_count} ${colleges.find((college) => college.id === quota.college_id)?.name ?? ""} ${quota.college_id}`,
  );

  const loadAll = useCallback(async () => {
    const [overviewData, professionalData, reportData, aidData, medicineData, donorReportData, collegeData, quotaData] =
      await Promise.allSettled([
        api<Overview>("/admin/overview"),
        api<Professional[]>("/admin/professionals?status=pending"),
        api<AlertReport[]>("/admin/alert-reports"),
        api<AidProgram[]>("/aid"),
        api<Medicine[]>("/admin/medicines"),
        api<DonorReport[]>("/admin/donor-reports"),
        api<College[]>("/admin/colleges"),
        api<Quota[]>("/admin/quotas"),
      ]);
    if (overviewData.status === "fulfilled") setOverview(overviewData.value);
    if (professionalData.status === "fulfilled") setProfessionals(professionalData.value);
    if (reportData.status === "fulfilled") setReports(reportData.value);
    if (aidData.status === "fulfilled") setAid(aidData.value);
    if (medicineData.status === "fulfilled") setMedicines(medicineData.value);
    if (donorReportData.status === "fulfilled") setDonorReports(donorReportData.value);
    if (collegeData.status === "fulfilled") setColleges(collegeData.value);
    if (quotaData.status === "fulfilled") setQuotas(quotaData.value);
    const failed = [overviewData, professionalData, reportData, aidData, medicineData, donorReportData, collegeData, quotaData].find(
      (result) => result.status === "rejected",
    );
    if (failed && failed.status === "rejected") {
      setError(failed.reason instanceof Error ? failed.reason.message : "Some data failed to load");
    }
  }, []);

  const checkSession = useCallback(async () => {
    if (!getToken()) {
      setChecked(true);
      return;
    }
    try {
      const current = await api<Me>("/me");
      setMe(current);
      if (current.role === "admin") await loadAll();
    } catch {
      setToken(null);
    } finally {
      setChecked(true);
    }
  }, [loadAll]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const onLogin = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      await checkSession();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login failed");
    } finally {
      setBusy(false);
    }
  };

  const act = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
      setNotice(message);
      await loadAll();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  if (!checked) return <main style={{ padding: 32 }}>Loading…</main>;

  if (!me) {
    return (
      <main style={{ maxWidth: 420, margin: "64px auto", padding: 20 }}>
        <h1>Shifora Admin</h1>
        <form style={card} onSubmit={onLogin}>
          <label>
            Email
            <input style={input} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Password
            <input
              style={input}
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error ? <p style={{ color: "#C62F32" }}>{error}</p> : null}
          <button style={button} disabled={busy} type="submit">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </main>
    );
  }

  if (me.role !== "admin") {
    return (
      <main style={{ maxWidth: 560, margin: "64px auto", padding: 20 }}>
        <div style={card}>
          <h1>Admin access required</h1>
          <p>
            Signed in as {me.email ?? me.id} with role {me.role}. Ask the owner to set your role to admin in the
            database.
          </p>
          <button
            style={ghost}
            onClick={() => {
              setToken(null);
              setMe(null);
            }}
          >
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Shifora Admin</h1>
        <button
          style={ghost}
          onClick={() => {
            setToken(null);
            setMe(null);
          }}
        >
          Sign out
        </button>
      </header>
      {error ? <p style={{ color: "#C62F32" }}>{error}</p> : null}
      {notice ? <p style={{ color: "#1B7F3B" }}>{notice}</p> : null}

      <section style={card}>
        <h2>Overview</h2>
        {overview ? (
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            {Object.entries(overview).map(([key, value]) => (
              <div key={key} style={{ minWidth: 140 }}>
                <div style={{ fontSize: 32, fontWeight: 700 }}>{value}</div>
                <div style={{ color: "#526463" }}>{key.replaceAll("_", " ")}</div>
              </div>
            ))}
          </div>
        ) : (
          <p>No overview data yet.</p>
        )}
      </section>

      <section style={card}>
        <h2>Pending professionals</h2>
        <SearchField label="Search professionals" placeholder="Type, registration number, or council" value={professionalList.query} onChange={professionalList.setQuery} />
        {professionalList.filtered.length === 0 ? <p>{professionalList.query ? "No professionals match your search." : "No pending professionals."}</p> : null}
        {professionalList.pageItems.map((professional) => (
          <div
            key={professional.id}
            style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 0", borderTop: "1px solid #DCE5E6" }}
          >
            <div>
              <strong>{professional.type}</strong> · {professional.registration_no} · {professional.council}
              <div style={{ color: "#526463" }}>{new Date(professional.created_at).toLocaleString()}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                style={button}
                disabled={busy}
                onClick={() =>
                  void act(
                    () => api(`/admin/professionals/${professional.id}/approve`, { method: "POST" }),
                    "Professional approved",
                  )
                }
              >
                Approve
              </button>
              <button
                style={danger}
                disabled={busy}
                onClick={() =>
                  void act(
                    () => api(`/admin/professionals/${professional.id}/reject`, { method: "POST" }),
                    "Professional rejected",
                  )
                }
              >
                Reject
              </button>
            </div>
          </div>
        ))}
        <Pagination page={professionalList.page} totalPages={professionalList.totalPages} total={professionalList.filtered.length} onPage={professionalList.setPage} />
      </section>

      <section style={card}>
        <h2>Import drug alerts (DRAP)</h2>
        <p style={{ color: "#526463" }}>
          Paste CSV with columns product,batch,manufacturer,reason,source_url,alert_date. Only import real alerts
          with a source link and date.
        </p>
        <textarea
          style={{ ...input, minHeight: 140, fontFamily: "monospace" }}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
        />
        <button
          style={button}
          disabled={busy}
          onClick={() =>
            void act(
              () =>
                api("/admin/alerts/import", {
                  method: "POST",
                  body: JSON.stringify({ csv }),
                }),
              "Alerts imported",
            )
          }
        >
          Import alerts
        </button>
        <h3>User reports</h3>
        <SearchField label="Search reports" placeholder="Product, batch, city, note, or status" value={reportList.query} onChange={reportList.setQuery} />
        {reportList.filtered.length === 0 ? <p>{reportList.query ? "No reports match your search." : "No reports."}</p> : null}
        {reportList.pageItems.map((report) => (
          <div key={report.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid #DCE5E6" }}>
            <div>
              <strong>{report.product}</strong> · batch {report.batch} · {report.city ?? ""} · {report.status}
              <div style={{ color: "#526463" }}>{report.note ?? ""}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {["reviewing", "resolved", "dismissed"].map((status) => (
                <button
                  key={status}
                  style={ghost}
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () =>
                        api(`/admin/alert-reports/${report.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ status }),
                        }),
                      `Report marked ${status}`,
                    )
                  }
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        ))}
        <Pagination page={reportList.page} totalPages={reportList.totalPages} total={reportList.filtered.length} onPage={reportList.setPage} />
      </section>

      <section style={card}>
        <h2>Aid programs</h2>
        <SearchField label="Search aid programs" placeholder="Name, city, eligibility, or contact" value={aidList.query} onChange={aidList.setQuery} />
        {aidList.filtered.length === 0 ? <p>{aidList.query ? "No aid programs match your search." : "No aid programs yet."}</p> : null}
        {aidList.pageItems.map((program) => (
          <div key={program.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid #DCE5E6" }}>
            <div>
              <strong>{program.name}</strong> · {program.city ?? ""} · verified {program.verified_on}
              <div style={{ color: "#526463" }}>{program.eligibility}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={ghost} disabled={busy} onClick={() => { setEditingAidId(program.id); setAidForm({ name: program.name, city: program.city ?? "", eligibility: program.eligibility, documents: program.documents, contact: program.contact, source_url: program.source_url, verified_on: program.verified_on }); }}>Edit</button>
              <button style={danger} disabled={busy} onClick={() => void act(() => api(`/admin/aid/${program.id}`, { method: "DELETE" }), "Aid program deleted")}>Delete</button>
            </div>
          </div>
        ))}
        <Pagination page={aidList.page} totalPages={aidList.totalPages} total={aidList.filtered.length} onPage={aidList.setPage} />
        <h3>{editingAidId ? "Edit aid program" : "Add aid program"}</h3>
        {(Object.keys(aidForm) as (keyof typeof aidForm)[]).map((field) => (
          <label key={field}>
            {field.replaceAll("_", " ")}
            <input
              style={input}
              required={field !== "city"}
              type={field === "verified_on" ? "date" : "text"}
              value={aidForm[field]}
              onChange={(e) => setAidForm({ ...aidForm, [field]: e.target.value })}
            />
          </label>
        ))}
        <button
          style={button}
          disabled={busy || !aidForm.name || !aidForm.source_url || !aidForm.verified_on}
          onClick={() =>
            void act(async () => {
              await api(editingAidId ? `/admin/aid/${editingAidId}` : "/admin/aid", {
                method: editingAidId ? "PATCH" : "POST",
                body: JSON.stringify({ ...aidForm, city: aidForm.city || null }),
              });
              setEditingAidId(null);
              setAidForm({ name: "", city: "", eligibility: "", documents: "", contact: "", source_url: "", verified_on: "" });
            }, editingAidId ? "Aid program updated" : "Aid program added")
          }
        >
          {editingAidId ? "Save changes" : "Add program"}
        </button>
        {editingAidId ? (
          <button style={{ ...ghost, marginLeft: 8 }} disabled={busy} onClick={() => { setEditingAidId(null); setAidForm({ name: "", city: "", eligibility: "", documents: "", contact: "", source_url: "", verified_on: "" }); }}>Cancel edit</button>
        ) : null}
      </section>

      <section style={card}>
        <h2>Medicines</h2>
        <p style={{ color: "#526463" }}>
          Curated entries only. Source and verified date are required; sample data cannot be added here.
        </p>
        <SearchField label="Search medicines" placeholder="Brand, salt, strength, form, or source" value={medicineList.query} onChange={medicineList.setQuery} />
        {medicineList.filtered.length === 0 ? <p>{medicineList.query ? "No medicines match your search." : "No medicines yet."}</p> : null}
        {medicineList.pageItems.map((medicine) => (
          <div key={medicine.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid #DCE5E6" }}>
            <div>
              <strong>{medicine.brand_name}</strong> · {medicine.salt} · {medicine.strength ?? ""} · {medicine.form ?? ""}
              <div style={{ color: "#526463" }}>
                {medicine.source_name ?? medicine.source} · verified {medicine.verified_on ?? "-"}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                style={ghost}
                disabled={busy}
                onClick={() => {
                  setEditingMedicineId(medicine.id);
                  setMedicineForm({
                    brand_name: medicine.brand_name,
                    salt: medicine.salt,
                    strength: medicine.strength ?? "",
                    form: medicine.form ?? "",
                    source: medicine.source_name ?? medicine.source,
                    verified_on: medicine.verified_on ?? "",
                  });
                }}
              >
                Edit
              </button>
              <button
                style={danger}
                disabled={busy}
                onClick={() =>
                  void act(() => api(`/admin/medicines/${medicine.id}`, { method: "DELETE" }), "Medicine deleted")
                }
              >
                Delete
              </button>
            </div>
          </div>
        ))}
        <Pagination page={medicineList.page} totalPages={medicineList.totalPages} total={medicineList.filtered.length} onPage={medicineList.setPage} />
        <h3>{editingMedicineId ? "Edit medicine" : "Add medicine"}</h3>
        {(Object.keys(medicineForm) as (keyof typeof medicineForm)[]).map((field) => (
          <label key={field}>
            {field.replaceAll("_", " ")}
            <input
              style={input}
              required={field === "brand_name" || field === "salt" || field === "source" || field === "verified_on"}
              type={field === "verified_on" ? "date" : "text"}
              value={medicineForm[field]}
              onChange={(e) => setMedicineForm({ ...medicineForm, [field]: e.target.value })}
            />
          </label>
        ))}
        <button
          style={button}
          disabled={
            busy ||
            !medicineForm.brand_name ||
            !medicineForm.salt ||
            !medicineForm.source ||
            medicineForm.source.trim().toLowerCase() === "sample" ||
            !medicineForm.verified_on
          }
          onClick={() =>
            void act(
              async () => {
                await api(editingMedicineId ? `/admin/medicines/${editingMedicineId}` : "/admin/medicines", {
                  method: editingMedicineId ? "PATCH" : "POST",
                  body: JSON.stringify({
                    ...medicineForm,
                    strength: medicineForm.strength || null,
                    form: medicineForm.form || null,
                  }),
                });
                setEditingMedicineId(null);
                setMedicineForm({ brand_name: "", salt: "", strength: "", form: "", source: "", verified_on: "" });
              },
              editingMedicineId ? "Medicine updated" : "Medicine added",
            )
          }
        >
          {editingMedicineId ? "Save changes" : "Add medicine"}
        </button>
        {editingMedicineId ? (
          <button
            style={{ ...ghost, marginLeft: 8 }}
            disabled={busy}
            onClick={() => {
              setEditingMedicineId(null);
              setMedicineForm({ brand_name: "", salt: "", strength: "", form: "", source: "", verified_on: "" });
            }}
          >
            Cancel edit
          </button>
        ) : null}
        <p style={{ color: "#526463" }}>
          Bulk import stays available on the API server: python -m app.scripts.import_medicines medicines.csv
        </p>
      </section>

      <section style={card}>
        <h2>Donor reports</h2>
        <SearchField label="Search donor reports" placeholder="Status or reason" value={donorReportList.query} onChange={donorReportList.setQuery} />
        {donorReportList.filtered.length === 0 ? <p>{donorReportList.query ? "No donor reports match your search." : "No donor reports."}</p> : null}
        {donorReportList.pageItems.map((report) => (
          <div key={report.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid #DCE5E6" }}>
            <div>
              <strong>{report.status}</strong> · {new Date(report.created_at).toLocaleString()}
              <div style={{ color: "#526463" }}>{report.reason}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {["reviewing", "resolved", "dismissed"].map((status) => (
                <button
                  key={status}
                  style={ghost}
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () =>
                        api(`/admin/donor-reports/${report.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ status }),
                        }),
                      `Donor report marked ${status}`,
                    )
                  }
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        ))}
        <Pagination page={donorReportList.page} totalPages={donorReportList.totalPages} total={donorReportList.filtered.length} onPage={donorReportList.setPage} />
      </section>

      <section style={card}>
        <h2>Colleges</h2>
        <SearchField label="Search colleges" placeholder="Name, city, or verified" value={collegeList.query} onChange={collegeList.setQuery} />
        {collegeList.filtered.length === 0 ? <p>{collegeList.query ? "No colleges match your search." : "No colleges yet."}</p> : null}
        {collegeList.pageItems.map((college) => (
          <div key={college.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid #DCE5E6" }}>
            <div>
              <strong>{college.name}</strong> · {college.city ?? ""} · {college.verified ? "Verified" : "Not verified"}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={ghost} disabled={busy} onClick={() => void act(() => api(`/admin/colleges/${college.id}`, { method: "PATCH", body: JSON.stringify({ verified: !college.verified }) }), college.verified ? "College unverified" : "College verified")}>
                {college.verified ? "Unverify" : "Verify"}
              </button>
              <button style={ghost} disabled={busy} onClick={() => { setEditingCollegeId(college.id); setCollegeForm({ name: college.name, city: college.city ?? "", verified: college.verified }); }}>Edit</button>
              <button style={danger} disabled={busy} onClick={() => void act(() => api(`/admin/colleges/${college.id}`, { method: "DELETE" }), "College deleted")}>Delete</button>
            </div>
          </div>
        ))}
        <Pagination page={collegeList.page} totalPages={collegeList.totalPages} total={collegeList.filtered.length} onPage={collegeList.setPage} />
        <h3>{editingCollegeId ? "Edit college" : "Add college"}</h3>
        <input style={input} placeholder="Name" value={collegeForm.name} onChange={(e) => setCollegeForm({ ...collegeForm, name: e.target.value })} />
        <input style={input} placeholder="City" value={collegeForm.city} onChange={(e) => setCollegeForm({ ...collegeForm, city: e.target.value })} />
        <label style={{ display: "block", marginBottom: 12 }}>
          <input type="checkbox" checked={collegeForm.verified} onChange={(e) => setCollegeForm({ ...collegeForm, verified: e.target.checked })} /> Verified college
        </label>
        <button style={button} disabled={busy || !collegeForm.name} onClick={() => void act(async () => {
          await api(editingCollegeId ? `/admin/colleges/${editingCollegeId}` : "/admin/colleges", { method: editingCollegeId ? "PATCH" : "POST", body: JSON.stringify({ ...collegeForm, city: collegeForm.city || null }) });
          setEditingCollegeId(null); setCollegeForm({ name: "", city: "", verified: false });
        }, "College saved")}>{editingCollegeId ? "Save college" : "Add college"}</button>
      </section>

      <section style={card}>
        <h2>Department quotas</h2>
        <SearchField label="Search quotas" placeholder="College, department, procedure, or year" value={quotaList.query} onChange={quotaList.setQuery} />
        {quotaList.filtered.length === 0 ? <p>{quotaList.query ? "No quotas match your search." : "No quotas yet."}</p> : null}
        {quotaList.pageItems.map((quota) => (
          <div key={quota.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid #DCE5E6" }}>
            <div>
              <strong>{quota.department}</strong> · {quota.procedure} · Year {quota.year} · Required {quota.required_count}
              <div style={{ color: "#526463" }}>{colleges.find((college) => college.id === quota.college_id)?.name ?? quota.college_id}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={ghost} disabled={busy} onClick={() => { setEditingQuotaId(quota.id); setQuotaForm({ college_id: quota.college_id, year: String(quota.year), department: quota.department, procedure: quota.procedure, required_count: String(quota.required_count) }); }}>Edit</button>
              <button style={danger} disabled={busy} onClick={() => void act(() => api(`/admin/quotas/${quota.id}`, { method: "DELETE" }), "Quota deleted")}>Delete</button>
            </div>
          </div>
        ))}
        <Pagination page={quotaList.page} totalPages={quotaList.totalPages} total={quotaList.filtered.length} onPage={quotaList.setPage} />
        <h3>{editingQuotaId ? "Edit quota" : "Add quota"}</h3>
        <select style={input} value={quotaForm.college_id} onChange={(e) => setQuotaForm({ ...quotaForm, college_id: e.target.value })}>
          <option value="">Select college</option>
          {colleges.map((college) => (<option key={college.id} value={college.id}>{college.name}</option>))}
        </select>
        {(["year", "department", "procedure", "required_count"] as const).map((field) => (
          <input key={field} style={input} placeholder={field.replace("_", " ")} value={quotaForm[field]} onChange={(e) => setQuotaForm({ ...quotaForm, [field]: e.target.value })} />
        ))}
        <button style={button} disabled={busy || !quotaForm.college_id || !quotaForm.department || !quotaForm.procedure} onClick={() => void act(async () => {
          await api(editingQuotaId ? `/admin/quotas/${editingQuotaId}` : "/admin/quotas", { method: editingQuotaId ? "PATCH" : "POST", body: JSON.stringify({ college_id: quotaForm.college_id, year: Number(quotaForm.year), department: quotaForm.department, procedure: quotaForm.procedure, required_count: Number(quotaForm.required_count) }) });
          setEditingQuotaId(null); setQuotaForm({ college_id: "", year: "1", department: "", procedure: "", required_count: "1" });
        }, "Quota saved")}>{editingQuotaId ? "Save quota" : "Add quota"}</button>
      </section>
    </main>
  );
}
