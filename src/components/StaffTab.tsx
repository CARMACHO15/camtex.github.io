import React, { useState } from 'react';
import { Person, RoleCategory, Shift } from '../types';
import { ROLE_OPTIONS, COLORS, MACHINES } from '../data/initialData';
import { 
  Users, 
  Plus, 
  Trash2, 
  Edit3, 
  UserPlus, 
  Search, 
  Filter, 
  Mail, 
  Phone, 
  Check, 
  X, 
  FileCheck,
  CalendarDays,
  Activity,
  Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface StaffTabProps {
  people: Person[];
  shifts: Shift[];
  dates: string[];
  onAddPerson: (newPerson: Person) => void;
  onUpdatePerson: (updatedPerson: Person) => void;
  onDeletePerson: (id: string) => void;
}

export default function StaffTab({
  people,
  shifts,
  dates,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson
}: StaffTabProps) {
  // Query controls
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Date controls for computed shift logs
  const [startDateFilter, setStartDateFilter] = useState<string>(dates[0] || '2026-05-18');
  const [endDateFilter, setEndDateFilter] = useState<string>(dates[dates.length - 1] || '2026-05-24');

  // Form togglers
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);

  // Form states matching types.ts
  const [formName, setFormName] = useState('');
  const [formRole, setFormRole] = useState<RoleCategory>('Maquinista');
  const [formCategory, setFormCategory] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formColor, setFormColor] = useState(COLORS[0]);
  const [formActive, setFormActive] = useState(true);

  // Compute shifts assigned to this person in SELECTED DATE RANGE (across all machines)
  const countShiftsInWeek = (personId: string) => {
    return shifts
      .filter((s) => s.date >= startDateFilter && s.date <= endDateFilter)
      .filter((s) => {
        return Object.values(s.machines).some((pIds) => pIds.includes(personId));
      }).length;
  };

  const handleOpenAddForm = () => {
    setEditingPersonId(null);
    setFormName('');
    setFormRole('Maquinista');
    setFormCategory('A');
    setFormEmail('');
    setFormPhone('');
    // Color suggestion code
    const randomColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    setFormColor(randomColor);
    setFormActive(true);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (person: Person) => {
    setEditingPersonId(person.id);
    setFormName(person.name);
    setFormRole(person.role);
    setFormCategory(person.category || 'A');
    setFormEmail(person.email || '');
    setFormPhone(person.phone || '');
    setFormColor(person.color);
    setFormActive(person.active);
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formName.trim()) {
      alert('Por favor, ingrese el nombre del operario.');
      return;
    }

    const initials = formName
      .split(' ')
      .filter(n => n.length > 0)
      .map(n => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'OP';

    if (editingPersonId) {
      const updated: Person = {
        id: editingPersonId,
        name: formName,
        role: formRole,
        category: formCategory,
        email: formEmail || undefined,
        phone: formPhone || undefined,
        color: formColor,
        active: formActive,
        avatarSeed: initials
      };
      onUpdatePerson(updated);
    } else {
      const newId = `p-${Date.now()}`;
      const newPerson: Person = {
        id: newId,
        name: formName,
        role: formRole,
        category: formCategory,
        email: formEmail || undefined,
        phone: formPhone || undefined,
        color: formColor,
        active: formActive,
        avatarSeed: initials
      };
      onAddPerson(newPerson);
    }
    
    setIsFormOpen(false);
  };

  const handleDelete = (personId: string, name: string) => {
    const totalAssignedCount = shifts.filter(s => {
      return Object.values(s.machines).some(ids => ids.includes(personId));
    }).length;

    let confirmMsg = `¿Está seguro de que desea eliminar a ${name} del listado?`;
    if (totalAssignedCount > 0) {
      confirmMsg += `\n\n⚠️ ATENCIÓN: Este operario tiene ${totalAssignedCount} asignaciones activas de maquinaría en la planificación general. Se retirará de esos puestos automáticamente.`;
    }

    if (confirm(confirmMsg)) {
      onDeletePerson(personId);
    }
  };

  // Run screen filters
  const filteredPeople = people.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (p.email && p.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
                          p.role.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesRole = selectedRoleFilter === 'all' || p.role === selectedRoleFilter;
    
    const matchesStatus = statusFilter === 'all' || 
                          (statusFilter === 'active' && p.active) || 
                          (statusFilter === 'inactive' && !p.active);

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6">
      
      {/* Search and control banner bar */}
      <div className="bg-white p-4 rounded-2xl shadow-3xs border border-slate-200/80 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        
        {/* Input filters group */}
        <div className="flex flex-1 flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              placeholder="Buscar por operario, cargo, correo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs p-3.5 pl-9 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:outline-none"
              id="input-search-crew"
            />
          </div>

          <div className="relative">
            <select
              value={selectedRoleFilter}
              onChange={(e) => setSelectedRoleFilter(e.target.value)}
              className="text-xs p-3.5 border border-slate-200 rounded-xl focus:ring-2 bg-white pr-8 font-semibold text-slate-705 cursor-pointer"
              id="filter-crew-role"
            >
              <option value="all">Ver Todos los Puestos</option>
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>

          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="text-xs p-3.5 border border-slate-200 rounded-xl focus:ring-2 bg-white pr-8 font-semibold text-slate-705 cursor-pointer"
              id="filter-crew-status"
            >
              <option value="all">Todos los Estados</option>
              <option value="active">Activo (En planta)</option>
              <option value="inactive">Inactivo (Ausente/Licencia)</option>
            </select>
          </div>
        </div>

        {/* Action registrar operario */}
        <button
          onClick={handleOpenAddForm}
          className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-750 text-white font-bold py-2.5 px-4.5 rounded-xl shadow-xs text-xs transition duration-200 cursor-pointer"
          id="btn-register-crew"
        >
          <UserPlus className="w-4 h-4" />
          <span>Registrar Operario/a</span>
        </button>
      </div>

      {/* Date Filter group for Counting shifts logged */}
      <div className="bg-slate-50 border border-slate-200/85 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-705">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4.5 h-4.5 text-indigo-505 text-indigo-600" />
          <div>
            <span className="block font-black text-slate-800 uppercase tracking-widest text-[9px]">Rango de Cómputo para Turnos Trabajados</span>
            <span className="text-[10px] text-slate-400 font-medium">Filtra el conteo de turnos asignados a cada operario debajo</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[9px] font-extrabold">Desde:</span>
            <input
              type="date"
              value={startDateFilter}
              onChange={(e) => setStartDateFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg p-1.5 focus:ring-2 focus:ring-indigo-100 font-mono text-xs text-slate-700 font-bold"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[9px] font-extrabold">Hasta:</span>
            <input
              type="date"
              value={endDateFilter}
              onChange={(e) => setEndDateFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg p-1.5 focus:ring-2 focus:ring-indigo-100 font-mono text-xs text-slate-700 font-bold"
            />
          </div>
          <button
            onClick={() => {
              setStartDateFilter(dates[0] || '2026-05-18');
              setEndDateFilter(dates[dates.length - 1] || '2026-05-24');
            }}
            className="text-[10px] bg-indigo-50 hover:bg-indigo-100 hover:bg-indigo-100 px-3 py-2 rounded-xl text-indigo-850 text-indigo-600 font-extrabold transition cursor-pointer"
          >
            Reestablecer Semana
          </button>
        </div>
      </div>

      {/* Staff directory cards grid list */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredPeople.map((person) => {
          const shiftCount = countShiftsInWeek(person.id);
          return (
            <motion.div
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              key={person.id}
              className={`bg-white rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                person.active 
                  ? 'border-slate-200 shadow-3xs hover:shadow-md' 
                  : 'border-slate-200 bg-slate-50/70 opacity-75'
              }`}
              id={`person-card-${person.id}`}
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2.5">
                    <div 
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-extrabold text-xs shadow-inner uppercase font-display"
                      style={{ backgroundColor: person.color }}
                    >
                      {person.avatarSeed}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-800 line-clamp-1 font-display">
                        {person.name}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-extrabold block">
                        {person.role} — Cat. {person.category || 'A'}
                      </span>
                    </div>
                  </div>

                  {/* Status Indicator Badge */}
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                    person.active 
                      ? 'bg-emerald-100 text-emerald-800' 
                      : 'bg-rose-105 text-rose-800'
                  }`}>
                    {person.active ? 'Activo' : 'Licencia'}
                  </span>
                </div>

                {/* Contact coordinates */}
                <div className="space-y-1 py-2 border-t border-slate-100 text-[10px] text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span className="truncate">{person.email || 'Sin correo registrado'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{person.phone || 'Sin télefono registrado'}</span>
                  </div>
                </div>
              </div>

              {/* Weekly Workload metrics */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-slate-400" />
                  <div>
                    <span className="text-[9px] text-slate-400 block font-semibold leading-none">Turnos Programados</span>
                    <span className={`text-xs font-black block mt-0.5 ${
                      shiftCount === 0 
                        ? 'text-amber-600' 
                        : shiftCount > 5 
                          ? 'text-rose-600 font-black underline' 
                          : 'text-indigo-600'
                    }`}>
                      {shiftCount} {shiftCount === 1 ? 'Turno' : 'Turnos'}
                    </span>
                  </div>
                </div>

                {/* Control Action buttons */}
                <div className="flex gap-1">
                  <button
                    onClick={() => handleOpenEditForm(person)}
                    className="p-1.5 hover:bg-slate-105 hover:border-slate-350 text-slate-650 border border-slate-200 rounded-lg transition"
                    title="Editar datos"
                    id={`btn-edit-${person.id}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(person.id, person.name)}
                    className="p-1.5 hover:bg-rose-50 text-rose-650 border border-rose-105 rounded-lg transition"
                    title="Eliminar operario"
                    id={`btn-delete-${person.id}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

            </motion.div>
          );
        })}

        {filteredPeople.length === 0 && (
          <div className="col-span-full bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-10 text-center text-slate-400">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-bold text-xs">No se encontraron operarios calificados en la lista</p>
            <p className="text-[11px] text-slate-400 mt-1">Haga clic en el botón superior derecho para ingresar personal nuevo.</p>
          </div>
        )}
      </div>

      {/* Slide overlay Modal form for Add / Edit Person */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setIsFormOpen(false)} />
            
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 z-10"
              id="sidebar-staff-form"
            >
              {/* Form title header */}
              <div className="p-5 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-sm font-extrabold text-slate-800 font-display">
                    {editingPersonId ? 'Modificar Registro de Operario/a' : 'Alta de Nuevo Integrante de Planta'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsFormOpen(false)}
                  className="p-1 hover:bg-slate-200 text-slate-550 border rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form body */}
              <form onSubmit={handleSubmit} className="p-5 space-y-4">
                
                {/* Name field */}
                <div>
                  <label className="text-xs font-bold text-slate-550 block mb-1">Nombre y Apellidos</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Juan Pérez"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                    id="input-crew-name"
                  />
                </div>

                {/* Role dropdown list */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-550 block mb-1">Puesto de Responsabilidad</label>
                    <select
                      value={formRole}
                      onChange={(e) => setFormRole(e.target.value as RoleCategory)}
                      className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-150 focus:outline-none bg-white cursor-pointer"
                      id="select-crew-role"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt === 'Maquinista' ? 'Maquinista A,B,C' : opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-550 block mb-1">Categoría Operativa</label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as any)}
                      className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-150 focus:outline-none bg-white cursor-pointer"
                      id="select-crew-category"
                    >
                      <option value="A">Categoría A (Altamente Eficiente)</option>
                      <option value="B">Categoría B (Recomendado)</option>
                      <option value="C">Categoría C (Regular)</option>
                      <option value="D">Categoría D (En Entrenamiento)</option>
                    </select>
                  </div>
                </div>

                {/* Email details */}
                <div>
                  <label className="text-xs font-bold text-slate-550 block mb-1">Correo Electrónico (Notificaciones)</label>
                  <input
                    type="email"
                    placeholder="operario@taller.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                    id="input-crew-email"
                  />
                </div>

                {/* Phone details */}
                <div>
                  <label className="text-xs font-bold text-slate-550 block mb-1">Teléfono Móvil o de Contacto</label>
                  <input
                    type="tel"
                    placeholder="+51 987 654 321"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                    id="input-crew-phone"
                  />
                </div>

                {/* Color indicators */}
                <div>
                  <label className="text-xs font-bold text-slate-550 block mb-1.5 flex items-center justify-between">
                    <span>Color de Ficha (Visualizer)</span>
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: formColor }} />
                  </label>
                  
                  <div className="flex gap-2 flex-wrap p-2 bg-slate-50 border border-slate-150 rounded-xl">
                    {COLORS.map((col) => (
                      <button
                        type="button"
                        key={col}
                        onClick={() => setFormColor(col)}
                        className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                          formColor === col ? 'border-slate-800 scale-110 shadow-xs' : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>

                {/* Active Switch toggler */}
                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-150">
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">Estatus Disponible para Guardias</span>
                    <span className="text-[10px] text-slate-450 block font-semibold leading-tight">
                      Si el integrante se desactiva, el planificador inteligente evitará asignarle puestosesta semana.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormActive(!formActive)}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      formActive ? 'bg-emerald-500' : 'bg-slate-350'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        formActive ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Action buttons */}
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="py-2.5 px-4 bg-slate-105 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="py-2.5 px-5 bg-indigo-600 hover:bg-indigo-750 text-white font-bold text-xs rounded-xl shadow-xs transition"
                    id="btn-save-crew-submit"
                  >
                    {editingPersonId ? 'Guardar Cambios' : 'Ingresar Registro'}
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
