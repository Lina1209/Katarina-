const GH="https://api.github.com", MAX_FILES=5, MAX_FILE=45*1024, MAX_BODY=300*1024;
let jwks=null, jwksAt=0;
const enc=s=>new TextEncoder().encode(s);
function b64bytes(s){s=s.replace(/-/g,"+").replace(/_/g,"/");s+="=".repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function part(s){return JSON.parse(new TextDecoder().decode(b64bytes(s)));}
function b64url(bytes){let b="";for(const x of new Uint8Array(bytes))b+=String.fromCharCode(x);return btoa(b).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");}
function derLen(n){
 if(n<128)return Uint8Array.of(n);
 const a=[];while(n){a.unshift(n&255);n>>=8;}
 return Uint8Array.of(0x80|a.length,...a);
}
function joinBytes(...parts){const n=parts.reduce((s,p)=>s+p.length,0),out=new Uint8Array(n);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;}
function pkcs1ToPkcs8(der){
 const algorithm=Uint8Array.of(0x30,0x0d,0x06,0x09,0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x01,0x05,0x00);
 const octets=joinBytes(Uint8Array.of(0x04),derLen(der.length),der);
 const body=joinBytes(Uint8Array.of(0x02,0x01,0x00),algorithm,octets);
 return joinBytes(Uint8Array.of(0x30),derLen(body.length),body).buffer;
}
function pemBytes(p){
 const m=String(p).trim().match(/^-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----$/);
 if(!m)throw Error("Invalid GitHub App private key PEM.");
 const label=m[1],der=Uint8Array.from(atob(m[2].replace(/\s/g,"")),c=>c.charCodeAt(0));
 if(label==="PRIVATE KEY")return der.buffer;
 if(label==="RSA PRIVATE KEY")return pkcs1ToPkcs8(der);
 throw Error("Unsupported private key format. Use the unencrypted RSA PEM downloaded from GitHub.");
}
function reply(data,status,origin){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","access-control-allow-origin":origin,"access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type, cf-access-jwt-assertion","access-control-allow-credentials":"true","vary":"Origin"}});}
async function ownerAccess(req,e){
 const t=req.headers.get("cf-access-jwt-assertion");if(!t||!e.ACCESS_TEAM_DOMAIN||!e.ACCESS_AUD||!e.OWNER_EMAIL)throw Error("Cloudflare Access is not configured.");
 const p=t.split(".");if(p.length!==3)throw Error("Invalid Access token.");const h=part(p[0]),v=part(p[1]),now=Math.floor(Date.now()/1000),iss="https://"+e.ACCESS_TEAM_DOMAIN+".cloudflareaccess.com";
 if(v.iss!==iss||!Array.isArray(v.aud)||!v.aud.includes(e.ACCESS_AUD)||typeof v.exp!=="number"||v.exp<now||(v.nbf&&v.nbf>now+30)||String(v.email||"").toLowerCase()!==e.OWNER_EMAIL.toLowerCase())throw Error("Access identity is not authorized.");
 if(!jwks||Date.now()-jwksAt>300000){const r=await fetch("https://"+e.ACCESS_TEAM_DOMAIN+".cloudflareaccess.com/cdn-cgi/access/certs");if(!r.ok)throw Error("Unable to load Access signing keys.");jwks=await r.json();jwksAt=Date.now();}
 const j=jwks.keys.find(k=>k.kid===h.kid);if(!j)throw Error("Unknown Access signing key.");
 const k=await crypto.subtle.importKey("jwk",j,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",k,b64bytes(p[2]),enc(p[0]+"."+p[1])))throw Error("Invalid Access signature.");
}
async function appToken(e){
 if(!e.GITHUB_APP_ID||!e.GITHUB_INSTALLATION_ID||!e.GITHUB_APP_PRIVATE_KEY)throw Error("GitHub App credentials are not configured.");
 const n=Math.floor(Date.now()/1000),a=b64url(enc(JSON.stringify({alg:"RS256",typ:"JWT"}))),b=b64url(enc(JSON.stringify({iat:n-60,exp:n+540,iss:e.GITHUB_APP_ID}))),u=a+"."+b;
 const k=await crypto.subtle.importKey("pkcs8",pemBytes(e.GITHUB_APP_PRIVATE_KEY),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",k,enc(u)),jwt=u+"."+b64url(sig);
 const r=await fetch(GH+"/app/installations/"+encodeURIComponent(e.GITHUB_INSTALLATION_ID)+"/access_tokens",{method:"POST",headers:{authorization:"Bearer "+jwt,accept:"application/vnd.github+json","x-github-api-version":"2022-11-28"}});
 const d=await r.json();if(!r.ok||!d.token)throw Error("GitHub App could not issue an installation token.");return d.token;
}
async function api(t,path,options={}){
 const r=await fetch(GH+path,{...options,headers:{authorization:"Bearer "+t,accept:"application/vnd.github+json","content-type":"application/json","x-github-api-version":"2022-11-28",...(options.headers||{})}});
 const d=r.status===204?null:await r.json().catch(()=>({}));if(!r.ok){const x=Error(d?.message||"GitHub API error "+r.status);x.status=r.status;throw x;}return d;
}
const pathUrl=p=>p.split("/").map(encodeURIComponent).join("/");
function validPath(p){
 if(typeof p!=="string"||!p||p.length>240||p.startsWith("/")||p.includes("\\")||
   p.split("/").some(x=>!x||x==="."||x===".."||x.length>100)||
   /(^|\/)(\.git|\.github|node_modules|vendor|secrets?)(\/|$)/i.test(p)||
   /(^|\/)(\.env(?:\..*)?|\.dev\.vars|credentials?\.json|id_(?:rsa|ed25519)|.*\.(?:pem|key|p12|pfx|keystore))$/i.test(p)||
   /(^|\/)(?:wrangler\.toml|\.npmrc|\.gitmodules)$/i.test(p)) throw Error("File path is not allowed.");
}
function allowedRepo(repo,e){
 const allow=(e.ALLOWED_REPOSITORIES||"").split(",").map(x=>x.trim()).filter(Boolean);
 return typeof repo==="string"&&allow.includes(repo)&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo);
}
function validRef(ref){
 return typeof ref==="string"&&ref.length>0&&ref.length<=120&&!ref.startsWith("/")&&!ref.includes("\\")&&
   !ref.split("/").some(x=>!x||x==="."||x==="..")&&/^[A-Za-z0-9._/-]+$/.test(ref)&&!ref.includes("//");
}
async function readRequest(req,e){
 await ownerAccess(req,e);
 const raw=await req.text();
 if(enc(raw).byteLength>16*1024)throw Object.assign(Error("Request too large."),{status:413});
 let b;try{b=JSON.parse(raw);}catch{throw Object.assign(Error("Invalid JSON."),{status:400});}
 if(!allowedRepo(b.repository,e))throw Object.assign(Error("Repository is not allowlisted."),{status:403});
 if(!validRef(b.ref||"main"))throw Object.assign(Error("Invalid branch or ref."),{status:400});
 return {b,repo:b.repository,ref:b.ref||"main"};
}
async function readBranches(req,e,origin){
 const {repo}=await readRequest(req,e),[owner,name]=repo.split("/"),token=await appToken(e);
 const data=await api(token,"/repos/"+owner+"/"+name+"/branches?per_page=100");
 const branches=(Array.isArray(data)?data:[]).filter(x=>x&&typeof x.name==="string"&&x.commit?.sha)
   .map(x=>({name:x.name,sha:x.commit.sha}));
 return reply({success:true,repository:repo,branches},200,origin);
}
async function readTree(req,e,origin){
 const {repo,ref}=await readRequest(req,e),[owner,name]=repo.split("/"),token=await appToken(e);
 const data=await api(token,"/repos/"+owner+"/"+name+"/git/trees/"+encodeURIComponent(ref)+"?recursive=1");
 const files=(data.tree||[]).filter(x=>x.type==="blob"&&x.path).filter(x=>{try{validPath(x.path);return true;}catch{return false;}})
   .slice(0,5000).map(x=>({path:x.path,size:x.size||0,sha:x.sha}));
 return reply({success:true,repository:repo,ref,files,truncated:data.truncated===true||(data.tree||[]).length>5000},200,origin);
}
async function readFile(req,e,origin){
 const {b,repo,ref}=await readRequest(req,e),path=b.path;
 validPath(path);
 const [owner,name]=repo.split("/"),token=await appToken(e);
 const data=await api(token,"/repos/"+owner+"/"+name+"/contents/"+pathUrl(path)+"?ref="+encodeURIComponent(ref));
 if(data.type!=="file"||typeof data.content!=="string")throw Object.assign(Error("Only regular text files are supported."),{status:415});
 if((data.size||0)>200*1024)throw Object.assign(Error("File exceeds the 200 KB read limit."),{status:413});
 const bytes=b64bytes(data.content.replace(/\s/g,""));
 let content;
 try{content=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{throw Object.assign(Error("File is not valid UTF-8 text."),{status:415});}
 return reply({success:true,repository:repo,ref,path,sha:data.sha,size:data.size||bytes.length,content},200,origin);
}
async function write(req,e,origin){
 await ownerAccess(req,e);
 const raw=await req.text();if(enc(raw).byteLength>MAX_BODY)return reply({error:"Request too large."},413,origin);
 let b;try{b=JSON.parse(raw);}catch{return reply({error:"Invalid JSON."},400,origin);}
 const repo=b.repository;
 if(!allowedRepo(repo,e))return reply({error:"Repository is not allowlisted."},403,origin);
 const [owner,name]=repo.split("/"),base=b.baseBranch,branch=b.branch;
 const branchPrefix=String(e.ALLOWED_BRANCH_PREFIX||"katarina/");
 if(branchPrefix!=="katarina/"||!validRef(base)||typeof branch!=="string"||!branch.startsWith(branchPrefix)||!/^katarina\/[a-z0-9._/-]{1,100}$/i.test(branch)||branch.split("/").some(x=>!x||x==="."||x===".."))return reply({error:"Invalid repository or branch. ALLOWED_BRANCH_PREFIX must be katarina/."},400,origin);
 if(!Array.isArray(b.files)||b.files.length<1||b.files.length>MAX_FILES)return reply({error:"Select 1–5 files."},400,origin);
 const seen=new Set();for(const f of b.files){validPath(f.path);if(seen.has(f.path))return reply({error:"Duplicate file path."},400,origin);seen.add(f.path);if(f.approved!==true||typeof f.expectedSha!=="string"||!/^[0-9a-f]{40}$/i.test(f.expectedSha)||typeof f.content!=="string")return reply({error:"Every file needs explicit approval, expected SHA and UTF-8 text."},400,origin);if(enc(f.content).byteLength>MAX_FILE)return reply({error:"File exceeds 45 KB."},413,origin);}
 if(typeof b.message!=="string"||!b.message.trim()||b.message.length>180||typeof b.baseSha!=="string"||!/^[0-9a-f]{40}$/i.test(b.baseSha))return reply({error:"Commit message and exact base SHA are required."},400,origin);
 const token=await appToken(e),ref=await api(token,"/repos/"+owner+"/"+name+"/git/ref/heads/"+pathUrl(base));
 if(ref.object?.sha!==b.baseSha)return reply({error:"Base branch changed; reload and re-approve the patch.",code:"STALE_BASE"},409,origin);
 const baseCommit=await api(token,"/repos/"+owner+"/"+name+"/git/commits/"+b.baseSha),treeItems=[];
 for(const f of b.files){
  const current=await api(token,"/repos/"+owner+"/"+name+"/contents/"+pathUrl(f.path)+"?ref="+encodeURIComponent(base));
  if(current.sha!==f.expectedSha)return reply({error:"File changed since approval: "+f.path,code:"STALE_FILE"},409,origin);
  const blob=await api(token,"/repos/"+owner+"/"+name+"/git/blobs",{method:"POST",body:JSON.stringify({content:f.content,encoding:"utf-8"})});
  treeItems.push({path:f.path,mode:"100644",type:"blob",sha:blob.sha});
 }
 const tree=await api(token,"/repos/"+owner+"/"+name+"/git/trees",{method:"POST",body:JSON.stringify({base_tree:baseCommit.tree.sha,tree:treeItems})});
 const commit=await api(token,"/repos/"+owner+"/"+name+"/git/commits",{method:"POST",body:JSON.stringify({message:b.message,tree:tree.sha,parents:[b.baseSha]})});
 await api(token,"/repos/"+owner+"/"+name+"/git/refs",{method:"POST",body:JSON.stringify({ref:"refs/heads/"+branch,sha:commit.sha})});
 return reply({success:true,repository:repo,branch,baseBranch:base,baseSha:b.baseSha,commitSha:commit.sha,files:b.files.map(f=>f.path),branchUrl:"https://github.com/"+repo+"/tree/"+branch,note:"Committed only to the new branch. No PR opened or merged."},201,origin);
}
export default {async fetch(req,env){
 const origin=req.headers.get("origin")||"",allowed=env.APP_ORIGIN||"";
 if(!allowed||origin!==allowed)return new Response("Forbidden",{status:403});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"access-control-allow-origin":allowed,"access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type, cf-access-jwt-assertion","access-control-allow-credentials":"true","access-control-max-age":"600","vary":"Origin"}});
 if(req.method!=="POST")return reply({error:"Not found."},404,origin);
 const route=new URL(req.url).pathname;
 try{
  if(route==="/github/branches")return await readBranches(req,env,origin);
  if(route==="/github/tree")return await readTree(req,env,origin);
  if(route==="/github/file")return await readFile(req,env,origin);
  if(route==="/github/commit")return await write(req,env,origin);
  return reply({error:"Not found."},404,origin);
 }catch(err){return reply({error:err.message||"Request failed."},err.status|| (err.message==="GitHub API error 404"?404:400),origin);}
}};
