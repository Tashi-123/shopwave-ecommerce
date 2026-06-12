/* ── State ─────────────────────────────────────────────────── */
let currentUser = null;
let allProducts = [];
let activeCategory = 'All';
let detailQty = 1;

/* ── Init ──────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  await checkAuth();
  await loadProducts();
  buildCategoryPills();
  renderProducts(allProducts);
});

/* ── Auth ──────────────────────────────────────────────────── */
async function checkAuth() {
  try {
    const res = await fetch('/api/me');
    const data = await res.json();
    currentUser = data.user;
    updateNavAuth();
    if (currentUser) await updateCartBadge();
  } catch {}
}

function updateNavAuth() {
  const btn = document.getElementById('authNavBtn');
  if (currentUser) {
    btn.textContent = currentUser.name.split(' ')[0];
    btn.onclick = () => showUserMenu();
  } else {
    btn.textContent = 'Sign In';
    btn.onclick = () => navigate('auth');
  }
}

function showUserMenu() {
  const menu = document.createElement('div');
  menu.id = 'userMenu';
  menu.style.cssText = `position:fixed;top:60px;right:24px;background:var(--bg3);border:1px solid var(--border);border-radius:12px;padding:8px;z-index:200;min-width:160px;box-shadow:var(--shadow)`;
  menu.innerHTML = `
    <div style="padding:10px 14px;font-size:13px;color:var(--text2);border-bottom:1px solid var(--border);margin-bottom:6px">${currentUser.email}</div>
    <button onclick="navigate('orders');document.getElementById('userMenu')?.remove()" style="display:block;width:100%;padding:9px 14px;text-align:left;font-size:14px;color:var(--text);border-radius:8px;background:none;border:none;cursor:pointer;font-family:var(--font-body)">My Orders</button>
    <button onclick="logout();document.getElementById('userMenu')?.remove()" style="display:block;width:100%;padding:9px 14px;text-align:left;font-size:14px;color:var(--danger);border-radius:8px;background:none;border:none;cursor:pointer;font-family:var(--font-body)">Sign Out</button>
  `;
  document.body.appendChild(menu);
  setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 50);
}

async function handleLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  document.getElementById('loginError').textContent = '';
  if (!email || !password) { document.getElementById('loginError').textContent = 'Please fill all fields.'; return; }
  try {
    const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const data = await res.json();
    if (!res.ok) { document.getElementById('loginError').textContent = data.error; return; }
    currentUser = data.user;
    updateNavAuth();
    await updateCartBadge();
    showToast(`Welcome back, ${currentUser.name.split(' ')[0]}!`, 'success');
    navigate('home');
  } catch { document.getElementById('loginError').textContent = 'Network error.'; }
}

async function handleRegister() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  document.getElementById('regError').textContent = '';
  if (!name || !email || !password) { document.getElementById('regError').textContent = 'Please fill all fields.'; return; }
  if (password.length < 6) { document.getElementById('regError').textContent = 'Password must be at least 6 characters.'; return; }
  try {
    const res = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password }) });
    const data = await res.json();
    if (!res.ok) { document.getElementById('regError').textContent = data.error; return; }
    currentUser = data.user;
    updateNavAuth();
    showToast(`Account created! Welcome, ${currentUser.name.split(' ')[0]}!`, 'success');
    navigate('home');
  } catch { document.getElementById('regError').textContent = 'Network error.'; }
}

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  currentUser = null;
  updateNavAuth();
  document.getElementById('cartCount').classList.add('hidden');
  showToast('Signed out successfully.');
  navigate('home');
}

function switchTab(tab) {
  document.getElementById('authLogin').style.display = tab === 'login' ? 'flex' : 'none';
  document.getElementById('authRegister').style.display = tab === 'register' ? 'flex' : 'none';
  document.getElementById('authLogin').style.flexDirection = 'column';
  document.getElementById('authRegister').style.flexDirection = 'column';
  document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
  document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
}

/* ── Products ──────────────────────────────────────────────── */
async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    allProducts = await res.json();
  } catch { showToast('Failed to load products.', 'error'); }
}

function buildCategoryPills() {
  const cats = ['All', ...new Set(allProducts.map(p => p.category))];
  const container = document.getElementById('categoryPills');
  container.innerHTML = cats.map(c =>
    `<button class="pill${c === activeCategory ? ' active' : ''}" onclick="selectCategory('${c}')">${c}</button>`
  ).join('');
}

function selectCategory(cat) {
  activeCategory = cat;
  document.querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.textContent === cat));
  applyFilters();
}

function handleSearch(val) {
  applyFilters(val);
}

