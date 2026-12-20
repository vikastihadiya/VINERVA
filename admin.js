document.addEventListener("DOMContentLoaded", async () => {
  if (!db || SUPABASE_URL.includes("YOUR-PROJECT")) {
    document.querySelector("#loginMessage").textContent = "Add your Supabase URL and anon key in supabase-config.js first.";
    return;
  }
  document.querySelector("#loginForm").addEventListener("submit", login);
  document.querySelector("#logoutButton").addEventListener("click", logout);
  document.querySelector("#productForm").addEventListener("submit", saveProduct);
  const { data } = await db.auth.getSession();
  if (data.session) await showDashboard();
});

async function login(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const { error } = await db.auth.signInWithPassword({email:form.get("email"),password:form.get("password")});
  if (error) return message("#loginMessage",error.message);
  await showDashboard();
}
async function logout(){await db.auth.signOut();document.querySelector("#dashboard").hidden=true;document.querySelector("#loginPanel").hidden=false;}
async function showDashboard(){
  const {data:{user}}=await db.auth.getUser();
  if(!user){message("#loginMessage","Please sign in.");return;}
  // Actual authorisation must be enforced by Supabase RLS policies, not by hiding this page.
  const {data:allowed,error}=await db.rpc("is_admin");
  if(error || allowed !== true){await db.auth.signOut();message("#loginMessage","This account is not authorised as an administrator.");return;}
  document.querySelector("#loginPanel").hidden=true;document.querySelector("#dashboard").hidden=false;
  await Promise.all([loadAdminProducts(),loadAdminOrders()]);
}
async function saveProduct(event){
  event.preventDefault();
  const form=new FormData(event.currentTarget);
  const product={name:String(form.get("name")).trim(),category:form.get("category"),price:Number(form.get("price")),stock:Number(form.get("stock")),image_url:String(form.get("image_url")||"").trim()||null,description:String(form.get("description")||"").trim(),is_active:true};
  if(!product.name || !Number.isFinite(product.price) || product.price<=0 || !Number.isInteger(product.stock) || product.stock<0) return message("#productMessage","Please enter valid product details.");
  const {error}=await db.from("products").insert([product]);
  if(error)return message("#productMessage",error.message);
  event.currentTarget.reset();message("#productMessage","Product saved.");await loadAdminProducts();
}
async function loadAdminProducts(){
  const {data,error}=await db.from("products").select("*").order("created_at",{ascending:false});
  if(error){document.querySelector("#adminProducts").textContent=error.message;return;}
  document.querySelector("#adminProducts").innerHTML=`<table class="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Action</th></tr></thead><tbody>${(data||[]).map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.category)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td><button class="small-button" data-delete="${esc(p.id)}">Delete</button></td></tr>`).join("")}</tbody></table>`;
  document.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteProduct(b.dataset.delete)));
}
async function deleteProduct(id){
  if(!confirm("Delete this product?"))return;
  const {error}=await db.from("products").delete().eq("id",id);
  if(error)alert(error.message);else await loadAdminProducts();
}
async function loadAdminOrders(){
  const {data,error}=await db.from("orders").select("*").order("created_at",{ascending:false}).limit(100);
  if(error){document.querySelector("#adminOrders").textContent=error.message;return;}
  document.querySelector("#adminOrders").innerHTML=`<table class="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Update</th></tr></thead><tbody>${(data||[]).map(o=>`<tr><td>${esc(String(o.id).slice(0,8))}</td><td>${esc(o.customer_name)}<br>${esc(o.phone)}</td><td>${money(o.total_amount)}</td><td>${esc(o.payment_status)}</td><td>${esc(o.order_status)}</td><td><select data-status="${esc(o.id)}"><option value="">Choose</option><option value="confirmed">Confirm</option><option value="packed">Packed</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancel</option></select><button class="small-button" data-update="${esc(o.id)}">Save</button><button class="small-button" data-paid="${esc(o.id)}">Verify paid</button></td></tr>`).join("")}</tbody></table>`;
  document.querySelectorAll("[data-update]").forEach(b=>b.addEventListener("click",()=>updateOrder(b.dataset.update)));
  document.querySelectorAll("[data-paid]").forEach(b=>b.addEventListener("click",()=>verifyPayment(b.dataset.paid)));
}
async function updateOrder(id){
  const status=document.querySelector(`[data-status="${CSS.escape(id)}"]`).value;if(!status)return alert("Choose a status first.");
  const {error}=await db.from("orders").update({order_status:status}).eq("id",id);
  if(error)alert(error.message);else await loadAdminOrders();
}
async function verifyPayment(id){
  if(!confirm("Have you independently checked the payment in your UPI/bank account?"))return;
  const {error}=await db.from("orders").update({payment_status:"paid"}).eq("id",id);
  if(error)alert(error.message);else await loadAdminOrders();
}
function message(selector,text){document.querySelector(selector).textContent=text;}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
