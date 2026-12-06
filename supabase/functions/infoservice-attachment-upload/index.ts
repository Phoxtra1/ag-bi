import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const allowed=new Set(["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","image/jpeg","image/png","image/webp","image/heic","image/heif"]);
const extAllowed=/\.(pdf|doc|docx|jpe?g|png|webp|heic|heif)$/i;
const mimeForName=(name:string)=>({pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",heic:"image/heic",heif:"image/heif"} as Record<string,string>)[name.split(".").pop()?.toLowerCase()||""]||"application/octet-stream";
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  const form=await req.formData();
  const requestId=String(form.get("request_id")||"").trim();
  const email=String(form.get("email")||"").trim().toLowerCase();
  const file=form.get("file");
  if(!/^[0-9a-f-]{36}$/i.test(requestId)||email.length<5||!email.includes("@")||!(file instanceof File))return json({error:"Request reference, email and file are required."},400);
  if(file.size<=0||file.size>15*1024*1024)return json({error:"Each file must be no larger than 15 MB."},413);
  if(!(allowed.has(file.type)||extAllowed.test(file.name)))return json({error:"Unsupported file type. Upload PDF, Word or document image files only."},415);
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!serviceKey)return json({error:"Attachment service is not configured."},503);
  const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:request,error:requestError}=await admin.from("infoservice_requests").select("id,email,user_id").eq("id",requestId).eq("email",email).maybeSingle();
  if(requestError||!request)return json({error:"Request reference and email did not match."},404);
  const {count,error:countError}=await admin.from("infoservice_attachments").select("id",{count:"exact",head:true}).eq("request_id",requestId);
  if(countError)throw countError;
  if((count||0)>=5)return json({error:"A maximum of five supporting files is allowed per request."},409);
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120)||"attachment";
  const folder=request.user_id?request.user_id:"guest";
  const path=`${folder}/${requestId}/${crypto.randomUUID()}-${safeName}`;
  const bytes=new Uint8Array(await file.arrayBuffer());
  const contentType=file.type||mimeForName(file.name);
  const {error:uploadError}=await admin.storage.from("infoservice-attachments").upload(path,bytes,{contentType,upsert:false});
  if(uploadError)throw uploadError;
  const {data:attachment,error:insertError}=await admin.from("infoservice_attachments").insert({
    request_id:requestId,user_id:request.user_id,storage_path:path,file_name:file.name,mime_type:contentType,size_bytes:file.size
  }).select("id,file_name,size_bytes").single();
  if(insertError){await admin.storage.from("infoservice-attachments").remove([path]);throw insertError;}
  return json({uploaded:true,attachment});
 }catch(error){return json({error:error instanceof Error?error.message:"Could not upload this supporting file."},400);}
});
