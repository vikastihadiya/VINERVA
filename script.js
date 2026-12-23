
const $ = s => document.querySelector(s);
const safeParse = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };
const state = { products: [], cart: safeParse("vinerva_cart", []), wishlist: safeParse("vinerva_wishlist", []), pendingPhone: "" };

document.addEventListener("DOMContentLoaded", async () => {
  $("#year").textContent = new Date().getFullYear();
  bindEvents(); renderCounts(); setBusinessDetails();
  await loadProducts(); await loadReviews(); await refreshAuthState();
});

function bindEvents() {
  $("#searchInput").addEventListener("input", renderProducts);
  $("#categoryFilter").addEventListener("change", renderProducts);
  $("#sortFilter").addEventListener("change", renderProducts);
  $("#cartButton").addEventListener("click", openCart);
  $("#wishlistButton").addEventListener("click", openWishlist);
  $("#accountButton").addEventListener("click", () => $("#authDialog").showModal());
  $("#checkoutButton").addEventListener("click", () => { if(!state.cart.length)return showToast("Your bag is empty."); $("#cartDialog").close(); $("#checkoutDialog").showModal(); });
  document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => $("#"+b.dataset.close).close()));
  $("#customBoxForm").addEventListener("submit", addCustomBox);
  $("#checkoutForm").addEventListener("submit", placeOrder);
  $("#feedbackForm").addEventListener("submit", submitFeedback);
  $("#otpForm").addEventListener("submit", sendOtp);
  $("#verifyOtpForm").addEventListener("submit", verifyOtp);
  $("#setPasswordForm").addEventListener("submit", setAccountPassword);
  $("#passwordLoginForm").addEventListener("submit", passwordLogin);
  $("#showPhoneAuth").addEventListener("click", () => switchAuth("phone"));
  $("#showPasswordAuth").addEventListener("click", () => switchAuth("password"));
  $("#signOutButton").addEventListener("click", signOut);
  document.querySelectorAll(".category-chip[data-category]").forEach(b => b.addEventListener("click", () => { $("#categoryFilter").value=b.dataset.category; document.querySelectorAll(".category-chip[data-category]").forEach(x=>x.classList.toggle("active",x===b)); renderProducts(); $("#shop").scrollIntoView({behavior:"smooth"}); }));
}

function setBusinessDetails(){
  const address=VINERVA_SETTINGS.businessAddress || "Amroha / Dhanaura, Uttar Pradesh, India";
  $("#businessAddress").textContent=address; $("#footerAddress").textContent=address;
  if(VINERVA_SETTINGS.mapUrl) $("#mapLink").href=VINERVA_SETTINGS.mapUrl;
}

async function loadProducts(){
  if(!db || SUPABASE_URL.includes("YOUR-PROJECT")){state.products=sampleProducts();renderProducts();return;}
  const {data,error}=await db.from("products").select("*").eq("is_active",true).order("created_at",{ascending:false});
  if(error){console.error(error);state.products=sampleProducts();showToast("Live products could not load; showing preview items.");}else state.products=data||[];
  if(state.products.length){
    const ids=state.products.map(p=>String(p.id));
    const {data:imgs}=await db.from("product_images").select("product_id,image_url,sort_order").in("product_id",ids).order("sort_order");
    const {data:reviews}=await db.from("product_reviews").select("product_id,rating").eq("status","approved");
    state.products=state.products.map(p=>({...p,gallery:(imgs||[]).filter(x=>x.product_id===String(p.id)).map(x=>x.image_url),ratingRows:(reviews||[]).filter(r=>r.product_id===String(p.id))}));
  }
  renderProducts();
}

function sampleProducts(){return [
  {id:"demo-1",name:"Blush Bloom Earrings",category:"Jewellery",price:399,stock:5,image_url:"",description:"A delicate everyday statement.",gallery:[]},
  {id:"demo-2",name:"Chocolate Love Box",category:"Chocolates",price:549,stock:5,image_url:"",description:"A sweet little celebration.",gallery:[]},
  {id:"demo-3",name:"The Celebration Hamper",category:"Surprise Boxes",price:999,stock:5,image_url:"",description:"A thoughtful mix of surprises.",gallery:[]},
  {id:"demo-4",name:"Golden Hour Necklace",category:"Jewellery",price:499,stock:5,image_url:"",description:"A versatile gift for someone special.",gallery:[]}
];}

function ratingInfo(p){const rows=p.ratingRows||[];if(!rows.length)return {avg:0,count:0};return {avg:rows.reduce((n,r)=>n+Number(r.rating),0)/rows.length,count:rows.length};}

