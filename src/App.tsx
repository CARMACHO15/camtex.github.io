import React, { useState, useEffect } from 'react';
import { Person, Shift, ShiftType, Machine, ProductionRow, OrderOfProduction } from './types';
import { 
  INITIAL_PEOPLE, 
  generateInitialShifts, 
  getWeekDates, 
  MACHINES 
} from './data/initialData';
import ScheduleTab from './components/ScheduleTab';
import StaffTab from './components/StaffTab';
import ProductionTab from './components/ProductionTab';
import IncentivesTab from './components/IncentivesTab';
import { generateInitialProduction, INITIAL_OPS } from './data/initialProduction';
import { 
  Briefcase, 
  Users, 
  Calendar, 
  BarChart2, 
  HelpCircle, 
  Sliders, 
  Settings, 
  Printer, 
  Clock, 
  X,
  FileCheck,
  CheckCircle,
  AlertCircle,
  FileSpreadsheet,
  Calculator,
  Lock,
  User,
  Eye,
  EyeOff,
  LogIn,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const STORAGE_PEOPLE_KEY = 'turnoflow_people_serigrafia';
const STORAGE_SHIFTS_KEY = 'turnoflow_shifts_serigrafia';
const STORAGE_ANCHOR_DATE = 'turnoflow_anchor_date_serigrafia';
const STORAGE_PRODUCTION_KEY = 'turnoflow_production_serigrafia_v2_2';

const TextilesCamonesLogo = ({ className = "w-16 h-16" }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="2.5" strokeDasharray="3 3" className="text-emerald-500/40" />
    <path d="M30 40C30 30 45 22 50 22C55 22 70 30 70 40C70 55 50 78 50 78C50 78 30 55 30 40Z" fill="url(#weaverGradient)" opacity="0.95" />
    <path d="M40 45C40 38 46 32 50 32C54 32 60 38 60 45C60 55 50 70 50 70C50 70 40 55 40 45Z" fill="white" opacity="0.3" style={{ mixBlendMode: 'overlay' }} />
    <path d="M20 50H80" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    <path d="M50 20V80" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    <path d="M35 32C42 38 58 38 65 32" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M35 68C42 62 58 62 65 68" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="50" cy="50" r="5" fill="#FBBF24" stroke="white" strokeWidth="2.5" />
    <defs>
      <linearGradient id="weaverGradient" x1="50" y1="22" x2="50" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0D9488" />
        <stop offset="100%" stopColor="#0F766E" />
      </linearGradient>
    </defs>
  </svg>
);

const MASTER_USERS: Record<string, { role: string; pass: string }> = {
  'admin': { role: 'Administrador General', pass: 'CamtexAdmin#2026' },
  'supervisor': { role: 'Supervisor de Producción', pass: 'CamtexSuper#2026' },
  'planificador': { role: 'Planificador de Planta', pass: 'CamtexPlan#2026' }
};

export default function App() {
  // Authentication states
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('camtex_session_active') === 'true';
  });
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const username = loginUser.trim().toLowerCase();
    const matched = MASTER_USERS[username];
    
    if (matched && matched.pass === loginPass) {
      setIsLoggedIn(true);
      localStorage.setItem('camtex_session_active', 'true');
      showNotification(`¡Sesión iniciada correctamente! Bienvenido, ${matched.role}.`);
      setLoginError(null);
    } else {
      setLoginError('Usuario o contraseña incorrectos. Inténtelo de nuevo.');
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.setItem('camtex_session_active', 'false');
    showNotification('Ha cerrado sesión.');
  };

  // Navigation tab switcher state: Programación (schedule), Producción (production), Incentivos (incentives)
  const [activeTab, setActiveTab] = useState<'schedule' | 'production' | 'incentives'>('schedule');
  const [scheduleSubTab, setScheduleSubTab] = useState<'calendar' | 'staff'>('calendar');
  
  // Weekly anchor date range state
  const [anchorDateStr, setAnchorDateStr] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_ANCHOR_DATE);
    return saved || '2026-05-19';
  });

  // Load the 7 week dates
  const [weekDates, setWeekDatesList] = useState<string[]>([]);

  useEffect(() => {
    setWeekDatesList(getWeekDates(anchorDateStr));
    localStorage.setItem(STORAGE_ANCHOR_DATE, anchorDateStr);
  }, [anchorDateStr]);

  // Personnel Crew & Shift Assignments State
  const [people, setPeople] = useState<Person[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [productionData, setProductionData] = useState<ProductionRow[]>([]);
  const [ops, setOps] = useState<OrderOfProduction[]>([]);
  const [showConfigHelp, setShowConfigHelp] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Load initial local data
  useEffect(() => {
    const savedPeople = localStorage.getItem(STORAGE_PEOPLE_KEY);
    const savedShifts = localStorage.getItem(STORAGE_SHIFTS_KEY);

    let initialPeopleList = INITIAL_PEOPLE;
    if (savedPeople) {
      try {
        initialPeopleList = JSON.parse(savedPeople);
      } catch (err) {
        console.error('Error parsing stored people', err);
      }
    }
    setPeople(initialPeopleList);

    let initialShiftsList: Shift[] = [];
    if (savedShifts) {
      try {
        initialShiftsList = JSON.parse(savedShifts);
      } catch (err) {
        console.error('Error parsing stored shifts', err);
      }
    } else {
      const baseWeekDates = getWeekDates(anchorDateStr);
      initialShiftsList = generateInitialShifts(baseWeekDates);
    }
    setShifts(initialShiftsList);

    const savedProd = localStorage.getItem(STORAGE_PRODUCTION_KEY);
    if (savedProd) {
      try {
        setProductionData(JSON.parse(savedProd));
      } catch (e) {
        console.error('Error parsing production data', e);
      }
    } else {
      const initialProd = generateInitialProduction(initialShiftsList);
      setProductionData(initialProd);
      localStorage.setItem(STORAGE_PRODUCTION_KEY, JSON.stringify(initialProd));
    }

    const savedOps = localStorage.getItem('turnoflow_ops_serigrafia');
    if (savedOps) {
      try {
        setOps(JSON.parse(savedOps));
      } catch (e) {
        console.error('Error parsing ops', e);
      }
    } else {
      setOps(INITIAL_OPS);
      localStorage.setItem('turnoflow_ops_serigrafia', JSON.stringify(INITIAL_OPS));
    }
  }, [anchorDateStr]);

  // Persists states in localStorage helper
  const triggerSaveShiftsState = (updated: Shift[]) => {
    setShifts(updated);
    localStorage.setItem(STORAGE_SHIFTS_KEY, JSON.stringify(updated));
    showNotification('¡Asignación del taller guardada!');

    // Auto-update sample production logs to match updated shifts if using live sample data
    const freshProdState = generateInitialProduction(updated);
    setProductionData(freshProdState);
    localStorage.setItem(STORAGE_PRODUCTION_KEY, JSON.stringify(freshProdState));
  };

  const triggerSavePeopleState = (updated: Person[]) => {
    setPeople(updated);
    localStorage.setItem(STORAGE_PEOPLE_KEY, JSON.stringify(updated));
  };

  const handleUpdateProductionData = (updatedProd: ProductionRow[]) => {
    setProductionData(updatedProd);
    localStorage.setItem(STORAGE_PRODUCTION_KEY, JSON.stringify(updatedProd));
  };

  const handleUpdateOps = (updatedOps: OrderOfProduction[]) => {
    setOps(updatedOps);
    localStorage.setItem('turnoflow_ops_serigrafia', JSON.stringify(updatedOps));
  };

  const handleRestoreSampleProduction = () => {
    const sample = generateInitialProduction(shifts);
    setProductionData(sample);
    localStorage.setItem(STORAGE_PRODUCTION_KEY, JSON.stringify(sample));
    showNotification('Datos de simulación de producción restaurados.');
  };

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Crew manipulation methods (Add, Update, Delete)
  const handleAddPerson = (newPerson: Person) => {
    const updated = [...people, newPerson];
    triggerSavePeopleState(updated);
    showNotification(`¡${newPerson.name} ha sido registrado/a exitosamente!`);
  };

  const handleUpdatePerson = (updatedPerson: Person) => {
    const updated = people.map((p) => (p.id === updatedPerson.id ? updatedPerson : p));
    triggerSavePeopleState(updated);
    showNotification(`¡Ficha de ${updatedPerson.name} actualizada!`);
  };

  const handleDeletePerson = (id: string) => {
    // 1. Remove person from personnel state
    const updatedPeople = people.filter((p) => p.id !== id);
    triggerSavePeopleState(updatedPeople);

    // 2. Clear out this person's ID from any scheduled shifts in the entire database
    const updatedShifts = shifts.map((s) => {
      const updatedMachines = { ...s.machines };
      Object.keys(updatedMachines).forEach((machId) => {
        updatedMachines[machId] = updatedMachines[machId].filter((assignedId) => assignedId !== id);
      });
      return {
        ...s,
        machines: updatedMachines
      };
    });
    triggerSaveShiftsState(updatedShifts);
    showNotification('Integrante eliminado y removido de sus turnos asignados.');
  };

  // Week navigation offsets
  const navigateWeekOffset = (offset: number) => {
    const d = new Date(anchorDateStr + 'T12:00:00');
    d.setDate(d.getDate() + offset * 7);
    const nextAnchorStr = d.toISOString().split('T')[0];
    
    // Check if we need to generate initial mock shifts for this newly focused week to save empty feeling
    const futureShifts = generateInitialShifts(getWeekDates(nextAnchorStr));
    
    // Merge existing shifts with newly created weeks if not loaded before
    const mergedShifts = [...shifts];
    futureShifts.forEach((newS) => {
      if (!mergedShifts.some((existingS) => existingS.id === newS.id)) {
        mergedShifts.push(newS);
      }
    });

    setShifts(mergedShifts);
    localStorage.setItem(STORAGE_SHIFTS_KEY, JSON.stringify(mergedShifts));
    
    setAnchorDateStr(nextAnchorStr);
    showNotification('Navegando a semana seleccionada.');
  };

  const resetToTodayWeek = () => {
    setAnchorDateStr('2026-05-19');
    showNotification('Te encuentras en la semana principal.');
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 relative overflow-hidden font-sans">
        {/* Ambient grids and decoration background circles */}
        <div className="absolute top-0 left-0 w-full h-full bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-35" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-teal-500/15 rounded-full blur-3xl pointer-events-none animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Outer card container */}
        <div className="w-full max-w-md bg-slate-950/80 border border-slate-805/40 backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden relative z-10 p-6 space-y-6">
          
          {/* Logo Head */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center p-3 bg-teal-950/40 border border-teal-500/20 rounded-2xl shadow-inner mb-2 animate-bounce">
              <TextilesCamonesLogo className="w-16 h-16 text-emerald-450" />
            </div>
            <h2 className="text-xl font-black uppercase text-teal-340 tracking-wider">
              Textiles Camones
            </h2>
            <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest leading-none">
              Control de Turnos y Producción
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            
            {loginError && (
              <motion.div 
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold rounded-xl flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{loginError}</span>
              </motion.div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">
                Nombre de Usuario
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Ej. camtex"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700 text-white rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-teal-400 transition"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">
                Contraseña
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="••••••••"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700 text-white rounded-xl py-2.5 pl-10 pr-10 text-xs font-semibold focus:outline-none focus:border-teal-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-white transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-black uppercase tracking-wider py-3 rounded-xl shadow-lg shadow-teal-500/10 cursor-pointer active:scale-95 transition duration-150"
            >
              <LogIn className="w-4 h-4 text-amber-300 stroke-[2.5]" />
              <span>Ingresar al Sistema</span>
            </button>

          </form>

          {/* Security note footer */}
          <div className="pt-4 border-t border-slate-900 text-center space-y-1">
            <span className="text-[10px] text-slate-500 font-semibold block leading-relaxed uppercase tracking-wider">
              Acceso Restringido a Personal Autorizado
            </span>
            <div className="text-[9px] text-slate-600 font-semibold">
              AdmiCamtex © 2026 Textiles Camones S.A.
            </div>
          </div>

        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased font-sans">
      
      {/* Visual top notification helper popup */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-slate-900 border border-slate-850 text-white px-4 py-2.5 rounded-xl shadow-2xl text-xs font-semibold"
          >
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main header banner */}
      <header className="relative bg-teal-900 text-white px-6 py-6 pb-24 overflow-hidden shadow-md">
        {/* Abstract design elements */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full -translate-x-1/3 -translate-y-1/3 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 left-10 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.55">
              <Printer className="w-6 h-6 text-emerald-400 stroke-[2.5]" />
              <span className="text-[10px] bg-emerald-500/20 text-emerald-350 border border-emerald-500/30 px-2 py-0.5 rounded-full font-black uppercase tracking-widest font-display animate-pulse">
                Gestión de Producción - Aplicaciones
              </span>
            </div>
            <h1 className="text-3.5xl font-black font-display tracking-tight leading-none text-white">
              AdmiCamtex <span className="text-emerald-400 font-normal">- Estampado</span>
            </h1>
            <p className="text-xs text-teal-150 font-medium max-w-xl mt-1.5 leading-relaxed">
              Planificación industrial para la gestión de producción y estampado automático, optimizando la capacidad, turnos Diurnos/Nocturnos de lunes a domingo y previniendo la fatiga laboral.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowConfigHelp(true)}
              className="flex items-center gap-1.5 bg-white/10 hover:bg-white/15 text-white text-xs font-bold py-2 px-3.5 rounded-xl border border-white/10 transition cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-emerald-400" />
              <span>Instrucciones de Uso</span>
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 bg-rose-500/10 hover:bg-rose-505/20 text-rose-200 text-xs font-bold py-2 px-3.5 rounded-xl border border-rose-500/20 transition cursor-pointer"
              title="Cerrar la sesión de Textiles Camones"
            >
              <LogOut className="w-4 h-4 text-rose-400" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </header>

      {/* Central Content body wrapped in negative margin over hang panels */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 -mt-16 pb-20 relative z-10 space-y-6">
        
        {/* Navigation Tabs bar */}
        <div className="bg-white p-2 rounded-2xl shadow-md border border-slate-100 flex flex-col sm:flex-row gap-1">
          
          {/* Tab 1: Programación */}
          <button
            onClick={() => setActiveTab('schedule')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs transition duration-200 cursor-pointer ${
              activeTab === 'schedule' 
                ? 'bg-slate-900 text-white shadow-xs' 
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Calendar className="w-4 h-4 stroke-[2.5] text-teal-400" />
            <span>1. Programación de Planta</span>
          </button>

          {/* Tab 2: Producción */}
          <button
            onClick={() => {
              setActiveTab('production');
              // Automatically reset checklist subtab to calendar if navigating away
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs transition duration-200 cursor-pointer ${
              activeTab === 'production' 
                ? 'bg-slate-900 text-white shadow-xs' 
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 stroke-[2.5] text-emerald-400" />
            <span>2. Producción y Eficiencia</span>
          </button>

          {/* Tab 3: Incentivos */}
          <button
            onClick={() => setActiveTab('incentives')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs transition duration-200 cursor-pointer ${
              activeTab === 'incentives' 
                ? 'bg-slate-900 text-white shadow-xs' 
                : 'text-slate-655 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Calculator className="w-4 h-4 stroke-[2.5] text-amber-400" />
            <span>3. Incentivos sobre Producción</span>
          </button>

        </div>

        {/* Selected Tab content layout container */}
        <div className="transition-all duration-300">
          {activeTab === 'schedule' && (
            <div className="space-y-4">
              {/* Secondary navigation pill switch to toggle between Shifts Calendar and Roster */}
              <div className="bg-slate-200/60 p-1 rounded-xl w-full sm:w-fit flex gap-1 border border-slate-200">
                <button
                  onClick={() => setScheduleSubTab('calendar')}
                  className={`py-1.5 px-4 rounded-lg font-bold text-xs transition cursor-pointer ${
                    scheduleSubTab === 'calendar'
                      ? 'bg-white text-indigo-900 shadow-xs border border-slate-205/50'
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  🗓️ Calendario de Turnos y Máquinas
                </button>
                <button
                  onClick={() => setScheduleSubTab('staff')}
                  className={`py-1.5 px-4 rounded-lg font-bold text-xs transition cursor-pointer ${
                    scheduleSubTab === 'staff'
                      ? 'bg-white text-indigo-900 shadow-xs border border-slate-205/50'
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  👥 Plantilla de Operarios ({people.length})
                </button>
              </div>

              {scheduleSubTab === 'calendar' ? (
                <ScheduleTab
                  people={people}
                  shifts={shifts}
                  dates={weekDates}
                  onChangeSemana={navigateWeekOffset}
                  onResetSemana={resetToTodayWeek}
                  onSaveShifts={triggerSaveShiftsState}
                  anchorDateStr={anchorDateStr}
                  onSetAnchorDate={setAnchorDateStr}
                />
              ) : (
                <StaffTab
                  people={people}
                  shifts={shifts}
                  dates={weekDates}
                  onAddPerson={handleAddPerson}
                  onUpdatePerson={handleUpdatePerson}
                  onDeletePerson={handleDeletePerson}
                />
              )}
            </div>
          )}

          {activeTab === 'production' && (
            <ProductionTab
              productionData={productionData}
              dates={weekDates}
              onUpdateProductionData={handleUpdateProductionData}
              onRestoreSampleData={handleRestoreSampleProduction}
              ops={ops}
              onUpdateOps={handleUpdateOps}
            />
          )}

          {activeTab === 'incentives' && (
            <IncentivesTab
              people={people}
              shifts={shifts}
              productionData={productionData}
              dates={weekDates}
              ops={ops}
            />
          )}
        </div>

      </main>

      {/* Manual de Operación / Instructions Popup Modal */}
      <AnimatePresence>
        {showConfigHelp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setShowConfigHelp(false)} />
            
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-150 z-10"
            >
              {/* Modal header */}
              <div className="p-5 border-b border-slate-155 bg-indigo-900 text-white flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Printer className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-extrabold text-sm font-display uppercase tracking-wide">
                    Manual de Operación de Turnos
                  </h3>
                </div>
                <button
                  onClick={() => setShowConfigHelp(false)}
                  className="p-1 hover:bg-white/10 text-white/80 border border-white/20 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Instructions text body */}
              <div className="p-5 text-xs text-slate-600 space-y-4 max-h-[400px] overflow-y-auto">
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-teal-900 font-medium leading-relaxed">
                  📢 <strong>Bienvenido al organizador de planta:</strong> AdmiCamtex le permite gestionar el equipo humano de operarios asignados a cada uno de sus 4 pulpos automáticos en 2 jornadas distintas (Diurna y Nocturna) cubriendo toda la semana.
                </div>

                <div className="space-y-2">
                  <span className="font-bold text-slate-755 block">💡 Pasos para organizar el taller:</span>
                  <ol className="list-decimal pl-5 space-y-1.5 font-medium leading-relaxed">
                    <li>
                      <strong>Cargue su plantilla de operarios:</strong> Vaya a la pestaña "Plantilla de Operarios" para dar de alta a sus maquinistas, coloristas y ayudantes. Indique su color identificador y si están activos o ausentes (por vacaciones o licencia).
                    </li>
                    <li>
                      <strong>Asigne personas a pulpos:</strong> En el "Calendario de Máquinas", elija el día de la semana que desee. Verá las 4 máquinas. En cada máquina haga clic en <em>"Asignar Operario"</em> para integrarlo en el turno Diurno o Nocturno.
                    </li>
                    <li>
                      <strong>Respete los límites técnicos:</strong> Cada pulpo puede albergar hasta un máximo de <strong>4 personas</strong> asignadas. El programa validará automáticamente que no doble turnos a un mismo operario en dos máquinas al mismo tiempo.
                    </li>
                    <li>
                      <strong>Use el balanceador inteligente:</strong> ¿Tiene prisa? Presione <em>"Asignación Inteligente"</em>. El sistema auto-completará los puestos vacantes asignando operarios disponibles con la menor carga de horas acumuladas para balancear la fatiga del personal.
                    </li>
                    <li>
                      <strong>Mida la eficiencia del taller:</strong> En la pestaña "Estadísticas" revise el porcentaje de ocupación semanal por máquina y verifique si algún integrante está sufriendo sobrecarga (&gt;5 turnos semanales).
                    </li>
                  </ol>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700 text-[10px] uppercase mb-1">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Regulación de Planta Textil</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-normal">
                    Evitar que los ayudantes de carga y descarga trabajen jornadas consecutivas asegura una excelente velocidad de estampación y previene fallos de registro o mermas de telas dañadas en los hornos de secado.
                  </p>
                </div>
              </div>

              {/* Close footer */}
              <div className="p-4 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setShowConfigHelp(false)}
                  className="py-2 px-5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Entendido, Comenzar
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
