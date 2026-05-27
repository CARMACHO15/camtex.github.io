const fs = require('fs');
const filepath = './src/components/ProductionTab.tsx';
let content = fs.readFileSync(filepath, 'utf8');

const startMarker = `      {/* RENDER SUB-TAB 2: Monitoreo y Bandeja Power Query */}`;
const endMarker = `      {/* MODAL 1: CREATE OR EDIT INDIVIDUAL LIVE ROW DB */}`;

if (!content.includes(startMarker)) {
  console.error("Start marker not found!");
  process.exit(1);
}
if (!content.includes(endMarker)) {
  console.error("End marker not found!");
  process.exit(1);
}

const parts = content.split(startMarker);
const before = parts[0];
const rest = parts[1];

const restParts = rest.split(endMarker);
const after = restParts[1];

// This is our new code replacing lines 2148 to 2894
const replacement = `
      {productionSubTab === 'monitor' && (
        <div className="space-y-6 animate-fadeIn">

          {/* 1. SECTOR DE ACCIÓN: SELECCIONADOR DE DÍA DE LA SEMANA */}
          <div className="bg-white border border-slate-205 p-4 rounded-2xl shadow-3xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-xs font-black uppercase text-indigo-950 tracking-wider flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-indigo-600 animate-pulse" />
                  Avance Productivo en Tiempo Real
                </h3>
                <p className="text-[10.5px] text-slate-450 font-semibold mt-0.5 animate-fadeIn">
                  Seleccione un día para visualizar y actualizar el avance de las 4 máquinas o consulte el checklist general de programación.
                </p>
              </div>

              {/* Selector de fecha rápido en botones para control directo */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
                {dates.map((dateStr) => {
                  const isSelected = focusDate === dateStr;
                  const dateObj = new Date(dateStr + 'T12:00:00');
                  const weekday = dateObj.toLocaleDateString('es-ES', { weekday: 'short' });
                  const dayNum = dateObj.getDate();
                  const monthName = dateObj.toLocaleDateString('es-ES', { month: 'short' });

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => setFocusDate(dateStr)}
                      className={\`flex flex-col items-center justify-center p-2 px-3 rounded-xl border transition cursor-pointer select-none min-w-[62px] \${
                        isSelected 
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm font-bold scale-105' 
                          : 'bg-slate-50 border-slate-200 text-slate-605 hover:bg-slate-100/80 hover:text-slate-800'
                      }\`}
                    >
                      <span className="text-[8px] uppercase font-black tracking-wider opacity-85">{weekday}</span>
                      <span className="text-[13px] font-black font-mono leading-none my-0.5">{dayNum}</span>
                      <span className="text-[8px] uppercase font-black tracking-widest opacity-80">{monthName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. AVANCE EN MINI-TARJETAS DE LAS 4 MÁQUINAS POR TURNO */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* ☀️ TURNO DIURNO */}
            <div className="bg-slate-50/60 border border-slate-205 p-4 rounded-2xl space-y-4 shadow-3xs">
              <div className="flex items-center justify-between border-b border-slate-205 pb-2">
                <div className="flex items-center gap-1.5 font-black text-xs text-amber-900 uppercase tracking-wider font-sans">
                  <span className="text-sm">☀️</span>
                  <span>Turno Diurno</span>
                </div>
                <span className="bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full text-[9px] font-mono shadow-3xs">
                  {focusDate}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {MACHINES.map((m) => {
                  // Find all rows for this date, machine and shift
                  const row = productionData.find(
                    p => p.date === focusDate && p.shiftType === 'Diurno' && p.machineId === m.id
                  );

                  if (row) {
                    const matchedOP = ops.find(o => o.opNumber === row.opNumber && (o.combo || '') === (row.combo || '')) || ops.find(o => o.opNumber === row.opNumber);
                    const efficiency = row.targetQty > 0 ? (row.actualQty / row.targetQty) * 100 : 0;

                    let colorTheme = "emerald";
                    if (efficiency < 80) colorTheme = "rose";
                    else if (efficiency < 90) colorTheme = "amber";

                    return (
                      <div key={\`diurno-\${m.id}\`} className="bg-white border border-slate-200 p-3 rounded-xl shadow-3xs hover:shadow-2xs transition flex flex-col justify-between space-y-3 relative overflow-hidden">
                        {/* Upper row */}
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] uppercase font-black tracking-wider flex items-center gap-1" style={{ color: m.color }}>
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.color }} />
                              {m.name.replace('Automático', 'P.')}
                            </span>
                            <input
                              type="checkbox"
                              checked={row.completed || false}
                              onChange={() => handleToggleCompleted(row)}
                              className="w-4.5 h-4.5 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer shadow-3xs"
                              title="Marcar como Completado"
                            />
                          </div>

                          <div className="mt-1.5">
                            <div className="text-[11.5px] font-black text-slate-900 truncate font-sans">
                              {matchedOP?.client || 'Cliente Genérico'}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="bg-indigo-50 border border-indigo-150 text-indigo-808 text-[8.5px] font-black font-mono px-1 rounded">
                                {row.opNumber}
                              </span>
                              <span className="text-[9px] text-slate-500 font-semibold block truncate">
                                {matchedOP?.garmentType || 'Prenda Básica'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Interactive fields */}
                        <div className="bg-slate-50 border border-slate-150 p-2 rounded-lg space-y-2 text-[10px] font-bold">
                          <div className="flex justify-between items-center text-slate-505">
                            <span>Meta Programada:</span>
                            <span className="font-extrabold text-slate-800 font-mono">{row.targetQty.toLocaleString()} pzs</span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <div>
                              <label className="text-[8px] text-slate-405 uppercase tracking-wider block mb-0.5">Real Impreso</label>
                              <input
                                type="number"
                                value={row.actualQty}
                                onChange={(e) => {
                                  let val = Math.max(0, parseInt(e.target.value) || 0);
                                  const updated = productionData.map(r => r.id === row.id ? { ...r, actualQty: val } : r);
                                  onUpdateProductionData(updated);
                                }}
                                className="w-full bg-white border border-slate-200 p-1 rounded font-black font-display text-xs text-slate-800 focus:outline-indigo-505"
                              />
                            </div>
                            <div>
                              <label className="text-[8px] text-slate-405 uppercase tracking-wider block mb-0.5">Mermas</label>
                              <input
                                type="number"
                                value={row.defectsQty}
                                onChange={(e) => {
                                  let val = Math.max(0, parseInt(e.target.value) || 0);
                                  const updated = productionData.map(r => r.id === row.id ? { ...r, defectsQty: val } : r);
                                  onUpdateProductionData(updated);
                                }}
                                className="w-full bg-white border border-slate-205 p-1 rounded font-black font-display text-xs text-rose-700 focus:outline-indigo-505"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Progress visual */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-black">
                            <span className={'text-' + (colorTheme === 'rose' ? 'rose' : colorTheme === 'amber' ? 'amber' : 'emerald') + '-600 uppercase'}>
                              {row.completed ? '✓ Hecho' : efficiency >= 100 ? 'Completado' : 'En Progreso'}
                            </span>
                            <span>{Math.round(efficiency)}% Efic.</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
                            <div 
                              className={'h-full rounded-full transition-all duration-300 ' + (
                                colorTheme === 'rose' ? 'bg-rose-500' : colorTheme === 'amber' ? 'bg-amber-500' : 'bg-emerald-500'
                              )}
                              style={{ width: Math.min(100, efficiency) + '%' }}
                            />
                          </div>
                        </div>

                        {/* Trash Button to unschedule */}
                        <div className="flex justify-end pt-1 border-t border-slate-105 mt-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteLiveClick(row.id)}
                            className="p-1 px-1.5 text-rose-505 hover:bg-rose-50 rounded transition flex items-center gap-1 text-[9px] font-black cursor-pointer bg-white"
                            title="Quitar programación de OP para este turno"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Quitar de Turno</span>
                          </button>
                        </div>

                      </div>
                    );
                  }

                  // Empty slot
                  return (
                    <div key={'diurno-empty-' + m.id} className="bg-white/40 border border-dashed border-slate-350 p-4 rounded-xl flex flex-col items-center justify-center text-center space-y-2 py-8 transition">
                      <div className="w-2.5 h-2.5 rounded-full opacity-35" style={{ backgroundColor: m.color }} />
                      <div className="text-[10px] font-bold text-slate-400 opacity-80 uppercase tracking-wide">
                        {m.name.replace('Automático', 'P.')} Sin Programar
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSchedulerDate(focusDate);
                          setSchedulerShift('Diurno');
                          setSchedulerMachineId(m.id);
                          setProductionSubTab('planning_ops');
                          showSuccess('¡Elegido ' + m.name + ' para Turno Diurno el ' + focusDate + '!');
                        }}
                        className="p-1 px-2.5 bg-indigo-50 border border-indigo-150 text-indigo-700 hover:bg-indigo-100 rounded-lg text-[9px] font-black cursor-pointer transition uppercase tracking-wider"
                      >
                        + Programar OP
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 🌙 TURNO NOCTURNO */}
            <div className="bg-slate-50/60 border border-slate-205 p-4 rounded-2xl space-y-4 shadow-3xs">
              <div className="flex items-center justify-between border-b border-slate-205 pb-2">
                <div className="flex items-center gap-1.5 font-black text-xs text-slate-805 uppercase tracking-wider font-sans">
                  <span className="text-sm">🌙</span>
                  <span>Turno Nocturno</span>
                </div>
                <span className="bg-slate-800 text-white font-bold px-2 py-0.5 rounded-full text-[9px] font-mono shadow-3xs">
                  {focusDate}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {MACHINES.map((m) => {
                  // Find all rows for this date, machine and shift
                  const row = productionData.find(
                    p => p.date === focusDate && p.shiftType === 'Nocturno' && p.machineId === m.id
                  );

                  if (row) {
                    const matchedOP = ops.find(o => o.opNumber === row.opNumber && (o.combo || '') === (row.combo || '')) || ops.find(o => o.opNumber === row.opNumber);
                    const efficiency = row.targetQty > 0 ? (row.actualQty / row.targetQty) * 100 : 0;

                    let colorTheme = "emerald";
                    if (efficiency < 80) colorTheme = "rose";
                    else if (efficiency < 90) colorTheme = "amber";

                    return (
                      <div key={'nocturno-' + m.id} className="bg-white border border-slate-200 p-3 rounded-xl shadow-3xs hover:shadow-2xs transition flex flex-col justify-between space-y-3 relative overflow-hidden">
                        {/* Upper row */}
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] uppercase font-black tracking-wider flex items-center gap-1" style={{ color: m.color }}>
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.color }} />
                              {m.name.replace('Automático', 'P.')}
                            </span>
                            <input
                              type="checkbox"
                              checked={row.completed || false}
                              onChange={() => handleToggleCompleted(row)}
                              className="w-4.5 h-4.5 text-emerald-600 border-slate-350 rounded focus:ring-emerald-500 cursor-pointer shadow-3xs"
                              title="Marcar como Completado"
                            />
                          </div>

                          <div className="mt-1.5">
                            <div className="text-[11.5px] font-black text-slate-900 truncate font-sans">
                              {matchedOP?.client || 'Cliente Genérico'}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="bg-indigo-50 border border-indigo-150 text-indigo-808 text-[8.5px] font-black font-mono px-1 rounded">
                                {row.opNumber}
                              </span>
                              <span className="text-[9px] text-slate-500 font-semibold block truncate">
                                {matchedOP?.garmentType || 'Prenda Básica'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Interactive fields */}
                        <div className="bg-slate-50 border border-slate-150 p-2 rounded-lg space-y-2 text-[10px] font-bold">
                          <div className="flex justify-between items-center text-slate-505">
                            <span>Meta Programada:</span>
                            <span className="font-extrabold text-slate-800 font-mono">{row.targetQty.toLocaleString()} pzs</span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <div>
                              <label className="text-[8px] text-slate-405 uppercase tracking-wider block mb-0.5">Real Impreso</label>
                              <input
                                type="number"
                                value={row.actualQty}
                                onChange={(e) => {
                                  let val = Math.max(0, parseInt(e.target.value) || 0);
                                  const updated = productionData.map(r => r.id === row.id ? { ...r, actualQty: val } : r);
                                  onUpdateProductionData(updated);
                                }}
                                className="w-full bg-white border border-slate-200 p-1 rounded font-black font-display text-xs text-slate-800 focus:outline-indigo-505"
                              />
                            </div>
                            <div>
                              <label className="text-[8px] text-slate-405 uppercase tracking-wider block mb-0.5">Mermas</label>
                              <input
                                type="number"
                                value={row.defectsQty}
                                onChange={(e) => {
                                  let val = Math.max(0, parseInt(e.target.value) || 0);
                                  const updated = productionData.map(r => r.id === row.id ? { ...r, defectsQty: val } : r);
                                  onUpdateProductionData(updated);
                                }}
                                className="w-full bg-white border border-slate-205 p-1 rounded font-black font-display text-xs text-rose-700 focus:outline-indigo-505"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Progress visual */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-black">
                            <span className={'text-' + (colorTheme === 'rose' ? 'rose' : colorTheme === 'amber' ? 'amber' : 'emerald') + '-600 uppercase'}>
                              {row.completed ? '✓ Hecho' : efficiency >= 100 ? 'Completado' : 'En Progreso'}
                            </span>
                            <span>{Math.round(efficiency)}% Efic.</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
                            <div 
                              className={'h-full rounded-full transition-all duration-300 ' + (
                                colorTheme === 'rose' ? 'bg-rose-500' : colorTheme === 'amber' ? 'bg-amber-500' : 'bg-emerald-500'
                              )}
                              style={{ width: Math.min(100, efficiency) + '%' }}
                            />
                          </div>
                        </div>

                        {/* Trash Button to unschedule */}
                        <div className="flex justify-end pt-1 border-t border-slate-105 mt-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteLiveClick(row.id)}
                            className="p-1 px-1.5 text-rose-505 hover:bg-rose-50 rounded transition flex items-center gap-1 text-[9px] font-black cursor-pointer bg-white"
                            title="Quitar programación de OP para este turno"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Quitar de Turno</span>
                          </button>
                        </div>

                      </div>
                    );
                  }

                  // Empty slot
                  return (
                    <div key={'nocturno-empty-' + m.id} className="bg-white/40 border border-dashed border-slate-300 p-4 rounded-xl flex flex-col items-center justify-center text-center space-y-2 py-8 transition">
                      <div className="w-2.5 h-2.5 rounded-full opacity-35" style={{ backgroundColor: m.color }} />
                      <div className="text-[10px] font-bold text-slate-400 opacity-80 uppercase tracking-wide">
                        {m.name.replace('Automático', 'P.')} Sin Programar
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSchedulerDate(focusDate);
                          setSchedulerShift('Nocturno');
                          setSchedulerMachineId(m.id);
                          setProductionSubTab('planning_ops');
                          showSuccess('¡Elegido ' + m.name + ' para Turno Nocturno el ' + focusDate + '!');
                        }}
                        className="p-1 px-2.5 bg-indigo-50 border border-indigo-150 text-indigo-700 hover:bg-indigo-100 rounded-lg text-[9px] font-black cursor-pointer transition uppercase tracking-wider"
                      >
                        + Programar OP
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* 3. TABLA GENERAL DE LOGS DE OPERACIÓN CON CHECKLIST DETALLADO DE TODO LO QUE VOY PROGRAMANDO */}
          <div className="bg-white rounded-2xl border border-slate-200/85 p-5 space-y-4 shadow-3xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 font-sans">
              <div>
                <h3 className="text-xs font-black uppercase text-indigo-950 tracking-wider flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-emerald-600" />
                  Checklist General de Programación Semanal
                </h3>
                <p className="text-[10.5px] text-slate-455 font-semibold leading-tight mt-0.5">
                  Tome control de todas las OPs cargadas, marque estados de ejecución con el checklist y remueva programaciones si es requerido.
                </p>
              </div>

              {/* Botón rápido manual */}
              <button
                onClick={handleCreateLiveClick}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black px-3.5 py-2 rounded-xl transition cursor-pointer self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar Reporte Extra</span>
              </button>
            </div>

            {/* BARRA DE FILTRADO RÁPIDO */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 text-[10.5px] font-bold">
              <div>
                <span className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Filtrar Máquina</span>
                <select
                  value={selectedMachineFilter}
                  onChange={(e) => setSelectedMachineFilter(e.target.value)}
                  className="w-full bg-white border border-slate-200 p-1.5 rounded-lg text-slate-600 cursor-pointer font-bold focus:outline-indigo-500 shadow-2xs"
                >
                  <option value="all">Todas las Máquinas</option>
                  {MACHINES.map(m => (
                    <option key={m.id} value={m.id}>{m.name.replace('Automático', 'P.')}</option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Filtrar Turno</span>
                <select
                  value={selectedShiftFilter}
                  onChange={(e) => setSelectedShiftFilter(e.target.value)}
                  className="w-full bg-white border border-slate-205 p-1.5 rounded-lg text-slate-605 cursor-pointer font-bold focus:outline-indigo-500 shadow-2xs"
                >
                  <option value="all">Todos los Turnos</option>
                  <option value="Diurno">☀️ Diurno</option>
                  <option value="Nocturno">🌙 Nocturno</option>
                </select>
              </div>

              <div>
                <span className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Desde Fecha</span>
                <input
                  type="date"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  className="w-full bg-white border border-slate-250 p-1 rounded-lg text-slate-605 font-bold font-mono focus:outline-indigo-500 text-[10px] shadow-2xs bg-white"
                />
              </div>

              <div>
                <span className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Hasta Fecha</span>
                <input
                  type="date"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  className="w-full bg-white border border-slate-250 p-1 rounded-lg text-slate-605 font-bold font-mono focus:outline-indigo-500 text-[10px] shadow-2xs bg-white"
                />
              </div>
            </div>

            {/* TABLA DE REGISTROS CON ESTATUS DE PROGRAMACIÓN DE LA OP (REQUERIMIENTO 2) */}
            <div className="overflow-x-auto rounded-xl border border-slate-150 max-h-[30rem] scrollbar-thin shadow-2xs bg-white">
              {filteredProduction.length > 0 ? (
                <table className="w-full text-left border-collapse text-[11px] font-semibold text-slate-600">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-150 text-[9px] uppercase font-black text-slate-400 sticky top-0 bg-slate-50 z-10 select-none font-sans">
                      <th className="p-3 text-center w-12 font-sans align-middle">Hecho</th>
                      <th className="p-3">Día / Fecha</th>
                      <th className="p-3">OP Vinculada</th>
                      <th className="p-3 font-display font-black">Cliente</th>
                      <th className="p-3 text-center bg-violet-100/30 text-violet-950 font-black">Estatus de Prog.</th>
                      <th className="p-3 text-center">Turno</th>
                      <th className="p-3">Pulpo Asignado</th>
                      <th className="p-3 text-center">T.S</th>
                      <th className="p-3 text-center font-display">Arranque</th>
                      <th className="p-3 text-right">Cant. OP</th>
                      <th className="p-3 text-right text-emerald-950 bg-emerald-50/20 font-black">Min. Planificado</th>
                      <th className="p-3 text-right select-none text-indigo-905 font-display">Impreso Real</th>
                      <th className="p-3 text-right text-rose-800 font-sans">Mermas</th>
                      <th className="p-3 text-right text-slate-800 font-sans">Eficiencia</th>
                      <th className="p-3 text-center w-20">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    {filteredProduction.map((row) => {
                      const matchedMach = MACHINES.find(m => m.id === row.machineId);
                      const efficiency = row.targetQty > 0 ? (row.actualQty / row.targetQty) * 105 : 0;
                      
                      const matchedOP = ops.find(o => o.opNumber === row.opNumber && (o.combo || '') === (row.combo || '')) || ops.find(o => o.opNumber === row.opNumber);
                      const ts = matchedOP ? matchedOP.standardTime : 3.5;
                      const startup = matchedOP ? (matchedOP.startupMinutes || 0) : 0;
                      const minProducidos = (ts * row.targetQty) + startup;

                      // --- REQUERIMIENTO 2: ESTATUS DE PROGRAMACIÓN GENERAL DE LA OP ---
                      // Calculamos cuánto de la cantidad total de la OP ya se ha programado para toda la semana
                      const programmedQtyOfOP = productionData
                        .filter(p => p.opNumber === row.opNumber && (p.combo || '') === (row.combo || ''))
                        .reduce((sum, p) => sum + p.targetQty, 0);

                      const totalOPTarget = matchedOP ? matchedOP.targetQty : row.targetQty;
                      const opPercent = Math.min(100, totalOPTarget > 0 ? Math.round((programmedQtyOfOP / totalOPTarget) * 100) : 0);

                      let opStatusText = "sin programar";
                      let opStatusClass = "bg-slate-105 text-slate-600 border-slate-205 shadow-3xs";
                      if (programmedQtyOfOP >= totalOPTarget) {
                        opStatusText = "programado";
                        opStatusClass = "bg-emerald-50 border-emerald-100 text-emerald-707 text-emerald-700 font-black shadow-3xs";
                      } else if (programmedQtyOfOP > 0) {
                        opStatusText = "en proceso";
                        opStatusClass = "bg-amber-50 border-amber-100 text-amber-707 font-black shadow-3xs";
                      }

                      return (
                        <tr 
                          key={row.id} 
                          className={'hover:bg-slate-50/70 transition border-b border-slate-100 ' + (
                            row.completed ? 'bg-emerald-50/15 hover:bg-emerald-50/25 border-l-4 border-l-emerald-500 font-medium' : ''
                          )}
                        >
                          <td className="p-3 text-center">
                            <input
                              type="checkbox"
                              checked={row.completed || false}
                              onChange={() => handleToggleCompleted(row)}
                              className="w-4.5 h-4.5 text-emerald-605 border-slate-350 rounded focus:ring-emerald-500 cursor-pointer shadow-3xs"
                            />
                          </td>
                          
                          <td className="p-3 text-slate-605 font-mono whitespace-nowrap">
                            {row.date}
                          </td>

                          <td className="p-3 font-mono font-bold whitespace-nowrap">
                            <span className="bg-indigo-50 border border-indigo-150 text-indigo-805 text-[8.5px] font-black px-1.5 py-0.5 rounded">
                              {row.opNumber}
                            </span>
                            {row.combo && (
                              <span className="text-[8px] bg-slate-100 text-slate-650 border border-slate-205 px-1 py-0.2 rounded font-bold block mt-1 w-fit">
                                Combo: {row.combo}
                              </span>
                            )}
                          </td>

                          <td className="p-3 font-bold text-slate-905 max-w-[145px] truncate" title={matchedOP?.client}>
                            {matchedOP?.client || 'Cliente Genérico'}
                          </td>

                          {/* --- REQUERIMIENTO 2: NUEVA COLUMNA DE ESTATUS DE PROGRAMACIÓN --- */}
                          <td className="p-3 text-center bg-violet-50/10">
                            <div className="flex flex-col items-center justify-center gap-0.5 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 justify-center leading-none">
                                <span className={'text-[8.5px] font-black px-1.5 py-0.5 rounded border uppercase flex items-center justify-center ' + opStatusClass}>
                                  {opStatusText}
                                </span>
                                <span className="text-[10px] font-bold font-mono text-indigo-950 font-display">
                                  {opPercent}%
                                </span>
                              </div>
                              <span className="text-[7.5px] font-semibold text-slate-400 font-mono animate-fadeIn">
                                Total: {programmedQtyOfOP.toLocaleString()} / {totalOPTarget.toLocaleString()} pzs
                              </span>
                            </div>
                          </td>

                          <td className="p-3 text-center animate-fadeIn">
                            <span className={'text-[8.5px] font-black px-1.5 py-0.5 rounded-full ' + (
                              row.shiftType === 'Diurno' ? 'bg-amber-100 text-amber-805' : 'bg-slate-800 text-white'
                            )}>
                              {row.shiftType}
                            </span>
                          </td>

                          <td className="p-3 whitespace-nowrap">
                            <span className="flex items-center gap-1.5 font-bold">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: matchedMach?.color }} />
                              {matchedMach ? matchedMach.name.replace('Automático', 'P.') : 'Pulpo'}
                            </span>
                          </td>

                          <td className="p-3 text-center font-mono font-bold text-slate-500">
                            {ts} seg
                          </td>

                          <td className="p-3 text-center font-mono font-bold text-slate-500 animate-fadeIn font-sans">
                            {startup} min
                          </td>

                          <td className="p-3 text-right font-display font-black font-mono text-slate-705">
                            {row.targetQty.toLocaleString()}
                          </td>

                          <td className="p-3 text-right font-black font-mono text-emerald-800 bg-emerald-50/20">
                            {minProducidos.toFixed(1)} <span className="text-[9px] font-normal text-slate-400 font-sans">min</span>
                          </td>

                          <td className="p-3 text-right">
                            <input
                              type="number"
                              value={row.actualQty}
                              onChange={(e) => {
                                let val = Math.max(0, parseInt(e.target.value) || 0);
                                const updated = productionData.map(r => r.id === row.id ? { ...r, actualQty: val } : r);
                                onUpdateProductionData(updated);
                              }}
                              className="border border-slate-205 bg-white rounded-lg p-1 text-right text-[11px] font-black font-display text-slate-900 w-16 focus:outline-indigo-505"
                            />
                          </td>

                          <td className="p-3 text-right animate-fadeIn">
                            <input
                              type="number"
                              value={row.defectsQty}
                              onChange={(e) => {
                                let val = Math.max(0, parseInt(e.target.value) || 0);
                                const updated = productionData.map(r => r.id === row.id ? { ...r, defectsQty: val } : r);
                                onUpdateProductionData(updated);
                              }}
                              className="border border-slate-205 bg-white rounded-lg p-1 text-right text-[11px] font-black font-display text-rose-700 w-16 focus:outline-indigo-505 focus:bg-rose-50/15"
                            />
                          </td>

                          <td className="p-3 text-right font-black font-mono text-[10.5px]">
                            {Math.round(efficiency)}%
                            <span className="text-[8px] font-bold text-slate-400 block whitespace-nowrap leading-tight font-sans">
                              (Mermas: {row.actualQty > 0 ? ((row.defectsQty / row.actualQty) * 100).toFixed(1) : 0}%)
                            </span>
                          </td>

                          <td className="p-3 text-center">
                            <div className="flex justify-center gap-1.5">
                              <button
                                onClick={() => handleEditLiveRowClick(row)}
                                className="p-1.5 hover:bg-slate-105 hover:border-slate-300 text-slate-605 border border-slate-200 shadow-3xs rounded-lg transition shrink-0 cursor-pointer bg-white"
                                title="Editar fila (Modal)"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteLiveClick(row.id)}
                                className="p-1.5 hover:bg-rose-50 text-rose-650 border border-slate-200 shadow-3xs rounded-lg transition shrink-0 cursor-pointer bg-white"
                                title="Eliminar de la base de programación"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" stroke="#ef4444" />
                              </button>
                            </div>
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="p-8 text-center bg-slate-50/50">
                  <Database className="w-8 h-8 text-slate-400 mx-auto mb-2 animate-bounce animate-fadeIn" />
                  <p className="text-xs font-bold text-slate-600 uppercase">Sin reportes registrados</p>
                  <p className="text-[11px] text-slate-455 max-w-sm mx-auto mt-1">
                    No hay registros de programación cargados que cumplan con los filtros para esta semana. Use el Programador de OPs en la primera pestaña para añadir elementos.
                  </p>
                </div>
              )}
            </div>

          </div>

        </div>
      )}
`;
const endContentParts = content.split(endMarker);
const beforePartIncludingMarker = before + startMarker;
const fullNewContent = beforePartIncludingMarker + replacement + endMarker + endContentParts[1];

fs.writeFileSync(filepath, fullNewContent, 'utf8');
console.log("Successfully replaced monitor block via replace_script!");
fs.unlinkSync(__filename); // self-delete
