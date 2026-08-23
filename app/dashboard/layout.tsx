import React from 'react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (

    
    // กล่องหลัก คลุมทั้งหน้าจอ (flex)
    <div className="flex h-screen w-full text-gray-800 font-sans">
        
      {/* 1. คอลัมน์ซ้าย: Sidebar (ใส่สีเขียวอ่อนชั่วคราว) */}
      <aside className="w-64 bg-green-100 hidden md:block p-4">
        Sidebar Area
      </aside>

      <div className='flex-1 flex flex-col'>
        
        <header className='h-20 bg-blue-100 p-4'>
          Header Area
        </header>

        <main className='flex-1 bg-gray-200 p-6 overflow-y-auto'>
          {children}
          {/* ข้อมูลจากหน้า page.tsx จะมาตรงนี้ */}
        </main>

      </div>

      <aside className='w-[15%   ] bg-red-100 p-4'>
        Cart & Checkout Area
      </aside>


    </div>
  );
}