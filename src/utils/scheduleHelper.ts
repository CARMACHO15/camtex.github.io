import { Person, Shift, ShiftType, Machine } from '../types';

export const MAX_PEOPLE_PER_MACHINE = 4;

export interface ValidationSummary {
  isValid: boolean;
  message?: string;
  type?: 'error' | 'warning' | 'info';
}

/**
 * Validates whether a person can be assigned to a specific machine in a shift.
 */
export function validateMachineAssignment(
  personId: string,
  targetShift: Shift,
  targetMachineId: string,
  allShiftsOfDay: Shift[],
  personName: string,
  machineName: string,
  allPeople?: Person[]
): ValidationSummary {
  const currentAssigned = targetShift.machines[targetMachineId] || [];

  // 1. Check if person is already assigned to this machine on this shift
  if (currentAssigned.includes(personId)) {
    return {
      isValid: false,
      message: `${personName} ya está asignado/a a la máquina ${machineName} en este turno.`,
      type: 'warning',
    };
  }

  // 2. Check maximum capacity and role allocation
  const isGrande = targetMachineId === 'm3';
  const maxAllowed = isGrande ? 3 : 4;

  if (currentAssigned.length >= maxAllowed) {
    return {
      isValid: false,
      message: `La máq. ${machineName} ya está completa (límite de ${maxAllowed} personas: 1 Maquinista, 1 Inspector y ${isGrande ? '1' : '2'} Ayudante(s)).`,
      type: 'error',
    };
  }

  // Check role constraints if allPeople is supplied
  if (allPeople) {
    const person = allPeople.find(p => p.id === personId);
    if (person) {
      const assignedPeople = currentAssigned.map(id => allPeople.find(p => p.id === id)).filter(Boolean) as Person[];
      
      const numMaquinistas = assignedPeople.filter(p => p.role === 'Maquinista').length;
      const numInspectores = assignedPeople.filter(p => p.role === 'Inspector').length;
      const numAyudantes = assignedPeople.filter(p => p.role === 'Ayudante').length;

      if (person.role === 'Maquinista' && numMaquinistas >= 1) {
        return {
          isValid: false,
          message: `El pulpo ${machineName} ya tiene 1 Maquinista asignado.`,
          type: 'error',
        };
      }
      if (person.role === 'Inspector' && numInspectores >= 1) {
        return {
          isValid: false,
          message: `El pulpo ${machineName} ya tiene 1 Inspector asignado.`,
          type: 'error',
        };
      }
      const maxAyudantes = isGrande ? 1 : 2;
      if (person.role === 'Ayudante' && numAyudantes >= maxAyudantes) {
        return {
          isValid: false,
          message: `El pulpo ${machineName} ya tiene el número máximo de Ayudantes asignados (${maxAyudantes}).`,
          type: 'error',
        };
      }
      if (person.role === 'Supervisor') {
        return {
          isValid: false,
          message: `Los Supervisores/Encargados se asignan en la cabecera general del turno, no directamente por pulpo.`,
          type: 'error',
        };
      }
    }
  }

  // 3. Check if person is already assigned to another machine in this exact same shift
  let alreadyInOtherMachine = false;
  Object.entries(targetShift.machines).forEach(([mId, pIds]) => {
    if (mId !== targetMachineId && pIds.includes(personId)) {
      alreadyInOtherMachine = true;
    }
  });

  if (alreadyInOtherMachine) {
    return {
      isValid: false,
      message: `${personName} ya está trabajando en otro pulpo en este mismo turno. No puede operarlos simultáneamente.`,
      type: 'error',
    };
  }

  // 4. Check if person is the designated shift supervisor
  if (targetShift.supervisorId === personId) {
    return {
      isValid: false,
      message: `${personName} es el Supervisor/Encargado general designado de este turno. No puede ser operario de máquina al mismo tiempo.`,
      type: 'error',
    };
  }

  // 5. Check if person is working the other shift on the same day (Double shift warning)
  const isWorkingOtherShiftSameDay = allShiftsOfDay.some(
    (s) => s.id !== targetShift.id && (s.supervisorId === personId || Object.values(s.machines).some(pIds => pIds.includes(personId)))
  );

  if (isWorkingOtherShiftSameDay) {
    return {
      isValid: true,
      message: `${personName} ya tiene asignado un turno el mismo día. La jornada continua puede generar fatiga industrial.`,
      type: 'warning',
    };
  }

  return { isValid: true };
}

/**
 * Intelligent helper to auto-distribute crew members to machines with free spaces.
 * It prioritizes active people with the lowest current workload within the targeted dates,
 * respecting the strict constraint of up to 4 people per machine and avoiding double-work.
 */
