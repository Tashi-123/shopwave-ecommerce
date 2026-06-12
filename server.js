const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const PORT = 3000;

// ─── In-memory database ──────────────────────────────
const db = {
  users: [],
  products: [
    { id: '1', name: 'Wireless Headphones', price: 79.99, category: 'Electronics', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80', description: 'Premium sound quality with 30h battery life and active noise cancellation.', stock: 15, rating: 4.5 },
    { id: '2', name: 'Minimalist Watch', price: 129.99, category: 'Accessories', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80', description: 'Swiss movement, sapphire crystal glass, 100m water resistant.', stock: 8, rating: 4.8 },
    { id: '3', name: 'Leather Backpack', price: 89.99, category: 'Bags', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&q=80', description: 'Full-grain leather, 20L capacity, fits 15" laptop with padded sleeve.', stock: 12, rating: 4.6 },
    { id: '4', name: 'Mechanical Keyboard', price: 149.99, category: 'Electronics', image: 'https://images.unsplash.com/photo-1541140532154-b024d705b90a?w=400&q=80', description: 'TKL layout, Cherry MX switches, RGB backlighting, aluminium frame.', stock: 6, rating: 4.7 },
    { id: '5', name: 'Running Shoes', price: 109.99, category: 'Footwear', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80', description: 'Lightweight foam sole, breathable mesh upper, ideal for long-distance runs.', stock: 20, rating: 4.4 },
    { id: '6', name: 'Sunglasses', price: 59.99, category: 'Accessories', image: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=400&q=80', description: 'UV400 polarised lenses, titanium frame, includes hardcase.', stock: 18, rating: 4.3 },
    { id: '7', name: 'Desk Lamp', price: 44.99, category: 'Home', image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&q=80', description: 'Touch dimmer, 3 colour modes, USB-C charging port on base.', stock: 25, rating: 4.5 },
    { id: '8', name: 'Ceramic Mug Set', price: 34.99, category: 'Home', image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400&q=80', description: 'Set of 4 hand-thrown mugs, dishwasher safe, 350ml capacity each.', stock: 30, rating: 4.2 },
  ],
  orders: [],
};

// ─── Middleware ──────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'shopwave-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 },
}));

const requireAuth = (req, res, next) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
};

// ─── Auth Routes ─────────────────────────────────────
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  if (db.users.find(u => u.email === email)) return res.status(409).json({ error: 'Email already registered' });
  const hash = await bcrypt.hash(password, 10);
  const user = { id: uuidv4(), name, email, password: hash, createdAt: new Date() };
  db.users.push(user);
  req.session.userId = user.id;
  res.json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = db.users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ error: 'Invalid credentials' });
  req.session.userId = user.id;
  res.json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db.users.find(u => u.id === req.session.userId);
  if (!user) return res.json({ user: null });
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
});

// ─── Product Routes ───────────────────────────────────
app.get('/api/products', (req, res) => {
  const { category, search, sort } = req.query;
  let products = [...db.products];
  if (category && category !== 'All') products = products.filter(p => p.category === category);
  if (search) products = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  if (sort === 'price-asc') products.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') products.sort((a, b) => b.price - a.price);
  if (sort === 'rating') products.sort((a, b) => b.rating - a.rating);
  res.json(products);
});

app.get('/api/products/:id', (req, res) => {
  const product = db.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Not found' });
  res.json(product);
});

// ─── Cart Routes ───────────────────────────────────────
app.get('/api/cart', requireAuth, (req, res) => {
  res.json(req.session.cart || []);
});

app.post('/api/cart', requireAuth, (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const product = db.products.find(p => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (!req.session.cart) req.session.cart = [];
  const existing = req.session.cart.find(i => i.productId === productId);
  if (existing) existing.quantity += quantity;
  else req.session.cart.push({ productId, quantity, name: product.name, price: product.price, image: product.image });
  res.json(req.session.cart);
});

app.put('/api/cart/:productId', requireAuth, (req, res) => {
  const { quantity } = req.body;
  if (!req.session.cart) return res.status(404).json({ error: 'Cart empty' });
  const item = req.session.cart.find(i => i.productId === req.params.productId);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (quantity <= 0) req.session.cart = req.session.cart.filter(i => i.productId !== req.params.productId);
  else item.quantity = quantity;
  res.json(req.session.cart);
});

app.delete('/api/cart/:productId', requireAuth, (req, res) => {
  if (!req.session.cart) return res.json([]);
  req.session.cart = req.session.cart.filter(i => i.productId !== req.params.productId);
  res.json(req.session.cart);
});

// ─── Order Routes ──────────────────────────────────────
app.post('/api/orders', requireAuth, (req, res) => {
  const { address, paymentMethod } = req.body;
  const cart = req.session.cart || [];
  if (cart.length === 0) return res.status(400).json({ error: 'Cart is empty' });
  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const order = {
    id: uuidv4().slice(0, 8).toUpperCase(),
    userId: req.session.userId,
    items: [...cart],
    total: total.toFixed(2),
    address,
    paymentMethod,
    status: 'Confirmed',
    createdAt: new Date(),
  };
  db.orders.push(order);
  req.session.cart = [];
  res.json({ success: true, order });
});

app.get('/api/orders', requireAuth, (req, res) => {
  const orders = db.orders.filter(o => o.userId === req.session.userId);
  res.json(orders);
});

// ─── Serve SPA ──────────────────────────────────────────
app.get('/{*path}', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`ShopWave running at http://localhost:${PORT}`));
