export type RoleCategory = 'Supervisor' | 'Maquinista' | 'Ayudante' | 'Inspector';
export type OperatorCategory = 'A' | 'B' | 'C' | 'D';

export interface Person {
  id: string;
  name: string;
  role: RoleCategory;
  category: OperatorCategory; // Category A, B, C, D
  email?: string;
  phone?: string;
  color: string; // Tailwind hex
  active: boolean;
  avatarSeed: string; // initials (e.g. "JD")
}

export type ShiftType = 'Diurno' | 'Nocturno';

export interface Machine {
  id: string;
  name: string;
  model: string;
  maxPeople: number; // typically 4
  color: string;
}

export interface ShiftMachineAssignment {
  machineId: string;
  assignedPeopleIds: string[]; // Maximum 4 people
  notes?: string;
}

export interface Shift {
  id: string; // e.g., "s-date-Type"
  date: string; // YYYY-MM-DD
  type: ShiftType;
  machines: {
    [machineId: string]: string[]; // machineId -> array of personId (max 4)
  };
  notes?: string;
  supervisorId?: string; // supervisor o encargado del turno
}

export interface OrderOfProduction {
  opNumber: string; // e.g., "OP-1001"
  client: string; // e.g., "Corporación Fénix"
  garmentType: string; // e.g., "Polo de Algodón"
  standardTime: number; // Standard seconds per piece (e.g. 5.5 seconds)
  targetQty: number; // programmed garments
  createdDate: string; // YYYY-MM-DD
  machineId: string; // default planned machine
  brand?: string; // Marca (Column 2)
  yearOP?: string | number; // AnioOP (Column 4)
  combo?: string; // Combo (Column 13)
  operationType?: string; // Tipo de operación (Column 20)
  startupMinutes?: number; // Minutos de arranque (Column 25)
  dispatchMonth?: string; // Mes de despacho (Column 18)
}

export interface ProductionRow {
  id: string;
  date: string; // YYYY-MM-DD
  shiftType: ShiftType;
  machineId: string; // m1, m2, m3, m4
  opNumber: string; // Linked OP number, e.g., "OP-1001"
  combo?: string; // Linked combo/SKU, if any
  targetQty: number; // expected garments target calculated or manually input
  actualQty: number; // actual garments printed
  defectsQty: number; // defects (merma)
  activeHours: number; // active production hours
  completed?: boolean; // Marcar como cumplido
  minutesUsed?: number; // Minutos usados en el turno (max 660)
  secondsQty?: number; // Segundas (prendas defectuosas pero vendibles como segunda)
}

export interface IncentiveConfig {
  baseGarmentRate: number; // base pay per printed garment in Soles (S/.)
  minEfficiency: number; // minimum efficiency to qualify for bonus
  qualityBonusLimit: number; // error rate cap for extra quality bonus (e.g. 1.5%)
  qualityBonusValue: number; // financial amount for quality bonus in Soles
  useWeightedRoles: boolean; // whether principal operator gets higher weight or equal split
  categoryMultipliers: {
    A: number; // multiplier for Category A
    B: number; // multiplier for Category B
    C: number; // multiplier for Category C
    D: number; // multiplier for Category D
  };
  efficiencyRanges: {
    minEff: number;
    maxEff: number;
    multiplier: number;
    label: string;
  }[];
}

export interface ActiveViewFilters {
  startDate: string;
  endDate: string;
  selectedMachineId: string | 'all';
  searchQuery: string;
}
