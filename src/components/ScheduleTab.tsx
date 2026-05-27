import React, { useState } from 'react';
import { Person, Shift, ShiftType, Machine } from '../types';
import { MACHINES } from '../data/initialData';
import { 
  formatSpanishDate, 
  MAX_PEOPLE_PER_MACHINE, 
  validateMachineAssignment, 
  distributeShiftsSmart,
  getShortWeekday
} from '../utils/scheduleHelper';
import { 
  Plus, 
  Trash2, 
  Clock, 
  Calendar, 
  Check, 
  Sparkles, 
  AlertTriangle, 
  ChevronLeft, 
  ChevronRight, 
  RefreshCw, 
  Users, 
  FileText,
  UserCheck,
  Briefcase,
  HelpCircle,
  Hash,
  Laptop,
  ArrowRight,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ScheduleTabProps {
  people: Person[];
  shifts: Shift[];
  dates: string[];
  onChangeSemana: (offset: number) => void;
  onResetSemana: () => void;
  onSaveShifts: (updatedShifts: Shift[]) => void;
  anchorDateStr?: string;
  onSetAnchorDate?: (dateStr: string) => void;
}

export default function ScheduleTab({
  people,
  shifts,
  dates,
  onChangeSemana,
  onResetSemana,
  onSaveShifts,
  anchorDateStr,
  onSetAnchorDate
}: ScheduleTabProps) {
  if (!dates || dates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded-2xl border border-slate-200" id="schedule-empty-state">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
        <span className="text-xs font-bold text-slate-500 uppercase tracking-widest text-center">Cargando el planificador de planta...</span>
      </div>
    );
  }

  // Focus day selector (defaults to current week's Monday or Tuesday)
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(1); // e.g., Tuesday
  const focusDate = dates[selectedDayIndex] || dates[0];

  // Selected shift and machine state for the assignment popover drawer
  const [activeEditingRef, setActiveEditingRef] = useState<{
    shiftId: string;
    machineId: string;
  } | null>(null);

  const [searchPersonQuery, setSearchPersonQuery] = useState('');
  const [showAutoConfirm, setShowAutoConfirm] = useState(false);
  const [shiftTabMode, setShiftTabMode] = useState<ShiftType>('Diurno');

  // Active shifts filtered for the entire week
  const currentWeekShifts = shifts.filter((s) => dates.includes(s.date));

  // Find target editing shift properties
  const targetShift = activeEditingRef 
    ? shifts.find((s) => s.id === activeEditingRef.shiftId) 
    : null;
  const targetMachine = activeEditingRef
    ? MACHINES.find((m) => m.id === activeEditingRef.machineId)
    : null;

  // Find all shifts on the day being edited
  const dayShifts = targetShift 
    ? shifts.filter((s) => s.date === targetShift.date)
    : [];

  // Count assigned slots across whole current week to render overall workload metric
  const totalOccupiedSlots = currentWeekShifts.reduce((acc, s) => {
    let sum = 0;
    Object.values(s.machines).forEach((pIds) => {
      sum += pIds.length;
    });
    return acc + sum;
  }, 0);

  const possibleSlots = currentWeekShifts.length * MACHINES.reduce((sum, m) => sum + m.maxPeople, 0); // 7 days * 2 shifts * dynamic total capacities
  const coveragePercent = possibleSlots > 0 ? Math.round((totalOccupiedSlots / possibleSlots) * 100) : 0;

  // Handle personnel assignment
  const handleAssignPerson = (personId: string) => {
    if (!targetShift || !targetMachine) return;
    
    const person = people.find((p) => p.id === personId);
    if (!person) return;

    const validation = validateMachineAssignment(
      personId, 
      targetShift, 
      targetMachine.id, 
      dayShifts, 
      person.name, 
      targetMachine.name,
      people
    );

    if (!validation.isValid) {
      alert(validation.message);
      return;
    }

    // Prepare updated list
    const updatedShifts = shifts.map((s) => {
      if (s.id === targetShift.id) {
        const currentMachList = s.machines[targetMachine.id] || [];
        return {
          ...s,
          machines: {
            ...s.machines,
            [targetMachine.id]: [...currentMachList, personId]
          }
        };
      }
      return s;
    });

    onSaveShifts(updatedShifts);
  };

  // Handle personnel removal
  const handleRemovePerson = (personId: string, shiftId: string, machineId: string) => {
    const updatedShifts = shifts.map((s) => {
      if (s.id === shiftId) {
        const currentMachList = s.machines[machineId] || [];
        return {
          ...s,
          machines: {
            ...s.machines,
            [machineId]: currentMachList.filter((id) => id !== personId)
          }
        };
      }
      return s;
    });
    onSaveShifts(updatedShifts);
  };

  // Adjust machine notes
  const handleUpdateNotes = (notesText: string) => {
    if (!targetShift) return;
    const updatedShifts = shifts.map((s) => {
      if (s.id === targetShift.id) {
        return { ...s, notes: notesText };
      }
      return s;
    });
    onSaveShifts(updatedShifts);
  };

  // Clean weekly template
  const handleClearWeek = () => {
    if (confirm('¿Está seguro de que desea limpiar todas las asignaciones de personal de esta semana en los 4 pulpos?')) {
      const updatedShifts = shifts.map((s) => {
        if (dates.includes(s.date)) {
          return {
            ...s,
            machines: { m1: [], m2: [], m3: [], m4: [] },
            supervisorId: undefined
          };
        }
        return s;
      });
      onSaveShifts(updatedShifts);
    }
  };

  // Clean specific day template
  const handleClearDay = () => {
    const formattedD = formatSpanishDate(focusDate);
    if (confirm(`¿Está seguro de que desea limpiar todas las asignaciones y supervisor del día ${formattedD} en los 4 pulpos?`)) {
      const updatedShifts = shifts.map((s) => {
        if (s.date === focusDate) {
          return {
            ...s,
            machines: { m1: [], m2: [], m3: [], m4: [] },
            supervisorId: undefined
          };
        }
        return s;
      });
      onSaveShifts(updatedShifts);
    }
  };

  // Trigger auto assign
  const triggerAutoAssign = () => {
    const balanced = distributeShiftsSmart(people, MACHINES, shifts, dates);
    onSaveShifts(balanced);
    setShowAutoConfirm(false);
  };

  // Fetch shifts of focus date
  const focusDayShifts = {
    Diurno: currentWeekShifts.find((s) => s.date === focusDate && s.type === 'Diurno'),
    Nocturno: currentWeekShifts.find((s) => s.date === focusDate && s.type === 'Nocturno'),
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Header Navigation & Actions Bar */}
      <div className="flex flex-col xl:flex-row gap-4 justify-between items-stretch xl:items-center bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={() => onChangeSemana(-1)}
            className="p-2.5 hover:bg-slate-50 border border-slate-200 rounded-xl transition duration-200"
            title="Semana Anterior"
            id="btn-prev-week"
          >
            <ChevronLeft className="w-5 h-5 text-slate-600" />
          </button>
          
          <div className="px-3">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block font-display">Semana de Producción</span>
            <h2 className="text-base font-extrabold text-slate-800 font-display">
              {dates.length > 0 && `${formatSpanishDate(dates[0]).split(', ')[1]} al ${formatSpanishDate(dates[6]).split(', ')[1]}`}
            </h2>
          </div>

          <button 
            onClick={() => onChangeSemana(1)}
            className="p-2.5 hover:bg-slate-50 border border-slate-200 rounded-xl transition duration-200"
            title="Semana Siguiente"
            id="btn-next-week"
          >
            <ChevronRight className="w-5 h-5 text-slate-600" />
          </button>
          
          <button 
            onClick={onResetSemana}
            className="text-xs py-2 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition duration-200"
            id="btn-current-week"
          >
            Esta Semana Actual
          </button>

          {onSetAnchorDate && (
            <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3.5 text-xs font-semibold text-slate-500">
              <span className="text-[10px] uppercase font-bold text-slate-400">Ir a fecha:</span>
              <input
                type="date"
                value={anchorDateStr || ''}
                onChange={(e) => e.target.value && onSetAnchorDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 font-mono text-xs text-slate-705 font-bold focus:outline-indigo-505 focus:bg-white cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* Global Planning Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowAutoConfirm(true)}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-750 text-white font-semibold py-2.5 px-4 rounded-xl shadow-xs hover:shadow-md text-xs transition duration-200"
            id="btn-smart-assign"
          >
            <Sparkles className="w-4 h-4" />
            <span>Asignación Inteligente (Auto)</span>
          </button>

          <button
            onClick={handleClearWeek}
            className="flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold py-2.5 px-4 rounded-xl border border-rose-100 text-xs transition duration-200"
            id="btn-clear-week"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Despejar Toda la Semana</span>
          </button>

          <button
            onClick={handleClearDay}
            className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold py-2.5 px-4 rounded-xl border border-amber-200 text-xs transition duration-200"
            id="btn-clear-day"
          >
            <Trash2 className="w-4 h-4 text-amber-600" />
            <span>Despejar Día ({getShortWeekday(focusDate).name} {getShortWeekday(focusDate).number})</span>
          </button>
        </div>
      </div>

      {/* 2. Visual Stat Strip */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-550 font-medium">Capacidad Total de Taller (Asignada)</span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-slate-800 font-display">{totalOccupiedSlots} Cupos</span>
              <span className="text-xs text-slate-400 font-semibold">
                de {possibleSlots} ({coveragePercent}%) programados en la semana
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic warning bar */}
        <div className="w-full md:w-80">
          <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1">
            <span>Relleno de Puestos de Trabajo</span>
            <span>{coveragePercent}%</span>
          </div>
          <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-300 ${
                coveragePercent < 30 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${coveragePercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3. 7-Day Week Select Tabs with active badges */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-3xs">
        <div className="grid grid-cols-7 gap-1">
          {dates.map((date, idx) => {
            const shortDay = getShortWeekday(date);
            const isSelected = selectedDayIndex === idx;
            
            // Count total people assigned on this single day (Diurno + Nocturno across all 4 machines)
            const dayShiftsObj = shifts.filter(s => s.date === date);
            let dayAssignedCount = 0;
            dayShiftsObj.forEach(s => {
              Object.values(s.machines).forEach(pIds => {
                dayAssignedCount += pIds.length;
              });
            });

            const dayMaxCapacity = MACHINES.reduce((sum, m) => sum + m.maxPeople, 0) * 2; // dynamic capacities * 2 shifts

            return (
              <button
                key={date}
                onClick={() => setSelectedDayIndex(idx)}
                className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl transition duration-200 cursor-pointer ${
                  isSelected 
                    ? 'bg-slate-900 text-white shadow-md' 
                    : 'bg-transparent text-slate-650 hover:bg-slate-50'
                }`}
                id={`tab-day-${idx}`}
              >
                <span className="text-[10px] font-semibold uppercase">{shortDay.name}</span>
                <span className="text-lg font-black font-display leading-tight">{shortDay.number}</span>
                
                {/* Micro circle counter */}
                <span className={`inline-block text-[9px] mt-1 font-bold px-1.5 py-0.2 rounded-full ${
                  isSelected 
                    ? 'bg-white/20 text-white' 
                    : dayAssignedCount === 0 
                      ? 'bg-amber-100 text-amber-800' 
                      : 'bg-indigo-50 text-indigo-800'
                }`}>
                  {dayAssignedCount} ocupados
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Focus Day Scheduling Workshop Panel */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Panel Header */}
        <div className="p-5 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h3 className="text-lg font-black font-display text-slate-800">
              {formatSpanishDate(focusDate)}
            </h3>
            <p className="text-xs text-slate-400 font-semibold">Taller habilitado para programar 2 turnos (Diurno / Nocturno) en las 4 máquinas automáticas</p>
          </div>

          {/* Turno selector mode (Tabs Diurno vs Nocturno) */}
          <div className="flex bg-slate-200/60 p-1 rounded-xl overflow-hidden self-stretch sm:self-auto">
            {(['Diurno', 'Nocturno'] as ShiftType[]).map((type) => {
              const active = shiftTabMode === type;
              return (
                <button
                  key={type}
                  onClick={() => setShiftTabMode(type)}
                  className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-1.5 px-4 rounded-lg font-bold text-xs transition duration-200 cursor-pointer ${
                    active ? 'bg-white text-indigo-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{type}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Machines grid list */}
        <div className="p-5 bg-white">
          {/* Active Shift selected data object */}
          {(() => {
            const shiftObj = focusDayShifts[shiftTabMode];
            if (!shiftObj) {
              return (
                <div className="text-center py-10 text-slate-400 text-xs">
                  Error de configuración. Inicializando el turno.
                </div>
              );
            }

            return (
              <div className="space-y-6">

                {/* Apartado de Supervisor / Encargado de Planta (Diurno & Nocturno) */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block mb-3">
                    Supervisión & Encargados del Día (Día y Noche)
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Supervisor Diurno */}
                    {(() => {
                      const diurnoShift = focusDayShifts['Diurno'];
                      const assignedDiurnoSuper = diurnoShift?.supervisorId 
                        ? people.find(p => p.id === diurnoShift.supervisorId) 
                        : null;

                      return (
                        <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                          shiftTabMode === 'Diurno' 
                            ? 'bg-indigo-50/70 border-indigo-200' 
                            : 'bg-white border-slate-150'
                        }`}>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-2 bg-indigo-600 text-white rounded-lg shrink-0">
                              <UserCheck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-[9px] uppercase font-bold text-slate-400 block">Supervisor DIURNO</span>
                              <span className="text-xs font-bold text-slate-750 block truncate">
                                {assignedDiurnoSuper ? assignedDiurnoSuper.name : 'Sin asignar'}
                              </span>
                            </div>
                          </div>
                          
                          <select
                            value={diurnoShift?.supervisorId || ''}
                            onChange={(e) => {
                              const val = e.target.value || undefined;
                              if (diurnoShift) {
                                // Double assignment validation
                                if (val) {
                                  // 1. Is already assigned in some machine on this shift?
                                  const alreadyInMach = Object.values(diurnoShift.machines).some(pIds => pIds.includes(val));
                                  if (alreadyInMach) {
                                    alert("No se puede asignar como Supervisor ya que está programado como operario de un pulpo en el mismo turno.");
                                    return;
                                  }
                                  // 2. Is supervisor of the night shift?
                                  const nocturnoShift = focusDayShifts['Nocturno'];
                                  if (nocturnoShift?.supervisorId === val) {
                                    alert("Advertencia: Esta persona ya es el Supervisor del turno Nocturno del mismo día.");
                                  }
                                }
                                const updatedShifts = shifts.map(s => {
                                  if (s.id === diurnoShift.id) {
                                    return { ...s, supervisorId: val };
                                  }
                                  return s;
                                });
                                onSaveShifts(updatedShifts);
                              }
                            }}
                            className="bg-white border border-slate-205 rounded-lg p-1.5 text-[11px] font-bold text-slate-700 focus:ring-1 focus:ring-indigo-500 cursor-pointer shrink-0"
                          >
                            <option value="">-- Asignar --</option>
                            {people
                              .filter(p => p.role === 'Supervisor' && p.active)
                              .map(p => (
                                <option key={p.id} value={p.id}>{p.name.split(' ').slice(0, 2).join(' ')} (Cat. {p.category})</option>
                              ))}
                          </select>
                        </div>
                      );
                    })()}

                    {/* Supervisor Nocturno */}
                    {(() => {
                      const nocturnoShift = focusDayShifts['Nocturno'];
                      const assignedNocturnoSuper = nocturnoShift?.supervisorId 
                        ? people.find(p => p.id === nocturnoShift.supervisorId) 
                        : null;

                      return (
                        <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                          shiftTabMode === 'Nocturno' 
                            ? 'bg-purple-50/70 border-purple-200' 
                            : 'bg-white border-slate-150'
                        }`}>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-2 bg-purple-600 text-white rounded-lg shrink-0">
                              <UserCheck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-[9px] uppercase font-bold text-slate-400 block">Supervisor NOCTURNO</span>
                              <span className="text-xs font-bold text-slate-750 block truncate">
                                {assignedNocturnoSuper ? assignedNocturnoSuper.name : 'Sin asignar'}
                              </span>
                            </div>
                          </div>
                          
                          <select
                            value={nocturnoShift?.supervisorId || ''}
                            onChange={(e) => {
                              const val = e.target.value || undefined;
                              if (nocturnoShift) {
                                // Double assignment validation
                                if (val) {
                                  // 1. Is already assigned in some machine on this shift?
                                  const alreadyInMach = Object.values(nocturnoShift.machines).some(pIds => pIds.includes(val));
                                  if (alreadyInMach) {
                                    alert("No se puede asignar como Supervisor ya que está programado como operario de un pulpo en el mismo turno.");
                                    return;
                                  }
                                  // 2. Is supervisor of the day shift?
                                  const diurnoShift = focusDayShifts['Diurno'];
                                  if (diurnoShift?.supervisorId === val) {
                                    alert("Advertencia: Esta persona ya es el Supervisor del turno Diurno del mismo día.");
                                  }
                                }
                                const updatedShifts = shifts.map(s => {
                                  if (s.id === nocturnoShift.id) {
                                    return { ...s, supervisorId: val };
                                  }
                                  return s;
                                });
                                onSaveShifts(updatedShifts);
                              }
                            }}
                            className="bg-white border border-slate-205 rounded-lg p-1.5 text-[11px] font-bold text-slate-700 focus:ring-1 focus:ring-purple-500 cursor-pointer shrink-0"
                          >
                            <option value="">-- Asignar --</option>
                            {people
                              .filter(p => p.role === 'Supervisor' && p.active)
                              .map(p => (
                                <option key={p.id} value={p.id}>{p.name.split(' ').slice(0, 2).join(' ')} (Cat. {p.category})</option>
                              ))}
                          </select>
                        </div>
                      );
                    })()}
                  </div>
                </div>
                 
                {/* 4 Printing Machines Board */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {MACHINES.map((machine) => {
                    const assignedList = shiftObj.machines[machine.id] || [];
                    const isTotalFull = assignedList.length >= machine.maxPeople;

                    return (
                      <div 
                        key={machine.id}
                        className={`flex flex-col rounded-xl border p-4 transition duration-250 bg-white ${
                          assignedList.length === 0 
                            ? 'border-amber-250 bg-amber-50/10' 
                            : isTotalFull 
                              ? 'border-emerald-250 bg-emerald-50/5' 
                              : 'border-slate-200 hover:shadow-xs'
                        }`}
                        id={`card-${machine.id}`}
                      >
                        {/* Machine identification strip */}
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <span 
                              className="inline-block w-3 h-3 rounded-full mr-2" 
                              style={{ backgroundColor: machine.color }}
                            />
                            <h4 className="font-bold text-xs text-slate-800 inline-block font-display">{machine.name}</h4>
                            <p className="text-[10px] text-slate-450 truncate mt-0.5">{machine.model}</p>
                          </div>
                          
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            assignedList.length === 0 
                              ? 'bg-amber-100 text-amber-800' 
                              : isTotalFull 
                                ? 'bg-emerald-100 text-emerald-800' 
                                : 'bg-indigo-50 text-indigo-800'
                          }`}>
                            {assignedList.length} / {machine.maxPeople}
                          </span>
                        </div>

                        {/* Machine progress fill dots */}
                        <div className="flex gap-1 mb-4">
                          {[...Array(machine.maxPeople)].map((_, idx) => (
                            <div 
                              key={idx}
                              className={`h-1.5 w-full rounded-full transition-all duration-300 ${
                                idx < assignedList.length ? 'bg-slate-800' : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>

                        {/* Machine human list */}
                        <div className="space-y-1.5 flex-1 select-none">
                          {assignedList.map((pid, idx) => {
                            const person = people.find((p) => p.id === pid);
                            if (!person) return null;

                            return (
                              <div 
                                key={pid}
                                className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-700"
                              >
                                <div className="flex items-center gap-1.5 truncate">
                                  <div 
                                    className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-white text-[9px] font-bold"
                                    style={{ backgroundColor: person.color }}
                                  >
                                    {person.avatarSeed}
                                  </div>
                                  <div className="truncate">
                                    <span className="font-semibold block text-[11px] truncate leading-tight">
                                      {person.name.split(' ').slice(0, 2).join(' ')}
                                    </span>
                                    <span className="text-[9px] text-slate-400 capitalize block leading-none">
                                      {person.role.split(' ')[0]}
                                    </span>
                                  </div>
                                </div>

                                <button
                                  onClick={() => handleRemovePerson(person.id, shiftObj.id, machine.id)}
                                  className="p-1 text-rose-500 hover:bg-rose-50 rounded-sm transition"
                                  title="Quitar operador"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}

                          {assignedList.length === 0 && (
                            <div className="py-8 bg-slate-50/50 border border-dashed rounded-lg flex flex-col items-center justify-center text-center text-amber-600">
                              <AlertTriangle className="w-5 h-5 text-amber-500 mb-1" />
                              <span className="text-[10px] font-bold">Máquina Sin Operarios</span>
                              <span className="text-[8px] text-slate-400">Turno inactivo</span>
                            </div>
                          )}
                        </div>

                        {/* Add Operator button trigger */}
                        <button
                          onClick={() => setActiveEditingRef({ shiftId: shiftObj.id, machineId: machine.id })}
                          className={`mt-4 w-full py-2 border rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                            isTotalFull
                              ? 'bg-slate-100 text-slate-400 border-transparent cursor-not-allowed'
                              : 'bg-white hover:bg-slate-50 border-slate-205 text-slate-700'
                          }`}
                          disabled={isTotalFull}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Asignar Operario</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Day notes and industrial observations */}
                <div className="bg-amber-50/30 p-4 rounded-xl border border-amber-200/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-amber-850 block">Observaciones de Producción ({shiftTabMode})</span>
                      <p className="text-xs text-slate-600 italic">
                        {shiftObj.notes || 'No se han registrado incidentes ni mermas especiales para este turno de estampado.'}
                      </p>
                    </div>
                  </div>
                  
                  {/* Notes update button */}
                  <button
                    onClick={() => {
                      const note = prompt('Ingrese observaciones especiales del turno:', shiftObj.notes || '');
                      if (note !== null) {
                        handleUpdateNotes(note);
                      }
                    }}
                    className="text-xs py-1.5 px-3 bg-white hover:bg-slate-50 border text-slate-650 rounded-lg font-bold shadow-3xs transition"
                  >
                    Editar Observación
                  </button>
                </div>

              </div>
            );
          })()}
        </div>
      </div>

      {/* 5. Elegant Slide-over Popover Drawer (Assign Operator) */}
      <AnimatePresence>
        {activeEditingRef && targetShift && targetMachine && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setActiveEditingRef(null)} />
            
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="relative w-full max-w-md h-full bg-white shadow-2xl flex flex-col z-10"
              id="sidebar-assign-crew"
            >
              {/* Popover Header */}
              <div className="p-5 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    <span className="text-[10px] uppercase font-bold text-slate-400">Programación de Puesto</span>
                  </div>
                  <h3 className="text-lg font-black text-slate-800 font-display mt-0.5">
                    {targetMachine.name}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                    <span>{targetShift.type}</span>
                    <span>•</span>
                    <span>{formatSpanishDate(targetShift.date).split(', ')[1]}</span>
                  </div>
                </div>

                <button 
                  onClick={() => setActiveEditingRef(null)}
                  className="py-1 px-3 border rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cerrar
                </button>
              </div>

              {/* Popover Body content list of active staff */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 flex items-start gap-2 text-xs text-indigo-900">
                  <Laptop className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Instrucción de Maquinaria:</strong> Cada máquina automática (pulpo) requiere al menos 1 Maquinista Principal para poder operar con seguridad. El resto de vacantes pueden ser ocupados por cargadores, coloristas o control de calidad.
                  </div>
                </div>

                {/* Candidate Search bar */}
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">Buscar personal calificado</label>
                  <input
                    type="text"
                    placeholder="Escriba nombre o cargo..."
                    value={searchPersonQuery}
                    onChange={(e) => setSearchPersonQuery(e.target.value)}
                    className="w-full text-xs p-2.5 border rounded-xl focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                  />
                </div>

                {/* Candidates checklists */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-slate-400 block uppercase tracking-wider">Operarios de Estampación Activos</span>
                  
                  <div className="space-y-1.5 max-h-[350px] overflow-y-auto p-0.5">
                    {people
                      .filter((p) => {
                        if (!p.active) return false;
                        if (searchPersonQuery) {
                          return p.name.toLowerCase().includes(searchPersonQuery.toLowerCase()) ||
                                 p.role.toLowerCase().includes(searchPersonQuery.toLowerCase());
                        }
                        return true;
                      })
                      .map((person) => {
                        // Check if person is ALREADY assigned to this machine
                        const isAssignedHere = (targetShift.machines[targetMachine.id] || []).includes(person.id);
                        
                        // Check if person is assigned to another machine inside this SAME shift
                        let isAssignedElsewhereId = '';
                        Object.entries(targetShift.machines).forEach(([mId, pIds]) => {
                          if (mId !== targetMachine.id && pIds.includes(person.id)) {
                            isAssignedElsewhereId = mId;
                          }
                        });

                        const otherMachObj = isAssignedElsewhereId ? MACHINES.find(m => m.id === isAssignedElsewhereId) : null;

                        // Is already working on the other shift today (double shift)
                        const doubleShift = dayShifts.some(
                          (s) => s.id !== targetShift.id && Object.values(s.machines).some(pIds => pIds.includes(person.id))
                        );

                        return (
                          <div
                            key={person.id}
                            className={`flex items-center justify-between p-3 rounded-xl border transition ${
                              isAssignedHere 
                                ? 'bg-emerald-50/50 border-emerald-250' 
                                : otherMachObj 
                                  ? 'bg-slate-50 border-slate-200 opacity-60'
                                  : 'bg-white border-slate-200 hover:bg-slate-50/50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 truncate">
                              <span 
                                className="w-2.5 h-2.5 rounded-full flex-shrink-0" 
                                style={{ backgroundColor: person.color }}
                              />
                              <div className="truncate">
                                <span className="text-[11px] font-bold block text-slate-800 truncate">{person.name}</span>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span className="text-[9px] text-slate-405 font-semibold text-indigo-600 bg-indigo-50 px-1 rounded">
                                    {person.role}
                                  </span>
                                  {doubleShift && (
                                    <span className="text-[8px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1 rounded flex items-center gap-0.5">
                                      <AlertTriangle className="w-2 h-2" />
                                      Turno Nocturno hoy
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* CTAs */}
                            {isAssignedHere ? (
                              <button
                                onClick={() => handleRemovePerson(person.id, targetShift.id, targetMachine.id)}
                                className="p-1 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[10px] font-bold transition flex items-center gap-0.5"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Quitar</span>
                              </button>
                            ) : otherMachObj ? (
                              <span className="text-[9px] text-slate-400 font-semibold italic bg-slate-100 px-1.5 py-1 rounded">
                                En {otherMachObj.name.split(' ')[1]}
                              </span>
                            ) : (
                              <button
                                onClick={() => handleAssignPerson(person.id)}
                                disabled={(targetShift.machines[targetMachine.id] || []).length >= targetMachine.maxPeople}
                                className="p-1 px-2.5 bg-slate-100 hover:bg-slate-850 hover:bg-indigo-600 hover:text-white text-slate-705 rounded-lg text-[10px] font-bold transition"
                              >
                                Agregar
                              </button>
                            )}

                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Popover Footer instructions */}
              <div className="p-4 border-t border-slate-150 bg-slate-50 text-center text-[10px] text-slate-400 font-semibold">
                AdmiCamtex Estampado: Respeta el límite de {targetMachine.maxPeople} integrantes para asegurar que el pulpo rinda a velocidad óptima.
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SMART ASSIGN AUTOMATION CONFIRMation overlay popup modal */}
      {showAutoConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-150 overflow-hidden"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">Asignación Industrial Inteligente</h3>
                <p className="text-xs text-slate-400 font-semibold">Algoritmo de balanceo de planta textil</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-3 mb-6 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <p>Esta herramienta completará los turnos de la semana actual considerando las siguientes directivas:</p>
              <ul className="list-disc list-inside space-y-1 font-medium pl-1 text-[11px]">
                <li><strong className="text-slate-700">Equidad de Carga:</strong> Prioriza integrantes que tengan menos turnos cubiertos en la semana.</li>
                <li><strong className="text-slate-700">Prevención de fatiga:</strong> No asignará un turno Diurno y Nocturno el mismo día a una persona.</li>
                <li><strong className="text-slate-700">Restricción de planta:</strong> Jamás asignará a una persona a dos pulpos en el mismo turno.</li>
                <li><strong className="text-slate-700">Límite por máquina:</strong> No superará los 4 cupos de personal por pulpo.</li>
              </ul>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setShowAutoConfirm(false)}
                className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
              >
                Cancelar
              </button>
              <button
                onClick={triggerAutoAssign}
                className="py-2 px-4 bg-indigo-600 hover:bg-indigo-750 text-white font-bold text-xs rounded-xl shadow-xs transition"
              >
                Ejecutar Programa
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
}
