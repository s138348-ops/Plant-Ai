import { DB_VERSION } from './db';
import { newSpec, type ProjectSpec } from '../engine/builder';
import { analyse } from '../engine/engineering';

/**
 * Showcase project: 400,000 t/yr green ammonia in Duqm, with the customer choices that make it
 * feasible. Every changed value is a "Customer" input with its reason and source, so the
 * examiner can see exactly which assumptions carry the result. All other values are database defaults.
 */
export const SHOWCASE_ID = 'showcase_green_ammonia_400kt';
export const SHOWCASE_EQUIPMENT_FACTOR = 0.68;

export function showcaseAmmonia(): ProjectSpec {
  const at = '2026-12-05T00:00:00.000Z';
  const s = newSpec({
    idea: 'Green ammonia plant, 400,000 t/yr, powered by solar and wind electricity for export, in Duqm',
    templateId: 'green_ammonia',
    name: 'Green ammonia 400 kt/yr – Duqm (feasible case)',
    capacity: 400000,
    locationId: 'duqm',
    dbVersion: DB_VERSION,
  });
  const defaultEquipmentCost = analyse(s, 10).result.inputs.equipmentCost;
  return {
    ...s,
    id: SHOWCASE_ID,
    createdAt: at,
    updatedAt: at,
    notes:
      'Feasible case built from two customer choices on top of the database defaults: (1) a long-term green-premium offtake at ≈ USD 1,000/t, anchored on the H2Global pilot auction (EUR 1,000/t delivered to the EU, July 2024); (2) Chinese alkaline electrolysers (IEA: USD 500–1,100/kW vs 1,900–2,500/kW elsewhere, 2025), cutting delivered equipment cost by 32 %. Both must be confirmed with a signed offtake term sheet and vendor quotations.',
    overrides: {
      price: {
        value: 385,
        by: 'user',
        at,
        confidence: 'medium',
        sources: ['h2global_2024'],
        note: 'Long-term green-premium offtake ≈ USD 1,000/t FOB Duqm (OMR 385/t). Anchor: H2Global pilot auction won by Fertiglobe at EUR 1,000/t delivered to the EU (July 2024); FOB is lower by the shipping cost, so a contract at this level needs an EU/Asian RFNBO buyer. Requires a signed offtake term sheet.',
      },
      equipmentCost: {
        value: Math.round(defaultEquipmentCost * SHOWCASE_EQUIPMENT_FACTOR),
        by: 'user',
        at,
        confidence: 'low',
        sources: ['iea_cn_electrolysers'],
        note: 'Electrolysis island priced with Chinese alkaline electrolysers (IEA 2025: USD 500–1,100/kW vs USD 1,900–2,500/kW outside China), ≈ 55 % lower on the ~58 % of equipment cost that is electrolysis ⇒ −32 % on delivered equipment cost. Requires vendor quotations.',
      },
    },
  };
}
