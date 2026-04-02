export interface User {
  id: number;
  name: string;
  phone: string;
  role: 'landlord' | 'tenant';
  created_at?: string;
}

export interface Room {
  id: number;
  name: string;
  price: number;
  landlord_id: number;
}

export interface Tenant {
  id: number;
  user_id: number;
  room_id: number;
  cccd_number: string | null;
  user_name?: string;
  user_phone?: string;
  room_name?: string;
}

export interface Bill {
  id: number;
  room_id: number;
  month: string;
  electricity_old: number;
  electricity_new: number;
  water: number;
  total: number;
  status: 'PENDING' | 'PAID' | 'CONFIRMED';
  room_name?: string;
}

export interface Payment {
  id: number;
  bill_id: number;
  user_id: number;
  proof_image: string | null;
  status: 'PENDING' | 'CONFIRMED';
  created_at: string;
  user_name?: string;
  month?: string;
}
