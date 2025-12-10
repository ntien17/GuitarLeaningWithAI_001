import { createClient, type Session, type User } from "@supabase/supabase-js";

// =================
// 1. CONFIG & SETUP
// =================
// Đọc env (vite)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// [TỐI ƯU] Sử dụng biến môi trường cho API Backend, fallback về localhost nếu dev
const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ||
  (import.meta.env.VITE_API_URL as string) ||
  "http://localhost:8787";

// Kiểm tra biến môi trường để tránh crash runtime khó hiểu
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("⚠️ Lỗi nghiêm trọng: Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY trong file .env");
}

// Tạo Supabase client
export const supabase = createClient(
  SUPABASE_URL as string,
  SUPABASE_ANON_KEY as string
);

// nếu cần export thêm tên khác
export default supabase;


// =================
// 2. TYPE DEFINITIONS
// =================
export type AuthSignInData = {
  user: User | null;
  session: Session | null;
};

// =================
// 3. CORE API CALL FUNCTION
// =================
export const apiCall = async (
  endpoint: string,
  options: RequestInit = {},
  retries = 2
) => {
  // Đảm bảo endpoint bắt đầu bằng /
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  
  // URL cuối cùng
  const url = `${API_BASE}${cleanEndpoint}`;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Tự động lấy Token mới nhất từ Supabase (quan trọng để xác thực với backend)
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || SUPABASE_ANON_KEY;

      if (import.meta.env.DEV) {
        console.log(`📡 Gọi API (Lần ${attempt + 1}): ${url}`);
      }

      const controller = new AbortController();
      // Timeout: 10s cho lần đầu, tăng thêm 5s cho các lần retry
      const timeoutDuration = 10000 + attempt * 5000; 
      const timeoutId = setTimeout(() => controller.abort(), timeoutDuration);

      try {
        const response = await fetch(url, {
          mode: "cors",
          ...options,
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`, // Gửi Token xuống Backend
            ...options.headers,
          },
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        // Xử lý lỗi HTTP
        if (!response.ok) {
          let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
          try {
            const errorData = await response.json();
            errorMessage = errorData.message || errorData.error || errorMessage;
          } catch {
            // Không parse được JSON thì dùng text mặc định
          }
          
          console.error(`❌ Lỗi API (${response.status}):`, errorMessage);

          // Chỉ Retry nếu lỗi Server (5xx) hoặc Request Timeout (408)
          if ((response.status >= 500 || response.status === 408) && attempt < retries) {
            const delay = 1000 * (attempt + 1);
            console.log(`🔄 Thử lại sau ${delay}ms...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }

          throw new Error(errorMessage);
        }

        // Thành công - Trả về JSON
        // Lưu ý: Nếu API trả về 204 No Content, response.json() sẽ lỗi. 
        // Cần check content-length hoặc status nếu cần.
        // Thành công - Trả về JSON (hoặc null nếu 204 No Content)
        if (response.status === 204) {
          return null;
        }
        const text = await response.text();
        // Nếu body rỗng trả null
        if (!text) return null;
        try {
          return JSON.parse(text);
        } catch {
          // Nếu không parse được JSON, trả nguyên text
          return text;
        }

      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        
        // Xử lý Timeout
        if (fetchError.name === "AbortError") {
          console.warn(`⏳ Request timeout (${timeoutDuration}ms)`);
          if (attempt < retries) {
             continue; // Thử lại
          }
          throw new Error("Kết nối đến máy chủ bị quá hạn (Timeout).");
        }

        // Xử lý lỗi mạng (Network Error / Offline)
        if (attempt < retries) {
          console.warn(`⚠️ Lỗi mạng, đang thử lại...`);
          await new Promise((resolve) => setTimeout(resolve, 2000));
          continue;
        }
        
        throw fetchError;
      }
    } catch (error: any) {
      if (attempt === retries) {
        throw error; // Ném lỗi cuối cùng ra ngoài cho UI xử lý
      }
    }
  }
};

