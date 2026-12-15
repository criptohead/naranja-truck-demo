export type AdminClient = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  balance: number;
  stamps: number;
  lifetime_total: number;
};

export function sortClientsByBalance<T extends Pick<AdminClient, "balance">>(clients: T[]): T[] {
  return [...clients].sort((a, b) => b.balance - a.balance);
}