function applyFilters(searchVal) {
  const search = searchVal ?? document.getElementById('searchInput').value;
  const sort = document.getElementById('sortSelect').value;
  let filtered = [...allProducts];
  if (activeCategory !== 'All') filtered = filtered.filter(p => p.category === activeCategory);
  if (search) filtered = filtered.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  if (sort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
  if (sort === 'rating') filtered.sort((a, b) => b.rating - a.rating);
  renderProducts(filtered);
}

function renderProducts(products) {
  const grid = document.getElementById('productGrid');
  if (!products.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:80px 20px;color:var(--text2)"><p style="font-size:18px">No products found.</p></div>`;
    return;
  }
  grid.innerHTML = products.map(p => `
    <div class="product-card" onclick="navigate('product', '${p.id}')">
      <div class="product-card-img-wrap">
        <img class="product-card-img" src="${p.image}" alt="${p.name}" loading="lazy" />
      </div>
      <div class="product-card-body">
        <p class="product-card-cat">${p.category}</p>
        <p class="product-card-name">${p.name}</p>
        <div class="product-card-footer">
          <span class="product-card-price">$${p.price.toFixed(2)}</span>
          <span class="rating"><span>★</span> ${p.rating}</span>
        </div>
      </div>
    </div>
  `).join('');
}

/* ── Product Detail ────────────────────────────────────────── */
async function loadProductDetail(id) {
  detailQty = 1;
  try {
    const res = await fetch(`/api/products/${id}`);
    const p = await res.json();
    const stars = '★'.repeat(Math.floor(p.rating)) + (p.rating % 1 ? '½' : '');
    document.getElementById('productDetail').innerHTML = `
      <a class="back-link" onclick="navigate('home')">← Back to Shop</a>
      <div class="product-detail-grid">
        <img class="product-detail-img" src="${p.image}" alt="${p.name}" />
        <div>
          <p class="detail-cat">${p.category}</p>
          <h1 class="detail-name">${p.name}</h1>
          <div class="detail-rating"><span style="color:#f5c842">${stars}</span> ${p.rating} · ${p.stock} in stock</div>
          <p class="detail-price">$${p.price.toFixed(2)}</p>
          <p class="detail-desc">${p.description}</p>
          <p class="detail-stock">✓ In Stock</p>
          <div class="qty-wrap">
            <button class="qty-btn" onclick="changeDetailQty(-1)">−</button>
            <span id="detailQty">1</span>
            <button class="qty-btn" onclick="changeDetailQty(1)">+</button>
          </div>
          <div style="display:flex;gap:12px">
            <button class="btn-primary" onclick="addToCart('${p.id}')">Add to Cart</button>
            <button class="btn-outline" onclick="addToCart('${p.id}', true)">Buy Now</button>
          </div>
        </div>
      </div>
    `;
  } catch { showToast('Failed to load product.', 'error'); navigate('home'); }
}

function changeDetailQty(delta) {
  detailQty = Math.max(1, detailQty + delta);
  document.getElementById('detailQty').textContent = detailQty;
}

/* ── Cart ──────────────────────────────────────────────────── */
async function addToCart(productId, buyNow = false) {
  if (!currentUser) { showToast('Please sign in to add items.', 'error'); navigate('auth'); return; }
  try {
    const res = await fetch('/api/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, quantity: detailQty }) });
    if (!res.ok) throw new Error();
    await updateCartBadge();
    showToast('Added to cart!', 'success');
    if (buyNow) navigate('cart');
  } catch { showToast('Failed to add to cart.', 'error'); }
}

async function updateCartBadge() {
  if (!currentUser) return;
  try {
    const res = await fetch('/api/cart');
    const cart = await res.json();
    const total = cart.reduce((s, i) => s + i.quantity, 0);
    const badge = document.getElementById('cartCount');
    badge.textContent = total;
    badge.classList.toggle('hidden', total === 0);
  } catch {}
}

async function loadCart() {
  const itemsEl = document.getElementById('cartItems');
  const summaryEl = document.getElementById('cartSummary');
  if (!currentUser) {
    itemsEl.innerHTML = `<div class="cart-empty"><p>Please sign in to view your cart.</p><button class="btn-primary" onclick="navigate('auth')">Sign In</button></div>`;
    summaryEl.innerHTML = '';
    return;
  }
  try {
    const res = await fetch('/api/cart');
    const cart = await res.json();
    if (!cart.length) {
      itemsEl.innerHTML = `<div class="cart-empty"><p>Your cart is empty.</p><button class="btn-primary" onclick="navigate('home')">Start Shopping</button></div>`;
      summaryEl.innerHTML = '';
      return;
    }
    itemsEl.innerHTML = cart.map(item => `
      <div class="cart-item">
        <img class="cart-item-img" src="${item.image}" alt="${item.name}" />
        <div class="cart-item-info">
          <p class="cart-item-name">${item.name}</p>
          <p class="cart-item-price">$${(item.price * item.quantity).toFixed(2)}</p>
          <div class="cart-item-actions">
            <button class="cart-qty-btn" onclick="updateCartQty('${item.productId}', ${item.quantity - 1})">−</button>
            <span>${item.quantity}</span>
            <button class="cart-qty-btn" onclick="updateCartQty('${item.productId}', ${item.quantity + 1})">+</button>
            <button class="cart-remove" onclick="removeFromCart('${item.productId}')">Remove</button>
          </div>
        </div>
      </div>
    `).join('');
    const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    const shipping = subtotal > 50 ? 0 : 5.99;
    summaryEl.innerHTML = `
      <h3>Order Summary</h3>
      <div class="summary-row"><span>Subtotal</span><span>$${subtotal.toFixed(2)}</span></div>
      <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? '<span style="color:var(--success)">Free</span>' : '$' + shipping.toFixed(2)}</span></div>
      <div class="summary-row total"><span>Total</span><span>$${(subtotal + shipping).toFixed(2)}</span></div>
      <button class="btn-primary full-w" style="margin-top:20px" onclick="navigate('checkout')">Proceed to Checkout</button>
    `;
  } catch { showToast('Failed to load cart.', 'error'); }
}

async function updateCartQty(productId, quantity) {
  await fetch(`/api/cart/${productId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ quantity }) });
  await updateCartBadge();
  await loadCart();
}

async function removeFromCart(productId) {
  await fetch(`/api/cart/${productId}`, { method: 'DELETE' });
  await updateCartBadge();
  await loadCart();
}

/* ── Checkout ──────────────────────────────────────────────── */
async function loadCheckout() {
  try {
    const res = await fetch('/api/cart');
    const cart = await res.json();
    const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    const shipping = subtotal > 50 ? 0 : 5.99;
    document.getElementById('checkoutSummary').innerHTML = `
      <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:16px">Order Summary</h3>
      ${cart.map(i => `<div class="summary-row"><span>${i.name} ×${i.quantity}</span><span>$${(i.price * i.quantity).toFixed(2)}</span></div>`).join('')}
      <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? 'Free' : '$' + shipping.toFixed(2)}</span></div>
      <div class="summary-row total"><span>Total</span><span>$${(subtotal + shipping).toFixed(2)}</span></div>
    `;
  } catch {}
}

async function placeOrder() {
  const name = document.getElementById('co-name').value.trim();
  const address = document.getElementById('co-address').value.trim();
  const city = document.getElementById('co-city').value.trim();
  const zip = document.getElementById('co-zip').value.trim();
  if (!name || !address || !city || !zip) { showToast('Please fill in all address fields.', 'error'); return; }
  const paymentMethod = document.querySelector('input[name="pay"]:checked').value;
  const fullAddress = `${name}, ${address}, ${city} ${zip}`;
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: fullAddress, paymentMethod }),
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.error || 'Order failed.', 'error'); return; }
    await updateCartBadge();
    document.getElementById('successMsg').textContent = `Order #${data.order.id} placed successfully! Total: $${data.order.total}`;
    navigate('success');
  } catch { showToast('Failed to place order.', 'error'); }
}

/* ── Orders ────────────────────────────────────────────────── */
async function loadOrders() {
  if (!currentUser) { navigate('auth'); return; }
  try {
    const res = await fetch('/api/orders');
    const orders = await res.json();
    const el = document.getElementById('ordersList');
    if (!orders.length) { el.innerHTML = `<div style="color:var(--text2);text-align:center;padding:60px 20px">No orders yet.</div>`; return; }
    el.innerHTML = orders.reverse().map(o => `
      <div class="order-card">
        <div class="order-header">
          <span class="order-id">Order #${o.id}</span>
          <span class="order-status">${o.status}</span>
        </div>
        <div class="order-items">
          ${o.items.map(i => `<div class="order-item"><span>${i.name} ×${i.quantity}</span><span>$${(i.price * i.quantity).toFixed(2)}</span></div>`).join('')}
        </div>
        <div class="order-total"><span>Total</span><span style="color:var(--accent2)">$${o.total}</span></div>
        <div style="font-size:12px;color:var(--text2);margin-top:8px">📍 ${o.address} · ${o.paymentMethod}</div>
      </div>
    `).join('');
  } catch { showToast('Failed to load orders.', 'error'); }
}

/* ── Navigation ────────────────────────────────────────────── */
function navigate(view, id) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById(`view-${view}`);
  if (target) { target.classList.add('active'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  if (view === 'product' && id) loadProductDetail(id);
  if (view === 'cart') loadCart();
  if (view === 'checkout') loadCheckout();
  if (view === 'orders') loadOrders();
}

/* ── Toast ─────────────────────────────────────────────────── */
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast${type ? ' ' + type : ''} show`;
  setTimeout(() => toast.classList.remove('show'), 3000);
}