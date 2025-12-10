
  # Guitar Learning Platform UI

  This is a code bundle for Guitar Learning Platform UI. The original project is available at https://www.figma.com/design/9fPKlklWh3nIYGRvpk81DC/Guitar-Learning-Platform-UI.

  ## Running the code (cách chạy dự án)

chạy frontend: mở terminal 1
npm install
npm run dev

chạy backend:
cd deno-server

deno run --allow-net --allow-read --allow-env index.ts  Hoặc deno task dev
 


  Mỗi tính năng → tạo nhánh riêng:
    git checkout -b feature/ phien ban hoặc tính năng
• 	Không commit .env
• 	Tạo Pull Request trước khi merge vào main
• 	Code phải pass ESLint + Prettie
  


 Cấu trúc thư mục:
  ├── deno-server/
│   ├── .env.example
│   ├── index.ts
│   └── kv_store.ts
│
├── src/
│   ├── components/
│   ├── utils/
│   ├── App.tsx
│   └── main.tsx
│
├── .env.example
├── .gitignore
├── package.json
└── vite.config.ts


QUY TRÌNH CHUẨN ĐỂ UPLOAD CODE LÊN GITHUB (DÀNH CHO TEAM):
- Tạo nhánh mới :git checkout -b feature/tinh-nang-moi
- Đặt tên nhánh đúng chuẩn 
- Kiểm tra nhánh :git branch  //Nhánh hiện tại sẽ có dấu *:
- Commit :git add .  //Thêm tất cả file đã sửa
       git commit -m "Thêm API xử lý âm thanh"   //Commit với mô tả rõ ràng:
- Push: 
      git push -u origin feature/2server  //Lần đầu push nhánh mới:
      git push   //lần tiếp theo


 Tạo Pull Request (PR)
- Lên GitHub → mở repo
- GitHub sẽ hiện thông báo:
“Compare & Pull Request”
- Nhấn vào đó
- Điền mô tả thay đổi
- Gửi PR để team review
- Sau khi review xong → merge vào main



