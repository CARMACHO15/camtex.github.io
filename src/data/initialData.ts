import { Person, RoleCategory, Shift, ShiftType, Machine } from '../types';

export const INITIAL_PEOPLE: Person[] = [
  {
    id: 'p1',
    name: 'Carlos Mendoza',
    role: 'Maquinista',
    category: 'A',
    email: 'carlos.mendoza@estampados.pe',
    phone: '+51 987 654 321',
    color: '#3b82f6', // Blue
    active: true,
    avatarSeed: 'CM',
  },
  {
    id: 'p2',
    name: 'Eduardo Soto',
    role: 'Ayudante',
    category: 'B',
    email: 'eduardo.soto@estampados.pe',
    phone: '+51 912 345 678',
    color: '#10b981', // Emerald
    active: true,
    avatarSeed: 'ES',
  },
  {
    id: 'p3',
    name: 'Lucía Fernández',
    role: 'Ayudante',
    category: 'C',
    email: 'lucia.f@estampados.pe',
    phone: '+51 955 512 342',
    color: '#06b6d4', // Cyan
    active: true,
    avatarSeed: 'LF',
  },
  {
    id: 'p4',
    name: 'Matias Guerrero',
    role: 'Maquinista',
    category: 'B',
    email: 'matias.g@estampados.pe',
    phone: '+51 999 988 881',
    color: '#8b5cf6', // Violet
    active: true,
    avatarSeed: 'MG',
  },
  {
    id: 'p5',
    name: 'Sofía Valenzuela',
    role: 'Inspector',
    category: 'A',
    email: 'sofia.v@estampados.pe',
    phone: '+51 944 433 330',
    color: '#f97316', // Orange
    active: true,
    avatarSeed: 'SV',
  },
  {
    id: 'p6',
    name: 'Andrés Castro',
    role: 'Inspector',
    category: 'B',
    email: 'andres.castro@estampados.pe',
    phone: '+51 977 766 669',
    color: '#ec4899', // Pink
    active: true,
    avatarSeed: 'AC',
  },
  {
    id: 'p7',
    name: 'Roberto Pino',
    role: 'Ayudante',
    category: 'D',
    email: 'roberto.pino@estampados.pe',
    phone: '+51 922 211 118',
    color: '#14b8a6', // Teal
    active: true,
    avatarSeed: 'RP',
  },
  {
    id: 'p8',
    name: 'Guillermo Jara',
    role: 'Supervisor',
    category: 'A',
    email: 'g.jara@estampados.pe',
    phone: '+51 966 644  447',
    color: '#6366f1', // Indigo
    active: true,
    avatarSeed: 'GJ',
  },
  {
    id: 'p9',
    name: 'Valentina Campos',
    role: 'Ayudante',
    category: 'C',
    email: 'valentina.c@estampados.pe',
    phone: '+51 988 877 776',
    color: '#eab308', // Yellow
    active: true,
    avatarSeed: 'VC',
  },
  {
    id: 'p10',
    name: 'Felipe Sandoval',
    role: 'Maquinista',
    category: 'C',
    email: 'felipe.s@estampados.pe',
    phone: '+51 933 355 555',
    color: '#ef4444', // Red
    active: true,
    avatarSeed: 'FS',
  },
  {
    id: 'p11',
    name: 'Daniela Marín',
    role: 'Inspector',
    category: 'C',
    email: 'daniela.m@estampados.pe',
    phone: '+51 944 488 883',
    color: '#a855f7', // Purple
    active: true,
    avatarSeed: 'DM',
  },
  {
    id: 'p12',
    name: 'Rodrigo Flores',
    role: 'Ayudante',
    category: 'D',
    email: 'rodrigo.f@estampados.pe',
    phone: '+51 911 112 222',
    color: '#16a34a', // Green
    active: true,
    avatarSeed: 'RF',
  }
];

export const MACHINES: Machine[] = [
  {
    id: 'm1',
    name: 'Pulpo CHICO',
    model: 'M&R Challenger III - 12 Colores',
    maxPeople: 4,
    color: '#3b82f6', // Premium Blue
  },
  {
    id: 'm2',
    name: 'Pulpo MEDIANO',
    model: 'ROQ Next S - 10 Colores',
    maxPeople: 4,
    color: '#10b981', // Emerald
  },
  {
    id: 'm3',
    name: 'Pulpo GRANDE',
    model: 'Schenk Varitronic - 8 Colores',
    maxPeople: 3, // Needs 1 maquinista, 1 ayudante, 1 inspector = 3 people
    color: '#f59e0b', // Amber/Yellow
  },
  {
    id: 'm4',
    name: 'Pulpo NANO',
    model: 'Challenger II - 6 Colores',
    maxPeople: 4, // 1 maquinista, 2 ayudantes, 1 inspector = 4 people
    color: '#ec4899', // Pink
  },
];

