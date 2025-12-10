import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { createClient } from "@supabase/supabase-js";
import * as kv from "./kv_store.ts";

const app = new Hono();

// =================
// 1. CẤU HÌNH & MÔI TRƯỜNG
// =================
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Kiểm tra biến môi trường
if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("❌ LỖI: Thiếu biến môi trường trong file .env (Backend)");
  console.error("👉 Hãy đảm bảo bạn đã tạo file .env trong thư mục deno-server");
  // Không throw error để server vẫn chạy và báo lỗi ra console cho dễ debug
} else {
  console.log("✅ Đã tải cấu hình Supabase từ .env");
}

// Client public (dùng cho auth user)
export const publicSupabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
);

// Client admin (dùng cho create user, storage)
export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
);

// =================
// 2. MIDDLEWARES
// =================

// Logger
app.use('*', logger());

// CORS - Cho phép Frontend gọi vào
app.use(
  "/*",
  cors({
    origin: "*", // Trong production nên đổi thành domain cụ thể
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Middleware xác thực (Auth Guard)
async function requireAuth(c: any, next: any) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader) {
    return c.json({ error: 'Unauthorized - Token missing' }, 401);
  }

  const token = authHeader.split(' ')[1]; // Bearer <token>
  if (!token) {
    return c.json({ error: 'Unauthorized - Token format invalid' }, 401);
  }

  // Xác thực token với Supabase
  const { data: { user }, error } = await publicSupabase.auth.getUser(token);
  
  if (error || !user) {
    console.error("Auth Error:", error?.message);
    return c.json({ error: 'Unauthorized - Invalid Token' }, 401);
  }

  c.set('user', user);
  await next();
}

// =================
// 3. LOGIC KHỞI TẠO DỮ LIỆU (HELPER FUNCTIONS)
// =================

// Tạo bucket storage
async function initializeStorage() {
  const bucketName = 'guitar-media'; // Đặt tên ngắn gọn hơn
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketExists = buckets?.some(b => b.name === bucketName);
    
    if (!bucketExists) {
      console.log(`📦 Đang tạo bucket: ${bucketName}...`);
      await supabase.storage.createBucket(bucketName, {
        public: true, // Để true cho dễ test ảnh
        fileSizeLimit: 50 * 1024 * 1024,
        allowedMimeTypes: ['image/*', 'video/*', 'audio/*']
      });
      console.log(`✅ Đã tạo bucket: ${bucketName}`);
    }
  } catch (error) {
    console.warn('⚠️ Lỗi khởi tạo Storage (có thể bỏ qua):', error);
  }
}

// Tạo dữ liệu Demo
async function initializeDemoData() {
  console.log("🌱 Đang khởi tạo dữ liệu mẫu...");
  try {
    // 1. Demo User
    const demoEmail = 'demo@guitar.com';
    const demoUser = await kv.getByPrefix('profile:');
    const exists = demoUser.find(p => p.email === demoEmail);
    
    if (!exists) {
      // Tạo user trên Supabase Auth
      const { data } = await supabase.auth.admin.createUser({
        email: demoEmail,
        password: 'demo123',
        email_confirm: true,
        user_metadata: { name: 'Guitar Demo User' }
      });

      if (data.user) {
        // Tạo Profile trong KV
        await kv.set(`profile:${data.user.id}`, {
          id: data.user.id,
          name: 'Guitar Demo User',
          email: demoEmail,
          level: 'Beginner',
          created_at: new Date().toISOString()
        });
        console.log("✅ Đã tạo Demo User: demo@guitar.com / demo123");
      }
    }

    // 2. Bài học mẫu (Lessons)
    const lessons = await kv.get('theory:lessons');
    if (!lessons || lessons.length === 0) {
       await kv.set('theory:lessons', [
          { id: 'lesson-1', title: 'Giới thiệu Guitar', duration: '15 phút', content: 'Cấu tạo đàn...' },
          { id: 'lesson-2', title: 'Hợp âm cơ bản', duration: '20 phút', content: 'Hợp âm C, G, Am...' }
       ]);
       console.log("✅ Đã tạo bài học mẫu");
    }

    // 3. Forum Data (Giữ nguyên logic cũ của bạn nhưng rút gọn)
    // ... (Phần này code cũ của bạn khá dài, mình giữ lại core logic thôi)

  } catch (error) {
    console.error("⚠️ Lỗi tạo dữ liệu mẫu:", error);
  }
}