// =================
// 4. AUTH API MODULE
// =================
// [Đã gộp và giữ lại phiên bản đầy đủ chức năng nhất]
export const authAPI = {
  async signup(email: string, password: string, name: string): Promise<AuthSignInData> {
    const res = await apiCall("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    });

    // Sau khi đăng ký thành công, nếu backend trả về session, set ngay vào client
    if (res.session) {
      await supabase.auth.setSession({
        access_token: res.session.access_token,
        refresh_token: res.session.refresh_token,
      });
    }
    return { user: res.user, session: res.session };
  },

  async signin(email: string, password: string): Promise<AuthSignInData> {
    const res = await apiCall("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (res.session) {
      await supabase.auth.setSession({
        access_token: res.session.access_token,
        refresh_token: res.session.refresh_token,
      });
    }
    return { user: res.user, session: res.session };
  },

  async signout(): Promise<void> {
    // Gọi signout của supabase client để xóa localStorage
    await supabase.auth.signOut();
    // Nếu backend cần xử lý gì thêm khi logout, gọi thêm apiCall ở đây
  },

  async getSession(): Promise<Session | null> {
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  async getUser(): Promise<User | null> {
    const { data } = await supabase.auth.getUser();
    return data.user;
  },
};

// =================
// 5. PROGRESS API MODULE
// =================
export const progressAPI = {
  async getProgress() {
    return apiCall("/progress");
  },

  async updateProgress(
    type: "theory" | "practice" | "video",
    lessonId: string,
    completed: boolean,
    practiceTime?: number
  ) {
    return apiCall("/progress", {
      method: "POST",
      body: JSON.stringify({ type, lessonId, completed, practiceTime }),
    });
  },
};

// =================
// 6. FORUM API MODULE
// =================
export const forumAPI = {
  async getPosts(page = 1, limit = 10, category = "all") {
    return apiCall(`/forum/posts?page=${page}&limit=${limit}&category=${category}`);
  },

  async createPost(title: string, content: string, category = "general") {
    return apiCall("/forum/posts", {
      method: "POST",
      body: JSON.stringify({ title, content, category }),
    });
  },

  async getPost(postId: string) {
    return apiCall(`/forum/posts/${postId}`);
  },

  async replyToPost(postId: string, content: string) {
    return apiCall(`/forum/posts/${postId}/replies`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  },
};

// =================
// 7. MEDIA API MODULE
// =================
export const mediaAPI = {
  async uploadFile(file: File, type: "image" | "video" | "audio") {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token || SUPABASE_ANON_KEY;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);

    // Lưu ý: Upload file dùng fetch trực tiếp để gửi FormData (không qua wrapper apiCall vì Content-Type khác)
    const response = await fetch(`${API_BASE}/media/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Upload thất bại");
    }

    return response.json();
  },

  async getMediaUrl(path: string) {
    return apiCall(`/media/${encodeURIComponent(path)}`);
  },
};

// =================
// 8. LESSONS API MODULE
// =================
export const lessonsAPI = {
  async getTheoryLessons() {
    return apiCall("/lessons/theory");
  },

  async getChords() {
    return apiCall("/lessons/chords");
  },

  async getVideoLessons() {
    return apiCall("/lessons/videos");
  },
};

// =================
// 9. HEALTH CHECK API
// =================
export const healthAPI = {
  async checkHealth(maxRetries = 2) {
    for (let i = 0; i < maxRetries; i++) {
      try {
        console.log(`🏥 Health check (${i + 1}/${maxRetries})...`);
        const res = await apiCall("/health", { method: "GET" }, 0).catch(() => null);
        // Nếu res là null hoặc lỗi thì thử fallback tới API_BASE/health
        if (res) {
          console.log("✅ Health endpoint returned:", res);
          return true;
        }
        // Fallback: ping API_BASE/health nếu API_BASE tồn tại
        if (API_BASE) {
          const url = API_BASE.replace(/\/$/, "") + "/health";
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000);
          try {
            const r = await fetch(url, { method: "GET", signal: controller.signal });
            clearTimeout(timeoutId);
            if (r.ok) {
              console.log("✅ Fallback health ok:", url);
              return true;
            }
          } catch (e) {
            clearTimeout(timeoutId);
            // ignore, sẽ retry
          }
        }
        throw new Error("No healthy response");
      } catch (err) {
        console.warn(`Health attempt ${i + 1} failed:`, err);
        if (i === maxRetries - 1) {
          console.error("💥 Server offline.");
          return false;
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    return false;
  },
};


// =================
// 10. NOTIFICATION HELPERS
// =================
export const notificationHelpers = {
  sendLessonCompleted(lessonTitle: string) {
    console.log(`Hoàn thành bài học: ${lessonTitle}`);
  },

  sendNewReply(postTitle: string) {
    console.log(`Có phản hồi mới trong bài viết: ${postTitle}`);
  }
};