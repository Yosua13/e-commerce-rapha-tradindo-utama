import { CartItem, User, UserRole } from '../../../types';
import { mergeGuestCartWithUserCart } from '../../../utils/catalogFilter';
import { hasRolePermission } from '../../../utils/ecommerceRules';
import { REDIS_KEYS, REDIS_TTL, RedisCacheEngine, redisCache } from '../../cache/redisCache';
import { DatabaseRepository, dbRepo } from '../../db/repository';

export interface RegisterUserInput {
  name: string;
  email: string;
  phone: string;
  companyName?: string;
  password?: string;
  guestSessionId?: string;
}

export interface LoginUserInput {
  email: string;
  password?: string;
  guestSessionId?: string;
}

export interface AuthSessionResult {
  user: User;
  token: string;
  migratedCartItems: CartItem[];
  guestCartMigrated: boolean;
}

/**
 * Module 2: Autentikasi & Upgrade Pelanggan Bisnis (Auth & RBAC Module)
 * Ref: Desain_End_to_End Section 4.2
 */
export class AuthService {
  constructor(
    private readonly repo: DatabaseRepository = dbRepo,
    private readonly cache: RedisCacheEngine = redisCache
  ) {}

  private migrateGuestCartToDb(guestSessionId: string | undefined, userId: string): {
    items: CartItem[];
    migrated: boolean;
  } {
    const existingDbCart = this.repo.getUserCart(userId);
    if (!guestSessionId) {
      return { items: existingDbCart, migrated: false };
    }

    const guestKey = REDIS_KEYS.guestCart(guestSessionId);
    const guestCart = this.cache.get<CartItem[]>(guestKey);
    if (!guestCart || guestCart.length === 0) {
      return { items: existingDbCart, migrated: false };
    }

    const merged = mergeGuestCartWithUserCart(existingDbCart, guestCart);
    this.repo.setUserCart(userId, merged);
    // Remove guest cart from Redis after migrating to PostgreSQL
    this.cache.del(guestKey);
    return { items: merged, migrated: true };
  }

  /**
   * POST /api/v1/auth/register
   * Protected by Redis Rate Limiter + migrates Redis Guest Cart (`cart:guest:{session_id}`) to PostgreSQL DB.
   * Initial role is always `CUSTOMER` (Pelanggan Reguler) per PRD Section 1.1 & 4.2.
   */
  public register(input: RegisterUserInput, ipAddress: string = '127.0.0.1'): AuthSessionResult {
    const rateCheck = this.cache.checkRateLimit(`auth:${ipAddress}`, 20);
    if (!rateCheck.allowed) {
      throw new Error(`Terlalu banyak permintaan autentikasi. Coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`);
    }

    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const phone = String(input.phone || '').trim();
    const companyName = input.companyName ? String(input.companyName).trim() : undefined;

    if (!name || !email || !phone) {
      throw new Error('Nama Lengkap, Email, dan Nomor HP/WhatsApp wajib diisi.');
    }
    if (!email.includes('@')) {
      throw new Error('Format alamat email tidak valid.');
    }

    const existing = this.repo.getUserByEmailWithPassword(email);
    if (existing) {
      throw new Error(`Email ${email} sudah terdaftar.`);
    }

    const newUser = this.repo.saveUser({
      id: `usr-${Date.now()}`,
      name,
      email,
      phone,
      companyName,
      role: 'CUSTOMER', // Always starts as CUSTOMER per PRD 4.2
      isBusinessApproved: false,
      isActive: true,
      createdAt: new Date().toISOString(),
      passwordHash: input.password || 'rapha123',
    });

    // Migrate guest cart from Redis to PostgreSQL
    const migration = this.migrateGuestCartToDb(input.guestSessionId, newUser.id);

    // Cache user session in Redis
    this.cache.set(REDIS_KEYS.userSession(newUser.id), newUser, REDIS_TTL.USER_SESSION);

    return {
      user: newUser,
      token: `jwt-rtu-${newUser.id}-${Date.now()}`,
      migratedCartItems: migration.items,
      guestCartMigrated: migration.migrated,
    };
  }

  /**
   * POST /api/v1/auth/login
   * Authenticates user, caches session in Redis, and migrates Guest Cart to DB.
   */
  public login(input: LoginUserInput, ipAddress: string = '127.0.0.1'): AuthSessionResult {
    const rateCheck = this.cache.checkRateLimit(`auth:${ipAddress}`, 20);
    if (!rateCheck.allowed) {
      throw new Error(`Terlalu banyak percobaan login. Coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`);
    }

    const email = String(input.email || '').trim().toLowerCase();
    const userWithPass = this.repo.getUserByEmailWithPassword(email);

    if (!userWithPass) {
      throw new Error('Email atau kata sandi tidak ditemukan.');
    }
    if (input.password && userWithPass.passwordHash !== input.password) {
      throw new Error('Kata sandi salah.');
    }

    const { passwordHash: _, ...publicUser } = userWithPass;
    const migration = this.migrateGuestCartToDb(input.guestSessionId, publicUser.id);

    this.cache.set(REDIS_KEYS.userSession(publicUser.id), publicUser, REDIS_TTL.USER_SESSION);

    return {
      user: publicUser,
      token: `jwt-rtu-${publicUser.id}-${Date.now()}`,
      migratedCartItems: migration.items,
      guestCartMigrated: migration.migrated,
    };
  }

  /**
   * GET /api/v1/auth/me
   * Reads active session from Redis cache first (< 0.5 ms), falling back to DB.
   */
  public getSession(userId: string): { user: User | null; fromCache: boolean } {
    if (!userId) return { user: null, fromCache: false };
    const sessionKey = REDIS_KEYS.userSession(userId);
    const cached = this.cache.get<User>(sessionKey);
    if (cached) {
      return { user: cached, fromCache: true };
    }
    const dbUser = this.repo.getUserById(userId);
    if (dbUser) {
      this.cache.set(sessionKey, dbUser, REDIS_TTL.USER_SESSION);
    }
    return { user: dbUser, fromCache: false };
  }

  /**
   * PATCH /api/v1/admin/users/:id/role
   * Manual upgrade to `BUSINESS_CUSTOMER` by Admin/Manager.
   * Updates PostgreSQL AND immediately syncs `session:user:{id}` in Redis so no re-login is needed!
   */
  public upgradeUserRole(
    actorRole: UserRole,
    targetUserId: string,
    newRole: UserRole
  ): { user: User; redisSessionSynced: boolean } {
    if (!hasRolePermission(actorRole, 'UPGRADE_B2B_USER')) {
      throw new Error('Akses ditolak: Hanya Admin atau Manager yang dapat mengubah role Pelanggan Bisnis.');
    }

    const existing = this.repo.getUserById(targetUserId);
    if (!existing) {
      throw new Error(`Pengguna dengan ID ${targetUserId} tidak ditemukan.`);
    }

    const fullRecord = this.repo.getUserByEmailWithPassword(existing.email);
    const updatedUser = this.repo.saveUser({
      ...(fullRecord || { ...existing, passwordHash: 'rapha123' }),
      role: newRole,
      isBusinessApproved: newRole === 'BUSINESS_CUSTOMER' || newRole === 'ADMIN' || newRole === 'MANAGER',
    });

    // Immediately sync Redis session cache so active user gets B2B rights without re-login!
    this.cache.set(REDIS_KEYS.userSession(updatedUser.id), updatedUser, REDIS_TTL.USER_SESSION);

    return {
      user: updatedUser,
      redisSessionSynced: true,
    };
  }
}

export const authService = new AuthService();