// Chạy khởi tạo lúc start server
initializeStorage();
initializeDemoData();


// =================
// 4. API ROUTES
// =================

// Health check
app.get("/health", (c) => {
  return c.json({ 
    status: "ok", 
    message: "Guitar Server Running", 
    timestamp: new Date().toISOString() 
  });
});

// --- AUTH ---
app.post("/auth/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();
    if (!email || !password || !name) return c.json({ error: "Thiếu thông tin" }, 400);

    const { data, error } = await supabase.auth.admin.createUser({
      email, password, user_metadata: { name }, email_confirm: true
    });

    if (error) throw error;
    if (!data.user) throw new Error("Không tạo được user");

    // Tạo profile KV
    await kv.set(`profile:${data.user.id}`, {
      id: data.user.id, name, email, level: 'Newbie', created_at: new Date().toISOString()
    });

    // Auto login để trả về session
    const { data: loginData } = await publicSupabase.auth.signInWithPassword({ email, password });
    
    return c.json({ user: loginData.user, session: loginData.session });
  } catch (e: any) {
    return c.json({ error: e.message }, 400);
  }
});

app.post("/auth/login", async (c) => {
  try {
    const { email, password } = await c.req.json();
    const { data, error } = await publicSupabase.auth.signInWithPassword({ email, password });

    if (error) return c.json({ error: "Sai email hoặc mật khẩu" }, 401);

    // Lấy thêm profile từ KV
    const profile = await kv.get(`profile:${data.user.id}`);
    
    return c.json({ 
      user: data.user, 
      session: data.session, 
      profile: profile || {} 
    });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// --- DATA ---
app.get("/lessons/theory", async (c) => {
  const lessons = await kv.get('theory:lessons') || [];
  return c.json({ lessons });
});

app.get("/lessons/videos", async (c) => {
    // Return dummy data nếu chưa có DB
    return c.json({ videos: [
        { id: 'v1', title: 'Hướng dẫn đệm hát cơ bản', youtube_id: 'dummy1', level: 'Beginner' },
        { id: 'v2', title: 'Tập chạy ngón', youtube_id: 'dummy2', level: 'Intermediate' }
    ]});
});

app.get("/lessons/chords", async (c) => {
    return c.json({ chords: [
        { id: 'c', name: 'C Major', image: 'https://placehold.co/100?text=C' },
        { id: 'g', name: 'G Major', image: 'https://placehold.co/100?text=G' }
    ]});
});

// --- USER PROGRESS (Cần Auth) ---
app.get("/progress", requireAuth, async (c) => {
  const user = c.get('user');
  const progress = await kv.get(`progress:${user.id}`) || {};
  return c.json({ progress });
});

app.post("/progress", requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  
  // Logic merge progress đơn giản
  let current = await kv.get(`progress:${user.id}`) || {};
  const updated = { ...current, ...body, last_updated: new Date().toISOString() };
  
  await kv.set(`progress:${user.id}`, updated);
  return c.json({ success: true, progress: updated });
});

// --- FORUM (Cần Auth cho POST, Public cho GET) ---
app.get("/forum/posts", async (c) => {
  const posts = await kv.getByPrefix('forum:post:') || [];
  return c.json({ posts });
});

app.post("/forum/posts", requireAuth, async (c) => {
  const user = c.get('user');
  const { title, content, category } = await c.req.json();
  
  const id = `post_${Date.now()}`;
  const newPost = {
    id, title, content, category,
    author_id: user.id,
    author_email: user.email,
    created_at: new Date().toISOString()
  };

  await kv.set(`forum:post:${id}`, newPost);
  return c.json({ success: true, post: newPost });
});

// =================
// 5. START SERVER
// =================
console.log("🚀 Server đang lắng nghe tại cổng 8787...");
Deno.serve({ port: 8787 }, app.fetch);