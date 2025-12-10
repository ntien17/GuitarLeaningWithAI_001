import { Hono } from "https://deno.land/x/hono@v3.12.0/mod.ts";
import { cors, logger } from "https://deno.land/x/hono@v3.12.0/middleware.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import * as kv from "./kv_store.ts";

// 1. Định nghĩa Type cho biến 'user' để Hono không báo lỗi
type Variables = {
  user: any;
};

const app = new Hono<{ Variables: Variables }>();
// Cho phép TẤT CẢ các nguồn truy cập (Quan trọng để fix lỗi CORS)
app.use(
  "/*",
  cors({
    origin: "*", // Dấu sao nghĩa là chấp nhận hết
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  })
);

// =================
// 2. CẤU HÌNH & MÔI TRƯỜNG
// =================
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("❌ LỖI: Thiếu biến môi trường Supabase trong file .env (Backend)");
} else {
  console.log("✅ Đã tải cấu hình Supabase thành công");
}

export const publicSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// =================
// 3. MIDDLEWARES
// =================
app.use('*', logger());

app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Middleware xác thực
async function requireAuth(c: any, next: any) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader) return c.json({ error: 'Missing Token' }, 401);

  const token = authHeader.split(' ')[1];
  if (!token) return c.json({ error: 'Invalid Token Format' }, 401);

  const { data: { user }, error } = await publicSupabase.auth.getUser(token);
  
  if (error || !user) return c.json({ error: 'Unauthorized' }, 401);

  c.set('user', user); // Giờ dòng này sẽ không báo lỗi nữa
  await next();
}

// =================
// 4. KHỞI TẠO DỮ LIỆU
// =================
async function initializeSystem() {
  console.log("🌱 System initializing...");
  // Demo User Logic
  try {
    const demoEmail = 'demo@guitar.com';
    const profiles = await kv.getByPrefix('profile:');
    const exists = profiles.find((p: any) => p.email === demoEmail);

    if (!exists) {
      const { data } = await supabase.auth.admin.createUser({
        email: demoEmail,
        password: 'demo123',
        email_confirm: true,
        user_metadata: { name: 'Guitar Demo User' }
      });
      
      if (data.user) {
        // Fix lỗi string | undefined bằng cách thêm || ""
        const userName = data.user.user_metadata.name || data.user.email || "User";
        
        await kv.set(`profile:${data.user.id}`, {
          id: data.user.id, name: userName, email: demoEmail, level: 'Beginner', created_at: new Date().toISOString()
        });
        console.log("✅ Created Demo User");
      }
    }
  } catch (e: any) {
    console.warn("⚠️ Demo User Error:", e.message);
  }
}

initializeSystem();

// =================
// 5. API ROUTES
// =================

app.get("/health", (c) => c.json({ status: "ok" }));

// Auth
app.post("/auth/login", async (c) => {
  cors({ origin: "*" });
  try {
    const { email, password } = await c.req.json();
    const { data, error } = await publicSupabase.auth.signInWithPassword({ email, password });

    if (error) return c.json({ error: "Sai thông tin đăng nhập" }, 401);

    const profile = await kv.get(`profile:${data.user.id}`);
    return c.json({ 
      user: data.user, 
      session: data.session, 
      profile: profile || {},
      accessToken: data.session.access_token 
    });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Progress
app.get("/progress", requireAuth, async (c) => {
  const user = c.get('user');
  const progress = await kv.get(`progress:${user.id}`) || {};
  return c.json({ progress });
});

// Start Server
console.log("🚀 Server running on http://localhost:8787");
Deno.serve({ port: 8787 }, app.fetch);