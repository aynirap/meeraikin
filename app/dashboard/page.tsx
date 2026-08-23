import React from 'react';

export default function DashboardPage() {
  return (
    // space-y-8 จะช่วยเว้นระยะห่างด้านล่างระหว่าง "Order Line" กับ "Foodies Menu" อัตโนมัติ
    <div className="space-y-8">
      
      {/* --- ส่วนที่ 1: พื้นที่สำหรับ Order Line --- */}
      <section className="bg-white/50 p-6 border-2 border-dashed border-gray-300 rounded-xl">
        <h2 className="text-xl font-bold text-gray-800 mb-2">1. Order Line Area</h2>
        <p className="text-gray-500">
          เดี๋ยวเราจะมาสร้างปุ่มสถานะคิว (All, Dine in, Take Away) และกล่องออเดอร์สีๆ ไว้ตรงนี้ครับ
        </p>
      </section>

      {/* --- ส่วนที่ 2: พื้นที่สำหรับ Foodies Menu --- */}
      <section className="bg-white/50 p-6 border-2 border-dashed border-gray-300 rounded-xl min-h-[400px]">
        <h2 className="text-xl font-bold text-gray-800 mb-2">2. Foodies Menu Area</h2>
        <p className="text-gray-500 mb-4">
          เดี๋ยวเราจะทำระบบ Grid เพื่อเรียงการ์ดรูปเมนูอาหารไว้โซนนี้ครับ
        </p>
        
        {/* ลองทำกล่องหลอกๆ 3 กล่อง เพื่อให้เห็นภาพการใช้ Grid ล่วงหน้า */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 opacity-50">
           <div className="h-32 bg-gray-200 rounded-lg"></div>
           <div className="h-32 bg-gray-200 rounded-lg"></div>
           <div className="h-32 bg-gray-200 rounded-lg"></div>
        </div>
      </section>

    </div>
  );
}