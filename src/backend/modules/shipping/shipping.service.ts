import { CargoCourier } from '../../../types';
import { calculateShippingCost } from '../../../utils/ecommerceRules';
import { REDIS_KEYS, REDIS_TTL, RedisCacheEngine, redisCache } from '../../cache/redisCache';
import { DatabaseRepository, dbRepo } from '../../db/repository';

export interface ShippingQuoteItem {
  courier: CargoCourier;
  billableWeightKg: number;
  regionalMultiplier: number;
  estimatedCost: number;
}

export interface ShippingCalculationResult {
  destination: {
    province: string;
    city: string;
    district?: string;
    regionalMultiplier: number;
  };
  weightKg: number;
  quotes: ShippingQuoteItem[];
}

/**
 * Module 5: Pengiriman & Logistik Kargo Berat (Shipping Module)
 * Ref: Desain_End_to_End Section 4.5 & PRD Section 4.5
 */
export class ShippingService {
  constructor(
    private readonly repo: DatabaseRepository = dbRepo,
    private readonly cache: RedisCacheEngine = redisCache
  ) {}

  /**
   * GET /api/v1/shipping/locations
   * 100% served from Redis `shipping:loc:all` (TTL 7 Hari) so dropdowns open instantaneously without DB queries.
   */
  public async getLocations(): Promise<{
    data: ReturnType<DatabaseRepository['getRegions']>;
    cacheHit: boolean;
    latencyMs: number;
  }> {
    const key = REDIS_KEYS.shippingLocations();
    return this.cache.getOrSet(key, REDIS_TTL.SHIPPING_CACHE, () => {
      return this.repo.getRegions();
    });
  }

  /**
   * POST /api/v1/shipping/calculate
   * Checks Redis `shipping:rate:{dest}:{kg}` (TTL 7 Hari) first before calculating heavy cargo rates (1 kg - hundreds of kg).
   */
  public async calculateRates(input: {
    province: string;
    city: string;
    district?: string;
    weightKg: number;
  }): Promise<{
    data: ShippingCalculationResult;
    cacheHit: boolean;
    latencyMs: number;
  }> {
    const safeWeight = Math.max(1, Number(input.weightKg) || 1);
    const destId = `${input.province || 'DKI Jakarta'}_${input.city || 'Jakarta Utara'}`;
    const key = REDIS_KEYS.shippingRate(destId, safeWeight);

    return this.cache.getOrSet(key, REDIS_TTL.SHIPPING_CACHE, () => {
      const regions = this.repo.getRegions();
      let multiplier = 1.0;

      const prov = regions.find(
        (r) => r.province.toLowerCase() === (input.province || '').toLowerCase()
      );
      if (prov) {
        const city = prov.cities.find(
          (c) => c.name.toLowerCase() === (input.city || '').toLowerCase()
        );
        if (city) {
          multiplier = city.multiplier;
        }
      }

      const couriers = this.repo.getCouriers();
      const quotes: ShippingQuoteItem[] = couriers.map((courier) => ({
        courier,
        billableWeightKg: Math.max(courier.minChargeKg, Math.ceil(safeWeight)),
        regionalMultiplier: multiplier,
        estimatedCost: calculateShippingCost(safeWeight, courier, multiplier),
      }));

      return {
        destination: {
          province: input.province,
          city: input.city,
          district: input.district,
          regionalMultiplier: multiplier,
        },
        weightKg: safeWeight,
        quotes,
      };
    });
  }
}

export const shippingService = new ShippingService();

