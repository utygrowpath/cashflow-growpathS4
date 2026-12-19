import bcrypt from "bcryptjs";

// cost 12: ±250ms per hash — cukup kuat untuk akun event tanpa membebani CPU
// saat ratusan login bersamaan.
const COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