export function distributeShiftsSmart(
  people: Person[],
  machines: Machine[],
  shifts: Shift[],
  targetDates: string[]
): Shift[] {
  // Deep copy the shifts to avoid in-place React direct mutation issues
  const updatedShifts = shifts.map(s => ({
    ...s,
    machines: { ...s.machines }
  }));

  const activePeople = people.filter((p) => p.active);
  if (activePeople.length === 0) return updatedShifts;

  // Let's create a workload mapping of total shifts inside current selected dates
  const workloadMap = new Map<string, number>();
  activePeople.forEach((p) => {
    let count = 0;
    updatedShifts.forEach(s => {
      if (targetDates.includes(s.date)) {
        Object.values(s.machines).forEach(pIds => {
          if (pIds.includes(p.id)) count++;
        });
        if (s.supervisorId === p.id) {
          count++;
        }
      }
    });
    workloadMap.set(p.id, count);
  });

  // Iterate over each target date
  for (const date of targetDates) {
    const shiftsOfThisDay = updatedShifts.filter((s) => s.date === date);
    const shiftTypes: ShiftType[] = ['Diurno', 'Nocturno'];

    for (const type of shiftTypes) {
      const shiftIndex = updatedShifts.findIndex((s) => s.date === date && s.type === type);
      if (shiftIndex === -1) continue;

      const shift = updatedShifts[shiftIndex];

      // Auto assign Supervisor if empty
      if (!shift.supervisorId) {
        const potentialSupervisors = activePeople
          .filter(p => p.role === 'Supervisor')
          .filter(p => !Object.values(shift.machines).some(ids => ids.includes(p.id)))
          .filter(p => !shiftsOfThisDay.some(s => s.supervisorId === p.id || Object.values(s.machines).some(ids => ids.includes(p.id))))
          .sort((a, b) => (workloadMap.get(a.id) || 0) - (workloadMap.get(b.id) || 0));

        if (potentialSupervisors.length > 0) {
          shift.supervisorId = potentialSupervisors[0].id;
          workloadMap.set(potentialSupervisors[0].id, (workloadMap.get(potentialSupervisors[0].id) || 0) + 1);
        }
      }

      // Distribute to all machines
      for (const mach of machines) {
        if (!shift.machines[mach.id]) {
          shift.machines[mach.id] = [];
        }
        const assignedIds = shift.machines[mach.id];

        // Determine who is currently on the machine
        const assignedPeople = assignedIds.map(id => activePeople.find(p => p.id === id)).filter(Boolean) as Person[];
        const numMaquinistas = assignedPeople.filter(p => p.role === 'Maquinista').length;
        const numInspectores = assignedPeople.filter(p => p.role === 'Inspector').length;
        const numAyudantes = assignedPeople.filter(p => p.role === 'Ayudante').length;

        // Define role demands for this machine
        const isGrande = mach.id === 'm3';
        const targetMaquinistas = 1;
        const targetInspectores = 1;
        const targetAyudantes = isGrande ? 1 : 2;

        // Compile list of roles that need filling
        const neededRoles: ('Maquinista' | 'Inspector' | 'Ayudante')[] = [];
        for (let i = numMaquinistas; i < targetMaquinistas; i++) {
          neededRoles.push('Maquinista');
        }
        for (let i = numInspectores; i < targetInspectores; i++) {
          neededRoles.push('Inspector');
        }
        for (let i = numAyudantes; i < targetAyudantes; i++) {
          neededRoles.push('Ayudante');
        }

        // Fill each needed role with the best available candidate
        for (const reqRole of neededRoles) {
          const candidates = activePeople
            .filter(p => p.role === reqRole)
            .filter(p => !Object.values(shift.machines).some(ids => ids.includes(p.id)) && shift.supervisorId !== p.id)
            .filter(p => {
              return !shiftsOfThisDay.some(s => s.supervisorId === p.id || Object.values(s.machines).some(ids => ids.includes(p.id)));
            })
            .sort((a, b) => {
              const wlA = workloadMap.get(a.id) || 0;
              const wlB = workloadMap.get(b.id) || 0;
              return wlA - wlB;
            });

          if (candidates.length > 0) {
            const selectedPerson = candidates[0];
            shift.machines[mach.id].push(selectedPerson.id);
            workloadMap.set(selectedPerson.id, (workloadMap.get(selectedPerson.id) || 0) + 1);
          }
        }
      }
    }
  }

  return updatedShifts;
}

/**
 * Formats date to beautiful Spanish layout
 */
export function formatSpanishDate(dateStr: string): string {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 12, 0, 0);
  
  const weekdays = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const weekday = weekdays[d.getDay()];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  return `${weekday}, ${day} de ${month} ${year}`;
}

export function getShortWeekday(dateStr: string): { name: string; number: string } {
  if (!dateStr || typeof dateStr !== 'string') return { name: '', number: '' };
  const parts = dateStr.split('-');
  if (parts.length !== 3) return { name: '', number: '' };
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 12, 0, 0);
  const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  return {
    name: weekdays[d.getDay()],
    number: d.getDate().toString()
  };
}
