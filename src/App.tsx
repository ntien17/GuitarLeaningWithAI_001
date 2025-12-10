// src/App.tsx
import { useState, useEffect } from "react";
import { Navbar } from "./components/Navbar";
import { Sidebar } from "./components/Sidebar";
import { LoginPage } from "./components/LoginPage";
import { HomePage } from "./components/HomePage";
import { TheoryPage } from "./components/TheoryPage";
import { PracticePage } from "./components/PracticePage";
import { VideoPage } from "./components/VideoPage";
import { ProgressPage } from "./components/ProgressPage";
import { ForumPage } from "./components/ForumPage";
import { NotificationProvider } from "./components/NotificationContext";
import { Toaster } from "./components/ui/sonner";
import { authAPI } from "./utils/api";
import { toast } from "sonner";
import type { Session } from "@supabase/supabase-js";

interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState("home");
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Kiểm tra session khi app khởi động
  useEffect(() => {
    checkExistingSession();
    
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkExistingSession = async () => {
    try {
      setIsCheckingAuth(true);

      const sessionPromise = authAPI.getSession(); // Promise<Session | null>

      // Timeout: sau 10s thì coi như không có session
      const timeoutPromise = new Promise<Session | null>((resolve) =>
        setTimeout(() => resolve(null), 10000)
      );

      const session = await Promise.race([
        sessionPromise,
        timeoutPromise,
      ]);

      if (session?.user) {
        const meta = (session.user.user_metadata ||
          {}) as { name?: string; avatar_url?: string };

        setCurrentUser({
          id: session.user.id,
          name: meta.name ?? session.user.email ?? "Người dùng",
          email: session.user.email ?? "",
          avatarUrl: meta.avatar_url,
        });

        console.log(
          "✅ Session restored for user:",
          session.user.email
        );
      } else {
        console.log("ℹ️ No existing session found");
      }
    } catch (error) {
      console.error("Error checking session:", error);
      // Don't show error toast on session check failure
      console.log(
        "⚠️ Session check failed, user will need to login"
      );
    } finally {
      setIsCheckingAuth(false);
    }
  };

  const handleLogin = (user: User) => {
    setCurrentUser(user);
  };

  const handleLogout = async () => {
    try {
      await authAPI.signout();
      setCurrentUser(null);
      setActiveTab("home");
      toast.success("Đăng xuất thành công!");
    } catch (error) {
      console.error("Logout error:", error);
      toast.error("Lỗi khi đăng xuất");
    }
  };

  // Hiển thị loading khi đang kiểm tra auth
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p>Đang kiểm tra đăng nhập...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case "home":
        return (
          <HomePage
            currentUser={currentUser}
            onTabChange={setActiveTab}
          />
        );
      case "theory":
        return <TheoryPage />;
      case "practice":
        return <PracticePage />;
      case "videos":
        return <VideoPage />;
      case "progress":
        return <ProgressPage />;
      case "forum":
        return <ForumPage />;
      default:
        return (
          <HomePage
            currentUser={currentUser}
            onTabChange={setActiveTab}
          />
        );
    }
  };

  return (
    <NotificationProvider>
      <div className="min-h-screen bg-gray-50">
        <Navbar
          currentUser={currentUser}
          onLogout={handleLogout}
          onTabChange={setActiveTab}
        />

        <div className="flex">
          <Sidebar
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />

          <main className="flex-1 overflow-x-hidden">
            {renderContent()}
          </main>
        </div>

        <Toaster
          position="top-right"
          expand={true}
          richColors
          closeButton
        />
      </div>
    </NotificationProvider>
  );
}
// src/utils/api.ts
