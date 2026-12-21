import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Clock3,
  FileCheck2,
  FileText,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { backend } from "@/lib/backend";
import { localDateKey, selectThreeRandomWorkingDaysPerWeek, slotFitsDuration } from "@/lib/bookingRules";
import {
  tradeProductCategories,
  tradeServiceOptions,
  verificationServiceOptions,
  type Notice,
} from "./types";

function Field({
  label,
  children,
  required = false,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>
        {label}
        {required && <b> *</b>}
      </span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function RequestSubmissionForm({
  user,
  setNotice,
  prefillTopic,
}: {
  user: any;
  setNotice: (n: Notice) => void;
  prefillTopic?: string;
}) {
  const [category, setCategory] = useState("trade_supplier_verification");
  const [tradeMarket, setTradeMarket] = useState("");
  const [tradeQuantity, setTradeQuantity] = useState("");
  const [tradeSpecifications, setTradeSpecifications] = useState("");
  const [tradeStandards, setTradeStandards] = useState("");
  const [tradeTimeline, setTradeTimeline] = useState("");
  const [clientType, setClientType] = useState("Business");
  const [organization, setOrganization] = useState("");
  const [preferredContact, setPreferredContact] = useState("Email");
  const [verificationSubject, setVerificationSubject] = useState("");
  const [verificationJurisdiction, setVerificationJurisdiction] = useState("");
  const [verificationReference, setVerificationReference] = useState("");
  const [verificationPurpose, setVerificationPurpose] = useState("");
  const [credentialConsent, setCredentialConsent] = useState(false);
  const [requestType, setRequestType] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [requestSummary, setRequestSummary] = useState(prefillTopic ? prefillTopic.slice(0, 50) : "");
  const [detail, setDetail] = useState("");
  const [name, setName] = useState(String(user?.user_metadata?.full_name || ""));
  const [email, setEmail] = useState(String(user?.email || ""));
  const [phone, setPhone] = useState("");
  const [tradeTermsAccepted, setTradeTermsAccepted] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [briefing, setBriefing] = useState(false);
  const [requestBrief, setRequestBrief] = useState<any>(null);
  const [done, setDone] = useState(false);
  const [createdRequest, setCreatedRequest] = useState<any>(null);

  useEffect(() => {
    if (prefillTopic) setRequestSummary(prefillTopic.slice(0, 50));
  }, [prefillTopic]);

  useEffect(() => {
    if (user?.email && !email) setEmail(String(user.email));
    if (user?.user_metadata?.full_name && !name) setName(String(user.user_metadata.full_name));
  }, [user, email, name]);

  const maxFiles = 5;
  const maxFileSize = 15 * 1024 * 1024;
  const allowedMimeTypes = new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
  ]);
  const allowedFileName = /\.(pdf|doc|docx|jpe?g|png|webp|heic|heif)$/i;
  const isTrade = category === "trade_supplier_verification";
  const serviceOptions = isTrade ? tradeServiceOptions : verificationServiceOptions;

  function changeCategory(value: string) {
    setCategory(value);
    setRequestType("");
    setProductCategory("");
    setTradeTermsAccepted(false);
    setCredentialConsent(false);
  }

  function addAttachments(event: React.ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files || []);
    event.target.value = "";
    if (!incoming.length) return;
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const file of incoming) {
      if (!(allowedMimeTypes.has(file.type) || allowedFileName.test(file.name))) {
        rejected.push(`${file.name} (unsupported format)`);
        continue;
      }
      if (file.size > maxFileSize) {
        rejected.push(`${file.name} (over 15 MB)`);
        continue;
      }
      accepted.push(file);
    }
    setAttachments((current) => {
      const next = [...current];
      for (const file of accepted) {
        if (next.length >= maxFiles) {
          rejected.push(`${file.name} (maximum of 5 files)`);
          continue;
        }
        if (!next.some((ex) => ex.name === file.name && ex.size === file.size && ex.lastModified === file.lastModified)) {
          next.push(file);
        }
      }
      return next;
    });
    if (rejected.length) {
      setNotice({ kind: "error", text: `Some files were not added: ${rejected.join(", ")}.` });
    }
  }

  async function prepareRequestBrief() {
    if (detail.trim().length < 20) {
      setNotice({ kind: "error", text: "Describe your requirements in at least 20 characters before preparing an AI brief." });
      return;
    }
    setBriefing(true);
    try {
      const brief = await backend.invoke<any>("infoservice-brief", {
        category,
        request_type: requestType,
        request_summary: requestSummary.trim(),
        request_details: detail.trim(),
      });
      setRequestBrief(brief);
      setNotice({ kind: "success", text: "AI request brief prepared. Review it before submitting your request." });
    } catch (error: any) {
      setNotice({ kind: "error", text: error?.message || "Could not prepare the AI request brief." });
    } finally {
      setBriefing(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!requestType) {
      setNotice({ kind: "error", text: "Select the service you need." });
      return;
    }
    if (isTrade && !productCategory) {
      setNotice({ kind: "error", text: "Select the relevant product or supply category." });
      return;
    }
    if (isTrade && !tradeTermsAccepted) {
      setNotice({ kind: "error", text: "Please acknowledge the trade research service scope before submitting." });
      return;
    }
    if (!isTrade && requestType.toLowerCase().includes("professional credentials") && !credentialConsent) {
      setNotice({ kind: "error", text: "Confirm lawful authority or consent for this credentials verification." });
      return;
    }
    if (!requestSummary.trim() || requestSummary.trim().length > 50) {
      setNotice({ kind: "error", text: "Provide a concise request summary (1–50 characters)." });
      return;
    }
    if (detail.trim().length < 20) {
      setNotice({ kind: "error", text: "Please describe your requirements in at least 20 characters." });
      return;
    }
    if (!name.trim() || !email.trim()) {
      setNotice({ kind: "error", text: "Enter your full name and email address." });
      return;
    }
    if (clientType !== "Individual" && !organization.trim()) {
      setNotice({ kind: "error", text: "Enter your business or organisation name." });
      return;
    }
    if (preferredContact !== "Email" && !phone.trim()) {
      setNotice({ kind: "error", text: "Enter a phone number for your selected contact preference." });
      return;
    }

    setSubmitting(true);
    try {
      const shortRequest = requestSummary.trim();
      const requestDetails = [
        "Client type: " + clientType,
        organization.trim() ? "Organisation: " + organization.trim() : "",
        "Preferred contact method: " + preferredContact,
        "Service requested: " + requestType,
        isTrade ? "Product or supply category: " + productCategory : "",
        isTrade && tradeMarket.trim() ? "Target country / market: " + tradeMarket.trim() : "",
        isTrade && tradeQuantity.trim() ? "Quantity / expected scale: " + tradeQuantity.trim() : "",
        isTrade && tradeSpecifications.trim() ? "Product specifications: " + tradeSpecifications.trim() : "",
        isTrade && tradeStandards.trim() ? "Required certifications / standards: " + tradeStandards.trim() : "",
        isTrade && tradeTimeline.trim() ? "Required timeframe: " + tradeTimeline.trim() : "",
        !isTrade && verificationSubject.trim() ? "Subject to verify / research: " + verificationSubject.trim() : "",
        !isTrade && verificationJurisdiction.trim() ? "Country / jurisdiction: " + verificationJurisdiction.trim() : "",
        !isTrade && verificationReference.trim() ? "Website / registration / reference: " + verificationReference.trim() : "",
        !isTrade && verificationPurpose.trim() ? "Purpose: " + verificationPurpose.trim() : "",
        !isTrade && requestType.toLowerCase().includes("professional credentials")
          ? "Client confirms lawful authority / consent for personal credentials check."
          : "",
        "Request summary: " + shortRequest,
        "Specifications & requirements:",
        detail.trim(),
        isTrade
          ? "Customer acknowledged that Amineva provides independent supplier and market research, verification and reports only (not brokerage or transaction handling)."
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const createdId = await backend.rpc<string>("submit_infoservice_request", {
        p_full_name: name.trim(),
        p_email: email.trim(),
        p_category: category,
        p_request_details: requestDetails,
        p_request_type: requestType,
        p_request_summary: shortRequest,
        p_phone: phone.trim() || null,
      });
      if (!createdId) {
        throw new Error("The request was saved without a reference. Contact support before submitting again.");
      }

      const failedFiles: string[] = [];
      for (const file of attachments) {
        try {
          await backend.uploadInfoServiceGuestAttachment(createdId, email.trim().toLowerCase(), file);
        } catch {
          failedFiles.push(file.name);
        }
      }

      let publicReference = createdId;
      try {
        publicReference =
          (await backend.rpc<string>("get_infoservice_request_reference", {
            p_request_id: createdId,
            p_email: email.trim().toLowerCase(),
          })) || createdId;
      } catch {
        // Fallback to UUID
      }

      setCreatedRequest({ id: createdId, reference: publicReference });
      setDone(true);
      setAttachments([]);
      if (failedFiles.length) {
        setNotice({
          kind: "error",
          text: `Your request was received (${publicReference}), but these files could not be uploaded: ${failedFiles.join(", ")}.`,
        });
      } else {
        setNotice({ kind: "success", text: `Service Request ${publicReference} submitted for review in System Manager.` });
      }
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not submit your Service Request." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="info-service-layout">
      <div className="service-area-list">
        <h2>Commissioned Service Areas</h2>
        <div className="service-area-row">
          <span>
            <BriefcaseBusiness size={20} />
          </span>
          <div>
            <h3>Trade, Sourcing &amp; Manufacturer Research</h3>
            <p>
              Overseas manufacturer identification, supplier matching, distributor discovery, producer-buyer matching,
              and international sourcing research.
            </p>
            <p className="mt-1">
              <b>Categories:</b> {tradeProductCategories.slice(0, 5).join(" · ")} &amp; more
            </p>
          </div>
        </div>
        <div className="service-area-row">
          <span>
            <FileCheck2 size={20} />
          </span>
          <div>
            <h3>Verification, Feasibility &amp; Bespoke Reports</h3>
            <p>
              Company &amp; certificate verification, due diligence, feasibility studies, bespoke industry reports, and
              specialised field research.
            </p>
          </div>
        </div>
        <div className="process-box">
          <b>How Service Requests proceed</b>
          <p>
            Submit Request → System Manager Assessment → Scope &amp; Quotation → Payment Confirmation → Research &amp;
            Verification → Quality Review → Delivery to Customer Dashboard.
          </p>
          <small>
            Amineva provides independent intelligence and verification. We do not broker goods or handle buyer–supplier
            trade payments.
          </small>
        </div>
      </div>

      <form className="panel form-panel" onSubmit={submit}>
        {done ? (
          <div className="success-state">
            <span>
              <Check size={28} />
            </span>
            <h2>Service Request received</h2>
            <p>Your request has entered System Manager for review, assignment and quotation.</p>
            <div className="note-box">
              <b>Request reference</b>
              <p>{createdRequest?.reference || createdRequest?.id}</p>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link className="btn btn-primary" to="/dashboard?tab=service-requests">
                Track in Customer Dashboard
              </Link>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setDone(false);
                  setRequestSummary("");
                  setDetail("");
                }}
              >
                Submit another request
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="form-title">
              <h2>Submit a Service Request</h2>
              <p>Describe the information, verification or research deliverable you need.</p>
            </div>

            <Field label="Service area" required>
              <select value={category} onChange={(e) => changeCategory(e.target.value)}>
                <option value="trade_supplier_verification">Trade, Manufacturer &amp; Supplier Intelligence</option>
                <option value="info_report_verification">Verification, Feasibility &amp; Bespoke Research</option>
              </select>
            </Field>

            <Field label="Account / client type" required>
              <select value={clientType} onChange={(e) => setClientType(e.target.value)}>
                <option>Business</option>
                <option>Individual</option>
                <option>Institution / NGO</option>
                <option>Investor / Financial Institution</option>
              </select>
            </Field>

            {clientType !== "Individual" && (
              <Field label="Business / organisation name" required>
                <input
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  required
                  placeholder="Registered or operating organisation name"
                />
              </Field>
            )}

            <Field label="Specific service required" required>
              <select value={requestType} onChange={(e) => setRequestType(e.target.value)} required>
                <option value="">Select a service</option>
                {serviceOptions.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </Field>

            {isTrade && (
              <Field label="Product or industry category" required>
                <select value={productCategory} onChange={(e) => setProductCategory(e.target.value)} required>
                  <option value="">Select a category</option>
                  {tradeProductCategories.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <Field label="Short request headline" required hint="Maximum 50 characters.">
              <input
                value={requestSummary}
                onChange={(e) => setRequestSummary(e.target.value.slice(0, 50))}
                maxLength={50}
                required
                placeholder={isTrade ? "e.g. Cold room manufacturers in Turkey" : "e.g. Verify supplier registration"}
              />
            </Field>

            {isTrade ? (
              <>
                <Field label="Target country / market">
                  <input
                    value={tradeMarket}
                    onChange={(e) => setTradeMarket(e.target.value)}
                    placeholder="e.g. Ghana, China, Turkey, UAE"
                  />
                </Field>
                <Field label="Quantity / capacity / scale">
                  <input
                    value={tradeQuantity}
                    onChange={(e) => setTradeQuantity(e.target.value)}
                    placeholder="e.g. 20 tonnes/month or 5 units"
                  />
                </Field>
                <Field label="Technical specifications">
                  <textarea
                    rows={3}
                    value={tradeSpecifications}
                    onChange={(e) => setTradeSpecifications(e.target.value)}
                    placeholder="Grade, capacity, material, standards or packaging requirements"
                  />
                </Field>
                <Field label="Required certifications / standards">
                  <input
                    value={tradeStandards}
                    onChange={(e) => setTradeStandards(e.target.value)}
                    placeholder="e.g. ISO, FDA, GSA, CE"
                  />
                </Field>
                <Field label="Required timeframe">
                  <input
                    value={tradeTimeline}
                    onChange={(e) => setTradeTimeline(e.target.value)}
                    placeholder="Target delivery date or urgency"
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label="Entity, document, market or subject" required>
                  <input
                    value={verificationSubject}
                    onChange={(e) => setVerificationSubject(e.target.value)}
                    required
                    placeholder="Company name, certificate, or study subject"
                  />
                </Field>
                <Field label="Country / jurisdiction">
                  <input
                    value={verificationJurisdiction}
                    onChange={(e) => setVerificationJurisdiction(e.target.value)}
                    placeholder="Target country or registration jurisdiction"
                  />
                </Field>
                <Field label="Registration number, URL or reference">
                  <input
                    value={verificationReference}
                    onChange={(e) => setVerificationReference(e.target.value)}
                    placeholder="Optional reference details"
                  />
                </Field>
                <Field label="Purpose of research / verification">
                  <input
                    value={verificationPurpose}
                    onChange={(e) => setVerificationPurpose(e.target.value)}
                    placeholder="e.g. procurement, investment due diligence, market entry"
                  />
                </Field>
                {requestType.toLowerCase().includes("professional credentials") && (
                  <div className="form-consent">
                    <label className="flex items-start gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={credentialConsent}
                        onChange={(e) => setCredentialConsent(e.target.checked)}
                      />
                      <span>
                        I confirm lawful authority or consent from the individual for this credentials check.
                      </span>
                    </label>
                  </div>
                )}
              </>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Contact name" required>
                <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
              </Field>
              <Field label="Email address" required>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Preferred contact">
                <select value={preferredContact} onChange={(e) => setPreferredContact(e.target.value)}>
                  <option>Email</option>
                  <option>Phone</option>
                  <option>Email or phone</option>
                </select>
              </Field>
              <Field label="Phone number" required={preferredContact !== "Email"}>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required={preferredContact !== "Email"}
                  placeholder="+233 ..."
                />
              </Field>
            </div>

            <Field label="Full requirements & specifications" required>
              <textarea
                rows={5}
                minLength={20}
                maxLength={5000}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                required
                placeholder="Provide clear scope, target markets, questions to answer, or verification requirements."
              />
            </Field>

            <button
              type="button"
              className="btn btn-secondary mb-4 w-full"
              disabled={briefing || submitting}
              onClick={() => void prepareRequestBrief()}
            >
              {briefing ? <LoaderCircle size={16} className="spin" /> : <Sparkles size={16} />}
              {briefing ? "Preparing AI request brief…" : requestBrief ? "Refresh AI request brief" : "Prepare AI request brief"}
            </button>

            {requestBrief && (
              <section className="process-box mb-5" aria-live="polite" aria-label="AI request brief">
                <b>{requestBrief.title || "Request brief"}</b>
                <p><strong>Objective:</strong> {requestBrief.objective}</p>
                <p><strong>Scope:</strong> {requestBrief.scope}</p>
                <p><strong>Information needed:</strong> {requestBrief.information_needed}</p>
                <p><strong>Assumptions or gaps:</strong> {requestBrief.assumptions_or_gaps}</p>
                <b>Suggested next steps</b>
                <ul className="ml-5 list-disc">
                  {requestBrief.next_steps?.map((step: string, index: number) => <li key={index}>{step}</li>)}
                </ul>
                <small>This AI brief helps clarify your request; it does not submit it or replace human assessment.</small>
              </section>
            )}

            {isTrade && (
              <div className="mb-4 rounded-lg border border-[#e7e0f0] bg-[#faf8fd] p-3">
                <label className="flex items-start gap-2 text-xs text-[#4b3a5a]">
                  <input
                    type="checkbox"
                    checked={tradeTermsAccepted}
                    onChange={(e) => setTradeTermsAccepted(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I understand Amineva provides independent research and verification only, does not broker trade
                    transactions or handle supplier payments, and findings distinguish verified evidence from claims.
                  </span>
                </label>
              </div>
            )}

            <Field
              label="Supporting documents (optional)"
              hint="Up to 5 files · PDF, Word or clear images · Max 15 MB per file"
            >
              <div className="attachment-picker">
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.heic,.heif"
                  onChange={addAttachments}
                />
                <p>Attach specifications, company profiles, quotations or certificates for review.</p>
              </div>
              {attachments.length > 0 && (
                <ul className="selected-attachments">
                  {attachments.map((file, idx) => (
                    <li key={file.name + "-" + file.size}>
                      <span className="selected-attachment-icon">
                        <FileText size={16} />
                      </span>
                      <span className="selected-attachment-name">
                        <b>{file.name}</b>
                        <small>{Math.max(1, Math.round(file.size / 1024))} KB</small>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachments((cur) => cur.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${file.name}`}
                      >
                        <X size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Field>

            <div className="form-foot">
              <span>
                <LockKeyhole size={14} /> Handled confidentially under customer account
              </span>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? <LoaderCircle size={16} className="spin" /> : null}
                {submitting ? "Submitting…" : "Submit Service Request"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

function AppointmentBookingPanel({ user, setNotice }: { user: any; setNotice: (n: Notice) => void }) {
  const bookingLocation = useLocation();
  const formStarted = useRef(false);
  const paymentReturned = new URLSearchParams(bookingLocation.search).get("payment") === "return";

  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [slots, setSlots] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<any>(null);
  const [type, setType] = useState("request_submission");
  const [duration, setDuration] = useState(60);
  const [category, setCategory] = useState("trade_supplier_verification");
  const [requestType, setRequestType] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [meetingPurpose, setMeetingPurpose] = useState("Discuss a new service request");
  const [name, setName] = useState(String(user?.user_metadata?.full_name || ""));
  const [email, setEmail] = useState(String(user?.email || ""));
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [extra, setExtra] = useState("");
  const [relatedRef, setRelatedRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [bookingRef, setBookingRef] = useState("");
  const [emailQueued, setEmailQueued] = useState(false);

  const types = category === "trade_supplier_verification" ? tradeServiceOptions : verificationServiceOptions;

  useEffect(() => {
    let active = true;
    const from = new Date().toISOString();
    const to = new Date(Date.now() + 75 * 86400000).toISOString();
    backend
      .rpc<any[]>("get_public_appointment_slots", { p_from: from, p_to: to })
      .then((rows) => {
        if (!active) return;
        const durationFiltered = (Array.isArray(rows) ? rows : []).filter((s) =>
          slotFitsDuration(s, type === "consultation" ? duration : 60),
        );
        const available = selectThreeRandomWorkingDaysPerWeek(durationFiltered);
        setSlots(available);
        if (available.length) {
          const first = available[0];
          setSelectedDate(localDateKey(first.starts_at));
          setSelectedSlot(first);
          const d = new Date(first.starts_at);
          setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
        }
      })
      .catch((e: any) => {
        if (active) setNotice({ kind: "error", text: e.message || "Appointment availability could not be loaded." });
      });
    return () => {
      active = false;
    };
  }, [type, duration, setNotice]);

  const availableDates = new Set(slots.map((s) => localDateKey(s.starts_at)));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const monthSlots = slots.filter(
    (s) => localDateKey(s.starts_at) === selectedDate && slotFitsDuration(s, type === "consultation" ? duration : 60),
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) {
      setNotice({ kind: "error", text: "Choose an available appointment time." });
      return;
    }
    if (!requestType) {
      setNotice({ kind: "error", text: "Select the service you want to discuss." });
      return;
    }
    if (category === "trade_supplier_verification" && !productCategory) {
      setNotice({ kind: "error", text: "Select the relevant product category." });
      return;
    }
    setBusy(true);
    try {
      const result = await backend.rpc<any>("create_appointment", {
        p_slot_id: selectedSlot.id,
        p_booking_type: type,
        p_duration_minutes: type === "consultation" ? duration : 60,
        p_full_name: name,
        p_email: email,
        p_phone: phone,
        p_service_category: category,
        p_request_type: requestType || null,
        p_description: description,
        p_additional_information:
          [
            "Meeting purpose: " + meetingPurpose,
            relatedRef.trim() ? "Related reference: " + relatedRef.trim() : "",
            category === "trade_supplier_verification" ? "Product category: " + productCategory : "",
            extra,
          ]
            .filter(Boolean)
            .join("\n\n") || null,
      });
      const appointment = Array.isArray(result) ? result[0] : result;
      if (appointment?.payment_required) {
        const pay = await backend.invoke<any>("appointment-payment", { appointment_id: appointment.appointment_id });
        if (!pay?.checkout_url) throw new Error("Payment checkout could not be created.");
        location.assign(pay.checkout_url);
        return;
      }
      if (!appointment?.appointment_id) throw new Error("Appointment saved without confirmation reference.");
      let queued = false;
      try {
        const mail = await backend.invoke<any>("appointment-notifications", {
          action: "confirmation",
          appointment_id: appointment.appointment_id,
          email: email.trim().toLowerCase(),
        });
        queued = mail?.queued === true;
      } catch {
        // Retried by notification scheduler
      }
      setBookingRef(appointment.appointment_id);
      setEmailQueued(queued);
      setComplete(true);
      setNotice({ kind: "success", text: "Appointment reserved." });
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Your appointment could not be booked." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {paymentReturned && (
        <div className="notice notice-info mb-4 rounded-lg">
          Payment gateway returned you to Amineva. Your consultation will be confirmed once payment is verified.
        </div>
      )}
      {complete ? (
        <div className="booking-complete panel">
          <span>
            <Check size={30} />
          </span>
          <h2>Appointment booked</h2>
          <p>
            Reserved for {selectedSlot ? new Date(selectedSlot.starts_at).toLocaleString() : "selected time"}.
          </p>
          <p>
            <b>Booking reference:</b> {bookingRef}
          </p>
          <p>
            {emailQueued
              ? "Confirmation email queued."
              : "Keep this reference for your scheduled appointment."}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setComplete(false)}>
            Book another slot
          </button>
        </div>
      ) : (
        <div className="booking-layout">
          <section className="booking-calendar-card panel">
            <div className="booking-section-kicker">01 · SELECT A DATE</div>
            <div className="calendar-head">
              <div>
                <h2>Choose your day</h2>
                <p>3 random working days per Mon–Fri week (no repeats). Bookings route directly to System Manager.</p>
              </div>
              <div className="calendar-nav">
                <button
                  type="button"
                  onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                  aria-label="Previous month"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                  aria-label="Next month"
                >
                  ›
                </button>
              </div>
            </div>
            <div className="calendar-month">
              {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </div>
            <div className="calendar-grid">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <b key={d}>{d}</b>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <span className="calendar-empty" key={"e" + i} />
              ))}
              {Array.from({ length: days }, (_, i) => {
                const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
                const key = localDateKey(date);
                const available = availableDates.has(key);
                const active = selectedDate === key;
                return (
                  <button
                    type="button"
                    key={key}
                    disabled={!available || date < new Date(new Date().setHours(0, 0, 0, 0))}
                    className={(available ? "calendar-day available" : "calendar-day") + (active ? " selected" : "")}
                    onClick={() => {
                      setSelectedDate(key);
                      setSelectedSlot(null);
                    }}
                  >
                    {i + 1}
                    {available && <i />}
                  </button>
                );
              })}
            </div>
            <div className="booking-slots">
              <div className="booking-section-kicker">02 · SELECT A TIME</div>
              <h3>
                {selectedDate
                  ? new Date(selectedDate + "T12:00:00").toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })
                  : "Available times"}
              </h3>
              {monthSlots.length ? (
                <div className="slot-grid">
                  {monthSlots.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      className={selectedSlot?.id === s.id ? "slot-option active" : "slot-option"}
                      onClick={() => setSelectedSlot(s)}
                    >
                      <Clock3 size={15} />
                      {new Date(s.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      <small>
                        {s.remaining} spot{s.remaining === 1 ? "" : "s"}
                      </small>
                    </button>
                  ))}
                </div>
              ) : (
                <p>No times available on this date.</p>
              )}
            </div>
          </section>

          <form
            className="booking-form-card panel"
            onSubmit={submit}
            onFocusCapture={() => {
              formStarted.current = true;
            }}
          >
            <div className="booking-section-kicker">03 · APPOINTMENT DETAILS</div>
            <h2>Consultation or Request Briefing</h2>
            <div className="booking-type-grid">
              <button
                type="button"
                className={type === "request_submission" ? "booking-type selected" : "booking-type"}
                onClick={() => setType("request_submission")}
              >
                <span>FREE VISIT</span>
                <b>Request briefing</b>
                <small>Discuss a new or active Service Request.</small>
                <strong>Free</strong>
              </button>
              <button
                type="button"
                className={type === "consultation" ? "booking-type selected" : "booking-type"}
                onClick={() => setType("consultation")}
              >
                <span>PAID SESSION · US${({ 30: 25, 60: 50, 90: 75, 120: 100 } as Record<number, number>)[duration]}</span>
                <b>Professional consultation</b>
                <small>One-on-one session for advisory guidance.</small>
                <strong>US${({ 30: 25, 60: 50, 90: 75, 120: 100 } as Record<number, number>)[duration]}</strong>
              </button>
            </div>
            {type === "consultation" && (
              <div className="consultation-price-box">
                <div>
                  <b>Duration &amp; Rate</b>
                  <small>US$50/hour via Paystack</small>
                </div>
                <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                  <option value={30}>30 minutes · US$25</option>
                  <option value={60}>1 hour · US$50</option>
                  <option value={90}>90 minutes · US$75</option>
                  <option value={120}>2 hours · US$100</option>
                </select>
              </div>
            )}
            <Field label="Meeting purpose" required>
              <select value={meetingPurpose} onChange={(e) => setMeetingPurpose(e.target.value)}>
                <option>Discuss a new service request</option>
                <option>Discuss an existing request or assignment</option>
                <option>Review a completed report</option>
                <option>General intelligence guidance</option>
              </select>
            </Field>
            <Field label="Related request reference (optional)">
              <input value={relatedRef} onChange={(e) => setRelatedRef(e.target.value)} placeholder="AGBI-…" />
            </Field>
            <div className="booking-fields">
              <Field label="Full name" required>
                <input value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>
              <Field label="Email address" required>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </Field>
              <Field label="Phone number" required>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </Field>
            </div>
            <Field label="Service area" required>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setRequestType("");
                  setProductCategory("");
                }}
              >
                <option value="trade_supplier_verification">Trade &amp; Supplier Intelligence</option>
                <option value="info_report_verification">Info &amp; Report Verification</option>
              </select>
            </Field>
            <Field label="Service required" required>
              <select value={requestType} onChange={(e) => setRequestType(e.target.value)} required>
                <option value="">Select a service</option>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            {category === "trade_supplier_verification" && (
              <Field label="Product category" required>
                <select value={productCategory} onChange={(e) => setProductCategory(e.target.value)} required>
                  <option value="">Select a product category</option>
                  {tradeProductCategories.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Overview of discussion" required>
              <textarea
                rows={4}
                minLength={10}
                maxLength={2500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </Field>
            <Field label="Additional notes (optional)">
              <textarea rows={2} value={extra} onChange={(e) => setExtra(e.target.value)} />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={busy || !selectedSlot}>
              {busy ? <LoaderCircle size={16} className="spin" /> : null}
              {busy ? "Processing…" : type === "consultation" ? "Continue to Paystack payment" : "Confirm free appointment"}
            </button>
            <p className="booking-secure-note">
              <ShieldCheck size={14} /> Paid consultations confirm after Paystack verifies payment.
            </p>
          </form>
        </div>
      )}
    </div>
  );
}

export function ServiceRequestPanel({
  user,
  setNotice,
  prefillTopic,
  initialMode = "direct",
  onBackToDirectory,
}: {
  user: any;
  setNotice: (n: Notice) => void;
  prefillTopic?: string;
  initialMode?: "direct" | "appointment";
  onBackToDirectory: () => void;
}) {
  const loc = useLocation();
  const [mode, setMode] = useState<"direct" | "appointment">(initialMode);

  useEffect(() => {
    const requestedMode = new URLSearchParams(loc.search).get("mode");
    if (requestedMode === "appointment") setMode("appointment");
    else if (requestedMode === "direct") setMode("direct");
  }, [loc.search]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  return (
    <section className="container py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="eyebrow">SERVICE CHANNEL 02 · SERVICE REQUEST</div>
          <h2 className="mt-1 text-2xl font-bold text-[#20283a]">
            Commission Specialised Research, Sourcing or Verification
          </h2>
          <p className="mt-1 text-sm text-[#6b7080]">
            When the information you need is not yet in Self-Service, submit a Service Request to Amineva System Manager.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-small" onClick={onBackToDirectory}>
          Back to Self-Service Directory
        </button>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          className={`btn btn-small ${mode === "direct" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setMode("direct")}
        >
          <FileCheck2 size={15} /> Submit Service Request
        </button>
        <button
          type="button"
          className={`btn btn-small ${mode === "appointment" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setMode("appointment")}
        >
          <CalendarDays size={15} /> Book an Appointment
        </button>
      </div>

      {mode === "direct" ? (
        <RequestSubmissionForm user={user} setNotice={setNotice} prefillTopic={prefillTopic} />
      ) : (
        <AppointmentBookingPanel user={user} setNotice={setNotice} />
      )}
    </section>
  );
}
