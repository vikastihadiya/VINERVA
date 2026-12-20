const $ = selector => document.querySelector(selector);
const state = { products: [], cart: JSON.parse(localStorage.getItem("vinerva_cart") || "[]"), wishlist: JSON.parse(localStorage.getItem("vinerva_wishlist") || "[]") };

document.addEventListener("DOMContentLoaded", async () => {
  $("#year").textContent = new Date().getFullYear();
  bindEvents();
  renderCounts();
  await loadProducts();
});

function bindEvents() {
  $("#searchInput").addEventListener("input", renderProducts);
  $("#categoryFilter").addEventListener("change", renderProducts);
  $("#cartButton").addEventListener("click", openCart);
  $("#wishlistButton").addEventListener("click", () => {
    const names = state.products.filter(p => state.wishlist.includes(p.id)).map(p => p.name);
    showToast(names.length ? "Wishlist: " + names.join(", ") : "Your wishlist is empty.");
  });
  $("#checkoutButton").addEventListener("click", () => {
    if (!state.cart.length) return showToast("Your bag is empty.");
    $("#cartDialog").close();
    $("#checkoutDialog").showModal();
  });
  document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => $("#" + button.dataset.close).close()));
  $("#customBoxForm").addEventListener("submit", addCustomBox);
  $("#checkoutForm").addEventListener("submit", placeOrder);
}

async function loadProducts() {
  if (!db || SUPABASE_URL.includes("YOUR-PROJECT")) {
    state.products = sampleProducts();
    renderProducts();
    showToast("Preview mode: connect Supabase to load live products.");
    return;
  }
  const { data, error } = await db.from("products").select("*").eq("is_active", true).order("created_at", { ascending: false });
  if (error) {
    console.error(error);
    state.products = sampleProducts();
    showToast("Could not load live products. Showing preview items.");
  } else state.products = data || [];
  renderProducts();
}

function sampleProducts() {
  return [
    {id:"demo-1",name:"Blush Bloom Earrings",category:"Jewellery",price:399,stock:5,image_url:"",description:"A delicate everyday statement."},
    {id:"demo-2",name:"Chocolate Love Box",category:"Chocolates",price:549,stock:5,image_url:"",description:"A sweet little celebration."},
    {id:"demo-3",name:"The Celebration Hamper",category:"Surprise Boxes",price:999,stock:5,image_url:"",description:"A thoughtful mix of surprises."},
    {id:"demo-4",name:"Golden Hour Necklace",category:"Jewellery",price:499,stock:5,image_url:"",description:"A versatile gift for someone special."}
  ];
}

