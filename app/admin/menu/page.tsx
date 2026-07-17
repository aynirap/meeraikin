"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Category, MenuItem } from "@/lib/types";

const baht = (n: number) => `฿${Number(n).toLocaleString("th-TH")}`;

type FormState = {
  id?: string;
  name: string;
  category_id: string;
  price: string;
  description: string;
  image_url: string;
  is_available: boolean;
};

const emptyForm = (categoryId: string): FormState => ({
  name: "",
  category_id: categoryId,
  price: "",
  description: "",
  image_url: "",
  is_available: true,
});

export default function MenuAdminPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState<FormState | null>(null); // null = ปิด modal
  const [saving, setSaving] = useState(false);

  const [newCat, setNewCat] = useState("");
  const [showCatInput, setShowCatInput] = useState(false);

  const fetchAll = useCallback(async () => {
    const [{ data: cats }, { data: menu }] = await Promise.all([
      supabase.from("categories").select("*").order("sort_order"),
      supabase.from("menu_items").select("*").order("sort_order"),
    ]);
    setCategories((cats as Category[]) ?? []);
    setItems((menu as MenuItem[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ---------- CRUD เมนู ----------
  const save = async () => {
    if (!form || !form.name.trim() || !form.price) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      category_id: form.category_id || null,
      price: Number(form.price),
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
      is_available: form.is_available,
    };

    if (form.id) {
      await supabase.from("menu_items").update(payload).eq("id", form.id);
    } else {
      await supabase
        .from("menu_items")
        .insert({ ...payload, sort_order: items.length });
    }
    setSaving(false);
    setForm(null);
    fetchAll();
  };

  const remove = async (item: MenuItem) => {
    if (!confirm(`ลบเมนู "${item.name}" ?`)) return;
    await supabase.from("menu_items").delete().eq("id", item.id);
    fetchAll();
  };

  const toggleAvailable = async (item: MenuItem) => {
    // optimistic
    setItems((list) =>
      list.map((x) =>
        x.id === item.id ? { ...x, is_available: !x.is_available } : x
      )
    );
    await supabase
      .from("menu_items")
      .update({ is_available: !item.is_available })
      .eq("id", item.id);
  };

  const addCategory = async () => {
    if (!newCat.trim()) return;
    await supabase
      .from("categories")
      .insert({ name: newCat.trim(), sort_order: categories.length });
    setNewCat("");
    setShowCatInput(false);
    fetchAll();
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-stone-400">
        กำลังโหลด...
      </div>
    );
  }

  return (
    <main className="min-h-dvh bg-stone-100">
      <div className="mx-auto max-w-3xl p-5">
        {/* toolbar */}
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-lg font-semibold text-stone-900">จัดการเมนู</h1>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCatInput((s) => !s)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 active:bg-stone-50"
            >
              + หมวด
            </button>
            <button
              onClick={() => setForm(emptyForm(categories[0]?.id ?? ""))}
              className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-emerald-50 active:bg-emerald-800"
            >
              + เพิ่มเมนู
            </button>
          </div>
        </div>

        {/* เพิ่มหมวด */}
        {showCatInput && (
          <div className="mb-5 flex gap-2 rounded-xl border border-stone-200 bg-white p-3">
            <input
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCategory()}
              placeholder="ชื่อหมวดใหม่"
              className="flex-1 rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-emerald-600"
            />
            <button
              onClick={addCategory}
              className="rounded-lg bg-emerald-700 px-4 text-sm font-medium text-emerald-50 active:bg-emerald-800"
            >
              เพิ่ม
            </button>
          </div>
        )}

        {/* รายการเมนูแยกตามหมวด */}
        {categories.map((cat) => {
          const catItems = items.filter((i) => i.category_id === cat.id);
          return (
            <section key={cat.id} className="mb-6">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-emerald-800">
                {cat.name}
              </h2>
              <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
                {catItems.length === 0 && (
                  <p className="px-4 py-4 text-sm text-stone-400">
                    ยังไม่มีเมนูในหมวดนี้
                  </p>
                )}
                {catItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 border-b border-stone-100 px-4 py-3 last:border-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p
                          className={`font-medium ${
                            item.is_available
                              ? "text-stone-900"
                              : "text-stone-400 line-through"
                          }`}
                        >
                          {item.name}
                        </p>
                        {!item.is_available && (
                          <span className="rounded bg-stone-200 px-1.5 py-0.5 text-xs text-stone-500">
                            หมด
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-emerald-800">
                        {baht(item.price)}
                      </p>
                    </div>

                    {/* สลับมี/หมด */}
                    <button
                      onClick={() => toggleAvailable(item)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                        item.is_available ? "bg-emerald-600" : "bg-stone-300"
                      }`}
                      aria-label="สลับสถานะมีขาย"
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                          item.is_available ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </button>

                    <button
                      onClick={() =>
                        setForm({
                          id: item.id,
                          name: item.name,
                          category_id: item.category_id ?? "",
                          price: String(item.price),
                          description: item.description ?? "",
                          image_url: item.image_url ?? "",
                          is_available: item.is_available,
                        })
                      }
                      className="shrink-0 text-sm text-stone-500 hover:text-stone-900"
                    >
                      แก้ไข
                    </button>
                    <button
                      onClick={() => remove(item)}
                      className="shrink-0 text-sm text-red-500 hover:text-red-700"
                    >
                      ลบ
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Modal เพิ่ม/แก้ไขเมนู */}
      {form && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-5 sm:rounded-2xl">
            <h3 className="mb-4 text-lg font-semibold text-stone-900">
              {form.id ? "แก้ไขเมนู" : "เพิ่มเมนูใหม่"}
            </h3>

            <div className="space-y-3">
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="ชื่อเมนู *"
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-emerald-600"
              />
              <div className="flex gap-3">
                <select
                  value={form.category_id}
                  onChange={(e) =>
                    setForm({ ...form, category_id: e.target.value })
                  }
                  className="flex-1 rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-emerald-600"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  inputMode="decimal"
                  placeholder="ราคา *"
                  className="w-28 rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-emerald-600"
                />
              </div>
              <textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="รายละเอียด (ถ้ามี)"
                rows={2}
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-emerald-600"
              />
              <input
                value={form.image_url}
                onChange={(e) =>
                  setForm({ ...form, image_url: e.target.value })
                }
                placeholder="ลิงก์รูป (ถ้ามี)"
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-emerald-600"
              />
              <label className="flex items-center gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  checked={form.is_available}
                  onChange={(e) =>
                    setForm({ ...form, is_available: e.target.checked })
                  }
                  className="h-4 w-4 accent-emerald-600"
                />
                มีขาย
              </label>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setForm(null)}
                className="flex-1 rounded-lg border border-stone-300 py-2.5 font-medium text-stone-600 active:bg-stone-50"
              >
                ยกเลิก
              </button>
              <button
                onClick={save}
                disabled={saving || !form.name.trim() || !form.price}
                className="flex-1 rounded-lg bg-emerald-700 py-2.5 font-medium text-emerald-50 active:bg-emerald-800 disabled:opacity-60"
              >
                {saving ? "กำลังบันทึก..." : "บันทึก"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}