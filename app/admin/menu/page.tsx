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
      <div className="flex min-h-[60vh] items-center justify-center text-muted">
        กำลังโหลด...
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-5">
      <div>
        {/* toolbar */}
        <div className="mb-5 flex items-center justify-between">
          <h1 className="font-display text-xl">จัดการเมนู</h1>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCatInput((s) => !s)}
              className="rounded-full border-2 border-ink bg-paper px-4 py-2 font-display text-sm shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              + หมวด
            </button>
            <button
              onClick={() => setForm(emptyForm(categories[0]?.id ?? ""))}
              className="rounded-full border-2 border-ink bg-accent px-4 py-2 font-display text-sm text-paper shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              + เพิ่มเมนู
            </button>
          </div>
        </div>

        {/* เพิ่มหมวด */}
        {showCatInput && (
          <div className="mb-5 flex gap-2 rounded-2xl border-2 border-ink/15 bg-paper p-3">
            <input
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCategory()}
              placeholder="ชื่อหมวดใหม่"
              className="flex-1 rounded-xl border-2 border-line bg-cream px-3 py-2 outline-none focus:border-accent"
            />
            <button
              onClick={addCategory}
              className="rounded-xl border-2 border-ink bg-accent px-5 font-display text-sm text-paper active:opacity-80"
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
              <h2 className="mb-2 font-display text-sm text-muted">
                {cat.name}
              </h2>
              <div className="overflow-hidden rounded-2xl border-2 border-ink/15 bg-paper">
                {catItems.length === 0 && (
                  <p className="px-4 py-4 text-sm text-muted">
                    ยังไม่มีเมนูในหมวดนี้
                  </p>
                )}
                {catItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 border-b-2 border-line px-4 py-3 last:border-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p
                          className={`font-medium ${
                            item.is_available
                              ? "text-ink"
                              : "text-muted line-through"
                          }`}
                        >
                          {item.name}
                        </p>
                        {!item.is_available && (
                          <span className="rounded-full border border-ink/20 px-2 py-0.5 text-xs text-muted">
                            หมด
                          </span>
                        )}
                      </div>
                      <p className="font-display text-sm text-accent">
                        {baht(item.price)}
                      </p>
                    </div>

                    {/* สลับมี/หมด */}
                    <button
                      onClick={() => toggleAvailable(item)}
                      className={`relative h-6 w-11 shrink-0 rounded-full border-2 border-ink transition ${
                        item.is_available ? "bg-accent" : "bg-line"
                      }`}
                      aria-label="สลับสถานะมีขาย"
                    >
                      <span
                        className={`absolute top-[1px] h-4 w-4 rounded-full border-2 border-ink bg-paper transition ${
                          item.is_available ? "left-[24px]" : "left-[2px]"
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
                      className="shrink-0 text-sm text-muted hover:text-ink"
                    >
                      แก้ไข
                    </button>
                    <button
                      onClick={() => remove(item)}
                      className="shrink-0 text-sm text-accent hover:opacity-70"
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
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40 sm:items-center">
          <div className="w-full max-w-md rounded-t-3xl border-t-2 border-ink bg-cream p-5 sm:rounded-3xl sm:border-2">
            <h3 className="mb-4 font-display text-lg">
              {form.id ? "แก้ไขเมนู" : "เพิ่มเมนูใหม่"}
            </h3>

            <div className="space-y-3">
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="ชื่อเมนู *"
                className="w-full rounded-xl border-2 border-line bg-paper px-3 py-2.5 outline-none focus:border-accent"
              />
              <div className="flex gap-3">
                <select
                  value={form.category_id}
                  onChange={(e) =>
                    setForm({ ...form, category_id: e.target.value })
                  }
                  className="flex-1 rounded-xl border-2 border-line bg-paper px-3 py-2.5 outline-none focus:border-accent"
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
                  className="w-28 rounded-xl border-2 border-line bg-paper px-3 py-2.5 outline-none focus:border-accent"
                />
              </div>
              <textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="รายละเอียด (ถ้ามี)"
                rows={2}
                className="w-full rounded-xl border-2 border-line bg-paper px-3 py-2.5 outline-none focus:border-accent"
              />
              <input
                value={form.image_url}
                onChange={(e) =>
                  setForm({ ...form, image_url: e.target.value })
                }
                placeholder="ลิงก์รูป (ถ้ามี)"
                className="w-full rounded-xl border-2 border-line bg-paper px-3 py-2.5 outline-none focus:border-accent"
              />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.is_available}
                  onChange={(e) =>
                    setForm({ ...form, is_available: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#e4572e]"
                />
                มีขาย
              </label>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setForm(null)}
                className="flex-1 rounded-2xl border-2 border-ink/20 bg-paper py-2.5 font-display text-muted"
              >
                ยกเลิก
              </button>
              <button
                onClick={save}
                disabled={saving || !form.name.trim() || !form.price}
                className="flex-1 rounded-2xl border-2 border-ink bg-accent py-2.5 font-display text-paper shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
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