function renderProducts() {
  const query = $("#searchInput").value.trim().toLowerCase();
  const category = $("#categoryFilter").value;
  const products = state.products.filter(p => (category === "all" || p.category === category) &&
    (`${p.name} ${p.description || ""} ${p.category}`).toLowerCase().includes(query));
  $("#productGrid").innerHTML = products.length ? products.map(p => `
    <article class="product-card">
      ${p.image_url ? `<img class="product-image" src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" loading="lazy">` : `<div class="product-placeholder">VINERVA</div>`}
      <div class="product-info">
        <div class="product-category">${escapeHtml(p.category || "Gift")}</div>
        <h3>${escapeHtml(p.name)}</h3>
        <div class="muted">${escapeHtml(p.description || "")}</div>
        <div class="product-bottom"><span class="price">${money(p.price)}</span>
          <div><button class="small-button" data-wish="${escapeHtml(p.id)}">♡</button>
          <button class="small-button" data-add="${escapeHtml(p.id)}" ${Number(p.stock) <= 0 ? "disabled" : ""}>Add</button></div>
        </div>
      </div>
    </article>`).join("") : `<p class="empty-state">No products found. Please try another search.</p>`;
  document.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => addToCart(b.dataset.add)));
  document.querySelectorAll("[data-wish]").forEach(b => b.addEventListener("click", () => toggleWishlist(b.dataset.wish)));
}

function addToCart(id, custom = null) {
  const product = custom || state.products.find(p => String(p.id) === String(id));
  if (!product) return;
  const key = String(product.id);
  const existing = state.cart.find(item => String(item.id) === key);
  if (existing) existing.quantity += 1;
  else state.cart.push({ id:key, name:product.name, price:Number(product.price), quantity:1, custom:product.custom || false, details:product.details || "" });
  saveCart(); showToast("Added to your bag.");
}
function toggleWishlist(id) {
  state.wishlist = state.wishlist.includes(id) ? state.wishlist.filter(x => x !== id) : [...state.wishlist, id];
  localStorage.setItem("vinerva_wishlist", JSON.stringify(state.wishlist)); renderCounts(); showToast("Wishlist updated.");
}
function saveCart(){localStorage.setItem("vinerva_cart",JSON.stringify(state.cart));renderCounts();}
function renderCounts(){ $("#cartCount").textContent=state.cart.reduce((n,x)=>n+x.quantity,0);$("#wishlistCount").textContent=state.wishlist.length; }
function openCart() {
  $("#cartItems").innerHTML = state.cart.length ? state.cart.map((item,i)=>`<div class="cart-row"><div><strong>${escapeHtml(item.name)}</strong><br><span>${money(item.price)} × ${item.quantity}</span></div><div><strong>${money(item.price*item.quantity)}</strong><br><button data-remove="${i}">Remove</button></div></div>`).join("") : `<p class="empty-state">Your bag is waiting for something lovely.</p>`;
  $("#cartTotal").textContent = money(cartTotal());
  document.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{state.cart.splice(Number(b.dataset.remove),1);saveCart();openCart();}));
  $("#cartDialog").showModal();
}
function cartTotal(){return state.cart.reduce((n,x)=>n+x.price*x.quantity,0);}
function addCustomBox(event) {
  event.preventDefault();
  const selected = [...$("#boxAddons").selectedOptions];
  const addons = selected.map(o=>({name:o.value,price:Number(o.dataset.price)}));
  const price = 299 + addons.reduce((n,x)=>n+x.price,0);
  const style = $("#boxStyle").value, message = $("#boxMessage").value.trim();
  addToCart("custom-"+Date.now(), {id:"custom-"+Date.now(),name:style,price,quantity:1,custom:true,details:JSON.stringify({addons,message,style})});
}
async function placeOrder(event) {
  event.preventDefault();
  if (!state.cart.length) return showToast("Your bag is empty.");
  const form = new FormData(event.currentTarget);
  const customer = Object.fromEntries(form.entries());
  const payload = {customer_name:customer.customer_name,phone:customer.phone,email:customer.email||null,address:customer.address,city:customer.city,pincode:customer.pincode,note:customer.note||null,total_amount:cartTotal(),payment_status:"pending",order_status:"pending",items:state.cart};
  if (!db || SUPABASE_URL.includes("YOUR-PROJECT")) {
    $("#checkoutMessage").textContent = "Preview only: connect Supabase before accepting real orders.";
    return;
  }
  const { data, error } = await db.from("orders").insert([{
    customer_name:payload.customer_name, phone:payload.phone, email:payload.email,
    address:payload.address, city:payload.city, pincode:payload.pincode,
    note:payload.note, total_amount:payload.total_amount,
    payment_status:"pending", order_status:"pending"
  }]).select("id").single();
  if (error) {
    console.error(error);
    $("#checkoutMessage").textContent = "We couldn't submit your order. Please try again or contact us.";
    return;
  }
  const orderItems = state.cart.map(item=>({order_id:data.id,product_id:state.products.some(p=>String(p.id)===String(item.id))?item.id:null,product_name:item.name,quantity:item.quantity,unit_price:item.price,custom_details:item.details||null}));
  const itemResult = await db.from("order_items").insert(orderItems);
  if (itemResult.error) {
    console.error(itemResult.error);
    $("#checkoutMessage").textContent = `Order ${data.id} was created, but its items need administrator review. Please contact the store.`;
    return;
  }
  state.cart=[];saveCart();event.currentTarget.reset();
  $("#checkoutMessage").textContent = `Order request submitted. Reference: ${data.id}. Payment is pending manual verification.`;
  showToast("Order request submitted.");
}
function showToast(message){const t=$("#toast");t.textContent=message;t.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove("show"),2600);}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
