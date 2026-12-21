import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
export type AppUser = { id: string; email?: string; user_metadata?: Record<string, unknown> };
export type Session = { access_token: string; refresh_token: string; expires_in?: number; expires_at?: number; user: AppUser };
const BASE = String(import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
const KEY = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || "");
const STORAGE_KEY = "amineva-info-solutions-session";
let suiteSessionToken: string | null = null;
let suiteSessionResolver: (() => void) | null = null;

function receiveSuiteSessionToken(token: unknown) {
  if (typeof token !== "string" || token.length < 10 || token.length > 4096) return;
  suiteSessionToken = token;
  suiteSessionResolver?.();
  suiteSessionResolver = null;
}

async function waitForSuiteSession(timeoutMs = 5000): Promise<void> {
  if (suiteSessionToken) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      suiteSessionResolver = null;
      resolve();
    };
    suiteSessionResolver = finish;
    window.setTimeout(finish, timeoutMs);
  });
}

function configured() {
  if (!BASE || !KEY) throw new Error("The platform backend is not configured yet. Add the Supabase URL and anon key in the deployment environment.");
}
/** Google sign-in stores its session in the Cloud client; copy it into this app's session store. */
async function adoptCloudSession(): Promise<Session | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const cs = data.session;
    if (!cs?.access_token || !cs.refresh_token) return null;
    const session: Session = { access_token: cs.access_token, refresh_token: cs.refresh_token, expires_in: cs.expires_in, expires_at: cs.expires_at, user: { id: cs.user.id, email: cs.user.email, user_metadata: cs.user.user_metadata } };
    saveSession(session);
    return session;
  } catch { return null; }
}
export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
    const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
    const access_token = hash.get("access_token"), refresh_token = hash.get("refresh_token");
    if (access_token && refresh_token) {
      const expires_in = Number(hash.get("expires_in") || 3600);
      const session = { access_token, refresh_token, expires_in, expires_at: Math.floor(Date.now()/1000)+expires_in, user: { id: "" } };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      history.replaceState({}, document.title, location.pathname + location.search);
      return session;
    }
  } catch { /* invalid local session */ }
  return null;
}
function saveSession(session: Session | null) {
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else localStorage.removeItem(STORAGE_KEY);
}
async function refreshSession(): Promise<Session | null> {
  const current = getSession();
  if (!current?.refresh_token) return current;
  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: current.refresh_token,
  });
  if (error) throw error;
  if (!data.session || !data.user) throw new Error("Supabase did not return an active session.");
  const next: Session = {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_in: data.session.expires_in,
    expires_at: data.session.expires_at,
    user: {
      id: data.user.id,
      email: data.user.email,
      user_metadata: data.user.user_metadata,
    },
  };
  saveSession(next);
  return next;
}
async function request(path:string,init:RequestInit={},useSession=true) {
  configured();
  let session=useSession?getSession():null;
  if (session?.expires_at && session.expires_at < Math.floor(Date.now()/1000)+45) {
    try { session=await refreshSession(); } catch { saveSession(null); session=null; }
  }
  const headers=new Headers(init.headers || {});
  headers.set("apikey",KEY);
  // Supabase publishable keys are opaque API keys, not JWTs. They belong in
  // the apikey header only; Authorization must contain a user access token.
  // Legacy anon keys are JWTs and remain valid as the unauthenticated bearer.
  if (session?.access_token) {
    headers.set("Authorization",`Bearer ${session.access_token}`);
  } else if (KEY.startsWith("sb_publishable_") || KEY.startsWith("sb_secret_")) {
    headers.delete("Authorization");
  } else {
    headers.set("Authorization",`Bearer ${KEY}`);
  }
  if (init.body && !(init.body instanceof FormData) && !(typeof Blob !== "undefined" && init.body instanceof Blob)) headers.set("Content-Type","application/json");
  const response=await fetch(BASE+path,{...init,headers});
  const body=response.status===204?null:await response.json().catch(()=>null);
  if(!response.ok) throw new Error(body?.msg||body?.message||body?.error_description||body?.error||`Request failed (${response.status})`);
  return body;
}
/** System Manager calls are made from the Amineva Suite Console context. */
async function desk<T=any>(action:string,payload:Record<string,unknown>={}):Promise<T>{
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),20000);
  try {
    return await request("/functions/v1/admin-desk",{method:"POST",body:JSON.stringify({action,...payload,suite_token:suiteSessionToken}),signal:controller.signal},false);
  } catch(error:any) {
    if(controller.signal.aborted) throw new Error("System Manager connection timed out. Check the deployed admin-desk function and network connection.");
    throw error;
  } finally { window.clearTimeout(timeout); }
}
export const adminApi = {
  table<T=any>(table:string,query="select=*"):Promise<T[]>{ return desk("rest",{method:"GET",table,query}); },
  update<T=any>(table:string,filters:string,values:Record<string,unknown>):Promise<T[]>{ return desk("rest",{method:"PATCH",table,query:filters,values}); },
  insert<T=any>(table:string,values:Record<string,unknown>|Record<string,unknown>[]):Promise<T[]>{ return desk("rest",{method:"POST",table,query:"select=*",values}); },
  remove<T=any>(table:string,filters:string):Promise<T[]>{ return desk("rest",{method:"DELETE",table,query:filters}); },
  async confirmPayment(invoiceId:string,reference:string){ return desk("confirm_payment",{invoice_id:invoiceId,reference}); },
  async grantEntitlement(payload:{user_id:string;product_id:string;amount?:number;currency?:string;duration_days?:number;reference?:string}){ return desk("grant_entitlement",payload); },
  async sign(path:string):Promise<string>{ return (await desk<{url:string}>("sign_attachment",{path})).url; },
  send(payload:Record<string,unknown>){ return desk("send_message",payload); },
};
export const backend = {
  acceptSuiteSessionToken: receiveSuiteSessionToken,
  waitForSuiteSession,
  configured: () => Boolean(BASE && KEY),
  async signUp(email:string,password:string,fullName:string) {
    const redirect = encodeURIComponent(location.origin + "/verify-email");
    const data=await request(`/auth/v1/signup?redirect_to=${redirect}`,{method:"POST",body:JSON.stringify({email,password,data:{full_name:fullName}})},false);
    if(data?.access_token) saveSession({...data,expires_at:Math.floor(Date.now()/1000)+(data.expires_in||3600)});
    return data;
  },
  async resendVerification(email:string) {
    const redirect = encodeURIComponent(location.origin + "/verify-email");
    return request(`/auth/v1/resend?redirect_to=${redirect}`,{method:"POST",body:JSON.stringify({type:"signup",email})},false);
  },
  async oauth(provider:"google") {
    configured();
    const result:any=await lovable.auth.signInWithOAuth(provider,{redirect_uri:location.origin});
    if(result?.error) throw result.error;
    if(result?.tokens?.access_token) await adoptCloudSession();
  },
  async signIn(email:string,password:string) {
    // Use the configured Supabase Auth client so the canonical Auth session,
    // last_sign_in_at and Auth audit events are all updated by Supabase Auth.
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    if (!data.session || !data.user) throw new Error("Supabase Auth did not return a user session.");
    const session: Session = {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in,
      expires_at: data.session.expires_at,
      user: {
        id: data.user.id,
        email: data.user.email,
        user_metadata: data.user.user_metadata,
      },
    };
    saveSession(session);
    return { ...data, user: session.user };
  },
  async resetPassword(email:string) {
    return request("/auth/v1/recover?redirect_to="+encodeURIComponent(location.origin+"/reset-password"),{method:"POST",body:JSON.stringify({email})},false);
  },
  async updatePassword(password:string) {
    const result=await request("/auth/v1/user",{method:"PUT",body:JSON.stringify({password})});
    return result;
  },
  async signOut() {
    const current = getSession();
    try {
      // Migrate sessions created by the previous REST-only login flow before revoking them.
      if (current?.access_token && current.refresh_token) {
        const { data: existing } = await supabase.auth.getSession();
        if (!existing.session) {
          const { error: setError } = await supabase.auth.setSession({
            access_token: current.access_token,
            refresh_token: current.refresh_token,
          });
          if (setError) throw setError;
        }
      }
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } finally {
      saveSession(null);
    }
  },
  async user():Promise<AppUser|null> {
    const params=new URLSearchParams(location.search);
    const tokenHash=params.get("token_hash"), verificationType=params.get("type");
    if(tokenHash && verificationType) {
      const verified=await request("/auth/v1/verify",{method:"POST",body:JSON.stringify({token_hash:tokenHash,type:verificationType})},false);
      if(verified?.access_token) saveSession({...verified,expires_at:Math.floor(Date.now()/1000)+(verified.expires_in||3600)});
      history.replaceState({},document.title,location.pathname);
    }
    const s=getSession()||await adoptCloudSession(); if(!s) return null;
    // Keep the Supabase SDK session aligned with sessions created before the SDK login migration.
    try {
      const { data: existing } = await supabase.auth.getSession();
      if (!existing.session && s.access_token && s.refresh_token) {
        const { error } = await supabase.auth.setSession({
          access_token: s.access_token,
          refresh_token: s.refresh_token,
        });
        if (error) throw error;
      }
    } catch {
      // The app's REST session remains usable; a later Auth request can surface a real failure.
    }
    if(!s.user?.id) { const user=await request("/auth/v1/user"); const next={...s,user}; saveSession(next); return user; }
    return s.user;
  },
  async table<T=any>(table:string,query:string="select=*"):Promise<T[]> {
    return request(`/rest/v1/${table}?${query}`);
  },
  async insert<T=any>(table:string,values:Record<string,unknown>|Record<string,unknown>[],select="*"):Promise<T[]> {
    return request(`/rest/v1/${table}?select=${encodeURIComponent(select)}`,{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify(values)});
  },
  async uploadInfoServiceGuestAttachment(requestId:string,email:string,file:File) {
    configured();
    const form=new FormData();
    form.append("request_id",requestId);
    form.append("email",email);
    form.append("file",file,file.name);
    const session=getSession();
    const response=await fetch(`${BASE}/functions/v1/infoservice-attachment-upload`,{
      method:"POST",
      headers:{"apikey":KEY,...(session?.access_token?{"Authorization":`Bearer ${session.access_token}`}:{})},
      body:form,
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data?.error||"Supporting file upload failed.");
    return data;
  },
  async uploadInfoServiceAttachment(requestId:string,file:File) {
    const session=getSession();
    const userId=session?.user?.id;
    if(!userId) throw new Error("Sign in before uploading supporting documents.");
    const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
    const uniqueName=typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2);
    const storagePath=`${userId}/${requestId}/${uniqueName}-${safeName}`;
    const encodedPath=storagePath.split("/").map(encodeURIComponent).join("/");
    await request(`/storage/v1/object/infoservice-attachments/${encodedPath}`,{
      method:"POST",
      headers:{"Content-Type":file.type||"application/octet-stream","x-upsert":"false"},
      body:file,
    });
    try {
      const [attachment]=await this.insert("infoservice_attachments",{
        request_id:requestId,
        user_id:userId,
        storage_path:storagePath,
        file_name:file.name,
        mime_type:file.type||null,
        size_bytes:file.size,
      });
      return attachment;
    } catch(error) {
      try {
        await request(`/storage/v1/object/infoservice-attachments/${encodedPath}`,{method:"DELETE"});
      } catch { /* best-effort cleanup if metadata could not be saved */ }
      throw error;
    }
  },
  async getInfoServiceAttachmentUrl(storagePath:string,expiresIn=3600):Promise<string> {
    const encodedPath=storagePath.split("/").map(encodeURIComponent).join("/");
    const data=await request(`/storage/v1/object/sign/infoservice-attachments/${encodedPath}`,{
      method:"POST",
      body:JSON.stringify({expiresIn}),
    });
    const signed=data?.signedURL||data?.signedUrl;
    if(!signed) throw new Error("Could not create a secure link for this attachment.");
    if(/^https?:\/\//i.test(signed)) return signed;
    return `${BASE}/storage/v1${signed.startsWith("/")?signed:`/${signed}`}`;
  },
  async update<T=any>(table:string,filters:string,values:Record<string,unknown>):Promise<T[]> {
    return request(`/rest/v1/${table}?${filters}`,{method:"PATCH",headers:{"Prefer":"return=representation"},body:JSON.stringify(values)});
  },
  async remove(table:string,filters:string):Promise<void> {
    await request(`/rest/v1/${table}?${filters}`,{method:"DELETE"});
  },
  async getReportFileUrl(storagePath:string,expiresIn=3600):Promise<string> {
    const encodedPath=storagePath.split("/").map(encodeURIComponent).join("/");
    const data=await request(`/storage/v1/object/sign/information-reports/${encodedPath}`,{
      method:"POST",
      body:JSON.stringify({expiresIn}),
    });
    const signed=data?.signedURL||data?.signedUrl;
    if(!signed) throw new Error("Could not create a secure link for this report document.");
    if(/^https?:\/\//i.test(signed)) return signed;
    return `${BASE}/storage/v1${signed.startsWith("/")?signed:`/${signed}`}`;
  },
  async rpc<T=any>(fn:string,args:Record<string,unknown>):Promise<T> {
    return request(`/rest/v1/rpc/${fn}`,{method:"POST",body:JSON.stringify(args)});
  },
  async invoke<T=any>(fn:string,body:Record<string,unknown>):Promise<T>{
    return request(`/functions/v1/${fn}`,{method:"POST",body:JSON.stringify(body)});
  },
  async role(userId:string):Promise<string|null> {
    const rows=await request(`/rest/v1/user_roles?select=role&user_id=eq.${encodeURIComponent(userId)}&limit=1`);
    return rows?.[0]?.role || null;
  },
  async businessInvestment<T=any>(action:string,payload:Record<string,unknown>={}):Promise<T> {
    return request("/functions/v1/business-investment-access",{method:"POST",body:JSON.stringify({action,...payload})});
  },
  async industryAnalysis<T=any>(action:string,payload:Record<string,unknown>={}):Promise<T> {
    return request("/functions/v1/industry-analysis-access",{method:"POST",body:JSON.stringify({action,...payload})});
  },
};
