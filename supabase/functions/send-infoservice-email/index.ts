import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const auth=req.headers.get("Authorization")||"";
  const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}}});
  const {data:{user},error:userError}=await client.auth.getUser();
  if(userError||!user)return json({error:"Sign in required."},401);
  const {data:role}=await client.from("user_roles").select("role").eq("user_id",user.id).in("role",["admin","reviewer","support"]).limit(1).maybeSingle();
  if(!role)return json({error:"Staff access required."},403);
  const input=await req.json();
  const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const apiKey=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("RESEND_FROM_EMAIL");
  if(!apiKey||!from)return json({error:"Email delivery is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL as Supabase Edge Function secrets."},503);
  let request:any=null,invoice:any=null,to="",subject=String(input.subject||"").trim(),body=String(input.body||"").trim();
  if(input.invoice_id){
   const {data,error}=await admin.from("invoices").select("*").eq("id",input.invoice_id).single();
   if(error||!data)return json({error:"Quotation or invoice not found."},404);
   invoice=data;to=data.customer_email||"";
   if(!to)return json({error:"This document has no customer email address."},400);
   if(!subject)subject=`${data.document_type==="invoice"?"Invoice":"Quotation"} ${data.invoice_number} — Amineva Global`;
   if(!body)body=`Dear ${data.customer_name||"Client"},\n\nReference: ${data.invoice_number}\nDescription: ${data.description}\nAmount: ${data.currency} ${Number(data.amount).toFixed(2)}\nTerms: ${data.terms||"As agreed."}\n\nAmineva Global — Info Solutions`;
   if(data.infoservice_request_id){const found=await admin.from("infoservice_requests").select("id,email").eq("id",data.infoservice_request_id).maybeSingle();request=found.data;}
  }else if(input.request_id){
   const found=await admin.from("infoservice_requests").select("id,email").eq("id",input.request_id).single();
   if(found.error||!found.data)return json({error:"Info Services request not found."},404);
   request=found.data;to=request.email;
  }else return json({error:"A request or invoice reference is required."},400);
  if(!subject||!body)return json({error:"Email subject and message are required."},400);
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject,text:body})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)return json({error:result.message||"Email could not be sent."},502);
  if(invoice)await admin.from("invoices").update({sent_at:new Date().toISOString()}).eq("id",invoice.id);
  if(request)await admin.from("infoservice_messages").insert({request_id:request.id,recipient_email:to,subject,body,sent_by:user.id,provider_message_id:result.id});
  return json({sent:true,id:result.id});
 }catch(e){return json({error:e instanceof Error?e.message:"Email send failed."},400);}
});