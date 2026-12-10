import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Bookmark,
  CheckCircle2,
  ClipboardList,
  Compass,
  CreditCard,
  Database,
  Download,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  PackageCheck,
  RefreshCw,
  Repeat,
  Send,
  Settings,
  Trash2,
} from "lucide-react";
import { backend } from "@/lib/backend";
import { Brand } from "./HomePage";
import { formatMoney, niceLabel, type Notice } from "./types";

type DashTab =
  | "overview"
  | "my-information"
  | "my-reports"
  | "service-requests"
  | "subscriptions"
  | "transactions"
  | "saved"
  | "notifications"
  | "account";

const VALID_TABS: DashTab[] = [
  "overview",
  "my-information",
  "my-reports",
  "service-requests",
  "subscriptions",
  "transactions",
  "saved",
  "notifications",
  "account",
];

function StatusPill({ value }: { value: string }) {
  const v = (value || "submitted").toLowerCase().replaceAll("_", " ");
  return <span className={`status status-${v.replaceAll(" ", "-")}`}>{v}</span>;
}

function downloadTextFile(filename: string, content: string, mime = "application/json") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return `"${s.replaceAll('"', '""')}"`;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
}

function DeliverableViewer({
  product,
  onClose,
}: {
  product: { id: string; title: string; description: string; delivery_format: string; content: any };
  onClose: () => void;
}) {
  const raw = product.content || {};
  const recordsArray: Record<string, unknown>[] | null = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.records)
      ? raw.records
      : Array.isArray(raw?.items)
        ? raw.items
        : Array.isArray(raw?.entries)
          ? raw.entries
          : null;

  const columns = useMemo(() => {
    if (!recordsArray?.length) return [];
    return Array.from(new Set(recordsArray.flatMap((r) => (r && typeof r === "object" ? Object.keys(r) : [])))).slice(
      0,
      8,
    );
  }, [recordsArray]);

  return (
    <div className="mt-5 rounded-xl border border-[#d8c8ee] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0ebf6] pb-4">
        <div>
          <span className="eyebrow">UNLOCKED INFORMATION DELIVERABLE</span>
          <h3 className="mt-1 text-xl font-bold text-[#20283a]">{product.title}</h3>
          <p className="mt-1 text-xs text-[#6b7080]">{product.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {recordsArray && recordsArray.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => downloadTextFile(`${product.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`, toCsv(recordsArray), "text/csv")}
            >
              <Download size={14} /> Export CSV
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => downloadTextFile(`${product.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`, JSON.stringify(raw, null, 2))}
          >
            <Download size={14} /> Download JSON
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => window.print()}>
            Print / PDF
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      {recordsArray && recordsArray.length > 0 && columns.length > 0 ? (
        <div className="table-wrap mt-4">
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c}>{niceLabel(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recordsArray.map((row, i) => (
                <tr key={i}>
                  {columns.map((col) => {
                    const val = (row as any)[col];
                    return (
                      <td key={col} style={{ whiteSpace: "normal" }}>
                        {val == null ? "—" : typeof val === "object" ? JSON.stringify(val) : String(val)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : typeof raw === "string" ? (
        <div className="report-body mt-4">{raw}</div>
      ) : raw?.report || raw?.body || raw?.content ? (
        <div className="report-body mt-4">{String(raw.report || raw.body || raw.content)}</div>
      ) : (
        <pre className="mt-4 max-h-[520px] overflow-auto whitespace-pre-wrap rounded-lg bg-[#fbfaf7] p-4 text-xs text-[#20283a]">
          {JSON.stringify(raw, null, 2)}
        </pre>
      )}
    </div>
  );
}

export function CustomerDashboard({
  user,
  setUser,
  setNotice,
}: {
  user: any;
  setUser: (u: any) => void;
  setNotice: (n: Notice) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const queryParams = new URLSearchParams(location.search);
  const requestedTab = queryParams.get("tab") as DashTab | null;
  const purchaseSuccess = queryParams.get("purchase") === "success";
  const invoicePaidSuccess = queryParams.get("invoice_paid") === "success";

  const [tab, setTab] = useState<DashTab>(
    requestedTab && VALID_TABS.includes(requestedTab) ? requestedTab : "overview",
  );
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  const [entitlements, setEntitlements] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [discovery, setDiscovery] = useState<any[]>([]);
  const [savedItems, setSavedItems] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);

  const [openedProduct, setOpenedProduct] = useState<any>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [receiptItem, setReceiptItem] = useState<any>(null);

  // Request detail / customer reply
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [requestMessages, setRequestMessages] = useState<any[]>([]);
  const [requestActivity, setRequestActivity] = useState<any[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Account settings state
  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);

  useEffect(() => {
    if (requestedTab && VALID_TABS.includes(requestedTab)) setTab(requestedTab);
  }, [requestedTab]);

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const uid = user.id;
      const [ord, ent, reqs, reps, invs, pays, disc, saved, notifs, profRows] = await Promise.all([
        backend
          .table<any>(
            "information_product_orders",
            `select=*,information_products(id,title,description,product_type,geography,delivery_format,pricing_method,access_duration_days,last_verified_at)&user_id=eq.${uid}&order=created_at.desc`,
          )
          .catch(() => []),
        backend
          .table<any>(
            "information_product_entitlements",
            `select=*,information_products(id,title,description,product_type,geography,delivery_format,pricing_method,access_duration_days,last_verified_at)&user_id=eq.${uid}&order=granted_at.desc`,
          )
          .catch(() => []),
        backend.table<any>("infoservice_requests", `select=*&user_id=eq.${uid}&order=created_at.desc`).catch(() => []),
        backend.table<any>("reports", `select=*&user_id=eq.${uid}&status=eq.released&order=created_at.desc`).catch(() => []),
        backend.table<any>("invoices", `select=*&user_id=eq.${uid}&order=created_at.desc`).catch(() => []),
        backend.table<any>("payment_records", `select=*&user_id=eq.${uid}&order=created_at.desc`).catch(() => []),
        backend.table<any>("discovery_runs", `select=*&user_id=eq.${uid}&order=created_at.desc`).catch(() => []),
        backend.table<any>("customer_saved_items", `select=*&user_id=eq.${uid}&order=created_at.desc`).catch(() => []),
        backend.table<any>("customer_notifications", `select=*&user_id=eq.${uid}&order=created_at.desc&limit=50`).catch(() => []),
        backend.table<any>("profiles", `select=*&id=eq.${uid}&limit=1`).catch(() => []),
      ]);

      setOrders(ord || []);
      setEntitlements(ent || []);
      setRequests(reqs || []);
      setReports(reps || []);
      setInvoices(invs || []);
      setPayments(pays || []);
      setDiscovery(disc || []);
      setSavedItems(saved || []);
      setNotifications(notifs || []);

      const prof = profRows?.[0] || null;
      setProfile(prof);
      setFullName(String(prof?.full_name || user?.user_metadata?.full_name || ""));
      setOrganization(String(prof?.organization || ""));
      setPhone(String(prof?.phone || ""));
      setCountry(String(prof?.country || ""));
    } catch (e: any) {
      noticeRef.current({ kind: "error", text: e.message || "Could not load your Customer Dashboard." });
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.user_metadata?.full_name]);

  useEffect(() => {
    void load();
  }, [load]);

  const paidOrders = useMemo(() => orders.filter((o) => o.payment_status === "paid"), [orders]);
  const activeEntitlements = useMemo(
    () =>
      entitlements.filter(
        (e) => e.access_status === "active" && (!e.expires_at || new Date(e.expires_at).getTime() > Date.now()),
      ),
    [entitlements],
  );
  const paidInvoices = useMemo(() => invoices.filter((i) => i.status === "paid"), [invoices]);
  const paidDiscovery = useMemo(() => discovery.filter((d) => d.payment_status === "paid"), [discovery]);

  // Delivery gate checks:
  const hasPaidAccess =
    paidOrders.length > 0 ||
    activeEntitlements.length > 0 ||
    paidInvoices.length > 0 ||
    reports.length > 0 ||
    paidDiscovery.length > 0;
  const hasAnyEngagement = hasPaidAccess || requests.length > 0 || orders.length > 0 || invoices.length > 0;

  const subscriptions = useMemo(
    () =>
      entitlements.filter(
        (e) => e.information_products?.pricing_method === "subscription" || Boolean(e.expires_at),
      ),
    [entitlements],
  );

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function openPurchasedProduct(productId: string) {
    setOpeningId(productId);
    try {
      const result = await backend.invoke<any>("information-product-access", { product_id: productId });
      setOpenedProduct(result.product);
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not unlock purchased information." });
    } finally {
      setOpeningId(null);
    }
  }

  async function payServiceInvoice(invoiceId: string) {
    setPayingInvoiceId(invoiceId);
    try {
      const res = await backend.invoke<any>("invoice-checkout", { invoice_id: invoiceId });
      if (res?.already_paid) {
        await load();
        return;
      }
      if (!res?.checkout_url) throw new Error("Stripe checkout URL was not returned.");
      location.assign(res.checkout_url);
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not start invoice payment." });
    } finally {
      setPayingInvoiceId(null);
    }
  }

  async function openRequestThread(req: any) {
    setSelectedRequest(req);
    try {
      const [msgs, acts] = await Promise.all([
        backend
          .table<any>("infoservice_messages", `select=*&request_id=eq.${req.id}&order=sent_at.asc`)
          .catch(() => []),
        backend
          .table<any>("request_activity", `select=*&infoservice_request_id=eq.${req.id}&order=created_at.asc`)
          .catch(() => []),
      ]);
      setRequestMessages(msgs || []);
      setRequestActivity(acts || []);
    } catch {
      setRequestMessages([]);
      setRequestActivity([]);
    }
  }

  async function sendCustomerReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRequest || !replyText.trim() || !user?.id) return;
    setSendingReply(true);
    try {
      const [inserted] = await backend.insert<any>("request_activity", {
        user_id: user.id,
        infoservice_request_id: selectedRequest.id,
        actor_id: user.id,
        activity_type: "customer_reply",
        message: replyText.trim(),
        visible_to_customer: true,
      });
      if (inserted) setRequestActivity((prev) => [...prev, inserted]);
      setReplyText("");
      setNotice({ kind: "success", text: "Additional information sent to System Manager." });
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not send message." });
    } finally {
      setSendingReply(false);
    }
  }

  async function downloadReportFile(storagePath: string) {
    try {
      const url = await backend.getReportFileUrl(storagePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not download report file." });
    }
  }

  async function removeSavedItem(id: string) {
    try {
      await backend.remove("customer_saved_items", `id=eq.${id}`);
      setSavedItems((prev) => prev.filter((x) => x.id !== id));
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not remove saved item." });
    }
  }

  async function markNotificationRead(id: string) {
    try {
      await backend.update("customer_notifications", `id=eq.${id}`, { is_read: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // Ignore
    }
  }

  async function markAllNotificationsRead() {
    if (!user?.id) return;
    try {
      await backend.update("customer_notifications", `user_id=eq.${user.id}&is_read=eq.false`, { is_read: true });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.id) return;
    setSavingProfile(true);
    try {
      await backend.update("profiles", `id=eq.${user.id}`, {
        full_name: fullName.trim(),
        organization: organization.trim() || null,
        phone: phone.trim() || null,
        country: country.trim() || null,
      });
      setNotice({ kind: "success", text: "Account profile updated." });
      await load();
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not update profile." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setNotice({ kind: "error", text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setNotice({ kind: "error", text: "Passwords do not match." });
      return;
    }
    setUpdatingPassword(true);
    try {
      await backend.updatePassword(newPassword);
      setNewPassword("");
      setConfirmPassword("");
      setNotice({ kind: "success", text: "Password updated successfully." });
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not update password." });
    } finally {
      setUpdatingPassword(false);
    }
  }

  async function handleSignOut() {
    await backend.signOut();
    setUser(null);
    navigate("/", { replace: true });
  }

  const navItems: { id: DashTab; label: string; icon: any; badge?: number; locked?: boolean }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "my-information", label: "My Information", icon: Database, locked: !hasPaidAccess },
    { id: "my-reports", label: "My Reports", icon: FileText, locked: !hasPaidAccess },
    { id: "service-requests", label: "My Service Requests", icon: ClipboardList },
    { id: "subscriptions", label: "My Subscriptions", icon: Repeat },
    { id: "transactions", label: "Payments & Transactions", icon: CreditCard },
    { id: "saved", label: "Saved Information", icon: Bookmark },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
    { id: "account", label: "Account Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#faf9fd]">
      {/* Header with explicit Information Directory link as required */}
      <header className="site-header simple-site-header">
        <div className="container header-inner">
          <Brand to="/directory" />
          <div className="header-actions" style={{ gap: 10 }}>
            <Link className="btn btn-secondary btn-small" to="/directory">
              <Compass size={15} /> Information Directory
            </Link>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => void load()} title="Refresh">
              <RefreshCw size={15} />
            </button>
            <button type="button" className="avatar-btn" onClick={handleSignOut} title="Sign out" aria-label="Sign out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <div className="container py-8">
        {(purchaseSuccess || invoicePaidSuccess) && (
          <div className="notice notice-success mb-5 rounded-xl border border-[#d8c8ee]">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} />
              <span>
                Payment completed on Stripe. Your purchased information unlocks automatically as soon as webhook
                confirmation arrives. Click Refresh if it has not appeared yet.
              </span>
            </div>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => void load()}>
              Refresh Status
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading">
            <LoaderCircle className="spin" /> Loading Customer Dashboard…
          </div>
        ) : !hasAnyEngagement && tab !== "account" && tab !== "saved" ? (
          /* User instruction: Dashboard only opens after they have requested information / paid */
          <div className="mx-auto max-w-2xl rounded-2xl border border-[#e7e0f0] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-[#f0eafa] text-[#5935a8]">
              <LockKeyhole size={26} />
            </div>
            <div className="eyebrow justify-center">CUSTOMER DASHBOARD · DELIVERY PORTAL</div>
            <h1 className="mt-2 text-2xl font-bold text-[#241638]">
              Your Customer Dashboard opens after your first request &amp; payment
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#6b7080]">
              Purchase an approved information product in the Information Directory or submit a Service Request for
              specialised research. Once payment is confirmed, your purchased datasets, verified reports and deliverables
              unlock right here.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link className="btn btn-primary" to="/directory">
                <Compass size={16} /> Go to Information Directory
              </Link>
              <Link className="btn btn-secondary" to="/directory?tab=service-request">
                <ClipboardList size={16} /> Submit a Service Request
              </Link>
            </div>
            {savedItems.length > 0 && (
              <div className="mt-6 border-t border-[#f0ebf6] pt-4 text-xs text-[#6b7080]">
                You have {savedItems.length} saved bookmark{savedItems.length === 1 ? "" : "s"}.{" "}
                <button type="button" className="font-semibold text-[#5935a8] underline" onClick={() => setTab("saved")}>
                  View Saved Information
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
            {/* Simple Dashboard Navigation */}
            <aside className="h-fit rounded-xl border border-[#e7e0f0] bg-white p-3">
              <div className="border-b border-[#f0ebf6] px-3 pb-3 pt-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7650c8]">
                  CUSTOMER DASHBOARD
                </div>
                <div className="mt-1 truncate text-sm font-bold text-[#241638]">
                  {fullName || user?.email || "Customer Account"}
                </div>
                {organization && <div className="truncate text-xs text-[#6b7080]">{organization}</div>}
              </div>

              <nav className="mt-2 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition ${
                        active ? "bg-[#f0eafa] text-[#5935a8]" : "text-[#4b3a5a] hover:bg-[#faf8fd]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon size={16} />
                        {item.label}
                      </span>
                      {item.locked ? (
                        <LockKeyhole size={12} className="text-[#9a8cb0]" />
                      ) : item.badge ? (
                        <span className="rounded-full bg-[#5935a8] px-2 py-0.5 text-[10px] text-white">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
                <Link
                  to="/directory"
                  className="mt-2 flex w-full items-center gap-2.5 rounded-lg border-t border-[#f0ebf6] px-3 pt-3 pb-2 text-xs font-bold text-[#5935a8] hover:underline"
                >
                  <Compass size={16} /> Information Directory
                </Link>
              </nav>
            </aside>

            {/* Main Dashboard Content */}
            <main className="min-w-0 space-y-6">
              {tab === "overview" && (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <div className="eyebrow">CUSTOMER DELIVERY &amp; ACCOUNT</div>
                      <h1 className="mt-1 text-2xl font-bold text-[#241638]">
                        Welcome{fullName ? `, ${fullName}` : ""}
                      </h1>
                      <p className="text-sm text-[#6b7080]">
                        Access only the information products, reports and commissioned deliverables authorised for your
                        account.
                      </p>
                    </div>
                    <Link className="btn btn-primary btn-small" to="/directory?tab=service-request">
                      New Service Request
                    </Link>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="stat-card">
                      <span>Purchased Information</span>
                      <b>{activeEntitlements.length}</b>
                      <small>Active entitled products</small>
                    </div>
                    <div className="stat-card">
                      <span>Released Reports</span>
                      <b>{reports.length}</b>
                      <small>Completed deliverables</small>
                    </div>
                    <div className="stat-card">
                      <span>Service Requests</span>
                      <b>{requests.length}</b>
                      <small>Submitted commissions</small>
                    </div>
                    <div className="stat-card">
                      <span>Unread Notifications</span>
                      <b>{unreadCount}</b>
                      <small>Account &amp; delivery updates</small>
                    </div>
                  </div>

                  {!hasPaidAccess && requests.length > 0 && (
                    <div className="rounded-xl border border-[#eadcc3] bg-[#fffaf0] p-5">
                      <h3 className="text-sm font-bold text-[#7a5821]">Payment required to unlock deliverables</h3>
                      <p className="mt-1 text-xs text-[#7a5821]">
                        Your Service Request has been recorded. Once Amineva issues your quotation/invoice and payment is
                        confirmed, My Information and My Reports will unlock with your deliverables.
                      </p>
                    </div>
                  )}

                  {activeEntitlements.length > 0 && (
                    <div className="rounded-xl border border-[#e7e0f0] bg-white p-5">
                      <div className="section-row">
                        <h2>Ready to Access</h2>
                        <button type="button" className="text-link" onClick={() => setTab("my-information")}>
                          View all →
                        </button>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        {activeEntitlements.slice(0, 4).map((ent) => (
                          <div key={ent.id} className="rounded-lg border border-[#eee8f6] p-4">
                            <b className="text-sm text-[#241638]">
                              {ent.information_products?.title || "Purchased information"}
                            </b>
                            <p className="mt-1 text-xs text-[#6b7080]">
                              Granted {new Date(ent.granted_at).toLocaleDateString()}
                              {ent.expires_at ? ` · Expires ${new Date(ent.expires_at).toLocaleDateString()}` : ""}
                            </p>
                            <button
                              type="button"
                              className="btn btn-primary btn-small mt-3"
                              disabled={openingId === ent.product_id}
                              onClick={() => {
                                setTab("my-information");
                                void openPurchasedProduct(ent.product_id);
                              }}
                            >
                              {openingId === ent.product_id ? "Opening…" : "Open Information"}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {tab === "my-information" && (
                <section className="space-y-4">
                  <div className="section-row">
                    <div>
                      <h2 className="text-xl font-bold text-[#241638]">My Information</h2>
                      <p className="text-xs text-[#6b7080]">
                        Verified exporter lists, supplier databases, manufacturer records and industry datasets entitled
                        to your account.
                      </p>
                    </div>
                    <Link className="btn btn-secondary btn-small" to="/directory">
                      Browse Directory
                    </Link>
                  </div>

                  {!hasPaidAccess ? (
                    <div className="empty-state large">
                      <LockKeyhole size={26} />
                      <h3>Paid access required</h3>
                      <p>
                        Purchase an information product or pay for your commissioned Service Request to unlock
                        information deliverables.
                      </p>
                      <Link className="btn btn-primary btn-small mt-2" to="/directory">
                        Explore Information Directory
                      </Link>
                    </div>
                  ) : activeEntitlements.length ? (
                    <div className="report-list">
                      {activeEntitlements.map((ent) => {
                        const prod = ent.information_products;
                        const matchingOrder = paidOrders.find((o) => o.product_id === ent.product_id);
                        return (
                          <article key={ent.id} className="report-card report-card-full">
                            <div className="report-card-head">
                              <PackageCheck size={22} />
                              <div>
                                <b>{prod?.title || "Purchased Information Product"}</b>
                                <small>
                                  {niceLabel(prod?.product_type)} ·{" "}
                                  {matchingOrder
                                    ? `${formatMoney(matchingOrder.amount, matchingOrder.currency)} · `
                                    : ""}
                                  Granted {new Date(ent.granted_at).toLocaleDateString()}
                                  {ent.expires_at
                                    ? ` · Valid until ${new Date(ent.expires_at).toLocaleDateString()}`
                                    : " · Ongoing access"}
                                </small>
                              </div>
                            </div>
                            <p>{prod?.description || "Authorised information product."}</p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                className="btn btn-primary btn-small"
                                disabled={openingId === ent.product_id}
                                onClick={() => void openPurchasedProduct(ent.product_id)}
                              >
                                {openingId === ent.product_id ? "Verifying entitlement…" : "Access Purchased Information"}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <Database size={24} />
                      <p>No active dataset or directory entitlements yet.</p>
                    </div>
                  )}

                  {openedProduct && (
                    <DeliverableViewer product={openedProduct} onClose={() => setOpenedProduct(null)} />
                  )}
                </section>
              )}

              {tab === "my-reports" && (
                <section className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#241638]">My Reports</h2>
                    <p className="text-xs text-[#6b7080]">
                      Released research deliverables from Service Requests and purchased market intelligence reports.
                    </p>
                  </div>

                  {!hasPaidAccess ? (
                    <div className="empty-state large">
                      <LockKeyhole size={26} />
                      <h3>Reports unlock after payment confirmation</h3>
                      <p>Completed reports become readable and downloadable here once payment is verified.</p>
                    </div>
                  ) : (
                    <>
                      {reports.length > 0 ? (
                        <div className="report-list">
                          {reports.map((r) => (
                            <article key={r.id} className="report-card report-card-full">
                              <div className="report-card-head">
                                <FileText size={22} />
                                <div>
                                  <b>{r.title}</b>
                                  <small>
                                    Released{" "}
                                    {r.released_at
                                      ? new Date(r.released_at).toLocaleDateString()
                                      : new Date(r.created_at).toLocaleDateString()}
                                    {r.verification_status ? ` · ${niceLabel(r.verification_status)}` : ""}
                                  </small>
                                </div>
                              </div>
                              {r.summary && <p>{r.summary}</p>}
                              {r.methodology && (
                                <p>
                                  <b>Methodology:</b> {r.methodology}
                                </p>
                              )}
                              {r.limitations && (
                                <p>
                                  <b>Limitations:</b> {r.limitations}
                                </p>
                              )}
                              <div className="mt-3 flex flex-wrap gap-2">
                                {r.storage_path && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-small"
                                    onClick={() => void downloadReportFile(r.storage_path)}
                                  >
                                    <Download size={14} /> Download Report File
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-small"
                                  onClick={() => window.print()}
                                >
                                  Print / Save PDF
                                </button>
                              </div>
                              {r.report_content?.body && (
                                <details open>
                                  <summary>Full Report Content</summary>
                                  <div className="report-body">{r.report_content.body}</div>
                                </details>
                              )}
                            </article>
                          ))}
                        </div>
                      ) : (
                        <div className="empty-state">
                          <FileText size={24} />
                          <p>No released Service Request reports yet.</p>
                        </div>
                      )}

                      {activeEntitlements.filter((e) =>
                        ["report", "market_brief"].includes(e.information_products?.product_type),
                      ).length > 0 && (
                        <div className="mt-6 space-y-3">
                          <h3 className="text-base font-bold text-[#241638]">Purchased Market Reports</h3>
                          {activeEntitlements
                            .filter((e) => ["report", "market_brief"].includes(e.information_products?.product_type))
                            .map((ent) => (
                              <div key={ent.id} className="report-card report-card-full">
                                <div className="report-card-head">
                                  <FileText size={20} />
                                  <div>
                                    <b>{ent.information_products?.title}</b>
                                    <small>{ent.information_products?.geography || "Market Report"}</small>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-small mt-3"
                                  onClick={() => {
                                    setTab("my-information");
                                    void openPurchasedProduct(ent.product_id);
                                  }}
                                >
                                  Open Report
                                </button>
                              </div>
                            ))}
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              {tab === "service-requests" && (
                <section className="space-y-4">
                  <div className="section-row">
                    <div>
                      <h2 className="text-xl font-bold text-[#241638]">My Service Requests</h2>
                      <p className="text-xs text-[#6b7080]">
                        Track commissioned research, review quotations, pay invoices and provide additional details.
                      </p>
                    </div>
                    <Link className="btn btn-primary btn-small" to="/directory?tab=service-request">
                      New Service Request
                    </Link>
                  </div>

                  {requests.length ? (
                    <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
                      <div className="space-y-2">
                        {requests.map((r) => {
                          const linkedInv = invoices.find((i) => i.infoservice_request_id === r.id);
                          return (
                            <button
                              type="button"
                              key={r.id}
                              onClick={() => void openRequestThread(r)}
                              className={`w-full rounded-xl border p-4 text-left transition ${
                                selectedRequest?.id === r.id
                                  ? "border-[#5935a8] bg-[#f5f1fc]"
                                  : "border-[#e7e0f0] bg-white hover:bg-[#faf8fd]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#5935a8]">
                                  {r.request_reference || r.id.slice(0, 8)}
                                </span>
                                <StatusPill value={r.status} />
                              </div>
                              <div className="mt-1 font-semibold text-[#241638]">
                                {r.request_summary || r.request_type || niceLabel(r.category)}
                              </div>
                              <div className="mt-1 text-xs text-[#6b7080]">
                                Submitted {new Date(r.created_at).toLocaleDateString()}
                                {linkedInv ? ` · ${niceLabel(linkedInv.document_type)}: ${formatMoney(linkedInv.amount, linkedInv.currency)} (${niceLabel(linkedInv.status)})` : ""}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="rounded-xl border border-[#e7e0f0] bg-white p-5">
                        {selectedRequest ? (
                          <div className="space-y-4">
                            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f0ebf6] pb-3">
                              <div>
                                <span className="eyebrow">
                                  {selectedRequest.request_reference || selectedRequest.id}
                                </span>
                                <h3 className="mt-1 text-lg font-bold text-[#241638]">
                                  {selectedRequest.request_summary || selectedRequest.request_type}
                                </h3>
                              </div>
                              <StatusPill value={selectedRequest.status} />
                            </div>

                            <div className="rounded-lg bg-[#faf8fd] p-3 text-xs whitespace-pre-wrap text-[#4b3a5a]">
                              {selectedRequest.request_details}
                            </div>

                            {(() => {
                              const inv = invoices.find((i) => i.infoservice_request_id === selectedRequest.id);
                              if (!inv) return null;
                              return (
                                <div className="rounded-lg border border-[#d8c8ee] bg-[#f5f1fc] p-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <b className="text-sm text-[#241638]">
                                        {niceLabel(inv.document_type)} {inv.invoice_number}
                                      </b>
                                      <p className="text-xs text-[#6b7080]">{inv.description}</p>
                                      <p className="mt-1 text-sm font-bold text-[#5935a8]">
                                        {formatMoney(inv.amount, inv.currency)} · {niceLabel(inv.status)}
                                      </p>
                                    </div>
                                    {inv.document_type === "invoice" && ["issued", "overdue"].includes(inv.status) && (
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-small"
                                        disabled={payingInvoiceId === inv.id}
                                        onClick={() => void payServiceInvoice(inv.id)}
                                      >
                                        {payingInvoiceId === inv.id ? "Connecting…" : "Pay Invoice Now"}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}

                            <div>
                              <b className="text-xs uppercase tracking-wider text-[#6b7080]">Updates &amp; Messages</b>
                              <div className="mt-2 max-h-56 space-y-2 overflow-auto">
                                {requestMessages.map((m) => (
                                  <div key={m.id} className="rounded-lg border border-[#eee8f6] bg-[#fbfaf7] p-3 text-xs">
                                    <div className="flex justify-between font-semibold text-[#241638]">
                                      <span>Amineva Team · {m.subject}</span>
                                      <span className="text-[#6b7080]">
                                        {new Date(m.sent_at).toLocaleDateString()}
                                      </span>
                                    </div>
                                    <p className="mt-1 whitespace-pre-wrap text-[#4b3a5a]">{m.body}</p>
                                  </div>
                                ))}
                                {requestActivity.map((a) => (
                                  <div key={a.id} className="rounded-lg border border-[#e2d9ee] bg-[#f5f1fc] p-3 text-xs">
                                    <div className="flex justify-between font-semibold text-[#5935a8]">
                                      <span>{a.activity_type === "customer_reply" ? "You" : niceLabel(a.activity_type)}</span>
                                      <span>{new Date(a.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <p className="mt-1 whitespace-pre-wrap text-[#241638]">{a.message}</p>
                                  </div>
                                ))}
                                {!requestMessages.length && !requestActivity.length && (
                                  <p className="text-xs text-[#6b7080]">No updates yet. System Manager will update you here.</p>
                                )}
                              </div>
                            </div>

                            <form onSubmit={sendCustomerReply} className="space-y-2 border-t border-[#f0ebf6] pt-3">
                              <label className="block text-xs font-semibold text-[#4b3a5a]">
                                Send additional information or clarification
                                <textarea
                                  rows={2}
                                  className="mt-1 w-full rounded-lg border border-[#d6d8e0] p-2 text-xs"
                                  value={replyText}
                                  onChange={(e) => setReplyText(e.target.value)}
                                  placeholder="Provide extra specifications, answers or clarifications…"
                                />
                              </label>
                              <button
                                type="submit"
                                className="btn btn-secondary btn-small"
                                disabled={sendingReply || !replyText.trim()}
                              >
                                <Send size={13} /> {sendingReply ? "Sending…" : "Send Update"}
                              </button>
                            </form>
                          </div>
                        ) : (
                          <div className="py-10 text-center text-xs text-[#6b7080]">
                            Select a Service Request on the left to view status, quotations, messages and deliverables.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="empty-state">
                      <ClipboardList size={24} />
                      <p>You have not submitted any Service Requests yet.</p>
                    </div>
                  )}
                </section>
              )}

              {tab === "subscriptions" && (
                <section className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#241638]">My Subscriptions</h2>
                    <p className="text-xs text-[#6b7080]">
                      Active, expired or revoked time-bound intelligence access plans.
                    </p>
                  </div>
                  {subscriptions.length ? (
                    <div className="report-list">
                      {subscriptions.map((sub) => {
                        const expired = sub.expires_at && new Date(sub.expires_at).getTime() < Date.now();
                        const status = expired ? "expired" : sub.access_status;
                        return (
                          <article key={sub.id} className="report-card report-card-full">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <b className="text-sm text-[#241638]">
                                  {sub.information_products?.title || "Subscription Plan"}
                                </b>
                                <small className="block text-xs text-[#6b7080]">
                                  Started {new Date(sub.granted_at).toLocaleDateString()} ·{" "}
                                  {sub.expires_at
                                    ? `Renewal / Expiry: ${new Date(sub.expires_at).toLocaleDateString()}`
                                    : "No expiry"}
                                </small>
                              </div>
                              <StatusPill value={status} />
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <Repeat size={24} />
                      <p>No subscription plans active on your account.</p>
                    </div>
                  )}
                </section>
              )}

              {tab === "transactions" && (
                <section className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-[#241638]">Payments &amp; Transactions</h2>
                    <p className="text-xs text-[#6b7080]">
                      Information product orders, Service Request invoices, payment references and receipts.
                    </p>
                  </div>

                  {orders.length > 0 && (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Reference</th>
                            <th>Amount</th>
                            <th>Date</th>
                            <th>Status</th>
                            <th>Receipt</th>
                          </tr>
                        </thead>
                        <tbody>
                          {orders.map((o) => (
                            <tr key={o.id}>
                              <td>
                                <b>{o.information_products?.title || "Information Product"}</b>
                                <small>{niceLabel(o.information_products?.product_type)}</small>
                              </td>
                              <td>{o.stripe_payment_intent_id || o.id.slice(0, 10)}</td>
                              <td>
                                <b>{formatMoney(o.amount, o.currency)}</b>
                              </td>
                              <td>{new Date(o.paid_at || o.created_at).toLocaleDateString()}</td>
                              <td>
                                <StatusPill value={o.payment_status} />
                              </td>
                              <td>
                                {o.payment_status === "paid" && (
                                  <button
                                    type="button"
                                    className="text-xs font-semibold text-[#5935a8] underline"
                                    onClick={() =>
                                      setReceiptItem({
                                        title: o.information_products?.title || "Information Product",
                                        reference: o.stripe_payment_intent_id || o.id,
                                        amount: o.amount,
                                        currency: o.currency,
                                        date: o.paid_at || o.created_at,
                                        status: o.payment_status,
                                      })
                                    }
                                  >
                                    Receipt
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {invoices.length > 0 && (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Invoice / Quotation</th>
                            <th>Amount</th>
                            <th>Issued</th>
                            <th>Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {invoices.map((inv) => (
                            <tr key={inv.id}>
                              <td>
                                <b>{inv.invoice_number}</b>
                                <small>{inv.description}</small>
                              </td>
                              <td>
                                <b>{formatMoney(inv.amount, inv.currency)}</b>
                              </td>
                              <td>{new Date(inv.created_at).toLocaleDateString()}</td>
                              <td>
                                <StatusPill value={inv.status} />
                              </td>
                              <td>
                                {inv.document_type === "invoice" && ["issued", "overdue"].includes(inv.status) ? (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-small"
                                    disabled={payingInvoiceId === inv.id}
                                    onClick={() => void payServiceInvoice(inv.id)}
                                  >
                                    {payingInvoiceId === inv.id ? "Starting…" : "Pay Now"}
                                  </button>
                                ) : inv.status === "paid" ? (
                                  <button
                                    type="button"
                                    className="text-xs font-semibold text-[#5935a8] underline"
                                    onClick={() =>
                                      setReceiptItem({
                                        title: `${inv.invoice_number} — ${inv.description}`,
                                        reference: inv.invoice_number,
                                        amount: inv.amount,
                                        currency: inv.currency,
                                        date: inv.paid_at || inv.updated_at || inv.created_at,
                                        status: inv.status,
                                      })
                                    }
                                  >
                                    Receipt
                                  </button>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {!orders.length && !invoices.length && !payments.length && (
                    <div className="empty-state">
                      <CreditCard size={24} />
                      <p>No payments or invoices recorded yet.</p>
                    </div>
                  )}
                </section>
              )}

              {tab === "saved" && (
                <section className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#241638]">Saved Information</h2>
                    <p className="text-xs text-[#6b7080]">
                      Bookmarked directory entries for reference. Saving an item does not unlock paid deliverables.
                    </p>
                  </div>
                  {savedItems.length ? (
                    <div className="report-list">
                      {savedItems.map((s) => (
                        <div key={s.id} className="report-card justify-between">
                          <div>
                            <b>{s.title}</b>
                            <small>
                              {niceLabel(s.item_type)} · Saved {new Date(s.created_at).toLocaleDateString()}
                            </small>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link className="btn btn-secondary btn-small" to="/directory">
                              View in Directory
                            </Link>
                            <button
                              type="button"
                              className="btn btn-ghost btn-small"
                              onClick={() => void removeSavedItem(s.id)}
                              aria-label="Remove bookmark"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <Bookmark size={24} />
                      <p>No saved items yet. Bookmark products or records in the Information Directory.</p>
                    </div>
                  )}
                </section>
              )}

              {tab === "notifications" && (
                <section className="space-y-4">
                  <div className="section-row">
                    <div>
                      <h2 className="text-xl font-bold text-[#241638]">Notifications</h2>
                      <p className="text-xs text-[#6b7080]">
                        Purchase confirmations, report deliveries, service request updates and payment notices.
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button type="button" className="btn btn-secondary btn-small" onClick={() => void markAllNotificationsRead()}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length ? (
                    <div className="space-y-2">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${
                            n.is_read ? "border-[#e7e0f0] bg-white" : "border-[#c7b3ec] bg-[#f5f1fc]"
                          }`}
                        >
                          <div>
                            <b className="text-sm text-[#241638]">{n.title}</b>
                            <p className="mt-1 text-xs text-[#5c6270]">{n.message}</p>
                            <small className="mt-1 block text-[11px] text-[#81748d]">
                              {new Date(n.created_at).toLocaleString()}
                            </small>
                          </div>
                          <div className="flex gap-2">
                            {n.link_tab && VALID_TABS.includes(n.link_tab) && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-small"
                                onClick={() => {
                                  if (!n.is_read) void markNotificationRead(n.id);
                                  setTab(n.link_tab);
                                }}
                              >
                                Open
                              </button>
                            )}
                            {!n.is_read && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                onClick={() => void markNotificationRead(n.id)}
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <Bell size={24} />
                      <p>No notifications yet.</p>
                    </div>
                  )}
                </section>
              )}

              {tab === "account" && (
                <section className="grid gap-6 xl:grid-cols-2">
                  <form className="panel form-panel" onSubmit={saveProfile}>
                    <div className="form-title">
                      <h2>Profile &amp; Organisation Details</h2>
                      <p>Email: {user?.email || profile?.email}</p>
                    </div>
                    <label className="field">
                      <span>Full name</span>
                      <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                    </label>
                    <label className="field">
                      <span>Organisation / Company</span>
                      <input value={organization} onChange={(e) => setOrganization(e.target.value)} />
                    </label>
                    <label className="field">
                      <span>Phone number</span>
                      <input value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </label>
                    <label className="field">
                      <span>Country</span>
                      <input value={country} onChange={(e) => setCountry(e.target.value)} />
                    </label>
                    <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                      {savingProfile ? "Saving…" : "Save Profile"}
                    </button>
                  </form>

                  <form className="panel form-panel" onSubmit={changePassword}>
                    <div className="form-title">
                      <h2>Password &amp; Security</h2>
                      <p>Update the password for your Amineva Info Solution account.</p>
                    </div>
                    <label className="field">
                      <span>New password</span>
                      <input
                        type="password"
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                      />
                    </label>
                    <label className="field">
                      <span>Confirm new password</span>
                      <input
                        type="password"
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </label>
                    <button type="submit" className="btn btn-secondary" disabled={updatingPassword}>
                      {updatingPassword ? "Updating…" : "Update Password"}
                    </button>
                  </form>
                </section>
              )}
            </main>
          </div>
        )}
      </div>

      {/* Printable Receipt Modal */}
      {receiptItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Payment receipt">
          <div className="pricing-modal">
            <div className="eyebrow">AMINEVA INFO SOLUTION · PAYMENT RECEIPT</div>
            <h2>Official Receipt</h2>
            <div className="mt-4 space-y-2 border-y border-[#eee8f6] py-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#6b7080]">Item</span>
                <b className="text-right">{receiptItem.title}</b>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6b7080]">Reference</span>
                <b>{receiptItem.reference}</b>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6b7080]">Date</span>
                <b>{new Date(receiptItem.date).toLocaleString()}</b>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6b7080]">Amount Paid</span>
                <b>{formatMoney(receiptItem.amount, receiptItem.currency)}</b>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6b7080]">Status</span>
                <b>{niceLabel(receiptItem.status)}</b>
              </div>
            </div>
            <div className="modal-actions mt-5">
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                Print / Save Receipt
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setReceiptItem(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
