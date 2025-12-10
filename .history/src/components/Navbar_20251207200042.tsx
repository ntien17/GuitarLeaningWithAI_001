import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Button } from "./ui/button";
import { LogOut, User, Settings } from "lucide-react";
import { NotificationButton } from "./NotificationButton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

// Cập nhật Interface để bao gồm email
interface NavbarProps {
  currentUser?: {
    name: string;
    avatar?: string;
    email: string; // Đảm bảo email có mặt để hiển thị
  };
  onLogout?: () => void;
  onTabChange?: (tab: string) => void;
}

export function Navbar({ currentUser, onLogout, onTabChange }: NavbarProps) {
  return (
    <nav className="bg-white border-b border-gray-200 px-6 py-3 shadow-sm">
      <div className="flex items-center justify-between">
        {/* Left Side: Logo */}
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => onTabChange?.('dashboard')}>
          <span className="text-2xl">🎸</span>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Guitar Master</h1>
        </div>

        {/* Right Side: User Actions */}
        {currentUser && (
          <div className="flex items-center gap-4">
            {/* Notification Button */}
            <NotificationButton onTabChange={onTabChange} />

            {/* User Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  className="relative h-10 w-10 rounded-full focus:ring-0 hover:bg-transparent"
                >
                  <Avatar className="h-9 w-9 border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity">
                    <AvatarImage src={currentUser.avatar} alt={currentUser.name} />
                    <AvatarFallback className="bg-indigo-600 text-white font-medium">
                      {currentUser.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              
              <DropdownMenuContent className="w-56" align="end" forceMount>
                {/* Phần Header: Hiển thị Tên đầy đủ và Email */}
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none text-gray-900">{currentUser.name}</p>
                    <p className="text-xs leading-none text-gray-500">
                      {currentUser.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                
                {/* Mục "Hồ sơ cá nhân" gọi onTabChange */}
                <DropdownMenuItem 
                  className="cursor-pointer" 
                  onClick={() => onTabChange?.('profile')} // Chuyển tab sang 'profile'
                >
                  <User className="mr-2 h-4 w-4" />
                  <span>Hồ sơ cá nhân</span>
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer">
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Cài đặt</span>
                </DropdownMenuItem>
                
                <DropdownMenuSeparator />
                
                <DropdownMenuItem 
                  className="text-red-600 cursor-pointer focus:text-red-600 focus:bg-red-50" 
                  onClick={onLogout}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Đăng xuất</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </nav>
  );
}