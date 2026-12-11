import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  CalendarDays,
  ClipboardList,
  Compass,
  Database,
  FileText,
  Mail,
  PackageCheck,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";
import IntelligenceManager from "@/components/admin/IntelligenceManager";
import ProductManager from "@/components/admin/ProductManager";
import { AppShellFrame, type AppNavSection } from "@/components/platform/AppShellFrame";

type Props = { setNotice: (n: { kind: "success" | "error" | "info"; text: string }) => void };
type Tab =
  | "overview"
  | "intelligence"
  | "products"
  | "requests"
  | "appointments"
  | "quotations"
  | "payments"
  | "reports"
  | "clients"
  | "settings";

const navGroups: { heading: string; items: { id: Tab; label: string; icon: any }[] }[] = [
  {
    heading: "Feed Directory & Delivery",
    items: [
      { id: "overview", label: "Overview", icon: Activity },
      { id: "intelligence", label: "Intelligence & Data", icon: Database },
      { id: "products", label: "Information Products", icon: PackageCheck },
      { id: "reports", label: "Research & Reports", icon: Search },
    ],
  },
  {
    heading: "Inbound From Users",
    items: [
      { id: "requests", label: "Service Requests", icon: ClipboardList },
      { id: "appointments", label: "Appointments", icon: CalendarDays },
    ],
  },
  {
    heading: "Operations & Governance",
    items: [
      { id: "quotations", label: "Quotations & Invoices", icon: FileText },
      { id: "payments", label: "Payments & Orders", icon: Wallet },
      { id: "clients", label: "Customers & Access", icon: Users },
      { id: "settings", label: "Settings & Audit", icon: Settings },
    ],
  },
];

const statuses = [
  "submitted",
  "under_review",
  "awaiting_customer",
  "quoted",
  "awaiting_payment",
  "paid",
  "approved",
  "in_progress",
  "completed",
  "released",
  "declined",
  "cancelled",
];

const nice = (s: any) => String(s || "—").replaceAll("_", " ");
const when = (s: any) => (s ? new Date(s).toLocaleString() : "—");
const cash = (n: any, c = "GHS") => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: c || "GHS" }).format(Number(n || 0));
  } catch {
    return `${c || "GHS"} ${Number(n || 0).toFixed(2)}`;
  }
};

