import { Shift, ProductionRow, IncentiveConfig, OrderOfProduction } from '../types';

export const INITIAL_OPS: OrderOfProduction[] = [
  { opNumber: 'OP-1001', client: 'Corporación Bembos', garmentType: 'Polos Staff Algodón', standardTime: 3.2, targetQty: 4200, createdDate: '2026-05-18', machineId: 'm1' },
  { opNumber: 'OP-1002', client: 'Caja Arequipa', garmentType: 'Gorras Corporativas Bordado', standardTime: 4.5, targetQty: 3800, createdDate: '2026-05-18', machineId: 'm2' },
  { opNumber: 'OP-1003', client: 'Club Universitario', garmentType: 'Camisetas de Hincha Lolo', standardTime: 2.8, targetQty: 3100, createdDate: '2026-05-19', machineId: 'm3' },
  { opNumber: 'OP-1004', client: 'Gatorade Perú', garmentType: 'Casacas Cortaviento Impermeable', standardTime: 5.5, targetQty: 2400, createdDate: '2026-05-19', machineId: 'm4' },
  { opNumber: 'OP-1005', client: 'Inca Kola', garmentType: 'Polos Promocionales Sin Costuras', standardTime: 3.0, targetQty: 4500, createdDate: '2026-05-20', machineId: 'm1' }
];

export const DEFAULT_INCENTIVE_CONFIG: IncentiveConfig = {
  baseGarmentRate: 0.15, // Soles por prenda estampada por equipo (S/. 0.15)
  minEfficiency: 80, // %
  qualityBonusLimit: 1.5, // % tasa máxima de merma/defectos para premio
  qualityBonusValue: 80, // S/. 80.00 bono calidad de turno por pulpo
  useWeightedRoles: true,
  categoryMultipliers: {
    A: 1.30, // Operador Senior (+30%)
    B: 1.10, // Operador Intermedio (+10%)
    C: 0.90, // Junior (-10%)
    D: 0.70  // Practicante (-30%)
  },
  efficiencyRanges: [
    { minEff: 0, maxEff: 79.9, multiplier: 0.0, label: 'Deficiente (<80% de Meta: Sin Bono)' },
    { minEff: 80, maxEff: 89.9, multiplier: 1.0, label: 'Cumplimiento Estándar (100% de Bono)' },
    { minEff: 90, maxEff: 97.9, multiplier: 1.25, label: 'Eficiencia Sobresaliente (+25% Premio)' },
    { minEff: 98, maxEff: 999.0, multiplier: 1.50, label: 'Productividad Récord (+50% Premio)' }
  ]
};

/**
 * Automatically creates realistic production logs looking at the current week's shifts database structure.
 * This guarantees perfect logical coupling between work shifts scheduled and active factory performance.
 */
export function generateInitialProduction(shifts: Shift[]): ProductionRow[] {
  const productionList: ProductionRow[] = [];

  const targetCapacities: { [mId: string]: number } = {
    m1: 4200, 
    m2: 3800, 
    m3: 3100, 
    m4: 2400  
  };

  shifts.forEach((s) => {
    // Look which machines have crew scheduled
    Object.entries(s.machines).forEach(([machId, assignedPeople]) => {
      if (assignedPeople.length > 0) {
        const baseCap = targetCapacities[machId] || 3000;
        
        const seedValue = s.id.charCodeAt(5) || 12;
        const efficiencyFactor = 0.75 + ((seedValue % 28) / 100); 
        
        const targetQty = baseCap;
        const actualQty = Math.round(targetQty * efficiencyFactor);
        
        const defectFactor = 0.008 + ((seedValue % 24) / 1000); 
        const defectsQty = Math.round(actualQty * defectFactor);
        
        const activeHours = 8.0 - ((seedValue % 6) / 10); 

        // Map machine to a planned OP
        let op = INITIAL_OPS.find(o => o.machineId === machId);
        if (!op) {
          op = INITIAL_OPS[seedValue % INITIAL_OPS.length];
        }

        productionList.push({
          id: `p-${dateToFmt(s.date)}-${s.type}-${machId}`,
          date: s.date,
          shiftType: s.type,
          machineId: machId,
          opNumber: op?.opNumber || 'OP-1001',
          targetQty,
          actualQty,
          defectsQty,
          activeHours
        });
      }
    });
  });

  return productionList;
}

function dateToFmt(dateStr: string): string {
  return dateStr.replace(/-/g, '');
}

/**
 * Returns a CSV template representing the columns and basic structure.
 */
export function getProductionCSVTemplate(): string {
  return `Fecha,OP,Turno,Maquina,Meta_Prendas,Prendas_Impresas,Mermas_Defectos,Horas_Activas
2026-05-18,OP-1001,Diurno,m1,4200,4100,45,8
2026-05-18,OP-1002,Diurno,m2,3800,3600,38,7.5
2026-05-18,OP-1001,Nocturno,m1,4200,3900,40,8
2026-05-19,OP-1001,Diurno,m1,4200,4300,32,8
2026-05-19,OP-1002,Diurno,m2,3800,3000,55,8
2026-05-19,OP-1003,Diurno,m3,3100,3050,28,7.5
2026-05-20,OP-1001,Diurno,m1,4200,4150,30,8
2026-05-20,OP-1002,Diurno,m2,3800,3750,42,8
2026-05-20,OP-1002,Nocturno,m2,3800,3300,60,7.8
2026-05-21,OP-1001,Diurno,m1,4200,3800,85,8
2026-05-21,OP-1003,Diurno,m3,3100,2900,34,8
2026-05-21,OP-1001,Nocturno,m1,4200,4250,25,8
2026-05-22,OP-1001,Diurno,m1,4200,4180,31,8
2026-05-22,OP-1002,Diurno,m2,3800,3820,33,7.5
2026-05-22,OP-1003,Diurno,m3,3100,3080,24,8
2026-05-23,OP-1001,Diurno,m1,4200,4050,48,8
2026-05-23,OP-1002,Diurno,m2,3800,3500,52,8
`;
}