export const ROLE_OPTIONS: RoleCategory[] = [
  'Supervisor',
  'Maquinista',
  'Ayudante',
  'Inspector'
];

export const COLORS = [
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#8b5cf6', // Violet
  '#f97316', // Orange
  '#ec4899', // Pink
  '#14b8a6', // Teal
  '#6366f1', // Indigo
  '#eab308', // Yellow
  '#ef4444', // Red
];

// Generates correct week range (Mon-Sun)
export function getWeekDates(anchorDateStr: string = '2026-05-19'): string[] {
  const anchor = new Date(anchorDateStr + 'T12:00:00');
  const day = anchor.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);
  
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const tempDate = new Date(monday);
    tempDate.setDate(monday.getDate() + i);
    dates.push(tempDate.toISOString().split('T')[0]);
  }
  return dates;
}

// Generates baseline shifts preloaded with people assignments for screenprinting machines
export function generateInitialShifts(dates: string[]): Shift[] {
  const shifts: Shift[] = [];
  const shiftTypes: ShiftType[] = ['Diurno', 'Nocturno'];

  const assignmentTemplate: { [key: number]: { [key in ShiftType]: { [machId: string]: string[] } } } = {
    // 0: Monday
    0: {
      Diurno: {
        m1: ['p1', 'p2', 'p3', 'p6'], // 4 people MAX limit
        m2: ['p4', 'p7'],
        m3: ['p10', 'p9', 'p5'],
        m4: []
      },
      Nocturno: {
        m1: ['p4', 'p2'],
        m2: ['p1', 'p3'],
        m3: [],
        m4: ['p10', 'p7']
      }
    },
    // 1: Tuesday
    1: {
      Diurno: {
        m1: ['p1', 'p2', 'p3', 'p5'],
        m2: ['p4', 'p7', 'p9', 'p6'], // 4 people
        m3: ['p10', 'p12'],
        m4: ['p8']
      },
      Nocturno: {
        m1: ['p10', 'p2'],
        m2: ['p4', 'p7'],
        m3: ['p1', 'p9'],
        m4: []
      }
    },
    // 2: Wednesday
    2: {
      Diurno: {
        m1: ['p1', 'p2', 'p3', 'p6'],
        m2: ['p4', 'p7', 'p11'],
        m3: ['p10', 'p9'],
        m4: ['p8', 'p12']
      },
      Nocturno: {
        m1: ['p1', 'p2'],
        m2: ['p4', 'p3'],
        m3: ['p10', 'p7'],
        m4: []
      }
    },
    // 3: Thursday
    3: {
      Diurno: {
        m1: ['p4', 'p2', 'p3'],
        m2: ['p1', 'p7', 'p6'],
        m3: ['p10', 'p9', 'p5'],
        m4: ['p12']
      },
      Nocturno: {
        m1: [],
        m2: ['p4', 'p2', 'p9'],
        m3: ['p1', 'p7'],
        m4: ['p10']
      }
    },
    // 4: Friday
    4: {
      Diurno: {
        m1: ['p1', 'p2', 'p3', 'p6'],
        m2: ['p4', 'p7', 'p9', 'p11'],
        m3: ['p10', 'p12', 'p5'],
        m4: ['p8']
      },
      Nocturno: {
        m1: ['p1', 'p2', 'p3'],
        m2: ['p4', 'p9'],
        m3: ['p10', 'p7'],
        m4: []
      }
    },
    // 5: Saturday
    5: {
      Diurno: {
        m1: ['p4', 'p2', 'p3'],
        m2: ['p1', 'p7'],
        m3: [],
        m4: []
      },
      Nocturno: {
        m1: [],
        m2: [],
        m3: [],
        m4: []
      }
    },
    // 6: Sunday
    6: {
      Diurno: {
        m1: [],
        m2: [],
        m3: [],
        m4: []
      },
      Nocturno: {
        m1: [],
        m2: [],
        m3: [],
        m4: []
      }
    }
  };

  dates.forEach((date, dateIndex) => {
    shiftTypes.forEach((type) => {
      const idx = dateIndex % 7;
      const machMap = assignmentTemplate[idx]?.[type] || { m1: [], m2: [], m3: [], m4: [] };
      shifts.push({
        id: `s-${date}-${type}`,
        date,
        type,
        machines: {
          m1: machMap.m1 || [],
          m2: machMap.m2 || [],
          m3: machMap.m3 || [],
          m4: machMap.m4 || []
        },
        notes: `Turno ${type} de producción serigráfica.`
      });
    });
  });

  return shifts;
}
