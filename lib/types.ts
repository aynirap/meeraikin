// Types ตรงกับตารางใน DB — ค่อยขยายทีหลังได้

export type Table = {
  id: string;
  table_number: number;
  token: string;
  is_active: boolean;
};

export type Category = {
  id: string;
  name: string;
  sort_order: number;
};

export type MenuItem = {
  id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
};

export type OrderStatus = "pending" | "preparing" | "served" | "cancelled";
