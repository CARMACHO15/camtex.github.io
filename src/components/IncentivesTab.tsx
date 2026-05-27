import React, { useState } from 'react';
import { Person, Shift, ProductionRow, IncentiveConfig, RoleCategory, OperatorCategory, OrderOfProduction } from '../types';
import { MACHINES } from '../data/initialData';
import { DEFAULT_INCENTIVE_CONFIG } from '../data/initialProduction';
import { 
  DollarSign, 
  Settings, 
  Trophy, 
  Users, 
  LineChart, 
  CheckCircle, 
  Sliders, 
  HelpCircle, 
  TrendingUp, 
  Download, 
  Printer, 
  Eye, 
  Search, 
  ShieldAlert, 
  X, 
  Layers, 
  Award,
  ThumbsUp,
  Percent,
  Calculator,
  Calendar
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';

interface IncentivesTabProps {
  people: Person[];
  shifts: Shift[];
  productionData: ProductionRow[];
  dates: string[];
  ops: OrderOfProduction[];
}

export default function IncentivesTab({
  people,
  shifts,
  productionData,
  dates,
  ops
}: IncentivesTabProps) {

  // Incentive Pay Configuration State - working in Soles S/.
  const [payConfig, setPayConfig] = useState<IncentiveConfig>(DEFAULT_INCENTIVE_CONFIG);
  const [showConfigSettings, setShowConfigSettings] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Date range filters for dynamic log computations
  const [startDateFilter, setStartDateFilter] = useState<string>(dates[0] || '2026-05-18');
  const [endDateFilter, setEndDateFilter] = useState<string>(dates[dates.length - 1] || '2026-05-24');
  
  // Selection state for detail modal
  const [selectedPersonDetail, setSelectedPersonDetail] = useState<Person | null>(null);

  // Helper to resolve specific role classification name:
  // supervisor, maquinista A,B,C, ayudante, inspector
  const getRoleDisplayName = (person: Person): string => {
    if (person.role === 'Supervisor') {
      return 'Supervisor';
    }
    if (person.role === 'Maquinista') {
      const cat = person.category;
      if (cat === 'A' || cat === 'B' || cat === 'C') {
        return `Maquinista ${cat}`;
      }
      return 'Maquinista C'; // Default fallback for D to fit user selection options
    }
    if (person.role === 'Ayudante') {
      return 'Ayudante';
    }
    if (person.role === 'Inspector') {
      return 'Inspector';
    }
    return person.role;
  };

  // Helper: map operator weight based on role category for proportional split model
  const getRoleWeight = (role: RoleCategory): number => {
    switch (role) {
      case 'Supervisor': return 1.6;
      case 'Maquinista': return 1.3;
      case 'Inspector': return 1.1;
      case 'Ayudante': return 0.9;
      default: return 1.0;
    }
  };

  /**
   * Main calculation algorithm linking scheduling, roles, categories, and standard times 
   */
  const calculatePersonIncentives = (personId: string) => {
    const person = people.find(p => p.id === personId);
    if (!person) return { totalBonus: 0, totalSheetsPrinted: 0, averageRunEfficiency: 0, shiftsLogged: [] };

    let totalBonus = 0;
    let totalSheetsPrinted = 0;
    let totalEfficiencySum = 0;
    let loggedShiftCount = 0;
    const shiftsLogged: any[] = [];

    // Look through all shifts matching active week dates
    const currentDatesShifts = shifts.filter(s => s.date >= startDateFilter && s.date <= endDateFilter);

    currentDatesShifts.forEach((shift) => {
      // Find what machine the person was on
      let assignedMachineId: string | null = null;
      let assignedCrew: string[] = [];

      Object.entries(shift.machines).forEach(([mId, crewIds]) => {
        if (crewIds.includes(personId)) {
          assignedMachineId = mId;
          assignedCrew = crewIds;
        }
      });

      if (assignedMachineId) {
        // Find if this shift run had recorded production logs
        const prod = productionData.find(p => 
          p.date === shift.date && 
          p.shiftType === shift.type && 
          p.machineId === assignedMachineId
        );

        if (prod) {
          totalSheetsPrinted += prod.actualQty;
          loggedShiftCount += 1;
          
          const efficiency = prod.targetQty > 0 ? (prod.actualQty / prod.targetQty) * 100 : 0;
          totalEfficiencySum += efficiency;

          // Team base bonus pool in Soles: units printed * pay rate per unit
          // E.g. 5000 garments * S/. 0.15 = S/. 750
          let basePool = prod.actualQty * payConfig.baseGarmentRate;
          
          // Apply efficiency range multipliers interactively dynamically from payload config or fallbacks
          let efficiencyMultiplier = 1.0;
          
          // Matches dynamic range multiplier
          const rangeMatch = payConfig.efficiencyRanges.find(r => efficiency >= r.minEff && efficiency < r.maxEff);
          if (rangeMatch) {
            efficiencyMultiplier = rangeMatch.multiplier;
          } else if (efficiency >= 100) {
            efficiencyMultiplier = 1.30; // Peak performance tier (+30%)
          } else if (efficiency < 70) {
            efficiencyMultiplier = 0.50; // High penalty under-performing run
          }

          let poolVal = basePool * efficiencyMultiplier;

          // Quality bonus trigger
          const defectRate = prod.actualQty > 0 ? (prod.defectsQty / prod.actualQty) * 100 : 0;
          let wonQualityBonus = false;
          if (defectRate <= payConfig.qualityBonusLimit && prod.actualQty > 1000) {
            poolVal += payConfig.qualityBonusValue;
            wonQualityBonus = true;
          }

          // Split the pool among assigned crew incorporating Role Weights and Category multipliers (A, B, C, D)
          let earnedShare = 0;
          const userCatMult = payConfig.categoryMultipliers[person.category] || 1.0;

          if (payConfig.useWeightedRoles) {
            // Proportional split factor
            const crewWeightsSum = assignedCrew.reduce((acc, cId) => {
              const crewUser = people.find(p => p.id === cId);
              if (!crewUser) return acc + 1.0;
              const roleW = getRoleWeight(crewUser.role);
              const catM = payConfig.categoryMultipliers[crewUser.category] || 1.0;
              return acc + (roleW * catM);
            }, 0);

            const userWeight = getRoleWeight(person.role);
            const userTotalWeight = userWeight * userCatMult;
            
            earnedShare = crewWeightsSum > 0 ? (userTotalWeight / crewWeightsSum) * poolVal : 0;
          } else {
            // Equal division but scaled directly by individual's categoric multiplier!
            const baseShare = assignedCrew.length > 0 ? poolVal / assignedCrew.length : 0;
            earnedShare = baseShare * userCatMult;
          }

          totalBonus += earnedShare;

          shiftsLogged.push({
            date: shift.date,
            shiftType: shift.type,
            machineId: assignedMachineId,
            machineName: MACHINES.find(m => m.id === assignedMachineId)?.name || 'Pulpo Automático',
            opNumber: prod.opNumber,
            actualQty: prod.actualQty,
            efficiency,
            defectRate,
            teamSize: assignedCrew.length,
            wonQualityBonus,
            earnedShare: Math.round(earnedShare)
          });
        }
      }
    });

    const averageRunEfficiency = loggedShiftCount > 0 ? totalEfficiencySum / loggedShiftCount : 0;

    return {
      totalBonus: Math.round(totalBonus),
      totalSheetsPrinted,
      averageRunEfficiency,
      loggedShiftCount,
      shiftsLogged
    };
  };

  // Process all team members' incentives
  const teamIncentives = people.map(person => {
    const calc = calculatePersonIncentives(person.id);
    return {
      person,
      roleDisplayName: getRoleDisplayName(person),
      ...calc
    };
  }).sort((a, b) => b.totalBonus - a.totalBonus);

  // Filter team based on search query and role filter category
  const filteredTeamIncentives = teamIncentives.filter(t => {
    const matchesSearch = 
      t.person.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.roleDisplayName.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (roleFilter === 'all') return matchesSearch;
    return matchesSearch && t.person.role === roleFilter;
  });

  // Top statistics
  const totalIncentivesAllocated = teamIncentives.reduce((acc, t) => acc + t.totalBonus, 0);
  const bestPerformer = teamIncentives[0]?.totalBonus > 0 ? teamIncentives[0] : null;
  
  // Find highest output machine
  const machineBonusPools = MACHINES.map(m => {
    const matchingProd = productionData.filter(p => p.machineId === m.id && p.date >= startDateFilter && p.date <= endDateFilter);
    const sumQty = matchingProd.reduce((acc, r) => acc + r.actualQty, 0);
    return { machine: m, sumQty };
  }).sort((a, b) => b.sumQty - a.sumQty);

  const championMachine = machineBonusPools[0]?.sumQty > 0 ? machineBonusPools[0] : null;

  // Chart data: Top Paycheques of the week
  const barChartData = teamIncentives
    .filter(i => i.totalBonus > 0)
    .slice(0, 8)
    .map(i => ({
      name: i.person.avatarSeed,
      full_name: i.person.name,
      Bono: i.totalBonus,
      Color: i.person.color
    }));

  const handlePrintPayroll = () => {
    window.print();
  };

  // Safe range edits
  const handleRangeMultiplierChange = (index: number, val: number) => {
    const updatedRanges = [...payConfig.efficiencyRanges];
    updatedRanges[index].multiplier = val;
    setPayConfig({ ...payConfig, efficiencyRanges: updatedRanges });
  };

  return (
    <div className="space-y-6">

      {/* Main Headers block */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-3xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 px-2.5 py-0.5 rounded-full font-black uppercase tracking-widest font-display block w-fit mb-1.5 animate-pulse">
            Sueldo Variable en Soles S/.
          </span>
          <h2 className="text-lg font-black text-slate-800 font-display flex items-center gap-1.5">
            <Calculator className="w-5.5 h-5.5 text-emerald-600" />
            <span>Módulo de Incentivos y Liquidación</span>
          </h2>
          <p className="text-xs text-slate-450 font-medium leading-relaxed max-w-2xl">
            Asigne tasas de liquidación en Soles sobre piezas estampadas reales. La fórmula vincula automáticamente la categoría del operario y castiga o retribuye según el rango de eficiencia logrado.
          </p>
        </div>

        <div className="flex gap-2">
          {/* Settings Trigger toggle */}
          <button
            onClick={() => setShowConfigSettings(!showConfigSettings)}
            className={`flex items-center gap-1.5 py-2 px-3.5 border rounded-xl text-xs font-bold transition duration-205 cursor-pointer ${
              showConfigSettings 
                ? 'bg-slate-900 text-white border-slate-900' 
                : 'bg-white text-slate-705 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-teal-555 text-teal-600" />
            <span>Editar Reglas de Pago (Soles)</span>
          </button>

          <button
            onClick={handlePrintPayroll}
            className="flex items-center gap-1.5 py-2 px-3.5 bg-indigo-600 hover:bg-indigo-750 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-3xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir Boletas de Bono</span>
          </button>
        </div>
      </div>

      {/* SIMULADOR INTERACTIVO DE FÓRMULA Y PRESUPUESTO GLOBAL */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-5 rounded-2xl text-white shadow-3xs relative overflow-hidden">
        {/* Decorative background elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        
        <div className="relative flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center lg:text-left">
            <span className="text-[8px] uppercase font-black bg-white/20 px-2.5 py-0.5 rounded-full tracking-wider leading-none select-none inline-block">
              Simulador / Playground de Impacto Financiero
            </span>
            <h3 className="text-base font-black tracking-tight font-display text-white mt-1">
              Optimice Margenes y Costos por Prenda en Caliente
            </h3>
            <p className="text-[10px] text-emerald-100 font-medium leading-relaxed max-w-xl">
              Arrastre el control para simular la tasa abonada por cada pieza estampada excelente. Vea cómo responde inmediatamente el fondo total distribuido al personal del taller.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 bg-white/10 p-3.5 rounded-xl border border-white/10 w-full lg:w-auto">
            {/* Range Slider for base piece price */}
            <div className="space-y-1.5 w-full sm:w-52">
              <div className="flex justify-between text-[9px] font-black uppercase text-emerald-200">
                <span>Tasa de Estampado</span>
                <span className="font-mono text-white text-xs bg-emerald-500/40 px-1.5 py-0.5 rounded">S/. {payConfig.baseGarmentRate.toFixed(2)} pz</span>
              </div>
              <input 
                type="range"
                min="0.05" 
                max="0.80" 
                step="0.01"
                value={payConfig.baseGarmentRate}
                onChange={(e) => setPayConfig({...payConfig, baseGarmentRate: Number(e.target.value)})}
                className="w-full accent-white h-1.5 bg-emerald-900/60 rounded-lg cursor-pointer transition-all hover:bg-emerald-800"
              />
              <div className="flex justify-between text-[8px] text-emerald-200 font-bold select-none opacity-80">
                <span>S/. 0.05 (Min)</span>
                <span>S/. 0.80 (Máx)</span>
              </div>
            </div>

            {/* Simulated Budget reading */}
            <div className="bg-emerald-950/40 p-3 rounded-lg border border-white/5 text-center min-w-[155px] shrink-0 w-full sm:w-auto">
              <span className="text-[8px] uppercase font-bold text-emerald-300 block leading-none">Total Presupuestado</span>
              <span className="text-lg font-black font-display text-white block mt-1.5 leading-none">
                S/. {totalIncentivesAllocated.toLocaleString()}
              </span>
              <span className="text-[8px] text-emerald-200 block mt-1 font-semibold opacity-75">Sueldos variables liquidados</span>
            </div>
          </div>
        </div>
      </div>

      {/* Date Range Selector for Incentive computations */}
      <div className="bg-emerald-50/25 border border-emerald-500/15 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-emerald-600 animate-pulse" />
          <div>
            <span className="block font-black text-rose-950 uppercase tracking-widest text-[9.5px]">Rango de Liquidación de Incentivos de Taller</span>
            <span className="text-[10px] text-slate-450 font-medium">Las planillas, gráficos de sueldos y boletas se calculan para el rango seleccionado</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[9px] font-bold">Desde:</span>
            <input
              type="date"
              value={startDateFilter}
              onChange={(e) => setStartDateFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg p-1.5 focus:ring-2 focus:ring-emerald-100 font-mono text-xs text-slate-700 font-bold cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[9px] font-bold">Hasta:</span>
            <input
              type="date"
              value={endDateFilter}
              onChange={(e) => setEndDateFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg p-1.5 focus:ring-2 focus:ring-emerald-100 font-mono text-xs text-slate-700 font-bold cursor-pointer"
            />
          </div>
          <button
            onClick={() => {
              setStartDateFilter(dates[0] || '2026-05-18');
              setEndDateFilter(dates[dates.length - 1] || '2026-05-24');
            }}
            className="text-[10px] bg-emerald-100/70 hover:bg-emerald-250 text-emerald-900 border border-emerald-200/50 px-3 py-2 rounded-xl font-extrabold transition cursor-pointer"
          >
            Semana Completa
          </button>
        </div>
      </div>

      {/* Collapsible Rules Config Slider drawer */}
      <AnimatePresence>
        {showConfigSettings && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-slate-900 text-slate-200 rounded-2xl border border-slate-800 shadow-xl"
          >
            <div className="p-5 space-y-5">
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 text-xs font-semibold">
                
                {/* Box 1: Base garment bonus rate */}
                <div className="space-y-1.5 bg-white/5 p-3 rounded-xl border border-white/5">
                  <div className="flex justify-between">
                    <label className="text-slate-400 uppercase tracking-widest text-[9.5px] font-black">Preciado por Pieza</label>
                    <span className="font-extrabold text-emerald-400 font-mono text-xs">S/. {payConfig.baseGarmentRate.toFixed(3)}</span>
                  </div>
                  <input 
                    type="range"
                    min="0.05" 
                    max="1.50" 
                    step="0.01"
                    value={payConfig.baseGarmentRate}
                    onChange={(e) => setPayConfig({...payConfig, baseGarmentRate: Number(e.target.value)})}
                    className="w-full accent-emerald-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <span className="text-[9.5px] text-slate-500 block leading-tight">Monto base en Soles acreditado al pulpo por cada prenda serigrafiada excelente.</span>
                </div>

                {/* Box 2: Target Efficiency */}
                <div className="space-y-1.5 bg-white/5 p-3 rounded-xl border border-white/5">
                  <div className="flex justify-between">
                    <label className="text-slate-400 uppercase tracking-widest text-[9.5px] font-black">Meta Eficiencia Mínima</label>
                    <span className="font-extrabold text-indigo-400 font-mono text-xs">{payConfig.minEfficiency}%</span>
                  </div>
                  <input 
                    type="range"
                    min="50" 
                    max="95" 
                    step="5"
                    value={payConfig.minEfficiency}
                    onChange={(e) => setPayConfig({...payConfig, minEfficiency: Number(e.target.value)})}
                    className="w-full accent-indigo-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <span className="text-[9.5px] text-slate-500 block leading-tight">Valor mínimo requerido para no penalizar el bono del equipo.</span>
                </div>

                {/* Box 3: Quality error margin limit */}
                <div className="space-y-1.5 bg-white/5 p-3 rounded-xl border border-white/5">
                  <div className="flex justify-between">
                    <label className="text-slate-400 uppercase tracking-widest text-[9.5px] font-black">Tolerancia de Merma</label>
                    <span className="font-bold text-rose-400 font-mono text-xs">{payConfig.qualityBonusLimit.toFixed(2)}%</span>
                  </div>
                  <input 
                    type="range"
                    min="0.5" 
                    max="3.5" 
                    step="0.05"
                    value={payConfig.qualityBonusLimit}
                    onChange={(e) => setPayConfig({...payConfig, qualityBonusLimit: Number(e.target.value)})}
                    className="w-full accent-rose-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <span className="text-[9.5px] text-slate-500 block leading-tight">Si el nivel de prendas falladas está abajo, se libera el Premio por Excelencia Técnica.</span>
                </div>

                {/* Box 4: Quality Bonus Pool value */}
                <div className="space-y-1.5 bg-white/5 p-3 rounded-xl border border-white/5">
                  <div className="flex justify-between">
                    <label className="text-slate-400 uppercase tracking-widest text-[9.5px] font-black">Premio Excelencia Técnica</label>
                    <span className="font-bold text-teal-400 font-mono text-xs">S/. {payConfig.qualityBonusValue.toLocaleString()}</span>
                  </div>
                  <input 
                    type="range"
                    min="10" 
                    max="200" 
                    step="10"
                    value={payConfig.qualityBonusValue}
                    onChange={(e) => setPayConfig({...payConfig, qualityBonusValue: Number(e.target.value)})}
                    className="w-full accent-teal-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <span className="text-[9.5px] text-slate-500 block leading-tight">Pozo de Soles fijos extras sumados al pulpo de estampado libre de mermas técnicas.</span>
                </div>

              </div>

              {/* Multipliers for CATEGORY A, B, C, D */}
              <div className="p-4 bg-white/5 rounded-xl border border-white/5 space-y-3.5">
                <span className="text-[10px] text-indigo-400 uppercase font-black tracking-widest block leading-none">⚙️ Parámetros Adicionales: Multiplicación por Categoría del Operario (A, B, C, D)</span>
                
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-bold text-[11px]">
                      <span>Categoría A (Maestro Senior)</span>
                      <span className="text-indigo-400 font-mono font-black">{payConfig.categoryMultipliers.A.toFixed(2)}x</span>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      value={payConfig.categoryMultipliers.A}
                      onChange={(e) => setPayConfig({ ...payConfig, categoryMultipliers: { ...payConfig.categoryMultipliers, A: Number(e.target.value) } })}
                      className="w-full bg-slate-800 border border-slate-700 p-1.5 rounded-lg font-bold font-mono text-center focus:outline-teal-500 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-bold text-[11px]">
                      <span>Categoría B (Maquinista Operador)</span>
                      <span className="text-indigo-400 font-mono font-black">{payConfig.categoryMultipliers.B.toFixed(2)}x</span>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      value={payConfig.categoryMultipliers.B}
                      onChange={(e) => setPayConfig({ ...payConfig, categoryMultipliers: { ...payConfig.categoryMultipliers, B: Number(e.target.value) } })}
                      className="w-full bg-slate-800 border border-slate-700 p-1.5 rounded-lg font-bold font-mono text-center focus:outline-teal-500 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-bold text-[11px]">
                      <span>Categoría C (Junior / Ayudante)</span>
                      <span className="text-indigo-400 font-mono font-black">{payConfig.categoryMultipliers.C.toFixed(2)}x</span>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      value={payConfig.categoryMultipliers.C}
                      onChange={(e) => setPayConfig({ ...payConfig, categoryMultipliers: { ...payConfig.categoryMultipliers, C: Number(e.target.value) } })}
                      className="w-full bg-slate-800 border border-slate-700 p-1.5 rounded-lg font-bold font-mono text-center focus:outline-teal-500 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-bold text-[11px]">
                      <span>Categoría D (Practicante)</span>
                      <span className="text-indigo-400 font-mono font-black">{payConfig.categoryMultipliers.D.toFixed(2)}x</span>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      value={payConfig.categoryMultipliers.D}
                      onChange={(e) => setPayConfig({ ...payConfig, categoryMultipliers: { ...payConfig.categoryMultipliers, D: Number(e.target.value) } })}
                      className="w-full bg-slate-800 border border-slate-700 p-1.5 rounded-lg font-bold font-mono text-center focus:outline-teal-500 text-white"
                    />
                  </div>
                </div>
              </div>

              {/* MULTIPLIERS FOR EFFICIENCY RANGES */}
              <div className="p-4 bg-white/5 rounded-xl border border-white/5 space-y-3.5">
                <span className="text-[10px] text-teal-400 uppercase font-black tracking-widest block leading-none">📊 Rangos de Regla de Eficiencia (Rendimiento del Turno)</span>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  {payConfig.efficiencyRanges.map((range, idx) => (
                    <div key={idx} className="bg-slate-950 p-2.5 rounded-xl border border-slate-850 space-y-1.5 text-[11px]">
                      <span className="text-[9px] text-slate-500 uppercase block font-black">{range.label}</span>
                      <div className="flex justify-between items-center text-slate-300 font-bold font-mono">
                        <span>{range.minEff}% a {range.maxEff}%</span>
                        <span className="text-teal-450 text-teal-400 font-black">{range.multiplier.toFixed(2)}x</span>
                      </div>
                      <input
                        type="number"
                        step="0.05"
                        value={range.multiplier}
                        onChange={(e) => handleRangeMultiplierChange(idx, Number(e.target.value))}
                        className="w-full bg-slate-850 border border-slate-750 p-1 rounded-md text-center font-bold text-white font-mono text-xs focus:outline-teal-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Weight Split switch */}
              <div className="border-t border-slate-800 pt-3.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-3">
                  <input 
                    type="checkbox" 
                    id="weighted-roles-flag-incentives"
                    checked={payConfig.useWeightedRoles}
                    onChange={(e) => setPayConfig({...payConfig, useWeightedRoles: e.target.checked})}
                    className="w-4 h-4 rounded border-slate-800 text-teal-600 bg-slate-800 focus:ring-0 cursor-pointer"
                  />
                  <label htmlFor="weighted-roles-flag-incentives" className="cursor-pointer">
                    <span className="text-xs font-bold text-white block">Distribuir Proporcionalmente Según Responsabilidad del Rol</span>
                    <span className="text-[10px] text-slate-450 leading-tight block">
                      Maquinistas y Supervisores reciben un factor ponderado reflejando su labor técnica. Ayudantes e inspectores reciben según labor estándar.
                    </span>
                  </label>
                </div>
                
                <span className="text-[10.5px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-black block">
                  TRABAJANDO CON SOLES PERUANOS (S/.)
                </span>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Visual Analytics metric cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Metric 1: Total bonuses allocated */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/95 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide block leading-none">Incentivos en Soles Semanales</span>
            <span className="text-2xl font-black text-slate-850 font-display mt-2 block leading-none">
              S/. {totalIncentivesAllocated.toLocaleString()}
            </span>
            <span className="text-[10px] text-emerald-600 font-bold block mt-1.5">
              Acumulado total de taller
            </span>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <DollarSign className="w-5.5 h-5.5" />
          </div>
        </div>

        {/* Metric 2: Champion worker */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/95 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide block leading-none">Operario Destacado</span>
            {bestPerformer ? (
              <>
                <span className="text-xs font-black text-slate-800 truncate block mt-2 max-w-[170px]" title={bestPerformer.person.name}>
                  {bestPerformer.person.name}
                </span>
                <span className="text-[10px] text-indigo-650 font-bold block mt-1 font-mono">
                  Bono: S/. {bestPerformer.totalBonus.toLocaleString()}
                </span>
              </>
            ) : (
              <span className="text-xs font-bold text-slate-400 mt-2 block">Sin datos aún</span>
            )}
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Trophy className="w-5.5 h-5.5" />
          </div>
        </div>

        {/* Metric 3: Best Machine performance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/95 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide block leading-none">Máquina de Mayor Tiraje</span>
            {championMachine ? (
              <>
                <span className="text-xs font-black text-slate-800 truncate block mt-2 max-w-[170px]" title={championMachine.machine.name}>
                  {championMachine.machine.name}
                </span>
                <span className="text-[10px] text-emerald-600 font-bold block mt-1 font-mono">
                  {championMachine.sumQty.toLocaleString()} piezas estampadas
                </span>
              </>
            ) : (
              <span className="text-xs font-bold text-slate-400 mt-2 block">Sin datos</span>
            )}
          </div>
          <div className="p-3 bg-teal-50 text-teal-605 rounded-xl">
            <Award className="w-5.5 h-5.5" />
          </div>
        </div>

        {/* Metric 4: Calculation base model indicator */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/95 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide block leading-none">Modelo de Ponderación</span>
            <span className="text-sm font-black text-slate-850 block mt-2 leading-none">
              {payConfig.useWeightedRoles ? "Jerárquico + Categorías" : "Puro por Categorías"}
            </span>
            <span className="text-[9.5px] text-slate-450 font-medium block mt-1.5">
              Cumple reglas (A, B, C, D)
            </span>
          </div>
          <div className="p-3 bg-slate-50 text-slate-500 rounded-xl">
            <Settings className="w-5.5 h-5.5" />
          </div>
        </div>

      </div>

      {/* PABELLÓN DE CAMPEONES - PODIUM */}
      <div className="bg-white p-5 rounded-2xl border border-slate-205 shadow-3xs space-y-4">
        <div>
          <span className="text-[10px] bg-indigo-50 text-indigo-750 font-black px-2.5 py-0.5 rounded-full select-none inline-block">
            🏆 Gamificación de Planta
          </span>
          <h3 className="text-xs font-black uppercase text-indigo-950 tracking-wider flex items-center gap-1.5 mt-1.5">
            Pabellón de Campeones (Top 3 de la Semana)
          </h3>
          <p className="text-[10.5px] text-slate-455 font-semibold mt-0.5">
            Líderes de producción acumulada e incentivos devengados. Fomente una cultura competitiva saludable en el taller.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Champion 1st Place */}
          {(() => {
            const champion = teamIncentives.find(i => i.totalBonus > 0 && i.person.role !== 'Supervisor');
            if (!champion) {
              return (
                <div className="col-span-3 py-6 text-center text-slate-400 bg-slate-50 border border-dashed border-slate-200 rounded-xl font-bold text-xs">
                  Aún no se registran bonos significativos para el personal operativo en este periodo de tiempo.
                </div>
              );
            }

            // Find other podium operarios
            const otherOperarios = teamIncentives.filter(i => i.totalBonus > 0 && i.person.id !== champion.person.id && i.person.role !== 'Supervisor');
            const pos2 = otherOperarios[0];
            const pos3 = otherOperarios[1];

            return (
              <>
                {/* 1st Place (Gold Center) */}
                <div className="bg-gradient-to-b from-amber-50 to-white border-2 border-amber-300 rounded-2xl p-4 flex flex-col justify-between relative shadow-sm overflow-hidden md:order-2 md:translate-y-[-4px]">
                  <div className="absolute top-2 right-2 flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/20 text-amber-600 font-black text-xs">
                    #1
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow min-w-[40px]" style={{ backgroundColor: champion.person.color }}>
                        {champion.person.avatarSeed}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[9px] uppercase font-black text-amber-700 tracking-wide block">🏆 Campeón de Oro</span>
                        <h4 className="text-xs font-black text-slate-900 truncate">{champion.person.name}</h4>
                        <span className="text-[10px] text-slate-450 font-bold">{champion.roleDisplayName} • Cat. {champion.person.category}</span>
                      </div>
                    </div>
                    {/* Stats */}
                    <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[10px] font-bold border-t border-amber-200/50 pt-3">
                      <div>
                        <span className="text-slate-400 block text-[9px] uppercase leading-none">Prendas</span>
                        <span className="text-slate-800 block mt-1 font-mono">{champion.totalSheetsPrinted.toLocaleString()} pzs</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[9px] uppercase leading-none">Eficacia</span>
                        <span className="text-emerald-600 block mt-1 font-mono">{champion.averageRunEfficiency.toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 bg-amber-600 p-2 rounded-xl text-center text-white text-[11px] font-black shadow-3xs flex items-center justify-center gap-1.5 font-mono">
                    <span>S/. {champion.totalBonus.toLocaleString()}</span>
                  </div>
                </div>

                {/* 2nd Place (Silver Left) */}
                {pos2 ? (
                  <div className="bg-gradient-to-b from-slate-50 to-white border border-slate-300 rounded-2xl p-4 flex flex-col justify-between relative md:order-1">
                    <div className="absolute top-2 right-2 flex items-center justify-center w-7 h-7 rounded-full bg-slate-300/45 text-slate-700 font-black text-[11px]">
                      #2
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow min-w-[36px]" style={{ backgroundColor: pos2.person.color }}>
                          {pos2.person.avatarSeed}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[9px] uppercase font-black text-slate-500 tracking-wide block">🥈 Subcampeón</span>
                          <h4 className="text-xs font-black text-slate-900 truncate">{pos2.person.name}</h4>
                          <span className="text-[10px] text-slate-450 font-bold">{pos2.roleDisplayName} • Cat. {pos2.person.category}</span>
                        </div>
                      </div>
                      {/* Stats */}
                      <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[10px] font-bold border-t border-slate-100 pt-3">
                        <div>
                          <span className="text-slate-400 block text-[9px] uppercase leading-none">Prendas</span>
                          <span className="text-slate-700 block mt-1 font-mono">{pos2.totalSheetsPrinted.toLocaleString()} pzs</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[9px] uppercase leading-none">Eficacia</span>
                          <span className="text-indigo-600 block mt-1 font-mono">{pos2.averageRunEfficiency.toFixed(1)}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 bg-slate-600 p-2 rounded-xl text-center text-white text-[11px] font-black font-mono">
                      <span>S/. {pos2.totalBonus.toLocaleString()}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-4 flex items-center justify-center text-center text-[10.5px] font-bold text-slate-400 md:order-1">
                    No hay un segundo competidor esta semana.
                  </div>
                )}

                {/* 3rd Place (Bronze Right) */}
                {pos3 ? (
                  <div className="bg-gradient-to-b from-orange-50 to-white border border-orange-200 rounded-2xl p-4 flex flex-col justify-between relative md:order-3">
                    <div className="absolute top-2 right-2 flex items-center justify-center w-7 h-7 rounded-full bg-orange-200/35 text-orange-700 font-black text-[11px]">
                      #3
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow  min-w-[36px]" style={{ backgroundColor: pos3.person.color }}>
                          {pos3.person.avatarSeed}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[9px] uppercase font-black text-amber-800 tracking-wide block">🥉 Podio de Bronce</span>
                          <h4 className="text-xs font-black text-slate-900 truncate">{pos3.person.name}</h4>
                          <span className="text-[10px] text-slate-455 font-bold">{pos3.roleDisplayName} • Cat {pos3.person.category}</span>
                        </div>
                      </div>
                      {/* Stats */}
                      <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[10px] font-bold border-t border-orange-100 pt-3">
                        <div>
                          <span className="text-slate-400 block text-[9px] uppercase leading-none">Prendas</span>
                          <span className="text-slate-700 block mt-1 font-mono">{pos3.totalSheetsPrinted.toLocaleString()} pzs</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[9px] uppercase leading-none">Eficacia</span>
                          <span className="text-indigo-600 block mt-1 font-mono">{pos3.averageRunEfficiency.toFixed(1)}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 bg-orange-700 p-2 rounded-xl text-center text-white text-[11px] font-black font-mono">
                      <span>S/. {pos3.totalBonus.toLocaleString()}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-4 flex items-center justify-center text-center text-[10.5px] font-bold text-slate-400 md:order-3">
                    No hay un tercer competidor esta semana.
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      {/* Main chart & breakdown segment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Top Earners Chart (Left) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-3xs lg:col-span-4 space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm font-display">Mayores Incentivos de la Semana</h3>
            <p className="text-[10px] text-slate-450 leading-relaxed font-semibold">Resumen rápido de bonos devengados por operario de mayor producción acumulada.</p>
          </div>

          <div className="h-56 mt-2 text-[10px]">
            {barChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} fontWeight={700} />
                  <YAxis stroke="#94a3b8" fontSize={9} fontWeight={700} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#1e293b", borderRadius: "10px", color: "#fff", fontSize: "11px", border: "none" }}
                    formatter={(value: any) => [`S/. ${value.toLocaleString()}`, 'Bono']}
                    labelFormatter={(label, items) => items[0]?.payload?.full_name || label}
                  />
                  <Bar dataKey="Bono" stroke="#10b981" radius={[4, 4, 0, 0]}>
                    {barChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.Color || '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs font-extrabold text-slate-450 bg-slate-50 rounded-xl">
                Sin bonos registrados esta semana
              </div>
            )}
          </div>

          <div className="p-3 bg-amber-50 rounded-xl flex items-start gap-2 text-[10px] text-slate-700">
            <ThumbsUp className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed font-medium">
              🎯 <strong>Información Económica:</strong> El programador convierte el total de piezas de la OP en metas de Soles interactivos para el equipo. ¡Optimice asignando personal de Categoría A en trabajos de bajo margen de segundos!
            </p>
          </div>
        </div>

        {/* Tabular Personnel Payroll rundown (Right) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-3xs lg:col-span-8 overflow-hidden flex flex-col justify-between">
          
          <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm font-display">Personal del Taller y Liquidación de Bonos</h3>
                <p className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider mt-0.5">Categorizados en: Supervisor, Maquinistas A, B, C, Ayudantes e Inspectores</p>
              </div>

              {/* Search Input */}
              <div className="relative w-full sm:w-48">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input 
                  type="text"
                  placeholder="Buscar operarios o cargos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-[11px] bg-white text-slate-700 border border-slate-205 pl-8 pr-3 py-1.5 focus:bg-white rounded-xl font-bold focus:outline-teal-650"
                />
              </div>
            </div>

            {/* QUICK ROLE BUTTONS FOR BETTER USER EXPERIENCE */}
            <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-200/50">
              {[
                { label: 'Todos', value: 'all' },
                { label: 'Maquinistas', value: 'Maquinista' },
                { label: 'Ayudantes', value: 'Ayudante' },
                { label: 'Inspectores', value: 'Inspector' },
                { label: 'Supervisores', value: 'Supervisor' }
              ].map(tab => {
                const isActive = roleFilter === tab.value;
                const count = tab.value === 'all' 
                  ? teamIncentives.length
                  : teamIncentives.filter(t => t.person.role === tab.value).length;
                
                return (
                  <button
                    key={tab.value}
                    onClick={() => setRoleFilter(tab.value)}
                    className={`px-2.5 py-1 text-[10px] font-extrabold rounded-lg transition-colors border select-none cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-3xs'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-105'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`text-[8.5px] font-black rounded px-1.5 py-0.2 select-none min-w-[12px] text-center ${
                      isActive ? 'bg-indigo-750 text-white' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-150 text-[10px] text-slate-400 font-extrabold tracking-wider uppercase bg-slate-50/20">
                  <th className="py-2.5 px-4">Operario o Cargo</th>
                  <th className="py-2.5 px-4 text-center">Rol en Fórmula</th>
                  <th className="py-2.5 px-4 text-center">Cat</th>
                  <th className="py-2.5 px-4 text-center">Turnos Trabajados</th>
                  <th className="py-2.5 px-4 text-right">Prendas Estampadas</th>
                  <th className="py-2.5 px-4 text-right">Eficacia Promedio</th>
                  <th className="py-2.5 px-4 text-right bg-emerald-50/20 text-emerald-950 font-black">Bono Soles S/.</th>
                  <th className="py-2.5 px-4 text-center">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTeamIncentives.map(({ person, roleDisplayName, totalBonus, totalSheetsPrinted, averageRunEfficiency, loggedShiftCount }) => (
                  <tr key={person.id} className="hover:bg-slate-50/70 transition">
                    
                    <td className="py-3 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <div 
                          className="w-7 h-7 rounded-sm text-white flex items-center justify-center font-black text-[10.5px] font-display"
                          style={{ backgroundColor: person.color }}
                        >
                          {person.avatarSeed}
                        </div>
                        <div>
                          <span className="block font-bold leading-tight">{person.name}</span>
                          <span className="text-[8.5px] text-slate-400 block font-semibold leading-none mt-0.5">Id: {person.id}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center font-extrabold">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold border border-slate-200">
                        {roleDisplayName}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-center font-black font-mono text-xs text-indigo-700">
                      Cat. {person.category}
                    </td>

                    <td className="py-3 px-4 text-center font-bold text-slate-600">
                      {loggedShiftCount} <span className="text-[9.5px] text-slate-400 font-semibold">turnos</span>
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-600">
                      {totalSheetsPrinted.toLocaleString()} pzs
                    </td>

                    <td className="py-3 px-4 text-right">
                      {averageRunEfficiency > 0 ? (
                        <span className={`font-mono font-black ${
                          averageRunEfficiency >= 95 ? 'text-emerald-600' :
                          averageRunEfficiency >= 80 ? 'text-indigo-600' : 'text-rose-600'
                        }`}>
                          {averageRunEfficiency.toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right bg-emerald-55/10 font-mono font-black text-[13px]">
                      <span className={totalBonus > 0 ? 'text-emerald-700' : 'text-slate-405'}>
                        S/. {totalBonus.toLocaleString()}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setSelectedPersonDetail(person)}
                        disabled={totalBonus === 0}
                        className={`p-1.5 border hover:bg-slate-100 rounded-lg transition text-slate-555 flex items-center justify-center mx-auto ${
                          totalBonus === 0 
                            ? 'opacity-30 cursor-not-allowed border-transparent' 
                            : 'cursor-pointer hover:text-slate-900 border-slate-250'
                        }`}
                        title="Ver planilla de liquidación del operario"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>

      </div>

      {/* Operator detailed liquidations popup modal */}
      <AnimatePresence>
        {selectedPersonDetail && (() => {
          const person = selectedPersonDetail;
          const { totalBonus, totalSheetsPrinted, averageRunEfficiency, loggedShiftCount, shiftsLogged } = calculatePersonIncentives(person.id);
          const roleDisplay = getRoleDisplayName(person);

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
              <div className="absolute inset-0" onClick={() => setSelectedPersonDetail(null)} />
              
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-205 z-10 font-sans"
              >
                {/* Printable Invoice Header */}
                <div className="p-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-11 h-11 rounded-lg text-white font-extrabold flex items-center justify-center text-sm shadow-sm shrink-0"
                      style={{ backgroundColor: person.color }}
                    >
                      {person.avatarSeed}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[8.5px] bg-slate-200 text-slate-705 px-1.5 py-0.2 rounded font-black uppercase">AdmiCamtex Taller</span>
                        <span className="text-[8px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-black uppercase">Valitado</span>
                      </div>
                      <h3 className="font-extrabold text-slate-900 text-sm font-display uppercase tracking-wider mt-0.5">{person.name}</h3>
                      <p className="text-[10px] text-slate-450 font-semibold uppercase tracking-wider">
                        {roleDisplay} (Cat. {person.category}) — ID: <span className="font-mono">{person.id}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto shrink-0 select-none">
                    <button
                      onClick={() => window.print()}
                      className="flex-1 sm:flex-initial py-1.5 px-3.5 bg-white hover:bg-slate-55 border border-slate-250 text-slate-700 text-[10.5px] font-black rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-3xs hover:bg-slate-50"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Imprimir Boleta</span>
                    </button>
                    
                    <button
                      onClick={() => setSelectedPersonDetail(null)}
                      className="p-1.5 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-705 border border-slate-202 rounded-xl cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* BOLETA ELECTRÓNICA STAMP AND BARCODE LOOKS */}
                <div className="px-5 py-3.5 bg-slate-50/50 border-b border-slate-150 flex flex-col sm:flex-row justify-between gap-3 text-[10px] text-slate-450 font-bold select-none">
                  <div>
                    <span className="block text-slate-400 text-[8px] uppercase font-black">Documento Oficial de Liquidación</span>
                    <span className="text-slate-800 font-extrabold font-mono text-[10.5px]">BOLETA # {shasum(person.id + person.name)}</span>
                  </div>
                  {/* Mock Barcode Indicator */}
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <div className="flex gap-0.2 h-5 items-stretch bg-slate-900 px-1.5 py-0.5 rounded-sm overflow-hidden opacity-80">
                      <div className="w-[1.2px] bg-white h-full" />
                      <div className="w-[1.8px] bg-white h-full" />
                      <div className="w-[0.6px] bg-white h-full" />
                      <div className="w-[2.4px] bg-white h-full" />
                      <div className="w-[1.2px] bg-white h-full" />
                      <div className="w-[1.8px] bg-white h-full" />
                      <div className="w-[0.6px] bg-white h-full" />
                      <div className="w-[1.2px] bg-white h-full" />
                    </div>
                    <span className="text-[7.5px] text-slate-400 font-mono tracking-wider">{person.id.toUpperCase()}-STUB</span>
                  </div>
                </div>

                {/* Liquidation invoice summaries metrics */}
                <div className="p-5 bg-gradient-to-r from-emerald-500/5 to-indigo-500/5 border-b border-slate-150 grid grid-cols-3 gap-3 text-center text-xs font-bold">
                  <div className="p-3.5 bg-white border border-slate-150 rounded-2xl shadow-3xs flex flex-col justify-center">
                    <span className="text-[8.5px] text-slate-400 block uppercase font-extrabold tracking-wider leading-none">Bono Neto S/.</span>
                    <span className="text-lg font-black text-emerald-600 block mt-2 leading-none font-mono">S/. {totalBonus.toLocaleString()}</span>
                    <span className="text-[7.5px] text-emerald-600/80 font-bold block mt-1.5 uppercase tracking-wide">Fondo variable</span>
                  </div>
                  <div className="p-3.5 bg-white border border-slate-150 rounded-2xl shadow-3xs flex flex-col justify-center">
                    <span className="text-[8.5px] text-slate-400 block uppercase font-extrabold tracking-wider leading-none">Prendas Reales</span>
                    <span className="text-lg font-black text-slate-700 block mt-2 leading-none font-mono">{totalSheetsPrinted.toLocaleString()}</span>
                    <span className="text-[7.5px] text-slate-400 font-bold block mt-1.5 uppercase tracking-wide">Piezas físicas</span>
                  </div>
                  <div className="p-3.5 bg-white border border-slate-150 rounded-2xl shadow-3xs flex flex-col justify-center">
                    <span className="text-[8.5px] text-slate-400 block uppercase font-extrabold tracking-wider leading-none">Eficacia Promedio</span>
                    <span className="text-lg font-black text-indigo-650 block mt-2 leading-none font-mono">{averageRunEfficiency.toFixed(1)}%</span>
                    <span className="text-[7.5px] text-indigo-600/80 font-bold block mt-1.5 uppercase tracking-wide">Rendimiento</span>
                  </div>
                </div>

                {/* Shift breakdown table lists */}
                <div className="p-5 space-y-3 font-semibold">
                  <span className="text-[10px] text-slate-405 font-black uppercase tracking-widest block leading-none">Desglose e Historial de Turnos Computados:</span>
                  
                  <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1 text-slate-700">
                    {shiftsLogged.map((sh, idx) => (
                      <div 
                        key={idx}
                        className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-202 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs transition"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800 flex-wrap">
                            <span className="font-sans font-black font-mono text-[11px]">{sh.date}</span>
                            <span className={`px-1.5 py-0.2 text-[8.5px] rounded-lg font-extrabold ${
                              sh.shiftType === 'Diurno' ? 'bg-amber-100 text-amber-805 text-amber-800' : 'bg-indigo-900 text-white'
                            }`}>
                              {sh.shiftType}
                            </span>
                            <span className="bg-slate-200 text-slate-700 text-[8.5px] px-1.5 py-0.2 rounded font-mono font-bold border border-slate-300">
                              OP: {sh.opNumber}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-450 font-bold block">
                            Asignado en <strong className="text-slate-600">{sh.machineName}</strong> — Cuadrilla de {sh.teamSize} op.
                          </span>
                        </div>

                        {/* Middle production run facts */}
                        <div className="flex items-center gap-4 text-[10px] text-slate-455 font-bold shrink-0">
                          <div className="text-center">
                            <span className="text-slate-400 block uppercase tracking-wider text-[7.5px] font-black leading-none mb-1">Carga</span>
                            <span className="text-slate-850 font-extrabold font-mono text-[10.5px]">{sh.actualQty}</span>
                          </div>
                          <div className="text-center border-l border-slate-200 pl-3.5">
                            <span className="text-slate-400 block uppercase tracking-wider text-[7.5px] font-black leading-none mb-1">Rendimiento</span>
                            <span className={`font-black font-mono text-[10.5px] ${sh.efficiency >= 95 ? 'text-emerald-600' : 'text-slate-650'}`}>{sh.efficiency.toFixed(1)}%</span>
                          </div>
                          <div className="text-center border-l border-slate-200 pl-3.5">
                            <span className="text-slate-400 block uppercase tracking-wider text-[7.5px] font-black leading-none mb-1">Calidad</span>
                            <span className={`font-black text-[9.5px] px-1.5 rounded ${sh.wonQualityBonus ? 'bg-emerald-50 text-emerald-700 border border-emerald-250/50' : 'bg-slate-100 text-slate-500'}`}>
                              {sh.wonQualityBonus ? 'Bono Q' : `${sh.defectRate.toFixed(1)}%`}
                            </span>
                          </div>
                        </div>

                        {/* Earned share amount */}
                        <div className="text-right sm:w-28 flex-shrink-0 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-4">
                          <span className="font-mono font-black text-[12.5px] text-emerald-600 block">S/. {sh.earnedShare.toLocaleString()}</span>
                          <span className="text-[8.5px] text-slate-400 uppercase tracking-widest font-black block">Neto Parcial</span>
                        </div>

                      </div>
                    ))}
                  </div>

                </div>

                {/* Footer disclaimer */}
                <div className="p-4 border-t border-slate-150 flex justify-between items-center bg-slate-50 text-[9px] text-slate-400 font-extrabold tracking-wider uppercase font-mono select-none">
                  <span>AdmiCamtex Estampado • Sistema de Planillas</span>
                  <span>Código: {shasum(person.id + person.name)}</span>
                </div>

              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

    </div>
  );
}

function shasum(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return 'BONO-' + Math.abs(hash).toString(16).slice(0, 6).toUpperCase();
}