function renderProducts(){
 const query=$("#searchInput").value.trim().toLowerCase(),cat=$("#categoryFilter").value,sort=$("#sortFilter").value;
 let products=state.products.filter(p=>(cat==="all"||p.category===cat)&&(`${p.name} ${p.description||""} ${p.category}`).toLowerCase().includes(query));
 if(sort==="price-low")products.sort((a,b)=>a.price-b.price);
 if(sort==="price-high")products.sort((a,b)=>b.price-a.price);
 if(sort==="rating")products.sort((a,b)=>ratingInfo(b).avg-ratingInfo(a).avg);
 $("#productGrid").innerHTML=products.length?products.map(p=>{
  const imgs=p.gallery?.length?p.gallery:[p.image_url].filter(Boolean);
  const r=ratingInfo(p);
  return `<article class="product-card"><button class="product-photo" data-gallery="${esc(p.id)}" aria-label="View ${esc(p.name)} photos">${imgs[0]?`<img class="product-image" src="${esc(imgs[0])}" alt="${esc(p.name)}" loading="lazy">`:`<div class="product-placeholder">VINERVA</div>`}<span class="photo-count">${imgs.length>1?imgs.length+" photos":"View details"}</span></button><div class="product-info"><div class="product-category">${esc(p.category||"Gift")}</div><h3>${esc(p.name)}</h3><div class="muted">${esc(p.description||"")}</div><div class="product-rating">${r.count?`★ ${r.avg.toFixed(1)} (${r.count})`:"Not rated yet"}</div><div class="product-bottom"><span class="price">${money(p.price)}</span><div><button class="small-button" data-wish="${esc(p.id)}" aria-label="Add to wishlist">${state.wishlist.includes(String(p.id))?"♥":"♡"}</button><button class="small-button" data-add="${esc(p.id)}" ${Number(p.stock)<=0?"disabled":""}>Add to bag</button></div></div></div></article>`;
 }).join(""):`<p class="empty-state">No products found. Please try another search.</p>`;
 document.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>addToCart(b.dataset.add)));
 document.querySelectorAll("[data-wish]").forEach(b=>b.addEventListener("click",()=>toggleWishlist(b.dataset.wish)));
 document.querySelectorAll("[data-gallery]").forEach(b=>b.addEventListener("click",()=>showProductGallery(b.dataset.gallery)));
 $("#feedbackProduct").innerHTML='<option value="">General store feedback</option>'+state.products.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
}

function showProductGallery(id){
 const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
 const imgs=p.gallery?.length?p.gallery:[p.image_url].filter(Boolean);
 if(!imgs.length)return showToast("Product photos will be added soon.");
 const w=window.open("","_blank","noopener");if(!w)return;
 w.document.write(`<title>${esc(p.name)}</title><style>body{font-family:Arial;background:#f7f1eb;text-align:center;padding:20px}img{max-width:90vw;max-height:78vh;object-fit:contain;margin:8px;border-radius:8px}h2{color:#642e3b}</style><h2>${esc(p.name)}</h2>${imgs.map(u=>`<img src="${esc(u)}" alt="${esc(p.name)}">`).join("")}`);
}

function addToCart(id,custom=null){
 const p=custom||state.products.find(x=>String(x.id)===String(id));if(!p)return;
 const key=String(p.id),existing=state.cart.find(x=>String(x.id)===key);
 if(existing)existing.quantity+=1;
 else state.cart.push({id:key,name:p.name,price:Number(p.price),quantity:1,custom:!!p.custom,details:p.details||""});
 saveCart();showToast("Added to your bag.");
}

function toggleWishlist(id){
 id=String(id);
 state.wishlist=state.wishlist.includes(id)?state.wishlist.filter(x=>x!==id):[...state.wishlist,id];
 localStorage.setItem("vinerva_wishlist",JSON.stringify(state.wishlist));
 renderCounts();renderProducts();
 showToast(state.wishlist.includes(id)?"Saved to wishlist.":"Removed from wishlist.");
}

function saveCart(){localStorage.setItem("vinerva_cart",JSON.stringify(state.cart));renderCounts();}
function renderCounts(){$("#cartCount").textContent=state.cart.reduce((n,x)=>n+Number(x.quantity||0),0);$("#wishlistCount").textContent=state.wishlist.length;}
function cartTotal(){return state.cart.reduce((n,x)=>n+Number(x.price)*Number(x.quantity),0);}
function openCart(){renderCart();$("#cartDialog").showModal();}