export default function AdminDashboard({ setNotice }: Props) {
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const [tab, setTab] = useState<Tab>("overview");
  const [authorized, setAuthorized] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [authorizing, setAuthorizing] = useState(false);
  const [authorizationError, setAuthorizationError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Operational datasets
  const [requests, setRequests] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [productOrders, setProductOrders] = useState<any[]>([]);
  const [entitlements, setEntitlements] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Request detail state
  const [selected, setSelected] = useState<any>(null);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [attachments, setAttachments] = useState<any[]>([]);
  const [requestMessages, setRequestMessages] = useState<any[]>([]);
  const [requestActivity, setRequestActivity] = useState<any[]>([]);
  const [requestStatus, setRequestStatus] = useState("submitted");
  const [assignedTo, setAssignedTo] = useState("");
  const [classification, setClassification] = useState("");
  const [notes, setNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("GHS");
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [description, setDescription] = useState("Research, verification and agreed report deliverables");
  const [terms, setTerms] = useState("Payment terms as agreed in this quotation.");

  // Report state
  const [reportTitle, setReportTitle] = useState("");
  const [reportSummary, setReportSummary] = useState("");
  const [reportBody, setReportBody] = useState("");
  const [methodology, setMethodology] = useState("");
  const [limitations, setLimitations] = useState("");
  const [verification, setVerification] = useState("confirmed");
  const [reportStatus, setReportStatus] = useState("draft");

  // Client access management state
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [grantProductId, setGrantProductId] = useState("");
  const [grantReference, setGrantReference] = useState("");

  // Standalone Quotation / Invoice creator state
  const [docForm, setDocForm] = useState({
    document_type: "invoice" as "invoice" | "quotation",
    request_id: "",
    client_key: "",
    customer_name: "",
    customer_email: "",
    user_id: "",
    description: "Business intelligence research, verification and agreed report deliverables",
    amount: "",
    currency: "USD",
    terms: "Payment terms: due within 14 days. Access unlocks in Customer Dashboard once confirmed.",
    send_immediately: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c, d, e, f, g, rec, src, prod, ord, ent, logs] = await Promise.all([
        adminApi.table<any>("infoservice_requests", "select=*&order=created_at.desc&limit=300").catch(() => []),
        adminApi.table<any>("appointments", "select=*&order=created_at.desc&limit=300").catch(() => []),
        adminApi.table<any>("appointment_slots", "select=*&order=starts_at.asc&limit=500").catch(() => []),
        adminApi.table<any>("invoices", "select=*&order=created_at.desc&limit=300").catch(() => []),
        adminApi.table<any>("payment_records", "select=*&order=created_at.desc&limit=300").catch(() => []),
        adminApi.table<any>("reports", "select=*&order=created_at.desc&limit=300").catch(() => []),
        adminApi.table<any>("profiles", "select=*&order=created_at.desc&limit=500").catch(() => []),
        adminApi.table<any>("intelligence_records", "select=id,verification_status,publication_status,next_review_at").catch(() => []),
        adminApi.table<any>("intelligence_sources", "select=id,access_status,is_active").catch(() => []),
        adminApi.table<any>("information_products", "select=id,title,product_status,price,currency").catch(() => []),
        adminApi.table<any>("information_product_orders", "select=*&order=created_at.desc&limit=300").catch(() => []),
        adminApi.table<any>("information_product_entitlements", "select=*&order=created_at.desc&limit=300").catch(() => []),
        adminApi.table<any>("platform_audit_logs", "select=*&order=created_at.desc&limit=100").catch(() => []),
      ]);
      setRequests(a || []);
      setAppointments(b || []);
      setSlots(c || []);
      setInvoices(d || []);
      setPayments(e || []);
      setReports(f || []);
      setProfiles(g || []);
      setRecords(rec || []);
      setSources(src || []);
      setProducts(prod || []);
      setProductOrders(ord || []);
      setEntitlements(ent || []);
      setAuditLogs(logs || []);
    } catch (e: any) {
      noticeRef.current({ kind: "error", text: e?.message || "Could not refresh System Manager data." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authorized) void load();
  }, [load, authorized]);

  async function unlockSystemManager(e: React.FormEvent) {
    e.preventDefault();
    if (!accessCode.trim()) return;
    setAuthorizing(true);
    setAuthorizationError("");
    try {
      const result = await adminApi.authorize(accessCode.trim());
      if (!result?.ok) throw new Error("The access code could not be verified.");
      setAuthorized(true);
      setAccessCode("");
    } catch (error: any) {
      setAuthorizationError(error?.message || "System Manager access could not be verified.");
      adminApi.clearAccessCode();
    } finally {
      setAuthorizing(false);
    }
  }

  const activeRequests = requests.filter((x) => !["completed", "released", "declined", "cancelled"].includes(x.status));
  const pendingDeliveries = requests.filter((x) => ["paid", "in_progress", "completed"].includes(x.status));
  const outstandingInvoices = invoices.filter((x) => ["draft", "issued", "overdue"].includes(x.status));
  const verificationQueueCount = records.filter(
    (r) => ["unverified", "under_review", "requires_further_confirmation"].includes(r.verification_status) || r.publication_status === "review",
  ).length;
  const reviewDueCount = records.filter(
    (r) => r.next_review_at && new Date(r.next_review_at).getTime() <= Date.now() && r.publication_status !== "archived",
  ).length;

  const confirmedRevenueByCurrency = useMemo(() => {
    const totals: Record<string, number> = {};
    productOrders
      .filter((o) => o.payment_status === "paid")
      .forEach((o) => {
        const c = o.currency || "GHS";
        totals[c] = (totals[c] || 0) + Number(o.amount || 0);
      });
    invoices
      .filter((i) => i.status === "paid")
      .forEach((i) => {
        const c = i.currency || "GHS";
        totals[c] = (totals[c] || 0) + Number(i.amount || 0);
      });
    return Object.entries(totals);
  }, [productOrders, invoices]);

  const selectedInvoice = selected ? invoices.find((x) => x.infoservice_request_id === selected.id) : null;
  const visibleRequests = requests.filter(
    (x) =>
      (filter === "all" || x.category === filter || x.status === filter) &&
      [x.full_name, x.email, x.request_summary, x.request_type, x.request_details, x.request_reference]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  const clients = useMemo(() => {
    const m = new Map<string, any>();
    profiles.forEach((p) => {
      const k = (p.email || p.id || "").toLowerCase();
      if (!k) return;
      m.set(k, {
        key: k,
        user_id: p.id,
        name: p.full_name || "Account holder",
        email: p.email || "",
        organization: p.organization || "",
        phone: p.phone || "",
        country: p.country || "",
        account_status: p.account_status || "active",
        requestCount: 0,
        orderCount: 0,
        entitlementCount: 0,
        last: p.created_at,
      });
    });
    requests.forEach((r) => {
      const k = (r.email || r.user_id || r.id).toLowerCase();
      const x = m.get(k) || {
        key: k,
        user_id: r.user_id || null,
        name: r.full_name || "Client",
        email: r.email || "",
        organization: r.organization || "",
        account_status: "guest",
        requestCount: 0,
        orderCount: 0,
        entitlementCount: 0,
        last: r.created_at,
      };
      x.requestCount += 1;
      if (new Date(r.created_at) > new Date(x.last || 0)) x.last = r.created_at;
      m.set(k, x);
    });
    productOrders.forEach((o) => {
      const entry = [...m.values()].find((c) => c.user_id === o.user_id);
      if (entry && o.payment_status === "paid") entry.orderCount += 1;
    });
    entitlements.forEach((e) => {
      const entry = [...m.values()].find((c) => c.user_id === e.user_id);
      if (entry && e.access_status === "active") entry.entitlementCount += 1;
    });
    return [...m.values()].sort((a, b) => new Date(b.last || 0).getTime() - new Date(a.last || 0).getTime());
  }, [requests, profiles, productOrders, entitlements]);

  async function chooseRequest(r: any) {
    setSelected(r);
    setRequestStatus(r.status || "submitted");
    setAssignedTo(r.assigned_to || "");
    setClassification(r.classification || "");
    setNotes(r.assessment_notes || "");
    setInternalNotes(r.internal_notes || "");
    setAmount(r.quoted_amount == null ? "" : String(r.quoted_amount));
    setCurrency(r.currency || "GHS");
    setMsgSubject(`Update on Request ${r.request_reference || r.id.slice(0, 8)} — Amineva Info Solution`);
    setMsgBody("");
    setAttachments([]);
    setRequestMessages([]);
    setRequestActivity([]);

    const [attRows, msgs, acts] = await Promise.all([
      adminApi.table<any>("infoservice_attachments", `select=*&request_id=eq.${r.id}&order=created_at.asc`).catch(() => []),
      adminApi.table<any>("infoservice_messages", `select=*&request_id=eq.${r.id}&order=sent_at.asc`).catch(() => []),
      adminApi.table<any>("request_activity", `select=*&infoservice_request_id=eq.${r.id}&order=created_at.asc`).catch(() => []),
    ]);
    setRequestMessages(msgs || []);
    setRequestActivity(acts || []);
    if (attRows?.length) {
      const signed = await Promise.all(
        attRows.map(async (x: any) => ({ ...x, url: await adminApi.sign(x.storage_path).catch(() => "#") })),
      );
      setAttachments(signed);
    }
  }

  async function saveAssessment() {
    if (!selected) return;
    setBusy(true);
    const basePatch = {
      status: requestStatus,
      assessment_notes: notes || null,
      quoted_amount: amount ? Number(amount) : null,
      currency,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    try {
      try {
        await adminApi.update("infoservice_requests", `id=eq.${selected.id}`, {
          ...basePatch,
          assigned_to: assignedTo.trim() || null,
          classification: classification.trim() || null,
          internal_notes: internalNotes || null,
        });
      } catch (colErr: any) {
        if (/does not exist|schema cache/i.test(String(colErr?.message || ""))) {
          await adminApi.update("infoservice_requests", `id=eq.${selected.id}`, basePatch);
        } else {
          throw colErr;
        }
      }
      setNotice({ kind: "success", text: "Service request assessment saved." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function sendRequestUpdate() {
    if (!selected || !msgSubject.trim() || !msgBody.trim()) {
      setNotice({ kind: "error", text: "Enter a subject and message for the customer." });
      return;
    }
    setBusy(true);
    try {
      await adminApi.send({
        request_id: selected.id,
        subject: msgSubject.trim(),
        body: msgBody.trim(),
      });
      setMsgBody("");
      setNotice({ kind: "success", text: "Customer communication sent and logged." });
      await chooseRequest(selected);
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not send message." });
    } finally {
      setBusy(false);
    }
  }

  async function createQuote() {
    if (!selected || !amount || Number(amount) <= 0) {
      setNotice({ kind: "error", text: "Enter a quotation amount greater than zero." });
      return;
    }
    if (selectedInvoice) {
      setNotice({ kind: "error", text: "A quotation or invoice already exists for this request." });
      return;
    }
    setBusy(true);
    try {
      const [created] = await adminApi.insert<any>("invoices", {
        user_id: selected.user_id || null,
        customer_email: selected.email,
        customer_name: selected.full_name,
        invoice_number: "AGIS-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + crypto.randomUUID().slice(0, 5).toUpperCase(),
        description,
        amount: Number(amount),
        currency,
        status: "draft",
        document_type: "quotation",
        terms,
        infoservice_request_id: selected.id,
        created_by: null,
      });
      await adminApi.update("infoservice_requests", `id=eq.${selected.id}`, {
        status: "quoted",
        quoted_amount: Number(amount),
        currency,
      });
      setInvoices((p) => [created, ...p]);
      setNotice({ kind: "success", text: "Quotation created." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not create quotation." });
    } finally {
      setBusy(false);
    }
  }

  async function createStandaloneDocument(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(docForm.amount);
    if (!docForm.customer_name.trim() || !docForm.customer_email.trim()) {
      setNotice({ kind: "error", text: "Enter recipient name and email address." });
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setNotice({ kind: "error", text: "Enter an amount greater than zero." });
      return;
    }
    setBusy(true);
    try {
      const matchedProfile = profiles.find(
        (p) => String(p.email || "").toLowerCase() === docForm.customer_email.trim().toLowerCase(),
      );
      const isInvoice = docForm.document_type === "invoice";
      const [created] = await adminApi.insert<any>("invoices", {
        user_id: docForm.user_id || matchedProfile?.id || null,
        customer_name: docForm.customer_name.trim(),
        customer_email: docForm.customer_email.trim(),
        invoice_number:
          (isInvoice ? "INV-" : "QTN-") +
          new Date().toISOString().slice(0, 10).replaceAll("-", "") +
          "-" +
          crypto.randomUUID().slice(0, 5).toUpperCase(),
        description: docForm.description.trim() || "Amineva Info Solution service deliverable",
        amount: numericAmount,
        currency: docForm.currency || "USD",
        status: isInvoice ? "issued" : "draft",
        document_type: docForm.document_type,
        terms: docForm.terms.trim() || null,
        due_at: isInvoice ? new Date(Date.now() + 14 * 86400000).toISOString() : null,
        infoservice_request_id: docForm.request_id || null,
        created_by: null,
      });

      if (docForm.request_id) {
        await adminApi
          .update("infoservice_requests", `id=eq.${docForm.request_id}`, {
            status: isInvoice ? "awaiting_payment" : "quoted",
            quoted_amount: numericAmount,
            currency: docForm.currency || "USD",
          })
          .catch(() => undefined);
      }

      if (docForm.send_immediately && created?.id) {
        await adminApi.send({ invoice_id: created.id }).catch(() => undefined);
      }

      setInvoices((prev) => [created, ...prev]);
      setDocForm((prev) => ({
        ...prev,
        request_id: "",
        client_key: "",
        customer_name: "",
        customer_email: "",
        user_id: "",
        amount: "",
      }));
      setNotice({
        kind: "success",
        text: docForm.send_immediately
          ? `${isInvoice ? "Invoice" : "Quotation"} created and emailed to ${created.customer_email}.`
          : `${isInvoice ? "Invoice issued" : "Quotation saved"} (${created.invoice_number}).`,
      });
      await load();
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not create document." });
    } finally {
      setBusy(false);
    }
  }

  async function issueInvoice(i: any) {
    setBusy(true);
    try {
      await adminApi.update("invoices", `id=eq.${i.id}`, {
        document_type: "invoice",
        status: "issued",
        due_at: new Date(Date.now() + 14 * 86400000).toISOString(),
        updated_at: new Date().toISOString(),
      });
      if (i.infoservice_request_id) {
        await adminApi.update("infoservice_requests", `id=eq.${i.infoservice_request_id}`, {
          status: "awaiting_payment",
        });
      }
      setNotice({ kind: "success", text: "Invoice issued to Customer Dashboard." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function sendDoc(i: any) {
    setBusy(true);
    try {
      await adminApi.send({ invoice_id: i.id });
      setNotice({ kind: "success", text: "Document sent to client." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Document could not be emailed." });
    } finally {
      setBusy(false);
    }
  }

  async function recordInvoicePayment(i: any) {
    const ref = window.prompt("Enter verified payment reference (bank, mobile money or authorised arrangement):");
    if (ref === null) return;
    setBusy(true);
    try {
      await adminApi.confirmPayment(i.id, ref.trim() || `MANUAL-${i.id}-${Date.now()}`);
      setNotice({ kind: "success", text: "Payment confirmed and recorded." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function saveReport() {
    if (!selected || !reportTitle.trim() || !reportBody.trim()) {
      setNotice({ kind: "error", text: "Select a request and complete the report title and content." });
      return;
    }
    if (!selected.user_id) {
      setNotice({
        kind: "error",
        text: "This request has no linked customer account. Only registered customers can receive dashboard reports.",
      });
      return;
    }
    if (reportStatus === "released" && selectedInvoice && selectedInvoice.status !== "paid") {
      setNotice({ kind: "error", text: "The linked invoice must be paid before releasing the report." });
      return;
    }
    setBusy(true);
    try {
      await adminApi.insert("reports", {
        user_id: selected.user_id,
        title: reportTitle.trim(),
        summary: reportSummary.trim() || null,
        report_content: { body: reportBody },
        status: reportStatus,
        verification_status: verification,
        methodology: methodology.trim() || null,
        limitations: limitations.trim() || null,
        released_at: reportStatus === "released" ? new Date().toISOString() : null,
        infoservice_request_id: selected.id,
        invoice_id: selectedInvoice?.id || null,
      });
      if (reportStatus === "released") {
        await adminApi.update("infoservice_requests", `id=eq.${selected.id}`, { status: "released" });
      }
      setNotice({
        kind: "success",
        text: reportStatus === "released" ? "Report released to Customer Dashboard." : "Report draft saved.",
      });
      setReportTitle("");
      setReportSummary("");
      setReportBody("");
      setMethodology("");
      setLimitations("");
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not save report." });
    } finally {
      setBusy(false);
    }
  }

  async function updateAppointment(a: any, status: string) {
    setBusy(true);
    try {
      await adminApi.update("appointments", `id=eq.${a.id}`, { status, updated_at: new Date().toISOString() });
      setAppointments((p) => p.map((x) => (x.id === a.id ? { ...x, status } : x)));
      setNotice({ kind: "success", text: "Appointment updated." });
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function toggleCustomerStatus(client: any) {
    if (!client.user_id) return;
    const nextStatus = client.account_status === "suspended" ? "active" : "suspended";
    setBusy(true);
    try {
      await adminApi.update("profiles", `id=eq.${client.user_id}`, { account_status: nextStatus });
      setNotice({ kind: "success", text: `Customer account ${nextStatus}.` });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function toggleEntitlementStatus(ent: any) {
    const nextStatus = ent.access_status === "active" ? "revoked" : "active";
    setBusy(true);
    try {
      await adminApi.update("information_product_entitlements", `id=eq.${ent.id}`, { access_status: nextStatus });
      setNotice({ kind: "success", text: `Entitlement marked ${nextStatus}.` });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function grantClientEntitlement(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClient?.user_id || !grantProductId) return;
    setBusy(true);
    try {
      await adminApi.grantEntitlement({
        user_id: selectedClient.user_id,
        product_id: grantProductId,
        reference: grantReference.trim() || undefined,
      });
      setGrantReference("");
      setNotice({ kind: "success", text: "Authorised product entitlement granted to customer." });
      await load();
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  if (!authorized) {
    return (
      <div className="min-h-screen bg-[#faf9fd] px-4 py-10 text-[#241638]">
        <div className="mx-auto mt-16 max-w-md rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f5f1fc] text-[#5935a8]"><ShieldCheck size={22} /></span>
            <div><h1 className="text-lg font-semibold">System Manager</h1><p className="text-sm text-[#756b84]">Enter your administrator access code.</p></div>
          </div>
          <form onSubmit={unlockSystemManager} className="space-y-3">
            <label htmlFor="system-manager-code" className="block text-sm font-medium">Access code</label>
            <input id="system-manager-code" type="password" autoComplete="current-password" value={accessCode} onChange={(e) => setAccessCode(e.target.value)} className="w-full rounded-lg border border-[#d9d1e5] px-3 py-3 outline-none focus:border-[#7650c8]" required />
            {authorizationError && <p role="alert" className="text-sm text-red-600">{authorizationError}</p>}
            <button type="submit" disabled={authorizing || !accessCode.trim()} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5935a8] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
              {authorizing ? <RefreshCw size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
              {authorizing ? "Verifying…" : "Unlock System Manager"}
            </button>
          </form>
          <Link to="/" className="mt-4 inline-block text-sm font-medium text-[#5935a8] hover:underline">Return to platform</Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#faf9fd]">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#5935a8] border-t-transparent" />
          <p className="text-sm font-medium text-[#241638]">Loading System Manager…</p>
        </div>
      </div>
    );
  }

  const metric = (title: string, value: any, sub: string, Icon: any) => (
    <Card className="border-[#e7e0f0] bg-white shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center justify-between text-sm font-medium text-[#5c5370]">
          <span>{title}</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f5f1fc] text-[#5935a8]">
            <Icon size={17} />
          </span>
        </div>
        <div className="mt-2.5 text-3xl font-bold tracking-tight text-[#241638]">{value}</div>
        <p className="mt-1 text-xs text-[#6f6585]">{sub}</p>
      </CardContent>
    </Card>
  );

  const activeNavItem =
    navGroups.flatMap((g) => g.items).find((item) => item.id === tab) || { label: "Overview" };

  const adminNavSections: AppNavSection[] = navGroups.map((group) => ({
    heading: group.heading,
    items: group.items.map((n) => ({
      id: n.id,
      label: n.label,
      icon: n.icon,
      active: tab === n.id,
      badge: n.id === "appointments" ? appointments.length : n.id === "requests" ? activeRequests.length : undefined,
      onClick: () => setTab(n.id),
    })),
  }));

  return (
    <AppShellFrame
      lockViewport
      homeTo="/admin"
      headerTitle="System Manager"
      headerSubtitle={activeNavItem.label}
      headerActions={
        <div className="flex items-center gap-3">
          <Link to="/directory" className="text-xs font-semibold text-[#5935a8] hover:underline">
            Directory
          </Link>
          {tab !== "intelligence" && tab !== "products" && (
            <button
              type="button"
              onClick={() => void load()}
              className="grid h-8 w-8 place-items-center rounded-lg text-[#5c5370] hover:bg-[#f5f1fc] hover:text-[#241638]"
              title="Refresh data"
              aria-label="Refresh data"
            >
              <RefreshCw size={15} />
            </button>
          )}
        </div>
      }
      navSections={adminNavSections}
      bottomAccount={{
        name: "System Manager",
        subtitle: "Operations",
        onSettingsClick: () => setTab("settings"),
        settingsActive: tab === "settings",
      }}
    >
      <div className="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
          {tab === "intelligence" && <IntelligenceManager setNotice={setNotice} />}
          {tab === "products" && <ProductManager setNotice={setNotice} />}

          {tab === "overview" && (
            <>
              <div>
                <h2 className="text-xl font-semibold">System Manager Operational Overview</h2>
                <p className="text-sm text-muted-foreground">
                  Live counts from stored database records. Zero fabricated metrics or simulated feeds.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {metric("Central Records", records.length, `${records.filter((r) => r.publication_status === "published").length} published · ${verificationQueueCount} in verification`, Database)}
                {metric("Commercial Products", products.length, `${products.filter((p) => p.product_status === "published").length} live in Directory`, PackageCheck)}
                {metric("Service Requests", requests.length, `${activeRequests.length} active · ${pendingDeliveries.length} pending delivery`, ClipboardList)}
                {metric("Confirmed Revenue", confirmedRevenueByCurrency.length ? confirmedRevenueByCurrency.map(([c, v]) => cash(v, c)).join(" · ") : "0.00", `${productOrders.filter((o) => o.payment_status === "paid").length} paid orders · ${invoices.filter((i) => i.status === "paid").length} paid invoices`, Wallet)}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {metric("Customers", profiles.length, `${entitlements.filter((e) => e.access_status === "active").length} active entitlements`, Users)}
                {metric("Freshness Due", reviewDueCount, "Published records past review date", Activity)}
                {metric("Data Sources", sources.length, `${sources.filter((s) => s.access_status === "approved" && s.is_active).length} approved · ${sources.filter((s) => s.connection_status === "connected").length} connected`, Search)}
                {metric("Outstanding Docs", outstandingInvoices.length, "Draft, issued or overdue", FileText)}
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Service Requests</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {requests.slice(0, 6).map((r) => (
                      <button
                        key={r.id}
                        onClick={() => {
                          void chooseRequest(r);
                          setTab("requests");
                        }}
                        className="flex w-full justify-between gap-2 border-b pb-2 text-left"
                      >
                        <span>
                          <b>{r.request_summary || r.request_type || nice(r.category)}</b>
                          <small className="block text-muted-foreground">
                            {r.full_name} · {r.request_reference || r.id.slice(0, 8)} · {when(r.created_at)}
                          </small>
                        </span>
                        <Badge>{nice(r.status)}</Badge>
                      </button>
                    ))}
                    {!requests.length && <p className="text-sm text-muted-foreground">No service requests yet.</p>}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Recent Product Orders</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {productOrders.slice(0, 6).map((o) => (
                      <div key={o.id} className="flex justify-between gap-2 border-b pb-2">
                        <span>
                          <b>{products.find((p) => p.id === o.product_id)?.title || o.product_id.slice(0, 8)}</b>
                          <small className="block text-muted-foreground">
                            {cash(o.amount, o.currency)} · {when(o.created_at)}
                          </small>
                        </span>
                        <Badge variant={o.payment_status === "paid" ? "default" : "outline"}>
                          {nice(o.payment_status)}
                        </Badge>
                      </div>
                    ))}
                    {!productOrders.length && <p className="text-sm text-muted-foreground">No product orders yet.</p>}
                  </CardContent>
                </Card>

                <Card className="xl:col-span-2">
                  <CardHeader>
                    <CardTitle>Recent Appointments ({appointments.length})</CardTitle>
                    <CardDescription>
                      Bookings submitted from the Information Directory (3 random working days per week).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {appointments.slice(0, 6).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setTab("appointments")}
                        className="flex w-full justify-between gap-2 border-b pb-2 text-left"
                      >
                        <span>
                          <b>{a.full_name}</b> · {a.request_type || nice(a.booking_type)}
                          <small className="block text-muted-foreground">
                            {when(slots.find((s) => s.id === a.slot_id)?.starts_at)} · {a.email} · {a.phone}
                          </small>
                        </span>
                        <Badge>{nice(a.status)}</Badge>
                      </button>
                    ))}
                    {!appointments.length && <p className="text-sm text-muted-foreground">No appointments booked yet.</p>}
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {tab === "requests" && (
            <>
              <div>
                <h2 className="text-xl font-semibold">Service Request Management</h2>
                <p className="text-sm text-muted-foreground">
                  Review, classify, assign personnel, communicate, quote, track payment and deliver reports.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  className="h-9 rounded border bg-background px-3 text-sm"
                  placeholder="Search reference, client or request"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <select
                  className="h-9 rounded border bg-background px-2 text-sm"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All requests</option>
                  <option value="trade_supplier_verification">Trade &amp; Supplier Intelligence</option>
                  <option value="info_report_verification">Verification &amp; Bespoke Research</option>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      Status: {nice(s)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 xl:grid-cols-[minmax(270px,.8fr)_minmax(0,1.2fr)]">
                <Card>
                  <CardHeader>
                    <CardTitle>Request Queue ({visibleRequests.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="max-h-[75vh] space-y-2 overflow-auto">
                    {visibleRequests.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => void chooseRequest(r)}
                        className={`w-full rounded border p-3 text-left ${
                          selected?.id === r.id ? "border-primary bg-primary/5" : "hover:bg-muted"
                        }`}
                      >
                        <div className="flex justify-between gap-2">
                          <b>{r.request_reference || r.full_name}</b>
                          <Badge>{nice(r.status)}</Badge>
                        </div>
                        <p className="text-sm">{r.request_summary || r.request_type || nice(r.category)}</p>
                        <small className="text-muted-foreground">
                          {r.full_name} · {r.email} {r.assigned_to ? `· Assigned: ${r.assigned_to}` : ""}
                        </small>
                      </button>
                    ))}
                    {!visibleRequests.length && <p className="text-sm text-muted-foreground">No matching requests.</p>}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{selected ? "Fulfilment & Assessment" : "Select a request"}</CardTitle>
                    <CardDescription>
                      {selected ? `${selected.full_name} · ${selected.email}` : "Choose a request from the queue."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {selected ? (
                      <div className="space-y-4">
                        <div className="rounded bg-muted p-3">
                          <small>
                            {nice(selected.category)} · {selected.request_reference || selected.id}
                          </small>
                          <h3 className="font-semibold">{selected.request_summary || selected.request_type}</h3>
                          <p className="mt-2 whitespace-pre-wrap text-sm">{selected.request_details}</p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <label className="block text-xs font-medium">
                            Status
                            <select
                              className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                              value={requestStatus}
                              onChange={(e) => setRequestStatus(e.target.value)}
                            >
                              {statuses.map((s) => (
                                <option key={s} value={s}>
                                  {nice(s)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block text-xs font-medium">
                            Assigned personnel
                            <input
                              className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                              value={assignedTo}
                              onChange={(e) => setAssignedTo(e.target.value)}
                              placeholder="Analyst name"
                            />
                          </label>
                          <label className="block text-xs font-medium">
                            Classification
                            <input
                              className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                              value={classification}
                              onChange={(e) => setClassification(e.target.value)}
                              placeholder="e.g. Supplier Verification"
                            />
                          </label>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block text-xs font-medium">
                            Assessment notes
                            <textarea
                              className="mt-1 w-full rounded border bg-background p-2 text-sm"
                              rows={3}
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                            />
                          </label>
                          <label className="block text-xs font-medium">
                            Internal operational notes
                            <textarea
                              className="mt-1 w-full rounded border bg-background p-2 text-sm"
                              rows={3}
                              value={internalNotes}
                              onChange={(e) => setInternalNotes(e.target.value)}
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-xs font-medium">
                            Quotation amount
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                              value={amount}
                              onChange={(e) => setAmount(e.target.value)}
                            />
                          </label>
                          <label className="text-xs font-medium">
                            Currency
                            <select
                              className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                              value={currency}
                              onChange={(e) => setCurrency(e.target.value)}
                            >
                              {["GHS", "USD", "EUR", "GBP"].map((c) => (
                                <option key={c}>{c}</option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button onClick={saveAssessment} disabled={busy}>
                            Save Assessment
                          </Button>
                          <Button variant="outline" onClick={() => setTab("reports")}>
                            Prepare Deliverable Report
                          </Button>
                        </div>

                        <div className="border-t pt-3">
                          <b className="text-sm">Client Attachments</b>
                          {attachments.map((a) => (
                            <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="block text-sm text-primary underline">
                              {a.file_name}
                            </a>
                          ))}
                          {!attachments.length && <p className="text-xs text-muted-foreground">No attachments.</p>}
                        </div>

                        <div className="space-y-2 border-t pt-3">
                          <b className="text-sm">Customer Communication &amp; Info Requests</b>
                          <div className="max-h-40 space-y-1.5 overflow-auto">
                            {requestMessages.map((m) => (
                              <div key={m.id} className="rounded bg-muted/50 p-2 text-xs">
                                <b>{m.subject}</b> · {when(m.sent_at)}
                                <p className="whitespace-pre-wrap">{m.body}</p>
                              </div>
                            ))}
                            {requestActivity.map((a) => (
                              <div key={a.id} className="rounded border p-2 text-xs">
                                <b>Customer reply</b> · {when(a.created_at)}
                                <p className="whitespace-pre-wrap">{a.message}</p>
                              </div>
                            ))}
                          </div>
                          <input
                            className="h-9 w-full rounded border bg-background px-2 text-sm"
                            placeholder="Message subject"
                            value={msgSubject}
                            onChange={(e) => setMsgSubject(e.target.value)}
                          />
                          <textarea
                            className="w-full rounded border bg-background p-2 text-sm"
                            rows={2}
                            placeholder="Request additional information or send status update to Customer Dashboard & email"
                            value={msgBody}
                            onChange={(e) => setMsgBody(e.target.value)}
                          />
                          <Button size="sm" variant="outline" onClick={sendRequestUpdate} disabled={busy}>
                            <Mail className="mr-1.5 h-3.5 w-3.5" /> Send Message
                          </Button>
                        </div>

                        <div className="space-y-2 border-t pt-3">
                          <b className="text-sm">Quotation &amp; Invoice</b>
                          <input
                            className="h-9 w-full rounded border bg-background px-2 text-sm"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                          />
                          <textarea
                            className="w-full rounded border bg-background p-2 text-sm"
                            rows={2}
                            value={terms}
                            onChange={(e) => setTerms(e.target.value)}
                          />
                          {selectedInvoice ? (
                            <p className="text-sm">
                              Linked document: <b>{selectedInvoice.invoice_number}</b> ({nice(selectedInvoice.document_type)} ·{" "}
                              {nice(selectedInvoice.status)})
                            </p>
                          ) : (
                            <Button variant="outline" onClick={createQuote} disabled={busy || !amount}>
                              Save Quotation Draft
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Select a request to manage.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {tab === "appointments" && (
            <Card>
              <CardHeader>
                <CardTitle>Appointments ({appointments.length})</CardTitle>
                <CardDescription>
                  3 random working days (Mon–Fri) per working week with no repeats. Incoming bookings appear here.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {appointments.map((a) => (
                  <div key={a.id} className="flex flex-wrap justify-between gap-3 border-b pb-3">
                    <div>
                      <b>{a.full_name}</b>
                      <p className="text-sm text-muted-foreground">
                        {a.email} · {a.phone}
                      </p>
                      <p className="text-sm">
                        {when(slots.find((s) => s.id === a.slot_id)?.starts_at)} · {a.duration_minutes} min ·{" "}
                        {nice(a.booking_type)}
                      </p>
                      {(a.service_category || a.request_type) && (
                        <p className="text-xs text-muted-foreground">
                          {nice(a.service_category)}
                          {a.request_type ? ` · ${a.request_type}` : ""}
                        </p>
                      )}
                      <small>
                        {a.currency} {Number(a.amount || 0).toFixed(2)} · payment {nice(a.payment_status)}
                      </small>
                      <p className="mt-1 text-sm">{a.description}</p>
                      {a.additional_information && (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
                          {a.additional_information}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{nice(a.status)}</Badge>
                      <select
                        className="h-9 rounded border bg-background px-2"
                        value={a.status}
                        onChange={(e) => void updateAppointment(a, e.target.value)}
                      >
                        {["pending", "confirmed", "declined", "cancelled", "completed"].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
                {!appointments.length && <p className="text-sm text-muted-foreground">No appointments booked.</p>}
              </CardContent>
            </Card>
          )}

          {tab === "quotations" && (
            <div className="grid gap-5 xl:grid-cols-[420px_minmax(0,1fr)]">
              <Card className="h-fit border-[#e7e0f0] bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Create Quotation or Invoice</CardTitle>
                  <CardDescription>
                    Issue commercial invoices or service quotations directly to registered customer accounts and email.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form className="space-y-3" onSubmit={createStandaloneDocument}>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-xs font-medium">
                        Document type
                        <select
                          className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                          value={docForm.document_type}
                          onChange={(e) =>
                            setDocForm((p) => ({ ...p, document_type: e.target.value as "invoice" | "quotation" }))
                          }
                        >
                          <option value="invoice">Invoice (Payment Due)</option>
                          <option value="quotation">Quotation (Draft Proposal)</option>
                        </select>
                      </label>
                      <label className="block text-xs font-medium">
                        Linked Service Request
                        <select
                          className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                          value={docForm.request_id}
                          onChange={(e) => {
                            const req = requests.find((r) => r.id === e.target.value);
                            setDocForm((p) => ({
                              ...p,
                              request_id: e.target.value,
                              customer_name: req?.full_name || p.customer_name,
                              customer_email: req?.email || p.customer_email,
                              user_id: req?.user_id || p.user_id,
                              amount: req?.quoted_amount != null ? String(req.quoted_amount) : p.amount,
                              currency: req?.currency || p.currency,
                            }));
                          }}
                        >
                          <option value="">Standalone document</option>
                          {requests.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.request_reference || r.id.slice(0, 8)} · {r.full_name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block text-xs font-medium">
                      Select Registered Customer (optional)
                      <select
                        className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                        value={docForm.client_key}
                        onChange={(e) => {
                          const c = clients.find((item) => item.key === e.target.value);
                          setDocForm((p) => ({
                            ...p,
                            client_key: e.target.value,
                            customer_name: c?.name || p.customer_name,
                            customer_email: c?.email || p.customer_email,
                            user_id: c?.user_id || p.user_id,
                          }));
                        }}
                      >
                        <option value="">Choose customer account or enter manually below</option>
                        {clients.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.name} ({c.email})
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block text-xs font-medium">
                        Customer name
                        <input
                          required
                          className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-sm"
                          value={docForm.customer_name}
                          onChange={(e) => setDocForm((p) => ({ ...p, customer_name: e.target.value }))}
                          placeholder="Full name or company"
                        />
                      </label>
                      <label className="block text-xs font-medium">
                        Customer email
                        <input
                          required
                          type="email"
                          className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-sm"
                          value={docForm.customer_email}
                          onChange={(e) => setDocForm((p) => ({ ...p, customer_email: e.target.value }))}
                          placeholder="client@company.com"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-xs font-medium">
                        Amount
                        <input
                          required
                          type="number"
                          min="0.01"
                          step="0.01"
                          className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-sm"
                          value={docForm.amount}
                          onChange={(e) => setDocForm((p) => ({ ...p, amount: e.target.value }))}
                          placeholder="250.00"
                        />
                      </label>
                      <label className="block text-xs font-medium">
                        Currency
                        <select
                          className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                          value={docForm.currency}
                          onChange={(e) => setDocForm((p) => ({ ...p, currency: e.target.value }))}
                        >
                          {["USD", "GHS", "EUR", "GBP"].map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block text-xs font-medium">
                      Description / Scope
                      <input
                        required
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-sm"
                        value={docForm.description}
                        onChange={(e) => setDocForm((p) => ({ ...p, description: e.target.value }))}
                      />
                    </label>

                    <label className="block text-xs font-medium">
                      Terms &amp; Delivery Notes
                      <textarea
                        rows={2}
                        className="mt-1 w-full rounded border bg-background p-2 text-sm"
                        value={docForm.terms}
                        onChange={(e) => setDocForm((p) => ({ ...p, terms: e.target.value }))}
                      />
                    </label>

                    <label className="flex items-center gap-2 text-xs font-medium text-[#4b3a5a]">
                      <input
                        type="checkbox"
                        checked={docForm.send_immediately}
                        onChange={(e) => setDocForm((p) => ({ ...p, send_immediately: e.target.checked }))}
                      />
                      Email document to customer immediately upon creation
                    </label>

                    <Button type="submit" disabled={busy} className="w-full bg-[#7650c8] text-white hover:bg-[#5935a8]">
                      <FileText className="mr-1.5 h-4 w-4" />
                      {busy
                        ? "Creating…"
                        : docForm.document_type === "invoice"
                          ? "Create & Issue Invoice"
                          : "Save Quotation"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="border-[#e7e0f0] bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Quotations &amp; Invoices ({invoices.length})</CardTitle>
                  <CardDescription>
                    Issue draft quotations into customer invoices, send email copies, and record verified payments.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {invoices.map((i) => (
                    <div key={i.id} className="flex flex-wrap justify-between gap-3 rounded-lg border border-[#f0ebf6] p-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="text-sm text-[#241638]">{i.invoice_number}</b>
                          <Badge variant={i.status === "paid" ? "default" : "outline"}>{nice(i.status)}</Badge>
                          <Badge variant="secondary">{nice(i.document_type || "invoice")}</Badge>
                        </div>
                        <p className="mt-1 text-sm font-medium">
                          {i.customer_name} · <span className="text-muted-foreground">{i.customer_email}</span>
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {i.description} · <b className="text-[#5935a8]">{cash(i.amount, i.currency)}</b>
                        </p>
                        <small className="text-xs text-muted-foreground">
                          Created {when(i.created_at)}
                          {i.due_at ? ` · Due ${when(i.due_at)}` : ""}
                        </small>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {i.document_type === "quotation" && i.status === "draft" && (
                          <Button size="sm" variant="outline" onClick={() => void issueInvoice(i)} disabled={busy}>
                            Issue Invoice
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => void sendDoc(i)} disabled={busy || i.status === "paid"}>
                          <Mail className="mr-1 h-4 w-4" /> Send
                        </Button>
                        {["issued", "overdue"].includes(i.status) && (
                          <Button size="sm" onClick={() => void recordInvoicePayment(i)} disabled={busy}>
                            Record Payment
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {!invoices.length && (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      No quotations or invoices created yet. Use the form on the left to issue your first invoice or quotation.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "payments" && (
            <div className="grid gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Information Product Orders</CardTitle>
                  <CardDescription>Self-Service Stripe Checkout orders and payment status.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {productOrders.map((o) => (
                    <div key={o.id} className="flex justify-between border-b pb-2 text-sm">
                      <div>
                        <b>{products.find((p) => p.id === o.product_id)?.title || o.product_id.slice(0, 8)}</b>
                        <p className="text-xs text-muted-foreground">
                          {cash(o.amount, o.currency)} · {o.stripe_payment_intent_id || o.id.slice(0, 10)}
                        </p>
                        <small className="text-xs text-muted-foreground">{when(o.paid_at || o.created_at)}</small>
                      </div>
                      <Badge variant={o.payment_status === "paid" ? "default" : "outline"}>{nice(o.payment_status)}</Badge>
                    </div>
                  ))}
                  {!productOrders.length && <p className="text-sm text-muted-foreground">No product orders recorded.</p>}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Service Payment Ledger</CardTitle>
                  <CardDescription>Verified payments linked to Service Request invoices.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {payments.map((p) => (
                    <div key={p.id} className="flex justify-between border-b pb-2 text-sm">
                      <div>
                        <b>{cash(p.amount, p.currency)}</b>
                        <p className="text-xs text-muted-foreground">
                          Invoice {invoices.find((i) => i.id === p.invoice_id)?.invoice_number || p.invoice_id}
                        </p>
                        <small className="text-xs text-muted-foreground">
                          {p.provider} · {p.provider_reference || "—"} · {when(p.created_at)}
                        </small>
                      </div>
                      <Badge>{nice(p.status)}</Badge>
                    </div>
                  ))}
                  {!payments.length && <p className="text-sm text-muted-foreground">No service payments recorded.</p>}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "reports" && (
            <div className="grid gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Prepare &amp; Deliver Research Report</CardTitle>
                  <CardDescription>
                    Release completed reports to the linked customer’s Customer Dashboard (requires paid invoice if billed).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <select
                    className="h-10 w-full rounded border bg-background px-2"
                    value={selected?.id || ""}
                    onChange={(e) => {
                      const r = requests.find((x) => x.id === e.target.value);
                      if (r) void chooseRequest(r);
                    }}
                  >
                    <option value="">Select client Service Request</option>
                    {requests.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.request_reference || r.id.slice(0, 8)} · {r.full_name} · {r.request_summary || nice(r.category)}
                      </option>
                    ))}
                  </select>
                  <input
                    className="h-10 w-full rounded border bg-background px-2"
                    placeholder="Report title"
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                  />
                  <textarea
                    className="w-full rounded border bg-background p-2"
                    rows={2}
                    placeholder="Executive summary"
                    value={reportSummary}
                    onChange={(e) => setReportSummary(e.target.value)}
                  />
                  <textarea
                    className="w-full rounded border bg-background p-2"
                    rows={7}
                    placeholder="Research findings, evidence and analysis"
                    value={reportBody}
                    onChange={(e) => setReportBody(e.target.value)}
                  />
                  <textarea
                    className="w-full rounded border bg-background p-2"
                    rows={2}
                    placeholder="Methodology"
                    value={methodology}
                    onChange={(e) => setMethodology(e.target.value)}
                  />
                  <textarea
                    className="w-full rounded border bg-background p-2"
                    rows={2}
                    placeholder="Limitations & unknowns"
                    value={limitations}
                    onChange={(e) => setLimitations(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="h-10 w-full rounded border bg-background px-2"
                      value={verification}
                      onChange={(e) => setVerification(e.target.value)}
                    >
                      {["confirmed", "contradicted", "unverified", "inconclusive", "requires_further_confirmation"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <select
                      className="h-10 w-full rounded border bg-background px-2"
                      value={reportStatus}
                      onChange={(e) => setReportStatus(e.target.value)}
                    >
                      <option value="draft">Draft</option>
                      <option value="review">Quality Review</option>
                      <option value="released">Release to Customer Dashboard</option>
                    </select>
                  </div>
                  <Button onClick={saveReport} disabled={busy || !selected}>
                    Save Report
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Existing Reports</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {reports.map((r) => (
                    <div key={r.id} className="border-b pb-2">
                      <b>{r.title}</b>
                      <p className="text-sm text-muted-foreground">{r.summary}</p>
                      <small>
                        {nice(r.status)} · {nice(r.verification_status)} · {when(r.created_at)}
                      </small>
                    </div>
                  ))}
                  {!reports.length && <p className="text-sm text-muted-foreground">No reports created.</p>}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "clients" && (
            <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
              <Card>
                <CardHeader>
                  <CardTitle>Customer Accounts ({clients.length})</CardTitle>
                  <CardDescription>
                    Registered accounts, organisations, purchase counts and service requests.
                  </CardDescription>
                </CardHeader>
                <CardContent className="max-h-[680px] space-y-2 overflow-auto">
                  {clients.map((c) => (
                    <button
                      key={c.key}
                      onClick={() => setSelectedClient(c)}
                      className={`flex w-full justify-between rounded border p-3 text-left ${
                        selectedClient?.key === c.key ? "border-primary bg-primary/5" : "hover:bg-muted"
                      }`}
                    >
                      <div>
                        <b>{c.name}</b>
                        {c.organization && <span className="ml-2 text-xs text-muted-foreground">({c.organization})</span>}
                        <p className="text-xs text-muted-foreground">{c.email || "No email"}</p>
                        <small className="text-xs text-muted-foreground">
                          {c.entitlementCount} active entitlement(s) · {c.orderCount} paid order(s) · {c.requestCount} request(s)
                        </small>
                      </div>
                      <Badge variant={c.account_status === "active" ? "default" : "outline"}>
                        {nice(c.account_status)}
                      </Badge>
                    </button>
                  ))}
                  {!clients.length && <p className="text-sm text-muted-foreground">No customer records yet.</p>}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{selectedClient ? selectedClient.name : "Select a customer"}</CardTitle>
                  <CardDescription>
                    {selectedClient ? selectedClient.email : "Inspect entitlements, purchases and account status."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {selectedClient ? (
                    <div className="space-y-4">
                      {selectedClient.user_id && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-muted p-3 text-xs">
                          <div>
                            <b>Account Status:</b> {nice(selectedClient.account_status)}
                            {selectedClient.country ? ` · ${selectedClient.country}` : ""}
                          </div>
                          <Button size="sm" variant="outline" onClick={() => void toggleCustomerStatus(selectedClient)} disabled={busy}>
                            {selectedClient.account_status === "suspended" ? "Activate Account" : "Suspend Account"}
                          </Button>
                        </div>
                      )}

                      <div>
                        <b className="text-sm">Customer Entitlements</b>
                        <div className="mt-2 space-y-2">
                          {entitlements
                            .filter((e) => e.user_id === selectedClient.user_id)
                            .map((ent) => (
                              <div key={ent.id} className="flex items-center justify-between rounded border p-2 text-xs">
                                <div>
                                  <b>{products.find((p) => p.id === ent.product_id)?.title || ent.product_id}</b>
                                  <div className="text-muted-foreground">
                                    Granted {new Date(ent.granted_at).toLocaleDateString()} ·{" "}
                                    {ent.expires_at ? `Expires ${new Date(ent.expires_at).toLocaleDateString()}` : "Ongoing"}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge>{ent.access_status}</Badge>
                                  <Button size="sm" variant="outline" onClick={() => void toggleEntitlementStatus(ent)} disabled={busy}>
                                    {ent.access_status === "active" ? "Revoke" : "Restore"}
                                  </Button>
                                </div>
                              </div>
                            ))}
                          {!entitlements.some((e) => e.user_id === selectedClient.user_id) && (
                            <p className="text-xs text-muted-foreground">No product entitlements yet.</p>
                          )}
                        </div>
                      </div>

                      {selectedClient.user_id && (
                        <form onSubmit={grantClientEntitlement} className="space-y-2 border-t pt-3">
                          <b className="text-sm">Grant Authorised Entitlement</b>
                          <p className="text-xs text-muted-foreground">
                            Only for explicitly authorised commercial or institutional payment arrangements.
                          </p>
                          <select
                            className="h-9 w-full rounded border bg-background px-2 text-sm"
                            value={grantProductId}
                            onChange={(e) => setGrantProductId(e.target.value)}
                            required
                          >
                            <option value="">Select published product</option>
                            {products
                              .filter((p) => p.product_status === "published")
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.title} ({p.currency} {p.price})
                                </option>
                              ))}
                          </select>
                          <input
                            className="h-9 w-full rounded border bg-background px-2 text-sm"
                            placeholder="Authorised invoice / bank reference"
                            value={grantReference}
                            onChange={(e) => setGrantReference(e.target.value)}
                          />
                          <Button size="sm" type="submit" disabled={busy || !grantProductId}>
                            Grant Product Access
                          </Button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Select a customer on the left.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "settings" && (
            <div className="grid gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Platform Architecture &amp; Controls</CardTitle>
                  <CardDescription>Amineva Info Solution active rules.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>
                    <b>Two Customer Channels:</b> 1) Self-Service (Information Directory purchases) &amp; 2) Service
                    Request (Commissioned research &amp; verification).
                  </p>
                  <p>
                    <b>Customer Delivery:</b> Customer Dashboard opens paid entitlements &amp; commissioned deliverables
                    strictly per account.
                  </p>
                  <p>
                    <b>Verification Gate:</b> Central records and linked commercial products require verified status
                    with an approved source before publication.
                  </p>
                  <p>
                    <b>Payment Verification:</b> Stripe Checkout webhooks and verified Paystack/manual ledger confirmations
                    control entitlement issuance.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>System Manager Audit Trail</CardTitle>
                  <CardDescription>Recent administrative operations logged server-side.</CardDescription>
                </CardHeader>
                <CardContent className="max-h-96 space-y-2 overflow-auto">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="border-b pb-2 text-xs">
                      <b>{l.action}</b> · {l.entity_type}
                      <div className="text-muted-foreground">
                        {l.actor_type} · {when(l.created_at)}
                      </div>
                    </div>
                  ))}
                  {!auditLogs.length && <p className="text-xs text-muted-foreground">No audit entries logged yet.</p>}
                </CardContent>
              </Card>
            </div>
          )}
      </div>
    </AppShellFrame>
  );
}