function renderCart(){
 $("#cartItems").innerHTML=state.cart.length?state.cart.map((x,i)=>`<div class="cart-row"><div class="cart-row-main"><strong>${esc(x.name)}</strong><br><span>${money(x.price)} each</span><div class="qty-control"><button data-dec="${i}" aria-label="Decrease quantity">−</button><span>${x.quantity}</span><button data-inc="${i}" aria-label="Increase quantity">+</button></div><button class="text-link" data-move="${i}">Move to wishlist</button></div><div><strong>${money(x.price*x.quantity)}</strong><br><button class="remove-link" data-remove="${i}">Remove</button></div></div>`).join(""):`<p class="empty-state">Your bag is waiting for something lovely.</p>`;
 $("#cartTotal").textContent=money(cartTotal());
 document.querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>changeQty(+b.dataset.inc,1));
 document.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>changeQty(+b.dataset.dec,-1));
 document.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{state.cart.splice(+b.dataset.remove,1);saveCart();renderCart();});
 document.querySelectorAll("[data-move]").forEach(b=>b.onclick=()=>{const item=state.cart.splice(+b.dataset.move,1)[0];if(!item.custom&&!state.wishlist.includes(String(item.id)))state.wishlist.push(String(item.id));localStorage.setItem("vinerva_wishlist",JSON.stringify(state.wishlist));saveCart();renderCart();});
}

function changeQty(i,delta){
 const item=state.cart[i];if(!item)return;
 const p=state.products.find(x=>String(x.id)===String(item.id));
 const max=p?Number(p.stock):99;
 item.quantity=Math.max(1,Math.min(max||99,item.quantity+delta));
 saveCart();renderCart();
}

function openWishlist(){
 const items=state.products.filter(p=>state.wishlist.includes(String(p.id)));
 $("#wishlistItems").innerHTML=items.length?items.map(p=>`<div class="cart-row"><div><strong>${esc(p.name)}</strong><br>${money(p.price)}</div><div><button class="small-button" data-wishadd="${esc(p.id)}">Move to bag</button><button class="remove-link" data-wishremove="${esc(p.id)}">Remove</button></div></div>`).join(""):`<p class="empty-state">Your wishlist is empty.</p>`;
 document.querySelectorAll("[data-wishadd]").forEach(b=>b.onclick=()=>{addToCart(b.dataset.wishadd);state.wishlist=state.wishlist.filter(x=>x!==String(b.dataset.wishadd));localStorage.setItem("vinerva_wishlist",JSON.stringify(state.wishlist));renderCounts();openWishlist();});
 document.querySelectorAll("[data-wishremove]").forEach(b=>b.onclick=()=>{state.wishlist=state.wishlist.filter(x=>x!==String(b.dataset.wishremove));localStorage.setItem("vinerva_wishlist",JSON.stringify(state.wishlist));renderCounts();openWishlist();});
 $("#wishlistDialog").showModal();
}

function addCustomBox(e){
 e.preventDefault();
 const addons=[...$("#boxAddons").selectedOptions].map(o=>({name:o.value,price:+o.dataset.price}));
 const style=$("#boxStyle").value,message=$("#boxMessage").value.trim();
 addToCart("custom-"+Date.now(),{id:"custom-"+Date.now(),name:style,price:299+addons.reduce((n,x)=>n+x.price,0),custom:true,details:JSON.stringify({addons,message,style})});
}

async function placeOrder(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const message = $("#checkoutMessage");

  if (!state.cart.length) {
    showToast("Your bag is empty.");
    return;
  }

  const customer = Object.fromEntries(new FormData(form).entries());

  if (!db || SUPABASE_URL.includes("YOUR-PROJECT")) {
    message.textContent = "Preview only: connect Supabase and create the database tables before accepting real orders.";
    return;
  }

  const payload = {
    customer_name: customer.customer_name,
    phone: customer.phone,
    email: customer.email || null,
    address: customer.address,
    city: customer.city,
    pincode: customer.pincode,
    note: customer.note || null,
    total_amount: cartTotal(),
    payment_status: "pending",
    order_status: "pending"
  };

  const { data, error } = await db.from("orders").insert([payload]).select("id").single();

  if (error) {
    console.error("Order submission error:", error);
    message.textContent = "We couldn't submit your order. Please try again.";
    return;
  }

  const items = state.cart.map(item => ({
    order_id: data.id,
    product_id: state.products.some(p => String(p.id) === String(item.id)) ? item.id : null,
    product_name: item.name,
    quantity: item.quantity,
    unit_price: item.price,
    custom_details: item.details || null
  }));

  const { error: itemError } = await db.from("order_items").insert(items);

  if (itemError) {
    console.error("Order items submission error:", itemError);
    message.textContent = `Order ${data.id} was created, but its items could not be saved. Please contact the store with this reference.`;
    return;
  }

  state.cart = [];
  saveCart();
  form.reset();
  message.textContent = `Order request submitted successfully. Reference: ${data.id}. Payment is pending verification.`;
  showToast("Order request submitted.");
}

async function loadReviews(){
 if(!db||SUPABASE_URL.includes("YOUR-PROJECT"))return;
 const {data,error}=await db.from("product_reviews").select("reviewer_name,rating,review_text,created_at,product_id").eq("status","approved").order("created_at",{ascending:false}).limit(50);
 if(error){console.warn("Reviews not loaded",error);return;}
 const rows=data||[];
 $("#reviewSummary").textContent=rows.length?`${rows.length} approved review(s) · Average ${ (rows.reduce((n,r)=>n+Number(r.rating),0)/rows.length).toFixed(1) } / 5`:"Be the first to share your experience.";
 $("#reviewList").innerHTML=rows.map(r=>{const p=state.products.find(x=>String(x.id)===r.product_id);return `<article class="review-card"><div class="review-stars">${"★".repeat(Number(r.rating))}${"☆".repeat(5-Number(r.rating))}</div><strong>${esc(r.reviewer_name)}</strong><p>${esc(r.review_text)}</p><small>${esc(p?.name||"VINERVA customer experience")}</small></article>`;}).join("");
}

async function submitFeedback(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const message = $("#feedbackMessage");

  if (!db || SUPABASE_URL.includes("YOUR-PROJECT")) {
    message.textContent = "Connect Supabase and set up the review table first.";
    return;
  }

  const f = Object.fromEntries(new FormData(form).entries());

  const { error } = await db.from("product_reviews").insert([{
    product_id: f.product_id || null,
    reviewer_name: f.reviewer_name,
    rating: Number(f.rating),
    review_text: f.review_text,
    status: "pending",
    is_admin_review: false
  }]);

  if (error) {
    console.error("Feedback submission error:", error);
    message.textContent = "Feedback could not be submitted. Please try again.";
    return;
  }

  form.reset();
  message.textContent = "Thank you! Your feedback has been submitted for review.";
  await loadReviews();
}

function switchAuth(mode){
 $("#otpForm").hidden=mode!=="phone";$("#verifyOtpForm").hidden=true;$("#setPasswordForm").hidden=true;$("#passwordLoginForm").hidden=mode!=="password";
 $("#showPhoneAuth").classList.toggle("active",mode==="phone");$("#showPasswordAuth").classList.toggle("active",mode==="password");$("#authMessage").textContent="";
}

async function sendOtp(e){
 e.preventDefault();
 const phone=normalisePhone(new FormData(e.currentTarget).get("phone"));
 if(!phone)return $("#authMessage").textContent="Enter a valid phone number with country code, e.g. +919876543210.";
 if(!db||SUPABASE_URL.includes("YOUR-PROJECT"))return $("#authMessage").textContent="Connect Supabase first.";
 const {error}=await db.auth.signInWithOtp({phone,options:{shouldCreateUser:true}});
 if(error)return $("#authMessage").textContent=error.message;
 state.pendingPhone=phone;$("#verifyOtpForm").hidden=false;$("#authMessage").textContent="OTP sent. Enter it above to verify your phone.";
}

async function verifyOtp(e){
 e.preventDefault();
 const token=new FormData(e.currentTarget).get("token");
 const {error}=await db.auth.verifyOtp({phone:state.pendingPhone,token,type:"sms"});
 if(error)return $("#authMessage").textContent=error.message;
 $("#verifyOtpForm").hidden=true;$("#setPasswordForm").hidden=false;$("#authMessage").textContent="Phone verified. Create a password for future logins.";
}

async function setAccountPassword(e){
 e.preventDefault();
 const password=new FormData(e.currentTarget).get("password");
 const {error}=await db.auth.updateUser({password});
 if(error)return $("#authMessage").textContent=error.message;
 $("#authMessage").textContent="Account password saved. You can use phone and password next time.";
 $("#setPasswordForm").hidden=true;$("#signOutButton").hidden=false;$("#accountButton").textContent="Account";
}

async function passwordLogin(e){
 e.preventDefault();
 const f=Object.fromEntries(new FormData(e.currentTarget).entries());
 const phone=normalisePhone(f.phone);
 const {error}=await db.auth.signInWithPassword({phone,password:f.password});
 if(error)return $("#authMessage").textContent=error.message;
 $("#authMessage").textContent="You are logged in.";$("#signOutButton").hidden=false;$("#accountButton").textContent="Account";
}

async function refreshAuthState(){
 if(!db||SUPABASE_URL.includes("YOUR-PROJECT"))return;
 const {data}=await db.auth.getSession();
 if(data.session){$("#accountButton").textContent="Account";$("#signOutButton").hidden=false;}
}

async function signOut(){
 await db.auth.signOut();$("#accountButton").textContent="Login";$("#signOutButton").hidden=true;$("#authMessage").textContent="Signed out.";
}

function normalisePhone(v){
 let p=String(v||"").replace(/[\s()-]/g,"");
 if(/^\d{10}$/.test(p))p="+91"+p;
 return /^\+[1-9]\d{7,14}$/.test(p)?p:null;
}

function showToast(m){
 const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove("show"),2500);
}

function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
